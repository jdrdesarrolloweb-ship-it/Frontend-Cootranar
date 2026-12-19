import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { gh, type AlertaEstructura, type Area, type Cargo, type NodoOrganigrama } from '../../../infrastructure/services/gestionHumanaApi';
import { ROUTES } from '../../../shared/constants';
import {
  Card, CardHeader, Btn, Badge, Tabla, Alerta, Modal, Field, Grid, Tabs, useMensaje, useTabUrl, money, BLUE,
  Encabezado, Select, Input, TextoLargo, useAreas, useCargos, useCatalogos, useCiudades, usePuedeGestionar, etiqueta,
  Check, EmpleadoPicker, errorMsg, escHtml, fd, hoyCO, imprimirDocumento,
} from './ghUi';
import { PerfilCargoModal } from './PerfilCargo';

type Tab = 'areas' | 'cargos' | 'organigrama';
const TABS: readonly Tab[] = ['areas', 'cargos', 'organigrama'];

export const EstructuraPage = () => {
  const [tab, setTab] = useTabUrl<Tab>('areas', TABS);
  return (
    <Layout>
      <Encabezado icono="account_tree" titulo="Estructura organizacional" subtitulo="Áreas, cargos con su perfil y escala salarial, y organigrama" />
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'areas', label: 'Áreas', icon: 'domain' }, { id: 'cargos', label: 'Cargos', icon: 'work' },
        { id: 'organigrama', label: 'Organigrama', icon: 'account_tree' },
      ]} />
      <AlertasEstructura />
      {tab === 'areas' && <AreasPanel />}
      {tab === 'cargos' && <CargosPanel />}
      {tab === 'organigrama' && <Organigrama />}
    </Layout>
  );
};

/** Lo que falta en la estructura, plegado para no estorbar. */
function AlertasEstructura() {
  const q = useQuery({ queryKey: ['gh', 'estructura-alertas'], queryFn: () => gh.get<AlertaEstructura[]>('/estructura/alertas') });
  if (!q.data?.length) return null;
  return (
    <details style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '10px 14px', marginBottom: 14, fontSize: 13, color: '#92400e' }}>
      <summary style={{ cursor: 'pointer', fontWeight: 700 }}>{q.data.length} asunto(s) por completar en la estructura</summary>
      <ul style={{ margin: '8px 0 0 18px', padding: 0 }}>{q.data.map((a) => <li key={`${a.tipo}-${a.nombre}-${a.detalle}`}><b>{a.nombre}:</b> {a.detalle}</li>)}</ul>
    </details>
  );
}

// ── Áreas ────────────────────────────────────────────────────────────────────
function AreasPanel() {
  const qc = useQueryClient();
  const puede = usePuedeGestionar();
  const m = useMensaje();
  const areas = useAreas();
  const [editar, setEditar] = useState<Partial<Area> | null>(null);
  const estado = useMutation({
    mutationFn: (a: Area) => gh.patch(`/areas/${a.idarea}/${a.activo ? 'desactivar' : 'activar'}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh'] }); m.ok('Estado actualizado'); },
    onError: (e) => m.err(e),
  });
  return (
    <Card>
      <CardHeader icon="domain" title="Áreas">
        {puede && <Btn small icon="add" onClick={() => setEditar({})}>Nueva área</Btn>}
      </CardHeader>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Tabla cargando={areas.isLoading} filas={areas.data ?? []} clave={(a) => a.idarea}
        columnas={[
          { label: 'Código', render: (a) => <b>{a.codigo}</b> },
          { label: 'Tipo', render: (a) => <Badge tone="blue">{etiqueta(a.tipo ?? 'AREA')}</Badge> },
          { label: 'Área', render: (a) => <>{a.nombre}{a.descripcion && <div style={{ fontSize: 11.5, color: '#64748b' }}>{a.descripcion}</div>}</> },
          { label: 'Depende de', render: (a) => a.areapadre ?? '—' },
          { label: 'Jefe', render: (a) => a.responsable ?? '—' },
          { label: 'Sede', render: (a) => a.ciudad ?? '—' },
          { label: 'Centro de costo', render: (a) => a.centrocosto ?? '—' },
          { label: 'Cargos', align: 'right', render: (a) => a.cargos },
          { label: 'Empleados', align: 'right', render: (a) => a.empleados },
          { label: 'Estado', render: (a) => <Badge tone={a.activo ? 'green' : 'gray'}>{a.activo ? 'Activa' : 'Inactiva'}</Badge> },
          ...(puede ? [{
            label: '', align: 'right' as const, render: (a: Area) => (
              <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                <Btn small variant="ghost" icon="edit" title="Editar" onClick={() => setEditar(a)} />
                <Btn small variant="ghost" icon={a.activo ? 'toggle_on' : 'toggle_off'} title={a.activo ? 'Inactivar' : 'Activar'}
                  disabled={estado.isPending} onClick={() => estado.mutate(a)} />
              </div>
            ),
          }] : []),
        ]} />
      {editar && <AreaModal area={editar} areas={areas.data ?? []} onClose={() => setEditar(null)} onOk={(t) => { setEditar(null); m.ok(t); }} />}
    </Card>
  );
}

function AreaModal({ area, areas, onClose, onOk }: { area: Partial<Area>; areas: Area[]; onClose: () => void; onOk: (t: string) => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    codigo: area.codigo ?? '', nombre: area.nombre ?? '', tipo: area.tipo ?? 'AREA', descripcion: area.descripcion ?? '',
    idareapadre: area.idareapadre ? String(area.idareapadre) : '', centrocosto: area.centrocosto ?? '', idciudad: area.idciudad ? String(area.idciudad) : '',
    vigenciadesde: area.vigenciadesde ? String(area.vigenciadesde).slice(0, 10) : '',
    vigenciahasta: area.vigenciahasta ? String(area.vigenciahasta).slice(0, 10) : '',
  });
  const TIPOS_U = ['GERENCIA', 'AREA', 'SEDE', 'AGENCIA', 'ESTACION', 'ALMACEN', 'TALLER'];
  const ciudades = useCiudades();
  const [jefe, setJefe] = useState(area.idresponsable ? { idempleado: area.idresponsable, nombrecompleto: area.responsable ?? '' } : null);
  const [error, setError] = useState<unknown>(null);
  const guardar = useMutation({
    mutationFn: () => {
      const body = {
        ...f,
        idareapadre: f.idareapadre ? Number(f.idareapadre) : null,
        idciudad: f.idciudad ? Number(f.idciudad) : null,
        idresponsable: jefe?.idempleado ?? null,
        vigenciadesde: f.vigenciadesde || null,
        vigenciahasta: f.vigenciahasta || null,
      };
      return area.idarea ? gh.put(`/areas/${area.idarea}`, body) : gh.post('/areas', body);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh'] }); onOk(area.idarea ? 'Área actualizada' : 'Área creada'); },
    onError: setError,
  });
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Modal titulo={area.idarea ? `Editar área ${area.nombre}` : 'Nueva área'} onClose={onClose} ancho={620}>
      {!!error && <Alerta msg={{ tipo: 'err', texto: (error as any)?.response?.data?.message ?? 'No se pudo guardar' }} />}
      <Grid cols={2}>
        <Field label="Código" required><Input value={f.codigo} maxLength={20} onChange={(e) => set('codigo')(e.target.value.toUpperCase())} /></Field>
        <Field label="Nombre" required><Input value={f.nombre} maxLength={100} onChange={(e) => set('nombre')(e.target.value)} /></Field>
        <Field label="Tipo de unidad" required>
          <Select value={f.tipo} onChange={set('tipo')} opciones={TIPOS_U.map((t) => ({ value: t, label: etiqueta(t) }))} />
        </Field>
        <Field label="Depende de">
          <Select value={f.idareapadre} onChange={set('idareapadre')} vacio="(Ninguna, área principal)"
            opciones={areas.filter((a) => a.activo && a.idarea !== area.idarea).map((a) => ({ value: a.idarea, label: a.nombre }))} />
        </Field>
        <Field label="Jefe del área"><EmpleadoPicker value={jefe} onChange={setJefe} estado="ACTIVO" /></Field>
        <Field label="Sede">
          <Select value={f.idciudad} onChange={set('idciudad')} vacio="—" opciones={(ciudades.data ?? []).map((c) => ({ value: c.idciudad, label: c.nombre }))} />
        </Field>
        <Field label="Centro de costo"><Input value={f.centrocosto} maxLength={20} onChange={(e) => set('centrocosto')(e.target.value)} /></Field>
        <Field label="Vigente desde"><Input type="date" value={f.vigenciadesde} onChange={(e) => set('vigenciadesde')(e.target.value)} /></Field>
        <Field label="Vigente hasta"><Input type="date" value={f.vigenciahasta} onChange={(e) => set('vigenciahasta')(e.target.value)} /></Field>
      </Grid>
      <Field label="Descripción"><TextoLargo value={f.descripcion} maxLength={300} onChange={(e) => set('descripcion')(e.target.value)} /></Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="save" disabled={guardar.isPending || !f.codigo || !f.nombre} onClick={() => guardar.mutate()}>Guardar</Btn>
      </div>
    </Modal>
  );
}

// ── Cargos ───────────────────────────────────────────────────────────────────
function CargosPanel() {
  const qc = useQueryClient();
  const nav = useNavigate();
  const puede = usePuedeGestionar();
  const m = useMensaje();
  const cargos = useCargos();
  const [idarea, setIdarea] = useState('');
  const areas = useAreas();
  const [editar, setEditar] = useState<Partial<Cargo> | null>(null);
  const [ver, setVer] = useState<number | null>(null);
  const [perfil, setPerfil] = useState<Cargo | null>(null);
  const estado = useMutation({
    mutationFn: (c: Cargo) => gh.patch(`/cargos/${c.idcargo}/${c.activo ? 'desactivar' : 'activar'}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh'] }); m.ok('Estado actualizado'); },
    onError: (e) => m.err(e),
  });
  const filas = (cargos.data ?? []).filter((c) => !idarea || c.idarea === Number(idarea));
  return (
    <Card>
      <CardHeader icon="work" title="Cargos">
        <div style={{ width: 220 }}>
          <Select value={idarea} onChange={setIdarea} vacio="Todas las áreas" opciones={(areas.data ?? []).map((a) => ({ value: a.idarea, label: a.nombre }))} />
        </div>
        {puede && <Btn small icon="add" onClick={() => setEditar({})}>Nuevo cargo</Btn>}
      </CardHeader>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Tabla cargando={cargos.isLoading} filas={filas} clave={(c) => c.idcargo} onFila={(c) => setVer(c.idcargo)}
        columnas={[
          { label: 'Código', render: (c) => <b>{c.codigo}</b> },
          { label: 'Cargo', render: (c) => <>{c.nombre}<div style={{ fontSize: 11.5, color: '#64748b' }}>{c.area} · {etiqueta(c.nivel)}</div></> },
          { label: 'Reporta a', render: (c) => c.cargojefe ?? '—' },
          { label: 'Escala salarial', render: (c) => c.salariominimo || c.salariomaximo ? `${c.salariominimo ? money(c.salariominimo) : '—'} a ${c.salariomaximo ? money(c.salariomaximo) : '—'}` : '—' },
          { label: 'Riesgo ARL', align: 'center', render: (c) => c.claseriesgo },
          { label: 'Perfil', render: (c) => <>{c.perfilversion ? `Versión ${c.perfilversion}` : <Badge tone="amber">Sin aprobar</Badge>}{c.perfilborrador && <> <Badge tone="blue">Borrador</Badge></>}</> },
          { label: 'Plazas', align: 'right', render: (c) => <span style={{ color: c.excedido ? '#b91c1c' : undefined, fontWeight: c.excedido ? 700 : 400 }}>{c.ocupadas} / {c.plazas}</span> },
          { label: 'Estado', render: (c) => <Badge tone={c.activo ? 'green' : 'gray'}>{c.activo ? 'Activo' : 'Inactivo'}</Badge> },
          ...(puede ? [{
            label: '', align: 'right' as const, render: (c: Cargo) => (
              <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }} onClick={(e) => e.stopPropagation()}>
                <Btn small variant="ghost" icon="assignment" title="Perfil y versiones" onClick={() => setPerfil(c)} />
                <Btn small variant="ghost" icon="edit" title="Editar" onClick={() => setEditar(c)} />
                <Btn small variant="ghost" icon={c.activo ? 'toggle_on' : 'toggle_off'} title={c.activo ? 'Inactivar' : 'Activar'}
                  disabled={estado.isPending} onClick={() => estado.mutate(c)} />
              </div>
            ),
          }] : []),
        ]} />
      {editar && <CargoModal cargo={editar} cargos={cargos.data ?? []} onClose={() => setEditar(null)} onOk={(t) => { setEditar(null); m.ok(t); }} />}
      {perfil && <PerfilCargoModal cargo={perfil} onClose={() => setPerfil(null)} onOk={(t) => { setPerfil(null); m.ok(t); }} />}
      {ver && <CargoDetalle id={ver} onClose={() => setVer(null)} onEmpleado={(id) => nav(`${ROUTES.GH_EMPLEADOS}/${id}`)}
        onEditar={puede ? (c) => { setVer(null); setEditar(c); } : undefined} />}
    </Card>
  );
}

const REQUISITOS: [string, string][] = [['educacion', 'Educación'], ['experiencia', 'Experiencia'], ['formacion', 'Formación / cursos'], ['licencia', 'Licencia'], ['otros', 'Otros']];

function CargoModal({ cargo, cargos, onClose, onOk }: { cargo: Partial<Cargo>; cargos: Cargo[]; onClose: () => void; onOk: (t: string) => void }) {
  const qc = useQueryClient();
  const areas = useAreas(true);
  const cat = useCatalogos();
  const [f, setF] = useState({
    codigo: cargo.codigo ?? '', nombre: cargo.nombre ?? '', idarea: cargo.idarea ? String(cargo.idarea) : '',
    idcargojefe: cargo.idcargojefe ? String(cargo.idcargojefe) : '', nivel: cargo.nivel ?? 'OPERATIVO', proposito: cargo.proposito ?? '',
    funciones: (cargo.funciones ?? []).join('\n'), salariominimo: cargo.salariominimo ?? '', salariomaximo: cargo.salariomaximo ?? '',
    claseriesgo: String(cargo.claseriesgo ?? 1), plazas: String(cargo.plazas ?? 1), rolsistema: cargo.rolsistema ?? '',
    esconduccion: !!cargo.esconduccion, categorialicencia: cargo.categorialicencia ?? '',
  });
  const [req, setReq] = useState<Record<string, string>>(cargo.requisitos ?? {});
  const [error, setError] = useState<unknown>(null);
  const guardar = useMutation({
    mutationFn: () => {
      const body = {
        ...f, idarea: Number(f.idarea), idcargojefe: f.idcargojefe ? Number(f.idcargojefe) : null,
        funciones: f.funciones.split('\n').map((s) => s.trim()).filter(Boolean),
        salariominimo: f.salariominimo === '' ? null : Number(f.salariominimo), salariomaximo: f.salariomaximo === '' ? null : Number(f.salariomaximo),
        claseriesgo: Number(f.claseriesgo), plazas: Number(f.plazas), rolsistema: f.rolsistema || null,
        requisitos: Object.fromEntries(Object.entries(req).filter(([, v]) => v?.trim())),
      };
      return cargo.idcargo ? gh.put(`/cargos/${cargo.idcargo}`, body) : gh.post('/cargos', body);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh'] }); onOk(cargo.idcargo ? 'Cargo actualizado' : 'Cargo creado'); },
    onError: setError,
  });
  const set = (k: Exclude<keyof typeof f, 'esconduccion'>) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Modal titulo={cargo.idcargo ? `Editar cargo ${cargo.nombre}` : 'Nuevo cargo'} onClose={onClose} ancho={820}>
      {!!error && <Alerta msg={{ tipo: 'err', texto: (error as any)?.response?.data?.message ?? 'No se pudo guardar' }} />}
      <Grid cols={3}>
        <Field label="Código" required><Input value={f.codigo} maxLength={20} onChange={(e) => set('codigo')(e.target.value.toUpperCase())} /></Field>
        <Field label="Nombre del cargo" required style={{ gridColumn: 'span 2' }}><Input value={f.nombre} maxLength={100} onChange={(e) => set('nombre')(e.target.value)} /></Field>
        <Field label="Área" required>
          <Select value={f.idarea} onChange={set('idarea')} vacio="Seleccione…" opciones={(areas.data ?? []).map((a) => ({ value: a.idarea, label: a.nombre }))} />
        </Field>
        <Field label="Reporta a">
          <Select value={f.idcargojefe} onChange={set('idcargojefe')} vacio="(Nadie, cargo principal)"
            opciones={cargos.filter((c) => c.activo && c.idcargo !== cargo.idcargo).map((c) => ({ value: c.idcargo, label: `${c.nombre} (${c.area})` }))} />
        </Field>
        <Field label="Nivel"><Select value={f.nivel} onChange={set('nivel')} opciones={cat.data?.nivelesCargo ?? ['OPERATIVO']} /></Field>
        <Field label="Salario mínimo de la escala"><Input type="number" min={0} value={f.salariominimo} onChange={(e) => set('salariominimo')(e.target.value)} /></Field>
        <Field label="Salario máximo de la escala"><Input type="number" min={0} value={f.salariomaximo} onChange={(e) => set('salariomaximo')(e.target.value)} /></Field>
        <Field label="Clase de riesgo ARL">
          <Select value={f.claseriesgo} onChange={set('claseriesgo')} opciones={['1', '2', '3', '4', '5'].map((v) => ({ value: v, label: `Clase ${v}` }))} />
        </Field>
        <Field label="Plazas autorizadas"><Input type="number" min={0} value={f.plazas} onChange={(e) => set('plazas')(e.target.value)} /></Field>
        <Field label="Rol en la plataforma">
          <Input value={f.rolsistema} maxLength={40} placeholder="Ej. TAQUILLERO, CONDUCTOR" onChange={(e) => set('rolsistema')(e.target.value.toUpperCase())} />
        </Field>
      </Grid>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', margin: '10px 0' }}>
        <Check label="Es un cargo de conducción (exige licencia y PESV)" checked={f.esconduccion} onChange={(v) => setF((x) => ({ ...x, esconduccion: v }))} />
        {f.esconduccion && <Input value={f.categorialicencia} placeholder="Categoría, ej. C2,C3" maxLength={20} style={{ width: 190 }} onChange={(e) => set('categorialicencia')(e.target.value.toUpperCase())} />}
      </div>
      {cargo.idcargo ? <p style={{ fontSize: 12.5, color: '#64748b' }}>La misión, las funciones y los requisitos se cambian en «Perfil y versiones» de la lista de cargos.</p> : <>
      <Field label="Propósito del cargo"><TextoLargo value={f.proposito} maxLength={2000} onChange={(e) => set('proposito')(e.target.value)} /></Field>
      <Field label="Funciones (una por línea)"><TextoLargo rows={5} value={f.funciones} onChange={(e) => set('funciones')(e.target.value)} /></Field>
      <div style={{ fontWeight: 700, fontSize: 13, margin: '10px 0 6px' }}>Requisitos</div>
      <Grid cols={2}>
        {REQUISITOS.map(([k, l]) => (
          <Field key={k} label={l}><Input value={req[k] ?? ''} maxLength={500} onChange={(e) => setReq((r) => ({ ...r, [k]: e.target.value }))} /></Field>
        ))}
      </Grid>
      </>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="save" disabled={guardar.isPending || !f.codigo || !f.nombre || !f.idarea} onClick={() => guardar.mutate()}>Guardar</Btn>
      </div>
    </Modal>
  );
}

function CargoDetalle({ id, onClose, onEmpleado, onEditar }: { id: number; onClose: () => void; onEmpleado: (id: number) => void; onEditar?: (c: Cargo) => void }) {
  const q = useQuery({ queryKey: ['gh', 'cargo', id], queryFn: () => gh.get<Cargo & { empleados: any[] }>(`/cargos/${id}`) });
  const c = q.data;
  return (
    <Modal titulo={c ? `${c.nombre} · ${c.area}` : 'Cargo'} onClose={onClose} ancho={760}>
      {!c ? <p>Cargando…</p> : (
        <div style={{ fontSize: 13, color: '#334155' }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
            <Badge tone="blue">{etiqueta(c.nivel)}</Badge><Badge>Riesgo ARL clase {c.claseriesgo}</Badge>
            <Badge tone={c.excedido ? 'red' : 'green'}>{c.ocupadas} de {c.plazas} plaza(s) ocupada(s)</Badge>
            {c.cargojefe && <Badge>Reporta a {c.cargojefe}</Badge>}
          </div>
          {c.proposito && <p><b>Propósito:</b> {c.proposito}</p>}
          {!!c.funciones?.length && <><b>Funciones</b><ul style={{ marginTop: 4 }}>{c.funciones.map((x) => <li key={x}>{x}</li>)}</ul></>}
          {!!Object.keys(c.requisitos ?? {}).length && <><b>Requisitos</b>
            <ul style={{ marginTop: 4 }}>{REQUISITOS.filter(([k]) => c.requisitos[k]).map(([k, l]) => <li key={k}><b>{l}:</b> {c.requisitos[k]}</li>)}</ul></>}
          <b>Personal en el cargo</b>
          <Tabla filas={c.empleados} clave={(e) => e.idempleado} vacio="Sin empleados con contrato vigente" onFila={(e) => onEmpleado(e.idempleado)}
            columnas={[
              { label: 'Empleado', render: (e) => e.nombrecompleto }, { label: 'Documento', render: (e) => e.documento },
              { label: 'Contrato', render: (e) => e.numerocontrato }, { label: 'Salario', align: 'right', render: (e) => money(e.salario) },
            ]} />
          {onEditar && <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}><Btn icon="edit" variant="secondary" onClick={() => onEditar(c)}>Editar cargo</Btn></div>}
        </div>
      )}
    </Modal>
  );
}

// ── Organigrama ──────────────────────────────────────────────────────────────
const nodoHtml = (n: NodoOrganigrama): string => `<li><b>${escHtml(n.nombre)}</b> · ${escHtml(n.area)} · ${n.ocupadas}/${n.plazas}${n.ocupantes.length ? `<br>${escHtml(n.ocupantes.map((o) => o.nombrecompleto).join(', '))}` : ''}${n.subordinados.length ? `<ul>${n.subordinados.map(nodoHtml).join('')}</ul>` : ''}</li>`;

function Organigrama() {
  const nav = useNavigate();
  const [fecha, setFecha] = useState(hoyCO());
  const q = useQuery({ queryKey: ['gh', 'organigrama', fecha], retry: false, queryFn: () => gh.get<NodoOrganigrama[]>('/organigrama', { fecha: fecha === hoyCO() ? undefined : fecha }) });
  return (
    <Card>
      <CardHeader icon="account_tree" title="Organigrama por cargos">
        <Input type="date" value={fecha} max={hoyCO()} title="Ver la estructura en una fecha" style={{ width: 160 }} onChange={(e) => e.target.value && setFecha(e.target.value)} />
        <Btn small variant="secondary" icon="print" disabled={!q.data?.length}
          onClick={() => imprimirDocumento('Organigrama', `<h1>Organigrama al ${fd(fecha)}</h1><ul style="line-height:1.6">${q.data!.map(nodoHtml).join('')}</ul>`)}>Imprimir</Btn>
      </CardHeader>
      {q.error ? <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} /> : q.isLoading ? <p>Cargando…</p>
        : !q.data?.length ? <p style={{ color: '#64748b' }}>Cree cargos e indique a quién reporta cada uno para ver el organigrama.</p> : <>
          <div style={{ fontSize: 12, color: '#64748b', marginBottom: 10 }}>Cada cargo muestra sus ocupantes con contrato vigente. Haga clic en un nombre para abrir su hoja de vida.</div>
          <div style={{ overflowX: 'auto' }}>{q.data.map((n) => <NodoView key={n.idcargo} n={n} nivel={0} onEmpleado={(id) => nav(`${ROUTES.GH_EMPLEADOS}/${id}`)} />)}</div>
        </>}
    </Card>
  );
}

function NodoView({ n, nivel, onEmpleado }: { n: NodoOrganigrama; nivel: number; onEmpleado: (id: number) => void }) {
  const [abierto, setAbierto] = useState(nivel < 2);
  const vacantes = Math.max(0, n.plazas - n.ocupadas);
  return (
    <div style={{ marginLeft: nivel ? 22 : 0, borderLeft: nivel ? '2px solid #e2e8f0' : 'none', paddingLeft: nivel ? 12 : 0, marginTop: 8 }}>
      <div style={{ display: 'inline-flex', alignItems: 'flex-start', gap: 10, border: '1px solid #e2e8f0', borderRadius: 10, padding: '8px 12px', background: nivel === 0 ? '#eef2ff' : 'white', minWidth: 260 }}>
        {n.subordinados.length > 0 && (
          <button type="button" onClick={() => setAbierto(!abierto)} aria-label={abierto ? 'Contraer' : 'Expandir'}
            style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 0, color: BLUE }}>
            <span className="material-symbols-outlined" style={{ fontSize: 20 }}>{abierto ? 'expand_more' : 'chevron_right'}</span>
          </button>
        )}
        <div>
          <div style={{ fontWeight: 800, fontSize: 13.5, color: '#0f172a' }}>{n.nombre}</div>
          <div style={{ fontSize: 11.5, color: '#64748b' }}>{n.area} · {etiqueta(n.nivel)} · {n.ocupadas}/{n.plazas}</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
            {n.ocupantes.map((o) => (
              <button key={o.idempleado} type="button" onClick={() => onEmpleado(o.idempleado)}
                style={{ fontSize: 12, border: '1px solid #c7d2fe', background: 'white', color: BLUE, borderRadius: 999, padding: '2px 8px', cursor: 'pointer', fontFamily: 'inherit' }}>
                {o.nombrecompleto}
              </button>
            ))}
            {vacantes > 0 && <Badge tone="amber">{vacantes} vacante(s)</Badge>}
          </div>
        </div>
      </div>
      {abierto && n.subordinados.map((s) => <NodoView key={s.idcargo} n={s} nivel={nivel + 1} onEmpleado={onEmpleado} />)}
    </div>
  );
}
