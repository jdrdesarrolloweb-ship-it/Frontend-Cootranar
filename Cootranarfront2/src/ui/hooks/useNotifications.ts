import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from './useAuth';
import { httpClient, API_BASE_URL } from '../../infrastructure/api/httpClient';

export interface NotificacionItem {
  id: string;
  modulo: string;
  tipo: string;
  titulo: string;
  descripcion: string;
  icono: string;
  color: string;
  prioridad: 'BAJA' | 'NORMAL' | 'ALTA';
  ruta?: string | null;
  fecha: string;
  leido: boolean;
}

export type EstadoConexion = 'conectando' | 'conectado' | 'desconectado';

/** Evento en vivo que emite un microservicio (no se guarda en la campana). */
export interface EventoSistema {
  evento: string;
  datos: Record<string, unknown>;
  timestamp: string;
}

const GATEWAY_PRODUCCION = 'https://cootranar-api-ecosystem.onrender.com/api';
const EVENTO_VENTANA = 'cootranar:evento';

// Códigos de cierre que detienen reconexión automática
const CIERRES_SIN_RECONEXION = new Set([4001, 4401, 4403, 4409]);

// Parámetros de resiliencia (patrón SP Sales)
const TICKET_REGEX = /^[\w-]{43,}$/;
const TICKET_TIMEOUT_MS = 10_000;
const HANDSHAKE_TIMEOUT_MS = 10_000;
const SILENCE_WATCHDOG_MS = 60_000;
const BACKOFF_INICIAL_MS = 1_000;
const BACKOFF_MAX_MS = 30_000;
const POLL_DESCONECTADO_MS = 20_000;
const POLL_RESPALDO_CONECTADO_MS = 60_000;
const MAX_FRAME_CHARS = 16_384;

/**
 * URL del WebSocket:
 * - VITE_WS_URL si está definida (p. ej. wss://cootranar-api-ecosystem.onrender.com/ws).
 * - Si el panel habla con una API absoluta (localhost:3000 o Render): misma máquina, ruta /ws.
 * - Si usa una API relativa (/api, p. ej. en Vercel): Vercel no reenvía WebSockets, así que
 *   se conecta directo al gateway (VITE_API_URL o el de producción en Render).
 */
const getWsUrl = (): string => {
  if (import.meta.env.VITE_WS_URL) return import.meta.env.VITE_WS_URL;
  const absoluta = (url?: string) => (url && /^https?:\/\//.test(url) ? url : null);
  const base = absoluta(API_BASE_URL) || absoluta(import.meta.env.VITE_API_URL) || GATEWAY_PRODUCCION;
  const url = new URL(base.replace(/^http/, 'ws').replace(/\/api\/?$/, '') + '/ws');
  if (url.username || url.password) {
    url.username = '';
    url.password = '';
  }
  return url.toString();
};

/** "Hace 5 min", "Hace 2 horas", "Hace 3 días" */
export const tiempoRelativo = (fecha: string): string => {
  const min = Math.floor((Date.now() - new Date(fecha).getTime()) / 60000);
  if (!Number.isFinite(min) || min < 1) return 'Justo ahora';
  if (min < 60) return `Hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `Hace ${h} ${h === 1 ? 'hora' : 'horas'}`;
  const d = Math.floor(h / 24);
  return `Hace ${d} ${d === 1 ? 'día' : 'días'}`;
};

const soportaAvisosEscritorio = () => typeof window !== 'undefined' && 'Notification' in window;
const SONIDO_KEY = 'cootranar_notif_sonido';

let sharedAudioCtx: AudioContext | null = null;

function obtenerAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    try { sharedAudioCtx = new Ctx(); } catch { return null; }
  }
  return sharedAudioCtx;
}

/** Tono suave de dos notas (C6 → E6) vía Web Audio API, sin archivos externos. */
function reproducirSonidoAlerta() {
  const ctx = obtenerAudioCtx();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const ahora = ctx.currentTime;
    const notas = [
      { freq: 1046.5, inicio: 0, duracion: 0.11 },     // C6
      { freq: 1318.51, inicio: 0.09, duracion: 0.16 }, // E6
    ];
    for (const n of notas) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, ahora + n.inicio);
      gain.gain.setValueAtTime(0.0001, ahora + n.inicio);
      gain.gain.exponentialRampToValueAtTime(0.14, ahora + n.inicio + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, ahora + n.inicio + n.duracion);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ahora + n.inicio);
      osc.stop(ahora + n.inicio + n.duracion + 0.01);
    }
  } catch {
    // Bloqueado por política de autoplay antes de la primera interacción
  }
}

/**
 * Escuchar eventos en vivo del sistema desde cualquier pantalla, p. ej.:
 *   useEventoSistema('VIAJE_ACTUALIZADO', (e) => refetch());
 * Los recibe el socket de notificaciones; no abre conexiones adicionales.
 */
export const useEventoSistema = (evento: string | string[], alRecibir: (e: EventoSistema) => void) => {
  const ref = useRef(alRecibir);
  ref.current = alRecibir;
  const clave = Array.isArray(evento) ? evento.join('|') : evento;
  useEffect(() => {
    const nombres = clave.split('|');
    const escuchar = (ev: Event) => {
      const detalle = (ev as CustomEvent<EventoSistema>).detail;
      if (detalle && (nombres.includes('*') || nombres.includes(detalle.evento))) ref.current(detalle);
    };
    window.addEventListener(EVENTO_VENTANA, escuchar);
    return () => window.removeEventListener(EVENTO_VENTANA, escuchar);
  }, [clave]);
};

interface Opciones {
  /** Qué hacer al hacer clic en un aviso de escritorio (normalmente navegar a la ruta). */
  alAbrir?: (n: NotificacionItem) => void;
}

/**
 * Notificaciones del sistema en tiempo real (WebSocket nativo + tickets de un solo uso + fallback HTTP).
 * Regla de oro: el WebSocket avisa; las peticiones HTTP autenticadas son la fuente de verdad.
 */
export const useNotifications = ({ alAbrir }: Opciones = {}) => {
  const { user, token } = useAuth();
  const [notificaciones, setNotificaciones] = useState<NotificacionItem[]>([]);
  const [noLeidasServidor, setNoLeidasServidor] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [estado, setEstado] = useState<EstadoConexion>('desconectado');
  const [permisoEscritorio, setPermisoEscritorio] = useState<NotificationPermission | 'no-soportado'>(
    soportaAvisosEscritorio() ? Notification.permission : 'no-soportado'
  );
  const [sonidoActivo, setSonidoActivo] = useState<boolean>(() => {
    try { return localStorage.getItem(SONIDO_KEY) !== 'false'; } catch { return true; }
  });
  const wsRef = useRef<WebSocket | null>(null);
  const generationRef = useRef(0);
  const snapshotInicialRef = useRef(false);
  const prevNoLeidasRef = useRef(0);
  const sonidoActivoRef = useRef(sonidoActivo);
  sonidoActivoRef.current = sonidoActivo;
  const alAbrirRef = useRef(alAbrir);
  alAbrirRef.current = alAbrir;
  const [, setTick] = useState(0);

  // Desbloquear AudioContext en la primera interacción del usuario (política autoplay)
  useEffect(() => {
    const desbloquear = () => {
      const ctx = obtenerAudioCtx();
      if (ctx && ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', desbloquear, { once: true, passive: true });
    window.addEventListener('keydown', desbloquear, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', desbloquear);
      window.removeEventListener('keydown', desbloquear);
    };
  }, []);

  const toggleSonido = useCallback(() => {
    setSonidoActivo((prev) => {
      const next = !prev;
      try { localStorage.setItem(SONIDO_KEY, String(next)); } catch { /* ignorar */ }
      if (next) reproducirSonidoAlerta();
      return next;
    });
  }, []);

  const cargar = useCallback(async () => {
    try {
      setCargando(true);
      const res = await httpClient.get('/notificaciones', { params: { limite: 50 } });
      if (res.data?.success && Array.isArray(res.data.data)) {
        const nuevoConteo = Number(res.data.noLeidas) || 0;
        // Primera carga silenciosa: solo suena si ya hubo snapshot inicial y aumentan las no leídas
        if (snapshotInicialRef.current && nuevoConteo > prevNoLeidasRef.current && sonidoActivoRef.current) {
          reproducirSonidoAlerta();
        }
        snapshotInicialRef.current = true;
        prevNoLeidasRef.current = nuevoConteo;
        setNotificaciones(res.data.data);
        setNoLeidasServidor(nuevoConteo);
      }
    } catch (err) {
      console.warn('[useNotifications] No se pudieron cargar las notificaciones:', err);
    } finally {
      setCargando(false);
    }
  }, []);

  /** Aviso del sistema operativo cuando la pestaña no está a la vista. */
  const avisarEscritorio = useCallback((n: NotificacionItem) => {
    if (!soportaAvisosEscritorio() || Notification.permission !== 'granted' || !document.hidden) return;
    try {
      const aviso = new Notification(n.titulo, { body: n.descripcion || n.modulo, tag: `cootranar-${n.id}` });
      aviso.onclick = () => {
        window.focus();
        alAbrirRef.current?.(n);
        aviso.close();
      };
    } catch {
      // Algunos navegadores móviles solo permiten avisos desde un service worker
    }
  }, []);

  useEffect(() => {
    const authToken = token || localStorage.getItem('authToken');
    if (!user || !authToken) {
      generationRef.current += 1;
      wsRef.current?.close();
      wsRef.current = null;
      setEstado('desconectado');
      return;
    }

    const gen = ++generationRef.current;
    let cerrado = false;
    let conectado = false;
    let reintentoTimer: ReturnType<typeof setTimeout> | undefined;
    let handshakeTimer: ReturnType<typeof setTimeout> | undefined;
    let watchdogTimer: ReturnType<typeof setTimeout> | undefined;
    let abortTicket: AbortController | null = null;
    let espera = BACKOFF_INICIAL_MS;

    const esVigente = () => !cerrado && generationRef.current === gen;

    const limpiarTimersSocket = () => {
      clearTimeout(handshakeTimer);
      clearTimeout(watchdogTimer);
    };

    const cerrarSocketActual = () => {
      limpiarTimersSocket();
      const ws = wsRef.current;
      wsRef.current = null;
      if (ws) {
        ws.onopen = null;
        ws.onmessage = null;
        ws.onerror = null;
        ws.onclose = null;
        try { ws.close(); } catch { /* ignorar */ }
      }
    };

    const programarReintento = () => {
      if (!esVigente()) return;
      clearTimeout(reintentoTimer);
      const delay = espera;
      espera = Math.min(espera * 2, BACKOFF_MAX_MS);
      reintentoTimer = setTimeout(() => { void conectar(); }, delay);
    };

    const armarWatchdog = (ws: WebSocket) => {
      clearTimeout(watchdogTimer);
      watchdogTimer = setTimeout(() => {
        if (!esVigente() || wsRef.current !== ws) return;
        // 60 s sin PING ni eventos → conexión zombi; cerrar y reconectar con ticket nuevo
        conectado = false;
        setEstado('desconectado');
        cerrarSocketActual();
        programarReintento();
      }, SILENCE_WATCHDOG_MS);
    };

    const solicitarTicket = async (): Promise<string | null> => {
      abortTicket?.abort();
      const controller = new AbortController();
      abortTicket = controller;
      const timer = setTimeout(() => controller.abort(), TICKET_TIMEOUT_MS);
      try {
        const res = await httpClient.post<{ ticket?: string; expiraEn?: string }>(
          '/notificaciones/ticket',
          null,
          { params: { canal: 'NOTIFICACIONES' }, signal: controller.signal }
        );
        const ticket = res.data?.ticket;
        const expiraEn = res.data?.expiraEn;
        if (!ticket || !TICKET_REGEX.test(ticket)) return null;
        if (expiraEn && !(Date.parse(expiraEn) > Date.now())) return null;
        return ticket;
      } catch {
        return null;
      } finally {
        clearTimeout(timer);
        if (abortTicket === controller) abortTicket = null;
      }
    };

    const conectar = async () => {
      if (!esVigente()) return;
      clearTimeout(reintentoTimer);
      cerrarSocketActual();
      setEstado('conectando');

      const ticket = await solicitarTicket();
      if (!esVigente()) return;
      if (!ticket) {
        conectado = false;
        setEstado('desconectado');
        programarReintento();
        return;
      }

      const wsUrl = `${getWsUrl()}?ticket=${encodeURIComponent(ticket)}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      handshakeTimer = setTimeout(() => {
        if (!esVigente() || wsRef.current !== ws || ws.readyState === WebSocket.OPEN) return;
        conectado = false;
        setEstado('desconectado');
        cerrarSocketActual();
        programarReintento();
      }, HANDSHAKE_TIMEOUT_MS);

      ws.onopen = () => {
        if (!esVigente() || wsRef.current !== ws) {
          try { ws.close(); } catch { /* ignorar */ }
          return;
        }
        clearTimeout(handshakeTimer);
        conectado = true;
        espera = BACKOFF_INICIAL_MS;
        setEstado('conectado');
        armarWatchdog(ws);
        // Reconciliar estado real por HTTP al reconectar
        void cargar();
      };

      ws.onmessage = (event) => {
        if (!esVigente() || wsRef.current !== ws) return;
        if (typeof event.data !== 'string' || event.data.length > MAX_FRAME_CHARS) return;
        let msg: any;
        try { msg = JSON.parse(event.data); } catch { return; }
        if (!msg || typeof msg !== 'object' || msg.v !== 1 || typeof msg.type !== 'string') return;

        // Cualquier frame v1 válido reinicia el watchdog de silencio (60 s)
        armarWatchdog(ws);
        espera = BACKOFF_INICIAL_MS;

        if (msg.type === 'PING') return;

        switch (msg.type) {
          case 'nueva_notificacion': {
            const nueva: NotificacionItem = msg.data;
            if (!nueva || typeof nueva.id !== 'string') return;
            let esNueva = false;
            setNotificaciones((prev) => {
              if (prev.some((n) => n.id === nueva.id)) return prev;
              esNueva = true;
              return [nueva, ...prev].slice(0, 100);
            });
            setNoLeidasServidor((n) => {
              const next = n + 1;
              prevNoLeidasRef.current = Math.max(prevNoLeidasRef.current, next);
              return next;
            });
            if (snapshotInicialRef.current && sonidoActivoRef.current && (esNueva || !nueva.leido)) {
              reproducirSonidoAlerta();
            }
            avisarEscritorio(nueva);
            break;
          }
          case 'leida':
            setNotificaciones((prev) => prev.map((n) => (n.id === String(msg.id) ? { ...n, leido: true } : n)));
            if (typeof msg.noLeidas === 'number') {
              prevNoLeidasRef.current = msg.noLeidas;
              setNoLeidasServidor(msg.noLeidas);
            }
            break;
          case 'todas_leidas':
            setNotificaciones((prev) => prev.map((n) => ({ ...n, leido: true })));
            prevNoLeidasRef.current = 0;
            setNoLeidasServidor(0);
            break;
          case 'conectado':
            if (typeof msg.noLeidas === 'number') {
              if (!snapshotInicialRef.current) {
                prevNoLeidasRef.current = msg.noLeidas;
              }
              setNoLeidasServidor(msg.noLeidas);
            }
            break;
          case 'evento':
            if (typeof msg.evento === 'string') {
              window.dispatchEvent(new CustomEvent<EventoSistema>(EVENTO_VENTANA, {
                detail: { evento: msg.evento, datos: msg.datos || {}, timestamp: msg.ocurridoEn || msg.timestamp || new Date().toISOString() },
              }));
            }
            break;
          default:
            break;
        }
      };

      ws.onclose = (ev) => {
        if (wsRef.current === ws) {
          limpiarTimersSocket();
          wsRef.current = null;
        }
        conectado = false;
        setEstado('desconectado');
        if (!esVigente() || CIERRES_SIN_RECONEXION.has(ev.code)) return;
        programarReintento();
      };

      ws.onerror = () => {
        try { ws.close(); } catch { /* ignorar */ }
      };
    };

    const reconectarYReconciliar = () => {
      if (!esVigente() || document.hidden) return;
      void cargar();
      const ws = wsRef.current;
      if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
        espera = BACKOFF_INICIAL_MS;
        void conectar();
      }
    };

    window.addEventListener('online', reconectarYReconciliar);
    document.addEventListener('visibilitychange', reconectarYReconciliar);

    void cargar();
    void conectar();

    // Polling híbrido de respaldo: 20 s si desconectado, 60 s de seguridad si conectado (solo pestaña visible)
    let ultimoPoll = Date.now();
    const pollTimer = setInterval(() => {
      if (!esVigente() || document.hidden) return;
      const intervalo = conectado ? POLL_RESPALDO_CONECTADO_MS : POLL_DESCONECTADO_MS;
      if (Date.now() - ultimoPoll >= intervalo) {
        ultimoPoll = Date.now();
        void cargar();
      }
    }, 5_000);

    // Refrescar etiquetas "Hace X min" cada minuto
    const reloj = setInterval(() => setTick((t) => t + 1), 60_000);

    return () => {
      cerrado = true;
      generationRef.current += 1;
      abortTicket?.abort();
      clearTimeout(reintentoTimer);
      clearInterval(pollTimer);
      clearInterval(reloj);
      window.removeEventListener('online', reconectarYReconciliar);
      document.removeEventListener('visibilitychange', reconectarYReconciliar);
      cerrarSocketActual();
    };
  }, [user, token, cargar, avisarEscritorio]);

  // Acciones siempre por HTTP autenticado (fuente de verdad); el Hub sincroniza las demás pestañas por WS.
  const marcarLeida = useCallback(async (id: string) => {
    let eraNoLeida = false;
    setNotificaciones((prev) => prev.map((n) => {
      if (n.id === id && !n.leido) eraNoLeida = true;
      return n.id === id ? { ...n, leido: true } : n;
    }));
    if (eraNoLeida) setNoLeidasServidor((n) => Math.max(n - 1, 0));
    try { await httpClient.patch(`/notificaciones/${id}/leido`); } catch { /* se reconcilia en la siguiente carga */ }
  }, []);

  const marcarTodasLeidas = useCallback(async () => {
    setNotificaciones((prev) => prev.map((n) => ({ ...n, leido: true })));
    setNoLeidasServidor(0);
    try { await httpClient.patch('/notificaciones/marcar-todas-leidas'); } catch { /* se reconcilia en la siguiente carga */ }
  }, []);

  /** Pide permiso para avisos de escritorio (debe llamarse desde un clic del usuario). */
  const activarAvisosEscritorio = useCallback(async () => {
    if (!soportaAvisosEscritorio() || Notification.permission !== 'default') return;
    try {
      setPermisoEscritorio(await Notification.requestPermission());
    } catch {
      // navegador sin soporte de la promesa
    }
  }, []);

  return {
    notificaciones,
    noLeidasCount: Math.max(noLeidasServidor, notificaciones.filter((n) => !n.leido).length),
    cargando,
    estado,
    marcarLeida,
    marcarTodasLeidas,
    recargar: cargar,
    permisoEscritorio,
    activarAvisosEscritorio,
    sonidoActivo,
    toggleSonido,
  };
};
