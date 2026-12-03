import React, { useEffect, useMemo, useState } from 'react';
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
  const { roles, personalizado, cargando, recargarPermisos, obtenerRutasEfectivas } = usePermisos();

  const [rolSeleccionadoId, setRolSeleccionadoId] = useState<number | null>(null);
  const [rutasSeleccionadas, setRutasSeleccionadas] = useState<Set<string>>(new Set());
  const [busqueda, setBusqueda] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [restableciendo, setRestableciendo] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);

  useEffect(() => {
    void recargarPermisos();
  }, [recargarPermisos]);

  // Seleccionar primer rol disponible (preferiblemente uno operativo, ej. TAQUILLERO o el primero)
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

  // Cargar rutas efectivas al cambiar el rol seleccionado o al recargar desde BD
  useEffect(() => {
    if (!rolActual) return;
    setRutasSeleccionadas(new Set(obtenerRutasEfectivas(rolActual.nombre)));
    setMensaje(null);
  }, [rolActual, obtenerRutasEfectivas]);

  // Agrupar catálogo por sección y aplicar filtro de búsqueda
  const seccionesAgrupadas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const mapa = new Map<string, PaginaPermiso[]>();
    for (const p of CATALOGO_PAGINAS) {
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
  }, [busqueda]);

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

  const seleccionarTodo = () => {
    setRutasSeleccionadas(new Set(TODAS_LAS_RUTAS));
  };

  const limpiarTodo = () => {
    const base = new Set<string>();
    if (rolActual?.nombre === 'ADMINISTRADOR') {
      base.add(ROUTES.PERMISOS_ROLES);
    }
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
        texto: `Permisos guardados para ${rolActual.nombre} (${rutasSeleccionadas.size} página(s) habilitada(s)).`,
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
        texto: `Permisos de ${rolActual.nombre} restablecidos a la configuración por defecto.`,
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
      <div className="p-4 md:p-6 max-w-[1440px] mx-auto space-y-6">
        {/* Encabezado */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <span className="material-symbols-outlined text-[#0D3B8E] dark:text-blue-400">
                admin_panel_settings
              </span>
              Permisos de Acceso por Rol
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Define exactamente qué módulos y páginas puede ver y acceder cada rol del sistema.
            </p>
          </div>

          {rolActual && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleRestablecer}
                disabled={restableciendo || !personalizado[rolActual.nombre]}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
              >
                <span className="material-symbols-outlined text-base">restart_alt</span>
                {restableciendo ? 'Restableciendo...' : 'Restablecer por defecto'}
              </button>
              <button
                type="button"
                onClick={handleGuardar}
                disabled={guardando}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0D3B8E] hover:bg-blue-900 text-white text-xs font-bold disabled:opacity-60 cursor-pointer shadow-xs"
              >
                <span className="material-symbols-outlined text-base">save</span>
                {guardando ? 'Guardando...' : 'Guardar permisos'}
              </button>
            </div>
          )}
        </div>

        {mensaje && (
          <div
            className={`px-4 py-3 rounded-xl text-xs font-semibold border ${
              mensaje.tipo === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                : 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
            }`}
          >
            {mensaje.texto}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Columna izquierda: Lista de roles */}
          <div className="lg:col-span-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 space-y-1.5 shadow-xs">
            <div className="px-2 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Roles del sistema ({roles.length})
            </div>

            {cargando && roles.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">Cargando roles...</div>
            ) : (
              roles.map((r) => {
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
                    className={`w-full text-left px-3 py-2.5 rounded-xl border transition-all flex items-center justify-between gap-2 cursor-pointer ${
                      activo
                        ? 'bg-[#0D3B8E] text-white border-[#0D3B8E] shadow-sm'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-transparent hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate">{r.nombre}</div>
                      <div className={`text-[10px] mt-0.5 ${activo ? 'text-blue-100' : 'text-slate-400'}`}>
                        {cantidad} / {TODAS_LAS_RUTAS.length} páginas
                      </div>
                    </div>
                    <span
                      className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-full shrink-0 ${
                        esPers
                          ? activo
                            ? 'bg-amber-400 text-[#0D3B8E]'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                          : activo
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {esPers ? 'Custom' : 'Base'}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {/* Columna derecha: Matriz de páginas por sección */}
          <div className="lg:col-span-9 space-y-4">
            {/* Barra de búsqueda y acciones rápidas */}
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shadow-xs">
              <div className="flex-1 min-w-[220px] relative">
                <span className="material-symbols-outlined text-slate-400 text-lg absolute left-3 top-1/2 -translate-y-1/2">
                  search
                </span>
                <input
                  type="text"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Filtrar páginas, secciones o rutas..."
                  className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-[#0D3B8E]"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 mr-1">
                  {rutasSeleccionadas.size} seleccionadas
                </span>
                <button
                  type="button"
                  onClick={seleccionarTodo}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  Marcar todas
                </button>
                <button
                  type="button"
                  onClick={limpiarTodo}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  Quitar todas
                </button>
              </div>
            </div>

            {/* Tarjetas por sección */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {seccionesAgrupadas.map(([seccion, paginas]) => {
                const marcadasEnSeccion = paginas.filter((p) => rutasSeleccionadas.has(p.ruta)).length;
                const todasMarcadas = marcadasEnSeccion === paginas.length;

                return (
                  <div
                    key={seccion}
                    className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-xs space-y-3"
                  >
                    <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-800">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={todasMarcadas}
                          onChange={() => toggleSeccion(paginas)}
                          className="w-4 h-4 accent-[#0D3B8E] cursor-pointer"
                        />
                        <span className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                          {seccion}
                        </span>
                      </label>
                      <span className="text-[11px] font-bold text-slate-400">
                        {marcadasEnSeccion}/{paginas.length}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {paginas.map((p) => {
                        const checked = rutasSeleccionadas.has(p.ruta);
                        const bloqueada = esRutaBloqueada(p.ruta);
                        return (
                          <label
                            key={p.ruta}
                            className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border transition-colors ${
                              bloqueada
                                ? 'opacity-70 cursor-not-allowed bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700'
                                : checked
                                ? 'cursor-pointer bg-blue-50/70 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800/60'
                                : 'cursor-pointer bg-transparent border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={bloqueada}
                                onChange={() => toggleRuta(p.ruta)}
                                className="w-4 h-4 accent-[#0D3B8E] shrink-0"
                              />
                              <span className="material-symbols-outlined text-base text-slate-400 shrink-0">
                                {p.icono}
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                                  {p.label}
                                </div>
                                <div className="text-[10px] font-mono text-slate-400 truncate">{p.ruta}</div>
                              </div>
                            </div>
                            {bloqueada && (
                              <span className="text-[10px] font-bold text-slate-400 shrink-0">Fijo</span>
                            )}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
};
