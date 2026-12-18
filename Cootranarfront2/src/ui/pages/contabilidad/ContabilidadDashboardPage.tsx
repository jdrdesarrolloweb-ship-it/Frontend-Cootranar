import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { cont } from '../../../infrastructure/services/contabilidadApi';
import { ROUTES } from '../../../shared/constants';
import { BLUE, Badge, Btn, Card, CardHeader, Kpi, MESES, Tabla, Valor, hoyCO, inicioMes, inputStyle, money } from './contUi';

interface AccesoRapido {
  titulo: string;
  detalle: string;
  to: string;
  icon: string;
  grupo: 'Operación diaria' | 'Tesorería y cartera' | 'Nómina y gestión' | 'Impuestos y cierre';
  palabras: string;
}

const ACCESOS: AccesoRapido[] = [
  // Operación diaria
  { titulo: 'Nuevo comprobante', detalle: 'Asientos manuales, borradores, reversos y plantillas automáticas', to: ROUTES.CONT_COMPROBANTES, icon: 'receipt_long', grupo: 'Operación diaria', palabras: 'comprobante asiento manual diario borrador plantilla automatico reverso' },
  { titulo: 'Facturación electrónica (DIAN)', detalle: 'Tiquetes, encomiendas, almacén y nómina: CUFE, PDF y reenvío DIAN', to: ROUTES.CONT_FACTURAS, icon: 'receipt', grupo: 'Operación diaria', palabras: 'factura electronica dian cufe pdf factus reenviar tiquete' },
  { titulo: 'Integraciones automáticas', detalle: 'Eventos de taquilla, almacén y caja hacia contabilidad', to: ROUTES.CONT_INTEGRACIONES, icon: 'sync', grupo: 'Operación diaria', palabras: 'integracion evento error contabilizar automatico conciliacion' },
  { titulo: 'Extractos por bus', detalle: 'Liquidación mensual de buses de socios, cargos y producido', to: ROUTES.CONT_LIQUIDACIONES, icon: 'directions_bus', grupo: 'Operación diaria', palabras: 'extracto bus socio propietario liquidacion rodamiento producido' },

  // Tesorería y cartera
  { titulo: 'Bancos y conciliación', detalle: 'Cuentas bancarias, transferencias y cruce de extractos', to: ROUTES.CONT_TESORERIA, icon: 'account_balance', grupo: 'Tesorería y cartera', palabras: 'banco transferencia extracto conciliacion bancaria cuenta' },
  { titulo: 'Cuentas por pagar (CxP)', detalle: 'Facturas de proveedores, vencimientos y egresos', to: `${ROUTES.CONT_TESORERIA}?tab=cxp`, icon: 'request_quote', grupo: 'Tesorería y cartera', palabras: 'cxp proveedor pagar deuda factura compra egreso' },
  { titulo: 'Caja menor', detalle: 'Constitución, gastos pendientes, reembolsos y cierre', to: `${ROUTES.CONT_CAJA_MENOR_NIIF}?tab=cajamenor`, icon: 'payments', grupo: 'Tesorería y cartera', palabras: 'caja menor fondo gasto reembolso legalizar' },
  { titulo: 'Cartera 30/60/90/180 y deterioro', detalle: 'Edades de cartera, deterioro NIIF y planes de pago', to: `${ROUTES.CONT_CAJA_MENOR_NIIF}?tab=cartera`, icon: 'hourglass_bottom', grupo: 'Tesorería y cartera', palabras: 'cartera edades mora deterioro niif plan pagos cuotas financiacion' },
  { titulo: 'Sucursales (agencias)', detalle: 'Asignar agencia a cada caja y resultados por sede', to: `${ROUTES.CONT_CAJA_MENOR_NIIF}?tab=sucursales`, icon: 'store', grupo: 'Tesorería y cartera', palabras: 'sucursal agencia sede caja asignar' },

  { titulo: 'Aportes sociales', detalle: 'Capital social por asociado, aportes, devoluciones y revalorización', to: `${ROUTES.CONT_EXT_SOCIOS}?tab=aportes`, icon: 'savings', grupo: 'Tesorería y cartera', palabras: 'aportes sociales capital asociado socio revalorizacion devolucion retiro ipc' },

  // Nómina y gestión
  { titulo: 'Nómina, PILA y Bancolombia', detalle: 'Causar nómina, novedades, archivo PAB, PILA y transmisión DIAN', to: ROUTES.CONT_NOMINA, icon: 'badge', grupo: 'Nómina y gestión', palabras: 'nomina pila pab bancolombia salario auxilio transporte dian empleado' },
  { titulo: 'Empleados y códigos PILA', detalle: 'EPS, pensión, caja de compensación y datos laborales DIAN', to: `${ROUTES.CONT_NOMINA}?tab=empleados`, icon: 'groups', grupo: 'Nómina y gestión', palabras: 'empleado eps pension arl caja compensacion contrato' },
  { titulo: 'Prestaciones y liquidación', detalle: 'Prima, cesantías, intereses, vacaciones y retiro de contrato', to: `${ROUTES.CONT_NOMINA}?tab=prestaciones`, icon: 'savings', grupo: 'Nómina y gestión', palabras: 'prima cesantias vacaciones liquidacion contrato prestacion' },
  { titulo: 'Activos fijos y diferidos', detalle: 'Depreciación mensual, bajas y amortización de diferidos', to: ROUTES.CONT_ACTIVOS, icon: 'inventory_2', grupo: 'Nómina y gestión', palabras: 'activo fijo depreciacion diferido amortizacion baja' },
  { titulo: 'Mantenimiento y rodamiento', detalle: 'Rutinas de flota, alertas de documentos y plan de rodamiento', to: ROUTES.CONT_FLOTA, icon: 'build', grupo: 'Nómina y gestión', palabras: 'flota mantenimiento rutina rodamiento soat tecnomecanica' },
  { titulo: 'Estación de combustible (Servicentro Chapal)', detalle: 'Tanques Gasolina/ACPM, compras Terpel, tanqueo a socios/flota y mermas', to: ROUTES.CONT_EDS, icon: 'local_gas_station', grupo: 'Operación diaria', palabras: 'combustible acpm gasolina eds servicentro chapal terpel sobretasa soldicom tanque surtidor' },

  // Impuestos y cierre
  { titulo: 'Libros contables', detalle: 'Balance de prueba, diario, mayor y auxiliar por tercero', to: ROUTES.CONT_LIBROS, icon: 'menu_book', grupo: 'Impuestos y cierre', palabras: 'libro balance prueba diario mayor auxiliar tercero' },
  { titulo: 'Estados financieros', detalle: 'Situación financiera, resultados, flujo de efectivo y comparativo', to: ROUTES.CONT_ESTADOS, icon: 'monitoring', grupo: 'Impuestos y cierre', palabras: 'estado financiero balance general resultados flujo efectivo patrimonio' },
  { titulo: 'IVA, retenciones y exógena', detalle: 'Declaraciones, certificados, ICA y renta cooperativa RTE', to: ROUTES.CONT_IMPUESTOS, icon: 'percent', grupo: 'Impuestos y cierre', palabras: 'impuesto iva retencion certificado exogena ica renta cooperativa' },
  { titulo: 'UVT y tarifas de impuestos', detalle: 'Registrar UVT anual y bases mínimas de retención', to: `${ROUTES.CONT_IMPUESTOS}?tab=config`, icon: 'calculate', grupo: 'Impuestos y cierre', palabras: 'uvt tarifa impuesto retencion base minima' },
  { titulo: 'Resoluciones DIAN (Factus)', detalle: 'Rangos de numeración, vigencias y sincronización Factus', to: `${ROUTES.CONT_CONFIGURACION}?tab=resoluciones`, icon: 'verified', grupo: 'Impuestos y cierre', palabras: 'resolucion dian rango numeracion factus prefijo' },
  { titulo: 'Períodos y cierre de ejercicio', detalle: 'Abrir/cerrar meses, cierre anual y aplicación de excedentes', to: `${ROUTES.CONT_CONFIGURACION}?tab=periodos`, icon: 'event_available', grupo: 'Impuestos y cierre', palabras: 'periodo cierre ejercicio excedente asamblea reserva ley 79' },
  { titulo: 'Parámetros contables', detalle: 'Auxilio de transporte, cuenta PAB, código ARL, tasas y deterioro', to: `${ROUTES.CONT_CONFIGURACION}?tab=parametros`, icon: 'tune', grupo: 'Impuestos y cierre', palabras: 'parametro auxilio transporte pab arl deterioro tasa mercado smmlv' },
  { titulo: 'Plan de cuentas (PUC) y centros', detalle: 'Cuentas contables, cuentas por operación y centros de costo', to: ROUTES.CONT_CUENTAS, icon: 'account_tree', grupo: 'Impuestos y cierre', palabras: 'puc plan cuentas cuenta operacion centro costo nivel' },
];

const GRUPOS: AccesoRapido['grupo'][] = ['Operación diaria', 'Tesorería y cartera', 'Nómina y gestión', 'Impuestos y cierre'];

export const ContabilidadDashboardPage = () => {
  const navigate = useNavigate();
  const [anio, setAnio] = useState(Number(hoyCO().slice(0, 4)));
  const [filtro, setFiltro] = useState('');
  const d = useQuery({ queryKey: ['cont', 'dashboard', anio], queryFn: () => cont.get('/dashboard', { anio }) });
  const conc = useQuery({ queryKey: ['cont', 'conciliaciones'], queryFn: () => cont.get('/integraciones/conciliaciones') });
  const fe = useQuery({
    queryKey: ['cont', 'fe', 'resumen', 'dashboard'],
    queryFn: () => cont.get<any>('/facturas-electronicas/resumen', { desde: inicioMes(), hasta: hoyCO() }),
    staleTime: 60_000,
  });

  const x = d.data;
  const errores = (x?.eventos ?? []).find((e: any) => e.estado === 'ERROR')?.n ?? 0;
  const pendientes = (x?.eventos ?? []).find((e: any) => e.estado === 'PENDIENTE')?.n ?? 0;
  const fePendientes = fe.data?.totales?.pendientes ?? 0;
  const feErrores = fe.data?.totales?.errores ?? 0;
  const pct = (v: number | null) => (v === null || v === undefined ? '—' : `${v}%`);

  const coincidencias = useMemo(() => {
    const q = filtro.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (!q) return [];
    return ACCESOS.filter((a) => {
      const hay = `${a.titulo} ${a.detalle} ${a.grupo} ${a.palabras}`.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      return q.split(/\s+/).every((tok) => hay.includes(tok));
    });
  }, [filtro]);

  return (
    <Layout>
      {/* Barra superior: buscador instantáneo de tareas + selector de año */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div style={{ position: 'relative', flex: '1 1 320px', maxWidth: 480 }}>
          <span className="material-symbols-outlined" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', fontSize: 18, color: '#64748b' }}>search</span>
          <input
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && coincidencias[0]) { navigate(coincidencias[0].to); setFiltro(''); } }}
            placeholder="¿Qué necesitas hacer? Ej: PILA, UVT, caja menor, cierre, DIAN, deterioro…"
            style={{ ...inputStyle, paddingLeft: 34, paddingRight: filtro ? 30 : 12, background: 'white' }}
            aria-label="Buscar función contable"
          />
          {filtro && (
            <button type="button" onClick={() => setFiltro('')} aria-label="Limpiar búsqueda"
              style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'none', cursor: 'pointer', color: '#64748b', fontSize: 14 }}>✕</button>
          )}
          {filtro.trim().length > 0 && (
            <div style={{
              position: 'absolute', zIndex: 50, top: 'calc(100% + 4px)', left: 0, right: 0,
              background: 'white', border: '1px solid #cbd5e1', borderRadius: 10,
              boxShadow: '0 14px 32px rgba(15,23,42,0.14)', maxHeight: 320, overflowY: 'auto',
            }}>
              {coincidencias.length > 0 ? coincidencias.map((a) => (
                <button key={a.to + a.titulo} type="button" onClick={() => { navigate(a.to); setFiltro(''); }}
                  style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', textAlign: 'left', padding: '9px 12px', border: 'none', borderBottom: '1px solid #f1f5f9', background: 'white', cursor: 'pointer', fontFamily: 'inherit' }}>
                  <span className="material-symbols-outlined" style={{ fontSize: 19, color: BLUE }}>{a.icon}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>{a.titulo}</div>
                    <div style={{ fontSize: 11.5, color: '#64748b' }}>{a.detalle}</div>
                  </div>
                  <span style={{ fontSize: 10.5, fontWeight: 700, color: '#64748b', background: '#f1f5f9', padding: '2px 7px', borderRadius: 999 }}>{a.grupo}</span>
                </button>
              )) : (
                <div style={{ padding: 12, fontSize: 12.5, color: '#64748b' }}>Sin coincidencias para "{filtro}". Prueba con: comprobante, nómina, PILA, IVA, UVT, bancos, cierre.</div>
              )}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <select value={anio} onChange={(e) => setAnio(Number(e.target.value))} style={{ ...inputStyle, width: 'auto' }} aria-label="Año">
            {[0, 1, 2].map((i) => <option key={i} value={Number(hoyCO().slice(0, 4)) - i}>{Number(hoyCO().slice(0, 4)) - i}</option>)}
          </select>
          <Link to={ROUTES.CONT_COMPROBANTES}><Btn icon="add">Comprobante</Btn></Link>
          <Link to={ROUTES.CONT_FACTURAS}><Btn variant="secondary" icon="receipt">Facturación DIAN</Btn></Link>
          <Link to={ROUTES.CONT_ESTADOS}><Btn variant="secondary" icon="account_balance">Estados financieros</Btn></Link>
        </div>
      </div>

      {/* Alertas accionables */}
      {(errores > 0 || pendientes > 0) && (
        <div style={{ padding: '10px 14px', borderRadius: 8, marginBottom: 10, fontSize: 13, background: errores ? '#fef2f2' : '#fffbeb', color: errores ? '#b91c1c' : '#b45309', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <span>
            {errores ? `${errores} evento(s) con error de contabilización` : ''}{errores && pendientes ? ' · ' : ''}{pendientes ? `${pendientes} evento(s) pendiente(s)` : ''}
          </span>
          <Link to={ROUTES.CONT_INTEGRACIONES} style={{ color: 'inherit', fontWeight: 700 }}>Revisar integraciones →</Link>
        </div>
      )}
      {(fePendientes > 0 || feErrores > 0) && (
        <div style={{ padding: '10px 14px', borderRadius: 8, marginBottom: 14, fontSize: 13, background: feErrores ? '#fef2f2' : '#eff6ff', color: feErrores ? '#b91c1c' : '#1d4ed8', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <span>
            Facturación electrónica del mes: {fePendientes > 0 ? `${fePendientes} pendiente(s) de DIAN` : ''}{fePendientes > 0 && feErrores > 0 ? ' · ' : ''}{feErrores > 0 ? `${feErrores} con error` : ''}
          </span>
          <Link to={ROUTES.CONT_FACTURAS} style={{ color: 'inherit', fontWeight: 700 }}>Ir a Facturación electrónica →</Link>
        </div>
      )}

      {/* KPIs principales */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 16 }}>
        <Kpi label="Ingresos del año" valor={money(x?.totales.ingresos)} tono="#15803d" />
        <Kpi label="Costos" valor={money(x?.totales.costos)} />
        <Kpi label="Gastos" valor={money(x?.totales.gastos)} />
        <Kpi label="Utilidad" valor={money(x?.totales.utilidad)} tono={Number(x?.totales.utilidad) < 0 ? '#b91c1c' : '#0D3B8E'} />
        <Kpi label="Caja" valor={money(x?.saldos.caja)} />
        <Kpi label="Bancos" valor={money(x?.saldos.bancos)} />
        <Kpi label="Cartera (1305)" valor={money(x?.saldos.cartera)} />
        <Kpi label="Proveedores (2205)" valor={money(x?.saldos.proveedores)} />
        <Kpi label="Inventario (1435)" valor={money(x?.saldos.inventario)} />
        <Kpi label="Impuestos por pagar (24)" valor={money(x?.saldos.impuestos)} />
      </div>

      {/* Accesos rápidos organizados por flujo de trabajo */}
      <Card style={{ marginBottom: 16 }}>
        <CardHeader icon="apps" title="Accesos rápidos por flujo contable" />
        <div style={{ padding: 14, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 14 }}>
          {GRUPOS.map((grupo) => (
            <div key={grupo} style={{ background: '#f8fafc', borderRadius: 10, padding: 12, border: '1px solid #e8edf2' }}>
              <div style={{ fontSize: 11.5, fontWeight: 800, color: BLUE, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 8 }}>{grupo}</div>
              <div style={{ display: 'grid', gap: 6 }}>
                {ACCESOS.filter((a) => a.grupo === grupo).slice(0, 5).map((a) => (
                  <Link key={a.to + a.titulo} to={a.to} style={{
                    display: 'flex', alignItems: 'flex-start', gap: 8, padding: '7px 9px', borderRadius: 8,
                    background: 'white', border: '1px solid #e2e8f0', textDecoration: 'none', color: '#0f172a',
                  }}>
                    <span className="material-symbols-outlined" style={{ fontSize: 18, color: BLUE, marginTop: 1 }}>{a.icon}</span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 12.5, fontWeight: 700, lineHeight: 1.25 }}>{a.titulo}</div>
                      <div style={{ fontSize: 11, color: '#64748b', lineHeight: 1.3 }}>{a.detalle}</div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Resultados por mes + Indicadores + Conciliación */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
        <Card style={{ flex: '2 1 520px', minWidth: 0 }}>
          <CardHeader icon="calendar_month" title={`Resultados por mes ${anio}`} />
          <Tabla filas={x?.meses ?? []} clave={(m: any) => m.mes} columnas={[
            { label: 'Mes', render: (m: any) => MESES[m.mes - 1] },
            { label: 'Ingresos', align: 'right', render: (m: any) => money(m.ingresos) },
            { label: 'Costos', align: 'right', render: (m: any) => money(m.costos) },
            { label: 'Gastos', align: 'right', render: (m: any) => money(m.gastos) },
            { label: 'Utilidad', align: 'right', render: (m: any) => <Valor v={m.utilidad} fuerte /> },
          ]} />
        </Card>
        <div style={{ flex: '1 1 300px', minWidth: 0 }}>
          <Card>
            <CardHeader icon="monitoring" title="Indicadores" />
            <div style={{ padding: 16, display: 'grid', gap: 8, fontSize: 13.5 }}>
              <div>Liquidez corriente: <b>{x?.indicadores.liquidezCorriente ?? '—'}</b></div>
              <div>Endeudamiento: <b>{pct(x?.indicadores.endeudamiento)}</b></div>
              <div>Margen bruto: <b>{pct(x?.indicadores.margenBruto)}</b></div>
              <div>Margen neto: <b>{pct(x?.indicadores.margenNeto)}</b></div>
            </div>
          </Card>
          <Card>
            <CardHeader icon="rule" title="Conciliación módulos ↔ contabilidad" />
            <Tabla filas={conc.data?.conciliaciones ?? []} clave={(c: any) => c.nombre} columnas={[
              { label: 'Control', render: (c: any) => <span style={{ fontSize: 12 }}>{c.nombre}</span> },
              { label: 'Diferencia', align: 'right', render: (c: any) => <Badge tone={c.diferencia === 0 ? 'green' : 'amber'}>{money(c.diferencia)}</Badge> },
            ]} />
          </Card>
        </div>
      </div>
    </Layout>
  );
};
