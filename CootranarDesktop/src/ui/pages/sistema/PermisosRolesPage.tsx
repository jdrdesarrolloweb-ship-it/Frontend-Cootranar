import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { usePermisos } from '../../context/PermisosContext';
import { permisosRolesApi } from '../../../infrastructure/services/permisosRolesApi';
import {
  CATALOGO_PAGINAS,
  TODAS_LAS_RUTAS,
  obtenerRutasPorDefecto,
  type PaginaPermiso,
} from '../../../shared/constants/paginasPermisos';
import { ROUTES } from '../../../shared/constants';

export const PermisosRolesPage: React.FC = () => {
  const navigate = useNavigate();
  const { roles, personalizado, cargando, recargarPermisos, obtenerRutasEfectivas, setRolVistaPrevia } = usePermisos();

  const [rolSeleccionadoId, setRolSeleccionadoId] = useState<number | null>(null);
  const [rutasSeleccionadas, setRutasSeleccionadas] = useState<Set<string>>(new Set());
  const [busqueda, setBusqueda] = useState('');
  const [soloActivas, setSoloActivas] = useState(false);
  const [seccionesAbiertas, setSeccionesAbiertas] = useState<Record<string, boolean>>({});
  const [guardando, setGuardando] = useState(false);
  const [restableciendo, setRestableciendo] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);

  useEffect(() => {
    void recargarPermisos();
  }, [recargarPermisos]);

  useEffect(() => {
    if (roles.length > 0 && rolSeleccionadoId === null) {
      const primero = roles.find((r) => r.nombre !== 'ADMINISTRADOR') || roles[0];
      setRolSeleccionadoId(primero.idrol);
    }
  }, [roles, rolSeleccionadoId]);

  const rolActual = useMemo(
    () => roles.find((r) => r.idrol === rolSeleccionadoId) || null,
    [roles, rolSeleccionadoId]
  );

  useEffect(() => {
    if (!rolActual) return;
    setRutasSeleccionadas(new Set(obtenerRutasEfectivas(rolActual.nombre)));
    setMensaje(null);
  }, [rolActual, obtenerRutasEfectivas]);

  const seccionesAgrupadas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const mapa = new Map<string, PaginaPermiso[]>();
    for (const p of CATALOGO_PAGINAS) {
      if (soloActivas && !rutasSeleccionadas.has(p.ruta)) continue;
      if (
        q &&
        !p.label.toLowerCase().includes(q) &&
        !p.seccion.toLowerCase().includes(q) &&
        !p.ruta.toLowerCase().includes(q)
      ) {
        continue;
      }
      const lista = mapa.get(p.seccion) || [];
      lista.push(p);
      mapa.set(p.seccion, lista);
    }
    return Array.from(mapa.entries());
  }, [busqueda, soloActivas, rutasSeleccionadas]);

  const hayBusqueda = busqueda.trim().length > 0;
  const algunaAbierta = seccionesAgrupadas.some(([sec]) => !!seccionesAbiertas[sec]);

  const toggleAbrirSeccion = (seccion: string) => {
    setSeccionesAbiertas((prev) => ({ ...prev, [seccion]: !prev[seccion] }));
  };

  const toggleTodasSecciones = () => {
    if (algunaAbierta) {
      setSeccionesAbiertas({});
    } else {
      const todas: Record<string, boolean> = {};
      for (const [sec] of seccionesAgrupadas) todas[sec] = true;
      setSeccionesAbiertas(todas);
    }
  };

  const esRutaBloqueada = (ruta: string) =>
    rolActual?.nombre === 'ADMINISTRADOR' && ruta === ROUTES.PERMISOS_ROLES;

  const toggleRuta = (ruta: string) => {
    if (esRutaBloqueada(ruta)) return;
    setRutasSeleccionadas((prev) => {
      const next = new Set(prev);
      if (next.has(ruta)) next.delete(ruta);
      else next.add(ruta);
      return next;
    });
  };

  const toggleSeccion = (paginas: PaginaPermiso[]) => {
    const editables = paginas.filter((p) => !esRutaBloqueada(p.ruta));
    const todasMarcadas = editables.every((p) => rutasSeleccionadas.has(p.ruta));
    setRutasSeleccionadas((prev) => {
      const next = new Set(prev);
      for (const p of editables) {
        if (todasMarcadas) next.delete(p.ruta);
        else next.add(p.ruta);
      }
      return next;
    });
  };

  const seleccionarTodo = () => setRutasSeleccionadas(new Set(TODAS_LAS_RUTAS));

  const limpiarTodo = () => {
    const base = new Set<string>();
    if (rolActual?.nombre === 'ADMINISTRADOR') base.add(ROUTES.PERMISOS_ROLES);
    setRutasSeleccionadas(base);
  };

  const handleGuardar = async () => {
    if (!rolActual) return;
    setGuardando(true);
    setMensaje(null);
    try {
      await permisosRolesApi.guardarPermisosRol(rolActual.idrol, Array.from(rutasSeleccionadas));
      await recargarPermisos();
      setMensaje({
        tipo: 'ok',
        texto: `Permisos guardados para ${rolActual.nombre} (${rutasSeleccionadas.size} página(s)).`,
      });
    } catch (err: any) {
      setMensaje({
        tipo: 'error',
        texto: err?.response?.data?.message || err?.message || 'Error guardando permisos.',
      });
    } finally {
      setGuardando(false);
    }
  };

  const handleRestablecer = async () => {
    if (!rolActual) return;
    setRestableciendo(true);
    setMensaje(null);
    try {
      await permisosRolesApi.restablecerPermisosRol(rolActual.idrol);
      await recargarPermisos();
      setRutasSeleccionadas(new Set(obtenerRutasPorDefecto(rolActual.nombre)));
      setMensaje({
        tipo: 'ok',
        texto: `Permisos de ${rolActual.nombre} restablecidos por defecto.`,
      });
    } catch (err: any) {
      setMensaje({
        tipo: 'error',
        texto: err?.response?.data?.message || err?.message || 'Error restableciendo permisos.',
      });
    } finally {
      setRestableciendo(false);
    }
  };

  return (
    <Layout>
      <div className="p-4 md:p-5 max-w-[1440px] mx-auto space-y-4">
        {/* Cabecera compacta + acciones principales */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <span className="material-symbols-outlined text-[#0D3B8E] dark:text-blue-400">
                admin_panel_settings
              </span>
              Permisos de Acceso por Rol
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Selecciona un rol, marca módulos completos o expande un módulo para elegir páginas específicas.
            </p>
          </div>

          {rolActual && (
            <div className="flex flex-wrap items-center gap-2">
              {rolActual.nombre !== 'ADMINISTRADOR' && (
                <button
                  type="button"
                  onClick={() => {
                    setRolVistaPrevia(rolActual.nombre);
                    const rutas = Array.from(rutasSeleccionadas);
                    navigate(rutas.includes(ROUTES.DASHBOARD) ? ROUTES.DASHBOARD : (rutas[0] || ROUTES.DASHBOARD));
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-[#0D3B8E]/30 dark:border-blue-500/40 text-[#0D3B8E] dark:text-blue-300 text-xs font-bold cursor-pointer transition-colors"
                  title={`Simular la vista del sistema como ${rolActual.nombre} sin perder tu rol de Administrador`}
                >
                  <span className="material-symbols-outlined text-sm">visibility</span>
                  Ver como {rolActual.nombre}
                </button>
              )}
              <button
                type="button"
                onClick={handleRestablecer}
                disabled={restableciendo || !personalizado[rolActual.nombre]}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
              >
                <span className="material-symbols-outlined text-sm">restart_alt</span>
                {restableciendo ? 'Restableciendo...' : 'Por defecto'}
              </button>
              <button
                type="button"
                onClick={handleGuardar}
                disabled={guardando}
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#0D3B8E] hover:bg-blue-900 text-white text-xs font-bold disabled:opacity-60 cursor-pointer shadow-xs"
              >
                <span className="material-symbols-outlined text-sm">save</span>
                {guardando ? 'Guardando...' : `Guardar (${rolActual.nombre})`}
              </button>
            </div>
          )}
        </div>

        {/* Selector horizontal compacto de roles (todos visibles sin scroll) */}
        <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          {cargando && roles.length === 0 ? (
            <div className="py-2 text-center text-xs text-slate-400">Cargando roles...</div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {roles.map((r) => {
                const activo = r.idrol === rolSeleccionadoId;
                const esPers = !!personalizado[r.nombre];
                const cantidad = activo
                  ? rutasSeleccionadas.size
                  : obtenerRutasEfectivas(r.nombre).length;

                return (
                  <button
                    key={r.idrol}
                    type="button"
                    onClick={() => setRolSeleccionadoId(r.idrol)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                      activo
                        ? 'bg-[#0D3B8E] text-white border-[#0D3B8E] shadow-xs'
                        : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-[#0D3B8E]/50'
                    }`}
                  >
                    {esPers && (
                      <span
                        title="Permisos personalizados"
                        className={`w-1.5 h-1.5 rounded-full ${activo ? 'bg-amber-300' : 'bg-amber-500'}`}
                      />
                    )}
                    <span>{r.nombre}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                        activo
                          ? 'bg-white/20 text-white'
                          : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {cantidad}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {mensaje && (
          <div
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border ${
              mensaje.tipo === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                : 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
            }`}
          >
            {mensaje.texto}
          </div>
        )}

        {/* Barra de herramientas compacta */}
        <div className="px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shadow-xs">
          <div className="flex-1 min-w-[200px] max-w-sm relative">
            <span className="material-symbols-outlined text-slate-400 text-base absolute left-2.5 top-1/2 -translate-y-1/2">
              search
            </span>
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar página o módulo..."
              className="w-full h-8 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-[#0D3B8E]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mr-1">
              {rutasSeleccionadas.size}/{TODAS_LAS_RUTAS.length} activas
            </span>
            <button
              type="button"
              onClick={() => setSoloActivas((v) => !v)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                soloActivas
                  ? 'bg-blue-50 dark:bg-blue-900/30 border-[#0D3B8E] text-[#0D3B8E] dark:text-blue-300'
                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {soloActivas ? 'Mostrando solo activas' : 'Solo activas'}
            </button>
            <button
              type="button"
              onClick={toggleTodasSecciones}
              className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              {algunaAbierta ? 'Contraer todo' : 'Expandir todo'}
            </button>
            <button
              type="button"
              onClick={seleccionarTodo}
              className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              Marcar todo
            </button>
            <button
              type="button"
              onClick={limpiarTodo}
              className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              Limpiar
            </button>
          </div>
        </div>

        {/* Grid compacto de 3 columnas con acordeón por módulo */}
        {seccionesAgrupadas.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            No hay módulos que coincidan con el filtro actual.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
            {seccionesAgrupadas.map(([seccion, paginas]) => {
              const marcadas = paginas.filter((p) => rutasSeleccionadas.has(p.ruta)).length;
              const todasMarcadas = marcadas === paginas.length && paginas.length > 0;
              const parcial = marcadas > 0 && marcadas < paginas.length;
              const abierta = hayBusqueda || soloActivas || !!seccionesAbiertas[seccion];

              return (
                <div
                  key={seccion}
                  className={`rounded-xl bg-white dark:bg-slate-900 border transition-colors shadow-xs overflow-hidden ${
                    marcadas > 0
                      ? 'border-blue-200 dark:border-blue-800/70'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {/* Header del módulo (clic en fila expande/contrae, clic en checkbox marca/desmarca todo) */}
                  <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <input
                        type="checkbox"
                        checked={todasMarcadas}
                        ref={(el) => {
                          if (el) el.indeterminate = parcial;
                        }}
                        onChange={() => toggleSeccion(paginas)}
                        className="w-4 h-4 accent-[#0D3B8E] cursor-pointer shrink-0"
                        title={`Marcar o desmarcar todo ${seccion}`}
                      />
                      <button
                        type="button"
                        onClick={() => toggleAbrirSeccion(seccion)}
                        className="flex-1 text-left flex items-center justify-between gap-2 min-w-0 cursor-pointer"
                      >
                        <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100 truncate">
                          {seccion}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              todasMarcadas
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                                : parcial
                                ? 'bg-blue-100 text-[#0D3B8E] dark:bg-blue-900/40 dark:text-blue-300'
                                : 'bg-slate-100 text-slate-400 dark:bg-slate-800'
                            }`}
                          >
                            {marcadas}/{paginas.length}
                          </span>
                          <span className="material-symbols-outlined text-base text-slate-400">
                            {abierta ? 'expand_less' : 'expand_more'}
                          </span>
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* Lista compacta de 1 línea por página (solo visible cuando el módulo está expandido) */}
                  {abierta && (
                    <div className="px-2.5 pb-2.5 pt-1 border-t border-slate-100 dark:border-slate-800 space-y-1">
                      {paginas.map((p) => {
                        const checked = rutasSeleccionadas.has(p.ruta);
                        const bloqueada = esRutaBloqueada(p.ruta);
                        return (
                          <label
                            key={p.ruta}
                            title={p.ruta}
                            className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-xs transition-colors ${
                              bloqueada
                                ? 'opacity-60 cursor-not-allowed bg-slate-50 dark:bg-slate-800/40'
                                : checked
                                ? 'cursor-pointer bg-blue-50/80 dark:bg-blue-900/20 text-[#0D3B8E] dark:text-blue-200 font-semibold'
                                : 'cursor-pointer text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={bloqueada}
                                onChange={() => toggleRuta(p.ruta)}
                                className="w-3.5 h-3.5 accent-[#0D3B8E] shrink-0"
                              />
                              <span className="material-symbols-outlined text-[15px] text-slate-400 shrink-0">
                                {p.icono}
                              </span>
                              <span className="truncate">{p.label}</span>
                            </div>
                            {bloqueada && (
                              <span className="text-[9px] font-bold uppercase text-slate-400 shrink-0">Fijo</span>
                            )}
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Layout>
  );
};
