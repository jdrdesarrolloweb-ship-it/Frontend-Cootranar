import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Layout } from '../../components/layout/Layout';
import { gh } from '../../../infrastructure/services/gestionHumanaApi';
import {
  Alerta, Badge, Btn, Card, CardHeader, Check, Encabezado, Field, Input, Modal, Select, Tabla, errorMsg, fd, hh, hoyCO, useAreas, useMensaje, usePuedeGestionar,
} from './ghUi';

interface FilaHoras {
  idempleado: number; empleado: string; documento: string; area: string | null; cargo: string | null; total: number; extras: number;
  horas: Record<string, number>; requiereJefe: boolean;
  aprobacion: { idaprobacion: number; estado: 'JEFE' | 'APROBADA' | 'DEVUELTA'; desde: string; hasta: string; jefe: string | null; gestionhumana: string | null; observacion: string | null; exacta: boolean } | null;
}
interface Periodo { desde: string; hasta: string; items: FilaHoras[]; esJefe?: boolean }

const finDeMes = (iso: string) => {
  const d = new Date(`${iso.slice(0, 7)}-01T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
};
const recargos = (h: Record<string, number>) => ['RN', 'RDDF', 'RNDF'].reduce((s, k) => s + (h[k] || 0), 0);

function EstadoAprobacion({ x }: { x: FilaHoras }) {
  const a = x.aprobacion;
  if (!a || a.estado === 'DEVUELTA') {
    return <><Badge tone={a ? 'red' : 'amber'}>{a ? 'Devuelta' : x.requiereJefe ? 'Falta el jefe' : 'Por aprobar'}</Badge>
      {a?.observacion && <div style={{ fontSize: 11.5, color: '#64748b' }}>{a.observacion}</div>}</>;
  }
  return (
    <>
      <Badge tone={a.estado === 'APROBADA' ? 'green' : 'blue'}>{a.estado === 'APROBADA' ? 'Aprobada' : 'Aprobó el jefe'}</Badge>
      <div style={{ fontSize: 11.5, color: '#64748b' }}>
        {[a.jefe && `Jefe: ${a.jefe}`, a.gestionhumana && `GH: ${a.gestionhumana}`].filter(Boolean).join(' · ')}
        {!a.exacta && ` · período ${fd(a.desde)} a ${fd(a.hasta)}`}
      </div>
    </>
  );
}

/**
 * Aprobación del tiempo antes de la nómina: el jefe del área (autoservicio) y luego Gestión Humana.
 * `jefe`: vista del jefe con solo su equipo.
 */
export function AprobacionHoras({ jefe = false }: { jefe?: boolean }) {
  const qc = useQueryClient();
  const m = useMensaje();
  const gestiona = usePuedeGestionar();
  const puede = jefe || gestiona;
  const areas = useAreas(true);
  const hoy = hoyCO();
  const [desde, setDesde] = useState(`${hoy.slice(0, 7)}-01`);
  const [hasta, setHasta] = useState(finDeMes(hoy));
  const [idarea, setIdarea] = useState('');
  const [marcados, setMarcados] = useState<number[]>([]);
  const [devolver, setDevolver] = useState<FilaHoras | null>(null);
  const base = jefe ? '/mi/horas-equipo' : '/turnos/aprobaciones';
  const q = useQuery({
    queryKey: ['gh', 'aprobacion-horas', jefe, desde, hasta, idarea], enabled: !!desde && !!hasta,
    queryFn: () => gh.get<Periodo>(base, { desde, hasta, idarea: jefe ? undefined : idarea }),
  });
  const pendiente = (x: FilaHoras) => !x.aprobacion || x.aprobacion.estado === 'DEVUELTA'
    || (!jefe && x.aprobacion.estado === 'JEFE' && x.aprobacion.exacta);
  const listos = (q.data?.items ?? []).filter((x) => pendiente(x) && (jefe || !x.requiereJefe || x.aprobacion?.estado === 'JEFE'));
  const aprobar = useMutation({
    mutationFn: () => gh.post<{ aprobadas: number }>(jefe ? '/mi/horas-equipo/aprobar' : '/turnos/aprobaciones/aprobar', { desde, hasta, idempleados: marcados }),
    onSuccess: (r) => { setMarcados([]); qc.invalidateQueries({ queryKey: ['gh'] }); m.ok(`${r.aprobadas} persona(s) aprobadas`); },
    onError: (e) => m.err(e),
  });
  const filas = q.data?.items ?? [];
  // En el perfil propio solo aparece para quien es jefe de un área
  if (jefe && (!q.data || !q.data.esJefe)) return null;
  const contenido = (
    <>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      <Card>
        {jefe && <CardHeader icon="task_alt" title="Horas de mi equipo" />}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 12 }}>
          <div style={{ width: 160 }}><Field label="Desde"><Input type="date" value={desde} onChange={(e) => { setDesde(e.target.value); setHasta(finDeMes(e.target.value)); setMarcados([]); }} /></Field></div>
          <div style={{ width: 160 }}><Field label="Hasta"><Input type="date" min={desde} value={hasta} onChange={(e) => { setHasta(e.target.value); setMarcados([]); }} /></Field></div>
          {!jefe && <div style={{ width: 220 }}><Field label="Área"><Select value={idarea} onChange={setIdarea} vacio="Todas" opciones={(areas.data ?? []).map((a) => ({ value: a.idarea, label: a.nombre }))} /></Field></div>}
          {puede && <Btn icon="task_alt" disabled={!marcados.length || aprobar.isPending} onClick={() => aprobar.mutate()}>Aprobar seleccionados ({marcados.length})</Btn>}
          {puede && !!listos.length && <Btn variant="secondary" onClick={() => setMarcados(listos.map((x) => x.idempleado))}>Marcar todos los listos</Btn>}
        </div>
        <Tabla cargando={q.isLoading} filas={filas} clave={(x) => x.idempleado} vacio="Nadie tiene horas programadas en el período"
          columnas={[
            {
              label: '', width: 32, render: (x) => puede && listos.includes(x) && (
                <input type="checkbox" checked={marcados.includes(x.idempleado)}
                  onChange={(e) => setMarcados((s) => (e.target.checked ? [...s, x.idempleado] : s.filter((y) => y !== x.idempleado)))} />
              ),
            },
            { label: 'Trabajador', render: (x) => <><b>{x.empleado}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>{x.area ?? ''}{x.cargo ? ` · ${x.cargo}` : ''}</div></> },
            { label: 'Horas', align: 'right', render: (x) => hh(x.total) },
            { label: 'Recargos', align: 'right', render: (x) => hh(recargos(x.horas)) },
            { label: 'Extras', align: 'right', render: (x) => <b style={{ color: x.extras ? '#b45309' : undefined }}>{hh(x.extras)}</b> },
            { label: 'Estado', render: (x) => <EstadoAprobacion x={x} /> },
            {
              label: '', align: 'right', render: (x) => puede && x.aprobacion && x.aprobacion.estado !== 'DEVUELTA' && (jefe ? x.aprobacion.estado === 'JEFE' : true) && (
                <Btn small variant="ghost" icon="undo" onClick={() => setDevolver(x)}>Devolver</Btn>
              ),
            },
          ]} />
        <p style={{ fontSize: 12, color: '#64748b', margin: '10px 0 0' }}>
          {jefe ? 'Después de su aprobación, Gestión Humana revisa y envía a nómina. ' : 'Si el área tiene jefe, primero aprueba él desde su perfil. '}
          Con las horas aprobadas, la programación de esas fechas ya no se puede cambiar; para corregir, devuelva la aprobación.
        </p>
      </Card>
      {devolver?.aprobacion && <DevolverModal id={devolver.aprobacion.idaprobacion} jefe={jefe} empleado={devolver.empleado}
        onClose={() => setDevolver(null)} onOk={() => { setDevolver(null); m.ok('Aprobación devuelta'); }} />}
    </>
  );
  return jefe ? contenido : (
    <Layout>
      <Encabezado icono="task_alt" titulo="Aprobación de horas" subtitulo="Tiempo trabajado por persona antes de enviarlo a nómina" />
      {contenido}
    </Layout>
  );
}

export const AprobacionHorasPage = () => <AprobacionHoras />;

function DevolverModal({ id, jefe, empleado, onClose, onOk }: { id: number; jefe: boolean; empleado: string; onClose: () => void; onOk: () => void }) {
  const qc = useQueryClient();
  const [motivo, setMotivo] = useState('');
  const [confirmo, setConfirmo] = useState(false);
  const r = useMutation({
    mutationFn: () => gh.patch(jefe ? `/mi/horas-equipo/${id}/devolver` : `/turnos/aprobaciones/${id}/devolver`, { motivo }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'aprobacion-horas'] }); onOk(); },
  });
  return (
    <Modal titulo={`Devolver horas · ${empleado}`} onClose={onClose} ancho={520}>
      {r.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(r.error) }} />}
      <Field label="Motivo" required><Input value={motivo} maxLength={300} onChange={(e) => setMotivo(e.target.value)} /></Field>
      <div style={{ marginTop: 10 }}><Check label="Entiendo que deberá aprobarse de nuevo" checked={confirmo} onChange={setConfirmo} /></div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn variant="danger" icon="undo" disabled={!motivo.trim() || !confirmo || r.isPending} onClick={() => r.mutate()}>Devolver</Btn>
      </div>
    </Modal>
  );
}
