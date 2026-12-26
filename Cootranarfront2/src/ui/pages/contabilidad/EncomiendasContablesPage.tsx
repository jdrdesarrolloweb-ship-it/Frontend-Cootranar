import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Layout } from '../../components/layout/Layout';
import { cont } from '../../../infrastructure/services/contabilidadApi';
import {
  Alerta, Badge, Btn, Card, CardHeader, Field, FiltroFechas, Grid, Kpi, Modal, Tabla, Valor,
  errorMsg, fecha, hoyCO, inicioMes, inputStyle, money, useMensaje, usePermisosContables,
} from './contUi';

/**
 * Encomiendas desde contabilidad. Las encomiendas se pagan por anticipado en la oficina de origen y se
 * contabilizan como ingreso de encomiendas; no hay cobro contra entrega. Si el parámetro
 * TRANSPORTE_ENCOMIENDAS_PROPIETARIOS está activo, la parte del bus se liquida al propietario en su extracto.
 */

const TIPOS: Record<string, string> = { PERDIDA: 'Pérdida', AVERIA: 'Avería', HURTO: 'Hurto', RETRASO: 'Retraso' };
const TONO: Record<string, 'amber' | 'blue' | 'green' | 'gray'> = { RECLAMADO: 'amber', INDEMNIZADO: 'blue', RECOBRADO: 'green', RECHAZADO: 'gray' };

export const EncomiendasContablesPage = () => {
  const qc = useQueryClient();
  const m = useMensaje();
  const { puedeContabilizar } = usePermisosContables();
  const [desde, setDesde] = useState(inicioMes());
  const [hasta, setHasta] = useState(hoyCO());
  const [nuevo, setNuevo] = useState(false);
  const [avanzar, setAvanzar] = useState<any | null>(null);
  const resumen = useQuery({ queryKey: ['cont', 'encomiendas', 'resumen', desde, hasta], queryFn: () => cont.get<any>('/encomiendas/resumen', { desde, hasta }) });
  const pendientes = useQuery({ queryKey: ['cont', 'encomiendas', 'pendientes', hasta], queryFn: () => cont.get<any>('/encomiendas/pendientes-liquidar', { hasta }) });
  const siniestros = useQuery({ queryKey: ['cont', 'encomiendas', 'siniestros'], queryFn: () => cont.get<any>('/encomiendas/siniestros') });
  const inv = () => qc.invalidateQueries({ queryKey: ['cont', 'encomiendas'] });
  const r = resumen.data;
  const t = r?.totales;
  const diferencia = r && r.contabilizado !== null ? Math.round((t.cobrado - r.contabilizado) * 100) / 100 : null;

  return (
    <Layout>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <div style={{ padding: '10px 14px', marginBottom: 14, borderRadius: 10, background: '#f8fafc', border: '1px solid #cbd5e1', fontSize: 13, color: '#334155' }}>
        Las encomiendas se pagan por anticipado en la oficina de origen (no hay cobro contra entrega) y se contabilizan como ingreso de encomiendas.
        {r && (r.liquidaAPropietarios
          ? ' La parte de cada bus se liquida al propietario en su extracto.'
          : ' La liquidación de encomiendas a los propietarios está desactivada (parámetro TRANSPORTE_ENCOMIENDAS_PROPIETARIOS): todo el valor es ingreso propio.')}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, marginBottom: 14 }}>
        <Kpi label="Guías pagadas" valor={t ? t.guias : '—'} />
        <Kpi label="Cobrado" valor={t ? money(t.cobrado) : '—'} tono="#0D3B8E" />
        <Kpi label="Parte de los buses" valor={t ? money(t.partebuses) : '—'} tono="#b45309" />
        <Kpi label="Ingreso propio" valor={t ? money(t.ingresopropio) : '—'} tono="#15803d" />
        <Kpi label="Contabilizado (ingreso encomiendas)" valor={r?.contabilizado === null || !r ? '—' : money(r.contabilizado)}
          tono={diferencia ? '#b91c1c' : '#334155'} />
      </div>

      <Card>
        <CardHeader icon="package_2" title="Por oficina de origen">
          <FiltroFechas desde={desde} hasta={hasta} onDesde={setDesde} onHasta={setHasta} />
        </CardHeader>
        {diferencia ? (
          <p style={{ margin: '0 0 10px', fontSize: 12.5, color: '#b91c1c' }}>
            Diferencia de {money(diferencia)} entre lo cobrado y lo contabilizado: revise los documentos sin contabilizar o las encomiendas sin CUFE.
          </p>
        ) : null}
        <Tabla cargando={resumen.isLoading} filas={r?.agencias ?? []} clave={(a: any) => a.agencia} vacio="Sin encomiendas pagadas en el rango" columnas={[
          { label: 'Oficina', render: (a: any) => <b>{a.agencia}</b> },
          { label: 'Guías', align: 'right', render: (a: any) => a.guias },
          { label: 'Cobrado', align: 'right', render: (a: any) => <Valor v={a.cobrado} /> },
          { label: 'Parte de los buses', align: 'right', render: (a: any) => <Valor v={a.partebuses} /> },
          { label: 'Ingreso propio', align: 'right', render: (a: any) => <Valor v={a.ingresopropio} fuerte /> },
          { label: 'Sin CUFE', align: 'right', render: (a: any) => (a.sincufe ? <Badge tone="amber">{a.sincufe}</Badge> : '0') },
        ]} />
      </Card>

      <div style={{ height: 16 }} />
      <Card>
        <CardHeader icon="local_shipping" title={`Por liquidar a los buses${pendientes.data ? ` · ${money(pendientes.data.total)}` : ''}`} />
        <Tabla cargando={pendientes.isLoading} filas={pendientes.data?.items ?? []} clave={(e: any) => e.idencomienda}
          vacio={pendientes.data && !pendientes.data.liquidaAPropietarios ? 'La liquidación a propietarios está desactivada' : 'No hay encomiendas pendientes de liquidar'} columnas={[
            { label: 'Despacho', render: (e: any) => `${fecha(e.fecha, false)} · ${e.codigodespacho}` },
            { label: 'Bus', render: (e: any) => <b>{e.numeromovil ? `${e.numeromovil} · ` : ''}{e.placa}</b> },
            { label: 'Guía', render: (e: any) => e.referenciaencomienda },
            { label: 'Valor', align: 'right', render: (e: any) => <Valor v={e.valor} /> },
          ]} />
      </Card>

      <div style={{ height: 16 }} />
      <Card>
        <CardHeader icon="report" title="Siniestros (pérdida, avería, hurto, retraso)">
          {puedeContabilizar && siniestros.data?.disponible !== false && <Btn icon="add" onClick={() => setNuevo(true)}>Registrar siniestro</Btn>}
        </CardHeader>
        {siniestros.data?.disponible === false && <p style={{ fontSize: 13, color: '#b45309' }}>Falta aplicar la migración de cierre y revisoría para registrar siniestros.</p>}
        <Tabla cargando={siniestros.isLoading} filas={siniestros.data?.items ?? []} clave={(s: any) => s.idsiniestro} vacio="Sin siniestros registrados" columnas={[
          { label: 'Fecha', render: (s: any) => fecha(s.fecha, false) },
          { label: 'Guía', render: (s: any) => <b>{s.referenciaencomienda}</b> },
          { label: 'Tipo', render: (s: any) => TIPOS[s.tipo] ?? s.tipo },
          { label: 'Descripción', render: (s: any) => <span style={{ fontSize: 12.5 }}>{s.descripcion}{s.aseguradora ? ` · ${s.aseguradora}` : ''}{s.numeroreclamo ? ` (${s.numeroreclamo})` : ''}</span> },
          { label: 'Reclamado', align: 'right', render: (s: any) => <Valor v={s.valorreclamado} /> },
          { label: 'Indemnizado', align: 'right', render: (s: any) => (s.valorindemnizado ? <Valor v={s.valorindemnizado} /> : '—') },
          { label: 'Recobrado', align: 'right', render: (s: any) => (s.valorrecobrado ? <Valor v={s.valorrecobrado} /> : '—') },
          { label: 'Estado', render: (s: any) => <span><Badge tone={TONO[s.estado]}>{s.estado}</Badge>{s.tipocomprobante && <div style={{ fontSize: 12, color: '#64748b' }}>{s.tipocomprobante}-{s.numerocomprobante}</div>}</span> },
          { label: '', align: 'right', render: (s: any) => (puedeContabilizar && (s.estado === 'RECLAMADO' || s.estado === 'INDEMNIZADO')
            ? <Btn small variant="secondary" icon="arrow_forward" onClick={() => setAvanzar(s)}>Actualizar</Btn> : null) },
        ]} />
      </Card>

      {nuevo && <NuevoSiniestro onClose={() => setNuevo(false)} onOk={() => { setNuevo(false); m.ok('Siniestro registrado'); inv(); }} />}
      {avanzar && <AvanzarSiniestro s={avanzar} onClose={() => setAvanzar(null)} onOk={() => { setAvanzar(null); m.ok('Siniestro actualizado'); inv(); }} />}
    </Layout>
  );
};

function NuevoSiniestro({ onClose, onOk }: { onClose: () => void; onOk: () => void }) {
  const [f, setF] = useState({ referencia: '', fecha: hoyCO(), tipo: 'PERDIDA', descripcion: '', valorreclamado: '', aseguradora: '', numeroreclamo: '' });
  const [err, setErr] = useState<string | null>(null);
  const g = useMutation({ mutationFn: () => cont.post('/encomiendas/siniestros', { ...f, valorreclamado: Number(f.valorreclamado) }), onSuccess: onOk, onError: (e) => setErr(errorMsg(e)) });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal titulo="Registrar siniestro de encomienda" onClose={onClose}>
      {err && <Alerta msg={{ tipo: 'err', texto: err }} onClose={() => setErr(null)} />}
      <Grid cols={3}>
        <Field label="Guía" required><input value={f.referencia} onChange={set('referencia')} style={inputStyle} placeholder="Referencia de la encomienda" /></Field>
        <Field label="Fecha" required><input type="date" value={f.fecha} onChange={set('fecha')} style={inputStyle} /></Field>
        <Field label="Tipo" required>
          <select value={f.tipo} onChange={set('tipo')} style={inputStyle}>{Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </Field>
        <Field label="Valor reclamado" required><input type="number" min={0} value={f.valorreclamado} onChange={set('valorreclamado')} style={inputStyle} /></Field>
        <Field label="Aseguradora"><input value={f.aseguradora} onChange={set('aseguradora')} maxLength={120} style={inputStyle} /></Field>
        <Field label="N.º de reclamo"><input value={f.numeroreclamo} onChange={set('numeroreclamo')} maxLength={60} style={inputStyle} /></Field>
      </Grid>
      <Field label="Descripción" required><textarea value={f.descripcion} onChange={set('descripcion')} rows={3} maxLength={2000} style={{ ...inputStyle, resize: 'vertical' }} /></Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
        <Btn icon="save" disabled={g.isPending || !f.referencia.trim() || !f.descripcion.trim() || !(Number(f.valorreclamado) > 0)} onClick={() => g.mutate()}>Registrar</Btn>
      </div>
    </Modal>
  );
}

function AvanzarSiniestro({ s, onClose, onOk }: { s: any; onClose: () => void; onOk: () => void }) {
  const opciones = s.estado === 'RECLAMADO' ? ['INDEMNIZADO', 'RECHAZADO'] : ['RECOBRADO'];
  const [f, setF] = useState({ estado: opciones[0], valor: '', comprobante: '', observacion: '' });
  const [err, setErr] = useState<string | null>(null);
  const g = useMutation({
    mutationFn: () => cont.patch(`/encomiendas/siniestros/${s.idsiniestro}`, { ...f, valor: f.valor ? Number(f.valor) : undefined, comprobante: f.comprobante || undefined }),
    onSuccess: onOk, onError: (e) => setErr(errorMsg(e)),
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const rechazo = f.estado === 'RECHAZADO';
  return (
    <Modal titulo={`Siniestro de la guía ${s.referenciaencomienda}`} onClose={onClose}>
      {err && <Alerta msg={{ tipo: 'err', texto: err }} onClose={() => setErr(null)} />}
      <p style={{ margin: '0 0 10px', fontSize: 13, color: '#475569' }}>
        Registre primero el comprobante contable de la indemnización o del recobro (por ejemplo un AJ o un EG) y escriba aquí su número para enlazarlo.
      </p>
      <Grid cols={3}>
        <Field label="Nuevo estado" required>
          <select value={f.estado} onChange={set('estado')} style={inputStyle}>{opciones.map((o) => <option key={o}>{o}</option>)}</select>
        </Field>
        {!rechazo && <Field label={f.estado === 'RECOBRADO' ? 'Valor recobrado' : 'Valor indemnizado'} required><input type="number" min={0} value={f.valor} onChange={set('valor')} style={inputStyle} /></Field>}
        {!rechazo && <Field label="Comprobante"><input value={f.comprobante} onChange={set('comprobante')} placeholder="AJ-15" style={inputStyle} /></Field>}
      </Grid>
      <Field label="Observación" required={rechazo}><textarea value={f.observacion} onChange={set('observacion')} rows={2} maxLength={1000} style={{ ...inputStyle, resize: 'vertical' }} /></Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
        <Btn icon="save" disabled={g.isPending || (rechazo ? !f.observacion.trim() : !(Number(f.valor) > 0))} onClick={() => g.mutate()}>Guardar</Btn>
      </div>
    </Modal>
  );
}
