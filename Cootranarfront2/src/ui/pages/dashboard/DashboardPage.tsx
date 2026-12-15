import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import {
  useResumenDashboard,
  useEcommerceAnalytics,
  useIngresosPorVehiculo,
} from '../../hooks/useReportes';
import { DashboardSkeleton } from '../../components/dashboard/DashboardSkeleton';
import { DashboardEcommerceView } from '../../components/dashboard/DashboardEcommerceView';
import { FiltrosReporte } from '../../components/reportes/FiltrosReporte';
import {
  formatPeso,
  formatNumero,
  rangoMesActual,
  exportarExcel,
  formatFecha,
} from '../../../shared/utils/reporteFormat';
import type { ColumnaExport } from '../../../shared/utils/reporteFormat';
import type { IngresoOficina, IngresoVehiculo } from '../../../application/dto/ReporteDTO';
import { ROUTES } from '../../../shared/constants';
import type { FiltrosReporte as Filtros } from '../../../application/dto/ReporteDTO';
import { getAuthUser } from '../../../shared/utils/authUtils';
import { DashboardPorRolView } from '../../components/dashboard/DashboardPorRolView';
import { usePermisos } from '../../context/PermisosContext';
import { useSidebar } from '../../context/SidebarContext';
import { BusCootranarAnimado } from '../../components/dashboard/BusCootranarAnimado';
import type { ParteBus } from '../../components/dashboard/BusCootranarAnimado';
import { ContadorAnimado } from '../../components/dashboard/ContadorAnimado';
import busCootranarSide from '../../../assets/bus-cootranar-side.png';

const BLUE = '#0D3B8E';
const VIOLET = '#6d28d9';

const abreviar = (valor: number): string => {
  if (valor >= 1_000_000) return `${(valor / 1_000_000).toFixed(valor >= 10_000_000 ? 0 : 1)}M`;
  if (valor >= 1_000) return `${Math.round(valor / 1_000)}K`;
  return String(Math.round(valor));
};

export const DashboardPage = () => {
  const user = getAuthUser();
  const { rolActivoVista } = usePermisos();
  const rol = String(rolActivoVista || user?.nombrerol || 'ADMINISTRADOR').toUpperCase();

  if (rol !== 'ADMINISTRADOR') {
    const nombre = [user?.nombre, user?.apellido].filter(Boolean).join(' ').trim();
    return <DashboardPorRolView rol={rol} nombreUsuario={nombre || undefined} />;
  }

  return <DashboardAdminContent />;
};

const DashboardAdminContent = () => {
  const user = getAuthUser();
  const { theme, isMobile } = useSidebar();
  const isDark = theme === 'dark';

  const [tabActiva, setTabActiva] = useState<'CONSOLIDADO' | 'ECOMMERCE'>('CONSOLIDADO');
  const [filtros, setFiltros] = useState<Filtros>({ ...rangoMesActual() });
  const [busSeleccionadoId, setBusSeleccionadoId] = useState<number | null>(null);
  const [zoomBus, setZoomBus] = useState<number>(1);
  const [replayBus, setReplayBus] = useState<number>(0);
  const [parteResaltada, setParteResaltada] = useState<ParteBus | null>(null);
  // Sube cada vez que el bus termina de frenar: re-dispara tarjetas escalonadas y contadores
  const [tarjetasVersion, setTarjetasVersion] = useState<number>(0);
  const handleBusEstacionado = useCallback(() => setTarjetasVersion((v) => v + 1), []);
  const [mostrarFiltros, setMostrarFiltros] = useState<boolean>(false);
  const [diaHover, setDiaHover] = useState<string | null>(null);

  const { totales, ingresosDiarios, ingresosPorOficina, isLoading, isFetching, error } =
    useResumenDashboard(filtros);

  const { vehiculos: vehiculosTop, isLoading: isLoadingVehiculos } = useIngresosPorVehiculo({
    ...filtros,
    limit: 8,
  });

  const {
    analytics: ecommerceData,
    isLoading: isLoadingEcommerce,
    isFetching: isFetchingEcommerce,
    error: errorEcommerce,
  } = useEcommerceAnalytics(filtros);

  const busActivo: IngresoVehiculo | null = useMemo(
    () => vehiculosTop.find((v) => v.idvehiculo === busSeleccionadoId) ?? null,
    [vehiculosTop, busSeleccionadoId]
  );

  const handleExportarOficinas = () => {
    const columnas: ColumnaExport<IngresoOficina>[] = [
      { key: 'nombreagencia', label: 'Agencia' },
      { key: 'nombreciudad', label: 'Ciudad' },
      { key: 'codigooficina', label: 'Oficina' },
      { key: 'tiquetesvendidos', label: 'Tiquetes Vendidos', numero: true },
      { key: 'totalingresos', label: 'Total Recaudado', moneda: true },
    ];

    exportarExcel(
      `ventas-por-oficina-${filtros.fechaDesde || 'inicio'}-a-${filtros.fechaHasta || 'hoy'}`,
      columnas,
      ingresosPorOficina,
      {
        nombreHoja: 'Ventas por oficina',
        hojasExtra: [
          {
            nombre: 'Resumen',
            filas: [
              ['Reporte', 'Ventas de tiquetes por oficina'],
              ['Periodo', `${formatFecha(filtros.fechaDesde)} a ${formatFecha(filtros.fechaHasta)}`],
              ['Canal de venta', filtros.origen || 'Todos'],
              ['Incluye sin facturar', filtros.incluirPendientes ? 'Sí' : 'No'],
              [],
              ['Oficinas con ventas', totales?.totaloficinas ?? 0],
              ['Tiquetes vendidos', totales?.tiquetesvendidos ?? 0],
              ['Total recaudado', totales?.totalingresos ?? 0],
              [],
              ['Generado', new Date().toLocaleString('es-CO')],
            ],
          },
        ],
      }
    );
  };

  const cargandoActual = tabActiva === 'CONSOLIDADO' ? isLoading : isLoadingEcommerce;
  const fetchingActual = tabActiva === 'CONSOLIDADO' ? isFetching : isFetchingEcommerce;
  const errorActual = tabActiva === 'CONSOLIDADO' ? error : errorEcommerce;

  // Paleta moderna tipo studio (claro y oscuro)
  const ui = isDark
    ? {
        surface: '#111115',
        surfaceSoft: '#18181f',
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
        surfaceSoft: '#f8fafc',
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

  const maxDia = ingresosDiarios.reduce((m, d) => Math.max(m, d.totalingresos), 0);
  const techoDia = maxDia > 0 ? maxDia * 1.12 : 1;
  const diaPico = ingresosDiarios.reduce<typeof ingresosDiarios[number] | null>(
    (best, d) => (!best || d.totalingresos > best.totalingresos ? d : best),
    null
  );

  // Celdas informativas superpuestas al bus (datos reales del bus seleccionado o consolidado)
  type SlotBus = {
    titulo: string;
    valor: string;
    sub: string | undefined;
    destacado?: boolean;
    /** Valor numérico para el contador animado (si aplica). */
    num?: number;
    fmt?: (n: number) => string;
    /** Parte del bus que se resalta al pasar el mouse por la tarjeta. */
    parte: ParteBus;
  };
  const slotsBus: SlotBus[] = busActivo
    ? [
        { titulo: 'Móvil', valor: busActivo.numeromovil || '—', sub: busActivo.placa, destacado: true, parte: 'faros' },
        { titulo: 'Recaudo', valor: formatPeso(busActivo.totalingresos), sub: 'COP periodo', num: busActivo.totalingresos, fmt: formatPeso, parte: 'brillo' },
        { titulo: 'Tiquetes', valor: formatNumero(busActivo.tiquetesvendidos), sub: `Prom. ${formatPeso(busActivo.promediotiquete)}`, num: busActivo.tiquetesvendidos, fmt: formatNumero, parte: 'brillo' },
        { titulo: 'Viajes', valor: formatNumero(busActivo.totalviajes), sub: busActivo.nombretiposervicio || 'Operación', num: busActivo.totalviajes, fmt: formatNumero, parte: 'ruedas' },
        { titulo: 'Capacidad', valor: busActivo.capacidad ? `${busActivo.capacidad} sillas` : '—', sub: busActivo.nombretipobus || 'Flota', parte: 'silueta' },
        { titulo: 'Propietario', valor: busActivo.nombrepropietario ? busActivo.nombrepropietario.split(' ').slice(0, 2).join(' ') : 'Cootranar', sub: 'Vinculado', parte: 'silueta' },
      ]
    : [
        { titulo: 'Recaudo Total', valor: formatPeso(totales?.totalingresos), sub: 'Periodo activo', destacado: true, num: totales?.totalingresos, fmt: formatPeso, parte: 'brillo' },
        { titulo: 'Tiquetes', valor: formatNumero(totales?.tiquetesvendidos), sub: 'Emitidos', num: totales?.tiquetesvendidos, fmt: formatNumero, parte: 'brillo' },
        { titulo: 'Ticket Prom.', valor: formatPeso(totales?.promediotiquete), sub: 'Por pasajero', num: totales?.promediotiquete, fmt: formatPeso, parte: 'brillo' },
        { titulo: 'Buses Activos', valor: formatNumero(totales?.totalvehiculos), sub: 'Con recaudo', num: totales?.totalvehiculos, fmt: formatNumero, parte: 'faros' },
        { titulo: 'Viajes', valor: formatNumero(totales?.totalviajes), sub: 'Despachados', num: totales?.totalviajes, fmt: formatNumero, parte: 'ruedas' },
        { titulo: 'Oficinas', valor: formatNumero(totales?.totaloficinas), sub: 'Puntos venta', num: totales?.totaloficinas, fmt: formatNumero, parte: 'silueta' },
      ];

  const thStyle = (align: 'left' | 'center' | 'right'): React.CSSProperties => ({
    padding: '11px 16px',
    fontSize: '10px',
    fontWeight: 700,
    color: ui.textMuted,
    textTransform: 'uppercase',
    letterSpacing: '0.07em',
    textAlign: align,
    borderBottom: `1px solid ${ui.border}`,
    whiteSpace: 'nowrap',
  });

  return (
    <Layout isLoading={cargandoActual}>
      {cargandoActual ? (
        <DashboardSkeleton loading={true} />
      ) : errorActual ? (
        <div
          style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '16px',
            padding: '20px 24px',
            color: '#dc2626',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div>
            <p style={{ margin: 0, fontSize: '13px', fontWeight: 600 }}>
              No se pudo cargar la información:{' '}
              {(errorActual as any)?.response?.data?.message || (errorActual as Error).message}
            </p>
            <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#991b1b' }}>
              {(errorActual as any)?.response?.status === 401
                ? 'Tu sesión ha vencido o el token no es válido. Por favor vuelve a iniciar sesión.'
                : 'Verifica tu conexión o intenta nuevamente.'}
            </p>
          </div>
          {(errorActual as any)?.response?.status === 401 && (
            <button
              onClick={() => {
                localStorage.removeItem('authToken');
                localStorage.removeItem('usuario');
                window.location.href = '/login';
              }}
              style={{
                background: '#dc2626',
                color: '#fff',
                border: 'none',
                padding: '8px 16px',
                borderRadius: '999px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Iniciar Sesión
            </button>
          )}
        </div>
      ) : (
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
                    fontSize: isMobile ? '22px' : '26px',
                    fontWeight: 800,
                    color: ui.text,
                    margin: 0,
                    letterSpacing: '-0.025em',
                  }}
                >
                  Gestión de Flota y Recaudo
                </h2>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    padding: '4px 10px',
                    borderRadius: '999px',
                    background: isDark ? 'rgba(132, 204, 22, 0.16)' : '#ecfccb',
                    color: isDark ? '#bef264' : '#3f6212',
                  }}
                >
                  {formatFecha(filtros.fechaDesde)} – {formatFecha(filtros.fechaHasta)}
                </span>
              </div>
              <p style={{ fontSize: '12.5px', color: ui.textMuted, margin: '4px 0 0' }}>
                Monitoreo operativo en vivo, recaudación por oficina y rendimiento digital Cootranar.
              </p>
            </div>

            {/* Acciones rápidas derecha */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              {/* Selector de vista tipo pastillas */}
              <div
                style={{
                  display: 'flex',
                  gap: '4px',
                  background: ui.pillBg,
                  padding: '4px',
                  borderRadius: '999px',
                  border: `1px solid ${ui.border}`,
                }}
              >
                <button
                  type="button"
                  onClick={() => setTabActiva('CONSOLIDADO')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '7px 14px',
                    borderRadius: '999px',
                    border: 'none',
                    background: tabActiva === 'CONSOLIDADO' ? ui.pillActiveBg : 'transparent',
                    color: tabActiva === 'CONSOLIDADO' ? ui.pillActiveText : ui.textMuted,
                    fontWeight: 700,
                    fontSize: '12px',
                    cursor: 'pointer',
                    transition: 'all 0.16s ease',
                    fontFamily: 'inherit',
                  }}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
                    directions_bus
                  </span>
                  Consolidado
                </button>

                <button
                  type="button"
                  onClick={() => setTabActiva('ECOMMERCE')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '7px 14px',
                    borderRadius: '999px',
                    border: 'none',
                    background: tabActiva === 'ECOMMERCE' ? ui.pillActiveBg : 'transparent',
                    color: tabActiva === 'ECOMMERCE' ? ui.pillActiveText : ui.textMuted,
                    fontWeight: 700,
                    fontSize: '12px',
                    cursor: 'pointer',
                    transition: 'all 0.16s ease',
                    fontFamily: 'inherit',
                  }}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
                    shopping_cart
                  </span>
                  E-commerce
                  {ecommerceData?.kpis?.tiquetes_vendidos ? (
                    <span
                      style={{
                        background: '#84cc16',
                        color: '#0f172a',
                        fontSize: '10px',
                        fontWeight: 800,
                        padding: '1px 7px',
                        borderRadius: '999px',
                      }}
                    >
                      {ecommerceData.kpis.tiquetes_vendidos}
                    </span>
                  ) : null}
                </button>
              </div>

              {/* Botón de filtros */}
              <button
                type="button"
                onClick={() => setMostrarFiltros((v) => !v)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 14px',
                  borderRadius: '999px',
                  border: `1px solid ${mostrarFiltros ? BLUE : ui.border}`,
                  background: mostrarFiltros
                    ? isDark ? 'rgba(59, 130, 246, 0.16)' : '#eff6ff'
                    : ui.surface,
                  color: mostrarFiltros ? (isDark ? '#93c5fd' : BLUE) : ui.text,
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
                  tune
                </span>
                Filtros
              </button>

              {/* CTA principal negro/oscuro como en el diseño */}
              <Link
                to={ROUTES.REPORTE_INGRESOS}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                  background: ui.pillActiveBg,
                  color: ui.pillActiveText,
                  textDecoration: 'none',
                  borderRadius: '999px',
                  padding: '9px 18px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  boxShadow: ui.shadow,
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
                  request_quote
                </span>
                Reporte por Bus
              </Link>
            </div>
          </div>

          {/* ── Barra de filtros plegable (abierta al tocar "Filtros") ── */}
          {mostrarFiltros && (
            <FiltrosReporte
              filtros={filtros}
              onChange={setFiltros}
              cargando={fetchingActual}
              ocultarOrigen={tabActiva === 'ECOMMERCE'}
              onExportar={tabActiva === 'CONSOLIDADO' && ingresosPorOficina.length > 0 ? handleExportarOficinas : undefined}
            />
          )}

          {/* ── VISTA 1: CONSOLIDADO OPERATIVO ESTILO BUS MANAGEMENT ── */}
          {tabActiva === 'CONSOLIDADO' && (
            <>
              {/* ── 2. Escenario Hero del Bus Cootranar + KPIs Inline + Panel Flotante Derecho ── */}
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
                {/* Fila superior de KPIs inline (estilo Weight / Pallets / Alerts) */}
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
                  <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '18px' : '34px', flexWrap: 'wrap' }}>
                    {/* KPI 1 */}
                    <div>
                      <span style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: ui.textMuted, marginBottom: '3px' }}>
                        Ingresos por Tiquetes
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: isMobile ? '20px' : '24px', fontWeight: 800, color: ui.text, letterSpacing: '-0.02em' }}>
                          {formatPeso(totales?.totalingresos)}
                        </span>
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: 800,
                            padding: '2px 8px',
                            borderRadius: '999px',
                            background: '#a3e635',
                            color: '#1a2e05',
                          }}
                        >
                          COP
                        </span>
                      </div>
                    </div>

                    {/* KPI 2 */}
                    <div>
                      <span style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: ui.textMuted, marginBottom: '3px' }}>
                        Tiquetes Vendidos
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: isMobile ? '20px' : '24px', fontWeight: 800, color: ui.text, letterSpacing: '-0.02em' }}>
                          {formatNumero(totales?.tiquetesvendidos)}
                        </span>
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: 800,
                            padding: '2px 8px',
                            borderRadius: '999px',
                            background: '#a3e635',
                            color: '#1a2e05',
                          }}
                        >
                          Prom. {formatPeso(totales?.promediotiquete)}
                        </span>
                      </div>
                    </div>

                    {/* KPI 3 */}
                    <div>
                      <span style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: ui.textMuted, marginBottom: '3px' }}>
                        Buses con Ingresos
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: isMobile ? '20px' : '24px', fontWeight: 800, color: ui.text, letterSpacing: '-0.02em' }}>
                          {formatNumero(totales?.totalvehiculos)}
                        </span>
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: 800,
                            padding: '2px 8px',
                            borderRadius: '999px',
                            background: '#7c3aed',
                            color: '#ffffff',
                          }}
                        >
                          {formatNumero(totales?.totaloficinas)} oficinas
                        </span>
                      </div>
                    </div>

                    {/* KPI 4 */}
                    <div>
                      <span style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: ui.textMuted, marginBottom: '3px' }}>
                        Viajes Registrados
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: isMobile ? '20px' : '24px', fontWeight: 800, color: ui.text, letterSpacing: '-0.02em' }}>
                          {formatNumero(totales?.totalviajes)}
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
                          {filtros.origen || 'Todos los canales'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Chip de operador activo */}
                  {!isMobile && (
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
                        {(user?.nombre || 'A').charAt(0).toUpperCase()}
                      </span>
                      <span>{user?.nombre || 'Administrador'}</span>
                    </div>
                  )}
                </div>

                {/* Cuerpo principal del escenario: Bus lateral interactivo + Panel flotante de oficinas */}
                <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.55fr)_minmax(290px,0.85fr)] gap-5 items-center">
                  {/* Zona izquierda: Bus Cootranar 5775 + grilla de métricas encima */}
                  <div style={{ position: 'relative', minWidth: 0, padding: isMobile ? '8px 0' : '10px 8px 6px 38px' }}>
                    {/* Controles de zoom verticales a la izquierda (como en el mockup) */}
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
                          aria-label="Repetir llegada del bus"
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

                    {/* Etiqueta flotante del bus seleccionado */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginBottom: '10px',
                        flexWrap: 'wrap',
                        gap: '8px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span
                          style={{
                            width: '8px',
                            height: '8px',
                            borderRadius: '50%',
                            background: busActivo ? '#7c3aed' : '#22c55e',
                            boxShadow: `0 0 8px ${busActivo ? 'rgba(124,58,237,0.6)' : 'rgba(34,197,94,0.6)'}`,
                          }}
                        />
                        <span style={{ fontSize: '12px', fontWeight: 700, color: ui.text }}>
                          {busActivo
                            ? `Bus seleccionado: Móvil ${busActivo.numeromovil || '—'} · ${busActivo.placa}`
                            : 'Vista Consolidada de Flota · Cootranar Aerocondor'}
                        </span>
                      </div>
                      {busActivo && (
                        <button
                          type="button"
                          onClick={() => setBusSeleccionadoId(null)}
                          style={{
                            border: `1px solid ${ui.border}`,
                            background: ui.surface,
                            color: ui.textMuted,
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '4px 10px',
                            borderRadius: '999px',
                            cursor: 'pointer',
                            fontFamily: 'inherit',
                          }}
                        >
                          Ver consolidado
                        </button>
                      )}
                    </div>

                    {/* Bus lateral Cootranar 5775: llega una vez; al cambiar periodo, filtros o bus sale y vuelve a entrar */}
                    <BusCootranarAnimado
                      triggerKey={`${busSeleccionadoId ?? 'all'}-${replayBus}-${JSON.stringify(filtros)}`}
                      zoom={zoomBus}
                      isDark={isDark}
                      resaltar={parteResaltada}
                      onEstacionado={handleBusEstacionado}
                    />

                    {/* Grilla compacta de telemetría/métricas del bus (como los módulos sobre el bus) */}
                    <div
                      style={{
                        marginTop: '14px',
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
                        gap: '8px',
                        padding: '10px',
                        borderRadius: '18px',
                        background: ui.glass,
                        backdropFilter: 'blur(10px)',
                        border: `1px solid ${ui.border}`,
                      }}
                    >
                      {slotsBus.map((slot, i) => (
                        <div
                          key={`${slot.titulo}-${tarjetasVersion}`}
                          className={tarjetasVersion > 0 ? 'cootranar-slot-in' : undefined}
                          onMouseEnter={() => setParteResaltada(slot.parte)}
                          onMouseLeave={() => setParteResaltada(null)}
                          style={{
                            opacity: tarjetasVersion > 0 ? undefined : 0,
                            animation: tarjetasVersion > 0
                              ? `cootranarSlotIn 0.42s cubic-bezier(0.22, 0.61, 0.36, 1) ${i * 70}ms both`
                              : undefined,
                            cursor: 'default',
                            padding: '9px 12px',
                            borderRadius: '12px',
                            background: slot.destacado ? ui.slotActiveBg : ui.slotBg,
                            border: slot.destacado
                              ? `1.5px solid ${isDark ? 'rgba(167, 139, 250, 0.55)' : '#8b5cf6'}`
                              : `1px solid ${ui.borderSoft}`,
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px' }}>
                            <span style={{ fontSize: '10px', fontWeight: 700, color: ui.textMuted, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                              {slot.titulo}
                            </span>
                            {slot.destacado && (
                              <span
                                style={{
                                  width: '6px',
                                  height: '6px',
                                  borderRadius: '50%',
                                  background: VIOLET,
                                }}
                              />
                            )}
                          </div>
                          <div
                            style={{
                              fontSize: '14px',
                              fontWeight: 800,
                              color: slot.destacado ? (isDark ? '#ddd6fe' : '#5b21b6') : ui.text,
                              marginTop: '3px',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {slot.fmt && slot.num != null && Number.isFinite(Number(slot.num)) ? (
                              <ContadorAnimado valor={Number(slot.num)} formato={slot.fmt} reinicio={tarjetasVersion} />
                            ) : (
                              slot.valor
                            )}
                          </div>
                          <div
                            style={{
                              fontSize: '10.5px',
                              color: ui.textMuted,
                              marginTop: '1px',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {slot.sub}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Panel flotante derecho (estilo "Load Planning" del mockup) */}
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
                      minWidth: 0,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                      <div>
                        <span style={{ fontSize: '10px', fontWeight: 700, color: ui.textMuted, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                          {ingresosPorOficina.length} puntos activos
                        </span>
                        <h3 style={{ margin: '2px 0 0', fontSize: '16px', fontWeight: 800, color: ui.text }}>
                          Resumen por Oficina
                        </h3>
                      </div>
                      <Link
                        to={ROUTES.REPORTE_INGRESOS}
                        title="Ir a reporte completo"
                        style={{
                          width: '30px',
                          height: '30px',
                          borderRadius: '50%',
                          border: `1px solid ${ui.border}`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: ui.text,
                          textDecoration: 'none',
                        }}
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>north_east</span>
                      </Link>
                    </div>

                    {/* Botones pill de acción rápida */}
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {ingresosPorOficina.length > 0 && (
                        <button
                          type="button"
                          onClick={handleExportarOficinas}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '6px 12px',
                            borderRadius: '999px',
                            border: `1px solid ${ui.border}`,
                            background: ui.surface,
                            color: ui.text,
                            fontSize: '11.5px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            fontFamily: 'inherit',
                          }}
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>download</span>
                          Exportar Excel
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setMostrarFiltros((v) => !v)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '6px 12px',
                          borderRadius: '999px',
                          border: `1px solid ${ui.border}`,
                          background: ui.surface,
                          color: ui.textMuted,
                          fontSize: '11.5px',
                          fontWeight: 600,
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                        }}
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>calendar_month</span>
                        Cambiar periodo
                      </button>
                    </div>

                    {/* Lista compacta de top oficinas */}
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                        maxHeight: '250px',
                        overflowY: 'auto',
                        paddingRight: '2px',
                      }}
                    >
                      {ingresosPorOficina.length === 0 ? (
                        <div style={{ padding: '24px 10px', textAlign: 'center', fontSize: '12px', color: ui.textMuted }}>
                          Sin ventas registradas en este periodo.
                        </div>
                      ) : (
                        ingresosPorOficina.slice(0, 6).map((o, idx) => (
                          <div
                            key={`${o.idoficina ?? 'sin'}-${idx}`}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '10px',
                              padding: '9px 11px',
                              borderRadius: '13px',
                              background: ui.surface,
                              border: `1px solid ${ui.borderSoft}`,
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
                              <span
                                style={{
                                  width: '24px',
                                  height: '24px',
                                  borderRadius: '8px',
                                  background: idx === 0
                                    ? (isDark ? 'rgba(124, 58, 237, 0.24)' : '#ede9fe')
                                    : ui.pillBg,
                                  color: idx === 0 ? (isDark ? '#c4b5fd' : VIOLET) : ui.textMuted,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontSize: '11px',
                                  fontWeight: 800,
                                  flexShrink: 0,
                                }}
                              >
                                {idx + 1}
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
                                  {o.nombreagencia || 'Sin agencia'}
                                </div>
                                <div style={{ fontSize: '10.5px', color: ui.textMuted }}>
                                  {o.codigooficina || 'E-commerce'} · {formatNumero(o.tiquetesvendidos)} tiq.
                                </div>
                              </div>
                            </div>
                            <span style={{ fontSize: '12.5px', fontWeight: 800, color: ui.text, whiteSpace: 'nowrap' }}>
                              {formatPeso(o.totalingresos)}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* ── 3. Tira Horizontal de Buses de la Flota (como las tarjetas con mini-bus del mockup) ── */}
              <div
                style={{
                  display: 'flex',
                  gap: '12px',
                  overflowX: 'auto',
                  paddingBottom: '4px',
                  scrollbarWidth: 'thin',
                }}
              >
                {/* Tarjeta "Consolidado Flota" */}
                <button
                  type="button"
                  onClick={() => setBusSeleccionadoId(null)}
                  style={{
                    minWidth: '215px',
                    padding: '12px 14px',
                    borderRadius: '18px',
                    background: ui.surface,
                    border: busSeleccionadoId === null
                      ? `2px solid ${VIOLET}`
                      : `1px solid ${ui.border}`,
                    boxShadow: busSeleccionadoId === null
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
                      Toda la flota
                    </div>
                    <div style={{ fontSize: '13.5px', fontWeight: 800, color: ui.text, marginTop: '2px' }}>
                      {formatNumero(totales?.totalvehiculos)} buses
                    </div>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: VIOLET, marginTop: '1px' }}>
                      {formatPeso(totales?.totalingresos)}
                    </div>
                  </div>
                  <img
                    src={busCootranarSide}
                    alt="Flota"
                    style={{ width: '76px', height: 'auto', objectFit: 'contain', flexShrink: 0 }}
                  />
                </button>

                {/* Tarjetas de buses reales con recaudo en el periodo */}
                {!isLoadingVehiculos &&
                  vehiculosTop.map((v) => {
                    const activo = busSeleccionadoId === v.idvehiculo;
                    return (
                      <button
                        key={v.idvehiculo}
                        type="button"
                        onClick={() => setBusSeleccionadoId(activo ? null : v.idvehiculo)}
                        style={{
                          minWidth: '220px',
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
                          <div style={{ fontSize: '10px', fontWeight: 700, color: ui.textMuted }}>
                            Móvil {v.numeromovil || '—'} · {v.placa}
                          </div>
                          <div style={{ fontSize: '13.5px', fontWeight: 800, color: ui.text, marginTop: '2px' }}>
                            {formatPeso(v.totalingresos)}
                          </div>
                          <div style={{ fontSize: '11px', fontWeight: 600, color: ui.textMuted, marginTop: '1px' }}>
                            {formatNumero(v.tiquetesvendidos)} tiq. · {formatNumero(v.totalviajes)} viajes
                          </div>
                        </div>
                        <img
                          src={busCootranarSide}
                          alt={v.placa}
                          style={{
                            width: '76px',
                            height: 'auto',
                            objectFit: 'contain',
                            flexShrink: 0,
                            opacity: activo ? 1 : 0.86,
                          }}
                        />
                      </button>
                    );
                  })}
              </div>

              {/* ── 4. Panel Inferior Dividido (Ventas por Oficina + Línea de Tiempo de Ingresos Diarios) ── */}
              <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1.15fr)] gap-[18px] items-stretch">
                {/* Izquierda: Tabla completa de Ventas por Oficina */}
                <div
                  style={{
                    background: ui.surface,
                    borderRadius: '22px',
                    border: `1px solid ${ui.border}`,
                    boxShadow: ui.shadow,
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <div
                    style={{
                      padding: '18px 20px',
                      borderBottom: `1px solid ${ui.borderSoft}`,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '10px',
                    }}
                  >
                    <div>
                      <h4 style={{ fontSize: '15px', fontWeight: 800, color: ui.text, margin: 0 }}>
                        Ventas de Tiquetes por Oficina
                      </h4>
                      <p style={{ fontSize: '11.5px', color: ui.textMuted, margin: '2px 0 0' }}>
                        Desglose del recaudo por punto de venta
                      </p>
                    </div>
                    {ingresosPorOficina.length > 0 && (
                      <button
                        type="button"
                        onClick={handleExportarOficinas}
                        style={{
                          color: isDark ? '#c4b5fd' : VIOLET,
                          fontSize: '11px',
                          fontWeight: 700,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '5px',
                          background: isDark ? 'rgba(124, 58, 237, 0.16)' : '#f5f3ff',
                          border: 'none',
                          padding: '6px 12px',
                          borderRadius: '999px',
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                        }}
                      >
                        Excel
                        <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>download</span>
                      </button>
                    )}
                  </div>

                  <div style={{ overflowX: 'auto', flex: 1 }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead style={{ background: ui.surfaceSoft }}>
                        <tr>
                          <th style={thStyle('left')}>Agencia</th>
                          <th style={thStyle('left')}>Ciudad</th>
                          <th style={thStyle('left')}>Oficina</th>
                          <th style={thStyle('center')}>Tiquetes</th>
                          <th style={thStyle('right')}>Recaudado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ingresosPorOficina.length === 0 ? (
                          <tr>
                            <td colSpan={5} style={{ padding: '44px 20px', textAlign: 'center', color: ui.textMuted, fontSize: '13px' }}>
                              No hay ventas registradas en el periodo seleccionado.
                            </td>
                          </tr>
                        ) : (
                          ingresosPorOficina.map((o, i) => (
                            <tr
                              key={`${o.idoficina ?? 'sin'}-${i}`}
                              style={{ borderBottom: `1px solid ${ui.borderSoft}` }}
                            >
                              <td style={{ padding: '12px 16px', fontSize: '13px', fontWeight: 600, color: ui.text }}>
                                {o.nombreagencia || 'Sin agencia'}
                              </td>
                              <td style={{ padding: '12px 16px', fontSize: '12.5px', color: ui.textMuted }}>
                                {o.nombreciudad || '—'}
                              </td>
                              <td style={{ padding: '12px 16px' }}>
                                <span
                                  style={{
                                    fontSize: '11px',
                                    fontFamily: 'monospace',
                                    color: ui.textMuted,
                                    background: ui.pillBg,
                                    padding: '2px 8px',
                                    borderRadius: '6px',
                                  }}
                                >
                                  {o.codigooficina || 'E-commerce'}
                                </span>
                              </td>
                              <td style={{ padding: '12px 16px', textAlign: 'center', fontSize: '12.5px', color: ui.text, fontWeight: 600 }}>
                                {formatNumero(o.tiquetesvendidos)}
                              </td>
                              <td style={{ padding: '12px 16px', textAlign: 'right', fontSize: '13px', color: ui.text, fontWeight: 700 }}>
                                {formatPeso(o.totalingresos)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      {ingresosPorOficina.length > 0 && totales && (
                        <tfoot>
                          <tr
                            style={{
                              background: isDark ? 'rgba(124, 58, 237, 0.14)' : '#f5f3ff',
                              borderTop: `2px solid ${VIOLET}`,
                            }}
                          >
                            <td colSpan={3} style={{ padding: '12px 16px', fontSize: '11.5px', fontWeight: 800, color: isDark ? '#ddd6fe' : '#5b21b6', textTransform: 'uppercase' }}>
                              Total del periodo
                            </td>
                            <td style={{ padding: '12px 16px', textAlign: 'center', fontSize: '12.5px', fontWeight: 800, color: isDark ? '#ddd6fe' : '#5b21b6' }}>
                              {formatNumero(totales.tiquetesvendidos)}
                            </td>
                            <td style={{ padding: '12px 16px', textAlign: 'right', fontSize: '14px', fontWeight: 800, color: isDark ? '#ddd6fe' : '#5b21b6' }}>
                              {formatPeso(totales.totalingresos)}
                            </td>
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>
                </div>

                {/* Derecha: Gráfico de Ingresos Diarios con estilo vibrante violeta/índigo */}
                <div
                  style={{
                    background: ui.surface,
                    borderRadius: '22px',
                    border: `1px solid ${ui.border}`,
                    boxShadow: ui.shadow,
                    padding: '18px 22px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      flexWrap: 'wrap',
                      gap: '10px',
                      marginBottom: '18px',
                    }}
                  >
                    <div>
                      <h4 style={{ fontSize: '15px', fontWeight: 800, color: ui.text, margin: 0 }}>
                        Ingresos Diarios por Tiquetes
                      </h4>
                      <p style={{ fontSize: '11.5px', color: ui.textMuted, margin: '2px 0 0' }}>
                        Recaudo bruto por día en el periodo consultado
                      </p>
                    </div>
                    {diaPico && (
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          padding: '5px 11px',
                          borderRadius: '999px',
                          background: isDark ? 'rgba(124, 58, 237, 0.2)' : '#f5f3ff',
                          color: isDark ? '#ddd6fe' : '#5b21b6',
                        }}
                      >
                        Pico: {formatFecha(diaPico.fecha)} · {formatPeso(diaPico.totalingresos)}
                      </span>
                    )}
                  </div>

                  {ingresosDiarios.length === 0 ? (
                    <div
                      style={{
                        height: '230px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: ui.textMuted,
                        gap: '8px',
                      }}
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: '36px', opacity: 0.45 }}>bar_chart</span>
                      <span style={{ fontSize: '12.5px' }}>No hay ventas registradas en el periodo</span>
                    </div>
                  ) : (
                    <div>
                      <div style={{ display: 'flex', alignItems: 'stretch' }}>
                        {/* Eje Y */}
                        <div
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            paddingRight: '10px',
                            height: '220px',
                            textAlign: 'right',
                            minWidth: '44px',
                          }}
                        >
                          {[1, 0.75, 0.5, 0.25, 0].map((f, idx) => (
                            <span key={idx} style={{ fontSize: '10px', color: ui.textMuted, fontWeight: 600, lineHeight: 1 }}>
                              {abreviar(techoDia * f)}
                            </span>
                          ))}
                        </div>

                        {/* Barras con degradado violeta-índigo */}
                        <div style={{ flex: 1, position: 'relative', height: '220px' }}>
                          {[0, 25, 50, 75, 100].map((pct) => (
                            <div
                              key={pct}
                              style={{
                                position: 'absolute',
                                left: 0,
                                right: 0,
                                bottom: `${pct}%`,
                                height: '1px',
                                backgroundColor: ui.borderSoft,
                              }}
                            />
                          ))}
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'flex-end',
                              gap: ingresosDiarios.length > 35 ? '2px' : '6px',
                              height: '100%',
                              padding: '0 4px',
                              position: 'relative',
                            }}
                          >
                            {ingresosDiarios.map((d) => {
                              const altoPct = techoDia > 0 ? (d.totalingresos / techoDia) * 100 : 0;
                              const esHover = diaHover === d.fecha;
                              return (
                                <div
                                  key={d.fecha}
                                  onMouseEnter={() => setDiaHover(d.fecha)}
                                  onMouseLeave={() => setDiaHover(null)}
                                  title={`${formatFecha(d.fecha)}\n${formatPeso(d.totalingresos)}\n${formatNumero(d.tiquetesvendidos)} tiquetes`}
                                  style={{
                                    flex: 1,
                                    minWidth: '4px',
                                    height: `${Math.max(altoPct, 2)}%`,
                                    background: esHover
                                      ? 'linear-gradient(180deg, #a3e635 0%, #65a30d 100%)'
                                      : 'linear-gradient(180deg, #8b5cf6 0%, #5b21b6 100%)',
                                    borderRadius: '6px 6px 2px 2px',
                                    transition: 'all 0.16s ease',
                                    cursor: 'pointer',
                                  }}
                                />
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Eje X */}
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginTop: '12px',
                          paddingLeft: '54px',
                        }}
                      >
                        <span style={{ fontSize: '10.5px', fontWeight: 700, color: ui.textMuted }}>
                          {formatFecha(ingresosDiarios[0]?.fecha)}
                        </span>
                        {diaHover && (() => {
                          const d = ingresosDiarios.find((x) => x.fecha === diaHover);
                          return d ? (
                            <span style={{ fontSize: '11.5px', fontWeight: 700, color: ui.text }}>
                              {formatFecha(d.fecha)}: {formatPeso(d.totalingresos)} ({formatNumero(d.tiquetesvendidos)} tiq.)
                            </span>
                          ) : null;
                        })()}
                        {ingresosDiarios.length > 1 && (
                          <span style={{ fontSize: '10.5px', fontWeight: 700, color: ui.textMuted }}>
                            {formatFecha(ingresosDiarios[ingresosDiarios.length - 1]?.fecha)}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* ── VISTA 2: RENDIMIENTO, FLUJO E INTERACCIÓN E-COMMERCE ── */}
          {tabActiva === 'ECOMMERCE' && (
            <DashboardEcommerceView data={ecommerceData} isLoading={isLoadingEcommerce} />
          )}
        </div>
      )}
    </Layout>
  );
};
