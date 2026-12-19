import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { gh, type RecobroIncapacidad, type Recobros } from '../../../infrastructure/services/gestionHumanaApi';
import {
  Alerta, Badge, Btn, Card, CardHeader, Check, Field, Grid, Input, Modal, StatCard, Tabla, errorMsg, exportarExcel, fd, hoyCO, money, useMensaje, usePuedeGestionar,
} from './ghUi';

const ESTADOS: Record<RecobroIncapacidad['estado'], [string, 'green' | 'red' | 'blue' | 'amber' | 'gray']> = {
  SIN_RADICAR: ['Sin radicar', 'amber'], RADICADO: ['Radicado', 'blue'], PARCIAL: ['Pago parcial', 'amber'], PAGADO: ['Pagado', 'green'],
  NEGADO: ['Negado', 'red'], NO_APLICA: ['A cargo de la empresa', 'gray'],
};
const PAGA: Record<string, string> = { EMPLEADOR: 'Empresa', EPS: 'EPS', ARL: 'ARL', AFP: 'Fondo de pensiones' };

/** Incapacidades por cobrar a EPS, ARL y fondo de pensiones. */
export function RecobrosTab() {
  const puede = usePuedeGestionar();
  const m = useMensaje();
  const [pendientes, setPendientes] = useState(true);
  const [editar, setEditar] = useState<RecobroIncapacidad | null>(null);
  const q = useQuery({ queryKey: ['gh', 'recobros', pendientes], queryFn: () => gh.get<Recobros>('/ausencias/recobros', { pendientes: pendientes || undefined }) });
  const d = q.data;
  const exportar = () => d && exportarExcel('recobro-incapacidades', [{
    nombre: 'Recobros', filas: d.items.map((x) => ({
      Documento: x.documento, Empleado: x.empleado, Desde: fd(x.fechainicio), Hasta: fd(x.fechafin), Días: x.dias, 'Días acumulados': x.acumulados,
      Entidad: x.entidadrecobro ?? x.entidad ?? '', Estimado: x.estimado, Cobrado: x.valorcobrado ?? '', Radicado: x.numeroradicado ?? '',
      Pagado: x.valorpagado ?? '', Saldo: x.saldo, Estado: ESTADOS[x.estado][0],
    })),
  }]);
  return (
    <>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      {d && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12, marginBottom: 16 }}>
          <StatCard icon="pending_actions" label="Sin radicar (estimado)" valor={money(d.resumen.sinRadicar)} tone="#b45309" />
          <StatCard icon="request_quote" label="Radicado por cobrar" valor={money(d.resumen.porCobrar)} />
        </div>
      )}
      <Card>
        <CardHeader icon="request_quote" title="Recobro de incapacidades · último año">
          <Check label="Solo pendientes" checked={pendientes} onChange={setPendientes} />
          <Btn small variant="secondary" icon="download" disabled={!d?.items.length} onClick={exportar}>Excel</Btn>
        </CardHeader>
        <Tabla cargando={q.isLoading} filas={d?.items ?? []} clave={(x) => x.idausencia} vacio="No hay incapacidades por recobrar"
          onFila={puede ? (x) => { if (x.estado !== 'NO_APLICA') setEditar(x); } : undefined}
          columnas={[
            { label: 'Empleado', render: (x) => <>{x.empleado}<div style={{ fontSize: 11.5, color: '#64748b' }}>{x.documento}</div></> },
            {
              label: 'Incapacidad', render: (x) => (
                <>{fd(x.fechainicio)} a {fd(x.fechafin)}<div style={{ fontSize: 11.5, color: '#64748b' }}>{x.dias} día(s){x.acumulados > Number(x.dias) ? ` · ${x.acumulados} acumulados` : ''}</div></>
              ),
            },
            { label: 'Quién paga', render: (x) => <span style={{ fontSize: 12.5 }}>{x.tramos.map((t) => `${PAGA[t.paga]} ${t.dias} d (${t.porcentaje.toLocaleString('es-CO')} %)`).join(' · ')}</span> },
            { label: 'Por cobrar', align: 'right', render: (x) => money(x.valorcobrado ?? x.estimado) },
            { label: 'Pagado', align: 'right', render: (x) => (x.valorpagado ? money(x.valorpagado) : '—') },
            { label: 'Saldo', align: 'right', render: (x) => <b>{money(x.saldo)}</b> },
            { label: 'Estado', render: (x) => <Badge tone={ESTADOS[x.estado][1]}>{ESTADOS[x.estado][0]}</Badge> },
          ]} />
        <p style={{ fontSize: 12, color: '#64748b', padding: '0 16px 12px', margin: '8px 0 0' }}>
          El valor estimado es una guía: la entidad reconoce según el IBC. Contabilice el pago recibido en Contabilidad.
        </p>
      </Card>
      {editar && <RecobroModal x={editar} onClose={() => setEditar(null)} onOk={() => { setEditar(null); m.ok('Recobro guardado'); }} />}
    </>
  );
}

function RecobroModal({ x, onClose, onOk }: { x: RecobroIncapacidad; onClose: () => void; onOk: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    entidad: x.entidadrecobro ?? x.entidad ?? '', valorcobrado: String(x.valorcobrado ?? x.estimado), numeroradicado: x.numeroradicado ?? '', fecharadicado: x.fecharadicado ?? hoyCO(),
    valorpagado: x.valorpagado ? String(x.valorpagado) : '', fechapago: x.fechapago ?? '', observacion: x.observacion ?? '', negado: x.estado === 'NEGADO',
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const guardar = useMutation({
    mutationFn: () => gh.put(`/ausencias/${x.idausencia}/recobro`, {
      entidad: f.entidad, valorcobrado: Number(f.valorcobrado), numeroradicado: f.numeroradicado || null, fecharadicado: f.fecharadicado,
      valorpagado: Number(f.valorpagado || 0), fechapago: f.fechapago || null, observacion: f.observacion || null, estado: f.negado ? 'NEGADO' : undefined,
    }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'recobros'] }); onOk(); },
  });
  const listo = f.entidad.trim() && Number(f.valorcobrado) > 0 && f.fecharadicado && (!f.negado || f.observacion.trim());
  return (
    <Modal titulo={`Recobro · ${x.empleado}`} onClose={onClose} ancho={640}>
      {guardar.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(guardar.error) }} />}
      <Grid cols={2}>
        <Field label="Entidad" required><Input value={f.entidad} maxLength={80} onChange={set('entidad')} /></Field>
        <Field label="Valor cobrado" required><Input type="number" min={1} value={f.valorcobrado} onChange={set('valorcobrado')} /></Field>
        <Field label="Fecha de radicación" required><Input type="date" min={x.fechainicio} max={hoyCO()} value={f.fecharadicado} onChange={set('fecharadicado')} /></Field>
        <Field label="Número de radicado"><Input value={f.numeroradicado} maxLength={60} onChange={set('numeroradicado')} /></Field>
        <Field label="Valor pagado"><Input type="number" min={0} value={f.valorpagado} onChange={set('valorpagado')} /></Field>
        <Field label="Fecha del pago" required={Number(f.valorpagado) > 0}><Input type="date" min={f.fecharadicado} max={hoyCO()} value={f.fechapago} onChange={set('fechapago')} /></Field>
      </Grid>
      <div style={{ margin: '10px 0' }}><Check label="La entidad negó el pago" checked={f.negado} onChange={(v) => setF((s) => ({ ...s, negado: v }))} /></div>
      <Field label="Observación" required={f.negado}><Input value={f.observacion} maxLength={300} onChange={set('observacion')} /></Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="save" disabled={guardar.isPending || !listo} onClick={() => guardar.mutate()}>Guardar</Btn>
      </div>
    </Modal>
  );
}
