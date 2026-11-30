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
const CIERRE_SESION_EXPIRADA = 4001;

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
  return base.replace(/^http/, 'ws').replace(/\/api\/?$/, '') + '/ws';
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
 * Notificaciones del sistema en tiempo real (WebSocket nativo contra ms-notificaciones).
 * Carga el historial por REST, recibe las nuevas por WebSocket, mantiene sincronizadas las
 * pestañas del mismo usuario y se reconecta solo.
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
  const wsRef = useRef<WebSocket | null>(null);
  const alAbrirRef = useRef(alAbrir);
  alAbrirRef.current = alAbrir;
  const [, setTick] = useState(0);

  const cargar = useCallback(async () => {
    try {
      setCargando(true);
      const res = await httpClient.get('/notificaciones', { params: { limite: 50 } });
      if (res.data?.success && Array.isArray(res.data.data)) {
        setNotificaciones(res.data.data);
        setNoLeidasServidor(Number(res.data.noLeidas) || 0);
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
    if (!user || !authToken) return;

    cargar();
    let cerrado = false;
    let reintento: ReturnType<typeof setTimeout>;
    let ping: ReturnType<typeof setInterval>;
    let espera = 2000;

    const conectar = () => {
      if (cerrado) return;
      clearTimeout(reintento);
      setEstado('conectando');
      const ws = new WebSocket(`${getWsUrl()}?token=${encodeURIComponent(authToken)}`);
      wsRef.current = ws;

      ws.onopen = () => {
        setEstado('conectado');
        espera = 2000;
        ping = setInterval(() => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify({ type: 'ping' })), 25000);
        // Al reconectar se recarga para no perder lo que llegó mientras no había conexión
        cargar();
      };

      ws.onmessage = (event) => {
        let msg: any;
        try { msg = JSON.parse(event.data); } catch { return; }
        switch (msg.type) {
          case 'nueva_notificacion': {
            const nueva: NotificacionItem = msg.data;
            if (!nueva) return;
            setNotificaciones((prev) => (prev.some((n) => n.id === nueva.id) ? prev : [nueva, ...prev].slice(0, 100)));
            setNoLeidasServidor((n) => n + 1);
            avisarEscritorio(nueva);
            break;
          }
          // Lecturas hechas en otra pestaña o dispositivo del mismo usuario
          case 'leida':
            setNotificaciones((prev) => prev.map((n) => (n.id === String(msg.id) ? { ...n, leido: true } : n)));
            if (typeof msg.noLeidas === 'number') setNoLeidasServidor(msg.noLeidas);
            break;
          case 'todas_leidas':
            setNotificaciones((prev) => prev.map((n) => ({ ...n, leido: true })));
            setNoLeidasServidor(0);
            break;
          case 'conectado':
            if (typeof msg.noLeidas === 'number') setNoLeidasServidor(msg.noLeidas);
            break;
          case 'evento':
            window.dispatchEvent(new CustomEvent<EventoSistema>(EVENTO_VENTANA, {
              detail: { evento: msg.evento, datos: msg.datos || {}, timestamp: msg.timestamp },
            }));
            break;
          default:
            break;
        }
      };

      ws.onclose = (ev) => {
        clearInterval(ping);
        setEstado('desconectado');
        // Sesión vencida: no tiene sentido reintentar con el mismo token
        if (cerrado || ev.code === CIERRE_SESION_EXPIRADA) return;
        reintento = setTimeout(conectar, espera);
        espera = Math.min(espera * 2, 30000); // reintentos progresivos hasta 30 s
      };
      ws.onerror = () => ws.close();
    };

    // Al volver la red o la pestaña, reconectar enseguida en vez de esperar el reintento
    const reconectarYa = () => {
      const ws = wsRef.current;
      if (cerrado || document.hidden) return;
      if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
        espera = 2000;
        conectar();
      }
    };
    window.addEventListener('online', reconectarYa);
    document.addEventListener('visibilitychange', reconectarYa);

    conectar();
    // Refrescar los "Hace X min" cada minuto
    const reloj = setInterval(() => setTick((t) => t + 1), 60000);

    return () => {
      cerrado = true;
      clearTimeout(reintento);
      clearInterval(ping);
      clearInterval(reloj);
      window.removeEventListener('online', reconectarYa);
      document.removeEventListener('visibilitychange', reconectarYa);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [user, token, cargar, avisarEscritorio]);

  const enviarWs = (msg: object) => {
    const ws = wsRef.current;
    if (ws?.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify(msg));
    return true;
  };

  const marcarLeida = useCallback(async (id: string) => {
    let eraNoLeida = false;
    setNotificaciones((prev) => prev.map((n) => {
      if (n.id === id && !n.leido) eraNoLeida = true;
      return n.id === id ? { ...n, leido: true } : n;
    }));
    if (eraNoLeida) setNoLeidasServidor((n) => Math.max(n - 1, 0));
    // Por el socket si está abierto (más rápido); si no, por REST
    if (enviarWs({ type: 'marcar_leida', id })) return;
    try { await httpClient.patch(`/notificaciones/${id}/leido`); } catch { /* se reintenta al recargar */ }
  }, []);

  const marcarTodasLeidas = useCallback(async () => {
    setNotificaciones((prev) => prev.map((n) => ({ ...n, leido: true })));
    setNoLeidasServidor(0);
    if (enviarWs({ type: 'marcar_todas_leidas' })) return;
    try { await httpClient.patch('/notificaciones/marcar-todas-leidas'); } catch { /* se reintenta al recargar */ }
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
    // El servidor cuenta también las no leídas que no alcanzan a estar en la lista cargada
    noLeidasCount: Math.max(noLeidasServidor, notificaciones.filter((n) => !n.leido).length),
    cargando,
    estado,
    marcarLeida,
    marcarTodasLeidas,
    recargar: cargar,
    permisoEscritorio,
    activarAvisosEscritorio,
  };
};
