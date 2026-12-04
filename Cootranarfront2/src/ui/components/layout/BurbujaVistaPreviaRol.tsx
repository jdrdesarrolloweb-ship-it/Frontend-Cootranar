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
  ENCOMIENDAS: 'Encomiendas',
  EMPLEADO_ENCOMIENDAS: 'Encomiendas',
  GESTION_HUMANA: 'Gestión Humana',
  PROPIETARIO: 'Propietario',
  TAQUILLERO: 'Taquillero',
  TESORERA: 'Tesorería',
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
    <div ref={containerRef} className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
      {/* Popover minimalista */}
      {abierto && (
        <div
          role="menu"
          style={{ width: '244px' }}
          className="mb-2 rounded-xl bg-white dark:bg-[#141418] border border-slate-200 dark:border-slate-800 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.18)] dark:shadow-[0_16px_40px_-8px_rgba(0,0,0,0.65)] overflow-hidden"
        >
          {/* Cabecera sobria */}
          <div className="px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Cambiar vista de rol
            </span>
            <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
              Admin
            </span>
          </div>

          {/* Lista compacta de roles */}
          <div className="p-1.5 max-h-60 overflow-y-auto no-scrollbar">
            {rolesDisponibles.map((r) => {
              const activo = r.nombre === rolVistaPrevia;
              return (
                <button
                  key={r.idrol}
                  type="button"
                  onClick={() => handleCambiarRol(r.nombre)}
                  className={`w-full px-2.5 py-1.5 rounded-lg text-left text-[12.5px] flex items-center justify-between transition-colors cursor-pointer ${
                    activo
                      ? 'bg-slate-100 dark:bg-slate-800 text-[#0D3B8E] dark:text-blue-400 font-semibold'
                      : 'text-slate-700 dark:text-slate-300 font-medium hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span className="truncate">{formatearRol(r.nombre)}</span>
                  {activo && (
                    <span className="material-symbols-outlined text-[16px] text-[#0D3B8E] dark:text-blue-400">
                      check
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Pie compacto en una sola fila */}
          <div className="px-2 py-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-1 bg-slate-50/60 dark:bg-slate-900/40">
            <button
              type="button"
              onClick={() => {
                setAbierto(false);
                navigate(ROUTES.PERMISOS_ROLES);
              }}
              className="px-2.5 py-1 rounded-md text-[11.5px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Permisos
            </button>
            <button
              type="button"
              onClick={handleSalir}
              className="px-2.5 py-1 rounded-md text-[11.5px] font-semibold text-[#0D3B8E] dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/30 transition-colors cursor-pointer flex items-center gap-1"
            >
              <span>Salir a Admin</span>
              <span className="material-symbols-outlined text-[14px]">logout</span>
            </button>
          </div>
        </div>
      )}

      {/* Burbuja sobria estilo nativo */}
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        aria-haspopup="menu"
        title="Vista previa de rol activa"
        className="flex items-center gap-2 pl-2.5 pr-3 py-1.5 rounded-full bg-white dark:bg-[#141418] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 shadow-[0_6px_20px_-4px_rgba(15,23,42,0.16)] dark:shadow-[0_8px_24px_-4px_rgba(0,0,0,0.6)] transition-all cursor-pointer"
      >
        <span className="w-6 h-6 rounded-full bg-[#0D3B8E] text-white flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-[15px]">visibility</span>
        </span>
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
          {formatearRol(rolVistaPrevia)}
        </span>
        <span className="material-symbols-outlined text-[16px] text-slate-400">
          {abierto ? 'expand_more' : 'expand_less'}
        </span>
      </button>
    </div>
  );
};
