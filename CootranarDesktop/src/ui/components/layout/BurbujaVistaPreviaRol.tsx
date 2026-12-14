import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePermisos } from '../../context/PermisosContext';
import { ROUTES } from '../../../shared/constants';

const ETIQUETAS_ROL: Record<string, string> = {
  ADMINISTRADOR: 'Administrador',
  ALMACENISTA: 'Almacenista',
  CLIENTE: 'Cliente',
  CONDUCTOR: 'Conductor',
  CONTADOR: 'Contador',
  AUXILIAR_CONTABLE: 'Auxiliar Contable',
  ENCOMIENDAS: 'Encomiendas',
  EMPLEADO_ENCOMIENDAS: 'Encomiendas',
  GESTION_HUMANA: 'Gestión Humana',
  REVISOR_FISCAL: 'Revisor Fiscal',
  AUDITOR: 'Auditor',
  AUXILIAR_ADMINISTRATIVA: 'Auxiliar Administrativa',
  PROPIETARIO: 'Propietario',
  TAQUILLERO: 'Taquillero',
  TESORERA: 'Tesorera',
  TESORERIA: 'Tesorería',
};

function formatearRol(rol: string) {
  return (
    ETIQUETAS_ROL[rol.toUpperCase()] ||
    rol
      .toLowerCase()
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

export const BurbujaVistaPreviaRol: React.FC = () => {
  const navigate = useNavigate();
  const { rolVistaPrevia, setRolVistaPrevia, roles, obtenerRutasEfectivas } = usePermisos();
  const [abierto, setAbierto] = useState(false);
  const [mostrarRoles, setMostrarRoles] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!abierto) {
      setMostrarRoles(false);
      return;
    }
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
    <div ref={containerRef} className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
      {/* Menú flotante idéntico al menú de perfil del Sidebar */}
      {abierto && (
        <div
          role="menu"
          style={{ width: '252px' }}
          className="mb-2.5 rounded-2xl bg-white dark:bg-[#141418] border border-slate-100 dark:border-slate-800 shadow-[0_12px_32px_rgba(15,23,42,0.10)] dark:shadow-[0_16px_40px_rgba(0,0,0,0.65)] overflow-hidden"
        >
          {/* Cabecera */}
          <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800">
            <div className="text-[13.5px] font-bold text-slate-900 dark:text-slate-100 tracking-tight uppercase">
              {formatearRol(rolVistaPrevia)}
            </div>
            <div className="text-[11px] font-medium text-slate-400 dark:text-slate-500 uppercase tracking-wide mt-0.5">
              Vista previa · Admin
            </div>
          </div>

          {/* Opciones limpias */}
          <div className="p-2 space-y-0.5">
            <button
              type="button"
              onClick={() => setMostrarRoles((v) => !v)}
              className="w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-2.5 text-[13px] font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <span className="material-symbols-outlined text-[20px] text-[#2563eb] dark:text-blue-400">
                  swap_horiz
                </span>
                <span>Cambiar Rol</span>
              </span>
              <span className="material-symbols-outlined text-[18px] text-slate-400">
                {mostrarRoles ? 'expand_less' : 'expand_more'}
              </span>
            </button>

            {mostrarRoles && (
              <div className="mx-2 my-1 pl-3 border-l border-slate-100 dark:border-slate-800 max-h-48 overflow-y-auto no-scrollbar space-y-0.5">
                {rolesDisponibles.map((r) => {
                  const activo = r.nombre === rolVistaPrevia;
                  return (
                    <button
                      key={r.idrol}
                      type="button"
                      onClick={() => handleCambiarRol(r.nombre)}
                      className={`w-full px-2.5 py-1.5 rounded-lg text-left text-[12.5px] flex items-center justify-between transition-colors cursor-pointer ${
                        activo
                          ? 'bg-blue-50 dark:bg-blue-900/30 text-[#2563eb] dark:text-blue-400 font-semibold'
                          : 'text-slate-600 dark:text-slate-300 font-medium hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <span className="truncate">{formatearRol(r.nombre)}</span>
                      {activo && (
                        <span className="material-symbols-outlined text-[15px] text-[#2563eb] dark:text-blue-400">
                          check
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setAbierto(false);
                navigate(ROUTES.PERMISOS_ROLES);
              }}
              className="w-full px-3 py-2.5 rounded-xl flex items-center gap-3 text-[13px] font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px] text-[#2563eb] dark:text-blue-400">
                admin_panel_settings
              </span>
              <span>Permisos por Rol</span>
            </button>

            <button
              type="button"
              onClick={handleSalir}
              className="w-full px-3 py-2.5 rounded-xl flex items-center gap-3 text-[13px] font-semibold text-[#ef4444] dark:text-red-400 hover:bg-red-50/70 dark:hover:bg-red-900/20 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">logout</span>
              <span>Salir a Administrador</span>
            </button>
          </div>
        </div>
      )}

      {/* Burbuja flotante con el mismo estilo del perfil del Sidebar */}
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        aria-haspopup="menu"
        title="Vista previa de rol activa"
        className="flex items-center gap-3 pl-3 pr-3.5 py-2.5 rounded-2xl bg-white dark:bg-[#141418] hover:bg-slate-50/90 dark:hover:bg-slate-800/90 border border-slate-100 dark:border-slate-800 shadow-[0_8px_28px_rgba(15,23,42,0.10)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.6)] transition-all cursor-pointer"
      >
        <span className="relative w-9 h-9 rounded-full bg-[#2563eb] text-white flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-[19px]">visibility</span>
          <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#141418]" />
        </span>
        <div className="text-left leading-tight pr-1">
          <div className="text-[12.5px] font-bold text-slate-900 dark:text-slate-100 uppercase tracking-tight">
            {formatearRol(rolVistaPrevia)}
          </div>
          <div className="text-[10.5px] font-medium text-slate-400 dark:text-slate-500 uppercase tracking-wide mt-0.5">
            Vista previa
          </div>
        </div>
        <span className="material-symbols-outlined text-[18px] text-slate-400">
          more_vert
        </span>
      </button>
    </div>
  );
};
