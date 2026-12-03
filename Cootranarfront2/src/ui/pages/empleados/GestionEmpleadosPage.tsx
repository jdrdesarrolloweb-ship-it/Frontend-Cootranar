import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { ROUTES } from '../../../shared/constants';

interface ModuloRolEmpleado {
  id: string;
  titulo: string;
  rol: string;
  descripcion: string;
  icono: string;
  ruta: string;
  colorBadge: string;
  colorIcono: string;
}

const MODULOS_POR_ROL: ModuloRolEmpleado[] = [
  {
    id: 'conductores',
    titulo: 'Conductores',
    rol: 'CONDUCTOR',
    descripcion: 'Hojas de vida, licencias de conducción, categorías, vigencias y asignación a la flota.',
    icono: 'badge',
    ruta: ROUTES.CONDUCTORES,
    colorBadge: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
    colorIcono: 'bg-blue-50 text-[#0D3B8E] dark:bg-blue-900/30 dark:text-blue-400',
  },
  {
    id: 'taquilleros',
    titulo: 'Taquilleros',
    rol: 'TAQUILLERO',
    descripcion: 'Personal de venta de tiquetes, asignación de oficinas/taquillas y control de turnos.',
    icono: 'assignment_ind',
    ruta: ROUTES.TAQUILLEROS,
    colorBadge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    colorIcono: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  },
  {
    id: 'almacen',
    titulo: 'Empleados de Almacén',
    rol: 'ALMACENISTA',
    descripcion: 'Personal encargado de bodegas, repuestos, lubricantes y puntos de venta de almacén.',
    icono: 'warehouse',
    ruta: ROUTES.EMPLEADOS_ALMACEN,
    colorBadge: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    colorIcono: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  },
  {
    id: 'encomiendas',
    titulo: 'Empleados de Encomiendas',
    rol: 'EMPLEADO_ENCOMIENDAS',
    descripcion: 'Personal operativo a cargo de recepción, despacho y entrega de paquetería y carga.',
    icono: 'person_pin',
    ruta: ROUTES.EMPLEADOS_ENCOMIENDAS,
    colorBadge: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300',
    colorIcono: 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
  },
  {
    id: 'usuarios',
    titulo: 'Usuarios y Roles del Sistema',
    rol: 'ADMIN / CONTADOR / OTROS',
    descripcion: 'Cuentas de acceso, contraseñas y asignación multi-rol (Administradores, Contadores, Propietarios y Clientes).',
    icono: 'group',
    ruta: ROUTES.USUARIOS,
    colorBadge: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    colorIcono: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
  {
    id: 'nomina',
    titulo: 'Nómina, PILA y DIAN',
    rol: 'CONTRATOS Y PAGOS',
    descripcion: 'Contratos laborales, liquidación mensual de nómina, novedades, prestaciones, PILA y nómina electrónica.',
    icono: 'payments',
    ruta: ROUTES.CONT_NOMINA,
    colorBadge: 'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300',
    colorIcono: 'bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400',
  },
];

export const GestionEmpleadosPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <Layout>
      <div className="p-4 md:p-6 max-w-[1320px] mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <span className="material-symbols-outlined text-[#0D3B8E] dark:text-blue-400">groups</span>
              Gestión de Empleados por Rol
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Selecciona el rol o área operativa para administrar su personal, permisos y asignaciones.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {MODULOS_POR_ROL.map((mod) => (
            <button
              key={mod.id}
              type="button"
              onClick={() => navigate(mod.ruta)}
              className="group text-left p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#0D3B8E] dark:hover:border-blue-500 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4 cursor-pointer"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${mod.colorIcono}`}>
                    <span className="material-symbols-outlined text-2xl">{mod.icono}</span>
                  </div>
                  <span className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full ${mod.colorBadge}`}>
                    {mod.rol}
                  </span>
                </div>

                <div>
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100 group-hover:text-[#0D3B8E] dark:group-hover:text-blue-400 transition-colors">
                    {mod.titulo}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    {mod.descripcion}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-bold text-[#0D3B8E] dark:text-blue-400">
                <span>Administrar módulo</span>
                <span className="material-symbols-outlined text-base group-hover:translate-x-1 transition-transform">
                  arrow_forward
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </Layout>
  );
};
