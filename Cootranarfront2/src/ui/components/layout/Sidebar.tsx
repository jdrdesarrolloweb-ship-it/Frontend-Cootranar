import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ROUTES } from '../../../shared/constants';
import { useAuth } from '../../hooks/useAuth';
import { useSidebar } from '../../context/SidebarContext';
import { usePermisos } from '../../context/PermisosContext';
import logoCootranar from '../../../assets/LOGO-COOTRANAR.png';

// Mantiene la posición exacta del scroll del menú lateral al cambiar de página
let ultimoScrollSidebar = (() => {
  try {
    return Number(sessionStorage.getItem('cootranar_sidebar_scroll') || 0);
  } catch {
    return 0;
  }
})();

interface NavItem {
  path: string;
  label: string;
  icon: string;
  descripcion?: string;
}

interface NavSection {
  id: string;
  title: string;
  icon: string;
  items: NavItem[];
}

const sections: NavSection[] = [
  {
    id: 'analisis',
    title: 'Análisis',
    icon: 'analytics',
    items: [
      { path: ROUTES.DASHBOARD, label: 'Dashboard', icon: 'dashboard', descripcion: 'Resumen financiero, métricas clave y estadísticas operativas del día.' },
      { path: ROUTES.REPORTE_INGRESOS, label: 'Ingresos por Bus', icon: 'bar_chart', descripcion: 'Consolidado de recaudo, ocupación y rendimiento por vehículo.' },
    ],
  },
  {
    id: 'taquilla',
    title: 'Taquilla',
    icon: 'confirmation_number',
    items: [
      { path: ROUTES.TAQUILLA, label: 'Venta de Tiquetes', icon: 'confirmation_number', descripcion: 'Punto de emisión, reserva y selección de asientos en tiempo real.' },
      { path: ROUTES.GESTION_TIQUETES, label: 'Tiquetes por Viaje', icon: 'receipt_long', descripcion: 'Control detallado de pasajeros y pasajes emitidos por itinerario.' },
    ],
  },
  {
    id: 'gestion-base',
    title: 'Gestión Base',
    icon: 'domain',
    items: [
      { path: ROUTES.CIUDADES, label: 'Ciudades', icon: 'location_city', descripcion: 'Directorio de ciudades de origen y destino de la red vial.' },
      { path: ROUTES.AGENCIAS, label: 'Agencias', icon: 'storefront', descripcion: 'Sedes y puntos de atención de la cooperativa en cada región.' },
      { path: ROUTES.OFICINAS, label: 'Oficinas', icon: 'apartment', descripcion: 'Taquillas y oficinas administrativas de despacho autorizadas.' },
    ],
  },
  {
    id: 'operaciones',
    title: 'Operaciones',
    icon: 'directions_bus',
    items: [
      { path: ROUTES.TIPOS_BUS, label: 'Tipos de Bus', icon: 'directions_bus', descripcion: 'Modelos, carrocerías y distribución de silletería de la flota.' },
      { path: ROUTES.TIPOS_SERVICIO, label: 'Tipos de Servicio', icon: 'tune', descripcion: 'Categorías de viaje: Directo, Preferencial y Corriente.' },
      { path: ROUTES.VEHICULOS, label: 'Vehículos', icon: 'commute', descripcion: 'Expediente digital, SOAT, tecnomecánica y estado del parque automotor.' },
      { path: ROUTES.RUTAS, label: 'Rutas', icon: 'alt_route', descripcion: 'Trazados intermunicipales, distancias y paradas intermedias.' },
      { path: ROUTES.VIAJES, label: 'Viajes', icon: 'schedule', descripcion: 'Programación de itinerarios, horas de salida y asignación de buses.' },
      { path: ROUTES.BUSES_SEMILLA, label: 'Buses Semilla', icon: 'airport_shuttle', descripcion: 'Buses genéricos por capacidad para vender viajes futuros y trasladarlos al bus real.' },
    ],
  },
  {
    id: 'gestion-humana',
    title: 'Gestión Humana',
    icon: 'diversity_3',
    items: [
      { path: ROUTES.GH, label: 'Tablero', icon: 'monitoring', descripcion: 'Indicadores de personal, alertas de contratos, documentos y ausentes hoy.' },
      { path: ROUTES.GH_EMPLEADOS, label: 'Hojas de vida', icon: 'badge', descripcion: 'Datos personales, familia, estudios, experiencia y documentos del personal.' },
      { path: ROUTES.GH_CONTRATOS, label: 'Contratos', icon: 'contract', descripcion: 'Contratos laborales, otrosíes, prórrogas y terminaciones.' },
      { path: ROUTES.GH_VENCIMIENTOS, label: 'Vencimientos', icon: 'event_upcoming', descripcion: 'Contratos y períodos de prueba por decidir, contratos sin firma y cerca del máximo legal.' },
      { path: ROUTES.GH_APROBACIONES, label: 'Aprobaciones', icon: 'fact_check', descripcion: 'Cambios de salario, cuenta de pago, plazas y datos que revisa una segunda persona.' },
      { path: ROUTES.GH_AUSENTISMO, label: 'Ausentismo', icon: 'event_busy', descripcion: 'Vacaciones, permisos, licencias e incapacidades con aprobación.' },
      { path: ROUTES.GH_VACACIONES, label: 'Saldos de vacaciones', icon: 'beach_access', descripcion: 'Días causados, disfrutados, pagados y pendientes de cada persona a una fecha.' },
      { path: ROUTES.GH_COBERTURA, label: 'Cobertura', icon: 'person_add', descripcion: 'Turnos y viajes que quedaron sin persona por una ausencia aprobada.' },
      { path: ROUTES.GH_TURNOS, label: 'Turnos', icon: 'calendar_view_week', descripcion: 'Malla de turnos, viajes y descansos; horas extra, recargos y cumplimiento.' },
      { path: ROUTES.GH_APROBACION_HORAS, label: 'Aprobación de horas', icon: 'how_to_reg', descripcion: 'Horas del período aprobadas por el jefe y por Gestión Humana antes de la nómina.' },
      { path: ROUTES.GH_ALERTAS_OPERACION, label: 'Alertas de Gestión Humana', icon: 'notifications_active', descripcion: 'Ausentismo, turnos, PESV, SST, comités, selección y formación: lo que hay que resolver, en una sola lista.' },
      { path: ROUTES.GH_PESV, label: 'PESV conductores', icon: 'health_and_safety', descripcion: 'Habilitación de conductores, exámenes, pruebas, capacitación, comparendos y siniestros.' },
      { path: ROUTES.GH_PESV_FICHA, label: 'Ficha del conductor', icon: 'id_card', descripcion: 'Todo lo del PESV de un conductor: estado, consultas RUNT/SIMIT, pruebas, excesos e historial.' },
      { path: ROUTES.GH_PESV_EQUIPOS, label: 'Equipos PESV', icon: 'biotech', descripcion: 'Alcohosensores y equipos de sustancias con su calibración.' },
      { path: ROUTES.GH_SST, label: 'SG-SST', icon: 'medical_services', descripcion: 'Plan anual, matriz de peligros, exámenes, accidentes, EPP, dotación, indicadores y estándares Res. 0312.' },
      { path: ROUTES.GH_COMITES, label: 'Comités', icon: 'groups', descripcion: 'Convivencia, COPASST, seguridad vial y brigada: integrantes, elecciones, actas, compromisos y quejas de acoso laboral.' },
      { path: ROUTES.GH_BIENESTAR, label: 'Bienestar y clima', icon: 'volunteer_activism', descripcion: 'Programa de bienestar y encuestas de clima laboral anónimas.' },
      { path: ROUTES.GH_SELECCION, label: 'Selección', icon: 'person_search', descripcion: 'Vacantes, candidatos, entrevistas, pruebas y contratación.' },
      { path: ROUTES.GH_TRAMITES, label: 'Ingreso y retiro', icon: 'fact_check', descripcion: 'Paz y salvo por área para ingresos y retiros con verificación automática.' },
      { path: ROUTES.GH_DISCIPLINARIO, label: 'Disciplinario', icon: 'gavel', descripcion: 'Procesos disciplinarios con debido proceso, descargos, decisión e impugnación.' },
      { path: ROUTES.GH_DESEMPENO, label: 'Desempeño y formación', icon: 'grading', descripcion: 'Ciclos de evaluación de desempeño, capacitaciones y plan anual de formación.' },
      { path: ROUTES.GH_INDICADORES, label: 'Indicadores y cert.', icon: 'analytics', descripcion: 'Planta, rotación, ausentismo y expedición de certificados laborales.' },
      { path: ROUTES.GH_ESTRUCTURA, label: 'Estructura', icon: 'account_tree', descripcion: 'Áreas, cargos, perfiles, escala salarial y organigrama.' },
      { path: ROUTES.GH_REGLAS, label: 'Reglas laborales', icon: 'rule', descripcion: 'Jornada, horario nocturno y recargos con fecha de vigencia, y políticas del PESV.' },
      { path: ROUTES.GH_ACCESOS, label: 'Datos sensibles', icon: 'visibility_lock', descripcion: 'Quién consultó información de salud, pruebas, acoso y procesos del personal.' },
    ],
  },
  {
    id: 'empleados',
    title: 'Usuarios por rol',
    icon: 'assignment_ind',
    items: [
      { path: ROUTES.GESTION_EMPLEADOS, label: 'Panel por Rol', icon: 'groups', descripcion: 'Cuentas de acceso al sistema por rol. La hoja de vida y el contrato se gestionan en Gestión Humana.' },
      { path: ROUTES.EMPLEADOS_ADMINISTRADORES, label: 'Administradores', icon: 'admin_panel_settings', descripcion: 'Gestión exclusiva de usuarios con rol Administrador.' },
      { path: ROUTES.EMPLEADOS_ALMACEN, label: 'Almacenistas', icon: 'warehouse', descripcion: 'Personal de los puntos de almacén de repuestos y lubricantes.' },
      { path: ROUTES.CONDUCTORES, label: 'Conductores', icon: 'badge', descripcion: 'Hojas de vida, licencias de conducción y control de conductores.' },
      { path: ROUTES.EMPLEADOS_CONTADORES, label: 'Contadores', icon: 'account_balance', descripcion: 'Gestión exclusiva del equipo contable.' },
      { path: ROUTES.EMPLEADOS_AUXILIAR_CONTABLE, label: 'Auxiliar Contable', icon: 'calculate', descripcion: 'Apoyo operativo en comprobantes, causaciones y facturación.' },
      { path: ROUTES.EMPLEADOS_ENCOMIENDAS, label: 'Encomiendas', icon: 'person_pin', descripcion: 'Personal operativo a cargo de la gestión de carga.' },
      { path: ROUTES.EMPLEADOS_GESTION_HUMANA, label: 'Gestión Humana', icon: 'diversity_3', descripcion: 'Personal de talento humano y administración de nómina.' },
      { path: ROUTES.EMPLEADOS_REVISOR_FISCAL, label: 'Revisor Fiscal', icon: 'fact_check', descripcion: 'Auditoría, revisoría fiscal, libros y estados financieros.' },
      { path: ROUTES.EMPLEADOS_AUXILIAR_ADMINISTRATIVA, label: 'Auxiliar Administrativa', icon: 'support_agent', descripcion: 'Apoyo administrativo, oficinas, seguros y gestión documental.' },
      { path: ROUTES.TAQUILLEROS, label: 'Taquilleros', icon: 'assignment_ind', descripcion: 'Asignación de turnos, apertura y arqueo de taquillas.' },
      { path: ROUTES.EMPLEADOS_TESORERA, label: 'Tesorera', icon: 'account_balance_wallet', descripcion: 'Personal de tesorería, caja, bancos y pagos Wompi.' },
      { path: ROUTES.EMPLEADOS_TESORERIA, label: 'Tesorería', icon: 'savings', descripcion: 'Área de tesorería, flujo de caja y liquidaciones.' },
      { path: ROUTES.EMPLEADOS_PROPIETARIOS, label: 'Propietarios', icon: 'key', descripcion: 'Socios propietarios de buses vinculados a la cooperativa.' },
      { path: ROUTES.EMPLEADOS_CLIENTES, label: 'Clientes', icon: 'shopping_bag', descripcion: 'Directorio de clientes y viajeros de la plataforma.' },
    ],
  },
  {
    id: 'recursos-legal',
    title: 'Seguros y Legal',
    icon: 'shield_person',
    items: [
      { path: ROUTES.ASEGURADORAS, label: 'Aseguradoras', icon: 'health_and_safety', descripcion: 'Empresas aseguradoras y convenios de respaldo de la flota.' },
      { path: ROUTES.POLIZAS, label: 'Pólizas', icon: 'policy', descripcion: 'Pólizas contractuales y extracontractuales vigentes.' },
    ],
  },
  {
    id: 'encomiendas',
    title: 'Encomiendas',
    icon: 'inventory_2',
    items: [
      { path: ROUTES.ENCOMIENDAS, label: 'Encomiendas', icon: 'inventory_2', descripcion: 'Registro, cotización, emisión de guías y rastreo de paquetería.' },
      { path: ROUTES.DESPACHOS, label: 'Despachos', icon: 'local_shipping', descripcion: 'Manifiestos de carga y control de envíos entre agencias.' },
      { path: ROUTES.TARIFAS_ENCOMIENDAS, label: 'Tarifas Encomiendas', icon: 'price_change', descripcion: 'Tarifas base por ruta entre oficinas de encomiendas.' },
      { path: ROUTES.OFICINAS_ENCOMIENDAS, label: 'Oficinas Encomiendas', icon: 'store', descripcion: 'Puntos autorizados de recepción y entrega de paquetes.' },
    ],
  },
  {
    id: 'almacen',
    title: 'Almacén',
    icon: 'warehouse',
    items: [
      { path: ROUTES.ALMACEN, label: 'Resumen almacén', icon: 'monitoring', descripcion: 'Ventas del día, valor del inventario, alertas de stock mínimo y reportes.' },
      { path: ROUTES.ALMACEN_VENTA, label: 'Punto de venta', icon: 'point_of_sale', descripcion: 'Venta de repuestos y lubricantes a socios (contado o crédito) y público.' },
      { path: ROUTES.CAJA, label: 'Caja (turnos X/Z)', icon: 'point_of_sale', descripcion: 'Apertura, movimientos, arqueo y cierre de turno (reportes X y Z).' },
      { path: ROUTES.ALMACEN_VENTAS, label: 'Ventas', icon: 'receipt_long', descripcion: 'Historial de ventas, recibos y anulaciones.' },
      { path: ROUTES.ALMACEN_INVENTARIO, label: 'Inventario', icon: 'warehouse', descripcion: 'Existencias por bodega, kárdex, costo promedio y ajustes.' },
      { path: ROUTES.ALMACEN_PRODUCTOS, label: 'Productos', icon: 'oil_barrel', descripcion: 'Catálogo de repuestos y lubricantes, precios y categorías.' },
      { path: ROUTES.ALMACEN_COMPRAS, label: 'Compras', icon: 'add_shopping_cart', descripcion: 'Entradas de mercancía y proveedores.' },
      { path: ROUTES.ALMACEN_CONSUMO, label: 'Consumo flota', icon: 'build', descripcion: 'Salidas para mantenimiento de los buses de la empresa.' },
      { path: ROUTES.ALMACEN_TRASLADOS, label: 'Traslados', icon: 'swap_horiz', descripcion: 'Envío y recepción de mercancía entre bodegas.' },
      { path: ROUTES.ALMACEN_CARTERA, label: 'Crédito socios', icon: 'credit_score', descripcion: 'Cupos, deudas y abonos de los socios propietarios.' },
      { path: ROUTES.ALMACEN_CONFIGURACION, label: 'Puntos de almacén', icon: 'store', descripcion: 'Puntos de almacén: ciudad, dirección y teléfono.' },
    ],
  },
  {
    id: 'tesoreria',
    title: 'Tesorería',
    icon: 'account_balance_wallet',
    items: [
      { path: ROUTES.CONT_TESORERIA, label: 'Bancos y CxP', icon: 'account_balance_wallet', descripcion: 'Cuentas bancarias, transferencias y cuentas por pagar (CxP).' },
      { path: ROUTES.CONT_CONCILIACION, label: 'Conciliación bancaria', icon: 'fact_check', descripcion: 'Extracto contra libros y aprobación mensual (requisito del cierre).' },
      { path: ROUTES.CONT_CARTERA, label: 'Cartera (CxC)', icon: 'credit_score', descripcion: 'Cuentas por cobrar a clientes y socios.' },
      { path: ROUTES.CONT_CAJA_MENOR_NIIF, label: 'Caja menor, NIIF y sedes', icon: 'payments', descripcion: 'Caja menor, cartera por edades 30/60/90/180, deterioro NIIF, planes de pago y sucursales.' },
      { path: ROUTES.TRAZABILIDAD_PAGOS, label: 'Trazabilidad Pagos', icon: 'timeline', descripcion: 'Recaudo digital Wompi, comisiones/IVA de pasarela, webhooks y conciliación.' },
    ],
  },
  {
    id: 'contabilidad',
    title: 'Contabilidad',
    icon: 'account_balance',
    items: [
      { path: ROUTES.CONT, label: 'Dashboard y buscador', icon: 'monitoring', descripcion: 'Resumen financiero, alertas y buscador rápido de cualquier tarea contable.' },
      { path: ROUTES.CONT_COMPROBANTES, label: 'Comprobantes', icon: 'receipt_long', descripcion: 'Comprobantes manuales, borradores, reversos y plantillas automáticas.' },
      { path: ROUTES.CONT_FACTURAS, label: 'Facturación electrónica', icon: 'receipt', descripcion: 'Tiquetes, encomiendas, almacén y nómina: CUFE, PDF y reenvío DIAN.' },
      { path: ROUTES.CONT_INTEGRACIONES, label: 'Integraciones', icon: 'sync', descripcion: 'Contabilización automática desde módulos y conciliaciones.' },
      { path: ROUTES.CONT_SIN_CONTABILIZAR, label: 'Documentos sin contabilizar', icon: 'pending_actions', descripcion: 'Operaciones de los módulos que aún no tienen comprobante, con su error y reintento.' },
      { path: ROUTES.CONT_LIBROS, label: 'Libros contables', icon: 'menu_book', descripcion: 'Balance de prueba, libro diario, libro mayor y auxiliar por tercero.' },
      { path: ROUTES.CONT_ESTADOS, label: 'Estados financieros', icon: 'account_balance', descripcion: 'Situación financiera, resultados, flujo de efectivo, patrimonio y comparativos.' },
      { path: ROUTES.CONT_IMPUESTOS, label: 'Impuestos y UVT', icon: 'percent', descripcion: 'IVA, retenciones, certificados, ICA, renta RTE y UVT.' },
      { path: ROUTES.CONT_EXOGENA, label: 'Información exógena', icon: 'description', descripcion: 'Medios magnéticos DIAN por formato y concepto.' },
      { path: ROUTES.CONT_NOMINA, label: 'Nómina, PILA y DIAN', icon: 'badge', descripcion: 'Empleados, nómina mensual, novedades, prestaciones, PILA, Bancolombia y DIAN.' },
      { path: ROUTES.CONT_ACTIVOS, label: 'Activos fijos y diferidos', icon: 'inventory_2', descripcion: 'Activos fijos, depreciación mensual, bajas y amortización de diferidos.' },
      { path: ROUTES.CONT_PRESUPUESTOS, label: 'Presupuestos', icon: 'savings', descripcion: 'Presupuesto vs ejecutado por cuenta y centro de costo.' },
      { path: ROUTES.CONT_FLOTA, label: 'Mantenimiento y rodamiento', icon: 'build', descripcion: 'Rutinas, mantenimientos, alertas de documentos y plan de rodamiento.' },
      { path: ROUTES.CONT_EDS, label: 'Estación de combustible', icon: 'local_gas_station', descripcion: 'Servicentro Chapal: tanques ACPM/Gasolina, compras Terpel, tanqueos a socios/flota y mermas.' },
      { path: ROUTES.CONT_CUENTAS, label: 'Plan de cuentas (PUC)', icon: 'account_tree', descripcion: 'PUC, cuentas por operación y niveles.' },
      { path: ROUTES.CONT_CENTROS, label: 'Centros de costo', icon: 'hub', descripcion: 'Vehículos, agencias, puntos de venta, estación y áreas.' },
      { path: ROUTES.CONT_TERCEROS, label: 'Terceros', icon: 'groups', descripcion: 'Clientes, proveedores y empleados con NIT/DV.' },
      { path: ROUTES.CONT_CONFIGURACION, label: 'Configuración y cierre', icon: 'settings', descripcion: 'Asistente de cierre mensual, cierre anual, excedentes, parámetros, resoluciones DIAN y auditoría.' },
      { path: ROUTES.CONT_ENCOMIENDAS, label: 'Encomiendas', icon: 'package_2', descripcion: 'Cobrado por oficina, parte de los buses, pendientes de liquidar y siniestros.' },
      { path: ROUTES.CONT_LIQUIDACIONES, label: 'Extractos por bus', icon: 'request_quote', descripcion: 'Liquidación mensual de cada bus de socio: ingresos, descuentos, cargos, neto y pago.' },
      { path: ROUTES.CONT_EXT_CARGOS, label: 'Cargos al socio', icon: 'receipt_long', descripcion: 'Combustible, conduces, taller, anticipos, almacén y nómina del conductor.' },
      { path: ROUTES.CONT_EXT_EXPRESOS, label: 'Expresos', icon: 'airport_shuttle', descripcion: 'Servicios especiales contratados (VH10).' },
      { path: ROUTES.CONT_EXT_TRASLADOS, label: 'Traslados de recaudo', icon: 'swap_horiz', descripcion: 'Bus varado: el recaudo pasa al bus que hizo el viaje.' },
      { path: ROUTES.CONT_EXT_AGENCIAS, label: 'Producido por agencia', icon: 'storefront', descripcion: 'Pasajes por agencia con seguro y cuota de administración.' },
      { path: ROUTES.CONT_EXT_SOCIOS, label: 'Extractos de socios', icon: 'contact_page', descripcion: 'Saldos a favor y a cargo de cada asociado; impresión masiva.' },
      { path: ROUTES.CONT_APORTES, label: 'Aportes sociales', icon: 'savings', descripcion: 'Capital por asociado: aportes, devoluciones y revalorización.' },
      { path: ROUTES.CONT_EXT_VEHICULOS, label: 'Vehículos propios y de socios', icon: 'directions_bus', descripcion: 'Clasificación de cada bus y lo pendiente por liquidar.' },
      { path: ROUTES.CONT_EXT_CONCEPTOS, label: 'Descuentos y cargos', icon: 'tune', descripcion: 'Seguro, administración, fondos y conceptos de cargo.' },
    ],
  },
  {
    id: 'revisoria',
    title: 'Revisoría fiscal',
    icon: 'policy',
    items: [
      { path: ROUTES.CONT_REV_EXCEPCIONES, label: 'Excepciones', icon: 'rule', descripcion: 'Asientos manuales, anulaciones, reaperturas, diferencias de caja y más, por revisar.' },
      { path: ROUTES.CONT_REV_HALLAZGOS, label: 'Hallazgos', icon: 'find_in_page', descripcion: 'Hallazgos del revisor, respuesta de la administración y cierre.' },
      { path: ROUTES.CONT_REV_INTEGRIDAD, label: 'Integridad y cierres', icon: 'fact_check', descripcion: 'Verificaciones del libro y visto bueno de los meses cerrados.' },
    ],
  },
  {
    id: 'fidelizacion-web',
    title: 'Fidelización y Web',
    icon: 'web',
    items: [
      { path: ROUTES.CONFIGURACION_MILLAS, label: 'Programa de Millas', icon: 'loyalty', descripcion: 'Reglas de acumulación, niveles del club, recompensas y promociones.' },
      { path: ROUTES.CONTENIDO_WEB, label: 'Contenido Web', icon: 'web', descripcion: 'Gestión de textos, carrusel, Quiénes Somos y páginas públicas del E-commerce.' },
    ],
  },
  {
    id: 'sistema',
    title: 'Sistema',
    icon: 'database',
    items: [
      { path: ROUTES.PERMISOS_ROLES, label: 'Permisos por Rol', icon: 'admin_panel_settings', descripcion: 'Configurar qué páginas y módulos puede ver cada rol del sistema.' },
      { path: ROUTES.AUDITORIA, label: 'Auditoría', icon: 'policy', descripcion: 'Quién creó, modificó o eliminó cada dato, accesos al sistema y alertas.' },
      { path: ROUTES.BASE_DATOS, label: 'Base de datos', icon: 'database', descripcion: 'Consultar, editar y eliminar registros de las tablas (con cascada) y limpiar la base de datos.' },
    ],
  },
];

interface SidebarProps {
  isLoading?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({ isLoading = false }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { collapsed, toggle, isMobile, mobileOpen, setMobileOpen, theme, setTheme } = useSidebar();
  const [menuPerfilAbierto, setMenuPerfilAbierto] = useState(false);
  const [previewItem, setPreviewItem] = useState<{
    item: NavItem;
    sectionTitle?: string;
    top: number;
  } | null>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const prevPathnameRef = useRef<string>(location.pathname);
  const [scrollActual, setScrollActual] = useState<number>(ultimoScrollSidebar);
  const [busquedaMenu, setBusquedaMenu] = useState<string>('');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [railActivo, setRailActivo] = useState<string>(() => {
    try {
      return sessionStorage.getItem('cootranar_sidebar_rail') || 'todos';
    } catch {
      return 'todos';
    }
  });

  const guardarScrollSidebar = (valor: number) => {
    ultimoScrollSidebar = valor;
    setScrollActual(valor);
    try {
      sessionStorage.setItem('cootranar_sidebar_scroll', String(valor));
    } catch {
      /* sin storage */
    }
  };

  useLayoutEffect(() => {
    if (navRef.current) {
      navRef.current.scrollTop = ultimoScrollSidebar;
    }
  }, [location.pathname, isLoading]);

  const isActive = (path: string) => location.pathname === path;
  const isDark = theme === 'dark';

  // Estado de secciones desplegadas por funcionalidad (acordeón)
  const [seccionesAbiertas, setSeccionesAbiertas] = useState<Record<string, boolean>>(() => {
    try {
      const guardado = sessionStorage.getItem('cootranar_sidebar_secciones');
      if (guardado) return JSON.parse(guardado);
    } catch {
      /* sin storage */
    }
    const inicial: Record<string, boolean> = {};
    for (const sec of sections) {
      inicial[sec.id] = sec.items.some((it) => it.path === location.pathname);
    }
    if (!Object.values(inicial).some(Boolean)) {
      inicial.analisis = true;
    }
    return inicial;
  });

  // Asegurar que la sección de la ruta actual se abra únicamente cuando cambia la ruta
  useEffect(() => {
    if (prevPathnameRef.current === location.pathname) return;
    prevPathnameRef.current = location.pathname;

    const seccionActiva = sections.find((sec) =>
      sec.items.some((it) => it.path === location.pathname)
    );
    if (seccionActiva) {
      setSeccionesAbiertas((prev) => {
        if (prev[seccionActiva.id]) return prev;
        const siguiente = { ...prev, [seccionActiva.id]: true };
        try {
          sessionStorage.setItem('cootranar_sidebar_secciones', JSON.stringify(siguiente));
        } catch {
          /* sin storage */
        }
        return siguiente;
      });
    }
  }, [location.pathname]);

  const toggleSeccion = (id: string) => {
    setSeccionesAbiertas((prev) => {
      const siguiente = { ...prev, [id]: !prev[id] };
      try {
        sessionStorage.setItem('cootranar_sidebar_secciones', JSON.stringify(siguiente));
      } catch {
        /* sin storage */
      }
      return siguiente;
    });
  };

  const cantidadSeccionesAbiertas = Object.values(seccionesAbiertas).filter(Boolean).length;

  const cerrarTodosLosMenus = () => {
    const vacio: Record<string, boolean> = {};
    setSeccionesAbiertas(vacio);
    try {
      sessionStorage.setItem('cootranar_sidebar_secciones', JSON.stringify(vacio));
    } catch {
      /* sin storage */
    }
  };

  const subirAlInicioSidebar = () => {
    if (navRef.current) {
      navRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
    guardarScrollSidebar(0);
  };

  const shimmerGradient = isDark
    ? 'linear-gradient(90deg, #27272a 0%, #3f3f46 50%, #27272a 100%)'
    : 'linear-gradient(90deg, #f1f5f9 0%, #e2e8f0 50%, #f1f5f9 100%)';

  const boneStyle: React.CSSProperties = {
    background: shimmerGradient,
    backgroundSize: '200% 100%',
    animation: 'boneyardShimmer 1.5s infinite ease-in-out',
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setMenuPerfilAbierto(false);
      }
    };
    if (menuPerfilAbierto) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [menuPerfilAbierto]);

  const handleLogout = async () => {
    await logout();
    navigate(ROUTES.LOGIN);
  };

  const { tieneAccesoRuta, rolActivoVista } = usePermisos();

  // Filtrar secciones según los permisos efectivos del rol activo (incluyendo vista previa de Admin)
  const filteredSections = sections
    .map((section) => {
      const items = section.items.filter((item) => tieneAccesoRuta(item.path, rolActivoVista || user?.nombrerol));
      return { ...section, items };
    })
    .filter((section) => section.items.length > 0);

  // Filtrado por rail izquierdo (una entrada por cada sección visible + "Todos")
  const railEfectivo =
    railActivo === 'todos' || filteredSections.some((sec) => sec.id === railActivo)
      ? railActivo
      : 'todos';

  const seleccionarRail = (id: string) => {
    const siguiente = id === railEfectivo && id !== 'todos' ? 'todos' : id;
    setRailActivo(siguiente);
    try {
      sessionStorage.setItem('cootranar_sidebar_rail', siguiente);
    } catch {
      /* sin storage */
    }
    if (siguiente !== 'todos') {
      setSeccionesAbiertas((prev) => {
        const next = { ...prev, [siguiente]: true };
        try {
          sessionStorage.setItem('cootranar_sidebar_secciones', JSON.stringify(next));
        } catch {
          /* sin storage */
        }
        return next;
      });
    }
    if (navRef.current) {
      navRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
    guardarScrollSidebar(0);
  };

  // Filtrado por buscador del menú lateral (sin tildes, busca en sección, nombre y descripción)
  const normalizarTexto = (s: string) =>
    s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const terminoBusqueda = normalizarTexto(busquedaMenu.trim());
  const hayBusqueda = terminoBusqueda.length > 0;

  const sectionsPorRail =
    railEfectivo === 'todos'
      ? filteredSections
      : filteredSections.filter((sec) => sec.id === railEfectivo);

  const visibleSections = hayBusqueda
    ? filteredSections
        .map((section) => {
          const coincideSeccion = normalizarTexto(section.title).includes(terminoBusqueda);
          if (coincideSeccion) return section;
          const tokens = terminoBusqueda.split(/\s+/).filter(Boolean);
          const items = section.items.filter((item) => {
            const textoItem = normalizarTexto(`${section.title} ${item.label} ${item.descripcion ?? ''}`);
            return tokens.every((tok) => textoItem.includes(tok));
          });
          return { ...section, items };
        })
        .filter((section) => section.items.length > 0)
    : sectionsPorRail;

  // Paleta de colores dinámica según el tema
  const colors = isDark
    ? {
      shellBg: '#16161a',
      bg: '#0f0f11',
      border: 'rgba(255, 255, 255, 0.08)',
      shadow: '0 20px 40px -8px rgba(0,0,0,0.7), 0 4px 12px rgba(0,0,0,0.5)',
      text: '#ffffff',
      textMuted: '#94a3b8',
      divider: 'rgba(255, 255, 255, 0.07)',
      itemActiveBg: 'rgba(59, 130, 246, 0.16)',
      itemActiveText: '#93c5fd',
      itemHoverBg: 'rgba(255, 255, 255, 0.06)',
      railTileBg: '#1b1b20',
      railTileHoverBg: '#25252c',
      railTileActiveBg: 'rgba(59, 130, 246, 0.2)',
      railTileActiveText: '#60a5fa',
      themeToggleBg: '#1e1e22',
      themeTogglePill: '#2e2e33',
      themeToggleActiveText: '#ffffff',
      themeToggleInactiveText: '#71717a',
      profileHoverBg: 'rgba(255, 255, 255, 0.06)',
      dropdownBg: '#18181b',
    }
    : {
      shellBg: '#f2f4f8',
      bg: '#ffffff',
      border: 'rgba(15, 23, 42, 0.06)',
      shadow: '0 14px 38px -6px rgba(15, 23, 42, 0.09), 0 4px 12px -2px rgba(15, 23, 42, 0.04)',
      text: '#0f172a',
      textMuted: '#64748b',
      divider: 'rgba(15, 23, 42, 0.06)',
      itemActiveBg: '#eef2ff',
      itemActiveText: '#0D3B8E',
      itemHoverBg: 'rgba(15, 23, 42, 0.035)',
      railTileBg: '#f4f5f8',
      railTileHoverBg: '#ebedf3',
      railTileActiveBg: '#eef2ff',
      railTileActiveText: '#0D3B8E',
      themeToggleBg: '#f1f5f9',
      themeTogglePill: '#ffffff',
      themeToggleActiveText: '#0f172a',
      themeToggleInactiveText: '#94a3b8',
      profileHoverBg: 'rgba(0, 0, 0, 0.04)',
      dropdownBg: '#ffffff',
    };

  const estaColapsado = collapsed && !isMobile;
  const ancho = isMobile ? 312 : (collapsed ? 74 : 318);

  return (
    <>
      {/* ── Backdrop para móvil ── */}
      {isMobile && mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.55)',
            backdropFilter: 'blur(3px)',
            zIndex: 90,
            transition: 'opacity 0.2s ease',
          }}
        />
      )}

      <aside
        style={{
          position: 'fixed',
          top: '12px',
          left: '12px',
          bottom: '12px',
          width: isMobile ? `min(${ancho}px, calc(100vw - 24px))` : `${ancho}px`,
          backgroundColor: estaColapsado ? colors.bg : colors.shellBg,
          border: `1px solid ${colors.border}`,
          borderRadius: estaColapsado ? '26px' : '28px',
          boxShadow: colors.shadow,
          padding: estaColapsado ? '0px' : '7px',
          display: 'flex',
          flexDirection: estaColapsado ? 'column' : 'row',
          gap: estaColapsado ? '0px' : '7px',
          zIndex: isMobile ? 100 : 50,
          transform: isMobile ? (mobileOpen ? 'translateX(0)' : 'translateX(-130%)') : 'none',
          transition: 'transform 0.25s cubic-bezier(0.4, 0, 0.2, 1), width 0.25s cubic-bezier(0.4, 0, 0.2, 1), background-color 0.2s ease, border-color 0.2s ease',
          userSelect: 'none',
          overflow: 'visible',
        }}
      >
        {/* ── Rail izquierdo de íconos rápidos (todas las secciones) ── */}
        {!estaColapsado && (
          <div
            aria-label="Secciones del menú"
            style={{
              width: '54px',
              flexShrink: 0,
              backgroundColor: colors.bg,
              border: `1px solid ${colors.border}`,
              borderRadius: '21px',
              padding: '8px 6px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              boxShadow: isDark
                ? '0 2px 10px rgba(0,0,0,0.35)'
                : '0 2px 10px rgba(15, 23, 42, 0.03)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '7px',
                width: '100%',
                flex: 1,
                overflowY: 'auto',
                scrollbarWidth: 'none',
                paddingBottom: '4px',
              }}
            >
              {/* Botón "Todos los módulos" */}
              {(() => {
                const seleccionado = !hayBusqueda && railEfectivo === 'todos';
                return (
                  <button
                    type="button"
                    onClick={() => seleccionarRail('todos')}
                    title={`Todos los módulos (${filteredSections.length})`}
                    aria-label="Todos los módulos"
                    aria-pressed={seleccionado}
                    style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '14px',
                      border: seleccionado
                        ? `1px solid ${isDark ? 'rgba(96, 165, 250, 0.35)' : 'rgba(13, 59, 142, 0.16)'}`
                        : '1px solid transparent',
                      backgroundColor: seleccionado ? colors.railTileActiveBg : colors.railTileBg,
                      color: seleccionado ? colors.railTileActiveText : colors.text,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      transition: 'all 0.16s ease',
                    }}
                    onMouseEnter={(e) => {
                      if (!seleccionado) e.currentTarget.style.backgroundColor = colors.railTileHoverBg;
                    }}
                    onMouseLeave={(e) => {
                      if (!seleccionado) e.currentTarget.style.backgroundColor = colors.railTileBg;
                    }}
                  >
                    <span
                      className="material-symbols-outlined"
                      style={{
                        fontSize: '20px',
                        fontVariationSettings: seleccionado ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 350",
                      }}
                    >
                      home
                    </span>
                  </button>
                );
              })()}

              <div
                style={{
                  width: '24px',
                  height: '1px',
                  backgroundColor: colors.divider,
                  flexShrink: 0,
                }}
              />

              {/* Un ícono por cada sección disponible */}
              {filteredSections.map((sec) => {
                const seleccionado = !hayBusqueda && railEfectivo === sec.id;
                const contieneRutaActual = sec.items.some((it) => isActive(it.path));

                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => seleccionarRail(sec.id)}
                    title={`${sec.title} (${sec.items.length})`}
                    aria-label={sec.title}
                    aria-pressed={seleccionado}
                    style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '14px',
                      border: seleccionado
                        ? `1px solid ${isDark ? 'rgba(96, 165, 250, 0.35)' : 'rgba(13, 59, 142, 0.16)'}`
                        : '1px solid transparent',
                      backgroundColor: seleccionado ? colors.railTileActiveBg : colors.railTileBg,
                      color: seleccionado ? colors.railTileActiveText : colors.text,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      position: 'relative',
                      flexShrink: 0,
                      transition: 'all 0.16s ease',
                    }}
                    onMouseEnter={(e) => {
                      if (!seleccionado) {
                        e.currentTarget.style.backgroundColor = colors.railTileHoverBg;
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!seleccionado) {
                        e.currentTarget.style.backgroundColor = colors.railTileBg;
                      }
                    }}
                  >
                    <span
                      className="material-symbols-outlined"
                      style={{
                        fontSize: '20px',
                        fontVariationSettings: seleccionado || contieneRutaActual ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 350",
                      }}
                    >
                      {sec.icon}
                    </span>

                    {contieneRutaActual && (
                      <span
                        style={{
                          position: 'absolute',
                          top: '4px',
                          right: '4px',
                          width: '8px',
                          height: '8px',
                          borderRadius: '50%',
                          backgroundColor: '#22c55e',
                          border: `2px solid ${seleccionado ? colors.railTileActiveBg : colors.railTileBg}`,
                        }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ── Panel principal del sidebar (conservando el diseño actual) ── */}
        <div
          style={
            estaColapsado
              ? {
                  display: 'flex',
                  flexDirection: 'column',
                  flex: 1,
                  minWidth: 0,
                  height: '100%',
                  overflow: 'visible',
                }
              : {
                  flex: 1,
                  minWidth: 0,
                  height: '100%',
                  backgroundColor: colors.bg,
                  border: `1px solid ${colors.border}`,
                  borderRadius: '21px',
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'visible',
                  boxShadow: isDark
                    ? '0 2px 10px rgba(0,0,0,0.35)'
                    : '0 2px 10px rgba(15, 23, 42, 0.03)',
                }
          }
        >
        {/* ── 1. Top Window Dots (macOS style) ── */}
        <div
          style={{
            padding: estaColapsado ? '16px 0 10px' : '16px 20px 10px',
            display: 'flex',
            justifyContent: estaColapsado ? 'center' : 'flex-start',
            alignItems: 'center',
            gap: '6px',
            flexShrink: 0,
          }}
        >
          <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#ef4444' }} />
          <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#f59e0b' }} />
          <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#22c55e' }} />
        </div>

        {/* ── 2. Brand & Collapse Row ── */}
        <div
          style={{
            padding: estaColapsado ? '4px 0 12px' : '6px 16px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: estaColapsado ? 'center' : 'space-between',
            flexShrink: 0,
          }}
        >
          {!estaColapsado ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
              <button
                onClick={() => (isMobile ? setMobileOpen(false) : toggle())}
                title={isMobile ? 'Cerrar menú' : 'Contraer barra lateral'}
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '10px',
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: colors.text,
                  transition: 'background 0.15s',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = colors.itemHoverBg)}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '22px' }}>
                  {isMobile ? 'close' : 'menu'}
                </span>
              </button>

              <Link
                to={ROUTES.DASHBOARD}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  textDecoration: 'none',
                  minWidth: 0,
                }}
              >
                <img
                  src={logoCootranar}
                  alt="Cootranar"
                  style={{
                    height: '48px',
                    maxWidth: '150px',
                    objectFit: 'contain',
                    display: 'block',
                    filter: isDark
                      ? 'brightness(1.3) contrast(1.15) drop-shadow(0 0 2px rgba(255,255,255,0.6))'
                      : 'none',
                    transition: 'all 0.2s ease',
                  }}
                />
              </Link>
            </div>
          ) : (
            <button
              onClick={toggle}
              title="Expandir barra lateral"
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: colors.text,
                transition: 'background 0.15s',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = colors.itemHoverBg)}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '22px' }}>
                menu
              </span>
            </button>
          )}
        </div>

        {/* ── 2.4 Buscador rápido de pestañas y módulos ── */}
        {!collapsed || isMobile ? (
          <div style={{ padding: '0 12px 8px', flexShrink: 0 }}>
            <div
              style={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <span
                className="material-symbols-outlined"
                style={{
                  position: 'absolute',
                  left: '10px',
                  fontSize: '17px',
                  color: colors.textMuted,
                  pointerEvents: 'none',
                }}
              >
                search
              </span>
              <input
                ref={searchInputRef}
                type="text"
                value={busquedaMenu}
                onChange={(e) => setBusquedaMenu(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setBusquedaMenu('');
                  } else if (e.key === 'Enter' && visibleSections[0]?.items[0]) {
                    navigate(visibleSections[0].items[0].path);
                    setBusquedaMenu('');
                    if (isMobile) setMobileOpen(false);
                  }
                }}
                placeholder="Buscar pestaña…"
                aria-label="Buscar pestaña en el menú"
                style={{
                  width: '100%',
                  height: '34px',
                  paddingLeft: '32px',
                  paddingRight: busquedaMenu ? '28px' : '10px',
                  borderRadius: '10px',
                  border: `1px solid ${colors.border}`,
                  backgroundColor: isDark ? '#1e1e22' : '#f8fafc',
                  color: colors.text,
                  fontSize: '12px',
                  fontWeight: 500,
                  outline: 'none',
                  fontFamily: 'inherit',
                  transition: 'border-color 0.15s ease, background-color 0.15s ease',
                }}
              />
              {busquedaMenu && (
                <button
                  type="button"
                  onClick={() => setBusquedaMenu('')}
                  title="Limpiar búsqueda"
                  aria-label="Limpiar búsqueda"
                  style={{
                    position: 'absolute',
                    right: '6px',
                    width: '20px',
                    height: '20px',
                    borderRadius: '50%',
                    border: 'none',
                    background: 'transparent',
                    color: colors.textMuted,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 0,
                  }}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>
                    close
                  </span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div style={{ padding: '0 8px 6px', display: 'flex', justifyContent: 'center', flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => {
                toggle();
                setTimeout(() => searchInputRef.current?.focus(), 220);
              }}
              title="Buscar pestaña"
              aria-label="Buscar pestaña"
              style={{
                width: '44px',
                height: '32px',
                borderRadius: '10px',
                border: `1px solid ${colors.border}`,
                backgroundColor: isDark ? '#1e1e22' : '#f8fafc',
                color: colors.text,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '17px' }}>
                search
              </span>
            </button>
          </div>
        )}

        {/* ── 2.5 Controles rápidos: Cerrar menús desplegados y Subir al inicio ── */}
        <div
          style={{
            padding: collapsed && !isMobile ? '0 8px 6px' : '0 12px 8px',
            display: 'flex',
            flexDirection: collapsed && !isMobile ? 'column' : 'row',
            alignItems: 'center',
            gap: '6px',
            flexShrink: 0,
            borderBottom: `1px solid ${colors.divider}`,
          }}
        >
          <button
            type="button"
            onClick={cerrarTodosLosMenus}
            disabled={cantidadSeccionesAbiertas === 0}
            title="Cerrar todos los menús desplegados"
            style={{
              flex: collapsed && !isMobile ? undefined : 1,
              width: collapsed && !isMobile ? '44px' : undefined,
              height: '32px',
              padding: collapsed && !isMobile ? '0' : '0 6px',
              borderRadius: '10px',
              border: `1px solid ${colors.border}`,
              backgroundColor:
                cantidadSeccionesAbiertas > 0
                  ? isDark
                    ? '#1e1e22'
                    : '#f8fafc'
                  : 'transparent',
              color: cantidadSeccionesAbiertas > 0 ? colors.text : colors.textMuted,
              opacity: cantidadSeccionesAbiertas > 0 ? 1 : 0.45,
              cursor: cantidadSeccionesAbiertas > 0 ? 'pointer' : 'default',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '4px',
              fontSize: '11px',
              fontWeight: 700,
              whiteSpace: 'nowrap',
              transition: 'all 0.15s ease',
            }}
            onMouseEnter={(e) => {
              if (cantidadSeccionesAbiertas > 0) {
                e.currentTarget.style.backgroundColor = colors.itemHoverBg;
              }
            }}
            onMouseLeave={(e) => {
              if (cantidadSeccionesAbiertas > 0) {
                e.currentTarget.style.backgroundColor = isDark ? '#1e1e22' : '#f8fafc';
              }
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
              unfold_less
            </span>
            {(!collapsed || isMobile) && <span>Cerrar menús</span>}
          </button>

          <button
            type="button"
            onClick={subirAlInicioSidebar}
            disabled={scrollActual <= 4}
            title="Subir al principio del menú lateral"
            style={{
              flex: collapsed && !isMobile ? undefined : 1,
              width: collapsed && !isMobile ? '44px' : undefined,
              height: '32px',
              padding: collapsed && !isMobile ? '0' : '0 10px',
              borderRadius: '10px',
              border: `1px solid ${colors.border}`,
              backgroundColor:
                scrollActual > 4
                  ? isDark
                    ? '#1e1e22'
                    : '#f8fafc'
                  : 'transparent',
              color: scrollActual > 4 ? colors.text : colors.textMuted,
              opacity: scrollActual > 4 ? 1 : 0.45,
              cursor: scrollActual > 4 ? 'pointer' : 'default',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '5px',
              fontSize: '11.5px',
              fontWeight: 700,
              transition: 'all 0.15s ease',
            }}
            onMouseEnter={(e) => {
              if (scrollActual > 4) {
                e.currentTarget.style.backgroundColor = colors.itemHoverBg;
              }
            }}
            onMouseLeave={(e) => {
              if (scrollActual > 4) {
                e.currentTarget.style.backgroundColor = isDark ? '#1e1e22' : '#f8fafc';
              }
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
              vertical_align_top
            </span>
            {(!collapsed || isMobile) && <span>Subir</span>}
          </button>
        </div>

        {/* ── 3. Navigation List (Scrollable) ── */}
        <nav
          ref={navRef}
          onScroll={(e) => guardarScrollSidebar(e.currentTarget.scrollTop)}
          style={{
            flex: 1,
            overflowY: 'auto',
            overflowX: 'hidden',
            padding: estaColapsado ? '6px 8px' : '4px 10px',
            scrollbarWidth: 'none',
            display: 'flex',
            flexDirection: 'column',
            gap: '2px',
          }}
        >
          {!estaColapsado && !hayBusqueda && railEfectivo !== 'todos' && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '4px 10px 6px',
                gap: '8px',
              }}
            >
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  color: colors.textMuted,
                  letterSpacing: '0.02em',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {filteredSections.find((s) => s.id === railEfectivo)?.title}
              </span>
              <button
                type="button"
                onClick={() => seleccionarRail('todos')}
                style={{
                  border: 'none',
                  background: 'transparent',
                  padding: '2px 4px',
                  fontSize: '11px',
                  fontWeight: 700,
                  color: colors.railTileActiveText,
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                Ver todos
              </button>
            </div>
          )}
          {visibleSections.length === 0 && hayBusqueda && (
            <div
              style={{
                padding: '18px 12px',
                textAlign: 'center',
                color: colors.textMuted,
                fontSize: '12px',
              }}
            >
              Sin resultados para "{busquedaMenu.trim()}"
            </div>
          )}
          {visibleSections.map((section, sIndex) => {
            const abierta = hayBusqueda ? true : Boolean(seccionesAbiertas[section.id]);
            const tieneActivo = section.items.some((it) => isActive(it.path));

            return (
              <div key={section.id || sIndex} style={{ marginBottom: '2px' }}>
                {sIndex > 0 && (
                  <div
                    style={{
                      height: '1px',
                      backgroundColor: colors.divider,
                      margin: estaColapsado ? '6px 6px' : '5px 8px',
                    }}
                  />
                )}

                {/* Encabezado plegable de la funcionalidad */}
                {collapsed && !isMobile ? (
                  <button
                    type="button"
                    onClick={() => toggleSeccion(section.id)}
                    title={`${section.title} (${abierta ? 'Ocultar' : 'Mostrar'})`}
                    style={{
                      width: '44px',
                      height: '44px',
                      margin: '0 auto',
                      borderRadius: '14px',
                      border: 'none',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      position: 'relative',
                      color: tieneActivo ? '#3b82f6' : colors.text,
                      backgroundColor: tieneActivo
                        ? isDark
                          ? 'rgba(59, 130, 246, 0.16)'
                          : '#eff6ff'
                        : abierta
                          ? colors.itemHoverBg
                          : 'transparent',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <span
                      className="material-symbols-outlined"
                      style={{
                        fontSize: '21px',
                        fontVariationSettings: tieneActivo ? "'FILL' 1" : "'FILL' 0",
                      }}
                    >
                      {section.icon}
                    </span>
                    <span
                      className="material-symbols-outlined"
                      style={{
                        position: 'absolute',
                        bottom: '2px',
                        right: '2px',
                        fontSize: '12px',
                        opacity: 0.75,
                        transform: abierta ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s ease',
                      }}
                    >
                      expand_more
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => toggleSeccion(section.id)}
                    aria-expanded={abierta}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      padding: '9.5px 12px',
                      borderRadius: '14px',
                      border: 'none',
                      cursor: 'pointer',
                      textAlign: 'left',
                      fontSize: '13.5px',
                      fontWeight: tieneActivo || abierta ? 700 : 600,
                      color: tieneActivo ? (isDark ? '#60a5fa' : '#0D3B8E') : colors.text,
                      backgroundColor: tieneActivo
                        ? isDark
                          ? 'rgba(59, 130, 246, 0.12)'
                          : '#eff6ff'
                        : abierta
                          ? colors.itemHoverBg
                          : 'transparent',
                      transition: 'all 0.15s ease',
                    }}
                    onMouseEnter={(e) => {
                      if (!tieneActivo) {
                        e.currentTarget.style.backgroundColor = colors.itemHoverBg;
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!tieneActivo) {
                        e.currentTarget.style.backgroundColor = abierta ? colors.itemHoverBg : 'transparent';
                      }
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                      <span
                        className="material-symbols-outlined"
                        style={{
                          fontSize: '20px',
                          flexShrink: 0,
                          color: tieneActivo ? (isDark ? '#60a5fa' : '#0D3B8E') : colors.textMuted,
                          fontVariationSettings: tieneActivo ? "'FILL' 1" : "'FILL' 0",
                        }}
                      >
                        {section.icon}
                      </span>
                      <span
                        style={{
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          lineHeight: 1.2,
                        }}
                      >
                        {section.title}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                      <span
                        style={{
                          fontSize: '10.5px',
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: '999px',
                          backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : '#f1f5f9',
                          color: colors.textMuted,
                        }}
                      >
                        {section.items.length}
                      </span>
                      <span
                        className="material-symbols-outlined"
                        style={{
                          fontSize: '19px',
                          color: colors.textMuted,
                          transform: abierta ? 'rotate(180deg)' : 'rotate(0deg)',
                          transition: 'transform 0.22s cubic-bezier(0.4, 0, 0.2, 1)',
                        }}
                      >
                        expand_more
                      </span>
                    </div>
                  </button>
                )}

                {/* Lista desplegable de páginas de la funcionalidad */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateRows: abierta ? '1fr' : '0fr',
                    opacity: abierta ? 1 : 0,
                    transition: 'grid-template-rows 0.22s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.18s ease',
                  }}
                >
                  <div style={{ overflow: 'hidden' }}>
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '2px',
                        marginTop: abierta ? '4px' : '0px',
                        marginLeft: collapsed && !isMobile ? 0 : '18px',
                        paddingLeft: collapsed && !isMobile ? 0 : '10px',
                        borderLeft:
                          collapsed && !isMobile
                            ? 'none'
                            : `2px solid ${isDark ? 'rgba(255,255,255,0.09)' : '#e2e8f0'}`,
                      }}
                    >
                      {section.items.map((item) => {
                        const active = isActive(item.path);

                        if (collapsed && !isMobile) {
                          return (
                            <Link
                              key={item.path}
                              to={item.path}
                              onClick={() => {
                                if (isMobile) setMobileOpen(false);
                                setPreviewItem(null);
                              }}
                              style={{
                                width: '40px',
                                height: '40px',
                                margin: '0 auto',
                                borderRadius: '12px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                textDecoration: 'none',
                                color: active ? colors.itemActiveText : colors.textMuted,
                                backgroundColor: active ? colors.itemActiveBg : 'transparent',
                                transition: 'all 0.15s ease',
                              }}
                              onMouseEnter={(e) => {
                                if (!active) {
                                  e.currentTarget.style.backgroundColor = colors.itemHoverBg;
                                  e.currentTarget.style.color = colors.text;
                                }
                                const rect = e.currentTarget.getBoundingClientRect();
                                setPreviewItem({
                                  item,
                                  sectionTitle: section.title,
                                  top: rect.top,
                                });
                              }}
                              onMouseLeave={(e) => {
                                if (!active) {
                                  e.currentTarget.style.backgroundColor = 'transparent';
                                  e.currentTarget.style.color = colors.textMuted;
                                }
                                setPreviewItem(null);
                              }}
                            >
                              <span
                                className="material-symbols-outlined"
                                style={{
                                  fontSize: '19px',
                                  fontVariationSettings: active ? "'FILL' 1" : "'FILL' 0",
                                }}
                              >
                                {item.icon}
                              </span>
                            </Link>
                          );
                        }

                        return (
                          <Link
                            key={item.path}
                            to={item.path}
                            onClick={() => {
                              if (isMobile) setMobileOpen(false);
                            }}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '11px',
                              padding: '8px 12px',
                              borderRadius: '12px',
                              textDecoration: 'none',
                              fontSize: '13px',
                              fontWeight: active ? 700 : 500,
                              color: active ? colors.itemActiveText : colors.textMuted,
                              backgroundColor: active ? colors.itemActiveBg : 'transparent',
                              transition: 'all 0.15s ease',
                            }}
                            onMouseEnter={(e) => {
                              if (!active) {
                                e.currentTarget.style.backgroundColor = colors.itemHoverBg;
                                e.currentTarget.style.color = colors.text;
                              }
                            }}
                            onMouseLeave={(e) => {
                              if (!active) {
                                e.currentTarget.style.backgroundColor = 'transparent';
                                e.currentTarget.style.color = colors.textMuted;
                              }
                            }}
                          >
                            <span
                              className="material-symbols-outlined"
                              style={{
                                fontSize: '18px',
                                flexShrink: 0,
                                fontVariationSettings: active ? "'FILL' 1" : "'FILL' 0",
                              }}
                            >
                              {item.icon}
                            </span>
                            <span
                              style={{
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                lineHeight: 1.2,
                              }}
                            >
                              {item.label}
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </nav>

        {/* ── 4. Theme Switcher (Light / Dark pill toggle) ── */}
        <div
          style={{
            padding: estaColapsado ? '10px 0' : '10px 14px',
            display: 'flex',
            justifyContent: 'center',
            flexShrink: 0,
            borderTop: `1px solid ${colors.divider}`,
          }}
        >
          {!estaColapsado ? (
            <div
              style={{
                width: '100%',
                backgroundColor: colors.themeToggleBg,
                borderRadius: '999px',
                padding: '3px',
                display: 'flex',
                alignItems: 'center',
                position: 'relative',
                gap: '2px',
              }}
            >
              <button
                onClick={() => setTheme('light')}
                style={{
                  flex: 1,
                  border: 'none',
                  borderRadius: '999px',
                  padding: '6px 0',
                  background: !isDark ? colors.themeTogglePill : 'transparent',
                  color: !isDark ? colors.themeToggleActiveText : colors.themeToggleInactiveText,
                  boxShadow: !isDark ? '0 2px 6px rgba(0,0,0,0.06)' : 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.2s ease',
                }}
                title="Modo Claro"
              >
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                  light_mode
                </span>
              </button>
              <button
                onClick={() => setTheme('dark')}
                style={{
                  flex: 1,
                  border: 'none',
                  borderRadius: '999px',
                  padding: '6px 0',
                  background: isDark ? colors.themeTogglePill : 'transparent',
                  color: isDark ? colors.themeToggleActiveText : colors.themeToggleInactiveText,
                  boxShadow: isDark ? '0 2px 6px rgba(0,0,0,0.3)' : 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.2s ease',
                }}
                title="Modo Oscuro"
              >
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                  dark_mode
                </span>
              </button>
            </div>
          ) : (
            <div
              style={{
                backgroundColor: colors.themeToggleBg,
                borderRadius: '999px',
                padding: '3px 2px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '2px',
              }}
            >
              <button
                onClick={() => setTheme('light')}
                style={{
                  width: '30px',
                  height: '30px',
                  border: 'none',
                  borderRadius: '50%',
                  background: !isDark ? colors.themeTogglePill : 'transparent',
                  color: !isDark ? colors.themeToggleActiveText : colors.themeToggleInactiveText,
                  boxShadow: !isDark ? '0 2px 6px rgba(0,0,0,0.08)' : 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.2s ease',
                }}
                title="Modo Claro"
              >
                <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
                  light_mode
                </span>
              </button>
              <button
                onClick={() => setTheme('dark')}
                style={{
                  width: '30px',
                  height: '30px',
                  border: 'none',
                  borderRadius: '50%',
                  background: isDark ? colors.themeTogglePill : 'transparent',
                  color: isDark ? colors.themeToggleActiveText : colors.themeToggleInactiveText,
                  boxShadow: isDark ? '0 2px 6px rgba(0,0,0,0.3)' : 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.2s ease',
                }}
                title="Modo Oscuro"
              >
                <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
                  dark_mode
                </span>
              </button>
            </div>
          )}
        </div>

        {/* ── 5. User Profile Footer ── */}
        <div
          ref={profileRef}
          style={{
            padding: estaColapsado ? '10px 0 14px' : '10px 14px 14px',
            borderTop: `1px solid ${colors.divider}`,
            flexShrink: 0,
            position: 'relative',
          }}
        >
          {isLoading ? (
            !estaColapsado ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '6px 8px',
                  borderRadius: '14px',
                }}
              >
                <div style={{ ...boneStyle, width: '36px', height: '36px', borderRadius: '50%', flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ ...boneStyle, width: '75px', height: '13px', borderRadius: '3px' }} />
                  <div style={{ ...boneStyle, width: '60px', height: '10px', borderRadius: '3px' }} />
                </div>
                <div style={{ ...boneStyle, width: '16px', height: '16px', borderRadius: '4px' }} />
              </div>
            ) : (
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <div style={{ ...boneStyle, width: '40px', height: '40px', borderRadius: '50%' }} />
              </div>
            )
          ) : !estaColapsado ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '6px 8px',
                borderRadius: '14px',
                cursor: 'pointer',
                transition: 'background 0.15s',
              }}
              onClick={() => setMenuPerfilAbierto((v) => !v)}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = colors.profileHoverBg)}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
            >
              {/* Avatar con burbuja indicadora (sin recorte y sin halo azul) */}
              <div
                style={{
                  width: '38px',
                  height: '38px',
                  position: 'relative',
                  flexShrink: 0,
                }}
              >
                <div
                  style={{
                    width: '100%',
                    height: '100%',
                    borderRadius: '50%',
                    background: user?.fotoperfil
                      ? isDark ? '#1e293b' : '#f1f5f9'
                      : 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                    color: 'white',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '13.5px',
                    fontWeight: 700,
                    overflow: 'hidden',
                    border: `2px solid ${isDark ? 'rgba(255,255,255,0.14)' : '#ffffff'}`,
                    boxShadow: isDark
                      ? '0 2px 10px rgba(0, 0, 0, 0.45)'
                      : '0 2px 10px rgba(15, 23, 42, 0.12), 0 0 0 1px rgba(15, 23, 42, 0.06)',
                  }}
                >
                  {user?.fotoperfil ? (
                    <img
                      src={user.fotoperfil}
                      alt={user.nombre || 'Avatar'}
                      decoding="async"
                      style={{
                        width: '100%',
                        height: '100%',
                        display: 'block',
                        objectFit: 'cover',
                        objectPosition: 'center',
                      }}
                    />
                  ) : (
                    user?.nombre ? user.nombre.charAt(0).toUpperCase() : 'U'
                  )}
                </div>
                {/* Burbujita de estado fuera del overflow:hidden para que no se corte */}
                <span
                  style={{
                    position: 'absolute',
                    bottom: '0px',
                    right: '0px',
                    width: '11px',
                    height: '11px',
                    borderRadius: '50%',
                    backgroundColor: '#22c55e',
                    border: `2px solid ${colors.bg}`,
                    boxShadow: '0 1px 2px rgba(0,0,0,0.18)',
                    zIndex: 2,
                  }}
                />
              </div>

              {/* Name and Role */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <p
                  style={{
                    fontSize: '13px',
                    fontWeight: 600,
                    color: colors.text,
                    margin: 0,
                    lineHeight: 1.2,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {user?.nombre || 'Usuario'}
                </p>
                <p
                  style={{
                    fontSize: '10.5px',
                    color: colors.textMuted,
                    margin: '2px 0 0 0',
                    lineHeight: 1,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {user?.nombrerol || 'Administrador'}
                </p>
              </div>

              {/* 3 dots action icon */}
              <button
                style={{
                  background: 'none',
                  border: 'none',
                  padding: '4px',
                  display: 'flex',
                  color: colors.textMuted,
                  cursor: 'pointer',
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '19px' }}>
                  more_vert
                </span>
              </button>
            </div>
          ) : (
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                position: 'relative',
              }}
            >
              <button
                type="button"
                onClick={() => setMenuPerfilAbierto((v) => !v)}
                title={`${user?.nombre || 'Usuario'} (${user?.nombrerol || 'Rol'}) - Opciones de perfil`}
                style={{
                  width: '42px',
                  height: '42px',
                  padding: 0,
                  borderRadius: '50%',
                  background: 'transparent',
                  border: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  position: 'relative',
                  transition: 'transform 0.15s ease',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.transform = 'scale(1.06)')}
                onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
              >
                <div
                  style={{
                    width: '100%',
                    height: '100%',
                    borderRadius: '50%',
                    background: user?.fotoperfil
                      ? isDark ? '#1e293b' : '#f1f5f9'
                      : 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                    color: 'white',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '14px',
                    fontWeight: 700,
                    overflow: 'hidden',
                    border: `2px solid ${isDark ? 'rgba(255,255,255,0.14)' : '#ffffff'}`,
                    boxShadow: isDark
                      ? '0 3px 12px rgba(0, 0, 0, 0.5)'
                      : '0 3px 12px rgba(15, 23, 42, 0.14), 0 0 0 1px rgba(15, 23, 42, 0.06)',
                  }}
                >
                  {user?.fotoperfil ? (
                    <img
                      src={user.fotoperfil}
                      alt={user.nombre || 'Avatar'}
                      decoding="async"
                      style={{
                        width: '100%',
                        height: '100%',
                        display: 'block',
                        objectFit: 'cover',
                        objectPosition: 'center',
                      }}
                    />
                  ) : (
                    user?.nombre ? user.nombre.charAt(0).toUpperCase() : 'U'
                  )}
                </div>
                {/* Burbujita indicadora en avatar contraído (sin recorte) */}
                <span
                  style={{
                    position: 'absolute',
                    bottom: '0px',
                    right: '0px',
                    width: '12px',
                    height: '12px',
                    borderRadius: '50%',
                    backgroundColor: '#22c55e',
                    border: `2px solid ${colors.bg}`,
                    boxShadow: '0 1px 3px rgba(0,0,0,0.22)',
                    zIndex: 2,
                  }}
                />
              </button>
            </div>
          )}

          {/* Profile popup menu for Logout */}
          {menuPerfilAbierto && (
            <div
              style={{
                position: 'absolute',
                bottom: estaColapsado ? '4px' : '100%',
                left: estaColapsado ? '76px' : '14px',
                right: estaColapsado ? 'auto' : '14px',
                marginBottom: estaColapsado ? '0px' : '8px',
                backgroundColor: colors.dropdownBg,
                border: `1px solid ${colors.border}`,
                borderRadius: '16px',
                boxShadow: colors.shadow,
                padding: '8px',
                zIndex: 100,
                minWidth: '190px',
                animation: 'fadeIn 0.15s ease-out',
              }}
            >
              <div
                style={{
                  padding: '8px 10px',
                  borderBottom: `1px solid ${colors.divider}`,
                  marginBottom: '6px',
                }}
              >
                <p style={{ margin: 0, fontSize: '12.5px', fontWeight: 700, color: colors.text }}>
                  {user?.nombre || 'Usuario'}
                </p>
                <p style={{ margin: '2px 0 0 0', fontSize: '11px', color: colors.textMuted }}>
                  {user?.nombrerol || 'Administrador'}
                </p>
              </div>

              {/* Opción Mi Perfil */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuPerfilAbierto(false);
                  navigate(ROUTES.PERFIL);
                }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 10px',
                  borderRadius: '10px',
                  border: 'none',
                  background: 'transparent',
                  color: colors.text,
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'background 0.15s',
                  marginBottom: '2px',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = colors.itemHoverBg)}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '18px', color: '#3b82f6' }}>
                  account_circle
                </span>
                Mi Perfil
              </button>

              {/* Opción Cerrar Sesión */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleLogout();
                }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 10px',
                  borderRadius: '10px',
                  border: 'none',
                  background: 'transparent',
                  color: '#ef4444',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'background 0.15s',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = isDark ? 'rgba(239, 68, 68, 0.15)' : '#fef2f2')}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                  logout
                </span>
                Cerrar Sesión
              </button>
            </div>
          )}
        </div>
        </div>
      </aside>

      {/* ── Tarjeta Flotante de Vista Previa al pasar el mouse en modo contraído ── */}
      {collapsed && !isMobile && previewItem && (
        <div
          style={{
            position: 'fixed',
            left: '82px',
            top: `${previewItem.top}px`,
            transform: 'translateY(-12px)',
            width: '260px',
            backgroundColor: isDark ? '#141417' : '#ffffff',
            border: isDark ? '1px solid rgba(255, 255, 255, 0.12)' : '1px solid #e2e8f0',
            borderRadius: '16px',
            boxShadow: isDark
              ? '0 20px 40px rgba(0,0,0,0.8), 0 0 0 1px rgba(255,255,255,0.06)'
              : '0 16px 36px rgba(0,0,0,0.12), 0 2px 8px rgba(0,0,0,0.04)',
            padding: '14px 16px',
            zIndex: 99999,
            pointerEvents: 'none',
            animation: 'fadeIn 0.15s ease-out',
          }}
        >
          {/* Indicador flechita */}
          <div
            style={{
              position: 'absolute',
              left: '-6px',
              top: '20px',
              width: '12px',
              height: '12px',
              backgroundColor: isDark ? '#141417' : '#ffffff',
              borderLeft: isDark ? '1px solid rgba(255, 255, 255, 0.12)' : '1px solid #e2e8f0',
              borderBottom: isDark ? '1px solid rgba(255, 255, 255, 0.12)' : '1px solid #e2e8f0',
              transform: 'rotate(45deg)',
            }}
          />

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '8px',
                  backgroundColor: isDark ? 'rgba(59, 130, 246, 0.18)' : '#eff6ff',
                  color: '#3b82f6',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                  {previewItem.item.icon}
                </span>
              </div>
              <h4 style={{ margin: 0, fontSize: '13.5px', fontWeight: 800, color: colors.text }}>
                {previewItem.item.label}
              </h4>
            </div>

            {previewItem.sectionTitle && (
              <span
                style={{
                  fontSize: '9.5px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  padding: '2px 7px',
                  borderRadius: '6px',
                  backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#f1f5f9',
                  color: colors.textMuted,
                }}
              >
                {previewItem.sectionTitle}
              </span>
            )}
          </div>

          <p
            style={{
              margin: '0 0 10px 0',
              fontSize: '11.5px',
              lineHeight: 1.45,
              color: colors.textMuted,
            }}
          >
            {previewItem.item.descripcion || 'Accede al módulo de administración y control.'}
          </p>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '11px',
              fontWeight: 700,
              color: '#3b82f6',
              borderTop: isDark ? '1px solid rgba(255,255,255,0.06)' : '1px solid #f1f5f9',
              paddingTop: '8px',
            }}
          >
            <span>Ir a la página</span>
            <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>
              arrow_forward
            </span>
          </div>
        </div>
      )}
    </>
  );
};

