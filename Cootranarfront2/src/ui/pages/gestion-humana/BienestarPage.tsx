import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Layout } from '../../components/layout/Layout';
import { gh } from '../../../infrastructure/services/gestionHumanaApi';
import {
  Alerta, Badge, BLUE, Btn, Card, CardHeader, Check, EmpleadoPicker, Encabezado, Estado, Field, Grid, Input, Modal, Select, StatCard,
  SubirArchivo, Tabla, Tabs, TextoLargo, VerArchivo, errorMsg, etiqueta, exportarExcel, fd, hoyCO, money, useCatalogos,
  useMensaje, usePuedeGestionar, useTabUrl,
  IrA,
} from './ghUi';
import { ROUTES } from '../../../shared/constants';

/** Bienestar laboral: programa de actividades y encuestas de clima laboral anónimas. */
type Tab = 'actividades' | 'encuestas';
const TABS: readonly Tab[] = ['actividades', 'encuestas'];
const anioActual = () => Number(hoyCO().slice(0, 4));

export const BienestarPage = () => {
  const [tab, setTab] = useTabUrl<Tab>('actividades', TABS);
  const m = useMensaje();
  return (
    <Layout>
      <Encabezado icono="volunteer_activism" titulo="Bienestar laboral" subtitulo="Programa de bienestar (cobertura, presupuesto y satisfacción) y encuestas de clima laboral anónimas">
        <IrA ruta={ROUTES.GH_RECONOCIMIENTOS} icono="military_tech">Reconocimientos</IrA>
      </Encabezado>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'actividades', label: 'Actividades', icon: 'celebration' },
        { id: 'encuestas', label: 'Clima laboral', icon: 'poll' },
      ]} />
      {tab === 'actividades' && <TabActividades onOk={m.ok} />}
      {tab === 'encuestas' && <TabEncuestas onOk={m.ok} />}
    </Layout>
  );
};

// ── Actividades ─────────────────────────────────────────────────────────
interface ActividadBienestar {
  idactividad: number; nombre: string; categoria: string; fecha: string; lugar: string | null; descripcion: string | null; responsable: string | null;
  presupuesto: string | null; costo: string | null; aliado: string | null; estado: string; satisfaccion: string | null; soporteurl: string | null;
  numparticipantes?: number; participantes?: { idempleado: number; nombrecompleto: string; documento: string; cargo: string | null; area: string | null }[];
  cupos?: number | null; inscritos?: { idempleado: number; asistio: boolean | null; nombrecompleto: string; cargo: string | null }[];
}
interface ResumenBienestar {
  anio: number; actividades: ActividadBienestar[];
  resumen: { programadas: number; realizadas: number; presupuesto: number; ejecutado: number; cobertura: number | null; empleadosAlcanzados: number; satisfaccion: number | null };
}

function TabActividades({ onOk }: { onOk: (t: string) => void }) {
  const puede = usePuedeGestionar();
  const [anio, setAnio] = useState(anioActual());
  const [editar, setEditar] = useState<number | 'nueva' | null>(null);
  const q = useQuery({ queryKey: ['gh', 'bienestar', 'actividades', anio], queryFn: () => gh.get<ResumenBienestar>('/bienestar/actividades', { anio }) });
  const r = q.data?.resumen;
  return (
    <>
      {r && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, marginBottom: 12 }}>
          <StatCard icon="event_available" label="Realizadas" valor={`${r.realizadas} / ${r.programadas}`} />
          <StatCard icon="groups" label="Cobertura" valor={r.cobertura === null ? '—' : `${r.cobertura} %`} detalle={`${r.empleadosAlcanzados} empleados participaron`} />
          <StatCard icon="sentiment_satisfied" label="Satisfacción" valor={r.satisfaccion === null ? '—' : `${r.satisfaccion} / 5`} />
          <StatCard icon="payments" label="Ejecutado / presupuesto" valor={<span style={{ fontSize: 15 }}>{money(r.ejecutado)} / {money(r.presupuesto)}</span>} />
        </div>
      )}
      <Card>
        <CardHeader icon="celebration" title={`Programa de bienestar ${anio}`}>
          <div style={{ width: 110 }}><Select value={anio} onChange={(v) => setAnio(Number(v))} opciones={[anioActual() + 1, anioActual(), anioActual() - 1, anioActual() - 2].map((a) => ({ value: a, label: String(a) }))} /></div>
          <Btn small variant="ghost" icon="download" onClick={() => exportarExcel(`bienestar-${anio}`, [{
            nombre: 'Actividades', filas: (q.data?.actividades ?? []).map((a) => ({
              Fecha: a.fecha, Actividad: a.nombre, Categoría: etiqueta(a.categoria), Lugar: a.lugar ?? '', Responsable: a.responsable ?? '',
              Participantes: a.numparticipantes ?? 0, Presupuesto: Number(a.presupuesto) || 0, Costo: Number(a.costo) || 0,
              Satisfacción: a.satisfaccion ?? '', Estado: a.estado,
            })),
          }])}>Excel</Btn>
          {puede && <Btn small icon="add" onClick={() => setEditar('nueva')}>Actividad</Btn>}
        </CardHeader>
        <Tabla cargando={q.isLoading} filas={q.data?.actividades ?? []} clave={(a) => a.idactividad} onFila={(a) => setEditar(a.idactividad)} vacio="Sin actividades este año"
          columnas={[
            { label: 'Fecha', render: (a) => fd(a.fecha) },
            { label: 'Actividad', render: (a) => <><b>{a.nombre}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>{etiqueta(a.categoria)}{a.lugar ? ` · ${a.lugar}` : ''}</div></> },
            { label: 'Participantes', align: 'right', render: (a) => a.numparticipantes ?? 0 },
            { label: 'Costo', align: 'right', render: (a) => (a.costo ? money(a.costo) : a.presupuesto ? <span style={{ color: '#64748b' }}>{money(a.presupuesto)} (ppto.)</span> : '—') },
            { label: 'Satisfacción', align: 'right', render: (a) => (a.satisfaccion ? `${Number(a.satisfaccion)} / 5` : '—') },
            { label: 'Estado', render: (a) => <Estado v={a.estado} /> },
          ]} />
      </Card>
      {editar && <ActividadModal id={editar === 'nueva' ? null : editar} soloLectura={!puede} onClose={() => setEditar(null)} onOk={(t) => { setEditar(null); onOk(t); }} />}
    </>
  );
}

function ActividadModal({ id, soloLectura, onClose, onOk }: { id: number | null; soloLectura: boolean; onClose: () => void; onOk: (t: string) => void }) {
  const q = useQuery({ queryKey: ['gh', 'bienestar', 'actividad', id], queryFn: () => gh.get<ActividadBienestar>(`/bienestar/actividades/${id}`), enabled: !!id });
  if (id && !q.data) return <Modal titulo="Actividad de bienestar" onClose={onClose}><p>{q.error ? errorMsg(q.error) : 'Cargando…'}</p></Modal>;
  return <ActividadForm inicial={q.data ?? null} soloLectura={soloLectura} onClose={onClose} onOk={onOk} />;
}

function ActividadForm({ inicial, soloLectura, onClose, onOk }: { inicial: ActividadBienestar | null; soloLectura: boolean; onClose: () => void; onOk: (t: string) => void }) {
  const qc = useQueryClient();
  const cat = useCatalogos();
  const [f, setF] = useState({
    nombre: inicial?.nombre ?? '', categoria: inicial?.categoria ?? 'RECREACION', fecha: inicial?.fecha ?? hoyCO(), lugar: inicial?.lugar ?? '',
    descripcion: inicial?.descripcion ?? '', responsable: inicial?.responsable ?? '', presupuesto: inicial?.presupuesto ?? '', costo: inicial?.costo ?? '',
    aliado: inicial?.aliado ?? '', estado: inicial?.estado ?? 'PROGRAMADA', satisfaccion: inicial?.satisfaccion ?? '', soporteurl: inicial?.soporteurl ?? null as string | null,
    cupos: inicial?.cupos != null ? String(inicial.cupos) : '',
  });
  const [asistio, setAsistio] = useState<number[]>((inicial?.inscritos ?? []).filter((i) => i.asistio).map((i) => i.idempleado));
  const [part, setPart] = useState(inicial?.participantes?.map((p) => ({ idempleado: p.idempleado, nombrecompleto: p.nombrecompleto })) ?? []);
  const set = (k: keyof typeof f) => (v: string | null) => setF((p) => ({ ...p, [k]: v }));
  const guardar = useMutation({
    mutationFn: () => {
      const body = { ...f, cupos: f.cupos ? Number(f.cupos) : null, participantes: part.map((p) => p.idempleado) };
      return inicial ? gh.put(`/bienestar/actividades/${inicial.idactividad}`, body) : gh.post('/bienestar/actividades', body);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'bienestar'] }); onOk(inicial ? 'Actividad actualizada' : 'Actividad registrada'); },
  });
  const eliminar = useMutation({
    mutationFn: () => gh.del(`/bienestar/actividades/${inicial?.idactividad}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'bienestar'] }); onOk('Actividad eliminada'); },
  });
  const asistencia = useMutation({
    mutationFn: () => gh.post(`/bienestar/actividades/${inicial?.idactividad}/asistencia`, { asistentes: asistio }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'bienestar'] }); onOk('Asistencia registrada'); },
  });
  const err = guardar.error || eliminar.error || asistencia.error;
  const inscritos = inicial?.inscritos ?? [];
  const ro = soloLectura;
  return (
    <Modal titulo={inicial ? inicial.nombre : 'Nueva actividad de bienestar'} onClose={onClose} ancho={780}>
      {err && <Alerta msg={{ tipo: 'err', texto: errorMsg(err) }} />}
      <Grid cols={3}>
        <Field label="Nombre" required style={{ gridColumn: 'span 2' }}><Input disabled={ro} value={f.nombre} onChange={(e) => set('nombre')(e.target.value)} /></Field>
        <Field label="Categoría"><Select disabled={ro} value={f.categoria} onChange={set('categoria')} opciones={cat.data?.categoriasBienestar ?? [f.categoria]} /></Field>
        <Field label="Fecha" required><Input disabled={ro} type="date" value={f.fecha} onChange={(e) => set('fecha')(e.target.value)} /></Field>
        <Field label="Lugar"><Input disabled={ro} value={f.lugar} onChange={(e) => set('lugar')(e.target.value)} /></Field>
        <Field label="Estado"><Select disabled={ro} value={f.estado} onChange={set('estado')} opciones={['PROGRAMADA', 'REALIZADA', 'CANCELADA']} /></Field>
        <Field label="Responsable"><Input disabled={ro} value={f.responsable} onChange={(e) => set('responsable')(e.target.value)} /></Field>
        <Field label="Aliado (caja de compensación, ARL…)"><Input disabled={ro} value={f.aliado} onChange={(e) => set('aliado')(e.target.value)} /></Field>
        <Field label="Satisfacción (1 a 5)"><Input disabled={ro} type="number" min={1} max={5} step={0.1} value={f.satisfaccion} onChange={(e) => set('satisfaccion')(e.target.value)} /></Field>
        <Field label="Presupuesto"><Input disabled={ro} type="number" min={0} value={f.presupuesto} onChange={(e) => set('presupuesto')(e.target.value)} /></Field>
        <Field label="Costo real"><Input disabled={ro} type="number" min={0} value={f.costo} onChange={(e) => set('costo')(e.target.value)} /></Field>
        <Field label="Cupos (vacío: sin límite)"><Input disabled={ro} type="number" min={1} value={f.cupos} onChange={(e) => set('cupos')(e.target.value)} /></Field>
        <Field label="Soporte">{ro ? <VerArchivo url={f.soporteurl} /> : <SubirArchivo value={f.soporteurl} onChange={set('soporteurl')} />}</Field>
      </Grid>
      <Field label="Descripción"><TextoLargo disabled={ro} rows={2} value={f.descripcion} onChange={(e) => set('descripcion')(e.target.value)} /></Field>
      <Field label={`Participantes (${part.length})`}>
        {!ro && <EmpleadoPicker value={null} estado="ACTIVO" placeholder="Agregar participante…" onChange={(e) => { if (e && !part.some((p) => p.idempleado === e.idempleado)) setPart([...part, { idempleado: e.idempleado, nombrecompleto: e.nombrecompleto }]); }} />}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
          {part.map((p) => (
            <span key={p.idempleado} style={{ background: '#eef2ff', borderRadius: 999, padding: '3px 10px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              {p.nombrecompleto}
              {!ro && <button type="button" onClick={() => setPart(part.filter((x) => x.idempleado !== p.idempleado))} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#64748b' }}>×</button>}
            </span>
          ))}
        </div>
      </Field>
      {!!inscritos.length && (
        <Field label={`Inscritos desde el autoservicio (${inscritos.length}${inicial?.cupos ? ` de ${inicial.cupos} cupos` : ''})`}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 4 }}>
            {inscritos.map((i) => (
              <Check key={i.idempleado} label={i.nombrecompleto} disabled={ro || !inicial || inicial.fecha > hoyCO()} checked={asistio.includes(i.idempleado)}
                onChange={(v) => setAsistio(v ? [...asistio, i.idempleado] : asistio.filter((x) => x !== i.idempleado))} />
            ))}
          </div>
          {!ro && inicial && inicial.fecha <= hoyCO() && inicial.estado !== 'CANCELADA' && (
            <div style={{ marginTop: 6 }}><Btn small variant="secondary" icon="how_to_reg" disabled={asistencia.isPending} onClick={() => asistencia.mutate()}>Guardar asistencia ({asistio.length})</Btn></div>
          )}
          {inicial && inicial.fecha > hoyCO() && <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 4 }}>La asistencia se marca el día de la actividad o después.</div>}
        </Field>
      )}
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 14 }}>
        <div>{!ro && inicial && inicial.estado !== 'REALIZADA' && (
          <Btn variant="danger" icon="delete" disabled={eliminar.isPending} onClick={() => { if (window.confirm('¿Eliminar la actividad?')) eliminar.mutate(); }}>Eliminar</Btn>
        )}</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Btn variant="secondary" onClick={onClose}>Cerrar</Btn>
          {!ro && <Btn disabled={!f.nombre.trim() || !f.fecha || guardar.isPending} onClick={() => guardar.mutate()}>Guardar</Btn>}
        </div>
      </div>
    </Modal>
  );
}

// ── Encuestas de clima ──────────────────────────────────────────────────
interface Pregunta { id: string; texto: string; dimension: string; tipo: 'ESCALA' | 'TEXTO' }
interface EncuestaFila { idencuesta: number; titulo: string; fechainicio: string; fechafin: string; estado: string; preguntas: number; respuestas: number }
interface Encuesta { idencuesta: number; titulo: string; descripcion: string | null; preguntas: Pregunta[]; fechainicio: string; fechafin: string; estado: string; respuestas: number; participacion: number | null }
interface Resumen { respuestas: number; suficientes: boolean; minimo: number; indice?: number | null; porDimension?: { dimension: string; promedio: number | null; favorable: number | null }[]; porPregunta?: { id: string; texto: string; dimension: string; respuestas: number; promedio: number | null; favorable: number | null }[] }
interface Resultados {
  encuesta: { idencuesta: number; titulo: string; estado: string; respuestas: number; participacion: number | null };
  general: Resumen;
  porArea: { idarea: number | null; area: string; respuestas: number; suficientes: boolean; indice: number | null; porDimension: Resumen['porDimension'] | null }[];
  comentarios: { id: string; texto: string; respuestas: string[] }[];
}

function TabEncuestas({ onOk }: { onOk: (t: string) => void }) {
  const puede = usePuedeGestionar();
  const [nueva, setNueva] = useState(false);
  const [ver, setVer] = useState<number | null>(null);
  const q = useQuery({ queryKey: ['gh', 'bienestar', 'encuestas'], queryFn: () => gh.get<EncuestaFila[]>('/bienestar/encuestas') });
  return (
    <Card>
      <CardHeader icon="poll" title="Encuestas de clima laboral">
        {puede && <Btn small icon="add" onClick={() => setNueva(true)}>Encuesta</Btn>}
      </CardHeader>
      <p style={{ fontSize: 12, color: '#64748b', marginTop: 0 }}>
        Las respuestas son anónimas: se guarda quién respondió (para no repetir) separado de lo que respondió, y no se muestran grupos con menos respuestas que el mínimo configurado.
      </p>
      <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(e) => e.idencuesta} onFila={(e) => setVer(e.idencuesta)} vacio="Sin encuestas"
        columnas={[
          { label: 'Encuesta', render: (e) => <b>{e.titulo}</b> },
          { label: 'Vigencia', render: (e) => `${fd(e.fechainicio)} — ${fd(e.fechafin)}` },
          { label: 'Preguntas', align: 'right', render: (e) => e.preguntas },
          { label: 'Respuestas', align: 'right', render: (e) => e.respuestas },
          { label: 'Estado', render: (e) => <Estado v={e.estado} /> },
        ]} />
      {nueva && <EncuestaForm onClose={() => setNueva(false)} onOk={(id) => { setNueva(false); setVer(id); onOk('Encuesta creada'); }} />}
      {ver && <EncuestaModal idencuesta={ver} onClose={() => setVer(null)} onOk={onOk} />}
    </Card>
  );
}

function EncuestaForm({ inicial, onClose, onOk }: { inicial?: Encuesta; onClose: () => void; onOk: (id: number) => void }) {
  const qc = useQueryClient();
  const plantilla = useQuery({ queryKey: ['gh', 'bienestar', 'plantilla'], queryFn: () => gh.get<Pregunta[]>('/bienestar/encuestas/plantilla'), enabled: !inicial });
  const [f, setF] = useState({
    titulo: inicial?.titulo ?? `Clima laboral ${anioActual()}`, descripcion: inicial?.descripcion ?? '',
    fechainicio: inicial?.fechainicio ?? hoyCO(), fechafin: inicial?.fechafin ?? '',
  });
  const [preguntas, setPreguntas] = useState<Pregunta[] | null>(inicial?.preguntas ?? null);
  const lista = preguntas ?? plantilla.data ?? [];
  const cambiar = (i: number, p: Partial<Pregunta>) => setPreguntas(lista.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const mut = useMutation({
    mutationFn: () => {
      const body = { ...f, preguntas: lista.map((p, i) => ({ ...p, id: `p${i + 1}` })) };
      return inicial ? gh.put<Encuesta>(`/bienestar/encuestas/${inicial.idencuesta}`, body) : gh.post<Encuesta>('/bienestar/encuestas', body);
    },
    onSuccess: (e) => { qc.invalidateQueries({ queryKey: ['gh', 'bienestar', 'encuestas'] }); qc.invalidateQueries({ queryKey: ['gh', 'bienestar', 'encuesta', e.idencuesta] }); onOk(e.idencuesta); },
  });
  return (
    <Modal titulo={inicial ? 'Editar encuesta' : 'Nueva encuesta de clima laboral'} onClose={onClose} ancho={860}>
      {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
      <Grid cols={3}>
        <Field label="Título" required><Input value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} /></Field>
        <Field label="Desde" required><Input type="date" value={f.fechainicio} onChange={(e) => setF({ ...f, fechainicio: e.target.value })} /></Field>
        <Field label="Hasta" required><Input type="date" value={f.fechafin} onChange={(e) => setF({ ...f, fechafin: e.target.value })} /></Field>
      </Grid>
      <Field label="Instrucciones para el trabajador"><TextoLargo rows={2} value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} /></Field>
      <Field label={`Preguntas (${lista.length}) — escala de 1 (muy en desacuerdo) a 5 (muy de acuerdo) o texto libre`}>
        {lista.map((p, i) => (
          <div key={i} style={{ display: 'grid', gridTemplateColumns: '40px 1fr 160px 120px 36px', gap: 6, marginBottom: 6, alignItems: 'center' }}>
            <span style={{ fontSize: 12, color: '#64748b' }}>{i + 1}.</span>
            <Input value={p.texto} onChange={(e) => cambiar(i, { texto: e.target.value })} />
            <Input value={p.dimension} placeholder="Dimensión" onChange={(e) => cambiar(i, { dimension: e.target.value.toUpperCase() })} />
            <Select value={p.tipo} onChange={(v) => cambiar(i, { tipo: v as Pregunta['tipo'] })} opciones={[{ value: 'ESCALA', label: 'Escala 1–5' }, { value: 'TEXTO', label: 'Texto' }]} />
            <Btn small variant="ghost" icon="close" onClick={() => setPreguntas(lista.filter((_, j) => j !== i))} />
          </div>
        ))}
        <Btn small variant="secondary" icon="add" onClick={() => setPreguntas([...lista, { id: '', texto: '', dimension: 'GENERAL', tipo: 'ESCALA' }])}>Pregunta</Btn>
      </Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cerrar</Btn>
        <Btn disabled={!f.titulo.trim() || !f.fechafin || !lista.length || lista.some((p) => !p.texto.trim()) || mut.isPending} onClick={() => mut.mutate()}>Guardar borrador</Btn>
      </div>
    </Modal>
  );
}

function EncuestaModal({ idencuesta, onClose, onOk }: { idencuesta: number; onClose: () => void; onOk: (t: string) => void }) {
  const puede = usePuedeGestionar();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['gh', 'bienestar', 'encuesta', idencuesta], queryFn: () => gh.get<Encuesta>(`/bienestar/encuestas/${idencuesta}`) });
  const e = q.data;
  const res = useQuery({ queryKey: ['gh', 'bienestar', 'encuesta', idencuesta, 'resultados'], queryFn: () => gh.get<Resultados>(`/bienestar/encuestas/${idencuesta}/resultados`), enabled: !!e && e.estado !== 'BORRADOR' });
  const [editar, setEditar] = useState(false);
  const refrescar = () => qc.invalidateQueries({ queryKey: ['gh', 'bienestar'] });
  const estado = useMutation({ mutationFn: (v: 'ABIERTA' | 'CERRADA') => gh.patch(`/bienestar/encuestas/${idencuesta}/estado`, { estado: v }), onSuccess: (_r, v) => { refrescar(); onOk(v === 'ABIERTA' ? 'Encuesta abierta: los empleados la ven en Mi Gestión Humana' : 'Encuesta cerrada'); } });
  const eliminar = useMutation({ mutationFn: () => gh.del(`/bienestar/encuestas/${idencuesta}`), onSuccess: () => { refrescar(); onOk('Encuesta eliminada'); onClose(); } });
  if (editar && e) return <EncuestaForm inicial={e} onClose={() => setEditar(false)} onOk={() => { setEditar(false); onOk('Encuesta actualizada'); }} />;
  const r = res.data;
  const err = estado.error || eliminar.error || res.error;
  const colorProm = (n: number | null | undefined) => (n === null || n === undefined ? '#64748b' : n >= 4 ? '#15803d' : n >= 3 ? '#b45309' : '#b91c1c');
  return (
    <Modal titulo={e?.titulo ?? 'Encuesta'} onClose={onClose} ancho={900}>
      {!e ? <p>Cargando…</p> : (
        <div style={{ display: 'grid', gap: 12, fontSize: 13 }}>
          {err && <Alerta msg={{ tipo: 'err', texto: errorMsg(err) }} />}
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <div><Estado v={e.estado} /> · {fd(e.fechainicio)} — {fd(e.fechafin)} · {e.preguntas.length} preguntas · <b>{e.respuestas}</b> respuestas{e.participacion !== null && ` (${e.participacion} % de los activos)`}</div>
            {puede && (
              <div style={{ display: 'flex', gap: 6 }}>
                {e.estado === 'BORRADOR' && <>
                  <Btn small variant="danger" icon="delete" onClick={() => { if (window.confirm('¿Eliminar la encuesta?')) eliminar.mutate(); }}>Eliminar</Btn>
                  <Btn small variant="secondary" icon="edit" onClick={() => setEditar(true)}>Editar</Btn>
                  <Btn small variant="success" icon="play_arrow" onClick={() => { if (window.confirm('Al abrirla ya no se pueden cambiar las preguntas. ¿Abrir?')) estado.mutate('ABIERTA'); }}>Abrir</Btn>
                </>}
                {e.estado === 'ABIERTA' && <Btn small icon="stop" onClick={() => estado.mutate('CERRADA')}>Cerrar</Btn>}
              </div>
            )}
          </div>
          {e.estado === 'BORRADOR' ? (
            <Tabla filas={e.preguntas} clave={(p) => p.id} columnas={[
              { label: '#', render: (p) => p.id }, { label: 'Pregunta', render: (p) => p.texto },
              { label: 'Dimensión', render: (p) => etiqueta(p.dimension) }, { label: 'Tipo', render: (p) => (p.tipo === 'ESCALA' ? 'Escala 1–5' : 'Texto') },
            ]} />
          ) : !r ? <p>Cargando resultados…</p> : !r.general.suficientes ? (
            <p style={{ color: '#b45309' }}>Hay {r.general.respuestas} respuestas; los resultados se muestran desde {r.general.minimo} para proteger el anonimato.</p>
          ) : (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
                <StatCard icon="insights" label="Índice de clima" valor={`${r.general.indice ?? '—'} / 5`} tone={colorProm(r.general.indice)} />
                {r.general.porDimension?.map((d) => (
                  <StatCard key={d.dimension} icon="donut_small" label={etiqueta(d.dimension)} valor={d.promedio ?? '—'} detalle={d.favorable !== null ? `${d.favorable} % favorable` : undefined} tone={colorProm(d.promedio)} />
                ))}
              </div>
              <Card>
                <CardHeader icon="list" title="Por pregunta">
                  <Btn small variant="ghost" icon="download" onClick={() => exportarExcel(`clima-${e.idencuesta}`, [
                    { nombre: 'Preguntas', filas: (r.general.porPregunta ?? []).map((p) => ({ Pregunta: p.texto, Dimensión: p.dimension, Respuestas: p.respuestas, Promedio: p.promedio ?? '', 'Favorable %': p.favorable ?? '' })) },
                    { nombre: 'Áreas', filas: r.porArea.map((a) => ({ Área: a.area, Respuestas: a.respuestas, Índice: a.suficientes ? a.indice ?? '' : 'Reservado' })) },
                  ])}>Excel</Btn>
                </CardHeader>
                <Tabla filas={r.general.porPregunta ?? []} clave={(p) => p.id} columnas={[
                  { label: 'Pregunta', render: (p) => <>{p.texto}<div style={{ fontSize: 11, color: '#64748b' }}>{etiqueta(p.dimension)}</div></> },
                  { label: 'Promedio', align: 'right', render: (p) => <b style={{ color: colorProm(p.promedio) }}>{p.promedio ?? '—'}</b> },
                  {
                    label: 'Favorable', width: 180, render: (p) => (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <div style={{ flex: 1, height: 8, background: '#e2e8f0', borderRadius: 4 }}><div style={{ width: `${p.favorable ?? 0}%`, height: 8, background: BLUE, borderRadius: 4 }} /></div>
                        <span style={{ fontSize: 12, width: 38, textAlign: 'right' }}>{p.favorable ?? 0} %</span>
                      </div>
                    ),
                  },
                ]} />
              </Card>
              <Card>
                <CardHeader icon="apartment" title="Por área" />
                <Tabla filas={r.porArea} clave={(a) => a.idarea ?? 0} columnas={[
                  { label: 'Área', render: (a) => a.area },
                  { label: 'Respuestas', align: 'right', render: (a) => a.respuestas },
                  { label: 'Índice', align: 'right', render: (a) => (a.suficientes ? <b style={{ color: colorProm(a.indice) }}>{a.indice ?? '—'}</b> : <Badge tone="gray">Reservado</Badge>) },
                ]} />
              </Card>
              {r.comentarios.map((c) => (
                <Card key={c.id}>
                  <CardHeader icon="chat" title={`${c.texto} (${c.respuestas.length})`} />
                  <ul style={{ margin: 0, paddingLeft: 18 }}>{c.respuestas.map((t, i) => <li key={i} style={{ marginBottom: 4 }}>{t}</li>)}</ul>
                </Card>
              ))}
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
