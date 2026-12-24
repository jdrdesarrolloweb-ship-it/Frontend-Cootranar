import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { ROUTES } from '../../../shared/constants';
import { gh, type Candidato, type PostulacionDetalle, type PostulacionFila, type Vacante } from '../../../infrastructure/services/gestionHumanaApi';
import {
  Alerta, Avisos, Badge, Btn, Card, CardHeader, Check, Encabezado, Estado, Field, Grid, Input, Modal, Select, StatCard,
  SubirArchivo, Tabla, Tabs, TextoLargo, VerArchivo, errorMsg, etiqueta, fd, fh, hoyCO, money, useCargos, useCatalogos,
  useCiudades, useMensaje, usePuedeGestionar, useTabUrl,
  IrA,
} from './ghUi';

type Tab = 'vacantes' | 'candidatos' | 'indicadores';
const TABS: readonly Tab[] = ['vacantes', 'candidatos', 'indicadores'];

export const SeleccionPage = () => {
  const [tab, setTab] = useTabUrl<Tab>('vacantes', TABS);
  const m = useMensaje();
  return (
    <Layout>
      <Encabezado icono="person_search" titulo="Selección e ingreso" subtitulo="Vacantes, candidatos, entrevistas, pruebas y contratación">
        <IrA ruta={ROUTES.GH_REQUISICIONES} icono="assignment_add">Requisiciones</IrA>
      </Encabezado>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'vacantes', label: 'Vacantes', icon: 'work' },
        { id: 'candidatos', label: 'Candidatos', icon: 'people' },
        { id: 'indicadores', label: 'Indicadores', icon: 'monitoring' },
      ]} />
      {tab === 'vacantes' && <TabVacantes onOk={m.ok} />}
      {tab === 'candidatos' && <TabCandidatos onOk={m.ok} />}
      {tab === 'indicadores' && <TabIndicadoresSel />}
    </Layout>
  );
};

// ── 1. Vacantes y pipeline de postulaciones ──────────────────────────────
function TabVacantes({ onOk }: { onOk: (t: string) => void }) {
  const puede = usePuedeGestionar();
  const [estado, setEstado] = useState('');
  const [modalVac, setModalVac] = useState<Vacante | 'nueva' | null>(null);
  const [verId, setVerId] = useState<number | null>(null);
  const lista = useQuery({ queryKey: ['gh', 'seleccion', 'vacantes', estado], queryFn: () => gh.get<Vacante[]>('/seleccion/vacantes', { estado }) });

  return (
    <Card>
      <CardHeader icon="work" title="Vacantes">
        {puede && <Btn small icon="add" onClick={() => setModalVac('nueva')}>Nueva vacante</Btn>}
      </CardHeader>
      <div style={{ width: 180, marginBottom: 12 }}>
        <Select value={estado} onChange={setEstado} vacio="Todos los estados" opciones={['ABIERTA', 'CERRADA', 'CANCELADA']} />
      </div>
      <Tabla cargando={lista.isLoading} filas={lista.data ?? []} clave={(v) => v.idvacante} onFila={(v) => setVerId(v.idvacante)} vacio="Sin vacantes"
        columnas={[
          { label: 'Código', render: (v) => <b>{v.codigo}</b> },
          { label: 'Cargo / Área', render: (v) => <><b>{v.cargo}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>{v.area}{v.ciudad ? ` · ${v.ciudad}` : ''}</div></> },
          { label: 'Plazas', align: 'right', render: (v) => `${v.contratados} / ${v.plazas}` },
          { label: 'Postulados', align: 'right', render: (v) => `${v.postulados} (${v.enproceso} activos)` },
          { label: 'Salario', align: 'right', render: (v) => v.salario ? money(v.salario) : '—' },
          { label: 'Apertura', render: (v) => fd(v.fechaapertura) },
          { label: 'Estado', render: (v) => <><Estado v={v.estado} />{v.publica && <div style={{ fontSize: 11, color: '#15803d' }}>En el portal</div>}</> },
          { label: '', align: 'right', render: (v) => puede && v.estado === 'ABIERTA' && <Btn small variant="ghost" icon="edit" onClick={() => setModalVac(v)} /> },
        ]} />
      {modalVac && <VacanteModal inicial={modalVac === 'nueva' ? null : modalVac} onClose={() => setModalVac(null)} onOk={(t) => { setModalVac(null); onOk(t); }} />}
      {verId && <VacanteDetalleModal idvacante={verId} onClose={() => setVerId(null)} onOk={onOk} />}
    </Card>
  );
}

function VacanteModal({ inicial, onClose, onOk }: { inicial: Vacante | null; onClose: () => void; onOk: (t: string) => void }) {
  const qc = useQueryClient();
  const cargos = useCargos(true);
  const ciudades = useCiudades();
  const cat = useCatalogos();
  const reqs = useQuery({ queryKey: ['gh', 'requisiciones', 'APROBADA'], queryFn: () => gh.get<{ idrequisicion: number; idcargo: number; cargo: string; plazas: number; motivo: string }[]>('/seleccion/requisiciones', { estado: 'APROBADA' }) });
  const [avisos, setAvisos] = useState<string[]>([]);
  const [publica, setPublica] = useState(inicial?.publica ?? false);
  const [f, setF] = useState({
    idrequisicion: inicial?.idrequisicion ? String(inicial.idrequisicion) : '',
    idcargo: inicial?.idcargo ? String(inicial.idcargo) : '', plazas: String(inicial?.plazas ?? 1),
    tipocontrato: inicial?.tipocontrato ?? 'INDEFINIDO', salario: inicial?.salario ? String(inicial.salario) : '',
    idciudad: inicial?.idciudad ? String(inicial.idciudad) : '', fechaapertura: inicial?.fechaapertura ?? hoyCO(),
    descripcion: inicial?.descripcion ?? '', requisitos: inicial?.requisitos ?? '',
  });
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const mut = useMutation({
    mutationFn: () => {
      const body = {
        ...f, idcargo: Number(f.idcargo), plazas: Number(f.plazas) || 1, salario: f.salario ? Number(f.salario) : null, idciudad: f.idciudad ? Number(f.idciudad) : null,
        idrequisicion: f.idrequisicion ? Number(f.idrequisicion) : null, publica,
      };
      return inicial ? gh.put<Vacante>(`/seleccion/vacantes/${inicial.idvacante}`, body) : gh.post<Vacante>('/seleccion/vacantes', body);
    },
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['gh', 'seleccion'] });
      if (r.avisos?.length) { setAvisos(r.avisos); } else { onOk(inicial ? 'Vacante actualizada' : 'Vacante creada'); }
    },
  });
  return (
    <Modal titulo={inicial ? `Editar ${inicial.codigo}` : 'Nueva vacante'} onClose={onClose} ancho={660}>
      {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
      <Avisos avisos={avisos} />
      {!inicial && (
        <Field label="Requisición aprobada">
          <Select value={f.idrequisicion} vacio="Sin requisición"
            onChange={(v) => { const r = (reqs.data ?? []).find((x) => String(x.idrequisicion) === v); setF((x) => ({ ...x, idrequisicion: v, ...(r ? { idcargo: String(r.idcargo), plazas: String(r.plazas) } : {}) })); }}
            opciones={(reqs.data ?? []).map((r) => ({ value: r.idrequisicion, label: `REQ-${r.idrequisicion} · ${r.cargo} · ${r.plazas} plaza(s) · ${r.motivo.toLowerCase()}` }))} />
        </Field>
      )}
      <Grid cols={2}>
        <Field label="Cargo" required><Select value={f.idcargo} onChange={set('idcargo')} vacio="Seleccione cargo…" opciones={(cargos.data ?? []).map((c) => ({ value: c.idcargo, label: `${c.nombre} (${c.area})` }))} /></Field>
        <Field label="Ciudad"><Select value={f.idciudad} onChange={set('idciudad')} vacio="Sin especificar" opciones={(ciudades.data ?? []).map((c) => ({ value: c.idciudad, label: c.nombre }))} /></Field>
      </Grid>
      <Grid cols={4}>
        <Field label="Plazas" required><Input type="number" min={1} value={f.plazas} onChange={(e) => set('plazas')(e.target.value)} /></Field>
        <Field label="Tipo contrato"><Select value={f.tipocontrato} onChange={set('tipocontrato')} vacio="Sin definir" opciones={cat.data?.tiposContrato ?? []} /></Field>
        <Field label="Salario ofrecido"><Input type="number" value={f.salario} onChange={(e) => set('salario')(e.target.value)} /></Field>
        <Field label="Fecha apertura" required><Input type="date" value={f.fechaapertura} onChange={(e) => set('fechaapertura')(e.target.value)} /></Field>
      </Grid>
      <Field label="Descripción"><TextoLargo rows={2} value={f.descripcion} onChange={(e) => set('descripcion')(e.target.value)} /></Field>
      <Field label="Requisitos"><TextoLargo rows={2} value={f.requisitos} onChange={(e) => set('requisitos')(e.target.value)} /></Field>
      <div style={{ marginTop: 8 }}><Check label="Publicar en el portal de empleo" checked={publica} onChange={setPublica} /></div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cerrar</Btn>
        <Btn disabled={!f.idcargo || mut.isPending} onClick={() => mut.mutate()}>Guardar</Btn>
      </div>
    </Modal>
  );
}

function VacanteDetalleModal({ idvacante, onClose, onOk }: { idvacante: number; onClose: () => void; onOk: (t: string) => void }) {
  const puede = usePuedeGestionar();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['gh', 'seleccion', 'vacante', idvacante], queryFn: () => gh.get<Vacante>(`/seleccion/vacantes/${idvacante}`) });
  const cands = useQuery({ queryKey: ['gh', 'seleccion', 'candidatos-all'], queryFn: () => gh.get<Candidato[]>('/seleccion/candidatos') });
  const [idcand, setIdcand] = useState('');
  const [postSel, setPostSel] = useState<number | null>(null);
  const v = q.data;

  const postular = useMutation({
    mutationFn: () => gh.post('/seleccion/postulaciones', { idvacante, idcandidato: Number(idcand) }),
    onSuccess: () => { setIdcand(''); qc.invalidateQueries({ queryKey: ['gh', 'seleccion'] }); onOk('Candidato postulado'); },
  });
  const cerrar = useMutation({
    mutationFn: (estado: 'CERRADA' | 'CANCELADA') => gh.patch(`/seleccion/vacantes/${idvacante}/cerrar`, { estado, motivo: estado === 'CANCELADA' ? 'Cancelada por Gestión Humana' : undefined }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'seleccion'] }); onOk('Vacante cerrada'); },
  });

  return (
    <Modal titulo={v ? `${v.codigo} — ${v.cargo}` : 'Vacante'} onClose={onClose} ancho={860}>
      {!v ? <p>Cargando…</p> : (
        <div style={{ display: 'grid', gap: 12 }}>
          {(postular.error || cerrar.error) && <Alerta msg={{ tipo: 'err', texto: errorMsg(postular.error || cerrar.error) }} />}
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: 13 }}>
            <div><b>Área:</b> {v.area} · <b>Plazas:</b> {v.contratados}/{v.plazas} · <b>Salario:</b> {v.salario ? money(v.salario) : '—'} · <Estado v={v.estado} /></div>
            {puede && v.estado === 'ABIERTA' && (
              <div style={{ display: 'flex', gap: 6 }}>
                <Btn small variant="secondary" onClick={() => cerrar.mutate('CERRADA')}>Cerrar vacante</Btn>
                <Btn small variant="danger" onClick={() => cerrar.mutate('CANCELADA')}>Cancelar</Btn>
              </div>
            )}
          </div>
          {puede && v.estado === 'ABIERTA' && (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', background: '#f8fafc', padding: 10, borderRadius: 8 }}>
              <div style={{ flex: 1 }}>
                <Select value={idcand} onChange={setIdcand} vacio="Seleccionar candidato para postular…"
                  opciones={(cands.data ?? []).map((c) => ({ value: c.idcandidato, label: `${c.nombre} (${c.documento})` }))} />
              </div>
              <Btn small icon="person_add" disabled={!idcand || postular.isPending} onClick={() => postular.mutate()}>Postular</Btn>
            </div>
          )}
          <Tabla filas={v.postulaciones ?? []} clave={(p: PostulacionFila) => p.idpostulacion} onFila={(p) => setPostSel(p.idpostulacion)} vacio="Sin postulados aún"
            columnas={[
              { label: 'Candidato', render: (p) => <><b>{p.candidato}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>{p.tipodocumento} {p.documento} · {p.correo ?? p.telefono ?? '—'}</div></> },
              { label: 'Etapa', render: (p) => <Estado v={p.etapa} /> },
              { label: 'Puntaje', align: 'right', render: (p) => p.puntaje ? <b>{p.puntaje}</b> : '—' },
              { label: 'Hoja de vida', render: (p) => <span onClick={(e) => e.stopPropagation()}><VerArchivo url={p.hojavidaurl} /></span> },
              { label: 'Postulado', render: (p) => fd(p.fechapostulacion) },
            ]} />
        </div>
      )}
      {postSel && <PostulacionModal idpostulacion={postSel} onClose={() => setPostSel(null)} onOk={onOk} />}
    </Modal>
  );
}

function PostulacionModal({ idpostulacion, onClose, onOk }: { idpostulacion: number; onClose: () => void; onOk: (t: string) => void }) {
  const nav = useNavigate();
  const puede = usePuedeGestionar();
  const qc = useQueryClient();
  const cat = useCatalogos();
  const q = useQuery({ queryKey: ['gh', 'seleccion', 'post', idpostulacion], queryFn: () => gh.get<PostulacionDetalle>(`/seleccion/postulaciones/${idpostulacion}`) });
  const p = q.data;
  const [etapa, setEtapa] = useState('');
  const [motivo, setMotivo] = useState('');
  const [actTipo, setActTipo] = useState('ENTREVISTA');
  const [puntaje, setPuntaje] = useState('');
  const [resp, setResp] = useState('');
  const [desc, setDesc] = useState('');
  const [fechaIng, setFechaIng] = useState('');
  const [avisos, setAvisos] = useState<string[]>([]);
  const [fuente, setFuente] = useState('RUNT');
  const [novedad, setNovedad] = useState(false);
  const [oferta, setOferta] = useState(false);
  const [rechazo, setRechazo] = useState('');

  const mover = useMutation({
    mutationFn: () => gh.patch<PostulacionDetalle>(`/seleccion/postulaciones/${idpostulacion}/etapa`, { etapa, motivodescarte: motivo || undefined }),
    onSuccess: (r) => { setEtapa(''); setMotivo(''); setAvisos(r.avisos ?? []); qc.invalidateQueries({ queryKey: ['gh', 'seleccion'] }); onOk('Etapa actualizada'); },
  });
  const addAct = useMutation({
    mutationFn: () => gh.post(`/seleccion/postulaciones/${idpostulacion}/actividades`, {
      tipo: actTipo, puntaje: puntaje ? Number(puntaje) : null, responsable: resp || undefined, descripcion: desc || undefined,
      ...(actTipo === 'VERIFICACION' ? { fuente, connovedad: novedad } : {}),
    }),
    onSuccess: () => { setPuntaje(''); setDesc(''); setNovedad(false); qc.invalidateQueries({ queryKey: ['gh', 'seleccion'] }); onOk('Actividad registrada'); },
  });
  const contratar = useMutation({
    mutationFn: () => gh.post<{ idempleado: number; idtramite: number; avisos: string[] }>(`/seleccion/postulaciones/${idpostulacion}/contratar`, { fechaingreso: fechaIng || undefined }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['gh', 'seleccion'] });
      qc.invalidateQueries({ queryKey: ['gh', 'tramites'] });
      onOk('Candidato contratado: se creó la hoja de vida y se abrió el trámite de ingreso');
      if (r.avisos?.length) setAvisos(r.avisos);
    },
  });

  const responder = useMutation({
    mutationFn: (respuesta: 'ACEPTADA' | 'RECHAZADA') => gh.patch(`/seleccion/postulaciones/${idpostulacion}/oferta/respuesta`, { respuesta, motivo: rechazo || undefined }),
    onSuccess: (_, r) => { setRechazo(''); qc.invalidateQueries({ queryKey: ['gh', 'seleccion'] }); onOk(r === 'ACEPTADA' ? 'Oferta aceptada: ya puede contratar' : 'Oferta rechazada: la postulación quedó descartada'); },
  });
  const conOferta = !!p && 'ofertasalario' in p;
  const verif = (p?.actividades ?? []).filter((a) => a.tipo === 'VERIFICACION');
  const puedeContratar = !!p && p.etapa === 'SELECCIONADO' && (!conOferta || p.ofertarespuesta === 'ACEPTADA');

  return (
    <Modal titulo={p ? `${p.candidato} — ${p.cargo}` : 'Postulación'} onClose={onClose} ancho={740}>
      {!p ? <p>Cargando…</p> : (
        <div style={{ display: 'grid', gap: 12 }}>
          {(mover.error || addAct.error || contratar.error || responder.error) && <Alerta msg={{ tipo: 'err', texto: errorMsg(mover.error || addAct.error || contratar.error || responder.error) }} />}
          <Avisos avisos={avisos} />
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', fontSize: 13 }}>
            <Estado v={p.etapa} />
            <span>Puntaje promedio: <b>{p.puntaje ?? '—'}</b></span>
            {p.idempleado && <Btn small variant="secondary" icon="badge" onClick={() => nav(`${ROUTES.GH_EMPLEADOS}/${p.idempleado}`)}>Ver hoja de vida</Btn>}
          </div>
          {p.esconduccion && (
            <div style={{ fontSize: 12.5, color: '#475569' }}>
              Cargo de conducción: antes de seleccionar se exige verificación en RUNT y SIMIT.{' '}
              {(['RUNT', 'SIMIT'] as const).map((s) => { const a = verif.find((x) => x.fuente === s); return <span key={s} style={{ marginRight: 8 }}>{s}: {a ? (a.connovedad ? <b style={{ color: '#b45309' }}>con novedad</b> : <b style={{ color: '#15803d' }}>sin novedad</b>) : <b style={{ color: '#b91c1c' }}>pendiente</b>}</span>; })}
            </div>
          )}
          {conOferta && p.ofertasalario && (
            <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 10, borderRadius: 8, fontSize: 13 }}>
              <b>Oferta:</b> {money(Number(p.ofertasalario))} · inicia {fd(p.ofertafechainicio)} · enviada {fd(p.ofertafecha)}
              {p.ofertacondiciones && <div style={{ fontSize: 12, color: '#475569' }}>{p.ofertacondiciones}</div>}
              <div style={{ marginTop: 6 }}>
                {p.ofertarespuesta ? <Badge tone={p.ofertarespuesta === 'ACEPTADA' ? 'green' : 'red'}>{p.ofertarespuesta.toLowerCase()} {fd(p.ofertafecharespuesta)}</Badge> : puede && p.etapa === 'SELECCIONADO' && (
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <Btn small variant="success" icon="check" disabled={responder.isPending} onClick={() => responder.mutate('ACEPTADA')}>Aceptó</Btn>
                    <Input placeholder="Motivo si la rechazó" value={rechazo} onChange={(e) => setRechazo(e.target.value)} />
                    <Btn small variant="secondary" disabled={!rechazo.trim() || responder.isPending} onClick={() => responder.mutate('RECHAZADA')}>Rechazó</Btn>
                  </div>
                )}
              </div>
            </div>
          )}

          {puede && p.etapa !== 'CONTRATADO' && (
            <div style={{ background: '#f8fafc', padding: 10, borderRadius: 8, display: 'grid', gap: 8 }}>
              <b style={{ fontSize: 12.5 }}>Cambiar etapa</b>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <div style={{ width: 200 }}>
                  <Select value={etapa} onChange={setEtapa} vacio="Nueva etapa…"
                    opciones={(cat.data?.etapasSeleccion ?? []).filter((e) => e !== 'CONTRATADO')} />
                </div>
                <div style={{ flex: 1 }}><Input placeholder={etapa === 'DESCARTADO' ? 'Motivo del descarte (obligatorio)' : 'Observación opcional'} value={motivo} onChange={(e) => setMotivo(e.target.value)} /></div>
                <Btn small disabled={!etapa || mover.isPending} onClick={() => mover.mutate()}>Mover</Btn>
              </div>
              {p.etapa === 'SELECCIONADO' && conOferta && !p.ofertasalario && (
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', paddingTop: 8, borderTop: '1px solid #e2e8f0' }}>
                  <span style={{ fontSize: 12.5, fontWeight: 700 }}>Siguiente paso: enviar la oferta con salario y fecha de inicio.</span>
                  <Btn small icon="send" onClick={() => setOferta(true)}>Hacer oferta</Btn>
                </div>
              )}
              {puedeContratar && (
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', paddingTop: 8, borderTop: '1px solid #e2e8f0' }}>
                  <span style={{ fontSize: 12.5, fontWeight: 700, color: '#15803d' }}>Contratar e iniciar ingreso:</span>
                  <Input type="date" value={fechaIng || p.ofertafechainicio || hoyCO()} onChange={(e) => setFechaIng(e.target.value)} style={{ width: 155 }} />
                  <Btn small variant="success" icon="how_to_reg" disabled={contratar.isPending} onClick={() => contratar.mutate()}>Contratar</Btn>
                </div>
              )}
            </div>
          )}

          {puede && (
            <div style={{ background: '#f8fafc', padding: 10, borderRadius: 8, display: 'grid', gap: 8 }}>
              <b style={{ fontSize: 12.5 }}>Registrar entrevista, prueba o nota</b>
              <Grid cols={3}>
                <Select value={actTipo} onChange={setActTipo} opciones={(cat.data?.tiposActividad ?? ['ENTREVISTA', 'PRUEBA', 'REFERENCIA', 'NOTA']).map((t) => ({ value: t, label: t === 'VERIFICACION' ? 'Verificación RUNT / SIMIT' : etiqueta(t) }))} />
                <Input type="number" min={0} max={100} placeholder="Puntaje (0-100)" value={puntaje} onChange={(e) => setPuntaje(e.target.value)} />
                <Input placeholder="Responsable" value={resp} onChange={(e) => setResp(e.target.value)} />
              </Grid>
              {actTipo === 'VERIFICACION' && (
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <div style={{ width: 140 }}><Select value={fuente} onChange={setFuente} opciones={['RUNT', 'SIMIT']} /></div>
                  <Check label="Se encontró novedad (multas, suspensión, licencia vencida…)" checked={novedad} onChange={setNovedad} />
                </div>
              )}
              <div style={{ display: 'flex', gap: 8 }}>
                <Input placeholder={novedad && actTipo === 'VERIFICACION' ? 'Describa la novedad (obligatorio)' : 'Descripción / observaciones'} value={desc} onChange={(e) => setDesc(e.target.value)} />
                <Btn small variant="secondary" icon="add" disabled={addAct.isPending || (actTipo === 'VERIFICACION' && novedad && !desc.trim())} onClick={() => addAct.mutate()}>Agregar</Btn>
              </div>
            </div>
          )}

          <Tabla filas={p.actividades} clave={(a) => a.idactividad} vacio="Sin actividades"
            columnas={[
              { label: 'Fecha', render: (a) => fh(a.fecha) },
              { label: 'Tipo', render: (a) => <><Badge tone="blue">{etiqueta(a.tipo)}</Badge>{a.fuente && <div style={{ fontSize: 11, color: a.connovedad ? '#b45309' : '#15803d' }}>{a.fuente} · {a.connovedad ? 'con novedad' : 'sin novedad'}</div>}</> },
              { label: 'Puntaje', align: 'right', render: (a) => a.puntaje ?? '—' },
              { label: 'Detalle', render: (a) => <>{a.etapa ? <b>{etiqueta(a.etapa)} · </b> : null}{a.descripcion ?? '—'}{a.responsable && <span style={{ color: '#64748b' }}> ({a.responsable})</span>}</> },
            ]} />
        </div>
      )}
      {oferta && p && <OfertaModal idpostulacion={idpostulacion} salario={p.salario} onClose={() => setOferta(false)} onOk={() => { setOferta(false); onOk('Oferta registrada'); }} />}
    </Modal>
  );
}

function OfertaModal({ idpostulacion, salario, onClose, onOk }: { idpostulacion: number; salario: string | null; onClose: () => void; onOk: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ salario: salario ? String(Number(salario)) : '', fechainicio: hoyCO(), condiciones: '' });
  const r = useMutation({
    mutationFn: () => gh.post(`/seleccion/postulaciones/${idpostulacion}/oferta`, { ...f, salario: Number(f.salario) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'seleccion'] }); onOk(); },
  });
  return (
    <Modal titulo="Oferta laboral" onClose={onClose} ancho={520}>
      {r.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(r.error) }} />}
      <Grid cols={2}>
        <Field label="Salario" required><Input type="number" min={1} value={f.salario} onChange={(e) => setF({ ...f, salario: e.target.value })} /></Field>
        <Field label="Fecha de inicio" required><Input type="date" min={hoyCO()} value={f.fechainicio} onChange={(e) => setF({ ...f, fechainicio: e.target.value })} /></Field>
      </Grid>
      <Field label="Condiciones (jornada, tipo de contrato, sede…)"><TextoLargo rows={3} value={f.condiciones} maxLength={2000} onChange={(e) => setF({ ...f, condiciones: e.target.value })} /></Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="send" disabled={!(Number(f.salario) > 0) || !f.fechainicio || r.isPending} onClick={() => r.mutate()}>Registrar oferta</Btn>
      </div>
    </Modal>
  );
}

// ── 2. Candidatos ────────────────────────────────────────────────────────
function TabCandidatos({ onOk }: { onOk: (t: string) => void }) {
  const puede = usePuedeGestionar();
  const [q, setQ] = useState('');
  const [modal, setModal] = useState<Candidato | 'nuevo' | null>(null);
  const lista = useQuery({ queryKey: ['gh', 'seleccion', 'candidatos', q], queryFn: () => gh.get<Candidato[]>('/seleccion/candidatos', { q: q.trim() || undefined }) });
  return (
    <Card>
      <CardHeader icon="people" title="Banco de candidatos">
        {puede && <Btn small icon="person_add" onClick={() => setModal('nuevo')}>Nuevo candidato</Btn>}
      </CardHeader>
      <div style={{ maxWidth: 340, marginBottom: 12 }}>
        <Input placeholder="Buscar por nombre, documento o correo…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <Tabla cargando={lista.isLoading} filas={lista.data ?? []} clave={(c) => c.idcandidato} vacio="Sin candidatos registrados"
        columnas={[
          { label: 'Candidato', render: (c) => <><b>{c.nombre}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>{c.tipodocumento} {c.documento}</div></> },
          { label: 'Contacto', render: (c) => <>{c.correo ?? '—'}<div style={{ fontSize: 11.5, color: '#64748b' }}>{c.telefono ?? ''}</div></> },
          { label: 'Fuente', render: (c) => c.fuente ? etiqueta(c.fuente) : '—' },
          { label: 'Postulaciones', align: 'right', render: (c) => c.postulaciones ?? 0 },
          { label: 'HV', render: (c) => <VerArchivo url={c.hojavidaurl} /> },
          { label: '', align: 'right', render: (c) => puede && <Btn small variant="ghost" icon="edit" onClick={() => setModal(c)} /> },
        ]} />
      {modal && <CandidatoModal inicial={modal === 'nuevo' ? null : modal} onClose={() => setModal(null)} onOk={(t) => { setModal(null); onOk(t); }} />}
    </Card>
  );
}

function CandidatoModal({ inicial, onClose, onOk }: { inicial: Candidato | null; onClose: () => void; onOk: (t: string) => void }) {
  const qc = useQueryClient();
  const cat = useCatalogos();
  const ciudades = useCiudades();
  const [f, setF] = useState({
    tipodocumento: inicial?.tipodocumento ?? 'CC', documento: inicial?.documento ?? '',
    primernombre: inicial?.primernombre ?? '', otrosnombres: inicial?.otrosnombres ?? '',
    primerapellido: inicial?.primerapellido ?? '', segundoapellido: inicial?.segundoapellido ?? '',
    correo: inicial?.correo ?? '', telefono: inicial?.telefono ?? '', idciudad: inicial?.idciudad ? String(inicial.idciudad) : '',
    fuente: inicial?.fuente ?? '', hojavidaurl: inicial?.hojavidaurl ?? (null as string | null), observacion: inicial?.observacion ?? '',
  });
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const mut = useMutation({
    mutationFn: () => {
      const body = { ...f, idciudad: f.idciudad ? Number(f.idciudad) : null, fuente: f.fuente || null };
      return inicial ? gh.put(`/seleccion/candidatos/${inicial.idcandidato}`, body) : gh.post('/seleccion/candidatos', body);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'seleccion'] }); onOk(inicial ? 'Candidato actualizado' : 'Candidato registrado'); },
  });
  return (
    <Modal titulo={inicial ? 'Editar candidato' : 'Nuevo candidato'} onClose={onClose} ancho={680}>
      {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
      <Grid cols={2}>
        <Field label="Tipo documento" required><Select value={f.tipodocumento} onChange={set('tipodocumento')} opciones={cat.data?.tiposDocumento ?? ['CC', 'CE', 'PPT']} /></Field>
        <Field label="Número documento" required><Input value={f.documento} onChange={(e) => set('documento')(e.target.value)} /></Field>
      </Grid>
      <Grid cols={2}>
        <Field label="Primer nombre" required><Input value={f.primernombre} onChange={(e) => set('primernombre')(e.target.value)} /></Field>
        <Field label="Otros nombres"><Input value={f.otrosnombres} onChange={(e) => set('otrosnombres')(e.target.value)} /></Field>
        <Field label="Primer apellido" required><Input value={f.primerapellido} onChange={(e) => set('primerapellido')(e.target.value)} /></Field>
        <Field label="Segundo apellido"><Input value={f.segundoapellido} onChange={(e) => set('segundoapellido')(e.target.value)} /></Field>
      </Grid>
      <Grid cols={3}>
        <Field label="Correo"><Input type="email" value={f.correo} onChange={(e) => set('correo')(e.target.value)} /></Field>
        <Field label="Teléfono"><Input value={f.telefono} onChange={(e) => set('telefono')(e.target.value)} /></Field>
        <Field label="Ciudad"><Select value={f.idciudad} onChange={set('idciudad')} vacio="Sin especificar" opciones={(ciudades.data ?? []).map((c) => ({ value: c.idciudad, label: c.nombre }))} /></Field>
      </Grid>
      <Grid cols={2}>
        <Field label="Fuente"><Select value={f.fuente} onChange={set('fuente')} vacio="Sin especificar" opciones={cat.data?.fuentesCandidato ?? []} /></Field>
        <Field label="Hoja de vida (PDF)"><SubirArchivo value={f.hojavidaurl} onChange={set('hojavidaurl')} etiquetaBtn="Subir HV" /></Field>
      </Grid>
      <Field label="Observaciones"><TextoLargo rows={2} value={f.observacion} onChange={(e) => set('observacion')(e.target.value)} /></Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn disabled={!f.documento || !f.primernombre || !f.primerapellido || mut.isPending} onClick={() => mut.mutate()}>Guardar</Btn>
      </div>
    </Modal>
  );
}

// ── 3. Indicadores de selección ──────────────────────────────────────────
function TabIndicadoresSel() {
  const anio = hoyCO().slice(0, 4);
  const [desde, setDesde] = useState(`${anio}-01-01`);
  const [hasta, setHasta] = useState(`${anio}-12-31`);
  const q = useQuery({ queryKey: ['gh', 'seleccion', 'indicadores', desde, hasta], queryFn: () => gh.get<any>('/seleccion/indicadores', { desde, hasta }) });
  const d = q.data;
  return (
    <Card>
      <CardHeader icon="monitoring" title="Indicadores de selección">
        <Input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} style={{ width: 150 }} />
        <Input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} style={{ width: 150 }} />
      </CardHeader>
      {d && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10, marginBottom: 14 }}>
          <StatCard icon="work" label="Vacantes abiertas" valor={d.vacantesAbiertas} detalle={`${d.plazasAbiertas} plazas`} />
          <StatCard icon="people" label="Postulaciones" valor={d.postulaciones} tone="#0D3B8E" />
          <StatCard icon="how_to_reg" label="Contratados" valor={d.contratados} tone="#15803d" />
          <StatCard icon="schedule" label="Tiempo promedio" valor={d.diasPromedioContratacion != null ? `${d.diasPromedioContratacion} días` : '—'} tone="#b45309" />
        </div>
      )}
      <Tabla cargando={q.isLoading} filas={d?.porFuente ?? []} clave={(r: any) => r.fuente} vacio="Sin postulaciones en el período"
        columnas={[
          { label: 'Fuente', render: (r: any) => etiqueta(r.fuente) },
          { label: 'Postulaciones', align: 'right', render: (r: any) => r.postulaciones },
          { label: 'Contratados', align: 'right', render: (r: any) => r.contratados },
        ]} />
    </Card>
  );
}
