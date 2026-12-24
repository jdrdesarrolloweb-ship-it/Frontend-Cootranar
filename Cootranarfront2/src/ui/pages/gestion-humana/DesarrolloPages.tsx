import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Layout } from '../../components/layout/Layout';
import { gh } from '../../../infrastructure/services/gestionHumanaApi';
import {
  Alerta, Badge, Btn, Card, Check, EmpleadoPicker, Encabezado, Field, Grid, Input, Modal, Select, SubirArchivo, Tabla, TextoLargo, VerArchivo,
  errorMsg, fd, hoyCO, money, useCargos, useMensaje, useRolGh,
} from './ghUi';

const gris = { fontSize: 11.5, color: '#64748b' } as const;
const nota = { fontSize: 12, color: '#64748b', margin: '10px 0 0' } as const;
const Pie = ({ onClose, onOk, ok, cargando, texto = 'Guardar' }: { onClose: () => void; onOk: () => void; ok: boolean; cargando: boolean; texto?: string }) => (
  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
    <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
    <Btn icon="save" disabled={!ok || cargando} onClick={onOk}>{cargando ? 'Guardando…' : texto}</Btn>
  </div>
);

// ── Reglamento interno de trabajo ────────────────────────────────────────
interface FaltaReglamento { articulo: string; falta: string; gravedad: 'LEVE' | 'GRAVE' | 'GRAVISIMA'; sanciones: string }
interface Reglamento { idreglamento: number; version: string; vigentedesde: string; documentourl: string | null; catalogo: FaltaReglamento[]; activo: boolean }
const GRAVEDADES = [{ value: 'LEVE', label: 'Leve' }, { value: 'GRAVE', label: 'Grave' }, { value: 'GRAVISIMA', label: 'Gravísima' }];
const TONO_GRAVEDAD = { LEVE: 'blue', GRAVE: 'amber', GRAVISIMA: 'red' } as const;

/** Reglamento interno vigente: catálogo de faltas y sanciones que se cita en cada proceso disciplinario. */
export const ReglamentoPage = () => {
  const m = useMensaje();
  const [nueva, setNueva] = useState(false);
  const q = useQuery({ queryKey: ['gh', 'reglamento'], queryFn: () => gh.get<Reglamento[]>('/disciplinario/reglamento') });
  const vigente = (q.data ?? []).find((r) => r.activo) ?? null;
  return (
    <Layout>
      <Encabezado icono="gavel" titulo="Reglamento interno de trabajo" subtitulo="Catálogo de faltas y sanciones que se cita en cada proceso disciplinario">
        <Btn icon="add" onClick={() => setNueva(true)}>Nueva versión</Btn>
      </Encabezado>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      {!q.isLoading && !vigente && <Alerta msg={{ tipo: 'err', texto: 'No hay reglamento vigente: un proceso disciplinario debe citar la falta del reglamento publicado.' }} />}
      <Card>
        {vigente && (
          <p style={{ fontSize: 13, marginTop: 0 }}>
            <b>Versión {vigente.version}</b> vigente desde {fd(vigente.vigentedesde)} <VerArchivo url={vigente.documentourl} texto="Documento" />
          </p>
        )}
        <Tabla cargando={q.isLoading} filas={vigente?.catalogo ?? []} clave={(x) => `${x.articulo}-${x.falta}`} vacio="El reglamento vigente no tiene faltas catalogadas"
          columnas={[
            { label: 'Artículo', render: (x) => <b>{x.articulo}</b> },
            { label: 'Falta', render: (x) => x.falta },
            { label: 'Gravedad', render: (x) => <Badge tone={TONO_GRAVEDAD[x.gravedad] ?? 'gray'}>{GRAVEDADES.find((g) => g.value === x.gravedad)?.label ?? x.gravedad}</Badge> },
            { label: 'Sanciones', render: (x) => <span style={{ fontSize: 12.5 }}>{x.sanciones}</span> },
          ]} />
        {(q.data ?? []).length > 1 && (
          <p style={nota}>Versiones anteriores: {(q.data ?? []).filter((r) => !r.activo).map((r) => `${r.version} (${fd(r.vigentedesde)})`).join(', ')}</p>
        )}
      </Card>
      {nueva && <ReglamentoModal base={vigente} onClose={() => setNueva(false)} onOk={() => { setNueva(false); m.ok('Nueva versión del reglamento publicada'); }} />}
    </Layout>
  );
};

function ReglamentoModal({ base, onClose, onOk }: { base: Reglamento | null; onClose: () => void; onOk: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ version: '', vigentedesde: hoyCO(), documentourl: base?.documentourl ?? '' });
  const [cat, setCat] = useState<FaltaReglamento[]>(base?.catalogo?.length ? base.catalogo : [{ articulo: '', falta: '', gravedad: 'LEVE', sanciones: '' }]);
  const r = useMutation({
    mutationFn: () => gh.post('/disciplinario/reglamento', { ...f, documentourl: f.documentourl || null, catalogo: cat.filter((x) => x.articulo.trim() && x.falta.trim()) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'reglamento'] }); onOk(); },
  });
  const cambiar = (i: number, k: keyof FaltaReglamento, v: string) => setCat(cat.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (
    <Modal titulo="Nueva versión del reglamento" onClose={onClose} ancho={860}>
      {r.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(r.error) }} />}
      <Grid cols={3}>
        <Field label="Versión" required><Input value={f.version} maxLength={30} placeholder="2027-01" onChange={(e) => setF({ ...f, version: e.target.value })} /></Field>
        <Field label="Vigente desde" required><Input type="date" value={f.vigentedesde} onChange={(e) => setF({ ...f, vigentedesde: e.target.value })} /></Field>
        <Field label="Documento publicado"><SubirArchivo value={f.documentourl} onChange={(u) => setF({ ...f, documentourl: u ?? '' })} /></Field>
      </Grid>
      <div style={{ fontSize: 12.5, fontWeight: 700, margin: '12px 0 6px' }}>Faltas y sanciones</div>
      {cat.map((x, i) => (
        <div key={i} style={{ display: 'grid', gridTemplateColumns: '90px 1fr 120px 1fr 32px', gap: 6, marginBottom: 6 }}>
          <Input value={x.articulo} placeholder="Art." maxLength={20} onChange={(e) => cambiar(i, 'articulo', e.target.value)} />
          <Input value={x.falta} placeholder="Falta" maxLength={300} onChange={(e) => cambiar(i, 'falta', e.target.value)} />
          <Select value={x.gravedad} onChange={(v) => cambiar(i, 'gravedad', v)} opciones={GRAVEDADES} />
          <Input value={x.sanciones} placeholder="Sanción (1.ª vez, reincidencia…)" maxLength={300} onChange={(e) => cambiar(i, 'sanciones', e.target.value)} />
          <Btn small variant="ghost" icon="delete" onClick={() => setCat(cat.filter((_, j) => j !== i))} />
        </div>
      ))}
      <Btn small variant="secondary" icon="add" onClick={() => setCat([...cat, { articulo: '', falta: '', gravedad: 'LEVE', sanciones: '' }])}>Agregar falta</Btn>
      <p style={nota}>Al guardar, esta versión reemplaza a la vigente. La suspensión no puede pasar de 8 días la primera vez ni de 2 meses en reincidencia (art. 112 CST).</p>
      <Pie onClose={onClose} onOk={() => r.mutate()} ok={!!f.version.trim() && !!f.vigentedesde} cargando={r.isPending} texto="Publicar versión" />
    </Modal>
  );
}

// ── Requisiciones de personal ────────────────────────────────────────────
interface Requisicion {
  idrequisicion: number; idcargo: number; cargo: string; area: string; motivo: 'NUEVO' | 'REEMPLAZO' | 'TEMPORAL'; plazas: number; salariopropuesto: string | null;
  justificacion: string | null; estado: 'SOLICITADA' | 'APROBADA' | 'RECHAZADA'; plazasautorizadas: number; plazasocupadas: number; fechacreacion: string;
}
const TONO_REQ = { SOLICITADA: 'amber', APROBADA: 'green', RECHAZADA: 'red' } as const;

/** Requisiciones: el jefe solicita la plaza, Gestión Humana la aprueba (quien solicita no aprueba) y de ahí sale la vacante. */
export const RequisicionesPage = () => {
  const { gestiona } = useRolGh();
  const m = useMensaje();
  const qc = useQueryClient();
  const [nueva, setNueva] = useState(false);
  const q = useQuery({ queryKey: ['gh', 'requisiciones'], queryFn: () => gh.get<Requisicion[]>('/seleccion/requisiciones') });
  const decidir = useMutation({
    mutationFn: ({ id, aprobar }: { id: number; aprobar: boolean }) => gh.patch(`/seleccion/requisiciones/${id}/decidir`, { aprobar }),
    onSuccess: (_, v) => { qc.invalidateQueries({ queryKey: ['gh', 'requisiciones'] }); m.ok(v.aprobar ? 'Requisición aprobada: ya puede abrir la vacante' : 'Requisición rechazada'); },
    onError: (e) => m.err(e),
  });
  return (
    <Layout>
      <Encabezado icono="assignment_add" titulo="Requisiciones de personal" subtitulo="Solicitud y aprobación de plazas antes de abrir una vacante">
        <Btn icon="add" onClick={() => setNueva(true)}>Solicitar personal</Btn>
      </Encabezado>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      <Card>
        <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(x) => x.idrequisicion} vacio="Sin requisiciones"
          columnas={[
            { label: 'Fecha', render: (x) => fd(x.fechacreacion.slice(0, 10)) },
            { label: 'Cargo', render: (x) => <><b>{x.cargo}</b><div style={gris}>{x.area}</div></> },
            { label: 'Motivo', render: (x) => <>{x.motivo.toLowerCase()}{x.justificacion && <div style={gris}>{x.justificacion}</div>}</> },
            { label: 'Plazas', align: 'right', render: (x) => x.plazas },
            {
              label: 'Planta', align: 'right',
              render: (x) => <span style={{ color: x.plazasocupadas + x.plazas > x.plazasautorizadas && x.motivo !== 'TEMPORAL' ? '#b91c1c' : undefined }}>{x.plazasocupadas} de {x.plazasautorizadas}</span>,
            },
            { label: 'Salario', align: 'right', render: (x) => (x.salariopropuesto ? money(Number(x.salariopropuesto)) : '—') },
            {
              label: 'Estado',
              render: (x) => (x.estado === 'SOLICITADA' && gestiona ? (
                <div style={{ display: 'flex', gap: 4 }}>
                  <Btn small icon="check" disabled={decidir.isPending} onClick={() => decidir.mutate({ id: x.idrequisicion, aprobar: true })}>Aprobar</Btn>
                  <Btn small variant="secondary" disabled={decidir.isPending} onClick={() => decidir.mutate({ id: x.idrequisicion, aprobar: false })}>Rechazar</Btn>
                </div>
              ) : <Badge tone={TONO_REQ[x.estado]}>{x.estado.toLowerCase()}</Badge>),
            },
          ]} />
        <p style={nota}>Planta en rojo: la requisición supera las plazas autorizadas del cargo y aprobarla implica ampliar la planta.</p>
      </Card>
      {nueva && <RequisicionModal onClose={() => setNueva(false)} onOk={(avisos) => { setNueva(false); if (avisos.length) m.err(new Error(avisos.join(' '))); else m.ok('Requisición enviada para aprobación'); }} />}
    </Layout>
  );
};

function RequisicionModal({ onClose, onOk }: { onClose: () => void; onOk: (avisos: string[]) => void }) {
  const qc = useQueryClient();
  const cargos = useCargos(true);
  const [f, setF] = useState({ idcargo: '', motivo: 'REEMPLAZO', plazas: '1', salariopropuesto: '', justificacion: '' });
  const r = useMutation({
    mutationFn: () => gh.post<{ avisos?: string[] }>('/seleccion/requisiciones', { ...f, plazas: Number(f.plazas), salariopropuesto: f.salariopropuesto || null }),
    onSuccess: (x) => { qc.invalidateQueries({ queryKey: ['gh', 'requisiciones'] }); onOk(x?.avisos ?? []); },
  });
  const cargo = (cargos.data ?? []).find((c) => String(c.idcargo) === f.idcargo);
  return (
    <Modal titulo="Solicitar personal" onClose={onClose} ancho={580}>
      {r.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(r.error) }} />}
      <Grid cols={2}>
        <Field label="Cargo" required><Select value={f.idcargo} onChange={(v) => setF({ ...f, idcargo: v })} vacio="Seleccione" opciones={(cargos.data ?? []).map((c) => ({ value: c.idcargo, label: `${c.nombre} · ${c.area}` }))} /></Field>
        <Field label="Motivo" required><Select value={f.motivo} onChange={(v) => setF({ ...f, motivo: v })} opciones={[{ value: 'REEMPLAZO', label: 'Reemplazo' }, { value: 'NUEVO', label: 'Puesto nuevo' }, { value: 'TEMPORAL', label: 'Temporal' }]} /></Field>
        <Field label="Plazas" required><Input type="number" min={1} max={100} value={f.plazas} onChange={(e) => setF({ ...f, plazas: e.target.value })} /></Field>
        <Field label="Salario propuesto"><Input type="number" min={0} value={f.salariopropuesto} onChange={(e) => setF({ ...f, salariopropuesto: e.target.value })} /></Field>
      </Grid>
      {cargo && <p style={gris}>Planta del cargo: {cargo.plazas} autorizada(s), {cargo.ocupadas} ocupada(s).</p>}
      <Field label="Justificación" required={f.motivo === 'NUEVO'}><TextoLargo rows={2} value={f.justificacion} maxLength={1000} onChange={(e) => setF({ ...f, justificacion: e.target.value })} /></Field>
      <Pie onClose={onClose} onOk={() => r.mutate()} ok={!!f.idcargo && Number(f.plazas) >= 1 && (f.motivo !== 'NUEVO' || !!f.justificacion.trim())} cargando={r.isPending} texto="Enviar" />
    </Modal>
  );
}

// ── Catálogo de cursos ───────────────────────────────────────────────────
export interface Curso {
  idcurso: number; codigo: string; nombre: string; categoria: string; horas: string | number; vigenciameses: number | null; proveedor: string | null;
  cargosobligatorios: number[]; activo: boolean;
}
export const CATEGORIAS_CURSO = [
  { value: 'SEGURIDAD_VIAL', label: 'Seguridad vial' }, { value: 'SST', label: 'SST' }, { value: 'INDUCCION', label: 'Inducción' }, { value: 'FORMACION', label: 'Formación' },
];
const nombreCategoria = (c: string) => CATEGORIAS_CURSO.find((x) => x.value === c)?.label ?? c;

/** Catálogo de cursos con vigencia y cargos que los deben tener: alimenta la matriz de formación. */
export const CursosPage = () => {
  const { gestiona } = useRolGh();
  const m = useMensaje();
  const cargos = useCargos();
  const [editar, setEditar] = useState<Curso | 'nuevo' | null>(null);
  const q = useQuery({ queryKey: ['gh', 'cursos'], queryFn: () => gh.get<Curso[]>('/capacitaciones/catalogo') });
  const nombreCargo = useMemo(() => new Map((cargos.data ?? []).map((c) => [c.idcargo, c.nombre])), [cargos.data]);
  return (
    <Layout>
      <Encabezado icono="menu_book" titulo="Catálogo de cursos" subtitulo="Cursos obligatorios por cargo, con su intensidad y vigencia">
        {gestiona && <Btn icon="add" onClick={() => setEditar('nuevo')}>Nuevo curso</Btn>}
      </Encabezado>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      <Card>
        <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(x) => x.idcurso} vacio="Sin cursos en el catálogo" onFila={gestiona ? setEditar : undefined}
          columnas={[
            { label: 'Curso', render: (x) => <><b>{x.nombre}</b><div style={gris}>{x.codigo}{x.proveedor ? ` · ${x.proveedor}` : ''}</div></> },
            { label: 'Categoría', render: (x) => nombreCategoria(x.categoria) },
            { label: 'Horas', align: 'right', render: (x) => Number(x.horas) },
            { label: 'Vigencia', render: (x) => (x.vigenciameses ? `${x.vigenciameses} meses` : 'No vence') },
            { label: 'Obligatorio para', render: (x) => <span style={{ fontSize: 12.5 }}>{x.cargosobligatorios?.length ? x.cargosobligatorios.map((id) => nombreCargo.get(id) ?? `#${id}`).join(', ') : '—'}</span> },
            { label: 'Estado', render: (x) => (x.activo ? <Badge tone="green">Activo</Badge> : <Badge tone="gray">Inactivo</Badge>) },
          ]} />
      </Card>
      {editar && <CursoModal x={editar === 'nuevo' ? null : editar} onClose={() => setEditar(null)} onOk={() => { setEditar(null); m.ok('Curso guardado'); }} />}
    </Layout>
  );
};

function CursoModal({ x, onClose, onOk }: { x: Curso | null; onClose: () => void; onOk: () => void }) {
  const qc = useQueryClient();
  const cargos = useCargos(true);
  const [f, setF] = useState({
    codigo: x?.codigo ?? '', nombre: x?.nombre ?? '', categoria: x?.categoria ?? 'FORMACION', horas: String(x?.horas != null ? Number(x.horas) : 2),
    vigenciameses: x?.vigenciameses != null ? String(x.vigenciameses) : '', proveedor: x?.proveedor ?? '',
  });
  const [obligatorios, setObligatorios] = useState<number[]>(x?.cargosobligatorios ?? []);
  const r = useMutation({
    mutationFn: () => {
      const body = { ...f, horas: Number(f.horas), vigenciameses: f.vigenciameses || null, cargosobligatorios: obligatorios };
      return x ? gh.put(`/capacitaciones/catalogo/${x.idcurso}`, body) : gh.post('/capacitaciones/catalogo', body);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'cursos'] }); qc.invalidateQueries({ queryKey: ['gh', 'matriz'] }); onOk(); },
  });
  return (
    <Modal titulo={x ? x.nombre : 'Nuevo curso'} onClose={onClose} ancho={640}>
      {r.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(r.error) }} />}
      <Grid cols={3}>
        <Field label="Código" required><Input value={f.codigo} maxLength={30} onChange={(e) => setF({ ...f, codigo: e.target.value.toUpperCase() })} /></Field>
        <Field label="Categoría" required><Select value={f.categoria} onChange={(v) => setF({ ...f, categoria: v })} opciones={CATEGORIAS_CURSO} /></Field>
        <Field label="Horas" required><Input type="number" min={0.5} step={0.5} value={f.horas} onChange={(e) => setF({ ...f, horas: e.target.value })} /></Field>
      </Grid>
      <Field label="Nombre" required><Input value={f.nombre} maxLength={160} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></Field>
      <Grid cols={2}>
        <Field label="Vigencia (meses)"><Input type="number" min={1} max={120} value={f.vigenciameses} placeholder="Vacío: no vence" onChange={(e) => setF({ ...f, vigenciameses: e.target.value })} /></Field>
        <Field label="Proveedor"><Input value={f.proveedor} maxLength={120} onChange={(e) => setF({ ...f, proveedor: e.target.value })} /></Field>
      </Grid>
      <div style={{ fontSize: 12.5, fontWeight: 700, margin: '10px 0 6px' }}>Obligatorio para los cargos</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 4, maxHeight: 200, overflowY: 'auto' }}>
        {(cargos.data ?? []).map((c) => (
          <Check key={c.idcargo} label={c.nombre} checked={obligatorios.includes(c.idcargo)}
            onChange={(v) => setObligatorios(v ? [...obligatorios, c.idcargo] : obligatorios.filter((i) => i !== c.idcargo))} />
        ))}
      </div>
      <Pie onClose={onClose} onOk={() => r.mutate()} ok={!!f.codigo.trim() && !!f.nombre.trim() && Number(f.horas) > 0} cargando={r.isPending} />
    </Modal>
  );
}

// ── Matriz de formación ──────────────────────────────────────────────────
interface Brecha { idempleado: number; empleado: string; cargo: string; area: string; idcurso: number; curso: string; estado: 'AL_DIA' | 'POR_VENCER' | 'VENCIDO' | 'FALTANTE'; vence: string | null }
const ESTADOS_MATRIZ = [
  { value: 'FALTANTE', label: 'Faltante', tone: 'red' }, { value: 'VENCIDO', label: 'Vencido', tone: 'red' },
  { value: 'POR_VENCER', label: 'Por vencer', tone: 'amber' }, { value: 'AL_DIA', label: 'Al día', tone: 'green' },
] as const;

/** Quién tiene cada curso obligatorio de su cargo, quién lo tiene vencido y quién no lo ha tomado. */
export const MatrizFormacionPage = () => {
  const [estado, setEstado] = useState('PENDIENTES');
  const q = useQuery({ queryKey: ['gh', 'matriz'], queryFn: () => gh.get<{ totalBrechas: number; items: Brecha[] }>('/capacitaciones/matriz') });
  const filas = (q.data?.items ?? []).filter((x) => (estado === 'PENDIENTES' ? x.estado !== 'AL_DIA' : !estado || x.estado === estado));
  const orden = { VENCIDO: 0, FALTANTE: 1, POR_VENCER: 2, AL_DIA: 3 };
  filas.sort((a, b) => orden[a.estado] - orden[b.estado] || a.empleado.localeCompare(b.empleado));
  return (
    <Layout>
      <Encabezado icono="grid_on" titulo="Matriz de formación" subtitulo="Cursos obligatorios de cada trabajador según su cargo" />
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      <Card>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <div style={{ width: 220 }}>
            <Select value={estado} onChange={setEstado} vacio="Todos" opciones={[{ value: 'PENDIENTES', label: 'Pendientes (no al día)' }, ...ESTADOS_MATRIZ.map((x) => ({ value: x.value, label: x.label }))]} />
          </div>
          {q.data && <span style={gris}>{q.data.totalBrechas} brecha(s) por cerrar</span>}
        </div>
        <Tabla cargando={q.isLoading} filas={filas} clave={(x) => `${x.idempleado}-${x.idcurso}`} vacio={estado === 'PENDIENTES' ? 'Todos los cursos obligatorios están al día' : 'Sin registros'}
          columnas={[
            { label: 'Trabajador', render: (x) => <><b>{x.empleado}</b><div style={gris}>{x.cargo} · {x.area}</div></> },
            { label: 'Curso', render: (x) => x.curso },
            { label: 'Vence', render: (x) => (x.vence ? fd(x.vence) : '—') },
            { label: 'Estado', render: (x) => { const e = ESTADOS_MATRIZ.find((s) => s.value === x.estado)!; return <Badge tone={e.tone}>{e.label}</Badge>; } },
          ]} />
        <p style={nota}>Los cursos obligatorios se configuran en el catálogo de cursos. Una sesión cuenta cuando está realizada y el asistente aprobó.</p>
      </Card>
    </Layout>
  );
};

// ── Reconocimientos ──────────────────────────────────────────────────────
interface Reconocimiento {
  idreconocimiento: number; tipo: string; idempleado: number; empleado: string; cargo: string; area: string; periodo: string; motivo: string;
  estado: 'PROPUESTO' | 'APROBADO' | 'PUBLICADO' | 'RECHAZADO'; observacion?: string | null;
}
interface Sugeridos {
  mes: string;
  cumpleanios: { idempleado: number; nombrecompleto: string; fechanacimiento: string }[];
  antiguedad: { idempleado: number; nombrecompleto: string; anios: number }[];
  conductoresCeroSiniestros: { idempleado: number; nombrecompleto: string }[];
}
const TIPOS_REC = [
  { value: 'CONDUCTOR_MES', label: 'Conductor del mes' }, { value: 'CERO_ACCIDENTES', label: 'Cero accidentes' }, { value: 'ANTIGUEDAD', label: 'Antigüedad' },
  { value: 'CUMPLEANOS', label: 'Cumpleaños' }, { value: 'DESEMPENO', label: 'Desempeño' }, { value: 'SERVICIO', label: 'Servicio al cliente' }, { value: 'OTRO', label: 'Otro' },
];
const TONO_REC = { PROPUESTO: 'amber', APROBADO: 'blue', PUBLICADO: 'green', RECHAZADO: 'gray' } as const;
interface Propuesta { tipo: string; idempleado: number; nombrecompleto: string; motivo: string }

/** Reconocimientos: se proponen (el sistema sugiere candidatos), otro los aprueba y al publicarlos se notifica al trabajador. */
export const ReconocimientosPage = () => {
  const { gestiona } = useRolGh();
  const m = useMensaje();
  const qc = useQueryClient();
  const [proponer, setProponer] = useState<Propuesta | 'nuevo' | null>(null);
  const [rechazar, setRechazar] = useState<Reconocimiento | null>(null);
  const q = useQuery({ queryKey: ['gh', 'reconocimientos'], queryFn: () => gh.get<Reconocimiento[]>('/bienestar/reconocimientos/registro') });
  const s = useQuery({ queryKey: ['gh', 'reconocimientos', 'sugeridos'], queryFn: () => gh.get<Sugeridos>('/bienestar/reconocimientos') });
  const accion = useMutation({
    mutationFn: ({ x, que }: { x: Reconocimiento; que: 'aprobar' | 'publicar' }) =>
      que === 'aprobar' ? gh.patch(`/bienestar/reconocimientos/${x.idreconocimiento}/decidir`, { aprobar: true }) : gh.patch(`/bienestar/reconocimientos/${x.idreconocimiento}/publicar`, {}),
    onSuccess: (_, v) => { qc.invalidateQueries({ queryKey: ['gh', 'reconocimientos'] }); m.ok(v.que === 'aprobar' ? 'Reconocimiento aprobado' : 'Reconocimiento publicado y notificado al trabajador'); },
    onError: (e) => m.err(e),
  });
  const ya = new Set((q.data ?? []).map((r) => `${r.tipo}-${r.idempleado}-${r.periodo}`));
  const mes = s.data?.mes ?? hoyCO().slice(0, 7);
  const sugeridos: Propuesta[] = s.data ? [
    ...s.data.conductoresCeroSiniestros.map((e) => ({ tipo: 'CERO_ACCIDENTES', idempleado: e.idempleado, nombrecompleto: e.nombrecompleto, motivo: 'Sin siniestros ni comparendos en el año' })),
    ...s.data.antiguedad.map((e) => ({ tipo: 'ANTIGUEDAD', idempleado: e.idempleado, nombrecompleto: e.nombrecompleto, motivo: `Cumple ${e.anios} año(s) en la empresa` })),
    ...s.data.cumpleanios.map((e) => ({ tipo: 'CUMPLEANOS', idempleado: e.idempleado, nombrecompleto: e.nombrecompleto, motivo: `Cumpleaños el ${fd(e.fechanacimiento).slice(0, 5)}` })),
  ].filter((p) => !ya.has(`${p.tipo}-${p.idempleado}-${mes}`)) : [];
  return (
    <Layout>
      <Encabezado icono="military_tech" titulo="Reconocimientos" subtitulo="Conductor del mes, cero accidentes, antigüedad y otros reconocimientos">
        <Btn icon="add" onClick={() => setProponer('nuevo')}>Proponer</Btn>
      </Encabezado>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      <Card>
        <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(x) => x.idreconocimiento} vacio="Sin reconocimientos registrados"
          columnas={[
            { label: 'Período', render: (x) => x.periodo },
            { label: 'Reconocimiento', render: (x) => <b>{TIPOS_REC.find((t) => t.value === x.tipo)?.label ?? x.tipo}</b> },
            { label: 'Trabajador', render: (x) => <>{x.empleado}<div style={gris}>{x.cargo}</div></> },
            { label: 'Motivo', render: (x) => <span style={{ fontSize: 12.5 }}>{x.motivo}{x.observacion && <div style={gris}>{x.observacion}</div>}</span> },
            {
              label: 'Estado',
              render: (x) => (
                <div style={{ display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Badge tone={TONO_REC[x.estado]}>{x.estado.toLowerCase()}</Badge>
                  {gestiona && x.estado === 'PROPUESTO' && <>
                    <Btn small icon="check" disabled={accion.isPending} onClick={() => accion.mutate({ x, que: 'aprobar' })}>Aprobar</Btn>
                    <Btn small variant="secondary" onClick={() => setRechazar(x)}>Rechazar</Btn>
                  </>}
                  {gestiona && x.estado === 'APROBADO' && <Btn small icon="campaign" disabled={accion.isPending} onClick={() => accion.mutate({ x, que: 'publicar' })}>Publicar</Btn>}
                </div>
              ),
            },
          ]} />
        <p style={nota}>Quien propone un reconocimiento no puede aprobarlo. Al publicarlo, el trabajador recibe la notificación.</p>
      </Card>
      {!!sugeridos.length && (
        <Card>
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>Candidatos sugeridos para {mes}</div>
          <Tabla filas={sugeridos} clave={(x) => `${x.tipo}-${x.idempleado}`}
            columnas={[
              { label: 'Trabajador', render: (x) => x.nombrecompleto },
              { label: 'Reconocimiento', render: (x) => TIPOS_REC.find((t) => t.value === x.tipo)?.label },
              { label: 'Por qué', render: (x) => <span style={gris}>{x.motivo}</span> },
              { label: '', align: 'right', render: (x) => <Btn small variant="secondary" icon="add" onClick={() => setProponer(x)}>Proponer</Btn> },
            ]} />
        </Card>
      )}
      {proponer && <ProponerModal base={proponer === 'nuevo' ? null : proponer} periodo={mes} onClose={() => setProponer(null)} onOk={() => { setProponer(null); m.ok('Reconocimiento propuesto: otra persona debe aprobarlo'); }} />}
      {rechazar && <RechazarRecModal x={rechazar} onClose={() => setRechazar(null)} onOk={() => { setRechazar(null); m.ok('Reconocimiento rechazado'); }} />}
    </Layout>
  );
};

function ProponerModal({ base, periodo, onClose, onOk }: { base: Propuesta | null; periodo: string; onClose: () => void; onOk: () => void }) {
  const qc = useQueryClient();
  const [emp, setEmp] = useState<{ idempleado: number; nombrecompleto: string } | null>(base ? { idempleado: base.idempleado, nombrecompleto: base.nombrecompleto } : null);
  const [f, setF] = useState({ tipo: base?.tipo ?? 'CONDUCTOR_MES', periodo, motivo: base?.motivo ?? '' });
  const r = useMutation({
    mutationFn: () => gh.post('/bienestar/reconocimientos', { ...f, idempleado: emp?.idempleado }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'reconocimientos'] }); onOk(); },
  });
  return (
    <Modal titulo="Proponer reconocimiento" onClose={onClose} ancho={560}>
      {r.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(r.error) }} />}
      <Field label="Trabajador" required><EmpleadoPicker value={emp} onChange={setEmp} estado="ACTIVO" /></Field>
      <Grid cols={2}>
        <Field label="Reconocimiento" required><Select value={f.tipo} onChange={(v) => setF({ ...f, tipo: v })} opciones={TIPOS_REC} /></Field>
        <Field label="Período" required><Input type="month" value={f.periodo} onChange={(e) => setF({ ...f, periodo: e.target.value })} /></Field>
      </Grid>
      <Field label="Motivo" required><TextoLargo rows={3} value={f.motivo} maxLength={1000} onChange={(e) => setF({ ...f, motivo: e.target.value })} /></Field>
      <Pie onClose={onClose} onOk={() => r.mutate()} ok={!!emp && !!f.motivo.trim() && /^\d{4}-\d{2}$/.test(f.periodo)} cargando={r.isPending} texto="Proponer" />
    </Modal>
  );
}

function RechazarRecModal({ x, onClose, onOk }: { x: Reconocimiento; onClose: () => void; onOk: () => void }) {
  const qc = useQueryClient();
  const [obs, setObs] = useState('');
  const r = useMutation({
    mutationFn: () => gh.patch(`/bienestar/reconocimientos/${x.idreconocimiento}/decidir`, { aprobar: false, observacion: obs }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'reconocimientos'] }); onOk(); },
  });
  return (
    <Modal titulo={`Rechazar reconocimiento de ${x.empleado}`} onClose={onClose} ancho={480}>
      {r.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(r.error) }} />}
      <Field label="Motivo del rechazo" required><TextoLargo rows={3} value={obs} maxLength={500} onChange={(e) => setObs(e.target.value)} /></Field>
      <Pie onClose={onClose} onOk={() => r.mutate()} ok={!!obs.trim()} cargando={r.isPending} texto="Rechazar" />
    </Modal>
  );
}

// ── Indicadores con meta ─────────────────────────────────────────────────
interface Ficha {
  codigo: string; nombre: string; modulo: string; unidad: string; operador: string; formula: string; meta: number | null; version: number | null;
  responsable: string | null; valor: number | null; cumple: boolean | null; historico: { anio: number; valor: number | null }[];
}
const val = (v: number | null, u: string) => (v == null ? '—' : `${Number(v).toLocaleString('es-CO', { maximumFractionDigits: 2 })}${u === '%' ? ' %' : u ? ` ${u}` : ''}`);

/** Fichas de indicadores: el valor se calcula solo; aquí se define la meta, el responsable y la fórmula por versión. */
export const IndicadoresMetasPage = () => {
  const { gestiona } = useRolGh();
  const m = useMensaje();
  const [anio, setAnio] = useState(hoyCO().slice(0, 4));
  const [editar, setEditar] = useState<Ficha | null>(null);
  const q = useQuery({ queryKey: ['gh', 'indicadores', 'fichas', anio], queryFn: () => gh.get<{ anio: number; items: Ficha[] }>('/indicadores/fichas', { anio }) });
  const items = q.data?.items ?? [];
  const fuera = items.filter((x) => x.cumple === false).length;
  const sinMeta = items.filter((x) => x.meta == null).length;
  return (
    <Layout>
      <Encabezado icono="flag" titulo="Indicadores y metas" subtitulo="Valor calculado del año contra la meta de la ficha vigente">
        <div style={{ width: 110 }}>
          <Select value={anio} onChange={setAnio} opciones={Array.from({ length: 5 }, (_, i) => String(Number(hoyCO().slice(0, 4)) - i))} />
        </div>
      </Encabezado>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      {!!fuera && <Alerta msg={{ tipo: 'err', texto: `${fuera} indicador(es) fuera de meta en ${anio}: requieren plan de acción.` }} />}
      <Card>
        <Tabla cargando={q.isLoading} filas={items} clave={(x) => x.codigo} vacio="Sin indicadores" onFila={gestiona ? setEditar : undefined}
          columnas={[
            { label: 'Indicador', render: (x) => <><b>{x.nombre}</b><div style={gris}>{x.modulo}{x.responsable ? ` · ${x.responsable}` : ''}</div></> },
            { label: 'Valor', align: 'right', render: (x) => <b>{val(x.valor, x.unidad)}</b> },
            { label: 'Meta', align: 'right', render: (x) => (x.meta == null ? <span style={{ color: '#94a3b8' }}>Sin meta</span> : `${x.operador} ${val(x.meta, x.unidad)}`) },
            { label: 'Semáforo', render: (x) => (x.cumple == null ? <Badge tone="gray">—</Badge> : x.cumple ? <Badge tone="green">Cumple</Badge> : <Badge tone="red">Fuera de meta</Badge>) },
            { label: 'Histórico', render: (x) => <span style={gris}>{x.historico.map((h) => `${h.anio}: ${val(h.valor, x.unidad)}`).join(' · ')}</span> },
          ]} />
        <p style={nota}>
          Los valores se calculan con los datos de cada módulo; no se digitan. {sinMeta ? `${sinMeta} indicador(es) no tienen meta: haga clic en la fila para definirla. ` : ''}
          Cada cambio de meta o fórmula crea una nueva versión de la ficha.
        </p>
      </Card>
      {editar && <FichaModal x={editar} onClose={() => setEditar(null)} onOk={() => { setEditar(null); m.ok('Ficha del indicador guardada'); }} />}
    </Layout>
  );
};

function FichaModal({ x, onClose, onOk }: { x: Ficha; onClose: () => void; onOk: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    meta: x.meta != null ? String(x.meta) : '', operador: x.operador, responsable: x.responsable ?? '', formula: x.formula, frecuencia: 'MENSUAL', vigentedesde: `${hoyCO().slice(0, 4)}-01-01`,
  });
  const r = useMutation({
    mutationFn: () => gh.post('/indicadores/definiciones', { ...f, codigo: x.codigo, nombre: x.nombre, modulo: x.modulo, unidad: x.unidad, meta: f.meta === '' ? null : Number(f.meta) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'indicadores'] }); onOk(); },
  });
  return (
    <Modal titulo={x.nombre} onClose={onClose} ancho={600}>
      {r.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(r.error) }} />}
      {x.version && <p style={gris}>Ficha vigente: versión {x.version}. Al guardar se crea la versión {x.version + 1}.</p>}
      <Grid cols={3}>
        <Field label="Condición" required><Select value={f.operador} onChange={(v) => setF({ ...f, operador: v })} opciones={[{ value: '<=', label: 'Máximo (≤)' }, { value: '>=', label: 'Mínimo (≥)' }, { value: '<', label: 'Menor que' }, { value: '>', label: 'Mayor que' }, { value: '=', label: 'Igual' }]} /></Field>
        <Field label={`Meta (${x.unidad})`}><Input type="number" step="any" value={f.meta} onChange={(e) => setF({ ...f, meta: e.target.value })} /></Field>
        <Field label="Frecuencia"><Select value={f.frecuencia} onChange={(v) => setF({ ...f, frecuencia: v })} opciones={['MENSUAL', 'TRIMESTRAL', 'SEMESTRAL', 'ANUAL']} /></Field>
        <Field label="Responsable"><Input value={f.responsable} maxLength={120} onChange={(e) => setF({ ...f, responsable: e.target.value })} /></Field>
        <Field label="Vigente desde" required><Input type="date" value={f.vigentedesde} onChange={(e) => setF({ ...f, vigentedesde: e.target.value })} /></Field>
      </Grid>
      <Field label="Fórmula" required><TextoLargo rows={2} value={f.formula} maxLength={500} onChange={(e) => setF({ ...f, formula: e.target.value })} /></Field>
      <Pie onClose={onClose} onOk={() => r.mutate()} ok={!!f.formula.trim() && !!f.vigentedesde} cargando={r.isPending} />
    </Modal>
  );
}
