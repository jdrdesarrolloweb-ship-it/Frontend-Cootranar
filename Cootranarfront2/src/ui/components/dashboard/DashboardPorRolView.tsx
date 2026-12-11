import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../layout/Layout';
import { GaleriaCootranarBanner } from './GaleriaCootranarBanner';
import { ROUTES } from '../../../shared/constants';
import { CATALOGO_PAGINAS } from '../../../shared/constants/paginasPermisos';
import { usePermisos } from '../../context/PermisosContext';
import { trazabilidadPagosApi } from '../../../infrastructure/services/trazabilidadPagosApi';
import type { KpisTrazabilidadDTO } from '../../../application/dto/TrazabilidadPagosDTO';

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
    subtitulo: 'Trazabilidad de los cambios de datos, accesos al sistema y alertas de seguridad.',
    badge: 'AUDITOR',
    accesos: [
      { titulo: 'Resumen y alertas', descripcion: 'Cambios por día, tablas y usuarios más activos, accesos fallidos.', icono: 'monitoring', ruta: ROUTES.AUDITORIA, color: 'bg-blue-50 text-[#0D3B8E] dark:bg-blue-900/30 dark:text-blue-400' },
      { titulo: 'Cambios de datos', descripcion: 'Quién creó, modificó o eliminó cada registro, con valores antes y después.', icono: 'manage_history', ruta: `${ROUTES.AUDITORIA}?tab=cambios`, color: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' },
      { titulo: 'Accesos', descripcion: 'Inicios de sesión, intentos fallidos y cambios de contraseña.', icono: 'login', ruta: `${ROUTES.AUDITORIA}?tab=accesos`, color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' },
      { titulo: 'Actividad por usuario', descripcion: 'Todo lo que hizo un usuario en un período.', icono: 'person_search', ruta: `${ROUTES.AUDITORIA}?tab=actividad`, color: 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' },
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
  const [kpisWompi, setKpisWompi] = useState<KpisTrazabilidadDTO | null>(null);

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

  return (
    <Layout>
      <div className="space-y-6">
        <GaleriaCootranarBanner />

        {/* Saludo personalizado por rol */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
                {config?.titulo || `Panel de ${rol}`}
              </h2>
              <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-blue-100 text-[#0D3B8E] dark:bg-blue-900/40 dark:text-blue-300">
                {config?.badge || rol}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {nombreUsuario ? `Hola, ${nombreUsuario}. ` : ''}
              {config?.subtitulo || 'Accesos directos a los módulos habilitados para tu rol.'}
            </p>
          </div>
        </div>

        {/* KPIs en vivo de Wompi para Tesorería / Contabilidad */}
        {config?.cargarKpisWompi && kpisWompi && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-[10px] font-bold uppercase text-slate-400">Recaudo Wompi</span>
              <p className="text-lg font-extrabold text-[#0D3B8E] dark:text-blue-400 mt-1">
                {formatearCOP(kpisWompi.totalRecaudado)}
              </p>
              <p className="text-[11px] text-slate-400">{kpisWompi.aprobados} pagos aprobados</p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-[10px] font-bold uppercase text-slate-400">Tarifa / Imp. Wompi</span>
              <p className="text-lg font-extrabold text-rose-600 dark:text-rose-400 mt-1">
                -{formatearCOP(kpisWompi.totalTarifasWompi ?? 0)}
              </p>
              <p className="text-[11px] text-slate-400">Comisión + IVA 19%</p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-[10px] font-bold uppercase text-slate-400">Neto Cootranar</span>
              <p className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
                {formatearCOP(kpisWompi.totalNetoRecaudado ?? 0)}
              </p>
              <p className="text-[11px] text-slate-400">Tasa aprobación: {kpisWompi.tasaAprobacion}%</p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-[10px] font-bold uppercase text-slate-400">Pagos Pendientes</span>
              <p className="text-lg font-extrabold text-amber-600 dark:text-amber-400 mt-1">
                {kpisWompi.pendientes}
              </p>
              <p className="text-[11px] text-slate-400">Conciliación automática cada 3 min</p>
            </div>
          </div>
        )}

        {/* Tarjetas de módulos del rol */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {accesosVisibles.map((item) => (
            <button
              key={item.ruta}
              type="button"
              onClick={() => navigate(item.ruta)}
              className="group text-left p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#0D3B8E] dark:hover:border-blue-500 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4 cursor-pointer"
            >
              <div className="flex items-start gap-3.5">
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${item.color}`}>
                  <span className="material-symbols-outlined text-2xl">{item.icono}</span>
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 group-hover:text-[#0D3B8E] dark:group-hover:text-blue-400 transition-colors">
                    {item.titulo}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    {item.descripcion}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs font-bold text-[#0D3B8E] dark:text-blue-400">
                <span>Abrir módulo</span>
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
