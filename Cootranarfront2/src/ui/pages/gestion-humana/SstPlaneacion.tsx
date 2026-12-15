import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { gh } from '../../../infrastructure/services/gestionHumanaApi';
import {
  Badge, BLUE, Btn, Card, CardHeader, Check, Estado, Field, Grid, Input, Modal, Select, StatCard, SubirArchivo, Tabla,
  TextoLargo, VerArchivo, errorMsg, etiqueta, exportarExcel, fd, hoyCO, money, useCargos, useCatalogos, usePuedeGestionar, Alerta,
} from './ghUi';

/**
 * Planeación del SG-SST: plan anual de trabajo (PHVA), matriz de peligros (GTC 45) y
 * autoevaluación de estándares mínimos (Res. 0312 de 2019).
 */
type Fn = { onOk: (t: string) => void; onErr: (e: unknown) => void };

const anioActual = () => Number(hoyCO().slice(0, 4));
const ANIOS = () => { const a = anioActual(); return [a + 1, a, a - 1, a - 2, a - 3].map((x) => ({ value: x, label: String(x) })); };
const CICLOS = ['PLANEAR', 'HACER', 'VERIFICAR', 'ACTUAR'];
const TONO_NIVEL: Record<string, 'red' | 'amber' | 'blue' | 'green'> = { I: 'red', II: 'amber', III: 'blue', IV: 'green' };

// ── Plan anual de trabajo ───────────────────────────────────────────────
interface ActividadSst {
  idactividad: number; anio: number; ciclo: string; actividad: string; objetivo: string | null; responsable: string;
  fechaprogramada: string; fechaejecucion: string | null; recursos: string | null; presupuesto: string | null;
  estado: string; evidenciaurl: string | null; observacion: string | null; atrasada: boolean;
}
interface PlanSst {
  anio: number; actividades: ActividadSst[];
  resumen: { programadas: number; ejecutadas: number; atrasadas: number; cumplimiento: number | null; presupuesto: number; porCiclo: Record<string, { programadas: number; ejecutadas: number }> };
}

export function TabPlanSst({ onOk, onErr }: Fn) {
  const puede = usePuedeGestionar();
  const qc = useQueryClient();
  const [anio, setAnio] = useState(anioActual());
  const [ciclo, setCiclo] = useState('');
  const [editar, setEditar] = useState<Partial<ActividadSst> | null>(null);
  const q = useQuery({ queryKey: ['gh', 'sst', 'plan', anio], queryFn: () => gh.get<PlanSst>('/sst/plan', { anio }) });
  const copiar = useMutation({
    mutationFn: () => gh.post<{ copiadas: number; anio: number }>('/sst/plan/copiar', { origen: anio, destino: anio + 1 }),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ['gh', 'sst', 'plan'] }); onOk(`${r.copiadas} actividades copiadas al plan ${r.anio}`); setAnio(r.anio); },
    onError: onErr,
  });
  const filas = (q.data?.actividades ?? []).filter((a) => !ciclo || a.ciclo === ciclo);
  const r = q.data?.resumen;

  return (
    <>
      {r && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 12 }}>
          <StatCard icon="event_available" label="Cumplimiento a la fecha" valor={r.cumplimiento === null ? '—' : `${r.cumplimiento} %`} detalle="Ejecutadas / programadas hasta hoy" tone={r.cumplimiento !== null && r.cumplimiento < 80 ? '#b45309' : '#15803d'} />
          <StatCard icon="checklist" label="Actividades" valor={`${r.ejecutadas} / ${r.programadas}`} detalle="Ejecutadas / programadas en el año" />
          <StatCard icon="schedule" label="Atrasadas" valor={r.atrasadas} tone={r.atrasadas ? '#b91c1c' : BLUE} />
          <StatCard icon="payments" label="Presupuesto" valor={money(r.presupuesto)} />
        </div>
      )}
      <Card>
        <CardHeader icon="event_note" title={`Plan anual de trabajo SST ${anio}`}>
          <div style={{ width: 110 }}><Select value={anio} onChange={(v) => setAnio(Number(v))} opciones={ANIOS()} /></div>
          <div style={{ width: 150 }}><Select value={ciclo} onChange={setCiclo} vacio="Todos los ciclos" opciones={CICLOS} /></div>
          <Btn small variant="ghost" icon="download" onClick={() => exportarExcel(`plan-sst-${anio}`, [{
            nombre: 'Plan', filas: (q.data?.actividades ?? []).map((a) => ({
              Ciclo: a.ciclo, Actividad: a.actividad, Objetivo: a.objetivo ?? '', Responsable: a.responsable, Programada: a.fechaprogramada,
              Ejecutada: a.fechaejecucion ?? '', Recursos: a.recursos ?? '', Presupuesto: Number(a.presupuesto) || 0, Estado: a.estado,
            })),
          }])}>Excel</Btn>
          {puede && <>
            <Btn small variant="secondary" icon="content_copy" disabled={!q.data?.actividades.length || copiar.isPending}
              onClick={() => { if (window.confirm(`¿Copiar las actividades de ${anio} al plan ${anio + 1}?`)) copiar.mutate(); }}>Copiar a {anio + 1}</Btn>
            <Btn small icon="add" onClick={() => setEditar({ anio, ciclo: 'PLANEAR', estado: 'PROGRAMADA' })}>Actividad</Btn>
          </>}
        </CardHeader>
        {r && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10, fontSize: 12.5 }}>
            {CICLOS.map((c) => <Badge key={c} tone="blue">{etiqueta(c)}: {r.porCiclo[c]?.ejecutadas ?? 0}/{r.porCiclo[c]?.programadas ?? 0}</Badge>)}
          </div>
        )}
        <Tabla cargando={q.isLoading} filas={filas} clave={(a) => a.idactividad} onFila={puede ? setEditar : undefined}
          vacio="Sin actividades en el plan. El plan anual es obligatorio (Decreto 1072 de 2015, art. 2.2.4.6.8)."
          columnas={[
            { label: 'Ciclo', render: (a) => etiqueta(a.ciclo) },
            { label: 'Actividad', render: (a) => <><b>{a.actividad}</b>{a.objetivo && <div style={{ fontSize: 11.5, color: '#64748b' }}>{a.objetivo}</div>}</> },
            { label: 'Responsable', render: (a) => a.responsable },
            { label: 'Programada', render: (a) => <span style={{ color: a.atrasada ? '#b91c1c' : undefined, fontWeight: a.atrasada ? 700 : undefined }}>{fd(a.fechaprogramada)}</span> },
            { label: 'Ejecutada', render: (a) => fd(a.fechaejecucion) },
            { label: 'Presupuesto', align: 'right', render: (a) => (a.presupuesto ? money(a.presupuesto) : '—') },
            { label: 'Evidencia', render: (a) => <span onClick={(x) => x.stopPropagation()}><VerArchivo url={a.evidenciaurl} /></span> },
            { label: 'Estado', render: (a) => a.atrasada ? <Badge tone="red">Atrasada</Badge> : <Estado v={a.estado} /> },
          ]} />
      </Card>
      {editar && <ActividadSstModal inicial={editar} onClose={() => setEditar(null)} onOk={(t) => { setEditar(null); onOk(t); }} />}
    </>
  );
}

function ActividadSstModal({ inicial, onClose, onOk }: { inicial: Partial<ActividadSst>; onClose: () => void; onOk: (t: string) => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    ciclo: inicial.ciclo ?? 'PLANEAR', actividad: inicial.actividad ?? '', objetivo: inicial.objetivo ?? '', responsable: inicial.responsable ?? '',
    fechaprogramada: inicial.fechaprogramada ?? `${inicial.anio ?? anioActual()}-${hoyCO().slice(5)}`, fechaejecucion: inicial.fechaejecucion ?? '',
    recursos: inicial.recursos ?? '', presupuesto: inicial.presupuesto ?? '', estado: inicial.estado ?? 'PROGRAMADA',
    evidenciaurl: inicial.evidenciaurl ?? null as string | null, observacion: inicial.observacion ?? '',
  });
  const set = (k: keyof typeof f) => (v: string | null) => setF((p) => ({ ...p, [k]: v }));
  const guardar = useMutation({
    mutationFn: () => {
      const body = { ...f, anio: Number(f.fechaprogramada.slice(0, 4)), fechaejecucion: f.fechaejecucion || null, presupuesto: f.presupuesto === '' ? null : f.presupuesto };
      return inicial.idactividad ? gh.put(`/sst/plan/${inicial.idactividad}`, body) : gh.post('/sst/plan', body);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'sst', 'plan'] }); onOk(inicial.idactividad ? 'Actividad actualizada' : 'Actividad programada'); },
  });
  const eliminar = useMutation({
    mutationFn: () => gh.del(`/sst/plan/${inicial.idactividad}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'sst', 'plan'] }); onOk('Actividad eliminada'); },
  });
  const err = guardar.error || eliminar.error;
  return (
    <Modal titulo={inicial.idactividad ? 'Actividad del plan SST' : 'Nueva actividad del plan SST'} onClose={onClose} ancho={720}>
      {err && <Alerta msg={{ tipo: 'err', texto: errorMsg(err) }} />}
      <Grid cols={3}>
        <Field label="Ciclo PHVA" required><Select value={f.ciclo} onChange={set('ciclo')} opciones={CICLOS} /></Field>
        <Field label="Fecha programada" required><Input type="date" value={f.fechaprogramada} onChange={(e) => set('fechaprogramada')(e.target.value)} /></Field>
        <Field label="Estado"><Select value={f.estado} onChange={set('estado')} opciones={['PROGRAMADA', 'EJECUTADA', 'REPROGRAMADA', 'CANCELADA']} /></Field>
      </Grid>
      <Field label="Actividad" required><Input value={f.actividad} onChange={(e) => set('actividad')(e.target.value)} placeholder="Ej.: Simulacro de evacuación en la terminal" /></Field>
      <Grid cols={2}>
        <Field label="Objetivo / meta"><Input value={f.objetivo} onChange={(e) => set('objetivo')(e.target.value)} /></Field>
        <Field label="Responsable" required><Input value={f.responsable} onChange={(e) => set('responsable')(e.target.value)} /></Field>
        <Field label="Recursos"><Input value={f.recursos} onChange={(e) => set('recursos')(e.target.value)} /></Field>
        <Field label="Presupuesto"><Input type="number" min={0} value={f.presupuesto} onChange={(e) => set('presupuesto')(e.target.value)} /></Field>
        <Field label="Fecha de ejecución" required={f.estado === 'EJECUTADA'}><Input type="date" max={hoyCO()} value={f.fechaejecucion} onChange={(e) => set('fechaejecucion')(e.target.value)} /></Field>
        <Field label="Evidencia"><SubirArchivo value={f.evidenciaurl} onChange={set('evidenciaurl')} etiquetaBtn="Adjuntar evidencia" /></Field>
      </Grid>
      <Field label="Observación"><TextoLargo rows={2} value={f.observacion} onChange={(e) => set('observacion')(e.target.value)} /></Field>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 14 }}>
        <div>{inicial.idactividad && inicial.estado !== 'EJECUTADA' && (
          <Btn variant="danger" icon="delete" disabled={eliminar.isPending} onClick={() => { if (window.confirm('¿Eliminar la actividad?')) eliminar.mutate(); }}>Eliminar</Btn>
        )}</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Btn variant="secondary" onClick={onClose}>Cerrar</Btn>
          <Btn disabled={!f.actividad.trim() || !f.responsable.trim() || guardar.isPending} onClick={() => guardar.mutate()}>Guardar</Btn>
        </div>
      </div>
    </Modal>
  );
}

// ── Matriz de peligros (GTC 45) ─────────────────────────────────────────
interface Peligro {
  idpeligro: number; proceso: string; zona: string | null; actividad: string; idcargo: number | null; cargo: string | null; rutinaria: boolean;
  clasificacion: string; descripcion: string; efectos: string | null; controlesexistentes: string | null;
  niveldeficiencia: number; nivelexposicion: number; nivelconsecuencia: number; expuestos: number; medidas: string | null;
  activo: boolean; fechavaloracion: string; np: number; nivelProbabilidad: string; nr: number; nivel: string; aceptabilidad: string; significado: string;
}
interface MatrizPeligros { peligros: Peligro[]; resumen: { total: number; porNivel: Record<string, number>; noAceptables: number } }

export function TabPeligros({ onOk }: Fn) {
  const puede = usePuedeGestionar();
  const cat = useCatalogos();
  const [clasificacion, setClasif] = useState('');
  const [todos, setTodos] = useState(false);
  const [editar, setEditar] = useState<Partial<Peligro> | null>(null);
  const q = useQuery({ queryKey: ['gh', 'sst', 'peligros', clasificacion, todos], queryFn: () => gh.get<MatrizPeligros>('/sst/peligros', { clasificacion: clasificacion || undefined, todos: todos || undefined }) });
  const r = q.data?.resumen;
  return (
    <>
      {r && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 12 }}>
          <StatCard icon="warning" label="Peligros valorados" valor={r.total} />
          <StatCard icon="dangerous" label="No aceptables (I y II)" valor={r.noAceptables} tone={r.noAceptables ? '#b91c1c' : '#15803d'} />
          {(['I', 'II', 'III', 'IV'] as const).map((n) => <StatCard key={n} icon="shield" label={`Nivel ${n}`} valor={r.porNivel[n] ?? 0} />)}
        </div>
      )}
      <Card>
        <CardHeader icon="report" title="Matriz de identificación de peligros y valoración de riesgos (GTC 45)">
          <div style={{ width: 210 }}><Select value={clasificacion} onChange={setClasif} vacio="Todas las clasificaciones" opciones={cat.data?.clasificacionesPeligro ?? []} /></div>
          <Check label="Incluir inactivos" checked={todos} onChange={setTodos} />
          <Btn small variant="ghost" icon="download" onClick={() => exportarExcel('matriz-peligros', [{
            nombre: 'Matriz', filas: (q.data?.peligros ?? []).map((p) => ({
              Proceso: p.proceso, Zona: p.zona ?? '', Actividad: p.actividad, Cargo: p.cargo ?? '', Rutinaria: p.rutinaria ? 'Sí' : 'No',
              Clasificación: etiqueta(p.clasificacion), Peligro: p.descripcion, Efectos: p.efectos ?? '', Controles: p.controlesexistentes ?? '',
              ND: p.niveldeficiencia, NE: p.nivelexposicion, NP: p.np, NC: p.nivelconsecuencia, NR: p.nr, Nivel: p.nivel,
              Aceptabilidad: etiqueta(p.aceptabilidad), Expuestos: p.expuestos, Medidas: p.medidas ?? '', Valoración: p.fechavaloracion,
            })),
          }])}>Excel</Btn>
          {puede && <Btn small icon="add" onClick={() => setEditar({ rutinaria: true, activo: true, niveldeficiencia: 2, nivelexposicion: 1, nivelconsecuencia: 10 })}>Peligro</Btn>}
        </CardHeader>
        <Tabla cargando={q.isLoading} filas={q.data?.peligros ?? []} clave={(p) => p.idpeligro} onFila={puede ? setEditar : undefined}
          vacio="Sin peligros identificados"
          columnas={[
            { label: 'Proceso / actividad', render: (p) => <><b>{p.proceso}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>{p.actividad}{p.cargo ? ` · ${p.cargo}` : ''}</div></> },
            { label: 'Peligro', render: (p) => <>{p.descripcion}<div style={{ fontSize: 11.5, color: '#64748b' }}>{etiqueta(p.clasificacion)}</div></> },
            { label: 'NP', align: 'right', render: (p) => p.np },
            { label: 'NC', align: 'right', render: (p) => p.nivelconsecuencia },
            { label: 'NR', align: 'right', render: (p) => <b>{p.nr}</b> },
            { label: 'Nivel', render: (p) => <Badge tone={TONO_NIVEL[p.nivel]}>{p.nivel} · {etiqueta(p.aceptabilidad)}</Badge> },
            { label: 'Expuestos', align: 'right', render: (p) => p.expuestos },
            { label: 'Medidas', render: (p) => <span style={{ fontSize: 12 }}>{p.medidas ?? (['I', 'II'].includes(p.nivel) ? <b style={{ color: '#b91c1c' }}>Sin medidas</b> : '—')}</span> },
          ]} />
      </Card>
      {editar && <PeligroModal inicial={editar} onClose={() => setEditar(null)} onOk={(t) => { setEditar(null); onOk(t); }} />}
    </>
  );
}

const ND = [{ value: 10, label: '10 · Muy alto' }, { value: 6, label: '6 · Alto' }, { value: 2, label: '2 · Medio' }];
const NE = [{ value: 4, label: '4 · Continua' }, { value: 3, label: '3 · Frecuente' }, { value: 2, label: '2 · Ocasional' }, { value: 1, label: '1 · Esporádica' }];
const NC = [{ value: 100, label: '100 · Mortal o catastrófico' }, { value: 60, label: '60 · Muy grave' }, { value: 25, label: '25 · Grave' }, { value: 10, label: '10 · Leve' }];

/** Misma valoración que el backend (GTC 45) para mostrarla mientras se diligencia. */
function valorar(nd: number, ne: number, nc: number) {
  const np = nd * ne; const nr = np * nc;
  const nivel = nr >= 600 ? 'I' : nr >= 150 ? 'II' : nr >= 40 ? 'III' : 'IV';
  return { np, nr, nivel };
}

function PeligroModal({ inicial, onClose, onOk }: { inicial: Partial<Peligro>; onClose: () => void; onOk: (t: string) => void }) {
  const qc = useQueryClient();
  const cat = useCatalogos();
  const cargos = useCargos(true);
  const [f, setF] = useState({
    proceso: inicial.proceso ?? '', zona: inicial.zona ?? '', actividad: inicial.actividad ?? '', idcargo: inicial.idcargo ? String(inicial.idcargo) : '',
    rutinaria: inicial.rutinaria ?? true, clasificacion: inicial.clasificacion ?? 'CONDICIONES_SEGURIDAD', descripcion: inicial.descripcion ?? '',
    efectos: inicial.efectos ?? '', controlesexistentes: inicial.controlesexistentes ?? '', niveldeficiencia: inicial.niveldeficiencia ?? 2,
    nivelexposicion: inicial.nivelexposicion ?? 1, nivelconsecuencia: inicial.nivelconsecuencia ?? 10, expuestos: inicial.expuestos ?? 0,
    medidas: inicial.medidas ?? '', activo: inicial.activo ?? true, fechavaloracion: inicial.fechavaloracion ?? hoyCO(),
  });
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const v = valorar(Number(f.niveldeficiencia), Number(f.nivelexposicion), Number(f.nivelconsecuencia));
  const [avisos, setAvisos] = useState<string[]>([]);
  const guardar = useMutation({
    mutationFn: () => {
      const body = { ...f, idcargo: f.idcargo || null };
      return inicial.idpeligro ? gh.put<{ avisos: string[] }>(`/sst/peligros/${inicial.idpeligro}`, body) : gh.post<{ avisos: string[] }>('/sst/peligros', body);
    },
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['gh', 'sst', 'peligros'] });
      if (r.avisos?.length) setAvisos(r.avisos); else onOk(inicial.idpeligro ? 'Peligro actualizado' : 'Peligro registrado');
    },
  });
  return (
    <Modal titulo={inicial.idpeligro ? 'Peligro y valoración del riesgo' : 'Nuevo peligro'} onClose={onClose} ancho={820}>
      {guardar.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(guardar.error) }} />}
      {avisos.length > 0 && <Alerta msg={{ tipo: 'err', texto: avisos.join(' ') }} />}
      <Grid cols={3}>
        <Field label="Proceso" required><Input value={f.proceso} onChange={(e) => set('proceso')(e.target.value)} placeholder="Ej.: Operación de transporte" /></Field>
        <Field label="Zona / lugar"><Input value={f.zona} onChange={(e) => set('zona')(e.target.value)} /></Field>
        <Field label="Actividad" required><Input value={f.actividad} onChange={(e) => set('actividad')(e.target.value)} placeholder="Ej.: Conducción en carretera" /></Field>
        <Field label="Cargo expuesto"><Select value={f.idcargo} onChange={set('idcargo')} vacio="Todos / varios" opciones={(cargos.data ?? []).map((c) => ({ value: c.idcargo, label: c.nombre }))} /></Field>
        <Field label="Clasificación" required><Select value={f.clasificacion} onChange={set('clasificacion')} opciones={cat.data?.clasificacionesPeligro ?? [f.clasificacion]} /></Field>
        <Field label="Expuestos"><Input type="number" min={0} value={f.expuestos} onChange={(e) => set('expuestos')(Number(e.target.value))} /></Field>
      </Grid>
      <Field label="Descripción del peligro" required><Input value={f.descripcion} onChange={(e) => set('descripcion')(e.target.value)} placeholder="Ej.: Accidente de tránsito" /></Field>
      <Grid cols={2}>
        <Field label="Efectos posibles"><TextoLargo rows={2} value={f.efectos} onChange={(e) => set('efectos')(e.target.value)} /></Field>
        <Field label="Controles existentes (fuente, medio, individuo)"><TextoLargo rows={2} value={f.controlesexistentes} onChange={(e) => set('controlesexistentes')(e.target.value)} /></Field>
      </Grid>
      <Grid cols={3}>
        <Field label="Nivel de deficiencia (ND)"><Select value={f.niveldeficiencia} onChange={(x) => set('niveldeficiencia')(Number(x))} opciones={ND} /></Field>
        <Field label="Nivel de exposición (NE)"><Select value={f.nivelexposicion} onChange={(x) => set('nivelexposicion')(Number(x))} opciones={NE} /></Field>
        <Field label="Nivel de consecuencia (NC)"><Select value={f.nivelconsecuencia} onChange={(x) => set('nivelconsecuencia')(Number(x))} opciones={NC} /></Field>
      </Grid>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', margin: '4px 0 10px', fontSize: 13 }}>
        NP = {v.np} · <b>NR = {v.nr}</b> <Badge tone={TONO_NIVEL[v.nivel]}>Nivel {v.nivel}</Badge>
      </div>
      <Field label="Medidas de intervención" required={['I', 'II'].includes(v.nivel)}>
        <TextoLargo rows={2} value={f.medidas} onChange={(e) => set('medidas')(e.target.value)} placeholder="Eliminación, sustitución, controles de ingeniería, administrativos, EPP" />
      </Field>
      <Grid cols={3}>
        <Field label="Fecha de valoración"><Input type="date" value={f.fechavaloracion} onChange={(e) => set('fechavaloracion')(e.target.value)} /></Field>
        <div style={{ paddingTop: 26 }}><Check label="Actividad rutinaria" checked={f.rutinaria} onChange={set('rutinaria')} /></div>
        <div style={{ paddingTop: 26 }}><Check label="Activo" checked={f.activo} onChange={set('activo')} /></div>
      </Grid>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={avisos.length ? () => onOk('Peligro guardado') : onClose}>Cerrar</Btn>
        <Btn disabled={!f.proceso.trim() || !f.actividad.trim() || !f.descripcion.trim() || guardar.isPending} onClick={() => guardar.mutate()}>Guardar</Btn>
      </div>
    </Modal>
  );
}

// ── Autoevaluación de estándares mínimos (Res. 0312) ───────────────────
interface Respuesta0312 { estado: 'CUMPLE' | 'NO_CUMPLE' | 'NO_APLICA'; justificacion?: string | null; evidencia?: string | null }
interface Estandar0312 { codigo: string; ciclo: string; estandar: string; item: string; valor: number; respuesta: Respuesta0312 | null }
interface Calificacion0312 {
  puntaje: number; porCiclo: Record<string, { obtenido: number; maximo: number }>; respondidos: number; total: number;
  faltantes: string[]; valoracion: string; accion: string;
}
interface Autoevaluacion0312 {
  anio: number; estado: 'NUEVA' | 'BORRADOR' | 'CERRADA'; fecha?: string; trabajadores?: number; planmejora?: string | null;
  estandares: Estandar0312[]; calificacion: Calificacion0312;
}
const TONO_VAL: Record<string, 'red' | 'amber' | 'green'> = { CRITICO: 'red', MODERADAMENTE_ACEPTABLE: 'amber', ACEPTABLE: 'green' };

export function TabEstandares0312({ onOk }: Fn) {
  const puede = usePuedeGestionar();
  const qc = useQueryClient();
  const [anio, setAnio] = useState(anioActual());
  const q = useQuery({ queryKey: ['gh', 'sst', '0312', anio], queryFn: () => gh.get<Autoevaluacion0312>(`/sst/autoevaluaciones/${anio}`) });
  const hist = useQuery({ queryKey: ['gh', 'sst', '0312', 'historico'], queryFn: () => gh.get<{ anio: number; puntaje: number; valoracion: string; estado: string; fecha: string }[]>('/sst/autoevaluaciones') });
  const [cambios, setCambios] = useState<Record<string, Respuesta0312 | null>>({});
  const [plan, setPlan] = useState<string | null>(null);
  const a = q.data;
  const cerrada = a?.estado === 'CERRADA';
  const editable = puede && !cerrada;

  const respuesta = (e: Estandar0312) => (e.codigo in cambios ? cambios[e.codigo] : e.respuesta);
  const set = (codigo: string, r: Partial<Respuesta0312>) => {
    const actual = cambios[codigo] ?? a?.estandares.find((e) => e.codigo === codigo)?.respuesta ?? { estado: 'CUMPLE' as const };
    setCambios((p) => ({ ...p, [codigo]: { ...actual, ...r } as Respuesta0312 }));
  };
  const invalidar = () => { qc.invalidateQueries({ queryKey: ['gh', 'sst', '0312'] }); setCambios({}); setPlan(null); };
  const guardar = useMutation({
    mutationFn: (cerrar: boolean) => gh.put(`/sst/autoevaluaciones/${anio}`, { items: cambios, planmejora: plan ?? undefined, cerrar }),
    onSuccess: (_r, cerrar) => { invalidar(); onOk(cerrar ? 'Autoevaluación cerrada' : 'Autoevaluación guardada'); },
  });
  const reabrir = useMutation({
    mutationFn: () => gh.patch(`/sst/autoevaluaciones/${anio}/reabrir`),
    onSuccess: () => { invalidar(); onOk('Autoevaluación reabierta'); },
  });
  const grupos = useMemo(() => {
    const m = new Map<string, Estandar0312[]>();
    for (const e of a?.estandares ?? []) m.set(e.ciclo, [...(m.get(e.ciclo) ?? []), e]);
    return [...m.entries()];
  }, [a]);
  const c = a?.calificacion;
  const pendientes = Object.keys(cambios).length;
  const err = guardar.error || reabrir.error;

  return (
    <>
      {err && <Alerta msg={{ tipo: 'err', texto: errorMsg(err) }} />}
      {c && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, marginBottom: 12 }}>
          <StatCard icon="verified" label={`Puntaje ${anio}`} valor={`${c.puntaje} / 100`} detalle={<Badge tone={TONO_VAL[c.valoracion]}>{etiqueta(c.valoracion)}</Badge>} />
          <StatCard icon="rule" label="Ítems calificados" valor={`${c.respondidos} / ${c.total}`} tone={c.faltantes.length ? '#b45309' : '#15803d'} />
          {CICLOS.map((k) => c.porCiclo[k] && <StatCard key={k} icon="donut_large" label={etiqueta(k)} valor={`${c.porCiclo[k].obtenido} / ${c.porCiclo[k].maximo}`} />)}
        </div>
      )}
      <Card>
        <CardHeader icon="fact_check" title="Autoevaluación de estándares mínimos (Res. 0312 de 2019)">
          <div style={{ width: 110 }}><Select value={anio} onChange={(v) => { setAnio(Number(v)); setCambios({}); setPlan(null); }} opciones={ANIOS()} /></div>
          {a && <Estado v={a.estado === 'NUEVA' ? 'BORRADOR' : a.estado} />}
          {puede && cerrada && <Btn small variant="secondary" icon="lock_open" disabled={reabrir.isPending} onClick={() => reabrir.mutate()}>Reabrir</Btn>}
          {editable && <>
            <Btn small variant="secondary" icon="save" disabled={!pendientes || guardar.isPending} onClick={() => guardar.mutate(false)}>Guardar{pendientes ? ` (${pendientes})` : ''}</Btn>
            <Btn small icon="lock" disabled={guardar.isPending} onClick={() => { if (window.confirm('¿Cerrar la autoevaluación? Debe estar completa.')) guardar.mutate(true); }}>Cerrar</Btn>
          </>}
        </CardHeader>
        {c && <p style={{ fontSize: 13, color: '#475569', margin: '0 0 10px' }}><b>Acción:</b> {c.accion}</p>}
        <p style={{ fontSize: 12, color: '#64748b', margin: '0 0 10px' }}>
          Valores de la tabla del art. 27 (empresas de más de 50 trabajadores). Lo que cumple o no aplica (con justificación) suma su valor; lo que no cumple suma 0.
        </p>
        {q.isLoading ? <p>Cargando…</p> : grupos.map(([ciclo, lista]) => (
          <div key={ciclo} style={{ marginBottom: 14 }}>
            <h3 style={{ fontSize: 14, margin: '8px 0', color: BLUE }}>{etiqueta(ciclo)}</h3>
            <Tabla filas={lista} clave={(e) => e.codigo}
              columnas={[
                { label: 'Ítem', width: 60, render: (e) => <b>{e.codigo}</b> },
                { label: 'Estándar', render: (e) => <>{e.item}<div style={{ fontSize: 11.5, color: '#64748b' }}>{e.estandar}</div></> },
                { label: 'Valor', align: 'right', width: 60, render: (e) => e.valor },
                {
                  label: 'Calificación', width: 170, render: (e) => {
                    const r = respuesta(e);
                    return editable
                      ? <Select value={r?.estado ?? ''} vacio="Sin calificar" opciones={['CUMPLE', 'NO_CUMPLE', 'NO_APLICA']}
                          onChange={(v) => (v ? set(e.codigo, { estado: v as Respuesta0312['estado'] }) : setCambios((p) => ({ ...p, [e.codigo]: null })))} />
                      : r ? <Estado v={r.estado} /> : <span style={{ color: '#94a3b8' }}>—</span>;
                  },
                },
                {
                  label: 'Justificación / evidencia', render: (e) => {
                    const r = respuesta(e);
                    if (!editable) return <span style={{ fontSize: 12 }}>{r?.justificacion ?? ''} <VerArchivo url={r?.evidencia} /></span>;
                    if (!r) return null;
                    return (
                      <div style={{ display: 'grid', gap: 4 }}>
                        <Input value={r.justificacion ?? ''} placeholder={r.estado === 'NO_APLICA' ? 'Justificación (obligatoria)' : 'Observación'}
                          onChange={(x) => set(e.codigo, { justificacion: x.target.value })} />
                        <SubirArchivo value={r.evidencia ?? null} onChange={(u) => set(e.codigo, { evidencia: u })} etiquetaBtn="Evidencia" />
                      </div>
                    );
                  },
                },
              ]} />
          </div>
        ))}
        {a && (c?.valoracion !== 'ACEPTABLE' || a.planmejora) && (
          <Field label="Plan de mejoramiento (obligatorio si la valoración no es aceptable)">
            <TextoLargo rows={4} disabled={!editable} value={plan ?? a.planmejora ?? ''} onChange={(e) => setPlan(e.target.value)} />
          </Field>
        )}
      </Card>
      {!!hist.data?.length && (
        <Card>
          <CardHeader icon="history" title="Autoevaluaciones anteriores" />
          <Tabla filas={hist.data} clave={(h) => h.anio} onFila={(h) => setAnio(h.anio)}
            columnas={[
              { label: 'Año', render: (h) => <b>{h.anio}</b> },
              { label: 'Fecha', render: (h) => fd(h.fecha) },
              { label: 'Puntaje', align: 'right', render: (h) => h.puntaje },
              { label: 'Valoración', render: (h) => <Badge tone={TONO_VAL[h.valoracion]}>{etiqueta(h.valoracion)}</Badge> },
              { label: 'Estado', render: (h) => <Estado v={h.estado} /> },
            ]} />
        </Card>
      )}
    </>
  );
}
