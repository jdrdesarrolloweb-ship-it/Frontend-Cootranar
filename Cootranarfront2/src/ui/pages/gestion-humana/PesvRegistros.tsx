import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  gh, type CapacitacionPesv, type ComparendoPesv, type EvaluacionPesv, type PruebaPesv, type SiniestroPesv,
} from '../../../infrastructure/services/gestionHumanaApi';
import {
  Card, CardHeader, Btn, Tabla, Alerta, Modal, Field, Grid, Badge, useMensaje, Select, Input, TextoLargo, Check, Estado, SubirArchivo, VerArchivo,
  EmpleadoPicker, ConductorSelect, VehiculoPicker, useCatalogos, useConductores, usePuedeGestionar, errorMsg, etiqueta, fd, fh, money, hoyCO, exportarExcel,
} from './ghUi';
import type { EquipoPesv } from './PesvEquiposPage';

const TIPOS_EVALUACION = ['EXAMEN_MEDICO', 'PSICOSENSOMETRICO', 'PRUEBA_TEORICA', 'PRUEBA_PRACTICA'];
const RESULTADOS = ['APTO', 'APTO_RESTRICCIONES', 'NO_APTO'];
const MOTIVOS = ['ALEATORIA', 'PRE_DESPACHO', 'POST_SINIESTRO', 'SOSPECHA'];
const ESTADOS_COMPARENDO = ['PENDIENTE', 'ACUERDO_PAGO', 'PAGADO', 'IMPUGNADO', 'EXONERADO'];
const TIPOS_SINIESTRO = ['INCIDENTE', 'CHOQUE', 'ATROPELLO', 'VOLCAMIENTO', 'SALIDA_VIA', 'OTRO'];
const GRAVEDADES = ['SIN_DANOS', 'SOLO_DANOS', 'HERIDOS', 'FATAL'];
const ahora = () => new Date().toLocaleString('sv-SE', { timeZone: 'America/Bogota' }).slice(0, 16).replace(' ', 'T');
const sub = (t: ReactNode) => <div style={{ fontSize: 11.5, color: '#64748b' }}>{t}</div>;

/** Invalida todo lo del PESV (la habilitación depende de cada registro). */
function useInvalidarPesv() {
  const qc = useQueryClient();
  return () => { qc.invalidateQueries({ queryKey: ['gh', 'pesv'] }); qc.invalidateQueries({ queryKey: ['gh', 'alertas'] }); qc.invalidateQueries({ queryKey: ['gh', 'dashboard'] }); };
}

function Pie({ onClose, onGuardar, guardando, deshabilitado, children }: { onClose: () => void; onGuardar: () => void; guardando: boolean; deshabilitado?: boolean; children?: ReactNode }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 16 }}>
      <div>{children}</div>
      <div style={{ display: 'flex', gap: 8 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="save" disabled={deshabilitado || guardando} onClick={onGuardar}>{guardando ? 'Guardando…' : 'Guardar'}</Btn>
      </div>
    </div>
  );
}

// ── Exámenes y evaluaciones ─────────────────────────────────────────────
export function Evaluaciones() {
  const puede = usePuedeGestionar();
  const m = useMensaje();
  const [params] = useSearchParams();
  const [idempleado, setIdempleado] = useState(params.get('idempleado') ?? '');
  const [tipo, setTipo] = useState('');
  const [editar, setEditar] = useState<EvaluacionPesv | 'nuevo' | null>(null);
  const hoy = hoyCO();
  const q = useQuery({ queryKey: ['gh', 'pesv', 'evaluaciones', idempleado, tipo], queryFn: () => gh.get<EvaluacionPesv[]>('/pesv/evaluaciones', { idempleado, tipo }) });
  return (
    <Card>
      <CardHeader icon="stethoscope" title="Exámenes y evaluaciones">
        {puede && <Btn small icon="add" onClick={() => setEditar('nuevo')}>Registrar</Btn>}
      </CardHeader>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
        <div style={{ width: 280 }}><ConductorSelect value={idempleado} onChange={setIdempleado} vacio="Todos los conductores" /></div>
        <div style={{ width: 220 }}><Select value={tipo} onChange={setTipo} vacio="Todos los tipos" opciones={TIPOS_EVALUACION} /></div>
      </div>
      <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(x) => x.idevaluacion} vacio="Sin evaluaciones" onFila={puede ? setEditar : undefined}
        columnas={[
          { label: 'Fecha', render: (x) => fd(x.fecha) },
          { label: 'Conductor', render: (x) => <>{x.empleado}{sub(x.documento)}</> },
          { label: 'Tipo', render: (x) => etiqueta(x.tipo) },
          { label: 'Resultado', render: (x) => <><Estado v={x.resultado} />{x.restricciones && sub(x.restricciones)}</> },
          {
            label: 'Vence', render: (x) => !x.fechavencimiento ? '—' : (
              <span style={{ color: x.ultima && x.fechavencimiento < hoy ? '#b91c1c' : undefined, fontWeight: x.ultima && x.fechavencimiento < hoy ? 700 : 400 }}>{fd(x.fechavencimiento)}</span>
            ),
          },
          { label: 'Entidad', render: (x) => x.entidad ?? '—' },
          { label: 'Soporte', render: (x) => <span onClick={(e) => e.stopPropagation()}><VerArchivo url={x.soporteurl} /></span> },
          { label: '', render: (x) => (x.ultima ? <Badge tone="blue">Vigente</Badge> : <span style={{ fontSize: 11.5, color: '#94a3b8' }}>Histórico</span>) },
        ]} />
      <p style={{ fontSize: 12, color: '#64748b', marginBottom: 0 }}>El examen médico y el psicosensométrico son obligatorios para conducir: se toma el más reciente de cada tipo.</p>
      {editar && <EvaluacionModal x={editar === 'nuevo' ? null : editar} idempleado={idempleado} onClose={() => setEditar(null)} onOk={(t) => { setEditar(null); m.ok(t); }} />}
    </Card>
  );
}

function EvaluacionModal({ x, idempleado, onClose, onOk }: { x: EvaluacionPesv | null; idempleado: string; onClose: () => void; onOk: (t: string) => void }) {
  const invalidar = useInvalidarPesv();
  const [f, setF] = useState({
    idempleado: String(x?.idempleado ?? idempleado ?? ''), tipo: x?.tipo ?? 'EXAMEN_MEDICO', fecha: x?.fecha ?? hoyCO(), resultado: x?.resultado ?? 'APTO',
    fechavencimiento: x?.fechavencimiento ?? '', restricciones: x?.restricciones ?? '', entidad: x?.entidad ?? '',
    soporteurl: x?.soporteurl ?? null as string | null, observacion: x?.observacion ?? '',
  });
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const [error, setError] = useState('');
  const guardar = useMutation({
    mutationFn: () => {
      const body = { ...f, idempleado: Number(f.idempleado), fechavencimiento: f.fechavencimiento || null, restricciones: f.restricciones || null, entidad: f.entidad || null, observacion: f.observacion || null };
      return x ? gh.put(`/pesv/evaluaciones/${x.idevaluacion}`, body) : gh.post('/pesv/evaluaciones', body);
    },
    onSuccess: () => { invalidar(); onOk('Evaluación guardada'); },
    onError: (e) => setError(errorMsg(e)),
  });
  const eliminar = useMutation({
    mutationFn: () => gh.del(`/pesv/evaluaciones/${x!.idevaluacion}`),
    onSuccess: () => { invalidar(); onOk('Evaluación eliminada'); },
    onError: (e) => setError(errorMsg(e)),
  });
  const obligatoria = ['EXAMEN_MEDICO', 'PSICOSENSOMETRICO'].includes(f.tipo);
  return (
    <Modal titulo={x ? `Evaluación de ${x.empleado}` : 'Registrar evaluación'} onClose={onClose} ancho={640}>
      {error && <Alerta msg={{ tipo: 'err', texto: error }} onClose={() => setError('')} />}
      <Grid cols={2}>
        <Field label="Conductor" required>{x ? <Input value={x.empleado} disabled /> : <ConductorSelect value={f.idempleado} onChange={set('idempleado')} />}</Field>
        <Field label="Tipo" required><Select value={f.tipo} onChange={set('tipo')} opciones={TIPOS_EVALUACION} /></Field>
        <Field label="Fecha" required><Input type="date" max={hoyCO()} value={f.fecha} onChange={(e) => set('fecha')(e.target.value)} /></Field>
        <Field label="Resultado" required><Select value={f.resultado} onChange={set('resultado')} opciones={RESULTADOS} /></Field>
        <Field label="Válido hasta" required={obligatoria && f.resultado !== 'NO_APTO'}><Input type="date" min={f.fecha} value={f.fechavencimiento} onChange={(e) => set('fechavencimiento')(e.target.value)} /></Field>
        <Field label="Entidad (IPS / CRC)"><Input value={f.entidad} maxLength={100} onChange={(e) => set('entidad')(e.target.value)} /></Field>
      </Grid>
      {f.resultado === 'APTO_RESTRICCIONES' && <Field label="Restricciones" required style={{ marginTop: 10 }}><TextoLargo value={f.restricciones} maxLength={300} onChange={(e) => set('restricciones')(e.target.value)} /></Field>}
      <Field label="Observación" style={{ marginTop: 10 }}><Input value={f.observacion} maxLength={300} onChange={(e) => set('observacion')(e.target.value)} /></Field>
      <Field label="Soporte" style={{ marginTop: 10 }}><SubirArchivo value={f.soporteurl} onChange={set('soporteurl')} idempleado={Number(f.idempleado) || undefined} /></Field>
      <Pie onClose={onClose} onGuardar={() => { setError(''); guardar.mutate(); }} guardando={guardar.isPending} deshabilitado={!f.idempleado}>
        {x && <Btn variant="danger" icon="delete" disabled={eliminar.isPending} onClick={() => { if (confirm('¿Eliminar esta evaluación?')) eliminar.mutate(); }}>Eliminar</Btn>}
      </Pie>
    </Modal>
  );
}

// ── Pruebas de alcohol y sustancias ─────────────────────────────────────
export function Pruebas() {
  const puede = usePuedeGestionar();
  const m = useMensaje();
  const [resultado, setResultado] = useState('');
  const [abiertas, setAbiertas] = useState(false);
  const [nueva, setNueva] = useState(false);
  const [cerrar, setCerrar] = useState<PruebaPesv | null>(null);
  const q = useQuery({ queryKey: ['gh', 'pesv', 'pruebas', resultado, abiertas], queryFn: () => gh.get<PruebaPesv[]>('/pesv/pruebas', { resultado, abiertas: abiertas || undefined }) });
  return (
    <Card>
      <CardHeader icon="local_bar" title="Pruebas de alcohol y sustancias">
        {puede && <Btn small icon="add" onClick={() => setNueva(true)}>Registrar prueba</Btn>}
      </CardHeader>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginBottom: 12, alignItems: 'center' }}>
        <div style={{ width: 180 }}><Select value={resultado} onChange={setResultado} vacio="Todos los resultados" opciones={['NEGATIVO', 'POSITIVO']} /></div>
        <Check label="Solo positivas sin cerrar" checked={abiertas} onChange={setAbiertas} />
      </div>
      <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(x) => x.idprueba} vacio="Sin pruebas registradas"
        columnas={[
          { label: 'Fecha', render: (x) => fh(x.fechahora) },
          { label: 'Conductor', render: (x) => <>{x.empleado}{sub(x.documento)}</> },
          { label: 'Prueba', render: (x) => <>{etiqueta(x.tipo)}{sub(etiqueta(x.motivo))}</> },
          { label: 'Resultado', render: (x) => <><Estado v={x.resultado} />{x.valor && sub(x.valor)}</> },
          { label: 'Bus', render: (x) => x.placa ?? '—' },
          { label: 'Responsable', render: (x) => x.responsable ?? '—' },
          { label: 'Acción', render: (x) => <span style={{ fontSize: 12 }}>{x.accion ?? '—'}</span> },
          {
            label: 'Caso', render: (x) => x.resultado === 'NEGATIVO' ? <span style={{ color: '#94a3b8' }}>—</span>
              : x.cerrada ? <><Badge>Cerrado</Badge>{sub(`${fh(x.fechacierre)} · ${x.observacioncierre ?? ''}`)}</>
                : puede ? <Btn small variant="danger" icon="lock_open" onClick={() => setCerrar(x)}>Abierto · cerrar</Btn> : <Badge tone="red">Abierto</Badge>,
          },
          { label: 'Soporte', render: (x) => <VerArchivo url={x.soporteurl} /> },
        ]} />
      <p style={{ fontSize: 12, color: '#64748b', marginBottom: 0 }}>Un resultado positivo inhabilita al conductor hasta cerrar el caso (seguimiento, remisión y reintegro documentados).</p>
      {nueva && <PruebaModal onClose={() => setNueva(false)} onOk={(t) => { setNueva(false); m.ok(t); }} />}
      {cerrar && <CerrarModal titulo={`Cerrar caso de ${cerrar.empleado}`} campos={[{ k: 'observacion', label: 'Seguimiento y cierre (resultado de la remisión, reintegro…)' }]}
        ruta={`/pesv/pruebas/${cerrar.idprueba}/cerrar`} onClose={() => setCerrar(null)} onOk={() => { setCerrar(null); m.ok('Caso cerrado: el conductor vuelve a estar disponible si cumple lo demás'); }} />}
    </Card>
  );
}

function PruebaModal({ onClose, onOk }: { onClose: () => void; onOk: (t: string) => void }) {
  const invalidar = useInvalidarPesv();
  const [f, setF] = useState({
    idempleado: '', fechahora: ahora(), tipo: 'ALCOHOL', motivo: 'ALEATORIA', resultado: 'NEGATIVO', valor: '', responsable: '', accion: '',
    vehiculo: null as { idvehiculo: number | string; placa: string } | null, soporteurl: null as string | null, idequipo: '', protocolo: '',
  });
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const [error, setError] = useState('');
  const positivo = f.resultado === 'POSITIVO';
  const equipos = useQuery({ queryKey: ['gh', 'pesv', 'equipos', 'activos'], queryFn: () => gh.get<EquipoPesv[]>('/pesv/equipos', { activos: true }) });
  const deTipo = (equipos.data ?? []).filter((q) => q.activo && q.tipo === f.tipo);
  const sinEquipo = deTipo.length > 0 && !f.idequipo;
  const guardar = useMutation({
    mutationFn: () => gh.post('/pesv/pruebas', {
      idempleado: Number(f.idempleado), fechahora: f.fechahora, tipo: f.tipo, motivo: f.motivo, resultado: f.resultado, valor: f.valor || null,
      responsable: f.responsable || null, accion: f.accion || null, idvehiculo: f.vehiculo ? Number(f.vehiculo.idvehiculo) : null, soporteurl: f.soporteurl,
      idequipo: f.idequipo ? Number(f.idequipo) : null, protocolo: f.protocolo || null,
    }),
    onSuccess: () => { invalidar(); onOk(positivo ? 'Prueba positiva registrada: el conductor queda inhabilitado' : 'Prueba registrada'); },
    onError: (e) => setError(errorMsg(e)),
  });
  return (
    <Modal titulo="Registrar prueba de alcohol o sustancias" onClose={onClose} ancho={640}>
      {error && <Alerta msg={{ tipo: 'err', texto: error }} onClose={() => setError('')} />}
      <Grid cols={2}>
        <Field label="Conductor" required><ConductorSelect value={f.idempleado} onChange={set('idempleado')} /></Field>
        <Field label="Fecha y hora" required><Input type="datetime-local" value={f.fechahora} max={ahora()} onChange={(e) => set('fechahora')(e.target.value)} /></Field>
        <Field label="Prueba" required><Select value={f.tipo} onChange={(v) => setF((s) => ({ ...s, tipo: v, idequipo: '' }))} opciones={['ALCOHOL', 'SUSTANCIAS']} /></Field>
        <Field label="Motivo" required><Select value={f.motivo} onChange={set('motivo')} opciones={MOTIVOS} /></Field>
        <Field label="Resultado" required><Select value={f.resultado} onChange={set('resultado')} opciones={['NEGATIVO', 'POSITIVO']} /></Field>
        <Field label="Valor / lectura"><Input value={f.valor} maxLength={40} placeholder="Ej. 0,00 mg/L" onChange={(e) => set('valor')(e.target.value)} /></Field>
        <Field label="Bus"><VehiculoPicker value={f.vehiculo as never} onChange={(v) => set('vehiculo')(v)} /></Field>
        <Field label="Responsable de la prueba"><Input value={f.responsable} maxLength={100} onChange={(e) => set('responsable')(e.target.value)} /></Field>
        <Field label="Equipo" required={deTipo.length > 0}>
          <Select value={f.idequipo} onChange={set('idequipo')} vacio={deTipo.length ? 'Elija el equipo' : 'Sin equipos registrados'}
            opciones={deTipo.map((q) => ({ value: String(q.idequipo), label: `${q.nombre} (${q.serie})${q.calibracionVigente ? '' : ' · calibración vencida'}` }))} />
        </Field>
      </Grid>
      <Field label="Acción tomada" required={positivo} style={{ marginTop: 10 }}>
        <TextoLargo value={f.accion} maxLength={300} placeholder={positivo ? 'Retiro de la operación, remisión a EPS/ARL, notificación…' : ''} onChange={(e) => set('accion')(e.target.value)} />
      </Field>
      {positivo && (
        <Field label="Protocolo aplicado" required style={{ marginTop: 10 }}>
          <TextoLargo value={f.protocolo} maxLength={2000} placeholder="Contraprueba a los 15 minutos, testigo, firma del conductor, remisión…" onChange={(e) => set('protocolo')(e.target.value)} />
        </Field>
      )}
      <Field label="Soporte" style={{ marginTop: 10 }}><SubirArchivo value={f.soporteurl} onChange={set('soporteurl')} idempleado={Number(f.idempleado) || undefined} /></Field>
      {positivo && <Alerta msg={{ tipo: 'err', texto: 'Un positivo inhabilita al conductor para despacho y se notifica a Gestión Humana.' }} />}
      <Pie onClose={onClose} onGuardar={() => { setError(''); guardar.mutate(); }} guardando={guardar.isPending} deshabilitado={!f.idempleado || sinEquipo || (positivo && (!f.accion.trim() || !f.protocolo.trim()))} />
    </Modal>
  );
}

/** Modal genérico de cierre (pruebas y siniestros). */
function CerrarModal({ titulo, campos, ruta, onClose, onOk }: { titulo: string; campos: { k: string; label: string; valor?: string }[]; ruta: string; onClose: () => void; onOk: () => void }) {
  const invalidar = useInvalidarPesv();
  const [v, setV] = useState<Record<string, string>>(Object.fromEntries(campos.map((c) => [c.k, c.valor ?? ''])));
  const [error, setError] = useState('');
  const cerrar = useMutation({
    mutationFn: () => gh.patch(ruta, v),
    onSuccess: () => { invalidar(); onOk(); },
    onError: (e) => setError(errorMsg(e)),
  });
  return (
    <Modal titulo={titulo} onClose={onClose} ancho={560}>
      {error && <Alerta msg={{ tipo: 'err', texto: error }} onClose={() => setError('')} />}
      {campos.map((c) => (
        <Field key={c.k} label={c.label} required style={{ marginBottom: 10 }}>
          <TextoLargo value={v[c.k]} rows={4} onChange={(e) => setV((s) => ({ ...s, [c.k]: e.target.value }))} />
        </Field>
      ))}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="lock" disabled={campos.some((c) => !v[c.k]?.trim()) || cerrar.isPending} onClick={() => { setError(''); cerrar.mutate(); }}>{cerrar.isPending ? 'Cerrando…' : 'Cerrar caso'}</Btn>
      </div>
    </Modal>
  );
}

// ── Capacitaciones ──────────────────────────────────────────────────────
export function Capacitaciones() {
  const puede = usePuedeGestionar();
  const m = useMensaje();
  const [editar, setEditar] = useState<number | 'nuevo' | null>(null);
  const q = useQuery({ queryKey: ['gh', 'pesv', 'capacitaciones'], queryFn: () => gh.get<CapacitacionPesv[]>('/pesv/capacitaciones') });
  return (
    <Card>
      <CardHeader icon="school" title="Capacitaciones en seguridad vial">
        {puede && <Btn small icon="add" onClick={() => setEditar('nuevo')}>Nueva capacitación</Btn>}
      </CardHeader>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(x) => x.idcapacitacion} vacio="Sin capacitaciones" onFila={(x) => setEditar(x.idcapacitacion)}
        columnas={[
          { label: 'Fecha', render: (x) => fd(x.fecha) },
          { label: 'Tema', render: (x) => <>{x.tema}{x.facilitador && sub(x.facilitador)}</> },
          { label: 'Modalidad', render: (x) => etiqueta(x.modalidad) },
          { label: 'Horas', align: 'right', render: (x) => Number(x.horas).toLocaleString('es-CO') },
          { label: 'Asistentes', align: 'right', render: (x) => `${x.aprobados ?? 0} aprobaron de ${typeof x.asistentes === 'number' ? x.asistentes : x.asistentes.length}` },
          { label: 'Soporte', render: (x) => <span onClick={(e) => e.stopPropagation()}><VerArchivo url={x.soporteurl} /></span> },
        ]} />
      <p style={{ fontSize: 12, color: '#64748b', marginBottom: 0 }}>Un conductor sin capacitación aprobada en el último año queda en alerta.</p>
      {editar && <CapacitacionModal id={editar === 'nuevo' ? null : editar} soloLectura={!puede} onClose={() => setEditar(null)} onOk={(t) => { setEditar(null); m.ok(t); }} />}
    </Card>
  );
}

type Asistente = { idempleado: number; empleado: string; aprobo: boolean; calificacion: string };

function CapacitacionModal({ id, soloLectura, onClose, onOk }: { id: number | null; soloLectura: boolean; onClose: () => void; onOk: (t: string) => void }) {
  const invalidar = useInvalidarPesv();
  const conductores = useConductores();
  const detalle = useQuery({ queryKey: ['gh', 'pesv', 'capacitacion', id], enabled: !!id, queryFn: () => gh.get<CapacitacionPesv>(`/pesv/capacitaciones/${id}`) });
  const [f, setF] = useState<null | { tema: string; descripcion: string; fecha: string; horas: string; modalidad: string; facilitador: string; soporteurl: string | null; asistentes: Asistente[] }>(
    id ? null : { tema: '', descripcion: '', fecha: hoyCO(), horas: '2', modalidad: 'PRESENCIAL', facilitador: '', soporteurl: null, asistentes: [] },
  );
  const k = detalle.data;
  if (id && k && !f) {
    setF({
      tema: k.tema, descripcion: k.descripcion ?? '', fecha: k.fecha, horas: String(Number(k.horas)), modalidad: k.modalidad, facilitador: k.facilitador ?? '', soporteurl: k.soporteurl,
      asistentes: Array.isArray(k.asistentes) ? k.asistentes.map((a) => ({ idempleado: a.idempleado, empleado: a.empleado, aprobo: a.aprobo, calificacion: a.calificacion ?? '' })) : [],
    });
  }
  const [error, setError] = useState('');
  const guardar = useMutation({
    mutationFn: () => {
      const body = {
        ...f!, horas: Number(f!.horas), descripcion: f!.descripcion || null, facilitador: f!.facilitador || null,
        asistentes: f!.asistentes.map((a) => ({ idempleado: a.idempleado, aprobo: a.aprobo, calificacion: a.calificacion === '' ? null : Number(a.calificacion) })),
      };
      return id ? gh.put(`/pesv/capacitaciones/${id}`, body) : gh.post('/pesv/capacitaciones', body);
    },
    onSuccess: () => { invalidar(); onOk('Capacitación guardada'); },
    onError: (e) => setError(errorMsg(e)),
  });
  const eliminar = useMutation({
    mutationFn: () => gh.del(`/pesv/capacitaciones/${id}`),
    onSuccess: () => { invalidar(); onOk('Capacitación eliminada'); },
    onError: (e) => setError(errorMsg(e)),
  });
  if (!f) return <Modal titulo="Capacitación" onClose={onClose}>{detalle.error ? <Alerta msg={{ tipo: 'err', texto: errorMsg(detalle.error) }} /> : <p>Cargando…</p>}</Modal>;
  const set = <K extends keyof typeof f>(c: K) => (v: (typeof f)[K]) => setF((s) => s && ({ ...s, [c]: v }));
  const agregar = (lista: { idempleado: number; empleado: string }[]) => setF((s) => s && ({
    ...s, asistentes: [...s.asistentes, ...lista.filter((n) => !s.asistentes.some((a) => a.idempleado === n.idempleado)).map((n) => ({ ...n, aprobo: true, calificacion: '' }))],
  }));
  const cambiar = (idx: number, cambio: Partial<Asistente>) => set('asistentes')(f.asistentes.map((a, i) => (i === idx ? { ...a, ...cambio } : a)));
  return (
    <Modal titulo={id ? `Capacitación · ${f.tema}` : 'Nueva capacitación'} onClose={onClose} ancho={760}>
      {error && <Alerta msg={{ tipo: 'err', texto: error }} onClose={() => setError('')} />}
      <Grid cols={2}>
        <Field label="Tema" required><Input value={f.tema} maxLength={150} disabled={soloLectura} onChange={(e) => set('tema')(e.target.value)} /></Field>
        <Field label="Fecha" required><Input type="date" value={f.fecha} disabled={soloLectura} onChange={(e) => set('fecha')(e.target.value)} /></Field>
        <Field label="Horas" required><Input type="number" min={0.25} step={0.25} value={f.horas} disabled={soloLectura} onChange={(e) => set('horas')(e.target.value)} /></Field>
        <Field label="Modalidad"><Select value={f.modalidad} disabled={soloLectura} onChange={set('modalidad')} opciones={['PRESENCIAL', 'VIRTUAL']} /></Field>
        <Field label="Facilitador"><Input value={f.facilitador} maxLength={100} disabled={soloLectura} onChange={(e) => set('facilitador')(e.target.value)} /></Field>
        <Field label="Soporte (lista de asistencia, certificado)">{soloLectura ? <VerArchivo url={f.soporteurl} /> : <SubirArchivo value={f.soporteurl} onChange={set('soporteurl')} />}</Field>
      </Grid>
      <Field label="Descripción" style={{ marginTop: 10 }}><TextoLargo value={f.descripcion} maxLength={1000} disabled={soloLectura} onChange={(e) => set('descripcion')(e.target.value)} /></Field>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, margin: '14px 0 8px', flexWrap: 'wrap' }}>
        <b style={{ fontSize: 13 }}>Asistentes ({f.asistentes.length})</b>
        {!soloLectura && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ width: 280 }}><EmpleadoPicker value={null} estado="ACTIVO" placeholder="Agregar asistente…" onChange={(e) => e && agregar([{ idempleado: e.idempleado, empleado: e.nombrecompleto }])} /></div>
            <Btn small variant="secondary" icon="group_add" disabled={!conductores.data}
              onClick={() => agregar((conductores.data?.conductores ?? []).map((c) => ({ idempleado: c.idempleado, empleado: c.nombrecompleto })))}>Todos los conductores</Btn>
          </div>
        )}
      </div>
      <div style={{ maxHeight: 280, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 8 }}>
        {!f.asistentes.length ? <p style={{ fontSize: 13, color: '#64748b', padding: 10, margin: 0 }}>Sin asistentes.</p> : f.asistentes.map((a, i) => (
          <div key={a.idempleado} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '6px 10px', borderBottom: '1px solid #f1f5f9', fontSize: 13 }}>
            <span style={{ flex: 1 }}>{a.empleado}</span>
            <Check label="Aprobó" checked={a.aprobo} disabled={soloLectura} onChange={(v) => cambiar(i, { aprobo: v })} />
            <Input type="number" min={0} step={0.1} placeholder="Nota" value={a.calificacion} disabled={soloLectura} onChange={(e) => cambiar(i, { calificacion: e.target.value })} style={{ width: 80 }} />
            {!soloLectura && <Btn small variant="ghost" icon="close" title="Quitar" onClick={() => set('asistentes')(f.asistentes.filter((_, j) => j !== i))} />}
          </div>
        ))}
      </div>
      {soloLectura ? <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}><Btn variant="secondary" onClick={onClose}>Cerrar</Btn></div> : (
        <Pie onClose={onClose} onGuardar={() => { setError(''); guardar.mutate(); }} guardando={guardar.isPending} deshabilitado={!f.tema.trim() || !Number(f.horas)}>
          {id && <Btn variant="danger" icon="delete" disabled={eliminar.isPending} onClick={() => { if (confirm('¿Eliminar esta capacitación y su asistencia?')) eliminar.mutate(); }}>Eliminar</Btn>}
        </Pie>
      )}
    </Modal>
  );
}

// ── Comparendos ─────────────────────────────────────────────────────────
export function Comparendos() {
  const puede = usePuedeGestionar();
  const m = useMensaje();
  const [estado, setEstado] = useState('');
  const [idempleado, setIdempleado] = useState('');
  const [editar, setEditar] = useState<ComparendoPesv | 'nuevo' | null>(null);
  const q = useQuery({ queryKey: ['gh', 'pesv', 'comparendos', estado, idempleado], queryFn: () => gh.get<ComparendoPesv[]>('/pesv/comparendos', { estado, idempleado }) });
  const exportar = () => q.data && exportarExcel('comparendos', [{
    nombre: 'Comparendos', filas: q.data.map((x) => ({
      Fecha: fd(x.fecha), Número: x.numero, Documento: x.documento, Conductor: x.empleado, Infracción: x.codigoinfraccion ?? '', Descripción: x.descripcion ?? '',
      Placa: x.placa ?? '', Valor: Number(x.valor), Estado: etiqueta(x.estado),
    })),
  }]);
  return (
    <Card>
      <CardHeader icon="receipt_long" title="Comparendos de tránsito">
        <Btn small variant="secondary" icon="download" disabled={!q.data?.length} onClick={exportar}>Excel</Btn>
        {puede && <Btn small icon="add" onClick={() => setEditar('nuevo')}>Registrar</Btn>}
      </CardHeader>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
        <div style={{ width: 280 }}><ConductorSelect value={idempleado} onChange={setIdempleado} vacio="Todos los conductores" /></div>
        <div style={{ width: 180 }}><Select value={estado} onChange={setEstado} vacio="Todos los estados" opciones={ESTADOS_COMPARENDO} /></div>
      </div>
      <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(x) => x.idcomparendo} vacio="Sin comparendos" onFila={puede ? setEditar : undefined}
        columnas={[
          { label: 'Fecha', render: (x) => fd(x.fecha) },
          { label: 'Número', render: (x) => <b>{x.numero}</b> },
          { label: 'Conductor', render: (x) => <>{x.empleado}{sub(x.documento)}</> },
          { label: 'Infracción', render: (x) => <>{x.codigoinfraccion ?? '—'}{x.descripcion && sub(x.descripcion)}</> },
          { label: 'Placa', render: (x) => x.placa ?? '—' },
          { label: 'Valor', align: 'right', render: (x) => money(x.valor) },
          { label: 'Estado', render: (x) => <Estado v={x.estado} /> },
          { label: 'Soporte', render: (x) => <span onClick={(e) => e.stopPropagation()}><VerArchivo url={x.soporteurl} /></span> },
        ]} />
      <p style={{ fontSize: 12, color: '#64748b', marginBottom: 0 }}>Los comparendos pendientes ponen al conductor en alerta (no lo inhabilitan).</p>
      {editar && <ComparendoModal x={editar === 'nuevo' ? null : editar} onClose={() => setEditar(null)} onOk={(t) => { setEditar(null); m.ok(t); }} />}
    </Card>
  );
}

function ComparendoModal({ x, onClose, onOk }: { x: ComparendoPesv | null; onClose: () => void; onOk: (t: string) => void }) {
  const invalidar = useInvalidarPesv();
  const [f, setF] = useState({
    idempleado: String(x?.idempleado ?? ''), fecha: x?.fecha ?? hoyCO(), numero: x?.numero ?? '', codigoinfraccion: x?.codigoinfraccion ?? '',
    descripcion: x?.descripcion ?? '', valor: x ? String(Number(x.valor)) : '', estado: x?.estado ?? 'PENDIENTE', placa: x?.placa ?? '',
    vehiculo: (x?.idvehiculo ? { idvehiculo: x.idvehiculo, placa: x.placa ?? '' } : null) as { idvehiculo: number | string; placa: string } | null,
    soporteurl: x?.soporteurl ?? null as string | null, observacion: x?.observacion ?? '',
  });
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const [error, setError] = useState('');
  const guardar = useMutation({
    mutationFn: () => {
      const body = {
        idempleado: Number(f.idempleado), fecha: f.fecha, numero: f.numero, codigoinfraccion: f.codigoinfraccion || null, descripcion: f.descripcion || null,
        valor: Number(f.valor) || 0, estado: f.estado, idvehiculo: f.vehiculo ? Number(f.vehiculo.idvehiculo) : null, placa: f.vehiculo ? null : f.placa || null,
        soporteurl: f.soporteurl, observacion: f.observacion || null,
      };
      return x ? gh.put(`/pesv/comparendos/${x.idcomparendo}`, body) : gh.post('/pesv/comparendos', body);
    },
    onSuccess: () => { invalidar(); onOk('Comparendo guardado'); },
    onError: (e) => setError(errorMsg(e)),
  });
  return (
    <Modal titulo={x ? `Comparendo ${x.numero}` : 'Registrar comparendo'} onClose={onClose} ancho={640}>
      {error && <Alerta msg={{ tipo: 'err', texto: error }} onClose={() => setError('')} />}
      <Grid cols={2}>
        <Field label="Conductor" required><ConductorSelect value={f.idempleado} onChange={set('idempleado')} /></Field>
        <Field label="Fecha" required><Input type="date" max={hoyCO()} value={f.fecha} onChange={(e) => set('fecha')(e.target.value)} /></Field>
        <Field label="Número" required><Input value={f.numero} maxLength={40} onChange={(e) => set('numero')(e.target.value)} /></Field>
        <Field label="Código de infracción"><Input value={f.codigoinfraccion} maxLength={10} placeholder="Ej. C02" onChange={(e) => set('codigoinfraccion')(e.target.value.toUpperCase())} /></Field>
        <Field label="Bus de la empresa"><VehiculoPicker value={f.vehiculo as never} onChange={(v) => set('vehiculo')(v)} /></Field>
        {!f.vehiculo && <Field label="u otra placa"><Input value={f.placa} maxLength={20} onChange={(e) => set('placa')(e.target.value.toUpperCase())} /></Field>}
        <Field label="Valor" required><Input type="number" min={0} value={f.valor} onChange={(e) => set('valor')(e.target.value)} /></Field>
        <Field label="Estado" required><Select value={f.estado} onChange={set('estado')} opciones={ESTADOS_COMPARENDO} /></Field>
      </Grid>
      <Field label="Descripción" style={{ marginTop: 10 }}><Input value={f.descripcion} maxLength={300} onChange={(e) => set('descripcion')(e.target.value)} /></Field>
      <Field label="Observación" style={{ marginTop: 10 }}><Input value={f.observacion} maxLength={300} onChange={(e) => set('observacion')(e.target.value)} /></Field>
      <Field label="Soporte" style={{ marginTop: 10 }}><SubirArchivo value={f.soporteurl} onChange={set('soporteurl')} idempleado={Number(f.idempleado) || undefined} /></Field>
      <Pie onClose={onClose} onGuardar={() => { setError(''); guardar.mutate(); }} guardando={guardar.isPending} deshabilitado={!f.idempleado || !f.numero.trim()} />
    </Modal>
  );
}

// ── Siniestros ──────────────────────────────────────────────────────────
export function Siniestros() {
  const puede = usePuedeGestionar();
  const m = useMensaje();
  const [estado, setEstado] = useState('');
  const [editar, setEditar] = useState<SiniestroPesv | 'nuevo' | null>(null);
  const [cerrar, setCerrar] = useState<SiniestroPesv | null>(null);
  const q = useQuery({ queryKey: ['gh', 'pesv', 'siniestros', estado], queryFn: () => gh.get<SiniestroPesv[]>('/pesv/siniestros', { estado }) });
  return (
    <Card>
      <CardHeader icon="car_crash" title="Siniestros e incidentes viales">
        {puede && <Btn small icon="add" onClick={() => setEditar('nuevo')}>Reportar</Btn>}
      </CardHeader>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
        <div style={{ width: 200 }}><Select value={estado} onChange={setEstado} vacio="Todos los estados" opciones={['EN_INVESTIGACION', 'CERRADO']} /></div>
      </div>
      <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(x) => x.idsiniestro} vacio="Sin siniestros registrados"
        onFila={(x) => setEditar(x)}
        columnas={[
          { label: 'Fecha', render: (x) => fh(x.fechahora) },
          { label: 'Lugar', render: (x) => <>{x.lugar}{sub(etiqueta(x.tipo))}</> },
          { label: 'Gravedad', render: (x) => <><Estado v={x.gravedad} />{(x.lesionados > 0 || x.fallecidos > 0) && sub(`${x.lesionados} lesionados · ${x.fallecidos} fallecidos`)}</> },
          { label: 'Conductor', render: (x) => x.empleado ?? '—' },
          { label: 'Bus', render: (x) => x.placa ?? '—' },
          { label: 'Costo', align: 'right', render: (x) => (x.costo ? money(x.costo) : '—') },
          { label: 'ARL', render: (x) => (x.reportearl ? `FURAT ${fd(x.fechareportearl)}` : '—') },
          {
            label: 'Estado', render: (x) => x.estado === 'CERRADO' || !puede ? <Estado v={x.estado} /> : (
              <span onClick={(e) => e.stopPropagation()}><Btn small variant="secondary" icon="lock" onClick={() => setCerrar(x)}>Cerrar investigación</Btn></span>
            ),
          },
        ]} />
      {editar && <SiniestroModal x={editar === 'nuevo' ? null : editar} soloLectura={!puede || (editar !== 'nuevo' && editar.estado === 'CERRADO')}
        onClose={() => setEditar(null)} onOk={(t) => { setEditar(null); m.ok(t); }} />}
      {cerrar && <CerrarModal titulo="Cerrar investigación del siniestro" ruta={`/pesv/siniestros/${cerrar.idsiniestro}/cerrar`}
        campos={[{ k: 'causas', label: 'Causas identificadas', valor: cerrar.causas ?? '' }, { k: 'acciones', label: 'Acciones correctivas y preventivas', valor: cerrar.acciones ?? '' }]}
        onClose={() => setCerrar(null)} onOk={() => { setCerrar(null); m.ok('Investigación cerrada'); }} />}
    </Card>
  );
}

function SiniestroModal({ x, soloLectura, onClose, onOk }: { x: SiniestroPesv | null; soloLectura: boolean; onClose: () => void; onOk: (t: string) => void }) {
  const invalidar = useInvalidarPesv();
  const cat = useCatalogos();
  const [f, setF] = useState({
    fechahora: x?.fechahora ?? ahora(), idempleado: String(x?.idempleado ?? ''), lugar: x?.lugar ?? '', tipo: x?.tipo ?? 'CHOQUE', gravedad: x?.gravedad ?? 'SOLO_DANOS',
    lesionados: String(x?.lesionados ?? 0), fallecidos: String(x?.fallecidos ?? 0), descripcion: x?.descripcion ?? '', causas: x?.causas ?? '', acciones: x?.acciones ?? '',
    costo: x?.costo ? String(Number(x.costo)) : '', reportearl: x?.reportearl ?? false, fechareportearl: x?.fechareportearl ?? '', placa: x?.placa ?? '',
    vehiculo: (x?.idvehiculo ? { idvehiculo: x.idvehiculo, placa: x.placa ?? '' } : null) as { idvehiculo: number | string; placa: string } | null,
    soporteurl: x?.soporteurl ?? null as string | null,
  });
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const [error, setError] = useState('');
  const guardar = useMutation({
    mutationFn: () => {
      const body = {
        fechahora: f.fechahora, idempleado: f.idempleado ? Number(f.idempleado) : null, lugar: f.lugar, tipo: f.tipo, gravedad: f.gravedad,
        lesionados: lesiones ? Number(f.lesionados) || 0 : 0, fallecidos: lesiones ? Number(f.fallecidos) || 0 : 0, descripcion: f.descripcion, causas: f.causas || null, acciones: f.acciones || null,
        costo: f.costo === '' ? null : Number(f.costo), reportearl: f.reportearl, fechareportearl: f.reportearl ? f.fechareportearl || null : null,
        idvehiculo: f.vehiculo ? Number(f.vehiculo.idvehiculo) : null, placa: f.vehiculo ? null : f.placa || null, soporteurl: f.soporteurl,
        idausencia: x?.idausencia ?? null,
      };
      return x ? gh.put(`/pesv/siniestros/${x.idsiniestro}`, body) : gh.post('/pesv/siniestros', body);
    },
    onSuccess: () => { invalidar(); onOk('Siniestro guardado'); },
    onError: (e) => setError(errorMsg(e)),
  });
  const lesiones = ['HERIDOS', 'FATAL'].includes(f.gravedad);
  const dis = soloLectura;
  return (
    <Modal titulo={x ? `Siniestro del ${fh(x.fechahora)}${x.estado === 'CERRADO' ? ' (cerrado)' : ''}` : 'Reportar siniestro'} onClose={onClose} ancho={720}>
      {error && <Alerta msg={{ tipo: 'err', texto: error }} onClose={() => setError('')} />}
      <Grid cols={2}>
        <Field label="Fecha y hora" required><Input type="datetime-local" value={f.fechahora} max={ahora()} disabled={dis} onChange={(e) => set('fechahora')(e.target.value)} /></Field>
        <Field label="Lugar" required><Input value={f.lugar} maxLength={200} disabled={dis} placeholder="Vía, kilómetro, municipio" onChange={(e) => set('lugar')(e.target.value)} /></Field>
        <Field label="Tipo" required><Select value={f.tipo} disabled={dis} onChange={set('tipo')} opciones={cat.data?.tiposSiniestro ?? TIPOS_SINIESTRO} /></Field>
        <Field label="Gravedad" required><Select value={f.gravedad} disabled={dis} onChange={set('gravedad')} opciones={cat.data?.gravedades ?? GRAVEDADES} /></Field>
        {lesiones && <>
          <Field label="Lesionados"><Input type="number" min={0} value={f.lesionados} disabled={dis} onChange={(e) => set('lesionados')(e.target.value)} /></Field>
          <Field label="Fallecidos"><Input type="number" min={0} value={f.fallecidos} disabled={dis} onChange={(e) => set('fallecidos')(e.target.value)} /></Field>
        </>}
        <Field label="Conductor">{dis ? <Input value={x?.empleado ?? '—'} disabled /> : <ConductorSelect value={f.idempleado} onChange={set('idempleado')} vacio="Sin conductor / no aplica" />}</Field>
        <Field label="Bus">{dis ? <Input value={f.placa || '—'} disabled /> : <VehiculoPicker value={f.vehiculo as never} onChange={(v) => set('vehiculo')(v)} />}</Field>
        <Field label="Costo estimado"><Input type="number" min={0} value={f.costo} disabled={dis} onChange={(e) => set('costo')(e.target.value)} /></Field>
        <Field label="Soporte (informe, IPAT, fotos)">{dis ? <VerArchivo url={f.soporteurl} /> : <SubirArchivo value={f.soporteurl} onChange={set('soporteurl')} idempleado={Number(f.idempleado) || undefined} />}</Field>
      </Grid>
      <Field label="Descripción de los hechos" required style={{ marginTop: 10 }}><TextoLargo value={f.descripcion} maxLength={2000} disabled={dis} onChange={(e) => set('descripcion')(e.target.value)} /></Field>
      <Grid cols={2} style={{ marginTop: 10 }}>
        <Field label="Causas"><TextoLargo value={f.causas} maxLength={2000} disabled={dis} onChange={(e) => set('causas')(e.target.value)} /></Field>
        <Field label="Acciones"><TextoLargo value={f.acciones} maxLength={2000} disabled={dis} onChange={(e) => set('acciones')(e.target.value)} /></Field>
      </Grid>
      <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginTop: 10, flexWrap: 'wrap' }}>
        <Check label="Reportado a la ARL (FURAT)" checked={f.reportearl} disabled={dis} onChange={set('reportearl')} />
        {f.reportearl && <Input type="date" value={f.fechareportearl} disabled={dis} title="Fecha del reporte" onChange={(e) => set('fechareportearl')(e.target.value)} style={{ width: 160 }} />}
        {lesiones && !f.reportearl && !dis && <span style={{ fontSize: 12, color: '#b45309' }}>Si el conductor resultó lesionado, el accidente de trabajo se reporta a la ARL dentro de los 2 días hábiles siguientes.</span>}
      </div>
      {dis ? <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}><Btn variant="secondary" onClick={onClose}>Cerrar</Btn></div> : (
        <Pie onClose={onClose} onGuardar={() => { setError(''); guardar.mutate(); }} guardando={guardar.isPending} deshabilitado={!f.lugar.trim() || !f.descripcion.trim()} />
      )}
    </Modal>
  );
}
