import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Layout } from '../../components/layout/Layout';
import {
  gh,
  type AccidenteSst,
  type AlertaExamen,
  type DotacionReporte,
  type ElementoSst,
  type EntregaSst,
  type ExamenOcupacional,
  type IndicadoresSst,
} from '../../../infrastructure/services/gestionHumanaApi';
import {
  Alerta, Badge, BLUE, Btn, Card, CardHeader, Check, EmpleadoPicker, Encabezado, Estado, Field, Grid, Input, Modal,
  Select, StatCard, SubirArchivo, Tabla, Tabs, TextoLargo, VerArchivo, errorMsg, etiqueta, exportarExcel, fd, fh,
  hoyCO, money, useCatalogos, useMensaje, usePuedeGestionar, useTabUrl,
  IrA,
} from './ghUi';
import { ROUTES } from '../../../shared/constants';
import { TabEstandares0312, TabPeligros, TabPlanSst } from './SstPlaneacion';

type Tab = 'plan' | 'peligros' | 'examenes' | 'accidentes' | 'epp' | 'dotacion' | 'indicadores' | 'estandares';
const TABS: readonly Tab[] = ['plan', 'peligros', 'examenes', 'accidentes', 'epp', 'dotacion', 'indicadores', 'estandares'];

/** Datos de salud: solo Gestión Humana y el administrador. */
const RESERVADAS: readonly Tab[] = ['examenes', 'accidentes'];

export const SstPage = () => {
  const puede = usePuedeGestionar();
  const visibles = puede ? TABS : TABS.filter((t) => !RESERVADAS.includes(t));
  const [tab, setTab] = useTabUrl<Tab>(puede ? 'examenes' : 'plan', visibles);
  const m = useMensaje();
  return (
    <Layout>
      <Encabezado icono="health_and_safety" titulo="SG-SST" subtitulo="Plan anual, matriz de peligros, exámenes ocupacionales, accidentes, EPP, dotación, indicadores y estándares mínimos (Res. 0312/2019)">
        <IrA ruta={ROUTES.GH_SST_ACTOS} icono="report">Actos inseguros</IrA>
        <IrA ruta={ROUTES.GH_SST_EMERGENCIAS} icono="emergency">Emergencias</IrA>
        <IrA ruta={ROUTES.GH_SST_VIGILANCIA} icono="monitor_heart">Psicosocial y vigilancia</IrA>
      </Encabezado>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Tabs value={tab} onChange={setTab} tabs={([
        { id: 'plan', label: 'Plan anual', icon: 'event_note' },
        { id: 'peligros', label: 'Matriz de peligros', icon: 'report' },
        { id: 'examenes', label: 'Exámenes médicos', icon: 'medical_services' },
        { id: 'accidentes', label: 'Accidentes e incidentes', icon: 'personal_injury' },
        { id: 'epp', label: 'EPP y entregas', icon: 'engineering' },
        { id: 'dotacion', label: 'Dotación (CST)', icon: 'checkroom' },
        { id: 'indicadores', label: 'Indicadores Res. 0312', icon: 'monitoring' },
        { id: 'estandares', label: 'Estándares mínimos', icon: 'fact_check' },
      ] as { id: Tab; label: string; icon: string }[]).filter((t) => visibles.includes(t.id))} />
      {tab === 'plan' && <TabPlanSst onOk={m.ok} onErr={m.err} />}
      {tab === 'peligros' && <TabPeligros onOk={m.ok} onErr={m.err} />}
      {tab === 'estandares' && <TabEstandares0312 onOk={m.ok} onErr={m.err} />}
      {tab === 'examenes' && <TabExamenes onOk={m.ok} onErr={m.err} />}
      {tab === 'accidentes' && <TabAccidentes onOk={m.ok} onErr={m.err} />}
      {tab === 'epp' && <TabEpp onOk={m.ok} onErr={m.err} />}
      {tab === 'dotacion' && <TabDotacion />}
      {tab === 'indicadores' && <TabIndicadoresSst />}
    </Layout>
  );
};

// ── 1. Exámenes ocupacionales ────────────────────────────────────────────
function TabExamenes({ onOk, onErr }: { onOk: (t: string) => void; onErr: (e: unknown) => void }) {
  const puede = usePuedeGestionar();
  const qc = useQueryClient();
  const cat = useCatalogos();
  const [tipo, setTipo] = useState('');
  const [concepto, setConcepto] = useState('');
  const [modal, setModal] = useState<ExamenOcupacional | 'nuevo' | null>(null);

  const lista = useQuery({ queryKey: ['gh', 'sst', 'examenes', tipo, concepto], queryFn: () => gh.get<ExamenOcupacional[]>('/sst/examenes', { tipo, concepto }) });
  const alertas = useQuery({ queryKey: ['gh', 'sst', 'examenes-alertas'], queryFn: () => gh.get<AlertaExamen[]>('/sst/examenes/alertas') });
  const eliminar = useMutation({
    mutationFn: (id: number) => gh.del(`/sst/examenes/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'sst'] }); onOk('Examen eliminado'); },
    onError: onErr,
  });

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {!!alertas.data?.length && (
        <Card>
          <CardHeader icon="warning" title={`Alertas de exámenes ocupacionales (${alertas.data.length})`} />
          <Tabla filas={alertas.data} clave={(a) => `${a.idempleado}-${a.estado}`}
            columnas={[
              { label: 'Empleado', render: (a) => <>{a.empleado}<div style={{ fontSize: 11.5, color: '#64748b' }}>{a.cargo ?? '—'}</div></> },
              { label: 'Estado', render: (a) => <Estado v={a.estado} /> },
              { label: 'Detalle', render: (a) => a.detalle },
            ]} />
        </Card>
      )}
      <Card>
        <CardHeader icon="medical_services" title="Exámenes ocupacionales">
          {puede && <Btn small icon="add" onClick={() => setModal('nuevo')}>Registrar examen</Btn>}
        </CardHeader>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
          <div style={{ width: 190 }}><Select value={tipo} onChange={setTipo} vacio="Todos los tipos" opciones={cat.data?.tiposExamen ?? []} /></div>
          <div style={{ width: 200 }}><Select value={concepto} onChange={setConcepto} vacio="Todos los conceptos" opciones={cat.data?.conceptosExamen ?? []} /></div>
        </div>
        <Tabla cargando={lista.isLoading} filas={lista.data ?? []} clave={(x) => x.idexamen} vacio="Sin exámenes registrados"
          columnas={[
            { label: 'Empleado', render: (x) => <><b>{x.empleado}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>{x.documento} · {x.cargo ?? '—'}</div></> },
            { label: 'Tipo', render: (x) => etiqueta(x.tipo) },
            { label: 'Fecha', render: (x) => fd(x.fecha) },
            { label: 'Concepto', render: (x) => <Estado v={x.concepto} /> },
            { label: 'Próximo examen', render: (x) => fd(x.fechavencimiento) },
            { label: 'Entidad / Médico', render: (x) => <>{x.entidad ?? '—'}{x.medico && <div style={{ fontSize: 11.5, color: '#64748b' }}>{x.medico}</div>}</> },
            { label: 'Soporte', render: (x) => <VerArchivo url={x.soporteurl} /> },
            {
              label: '', align: 'right', render: (x) => puede && (
                <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                  <Btn small variant="ghost" icon="edit" title="Editar" onClick={() => setModal(x)} />
                  <Btn small variant="ghost" icon="delete" title="Eliminar" onClick={() => { if (confirm('¿Eliminar este examen?')) eliminar.mutate(x.idexamen); }} />
                </div>
              ),
            },
          ]} />
      </Card>
      {modal && <ExamenModal inicial={modal === 'nuevo' ? null : modal} onClose={() => setModal(null)} onOk={(t) => { setModal(null); onOk(t); }} />}
    </div>
  );
}

function ExamenModal({ inicial, onClose, onOk }: { inicial: ExamenOcupacional | null; onClose: () => void; onOk: (t: string) => void }) {
  const qc = useQueryClient();
  const cat = useCatalogos();
  const [emp, setEmp] = useState<{ idempleado: number; nombrecompleto: string } | null>(
    inicial ? { idempleado: inicial.idempleado, nombrecompleto: inicial.empleado } : null,
  );
  const [f, setF] = useState({
    tipo: inicial?.tipo ?? 'PERIODICO', fecha: inicial?.fecha ?? hoyCO(), concepto: inicial?.concepto ?? 'APTO',
    fechavencimiento: inicial?.fechavencimiento ?? '', entidad: inicial?.entidad ?? '', medico: inicial?.medico ?? '',
    restricciones: inicial?.restricciones ?? '', recomendaciones: inicial?.recomendaciones ?? '',
    observacion: inicial?.observacion ?? '', soporteurl: inicial?.soporteurl ?? (null as string | null),
    sinnocturno: !!inicial?.sinnocturno, sinconducir: !!inicial?.sinconducir,
    maxhorasdia: inicial?.maxhorasdia != null ? String(inicial.maxhorasdia) : '', restriccionhasta: inicial?.restriccionhasta?.slice(0, 10) ?? '',
  });
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const conRestriccion = f.concepto === 'APTO_RESTRICCIONES';
  const mut = useMutation({
    mutationFn: () => {
      const body = { ...f, idempleado: emp?.idempleado, fechavencimiento: f.fechavencimiento || null, maxhorasdia: f.maxhorasdia || null, restriccionhasta: f.restriccionhasta || null };
      return inicial ? gh.put(`/sst/examenes/${inicial.idexamen}`, body) : gh.post('/sst/examenes', body);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'sst'] }); onOk(inicial ? 'Examen actualizado' : 'Examen registrado'); },
  });
  return (
    <Modal titulo={inicial ? 'Editar examen ocupacional' : 'Registrar examen ocupacional'} onClose={onClose} ancho={680}>
      {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
      <Field label="Empleado" required><EmpleadoPicker value={emp} onChange={setEmp} /></Field>
      <Grid cols={3}>
        <Field label="Tipo" required><Select value={f.tipo} onChange={set('tipo')} opciones={cat.data?.tiposExamen ?? []} /></Field>
        <Field label="Fecha" required><Input type="date" value={f.fecha} onChange={(e) => set('fecha')(e.target.value)} /></Field>
        <Field label="Concepto" required><Select value={f.concepto} onChange={set('concepto')} opciones={cat.data?.conceptosExamen ?? []} /></Field>
      </Grid>
      <Grid cols={3}>
        <Field label="Próximo examen (vencimiento)"><Input type="date" value={f.fechavencimiento} disabled={f.tipo === 'EGRESO'} onChange={(e) => set('fechavencimiento')(e.target.value)} /></Field>
        <Field label="IPS / Entidad"><Input value={f.entidad} onChange={(e) => set('entidad')(e.target.value)} /></Field>
        <Field label="Médico ocupacional"><Input value={f.medico} onChange={(e) => set('medico')(e.target.value)} /></Field>
      </Grid>
      <Field label="Restricciones" required={conRestriccion}><TextoLargo rows={2} value={f.restricciones} onChange={(e) => set('restricciones')(e.target.value)} /></Field>
      {conRestriccion && (
        <>
          <Grid cols={2}>
            <Field label="Máximo de horas por día"><Input type="number" min={1} max={24} step={0.5} value={f.maxhorasdia} onChange={(e) => set('maxhorasdia')(e.target.value)} /></Field>
            <Field label="Restricción hasta"><Input type="date" min={f.fecha} value={f.restriccionhasta} onChange={(e) => set('restriccionhasta')(e.target.value)} /></Field>
          </Grid>
          <div style={{ display: 'flex', gap: 18, margin: '4px 0 8px' }}>
            <Check label="No puede trabajar de noche" checked={f.sinnocturno} onChange={set('sinnocturno')} />
            <Check label="No puede conducir" checked={f.sinconducir} onChange={set('sinconducir')} />
          </div>
          <p style={{ fontSize: 12, color: '#64748b', margin: '0 0 8px' }}>Turnos no deja programar lo que estas restricciones impiden mientras estén vigentes.</p>
        </>
      )}
      <Field label="Recomendaciones"><TextoLargo rows={2} value={f.recomendaciones} onChange={(e) => set('recomendaciones')(e.target.value)} /></Field>
      <Field label="Soporte (certificado de aptitud)"><SubirArchivo value={f.soporteurl} onChange={set('soporteurl')} idempleado={emp?.idempleado} /></Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn disabled={!emp || mut.isPending} onClick={() => mut.mutate()}>{mut.isPending ? 'Guardando…' : 'Guardar'}</Btn>
      </div>
    </Modal>
  );
}

// ── 2. Accidentes e incidentes de trabajo ────────────────────────────────
function TabAccidentes({ onOk }: { onOk: (t: string) => void; onErr: (e: unknown) => void }) {
  const puede = usePuedeGestionar();
  const cat = useCatalogos();
  const [estado, setEstado] = useState('');
  const [tipo, setTipo] = useState('');
  const [modal, setModal] = useState<AccidenteSst | 'nuevo' | null>(null);
  const [cerrar, setCerrar] = useState<AccidenteSst | null>(null);
  const lista = useQuery({ queryKey: ['gh', 'sst', 'accidentes', estado, tipo], queryFn: () => gh.get<AccidenteSst[]>('/sst/accidentes', { estado, tipo }) });

  return (
    <Card>
      <CardHeader icon="personal_injury" title="Accidentes e incidentes de trabajo">
        {puede && <Btn small icon="add" onClick={() => setModal('nuevo')}>Registrar evento</Btn>}
      </CardHeader>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
        <div style={{ width: 190 }}><Select value={estado} onChange={setEstado} vacio="Todos los estados" opciones={['EN_INVESTIGACION', 'CERRADO']} /></div>
        <div style={{ width: 200 }}><Select value={tipo} onChange={setTipo} vacio="Todos los tipos" opciones={cat.data?.tiposAccidente ?? []} /></div>
      </div>
      <Tabla cargando={lista.isLoading} filas={lista.data ?? []} clave={(a) => a.idaccidente} vacio="Sin eventos registrados"
        columnas={[
          { label: 'Número', render: (a) => <><b>{a.numero}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>{fh(a.fechahora)}</div></> },
          { label: 'Empleado', render: (a) => <>{a.empleado}<div style={{ fontSize: 11.5, color: '#64748b' }}>{a.lugar}</div></> },
          { label: 'Tipo / Gravedad', render: (a) => <>{etiqueta(a.tipo)} <Estado v={a.gravedad} /></> },
          { label: 'FURAT (ARL)', render: (a) => a.reportearl ? <Badge tone="green">Reportado {fd(a.fechareportearl)}</Badge> : a.limiteFurat ? <Badge tone={a.furatVencido ? 'red' : 'amber'}>Límite {fd(a.limiteFurat)}</Badge> : '—' },
          { label: 'Días inc.', align: 'right', render: (a) => a.diasincapacidad },
          { label: 'Estado', render: (a) => <><Estado v={a.estado} />{a.investigacionVencida && <div style={{ fontSize: 11, color: '#b91c1c', fontWeight: 700 }}>Plazo inv. vencido ({fd(a.limiteInvestigacion)})</div>}</> },
          {
            label: '', align: 'right', render: (a) => puede && a.estado === 'EN_INVESTIGACION' && (
              <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                <Btn small variant="ghost" icon="edit" title="Editar" onClick={() => setModal(a)} />
                <Btn small variant="secondary" icon="task_alt" onClick={() => setCerrar(a)}>Cerrar inv.</Btn>
              </div>
            ),
          },
        ]} />
      {modal && <AccidenteModal inicial={modal === 'nuevo' ? null : modal} onClose={() => setModal(null)} onOk={(t) => { setModal(null); onOk(t); }} />}
      {cerrar && <CerrarAccidenteModal acc={cerrar} onClose={() => setCerrar(null)} onOk={(t) => { setCerrar(null); onOk(t); }} />}
    </Card>
  );
}

function AccidenteModal({ inicial, onClose, onOk }: { inicial: AccidenteSst | null; onClose: () => void; onOk: (t: string) => void }) {
  const qc = useQueryClient();
  const cat = useCatalogos();
  const [emp, setEmp] = useState<{ idempleado: number; nombrecompleto: string } | null>(
    inicial ? { idempleado: inicial.idempleado, nombrecompleto: inicial.empleado } : null,
  );
  const [f, setF] = useState({
    tipo: inicial?.tipo ?? 'ACCIDENTE', fechahora: inicial?.fechahora?.slice(0, 16) ?? `${hoyCO()}T08:00`,
    lugar: inicial?.lugar ?? '', gravedad: inicial?.gravedad ?? 'LEVE', descripcion: inicial?.descripcion ?? '',
    parteafectada: inicial?.parteafectada ?? '', tipolesion: inicial?.tipolesion ?? '', agente: inicial?.agente ?? '',
    enlabor: inicial?.enlabor ?? true, reportearl: inicial?.reportearl ?? false, fechareportearl: inicial?.fechareportearl ?? '',
    numerofurat: inicial?.numerofurat ?? '', diasincapacidad: String(inicial?.diasincapacidad ?? 0),
    diascargados: String(inicial?.diascargados ?? 0), soporteurl: inicial?.soporteurl ?? (null as string | null),
  });
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const mut = useMutation({
    mutationFn: () => {
      const body = {
        ...f, idempleado: emp?.idempleado,
        fechareportearl: f.reportearl ? f.fechareportearl || null : null,
        diasincapacidad: Number(f.diasincapacidad) || 0, diascargados: Number(f.diascargados) || 0,
      };
      return inicial ? gh.put(`/sst/accidentes/${inicial.idaccidente}`, body) : gh.post('/sst/accidentes', body);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'sst'] }); onOk(inicial ? 'Evento actualizado' : 'Evento registrado'); },
  });
  return (
    <Modal titulo={inicial ? `Editar ${inicial.numero}` : 'Registrar accidente / incidente'} onClose={onClose} ancho={720}>
      {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
      <Field label="Empleado" required><EmpleadoPicker value={emp} onChange={setEmp} /></Field>
      <Grid cols={3}>
        <Field label="Tipo" required><Select value={f.tipo} onChange={set('tipo')} opciones={cat.data?.tiposAccidente ?? []} /></Field>
        <Field label="Fecha y hora" required><Input type="datetime-local" value={f.fechahora} onChange={(e) => set('fechahora')(e.target.value)} /></Field>
        <Field label="Gravedad" required><Select value={f.gravedad} onChange={set('gravedad')} opciones={cat.data?.gravedadesAccidente ?? []} /></Field>
      </Grid>
      <Field label="Lugar" required><Input value={f.lugar} onChange={(e) => set('lugar')(e.target.value)} /></Field>
      <Field label="Descripción de lo ocurrido" required><TextoLargo rows={3} value={f.descripcion} onChange={(e) => set('descripcion')(e.target.value)} /></Field>
      <Grid cols={3}>
        <Field label="Parte afectada"><Input value={f.parteafectada} onChange={(e) => set('parteafectada')(e.target.value)} /></Field>
        <Field label="Tipo de lesión"><Input value={f.tipolesion} onChange={(e) => set('tipolesion')(e.target.value)} /></Field>
        <Field label="Agente"><Input value={f.agente} onChange={(e) => set('agente')(e.target.value)} /></Field>
      </Grid>
      <Grid cols={4}>
        <Field label="Días incapacidad"><Input type="number" min={0} value={f.diasincapacidad} onChange={(e) => set('diasincapacidad')(e.target.value)} /></Field>
        <Field label="Días cargados"><Input type="number" min={0} value={f.diascargados} onChange={(e) => set('diascargados')(e.target.value)} /></Field>
        <Field label="N.º FURAT"><Input value={f.numerofurat} onChange={(e) => set('numerofurat')(e.target.value)} /></Field>
        <Field label="Fecha reporte ARL"><Input type="date" disabled={!f.reportearl} value={f.fechareportearl} onChange={(e) => set('fechareportearl')(e.target.value)} /></Field>
      </Grid>
      <div style={{ display: 'flex', gap: 16, margin: '8px 0' }}>
        <Check label="En ejercicio de su labor" checked={f.enlabor} onChange={set('enlabor')} />
        <Check label="Reportado a la ARL (FURAT)" checked={f.reportearl} onChange={set('reportearl')} />
      </div>
      <Field label="Soporte (FURAT / acta)"><SubirArchivo value={f.soporteurl} onChange={set('soporteurl')} idempleado={emp?.idempleado} /></Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn disabled={!emp || mut.isPending} onClick={() => mut.mutate()}>{mut.isPending ? 'Guardando…' : 'Guardar'}</Btn>
      </div>
    </Modal>
  );
}

function CerrarAccidenteModal({ acc, onClose, onOk }: { acc: AccidenteSst; onClose: () => void; onOk: (t: string) => void }) {
  const qc = useQueryClient();
  const [fechainvestigacion, setFi] = useState(hoyCO());
  const [causas, setCausas] = useState('');
  const [acciones, setAcciones] = useState('');
  const mut = useMutation({
    mutationFn: () => gh.patch(`/sst/accidentes/${acc.idaccidente}/cerrar`, { fechainvestigacion, causas, acciones }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'sst'] }); onOk(`Investigación de ${acc.numero} cerrada`); },
  });
  return (
    <Modal titulo={`Cerrar investigación — ${acc.numero}`} onClose={onClose} ancho={600}>
      {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
      <Field label="Fecha de investigación" required><Input type="date" value={fechainvestigacion} onChange={(e) => setFi(e.target.value)} /></Field>
      <Field label="Causas inmediatas y básicas (Res. 1401/2007)" required><TextoLargo rows={3} value={causas} onChange={(e) => setCausas(e.target.value)} /></Field>
      <Field label="Plan de acción y medidas correctivas" required><TextoLargo rows={3} value={acciones} onChange={(e) => setAcciones(e.target.value)} /></Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn disabled={!causas.trim() || !acciones.trim() || mut.isPending} onClick={() => mut.mutate()}>Cerrar investigación</Btn>
      </div>
    </Modal>
  );
}

// ── 3. EPP, catálogo y entregas ──────────────────────────────────────────
function TabEpp({ onOk, onErr }: { onOk: (t: string) => void; onErr: (e: unknown) => void }) {
  const puede = usePuedeGestionar();
  const qc = useQueryClient();
  const [categoria, setCategoria] = useState('');
  const [modalEntregar, setModalEntregar] = useState(false);
  const [modalElemento, setModalElemento] = useState<ElementoSst | 'nuevo' | null>(null);

  const entregas = useQuery({ queryKey: ['gh', 'sst', 'entregas', categoria], queryFn: () => gh.get<EntregaSst[]>('/sst/entregas', { categoria }) });
  const reposiciones = useQuery({ queryKey: ['gh', 'sst', 'reposiciones'], queryFn: () => gh.get<any[]>('/sst/reposiciones') });
  const elementos = useQuery({ queryKey: ['gh', 'sst', 'elementos'], queryFn: () => gh.get<ElementoSst[]>('/sst/elementos') });
  const devolver = useMutation({
    mutationFn: (id: number) => gh.patch(`/sst/entregas/${id}/devolver`, { fecha: hoyCO() }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'sst'] }); onOk('Devolución registrada'); },
    onError: onErr,
  });

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {!!reposiciones.data?.length && (
        <Card>
          <CardHeader icon="autorenew" title={`Reposiciones de EPP vencidas o próximas (${reposiciones.data.length})`} />
          <Tabla filas={reposiciones.data} clave={(r) => r.identrega}
            columnas={[
              { label: 'Empleado', render: (r) => r.empleado },
              { label: 'Elemento', render: (r) => r.elemento },
              { label: 'Entregado', render: (r) => fd(r.fecha) },
              { label: 'Reposición', render: (r) => <b style={{ color: '#b45309' }}>{fd(r.fechareposicion)}</b> },
            ]} />
        </Card>
      )}
      <Card>
        <CardHeader icon="engineering" title="Entregas de EPP y dotación">
          {puede && <Btn small icon="add" onClick={() => setModalEntregar(true)}>Registrar entrega</Btn>}
        </CardHeader>
        <div style={{ width: 190, marginBottom: 12 }}>
          <Select value={categoria} onChange={setCategoria} vacio="EPP y Dotación" opciones={['EPP', 'DOTACION']} />
        </div>
        <Tabla cargando={entregas.isLoading} filas={entregas.data ?? []} clave={(x) => x.identrega} vacio="Sin entregas registradas"
          columnas={[
            { label: 'Fecha', render: (x) => fd(x.fecha) },
            { label: 'Empleado', render: (x) => <><b>{x.empleado}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>{x.documento}</div></> },
            { label: 'Elemento', render: (x) => <>{x.elemento} <Badge tone={x.categoria === 'EPP' ? 'blue' : 'gray'}>{etiqueta(x.categoria)}</Badge></> },
            { label: 'Cant. / Talla', render: (x) => `${x.cantidad}${x.talla ? ` · Talla ${x.talla}` : ''}` },
            { label: 'Motivo', render: (x) => etiqueta(x.motivo) },
            { label: 'Reposición / Dev.', render: (x) => x.fechadevolucion ? `Devuelto ${fd(x.fechadevolucion)}` : x.fechareposicion ? `Rep. ${fd(x.fechareposicion)}` : '—' },
            { label: 'Acta', render: (x) => <VerArchivo url={x.soporteurl} /> },
            {
              label: '', align: 'right', render: (x) => puede && x.devolutivo && !x.fechadevolucion && (
                <Btn small variant="secondary" icon="assignment_return" onClick={() => devolver.mutate(x.identrega)}>Devolver</Btn>
              ),
            },
          ]} />
      </Card>
      <Card>
        <CardHeader icon="inventory_2" title="Catálogo de elementos (EPP y dotación)">
          {puede && <Btn small variant="secondary" icon="add" onClick={() => setModalElemento('nuevo')}>Nuevo elemento</Btn>}
        </CardHeader>
        <Tabla cargando={elementos.isLoading} filas={elementos.data ?? []} clave={(e) => e.idelemento}
          columnas={[
            { label: 'Nombre', render: (e) => <b>{e.nombre}</b> },
            { label: 'Categoría', render: (e) => etiqueta(e.categoria) },
            { label: 'Vida útil', render: (e) => e.vidautildias ? `${e.vidautildias} días` : '—' },
            { label: 'Devolutivo', render: (e) => e.devolutivo ? 'Sí' : 'No' },
            { label: 'Estado', render: (e) => <Badge tone={e.activo ? 'green' : 'gray'}>{e.activo ? 'Activo' : 'Inactivo'}</Badge> },
            { label: '', align: 'right', render: (e) => puede && <Btn small variant="ghost" icon="edit" onClick={() => setModalElemento(e)} /> },
          ]} />
      </Card>
      {modalEntregar && <EntregarModal elementos={(elementos.data ?? []).filter((e) => e.activo)} onClose={() => setModalEntregar(false)} onOk={(t) => { setModalEntregar(false); onOk(t); }} />}
      {modalElemento && <ElementoModal inicial={modalElemento === 'nuevo' ? null : modalElemento} onClose={() => setModalElemento(null)} onOk={(t) => { setModalElemento(null); onOk(t); }} />}
    </div>
  );
}

function ElementoModal({ inicial, onClose, onOk }: { inicial: ElementoSst | null; onClose: () => void; onOk: (t: string) => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    nombre: inicial?.nombre ?? '', categoria: inicial?.categoria ?? 'EPP', descripcion: inicial?.descripcion ?? '',
    vidautildias: inicial?.vidautildias ? String(inicial.vidautildias) : '', devolutivo: inicial?.devolutivo ?? false, activo: inicial?.activo ?? true,
  });
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const mut = useMutation({
    mutationFn: () => {
      const body = { ...f, vidautildias: f.vidautildias ? Number(f.vidautildias) : null };
      return inicial ? gh.put(`/sst/elementos/${inicial.idelemento}`, body) : gh.post('/sst/elementos', body);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'sst'] }); onOk(inicial ? 'Elemento actualizado' : 'Elemento creado'); },
  });
  return (
    <Modal titulo={inicial ? 'Editar elemento' : 'Nuevo elemento EPP / dotación'} onClose={onClose} ancho={540}>
      {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
      <Field label="Nombre" required><Input value={f.nombre} onChange={(e) => set('nombre')(e.target.value)} /></Field>
      <Grid cols={2}>
        <Field label="Categoría" required><Select value={f.categoria} onChange={(v) => set('categoria')(v as 'EPP' | 'DOTACION')} opciones={['EPP', 'DOTACION']} /></Field>
        <Field label="Vida útil (días)"><Input type="number" min={1} value={f.vidautildias} onChange={(e) => set('vidautildias')(e.target.value)} /></Field>
      </Grid>
      <Field label="Descripción"><Input value={f.descripcion} onChange={(e) => set('descripcion')(e.target.value)} /></Field>
      <div style={{ display: 'flex', gap: 16, margin: '8px 0' }}>
        <Check label="Elemento devolutivo (se exige al retiro)" checked={f.devolutivo} onChange={set('devolutivo')} />
        <Check label="Activo" checked={f.activo} onChange={set('activo')} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn disabled={!f.nombre.trim() || mut.isPending} onClick={() => mut.mutate()}>Guardar</Btn>
      </div>
    </Modal>
  );
}

function EntregarModal({ elementos, onClose, onOk }: { elementos: ElementoSst[]; onClose: () => void; onOk: (t: string) => void }) {
  const qc = useQueryClient();
  const cat = useCatalogos();
  const [emp, setEmp] = useState<{ idempleado: number; nombrecompleto: string } | null>(null);
  const [fecha, setFecha] = useState(hoyCO());
  const [observacion, setObs] = useState('');
  const [soporteurl, setSoporte] = useState<string | null>(null);
  const [items, setItems] = useState<{ idelemento: string; cantidad: string; talla: string; motivo: string }[]>([
    { idelemento: '', cantidad: '1', talla: '', motivo: 'NUEVO' },
  ]);
  const mut = useMutation({
    mutationFn: () => gh.post('/sst/entregas', {
      idempleado: emp?.idempleado, fecha, observacion, soporteurl,
      items: items.filter((i) => i.idelemento).map((i) => ({
        idelemento: Number(i.idelemento), cantidad: Number(i.cantidad) || 1, talla: i.talla || null, motivo: i.motivo,
      })),
    }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'sst'] }); onOk('Entrega registrada'); },
  });
  return (
    <Modal titulo="Registrar entrega de EPP / dotación" onClose={onClose} ancho={700}>
      {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
      <Grid cols={2}>
        <Field label="Empleado activo" required><EmpleadoPicker estado="ACTIVO" value={emp} onChange={setEmp} /></Field>
        <Field label="Fecha de entrega" required><Input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></Field>
      </Grid>
      <div style={{ margin: '10px 0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <b style={{ fontSize: 13 }}>Elementos entregados</b>
          <Btn small variant="secondary" icon="add" onClick={() => setItems([...items, { idelemento: '', cantidad: '1', talla: '', motivo: 'NUEVO' }])}>Agregar fila</Btn>
        </div>
        {items.map((it, idx) => (
          <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2fr 70px 90px 140px 32px', gap: 6, marginBottom: 6 }}>
            <Select value={it.idelemento} vacio="Elemento…" opciones={elementos.map((e) => ({ value: e.idelemento, label: `${e.nombre} (${etiqueta(e.categoria)})` }))}
              onChange={(v) => setItems(items.map((x, i) => i === idx ? { ...x, idelemento: v } : x))} />
            <Input type="number" min={1} value={it.cantidad} onChange={(e) => setItems(items.map((x, i) => i === idx ? { ...x, cantidad: e.target.value } : x))} />
            <Input placeholder="Talla" value={it.talla} onChange={(e) => setItems(items.map((x, i) => i === idx ? { ...x, talla: e.target.value } : x))} />
            <Select value={it.motivo} opciones={cat.data?.motivosEntrega ?? ['NUEVO', 'REPOSICION', 'DETERIORO', 'PERDIDA', 'DOTACION']}
              onChange={(v) => setItems(items.map((x, i) => i === idx ? { ...x, motivo: v } : x))} />
            <Btn small variant="ghost" icon="close" disabled={items.length === 1} onClick={() => setItems(items.filter((_, i) => i !== idx))} />
          </div>
        ))}
      </div>
      <Field label="Observación"><Input value={observacion} onChange={(e) => setObs(e.target.value)} /></Field>
      <Field label="Acta firmada"><SubirArchivo value={soporteurl} onChange={setSoporte} idempleado={emp?.idempleado} /></Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn disabled={!emp || !items.some((i) => i.idelemento) || mut.isPending} onClick={() => mut.mutate()}>Registrar entrega</Btn>
      </div>
    </Modal>
  );
}

// ── 4. Dotación (CST arts. 230 y 232) ────────────────────────────────────
function TabDotacion() {
  const [anio, setAnio] = useState(Number(hoyCO().slice(0, 4)));
  const q = useQuery({ queryKey: ['gh', 'sst', 'dotacion', anio], queryFn: () => gh.get<DotacionReporte>('/sst/dotacion', { anio }) });
  const d = q.data;
  return (
    <Card>
      <CardHeader icon="checkroom" title={`Control de dotación ${anio} (CST arts. 230 y 232)`}>
        <Input type="number" value={anio} onChange={(e) => setAnio(Number(e.target.value) || anio)} style={{ width: 95 }} />
      </CardHeader>
      {d?.aviso && <Alerta msg={{ tipo: 'err', texto: d.aviso }} />}
      {d && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 14 }}>
          {d.resumen.map((r) => (
            <StatCard key={r.fecha} icon="event" label={`Entrega ${fd(r.fecha)}`}
              valor={`${r.entregadas} / ${r.conDerecho}`}
              detalle={r.vencidas ? `${r.vencidas} vencida(s)` : 'Al día'} tone={r.vencidas ? '#b91c1c' : BLUE} />
          ))}
        </div>
      )}
      <Tabla cargando={q.isLoading} filas={d?.empleados ?? []} clave={(e) => e.idempleado} vacio="Sin empleados con derecho a dotación en este año"
        columnas={[
          { label: 'Empleado', render: (e) => <><b>{e.empleado}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>{e.cargo ?? '—'} · {e.area ?? '—'}</div></> },
          { label: 'Salario', align: 'right', render: (e) => money(e.salario) },
          { label: 'Ingreso', render: (e) => fd(e.fechaingreso) },
          ...(d?.fechas ?? []).map((f, i) => ({
            label: fd(f),
            render: (e: DotacionReporte['empleados'][number]) => <Estado v={e.periodos[i]?.estado} />,
          })),
        ]} />
    </Card>
  );
}

// ── 5. Indicadores mínimos SG-SST (Res. 0312/2019) ───────────────────────
function TabIndicadoresSst() {
  const [anio, setAnio] = useState(Number(hoyCO().slice(0, 4)));
  const q = useQuery({ queryKey: ['gh', 'sst', 'indicadores', anio], queryFn: () => gh.get<IndicadoresSst>('/sst/indicadores', { anio }) });
  const d = q.data;
  const exportar = () => d && exportarExcel(`indicadores-sst-${anio}`, [{
    nombre: 'Mensual',
    filas: d.meses.map((m) => ({
      Mes: m.mes, Trabajadores: m.trabajadores, Accidentes: m.accidentes, 'Días inc. AT': m.diasIncapacidadAt,
      'Frecuencia (%)': m.frecuencia ?? '', 'Severidad (%)': m.severidad ?? '', 'Ausentismo médico (%)': m.ausentismoMedico ?? '',
    })),
  }]);
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Card>
        <CardHeader icon="monitoring" title={`Indicadores mínimos SG-SST ${anio} (Res. 0312/2019, art. 30)`}>
          <Input type="number" value={anio} onChange={(e) => setAnio(Number(e.target.value) || anio)} style={{ width: 95 }} />
          {d && <Btn small variant="secondary" icon="download" onClick={exportar}>Excel</Btn>}
        </CardHeader>
        {d && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 10, marginBottom: 14 }}>
            <StatCard icon="personal_injury" label="Frecuencia AT" valor={d.anual.frecuencia != null ? `${d.anual.frecuencia} %` : '—'} detalle={`${d.anual.accidentes} AT · ${d.anual.incidentes} inc.`} />
            <StatCard icon="sick" label="Severidad AT" valor={d.anual.severidad != null ? `${d.anual.severidad} %` : '—'} tone="#b45309" />
            <StatCard icon="report" label="Proporción mortales" valor={d.anual.proporcionMortales != null ? `${d.anual.proporcionMortales} %` : '0 %'} detalle={`${d.anual.mortales} mortal(es)`} tone={d.anual.mortales ? '#b91c1c' : '#15803d'} />
            <StatCard icon="medical_information" label="Ausentismo médico" valor={d.anual.ausentismoMedico != null ? `${d.anual.ausentismoMedico} %` : '—'} tone="#0D3B8E" />
            <StatCard icon="coronavirus" label="Incidencia EL" valor={d.anual.incidenciaEnfermedad ?? '—'} detalle={`Prevalencia: ${d.anual.prevalenciaEnfermedad ?? '—'}`} tone="#64748b" />
          </div>
        )}
        <Tabla cargando={q.isLoading} filas={d?.meses ?? []} clave={(m) => m.mes}
          columnas={[
            { label: 'Mes', render: (m) => <b>{m.mes}</b> },
            { label: 'Trabajadores', align: 'right', render: (m) => m.trabajadores },
            { label: 'Accidentes', align: 'right', render: (m) => m.accidentes },
            { label: 'Días AT', align: 'right', render: (m) => m.diasIncapacidadAt },
            { label: 'Frecuencia', align: 'right', render: (m) => m.frecuencia != null ? `${m.frecuencia} %` : '—' },
            { label: 'Severidad', align: 'right', render: (m) => m.severidad != null ? `${m.severidad} %` : '—' },
            { label: 'Ausentismo méd.', align: 'right', render: (m) => m.ausentismoMedico != null ? `${m.ausentismoMedico} %` : '—' },
          ]} />
      </Card>
    </div>
  );
}
