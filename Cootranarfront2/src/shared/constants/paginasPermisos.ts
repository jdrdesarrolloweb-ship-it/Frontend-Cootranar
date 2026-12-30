import { ROUTES } from './index';

export interface PaginaPermiso {
  ruta: string;
  label: string;
  seccion: string;
  icono: string;
}

export const CATALOGO_PAGINAS: PaginaPermiso[] = [
  // Gestión Humana
  { ruta: ROUTES.GH, label: 'Tablero Gestión Humana', seccion: 'Gestión Humana', icono: 'diversity_3' },
  { ruta: ROUTES.GH_EMPLEADOS, label: 'Hojas de vida', seccion: 'Gestión Humana', icono: 'badge' },
  { ruta: ROUTES.GH_CONTRATOS, label: 'Contratos', seccion: 'Gestión Humana', icono: 'contract' },
  { ruta: ROUTES.GH_VENCIMIENTOS, label: 'Vencimientos de contratos', seccion: 'Gestión Humana', icono: 'event_upcoming' },
  { ruta: ROUTES.GH_PLANTILLAS, label: 'Plantillas de documentos', seccion: 'Gestión Humana', icono: 'description' },
  { ruta: ROUTES.GH_APROBACIONES, label: 'Aprobaciones', seccion: 'Gestión Humana', icono: 'fact_check' },
  { ruta: ROUTES.GH_AUSENTISMO, label: 'Ausentismo', seccion: 'Gestión Humana', icono: 'event_busy' },
  { ruta: ROUTES.GH_VACACIONES, label: 'Saldos de vacaciones', seccion: 'Gestión Humana', icono: 'beach_access' },
  { ruta: ROUTES.GH_COBERTURA, label: 'Cobertura de ausencias', seccion: 'Gestión Humana', icono: 'person_add' },
  { ruta: ROUTES.GH_TURNOS, label: 'Turnos', seccion: 'Gestión Humana', icono: 'calendar_view_week' },
  { ruta: ROUTES.GH_APROBACION_HORAS, label: 'Aprobación de horas', seccion: 'Gestión Humana', icono: 'how_to_reg' },
  { ruta: ROUTES.GH_ALERTAS_OPERACION, label: 'Alertas de Gestión Humana', seccion: 'Gestión Humana', icono: 'notifications_active' },
  { ruta: ROUTES.GH_PESV, label: 'PESV conductores', seccion: 'Gestión Humana', icono: 'health_and_safety' },
  { ruta: ROUTES.GH_PESV_FICHA, label: 'Ficha PESV del conductor', seccion: 'Gestión Humana', icono: 'id_card' },
  { ruta: ROUTES.GH_PESV_EQUIPOS, label: 'Equipos PESV', seccion: 'Gestión Humana', icono: 'biotech' },
  { ruta: ROUTES.GH_SST, label: 'SG-SST', seccion: 'Gestión Humana', icono: 'medical_services' },
  { ruta: ROUTES.GH_SST_ACTOS, label: 'Actos y condiciones inseguras', seccion: 'Gestión Humana', icono: 'report' },
  { ruta: ROUTES.GH_SST_EMERGENCIAS, label: 'Emergencias y simulacros', seccion: 'Gestión Humana', icono: 'emergency' },
  { ruta: ROUTES.GH_SST_VIGILANCIA, label: 'Riesgo psicosocial y vigilancia', seccion: 'Gestión Humana', icono: 'monitor_heart' },
  { ruta: ROUTES.GH_COMITES, label: 'Comités', seccion: 'Gestión Humana', icono: 'groups' },
  { ruta: ROUTES.GH_BIENESTAR, label: 'Bienestar y clima', seccion: 'Gestión Humana', icono: 'volunteer_activism' },
  { ruta: ROUTES.GH_SELECCION, label: 'Selección', seccion: 'Gestión Humana', icono: 'person_search' },
  { ruta: ROUTES.GH_REQUISICIONES, label: 'Requisiciones de personal', seccion: 'Gestión Humana', icono: 'assignment_add' },
  { ruta: ROUTES.GH_CURSOS, label: 'Catálogo de cursos', seccion: 'Gestión Humana', icono: 'menu_book' },
  { ruta: ROUTES.GH_MATRIZ_FORMACION, label: 'Matriz de formación', seccion: 'Gestión Humana', icono: 'grid_on' },
  { ruta: ROUTES.GH_RECONOCIMIENTOS, label: 'Reconocimientos', seccion: 'Gestión Humana', icono: 'military_tech' },
  { ruta: ROUTES.GH_INDICADORES_METAS, label: 'Indicadores y metas', seccion: 'Gestión Humana', icono: 'flag' },
  { ruta: ROUTES.GH_REGLAMENTO, label: 'Reglamento interno', seccion: 'Gestión Humana', icono: 'gavel' },
  { ruta: ROUTES.GH_TRAMITES, label: 'Ingreso y retiro', seccion: 'Gestión Humana', icono: 'fact_check' },
  { ruta: ROUTES.GH_DISCIPLINARIO, label: 'Disciplinario', seccion: 'Gestión Humana', icono: 'gavel' },
  { ruta: ROUTES.GH_DESEMPENO, label: 'Desempeño y formación', seccion: 'Gestión Humana', icono: 'grading' },
  { ruta: ROUTES.GH_INDICADORES, label: 'Indicadores y certificados', seccion: 'Gestión Humana', icono: 'analytics' },
  { ruta: ROUTES.GH_ESTRUCTURA, label: 'Estructura organizacional', seccion: 'Gestión Humana', icono: 'account_tree' },
  { ruta: ROUTES.GH_REGLAS, label: 'Reglas laborales', seccion: 'Gestión Humana', icono: 'rule' },
  { ruta: ROUTES.GH_ACCESOS, label: 'Consultas a datos sensibles', seccion: 'Gestión Humana', icono: 'visibility_lock' },

  // Análisis
  { ruta: ROUTES.DASHBOARD, label: 'Dashboard', seccion: 'Análisis', icono: 'dashboard' },
  { ruta: ROUTES.REPORTE_INGRESOS, label: 'Ingresos por Bus', seccion: 'Análisis', icono: 'bar_chart' },

  // Taquilla
  { ruta: ROUTES.TAQUILLA, label: 'Venta de Tiquetes', seccion: 'Taquilla', icono: 'confirmation_number' },
  { ruta: ROUTES.GESTION_TIQUETES, label: 'Tiquetes por Viaje', seccion: 'Taquilla', icono: 'receipt_long' },

  // Gestión Base
  { ruta: ROUTES.CIUDADES, label: 'Ciudades', seccion: 'Gestión Base', icono: 'location_city' },
  { ruta: ROUTES.AGENCIAS, label: 'Agencias', seccion: 'Gestión Base', icono: 'storefront' },
  { ruta: ROUTES.OFICINAS, label: 'Oficinas', seccion: 'Gestión Base', icono: 'apartment' },

  // Operaciones
  { ruta: ROUTES.TIPOS_BUS, label: 'Tipos de Bus', seccion: 'Operaciones', icono: 'directions_bus' },
  { ruta: ROUTES.TIPOS_SERVICIO, label: 'Tipos de Servicio', seccion: 'Operaciones', icono: 'tune' },
  { ruta: ROUTES.VEHICULOS, label: 'Vehículos', seccion: 'Operaciones', icono: 'commute' },
  { ruta: ROUTES.RUTAS, label: 'Rutas', seccion: 'Operaciones', icono: 'alt_route' },
  { ruta: ROUTES.VIAJES, label: 'Viajes', seccion: 'Operaciones', icono: 'schedule' },
  { ruta: ROUTES.BUSES_SEMILLA, label: 'Buses Semilla', seccion: 'Operaciones', icono: 'airport_shuttle' },

  // Usuarios por rol (cuentas de acceso; la hoja de vida está en Gestión Humana)
  { ruta: ROUTES.GESTION_EMPLEADOS, label: 'Panel por Rol', seccion: 'Usuarios por rol', icono: 'groups' },
  { ruta: ROUTES.EMPLEADOS_ADMINISTRADORES, label: 'Administradores', seccion: 'Usuarios por rol', icono: 'admin_panel_settings' },
  { ruta: ROUTES.EMPLEADOS_ALMACEN, label: 'Almacenistas', seccion: 'Usuarios por rol', icono: 'warehouse' },
  { ruta: ROUTES.CONDUCTORES, label: 'Conductores', seccion: 'Usuarios por rol', icono: 'badge' },
  { ruta: ROUTES.EMPLEADOS_CONTADORES, label: 'Contadores', seccion: 'Usuarios por rol', icono: 'account_balance' },
  { ruta: ROUTES.EMPLEADOS_AUXILIAR_CONTABLE, label: 'Auxiliar Contable', seccion: 'Usuarios por rol', icono: 'calculate' },
  { ruta: ROUTES.EMPLEADOS_ENCOMIENDAS, label: 'Encomiendas (Personal)', seccion: 'Usuarios por rol', icono: 'person_pin' },
  { ruta: ROUTES.EMPLEADOS_GESTION_HUMANA, label: 'Gestión Humana', seccion: 'Usuarios por rol', icono: 'diversity_3' },
  { ruta: ROUTES.EMPLEADOS_REVISOR_FISCAL, label: 'Revisor Fiscal', seccion: 'Usuarios por rol', icono: 'fact_check' },
  { ruta: ROUTES.EMPLEADOS_AUXILIAR_ADMINISTRATIVA, label: 'Auxiliar Administrativa', seccion: 'Usuarios por rol', icono: 'support_agent' },
  { ruta: ROUTES.TAQUILLEROS, label: 'Taquilleros', seccion: 'Usuarios por rol', icono: 'assignment_ind' },
  { ruta: ROUTES.EMPLEADOS_TESORERA, label: 'Tesorera', seccion: 'Usuarios por rol', icono: 'account_balance_wallet' },
  { ruta: ROUTES.EMPLEADOS_TESORERIA, label: 'Tesorería', seccion: 'Usuarios por rol', icono: 'savings' },
  { ruta: ROUTES.EMPLEADOS_PROPIETARIOS, label: 'Propietarios', seccion: 'Usuarios por rol', icono: 'key' },
  { ruta: ROUTES.EMPLEADOS_CLIENTES, label: 'Clientes', seccion: 'Usuarios por rol', icono: 'shopping_bag' },

  // Seguros y Legal
  { ruta: ROUTES.ASEGURADORAS, label: 'Aseguradoras', seccion: 'Seguros y Legal', icono: 'health_and_safety' },
  { ruta: ROUTES.POLIZAS, label: 'Pólizas', seccion: 'Seguros y Legal', icono: 'policy' },

  // Encomiendas
  { ruta: ROUTES.ENCOMIENDAS, label: 'Encomiendas', seccion: 'Encomiendas', icono: 'inventory_2' },
  { ruta: ROUTES.DESPACHOS, label: 'Despachos', seccion: 'Encomiendas', icono: 'local_shipping' },
  { ruta: ROUTES.TARIFAS_ENCOMIENDAS, label: 'Tarifas Encomiendas', seccion: 'Encomiendas', icono: 'price_change' },
  { ruta: ROUTES.OFICINAS_ENCOMIENDAS, label: 'Oficinas Encomiendas', seccion: 'Encomiendas', icono: 'store' },

  // Almacén
  { ruta: ROUTES.ALMACEN, label: 'Resumen almacén', seccion: 'Almacén', icono: 'monitoring' },
  { ruta: ROUTES.ALMACEN_VENTA, label: 'Punto de venta', seccion: 'Almacén', icono: 'point_of_sale' },
  { ruta: ROUTES.CAJA, label: 'Caja (turnos X/Z)', seccion: 'Almacén', icono: 'point_of_sale' },
  { ruta: ROUTES.ALMACEN_VENTAS, label: 'Ventas almacén', seccion: 'Almacén', icono: 'receipt_long' },
  { ruta: ROUTES.ALMACEN_INVENTARIO, label: 'Inventario', seccion: 'Almacén', icono: 'warehouse' },
  { ruta: ROUTES.ALMACEN_PRODUCTOS, label: 'Productos', seccion: 'Almacén', icono: 'oil_barrel' },
  { ruta: ROUTES.ALMACEN_COMPRAS, label: 'Compras', seccion: 'Almacén', icono: 'add_shopping_cart' },
  { ruta: ROUTES.ALMACEN_CONSUMO, label: 'Consumo flota', seccion: 'Almacén', icono: 'build' },
  { ruta: ROUTES.ALMACEN_TRASLADOS, label: 'Traslados', seccion: 'Almacén', icono: 'swap_horiz' },
  { ruta: ROUTES.ALMACEN_CARTERA, label: 'Crédito socios', seccion: 'Almacén', icono: 'credit_score' },
  { ruta: ROUTES.ALMACEN_CONFIGURACION, label: 'Puntos de almacén', seccion: 'Almacén', icono: 'store' },

  // Tesorería
  { ruta: ROUTES.CONT_TESORERIA, label: 'Bancos y CxP', seccion: 'Tesorería', icono: 'account_balance_wallet' },
  { ruta: ROUTES.CONT_CONCILIACION, label: 'Conciliación bancaria', seccion: 'Tesorería', icono: 'fact_check' },
  { ruta: ROUTES.CONT_CARTERA, label: 'Cartera (CxC)', seccion: 'Tesorería', icono: 'credit_score' },
  { ruta: ROUTES.CONT_CAJA_MENOR_NIIF, label: 'Caja menor, NIIF y sedes', seccion: 'Tesorería', icono: 'payments' },
  { ruta: ROUTES.TRAZABILIDAD_PAGOS, label: 'Trazabilidad Pagos', seccion: 'Tesorería', icono: 'timeline' },

  // Contabilidad
  { ruta: ROUTES.CONT, label: 'Dashboard contable', seccion: 'Contabilidad', icono: 'monitoring' },
  { ruta: ROUTES.CONT_COMPROBANTES, label: 'Comprobantes', seccion: 'Contabilidad', icono: 'receipt_long' },
  { ruta: ROUTES.CONT_FACTURAS, label: 'Facturación electrónica', seccion: 'Contabilidad', icono: 'receipt' },
  { ruta: ROUTES.CONT_INTEGRACIONES, label: 'Integraciones', seccion: 'Contabilidad', icono: 'sync' },
  { ruta: ROUTES.CONT_SIN_CONTABILIZAR, label: 'Documentos sin contabilizar', seccion: 'Contabilidad', icono: 'pending_actions' },
  { ruta: ROUTES.CONT_LIBROS, label: 'Libros contables', seccion: 'Contabilidad', icono: 'menu_book' },
  { ruta: ROUTES.CONT_ESTADOS, label: 'Estados financieros', seccion: 'Contabilidad', icono: 'account_balance' },
  { ruta: ROUTES.CONT_IMPUESTOS, label: 'Impuestos y UVT', seccion: 'Contabilidad', icono: 'percent' },
  { ruta: ROUTES.CONT_EXOGENA, label: 'Información exógena', seccion: 'Contabilidad', icono: 'description' },
  { ruta: ROUTES.CONT_NOMINA, label: 'Nómina, PILA y DIAN', seccion: 'Contabilidad', icono: 'badge' },
  { ruta: ROUTES.CONT_ACTIVOS, label: 'Activos fijos y diferidos', seccion: 'Contabilidad', icono: 'inventory_2' },
  { ruta: ROUTES.CONT_PRESUPUESTOS, label: 'Presupuestos', seccion: 'Contabilidad', icono: 'savings' },
  { ruta: ROUTES.CONT_FLOTA, label: 'Mantenimiento y rodamiento', seccion: 'Contabilidad', icono: 'build' },
  { ruta: ROUTES.CONT_EDS, label: 'Estación de combustible (EDS)', seccion: 'Contabilidad', icono: 'local_gas_station' },
  { ruta: ROUTES.CONT_CUENTAS, label: 'Plan de cuentas (PUC)', seccion: 'Contabilidad', icono: 'account_tree' },
  { ruta: ROUTES.CONT_CENTROS, label: 'Centros de costo', seccion: 'Contabilidad', icono: 'hub' },
  { ruta: ROUTES.CONT_TERCEROS, label: 'Terceros', seccion: 'Contabilidad', icono: 'groups' },
  { ruta: ROUTES.CONT_CONFIGURACION, label: 'Configuración y cierre', seccion: 'Contabilidad', icono: 'settings' },
  { ruta: ROUTES.CONT_ENCOMIENDAS, label: 'Encomiendas', seccion: 'Contabilidad', icono: 'package_2' },
  { ruta: ROUTES.CONT_LIQUIDACIONES, label: 'Extractos por bus', seccion: 'Contabilidad', icono: 'request_quote' },
  { ruta: ROUTES.CONT_EXT_CARGOS, label: 'Cargos al socio', seccion: 'Contabilidad', icono: 'receipt_long' },
  { ruta: ROUTES.CONT_EXT_EXPRESOS, label: 'Expresos', seccion: 'Contabilidad', icono: 'airport_shuttle' },
  { ruta: ROUTES.CONT_EXT_TRASLADOS, label: 'Traslados de recaudo', seccion: 'Contabilidad', icono: 'swap_horiz' },
  { ruta: ROUTES.CONT_EXT_AGENCIAS, label: 'Producido por agencia', seccion: 'Contabilidad', icono: 'storefront' },
  { ruta: ROUTES.CONT_EXT_SOCIOS, label: 'Extractos de socios', seccion: 'Contabilidad', icono: 'contact_page' },
  { ruta: ROUTES.CONT_APORTES, label: 'Aportes sociales', seccion: 'Contabilidad', icono: 'savings' },

  // Revisoría fiscal
  { ruta: ROUTES.CONT_REV_EXCEPCIONES, label: 'Excepciones', seccion: 'Revisoría fiscal', icono: 'rule' },
  { ruta: ROUTES.CONT_REV_HALLAZGOS, label: 'Hallazgos', seccion: 'Revisoría fiscal', icono: 'find_in_page' },
  { ruta: ROUTES.CONT_REV_INTEGRIDAD, label: 'Integridad y cierres', seccion: 'Revisoría fiscal', icono: 'fact_check' },
  { ruta: ROUTES.CONT_EXT_VEHICULOS, label: 'Vehículos propios y de socios', seccion: 'Contabilidad', icono: 'directions_bus' },
  { ruta: ROUTES.CONT_EXT_CONCEPTOS, label: 'Descuentos y cargos', seccion: 'Contabilidad', icono: 'tune' },

  // Fidelización y Web
  { ruta: ROUTES.CONFIGURACION_MILLAS, label: 'Programa de Millas', seccion: 'Fidelización y Web', icono: 'loyalty' },
  { ruta: ROUTES.CONTENIDO_WEB, label: 'Contenido Web', seccion: 'Fidelización y Web', icono: 'web' },

  // Sistema
  { ruta: ROUTES.BASE_DATOS, label: 'Base de datos', seccion: 'Sistema', icono: 'database' },
  { ruta: ROUTES.PERMISOS_ROLES, label: 'Permisos por Rol', seccion: 'Sistema', icono: 'admin_panel_settings' },
  { ruta: ROUTES.AUDITORIA, label: 'Auditoría', seccion: 'Sistema', icono: 'policy' },
];

export const TODAS_LAS_RUTAS = CATALOGO_PAGINAS.map((p) => p.ruta);

/** Páginas del módulo de Gestión Humana (ms-gestion-humana). */
const RUTAS_GESTION_HUMANA = [
  ROUTES.GH, ROUTES.GH_EMPLEADOS, ROUTES.GH_CONTRATOS, ROUTES.GH_VENCIMIENTOS, ROUTES.GH_PLANTILLAS, ROUTES.GH_AUSENTISMO,
  ROUTES.GH_TURNOS, ROUTES.GH_PESV, ROUTES.GH_SST, ROUTES.GH_SELECCION,
  ROUTES.GH_VACACIONES, ROUTES.GH_COBERTURA, ROUTES.GH_APROBACION_HORAS, ROUTES.GH_ALERTAS_OPERACION,
  ROUTES.GH_PESV_FICHA, ROUTES.GH_PESV_EQUIPOS,
  ROUTES.GH_SST_ACTOS, ROUTES.GH_SST_EMERGENCIAS, ROUTES.GH_SST_VIGILANCIA, ROUTES.GH_REGLAMENTO, ROUTES.GH_REQUISICIONES,
  ROUTES.GH_CURSOS, ROUTES.GH_MATRIZ_FORMACION, ROUTES.GH_RECONOCIMIENTOS, ROUTES.GH_INDICADORES_METAS,
  ROUTES.GH_TRAMITES, ROUTES.GH_DESEMPENO, ROUTES.GH_INDICADORES, ROUTES.GH_ESTRUCTURA,
  ROUTES.GH_COMITES, ROUTES.GH_BIENESTAR, ROUTES.GH_REGLAS,
];

/**
 * Permisos por defecto de cada rol cuando aún no ha sido personalizado en BD.
 */
export function obtenerRutasPorDefecto(rol?: string | null): string[] {
  const r = String(rol || '').toUpperCase();

  if (r === 'ADMINISTRADOR') {
    return [...TODAS_LAS_RUTAS];
  }
  if (r === 'TAQUILLERO') {
    return [
      ROUTES.DASHBOARD,
      ROUTES.CAJA,
      ROUTES.TAQUILLA,
      ROUTES.VIAJES,
      ROUTES.BUSES_SEMILLA,
      ROUTES.GESTION_TIQUETES,
    ];
  }
  if (r === 'ALMACENISTA') {
    return [
      ROUTES.DASHBOARD,
      ...TODAS_LAS_RUTAS.filter(
        (ruta) => (ruta.startsWith(ROUTES.ALMACEN) && ruta !== ROUTES.ALMACEN_CONFIGURACION) || ruta === ROUTES.CAJA
      ),
    ];
  }
  if (r === 'CONTADOR') {
    return [
      ROUTES.DASHBOARD,
      ...TODAS_LAS_RUTAS.filter(
        (ruta) => ruta.startsWith(ROUTES.CONT) || ruta === ROUTES.CAJA || ruta === ROUTES.TRAZABILIDAD_PAGOS
      ),
      // Consulta de personal, contratos y ausencias para la nómina (solo lectura)
      ...RUTAS_GESTION_HUMANA,
    ];
  }
  if (r === 'EMPLEADO_ENCOMIENDAS' || r === 'ENCOMIENDAS') {
    return [
      ROUTES.DASHBOARD,
      ROUTES.ENCOMIENDAS,
      ROUTES.DESPACHOS,
      ROUTES.TARIFAS_ENCOMIENDAS,
      ROUTES.OFICINAS_ENCOMIENDAS,
      ROUTES.EMPLEADOS_ENCOMIENDAS,
    ];
  }
  if (r === 'TESORERA' || r === 'TESORERIA') {
    return [
      ROUTES.DASHBOARD,
      ROUTES.CAJA,
      ROUTES.TRAZABILIDAD_PAGOS,
      ROUTES.CONT_TESORERIA,
      ROUTES.CONT_CONCILIACION,
      ROUTES.CONT_CARTERA,
      ROUTES.CONT_APORTES,
      ROUTES.CONT_CAJA_MENOR_NIIF,
      ROUTES.CONT_FACTURAS,
      ROUTES.CONT_ESTADOS,
      ROUTES.CONT_LIQUIDACIONES,
      ROUTES.CONT_EXT_SOCIOS,
      ROUTES.CONT_EDS,
      ROUTES.CONT_NOMINA,
    ];
  }
  if (r === 'AUXILIAR_CONTABLE') {
    // Consulta de toda la contabilidad; el backend solo le deja escribir borradores de comprobantes,
    // terceros, centros, gastos de caja menor, cargos/expresos/traslados, flota y EDS.
    // Configuración y cierre queda para el contador.
    return [
      ROUTES.DASHBOARD,
      ROUTES.CAJA,
      ROUTES.TRAZABILIDAD_PAGOS,
      ...TODAS_LAS_RUTAS.filter((ruta) => ruta.startsWith(ROUTES.CONT) && ruta !== ROUTES.CONT_CONFIGURACION),
    ];
  }
  if (r === 'REVISOR_FISCAL') {
    // Lectura total de la contabilidad; solo escribe su dictamen (excepciones, hallazgos, visto bueno)
    return [
      ROUTES.DASHBOARD,
      ROUTES.TRAZABILIDAD_PAGOS,
      ...TODAS_LAS_RUTAS.filter((ruta) => ruta.startsWith(ROUTES.CONT)),
      ROUTES.AUDITORIA,
    ];
  }
  if (r === 'AUDITOR') {
    // Consulta de la auditoría del sistema (cambios de datos y accesos) y de las páginas de cierre y revisoría
    return [
      ROUTES.DASHBOARD, ROUTES.AUDITORIA,
      ROUTES.CONT, ROUTES.CONT_COMPROBANTES, ROUTES.CONT_LIBROS, ROUTES.CONT_ESTADOS,
      ROUTES.CONT_INTEGRACIONES, ROUTES.CONT_FACTURAS, ROUTES.CONT_CUENTAS, ROUTES.CONT_TERCEROS,
      ROUTES.CONT_SIN_CONTABILIZAR, ROUTES.CONT_CENTROS, ROUTES.CONT_CONCILIACION, ROUTES.CONT_CARTERA,
      ROUTES.CONT_EXOGENA, ROUTES.CONT_APORTES, ROUTES.CONT_ENCOMIENDAS,
      ROUTES.CONT_REV_EXCEPCIONES, ROUTES.CONT_REV_HALLAZGOS, ROUTES.CONT_REV_INTEGRIDAD,
    ];
  }
  if (r === 'AUXILIAR_ADMINISTRATIVA') {
    return [
      ROUTES.DASHBOARD,
      ROUTES.CIUDADES,
      ROUTES.AGENCIAS,
      ROUTES.OFICINAS,
      ROUTES.GESTION_EMPLEADOS,
      ROUTES.ASEGURADORAS,
      ROUTES.POLIZAS,
      ROUTES.CONTENIDO_WEB,
    ];
  }
  if (r === 'GESTION_HUMANA' || r === 'DIRECTOR_GH') {
    return [
      ROUTES.DASHBOARD,
      ...RUTAS_GESTION_HUMANA,
      ROUTES.GH_DISCIPLINARIO,
      ROUTES.GH_APROBACIONES,
      ROUTES.GESTION_EMPLEADOS,
      ROUTES.EMPLEADOS_ADMINISTRADORES,
      ROUTES.EMPLEADOS_ALMACEN,
      ROUTES.CONDUCTORES,
      ROUTES.EMPLEADOS_CONTADORES,
      ROUTES.EMPLEADOS_AUXILIAR_CONTABLE,
      ROUTES.EMPLEADOS_ENCOMIENDAS,
      ROUTES.EMPLEADOS_GESTION_HUMANA,
      ROUTES.EMPLEADOS_REVISOR_FISCAL,
      ROUTES.EMPLEADOS_AUXILIAR_ADMINISTRATIVA,
      ROUTES.TAQUILLEROS,
      ROUTES.EMPLEADOS_TESORERA,
      ROUTES.EMPLEADOS_TESORERIA,
      ROUTES.EMPLEADOS_PROPIETARIOS,
      ROUTES.EMPLEADOS_CLIENTES,
      ROUTES.CONT_NOMINA,
    ];
  }
  if (r === 'OPERADOR') {
    // Despacho: verificación PESV de los conductores antes de cada salida
    return [ROUTES.DASHBOARD, ROUTES.GH_PESV, ROUTES.GH_COBERTURA];
  }
  if (r === 'JEFE') {
    return [ROUTES.DASHBOARD, ROUTES.GH];
  }
  if (r === 'SST') {
    return [
      ROUTES.DASHBOARD, ROUTES.GH, ROUTES.GH_SST, ROUTES.GH_SST_ACTOS, ROUTES.GH_SST_EMERGENCIAS,
      ROUTES.GH_SST_VIGILANCIA, ROUTES.GH_COMITES,
    ];
  }
  if (r === 'LIDER_PESV') {
    return [ROUTES.DASHBOARD, ROUTES.GH, ROUTES.GH_PESV, ROUTES.GH_PESV_FICHA, ROUTES.GH_PESV_EQUIPOS];
  }
  if (r === 'COMITE_CONVIVENCIA') {
    return [ROUTES.DASHBOARD, ROUTES.GH_COMITES];
  }
  if (r === 'CONDUCTOR') {
    return [ROUTES.DASHBOARD];
  }
  return [];
}
