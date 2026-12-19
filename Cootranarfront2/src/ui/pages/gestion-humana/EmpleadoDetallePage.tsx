import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { gh, type Ausencia, type Paginado, type SaldoVacaciones } from '../../../infrastructure/services/gestionHumanaApi';
import { ROUTES } from '../../../shared/constants';
import {
  Card, CardHeader, Btn, Badge, Tabla, Alerta, Modal, Field, Grid, Tabs, useMensaje, useTabUrl, money, errorMsg,
  Encabezado, Estado, Select, Input, TextoLargo, Check, SubirArchivo, VerArchivo, SaldoVacacionesView, usePuedeGestionar,
  etiqueta, fd, hoyCO, abrirArchivo,
} from './ghUi';
import { EmpleadoForm } from './EmpleadoForm';
import { NuevoContratoModal, ContratoDetalleModal, POR_APROBAR } from './ContratoModales';
import { NuevaAusenciaModal, AusenciaDetalleModal } from './AusenciaModales';
import { HabilitacionDetalle } from './PesvPage';
import { ProteccionesEmpleado } from './Protecciones';
import { ChecklistPanel, DotacionEmpleado, FormacionEmpleado, TurnosEmpleado } from './ExpedienteEmpleado';
import type { Habilitacion } from '../../../infrastructure/services/gestionHumanaApi';

type Tab = 'datos' | 'familiares' | 'estudios' | 'experiencia' | 'documentos' | 'contratos' | 'ausencias' | 'turnos' | 'formacion' | 'dotacion' | 'pesv';
const TABS: readonly Tab[] = ['datos', 'familiares', 'estudios', 'experiencia', 'documentos', 'contratos', 'ausencias', 'turnos', 'formacion', 'dotacion', 'pesv'];

/** Hoja de vida completa de un empleado. */
export const EmpleadoDetallePage = () => {
  const { id } = useParams();
  const idempleado = Number(id);
  const nav = useNavigate();
  const puede = usePuedeGestionar();
  const [tab, setTab] = useTabUrl<Tab>('datos', TABS);
  const [editar, setEditar] = useState(false);
  const m = useMensaje();
  const q = useQuery({ queryKey: ['gh', 'empleado', idempleado], queryFn: () => gh.get(`/empleados/${idempleado}`), enabled: !!idempleado });
  const e = q.data;

  return (
    <Layout>
      <div style={{ marginBottom: 8 }}><Btn small variant="ghost" icon="arrow_back" onClick={() => nav(ROUTES.GH_EMPLEADOS)}>Hojas de vida</Btn></div>
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error, 'No se pudo cargar la hoja de vida') }} />}
      {!e ? <Card><p>{q.isLoading ? 'Cargando…' : 'Empleado no encontrado'}</p></Card> : <>
        <Encabezado icono="badge" titulo={e.nombrecompleto}
          subtitulo={`${e.tipodocumento} ${e.documento} · ${e.cargo ? `${e.cargo} (${e.area})` : 'Sin cargo'} · ${e.numerocontrato ?? 'Sin contrato vigente'}`}>
          <Estado v={e.estado} />
          {puede && <Btn variant="secondary" icon="edit" onClick={() => setEditar(true)}>Editar datos</Btn>}
        </Encabezado>
        <Alerta msg={m.msg} onClose={m.cerrar} />
        <Tabs value={tab} onChange={setTab} tabs={[
          { id: 'datos', label: 'Datos', icon: 'person' },
          { id: 'familiares', label: `Familia (${e.familiares.length})`, icon: 'family_restroom' },
          { id: 'estudios', label: `Estudios (${e.estudios.length})`, icon: 'school' },
          { id: 'experiencia', label: `Experiencia (${e.experiencia.length})`, icon: 'work_history' },
          { id: 'documentos', label: `Documentos (${e.documentos.length})`, icon: 'folder_open' },
          { id: 'contratos', label: 'Contratos', icon: 'contract' },
          { id: 'ausencias', label: 'Vacaciones y ausencias', icon: 'event_busy' },
          { id: 'turnos', label: 'Turnos', icon: 'calendar_view_week' },
          { id: 'formacion', label: 'Formación y desempeño', icon: 'school' },
          { id: 'dotacion', label: 'Dotación', icon: 'checkroom' },
          { id: 'pesv', label: 'Habilitación PESV', icon: 'health_and_safety' },
        ]} />
        {tab === 'datos' && <DatosPanel e={e} onMsg={m.ok} />}
        {tab === 'familiares' && <SubPanel idempleado={idempleado} seccion="familiares" filas={e.familiares} />}
        {tab === 'estudios' && <SubPanel idempleado={idempleado} seccion="estudios" filas={e.estudios} />}
        {tab === 'experiencia' && <SubPanel idempleado={idempleado} seccion="experiencia" filas={e.experiencia} />}
        {tab === 'documentos' && <div style={{ display: 'grid', gap: 16 }}><ChecklistPanel idempleado={idempleado} /><SubPanel idempleado={idempleado} seccion="documentos" filas={e.documentos} /></div>}
        {tab === 'turnos' && <TurnosEmpleado idempleado={idempleado} />}
        {tab === 'formacion' && <FormacionEmpleado idempleado={idempleado} />}
        {tab === 'dotacion' && <DotacionEmpleado idempleado={idempleado} />}
        {tab === 'contratos' && <ContratosPanel e={e} />}
        {tab === 'ausencias' && <AusenciasPanel e={e} />}
        {tab === 'pesv' && <HabilitacionPanel idempleado={idempleado} />}
        {editar && <EmpleadoForm empleado={e} onClose={() => setEditar(false)} onOk={(r) => { setEditar(false); m.ok(['Hoja de vida actualizada', ...(r?.avisos ?? [])].join('. ')); }} />}
      </>}
    </Layout>
  );
};

const Dato = ({ l, v }: { l: string; v: ReactNode }) => (
  <div><div style={{ fontSize: 11, color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>{l}</div><div style={{ fontSize: 13.5, color: '#0f172a' }}>{v || '—'}</div></div>
);

function DatosPanel({ e, onMsg }: { e: any; onMsg: (t: string) => void }) {
  const qc = useQueryClient();
  const puede = usePuedeGestionar();
  const [idusuario, setIdusuario] = useState('');
  const vincular = useMutation({
    mutationFn: (v: number | null) => gh.patch(`/empleados/${e.idempleado}/usuario`, { idusuario: v }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh'] }); setIdusuario(''); onMsg('Cuenta actualizada'); },
  });
  const sexo: Record<string, string> = { M: 'Masculino', F: 'Femenino', O: 'Otro' };
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))', gap: 16 }}>
      <Card>
        <CardHeader icon="person" title="Datos personales" />
        <div style={{ display: 'flex', gap: 16 }}>
          {e.fotourl && <button type="button" onClick={() => abrirArchivo(e.fotourl)} style={{ border: '1px solid #e2e8f0', borderRadius: 10, background: '#f8fafc', width: 90, height: 90, cursor: 'pointer', flexShrink: 0 }}>
            <span className="material-symbols-outlined" style={{ fontSize: 40, color: '#94a3b8' }}>photo_camera</span><div style={{ fontSize: 11 }}>Ver foto</div>
          </button>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12, flex: 1 }}>
            <Dato l="Documento" v={`${e.tipodocumento} ${e.documento}`} />
            <Dato l="Expedición" v={e.fechaexpedicion && fd(e.fechaexpedicion)} />
            <Dato l="Nacimiento" v={e.fechanacimiento && fd(e.fechanacimiento)} />
            <Dato l="Sexo" v={sexo[e.sexo]} />
            <Dato l="Estado civil" v={e.estadocivil && etiqueta(e.estadocivil)} />
            <Dato l="Grupo sanguíneo" v={e.gruposanguineo} />
            <Dato l="Correo" v={e.correo} />
            <Dato l="Teléfono" v={e.telefono} />
            <Dato l="Dirección" v={[e.direccion, e.ciudad?.nombre].filter(Boolean).join(', ')} />
          </div>
        </div>
        {e.observaciones && <p style={{ fontSize: 13, color: '#475569' }}><b>Observaciones:</b> {e.observaciones}</p>}
      </Card>
      <Card>
        <CardHeader icon="health_and_safety" title="Seguridad social y pago" />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
          <Dato l="EPS" v={e.eps} /><Dato l="Pensiones" v={e.afp} /><Dato l="Cesantías" v={e.fondocesantias} />
          <Dato l="Caja de compensación" v={e.cajacompensacion} /><Dato l="ARL" v={e.arl} />
          <Dato l="Cuenta" v={e.numerocuenta ? `${e.banco} · ${etiqueta(e.tipocuenta)} · ${e.numerocuenta}` : null} />
        </div>
        <div style={{ borderTop: '1px solid #e8edf2', marginTop: 14, paddingTop: 12 }}>
          <b style={{ fontSize: 13 }}>Cuenta de la plataforma (autoservicio)</b>
          {vincular.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(vincular.error) }} />}
          {e.usuario ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 6, fontSize: 13 }}>
              <Badge tone="green">Vinculada</Badge> {e.usuario.nombre} {e.usuario.apellido} · {e.usuario.correo}
              {puede && <Btn small variant="ghost" icon="link_off" disabled={vincular.isPending}
                onClick={() => { if (window.confirm('¿Desvincular la cuenta? El empleado no podrá usar el autoservicio.')) vincular.mutate(null); }}>Desvincular</Btn>}
            </div>
          ) : (
            <div style={{ marginTop: 6 }}>
              <p style={{ fontSize: 12.5, color: '#64748b', margin: '0 0 6px' }}>Sin cuenta: el empleado no puede solicitar vacaciones ni permisos desde su perfil.</p>
              {puede && <div style={{ display: 'flex', gap: 8 }}>
                <Input type="number" min={1} placeholder="ID del usuario (Usuarios)" value={idusuario} onChange={(x) => setIdusuario(x.target.value)} style={{ maxWidth: 220 }} />
                <Btn small icon="link" disabled={!idusuario || vincular.isPending} onClick={() => vincular.mutate(Number(idusuario))}>Vincular</Btn>
              </div>}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

// ── Sub-recursos genéricos ───────────────────────────────────────────────────
type TipoCampo = 'text' | 'date' | 'select' | 'check' | 'file' | 'textarea';
interface Campo { k: string; label: string; tipo?: TipoCampo; opciones?: string[]; required?: boolean; max?: number }
const SECCIONES: Record<string, { titulo: string; icono: string; id: string; campos: Campo[]; columnas: { label: string; render: (f: any) => ReactNode }[] }> = {
  familiares: {
    titulo: 'Familiares y beneficiarios', icono: 'family_restroom', id: 'idfamiliar',
    campos: [
      { k: 'parentesco', label: 'Parentesco', tipo: 'select', opciones: ['CONYUGE', 'HIJO', 'PADRE', 'MADRE', 'HERMANO', 'OTRO'], required: true },
      { k: 'nombre', label: 'Nombre completo', required: true, max: 150 },
      { k: 'tipodocumento', label: 'Tipo de documento', tipo: 'select', opciones: ['CC', 'CE', 'TI', 'PA', 'PPT', 'PEP', 'RC', 'NUIP'] },
      { k: 'documento', label: 'Documento', max: 20 },
      { k: 'fechanacimiento', label: 'Fecha de nacimiento', tipo: 'date' },
      { k: 'telefono', label: 'Teléfono', max: 30 },
      { k: 'beneficiarioeps', label: 'Beneficiario EPS', tipo: 'check' },
      { k: 'beneficiariocaja', label: 'Beneficiario caja de compensación', tipo: 'check' },
      { k: 'contactoemergencia', label: 'Contacto de emergencia', tipo: 'check' },
    ],
    columnas: [
      { label: 'Parentesco', render: (f) => etiqueta(f.parentesco) },
      { label: 'Nombre', render: (f) => <>{f.nombre}<div style={{ fontSize: 11.5, color: '#64748b' }}>{[f.tipodocumento, f.documento].filter(Boolean).join(' ')}</div></> },
      { label: 'Nacimiento', render: (f) => fd(f.fechanacimiento) },
      { label: 'Teléfono', render: (f) => f.telefono ?? '—' },
      { label: 'Marcas', render: (f) => <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        {f.beneficiarioeps && <Badge tone="blue">EPS</Badge>}{f.beneficiariocaja && <Badge tone="blue">Caja</Badge>}{f.contactoemergencia && <Badge tone="red">Emergencia</Badge>}
      </div> },
    ],
  },
  estudios: {
    titulo: 'Estudios', icono: 'school', id: 'idestudio',
    campos: [
      { k: 'nivel', label: 'Nivel', tipo: 'select', opciones: ['PRIMARIA', 'BACHILLER', 'TECNICO', 'TECNOLOGO', 'PROFESIONAL', 'ESPECIALIZACION', 'MAESTRIA', 'DOCTORADO', 'CURSO'], required: true },
      { k: 'titulo', label: 'Título', required: true, max: 150 },
      { k: 'institucion', label: 'Institución', required: true, max: 150 },
      { k: 'fechagrado', label: 'Fecha de grado', tipo: 'date' },
      { k: 'encurso', label: 'En curso', tipo: 'check' },
      { k: 'soporteurl', label: 'Diploma / certificado', tipo: 'file' },
    ],
    columnas: [
      { label: 'Nivel', render: (f) => etiqueta(f.nivel) },
      { label: 'Título', render: (f) => <>{f.titulo}<div style={{ fontSize: 11.5, color: '#64748b' }}>{f.institucion}</div></> },
      { label: 'Grado', render: (f) => f.encurso ? <Badge tone="amber">En curso</Badge> : fd(f.fechagrado) },
      { label: 'Soporte', render: (f) => <VerArchivo url={f.soporteurl} /> },
    ],
  },
  experiencia: {
    titulo: 'Experiencia laboral', icono: 'work_history', id: 'idexperiencia',
    campos: [
      { k: 'empresa', label: 'Empresa', required: true, max: 150 },
      { k: 'cargo', label: 'Cargo', required: true, max: 100 },
      { k: 'fechainicio', label: 'Desde', tipo: 'date', required: true },
      { k: 'fechafin', label: 'Hasta', tipo: 'date' },
      { k: 'telefonoreferencia', label: 'Teléfono de referencia', max: 30 },
      { k: 'funciones', label: 'Funciones', tipo: 'textarea', max: 2000 },
    ],
    columnas: [
      { label: 'Empresa', render: (f) => <>{f.empresa}<div style={{ fontSize: 11.5, color: '#64748b' }}>{f.cargo}</div></> },
      { label: 'Período', render: (f) => `${fd(f.fechainicio)} a ${f.fechafin ? fd(f.fechafin) : 'actual'}` },
      { label: 'Referencia', render: (f) => f.telefonoreferencia ?? '—' },
      { label: 'Funciones', render: (f) => <span style={{ fontSize: 12 }}>{f.funciones ?? '—'}</span> },
    ],
  },
  documentos: {
    titulo: 'Todos los documentos cargados', icono: 'folder_open', id: 'iddocumento',
    campos: [
      { k: 'tipo', label: 'Tipo', tipo: 'select', required: true, opciones: ['DOCUMENTO_IDENTIDAD', 'HOJA_VIDA', 'CERTIFICADO_ESTUDIO', 'CERTIFICADO_LABORAL',
        'ANTECEDENTES', 'EXAMEN_MEDICO', 'LICENCIA_CONDUCCION', 'AFILIACION_SEGURIDAD_SOCIAL', 'RUT', 'CERTIFICADO_BANCARIO', 'CONTRATO_FIRMADO', 'AUTORIZACION_DATOS', 'OTRO'] },
      { k: 'nombre', label: 'Nombre / descripción', required: true, max: 150 },
      { k: 'url', label: 'Archivo', tipo: 'file', required: true },
      { k: 'fechaexpedicion', label: 'Expedición', tipo: 'date' },
      { k: 'fechavencimiento', label: 'Vencimiento', tipo: 'date' },
      { k: 'observacion', label: 'Observación', max: 300 },
    ],
    columnas: [
      { label: 'Tipo', render: (f) => etiqueta(f.tipo) },
      { label: 'Documento', render: (f) => <>{f.nombre}{f.observacion && <div style={{ fontSize: 11.5, color: '#64748b' }}>{f.observacion}</div>}</> },
      { label: 'Expedición', render: (f) => fd(f.fechaexpedicion) },
      { label: 'Vence', render: (f) => {
        if (!f.fechavencimiento) return '—';
        const v = String(f.fechavencimiento).slice(0, 10);
        return <span style={{ color: v < hoyCO() ? '#b91c1c' : undefined, fontWeight: v < hoyCO() ? 700 : 400 }}>{fd(v)}{v < hoyCO() && ' (vencido)'}</span>;
      } },
      { label: 'Archivo', render: (f) => <VerArchivo url={f.url} /> },
    ],
  },
};

function SubPanel({ idempleado, seccion, filas }: { idempleado: number; seccion: keyof typeof SECCIONES; filas: any[] }) {
  const s = SECCIONES[seccion];
  const qc = useQueryClient();
  const puede = usePuedeGestionar();
  const m = useMensaje();
  const [editar, setEditar] = useState<Record<string, any> | null>(null);
  const borrar = useMutation({
    mutationFn: (f: any) => gh.del(`/empleados/${idempleado}/${seccion}/${f[s.id]}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'empleado', idempleado] }); m.ok('Registro eliminado'); },
    onError: (e) => m.err(e),
  });
  return (
    <Card>
      <CardHeader icon={s.icono} title={s.titulo}>{puede && <Btn small icon="add" onClick={() => setEditar({})}>Agregar</Btn>}</CardHeader>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Tabla filas={filas} clave={(f) => f[s.id]} vacio="Sin registros"
        columnas={[...s.columnas.map((c) => ({ ...c })), ...(puede ? [{
          label: '', align: 'right' as const, render: (f: any) => (
            <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
              <Btn small variant="ghost" icon="edit" title="Editar" onClick={() => setEditar(f)} />
              <Btn small variant="ghost" icon="delete" title="Eliminar" disabled={borrar.isPending}
                onClick={() => { if (window.confirm('¿Eliminar el registro?')) borrar.mutate(f); }} />
            </div>
          ),
        }] : [])]} />
      {editar && <SubModal idempleado={idempleado} seccion={seccion} registro={editar} onClose={() => setEditar(null)}
        onOk={(t) => { setEditar(null); m.ok(t); }} />}
    </Card>
  );
}

function SubModal({ idempleado, seccion, registro, onClose, onOk }: {
  idempleado: number; seccion: keyof typeof SECCIONES; registro: Record<string, any>; onClose: () => void; onOk: (t: string) => void;
}) {
  const s = SECCIONES[seccion];
  const qc = useQueryClient();
  const editando = !!registro[s.id];
  const [f, setF] = useState<Record<string, any>>(() => Object.fromEntries(s.campos.map((c) => {
    const v = registro[c.k];
    if (c.tipo === 'check') return [c.k, !!v];
    if (c.tipo === 'date') return [c.k, v ? String(v).slice(0, 10) : ''];
    return [c.k, v ?? (c.tipo === 'select' && c.required ? c.opciones?.[0] ?? '' : '')];
  })));
  const set = (k: string) => (v: unknown) => setF((x) => ({ ...x, [k]: v }));
  const guardar = useMutation({
    mutationFn: () => {
      const body = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v === '' ? null : v]));
      return editando ? gh.put(`/empleados/${idempleado}/${seccion}/${registro[s.id]}`, body) : gh.post(`/empleados/${idempleado}/${seccion}`, body);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh'] }); onOk(editando ? 'Registro actualizado' : 'Registro agregado'); },
  });
  const listo = s.campos.every((c) => !c.required || (f[c.k] !== '' && f[c.k] !== null));
  return (
    <Modal titulo={`${editando ? 'Editar' : 'Agregar'} · ${s.titulo}`} onClose={onClose} ancho={720}>
      {guardar.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(guardar.error, 'No se pudo guardar') }} />}
      <Grid cols={2}>
        {s.campos.filter((c) => c.tipo !== 'check' && c.tipo !== 'textarea').map((c) => (
          <Field key={c.k} label={c.label} required={c.required}>
            {c.tipo === 'select' ? <Select value={f[c.k]} onChange={set(c.k)} vacio={c.required ? undefined : '—'} opciones={c.opciones ?? []} />
              : c.tipo === 'file' ? <SubirArchivo value={f[c.k] || null} onChange={(u) => set(c.k)(u ?? '')} idempleado={idempleado} etiquetaBtn="Cargar archivo" />
                : <Input type={c.tipo === 'date' ? 'date' : 'text'} value={f[c.k]} maxLength={c.max} onChange={(e) => set(c.k)(e.target.value)} />}
          </Field>
        ))}
      </Grid>
      {s.campos.filter((c) => c.tipo === 'textarea').map((c) => (
        <Field key={c.k} label={c.label}><TextoLargo value={f[c.k]} maxLength={c.max} onChange={(e) => set(c.k)(e.target.value)} /></Field>
      ))}
      <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', margin: '8px 0' }}>
        {s.campos.filter((c) => c.tipo === 'check').map((c) => <Check key={c.k} label={c.label} checked={!!f[c.k]} onChange={set(c.k)} />)}
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="save" disabled={guardar.isPending || !listo} onClick={() => guardar.mutate()}>Guardar</Btn>
      </div>
    </Modal>
  );
}

// ── Contratos e historial laboral ────────────────────────────────────────────
function ContratosPanel({ e }: { e: any }) {
  const puede = usePuedeGestionar();
  const [nuevo, setNuevo] = useState(false);
  const [ver, setVer] = useState<{ id: number; avisos?: string[] } | null>(null);
  const m = useMensaje();
  const hist = useQuery({ queryKey: ['gh', 'historial', e.idempleado], queryFn: () => gh.get(`/empleados/${e.idempleado}/historial-laboral`) });
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Card>
        <CardHeader icon="contract" title="Contratos">
          {puede && e.estado !== 'ACTIVO' && <Btn small icon="add" onClick={() => setNuevo(true)}>Nuevo contrato</Btn>}
        </CardHeader>
        <Alerta msg={m.msg} onClose={m.cerrar} />
        <Tabla filas={e.contratos} clave={(k: any) => k.idcontrato} vacio="Sin contratos. Registre el contrato para activar al empleado." onFila={(k: any) => setVer({ id: k.idcontrato })}
          columnas={[
            { label: 'Número', render: (k: any) => <b>{k.numero}</b> },
            { label: 'Tipo', render: (k: any) => etiqueta(k.tipo) },
            { label: 'Cargo', render: (k: any) => k.cargo },
            { label: 'Salario', align: 'right', render: (k: any) => money(k.salario) },
            { label: 'Período', render: (k: any) => `${fd(k.fechainicio)} a ${k.fechaterminacion ? fd(k.fechaterminacion) : k.fechafin ? fd(k.fechafin) : 'indefinido'}` },
            { label: 'Retiro', render: (k: any) => k.motivoterminacion ? etiqueta(k.motivoterminacion) : '—' },
            { label: 'Estado', render: (k: any) => <Estado v={k.estado} /> },
          ]} />
      </Card>
      {puede && <ProteccionesEmpleado idempleado={e.idempleado} />}
      <Card>
        <CardHeader icon="timeline" title={`Historial laboral${hist.data ? ` · ${hist.data.aniosLaborados} año(s) laborados` : ''}`} />
        <Tabla cargando={hist.isLoading} filas={hist.data?.eventos ?? []} clave={(x: any) => `${x.fecha}-${x.evento}-${x.numero}-${x.detalle}`} vacio="Sin eventos"
          columnas={[
            { label: 'Fecha', render: (x: any) => fd(x.fecha) },
            { label: 'Evento', render: (x: any) => <Badge tone={x.evento === 'INGRESO' ? 'green' : x.evento === 'RETIRO' ? 'gray' : 'blue'}>{etiqueta(x.evento)}</Badge> },
            { label: 'Contrato', render: (x: any) => x.numero },
            { label: 'Detalle', render: (x: any) => x.evento === 'RETIRO' ? etiqueta(x.detalle) : x.detalle },
          ]} />
      </Card>
      {nuevo && <NuevoContratoModal empleado={e} onClose={() => setNuevo(false)} onOk={(k) => { setNuevo(false); if (k.pendiente) m.ok(POR_APROBAR); else setVer({ id: k.idcontrato, avisos: k.avisos }); }} />}
      {ver && <ContratoDetalleModal id={ver.id} avisosIniciales={ver.avisos} onClose={() => setVer(null)} />}
    </div>
  );
}

// ── Vacaciones y ausencias ───────────────────────────────────────────────────
function AusenciasPanel({ e }: { e: any }) {
  const puede = usePuedeGestionar();
  const m = useMensaje();
  const [nueva, setNueva] = useState(false);
  const [ver, setVer] = useState<Ausencia | null>(null);
  const [page, setPage] = useState(1);
  const saldo = useQuery({ queryKey: ['gh', 'vacaciones', e.idempleado], queryFn: () => gh.get<SaldoVacaciones>(`/empleados/${e.idempleado}/vacaciones`) });
  const lista = useQuery({
    queryKey: ['gh', 'ausencias', 'empleado', e.idempleado, page],
    queryFn: () => gh.get<Paginado<Ausencia>>('/ausencias', { idempleado: e.idempleado, page, limit: 20 }),
  });
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Card>
        <CardHeader icon="beach_access" title="Saldo de vacaciones" />
        <SaldoVacacionesView s={saldo.data} />
      </Card>
      <Card>
        <CardHeader icon="event_busy" title="Ausencias">
          {puede && e.estado === 'ACTIVO' && <Btn small icon="add" onClick={() => setNueva(true)}>Registrar ausencia</Btn>}
        </CardHeader>
        <Alerta msg={m.msg} onClose={m.cerrar} />
        <Tabla cargando={lista.isLoading} filas={lista.data?.items ?? []} clave={(a) => a.idausencia} vacio="Sin ausencias registradas" onFila={setVer}
          columnas={[
            { label: 'Tipo', render: (a) => <>{a.nombretipo}{a.subtipo && <div style={{ fontSize: 11.5, color: '#64748b' }}>{etiqueta(a.subtipo)}</div>}</> },
            { label: 'Desde', render: (a) => fd(a.fechainicio) },
            { label: 'Hasta', render: (a) => fd(a.fechafin) },
            { label: 'Días', align: 'right', render: (a) => `${a.dias} / ${a.diashabiles} háb.` },
            { label: 'Soporte', render: (a) => <VerArchivo url={a.soporteurl} /> },
            { label: 'Estado', render: (a) => <Estado v={a.estado} /> },
          ]} />
        {lista.data && lista.data.paginacion.totalPaginas > 1 && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, marginTop: 8 }}>
            <Btn small variant="secondary" icon="chevron_left" disabled={page <= 1} onClick={() => setPage(page - 1)} />
            <Btn small variant="secondary" icon="chevron_right" disabled={page >= lista.data.paginacion.totalPaginas} onClick={() => setPage(page + 1)} />
          </div>
        )}
      </Card>
      {nueva && <NuevaAusenciaModal empleado={e} onClose={() => setNueva(false)} onOk={() => { setNueva(false); m.ok('Ausencia registrada'); }} />}
      {ver && <AusenciaDetalleModal a={ver} onClose={() => setVer(null)} onCambio={(t) => { setVer(null); m.ok(t); }} />}
    </div>
  );
}

/** Habilitación PESV del conductor en una fecha (licencia, exámenes, pruebas, comparendos, capacitación). */
function HabilitacionPanel({ idempleado }: { idempleado: number }) {
  const nav = useNavigate();
  const [fecha, setFecha] = useState(hoyCO());
  const q = useQuery({
    queryKey: ['gh', 'pesv', 'habilitacion', idempleado, fecha], retry: false,
    queryFn: () => gh.get<Habilitacion>(`/pesv/conductores/${idempleado}/habilitacion`, { fecha }),
  });
  return (
    <Card>
      <CardHeader icon="health_and_safety" title={q.data ? `Habilitación al ${fd(q.data.fecha)}` : 'Habilitación PESV'}>
        <input type="date" value={fecha} onChange={(x) => x.target.value && setFecha(x.target.value)} title="Evaluar en la fecha"
          style={{ padding: '6px 8px', border: '1px solid #cbd5e1', borderRadius: 6 }} />
        <Btn small variant="secondary" icon="open_in_new" onClick={() => nav(`${ROUTES.GH_PESV}?tab=evaluaciones&idempleado=${idempleado}`)}>Registros PESV</Btn>
      </CardHeader>
      {q.isLoading ? <p>Cargando…</p>
        : q.error ? <p style={{ fontSize: 13.5, color: '#475569' }}>{errorMsg(q.error)}</p>
          : q.data && <><div style={{ marginBottom: 10 }}><Estado v={q.data.estado} /></div><HabilitacionDetalle h={q.data} /></>}
    </Card>
  );
}
