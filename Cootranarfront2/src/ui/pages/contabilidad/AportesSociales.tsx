import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cont, type Tercero } from '../../../infrastructure/services/contabilidadApi';
import {
  Alerta, Badge, BannerSoloLectura, Btn, Card, CardHeader, CuentaSelect, Field, Grid, Kpi, Modal, Tabla, TerceroPicker,
  escHtml, exportarExcel, hoyCO, imprimirDocumento, inputStyle, money, pedirMotivo, tablaHtml, useMensaje, usePermisosContables,
} from './contUi';

/**
 * Aportes sociales de los asociados (capital social, Ley 79 de 1988): saldo por asociado tomado del
 * libro mayor (incluye el aporte a capital descontado en la liquidación a propietarios), registro de
 * aportes, devoluciones por retiro y revalorización anual con el fondo que destina la asamblea.
 */
const ORIGEN: Record<string, string> = { APORTE_SOCIAL: 'Aporte', DEVOLUCION_APORTE: 'Devolución', REVALORIZACION_APORTES: 'Revalorización' };

export function AportesSociales() {
  const m = useMensaje();
  const qc = useQueryClient();
  const { puedeTesoreria, puedeContabilizar } = usePermisosContables();
  const [hasta, setHasta] = useState(hoyCO());
  const [filtro, setFiltro] = useState('');
  const [form, setForm] = useState<any | null>(null);
  const [verMov, setVerMov] = useState<any | null>(null);
  const [revalorizar, setRevalorizar] = useState(false);
  const q = useQuery({ queryKey: ['cont', 'aportes', hasta], queryFn: () => cont.get<any>('/aportes', { hasta }) });
  const ops = useQuery({ queryKey: ['cont', 'aportes', 'operaciones'], queryFn: () => cont.get<any[]>('/aportes/operaciones') });
  const inv = () => qc.invalidateQueries({ queryKey: ['cont'] });

  const guardar = useMutation({
    mutationFn: () => cont.post<any>(form.tipo === 'APORTE' ? '/aportes' : '/aportes/devoluciones', {
      idtercero: form.tercero?.idtercero, fecha: form.fecha, valor: Number(form.valor), clase: form.clase,
      idcuentacontra: form.idcuentacontra ?? undefined, descripcion: form.descripcion || undefined,
    }),
    onSuccess: (r) => { m.ok(`${form.tipo === 'APORTE' ? 'Aporte' : 'Devolución'} registrada (${r.comprobante})`); setForm(null); inv(); },
    onError: (e) => m.err(e),
  });
  const anular = useMutation({
    mutationFn: ({ id, motivo }: { id: number; motivo: string }) => cont.patch<any>(`/aportes/operaciones/${id}/anular`, { motivo }),
    onSuccess: (r) => { m.ok(`Operación anulada (${r.reverso})`); inv(); }, onError: (e) => m.err(e),
  });

  const d = q.data;
  const t = filtro.trim().toLowerCase();
  const filas = (d?.asociados ?? []).filter((a: any) => !t || `${a.documento} ${a.nombre}`.toLowerCase().includes(t));
  const excel = () => exportarExcel(`aportes_sociales_${hasta}`, [{
    nombre: 'Aportes', filas: filas.map((a: any) => ({ Documento: a.documento, Asociado: a.nombre, Ordinarios: a.ordinario, Extraordinarios: a.extraordinario, Total: a.saldo, 'Primer aporte': a.primeraporte })),
  }]);
  const nuevo = (tipo: 'APORTE' | 'DEVOLUCION', a?: any) => setForm({
    tipo, tercero: a ? { idtercero: a.idtercero, documento: a.documento, nombre: a.nombre } : null, fecha: hoyCO(),
    valor: tipo === 'DEVOLUCION' && a ? a.ordinario : '', clase: 'ORDINARIO', idcuentacontra: null, descripcion: '',
  });

  return (
    <>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      {!puedeTesoreria && <BannerSoloLectura />}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12, marginBottom: 14 }}>
        <Kpi label="Capital social (aportes)" valor={d ? money(d.total) : '—'} tono="#0D3B8E" />
        <Kpi label="Asociados con aportes" valor={d ? d.asociados.length : '—'} />
        <Kpi label="Fondo para revalorización" valor={d ? (d.fondoRevalorizacion === null ? 'Sin cuenta' : money(d.fondoRevalorizacion)) : '—'} />
      </div>
      <Card>
        <CardHeader icon="savings" title="Aportes sociales por asociado">
          <input type="date" value={hasta} max={hoyCO()} onChange={(e) => setHasta(e.target.value)} style={{ ...inputStyle, width: 150 }} aria-label="Saldo a la fecha" />
          <input value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Buscar asociado…" style={{ ...inputStyle, width: 200 }} />
          <Btn small variant="secondary" icon="download" disabled={!filas.length} onClick={excel}>Excel</Btn>
          {puedeContabilizar && <Btn small variant="secondary" icon="trending_up" onClick={() => setRevalorizar(true)}>Revalorizar</Btn>}
          {puedeTesoreria && <Btn small icon="add" onClick={() => nuevo('APORTE')}>Registrar aporte</Btn>}
        </CardHeader>
        <p style={{ padding: '0 20px', fontSize: 12, color: '#64748b' }}>Saldos tomados de la contabilidad: incluyen el aporte a capital que se descuenta en cada liquidación a propietarios. Si falta la cuenta o el tipo de comprobante AS, ejecute <code>scripts/migracion_aportes_sociales.sql</code>.</p>
        <Tabla cargando={q.isLoading} filas={filas} clave={(a: any) => a.idtercero} vacio="Sin asociados con aportes a la fecha" columnas={[
          { label: 'Asociado', render: (a: any) => <><b>{a.nombre}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>{a.documento}</div></> },
          { label: 'Ordinarios', align: 'right', render: (a: any) => money(a.ordinario) },
          { label: 'Extraordinarios', align: 'right', render: (a: any) => (a.extraordinario ? money(a.extraordinario) : '—') },
          { label: 'Total', align: 'right', render: (a: any) => <b>{money(a.saldo)}</b> },
          { label: 'Desde', render: (a: any) => a.primeraporte?.slice(0, 10) ?? '—' },
          { label: '', align: 'right', render: (a: any) => (
            <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
              <Btn small variant="ghost" icon="receipt_long" title="Movimientos" onClick={() => setVerMov(a)} />
              {puedeTesoreria && <Btn small variant="ghost" icon="add_card" title="Registrar aporte" onClick={() => nuevo('APORTE', a)} />}
              {puedeTesoreria && <Btn small variant="ghost" icon="person_remove" title="Devolver aportes (retiro)" onClick={() => nuevo('DEVOLUCION', a)} />}
            </div>) },
        ]} />
      </Card>

      <Card style={{ marginTop: 14 }}>
        <CardHeader icon="history" title="Operaciones registradas" />
        <Tabla cargando={ops.isLoading} filas={ops.data ?? []} clave={(o: any) => o.idcomprobante} vacio="Aún no hay operaciones de aportes" columnas={[
          { label: 'Fecha', render: (o: any) => o.fecha.slice(0, 10) },
          { label: 'Comprobante', render: (o: any) => o.comprobante },
          { label: 'Tipo', render: (o: any) => ORIGEN[o.origen] ?? o.origen },
          { label: 'Descripción', render: (o: any) => <span style={{ fontSize: 12 }}>{o.descripcion}</span> },
          { label: 'Asociados', align: 'right', render: (o: any) => o.asociados },
          { label: 'Valor', align: 'right', render: (o: any) => money(o.valor) },
          { label: 'Estado', render: (o: any) => <Badge tone={o.estado === 'CONTABILIZADO' ? 'green' : 'gray'}>{o.estado === 'REVERSADO' ? 'Anulado' : o.estado}</Badge> },
          { label: '', align: 'right', render: (o: any) => puedeContabilizar && o.estado === 'CONTABILIZADO' && (
            <Btn small variant="ghost" icon="undo" title="Anular (reverso)" disabled={anular.isPending}
              onClick={() => { const mo = pedirMotivo('anular la operación de aportes'); if (mo) anular.mutate({ id: o.idcomprobante, motivo: mo }); }} />) },
        ]} />
      </Card>

      {form && (
        <Modal titulo={form.tipo === 'APORTE' ? 'Registrar aporte social' : 'Devolución de aportes'} onClose={() => setForm(null)} ancho={720}>
          <Grid cols={2}>
            <Field label="Asociado" required><TerceroPicker value={form.tercero as Tercero | null} onChange={(t) => setForm({ ...form, tercero: t })} /></Field>
            <Field label="Fecha" required><input type="date" value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })} style={inputStyle} /></Field>
            <Field label="Valor" required><input type="number" min={0} value={form.valor} onChange={(e) => setForm({ ...form, valor: e.target.value })} style={inputStyle} /></Field>
            <Field label="Clase">
              <select value={form.clase} onChange={(e) => setForm({ ...form, clase: e.target.value })} style={inputStyle}>
                <option value="ORDINARIO">Ordinario</option><option value="EXTRAORDINARIO">Extraordinario</option>
              </select>
            </Field>
          </Grid>
          <Field label={form.tipo === 'APORTE' ? 'Cuenta donde se recibe (caja, banco o cuenta por cobrar)' : 'Cuenta con que se paga (vacío: queda por pagar en 23809505)'} required={form.tipo === 'APORTE'} style={{ marginTop: 12 }}>
            <CuentaSelect value={form.idcuentacontra} onChange={(c) => setForm({ ...form, idcuentacontra: c?.idcuenta ?? null })} />
          </Field>
          <Field label="Descripción" style={{ marginTop: 12 }}><input value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} style={inputStyle} placeholder={form.tipo === 'APORTE' ? 'Ej. Aporte de vinculación' : 'Ej. Retiro voluntario · acta 12'} /></Field>
          {form.tipo === 'DEVOLUCION' && <p style={{ fontSize: 12, color: '#b45309' }}>Antes de devolver, verifique que el asociado no tenga obligaciones pendientes y que la cooperativa no tenga pérdidas que deban afectar los aportes (Ley 79/1988, art. 52).</p>}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
            <Btn variant="secondary" onClick={() => setForm(null)}>Cancelar</Btn>
            <Btn icon="save" disabled={!form.tercero || !(Number(form.valor) > 0) || !form.fecha || (form.tipo === 'APORTE' && !form.idcuentacontra) || guardar.isPending} onClick={() => guardar.mutate()}>Registrar</Btn>
          </div>
        </Modal>
      )}
      {verMov && <MovimientosAportes asociado={verMov} hasta={hasta} onClose={() => setVerMov(null)} />}
      {revalorizar && <Revalorizacion onClose={() => setRevalorizar(false)} ok={(t) => { m.ok(t); inv(); }} err={m.err} />}
    </>
  );
}

function MovimientosAportes({ asociado, hasta, onClose }: { asociado: any; hasta: string; onClose: () => void }) {
  const q = useQuery({ queryKey: ['cont', 'aportes', 'mov', asociado.idtercero, hasta], queryFn: () => cont.get<any>(`/aportes/${asociado.idtercero}/movimientos`, { hasta }) });
  const d = q.data;
  const imprimir = () => d && imprimirDocumento(`Aportes ${d.tercero.nombre}`, `
    <h1>Certificado de aportes sociales</h1>
    <h2>${escHtml(d.tercero.nombre)} · ${escHtml(d.tercero.documento)}</h2>
    <div class="muted">Movimientos hasta ${escHtml(d.hasta)}</div>
    ${tablaHtml([{ t: 'Fecha' }, { t: 'Comprobante' }, { t: 'Detalle' }, { t: 'Retiros', r: true }, { t: 'Aportes', r: true }, { t: 'Saldo', r: true }],
      d.movimientos.map((x: any) => [x.fecha.slice(0, 10), x.comprobante, x.detalle ?? '', x.debito ? money(x.debito) : '', x.credito ? money(x.credito) : '', money(x.saldo)]),
      ['Saldo de aportes', '', '', '', '', money(d.saldoFinal)])}`);
  return (
    <Modal titulo={`Aportes · ${asociado.nombre}`} onClose={onClose} ancho={950}>
      <Tabla cargando={q.isLoading} filas={d?.movimientos ?? []} clave={(x: any) => `${x.idcomprobante}-${x.cuenta}-${x.debito}-${x.credito}`} vacio="Sin movimientos" columnas={[
        { label: 'Fecha', render: (x: any) => x.fecha.slice(0, 10) },
        { label: 'Comprobante', render: (x: any) => x.comprobante },
        { label: 'Detalle', render: (x: any) => <span style={{ fontSize: 12 }}>{x.detalle}</span> },
        { label: 'Retiros', align: 'right', render: (x: any) => (x.debito ? money(x.debito) : '') },
        { label: 'Aportes', align: 'right', render: (x: any) => (x.credito ? money(x.credito) : '') },
        { label: 'Saldo', align: 'right', render: (x: any) => <b>{money(x.saldo)}</b> },
      ]} />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
        <span>Saldo: <b>{d ? money(d.saldoFinal) : '—'}</b></span>
        <Btn icon="print" disabled={!d} onClick={imprimir}>Imprimir certificado</Btn>
      </div>
    </Modal>
  );
}

function Revalorizacion({ onClose, ok, err }: { onClose: () => void; ok: (t: string) => void; err: (e: unknown) => void }) {
  const anioPasado = Number(hoyCO().slice(0, 4)) - 1;
  const [f, setF] = useState({ anio: anioPasado, porcentaje: '', fecha: hoyCO(), acta: '', ipc: '' });
  const [vista, setVista] = useState<any | null>(null);
  const cuerpo = () => ({ anio: Number(f.anio), porcentaje: Number(f.porcentaje), fecha: f.fecha, acta: f.acta });
  const calcular = useMutation({ mutationFn: () => cont.post<any>('/aportes/revalorizacion/previsualizar', cuerpo()), onSuccess: setVista, onError: (e) => { setVista(null); err(e); } });
  const ipc = useMutation({ mutationFn: () => cont.put(`/aportes/ipc/${f.anio}`, { valor: Number(f.ipc) }), onSuccess: () => { ok(`IPC ${f.anio} guardado`); setVista(null); }, onError: err });
  const registrar = useMutation({ mutationFn: () => cont.post<any>('/aportes/revalorizacion', cuerpo()), onSuccess: (r) => { ok(`Aportes revalorizados (${r.comprobante}): ${money(r.total)} a ${r.detalle.length} asociado(s)`); onClose(); }, onError: err });
  return (
    <Modal titulo="Revalorización de aportes sociales" onClose={onClose} ancho={900}>
      <p style={{ fontSize: 12.5, color: '#475569', marginTop: 0 }}>Se reconoce a cada asociado un porcentaje de su saldo de aportes ordinarios al 31 de diciembre del año, con cargo al fondo para revalorización que aprobó la asamblea en la aplicación del excedente. El porcentaje no puede superar el IPC del año (Ley 79/1988, art. 54). Si el fondo no alcanza, se reparte en proporción a los saldos.</p>
      <Grid cols={4}>
        <Field label="Año de los aportes" required><input type="number" value={f.anio} onChange={(e) => { setF({ ...f, anio: Number(e.target.value) }); setVista(null); }} style={inputStyle} /></Field>
        <Field label="Porcentaje (%)" required><input type="number" step="0.01" min={0} value={f.porcentaje} onChange={(e) => { setF({ ...f, porcentaje: e.target.value }); setVista(null); }} style={inputStyle} /></Field>
        <Field label="Fecha del registro" required><input type="date" value={f.fecha} onChange={(e) => { setF({ ...f, fecha: e.target.value }); setVista(null); }} style={inputStyle} /></Field>
        <Field label="Acta de asamblea" required><input value={f.acta} onChange={(e) => setF({ ...f, acta: e.target.value })} style={inputStyle} placeholder="Ej. Acta 45 de 2027" /></Field>
      </Grid>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, marginTop: 10 }}>
        <Field label={`IPC ${f.anio} (DANE, %)`}><input type="number" step="0.01" min={0} value={f.ipc} onChange={(e) => setF({ ...f, ipc: e.target.value })} style={{ ...inputStyle, width: 140 }} /></Field>
        <Btn small variant="secondary" icon="save" disabled={!(Number(f.ipc) > 0) || ipc.isPending} onClick={() => ipc.mutate()}>Guardar IPC</Btn>
        <div style={{ flex: 1 }} />
        <Btn variant="secondary" icon="calculate" disabled={!(Number(f.porcentaje) > 0) || calcular.isPending} onClick={() => calcular.mutate()}>Calcular</Btn>
      </div>
      {vista && (
        <div style={{ marginTop: 14 }}>
          {vista.ipc === null && <p style={{ fontSize: 12.5, color: '#b45309' }}>No hay IPC registrado para {vista.anio}: el porcentaje no se está validando contra el tope legal. Guárdelo arriba.</p>}
          {vista.yaRevalorizado && <p style={{ fontSize: 12.5, color: '#b91c1c' }}>Los aportes de {vista.anio} ya se revalorizaron ({vista.yaRevalorizado}). Anule esa operación para repetirla.</p>}
          {vista.ajustadoAlFondo && <p style={{ fontSize: 12.5, color: '#b45309' }}>El fondo ({money(vista.fondo)}) no alcanza para el {vista.porcentaje} % ({money(vista.totalPedido)}): se reparte todo el fondo, equivalente al {vista.porcentajeEfectivo} %.</p>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 10 }}>
            <Kpi label="Fondo disponible" valor={money(vista.fondo)} />
            <Kpi label="A revalorizar" valor={money(vista.total)} tono="#0D3B8E" />
            <Kpi label="% efectivo" valor={`${vista.porcentajeEfectivo} %`} />
            <Kpi label="Queda en el fondo" valor={money(vista.sobranteFondo)} />
          </div>
          <Tabla filas={vista.detalle} clave={(x: any) => x.idtercero} columnas={[
            { label: 'Asociado', render: (x: any) => `${x.documento} · ${x.nombre}` },
            { label: `Saldo al ${vista.corte}`, align: 'right', render: (x: any) => money(x.saldo) },
            { label: 'Revalorización', align: 'right', render: (x: any) => <b>{money(x.valor)}</b> },
          ]} />
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="task_alt" disabled={!vista || !!vista.yaRevalorizado || !f.acta.trim() || registrar.isPending} onClick={() => registrar.mutate()}>Registrar revalorización</Btn>
      </div>
    </Modal>
  );
}
