import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Layout } from '../../components/layout/Layout';
import { gh } from '../../../infrastructure/services/gestionHumanaApi';
import {
  Alerta, Avisos, Badge, Btn, Card, Encabezado, Field, Input, Modal, Select, Tabla, errorMsg, fd, useMensaje, useRolGh,
} from './ghUi';
import { useAuth } from '../../hooks/useAuth';

export interface Hueco {
  idcobertura: number; idausencia: number; idempleado: number; fecha: string; tipo: 'TURNO' | 'VIAJE'; inicio: string; fin: string;
  idviaje: number | null; lugar: string | null; estado: 'PENDIENTE' | 'CUBIERTA' | 'DESCARTADA' | 'RESTAURADA'; motivo: string | null;
  empleado: string; cargo: string | null; area: string | null; ausencia: string; turno: string | null; codigoviaje: string | null;
  ruta: string | null; placa: string | null; reemplazo: string | null;
}
interface Candidato { idempleado: number; nombrecompleto: string; cargo: string | null; area: string | null; estadopesv: string | null }

const TONO: Record<Hueco['estado'], 'amber' | 'green' | 'gray' | 'blue'> = { PENDIENTE: 'amber', CUBIERTA: 'green', DESCARTADA: 'gray', RESTAURADA: 'blue' };
const hora = (ts: string) => ts.slice(11, 16);

/** Turnos y viajes que quedaron sin persona por una ausencia aprobada: asignar reemplazo o descartar. */
export const CoberturaPage = () => {
  const m = useMensaje();
  const rol = useRolGh();
  const { user } = useAuth();
  const operador = [user?.rolActivo, user?.nombrerol].includes('OPERADOR');
  const puede = rol.gestiona || operador;
  const [estado, setEstado] = useState('PENDIENTE');
  const [cubrir, setCubrir] = useState<Hueco | null>(null);
  const [descartar, setDescartar] = useState<Hueco | null>(null);
  const q = useQuery({ queryKey: ['gh', 'coberturas', estado], queryFn: () => gh.get<Hueco[]>('/coberturas', { estado }) });
  return (
    <Layout>
      <Encabezado icono="person_off" titulo="Cobertura de ausencias" subtitulo="Turnos y viajes que quedaron sin persona al aprobar una ausencia" />
      <Alerta msg={m.msg} onClose={m.cerrar} />
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      <Card>
        <div style={{ width: 220, marginBottom: 12 }}>
          <Select value={estado} onChange={setEstado} opciones={['PENDIENTE', 'CUBIERTA', 'DESCARTADA', 'RESTAURADA', 'TODOS']} />
        </div>
        <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(x) => x.idcobertura} vacio="No hay huecos de cobertura"
          columnas={[
            { label: 'Fecha', render: (x) => <><b>{fd(x.fecha)}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>{hora(x.inicio)} a {hora(x.fin)}</div></> },
            {
              label: 'Qué falta cubrir', render: (x) => (x.tipo === 'VIAJE'
                ? <>Viaje {x.codigoviaje}<div style={{ fontSize: 11.5, color: '#64748b' }}>{x.ruta} · {x.placa}</div></>
                : <>Turno {x.turno ?? 'manual'}<div style={{ fontSize: 11.5, color: '#64748b' }}>{x.lugar ?? x.cargo ?? ''}</div></>),
            },
            { label: 'Ausente', render: (x) => <>{x.empleado}<div style={{ fontSize: 11.5, color: '#64748b' }}>{x.ausencia}</div></> },
            { label: 'Estado', render: (x) => <><Badge tone={TONO[x.estado]}>{x.estado === 'PENDIENTE' ? 'Sin cubrir' : x.estado === 'CUBIERTA' ? 'Cubierto' : x.estado === 'DESCARTADA' ? 'Descartado' : 'Devuelto a la malla'}</Badge>
              {x.reemplazo && <div style={{ fontSize: 11.5, color: '#64748b' }}>{x.reemplazo}</div>}
              {x.estado === 'DESCARTADA' && x.motivo && <div style={{ fontSize: 11.5, color: '#64748b' }}>{x.motivo}</div>}</> },
            {
              label: '', align: 'right', render: (x) => puede && x.estado === 'PENDIENTE' && (
                <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                  <Btn small icon="person_add" onClick={() => setCubrir(x)}>Asignar reemplazo</Btn>
                  <Btn small variant="ghost" icon="block" onClick={() => setDescartar(x)}>Descartar</Btn>
                </div>
              ),
            },
          ]} />
      </Card>
      {cubrir && <ReemplazoModal x={cubrir} onClose={() => setCubrir(null)} onOk={(t) => { setCubrir(null); m.ok(t); }} />}
      {descartar && <DescartarModal x={descartar} onClose={() => setDescartar(null)} onOk={() => { setDescartar(null); m.ok('Hueco descartado'); }} />}
    </Layout>
  );
};

function ReemplazoModal({ x, onClose, onOk }: { x: Hueco; onClose: () => void; onOk: (texto: string) => void }) {
  const qc = useQueryClient();
  const [id, setId] = useState('');
  const [avisos, setAvisos] = useState<string[]>([]);
  const c = useQuery({ queryKey: ['gh', 'coberturas', 'candidatos', x.idcobertura], queryFn: () => gh.get<Candidato[]>(`/coberturas/${x.idcobertura}/candidatos`) });
  const asignar = useMutation({
    mutationFn: () => gh.post<{ avisos: string[] }>(`/coberturas/${x.idcobertura}/reemplazo`, { idempleado: Number(id) }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['gh'] });
      if (r.avisos?.length) setAvisos(r.avisos); else onOk('Reemplazo asignado y notificado');
    },
  });
  return (
    <Modal titulo={`Reemplazo · ${fd(x.fecha)} ${hora(x.inicio)} a ${hora(x.fin)}`} onClose={onClose} ancho={620}>
      {asignar.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(asignar.error) }} />}
      {!!avisos.length && <><Avisos avisos={avisos} /><p style={{ fontSize: 12.5 }}>El reemplazo quedó asignado con estos avisos.</p></>}
      <p style={{ fontSize: 13, color: '#475569', marginTop: 0 }}>
        {x.tipo === 'VIAJE' ? 'Conductores aptos del PESV, sin ausencia ni otra programación a esa hora.' : 'Personas del mismo cargo, sin ausencia ni otra programación a esa hora.'}
        {' '}Al asignar se revisan las reglas de Turnos (jornada, descanso, PESV).
      </p>
      <Field label="Reemplazo" required>
        <Select value={id} onChange={setId} vacio={c.isLoading ? 'Cargando…' : (c.data?.length ? 'Seleccione…' : 'No hay personas disponibles')}
          opciones={(c.data ?? []).map((p) => ({ value: p.idempleado, label: `${p.nombrecompleto}${p.estadopesv ? ` · PESV: ${p.estadopesv === 'HABILITADO' ? 'apto' : 'con alerta'}` : ''}${p.cargo ? ` · ${p.cargo}` : ''}` }))} />
      </Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={avisos.length ? () => onOk('Reemplazo asignado') : onClose}>{avisos.length ? 'Cerrar' : 'Cancelar'}</Btn>
        {!avisos.length && <Btn icon="person_add" disabled={!id || asignar.isPending} onClick={() => asignar.mutate()}>Asignar</Btn>}
      </div>
    </Modal>
  );
}

function DescartarModal({ x, onClose, onOk }: { x: Hueco; onClose: () => void; onOk: () => void }) {
  const qc = useQueryClient();
  const [motivo, setMotivo] = useState('');
  const r = useMutation({
    mutationFn: () => gh.post(`/coberturas/${x.idcobertura}/descartar`, { motivo }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'coberturas'] }); onOk(); },
  });
  return (
    <Modal titulo={`Descartar hueco · ${fd(x.fecha)}`} onClose={onClose} ancho={520}>
      {r.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(r.error) }} />}
      <Field label="Motivo" required><Input value={motivo} maxLength={300} placeholder="Ej.: el viaje se canceló, baja demanda" onChange={(e) => setMotivo(e.target.value)} /></Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn variant="danger" icon="block" disabled={!motivo.trim() || r.isPending} onClick={() => r.mutate()}>Descartar</Btn>
      </div>
    </Modal>
  );
}
