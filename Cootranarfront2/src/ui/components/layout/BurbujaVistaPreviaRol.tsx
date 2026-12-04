import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePermisos } from '../../context/PermisosContext';
import { ROUTES } from '../../../shared/constants';

export const BurbujaVistaPreviaRol: React.FC = () => {
  const navigate = useNavigate();
  const { rolVistaPrevia, setRolVistaPrevia, roles, obtenerRutasEfectivas } = usePermisos();
  const [abierto, setAbierto] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!abierto) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setAbierto(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAbierto(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [abierto]);

  if (!rolVistaPrevia) return null;

  const rolesDisponibles = roles.filter((r) => r.nombre !== 'ADMINISTRADOR');

  const handleCambiarRol = (nuevoRol: string) => {
    setRolVistaPrevia(nuevoRol);
    setAbierto(false);
    const rutas = obtenerRutasEfectivas(nuevoRol);
    navigate(rutas.includes(ROUTES.DASHBOARD) ? ROUTES.DASHBOARD : (rutas[0] || ROUTES.DASHBOARD));
  };

  const handleSalir = () => {
    setAbierto(false);
    setRolVistaPrevia(null);
    navigate(ROUTES.PERMISOS_ROLES);
  };

  return (
    <div
      ref={containerRef}
      className="fixed bottom-5 right-5 z-50 flex flex-col items-end"
    >
      {/* Menú emergente sobre la burbuja */}
      {abierto && (
        <div
          role="menu"
          style={{ width: '280px' }}
          className="mb-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden animate-[fadeIn_0.15s_ease-out]"
        >
          {/* Cabecera del menú */}
          <div className="px-4 py-3 bg-[#0D3B8E] text-white">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5">
                <span className="material-symbols-outlined text-base text-blue-200">visibility</span>
                Vista previa de rol
              </span>
              <button
                type="button"
                onClick={() => setAbierto(false)}
                className="p-0.5 rounded hover:bg-white/15 text-blue-100 cursor-pointer"
                aria-label="Cerrar menú"
              >
                <span className="material-symbols-outlined text-base">close</span>
              </button>
            </div>
            <p className="text-[11px] text-blue-100/90 mt-0.5">
              Viendo como <strong className="text-white">{rolVistaPrevia}</strong> · Tu rol real es ADMINISTRADOR
            </p>
          </div>

          {/* Lista rápida de roles */}
          <div className="p-2 max-h-56 overflow-y-auto space-y-0.5">
            <div className="px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Cambiar vista a otro rol
            </div>
            {rolesDisponibles.map((r) => {
              const activo = r.nombre === rolVistaPrevia;
              return (
                <button
                  key={r.idrol}
                  type="button"
                  onClick={() => handleCambiarRol(r.nombre)}
                  className={`w-full px-2.5 py-2 rounded-xl text-left text-xs font-bold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    activo
                      ? 'bg-blue-50 dark:bg-blue-900/30 text-[#0D3B8E] dark:text-blue-300'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="truncate">{r.nombre}</span>
                  {activo && (
                    <span className="material-symbols-outlined text-base text-[#0D3B8E] dark:text-blue-400">
                      check_circle
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Acciones inferiores */}
          <div className="p-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 space-y-1.5">
            <button
              type="button"
              onClick={() => {
                setAbierto(false);
                navigate(ROUTES.PERMISOS_ROLES);
              }}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer transition-colors"
            >
              <span className="material-symbols-outlined text-base">admin_panel_settings</span>
              Configurar permisos
            </button>
            <button
              type="button"
              onClick={handleSalir}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#0D3B8E] hover:bg-blue-900 text-white text-xs font-bold cursor-pointer transition-colors shadow-xs"
            >
              <span className="material-symbols-outlined text-base">logout</span>
              Volver a Administrador
            </button>
          </div>
        </div>
      )}

      {/* Burbuja flotante principal */}
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        aria-haspopup="menu"
        title="Vista previa de rol activa — clic para abrir opciones"
        className="group flex items-center gap-2.5 pl-3.5 pr-4 py-2.5 rounded-full bg-[#0D3B8E] hover:bg-[#092C6B] text-white shadow-xl shadow-blue-950/30 border border-white/15 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
      >
        <span className="relative flex h-2.5 w-2.5 shrink-0">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-300 opacity-75" />
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-sky-300" />
        </span>
        <span className="material-symbols-outlined text-lg text-blue-100">visibility</span>
        <div className="text-left leading-tight">
          <div className="text-[9px] uppercase tracking-wider text-blue-200 font-semibold">Vista previa</div>
          <div className="text-xs font-extrabold tracking-wide">{rolVistaPrevia}</div>
        </div>
        <span className="material-symbols-outlined text-base text-blue-200 ml-0.5 transition-transform">
          {abierto ? 'expand_more' : 'expand_less'}
        </span>
      </button>
    </div>
  );
};
