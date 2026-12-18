import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Layout } from '../../components/layout/Layout';
import { cont } from '../../../infrastructure/services/contabilidadApi';
import { ROUTES } from '../../../shared/constants';
import {
  Alerta, Badge, BannerSoloLectura, Btn, Card, CardHeader, CentroSelect, CuentaSelect, Field, Grid, GuiaFlujo, Kpi, MESES, Modal, Tabla, Tabs, TerceroPicker,
  exportarExcel, hoyCO, inicioMes, inputStyle, money, pedirMotivo, useMensaje, usePermisosContables, useTabUrl,
} from './contUi';

/**
 * Caja menor, cartera por edades 30/60/90/180, deterioro NIIF, planes de pago con financiación implícita
 * y sucursales (agencias).
 */
type Pestana = 'cajamenor' | 'cartera' | 'deterioro' | 'planes' | 'sucursales';
const TABS_NIIF: readonly Pestana[] = ['cajamenor', 'cartera', 'deterioro', 'planes', 'sucursales'];

export const TesoreriaNiifPage = () => {
  const [tab, setTab] = useTabUrl<Pestana>('cajamenor', TABS_NIIF);
  return (
    <Layout>
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'cajamenor', label: 'Caja menor', icon: 'payments' }, { id: 'cartera', label: 'Cartera por edades', icon: 'hourglass_bottom' },
        { id: 'deterioro', label: 'Deterioro NIIF', icon: 'trending_down' }, { id: 'planes', label: 'Planes de pago', icon: 'event_repeat' },
        { id: 'sucursales', label: 'Sucursales (agencias)', icon: 'store' },
      ]} />
      <GuiaFlujo
        titulo="Caja menor y NIIF"
        pasos={[
          { n: 1, texto: 'Constituir y reembolsar caja menor', onClick: () => setTab('cajamenor') },
          { n: 2, texto: 'Analizar cartera 30/60/90/180', onClick: () => setTab('cartera') },
          { n: 3, texto: 'Contabilizar deterioro o planes', onClick: () => setTab('deterioro') },
        ]}
        acciones={[
          { label: 'Bancos y conciliación', to: ROUTES.CONT_TESORERIA, icon: 'account_balance' },
          { label: 'Parámetros de deterioro', to: `${ROUTES.CONT_CONFIGURACION}?tab=parametros`, icon: 'tune' },
        ]}
      />
      {tab === 'cajamenor' && <CajaMenor />}
      {tab === 'cartera' && <Cartera />}
      {tab === 'deterioro' && <Deterioro />}
      {tab === 'planes' && <Planes />}
      {tab === 'sucursales' && <Sucursales />}
    </Layout>
  );
};

const esDisponible = (c: { codigo: string }) => c.codigo.startsWith('11');

// ════════════════════════════════════════════════════════════════════════════
function CajaMenor() {
  const m = useMensaje();
  const qc = useQueryClient();
  const { puedeTesoreria, puedeGastoCajaMenor } = usePermisosContables();
  const q = useQuery({ queryKey: ['cont', 'cajamenor'], queryFn: () => cont.get<any[]>('/caja-menor') });
  const [sel, setSel] = useState<any | null>(null);
  const [nueva, setNueva] = useState<any | null>(null);
  const [gasto, setGasto] = useState<any | null>(null);
  const [reembolso, setReembolso] = useState<any | null>(null);
  const gastos = useQuery({ queryKey: ['cont', 'cajamenor', 'gastos', sel?.idcajamenor], queryFn: () => cont.get<any[]>(`/caja-menor/${sel.idcajamenor}/gastos`), enabled: !!sel });
  const reembolsos = useQuery({ queryKey: ['cont', 'cajamenor', 'reembolsos', sel?.idcajamenor], queryFn: () => cont.get<any[]>(`/caja-menor/${sel.idcajamenor}/reembolsos`), enabled: !!sel });
  const inv = () => qc.invalidateQueries({ queryKey: ['cont'] });
  const constituir = useMutation({ mutationFn: () => cont.post('/caja-menor', { ...nueva, idresponsable: nueva.responsable?.idtercero, valorfondo: Number(nueva.valorfondo), topegasto: nueva.topegasto ? Number(nueva.topegasto) : undefined }), onSuccess: (r: any) => { m.ok(`Caja menor constituida (${r.comprobante})`); setNueva(null); inv(); }, onError: (e) => m.err(e) });
  const registrar = useMutation({ mutationFn: () => cont.post(`/caja-menor/${sel.idcajamenor}/gastos`, { ...gasto, idtercero: gasto.tercero?.idtercero, valor: Number(gasto.valor) }), onSuccess: () => { m.ok('Gasto registrado'); setGasto(null); inv(); }, onError: (e) => m.err(e) });
  const anularGasto = useMutation({ mutationFn: (id: number) => cont.patch(`/caja-menor/gastos/${id}/anular`), onSuccess: () => { m.ok('Gasto anulado'); inv(); }, onError: (e) => m.err(e) });
  const reembolsar = useMutation({
    mutationFn: () => cont.post(`/caja-menor/${sel.idcajamenor}/${reembolso.cierre ? 'cierre' : 'reembolso'}`, { fecha: reembolso.fecha, idcuentaorigen: reembolso.idcuentaorigen }),
    onSuccess: (r: any) => { m.ok(`${reembolso.cierre ? 'Caja cerrada' : 'Reembolso'} ${r.comprobante}: ${r.gastos} gasto(s) por ${money(r.total)}`); setReembolso(null); if (reembolso.cierre) setSel(null); inv(); },
    onError: (e) => m.err(e),
  });
  const anularRb = useMutation({ mutationFn: ({ id, motivo }: any) => cont.patch(`/caja-menor/reembolsos/${id}/anular`, { motivo }), onSuccess: () => { m.ok('Reembolso anulado: los gastos vuelven a pendientes'); inv(); }, onError: (e) => m.err(e) });
  return (
    <>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      {!puedeGastoCajaMenor && <BannerSoloLectura />}
      <Card>
        <CardHeader icon="payments" title="Cajas menores">
          {puedeTesoreria && <Btn icon="add" onClick={() => setNueva({ nombre: '', fecha: hoyCO(), valorfondo: '', responsable: null })}>Constituir caja menor</Btn>}
        </CardHeader>
        <p style={{ padding: '0 20px', fontSize: 12, color: '#64748b' }}>El fondo se constituye en 110510 a nombre del responsable. Los gastos quedan pendientes hasta el <b>reembolso</b>, que los contabiliza (gasto contra banco) y repone el fondo. El <b>cierre</b> legaliza los gastos contra el fondo y devuelve el efectivo sobrante.</p>
        <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(c: any) => c.idcajamenor} onFila={setSel} vacio="Sin cajas menores" columnas={[
          { label: 'Caja', render: (c: any) => c.nombre }, { label: 'Responsable', render: (c: any) => c.responsable },
          { label: 'Fondo', align: 'right', render: (c: any) => money(c.valorfondo) }, { label: 'Gastado', align: 'right', render: (c: any) => money(c.gastado) },
          { label: 'Disponible', align: 'right', render: (c: any) => <b>{money(c.disponible)}</b> }, { label: 'Pendientes', align: 'right', render: (c: any) => c.pendientes },
          { label: 'Estado', render: (c: any) => <Badge tone={c.estado === 'ACTIVA' ? 'green' : 'gray'}>{c.estado}</Badge> },
        ]} />
      </Card>
      {sel && (
        <Modal titulo={`Caja menor · ${sel.nombre}`} onClose={() => setSel(null)} ancho={1000}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 12 }}>
            <Kpi label="Fondo" valor={money(sel.valorfondo)} /><Kpi label="Gastos pendientes" valor={money(sel.gastado)} /><Kpi label="Disponible" valor={money(sel.disponible)} tono="#15803d" />
          </div>
          {sel.estado === 'ACTIVA' && puedeGastoCajaMenor && <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginBottom: 10 }}>
            <Btn icon="add" onClick={() => setGasto({ fecha: hoyCO(), valor: '', descripcion: '', idcuentagasto: null, tercero: null })}>Registrar gasto</Btn>
            {puedeTesoreria && <Btn variant="success" icon="currency_exchange" onClick={() => setReembolso({ fecha: hoyCO(), idcuentaorigen: null, cierre: false })}>Reembolsar</Btn>}
            {puedeTesoreria && <Btn variant="danger" icon="lock" onClick={() => setReembolso({ fecha: hoyCO(), idcuentaorigen: null, cierre: true })}>Cerrar caja</Btn>}
          </div>}
          <Tabla cargando={gastos.isLoading} filas={gastos.data ?? []} clave={(g: any) => g.idgasto} vacio="Sin gastos" columnas={[
            { label: 'Fecha', render: (g: any) => String(g.fecha).slice(0, 10) }, { label: 'Descripción', render: (g: any) => g.descripcion },
            { label: 'Tercero', render: (g: any) => g.tercero ?? '—' }, { label: 'Cuenta', render: (g: any) => `${g.cuenta} · ${g.nombrecuenta}` },
            { label: 'Soporte', render: (g: any) => g.soporte ?? '—' }, { label: 'Valor', align: 'right', render: (g: any) => money(g.valor) },
            { label: 'Estado', render: (g: any) => <Badge tone={g.estado === 'PENDIENTE' ? 'amber' : g.estado === 'REEMBOLSADO' ? 'green' : 'red'}>{g.estado}</Badge> },
            { label: '', render: (g: any) => puedeGastoCajaMenor && g.estado === 'PENDIENTE' ? <Btn small variant="ghost" icon="block" title="Anular" onClick={() => anularGasto.mutate(g.idgasto)} /> : null },
          ]} />
          <h4 style={{ fontSize: 13, margin: '14px 0 6px' }}>Reembolsos</h4>
          <Tabla filas={reembolsos.data ?? []} clave={(r: any) => r.idreembolso} vacio="Sin reembolsos" columnas={[
            { label: 'Fecha', render: (r: any) => String(r.fecha).slice(0, 10) }, { label: 'Tipo', render: (r: any) => r.tipo },
            { label: 'Total', align: 'right', render: (r: any) => money(r.total) }, { label: 'Comprobante', render: (r: any) => r.comprobante ?? '—' },
            { label: 'Estado', render: (r: any) => <Badge tone={r.estado === 'VIGENTE' ? 'green' : 'red'}>{r.estado}</Badge> },
            { label: '', render: (r: any) => puedeTesoreria && r.estado === 'VIGENTE' ? <Btn small variant="ghost" icon="undo" title="Anular" onClick={() => { const mo = pedirMotivo('anular el reembolso'); if (mo) anularRb.mutate({ id: r.idreembolso, motivo: mo }); }} /> : null },
          ]} />
        </Modal>
      )}
      {nueva && (
        <Modal titulo="Constituir caja menor" onClose={() => setNueva(null)} ancho={760}>
          <Grid cols={3}>
            <Field label="Nombre" required><input value={nueva.nombre} onChange={(e) => setNueva({ ...nueva, nombre: e.target.value })} style={inputStyle} /></Field>
            <Field label="Responsable" required><TerceroPicker value={nueva.responsable} onChange={(t) => setNueva({ ...nueva, responsable: t })} /></Field>
            <Field label="Fecha" required><input type="date" value={nueva.fecha} onChange={(e) => setNueva({ ...nueva, fecha: e.target.value })} style={inputStyle} /></Field>
            <Field label="Valor del fondo" required><input type="number" min={0} value={nueva.valorfondo} onChange={(e) => setNueva({ ...nueva, valorfondo: e.target.value })} style={inputStyle} /></Field>
            <Field label="Tope por gasto"><input type="number" min={0} value={nueva.topegasto ?? ''} onChange={(e) => setNueva({ ...nueva, topegasto: e.target.value })} style={inputStyle} /></Field>
            <Field label="Centro de costo"><CentroSelect value={nueva.idcentro ?? null} onChange={(id) => setNueva({ ...nueva, idcentro: id })} /></Field>
            <Field label="Sale de (banco o caja)" required><CuentaSelect value={nueva.idcuentaorigen ?? null} onChange={(c) => setNueva({ ...nueva, idcuentaorigen: c?.idcuenta })} filtro={esDisponible} /></Field>
          </Grid>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
            <Btn variant="secondary" onClick={() => setNueva(null)}>Cancelar</Btn>
            <Btn icon="save" disabled={!nueva.nombre || !nueva.responsable || !(Number(nueva.valorfondo) > 0) || !nueva.idcuentaorigen || constituir.isPending} onClick={() => constituir.mutate()}>Constituir</Btn>
          </div>
        </Modal>
      )}
      {gasto && (
        <Modal titulo="Registrar gasto de caja menor" onClose={() => setGasto(null)} ancho={760}>
          <Grid cols={3}>
            <Field label="Fecha" required><input type="date" value={gasto.fecha} onChange={(e) => setGasto({ ...gasto, fecha: e.target.value })} style={inputStyle} /></Field>
            <Field label="Valor" required><input type="number" min={0} value={gasto.valor} onChange={(e) => setGasto({ ...gasto, valor: e.target.value })} style={inputStyle} /></Field>
            <Field label="Soporte (factura/recibo)"><input value={gasto.soporte ?? ''} onChange={(e) => setGasto({ ...gasto, soporte: e.target.value })} style={inputStyle} /></Field>
            <Field label="Descripción" required><input value={gasto.descripcion} onChange={(e) => setGasto({ ...gasto, descripcion: e.target.value })} style={inputStyle} /></Field>
            <Field label="Proveedor / tercero"><TerceroPicker value={gasto.tercero} onChange={(t) => setGasto({ ...gasto, tercero: t })} /></Field>
            <Field label="Cuenta del gasto" required><CuentaSelect value={gasto.idcuentagasto} onChange={(c) => setGasto({ ...gasto, idcuentagasto: c?.idcuenta })} filtro={(c) => /^(5|6|7)/.test(c.codigo)} /></Field>
          </Grid>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
            <Btn variant="secondary" onClick={() => setGasto(null)}>Cancelar</Btn>
            <Btn icon="save" disabled={!(Number(gasto.valor) > 0) || !gasto.descripcion || !gasto.idcuentagasto || registrar.isPending} onClick={() => registrar.mutate()}>Registrar</Btn>
          </div>
        </Modal>
      )}
      {reembolso && (
        <Modal titulo={reembolso.cierre ? 'Cerrar caja menor' : 'Reembolso de caja menor'} onClose={() => setReembolso(null)} ancho={620}>
          <p style={{ fontSize: 12.5, color: '#64748b', marginTop: 0 }}>{reembolso.cierre ? 'Los gastos pendientes se legalizan contra el fondo y el efectivo que sobra vuelve a la cuenta indicada.' : 'Se contabilizan los gastos pendientes y se repone el fondo desde la cuenta indicada.'}</p>
          <Grid cols={2}>
            <Field label="Fecha" required><input type="date" value={reembolso.fecha} onChange={(e) => setReembolso({ ...reembolso, fecha: e.target.value })} style={inputStyle} /></Field>
            <Field label={reembolso.cierre ? 'El sobrante va a' : 'Sale de'} required><CuentaSelect value={reembolso.idcuentaorigen} onChange={(c) => setReembolso({ ...reembolso, idcuentaorigen: c?.idcuenta })} filtro={esDisponible} /></Field>
          </Grid>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
            <Btn variant="secondary" onClick={() => setReembolso(null)}>Cancelar</Btn>
            <Btn variant={reembolso.cierre ? 'danger' : 'success'} icon="task_alt" disabled={!reembolso.idcuentaorigen || reembolsar.isPending} onClick={() => reembolsar.mutate()}>{reembolso.cierre ? 'Cerrar' : 'Reembolsar'}</Btn>
          </div>
        </Modal>
      )}
    </>
  );
}

// ════════════════════════════════════════════════════════════════════════════
const TRAMOS = [['corriente', 'Corriente'], ['d1_30', '1-30'], ['d31_60', '31-60'], ['d61_90', '61-90'], ['d91_180', '91-180'], ['mas180', '> 180']] as const;

function Cartera() {
  const [corte, setCorte] = useState(hoyCO());
  const [filtro, setFiltro] = useState('');
  const q = useQuery({ queryKey: ['cont', 'cartera', 'edades', corte], queryFn: () => cont.get<any>('/cartera/edades', { corte }) });
  const filas = (q.data?.filas ?? []).filter((f: any) => !filtro || `${f.documento} ${f.nombre}`.toLowerCase().includes(filtro.toLowerCase()));
  return (
    <>
      {q.data && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 8, marginBottom: 12 }}>
        {TRAMOS.map(([k, l]) => <Kpi key={k} label={l} valor={money(q.data.totales[k])} tono={k === 'mas180' || k === 'd91_180' ? '#b91c1c' : undefined} />)}
        <Kpi label="Total" valor={money(q.data.totales.saldo)} />
      </div>}
      <Card>
        <CardHeader icon="hourglass_bottom" title="Cartera por edades (30/60/90/180)">
          <input type="date" value={corte} onChange={(e) => setCorte(e.target.value)} style={{ ...inputStyle, width: 160 }} aria-label="Corte" />
          <input placeholder="Buscar tercero…" value={filtro} onChange={(e) => setFiltro(e.target.value)} style={{ ...inputStyle, width: 200 }} />
          <Btn variant="secondary" icon="download" disabled={!filas.length} onClick={() => exportarExcel(`cartera-edades-${corte}`, [{ nombre: 'Edades', filas: filas.map((f: any) => ({ Documento: f.documento, Tercero: f.nombre, ...Object.fromEntries(TRAMOS.map(([k, l]) => [l, f[k]])), 'Saldo a favor': f.saldoAFavor, Saldo: f.saldo, 'Días vencido': f.diasVencido, 'Plan de pagos': f.conPlan ? 'Sí' : '' })) }])}>Excel</Btn>
        </CardHeader>
        <p style={{ padding: '0 20px', fontSize: 12, color: '#64748b' }}>Saldos contables de las cuentas {q.data?.prefijos?.join(', ')} por tercero; cada cargo vence a los {q.data?.plazo ?? 30} días (o en la fecha de su cuota si tiene plan de pagos) y los abonos cancelan primero lo más antiguo. Prefijos y plazo en Configuración › Parámetros (CARTERA_*).</p>
        <Tabla cargando={q.isLoading} filas={filas} clave={(f: any) => f.idtercero} vacio="Sin cartera" columnas={[
          { label: 'Tercero', render: (f: any) => <>{f.documento} · {f.nombre}{f.conPlan && <> <Badge tone="blue">plan</Badge></>}</> },
          ...TRAMOS.map(([k, l]) => ({ label: l, align: 'right' as const, render: (f: any) => (f[k] ? money(f[k]) : '—') })),
          { label: 'Saldo', align: 'right', render: (f: any) => <b>{money(f.saldo)}</b> }, { label: 'Días', align: 'right', render: (f: any) => f.diasVencido || '—' },
        ]} />
      </Card>
    </>
  );
}

// ════════════════════════════════════════════════════════════════════════════
function Deterioro() {
  const m = useMensaje();
  const qc = useQueryClient();
  const [corte, setCorte] = useState(hoyCO());
  const prev = useQuery({ queryKey: ['cont', 'deterioro', 'prev', corte], queryFn: () => cont.get<any>('/cartera/deterioro/previsualizar', { corte }) });
  const hist = useQuery({ queryKey: ['cont', 'deterioro', 'hist'], queryFn: () => cont.get<any[]>('/cartera/deterioro') });
  const ind = useQuery({ queryKey: ['cont', 'deterioro', 'ind'], queryFn: () => cont.get<any[]>('/cartera/deterioro/individual') });
  const [nuevoInd, setNuevoInd] = useState<any | null>(null);
  const inv = () => qc.invalidateQueries({ queryKey: ['cont'] });
  const contabilizar = useMutation({ mutationFn: () => cont.post('/cartera/deterioro', { corte }), onSuccess: (r: any) => { m.ok(`Deterioro ${r.comprobante}: ajuste ${money(r.ajuste)} en ${r.terceros} tercero(s)`); inv(); }, onError: (e) => m.err(e) });
  const anular = useMutation({ mutationFn: ({ id, motivo }: any) => cont.patch(`/cartera/deterioro/${id}/anular`, { motivo }), onSuccess: () => { m.ok('Deterioro anulado'); inv(); }, onError: (e) => m.err(e) });
  const guardarInd = useMutation({ mutationFn: (d: any) => cont.put('/cartera/deterioro/individual', d), onSuccess: () => { m.ok('Evaluación individual guardada'); setNuevoInd(null); inv(); }, onError: (e) => m.err(e) });
  const p = prev.data;
  return (
    <>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      {p && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 12 }}>
        <Kpi label="Deterioro requerido" valor={money(p.requerido)} /><Kpi label="Registrado" valor={money(p.anterior)} />
        <Kpi label="Ajuste a contabilizar" valor={money(p.ajuste)} tono={p.ajuste > 0 ? '#b91c1c' : p.ajuste < 0 ? '#15803d' : undefined} />
      </div>}
      <Card>
        <CardHeader icon="trending_down" title="Deterioro de cartera (NIIF)">
          <input type="date" value={corte} onChange={(e) => setCorte(e.target.value)} style={{ ...inputStyle, width: 160 }} aria-label="Corte" />
          <Btn variant="secondary" icon="person_search" onClick={() => setNuevoInd({ tercero: null, porcentaje: '', motivo: '' })}>Evaluación individual</Btn>
          <Btn variant="success" icon="task_alt" disabled={!p || Math.abs(p.ajuste) < 0.01 || contabilizar.isPending} onClick={() => { if (window.confirm(`¿Contabilizar el ajuste de ${money(p.ajuste)}?`)) contabilizar.mutate(); }}>Contabilizar ajuste</Btn>
        </CardHeader>
        <p style={{ padding: '0 20px', fontSize: 12, color: '#64748b' }}>Matriz por edades: {p && TRAMOS.map(([k, l]) => `${l} ${p.porcentajes[k]} %`).join(' · ')} (parámetros DETERIORO_PORC_*). Un tercero con evaluación individual usa su propio porcentaje. El aumento va al gasto 519910 y la disminución a la recuperación 425050; el acumulado queda en 139905.</p>
        <Tabla cargando={prev.isLoading} filas={p?.filas ?? []} clave={(f: any) => f.idtercero} vacio="Sin cartera vencida que deteriorar" columnas={[
          { label: 'Tercero', render: (f: any) => `${f.documento ?? ''} · ${f.nombre ?? ''}` }, { label: 'Saldo', align: 'right', render: (f: any) => money(f.saldo) },
          { label: '> 90 días', align: 'right', render: (f: any) => money(Number(f.d91_180 || 0) + Number(f.mas180 || 0)) },
          { label: 'Método', render: (f: any) => <Badge tone={f.metodo === 'INDIVIDUAL' ? 'amber' : 'gray'}>{f.metodo === 'INDIVIDUAL' ? 'Individual' : 'Matriz'}</Badge> },
          { label: 'Requerido', align: 'right', render: (f: any) => money(f.requerido) }, { label: 'Registrado', align: 'right', render: (f: any) => money(f.anterior) },
          { label: 'Ajuste', align: 'right', render: (f: any) => <b style={{ color: f.ajuste > 0 ? '#b91c1c' : f.ajuste < 0 ? '#15803d' : undefined }}>{money(f.ajuste)}</b> },
        ]} />
      </Card>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginTop: 14 }}>
        <Card>
          <CardHeader icon="history" title="Ajustes registrados" />
          <Tabla filas={hist.data ?? []} clave={(d: any) => d.iddeterioro} vacio="Sin ajustes" columnas={[
            { label: 'Corte', render: (d: any) => String(d.fechacorte).slice(0, 10) }, { label: 'Ajuste', align: 'right', render: (d: any) => money(d.ajuste) },
            { label: 'Comprobante', render: (d: any) => d.comprobante ?? '—' }, { label: 'Estado', render: (d: any) => <Badge tone={d.estado === 'VIGENTE' ? 'green' : 'red'}>{d.estado}</Badge> },
            { label: '', render: (d: any) => d.estado === 'VIGENTE' ? <Btn small variant="ghost" icon="undo" title="Anular" onClick={() => { const mo = pedirMotivo('anular el ajuste de deterioro'); if (mo) anular.mutate({ id: d.iddeterioro, motivo: mo }); }} /> : null },
          ]} />
        </Card>
        <Card>
          <CardHeader icon="person_search" title="Evaluaciones individuales" />
          <Tabla filas={ind.data ?? []} clave={(d: any) => d.idtercero} vacio="Sin evaluaciones" columnas={[
            { label: 'Tercero', render: (d: any) => d.nombre }, { label: '%', align: 'right', render: (d: any) => `${Number(d.porcentaje)} %` }, { label: 'Motivo', render: (d: any) => d.motivo },
            { label: '', render: (d: any) => <Btn small variant="ghost" icon="delete" title="Quitar" onClick={() => guardarInd.mutate({ idtercero: d.idtercero, porcentaje: null })} /> },
          ]} />
        </Card>
      </div>
      {nuevoInd && (
        <Modal titulo="Evaluación individual de deterioro" onClose={() => setNuevoInd(null)} ancho={640}>
          <Grid cols={2}>
            <Field label="Tercero" required><TerceroPicker value={nuevoInd.tercero} onChange={(t) => setNuevoInd({ ...nuevoInd, tercero: t })} /></Field>
            <Field label="Porcentaje de deterioro" required><input type="number" min={0} max={100} value={nuevoInd.porcentaje} onChange={(e) => setNuevoInd({ ...nuevoInd, porcentaje: e.target.value })} style={inputStyle} /></Field>
            <Field label="Motivo" required><input value={nuevoInd.motivo} onChange={(e) => setNuevoInd({ ...nuevoInd, motivo: e.target.value })} style={inputStyle} placeholder="Cobro jurídico, reestructuración…" /></Field>
          </Grid>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
            <Btn variant="secondary" onClick={() => setNuevoInd(null)}>Cancelar</Btn>
            <Btn icon="save" disabled={!nuevoInd.tercero || nuevoInd.porcentaje === '' || !nuevoInd.motivo} onClick={() => guardarInd.mutate({ idtercero: nuevoInd.tercero.idtercero, porcentaje: Number(nuevoInd.porcentaje), motivo: nuevoInd.motivo })}>Guardar</Btn>
          </div>
        </Modal>
      )}
    </>
  );
}

// ════════════════════════════════════════════════════════════════════════════
function Planes() {
  const m = useMensaje();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['cont', 'planes'], queryFn: () => cont.get<any[]>('/cartera/planes') });
  const [form, setForm] = useState<any | null>(null);
  const [sim, setSim] = useState<any | null>(null);
  const [ver, setVer] = useState<any | null>(null);
  const [per, setPer] = useState({ anio: Number(hoyCO().slice(0, 4)), mes: Number(hoyCO().slice(5, 7)) });
  const inv = () => qc.invalidateQueries({ queryKey: ['cont'] });
  const cuerpo = () => ({ ...form, idtercero: form.tercero?.idtercero, valor: Number(form.valor), cuotas: Number(form.cuotas), tasamensual: Number(form.tasamensual || 0), periodicidaddias: Number(form.periodicidaddias || 30) });
  const simular = useMutation({ mutationFn: () => cont.post('/cartera/planes/simular', cuerpo()), onSuccess: setSim, onError: (e) => m.err(e) });
  const crear = useMutation({ mutationFn: () => cont.post('/cartera/planes', cuerpo()), onSuccess: (r: any) => { m.ok(`Plan #${r.idplan} creado con ${r.cuotas} cuota(s)${r.comprobanteNiif ? ` · financiación implícita ${money(r.descuentoNiif)} (${r.comprobanteNiif})` : ''}`); setForm(null); setSim(null); inv(); }, onError: (e) => m.err(e) });
  const anular = useMutation({ mutationFn: ({ id, motivo }: any) => cont.patch(`/cartera/planes/${id}/anular`, { motivo }), onSuccess: () => { m.ok('Plan anulado'); setVer(null); inv(); }, onError: (e) => m.err(e) });
  const causar = useMutation({ mutationFn: () => cont.post('/cartera/planes/causar', per), onSuccess: (r: any) => { m.ok(r.comprobante ? `${r.comprobante}: intereses ${money(r.intereses)}, amortización NIIF ${money(r.amortizacion)}` : r.mensaje); inv(); }, onError: (e) => m.err(e) });
  return (
    <>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Card>
        <CardHeader icon="event_repeat" title="Planes de pago de cartera">
          <select value={per.mes} onChange={(e) => setPer({ ...per, mes: Number(e.target.value) })} style={{ ...inputStyle, width: 90 }} aria-label="Mes">{MESES.map((x, i) => <option key={x} value={i + 1}>{x}</option>)}</select>
          <input type="number" value={per.anio} onChange={(e) => setPer({ ...per, anio: Number(e.target.value) })} style={{ ...inputStyle, width: 90 }} aria-label="Año" />
          <Btn variant="secondary" icon="calculate" disabled={causar.isPending} onClick={() => causar.mutate()}>Causar intereses del mes</Btn>
          <Btn icon="add" onClick={() => { setSim(null); setForm({ tercero: null, descripcion: '', fecha: hoyCO(), valor: '', cuotas: 12, tasamensual: 0, periodicidaddias: 30, idcuentacartera: null, niif: true }); }}>Nuevo plan</Btn>
        </CardHeader>
        <p style={{ padding: '0 20px', fontSize: 12, color: '#64748b' }}>Refinancia la deuda de un tercero en cuotas (cuota fija). Si el plazo pasa de un año y la tasa pactada es menor que la de mercado (NIIF_TASA_MERCADO_EA), la cartera se mide a valor presente: la diferencia se registra como menor ingreso y se reconoce como interés implícito mes a mes.</p>
        <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(p: any) => p.idplan} onFila={setVer} vacio="Sin planes de pago" columnas={[
          { label: 'Tercero', render: (p: any) => p.nombre }, { label: 'Plan', render: (p: any) => p.descripcion }, { label: 'Fecha', render: (p: any) => p.fecha },
          { label: 'Valor', align: 'right', render: (p: any) => money(p.valor) }, { label: 'Cuotas', align: 'right', render: (p: any) => p.cuotas },
          { label: 'Pagado', align: 'right', render: (p: any) => money(p.pagado) }, { label: 'Saldo', align: 'right', render: (p: any) => <b>{money(p.saldo)}</b> },
          { label: 'Vencidas', align: 'right', render: (p: any) => p.vencidas ? <Badge tone="red">{p.vencidas}</Badge> : '—' },
          { label: 'NIIF', align: 'right', render: (p: any) => (Number(p.descuentoniif) ? money(p.descuentoniif) : '—') },
          { label: 'Estado', render: (p: any) => <Badge tone={p.estado === 'ACTIVO' ? 'green' : 'red'}>{p.estado}</Badge> },
        ]} />
      </Card>
      {form && (
        <Modal titulo="Nuevo plan de pagos" onClose={() => setForm(null)} ancho={980}>
          <Grid cols={4}>
            <Field label="Tercero" required><TerceroPicker value={form.tercero} onChange={(t) => setForm({ ...form, tercero: t })} /></Field>
            <Field label="Cuenta de cartera" required><CuentaSelect value={form.idcuentacartera} onChange={(c) => setForm({ ...form, idcuentacartera: c?.idcuenta })} filtro={(c) => c.codigo.startsWith('13')} /></Field>
            <Field label="Descripción" required><input value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} style={inputStyle} /></Field>
            <Field label="Fecha del acuerdo" required><input type="date" value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })} style={inputStyle} /></Field>
            <Field label="Valor a financiar" required><input type="number" min={0} value={form.valor} onChange={(e) => setForm({ ...form, valor: e.target.value })} style={inputStyle} /></Field>
            <Field label="Cuotas" required><input type="number" min={1} max={360} value={form.cuotas} onChange={(e) => setForm({ ...form, cuotas: e.target.value })} style={inputStyle} /></Field>
            <Field label="Tasa mensual (%)"><input type="number" min={0} step="0.01" value={form.tasamensual} onChange={(e) => setForm({ ...form, tasamensual: e.target.value })} style={inputStyle} /></Field>
            <Field label="Cada (días)"><input type="number" min={1} value={form.periodicidaddias} onChange={(e) => setForm({ ...form, periodicidaddias: e.target.value })} style={inputStyle} /></Field>
          </Grid>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
            <Btn variant="secondary" icon="calculate" disabled={!(Number(form.valor) > 0) || simular.isPending} onClick={() => simular.mutate()}>Simular</Btn>
          </div>
          {sim && <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, margin: '12px 0' }}>
              <Kpi label="Cuota" valor={money(sim.plan[0]?.valor)} /><Kpi label="Intereses" valor={money(sim.totalIntereses)} /><Kpi label="Total a pagar" valor={money(sim.totalPagar)} />
              <Kpi label="Financiación implícita" valor={sim.financiacionImplicita.aplica ? money(sim.financiacionImplicita.descuento) : 'No aplica'} tono={sim.financiacionImplicita.aplica ? '#b45309' : undefined} />
            </div>
            <p style={{ fontSize: 12, color: '#64748b' }}>{sim.financiacionImplicita.nota}{sim.financiacionImplicita.aplica ? ` Valor presente ${money(sim.financiacionImplicita.valorPresente)} a ${sim.financiacionImplicita.tasaMercadoEa} % E.A.` : ''}</p>
            <div style={{ maxHeight: 240, overflowY: 'auto' }}>
              <Tabla filas={sim.plan} clave={(x: any) => x.numero} columnas={[
                { label: 'N.º', render: (x: any) => x.numero }, { label: 'Fecha', render: (x: any) => x.fecha }, { label: 'Capital', align: 'right', render: (x: any) => money(x.capital) },
                { label: 'Interés', align: 'right', render: (x: any) => money(x.interes) }, { label: 'Cuota', align: 'right', render: (x: any) => money(x.valor) }, { label: 'Saldo', align: 'right', render: (x: any) => money(x.saldo) },
              ]} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
              <Btn variant="secondary" onClick={() => setForm(null)}>Cancelar</Btn>
              <Btn icon="save" disabled={!form.tercero || !form.idcuentacartera || !form.descripcion || crear.isPending} onClick={() => crear.mutate()}>Crear plan</Btn>
            </div>
          </>}
        </Modal>
      )}
      {ver && (
        <Modal titulo={`Plan #${ver.idplan} · ${ver.nombre}`} onClose={() => setVer(null)} ancho={900}>
          <Tabla filas={ver.cuotas} clave={(x: any) => x.numero} columnas={[
            { label: 'N.º', render: (x: any) => x.numero }, { label: 'Vence', render: (x: any) => x.fecha }, { label: 'Cuota', align: 'right', render: (x: any) => money(x.valor) },
            { label: 'Pagado', align: 'right', render: (x: any) => money(x.pagado) }, { label: 'Pendiente', align: 'right', render: (x: any) => money(x.pendiente) },
            { label: 'Estado', render: (x: any) => <Badge tone={x.estado === 'PAGADA' ? 'green' : x.estado === 'VENCIDA' ? 'red' : x.estado === 'ABONADA' ? 'amber' : 'gray'}>{x.estado}</Badge> },
          ]} />
          {ver.estado === 'ACTIVO' && <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
            <Btn variant="danger" icon="block" onClick={() => { const mo = pedirMotivo('anular el plan de pagos (se reversan sus intereses y el ajuste NIIF)'); if (mo) anular.mutate({ id: ver.idplan, motivo: mo }); }}>Anular plan</Btn>
          </div>}
        </Modal>
      )}
    </>
  );
}

// ════════════════════════════════════════════════════════════════════════════
function Sucursales() {
  const m = useMensaje();
  const qc = useQueryClient();
  const [desde, setDesde] = useState(inicioMes());
  const [hasta, setHasta] = useState(hoyCO());
  const ags = useQuery({ queryKey: ['cont', 'agencias'], queryFn: () => cont.get<any[]>('/agencias') });
  const res = useQuery({ queryKey: ['cont', 'agencias', 'resultados', desde, hasta], queryFn: () => cont.get<any>('/agencias/resultados', { desde, hasta }) });
  const cajas = useQuery({ queryKey: ['cont', 'agencias', 'cajas'], queryFn: () => cont.get<any[]>('/agencias/cajas') });
  const asignar = useMutation({ mutationFn: ({ idcaja, idagencia }: any) => cont.put(`/agencias/cajas/${idcaja}`, { idagencia }), onSuccess: () => { m.ok('Agencia de la caja actualizada'); qc.invalidateQueries({ queryKey: ['cont', 'agencias'] }); }, onError: (e) => m.err(e) });
  return (
    <>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Card>
        <CardHeader icon="store" title="Resultados por sucursal">
          <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} style={{ ...inputStyle, width: 150 }} aria-label="Desde" />
          <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} style={{ ...inputStyle, width: 150 }} aria-label="Hasta" />
        </CardHeader>
        <p style={{ padding: '0 20px', fontSize: 12, color: '#64748b' }}>Cada comprobante queda en la agencia del tiquete o de la caja donde se registró. Los libros y estados financieros se pueden filtrar por sucursal con el selector de esas páginas.</p>
        <Tabla cargando={res.isLoading} filas={res.data?.agencias ?? []} clave={(a: any) => a.idagencia ?? 0} vacio="Sin movimientos" columnas={[
          { label: 'Sucursal', render: (a: any) => a.agencia }, { label: 'Ingresos', align: 'right', render: (a: any) => money(a.ingresos) },
          { label: 'Costos', align: 'right', render: (a: any) => money(a.costos) }, { label: 'Gastos', align: 'right', render: (a: any) => money(a.gastos) },
          { label: 'Resultado', align: 'right', render: (a: any) => <b style={{ color: a.resultado < 0 ? '#b91c1c' : undefined }}>{money(a.resultado)}</b> },
          { label: 'Comprobantes', align: 'right', render: (a: any) => a.comprobantes },
        ]} />
      </Card>
      <Card style={{ marginTop: 14 }}>
        <CardHeader icon="point_of_sale" title="Agencia de cada caja" />
        <Tabla cargando={cajas.isLoading} filas={cajas.data ?? []} clave={(c: any) => c.idcaja} vacio="Sin cajas" columnas={[
          { label: 'Caja', render: (c: any) => `${c.codigo} · ${c.nombre}` }, { label: 'Sede', render: (c: any) => c.sede ?? '—' },
          { label: 'Agencia', render: (c: any) => (
            <select value={c.idagencia ?? ''} onChange={(e) => asignar.mutate({ idcaja: c.idcaja, idagencia: e.target.value ? Number(e.target.value) : null })} style={{ ...inputStyle, width: 220 }} aria-label="Agencia">
              <option value="">— Sin agencia —</option>
              {(ags.data ?? []).map((a: any) => <option key={a.idagencia} value={a.idagencia}>{a.nombre}</option>)}
            </select>) },
          { label: 'Estado', render: (c: any) => <Badge tone={c.activa ? 'green' : 'gray'}>{c.activa ? 'Activa' : 'Inactiva'}</Badge> },
        ]} />
      </Card>
    </>
  );
}
