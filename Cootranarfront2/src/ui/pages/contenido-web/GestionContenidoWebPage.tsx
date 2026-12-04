import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Layout } from '../../components/layout/Layout';
import contenidoWebApi, {
  type ContenidoWebCompleto,
  type SlideHeroWeb,
  type ItemIconoTextoWeb,
  type FlotaItemWeb,
  type OficinaEncomiendaWeb,
} from '../../../infrastructure/services/contenidoWebApi';
import { Interruptor } from '../../components/millas/ModalesConfiguracionMillas';
import {
  C,
  FONT,
  inputStyle,
  botonPrimario,
  botonSecundario,
  botonPeligro,
  botonIcono,
} from '../../components/millas/estilosMillas';

type IdiomaEditor = 'es' | 'en';
const IdiomaEditorContext = createContext<IdiomaEditor>('es');

/**
 * Campo estilo #1 (Floating Label sobre el borde superior) + #4 (Prefijo de ícono / idioma en vivo)
 * + #5 (Filtrado automático por pestaña ES | EN sin duplicar campos).
 */
const Campo = ({
  label,
  ayuda,
  children,
  id,
  iconoPreview,
}: {
  label: string;
  ayuda?: string;
  children: React.ReactNode;
  id?: string;
  iconoPreview?: string;
}) => {
  const idiomaEditor = useContext(IdiomaEditorContext);
  const lbl = label.toLowerCase();
  const esEspanol = /\(es\)|español/.test(lbl);
  const esIngles = /\(en\)|inglés|ingles/.test(lbl);

  // Estilo #5: mostrar solo el idioma activo en campos bilingües
  if (idiomaEditor === 'es' && esIngles) return null;
  if (idiomaEditor === 'en' && esEspanol) return null;
  const esUrl = lbl.includes('url');
  const esTelefono = lbl.includes('celular') || lbl.includes('teléfono') || lbl.includes('telefono');
  const esUbicacion = lbl.includes('ciudad') || lbl.includes('dirección') || lbl.includes('direccion') || lbl.includes('sede');
  const esImagen = lbl.includes('imagen') || lbl.includes('foto');

  let prefijo: React.ReactNode = null;
  if (iconoPreview !== undefined) {
    prefijo = (
      <span
        title={`Vista previa: ${iconoPreview || 'sin ícono'}`}
        className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-900/40 text-[#0D3B8E] dark:text-blue-300 flex items-center justify-center shrink-0"
      >
        <span className="material-symbols-outlined text-[18px]">{iconoPreview.trim() || 'help_outline'}</span>
      </span>
    );
  } else if (esEspanol) {
    prefijo = (
      <span className="px-1.5 py-0.5 rounded-md bg-blue-50 dark:bg-blue-900/40 text-[#0D3B8E] dark:text-blue-300 text-[10px] font-extrabold tracking-wide shrink-0 mt-0.5">
        ES
      </span>
    );
  } else if (esIngles) {
    prefijo = (
      <span className="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-extrabold tracking-wide shrink-0 mt-0.5">
        EN
      </span>
    );
  } else if (esUrl) {
    prefijo = <span className="material-symbols-outlined text-[17px] text-slate-400 shrink-0">link</span>;
  } else if (esTelefono) {
    prefijo = <span className="material-symbols-outlined text-[17px] text-slate-400 shrink-0">call</span>;
  } else if (esUbicacion) {
    prefijo = <span className="material-symbols-outlined text-[17px] text-slate-400 shrink-0">location_on</span>;
  } else if (esImagen) {
    prefijo = <span className="material-symbols-outlined text-[17px] text-[#0D3B8E] dark:text-blue-400 shrink-0">image</span>;
  }

  return (
    <div className="pt-2">
      <div className="cms-float-box">
        <label htmlFor={id} className="cms-float-label">
          {label}
        </label>
        {prefijo}
        <div className="flex-1 min-w-0">{children}</div>
      </div>
      {ayuda && (
        <p className="mt-1 mb-0 ml-1 text-[11px] text-slate-400 dark:text-slate-500 leading-snug">
          {ayuda}
        </p>
      )}
    </div>
  );
};

type Pestania =
  | 'home'
  | 'mision-vision'
  | 'sistema-calidad'
  | 'transporte-pasajeros'
  | 'transporte-encomiendas'
  | 'paginas-footer';

const PESTANIAS: Array<{ id: Pestania; label: string; icono: string; descripcion: string }> = [
  {
    id: 'home',
    label: 'Portada y Carrusel',
    icono: 'view_carousel',
    descripcion: 'Galería principal del Home, titulares en 3 colores y animación inicial (Splash)',
  },
  {
    id: 'mision-vision',
    label: 'Misión y Visión',
    icono: 'flag',
    descripcion: 'Encabezado de Quiénes Somos, Misión, Visión y los compromisos de mejora continua',
  },
  {
    id: 'sistema-calidad',
    label: 'Sistema de Calidad',
    icono: 'verified',
    descripcion: 'Política de calidad institucional y objetivos del Sistema de Gestión',
  },
  {
    id: 'transporte-pasajeros',
    label: 'Transporte de Pasajeros',
    icono: 'directions_bus',
    descripcion: 'Descripción del parque automotor y tarjetas de categorías de flota',
  },
  {
    id: 'transporte-encomiendas',
    label: 'Transporte de Encomiendas',
    icono: 'local_shipping',
    descripcion: 'Presentación de carga, directorio de oficinas y listado de rutas autorizadas',
  },
  {
    id: 'paginas-footer',
    label: 'Páginas y Redes',
    icono: 'public',
    descripcion: 'Encabezados de Viajes y Encomiendas, marquesina y enlaces de redes del Footer',
  },
];

const textareaStyle: React.CSSProperties = {
  ...inputStyle,
  minHeight: '78px',
  resize: 'vertical',
  lineHeight: 1.45,
};

const Tarjeta = ({
  titulo,
  descripcion,
  accion,
  children,
}: {
  titulo: string;
  descripcion?: string;
  accion?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <div className="rounded-2xl bg-white dark:bg-[#141418] border border-slate-200/80 dark:border-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
    <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap">
      <div>
        <h3 className="m-0 text-[15px] font-bold text-slate-900 dark:text-slate-100 tracking-tight">
          {titulo}
        </h3>
        {descripcion && (
          <p className="mt-0.5 mb-0 text-xs text-slate-500 dark:text-slate-400">
            {descripcion}
          </p>
        )}
      </div>
      {accion}
    </div>
    <div className="p-5">{children}</div>
  </div>
);

const mensajeError = (err: unknown, porDefecto: string) => {
  const e = err as { response?: { data?: { message?: string } } };
  return e?.response?.data?.message || porDefecto;
};

export const GestionContenidoWebPage = () => {
  const [pestania, setPestania] = useState<Pestania>('home');
  const [idiomaEditor, setIdiomaEditor] = useState<IdiomaEditor>('es');
  const [slideAbiertoIdx, setSlideAbiertoIdx] = useState<number | null>(0);
  const [datos, setDatos] = useState<ContenidoWebCompleto | null>(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [subiendoSlideIdx, setSubiendoSlideIdx] = useState<number | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);

  const avisar = (tipo: 'ok' | 'error', texto: string) => {
    setMensaje({ tipo, texto });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cargar = useCallback(async () => {
    setCargando(true);
    setErrorCarga(null);
    try {
      const res = await contenidoWebApi.obtener();
      setDatos(res.data.data);
    } catch (err) {
      setErrorCarga(mensajeError(err, 'No se pudo cargar el contenido de la plataforma web.'));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  useEffect(() => {
    if (!mensaje) return;
    const t = setTimeout(() => setMensaje(null), 5500);
    return () => clearTimeout(t);
  }, [mensaje]);

  const guardarCambios = async () => {
    if (!datos) return;
    setGuardando(true);
    try {
      const res = await contenidoWebApi.guardar(datos);
      setDatos(res.data.data);
      avisar(
        'ok',
        'Contenido web guardado correctamente. Los cambios ya están publicados en la plataforma pública.'
      );
    } catch (err) {
      avisar('error', mensajeError(err, 'No se pudieron guardar los cambios.'));
    } finally {
      setGuardando(false);
    }
  };

  const restaurarPredeterminado = async () => {
    if (
      !window.confirm(
        '¿Restaurar todos los textos e imágenes del sitio público a los valores originales de Cootranar?'
      )
    ) {
      return;
    }
    setGuardando(true);
    try {
      const res = await contenidoWebApi.restaurar();
      setDatos(res.data.data);
      avisar('ok', 'Se restauraron los contenidos originales de la plataforma pública.');
    } catch (err) {
      avisar('error', mensajeError(err, 'No se pudo restaurar el contenido predeterminado.'));
    } finally {
      setGuardando(false);
    }
  };

  // ── Helpers de edición para Home / Carrusel ────────────────────────────────
  const actualizarSlide = (idx: number, cambios: Partial<SlideHeroWeb>) => {
    if (!datos) return;
    const nuevos = datos.home.slides.map((s, i) => (i === idx ? { ...s, ...cambios } : s));
    setDatos({ ...datos, home: { ...datos.home, slides: nuevos } });
  };

  const agregarSlide = () => {
    if (!datos) return;
    const nuevo: SlideHeroWeb = {
      id: `slide-${Date.now()}`,
      claveImagen: 'bus',
      urlImagen: null,
      linea1Es: 'Nuevo titular',
      linea1En: 'New headline',
      linea2Es: 'línea destacada',
      linea2En: 'highlighted line',
      pastillaEs: 'en Cootranar.',
      pastillaEn: 'at Cootranar.',
      descripcionEs: 'Descripción de la diapositiva para los usuarios de la plataforma.',
      descripcionEn: 'Slide description for platform users.',
      activo: true,
    };
    setDatos({ ...datos, home: { ...datos.home, slides: [...datos.home.slides, nuevo] } });
    setSlideAbiertoIdx(datos.home.slides.length);
  };

  const eliminarSlide = (idx: number) => {
    if (!datos) return;
    if (datos.home.slides.length <= 1) {
      avisar('error', 'El carrusel debe tener al menos una diapositiva.');
      return;
    }
    const nuevos = datos.home.slides.filter((_, i) => i !== idx);
    setDatos({ ...datos, home: { ...datos.home, slides: nuevos } });
  };

  const moverSlide = (idx: number, dir: -1 | 1) => {
    if (!datos) return;
    const destino = idx + dir;
    if (destino < 0 || destino >= datos.home.slides.length) return;
    const copia = [...datos.home.slides];
    const [item] = copia.splice(idx, 1);
    copia.splice(destino, 0, item);
    setDatos({ ...datos, home: { ...datos.home, slides: copia } });
  };

  const subirImagenSlide = async (idx: number, file?: File | null) => {
    if (!file || !datos) return;
    setSubiendoSlideIdx(idx);
    try {
      const res = await contenidoWebApi.subirImagen(file);
      actualizarSlide(idx, { claveImagen: 'custom', urlImagen: res.data.data.url });
      avisar('ok', 'Imagen subida correctamente. Recuerda pulsar "Guardar cambios" para publicarla.');
    } catch (err) {
      avisar('error', mensajeError(err, 'No se pudo subir la imagen.'));
    } finally {
      setSubiendoSlideIdx(null);
    }
  };

  // ── Helpers para listas de Quiénes Somos ───────────────────────────────────
  const actualizarCompromiso = (idx: number, cambios: Partial<ItemIconoTextoWeb>) => {
    if (!datos) return;
    const lista = datos.quienesSomos.misionVision.compromisos.map((c, i) =>
      i === idx ? { ...c, ...cambios } : c
    );
    setDatos({
      ...datos,
      quienesSomos: {
        ...datos.quienesSomos,
        misionVision: { ...datos.quienesSomos.misionVision, compromisos: lista },
      },
    });
  };

  const agregarCompromiso = () => {
    if (!datos) return;
    const lista = [
      ...datos.quienesSomos.misionVision.compromisos,
      { icon: 'verified', textoEs: 'Nuevo compromiso institucional.', textoEn: 'New institutional commitment.' },
    ];
    setDatos({
      ...datos,
      quienesSomos: {
        ...datos.quienesSomos,
        misionVision: { ...datos.quienesSomos.misionVision, compromisos: lista },
      },
    });
  };

  const eliminarCompromiso = (idx: number) => {
    if (!datos) return;
    const lista = datos.quienesSomos.misionVision.compromisos.filter((_, i) => i !== idx);
    setDatos({
      ...datos,
      quienesSomos: {
        ...datos.quienesSomos,
        misionVision: { ...datos.quienesSomos.misionVision, compromisos: lista },
      },
    });
  };

  const actualizarObjetivo = (idx: number, cambios: Partial<ItemIconoTextoWeb>) => {
    if (!datos) return;
    const lista = datos.quienesSomos.sistemaCalidad.objetivos.map((o, i) =>
      i === idx ? { ...o, ...cambios } : o
    );
    setDatos({
      ...datos,
      quienesSomos: {
        ...datos.quienesSomos,
        sistemaCalidad: { ...datos.quienesSomos.sistemaCalidad, objetivos: lista },
      },
    });
  };

  const agregarObjetivo = () => {
    if (!datos) return;
    const lista = [
      ...datos.quienesSomos.sistemaCalidad.objetivos,
      { icon: 'task_alt', textoEs: 'Nuevo objetivo de calidad.', textoEn: 'New quality objective.' },
    ];
    setDatos({
      ...datos,
      quienesSomos: {
        ...datos.quienesSomos,
        sistemaCalidad: { ...datos.quienesSomos.sistemaCalidad, objetivos: lista },
      },
    });
  };

  const eliminarObjetivo = (idx: number) => {
    if (!datos) return;
    const lista = datos.quienesSomos.sistemaCalidad.objetivos.filter((_, i) => i !== idx);
    setDatos({
      ...datos,
      quienesSomos: {
        ...datos.quienesSomos,
        sistemaCalidad: { ...datos.quienesSomos.sistemaCalidad, objetivos: lista },
      },
    });
  };

  const actualizarFlota = (idx: number, cambios: Partial<FlotaItemWeb>) => {
    if (!datos) return;
    const lista = datos.quienesSomos.transportePasajeros.flota.map((f, i) =>
      i === idx ? { ...f, ...cambios } : f
    );
    setDatos({
      ...datos,
      quienesSomos: {
        ...datos.quienesSomos,
        transportePasajeros: { ...datos.quienesSomos.transportePasajeros, flota: lista },
      },
    });
  };

  const agregarCategoriaFlota = () => {
    if (!datos) return;
    const nueva: FlotaItemWeb = {
      nombre: 'Nueva Línea de Vehículos',
      subtituloEs: 'Servicio Especial',
      subtituloEn: 'Special Service',
      icon: 'directions_bus',
      destacado: false,
      caracteristicasEs: [
        { icon: 'airline_seat_recline_extra', texto: 'Sillas reclinables' },
        { icon: 'wifi', texto: 'GPS, WIFI' },
      ],
      caracteristicasEn: [
        { icon: 'airline_seat_recline_extra', texto: 'Reclining seats' },
        { icon: 'wifi', texto: 'GPS, WIFI' },
      ],
    };
    setDatos({
      ...datos,
      quienesSomos: {
        ...datos.quienesSomos,
        transportePasajeros: {
          ...datos.quienesSomos.transportePasajeros,
          flota: [...datos.quienesSomos.transportePasajeros.flota, nueva],
        },
      },
    });
  };

  const eliminarCategoriaFlota = (idx: number) => {
    if (!datos) return;
    const lista = datos.quienesSomos.transportePasajeros.flota.filter((_, i) => i !== idx);
    setDatos({
      ...datos,
      quienesSomos: {
        ...datos.quienesSomos,
        transportePasajeros: { ...datos.quienesSomos.transportePasajeros, flota: lista },
      },
    });
  };

  const actualizarOficinaEncomienda = (idx: number, cambios: Partial<OficinaEncomiendaWeb>) => {
    if (!datos) return;
    const lista = datos.quienesSomos.transporteEncomiendas.oficinas.map((o, i) =>
      i === idx ? { ...o, ...cambios } : o
    );
    setDatos({
      ...datos,
      quienesSomos: {
        ...datos.quienesSomos,
        transporteEncomiendas: { ...datos.quienesSomos.transporteEncomiendas, oficinas: lista },
      },
    });
  };

  const agregarOficinaEncomienda = () => {
    if (!datos) return;
    const nueva: OficinaEncomiendaWeb = {
      ciudad: 'Pasto',
      sedeEs: 'Nueva Sede',
      sedeEn: 'New Office',
      direccion: 'Dirección de la oficina',
      celular: '314 000 0000',
    };
    setDatos({
      ...datos,
      quienesSomos: {
        ...datos.quienesSomos,
        transporteEncomiendas: {
          ...datos.quienesSomos.transporteEncomiendas,
          oficinas: [...datos.quienesSomos.transporteEncomiendas.oficinas, nueva],
        },
      },
    });
  };

  const eliminarOficinaEncomienda = (idx: number) => {
    if (!datos) return;
    const lista = datos.quienesSomos.transporteEncomiendas.oficinas.filter((_, i) => i !== idx);
    setDatos({
      ...datos,
      quienesSomos: {
        ...datos.quienesSomos,
        transporteEncomiendas: { ...datos.quienesSomos.transporteEncomiendas, oficinas: lista },
      },
    });
  };

  const pestaniaActual = PESTANIAS.find((p) => p.id === pestania)!;

  return (
    <Layout>
      <div className="max-w-[1380px] mx-auto space-y-5">
        {/* Cabecera limpia y acciones globales */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200/80 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100 tracking-tight m-0">
              Editor de Sitio Público
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-0">
              Administra textos, carrusel, secciones de <strong>Quiénes Somos</strong>, directorios y enlaces de la plataforma E-commerce.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Selector de idioma #5: ES | EN */}
            <div
              role="group"
              aria-label="Idioma de edición"
              className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700"
            >
              <button
                type="button"
                onClick={() => setIdiomaEditor('es')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  idiomaEditor === 'es'
                    ? 'bg-[#0D3B8E] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                ES · Español
              </button>
              <button
                type="button"
                onClick={() => setIdiomaEditor('en')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  idiomaEditor === 'en'
                    ? 'bg-[#0D3B8E] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                EN · English
              </button>
            </div>

            <button
              type="button"
              onClick={restaurarPredeterminado}
              disabled={guardando || cargando}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold disabled:opacity-50 cursor-pointer transition-colors"
            >
              <span className="material-symbols-outlined text-[17px]">restart_alt</span>
              Restaurar
            </button>

            <button
              type="button"
              onClick={guardarCambios}
              disabled={guardando || cargando || !datos}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D3B8E] hover:bg-[#092C6B] text-white text-xs font-bold disabled:opacity-50 cursor-pointer transition-colors shadow-xs"
            >
              <span className="material-symbols-outlined text-[17px]">save</span>
              {guardando ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </div>
        </div>

        {mensaje && (
          <div
            className={`px-4 py-3 rounded-xl text-xs font-semibold border flex items-center gap-2.5 ${
              mensaje.tipo === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                : 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">
              {mensaje.tipo === 'ok' ? 'check_circle' : 'error'}
            </span>
            {mensaje.texto}
          </div>
        )}

        {/* Layout CMS en 2 columnas: navegación lateral de secciones + editor */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Navegación vertical limpia (sin textos cortados) */}
          <aside className="lg:col-span-3 lg:sticky lg:top-4 space-y-3">
            <nav
              role="tablist"
              aria-label="Secciones del contenido web"
              className="p-2 rounded-2xl bg-white dark:bg-[#141418] border border-slate-200/80 dark:border-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex lg:flex-col gap-1 overflow-x-auto no-scrollbar"
            >
              {PESTANIAS.map((t) => {
                const activa = pestania === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={activa}
                    onClick={() => setPestania(t.id)}
                    className={`px-3 py-2.5 rounded-xl text-left flex items-center gap-2.5 text-[13px] transition-colors cursor-pointer shrink-0 lg:w-full ${
                      activa
                        ? 'bg-blue-50 dark:bg-blue-900/30 text-[#0D3B8E] dark:text-blue-300 font-bold'
                        : 'text-slate-600 dark:text-slate-300 font-medium hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-[19px] shrink-0 ${
                        activa ? 'text-[#0D3B8E] dark:text-blue-400' : 'text-slate-400'
                      }`}
                    >
                      {t.icono}
                    </span>
                    <span className="whitespace-nowrap lg:whitespace-normal">{t.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Descripción completa de la sección activa */}
            <div className="hidden lg:block px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800">
              <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                {pestaniaActual.label}
              </div>
              <p className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-1 mb-0 leading-relaxed">
                {pestaniaActual.descripcion}
              </p>
            </div>
          </aside>

          {/* Área de edición principal */}
          <IdiomaEditorContext.Provider value={idiomaEditor}>
          <div className="lg:col-span-9 space-y-5 min-w-0 cms-form-surface">

      {cargando && (
        <div className="py-16 px-6 text-center rounded-2xl bg-white dark:bg-[#141418] border border-slate-200/80 dark:border-slate-800 text-xs text-slate-500">
          Cargando contenido de las páginas públicas...
        </div>
      )}

      {!cargando && errorCarga && (
        <div className="p-5 rounded-2xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs flex justify-between items-center gap-3 flex-wrap">
          <div>
            <strong>Error al cargar:</strong> {errorCarga}
          </div>
          <button type="button" onClick={cargar} style={botonSecundario}>
            Reintentar
          </button>
        </div>
      )}

      {!cargando && !errorCarga && datos && (
        <div role="tabpanel" aria-label={pestaniaActual.label} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {/* ═══════════════════════════════════════════════════════════════════════
              1. PORTADA Y CARRUSEL (HOME)
             ═══════════════════════════════════════════════════════════════════════ */}
          {pestania === 'home' && (
            <>
              <Tarjeta
                titulo="Animación Inicial (Splash Screen del Cóndor)"
                descripcion="Configura la pantalla de bienvenida animada cuando el usuario abre la plataforma"
              >
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
                  <Interruptor
                    id="splash-activo"
                    label="Mostrar animación del Cóndor al iniciar"
                    ayuda="Si se desactiva, el visitante entra directamente al Home sin ver la introducción."
                    valor={datos.home.splashActivo}
                    onChange={(v) => setDatos({ ...datos, home: { ...datos.home, splashActivo: v } })}
                  />
                  <Campo label="Subtítulo línea 1 (Splash)" id="splash-sub1">
                    <input
                      id="splash-sub1"
                      style={inputStyle}
                      value={datos.home.splashSubtitulo1}
                      onChange={(e) =>
                        setDatos({ ...datos, home: { ...datos.home, splashSubtitulo1: e.target.value } })
                      }
                    />
                  </Campo>
                  <Campo label="Subtítulo línea 2 (Splash)" id="splash-sub2">
                    <input
                      id="splash-sub2"
                      style={inputStyle}
                      value={datos.home.splashSubtitulo2}
                      onChange={(e) =>
                        setDatos({ ...datos, home: { ...datos.home, splashSubtitulo2: e.target.value } })
                      }
                    />
                  </Campo>
                </div>
              </Tarjeta>

              <Tarjeta
                titulo={`Diapositivas del Carrusel Principal (${datos.home.slides.length})`}
                descripcion="Cada diapositiva muestra un titular en 3 líneas (blanco + naranja + pastilla roja), descripción e imagen de fondo."
                accion={
                  <button type="button" onClick={agregarSlide} style={botonPrimario()}>
                    <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                      add_photo_alternate
                    </span>
                    Agregar diapositiva
                  </button>
                }
              >
                <div className="space-y-3">
                  {datos.home.slides.map((slide, idx) => {
                    const abierta = slideAbiertoIdx === idx;
                    return (
                    <div
                      key={slide.id || idx}
                      className={`rounded-xl border transition-colors ${
                        slide.activo
                          ? 'bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800'
                          : 'bg-slate-50/70 dark:bg-slate-900/30 border-slate-200/70 dark:border-slate-800/60 opacity-85'
                      }`}
                    >
                      <div className="px-4 py-3 flex items-center justify-between gap-2.5 flex-wrap">
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => setSlideAbiertoIdx(abierta ? null : idx)}
                            className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[18px] text-slate-400">
                              {abierta ? 'expand_less' : 'expand_more'}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900/40 text-[#0D3B8E] dark:text-blue-300 text-[11px] font-bold shrink-0">
                              Slide #{idx + 1}
                            </span>
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                              {slide.linea1Es || 'Sin título'} {slide.linea2Es || ''}
                            </span>
                          </button>

                          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 cursor-pointer shrink-0 ml-1">
                            <input
                              type="checkbox"
                              checked={slide.activo}
                              onChange={(e) => actualizarSlide(idx, { activo: e.target.checked })}
                              className="accent-[#0D3B8E]"
                            />
                            Visible
                          </label>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => moverSlide(idx, -1)}
                            disabled={idx === 0}
                            style={botonIcono}
                            title="Subir orden"
                          >
                            <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
                              arrow_upward
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => moverSlide(idx, 1)}
                            disabled={idx === datos.home.slides.length - 1}
                            style={botonIcono}
                            title="Bajar orden"
                          >
                            <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
                              arrow_downward
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => eliminarSlide(idx)}
                            style={botonPeligro}
                            title="Eliminar diapositiva"
                          >
                            <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
                              delete
                            </span>
                            Eliminar
                          </button>
                        </div>
                      </div>

                      {abierta && (
                      <div className="px-4 pb-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                      {/* Selector de imagen */}
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                          gap: '12px',
                          marginBottom: '14px',
                        }}
                      >
                        <Campo label="Imagen de fondo" ayuda="Puedes usar una imagen integrada o subir una foto nueva">
                          <select
                            style={inputStyle}
                            value={slide.claveImagen}
                            onChange={(e) =>
                              actualizarSlide(idx, {
                                claveImagen: e.target.value as SlideHeroWeb['claveImagen'],
                              })
                            }
                          >
                            <option value="confort">Confort Interior (Silletería de lujo)</option>
                            <option value="bus">Bus Exterior Cootranar (Carretera)</option>
                            <option value="encomiendas">Encomiendas y Carga (Agencia)</option>
                            <option value="custom">Imagen personalizada (URL / Subida)</option>
                          </select>
                        </Campo>

                        <Campo label="Subir foto personalizada" ayuda="Formatos JPG, PNG o WEBP">
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <label
                              style={{
                                ...botonSecundario,
                                padding: '8px 12px',
                                fontSize: '12.5px',
                                cursor: subiendoSlideIdx === idx ? 'wait' : 'pointer',
                              }}
                            >
                              <span className="material-symbols-outlined" style={{ fontSize: '17px' }}>
                                upload_file
                              </span>
                              {subiendoSlideIdx === idx ? 'Subiendo...' : 'Subir archivo'}
                              <input
                                type="file"
                                accept="image/*"
                                style={{ display: 'none' }}
                                disabled={subiendoSlideIdx === idx}
                                onChange={(e) => subirImagenSlide(idx, e.target.files?.[0])}
                              />
                            </label>
                            {slide.urlImagen && (
                              <span style={{ fontSize: '11.5px', color: C.success, fontWeight: 700, fontFamily: FONT }}>
                                Imagen personalizada activa
                              </span>
                            )}
                          </div>
                        </Campo>

                        {slide.claveImagen === 'custom' && (
                          <Campo label="URL de imagen personalizada">
                            <input
                              style={inputStyle}
                              placeholder="https://..."
                              value={slide.urlImagen || ''}
                              onChange={(e) => actualizarSlide(idx, { urlImagen: e.target.value || null })}
                            />
                          </Campo>
                        )}
                      </div>

                      {/* Textos en Español e Inglés */}
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                          gap: '12px',
                          marginBottom: '12px',
                        }}
                      >
                        <Campo label="Línea 1 · Texto blanco (ES)">
                          <input
                            style={inputStyle}
                            value={slide.linea1Es}
                            onChange={(e) => actualizarSlide(idx, { linea1Es: e.target.value })}
                          />
                        </Campo>
                        <Campo label="Línea 2 · Texto naranja (ES)">
                          <input
                            style={inputStyle}
                            value={slide.linea2Es}
                            onChange={(e) => actualizarSlide(idx, { linea2Es: e.target.value })}
                          />
                        </Campo>
                        <Campo label="Línea 3 · Pastilla roja (ES)">
                          <input
                            style={inputStyle}
                            value={slide.pastillaEs}
                            onChange={(e) => actualizarSlide(idx, { pastillaEs: e.target.value })}
                          />
                        </Campo>
                      </div>

                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                          gap: '12px',
                          marginBottom: '12px',
                        }}
                      >
                        <Campo label="Línea 1 · Texto blanco (EN)">
                          <input
                            style={inputStyle}
                            value={slide.linea1En}
                            onChange={(e) => actualizarSlide(idx, { linea1En: e.target.value })}
                          />
                        </Campo>
                        <Campo label="Línea 2 · Texto naranja (EN)">
                          <input
                            style={inputStyle}
                            value={slide.linea2En}
                            onChange={(e) => actualizarSlide(idx, { linea2En: e.target.value })}
                          />
                        </Campo>
                        <Campo label="Línea 3 · Pastilla roja (EN)">
                          <input
                            style={inputStyle}
                            value={slide.pastillaEn}
                            onChange={(e) => actualizarSlide(idx, { pastillaEn: e.target.value })}
                          />
                        </Campo>
                      </div>

                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                          gap: '12px',
                        }}
                      >
                        <Campo label="Descripción (Español)">
                          <textarea
                            style={textareaStyle}
                            value={slide.descripcionEs}
                            onChange={(e) => actualizarSlide(idx, { descripcionEs: e.target.value })}
                          />
                        </Campo>
                        <Campo label="Descripción (Inglés)">
                          <textarea
                            style={textareaStyle}
                            value={slide.descripcionEn}
                            onChange={(e) => actualizarSlide(idx, { descripcionEn: e.target.value })}
                          />
                        </Campo>
                      </div>
                      </div>
                      )}
                    </div>
                    );
                  })}
                </div>
              </Tarjeta>
            </>
          )}

          {/* ═══════════════════════════════════════════════════════════════════════
              2. MISIÓN Y VISIÓN (QUIÉNES SOMOS)
             ═══════════════════════════════════════════════════════════════════════ */}
          {pestania === 'mision-vision' && (
            <>
              <Tarjeta
                titulo="Encabezado de la página Quiénes Somos"
                descripcion="Banner superior que aparece en las 4 subpáginas de Quiénes Somos"
              >
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
                  <Campo label="Etiqueta superior (ES)">
                    <input
                      style={inputStyle}
                      value={datos.quienesSomos.encabezado.etiquetaEs}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          quienesSomos: {
                            ...datos.quienesSomos,
                            encabezado: { ...datos.quienesSomos.encabezado, etiquetaEs: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="Etiqueta superior (EN)">
                    <input
                      style={inputStyle}
                      value={datos.quienesSomos.encabezado.etiquetaEn}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          quienesSomos: {
                            ...datos.quienesSomos,
                            encabezado: { ...datos.quienesSomos.encabezado, etiquetaEn: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="Título principal (ES)">
                    <input
                      style={inputStyle}
                      value={datos.quienesSomos.encabezado.tituloEs}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          quienesSomos: {
                            ...datos.quienesSomos,
                            encabezado: { ...datos.quienesSomos.encabezado, tituloEs: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="Título principal (EN)">
                    <input
                      style={inputStyle}
                      value={datos.quienesSomos.encabezado.tituloEn}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          quienesSomos: {
                            ...datos.quienesSomos,
                            encabezado: { ...datos.quienesSomos.encabezado, tituloEn: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="Subtítulo (ES)">
                    <textarea
                      style={textareaStyle}
                      value={datos.quienesSomos.encabezado.subtituloEs}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          quienesSomos: {
                            ...datos.quienesSomos,
                            encabezado: { ...datos.quienesSomos.encabezado, subtituloEs: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="Subtítulo (EN)">
                    <textarea
                      style={textareaStyle}
                      value={datos.quienesSomos.encabezado.subtituloEn}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          quienesSomos: {
                            ...datos.quienesSomos,
                            encabezado: { ...datos.quienesSomos.encabezado, subtituloEn: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                </div>
              </Tarjeta>

              <Tarjeta titulo="Misión y Visión Institucional" descripcion="Textos principales del primer submenú de Quiénes Somos">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px' }}>
                  <Campo label="Misión (Español)">
                    <textarea
                      style={{ ...textareaStyle, minHeight: '110px' }}
                      value={datos.quienesSomos.misionVision.misionEs}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          quienesSomos: {
                            ...datos.quienesSomos,
                            misionVision: { ...datos.quienesSomos.misionVision, misionEs: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="Misión (Inglés)">
                    <textarea
                      style={{ ...textareaStyle, minHeight: '110px' }}
                      value={datos.quienesSomos.misionVision.misionEn}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          quienesSomos: {
                            ...datos.quienesSomos,
                            misionVision: { ...datos.quienesSomos.misionVision, misionEn: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="Visión (Español)">
                    <textarea
                      style={{ ...textareaStyle, minHeight: '110px' }}
                      value={datos.quienesSomos.misionVision.visionEs}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          quienesSomos: {
                            ...datos.quienesSomos,
                            misionVision: { ...datos.quienesSomos.misionVision, visionEs: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="Visión (Inglés)">
                    <textarea
                      style={{ ...textareaStyle, minHeight: '110px' }}
                      value={datos.quienesSomos.misionVision.visionEn}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          quienesSomos: {
                            ...datos.quienesSomos,
                            misionVision: { ...datos.quienesSomos.misionVision, visionEn: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                </div>
              </Tarjeta>

              <Tarjeta
                titulo={`Nuestro Compromiso (${datos.quienesSomos.misionVision.compromisos.length} pilares)`}
                descripcion="Tarjetas de principios y mejora continua que aparecen debajo de Misión y Visión"
                accion={
                  <button type="button" onClick={agregarCompromiso} style={botonPrimario()}>
                    <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                      add
                    </span>
                    Agregar compromiso
                  </button>
                }
              >
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px', marginBottom: '16px' }}>
                  <Campo label="Encabezado de compromisos (ES)">
                    <textarea
                      style={textareaStyle}
                      value={datos.quienesSomos.misionVision.compromisosTituloEs}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          quienesSomos: {
                            ...datos.quienesSomos,
                            misionVision: {
                              ...datos.quienesSomos.misionVision,
                              compromisosTituloEs: e.target.value,
                            },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="Encabezado de compromisos (EN)">
                    <textarea
                      style={textareaStyle}
                      value={datos.quienesSomos.misionVision.compromisosTituloEn}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          quienesSomos: {
                            ...datos.quienesSomos,
                            misionVision: {
                              ...datos.quienesSomos.misionVision,
                              compromisosTituloEn: e.target.value,
                            },
                          },
                        })
                      }
                    />
                  </Campo>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {datos.quienesSomos.misionVision.compromisos.map((item, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '200px 1fr auto',
                        gap: '10px',
                        alignItems: 'center',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        border: `1px solid ${C.outlineVariant}`,
                      }}
                    >
                      <Campo label="Ícono Material" iconoPreview={item.icon}>
                        <input
                          style={inputStyle}
                          value={item.icon}
                          onChange={(e) => actualizarCompromiso(idx, { icon: e.target.value })}
                        />
                      </Campo>
                      <Campo label="Texto (Español)">
                        <input
                          style={inputStyle}
                          value={item.textoEs}
                          onChange={(e) => actualizarCompromiso(idx, { textoEs: e.target.value })}
                        />
                      </Campo>
                      <Campo label="Texto (Inglés)">
                        <input
                          style={inputStyle}
                          value={item.textoEn}
                          onChange={(e) => actualizarCompromiso(idx, { textoEn: e.target.value })}
                        />
                      </Campo>
                      <button
                        type="button"
                        onClick={() => eliminarCompromiso(idx)}
                        style={{ ...botonPeligro, marginTop: '18px' }}
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
                          delete
                        </span>
                      </button>
                    </div>
                  ))}
                </div>
              </Tarjeta>
            </>
          )}

          {/* ═══════════════════════════════════════════════════════════════════════
              3. SISTEMA DE CALIDAD
             ═══════════════════════════════════════════════════════════════════════ */}
          {pestania === 'sistema-calidad' && (
            <>
              <Tarjeta titulo="Política del Sistema de Calidad" descripcion="Texto oficial de la Política de Calidad de Cootranar Ltda.">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px' }}>
                  <Campo label="Política (Español)">
                    <textarea
                      style={{ ...textareaStyle, minHeight: '115px' }}
                      value={datos.quienesSomos.sistemaCalidad.politicaEs}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          quienesSomos: {
                            ...datos.quienesSomos,
                            sistemaCalidad: {
                              ...datos.quienesSomos.sistemaCalidad,
                              politicaEs: e.target.value,
                            },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="Política (Inglés)">
                    <textarea
                      style={{ ...textareaStyle, minHeight: '115px' }}
                      value={datos.quienesSomos.sistemaCalidad.politicaEn}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          quienesSomos: {
                            ...datos.quienesSomos,
                            sistemaCalidad: {
                              ...datos.quienesSomos.sistemaCalidad,
                              politicaEn: e.target.value,
                            },
                          },
                        })
                      }
                    />
                  </Campo>
                </div>
              </Tarjeta>

              <Tarjeta
                titulo={`Objetivos de Calidad (${datos.quienesSomos.sistemaCalidad.objetivos.length})`}
                descripcion="Metas institucionales del Sistema de Gestión de Calidad"
                accion={
                  <button type="button" onClick={agregarObjetivo} style={botonPrimario()}>
                    <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                      add
                    </span>
                    Agregar objetivo
                  </button>
                }
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {datos.quienesSomos.sistemaCalidad.objetivos.map((obj, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '200px 1fr auto',
                        gap: '10px',
                        alignItems: 'center',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        border: `1px solid ${C.outlineVariant}`,
                      }}
                    >
                      <Campo label="Ícono Material" iconoPreview={obj.icon}>
                        <input
                          style={inputStyle}
                          value={obj.icon}
                          onChange={(e) => actualizarObjetivo(idx, { icon: e.target.value })}
                        />
                      </Campo>
                      <Campo label="Objetivo (Español)">
                        <input
                          style={inputStyle}
                          value={obj.textoEs}
                          onChange={(e) => actualizarObjetivo(idx, { textoEs: e.target.value })}
                        />
                      </Campo>
                      <Campo label="Objetivo (Inglés)">
                        <input
                          style={inputStyle}
                          value={obj.textoEn}
                          onChange={(e) => actualizarObjetivo(idx, { textoEn: e.target.value })}
                        />
                      </Campo>
                      <button
                        type="button"
                        onClick={() => eliminarObjetivo(idx)}
                        style={{ ...botonPeligro, marginTop: '18px' }}
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
                          delete
                        </span>
                      </button>
                    </div>
                  ))}
                </div>
              </Tarjeta>
            </>
          )}

          {/* ═══════════════════════════════════════════════════════════════════════
              4. TRANSPORTE DE PASAJEROS
             ═══════════════════════════════════════════════════════════════════════ */}
          {pestania === 'transporte-pasajeros' && (
            <>
              <Tarjeta
                titulo="Presentación del Parque Automotor y Talento Humano"
                descripcion="Párrafos introductorios de la página Transporte de Pasajeros"
              >
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px' }}>
                  <Campo label="Párrafo 1 · Parque automotor y CDA (ES)">
                    <textarea
                      style={{ ...textareaStyle, minHeight: '110px' }}
                      value={datos.quienesSomos.transportePasajeros.parrafo1Es}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          quienesSomos: {
                            ...datos.quienesSomos,
                            transportePasajeros: {
                              ...datos.quienesSomos.transportePasajeros,
                              parrafo1Es: e.target.value,
                            },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="Párrafo 1 · Parque automotor y CDA (EN)">
                    <textarea
                      style={{ ...textareaStyle, minHeight: '110px' }}
                      value={datos.quienesSomos.transportePasajeros.parrafo1En}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          quienesSomos: {
                            ...datos.quienesSomos,
                            transportePasajeros: {
                              ...datos.quienesSomos.transportePasajeros,
                              parrafo1En: e.target.value,
                            },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="Párrafo 2 · Selección de personal (ES)">
                    <textarea
                      style={textareaStyle}
                      value={datos.quienesSomos.transportePasajeros.parrafo2Es}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          quienesSomos: {
                            ...datos.quienesSomos,
                            transportePasajeros: {
                              ...datos.quienesSomos.transportePasajeros,
                              parrafo2Es: e.target.value,
                            },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="Párrafo 2 · Selección de personal (EN)">
                    <textarea
                      style={textareaStyle}
                      value={datos.quienesSomos.transportePasajeros.parrafo2En}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          quienesSomos: {
                            ...datos.quienesSomos,
                            transportePasajeros: {
                              ...datos.quienesSomos.transportePasajeros,
                              parrafo2En: e.target.value,
                            },
                          },
                        })
                      }
                    />
                  </Campo>
                </div>
              </Tarjeta>

              <Tarjeta
                titulo={`Líneas de Vehículos (${datos.quienesSomos.transportePasajeros.flota.length})`}
                descripcion="Tarjetas de flota: Aerocondor - Supercondor, Busetas - Microbuses, Camionetas y Aerovans"
                accion={
                  <button type="button" onClick={agregarCategoriaFlota} style={botonPrimario()}>
                    <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                      add
                    </span>
                    Agregar línea de flota
                  </button>
                }
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {datos.quienesSomos.transportePasajeros.flota.map((veh, idx) => (
                    <div
                      key={idx}
                      style={{
                        border: `1.5px solid ${C.outlineVariant}`,
                        borderRadius: '12px',
                        padding: '16px',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '10px',
                          flexWrap: 'wrap',
                          marginBottom: '12px',
                        }}
                      >
                        <strong style={{ fontSize: '14px', color: C.onSurface, fontFamily: FONT }}>
                          {veh.nombre}
                        </strong>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer', fontFamily: FONT }}>
                            <input
                              type="checkbox"
                              checked={Boolean(veh.destacado)}
                              onChange={(e) => actualizarFlota(idx, { destacado: e.target.checked })}
                            />
                            Tarjeta destacada (Azul marino)
                          </label>
                          <button type="button" onClick={() => eliminarCategoriaFlota(idx)} style={botonPeligro}>
                            <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
                              delete
                            </span>
                            Eliminar
                          </button>
                        </div>
                      </div>

                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                          gap: '12px',
                          marginBottom: '12px',
                        }}
                      >
                        <Campo label="Nombre de la línea">
                          <input
                            style={inputStyle}
                            value={veh.nombre}
                            onChange={(e) => actualizarFlota(idx, { nombre: e.target.value })}
                          />
                        </Campo>
                        <Campo label="Subtítulo (ES)">
                          <input
                            style={inputStyle}
                            value={veh.subtituloEs}
                            onChange={(e) => actualizarFlota(idx, { subtituloEs: e.target.value })}
                          />
                        </Campo>
                        <Campo label="Subtítulo (EN)">
                          <input
                            style={inputStyle}
                            value={veh.subtituloEn}
                            onChange={(e) => actualizarFlota(idx, { subtituloEn: e.target.value })}
                          />
                        </Campo>
                        <Campo label="Ícono Material" iconoPreview={veh.icon}>
                          <input
                            style={inputStyle}
                            value={veh.icon}
                            onChange={(e) => actualizarFlota(idx, { icon: e.target.value })}
                          />
                        </Campo>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px' }}>
                        <Campo
                          label="Características en Español (una por línea)"
                          ayuda="Cada línea se muestra como un ítem con ícono en la tarjeta"
                        >
                          <textarea
                            style={{ ...textareaStyle, minHeight: '120px' }}
                            value={veh.caracteristicasEs.map((c) => c.texto).join('\n')}
                            onChange={(e) => {
                              const lineas = e.target.value.split('\n');
                              const nuevas = lineas.map((t, cIdx) => ({
                                icon: veh.caracteristicasEs[cIdx]?.icon || 'check_circle',
                                texto: t,
                              }));
                              actualizarFlota(idx, { caracteristicasEs: nuevas });
                            }}
                          />
                        </Campo>
                        <Campo
                          label="Características en Inglés (una por línea)"
                          ayuda="Correspondencia en inglés para cada característica"
                        >
                          <textarea
                            style={{ ...textareaStyle, minHeight: '120px' }}
                            value={veh.caracteristicasEn.map((c) => c.texto).join('\n')}
                            onChange={(e) => {
                              const lineas = e.target.value.split('\n');
                              const nuevas = lineas.map((t, cIdx) => ({
                                icon: veh.caracteristicasEn[cIdx]?.icon || 'check_circle',
                                texto: t,
                              }));
                              actualizarFlota(idx, { caracteristicasEn: nuevas });
                            }}
                          />
                        </Campo>
                      </div>
                    </div>
                  ))}
                </div>
              </Tarjeta>
            </>
          )}

          {/* ═══════════════════════════════════════════════════════════════════════
              5. TRANSPORTE DE ENCOMIENDAS Y CARGA
             ═══════════════════════════════════════════════════════════════════════ */}
          {pestania === 'transporte-encomiendas' && (
            <>
              <Tarjeta titulo="Presentación de Encomiendas y Carga">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px' }}>
                  <Campo label="Descripción (Español)">
                    <textarea
                      style={textareaStyle}
                      value={datos.quienesSomos.transporteEncomiendas.descripcionEs}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          quienesSomos: {
                            ...datos.quienesSomos,
                            transporteEncomiendas: {
                              ...datos.quienesSomos.transporteEncomiendas,
                              descripcionEs: e.target.value,
                            },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="Descripción (Inglés)">
                    <textarea
                      style={textareaStyle}
                      value={datos.quienesSomos.transporteEncomiendas.descripcionEn}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          quienesSomos: {
                            ...datos.quienesSomos,
                            transporteEncomiendas: {
                              ...datos.quienesSomos.transporteEncomiendas,
                              descripcionEn: e.target.value,
                            },
                          },
                        })
                      }
                    />
                  </Campo>
                </div>
              </Tarjeta>

              <Tarjeta
                titulo={`Directorio de Oficinas de Encomiendas (${datos.quienesSomos.transporteEncomiendas.oficinas.length})`}
                descripcion="Puntos de recepción y entrega que aparecen en Quiénes Somos › Transporte de Encomiendas"
                accion={
                  <button type="button" onClick={agregarOficinaEncomienda} style={botonPrimario()}>
                    <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                      add_business
                    </span>
                    Agregar oficina
                  </button>
                }
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {datos.quienesSomos.transporteEncomiendas.oficinas.map((ofi, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '130px 170px 1fr 150px auto',
                        gap: '10px',
                        alignItems: 'center',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        border: `1px solid ${C.outlineVariant}`,
                      }}
                    >
                      <Campo label="Ciudad">
                        <input
                          style={inputStyle}
                          value={ofi.ciudad}
                          onChange={(e) => actualizarOficinaEncomienda(idx, { ciudad: e.target.value })}
                        />
                      </Campo>
                      <Campo label="Sede">
                        <input
                          style={inputStyle}
                          value={ofi.sedeEs}
                          onChange={(e) =>
                            actualizarOficinaEncomienda(idx, { sedeEs: e.target.value, sedeEn: e.target.value })
                          }
                        />
                      </Campo>
                      <Campo label="Dirección">
                        <input
                          style={inputStyle}
                          value={ofi.direccion}
                          onChange={(e) => actualizarOficinaEncomienda(idx, { direccion: e.target.value })}
                        />
                      </Campo>
                      <Campo label="Celular">
                        <input
                          style={inputStyle}
                          value={ofi.celular}
                          onChange={(e) => actualizarOficinaEncomienda(idx, { celular: e.target.value })}
                        />
                      </Campo>
                      <button
                        type="button"
                        onClick={() => eliminarOficinaEncomienda(idx)}
                        style={{ ...botonPeligro, marginTop: '18px' }}
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
                          delete
                        </span>
                      </button>
                    </div>
                  ))}
                </div>
              </Tarjeta>

              <Tarjeta
                titulo="Rutas de Encomiendas y Carga"
                descripcion="Escribe una ruta por línea (ejemplo: Ipiales – Pasto y viceversa)"
              >
                <Campo label="Listado de rutas autorizadas (una por línea)">
                  <textarea
                    style={{ ...textareaStyle, minHeight: '160px' }}
                    value={datos.quienesSomos.transporteEncomiendas.rutas.join('\n')}
                    onChange={(e) =>
                      setDatos({
                        ...datos,
                        quienesSomos: {
                          ...datos.quienesSomos,
                          transporteEncomiendas: {
                            ...datos.quienesSomos.transporteEncomiendas,
                            rutas: e.target.value.split('\n').filter((r) => r.trim().length > 0),
                          },
                        },
                      })
                    }
                  />
                </Campo>
              </Tarjeta>
            </>
          )}

          {/* ═══════════════════════════════════════════════════════════════════════
              6. PÁGINAS PÚBLICAS (VIAJES / ENCOMIENDAS) Y FOOTER
             ═══════════════════════════════════════════════════════════════════════ */}
          {pestania === 'paginas-footer' && (
            <>
              <Tarjeta
                titulo="Encabezado de la página Viajes, Destinos y Rutas (/viajes)"
                descripcion="Textos del banner superior en el catálogo público de viajes"
              >
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
                  <Campo label="Etiqueta (ES)">
                    <input
                      style={inputStyle}
                      value={datos.paginasPublicas.viajes.etiquetaEs}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          paginasPublicas: {
                            ...datos.paginasPublicas,
                            viajes: { ...datos.paginasPublicas.viajes, etiquetaEs: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="Etiqueta (EN)">
                    <input
                      style={inputStyle}
                      value={datos.paginasPublicas.viajes.etiquetaEn}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          paginasPublicas: {
                            ...datos.paginasPublicas,
                            viajes: { ...datos.paginasPublicas.viajes, etiquetaEn: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="Título (ES)">
                    <input
                      style={inputStyle}
                      value={datos.paginasPublicas.viajes.tituloEs}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          paginasPublicas: {
                            ...datos.paginasPublicas,
                            viajes: { ...datos.paginasPublicas.viajes, tituloEs: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="Título (EN)">
                    <input
                      style={inputStyle}
                      value={datos.paginasPublicas.viajes.tituloEn}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          paginasPublicas: {
                            ...datos.paginasPublicas,
                            viajes: { ...datos.paginasPublicas.viajes, tituloEn: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="Subtítulo (ES)">
                    <textarea
                      style={textareaStyle}
                      value={datos.paginasPublicas.viajes.subtituloEs}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          paginasPublicas: {
                            ...datos.paginasPublicas,
                            viajes: { ...datos.paginasPublicas.viajes, subtituloEs: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="Subtítulo (EN)">
                    <textarea
                      style={textareaStyle}
                      value={datos.paginasPublicas.viajes.subtituloEn}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          paginasPublicas: {
                            ...datos.paginasPublicas,
                            viajes: { ...datos.paginasPublicas.viajes, subtituloEn: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                </div>
              </Tarjeta>

              <Tarjeta
                titulo="Encabezado de la página pública de Encomiendas (/encomiendas)"
                descripcion="Banner informativo para visitantes que consultan el servicio de paquetería"
              >
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
                  <Campo label="Título línea 1 (ES)">
                    <input
                      style={inputStyle}
                      value={datos.paginasPublicas.encomiendas.titulo1Es}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          paginasPublicas: {
                            ...datos.paginasPublicas,
                            encomiendas: { ...datos.paginasPublicas.encomiendas, titulo1Es: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="Título línea 2 celeste (ES)">
                    <input
                      style={inputStyle}
                      value={datos.paginasPublicas.encomiendas.titulo2Es}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          paginasPublicas: {
                            ...datos.paginasPublicas,
                            encomiendas: { ...datos.paginasPublicas.encomiendas, titulo2Es: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="Título línea 1 (EN)">
                    <input
                      style={inputStyle}
                      value={datos.paginasPublicas.encomiendas.titulo1En}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          paginasPublicas: {
                            ...datos.paginasPublicas,
                            encomiendas: { ...datos.paginasPublicas.encomiendas, titulo1En: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="Título línea 2 celeste (EN)">
                    <input
                      style={inputStyle}
                      value={datos.paginasPublicas.encomiendas.titulo2En}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          paginasPublicas: {
                            ...datos.paginasPublicas,
                            encomiendas: { ...datos.paginasPublicas.encomiendas, titulo2En: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="Subtítulo (ES)">
                    <textarea
                      style={textareaStyle}
                      value={datos.paginasPublicas.encomiendas.subtituloEs}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          paginasPublicas: {
                            ...datos.paginasPublicas,
                            encomiendas: { ...datos.paginasPublicas.encomiendas, subtituloEs: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="Subtítulo (EN)">
                    <textarea
                      style={textareaStyle}
                      value={datos.paginasPublicas.encomiendas.subtituloEn}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          paginasPublicas: {
                            ...datos.paginasPublicas,
                            encomiendas: { ...datos.paginasPublicas.encomiendas, subtituloEn: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                </div>
              </Tarjeta>

              <Tarjeta
                titulo="Footer Cinematográfico y Redes Sociales"
                descripcion="Frase principal, cinta animada y enlaces a redes sociales oficiales de Cootranar"
              >
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
                  <Campo label="Pregunta principal del Footer (ES)">
                    <input
                      style={inputStyle}
                      value={datos.paginasPublicas.footer.tituloEs}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          paginasPublicas: {
                            ...datos.paginasPublicas,
                            footer: { ...datos.paginasPublicas.footer, tituloEs: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="Pregunta principal del Footer (EN)">
                    <input
                      style={inputStyle}
                      value={datos.paginasPublicas.footer.tituloEn}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          paginasPublicas: {
                            ...datos.paginasPublicas,
                            footer: { ...datos.paginasPublicas.footer, tituloEn: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="URL de Instagram">
                    <input
                      style={inputStyle}
                      value={datos.paginasPublicas.footer.instagramUrl}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          paginasPublicas: {
                            ...datos.paginasPublicas,
                            footer: { ...datos.paginasPublicas.footer, instagramUrl: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="URL de Facebook">
                    <input
                      style={inputStyle}
                      value={datos.paginasPublicas.footer.facebookUrl}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          paginasPublicas: {
                            ...datos.paginasPublicas,
                            footer: { ...datos.paginasPublicas.footer, facebookUrl: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="URL de TikTok">
                    <input
                      style={inputStyle}
                      value={datos.paginasPublicas.footer.tiktokUrl}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          paginasPublicas: {
                            ...datos.paginasPublicas,
                            footer: { ...datos.paginasPublicas.footer, tiktokUrl: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                  <Campo label="URL de WhatsApp">
                    <input
                      style={inputStyle}
                      value={datos.paginasPublicas.footer.whatsappUrl}
                      onChange={(e) =>
                        setDatos({
                          ...datos,
                          paginasPublicas: {
                            ...datos.paginasPublicas,
                            footer: { ...datos.paginasPublicas.footer, whatsappUrl: e.target.value },
                          },
                        })
                      }
                    />
                  </Campo>
                </div>
              </Tarjeta>
            </>
          )}
        </div>
      )}
          </div>
          </IdiomaEditorContext.Provider>
        </div>
      </div>
    </Layout>
  );
};
