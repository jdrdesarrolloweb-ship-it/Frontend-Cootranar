import { useState } from 'react';
import type { Curso } from './DesarrolloPages';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Layout } from '../../components/layout/Layout';
import {
  gh,
  type CapacitacionGeneral,
  type CicloDesempeno,
  type EvaluacionDesempeno,
} from '../../../infrastructure/services/gestionHumanaApi';
import {
  Alerta, Avisos, Badge, BLUE, Btn, Card, CardHeader, Check, EmpleadoPicker, Encabezado, Estado, Field, Grid, Input,
  Modal, Select, StatCard, SubirArchivo, Tabla, Tabs, TextoLargo, VerArchivo, errorMsg, etiqueta, fd, hh, hoyCO,
  money, useAreas, useCatalogos, useMensaje, usePuedeGestionar, useTabUrl,
  IrA,
} from './ghUi';
import { ROUTES } from '../../../shared/constants';

type Tab = 'ciclos' | 'capacitaciones' | 'plan';
const TABS: readonly Tab[] = ['ciclos', 'capacitaciones', 'plan'];

export const DesempenoPage = () => {
  const [tab, setTab] = useTabUrl<Tab>('ciclos', TABS);
  const m = useMensaje();
  return (
    <Layout>
      <Encabezado icono="grading" titulo="Desempeño y capacitación" subtitulo="Ciclos de evaluación por criterios ponderados, planes de mejora y plan anual de formación">
        <IrA ruta={ROUTES.GH_CURSOS} icono="menu_book">Catálogo de cursos</IrA>
        <IrA ruta={ROUTES.GH_MATRIZ_FORMACION} icono="grid_on">Matriz de formación</IrA>
      </Encabezado>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'ciclos', label: 'Evaluación de desempeño', icon: 'grading' },
        { id: 'capacitaciones', label: 'Capacitaciones', icon: 'school' },
        { id: 'plan', label: 'Plan anual de formación', icon: 'event_note' },
      ]} />
      {tab === 'ciclos' && <TabCiclos onOk={m.ok} onErr={m.err} />}
      {tab === 'capacitaciones' && <TabCapacitaciones onOk={m.ok} onErr={m.err} />}
      {tab === 'plan' && <TabPlanFormacion />}
    </Layout>
  );
};

// ── 1. Ciclos de evaluación de desempeño ─────────────────────────────────
function TabCiclos({ onOk, onErr }: { onOk: (t: string) => void; onErr: (e: unknown) => void }) {
  const puede = usePuedeGestionar();
  const qc = useQueryClient();
  const [modalCiclo, setModalCiclo] = useState<CicloDesempeno | 'nuevo' | null>(null);
  const [verId, setVerId] = useState<number | null>(null);
  const lista = useQuery({ queryKey: ['gh', 'desempeno', 'ciclos'], queryFn: () => gh.get<CicloDesempeno[]>('/desempeno/ciclos') });

  const eliminar = useMutation({
    mutationFn: (id: number) => gh.del(`/desempeno/ciclos/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'desempeno'] }); onOk('Ciclo eliminado'); },
    onError: onErr,
  });

  return (
    <Card>
      <CardHeader icon="grading" title="Ciclos de evaluación de desempeño">
        {puede && <Btn small icon="add" onClick={() => setModalCiclo('nuevo')}>Nuevo ciclo</Btn>}
      </CardHeader>
      <Tabla cargando={lista.isLoading} filas={lista.data ?? []} clave={(c) => c.idciclo} onFila={(c) => setVerId(c.idciclo)} vacio="Sin ciclos de evaluación"
        columnas={[
          { label: 'Ciclo', render: (c) => <><b>{c.nombre}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>{c.area ?? 'Toda la empresa'}</div></> },
          { label: 'Período evaluado', render: (c) => `${fd(c.desde)} al ${fd(c.hasta)}` },
          { label: 'Fecha límite', render: (c) => fd(c.fechalimite) },
          { label: 'Avance', align: 'right', render: (c) => `${c.finalizadas} / ${c.evaluaciones}` },
          { label: 'Promedio', align: 'right', render: (c) => c.promedio != null ? <b>{c.promedio}</b> : '—' },
          { label: 'Estado', render: (c) => <Estado v={c.estado} /> },
          {
            label: '', align: 'right', render: (c) => puede && c.estado === 'BORRADOR' && (
              <Btn small variant="ghost" icon="delete" title="Eliminar borrador" onClick={() => { if (confirm('¿Eliminar este ciclo en borrador?')) eliminar.mutate(c.idciclo); }} />
            ),
          },
        ]} />
      {modalCiclo && <CicloModal inicial={modalCiclo === 'nuevo' ? null : modalCiclo} onClose={() => setModalCiclo(null)} onOk={(t) => { setModalCiclo(null); onOk(t); }} />}
      {verId && <CicloDetalleModal idciclo={verId} onClose={() => setVerId(null)} onOk={onOk} />}
    </Card>
  );
}

function CicloModal({ inicial, onClose, onOk }: { inicial: CicloDesempeno | null; onClose: () => void; onOk: (t: string) => void }) {
  const qc = useQueryClient();
  const areas = useAreas(true);
  const anio = hoyCO().slice(0, 4);
  const [f, setF] = useState({
    nombre: inicial?.nombre ?? `Evaluación ${anio}`, desde: inicial?.desde ?? `${anio}-01-01`,
    hasta: inicial?.hasta ?? `${anio}-06-30`, fechalimite: inicial?.fechalimite ?? '',
    idarea: inicial?.idarea ? String(inicial.idarea) : '', descripcion: inicial?.descripcion ?? '',
  });
  const [criterios, setCriterios] = useState<{ nombre: string; descripcion: string; peso: string }[]>(
    inicial?.criterios?.map((k) => ({ nombre: k.nombre, descripcion: k.descripcion ?? '', peso: String(k.peso) })) ?? [
      { nombre: 'Cumplimiento de funciones y metas', descripcion: 'Calidad y oportunidad del trabajo', peso: '40' },
      { nombre: 'Seguridad y cumplimiento normativo', descripcion: 'Respeto de normas operativas y SST', peso: '30' },
      { nombre: 'Trabajo en equipo y servicio', descripcion: 'Actitud, comunicación y trato al usuario', peso: '30' },
    ],
  );
  const suma = Math.round(criterios.reduce((s, k) => s + (Number(k.peso) || 0), 0) * 100) / 100;
  const mut = useMutation({
    mutationFn: () => {
      const body = {
        ...f, idarea: f.idarea ? Number(f.idarea) : null, fechalimite: f.fechalimite || null,
        criterios: criterios.map((k) => ({ nombre: k.nombre, descripcion: k.descripcion || null, peso: Number(k.peso) })),
      };
      return inicial ? gh.put(`/desempeno/ciclos/${inicial.idciclo}`, body) : gh.post('/desempeno/ciclos', body);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'desempeno'] }); onOk(inicial ? 'Ciclo actualizado' : 'Ciclo creado en borrador'); },
  });
  return (
    <Modal titulo={inicial ? 'Editar ciclo' : 'Nuevo ciclo de evaluación'} onClose={onClose} ancho={720}>
      {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
      <Grid cols={2}>
        <Field label="Nombre del ciclo" required><Input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></Field>
        <Field label="Área (vacío = toda la empresa)"><Select value={f.idarea} onChange={(v) => setF({ ...f, idarea: v })} vacio="Toda la empresa" opciones={(areas.data ?? []).map((a) => ({ value: a.idarea, label: a.nombre }))} /></Field>
      </Grid>
      <Grid cols={3}>
        <Field label="Período desde" required><Input type="date" value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} /></Field>
        <Field label="Período hasta" required><Input type="date" value={f.hasta} onChange={(e) => setF({ ...f, hasta: e.target.value })} /></Field>
        <Field label="Fecha límite para evaluar"><Input type="date" value={f.fechalimite} onChange={(e) => setF({ ...f, fechalimite: e.target.value })} /></Field>
      </Grid>
      <div style={{ margin: '10px 0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <b style={{ fontSize: 13 }}>Criterios (pesos suman: <span style={{ color: suma === 100 ? '#15803d' : '#b91c1c' }}>{suma}%</span>)</b>
          <Btn small variant="secondary" icon="add" onClick={() => setCriterios([...criterios, { nombre: '', descripcion: '', peso: '0' }])}>Agregar criterio</Btn>
        </div>
        {criterios.map((k, idx) => (
          <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1.5fr 1.5fr 80px 32px', gap: 6, marginBottom: 6 }}>
            <Input placeholder="Criterio" value={k.nombre} onChange={(e) => setCriterios(criterios.map((x, i) => i === idx ? { ...x, nombre: e.target.value } : x))} />
            <Input placeholder="Descripción" value={k.descripcion} onChange={(e) => setCriterios(criterios.map((x, i) => i === idx ? { ...x, descripcion: e.target.value } : x))} />
            <Input type="number" min={1} max={100} value={k.peso} onChange={(e) => setCriterios(criterios.map((x, i) => i === idx ? { ...x, peso: e.target.value } : x))} />
            <Btn small variant="ghost" icon="close" disabled={criterios.length === 1} onClick={() => setCriterios(criterios.filter((_, i) => i !== idx))} />
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn disabled={suma !== 100 || mut.isPending} onClick={() => mut.mutate()}>Guardar ciclo</Btn>
      </div>
    </Modal>
  );
}

function CicloDetalleModal({ idciclo, onClose, onOk }: { idciclo: number; onClose: () => void; onOk: (t: string) => void }) {
  const puede = usePuedeGestionar();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['gh', 'desempeno', 'ciclo', idciclo], queryFn: () => gh.get<CicloDesempeno & { evaluaciones: EvaluacionDesempeno[] }>(`/desempeno/ciclos/${idciclo}`) });
  const res = useQuery({ queryKey: ['gh', 'desempeno', 'res', idciclo], enabled: q.data?.estado !== 'BORRADOR', queryFn: () => gh.get<any>(`/desempeno/ciclos/${idciclo}/resultados`) });
  const c = q.data;
  const [evalSel, setEvalSel] = useState<number | null>(null);
  const [avisos, setAvisos] = useState<string[]>([]);
  const [cambiarEval, setCambiarEval] = useState<EvaluacionDesempeno | null>(null);

  const abrir = useMutation({
    mutationFn: () => gh.patch(`/desempeno/ciclos/${idciclo}/abrir`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'desempeno'] }); onOk('Ciclo abierto y evaluaciones generadas'); },
  });
  const cerrar = useMutation({
    mutationFn: () => gh.patch<CicloDesempeno>(`/desempeno/ciclos/${idciclo}/cerrar`),
    onSuccess: (r) => { setAvisos(r.avisos ?? []); qc.invalidateQueries({ queryKey: ['gh', 'desempeno'] }); onOk('Ciclo cerrado'); },
  });

  return (
    <Modal titulo={c ? `${c.nombre} (${etiqueta(c.estado)})` : 'Ciclo de evaluación'} onClose={onClose} ancho={900}>
      {!c ? <p>Cargando…</p> : (
        <div style={{ display: 'grid', gap: 12 }}>
          {(abrir.error || cerrar.error) && <Alerta msg={{ tipo: 'err', texto: errorMsg(abrir.error || cerrar.error) }} />}
          <Avisos avisos={avisos} />
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: 13 }}>
            <div><b>Período:</b> {fd(c.desde)} al {fd(c.hasta)} · <b>Escala:</b> 1 a {c.escala ?? 5} · <Estado v={c.estado} /></div>
            {puede && (
              <div style={{ display: 'flex', gap: 6 }}>
                {c.estado === 'BORRADOR' && <Btn small icon="play_arrow" disabled={abrir.isPending} onClick={() => abrir.mutate()}>Abrir ciclo y generar evaluaciones</Btn>}
                {c.estado === 'ABIERTO' && <Btn small variant="secondary" icon="lock" disabled={cerrar.isPending} onClick={() => cerrar.mutate()}>Cerrar ciclo</Btn>}
              </div>
            )}
          </div>

          {res.data && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
              <StatCard icon="grading" label="Avance" valor={`${res.data.finalizadas} / ${res.data.total}`} />
              <StatCard icon="star" label="Promedio" valor={res.data.promedio ?? '—'} tone="#15803d" />
              {res.data.niveles?.map((n: any) => (
                <StatCard key={n.nivel} icon="leaderboard" label={etiqueta(n.nivel)} valor={n.cantidad} tone="#475569" />
              ))}
            </div>
          )}

          <Tabla filas={c.evaluaciones ?? []} clave={(e) => e.idevaluacion} onFila={(e) => setEvalSel(e.idevaluacion)} vacio={c.estado === 'BORRADOR' ? 'Abra el ciclo para generar las evaluaciones de los empleados activos.' : 'Sin evaluaciones'}
            columnas={[
              { label: 'Empleado', render: (e) => <><b>{e.empleado}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>{e.cargo ?? '—'} · {e.area ?? '—'}</div></> },
              { label: 'Evaluador', render: (e) => (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  {e.evaluador ?? 'Sin asignar'}
                  {puede && e.estado !== 'FINALIZADA' && c.estado !== 'CERRADO' && (
                    <span onClick={(x) => x.stopPropagation()}>
                      <Btn small variant="ghost" icon="swap_horiz" title="Cambiar evaluador" onClick={() => setCambiarEval(e)} />
                    </span>
                  )}
                </span>
              ) },
              { label: 'Resultado', align: 'right', render: (e) => e.resultado != null ? <b>{e.resultado}</b> : '—' },
              { label: 'Nivel', render: (e) => e.nivel ? <Estado v={e.nivel} /> : '—' },
              { label: 'Conocida', render: (e) => e.fechaconocimiento ? <Badge tone="green">Sí</Badge> : '—' },
              { label: 'Estado', render: (e) => <Estado v={e.estado} /> },
            ]} />
        </div>
      )}
      {cambiarEval && <CambiarEvaluadorModal ev={cambiarEval} onClose={() => setCambiarEval(null)}
        onOk={(t) => { setCambiarEval(null); qc.invalidateQueries({ queryKey: ['gh', 'desempeno'] }); onOk(t); }} />}
      {evalSel && <CalificarModal idevaluacion={evalSel} onClose={() => setEvalSel(null)} onOk={(t) => { setEvalSel(null); qc.invalidateQueries({ queryKey: ['gh', 'desempeno'] }); onOk(t); }} />}
    </Modal>
  );
}

export function CalificarModal({ idevaluacion, propio = false, onClose, onOk }: { idevaluacion: number; propio?: boolean; onClose: () => void; onOk: (t: string) => void }) {
  const puede = usePuedeGestionar();
  const ruta = propio ? `/mi/evaluaciones-a-cargo/${idevaluacion}` : `/desempeno/evaluaciones/${idevaluacion}`;
  const q = useQuery({ queryKey: ['gh', 'desempeno', 'eval', ruta], queryFn: () => gh.get<EvaluacionDesempeno>(ruta) });
  const ev = q.data;
  const [puntajes, setPuntajes] = useState<Record<string, string>>({});
  const [fortalezas, setFort] = useState('');
  const [aspectosmejora, setAsp] = useState('');
  const [planmejora, setPlan] = useState('');
  const [init, setInit] = useState(false);

  if (ev && !init) {
    setInit(true);
    setPuntajes(Object.fromEntries(Object.entries(ev.puntajes ?? {}).map(([k, v]) => [k, String(v)])));
    setFort(ev.fortalezas ?? '');
    setAsp(ev.aspectosmejora ?? '');
    setPlan(ev.planmejora ?? '');
  }

  const editable = ev && ev.estadociclo === 'ABIERTO' && ev.estado !== 'FINALIZADA' && (propio || puede);
  const guardar = useMutation({
    mutationFn: (finalizar: boolean) => gh.put(ruta, {
      puntajes: Object.fromEntries(Object.entries(puntajes).filter(([, v]) => v !== '').map(([k, v]) => [k, Number(v)])),
      fortalezas, aspectosmejora, planmejora, finalizar,
    }),
    onSuccess: (_, fin) => onOk(fin ? 'Evaluación finalizada' : 'Borrador guardado'),
  });
  const reabrir = useMutation({
    mutationFn: () => gh.patch(`/desempeno/evaluaciones/${idevaluacion}/reabrir`),
    onSuccess: () => onOk('Evaluación reabierta'),
  });

  return (
    <Modal titulo={ev ? `Evaluación — ${ev.empleado}` : 'Evaluación'} onClose={onClose} ancho={720}>
      {!ev ? <p>Cargando…</p> : (
        <div style={{ display: 'grid', gap: 10 }}>
          {(guardar.error || reabrir.error) && <Alerta msg={{ tipo: 'err', texto: errorMsg(guardar.error || reabrir.error) }} />}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
            <div><b>{ev.ciclo}</b> · {ev.cargo ?? '—'} · Escala 1 a {ev.escala ?? 5}</div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              {ev.resultado != null && <Badge tone="blue">{ev.resultado} / 100</Badge>}
              <Estado v={ev.estado} />
              {!propio && puede && ev.estado === 'FINALIZADA' && ev.estadociclo === 'ABIERTO' && (
                <Btn small variant="secondary" onClick={() => reabrir.mutate()}>Reabrir</Btn>
              )}
            </div>
          </div>
          {ev.operacion && (
            <div style={{ background: '#eff6ff', borderRadius: 8, padding: 10, fontSize: 12.5 }}>
              <b>Indicadores de operación del período</b> ({fd(ev.operacion.desde)} a {fd(ev.operacion.hasta)})
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 6 }}>
                {([
                  ['Siniestros', ev.operacion.siniestros], ['Comparendos', ev.operacion.comparendos], ['Excesos de velocidad', ev.operacion.excesos],
                  ['Pruebas positivas', ev.operacion.positivas], ['Días de viaje', ev.operacion.diasViaje],
                  ['Preoperacionales', ev.operacion.cumplimientoPreoperacional != null ? `${ev.operacion.preoperacionales} (${ev.operacion.cumplimientoPreoperacional} %)` : ev.operacion.preoperacionales],
                ] as [string, number | string | null][]).map(([l, v]) => <span key={l}>{l}: <b>{v ?? '—'}</b></span>)}
              </div>
              <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>{ev.operacion.nota}</div>
            </div>
          )}
          {(ev.criterios ?? []).map((k) => (
            <div key={k.idcriterio} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '8px 10px', background: '#f8fafc', borderRadius: 8 }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700 }}>{k.nombre} <span style={{ color: '#64748b', fontWeight: 400 }}>({k.peso}%)</span></div>
                {k.descripcion && <div style={{ fontSize: 11.5, color: '#64748b' }}>{k.descripcion}</div>}
              </div>
              <Input type="number" min={1} max={ev.escala ?? 5} step="0.5" disabled={!editable} style={{ width: 85 }}
                value={puntajes[String(k.idcriterio)] ?? ''} onChange={(e) => setPuntajes({ ...puntajes, [String(k.idcriterio)]: e.target.value })} />
            </div>
          ))}
          <Field label="Fortalezas"><TextoLargo rows={2} disabled={!editable} value={fortalezas} onChange={(e) => setFort(e.target.value)} /></Field>
          <Field label="Aspectos por mejorar"><TextoLargo rows={2} disabled={!editable} value={aspectosmejora} onChange={(e) => setAsp(e.target.value)} /></Field>
          <Field label="Plan de mejora (obligatorio si resultado < 75)"><TextoLargo rows={2} disabled={!editable} value={planmejora} onChange={(e) => setPlan(e.target.value)} /></Field>
          {ev.comentarioempleado && <div style={{ fontSize: 12.5, background: '#f0fdf4', padding: 10, borderRadius: 8 }}><b>Comentario del empleado:</b> {ev.comentarioempleado}</div>}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
            <Btn variant="secondary" onClick={onClose}>Cerrar</Btn>
            {editable && <>
              <Btn variant="secondary" disabled={guardar.isPending} onClick={() => guardar.mutate(false)}>Guardar borrador</Btn>
              <Btn disabled={guardar.isPending} onClick={() => guardar.mutate(true)}>Finalizar evaluación</Btn>
            </>}
          </div>
        </div>
      )}
    </Modal>
  );
}

// ── 2. Capacitaciones generales ──────────────────────────────────────────
function TabCapacitaciones({ onOk, onErr }: { onOk: (t: string) => void; onErr: (e: unknown) => void }) {
  const puede = usePuedeGestionar();
  const qc = useQueryClient();
  const cat = useCatalogos();
  const [categoria, setCategoria] = useState('');
  const [estado, setEstado] = useState('');
  const [modal, setModal] = useState<number | 'nueva' | null>(null);
  const lista = useQuery({ queryKey: ['gh', 'capacitaciones', categoria, estado], queryFn: () => gh.get<CapacitacionGeneral[]>('/capacitaciones', { categoria, estado }) });
  const eliminar = useMutation({
    mutationFn: (id: number) => gh.del(`/capacitaciones/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'capacitaciones'] }); onOk('Capacitación eliminada'); },
    onError: onErr,
  });

  return (
    <Card>
      <CardHeader icon="school" title="Capacitaciones y formación">
        {puede && <Btn small icon="add" onClick={() => setModal('nueva')}>Nueva capacitación</Btn>}
      </CardHeader>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
        <div style={{ width: 190 }}><Select value={categoria} onChange={setCategoria} vacio="Todas las categorías" opciones={cat.data?.categoriasCapacitacion ?? []} /></div>
        <div style={{ width: 180 }}><Select value={estado} onChange={setEstado} vacio="Todos los estados" opciones={cat.data?.estadosCapacitacion ?? []} /></div>
      </div>
      <Tabla cargando={lista.isLoading} filas={lista.data ?? []} clave={(k) => k.idcapacitacion} vacio="Sin capacitaciones"
        columnas={[
          { label: 'Tema', render: (k) => <><b>{k.tema}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>{k.facilitador ?? '—'}{k.area ? ` · ${k.area}` : ''}</div></> },
          { label: 'Categoría', render: (k) => <Badge tone="blue">{etiqueta(k.categoria)}</Badge> },
          { label: 'Fecha', render: (k) => fd(k.fecha) },
          { label: 'Horas', align: 'right', render: (k) => hh(k.horas) },
          { label: 'Asistentes', align: 'right', render: (k) => `${k.aprobados ?? 0} / ${typeof k.asistentes === 'number' ? k.asistentes : k.asistentes.length}` },
          { label: 'Estado', render: (k) => <Estado v={k.estado} /> },
          { label: 'Soporte', render: (k) => <VerArchivo url={k.soporteurl} /> },
          {
            label: '', align: 'right', render: (k) => puede && (
              <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                <Btn small variant="ghost" icon="edit" onClick={() => setModal(k.idcapacitacion)} />
                <Btn small variant="ghost" icon="delete" onClick={() => { if (confirm('¿Eliminar capacitación?')) eliminar.mutate(k.idcapacitacion); }} />
              </div>
            ),
          },
        ]} />
      {modal && <CapacitacionModal id={modal === 'nueva' ? null : modal} onClose={() => setModal(null)} onOk={(t) => { setModal(null); onOk(t); }} />}
    </Card>
  );
}

function CapacitacionModal({ id, onClose, onOk }: { id: number | null; onClose: () => void; onOk: (t: string) => void }) {
  const qc = useQueryClient();
  const cat = useCatalogos();
  const areas = useAreas(true);
  const cursos = useQuery({ queryKey: ['gh', 'cursos'], queryFn: () => gh.get<Curso[]>('/capacitaciones/catalogo') });
  const detalle = useQuery({ queryKey: ['gh', 'capacitacion', id], enabled: !!id, queryFn: () => gh.get<CapacitacionGeneral>(`/capacitaciones/${id}`) });
  const [init, setInit] = useState(!id);
  const [f, setF] = useState({
    tema: '', descripcion: '', fecha: hoyCO(), horas: '2', modalidad: 'PRESENCIAL', facilitador: '',
    categoria: 'FORMACION', estado: 'REALIZADA', idarea: '', costo: '', soporteurl: null as string | null, idcurso: '',
  });
  const [asistentes, setAsistentes] = useState<{ idempleado: number; empleado: string; aprobo: boolean; calificacion: string }[]>([]);
  const [pick, setPick] = useState<{ idempleado: number; nombrecompleto: string } | null>(null);

  if (detalle.data && !init) {
    const k = detalle.data;
    setInit(true);
    setF({
      tema: k.tema, descripcion: k.descripcion ?? '', fecha: k.fecha, horas: String(k.horas), modalidad: k.modalidad,
      facilitador: k.facilitador ?? '', categoria: k.categoria, estado: k.estado, idarea: k.idarea ? String(k.idarea) : '',
      costo: k.costo ? String(k.costo) : '', soporteurl: k.soporteurl, idcurso: k.idcurso ? String(k.idcurso) : '',
    });
    if (Array.isArray(k.asistentes)) {
      setAsistentes(k.asistentes.map((a) => ({ idempleado: a.idempleado, empleado: a.empleado, aprobo: a.aprobo, calificacion: a.calificacion ?? '' })));
    }
  }

  const mut = useMutation({
    mutationFn: () => {
      const body = {
        ...f, horas: Number(f.horas), idarea: f.idarea ? Number(f.idarea) : null, costo: f.costo ? Number(f.costo) : null, idcurso: f.idcurso ? Number(f.idcurso) : null,
        asistentes: asistentes.map((a) => ({ idempleado: a.idempleado, aprobo: a.aprobo, calificacion: a.calificacion ? Number(a.calificacion) : null })),
      };
      return id ? gh.put(`/capacitaciones/${id}`, body) : gh.post('/capacitaciones', body);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'capacitaciones'] }); onOk(id ? 'Capacitación actualizada' : 'Capacitación registrada'); },
  });

  return (
    <Modal titulo={id ? 'Editar capacitación' : 'Nueva capacitación'} onClose={onClose} ancho={760}>
      {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
      <Field label="Curso del catálogo">
        <Select value={f.idcurso} vacio="No corresponde a un curso obligatorio"
          onChange={(v) => { const c = (cursos.data ?? []).find((x) => String(x.idcurso) === v); setF({ ...f, idcurso: v, ...(c ? { tema: f.tema || c.nombre, categoria: c.categoria, horas: String(Number(c.horas)) } : {}) }); }}
          opciones={(cursos.data ?? []).filter((c) => c.activo || String(c.idcurso) === f.idcurso).map((c) => ({ value: c.idcurso, label: `${c.nombre} (${c.codigo})` }))} />
      </Field>
      <Field label="Tema" required><Input value={f.tema} onChange={(e) => setF({ ...f, tema: e.target.value })} /></Field>
      <Grid cols={4}>
        <Field label="Categoría" required><Select value={f.categoria} onChange={(v) => setF({ ...f, categoria: v })} opciones={cat.data?.categoriasCapacitacion ?? ['FORMACION', 'SST', 'INDUCCION', 'SEGURIDAD_VIAL']} /></Field>
        <Field label="Estado" required><Select value={f.estado} onChange={(v) => setF({ ...f, estado: v })} opciones={cat.data?.estadosCapacitacion ?? ['PROGRAMADA', 'REALIZADA', 'CANCELADA']} /></Field>
        <Field label="Fecha" required><Input type="date" value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} /></Field>
        <Field label="Horas" required><Input type="number" step="0.5" min={0.25} value={f.horas} onChange={(e) => setF({ ...f, horas: e.target.value })} /></Field>
      </Grid>
      <Grid cols={4}>
        <Field label="Modalidad"><Select value={f.modalidad} onChange={(v) => setF({ ...f, modalidad: v })} opciones={['PRESENCIAL', 'VIRTUAL']} /></Field>
        <Field label="Facilitador"><Input value={f.facilitador} onChange={(e) => setF({ ...f, facilitador: e.target.value })} /></Field>
        <Field label="Área"><Select value={f.idarea} onChange={(v) => setF({ ...f, idarea: v })} vacio="General" opciones={(areas.data ?? []).map((a) => ({ value: a.idarea, label: a.nombre }))} /></Field>
        <Field label="Costo (COP)"><Input type="number" value={f.costo} onChange={(e) => setF({ ...f, costo: e.target.value })} /></Field>
      </Grid>
      <Field label="Soporte (lista de asistencia)"><SubirArchivo value={f.soporteurl} onChange={(v) => setF({ ...f, soporteurl: v })} /></Field>
      <div style={{ margin: '10px 0' }}>
        <b style={{ fontSize: 13 }}>Asistentes ({asistentes.length})</b>
        <div style={{ marginTop: 6, marginBottom: 8 }}>
          <EmpleadoPicker estado="ACTIVO" value={pick} placeholder="Agregar asistente…" onChange={(e) => {
            if (e && !asistentes.some((a) => a.idempleado === e.idempleado)) {
              setAsistentes([...asistentes, { idempleado: e.idempleado, empleado: e.nombrecompleto, aprobo: true, calificacion: '' }]);
            }
            setPick(null);
          }} />
        </div>
        {asistentes.map((a, idx) => (
          <div key={a.idempleado} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '4px 0', borderBottom: '1px solid #f1f5f9', fontSize: 13 }}>
            <span style={{ flex: 1 }}>{a.empleado}</span>
            <Check label="Aprobó" checked={a.aprobo} onChange={(v) => setAsistentes(asistentes.map((x, i) => i === idx ? { ...x, aprobo: v } : x))} />
            <Input placeholder="Nota" value={a.calificacion} style={{ width: 75 }} onChange={(e) => setAsistentes(asistentes.map((x, i) => i === idx ? { ...x, calificacion: e.target.value } : x))} />
            <Btn small variant="ghost" icon="close" onClick={() => setAsistentes(asistentes.filter((_, i) => i !== idx))} />
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn disabled={!f.tema.trim() || mut.isPending} onClick={() => mut.mutate()}>Guardar</Btn>
      </div>
    </Modal>
  );
}

// ── 3. Plan anual de formación ───────────────────────────────────────────
function TabPlanFormacion() {
  const [anio, setAnio] = useState(Number(hoyCO().slice(0, 4)));
  const q = useQuery({ queryKey: ['gh', 'capacitaciones', 'plan', anio], queryFn: () => gh.get<any>('/capacitaciones/plan', { anio }) });
  const d = q.data;
  return (
    <Card>
      <CardHeader icon="event_note" title={`Plan anual de formación ${anio}`}>
        <Input type="number" value={anio} onChange={(e) => setAnio(Number(e.target.value) || anio)} style={{ width: 95 }} />
      </CardHeader>
      {d && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10, marginBottom: 14 }}>
          <StatCard icon="school" label="Realizadas" valor={d.total.realizadas} detalle={`${d.total.programadas} programadas`} />
          <StatCard icon="schedule" label="Horas dictadas" valor={hh(d.total.horas)} detalle={`${hh(d.total.horasPersona)} persona`} tone={BLUE} />
          <StatCard icon="groups" label="Cobertura personal" valor={d.cobertura.porcentaje != null ? `${d.cobertura.porcentaje} %` : '—'} detalle={`${d.cobertura.capacitados} de ${d.cobertura.activos} activos`} tone="#15803d" />
          <StatCard icon="payments" label="Inversión" valor={money(d.total.costo)} detalle={d.total.cumplimiento != null ? `Cumplimiento: ${d.total.cumplimiento} %` : undefined} tone="#b45309" />
        </div>
      )}
      <Tabla cargando={q.isLoading} filas={d ? Object.entries(d.categorias).map(([cat, g]: [string, any]) => ({ cat, ...g })) : []} clave={(r: any) => r.cat}
        columnas={[
          { label: 'Categoría', render: (r: any) => <b>{etiqueta(r.cat)}</b> },
          { label: 'Realizadas', align: 'right', render: (r: any) => r.realizadas },
          { label: 'Programadas', align: 'right', render: (r: any) => r.programadas },
          { label: 'Horas', align: 'right', render: (r: any) => hh(r.horas) },
          { label: 'Horas-persona', align: 'right', render: (r: any) => hh(r.horasPersona) },
          { label: 'Cumplimiento', align: 'right', render: (r: any) => r.cumplimiento != null ? `${r.cumplimiento} %` : '—' },
        ]} />
    </Card>
  );
}

/** Asigna o cambia el evaluador (jefe inmediato u otro empleado activo) de una evaluación no finalizada. */
function CambiarEvaluadorModal({ ev, onClose, onOk }: { ev: EvaluacionDesempeno; onClose: () => void; onOk: (t: string) => void }) {
  const [sel, setSel] = useState<{ idempleado: number; nombrecompleto: string } | null>(null);
  const mut = useMutation({
    mutationFn: (idevaluador: number | null) => gh.patch(`/desempeno/evaluaciones/${ev.idevaluacion}/evaluador`, { idevaluador }),
    onSuccess: (_r, idevaluador) => onOk(idevaluador ? `Evaluador de ${ev.empleado}: ${sel?.nombrecompleto}` : `${ev.empleado} quedó sin evaluador`),
  });
  return (
    <Modal titulo={`Evaluador de ${ev.empleado}`} onClose={onClose} ancho={520}>
      {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
      <p style={{ fontSize: 13, color: '#475569', marginTop: 0 }}>Actual: <b>{ev.evaluador ?? 'Sin asignar'}</b>. El nuevo evaluador debe ser un empleado activo distinto del evaluado; recibirá una notificación.</p>
      <Field label="Nuevo evaluador">
        <EmpleadoPicker value={sel} onChange={(x) => setSel(x)} estado="ACTIVO" />
      </Field>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 16 }}>
        <Btn variant="ghost" disabled={mut.isPending || !ev.evaluador} onClick={() => mut.mutate(null)}>Quitar evaluador</Btn>
        <div style={{ display: 'flex', gap: 8 }}>
          <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
          <Btn icon="save" disabled={mut.isPending || !sel} onClick={() => sel && mut.mutate(sel.idempleado)}>Asignar</Btn>
        </div>
      </div>
    </Modal>
  );
}
