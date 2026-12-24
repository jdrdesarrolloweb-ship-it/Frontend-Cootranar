import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Layout } from '../../components/layout/Layout';
import { gh } from '../../../infrastructure/services/gestionHumanaApi';
import {
  Alerta, Badge, Btn, Card, Encabezado, Field, Grid, Input, Modal, Select, SubirArchivo, Tabla, TextoLargo, VerArchivo, errorMsg, fd, hoyCO, useMensaje, useRolGh,
} from './ghUi';

const gris = { fontSize: 11.5, color: '#64748b' } as const;
const Pie = ({ onClose, onOk, ok, cargando }: { onClose: () => void; onOk: () => void; ok: boolean; cargando: boolean }) => (
  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
    <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
    <Btn icon="save" disabled={!ok || cargando} onClick={onOk}>{cargando ? 'Guardando…' : 'Guardar'}</Btn>
  </div>
);

// ── Actos y condiciones inseguras ────────────────────────────────────────
interface ActoInseguro {
  idreporte: number; tipo: 'ACTO_INSEGURO' | 'CONDICION_INSEGURA'; anonimo: boolean; reportante: string | null; sede: string | null; area: string | null;
  descripcion: string; fotourl: string | null; estado: 'ABIERTO' | 'EN_PROCESO' | 'CERRADO'; responsable: string | null; acciontomada: string | null;
  fechacierre: string | null; fechacreacion: string;
}
const TONO_ACTO = { ABIERTO: 'amber', EN_PROCESO: 'blue', CERRADO: 'green' } as const;

/** Reportes de actos y condiciones inseguras (cualquier trabajador reporta, incluso anónimo, desde su perfil). */
export const SstActosPage = () => {
  const { sst } = useRolGh();
  const m = useMensaje();
  const [estado, setEstado] = useState('');
  const [ver, setVer] = useState<ActoInseguro | null>(null);
  const [nuevo, setNuevo] = useState(false);
  const q = useQuery({ queryKey: ['gh', 'sst', 'actos', estado], queryFn: () => gh.get<ActoInseguro[]>('/sst/actos-inseguros', { estado: estado || undefined }) });
  return (
    <Layout>
      <Encabezado icono="report" titulo="Actos y condiciones inseguras" subtitulo="Reportes del personal (pueden ser anónimos) con su seguimiento hasta el cierre">
        <Btn icon="add" onClick={() => setNuevo(true)}>Registrar reporte</Btn>
      </Encabezado>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      <Card>
        <div style={{ width: 200, marginBottom: 12 }}>
          <Select value={estado} onChange={setEstado} vacio="Todos los estados" opciones={[{ value: 'ABIERTO', label: 'Abierto' }, { value: 'EN_PROCESO', label: 'En proceso' }, { value: 'CERRADO', label: 'Cerrado' }]} />
        </div>
        <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(x) => x.idreporte} vacio="Sin reportes" onFila={sst ? setVer : undefined}
          columnas={[
            { label: 'Fecha', render: (x) => fd(x.fechacreacion.slice(0, 10)) },
            { label: 'Tipo', render: (x) => (x.tipo === 'ACTO_INSEGURO' ? 'Acto inseguro' : 'Condición insegura') },
            { label: 'Dónde', render: (x) => [x.sede, x.area].filter(Boolean).join(' · ') || '—' },
            { label: 'Descripción', render: (x) => <span style={{ fontSize: 12.5 }}>{x.descripcion}</span> },
            { label: 'Reporta', render: (x) => x.reportante ?? 'Anónimo' },
            { label: 'Estado', render: (x) => <><Badge tone={TONO_ACTO[x.estado]}>{x.estado.replace('_', ' ').toLowerCase()}</Badge>{x.responsable && <div style={gris}>{x.responsable}</div>}</> },
          ]} />
      </Card>
      {ver && <ActoModal x={ver} onClose={() => setVer(null)} onOk={() => { setVer(null); m.ok('Reporte actualizado'); }} />}
      {nuevo && <NuevoActoModal onClose={() => setNuevo(false)} onOk={() => { setNuevo(false); m.ok('Reporte registrado'); }} />}
    </Layout>
  );
};

function NuevoActoModal({ onClose, onOk }: { onClose: () => void; onOk: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ tipo: 'CONDICION_INSEGURA', sede: '', area: '', descripcion: '', fotourl: '' });
  const r = useMutation({
    mutationFn: () => gh.post('/sst/actos-inseguros', { ...f, anonimo: true, fotourl: f.fotourl || null }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'sst', 'actos'] }); onOk(); },
  });
  return (
    <Modal titulo="Registrar acto o condición insegura" onClose={onClose} ancho={560}>
      {r.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(r.error) }} />}
      <Grid cols={3}>
        <Field label="Tipo" required><Select value={f.tipo} onChange={(v) => setF({ ...f, tipo: v })} opciones={[{ value: 'CONDICION_INSEGURA', label: 'Condición' }, { value: 'ACTO_INSEGURO', label: 'Acto' }]} /></Field>
        <Field label="Sede"><Input value={f.sede} maxLength={120} onChange={(e) => setF({ ...f, sede: e.target.value })} /></Field>
        <Field label="Área o lugar"><Input value={f.area} maxLength={120} onChange={(e) => setF({ ...f, area: e.target.value })} /></Field>
      </Grid>
      <Field label="Qué se observó" required><TextoLargo rows={3} value={f.descripcion} maxLength={2000} onChange={(e) => setF({ ...f, descripcion: e.target.value })} /></Field>
      <Field label="Foto"><SubirArchivo value={f.fotourl} onChange={(u) => setF({ ...f, fotourl: u ?? '' })} /></Field>
      <Pie onClose={onClose} onOk={() => r.mutate()} ok={!!f.descripcion.trim()} cargando={r.isPending} />
    </Modal>
  );
}

function ActoModal({ x, onClose, onOk }: { x: ActoInseguro; onClose: () => void; onOk: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState<{ estado: ActoInseguro['estado']; responsable: string; acciontomada: string }>({ estado: x.estado === 'ABIERTO' ? 'EN_PROCESO' : x.estado, responsable: x.responsable ?? '', acciontomada: x.acciontomada ?? '' });
  const r = useMutation({
    mutationFn: () => gh.patch(`/sst/actos-inseguros/${x.idreporte}`, f),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'sst', 'actos'] }); onOk(); },
  });
  const cerrar = f.estado === 'CERRADO';
  return (
    <Modal titulo={x.tipo === 'ACTO_INSEGURO' ? 'Acto inseguro' : 'Condición insegura'} onClose={onClose} ancho={580}>
      {r.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(r.error) }} />}
      <p style={{ fontSize: 13, marginTop: 0 }}>{x.descripcion}</p>
      <p style={gris}>{fd(x.fechacreacion.slice(0, 10))} · {[x.sede, x.area].filter(Boolean).join(' · ')} · {x.reportante ?? 'Anónimo'} {x.fotourl && <VerArchivo url={x.fotourl} />}</p>
      <Grid cols={2}>
        <Field label="Estado" required><Select value={f.estado} onChange={(v) => setF({ ...f, estado: v as ActoInseguro['estado'] })} opciones={[{ value: 'ABIERTO', label: 'Abierto' }, { value: 'EN_PROCESO', label: 'En proceso' }, { value: 'CERRADO', label: 'Cerrado' }]} /></Field>
        <Field label="Responsable"><Input value={f.responsable} maxLength={120} onChange={(e) => setF({ ...f, responsable: e.target.value })} /></Field>
      </Grid>
      <Field label="Acción tomada" required={cerrar}><TextoLargo rows={3} value={f.acciontomada} maxLength={2000} onChange={(e) => setF({ ...f, acciontomada: e.target.value })} /></Field>
      <Pie onClose={onClose} onOk={() => r.mutate()} ok={!cerrar || !!f.acciontomada.trim()} cargando={r.isPending} />
    </Modal>
  );
}

// ── Emergencias y simulacros ─────────────────────────────────────────────
interface Emergencia {
  idemergencia: number; tipo: string; sede: string; fecha: string; descripcion: string; participantes: number | null; hallazgos: string | null;
  evidenciaurl: string | null; estado: 'PROGRAMADO' | 'REALIZADO' | 'CERRADO';
}
const TIPOS_EMERGENCIA = [
  { value: 'PLAN_EMERGENCIA', label: 'Plan de emergencias' }, { value: 'SIMULACRO', label: 'Simulacro' },
  { value: 'INSPECCION_BOTIQUIN', label: 'Inspección de botiquín / extintores' }, { value: 'CAPACITACION_BRIGADA', label: 'Capacitación de la brigada' },
];
const nombreTipo = (t: string) => TIPOS_EMERGENCIA.find((x) => x.value === t)?.label ?? t;

/** Plan de emergencias por sede, simulacros, inspecciones y capacitación de la brigada. */
export const SstEmergenciasPage = () => {
  const { sst } = useRolGh();
  const m = useMensaje();
  const [editar, setEditar] = useState<Emergencia | 'nuevo' | null>(null);
  const q = useQuery({ queryKey: ['gh', 'sst', 'emergencias'], queryFn: () => gh.get<Emergencia[]>('/sst/emergencias') });
  const anio = hoyCO().slice(0, 4);
  const sedesConSimulacro = new Set((q.data ?? []).filter((x) => x.tipo === 'SIMULACRO' && x.estado !== 'PROGRAMADO' && x.fecha.startsWith(anio)).map((x) => x.sede));
  const sedes = [...new Set((q.data ?? []).map((x) => x.sede))];
  const sinSimulacro = sedes.filter((s) => !sedesConSimulacro.has(s));
  return (
    <Layout>
      <Encabezado icono="emergency" titulo="Emergencias y simulacros" subtitulo="Plan de emergencias por sede, simulacros, inspecciones y brigada">
        {sst && <Btn icon="add" onClick={() => setEditar('nuevo')}>Programar</Btn>}
      </Encabezado>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      {!!sinSimulacro.length && <Alerta msg={{ tipo: 'err', texto: `Sin simulacro realizado en ${anio}: ${sinSimulacro.join(', ')}. Se exige al menos uno al año por sede.` }} />}
      <Card>
        <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(x) => x.idemergencia} vacio="Sin registros" onFila={sst ? setEditar : undefined}
          columnas={[
            { label: 'Fecha', render: (x) => fd(x.fecha) },
            { label: 'Tipo', render: (x) => <b>{nombreTipo(x.tipo)}</b> },
            { label: 'Sede', render: (x) => x.sede },
            { label: 'Descripción', render: (x) => <span style={{ fontSize: 12.5 }}>{x.descripcion}</span> },
            { label: 'Participantes', align: 'right', render: (x) => x.participantes ?? '—' },
            { label: 'Estado', render: (x) => <Badge tone={x.estado === 'PROGRAMADO' ? (x.fecha < hoyCO() ? 'red' : 'amber') : 'green'}>{x.estado.toLowerCase()}</Badge> },
            { label: 'Evidencia', render: (x) => <VerArchivo url={x.evidenciaurl} /> },
          ]} />
      </Card>
      {editar && <EmergenciaModal x={editar === 'nuevo' ? null : editar} onClose={() => setEditar(null)} onOk={() => { setEditar(null); m.ok('Registro guardado'); }} />}
    </Layout>
  );
};

function EmergenciaModal({ x, onClose, onOk }: { x: Emergencia | null; onClose: () => void; onOk: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    tipo: x?.tipo ?? 'SIMULACRO', sede: x?.sede ?? '', fecha: x?.fecha ?? hoyCO(), descripcion: x?.descripcion ?? '',
    participantes: x?.participantes != null ? String(x.participantes) : '', hallazgos: x?.hallazgos ?? '', evidenciaurl: x?.evidenciaurl ?? '', estado: x?.estado ?? 'PROGRAMADO',
  });
  const r = useMutation({
    mutationFn: () => {
      const body = { ...f, participantes: f.participantes || null, evidenciaurl: f.evidenciaurl || null };
      return x ? gh.put(`/sst/emergencias/${x.idemergencia}`, body) : gh.post('/sst/emergencias', body);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'sst', 'emergencias'] }); onOk(); },
  });
  const realizado = f.estado !== 'PROGRAMADO';
  return (
    <Modal titulo={x ? nombreTipo(x.tipo) : 'Programar actividad de emergencias'} onClose={onClose} ancho={600}>
      {r.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(r.error) }} />}
      <Grid cols={2}>
        <Field label="Tipo" required><Select value={f.tipo} onChange={(v) => setF({ ...f, tipo: v })} opciones={TIPOS_EMERGENCIA} /></Field>
        <Field label="Sede" required><Input value={f.sede} maxLength={120} placeholder="Terminal Pasto, taller, estación…" onChange={(e) => setF({ ...f, sede: e.target.value })} /></Field>
        <Field label="Fecha" required><Input type="date" value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} /></Field>
        <Field label="Estado" required><Select value={f.estado} onChange={(v) => setF({ ...f, estado: v as Emergencia['estado'] })} opciones={[{ value: 'PROGRAMADO', label: 'Programado' }, { value: 'REALIZADO', label: 'Realizado' }, { value: 'CERRADO', label: 'Cerrado (hallazgos atendidos)' }]} /></Field>
      </Grid>
      <Field label="Descripción" required><TextoLargo rows={2} value={f.descripcion} maxLength={2000} onChange={(e) => setF({ ...f, descripcion: e.target.value })} /></Field>
      {realizado && (
        <>
          <Grid cols={2}>
            <Field label="Participantes"><Input type="number" min={0} value={f.participantes} onChange={(e) => setF({ ...f, participantes: e.target.value })} /></Field>
            <Field label="Evidencia (acta, fotos)"><SubirArchivo value={f.evidenciaurl} onChange={(u) => setF({ ...f, evidenciaurl: u ?? '' })} /></Field>
          </Grid>
          <Field label="Hallazgos y mejoras"><TextoLargo rows={2} value={f.hallazgos} maxLength={2000} onChange={(e) => setF({ ...f, hallazgos: e.target.value })} /></Field>
        </>
      )}
      <Pie onClose={onClose} onOk={() => r.mutate()} ok={!!f.sede.trim() && !!f.descripcion.trim() && (!realizado || f.fecha <= hoyCO())} cargando={r.isPending} />
    </Modal>
  );
}

// ── Riesgo psicosocial y programas de vigilancia ─────────────────────────
interface Vigilancia {
  idvigilancia: number; programa: string; anio: number; sede: string | null; poblacion: number; evaluados: number; nivelriesgo: string | null;
  resumenagregado: string | null; acciones: string | null; informeurl: string | null;
}
const PROGRAMAS = [
  { value: 'PSICOSOCIAL', label: 'Riesgo psicosocial (batería)' }, { value: 'OSTEOMUSCULAR', label: 'Osteomuscular' },
  { value: 'AUDITIVA', label: 'Conservación auditiva' }, { value: 'CARDIOVASCULAR', label: 'Cardiovascular' }, { value: 'VISUAL', label: 'Visual' },
];
const nombrePrograma = (p: string) => PROGRAMAS.find((x) => x.value === p)?.label ?? p;

/** Programas de vigilancia epidemiológica: solo resultados colectivos, nunca individuales. */
export const SstVigilanciaPage = () => {
  const { sst } = useRolGh();
  const m = useMensaje();
  const [editar, setEditar] = useState<Vigilancia | 'nuevo' | null>(null);
  const q = useQuery({ queryKey: ['gh', 'sst', 'vigilancia'], queryFn: () => gh.get<Vigilancia[]>('/sst/vigilancia') });
  return (
    <Layout>
      <Encabezado icono="monitor_heart" titulo="Riesgo psicosocial y vigilancia" subtitulo="Batería psicosocial y programas de vigilancia con resultados colectivos">
        {sst && <Btn icon="add" onClick={() => setEditar('nuevo')}>Registrar aplicación</Btn>}
      </Encabezado>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      <Card>
        <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(x) => x.idvigilancia} vacio="Sin programas registrados" onFila={sst ? setEditar : undefined}
          columnas={[
            { label: 'Año', render: (x) => <b>{x.anio}</b> },
            { label: 'Programa', render: (x) => nombrePrograma(x.programa) },
            { label: 'Sede', render: (x) => x.sede ?? 'Toda la empresa' },
            { label: 'Cobertura', align: 'right', render: (x) => `${x.evaluados} de ${x.poblacion}${x.poblacion ? ` (${Math.round((x.evaluados / x.poblacion) * 100)} %)` : ''}` },
            { label: 'Nivel de riesgo', render: (x) => x.nivelriesgo ?? '—' },
            { label: 'Informe', render: (x) => <VerArchivo url={x.informeurl} /> },
          ]} />
        <p style={{ fontSize: 12, color: '#64748b', margin: '10px 0 0' }}>
          Aquí solo se guardan resultados agregados. Los resultados individuales de la batería psicosocial son confidenciales y los custodia el psicólogo especialista.
        </p>
      </Card>
      {editar && <VigilanciaModal x={editar === 'nuevo' ? null : editar} onClose={() => setEditar(null)} onOk={() => { setEditar(null); m.ok('Programa guardado'); }} />}
    </Layout>
  );
};

function VigilanciaModal({ x, onClose, onOk }: { x: Vigilancia | null; onClose: () => void; onOk: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    programa: x?.programa ?? 'PSICOSOCIAL', anio: String(x?.anio ?? hoyCO().slice(0, 4)), sede: x?.sede ?? '', poblacion: String(x?.poblacion ?? ''),
    evaluados: String(x?.evaluados ?? ''), nivelriesgo: x?.nivelriesgo ?? '', resumenagregado: x?.resumenagregado ?? '', acciones: x?.acciones ?? '', informeurl: x?.informeurl ?? '',
  });
  const r = useMutation({
    mutationFn: () => {
      const body = { ...f, anio: Number(f.anio), poblacion: Number(f.poblacion || 0), evaluados: Number(f.evaluados || 0), informeurl: f.informeurl || null };
      return x ? gh.put(`/sst/vigilancia/${x.idvigilancia}`, body) : gh.post('/sst/vigilancia', body);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'sst', 'vigilancia'] }); onOk(); },
  });
  const excede = Number(f.evaluados || 0) > Number(f.poblacion || 0);
  return (
    <Modal titulo={x ? nombrePrograma(x.programa) : 'Registrar aplicación'} onClose={onClose} ancho={620}>
      {r.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(r.error) }} />}
      <Grid cols={3}>
        <Field label="Programa" required><Select value={f.programa} onChange={(v) => setF({ ...f, programa: v })} opciones={PROGRAMAS} /></Field>
        <Field label="Año" required><Input type="number" min={2000} max={2100} value={f.anio} onChange={(e) => setF({ ...f, anio: e.target.value })} /></Field>
        <Field label="Sede"><Input value={f.sede} maxLength={120} onChange={(e) => setF({ ...f, sede: e.target.value })} /></Field>
        <Field label="Población objetivo"><Input type="number" min={0} value={f.poblacion} onChange={(e) => setF({ ...f, poblacion: e.target.value })} /></Field>
        <Field label="Evaluados"><Input type="number" min={0} value={f.evaluados} onChange={(e) => setF({ ...f, evaluados: e.target.value })} /></Field>
        <Field label="Nivel de riesgo"><Select value={f.nivelriesgo} onChange={(v) => setF({ ...f, nivelriesgo: v })} vacio="Sin dato" opciones={['SIN RIESGO', 'BAJO', 'MEDIO', 'ALTO', 'MUY ALTO']} /></Field>
      </Grid>
      <Field label="Resultado colectivo"><TextoLargo rows={3} value={f.resumenagregado} maxLength={4000} placeholder="Dimensiones con mayor riesgo, por área o sede (sin nombres)" onChange={(e) => setF({ ...f, resumenagregado: e.target.value })} /></Field>
      <Field label="Acciones de intervención"><TextoLargo rows={2} value={f.acciones} maxLength={4000} onChange={(e) => setF({ ...f, acciones: e.target.value })} /></Field>
      <Field label="Informe del especialista"><SubirArchivo value={f.informeurl} onChange={(u) => setF({ ...f, informeurl: u ?? '' })} /></Field>
      {excede && <Alerta msg={{ tipo: 'err', texto: 'Los evaluados no pueden superar la población.' }} />}
      <Pie onClose={onClose} onOk={() => r.mutate()} ok={!excede && !!f.anio} cargando={r.isPending} />
    </Modal>
  );
}
