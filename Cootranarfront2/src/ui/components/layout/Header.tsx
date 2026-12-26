import { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ROUTES } from '../../../shared/constants';
import { useSidebar } from '../../context/SidebarContext';
import { useAuth } from '../../hooks/useAuth';
import { useNotifications, tiempoRelativo, type NotificacionItem } from '../../hooks/useNotifications';

const getPageHeaderInfo = (pathname: string) => {
  if (pathname.startsWith('/rutas/') && pathname.includes('/tarifas-masivas')) {
    return {
      title: 'Configuración Masiva de Tarifas',
      breadcrumbs: (
        <>
          Inicio &rsaquo; Operaciones &rsaquo; Rutas &rsaquo;{' '}
          <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Tarifas Masivas</span>
        </>
      ),
    };
  }

  if (pathname.startsWith('/rutas/') && pathname.includes('/tarifas')) {
    return {
      title: 'Tarifas de Ruta',
      breadcrumbs: (
        <>
          Inicio &rsaquo; Operaciones &rsaquo; Rutas &rsaquo;{' '}
          <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Tarifas</span>
        </>
      ),
    };
  }

  const titulosAlmacen: Record<string, string> = {
    [ROUTES.ALMACEN]: 'Almacén · Resumen',
    [ROUTES.ALMACEN_VENTA]: 'Punto de Venta',
    [ROUTES.ALMACEN_VENTAS]: 'Ventas del Almacén',
    [ROUTES.ALMACEN_PRODUCTOS]: 'Productos y Categorías',
    [ROUTES.ALMACEN_INVENTARIO]: 'Inventario y Kárdex',
    [ROUTES.ALMACEN_COMPRAS]: 'Compras y Proveedores',
    [ROUTES.ALMACEN_CONSUMO]: 'Consumo Interno de Flota',
    [ROUTES.ALMACEN_TRASLADOS]: 'Traslados entre Bodegas',
    [ROUTES.ALMACEN_CARTERA]: 'Crédito de Socios',
    [ROUTES.ALMACEN_CONFIGURACION]: 'Puntos de Almacén',
  };
  const titulosContables: Record<string, string> = {
    [ROUTES.CAJA]: 'Caja',
    [ROUTES.CONT]: 'Dashboard Financiero',
    [ROUTES.CONT_COMPROBANTES]: 'Comprobantes Contables',
    [ROUTES.CONT_LIBROS]: 'Libros Contables',
    [ROUTES.CONT_ESTADOS]: 'Estados Financieros',
    [ROUTES.CONT_CUENTAS]: 'Plan de Cuentas',
    [ROUTES.CONT_TERCEROS]: 'Terceros',
    [ROUTES.CONT_TESORERIA]: 'Tesorería, Cartera y Proveedores',
    [ROUTES.CONT_IMPUESTOS]: 'Impuestos e Informes Tributarios',
    [ROUTES.CONT_ACTIVOS]: 'Activos Fijos',
    [ROUTES.CONT_PRESUPUESTOS]: 'Presupuestos',
    [ROUTES.CONT_NOMINA]: 'Nómina',
    [ROUTES.CONT_INTEGRACIONES]: 'Integraciones Contables',
    [ROUTES.CONT_CONFIGURACION]: 'Configuración Contable',
    [ROUTES.CONT_FACTURAS]: 'Facturación Electrónica',
    [ROUTES.CONT_LIQUIDACIONES]: 'Extractos por Bus',
    [ROUTES.CONT_EXT_CARGOS]: 'Cargos al Socio',
    [ROUTES.CONT_EXT_EXPRESOS]: 'Expresos',
    [ROUTES.CONT_EXT_TRASLADOS]: 'Traslados de Recaudo',
    [ROUTES.CONT_EXT_AGENCIAS]: 'Producido por Agencia',
    [ROUTES.CONT_EXT_SOCIOS]: 'Extractos de Socios',
    [ROUTES.CONT_EXT_VEHICULOS]: 'Vehículos Propios y de Socios',
    [ROUTES.CONT_EXT_CONCEPTOS]: 'Descuentos y Cargos',
    [ROUTES.CONT_CONCILIACION]: 'Conciliación Bancaria',
    [ROUTES.CONT_CARTERA]: 'Cartera (CxC)',
    [ROUTES.CONT_CENTROS]: 'Centros de Costo',
    [ROUTES.CONT_EXOGENA]: 'Información Exógena',
    [ROUTES.CONT_APORTES]: 'Aportes Sociales',
    [ROUTES.CONT_SIN_CONTABILIZAR]: 'Documentos sin Contabilizar',
    [ROUTES.CONT_ENCOMIENDAS]: 'Encomiendas en Contabilidad',
    [ROUTES.CONT_REV_EXCEPCIONES]: 'Revisoría Fiscal · Excepciones',
    [ROUTES.CONT_REV_HALLAZGOS]: 'Revisoría Fiscal · Hallazgos',
    [ROUTES.CONT_REV_INTEGRIDAD]: 'Revisoría Fiscal · Integridad y Cierres',
  };
  const esExtracto = pathname === ROUTES.CONT_LIQUIDACIONES || pathname.startsWith('/contabilidad/extractos/');
  if (titulosContables[pathname]) {
    return {
      title: titulosContables[pathname],
      breadcrumbs: (
        <>
          Inicio &rsaquo; {pathname === ROUTES.CAJA ? 'Caja' : esExtracto ? 'Extractos de buses' : 'Contabilidad'} &rsaquo;{' '}
          <span style={{ color: '#0D3B8E', fontWeight: 600 }}>{titulosContables[pathname]}</span>
        </>
      ),
    };
  }
  const titulosPorRol: Record<string, { title: string; label: string }> = {
    [ROUTES.EMPLEADOS_ADMINISTRADORES]: { title: 'Gestión de Administradores', label: 'Administradores' },
    [ROUTES.EMPLEADOS_CONTADORES]: { title: 'Gestión de Contadores', label: 'Contadores' },
    [ROUTES.EMPLEADOS_AUXILIAR_CONTABLE]: { title: 'Gestión de Auxiliares Contables', label: 'Auxiliar Contable' },
    [ROUTES.EMPLEADOS_TESORERA]: { title: 'Gestión de Tesoreras', label: 'Tesorera' },
    [ROUTES.EMPLEADOS_TESORERIA]: { title: 'Gestión de Tesorería', label: 'Tesorería' },
    [ROUTES.EMPLEADOS_REVISOR_FISCAL]: { title: 'Gestión de Revisor Fiscal', label: 'Revisor Fiscal' },
    [ROUTES.EMPLEADOS_AUXILIAR_ADMINISTRATIVA]: { title: 'Gestión de Auxiliar Administrativa', label: 'Auxiliar Administrativa' },
    [ROUTES.EMPLEADOS_GESTION_HUMANA]: { title: 'Gestión Humana', label: 'Gestión Humana' },
    [ROUTES.EMPLEADOS_PROPIETARIOS]: { title: 'Gestión de Propietarios', label: 'Propietarios' },
    [ROUTES.EMPLEADOS_CLIENTES]: { title: 'Gestión de Clientes', label: 'Clientes' },
  };
  if (titulosPorRol[pathname]) {
    const info = titulosPorRol[pathname];
    return {
      title: info.title,
      breadcrumbs: (
        <>
          Inicio &rsaquo; Gestión Empleados &rsaquo;{' '}
          <span style={{ color: '#0D3B8E', fontWeight: 600 }}>{info.label}</span>
        </>
      ),
    };
  }
  if (pathname === ROUTES.PERMISOS_ROLES) {
    return {
      title: 'Permisos por Rol',
      breadcrumbs: (
        <>
          Inicio &rsaquo; Sistema &rsaquo;{' '}
          <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Permisos por Rol</span>
        </>
      ),
    };
  }
  if (pathname === ROUTES.GESTION_EMPLEADOS) {
    return {
      title: 'Gestión de Empleados',
      breadcrumbs: (
        <>
          Inicio &rsaquo;{' '}
          <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Gestión de Empleados</span>
        </>
      ),
    };
  }
  if (pathname === ROUTES.EMPLEADOS_ALMACEN) {
    return {
      title: 'Empleados de Almacén',
      breadcrumbs: (
        <>
          Inicio &rsaquo; Gestión Empleados &rsaquo;{' '}
          <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Empleados Almacén</span>
        </>
      ),
    };
  }
  if (titulosAlmacen[pathname]) {
    return {
      title: titulosAlmacen[pathname],
      breadcrumbs: (
        <>
          Inicio &rsaquo; Almacén &rsaquo;{' '}
          <span style={{ color: '#0D3B8E', fontWeight: 600 }}>{titulosAlmacen[pathname]}</span>
        </>
      ),
    };
  }

  switch (pathname) {
    case ROUTES.DASHBOARD:
      return {
        title: 'Dashboard General',
        breadcrumbs: (
          <>
            Inicio &rsaquo; <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Dashboard</span>
          </>
        ),
      };
    case ROUTES.REPORTE_INGRESOS:
      return {
        title: 'Reporte de Ingresos por Bus',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Análisis &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Ingresos por Bus</span>
          </>
        ),
      };
    case ROUTES.TRAZABILIDAD_PAGOS:
      return {
        title: 'Trazabilidad de Pagos',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Análisis &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Trazabilidad de Pagos</span>
          </>
        ),
      };
    case ROUTES.CONFIGURACION_MILLAS:
      return {
        title: 'Programa de Millas',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Fidelización &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Programa de Millas</span>
          </>
        ),
      };
    case ROUTES.CONTENIDO_WEB:
      return {
        title: 'Gestión de Contenido Web',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Plataforma E-commerce &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Contenido Web</span>
          </>
        ),
      };
    case ROUTES.TAQUILLA:
      return {
        title: 'Venta de Tiquetes',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Taquilla &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Venta de Tiquetes</span>
          </>
        ),
      };
    case ROUTES.GESTION_TIQUETES:
      return {
        title: 'Gestión de Tiquetes',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Taquilla &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Tiquetes por Viaje</span>
          </>
        ),
      };
    case ROUTES.TIQUETES:
      return {
        title: 'Historial de Tiquetes',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Operaciones &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Tiquetes</span>
          </>
        ),
      };
    case ROUTES.ENCOMIENDAS:
      return {
        title: 'Gestión de Encomiendas',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Encomiendas &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Encomiendas</span>
          </>
        ),
      };
    case ROUTES.DESPACHOS:
      return {
        title: 'Despachos de Encomiendas',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Encomiendas &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Despachos</span>
          </>
        ),
      };
    case ROUTES.TARIFAS_ENCOMIENDAS:
      return {
        title: 'Tarifas de Encomiendas',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Encomiendas &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Tarifas Encomiendas</span>
          </>
        ),
      };
    case ROUTES.OFICINAS_ENCOMIENDAS:
      return {
        title: 'Oficinas de Encomiendas',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Encomiendas &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Oficinas</span>
          </>
        ),
      };
    case ROUTES.EMPLEADOS_ENCOMIENDAS:
      return {
        title: 'Empleados de Encomiendas',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Gestión Empleados &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Empleados Encomiendas</span>
          </>
        ),
      };
    case ROUTES.CIUDADES:
      return {
        title: 'Gestión de Ciudades',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Gestión Base &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Ciudades</span>
          </>
        ),
      };
    case ROUTES.AGENCIAS:
      return {
        title: 'Gestión de Agencias',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Gestión Base &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Agencias</span>
          </>
        ),
      };
    case ROUTES.OFICINAS:
      return {
        title: 'Gestión de Oficinas',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Gestión Base &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Oficinas</span>
          </>
        ),
      };
    case ROUTES.TIPOS_BUS:
      return {
        title: 'Gestión de Tipos de Bus',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Operaciones &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Tipos de Bus</span>
          </>
        ),
      };
    case ROUTES.TIPOS_SERVICIO:
      return {
        title: 'Gestión de Tipos de Servicio',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Operaciones &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Tipos de Servicio</span>
          </>
        ),
      };
    case ROUTES.VEHICULOS:
      return {
        title: 'Gestión de Vehículos',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Operaciones &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Vehículos</span>
          </>
        ),
      };
    case ROUTES.RUTAS:
      return {
        title: 'Gestión de Rutas',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Operaciones &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Rutas</span>
          </>
        ),
      };
    case ROUTES.TARIFAS_RUTA:
      return {
        title: 'Tarifas de Ruta',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Operaciones &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Tarifas</span>
          </>
        ),
      };
    case ROUTES.BUSES_SEMILLA:
      return {
        title: 'Buses Semilla',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Operaciones &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Buses Semilla</span>
          </>
        ),
      };
    case ROUTES.VIAJES:
      return {
        title: 'Gestión de Viajes',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Operaciones &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Viajes</span>
          </>
        ),
      };
    case ROUTES.CONDUCTORES:
      return {
        title: 'Gestión de Conductores',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Gestión Empleados &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Conductores</span>
          </>
        ),
      };
    case ROUTES.ASEGURADORAS:
      return {
        title: 'Gestión de Aseguradoras',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Recursos y Legal &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Aseguradoras</span>
          </>
        ),
      };
    case ROUTES.POLIZAS:
      return {
        title: 'Gestión de Pólizas',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Recursos y Legal &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Pólizas</span>
          </>
        ),
      };
    case ROUTES.USUARIOS:
      return {
        title: 'Usuarios y Roles',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Gestión Empleados &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Usuarios y Roles</span>
          </>
        ),
      };
    case ROUTES.TAQUILLEROS:
      return {
        title: 'Gestión de Taquilleros',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Gestión Empleados &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Taquilleros</span>
          </>
        ),
      };
    case ROUTES.DEPARTAMENTOS:
      return {
        title: 'Departamentos',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Gestión Base &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Departamentos</span>
          </>
        ),
      };
    case ROUTES.PERFIL:
      return {
        title: 'Gestión de Perfil',
        breadcrumbs: (
          <>
            Inicio &rsaquo; Configuración &rsaquo;{' '}
            <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Mi Perfil</span>
          </>
        ),
      };
    default:
      return {
        title: 'Dashboard General',
        breadcrumbs: (
          <>
            Inicio &rsaquo; <span style={{ color: '#0D3B8E', fontWeight: 600 }}>Dashboard</span>
          </>
        ),
      };
  }
};

export const Header = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { title, breadcrumbs } = getPageHeaderInfo(location.pathname);
  const { theme, isMobile, toggleMobile } = useSidebar();
  const isDark = theme === 'dark';

  // Notificaciones reales en tiempo real (antes era una lista fija de ejemplo)
  // Al hacer clic en un aviso de escritorio se marca leída y se abre el detalle de esa notificación
  const [notificacionSeleccionada, setNotificacionSeleccionada] = useState<NotificacionItem | null>(null);
  const { notificaciones, noLeidasCount, estado: estadoNotificaciones, marcarLeida, marcarTodasLeidas, activarAvisosEscritorio, sonidoActivo, toggleSonido } = useNotifications({
    alAbrir: (n) => {
      marcarLeida(n.id);
      setMenuNotificacionesAbierto(false);
      setNotificacionSeleccionada({ ...n, leido: true });
    },
  });
  const [menuNotificacionesAbierto, setMenuNotificacionesAbierto] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  const homeRoute =
    user?.nombrerol === 'TAQUILLERO'
      ? ROUTES.TAQUILLA
      : user?.nombrerol === 'EMPLEADO_ENCOMIENDAS'
      ? ROUTES.ENCOMIENDAS
      : user?.nombrerol === 'ALMACENISTA'
      ? ROUTES.ALMACEN
      : user?.nombrerol === 'CONTADOR'
      ? ROUTES.CONT
      : ROUTES.DASHBOARD;

  const isAtHome = location.pathname === homeRoute;

  // Registrar historial interno de navegación en la sesión activa
  useEffect(() => {
    try {
      const stored = sessionStorage.getItem('cootranar_history_stack');
      const stack: string[] = stored ? JSON.parse(stored) : [];
      if (stack[stack.length - 1] !== location.pathname && location.pathname !== ROUTES.LOGIN) {
        stack.push(location.pathname);
        if (stack.length > 50) stack.shift();
        sessionStorage.setItem('cootranar_history_stack', JSON.stringify(stack));
      }
    } catch {
      // Ignorar errores de storage
    }
  }, [location.pathname]);

  const handleGoBack = () => {
    if (isAtHome) {
      return;
    }

    try {
      const stored = sessionStorage.getItem('cootranar_history_stack');
      const stack: string[] = stored ? JSON.parse(stored) : [];
      
      // Eliminar ruta actual
      if (stack[stack.length - 1] === location.pathname) {
        stack.pop();
      }
      
      const prevPath = stack.pop();
      sessionStorage.setItem('cootranar_history_stack', JSON.stringify(stack));

      if (prevPath && prevPath !== ROUTES.LOGIN && prevPath !== location.pathname) {
        navigate(prevPath);
      } else {
        navigate(homeRoute);
      }
    } catch {
      navigate(homeRoute);
    }
  };

  const noLeidas = noLeidasCount;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setMenuNotificacionesAbierto(false);
      }
    };
    if (menuNotificacionesAbierto) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [menuNotificacionesAbierto]);

  const handleMarcarTodoLeido = () => {
    marcarTodasLeidas();
  };

  /** Abrir una notificación: se marca leída y se muestra el detalle completo de esa notificación */
  const handleAbrirNotificacion = (item: NotificacionItem) => {
    marcarLeida(item.id);
    setMenuNotificacionesAbierto(false);
    setNotificacionSeleccionada({ ...item, leido: true });
  };

  return (
    <header
      style={{
        background: 'transparent',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: isMobile ? '14px 12px 4px 12px' : '24px 32px 4px 32px',
        flexShrink: 0,
        gap: isMobile ? '8px' : '12px',
        position: 'relative',
        width: '100%',
        boxSizing: 'border-box',
      }}
    >
      {/* ── Left: Back Button + Menu Button (Mobile) + Title and Breadcrumbs ─────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '8px' : '12px', flex: '1 1 auto', minWidth: 0 }}>
        {/* Botón Universal Ir Atrás */}
        <button
          onClick={handleGoBack}
          disabled={isAtHome}
          title={isAtHome ? 'Página principal' : 'Regresar a la página anterior'}
          style={{
            width: isMobile ? '34px' : '38px',
            height: isMobile ? '34px' : '38px',
            borderRadius: isMobile ? '10px' : '12px',
            backgroundColor: isDark ? '#18181b' : '#ffffff',
            border: isDark ? '1px solid rgba(255, 255, 255, 0.1)' : '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: isAtHome ? (isDark ? '#52525b' : '#cbd5e1') : (isDark ? '#cbd5e1' : '#475569'),
            cursor: isAtHome ? 'default' : 'pointer',
            opacity: isAtHome ? 0.45 : 1,
            boxShadow: isDark ? '0 2px 8px rgba(0,0,0,0.3)' : '0 2px 6px rgba(0,0,0,0.04)',
            transition: 'all 0.18s ease',
            flexShrink: 0,
          }}
          onMouseEnter={(e) => {
            if (!isAtHome) {
              e.currentTarget.style.backgroundColor = isDark ? '#27272a' : '#eff6ff';
              e.currentTarget.style.borderColor = isDark ? '#3b82f6' : '#bfdbfe';
              e.currentTarget.style.color = '#0D3B8E';
              e.currentTarget.style.transform = 'translateX(-2px)';
            }
          }}
          onMouseLeave={(e) => {
            if (!isAtHome) {
              e.currentTarget.style.backgroundColor = isDark ? '#18181b' : '#ffffff';
              e.currentTarget.style.borderColor = isDark ? 'rgba(255, 255, 255, 0.1)' : '#e2e8f0';
              e.currentTarget.style.color = isDark ? '#cbd5e1' : '#475569';
              e.currentTarget.style.transform = 'none';
            }
          }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: isMobile ? '19px' : '21px', fontWeight: 600 }}>
            arrow_back
          </span>
        </button>

        {isMobile && (
          <button
            onClick={toggleMobile}
            title="Abrir menú"
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '10px',
              backgroundColor: isDark ? '#18181b' : '#ffffff',
              border: isDark ? '1px solid rgba(255,255,255,0.1)' : '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: isDark ? '#f8fafc' : '#0f172a',
              cursor: 'pointer',
              boxShadow: '0 2px 6px rgba(0,0,0,0.05)',
              flexShrink: 0,
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>
              menu
            </span>
          </button>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0, flex: 1, overflow: 'hidden' }}>
          <h1
            style={{
              fontSize: isMobile ? 'clamp(14px, 4vw, 18px)' : '22px',
              fontWeight: 800,
              color: isDark ? '#f8fafc' : '#0f172a',
              margin: 0,
              lineHeight: 1.2,
              letterSpacing: '-0.02em',
              fontFamily: "'Plus Jakarta Sans', sans-serif",
              transition: 'color 0.2s ease',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
            title={title}
          >
            {title}
          </h1>
          {!isMobile && (
            <p
              style={{
                fontSize: '12.5px',
                color: isDark ? '#94a3b8' : '#64748b',
                margin: 0,
                fontWeight: 500,
                transition: 'color 0.2s ease',
              }}
            >
              {breadcrumbs}
            </p>
          )}
        </div>
      </div>

      {/* ── Right: Actions ───────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '6px' : '10px', position: 'relative', flexShrink: 0 }}>
        
        {/* Contenedor Botón y Menú de Notificaciones */}
        <div ref={notifRef} style={{ position: 'relative' }}>
          <button
            onClick={() => {
              setMenuNotificacionesAbierto((v) => !v);
              // El navegador solo permite pedir el permiso desde un clic del usuario
              activarAvisosEscritorio();
            }}
            title="Ver notificaciones del sistema"
            style={{
              width: isMobile ? '34px' : '38px',
              height: isMobile ? '34px' : '38px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: isMobile ? '10px' : '12px',
              border: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid rgba(0, 0, 0, 0.06)',
              background: menuNotificacionesAbierto ? (isDark ? '#27272a' : '#f1f5f9') : (isDark ? '#18181b' : 'white'),
              cursor: 'pointer',
              color: isDark ? '#cbd5e1' : '#64748b',
              position: 'relative',
              boxShadow: isDark ? '0 2px 8px rgba(0,0,0,0.4)' : '0 2px 6px rgba(0,0,0,0.03)',
              transition: 'all 0.15s ease',
              flexShrink: 0,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = isDark ? '#27272a' : '#ffffff';
              e.currentTarget.style.boxShadow = isDark ? '0 4px 12px rgba(0,0,0,0.6)' : '0 4px 12px rgba(0,0,0,0.08)';
              e.currentTarget.style.color = isDark ? '#ffffff' : '#0f172a';
            }}
            onMouseLeave={(e) => {
              if (!menuNotificacionesAbierto) {
                e.currentTarget.style.background = isDark ? '#18181b' : 'white';
              }
              e.currentTarget.style.boxShadow = isDark ? '0 2px 8px rgba(0,0,0,0.4)' : '0 2px 6px rgba(0,0,0,0.03)';
              e.currentTarget.style.color = isDark ? '#cbd5e1' : '#64748b';
            }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>
              notifications
            </span>
            {noLeidas > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: '8px',
                  right: '8px',
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  background: '#ef4444',
                  boxShadow: isDark ? '0 0 0 2px #18181b' : '0 0 0 2px white',
                }}
              />
            )}
          </button>

          {/* Menú Desplegable / Modal de Notificaciones */}
          {menuNotificacionesAbierto && (
            <>
              {/* Backdrop para móviles */}
              {isMobile && (
                <div
                  onClick={() => setMenuNotificacionesAbierto(false)}
                  style={{
                    position: 'fixed',
                    inset: 0,
                    backgroundColor: 'rgba(0, 0, 0, 0.45)',
                    backdropFilter: 'blur(2px)',
                    zIndex: 140,
                  }}
                />
              )}

              <div
                style={{
                  position: isMobile ? 'fixed' : 'absolute',
                  top: isMobile ? '56px' : '46px',
                  left: isMobile ? '12px' : 'auto',
                  right: isMobile ? '12px' : 0,
                  margin: isMobile ? '0 auto' : undefined,
                  width: isMobile ? 'auto' : '340px',
                  maxWidth: isMobile ? '400px' : '340px',
                  backgroundColor: isDark ? '#18181b' : '#ffffff',
                  border: isDark ? '1px solid rgba(255,255,255,0.1)' : '1px solid #e2e8f0',
                  borderRadius: '16px',
                  boxShadow: isDark ? '0 12px 36px rgba(0,0,0,0.7)' : '0 12px 32px rgba(0,0,0,0.12)',
                  zIndex: 150,
                  overflow: 'hidden',
                  animation: 'fadeIn 0.15s ease-out',
                }}
              >
                {/* Encabezado del Dropdown */}
                <div
                  style={{
                    padding: '14px 16px',
                    borderBottom: isDark ? '1px solid rgba(255,255,255,0.07)' : '1px solid #f1f5f9',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '14px', fontWeight: 800, color: isDark ? '#ffffff' : '#0f172a' }}>
                      Notificaciones
                    </span>
                    <span
                      title={estadoNotificaciones === 'conectado' ? 'En vivo' : estadoNotificaciones === 'conectando' ? 'Conectando...' : 'Sin conexión en tiempo real (reintentando)'}
                      style={{
                        width: '8px', height: '8px', borderRadius: '50%',
                        backgroundColor: estadoNotificaciones === 'conectado' ? '#22c55e' : estadoNotificaciones === 'conectando' ? '#f59e0b' : '#94a3b8',
                      }}
                    />
                    {noLeidas > 0 && (
                      <span
                        style={{
                          padding: '2px 7px',
                          borderRadius: '10px',
                          backgroundColor: '#ef4444',
                          color: 'white',
                          fontSize: '10.5px',
                          fontWeight: 800,
                        }}
                      >
                        {noLeidas} nuevas
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <button
                      type="button"
                      onClick={toggleSonido}
                      title={sonidoActivo ? 'Silenciar sonido de notificaciones' : 'Activar sonido de notificaciones'}
                      aria-label={sonidoActivo ? 'Silenciar sonido' : 'Activar sonido'}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: sonidoActivo ? (isDark ? '#60a5fa' : '#0D3B8E') : (isDark ? '#71717a' : '#94a3b8'),
                        cursor: 'pointer',
                        padding: '2px',
                        display: 'inline-flex',
                        alignItems: 'center',
                      }}
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                        {sonidoActivo ? 'volume_up' : 'volume_off'}
                      </span>
                    </button>
                    {noLeidas > 0 && (
                      <button
                        onClick={handleMarcarTodoLeido}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: isDark ? '#60a5fa' : '#2563eb',
                          fontSize: '11.5px',
                          fontWeight: 600,
                          cursor: 'pointer',
                          padding: 0,
                        }}
                      >
                        Marcar todo leído
                      </button>
                    )}
                    {isMobile && (
                      <button
                        onClick={() => setMenuNotificacionesAbierto(false)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: isDark ? '#a1a1aa' : '#94a3b8',
                          cursor: 'pointer',
                          padding: 0,
                          display: 'flex',
                          alignItems: 'center',
                        }}
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>close</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Lista de Notificaciones */}
                <div style={{ maxHeight: '320px', overflowY: 'auto' }}>
                  {notificaciones.length === 0 ? (
                    <div style={{ padding: '32px 16px', textAlign: 'center', color: isDark ? '#64748b' : '#94a3b8' }}>
                      <span className="material-symbols-outlined" style={{ fontSize: '28px', display: 'block', marginBottom: '6px' }}>
                        notifications_off
                      </span>
                      <span style={{ fontSize: '13px' }}>No hay notificaciones</span>
                    </div>
                  ) : (
                    notificaciones.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => handleAbrirNotificacion(item)}
                        style={{
                          padding: '12px 16px',
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '12px',
                          borderBottom: isDark ? '1px solid rgba(255,255,255,0.04)' : '1px solid #f8fafc',
                          backgroundColor: item.leido
                            ? 'transparent'
                            : (isDark ? 'rgba(59, 130, 246, 0.08)' : '#f0f7ff'),
                          cursor: 'pointer',
                          transition: 'background 0.15s',
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = isDark ? '#27272a' : '#f8fafc')}
                        onMouseLeave={(e) =>
                          (e.currentTarget.style.backgroundColor = item.leido
                            ? 'transparent'
                            : (isDark ? 'rgba(59, 130, 246, 0.08)' : '#f0f7ff'))
                        }
                      >
                        <div
                          style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '10px',
                            backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#e2e8f0',
                            color: item.color,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            marginTop: '2px',
                          }}
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                            {item.icono}
                          </span>
                        </div>

                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p
                            style={{
                              margin: 0,
                              fontSize: '13px',
                              fontWeight: item.leido ? 600 : 800,
                              color: isDark ? '#ffffff' : '#0f172a',
                              lineHeight: 1.2,
                            }}
                          >
                            {item.titulo}
                          </p>
                          <p
                            style={{
                              margin: '3px 0 0 0',
                              fontSize: '11.5px',
                              color: isDark ? '#94a3b8' : '#64748b',
                              lineHeight: 1.3,
                            }}
                          >
                            {item.descripcion}
                          </p>
                          <span
                            style={{
                              display: 'block',
                              marginTop: '4px',
                              fontSize: '10.5px',
                              color: isDark ? '#64748b' : '#94a3b8',
                              fontWeight: 500,
                            }}
                          >
                            {tiempoRelativo(item.fecha)}
                            {item.prioridad === 'ALTA' && (
                              <span style={{ marginLeft: '6px', color: '#dc2626', fontWeight: 800 }}>· Urgente</span>
                            )}
                          </span>
                        </div>

                        {!item.leido && (
                          <span
                            style={{
                              width: '6px',
                              height: '6px',
                              borderRadius: '50%',
                              backgroundColor: '#3b82f6',
                              flexShrink: 0,
                              marginTop: '6px',
                            }}
                          />
                        )}
                      </div>
                    ))
                  )}
                </div>

                {/* Pie del Dropdown */}
                <div
                  style={{
                    padding: '10px 16px',
                    borderTop: isDark ? '1px solid rgba(255,255,255,0.07)' : '1px solid #f1f5f9',
                    backgroundColor: isDark ? '#141417' : '#f8fafc',
                    textAlign: 'center',
                  }}
                >
                  <button
                    onClick={() => {
                      setMenuNotificacionesAbierto(false);
                      navigate(ROUTES.PERFIL);
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: isDark ? '#94a3b8' : '#64748b',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Gestionar preferencias en Perfil
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Botón de Configuración (Settings) */}
        <button
          onClick={() => navigate(ROUTES.PERFIL)}
          title="Ir a Configuración y Perfil"
          style={{
            width: isMobile ? '34px' : '38px',
            height: isMobile ? '34px' : '38px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: isMobile ? '10px' : '12px',
            border: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid rgba(0, 0, 0, 0.06)',
            background: isDark ? '#18181b' : 'white',
            cursor: 'pointer',
            color: isDark ? '#cbd5e1' : '#64748b',
            boxShadow: isDark ? '0 2px 8px rgba(0,0,0,0.4)' : '0 2px 6px rgba(0,0,0,0.03)',
            transition: 'all 0.15s ease',
            flexShrink: 0,
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = isDark ? '#27272a' : '#ffffff';
            e.currentTarget.style.boxShadow = isDark ? '0 4px 12px rgba(0,0,0,0.6)' : '0 4px 12px rgba(0,0,0,0.08)';
            e.currentTarget.style.color = isDark ? '#ffffff' : '#0f172a';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = isDark ? '#18181b' : 'white';
            e.currentTarget.style.boxShadow = isDark ? '0 2px 8px rgba(0,0,0,0.4)' : '0 2px 6px rgba(0,0,0,0.03)';
            e.currentTarget.style.color = isDark ? '#cbd5e1' : '#64748b';
          }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: isMobile ? '18px' : '20px' }}>
            settings
          </span>
        </button>

        {/* Avatar rápido en cabecera para móvil */}
        {isMobile && (
          <button
            onClick={() => navigate(ROUTES.PERFIL)}
            title="Mi Perfil"
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '50%',
              backgroundColor: '#3b82f6',
              color: 'white',
              border: isDark ? '1px solid rgba(255, 255, 255, 0.15)' : '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
              overflow: 'hidden',
              flexShrink: 0,
              boxShadow: '0 2px 6px rgba(0,0,0,0.1)',
            }}
          >
            {user?.fotoperfil ? (
              <img
                src={user.fotoperfil}
                alt={user.nombre || 'Avatar'}
                style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }}
              />
            ) : (
              user?.nombre ? user.nombre.charAt(0).toUpperCase() : 'U'
            )}
          </button>
        )}
      </div>

      {/* Modal de detalle de la notificación seleccionada */}
      {notificacionSeleccionada && (
        <div
          onClick={() => setNotificacionSeleccionada(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 9999,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '500px',
              borderRadius: '18px',
              backgroundColor: isDark ? '#18181b' : '#ffffff',
              border: isDark ? '1px solid rgba(255,255,255,0.1)' : '1px solid #e2e8f0',
              boxShadow: '0 24px 48px -12px rgba(0,0,0,0.35)',
              overflow: 'hidden',
            }}
          >
            {/* Cabecera del detalle */}
            <div
              style={{
                padding: '18px 20px',
                borderBottom: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid #f1f5f9',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '12px',
              }}
            >
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '12px',
                  backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : '#f1f5f9',
                  color: notificacionSeleccionada.color || '#0D3B8E',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '22px' }}>
                  {notificacionSeleccionada.icono || 'notifications'}
                </span>
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: '4px' }}>
                  <span
                    style={{
                      fontSize: '10.5px',
                      fontWeight: 800,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      padding: '2px 8px',
                      borderRadius: '999px',
                      backgroundColor: isDark ? 'rgba(59,130,246,0.18)' : '#eff6ff',
                      color: isDark ? '#93c5fd' : '#0D3B8E',
                    }}
                  >
                    {notificacionSeleccionada.modulo}
                  </span>
                  {notificacionSeleccionada.prioridad === 'ALTA' && (
                    <span
                      style={{
                        fontSize: '10.5px',
                        fontWeight: 800,
                        padding: '2px 8px',
                        borderRadius: '999px',
                        backgroundColor: '#fef2f2',
                        color: '#dc2626',
                      }}
                    >
                      Urgente
                    </span>
                  )}
                  <span style={{ fontSize: '11px', color: isDark ? '#94a3b8' : '#64748b' }}>
                    #{notificacionSeleccionada.id}
                  </span>
                </div>
                <h3
                  style={{
                    margin: 0,
                    fontSize: '16px',
                    fontWeight: 800,
                    color: isDark ? '#ffffff' : '#0f172a',
                    lineHeight: 1.35,
                  }}
                >
                  {notificacionSeleccionada.titulo}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setNotificacionSeleccionada(null)}
                aria-label="Cerrar detalle"
                style={{
                  background: 'none',
                  border: 'none',
                  color: isDark ? '#94a3b8' : '#64748b',
                  cursor: 'pointer',
                  padding: '2px',
                  display: 'flex',
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>close</span>
              </button>
            </div>

            {/* Cuerpo completo */}
            <div style={{ padding: '18px 20px', display: 'grid', gap: '14px' }}>
              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: '12px',
                  backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#f8fafc',
                  border: isDark ? '1px solid rgba(255,255,255,0.06)' : '1px solid #e2e8f0',
                  fontSize: '13.5px',
                  lineHeight: 1.55,
                  color: isDark ? '#e2e8f0' : '#334155',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}
              >
                {notificacionSeleccionada.descripcion || 'Sin descripción adicional.'}
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '8px',
                  fontSize: '12px',
                  color: isDark ? '#94a3b8' : '#64748b',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>schedule</span>
                  {new Date(notificacionSeleccionada.fecha).toLocaleString('es-CO', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}{' '}
                  ({tiempoRelativo(notificacionSeleccionada.fecha)})
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#16a34a', fontWeight: 700 }}>
                  <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>done_all</span>
                  Leída
                </span>
              </div>
            </div>

            {/* Acciones */}
            <div
              style={{
                padding: '14px 20px',
                borderTop: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid #f1f5f9',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                flexWrap: 'wrap',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setNotificacionSeleccionada(null);
                  setMenuNotificacionesAbierto(true);
                }}
                style={{
                  padding: '8px 14px',
                  borderRadius: '10px',
                  border: isDark ? '1px solid rgba(255,255,255,0.12)' : '1px solid #cbd5e1',
                  background: 'transparent',
                  color: isDark ? '#e2e8f0' : '#334155',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>arrow_back</span>
                Volver a la lista
              </button>

              <div style={{ display: 'flex', gap: '8px' }}>
                {notificacionSeleccionada.ruta && (
                  <button
                    type="button"
                    onClick={() => {
                      const destino = notificacionSeleccionada.ruta!;
                      setNotificacionSeleccionada(null);
                      navigate(destino, { state: { notificacion: notificacionSeleccionada } });
                    }}
                    style={{
                      padding: '8px 16px',
                      borderRadius: '10px',
                      border: 'none',
                      backgroundColor: '#0D3B8E',
                      color: '#ffffff',
                      fontSize: '12.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    <span>Ir al módulo</span>
                    <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>open_in_new</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNotificacionSeleccionada(null)}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '10px',
                    border: 'none',
                    backgroundColor: isDark ? '#27272a' : '#f1f5f9',
                    color: isDark ? '#e2e8f0' : '#0f172a',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
