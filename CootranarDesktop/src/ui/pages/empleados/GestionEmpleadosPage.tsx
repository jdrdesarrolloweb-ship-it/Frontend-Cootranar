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

const ROLES_EMPLEADOS: ModuloRolEmpleado[] = [
  {
    id: 'administrador',
    titulo: 'Administradores',
    rol: 'ADMINISTRADOR',
    descripcion: 'Personal administrativo con acceso total al sistema, configuración general y auditoría.',
    icono: 'admin_panel_settings',
    ruta: ROUTES.EMPLEADOS_ADMINISTRADORES,
    colorBadge: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300',
    colorIcono: 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
  },
  {
    id: 'almacenista',
    titulo: 'Almacenistas',
    rol: 'ALMACENISTA',
    descripcion: 'Personal encargado de puntos de almacén, inventario de repuestos, lubricantes y ventas.',
    icono: 'warehouse',
    ruta: ROUTES.EMPLEADOS_ALMACEN,
    colorBadge: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    colorIcono: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  },
  {
    id: 'conductor',
    titulo: 'Conductores',
    rol: 'CONDUCTOR',
    descripcion: 'Hojas de vida, licencias de conducción, vigencias y control operativo de conductores.',
    icono: 'badge',
    ruta: ROUTES.CONDUCTORES,
    colorBadge: 'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300',
    colorIcono: 'bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400',
  },
  {
    id: 'contador',
    titulo: 'Contadores',
    rol: 'CONTADOR',
    descripcion: 'Equipo contable con acceso a libros, estados financieros, impuestos, DIAN y nómina.',
    icono: 'account_balance',
    ruta: ROUTES.EMPLEADOS_CONTADORES,
    colorBadge: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
    colorIcono: 'bg-blue-50 text-[#0D3B8E] dark:bg-blue-900/30 dark:text-blue-400',
  },
  {
    id: 'auxiliar-contable',
    titulo: 'Auxiliar Contable',
    rol: 'AUXILIAR_CONTABLE',
    descripcion: 'Apoyo en registro de comprobantes, causación de facturas, conciliaciones y libros auxiliares.',
    icono: 'calculate',
    ruta: ROUTES.EMPLEADOS_AUXILIAR_CONTABLE,
    colorBadge: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/40 dark:text-cyan-300',
    colorIcono: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400',
  },
  {
    id: 'encomiendas',
    titulo: 'Empleados Encomiendas',
    rol: 'ENCOMIENDAS',
    descripcion: 'Personal operativo a cargo de recepción, guías, despachos y entrega de paquetería.',
    icono: 'person_pin',
    ruta: ROUTES.EMPLEADOS_ENCOMIENDAS,
    colorBadge: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300',
    colorIcono: 'bg-orange-50 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
  },
  {
    id: 'taquillero',
    titulo: 'Taquilleros',
    rol: 'TAQUILLERO',
    descripcion: 'Personal de venta de tiquetes, asignación de oficinas/taquillas y arqueo de turnos.',
    icono: 'assignment_ind',
    ruta: ROUTES.TAQUILLEROS,
    colorBadge: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
    colorIcono: 'bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400',
  },
  {
    id: 'tesorera',
    titulo: 'Tesorería (Tesorera)',
    rol: 'TESORERA',
    descripcion: 'Gestión de caja, bancos, cuentas por pagar, trazabilidad Wompi y liquidaciones.',
    icono: 'account_balance_wallet',
    ruta: ROUTES.EMPLEADOS_TESORERA,
    colorBadge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    colorIcono: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  },
  {
    id: 'tesoreria',
    titulo: 'Tesorería',
    rol: 'TESORERIA',
    descripcion: 'Equipo de tesorería encargado de recaudo, caja, bancos, pagos y conciliación Wompi.',
    icono: 'savings',
    ruta: ROUTES.EMPLEADOS_TESORERIA,
    colorBadge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    colorIcono: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  },
  {
    id: 'revisor-fiscal',
    titulo: 'Revisor Fiscal',
    rol: 'REVISOR_FISCAL',
    descripcion: 'Revisión y auditoría de estados financieros, libros, impuestos, DIAN y trazabilidad de pagos.',
    icono: 'fact_check',
    ruta: ROUTES.EMPLEADOS_REVISOR_FISCAL,
    colorBadge: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300',
    colorIcono: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400',
  },
  {
    id: 'auxiliar-administrativa',
    titulo: 'Auxiliar Administrativa',
    rol: 'AUXILIAR_ADMINISTRATIVA',
    descripcion: 'Soporte administrativo de agencias, oficinas, pólizas, documentación y operación general.',
    icono: 'support_agent',
    ruta: ROUTES.EMPLEADOS_AUXILIAR_ADMINISTRATIVA,
    colorBadge: 'bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-900/40 dark:text-fuchsia-300',
    colorIcono: 'bg-fuchsia-50 text-fuchsia-700 dark:bg-fuchsia-900/30 dark:text-fuchsia-400',
  },
  {
    id: 'gestion-humana',
    titulo: 'Gestión Humana',
    rol: 'GESTION_HUMANA',
    descripcion: 'Administración de personal por rol, contratos, novedades y nómina electrónica.',
    icono: 'diversity_3',
    ruta: ROUTES.EMPLEADOS_GESTION_HUMANA,
    colorBadge: 'bg-pink-100 text-pink-800 dark:bg-pink-900/40 dark:text-pink-300',
    colorIcono: 'bg-pink-50 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400',
  },
];

const OTROS_ROLES: ModuloRolEmpleado[] = [
  {
    id: 'propietario',
    titulo: 'Propietarios / Socios',
    rol: 'PROPIETARIO',
    descripcion: 'Socios propietarios de vehículos vinculados a la cooperativa y sus extractos.',
    icono: 'key',
    ruta: ROUTES.EMPLEADOS_PROPIETARIOS,
    colorBadge: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300',
    colorIcono: 'bg-yellow-50 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  },
  {
    id: 'cliente',
    titulo: 'Clientes',
    rol: 'CLIENTE',
    descripcion: 'Cuentas de viajeros y compradores registrados en la plataforma E-commerce.',
    icono: 'shopping_bag',
    ruta: ROUTES.EMPLEADOS_CLIENTES,
    colorBadge: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    colorIcono: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
  {
    id: 'nomina',
    titulo: 'Nómina, PILA y DIAN',
    rol: 'NÓMINA',
    descripcion: 'Liquidación mensual de empleados, novedades, prestaciones, PILA y nómina electrónica.',
    icono: 'payments',
    ruta: ROUTES.CONT_NOMINA,
    colorBadge: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300',
    colorIcono: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400',
  },
];

export const GestionEmpleadosPage: React.FC = () => {
  const navigate = useNavigate();

  const renderGrid = (items: ModuloRolEmpleado[]) => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {items.map((mod) => (
        <button
          key={mod.id}
          type="button"
          onClick={() => navigate(mod.ruta)}
          className="group text-left p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#0D3B8E] dark:hover:border-blue-500 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4 cursor-pointer"
        >
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${mod.colorIcono}`}>
                <span className="material-symbols-outlined text-xl">{mod.icono}</span>
              </div>
              <span className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full ${mod.colorBadge}`}>
                {mod.rol}
              </span>
            </div>

            <div>
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 group-hover:text-[#0D3B8E] dark:group-hover:text-blue-400 transition-colors">
                {mod.titulo}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                {mod.descripcion}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-bold text-[#0D3B8E] dark:text-blue-400">
            <span>Gestionar</span>
            <span className="material-symbols-outlined text-base group-hover:translate-x-1 transition-transform">
              arrow_forward
            </span>
          </div>
        </button>
      ))}
    </div>
  );

  return (
    <Layout>
      <div className="p-4 md:p-6 max-w-[1400px] mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <span className="material-symbols-outlined text-[#0D3B8E] dark:text-blue-400">groups</span>
              Gestión de Empleados por Rol
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Selecciona un rol del sistema para administrar su personal, cuentas y asignaciones operativas.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate(ROUTES.USUARIOS)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0D3B8E] hover:bg-blue-900 text-white text-xs font-bold cursor-pointer"
          >
            <span className="material-symbols-outlined text-base">manage_accounts</span>
            Ver todos los usuarios
          </button>
        </div>

        <div className="space-y-3">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
            Roles de Empleados y Administración ({ROLES_EMPLEADOS.length})
          </h2>
          {renderGrid(ROLES_EMPLEADOS)}
        </div>

        <div className="space-y-3">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
            Asociados, Clientes y Nómina
          </h2>
          {renderGrid(OTROS_ROLES)}
        </div>
      </div>
    </Layout>
  );
};
