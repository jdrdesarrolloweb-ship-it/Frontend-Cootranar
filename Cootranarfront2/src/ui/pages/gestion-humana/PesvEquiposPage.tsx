import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Layout } from '../../components/layout/Layout';
import { gh } from '../../../infrastructure/services/gestionHumanaApi';
import {
  Alerta, Badge, Btn, Card, Check, Encabezado, Field, Grid, Input, Modal, Select, SubirArchivo, Tabla, VerArchivo, errorMsg, fd, hoyCO, useMensaje, useRolGh,
} from './ghUi';

export interface EquipoPesv {
  idequipo: number; nombre: string; serie: string; tipo: 'ALCOHOL' | 'SUSTANCIAS'; fechacalibracion: string; vencecalibracion: string;
  certificadourl: string | null; activo: boolean; calibracionVigente: boolean;
}

/** Alcohosensores y equipos de pruebas con su calibración: una prueba con equipo vencido no es válida. */
export const PesvEquiposPage = () => {
  const rol = useRolGh();
  const puede = rol.gestiona || rol.liderPesv;
  const m = useMensaje();
  const [editar, setEditar] = useState<EquipoPesv | 'nuevo' | null>(null);
  const q = useQuery({ queryKey: ['gh', 'pesv', 'equipos'], queryFn: () => gh.get<EquipoPesv[]>('/pesv/equipos') });
  return (
    <Layout>
      <Encabezado icono="biotech" titulo="Equipos de pruebas" subtitulo="Alcohosensores y equipos de sustancias con su calibración vigente">
        {puede && <Btn icon="add" onClick={() => setEditar('nuevo')}>Nuevo equipo</Btn>}
      </Encabezado>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      <Card>
        <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(x) => x.idequipo} vacio="Sin equipos registrados" onFila={puede ? (x) => setEditar(x) : undefined}
          columnas={[
            { label: 'Equipo', render: (x) => <><b>{x.nombre}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>Serie {x.serie}</div></> },
            { label: 'Tipo', render: (x) => (x.tipo === 'ALCOHOL' ? 'Alcohol' : 'Sustancias') },
            { label: 'Calibrado', render: (x) => fd(x.fechacalibracion) },
            { label: 'Vence', render: (x) => <b style={{ color: x.calibracionVigente ? undefined : '#b91c1c' }}>{fd(x.vencecalibracion)}</b> },
            { label: 'Estado', render: (x) => (!x.activo ? <Badge tone="gray">Inactivo</Badge> : x.calibracionVigente ? <Badge tone="green">Vigente</Badge> : <Badge tone="red">Calibración vencida</Badge>) },
            { label: 'Certificado', render: (x) => <VerArchivo url={x.certificadourl} /> },
          ]} />
        <p style={{ fontSize: 12, color: '#64748b', margin: '10px 0 0' }}>
          Con al menos un equipo activo, cada prueba debe indicar con cuál se hizo, y el sistema rechaza las hechas con la calibración vencida.
        </p>
      </Card>
      {editar && <EquipoModal x={editar === 'nuevo' ? null : editar} onClose={() => setEditar(null)} onOk={() => { setEditar(null); m.ok('Equipo guardado'); }} />}
    </Layout>
  );
};

function EquipoModal({ x, onClose, onOk }: { x: EquipoPesv | null; onClose: () => void; onOk: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    nombre: x?.nombre ?? '', serie: x?.serie ?? '', tipo: x?.tipo ?? 'ALCOHOL', fechacalibracion: x?.fechacalibracion ?? hoyCO(),
    vencecalibracion: x?.vencecalibracion ?? '', certificadourl: x?.certificadourl ?? '', activo: x?.activo ?? true,
  });
  const r = useMutation({
    mutationFn: () => {
      const body = { ...f, certificadourl: f.certificadourl || null };
      return x ? gh.put(`/pesv/equipos/${x.idequipo}`, body) : gh.post('/pesv/equipos', body);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'pesv', 'equipos'] }); onOk(); },
  });
  return (
    <Modal titulo={x ? `Equipo ${x.serie}` : 'Nuevo equipo'} onClose={onClose} ancho={560}>
      {r.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(r.error) }} />}
      <Grid cols={2}>
        <Field label="Nombre o modelo" required><Input value={f.nombre} maxLength={100} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></Field>
        <Field label="Serie" required><Input value={f.serie} maxLength={60} onChange={(e) => setF({ ...f, serie: e.target.value.toUpperCase() })} /></Field>
        <Field label="Tipo" required><Select value={f.tipo} onChange={(v) => setF({ ...f, tipo: v as EquipoPesv['tipo'] })} opciones={[{ value: 'ALCOHOL', label: 'Alcohol' }, { value: 'SUSTANCIAS', label: 'Sustancias' }]} /></Field>
        <Field label="Certificado de calibración"><SubirArchivo value={f.certificadourl} onChange={(u) => setF({ ...f, certificadourl: u ?? '' })} /></Field>
        <Field label="Fecha de calibración" required><Input type="date" max={hoyCO()} value={f.fechacalibracion} onChange={(e) => setF({ ...f, fechacalibracion: e.target.value })} /></Field>
        <Field label="Vence la calibración" required><Input type="date" min={f.fechacalibracion} value={f.vencecalibracion} onChange={(e) => setF({ ...f, vencecalibracion: e.target.value })} /></Field>
      </Grid>
      <div style={{ marginTop: 10 }}><Check label="Activo" checked={f.activo} onChange={(v) => setF({ ...f, activo: v })} /></div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="save" disabled={!f.nombre.trim() || !f.serie.trim() || !f.vencecalibracion || r.isPending} onClick={() => r.mutate()}>Guardar</Btn>
      </div>
    </Modal>
  );
}
