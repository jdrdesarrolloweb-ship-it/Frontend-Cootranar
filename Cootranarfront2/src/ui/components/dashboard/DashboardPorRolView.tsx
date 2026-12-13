import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../layout/Layout';
import { BusCootranarAnimado } from './BusCootranarAnimado';
import { ROUTES } from '../../../shared/constants';
import { CATALOGO_PAGINAS } from '../../../shared/constants/paginasPermisos';
import { usePermisos } from '../../context/PermisosContext';
import { useSidebar } from '../../context/SidebarContext';
import { trazabilidadPagosApi } from '../../../infrastructure/services/trazabilidadPagosApi';
import type { KpisTrazabilidadDTO } from '../../../application/dto/TrazabilidadPagosDTO';
import busCootranarSide from '../../../assets/bus-cootranar-side.png';

const BLUE = '#0D3B8E';
const VIOLET = '#6d28d9';

interface AccesoRapido {
  titulo: string;
  descripcion: string;
  icono: string;
  ruta: string;
  color: string;
}

interface ConfigRolDashboard {
  titulo: string;
  subtitulo: string;
  badge: string;
  accesos: AccesoRapido[];
  cargarKpisWompi?: boolean;
}

const CONFIG_POR_ROL: Record<string, ConfigRolDashboard> = {
  TESORERA: {
    titulo: 'Dashboard de Tesorería',
    subtitulo: 'Control de recaudo Wompi, tarifas de pasarela, bancos, caja y liquidaciones.',
    badge: 'TESORERÍA',
    cargarKpisWompi: true,
    accesos: [
      { titulo: 'Trazabilidad Pagos', descripcion: 'Auditoría Wompi, tarifas/IVA y sincronización en vivo.', icono: 'timeline', ruta: ROUTES.TRAZABILIDAD_PAGOS, color: 'bg-blue-50 text-[#0D3B8E] dark:bg-blue-900/30 dark:text-blue-400' },
      { titulo: 'Bancos y CxP', descripcion: 'Cuentas bancarias, conciliación y pagos a terceros.', icono: 'account_balance_wallet', ruta: ROUTES.CONT_TESORERIA, color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' },
      { titulo: 'Caja (turnos X/Z)', descripcion: 'Apertura, movimientos, arqueo y cierre de turno.', icono: 'point_of_sale', ruta: ROUTES.CAJA, color: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' },
      { titulo: 'Caja menor y NIIF', descripcion: 'Caja menor, cartera por edades y planes de pago.', icono: 'payments', ruta: ROUTES.CONT_CAJA_MENOR_NIIF, color: 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' },
      { titulo: 'Facturación electrónica', descripcion: 'Control de CUFE, PDF y reenvío DIAN.', icono: 'receipt', ruta: ROUTES.CONT_FACTURAS, color: 'bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400' },
      { titulo: 'Extractos por bus', descripcion: 'Liquidación mensual de buses y socios.', icono: 'request_quote', ruta: ROUTES.CONT_LIQUIDACIONES, color: 'bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400' },
    ],
  },
  TESORERIA: {
    titulo: 'Dashboard de Tesorería',
    subtitulo: 'Control de recaudo Wompi, tarifas de pasarela, bancos, caja y liquidaciones.',
    badge: 'TESORERÍA',
    cargarKpisWompi: true,
    accesos: [
      { titulo: 'Trazabilidad Pagos', descripcion: 'Auditoría Wompi, tarifas/IVA y sincronización en vivo.', icono: 'timeline', ruta: ROUTES.TRAZABILIDAD_PAGOS, color: 'bg-blue-50 text-[#0D3B8E] dark:bg-blue-900/30 dark:text-blue-400' },
      { titulo: 'Bancos y CxP', descripcion: 'Cuentas bancarias, conciliación y pagos a terceros.', icono: 'account_balance_wallet', ruta: ROUTES.CONT_TESORERIA, color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' },
      { titulo: 'Caja (turnos X/Z)', descripcion: 'Apertura, movimientos, arqueo y cierre de turno.', icono: 'point_of_sale', ruta: ROUTES.CAJA, color: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' },
      { titulo: 'Caja menor y NIIF', descripcion: 'Caja menor, cartera por edades y planes de pago.', icono: 'payments', ruta: ROUTES.CONT_CAJA_MENOR_NIIF, color: 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' },
      { titulo: 'Facturación electrónica', descripcion: 'Control de CUFE, PDF y reenvío DIAN.', icono: 'receipt', ruta: ROUTES.CONT_FACTURAS, color: 'bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400' },
      { titulo: 'Extractos por bus', descripcion: 'Liquidación mensual de buses y socios.', icono: 'request_quote', ruta: ROUTES.CONT_LIQUIDACIONES, color: 'bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400' },
    ],
  },
  CONTADOR: {
    titulo: 'Dashboard Contable',
    subtitulo: 'Acceso rápido a contabilidad, estados financieros, impuestos DIAN y trazabilidad.',
    badge: 'CONTABILIDAD',
    cargarKpisWompi: true,
    accesos: [
      { titulo: 'Dashboard Contable', descripcion: 'Resumen financiero, alertas y buscador contable.', icono: 'monitoring', ruta: ROUTES.CONT, color: 'bg-blue-50 text-[#0D3B8E] dark:bg-blue-900/30 dark:text-blue-400' },
      { titulo: 'Comprobantes', descripcion: 'Comprobantes manuales, borradores y plantillas.', icono: 'receipt_long', ruta: ROUTES.CONT_COMPROBANTES, color: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400' },
      { titulo: 'Facturación electrónica', descripcion: 'Tiquetes, encomiendas, almacén y nómina DIAN.', icono: 'receipt', ruta: ROUTES.CONT_FACTURAS, color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' },
      { titulo: 'Libros contables', descripcion: 'Balance de prueba, diario, mayor y auxiliares.', icono: 'menu_book', ruta: ROUTES.CONT_LIBROS, color: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' },
      { titulo: 'Estados financieros', descripcion: 'Situación financiera, resultados y flujo de efectivo.', icono: 'account_balance', ruta: ROUTES.CONT_ESTADOS, color: 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' },
      { titulo: 'Impuestos y UVT', descripcion: 'IVA, retenciones, exógena, ICA y renta.', icono: 'percent', ruta: ROUTES.CONT_IMPUESTOS, color: 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400' },
    ],
  },
  AUXILIAR_CONTABLE: {
    titulo: 'Dashboard Auxiliar Contable',
    subtitulo: 'Registro de comprobantes, facturación electrónica, libros auxiliares y conciliación.',
    badge: 'AUXILIAR CONTABLE',
    cargarKpisWompi: true,
    accesos: [
      { titulo: 'Dashboard Contable', descripcion: 'Resumen financiero, alertas y movimientos recientes.', icono: 'monitoring', ruta: ROUTES.CONT, color: 'bg-blue-50 text-[#0D3B8E] dark:bg-blue-900/30 dark:text-blue-400' },
      { titulo: 'Comprobantes', descripcion: 'Registro y causación de comprobantes contables.', icono: 'receipt_long', ruta: ROUTES.CONT_COMPROBANTES, color: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400' },
      { titulo: 'Facturación electrónica', descripcion: 'Revisión y soporte de facturas electrónicas DIAN.', icono: 'receipt', ruta: ROUTES.CONT_FACTURAS, color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' },
      { titulo: 'Libros contables', descripcion: 'Auxiliares por tercero, diario y balances.', icono: 'menu_book', ruta: ROUTES.CONT_LIBROS, color: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' },
      { titulo: 'Terceros y PUC', descripcion: 'Catálogo de terceros y plan de cuentas.', icono: 'groups', ruta: ROUTES.CONT_TERCEROS, color: 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' },
      { titulo: 'Trazabilidad Pagos', descripcion: 'Consulta de recaudo y comisiones Wompi.', icono: 'timeline', ruta: ROUTES.TRAZABILIDAD_PAGOS, color: 'bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400' },
    ],
  },
  REVISOR_FISCAL: {
    titulo: 'Dashboard de Revisoría Fiscal',
    subtitulo: 'Auditoría de estados financieros, libros oficiales, impuestos DIAN y trazabilidad de pagos.',
    badge: 'REVISOR FISCAL',
    cargarKpisWompi: true,
    accesos: [
      { titulo: 'Estados financieros', descripcion: 'Balance general, resultados y flujo de efectivo.', icono: 'account_balance', ruta: ROUTES.CONT_ESTADOS, color: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400' },
      { titulo: 'Libros contables', descripcion: 'Revisión de diario, mayor, balance de prueba y auxiliares.', icono: 'menu_book', ruta: ROUTES.CONT_LIBROS, color: 'bg-blue-50 text-[#0D3B8E] dark:bg-blue-900/30 dark:text-blue-400' },
      { titulo: 'Impuestos y UVT', descripcion: 'Auditoría de IVA, retenciones, exógena, ICA y renta.', icono: 'percent', ruta: ROUTES.CONT_IMPUESTOS, color: 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400' },
      { titulo: 'Facturación electrónica', descripcion: 'Verificación de CUFE, notas y envíos DIAN.', icono: 'receipt', ruta: ROUTES.CONT_FACTURAS, color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' },
      { titulo: 'Trazabilidad Pagos', descripcion: 'Auditoría de transacciones Wompi, tarifas e IVA.', icono: 'timeline', ruta: ROUTES.TRAZABILIDAD_PAGOS, color: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' },
      { titulo: 'Ingresos por Bus', descripcion: 'Control de recaudo e ingresos operativos por vehículo.', icono: 'bar_chart', ruta: ROUTES.REPORTE_INGRESOS, color: 'bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400' },
      { titulo: 'Auditoría del sistema', descripcion: 'Quién creó, modificó o eliminó cada registro y los accesos.', icono: 'policy', ruta: ROUTES.AUDITORIA, color: 'bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400' },
    ],
  },
  AUDITOR: {
    titulo: 'Dashboard de Auditoría',
    subtitulo: 'Quién creó, modificó o eliminó información en el sistema.',
    badge: 'AUDITOR',
    accesos: [
      { titulo: 'Auditoría', descripcion: 'Lo que hace cada usuario: viajes, vehículos, documentos, contabilidad y más.', icono: 'policy', ruta: ROUTES.AUDITORIA, color: 'bg-blue-50 text-[#0D3B8E] dark:bg-blue-900/30 dark:text-blue-400' },
    ],
  },
  AUXILIAR_ADMINISTRATIVA: {
    titulo: 'Dashboard Auxiliar Administrativa',
    subtitulo: 'Soporte administrativo de agencias, oficinas, pólizas, documentación y operación.',
    badge: 'AUXILIAR ADMINISTRATIVA',
    accesos: [
      { titulo: 'Agencias', descripcion: 'Gestión de agencias y puntos de atención.', icono: 'storefront', ruta: ROUTES.AGENCIAS, color: 'bg-fuchsia-50 text-fuchsia-700 dark:bg-fuchsia-900/30 dark:text-fuchsia-400' },
      { titulo: 'Oficinas', descripcion: 'Administración de oficinas y taquillas.', icono: 'apartment', ruta: ROUTES.OFICINAS, color: 'bg-blue-50 text-[#0D3B8E] dark:bg-blue-900/30 dark:text-blue-400' },
      { titulo: 'Ciudades', descripcion: 'Catálogo de municipios y destinos habilitados.', icono: 'location_city', ruta: ROUTES.CIUDADES, color: 'bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400' },
      { titulo: 'Aseguradoras', descripcion: 'Directorio de compañías aseguradoras aliadas.', icono: 'verified_user', ruta: ROUTES.ASEGURADORAS, color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' },
      { titulo: 'Pólizas', descripcion: 'Control de vigencias SOAT, RCC y RCE de flota.', icono: 'description', ruta: ROUTES.POLIZAS, color: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' },
      { titulo: 'Contenido Web', descripcion: 'Actualización de información pública de la plataforma.', icono: 'web', ruta: ROUTES.CONTENIDO_WEB, color: 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' },
    ],
  },
  GESTION_HUMANA: {
    titulo: 'Dashboard de Gestión Humana',
    subtitulo: 'Administración de personal por rol operativo, nómina electrónica, PILA y novedades.',
    badge: 'GESTIÓN HUMANA',
    accesos: [
      { titulo: 'Tablero de Gestión Humana', descripcion: 'Alertas de contratos, prueba, documentos y ausentes hoy.', icono: 'monitoring', ruta: ROUTES.GH, color: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400' },
      { titulo: 'Hojas de vida', descripcion: 'Datos, familia, estudios, documentos y vacaciones del personal.', icono: 'badge', ruta: ROUTES.GH_EMPLEADOS, color: 'bg-blue-50 text-[#0D3B8E] dark:bg-blue-900/30 dark:text-blue-400' },
      { titulo: 'Contratos', descripcion: 'Contratos, otrosíes, prórrogas y terminaciones.', icono: 'contract', ruta: ROUTES.GH_CONTRATOS, color: 'bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400' },
      { titulo: 'Ausentismo', descripcion: 'Aprobación de vacaciones, permisos, licencias e incapacidades.', icono: 'event_busy', ruta: ROUTES.GH_AUSENTISMO, color: 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400' },
      { titulo: 'Turnos', descripcion: 'Malla semanal, horas extra, recargos y cumplimiento.', icono: 'calendar_view_week', ruta: ROUTES.GH_TURNOS, color: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400' },
      { titulo: 'PESV conductores', descripcion: 'Habilitación, exámenes, pruebas, comparendos y siniestros.', icono: 'health_and_safety', ruta: ROUTES.GH_PESV, color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' },
      { titulo: 'SG-SST', descripcion: 'Exámenes médicos, accidentes, EPP, dotación e indicadores.', icono: 'medical_services', ruta: ROUTES.GH_SST, color: 'bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400' },
      { titulo: 'Selección', descripcion: 'Vacantes, candidatos, entrevistas y contratación.', icono: 'person_search', ruta: ROUTES.GH_SELECCION, color: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' },
      { titulo: 'Ingreso y retiro', descripcion: 'Paz y salvo por área con verificación automática.', icono: 'fact_check', ruta: ROUTES.GH_TRAMITES, color: 'bg-blue-50 text-[#0D3B8E] dark:bg-blue-900/30 dark:text-blue-400' },
      { titulo: 'Disciplinario', descripcion: 'Debido proceso, descargos, sanciones e impugnaciones.', icono: 'gavel', ruta: ROUTES.GH_DISCIPLINARIO, color: 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400' },
      { titulo: 'Desempeño y formación', descripcion: 'Ciclos de evaluación, capacitaciones y plan anual.', icono: 'grading', ruta: ROUTES.GH_DESEMPENO, color: 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' },
      { titulo: 'Indicadores y certificados', descripcion: 'Planta, rotación, ausentismo y certificados laborales.', icono: 'analytics', ruta: ROUTES.GH_INDICADORES, color: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400' },
      { titulo: 'Estructura organizacional', descripcion: 'Áreas, cargos, escala salarial y organigrama.', icono: 'account_tree', ruta: ROUTES.GH_ESTRUCTURA, color: 'bg-violet-50 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400' },
      { titulo: 'Panel de Empleados por Rol', descripcion: 'Directorio unificado para gestionar todos los roles.', icono: 'groups', ruta: ROUTES.GESTION_EMPLEADOS, color: 'bg-blue-50 text-[#0D3B8E] dark:bg-blue-900/30 dark:text-blue-400' },
      { titulo: 'Nómina, PILA y DIAN', descripcion: 'Liquidación mensual, prestaciones y nómina electrónica.', icono: 'payments', ruta: ROUTES.CONT_NOMINA, color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' },
      { titulo: 'Conductores', descripcion: 'Hojas de vida, licencias y control operativo.', icono: 'badge', ruta: ROUTES.CONDUCTORES, color: 'bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400' },
      { titulo: 'Taquilleros', descripcion: 'Personal de taquillas, oficinas y turnos.', icono: 'assignment_ind', ruta: ROUTES.TAQUILLEROS, color: 'bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400' },
      { titulo: 'Almacenistas', descripcion: 'Personal de puntos de almacén de repuestos.', icono: 'warehouse', ruta: ROUTES.EMPLEADOS_ALMACEN, color: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' },
      { titulo: 'Empleados Encomiendas', descripcion: 'Personal operativo de carga y paquetería.', icono: 'person_pin', ruta: ROUTES.EMPLEADOS_ENCOMIENDAS, color: 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' },
    ],
  },
  ALMACENISTA: {
    titulo: 'Dashboard de Almacén',
    subtitulo: 'Operación de repuestos, lubricantes, inventario, caja y cartera de socios.',
    badge: 'ALMACÉN',
    accesos: [
      { titulo: 'Resumen de Almacén', descripcion: 'Ventas del día, valor del inventario y alertas de stock.', icono: 'monitoring', ruta: ROUTES.ALMACEN, color: 'bg-blue-50 text-[#0D3B8E] dark:bg-blue-900/30 dark:text-blue-400' },
      { titulo: 'Punto de Venta', descripcion: 'Venta a socios (contado/crédito) y público.', icono: 'point_of_sale', ruta: ROUTES.ALMACEN_VENTA, color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' },
      { titulo: 'Caja (turnos X/Z)', descripcion: 'Apertura, arqueo y cierre de turno de caja.', icono: 'payments', ruta: ROUTES.CAJA, color: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' },
      { titulo: 'Inventario y Kárdex', descripcion: 'Existencias por bodega, costo promedio y ajustes.', icono: 'warehouse', ruta: ROUTES.ALMACEN_INVENTARIO, color: 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' },
      { titulo: 'Compras', descripcion: 'Entradas de mercancía y facturas de proveedores.', icono: 'add_shopping_cart', ruta: ROUTES.ALMACEN_COMPRAS, color: 'bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400' },
      { titulo: 'Consumo Flota', descripcion: 'Salidas de repuestos para mantenimiento de buses.', icono: 'build', ruta: ROUTES.ALMACEN_CONSUMO, color: 'bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400' },
    ],
  },
  TAQUILLERO: {
    titulo: 'Dashboard de Taquilla',
    subtitulo: 'Emisión de tiquetes en tiempo real, programación de viajes y control de caja.',
    badge: 'TAQUILLA',
    accesos: [
      { titulo: 'Venta de Tiquetes', descripcion: 'Reserva y emisión de pasajes con mapa de asientos.', icono: 'confirmation_number', ruta: ROUTES.TAQUILLA, color: 'bg-blue-50 text-[#0D3B8E] dark:bg-blue-900/30 dark:text-blue-400' },
      { titulo: 'Tiquetes por Viaje', descripcion: 'Lista de pasajeros, abordaje y reprogramaciones.', icono: 'receipt_long', ruta: ROUTES.GESTION_TIQUETES, color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' },
      { titulo: 'Caja (turnos X/Z)', descripcion: 'Control de recaudo en efectivo y cierre de turno.', icono: 'point_of_sale', ruta: ROUTES.CAJA, color: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' },
      { titulo: 'Viajes Programados', descripcion: 'Horarios de salida y asignación de buses.', icono: 'schedule', ruta: ROUTES.VIAJES, color: 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' },
      { titulo: 'Buses Semilla', descripcion: 'Viajes futuros pendientes de asignar vehículo real.', icono: 'airport_shuttle', ruta: ROUTES.BUSES_SEMILLA, color: 'bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400' },
    ],
  },
  ENCOMIENDAS: {
    titulo: 'Dashboard de Encomiendas',
    subtitulo: 'Gestión de guías de paquetería, despachos entre agencias y tarifas de carga.',
    badge: 'ENCOMIENDAS',
    accesos: [
      { titulo: 'Encomiendas', descripcion: 'Registro, cotización, emisión de guías y rastreo.', icono: 'inventory_2', ruta: ROUTES.ENCOMIENDAS, color: 'bg-blue-50 text-[#0D3B8E] dark:bg-blue-900/30 dark:text-blue-400' },
      { titulo: 'Despachos', descripcion: 'Manifiestos de carga y envíos entre agencias.', icono: 'local_shipping', ruta: ROUTES.DESPACHOS, color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' },
      { titulo: 'Tarifas Encomiendas', descripcion: 'Tarifas base por ruta y peso/volumen.', icono: 'price_change', ruta: ROUTES.TARIFAS_ENCOMIENDAS, color: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' },
      { titulo: 'Oficinas Encomiendas', descripcion: 'Puntos autorizados de recepción y entrega.', icono: 'store', ruta: ROUTES.OFICINAS_ENCOMIENDAS, color: 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' },
    ],
  },
};

function formatearCOP(valor: number) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(valor || 0);
}

interface Props {
  rol: string;
  nombreUsuario?: string;
}

export const DashboardPorRolView: React.FC<Props> = ({ rol, nombreUsuario }) => {
  const navigate = useNavigate();
  const { tieneAccesoRuta, obtenerRutasEfectivas } = usePermisos();
  const { theme, isMobile } = useSidebar();
  const isDark = theme === 'dark';

  const [kpisWompi, setKpisWompi] = useState<KpisTrazabilidadDTO | null>(null);
  const [zoomBus, setZoomBus] = useState<number>(1);
  const [replayBus, setReplayBus] = useState<number>(0);
  const [moduloDestacadoIdx, setModuloDestacadoIdx] = useState<number>(0);

  const rolKey = rol === 'EMPLEADO_ENCOMIENDAS' ? 'ENCOMIENDAS' : rol;
  const config = CONFIG_POR_ROL[rolKey];

  useEffect(() => {
    if (!config?.cargarKpisWompi) return;
    trazabilidadPagosApi.obtenerKpis().then(setKpisWompi).catch(() => {});
  }, [config?.cargarKpisWompi]);

  // Filtrar accesos rápidos según permisos reales asignados al rol
  const accesosVisibles: AccesoRapido[] = config
    ? config.accesos.filter((a) => tieneAccesoRuta(a.ruta, rol))
    : obtenerRutasEfectivas(rol)
        .filter((r) => r !== ROUTES.DASHBOARD)
        .slice(0, 9)
        .map((ruta) => {
          const info = CATALOGO_PAGINAS.find((p) => p.ruta === ruta);
          return {
            titulo: info?.label || ruta,
            descripcion: info?.seccion ? `Módulo ${info.seccion}` : 'Acceso habilitado para tu rol.',
            icono: info?.icono || 'arrow_forward',
            ruta,
            color: 'bg-blue-50 text-[#0D3B8E] dark:bg-blue-900/30 dark:text-blue-400',
          };
        });

  const moduloPrincipal = accesosVisibles[moduloDestacadoIdx] || accesosVisibles[0] || null;

  // Misma paleta studio del Dashboard Administrativo (claro y oscuro)
  const ui = isDark
    ? {
        surface: '#111115',
        stageBg: 'radial-gradient(circle at 42% 45%, #1d2030 0%, #121218 60%, #0d0d11 100%)',
        border: 'rgba(255, 255, 255, 0.08)',
        borderSoft: 'rgba(255, 255, 255, 0.05)',
        text: '#f8fafc',
        textMuted: '#94a3b8',
        pillBg: '#1b1b22',
        pillActiveBg: '#f8fafc',
        pillActiveText: '#09090b',
        glass: 'rgba(18, 18, 24, 0.86)',
        slotBg: 'rgba(255, 255, 255, 0.05)',
        slotActiveBg: 'rgba(124, 58, 237, 0.22)',
        shadow: '0 12px 32px rgba(0, 0, 0, 0.45)',
      }
    : {
        surface: '#ffffff',
        stageBg: 'radial-gradient(circle at 42% 38%, #ffffff 0%, #f5f7fb 58%, #eef2f7 100%)',
        border: 'rgba(15, 23, 42, 0.07)',
        borderSoft: 'rgba(15, 23, 42, 0.05)',
        text: '#0f172a',
        textMuted: '#64748b',
        pillBg: '#f1f5f9',
        pillActiveBg: '#0f172a',
        pillActiveText: '#ffffff',
        glass: 'rgba(255, 255, 255, 0.92)',
        slotBg: 'rgba(241, 245, 249, 0.85)',
        slotActiveBg: '#f5f3ff',
        shadow: '0 10px 30px -6px rgba(15, 23, 42, 0.07), 0 2px 6px rgba(15, 23, 42, 0.03)',
      };

  return (
    <Layout>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
        {/* ── 1. Cabecera moderna estilo pill navigation ── */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '14px',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h2
                style={{
                  fontSize: isMobile ? '21px' : '25px',
                  fontWeight: 800,
                  color: ui.text,
                  margin: 0,
                  letterSpacing: '-0.025em',
                }}
              >
                {config?.titulo || `Panel de ${rol}`}
              </h2>
              <span
                style={{
                  fontSize: '10.5px',
                  fontWeight: 800,
                  padding: '4px 10px',
                  borderRadius: '999px',
                  background: isDark ? 'rgba(132, 204, 22, 0.16)' : '#ecfccb',
                  color: isDark ? '#bef264' : '#3f6212',
                  letterSpacing: '0.05em',
                }}
              >
                {config?.badge || rol}
              </span>
            </div>
            <p style={{ fontSize: '12.5px', color: ui.textMuted, margin: '4px 0 0' }}>
              {nombreUsuario ? `Hola, ${nombreUsuario}. ` : ''}
              {config?.subtitulo || 'Accesos directos a los módulos habilitados para tu rol.'}
            </p>
          </div>

          {/* CTA principal derecha */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            {!isMobile && nombreUsuario && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '6px 12px 6px 8px',
                  borderRadius: '999px',
                  background: ui.surface,
                  border: `1px solid ${ui.border}`,
                  fontSize: '12px',
                  fontWeight: 600,
                  color: ui.text,
                }}
              >
                <span
                  style={{
                    width: '24px',
                    height: '24px',
                    borderRadius: '50%',
                    background: BLUE,
                    color: 'white',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '11px',
                    fontWeight: 800,
                  }}
                >
                  {nombreUsuario.charAt(0).toUpperCase()}
                </span>
                <span>{nombreUsuario}</span>
              </div>
            )}

            {moduloPrincipal && (
              <button
                type="button"
                onClick={() => navigate(moduloPrincipal.ruta)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                  background: ui.pillActiveBg,
                  color: ui.pillActiveText,
                  border: 'none',
                  borderRadius: '999px',
                  padding: '9px 18px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  boxShadow: ui.shadow,
                  fontFamily: 'inherit',
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
                  {moduloPrincipal.icono}
                </span>
                Ir a {moduloPrincipal.titulo}
              </button>
            )}
          </div>
        </div>

        {/* ── 2. Escenario Hero del Bus Cootranar 5775 + KPIs Inline + Panel Flotante Derecho ── */}
        <div
          style={{
            position: 'relative',
            borderRadius: '26px',
            background: ui.stageBg,
            border: `1px solid ${ui.border}`,
            boxShadow: ui.shadow,
            padding: isMobile ? '18px' : '24px 26px',
            overflow: 'hidden',
          }}
        >
          {/* Fila superior de KPIs inline */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '16px',
              marginBottom: '18px',
            }}
          >
            {config?.cargarKpisWompi && kpisWompi ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '18px' : '32px', flexWrap: 'wrap' }}>
                <div>
                  <span style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: ui.textMuted, marginBottom: '3px' }}>
                    Recaudo Wompi
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: isMobile ? '19px' : '23px', fontWeight: 800, color: ui.text }}>
                      {formatearCOP(kpisWompi.totalRecaudado)}
                    </span>
                    <span style={{ fontSize: '10.5px', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', background: '#a3e635', color: '#1a2e05' }}>
                      {kpisWompi.aprobados} aprob.
                    </span>
                  </div>
                </div>

                <div>
                  <span style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: ui.textMuted, marginBottom: '3px' }}>
                    Neto Cootranar
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: isMobile ? '19px' : '23px', fontWeight: 800, color: ui.text }}>
                      {formatearCOP(kpisWompi.totalNetoRecaudado ?? 0)}
                    </span>
                    <span style={{ fontSize: '10.5px', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', background: '#a3e635', color: '#1a2e05' }}>
                      {kpisWompi.tasaAprobacion}%
                    </span>
                  </div>
                </div>

                <div>
                  <span style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: ui.textMuted, marginBottom: '3px' }}>
                    Tarifa / Imp. Wompi
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: isMobile ? '19px' : '23px', fontWeight: 800, color: ui.text }}>
                      -{formatearCOP(kpisWompi.totalTarifasWompi ?? 0)}
                    </span>
                    <span style={{ fontSize: '10.5px', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', background: '#7c3aed', color: '#ffffff' }}>
                      IVA 19%
                    </span>
                  </div>
                </div>

                <div>
                  <span style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: ui.textMuted, marginBottom: '3px' }}>
                    Pagos Pendientes
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: isMobile ? '19px' : '23px', fontWeight: 800, color: ui.text }}>
                      {kpisWompi.pendientes}
                    </span>
                    <span
                      style={{
                        fontSize: '10.5px',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '999px',
                        background: isDark ? 'rgba(59, 130, 246, 0.2)' : '#e0e7ff',
                        color: isDark ? '#93c5fd' : BLUE,
                      }}
                    >
                      Sync 3 min
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '18px' : '34px', flexWrap: 'wrap' }}>
                <div>
                  <span style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: ui.textMuted, marginBottom: '3px' }}>
                    Módulos Habilitados
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: isMobile ? '20px' : '24px', fontWeight: 800, color: ui.text }}>
                      {accesosVisibles.length}
                    </span>
                    <span style={{ fontSize: '10.5px', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', background: '#a3e635', color: '#1a2e05' }}>
                      Activos
                    </span>
                  </div>
                </div>

                <div>
                  <span style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: ui.textMuted, marginBottom: '3px' }}>
                    Área Operativa
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: isMobile ? '18px' : '21px', fontWeight: 800, color: ui.text }}>
                      {config?.badge || rol}
                    </span>
                    <span style={{ fontSize: '10.5px', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', background: '#7c3aed', color: '#ffffff' }}>
                      Cootranar
                    </span>
                  </div>
                </div>

                <div>
                  <span style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: ui.textMuted, marginBottom: '3px' }}>
                    Estado del Sistema
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: isMobile ? '18px' : '21px', fontWeight: 800, color: ui.text }}>
                      En línea
                    </span>
                    <span
                      style={{
                        fontSize: '10.5px',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '999px',
                        background: isDark ? 'rgba(34, 197, 94, 0.2)' : '#dcfce7',
                        color: isDark ? '#86efac' : '#166534',
                      }}
                    >
                      Operativo
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Cuerpo del escenario: Bus animado + Panel flotante de accesos rápidos */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: isMobile ? '1fr' : 'minmax(0, 1.55fr) minmax(290px, 0.85fr)',
              gap: '20px',
              alignItems: 'center',
            }}
          >
            {/* Zona izquierda: Bus Cootranar 5775 animado + grilla de accesos rápidos */}
            <div style={{ position: 'relative', padding: isMobile ? '4px 0' : '8px 8px 6px 38px' }}>
              {!isMobile && (
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    bottom: '12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                    zIndex: 5,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setReplayBus((n) => n + 1)}
                    title="Repetir llegada del bus"
                    style={{
                      width: '30px',
                      height: '30px',
                      borderRadius: '50%',
                      border: `1px solid ${ui.border}`,
                      background: ui.surface,
                      color: ui.text,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: ui.shadow,
                    }}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>replay</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoomBus((z) => Math.min(1.12, +(z + 0.06).toFixed(2)))}
                    title="Acercar bus"
                    style={{
                      width: '30px',
                      height: '30px',
                      borderRadius: '50%',
                      border: `1px solid ${ui.border}`,
                      background: ui.surface,
                      color: ui.text,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: ui.shadow,
                    }}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>add</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoomBus((z) => Math.max(0.88, +(z - 0.06).toFixed(2)))}
                    title="Alejar bus"
                    style={{
                      width: '30px',
                      height: '30px',
                      borderRadius: '50%',
                      border: `1px solid ${ui.border}`,
                      background: ui.surface,
                      color: ui.text,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: ui.shadow,
                    }}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>remove</span>
                  </button>
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                <span
                  style={{
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    background: '#22c55e',
                    boxShadow: '0 0 8px rgba(34,197,94,0.6)',
                  }}
                />
                <span style={{ fontSize: '12px', fontWeight: 700, color: ui.text }}>
                  {moduloPrincipal
                    ? `Acceso destacado: ${moduloPrincipal.titulo}`
                    : 'Flota Cootranar Aerocondor 5775'}
                </span>
              </div>

              <BusCootranarAnimado
                triggerKey={`${rol}-${moduloDestacadoIdx}-${replayBus}`}
                zoom={zoomBus}
                isDark={isDark}
              />

              {/* Grilla de módulos clave debajo del bus (clic directo para abrir) */}
              {accesosVisibles.length > 0 && (
                <div
                  style={{
                    marginTop: '14px',
                    display: 'grid',
                    gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)',
                    gap: '8px',
                    padding: '10px',
                    borderRadius: '18px',
                    background: ui.glass,
                    backdropFilter: 'blur(10px)',
                    border: `1px solid ${ui.border}`,
                  }}
                >
                  {accesosVisibles.slice(0, 6).map((mod, idx) => {
                    const destacado = idx === moduloDestacadoIdx;
                    return (
                      <button
                        key={mod.ruta}
                        type="button"
                        onClick={() => navigate(mod.ruta)}
                        style={{
                          padding: '10px 12px',
                          borderRadius: '12px',
                          background: destacado ? ui.slotActiveBg : ui.slotBg,
                          border: destacado
                            ? `1.5px solid ${isDark ? 'rgba(167, 139, 250, 0.55)' : '#8b5cf6'}`
                            : `1px solid ${ui.borderSoft}`,
                          cursor: 'pointer',
                          textAlign: 'left',
                          fontFamily: 'inherit',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px' }}>
                          <span
                            className="material-symbols-outlined"
                            style={{ fontSize: '17px', color: destacado ? (isDark ? '#c4b5fd' : VIOLET) : BLUE }}
                          >
                            {mod.icono}
                          </span>
                          <span className="material-symbols-outlined" style={{ fontSize: '14px', color: ui.textMuted }}>
                            north_east
                          </span>
                        </div>
                        <div
                          style={{
                            fontSize: '12.5px',
                            fontWeight: 800,
                            color: destacado ? (isDark ? '#ddd6fe' : '#5b21b6') : ui.text,
                            marginTop: '5px',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {mod.titulo}
                        </div>
                        <div
                          style={{
                            fontSize: '10.5px',
                            color: ui.textMuted,
                            marginTop: '2px',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {mod.descripcion}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Panel flotante derecho: Accesos Directos del rol */}
            <div
              style={{
                background: ui.glass,
                backdropFilter: 'blur(14px)',
                borderRadius: '22px',
                border: `1px solid ${ui.border}`,
                boxShadow: ui.shadow,
                padding: '18px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                height: '100%',
              }}
            >
              <div>
                <span style={{ fontSize: '10px', fontWeight: 700, color: ui.textMuted, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  {accesosVisibles.length} accesos disponibles
                </span>
                <h3 style={{ margin: '2px 0 0', fontSize: '16px', fontWeight: 800, color: ui.text }}>
                  Accesos Rápidos
                </h3>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '7px',
                  maxHeight: '280px',
                  overflowY: 'auto',
                  paddingRight: '2px',
                }}
              >
                {accesosVisibles.slice(0, 6).map((item, idx) => (
                  <button
                    key={item.ruta}
                    type="button"
                    onClick={() => navigate(item.ruta)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      padding: '10px 12px',
                      borderRadius: '14px',
                      background: ui.surface,
                      border: `1px solid ${ui.borderSoft}`,
                      cursor: 'pointer',
                      textAlign: 'left',
                      fontFamily: 'inherit',
                      transition: 'border-color 0.15s ease',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      <span
                        style={{
                          width: '28px',
                          height: '28px',
                          borderRadius: '9px',
                          background: idx === 0
                            ? (isDark ? 'rgba(124, 58, 237, 0.24)' : '#ede9fe')
                            : ui.pillBg,
                          color: idx === 0 ? (isDark ? '#c4b5fd' : VIOLET) : ui.textMuted,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: '17px' }}>
                          {item.icono}
                        </span>
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: '12.5px',
                            fontWeight: 700,
                            color: ui.text,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {item.titulo}
                        </div>
                        <div
                          style={{
                            fontSize: '10.5px',
                            color: ui.textMuted,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {item.descripcion}
                        </div>
                      </div>
                    </div>
                    <span className="material-symbols-outlined" style={{ fontSize: '16px', color: ui.textMuted, flexShrink: 0 }}>
                      arrow_forward
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* ── 3. Tira Horizontal de Accesos con Mini-Bus (estilo tarjetas del mockup) ── */}
        {accesosVisibles.length > 0 && (
          <div
            style={{
              display: 'flex',
              gap: '12px',
              overflowX: 'auto',
              paddingBottom: '4px',
              scrollbarWidth: 'thin',
            }}
          >
            {accesosVisibles.slice(0, 8).map((item, idx) => {
              const activo = idx === moduloDestacadoIdx;
              return (
                <button
                  key={item.ruta}
                  type="button"
                  onClick={() => {
                    setModuloDestacadoIdx(idx);
                    if (activo) navigate(item.ruta);
                  }}
                  style={{
                    minWidth: '225px',
                    padding: '12px 14px',
                    borderRadius: '18px',
                    background: ui.surface,
                    border: activo ? `2px solid ${VIOLET}` : `1px solid ${ui.border}`,
                    boxShadow: activo
                      ? '0 8px 20px -4px rgba(109, 40, 217, 0.22)'
                      : ui.shadow,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    cursor: 'pointer',
                    textAlign: 'left',
                    fontFamily: 'inherit',
                    flexShrink: 0,
                    transition: 'all 0.16s ease',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '10px', fontWeight: 700, color: ui.textMuted, textTransform: 'uppercase' }}>
                      {config?.badge || rol}
                    </div>
                    <div
                      style={{
                        fontSize: '13px',
                        fontWeight: 800,
                        color: ui.text,
                        marginTop: '2px',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        maxWidth: '120px',
                      }}
                    >
                      {item.titulo}
                    </div>
                    <div style={{ fontSize: '10.5px', fontWeight: 700, color: activo ? VIOLET : ui.textMuted, marginTop: '2px' }}>
                      {activo ? 'Clic para abrir →' : 'Seleccionar'}
                    </div>
                  </div>
                  <img
                    src={busCootranarSide}
                    alt={item.titulo}
                    style={{
                      width: '74px',
                      height: 'auto',
                      objectFit: 'contain',
                      flexShrink: 0,
                      opacity: activo ? 1 : 0.85,
                    }}
                  />
                </button>
              );
            })}
          </div>
        )}

        {/* ── 4. Todos los módulos habilitados del rol ── */}
        {accesosVisibles.length > 0 && (
          <div>
            <h3 style={{ fontSize: '14px', fontWeight: 800, color: ui.text, margin: '0 0 12px 2px' }}>
              Todos tus módulos ({accesosVisibles.length})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {accesosVisibles.map((item) => (
                <button
                  key={item.ruta}
                  type="button"
                  onClick={() => navigate(item.ruta)}
                  style={{
                    background: ui.surface,
                    border: `1px solid ${ui.border}`,
                    borderRadius: '20px',
                    padding: '18px',
                    boxShadow: ui.shadow,
                    textAlign: 'left',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '14px',
                    fontFamily: 'inherit',
                    transition: 'transform 0.15s ease, border-color 0.15s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = VIOLET;
                    e.currentTarget.style.transform = 'translateY(-2px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = ui.border;
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}
                >
                  <div className="flex items-start gap-3.5">
                    <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${item.color}`}>
                      <span className="material-symbols-outlined text-2xl">{item.icono}</span>
                    </div>
                    <div className="min-w-0">
                      <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 800, color: ui.text }}>
                        {item.titulo}
                      </h4>
                      <p style={{ margin: '4px 0 0', fontSize: '12px', color: ui.textMuted, lineHeight: 1.45 }}>
                        {item.descripcion}
                      </p>
                    </div>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingTop: '10px',
                      borderTop: `1px solid ${ui.borderSoft}`,
                      fontSize: '12px',
                      fontWeight: 700,
                      color: isDark ? '#c4b5fd' : VIOLET,
                    }}
                  >
                    <span>Abrir módulo</span>
                    <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
                      arrow_forward
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
};
