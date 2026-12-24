import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Layout } from '../../components/layout/Layout';
import { gh } from '../../../infrastructure/services/gestionHumanaApi';
import {
  Alerta, Avisos, Badge, BLUE, Btn, Card, CardHeader, Check, EmpleadoPicker, Encabezado, Estado, Field, Grid, Input, Modal,
  Select, StatCard, SubirArchivo, Tabla, Tabs, TextoLargo, VerArchivo, errorMsg, escHtml, etiqueta, fd, hoyCO,
  imprimirDocumento, tablaHtml, useCatalogos, useMensaje, usePuedeGestionar, useTabUrl,
} from './ghUi';

/**
 * Comités: Convivencia Laboral (Res. 3461 de 2025) y COPASST / Vigía SST (Res. 2013 de 1986).
 * Las quejas de acoso laboral son confidenciales: solo las ve Gestión Humana / Administrador.
 */
type Tab = 'convivencia' | 'copasst' | 'vial' | 'brigada' | 'quejas' | 'pendientes';
const TABS: readonly Tab[] = ['convivencia', 'copasst', 'vial', 'brigada', 'quejas', 'pendientes'];

interface ComiteFila {
  idcomite: number; tipo: string; nombre: string; fechainicio: string; fechafin: string; estado: 'VIGENTE' | 'CERRADO';
  trabajadoresbase: number; integrantes: number; reuniones: number; ultimareunion: string | null;
}
interface Integrante {
  idintegrante: number; idempleado: number; empleado: string; documento: string; cargo: string | null; area: string | null;
  representa: string; calidad: string; cargocomite: string | null; origen: string; fechaingreso: string; fecharetiro: string | null; motivoretiro: string | null;
}
interface Reunion { idreunion: number; numero: number; tipo: string; fecha: string; lugar: string | null; quorum: boolean; temas: string; actaurl: string | null; compromisos: number }
interface Compromiso {
  idcompromiso: number; idreunion: number; numeroreunion: number; descripcion: string; responsable: string; fechalimite: string;
  estado: string; fechacierre: string | null; observacion: string | null; vencido: boolean;
}
interface Eleccion {
  ideleccion: number; fechaconvocatoria: string; fechavotacion: string; votantes: number; votosblanco: number; votosnulos: number; actaurl: string | null;
  resultados: { idempleado: number; nombre: string; votos: number; elegido: boolean; calidad: string | null }[];
}
interface Convocatoria {
  idconvocatoria: number; titulo: string; fechainicio: string; fechafin: string; estado: string; votos: number;
  candidatos: { id: number; nombre: string; cargo?: string | null }[];
  escrutinio: { totalVotos: number; fechaCierre: string; resultados: { id: number; nombre: string; votos: number }[] } | null;
}
interface ComiteDetalle extends Omit<ComiteFila, 'integrantes' | 'reuniones'> {
  convocatorias?: Convocatoria[];
  actaconformacionurl: string | null; reglamentourl: string | null; observacion: string | null; trabajadoresActivos: number;
  composicion: { requerida: { porParte: number; suplentes: boolean; vigia?: boolean; nota: string }; avisos: string[] };
  integrantes: Integrante[]; elecciones: Eleccion[]; reuniones: Reunion[]; compromisos: Compromiso[]; avisos?: string[];
}
interface Pendiente { tipo: string; texto: string; fecha: string; idcomite?: number; idqueja?: number }

export const ComitesPage = () => {
  const puede = usePuedeGestionar();
  const [tab, setTab] = useTabUrl<Tab>('convivencia', TABS);
  const m = useMensaje();
  return (
    <Layout>
      <Encabezado icono="groups" titulo="Comités" subtitulo="Convivencia Laboral (Res. 3461/2025) y COPASST o Vigía SST (Res. 2013/1986): integrantes, elecciones, actas, compromisos y quejas" />
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'convivencia', label: 'Convivencia laboral', icon: 'handshake' },
        { id: 'copasst', label: 'COPASST / Vigía SST', icon: 'health_and_safety' },
        { id: 'vial', label: 'Seguridad vial', icon: 'traffic' },
        { id: 'brigada', label: 'Brigada', icon: 'local_fire_department' },
        ...(puede ? [{ id: 'quejas' as const, label: 'Quejas de acoso laboral', icon: 'report' }, { id: 'pendientes' as const, label: 'Pendientes', icon: 'notifications_active' }] : []),
      ]} />
      {tab === 'convivencia' && <PanelComite familia={['CONVIVENCIA']} onOk={m.ok} />}
      {tab === 'copasst' && <PanelComite familia={['COPASST', 'VIGIA_SST']} onOk={m.ok} />}
      {tab === 'vial' && <PanelComite key="vial" familia={['SEGURIDAD_VIAL']} onOk={m.ok} />}
      {tab === 'brigada' && <PanelComite key="brigada" familia={['BRIGADA']} onOk={m.ok} />}
      {tab === 'quejas' && puede && <TabQuejas onOk={m.ok} />}
      {tab === 'pendientes' && puede && <TabPendientes />}
    </Layout>
  );
};

const VACIO: Record<string, [string, string]> = {
  CONVIVENCIA: ['Sin Comité de Convivencia vigente', 'Todo empleador debe conformar el Comité de Convivencia Laboral por períodos de 2 años (Res. 3461 de 2025).'],
  COPASST: ['Sin COPASST ni Vigía SST vigente', 'Con 10 o más trabajadores se conforma el COPASST; con menos, se designa un Vigía de SST. Período de 2 años (Res. 2013 de 1986).'],
  SEGURIDAD_VIAL: ['Sin comité de seguridad vial vigente', 'Lo designa la gerencia, con el líder del PESV, para dirigir y revisar el plan (Res. 40595 de 2022).'],
  BRIGADA: ['Sin brigada de emergencias vigente', 'Personal voluntario o designado en cada sede, con capacitación y simulacros.'],
};
/** Se designan, no se eligen por votación. */
const DESIGNADOS = ['VIGIA_SST', 'SEGURIDAD_VIAL', 'BRIGADA'];

// ── Período vigente e historial de una familia de comités ───────────────
function PanelComite({ familia, onOk }: { familia: string[]; onOk: (t: string) => void }) {
  const puede = usePuedeGestionar();
  const lista = useQuery({ queryKey: ['gh', 'comites', 'lista'], queryFn: () => gh.get<ComiteFila[]>('/comites') });
  const propios = (lista.data ?? []).filter((c) => familia.includes(c.tipo));
  const vigente = propios.find((c) => c.estado === 'VIGENTE');
  const [verId, setVerId] = useState<number | null>(null);
  const [nuevo, setNuevo] = useState(false);
  const id = verId ?? vigente?.idcomite ?? null;
  const [tituloVacio, textoVacio] = VACIO[familia[0]];

  return (
    <>
      {lista.isLoading ? <Card><p>Cargando…</p></Card> : !id ? (
        <Card>
          <CardHeader icon="group_add" title={tituloVacio}>
            {puede && <Btn small icon="add" onClick={() => setNuevo(true)}>Conformar período</Btn>}
          </CardHeader>
          <p style={{ fontSize: 13, color: '#475569', margin: 0 }}>
            {textoVacio}
          </p>
        </Card>
      ) : <ComiteDetalleView idcomite={id} onOk={onOk} />}
      {propios.length > 0 && (
        <Card>
          <CardHeader icon="history" title="Períodos">
            {puede && !vigente && id && <Btn small icon="add" onClick={() => setNuevo(true)}>Conformar nuevo período</Btn>}
          </CardHeader>
          <Tabla filas={propios} clave={(c) => c.idcomite} onFila={(c) => setVerId(c.idcomite)}
            columnas={[
              { label: 'Comité', render: (c) => <b style={{ color: c.idcomite === id ? BLUE : undefined }}>{c.nombre}</b> },
              { label: 'Tipo', render: (c) => etiqueta(c.tipo) },
              { label: 'Período', render: (c) => `${fd(c.fechainicio)} — ${fd(c.fechafin)}` },
              { label: 'Integrantes', align: 'right', render: (c) => c.integrantes },
              { label: 'Reuniones', align: 'right', render: (c) => c.reuniones },
              { label: 'Última reunión', render: (c) => fd(c.ultimareunion) },
              { label: 'Estado', render: (c) => <Estado v={c.estado} /> },
            ]} />
        </Card>
      )}
      {nuevo && <ComiteModal familia={familia} onClose={() => setNuevo(false)} onOk={(c) => { setNuevo(false); setVerId(c.idcomite); onOk('Comité conformado'); }} />}
    </>
  );
}

function ComiteModal({ familia, comite, onClose, onOk }: { familia: string[]; comite?: ComiteDetalle; onClose: () => void; onOk: (c: ComiteDetalle) => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    tipo: comite?.tipo ?? familia[0], nombre: comite?.nombre ?? '', fechainicio: comite?.fechainicio ?? hoyCO(), fechafin: comite?.fechafin ?? '',
    actaconformacionurl: comite?.actaconformacionurl ?? null as string | null, reglamentourl: comite?.reglamentourl ?? null as string | null, observacion: comite?.observacion ?? '',
  });
  const set = (k: keyof typeof f) => (v: string | null) => setF((p) => ({ ...p, [k]: v }));
  const mut = useMutation({
    mutationFn: () => {
      const body = { ...f, nombre: f.nombre || undefined, fechafin: f.fechafin || undefined };
      return comite ? gh.put<ComiteDetalle>(`/comites/${comite.idcomite}`, body) : gh.post<ComiteDetalle>('/comites', body);
    },
    onSuccess: (c) => { qc.invalidateQueries({ queryKey: ['gh', 'comites'] }); onOk(c); },
  });
  return (
    <Modal titulo={comite ? 'Editar período del comité' : 'Conformar período del comité'} onClose={onClose} ancho={640}>
      {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
      <Grid cols={2}>
        {familia.length > 1 && !comite
          ? <Field label="Tipo" required><Select value={f.tipo} onChange={(v) => set('tipo')(v)} opciones={familia} /></Field>
          : <Field label="Tipo"><Input value={etiqueta(f.tipo)} disabled /></Field>}
        <Field label="Nombre"><Input value={f.nombre} placeholder="Por defecto según el tipo" onChange={(e) => set('nombre')(e.target.value)} /></Field>
        <Field label="Inicio del período" required><Input type="date" value={f.fechainicio} onChange={(e) => set('fechainicio')(e.target.value)} /></Field>
        <Field label="Fin del período"><Input type="date" value={f.fechafin} onChange={(e) => set('fechafin')(e.target.value)} placeholder="2 años" /></Field>
        <Field label="Acta de conformación"><SubirArchivo value={f.actaconformacionurl} onChange={set('actaconformacionurl')} /></Field>
        <Field label="Reglamento interno"><SubirArchivo value={f.reglamentourl} onChange={set('reglamentourl')} /></Field>
      </Grid>
      <p style={{ fontSize: 12, color: '#64748b' }}>Si no indica la fecha final, el período dura 2 años.</p>
      <Field label="Observación"><TextoLargo rows={2} value={f.observacion} onChange={(e) => set('observacion')(e.target.value)} /></Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cerrar</Btn>
        <Btn disabled={!f.fechainicio || mut.isPending} onClick={() => mut.mutate()}>Guardar</Btn>
      </div>
    </Modal>
  );
}

function ComiteDetalleView({ idcomite, onOk }: { idcomite: number; onOk: (t: string) => void }) {
  const puede = usePuedeGestionar();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['gh', 'comites', idcomite], queryFn: () => gh.get<ComiteDetalle>(`/comites/${idcomite}`) });
  const c = q.data;
  const [modal, setModal] = useState<null | 'editar' | 'integrante' | 'eleccion' | 'reunion' | 'informe' | 'votacion'>(null);
  const [verReunion, setVerReunion] = useState<number | null>(null);
  const [retirar, setRetirar] = useState<Integrante | null>(null);
  const [avisos, setAvisos] = useState<string[]>([]);
  const refrescar = () => qc.invalidateQueries({ queryKey: ['gh', 'comites'] });
  const cerrar = useMutation({ mutationFn: () => gh.patch(`/comites/${idcomite}/cerrar`), onSuccess: () => { refrescar(); onOk('Período cerrado'); } });
  const cargo = useMutation({
    mutationFn: ({ id, cargocomite }: { id: number; cargocomite: string | null }) => gh.patch(`/comites/integrantes/${id}`, { cargocomite }),
    onSuccess: () => { refrescar(); onOk('Integrante actualizado'); },
  });
  const compromiso = useMutation({
    mutationFn: ({ id, estado }: { id: number; estado: string }) => gh.patch(`/comites/compromisos/${id}`, { estado }),
    onSuccess: () => { refrescar(); onOk('Compromiso actualizado'); },
  });
  const cerrarVoto = useMutation({
    mutationFn: (id: number) => gh.patch(`/comites/convocatorias/${id}/cerrar`),
    onSuccess: () => { refrescar(); onOk('Votación cerrada: revise el escrutinio y registre la elección con el acta'); },
  });
  if (!c) return <Card><p>{q.error ? errorMsg(q.error) : 'Cargando…'}</p></Card>;
  const vigente = c.estado === 'VIGENTE';
  const editable = puede && vigente;
  const activos = c.integrantes.filter((i) => !i.fecharetiro);
  const err = cerrar.error || cargo.error || compromiso.error || cerrarVoto.error;

  return (
    <>
      {err && <Alerta msg={{ tipo: 'err', texto: errorMsg(err) }} />}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, marginBottom: 12 }}>
        <StatCard icon="date_range" label="Período" valor={<span style={{ fontSize: 15 }}>{fd(c.fechainicio)} — {fd(c.fechafin)}</span>} detalle={<Estado v={c.estado} />} />
        <StatCard icon="groups" label="Integrantes activos" valor={activos.length} detalle={c.composicion.requerida.nota} />
        <StatCard icon="event" label="Reuniones" valor={c.reuniones.length} detalle={`Última: ${fd(c.reuniones[0]?.fecha)}`} />
        <StatCard icon="task" label="Compromisos pendientes" valor={c.compromisos.filter((k) => k.estado === 'PENDIENTE').length}
          tone={c.compromisos.some((k) => k.vencido) ? '#b91c1c' : BLUE} detalle={`${c.compromisos.filter((k) => k.vencido).length} vencidos`} />
      </div>
      <Avisos avisos={[...(vigente ? c.composicion.avisos : []), ...avisos]} />
      <Card>
        <CardHeader icon="badge" title={`${c.nombre} — integrantes`}>
          <VerArchivo url={c.actaconformacionurl} texto="Acta de conformación" />
          <VerArchivo url={c.reglamentourl} texto="Reglamento" />
          <Btn small variant="ghost" icon="summarize" onClick={() => setModal('informe')}>Informe</Btn>
          {editable && <>
            <Btn small variant="ghost" icon="edit" onClick={() => setModal('editar')}>Editar</Btn>
            {!DESIGNADOS.includes(c.tipo) && <Btn small variant="secondary" icon="how_to_vote" onClick={() => setModal('eleccion')}>Registrar elección</Btn>}
            <Btn small icon="person_add" onClick={() => setModal('integrante')}>Integrante</Btn>
            <Btn small variant="danger" icon="lock" disabled={cerrar.isPending}
              onClick={() => { if (window.confirm('¿Cerrar el período? Después podrá conformar el siguiente.')) cerrar.mutate(); }}>Cerrar período</Btn>
          </>}
        </CardHeader>
        <Tabla filas={c.integrantes} clave={(i) => i.idintegrante} vacio="Sin integrantes registrados"
          columnas={[
            { label: 'Integrante', render: (i) => <><b style={{ color: i.fecharetiro ? '#94a3b8' : undefined }}>{i.empleado}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>{i.documento} · {i.cargo ?? '—'}</div></> },
            { label: 'Representa', render: (i) => (i.representa === 'EMPLEADOR' ? 'Empleador' : 'Trabajadores') },
            { label: 'Calidad', render: (i) => <Badge tone={i.calidad === 'PRINCIPAL' ? 'blue' : 'gray'}>{etiqueta(i.calidad)}</Badge> },
            {
              label: 'Cargo en el comité', render: (i) => editable && !i.fecharetiro
                ? <Select value={i.cargocomite ?? ''} vacio="—" opciones={['PRESIDENTE', 'SECRETARIO']} onChange={(v) => cargo.mutate({ id: i.idintegrante, cargocomite: v || null })} />
                : (i.cargocomite ? etiqueta(i.cargocomite) : '—'),
            },
            { label: 'Origen', render: (i) => (i.origen === 'ELECCION' ? 'Elección' : 'Designación') },
            { label: 'Desde', render: (i) => fd(i.fechaingreso) },
            { label: 'Retiro', render: (i) => (i.fecharetiro ? <span title={i.motivoretiro ?? ''}>{fd(i.fecharetiro)}</span> : '—') },
            { label: '', render: (i) => editable && !i.fecharetiro ? <Btn small variant="ghost" icon="person_remove" title="Retirar" onClick={() => setRetirar(i)} /> : null },
          ]} />
      </Card>

      {c.tipo !== 'VIGIA_SST' && (
        <Card>
          <CardHeader icon="event_note" title="Reuniones y actas">
            {editable && <Btn small icon="add" onClick={() => setModal('reunion')}>Registrar acta</Btn>}
          </CardHeader>
          <Tabla filas={c.reuniones} clave={(r) => r.idreunion} onFila={(r) => setVerReunion(r.idreunion)} vacio="Sin reuniones. El comité debe reunirse al menos una vez al mes."
            columnas={[
              { label: 'Acta', render: (r) => <b>N.° {r.numero}</b> },
              { label: 'Fecha', render: (r) => fd(r.fecha) },
              { label: 'Tipo', render: (r) => etiqueta(r.tipo) },
              { label: 'Temas', render: (r) => <span style={{ fontSize: 12 }}>{r.temas.length > 90 ? `${r.temas.slice(0, 90)}…` : r.temas}</span> },
              { label: 'Quórum', render: (r) => (r.quorum ? <Badge tone="green">Sí</Badge> : <Badge tone="red">No</Badge>) },
              { label: 'Compromisos', align: 'right', render: (r) => r.compromisos },
              { label: 'Soporte', render: (r) => <span onClick={(x) => x.stopPropagation()}><VerArchivo url={r.actaurl} /></span> },
            ]} />
        </Card>
      )}

      {c.compromisos.length > 0 && (
        <Card>
          <CardHeader icon="task" title="Compromisos" />
          <Tabla filas={c.compromisos} clave={(k) => k.idcompromiso}
            columnas={[
              { label: 'Acta', render: (k) => `N.° ${k.numeroreunion}` },
              { label: 'Compromiso', render: (k) => k.descripcion },
              { label: 'Responsable', render: (k) => k.responsable },
              { label: 'Límite', render: (k) => <span style={{ color: k.vencido ? '#b91c1c' : undefined, fontWeight: k.vencido ? 700 : undefined }}>{fd(k.fechalimite)}</span> },
              {
                label: 'Estado', render: (k) => editable
                  ? <Select value={k.estado} opciones={['PENDIENTE', 'CUMPLIDO', 'INCUMPLIDO', 'CANCELADO']} onChange={(v) => compromiso.mutate({ id: k.idcompromiso, estado: v })} />
                  : <Estado v={k.estado} />,
              },
            ]} />
        </Card>
      )}

      {!DESIGNADOS.includes(c.tipo) && (editable || !!c.convocatorias?.length) && (
        <Card>
          <CardHeader icon="ballot" title="Votación electrónica secreta">
            {editable && <Btn small variant="secondary" icon="add" onClick={() => setModal('votacion')}>Abrir votación</Btn>}
          </CardHeader>
          <Tabla filas={c.convocatorias ?? []} clave={(v) => v.idconvocatoria} vacio="Sin votaciones electrónicas. Los trabajadores votan desde Mi Gestión Humana."
            columnas={[
              { label: 'Votación', render: (v) => <b>{v.titulo}</b> },
              { label: 'Período', render: (v) => `${fd(v.fechainicio)} — ${fd(v.fechafin)}` },
              { label: 'Votos', align: 'right', render: (v) => v.votos },
              {
                label: 'Resultado', render: (v) => (v.escrutinio
                  ? <span style={{ fontSize: 12 }}>{v.escrutinio.resultados.map((r) => `${r.nombre}: ${r.votos}`).join(' · ')}</span>
                  : <span style={{ fontSize: 12, color: '#64748b' }}>{v.candidatos.length} candidatos · reservado hasta el cierre</span>),
              },
              {
                label: 'Estado', render: (v) => (v.estado === 'CERRADA' ? <Estado v="CERRADA" /> : editable
                  ? <Btn small variant="secondary" icon="lock" disabled={cerrarVoto.isPending}
                      onClick={() => { if (window.confirm('¿Cerrar la votación y hacer el escrutinio? Nadie más podrá votar.')) cerrarVoto.mutate(v.idconvocatoria); }}>Cerrar votación</Btn>
                  : <Estado v={v.estado} />),
              },
            ]} />
        </Card>
      )}

      {c.elecciones.length > 0 && (
        <Card>
          <CardHeader icon="how_to_vote" title="Elecciones de los representantes de los trabajadores" />
          <Tabla filas={c.elecciones} clave={(e) => e.ideleccion}
            columnas={[
              { label: 'Votación', render: (e) => fd(e.fechavotacion) },
              { label: 'Convocatoria', render: (e) => fd(e.fechaconvocatoria) },
              { label: 'Votantes', align: 'right', render: (e) => e.votantes },
              { label: 'Resultados', render: (e) => <span style={{ fontSize: 12 }}>{e.resultados.map((r) => `${r.nombre}: ${r.votos}${r.elegido ? ` (${etiqueta(r.calidad)})` : ''}`).join(' · ')}</span> },
              { label: 'Blanco / nulos', render: (e) => `${e.votosblanco} / ${e.votosnulos}` },
              { label: 'Acta', render: (e) => <VerArchivo url={e.actaurl} /> },
            ]} />
        </Card>
      )}

      {modal === 'editar' && <ComiteModal familia={[c.tipo]} comite={c} onClose={() => setModal(null)} onOk={() => { setModal(null); onOk('Comité actualizado'); }} />}
      {modal === 'integrante' && <IntegranteModal comite={c} onClose={() => setModal(null)} onOk={() => { setModal(null); onOk('Integrante agregado'); }} />}
      {modal === 'eleccion' && <EleccionModal comite={c} onClose={() => setModal(null)} onOk={(a) => { setModal(null); setAvisos(a); onOk('Elección registrada'); }} />}
      {modal === 'reunion' && <ReunionModal comite={c} onClose={() => setModal(null)} onOk={(a) => { setModal(null); setAvisos(a); onOk('Acta registrada'); }} />}
      {modal === 'informe' && <InformeModal comite={c} onClose={() => setModal(null)} />}
      {modal === 'votacion' && <VotacionModal idcomite={c.idcomite} onClose={() => setModal(null)} onOk={() => { setModal(null); refrescar(); onOk('Votación abierta: los trabajadores ya pueden votar desde su perfil'); }} />}
      {verReunion && <ReunionDetalleModal idreunion={verReunion} onClose={() => setVerReunion(null)} />}
      {retirar && <RetirarModal integrante={retirar} onClose={() => setRetirar(null)} onOk={(a) => { setRetirar(null); setAvisos(a); onOk('Integrante retirado'); }} />}
    </>
  );
}

function IntegranteModal({ comite, onClose, onOk }: { comite: ComiteDetalle; onClose: () => void; onOk: () => void }) {
  const qc = useQueryClient();
  const vigia = comite.tipo === 'VIGIA_SST';
  const [emp, setEmp] = useState<{ idempleado: number; nombrecompleto: string } | null>(null);
  const [f, setF] = useState({ representa: 'EMPLEADOR', calidad: 'PRINCIPAL', cargocomite: '', fechaingreso: hoyCO() });
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const mut = useMutation({
    mutationFn: () => gh.post(`/comites/${comite.idcomite}/integrantes`, { ...f, idempleado: emp?.idempleado, cargocomite: f.cargocomite || null }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'comites'] }); onOk(); },
  });
  return (
    <Modal titulo={vigia ? 'Designar Vigía de SST' : 'Agregar integrante'} onClose={onClose} ancho={620}>
      {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
      <Field label="Empleado" required><EmpleadoPicker value={emp} onChange={setEmp} estado="ACTIVO" /></Field>
      <Grid cols={2}>
        <Field label="Representa"><Select value={vigia ? 'EMPLEADOR' : f.representa} disabled={vigia} onChange={set('representa')} opciones={[{ value: 'EMPLEADOR', label: 'Empleador' }, { value: 'TRABAJADORES', label: 'Trabajadores' }]} /></Field>
        <Field label="Calidad"><Select value={f.calidad} onChange={set('calidad')} opciones={['PRINCIPAL', 'SUPLENTE']} /></Field>
        <Field label="Cargo en el comité"><Select value={f.cargocomite} onChange={set('cargocomite')} vacio="Ninguno" opciones={['PRESIDENTE', 'SECRETARIO']} /></Field>
        <Field label="Desde"><Input type="date" value={f.fechaingreso} onChange={(e) => set('fechaingreso')(e.target.value)} /></Field>
      </Grid>
      {f.representa === 'TRABAJADORES' && !DESIGNADOS.includes(comite.tipo) && <p style={{ fontSize: 12, color: '#64748b' }}>Los representantes de los trabajadores se eligen por votación: use “Registrar elección” para que queden con su acta.</p>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cerrar</Btn>
        <Btn disabled={!emp || mut.isPending} onClick={() => mut.mutate()}>Agregar</Btn>
      </div>
    </Modal>
  );
}

function RetirarModal({ integrante, onClose, onOk }: { integrante: Integrante; onClose: () => void; onOk: (avisos: string[]) => void }) {
  const qc = useQueryClient();
  const [fecharetiro, setFecha] = useState(hoyCO());
  const [motivoretiro, setMotivo] = useState('');
  const [promoverSuplente, setPromover] = useState(true);
  const mut = useMutation({
    mutationFn: () => gh.patch<ComiteDetalle>(`/comites/integrantes/${integrante.idintegrante}/retirar`, { fecharetiro, motivoretiro, promoverSuplente }),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ['gh', 'comites'] }); onOk(r.avisos ?? []); },
  });
  return (
    <Modal titulo={`Retirar a ${integrante.empleado}`} onClose={onClose} ancho={520}>
      {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
      <Grid cols={2}>
        <Field label="Fecha de retiro" required><Input type="date" value={fecharetiro} onChange={(e) => setFecha(e.target.value)} /></Field>
      </Grid>
      <Field label="Motivo" required><Input value={motivoretiro} onChange={(e) => setMotivo(e.target.value)} placeholder="Renuncia al comité, retiro de la empresa…" /></Field>
      {integrante.calidad === 'PRINCIPAL' && <Check label="El suplente de la misma parte asume como principal" checked={promoverSuplente} onChange={setPromover} />}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cerrar</Btn>
        <Btn variant="danger" disabled={!motivoretiro.trim() || mut.isPending} onClick={() => mut.mutate()}>Retirar</Btn>
      </div>
    </Modal>
  );
}

function EleccionModal({ comite, onClose, onOk }: { comite: ComiteDetalle; onClose: () => void; onOk: (avisos: string[]) => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ fechaconvocatoria: '', fechavotacion: hoyCO(), votosblanco: 0, votosnulos: 0, actaurl: null as string | null, registrarElegidos: true });
  const [candidatos, setCandidatos] = useState<{ idempleado: number; nombrecompleto: string; votos: number }[]>([]);
  const [picker, setPicker] = useState<{ idempleado: number; nombrecompleto: string } | null>(null);
  const req = comite.composicion.requerida;
  const mut = useMutation({
    mutationFn: () => gh.post<ComiteDetalle>(`/comites/${comite.idcomite}/elecciones`, { ...f, candidatos: candidatos.map((k) => ({ idempleado: k.idempleado, votos: k.votos })) }),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ['gh', 'comites'] }); onOk(r.avisos ?? []); },
  });
  return (
    <Modal titulo="Registrar elección de representantes de los trabajadores" onClose={onClose} ancho={720}>
      {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
      <p style={{ fontSize: 12.5, color: '#475569', marginTop: 0 }}>
        Se eligen {req.porParte} principal(es){req.suplentes ? ` y ${req.porParte} suplente(s)` : ''} en orden de votos. {req.nota}
      </p>
      <Grid cols={4}>
        <Field label="Convocatoria" required><Input type="date" value={f.fechaconvocatoria} onChange={(e) => setF({ ...f, fechaconvocatoria: e.target.value })} /></Field>
        <Field label="Votación" required><Input type="date" value={f.fechavotacion} onChange={(e) => setF({ ...f, fechavotacion: e.target.value })} /></Field>
        <Field label="Votos en blanco"><Input type="number" min={0} value={f.votosblanco} onChange={(e) => setF({ ...f, votosblanco: Number(e.target.value) })} /></Field>
        <Field label="Votos nulos"><Input type="number" min={0} value={f.votosnulos} onChange={(e) => setF({ ...f, votosnulos: Number(e.target.value) })} /></Field>
      </Grid>
      <Field label="Agregar candidato">
        <EmpleadoPicker value={picker} estado="ACTIVO" onChange={(e) => {
          if (e && !candidatos.some((k) => k.idempleado === e.idempleado)) setCandidatos([...candidatos, { idempleado: e.idempleado, nombrecompleto: e.nombrecompleto, votos: 0 }]);
          setPicker(null);
        }} />
      </Field>
      <Tabla filas={candidatos} clave={(k) => k.idempleado} vacio="Agregue los candidatos inscritos"
        columnas={[
          { label: 'Candidato', render: (k) => <b>{k.nombrecompleto}</b> },
          { label: 'Votos', width: 120, render: (k) => <Input type="number" min={0} value={k.votos} onChange={(e) => setCandidatos(candidatos.map((z) => (z.idempleado === k.idempleado ? { ...z, votos: Number(e.target.value) } : z)))} /> },
          { label: '', width: 50, render: (k) => <Btn small variant="ghost" icon="close" onClick={() => setCandidatos(candidatos.filter((z) => z.idempleado !== k.idempleado))} /> },
        ]} />
      <Grid cols={2}>
        <Field label="Acta de escrutinio"><SubirArchivo value={f.actaurl} onChange={(u) => setF({ ...f, actaurl: u })} /></Field>
        <div style={{ paddingTop: 26 }}><Check label="Registrar a los elegidos como integrantes" checked={f.registrarElegidos} onChange={(v) => setF({ ...f, registrarElegidos: v })} /></div>
      </Grid>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cerrar</Btn>
        <Btn disabled={!candidatos.length || !f.fechaconvocatoria || mut.isPending} onClick={() => mut.mutate()}>Registrar</Btn>
      </div>
    </Modal>
  );
}

function ReunionModal({ comite, onClose, onOk }: { comite: ComiteDetalle; onClose: () => void; onOk: (avisos: string[]) => void }) {
  const qc = useQueryClient();
  const activos = comite.integrantes.filter((i) => !i.fecharetiro);
  const [f, setF] = useState({ tipo: 'ORDINARIA', fecha: hoyCO(), lugar: '', invitados: '', temas: '', conclusiones: '', actaurl: null as string | null });
  const [asistentes, setAsistentes] = useState<number[]>([]);
  const [compromisos, setCompromisos] = useState<{ descripcion: string; responsable: string; fechalimite: string }[]>([]);
  const mut = useMutation({
    mutationFn: () => gh.post<{ avisos?: string[] }>(`/comites/${comite.idcomite}/reuniones`, {
      ...f, asistentes, compromisos: compromisos.filter((k) => k.descripcion.trim()),
    }),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ['gh', 'comites'] }); onOk(r.avisos ?? []); },
  });
  return (
    <Modal titulo="Registrar acta de reunión" onClose={onClose} ancho={800}>
      {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
      <Grid cols={3}>
        <Field label="Tipo"><Select value={f.tipo} onChange={(v) => setF({ ...f, tipo: v })} opciones={['ORDINARIA', 'EXTRAORDINARIA']} /></Field>
        <Field label="Fecha" required><Input type="date" max={hoyCO()} value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} /></Field>
        <Field label="Lugar"><Input value={f.lugar} onChange={(e) => setF({ ...f, lugar: e.target.value })} /></Field>
      </Grid>
      <Field label="Asistentes (integrantes)">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 6 }}>
          {activos.map((i) => (
            <Check key={i.idintegrante} label={`${i.empleado} (${i.calidad === 'PRINCIPAL' ? 'P' : 'S'} · ${i.representa === 'EMPLEADOR' ? 'Emp.' : 'Trab.'})`}
              checked={asistentes.includes(i.idintegrante)}
              onChange={(v) => setAsistentes(v ? [...asistentes, i.idintegrante] : asistentes.filter((x) => x !== i.idintegrante))} />
          ))}
        </div>
      </Field>
      <Field label="Invitados"><Input value={f.invitados} onChange={(e) => setF({ ...f, invitados: e.target.value })} /></Field>
      <Field label="Temas tratados" required><TextoLargo rows={4} value={f.temas} onChange={(e) => setF({ ...f, temas: e.target.value })} /></Field>
      <Field label="Conclusiones y decisiones"><TextoLargo rows={3} value={f.conclusiones} onChange={(e) => setF({ ...f, conclusiones: e.target.value })} /></Field>
      <Field label="Compromisos">
        {compromisos.map((k, n) => (
          <div key={n} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 150px 40px', gap: 6, marginBottom: 6 }}>
            <Input value={k.descripcion} placeholder="Compromiso" onChange={(e) => setCompromisos(compromisos.map((z, j) => (j === n ? { ...z, descripcion: e.target.value } : z)))} />
            <Input value={k.responsable} placeholder="Responsable" onChange={(e) => setCompromisos(compromisos.map((z, j) => (j === n ? { ...z, responsable: e.target.value } : z)))} />
            <Input type="date" value={k.fechalimite} onChange={(e) => setCompromisos(compromisos.map((z, j) => (j === n ? { ...z, fechalimite: e.target.value } : z)))} />
            <Btn small variant="ghost" icon="close" onClick={() => setCompromisos(compromisos.filter((_, j) => j !== n))} />
          </div>
        ))}
        <Btn small variant="secondary" icon="add" onClick={() => setCompromisos([...compromisos, { descripcion: '', responsable: '', fechalimite: '' }])}>Compromiso</Btn>
      </Field>
      <Field label="Acta firmada"><SubirArchivo value={f.actaurl} onChange={(u) => setF({ ...f, actaurl: u })} /></Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cerrar</Btn>
        <Btn disabled={!f.temas.trim() || mut.isPending} onClick={() => mut.mutate()}>Registrar acta</Btn>
      </div>
    </Modal>
  );
}

function ReunionDetalleModal({ idreunion, onClose }: { idreunion: number; onClose: () => void }) {
  const q = useQuery({
    queryKey: ['gh', 'comites', 'reunion', idreunion],
    queryFn: () => gh.get<Reunion & { comite: string; invitados: string | null; conclusiones: string | null; asistentesDetalle: { idintegrante: number; empleado: string; calidad: string; representa: string }[]; compromisos: Compromiso[] }>(`/comites/reuniones/${idreunion}`),
  });
  const r = q.data;
  const imprimir = () => r && imprimirDocumento(`Acta ${r.numero} — ${r.comite}`, `
    <h2>${escHtml(r.comite)} — Acta N.° ${r.numero}</h2>
    <p><b>Fecha:</b> ${fd(r.fecha)} · <b>Tipo:</b> ${escHtml(etiqueta(r.tipo))} · <b>Lugar:</b> ${escHtml(r.lugar ?? '—')} · <b>Quórum:</b> ${r.quorum ? 'Sí' : 'No'}</p>
    <p><b>Asistentes:</b> ${r.asistentesDetalle.map((a) => escHtml(`${a.empleado} (${etiqueta(a.calidad)})`)).join(', ') || '—'}</p>
    ${r.invitados ? `<p><b>Invitados:</b> ${escHtml(r.invitados)}</p>` : ''}
    <h3>Temas</h3><p style="white-space:pre-wrap">${escHtml(r.temas)}</p>
    ${r.conclusiones ? `<h3>Conclusiones</h3><p style="white-space:pre-wrap">${escHtml(r.conclusiones)}</p>` : ''}
    ${r.compromisos.length ? `<h3>Compromisos</h3>${tablaHtml([{ t: 'Compromiso' }, { t: 'Responsable' }, { t: 'Fecha límite' }], r.compromisos.map((k) => [k.descripcion, k.responsable, fd(k.fechalimite)]))}` : ''}
    <table style="margin-top:60px"><tr><td style="border:none;border-top:1px solid #000;width:45%">Presidente</td><td style="border:none;width:10%"></td><td style="border:none;border-top:1px solid #000;width:45%">Secretario</td></tr></table>`);
  return (
    <Modal titulo={r ? `Acta N.° ${r.numero} — ${fd(r.fecha)}` : 'Acta'} onClose={onClose} ancho={760}>
      {!r ? <p>Cargando…</p> : (
        <div style={{ display: 'grid', gap: 10, fontSize: 13 }}>
          <div><Estado v={r.tipo} /> {r.quorum ? <Badge tone="green">Con quórum</Badge> : <Badge tone="red">Sin quórum</Badge>} · <b>Lugar:</b> {r.lugar ?? '—'}</div>
          <div><b>Asistentes:</b> {r.asistentesDetalle.map((a) => `${a.empleado} (${etiqueta(a.calidad)})`).join(', ') || '—'}</div>
          {r.invitados && <div><b>Invitados:</b> {r.invitados}</div>}
          <div><b>Temas:</b><div style={{ whiteSpace: 'pre-wrap' }}>{r.temas}</div></div>
          {r.conclusiones && <div><b>Conclusiones:</b><div style={{ whiteSpace: 'pre-wrap' }}>{r.conclusiones}</div></div>}
          {r.compromisos.length > 0 && <Tabla filas={r.compromisos} clave={(k) => k.idcompromiso} columnas={[
            { label: 'Compromiso', render: (k) => k.descripcion }, { label: 'Responsable', render: (k) => k.responsable },
            { label: 'Límite', render: (k) => fd(k.fechalimite) }, { label: 'Estado', render: (k) => <Estado v={k.estado} /> },
          ]} />}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <VerArchivo url={r.actaurl} texto="Acta firmada" />
            <Btn variant="secondary" icon="print" onClick={imprimir}>Imprimir</Btn>
          </div>
        </div>
      )}
    </Modal>
  );
}

function InformeModal({ comite, onClose }: { comite: ComiteDetalle; onClose: () => void }) {
  const hoy = hoyCO();
  const [desde, setDesde] = useState(`${hoy.slice(0, 4)}-01-01`);
  const [hasta, setHasta] = useState(hoy);
  type Grupo = { clave: string | null; n: number }[];
  const q = useQuery({
    queryKey: ['gh', 'comites', comite.idcomite, 'informe', desde, hasta],
    queryFn: () => gh.get<{
      reuniones: { total: number; conquorum: number; extraordinarias: number }; compromisos: { estado: string; n: number }[];
      quejas: null | { recibidas: number; porModalidad: Grupo; porEstado: Grupo; porResultado: Grupo; diasPromedioCierre: number | null };
    }>(`/comites/${comite.idcomite}/informe`, { desde, hasta }),
    enabled: !!desde && !!hasta,
  });
  const r = q.data;
  const lista = (g: Grupo) => g.map((x) => `${etiqueta(x.clave)}: ${x.n}`).join(' · ') || '—';
  const imprimir = () => r && imprimirDocumento(`Informe ${comite.nombre}`, `
    <h2>${escHtml(comite.nombre)} — Informe de gestión</h2><p>Del ${fd(desde)} al ${fd(hasta)}</p>
    <h3>Reuniones</h3><p>Total: ${r.reuniones.total} · Con quórum: ${r.reuniones.conquorum} · Extraordinarias: ${r.reuniones.extraordinarias}</p>
    <h3>Compromisos</h3><p>${r.compromisos.map((k) => `${escHtml(etiqueta(k.estado))}: ${k.n}`).join(' · ') || '—'}</p>
    ${r.quejas ? `<h3>Quejas de acoso laboral</h3><p>Recibidas: ${r.quejas.recibidas}</p><p>Por modalidad: ${escHtml(lista(r.quejas.porModalidad))}</p>
      <p>Por estado: ${escHtml(lista(r.quejas.porEstado))}</p><p>Por resultado: ${escHtml(lista(r.quejas.porResultado))}</p>
      <p>Días promedio de cierre: ${r.quejas.diasPromedioCierre ?? '—'}</p>` : ''}`);
  return (
    <Modal titulo={`Informe de gestión — ${comite.nombre}`} onClose={onClose} ancho={640}>
      <Grid cols={2}>
        <Field label="Desde"><Input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></Field>
        <Field label="Hasta"><Input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} /></Field>
      </Grid>
      <p style={{ fontSize: 12, color: '#64748b' }}>El comité de convivencia presenta informe trimestral y anual a la alta dirección (Res. 3461 de 2025). Las quejas solo se reportan en cifras.</p>
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      {r && (
        <div style={{ display: 'grid', gap: 8, fontSize: 13 }}>
          <div><b>Reuniones:</b> {r.reuniones.total} (con quórum {r.reuniones.conquorum}, extraordinarias {r.reuniones.extraordinarias})</div>
          <div><b>Compromisos:</b> {r.compromisos.map((k) => `${etiqueta(k.estado)}: ${k.n}`).join(' · ') || '—'}</div>
          {r.quejas && <>
            <div><b>Quejas recibidas:</b> {r.quejas.recibidas} · <b>Días promedio de cierre:</b> {r.quejas.diasPromedioCierre ?? '—'}</div>
            <div><b>Por modalidad:</b> {lista(r.quejas.porModalidad)}</div>
            <div><b>Por resultado:</b> {lista(r.quejas.porResultado)}</div>
          </>}
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cerrar</Btn>
        <Btn icon="print" disabled={!r} onClick={imprimir}>Imprimir</Btn>
      </div>
    </Modal>
  );
}

// ── Quejas de acoso laboral (confidenciales) ────────────────────────────
interface Plazos { limiteEtapa: string | null; limiteTotal: string; etapaVencida: boolean; totalVencido: boolean; diasTranscurridos: number }
interface QuejaFila {
  idqueja: number; numero: string; modalidad: string; fecharecepcion: string; estado: string; resultado: string | null; fechacierre: string | null;
  autoservicio: boolean; quejoso: string; senalado: string; plazos: Plazos;
}
interface QuejaDetalle extends QuejaFila {
  hechos: string; pruebas: string | null; soporteurl: string | null; conclusion: string | null; cargoquejoso: string | null; areaquejoso: string | null; cargosenalado: string | null;
  actuaciones: { idactuacion: number; etapa: string; fecha: string; descripcion: string; soporteurl: string | null }[]; avisos: string[];
}
const ETAPAS = ['RECIBIDA', 'EN_EXAMEN', 'ESCUCHA', 'PLAN_MEJORA', 'SEGUIMIENTO'];
const NOMBRE_ETAPA: Record<string, string> = {
  RECIBIDA: 'Recibida', EN_EXAMEN: 'En examen', ESCUCHA: 'Escucha de las partes', PLAN_MEJORA: 'Plan de mejora', SEGUIMIENTO: 'Seguimiento', CERRADA: 'Cerrada',
};
export const etapaQueja = (e: string) => NOMBRE_ETAPA[e] ?? etiqueta(e);

function TabQuejas({ onOk }: { onOk: (t: string) => void }) {
  const [abiertas, setAbiertas] = useState(true);
  const [nueva, setNueva] = useState(false);
  const [ver, setVer] = useState<number | null>(null);
  const q = useQuery({ queryKey: ['gh', 'quejas', abiertas], queryFn: () => gh.get<QuejaFila[]>('/convivencia/quejas', { abiertas: abiertas || undefined }) });
  return (
    <Card>
      <CardHeader icon="report" title="Quejas de acoso laboral (confidencial)">
        <Check label="Solo abiertas" checked={abiertas} onChange={setAbiertas} />
        <Btn small icon="add" onClick={() => setNueva(true)}>Registrar queja</Btn>
      </CardHeader>
      <p style={{ fontSize: 12, color: '#64748b', marginTop: 0 }}>
        Plazo máximo de 65 días calendario desde la recepción (Res. 3461 de 2025). El acoso sexual no se concilia ante el comité (Ley 2365 de 2024).
      </p>
      <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(x) => x.idqueja} onFila={(x) => setVer(x.idqueja)} vacio="Sin quejas"
        columnas={[
          { label: 'Número', render: (x) => <><b>{x.numero}</b>{x.autoservicio && <div style={{ fontSize: 11, color: '#64748b' }}>Autoservicio</div>}</> },
          { label: 'Recibida', render: (x) => fd(x.fecharecepcion) },
          { label: 'Modalidad', render: (x) => <Badge tone={x.modalidad === 'ACOSO_SEXUAL' ? 'red' : 'gray'}>{etiqueta(x.modalidad)}</Badge> },
          { label: 'Quejoso', render: (x) => x.quejoso },
          { label: 'Señalado', render: (x) => x.senalado },
          { label: 'Etapa', render: (x) => <Badge tone={x.estado === 'CERRADA' ? 'gray' : 'blue'}>{etapaQueja(x.estado)}</Badge> },
          {
            label: 'Plazo', render: (x) => x.estado === 'CERRADA' ? (x.resultado ? etiqueta(x.resultado) : '—')
              : x.plazos.totalVencido ? <Badge tone="red">Vencido (65 días)</Badge>
                : x.plazos.etapaVencida ? <Badge tone="amber">Etapa vencida</Badge>
                  : <span style={{ fontSize: 12 }}>Día {x.plazos.diasTranscurridos} · límite {fd(x.plazos.limiteTotal)}</span>,
          },
        ]} />
      {nueva && <NuevaQuejaModal onClose={() => setNueva(false)} onOk={(id) => { setNueva(false); setVer(id); onOk('Queja registrada'); }} />}
      {ver && <QuejaModal idqueja={ver} onClose={() => setVer(null)} onOk={onOk} />}
    </Card>
  );
}

/** Formulario de queja: lo usan Gestión Humana (indicando el quejoso) y el autoservicio. */
export function FormQueja({ autoservicio, onCancel, onSaved }: { autoservicio?: boolean; onCancel: () => void; onSaved: (r: { idqueja: number; numero: string; avisos?: string[] }) => void }) {
  const cat = useCatalogos();
  const [quejoso, setQuejoso] = useState<{ idempleado: number; nombrecompleto: string } | null>(null);
  const [senalado, setSenalado] = useState<{ idempleado: number; nombrecompleto: string } | null>(null);
  const [externo, setExterno] = useState(false);
  const [f, setF] = useState({ senaladoexterno: '', modalidad: 'MALTRATO', fecharecepcion: hoyCO(), hechos: '', pruebas: '', soporteurl: null as string | null });
  const mut = useMutation({
    mutationFn: () => gh.post<{ idqueja: number; numero: string; avisos?: string[] }>(autoservicio ? '/mi/quejas-convivencia' : '/convivencia/quejas', {
      ...f, idquejoso: quejoso?.idempleado, idsenalado: externo ? null : senalado?.idempleado, senaladoexterno: externo ? f.senaladoexterno : null,
    }),
    onSuccess: onSaved,
  });
  const listo = (autoservicio || quejoso) && (externo ? f.senaladoexterno.trim() : senalado) && f.hechos.trim().length >= 10;
  return (
    <>
      {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
      {!autoservicio && <Field label="Quien presenta la queja" required><EmpleadoPicker value={quejoso} onChange={setQuejoso} /></Field>}
      <Field label="Persona señalada" required>
        {externo
          ? <Input value={f.senaladoexterno} placeholder="Nombre y relación (cliente, contratista…)" onChange={(e) => setF({ ...f, senaladoexterno: e.target.value })} />
          : <EmpleadoPicker value={senalado} onChange={setSenalado} />}
        <div style={{ marginTop: 4 }}><Check label="No es empleado de la cooperativa" checked={externo} onChange={setExterno} /></div>
      </Field>
      <Grid cols={2}>
        <Field label="Modalidad" required>
          <Select value={f.modalidad} onChange={(v) => setF({ ...f, modalidad: v })}
            opciones={cat.data?.modalidadesAcoso ?? ['MALTRATO', 'PERSECUCION', 'DISCRIMINACION', 'ENTORPECIMIENTO', 'INEQUIDAD', 'DESPROTECCION', 'ACOSO_SEXUAL', 'OTRA']} />
        </Field>
        {!autoservicio && <Field label="Fecha de recepción"><Input type="date" max={hoyCO()} value={f.fecharecepcion} onChange={(e) => setF({ ...f, fecharecepcion: e.target.value })} /></Field>}
      </Grid>
      {f.modalidad === 'ACOSO_SEXUAL' && (
        <p style={{ fontSize: 12.5, color: '#b91c1c' }}>El acoso sexual no se concilia ante el Comité de Convivencia: la queja se remite con reserva a la alta dirección / Gestión Humana (Ley 2365 de 2024).</p>
      )}
      <Field label="Hechos (qué pasó, cuándo, dónde, quiénes estaban)" required><TextoLargo rows={5} value={f.hechos} onChange={(e) => setF({ ...f, hechos: e.target.value })} /></Field>
      <Field label="Pruebas o testigos"><TextoLargo rows={2} value={f.pruebas} onChange={(e) => setF({ ...f, pruebas: e.target.value })} /></Field>
      <Field label="Soporte"><SubirArchivo value={f.soporteurl} onChange={(u) => setF({ ...f, soporteurl: u })} propio={autoservicio} /></Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onCancel}>Cancelar</Btn>
        <Btn disabled={!listo || mut.isPending} onClick={() => mut.mutate()}>{autoservicio ? 'Presentar queja' : 'Registrar'}</Btn>
      </div>
    </>
  );
}

function NuevaQuejaModal({ onClose, onOk }: { onClose: () => void; onOk: (id: number) => void }) {
  const qc = useQueryClient();
  return (
    <Modal titulo="Registrar queja de acoso laboral" onClose={onClose} ancho={720}>
      <FormQueja onCancel={onClose} onSaved={(r) => { qc.invalidateQueries({ queryKey: ['gh', 'quejas'] }); onOk(r.idqueja); }} />
    </Modal>
  );
}

function QuejaModal({ idqueja, onClose, onOk }: { idqueja: number; onClose: () => void; onOk: (t: string) => void }) {
  const qc = useQueryClient();
  const cat = useCatalogos();
  const q = useQuery({ queryKey: ['gh', 'queja', idqueja], queryFn: () => gh.get<QuejaDetalle>(`/convivencia/quejas/${idqueja}`) });
  const x = q.data;
  const [accion, setAccion] = useState<null | 'avanzar' | 'actuacion' | 'cerrar'>(null);
  const [f, setF] = useState({ fecha: hoyCO(), descripcion: '', soporteurl: null as string | null, resultado: '' });
  const [avisos, setAvisos] = useState<string[]>([]);
  const siguiente = x ? ETAPAS[ETAPAS.indexOf(x.estado) + 1] : undefined;
  const mut = useMutation({
    mutationFn: () => {
      if (accion === 'avanzar') return gh.patch<QuejaDetalle>(`/convivencia/quejas/${idqueja}/avanzar`, { estado: siguiente, fecha: f.fecha, descripcion: f.descripcion, soporteurl: f.soporteurl });
      if (accion === 'cerrar') return gh.patch<QuejaDetalle>(`/convivencia/quejas/${idqueja}/cerrar`, { resultado: f.resultado, conclusion: f.descripcion, fecha: f.fecha });
      return gh.post<QuejaDetalle>(`/convivencia/quejas/${idqueja}/actuaciones`, { fecha: f.fecha, descripcion: f.descripcion, soporteurl: f.soporteurl });
    },
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['gh', 'quejas'] }); qc.invalidateQueries({ queryKey: ['gh', 'queja', idqueja] });
      setAvisos(accion === 'cerrar' ? r.avisos ?? [] : []);
      onOk(accion === 'cerrar' ? 'Queja cerrada' : accion === 'avanzar' ? 'Etapa actualizada' : 'Actuación registrada');
      setAccion(null); setF({ fecha: hoyCO(), descripcion: '', soporteurl: null, resultado: '' });
    },
  });
  const sexual = x?.modalidad === 'ACOSO_SEXUAL';
  return (
    <Modal titulo={x ? `Queja ${x.numero}` : 'Queja'} onClose={onClose} ancho={860}>
      {!x ? <p>{q.error ? errorMsg(q.error) : 'Cargando…'}</p> : (
        <div style={{ display: 'grid', gap: 10, fontSize: 13 }}>
          <Avisos avisos={[...x.avisos, ...avisos]} />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <Badge tone={x.estado === 'CERRADA' ? 'gray' : 'blue'}>{etapaQueja(x.estado)}</Badge>
            <Badge tone={sexual ? 'red' : 'gray'}>{etiqueta(x.modalidad)}</Badge>
            <span>Recibida {fd(x.fecharecepcion)} · día {x.plazos.diasTranscurridos}</span>
            {x.estado !== 'CERRADA' && <>
              {x.plazos.limiteEtapa && <span style={{ color: x.plazos.etapaVencida ? '#b91c1c' : undefined }}>· límite de la etapa {fd(x.plazos.limiteEtapa)}</span>}
              <span style={{ color: x.plazos.totalVencido ? '#b91c1c' : undefined }}>· límite total {fd(x.plazos.limiteTotal)}</span>
            </>}
            {x.resultado && <Badge tone="blue">{etiqueta(x.resultado)}</Badge>}
          </div>
          <Grid cols={2}>
            <div><b>Quejoso:</b> {x.quejoso}<div style={{ color: '#64748b' }}>{x.cargoquejoso ?? '—'} · {x.areaquejoso ?? '—'}</div></div>
            <div><b>Señalado:</b> {x.senalado}<div style={{ color: '#64748b' }}>{x.cargosenalado ?? ''}</div></div>
          </Grid>
          <div><b>Hechos:</b><div style={{ whiteSpace: 'pre-wrap' }}>{x.hechos}</div></div>
          {x.pruebas && <div><b>Pruebas:</b><div style={{ whiteSpace: 'pre-wrap' }}>{x.pruebas}</div></div>}
          {x.soporteurl && <div><VerArchivo url={x.soporteurl} texto="Soporte" /></div>}
          {x.conclusion && <div><b>Conclusión:</b><div style={{ whiteSpace: 'pre-wrap' }}>{x.conclusion}</div></div>}
          <Tabla filas={x.actuaciones} clave={(a) => a.idactuacion}
            columnas={[
              { label: 'Fecha', render: (a) => fd(a.fecha) },
              { label: 'Etapa', render: (a) => etapaQueja(a.etapa) },
              { label: 'Actuación', render: (a) => <span style={{ whiteSpace: 'pre-wrap' }}>{a.descripcion}</span> },
              { label: 'Soporte', render: (a) => <VerArchivo url={a.soporteurl} /> },
            ]} />
          {x.estado !== 'CERRADA' && !accion && (
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <Btn variant="secondary" icon="note_add" onClick={() => setAccion('actuacion')}>Anotar actuación</Btn>
              {!sexual && siguiente && <Btn icon="arrow_forward" onClick={() => setAccion('avanzar')}>Pasar a «{etapaQueja(siguiente)}»</Btn>}
              <Btn variant="danger" icon="task_alt" onClick={() => { setAccion('cerrar'); setF((p) => ({ ...p, resultado: sexual ? 'NO_COMPETENCIA' : '' })); }}>Cerrar queja</Btn>
            </div>
          )}
          {accion && (
            <Card style={{ background: '#f8fafc' }}>
              {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
              <b>{accion === 'avanzar' ? `Pasar a «${etapaQueja(siguiente ?? '')}»` : accion === 'cerrar' ? 'Cerrar la queja' : 'Nueva actuación'}</b>
              <Grid cols={2}>
                <Field label="Fecha"><Input type="date" max={hoyCO()} value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} /></Field>
                {accion === 'cerrar' && (
                  <Field label="Resultado" required>
                    <Select value={f.resultado} vacio="Seleccione…" disabled={sexual} onChange={(v) => setF({ ...f, resultado: v })}
                      opciones={cat.data?.resultadosQueja ?? ['ACUERDO_CUMPLIDO', 'SIN_ACUERDO', 'INCUMPLIMIENTO', 'DESISTIMIENTO', 'NO_COMPETENCIA', 'NO_ACOSO']} />
                  </Field>
                )}
              </Grid>
              <Field label={accion === 'cerrar' ? 'Conclusión' : 'Descripción'} required><TextoLargo rows={3} value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} /></Field>
              {accion !== 'cerrar' && <Field label="Soporte"><SubirArchivo value={f.soporteurl} onChange={(u) => setF({ ...f, soporteurl: u })} /></Field>}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <Btn variant="secondary" onClick={() => setAccion(null)}>Cancelar</Btn>
                <Btn disabled={!f.descripcion.trim() || (accion === 'cerrar' && !f.resultado) || mut.isPending} onClick={() => mut.mutate()}>Guardar</Btn>
              </div>
            </Card>
          )}
        </div>
      )}
    </Modal>
  );
}

// ── Pendientes ──────────────────────────────────────────────────────────
function TabPendientes() {
  const q = useQuery({ queryKey: ['gh', 'comites', 'pendientes'], queryFn: () => gh.get<Pendiente[]>('/comites/pendientes') });
  const tono = (t: string) => (t.includes('VENCID') || t === 'SIN_COMITE' || t === 'QUEJA_REMITIR' ? 'red' : 'amber') as 'red' | 'amber';
  return (
    <Card>
      <CardHeader icon="notifications_active" title="Pendientes de los comités" />
      <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(p) => `${p.tipo}-${p.idcomite ?? ''}-${p.idqueja ?? ''}-${p.texto}`} vacio="Todo al día"
        columnas={[
          { label: 'Tipo', render: (p) => <Badge tone={tono(p.tipo)}>{etiqueta(p.tipo)}</Badge> },
          { label: 'Detalle', render: (p) => p.texto },
          { label: 'Fecha', render: (p) => fd(p.fecha) },
        ]} />
    </Card>
  );
}

/** Abre una votación electrónica secreta: cada trabajador activo vota una vez desde su autoservicio. */
function VotacionModal({ idcomite, onClose, onOk }: { idcomite: number; onClose: () => void; onOk: () => void }) {
  const [f, setF] = useState({ titulo: '', fechainicio: hoyCO(), fechafin: '' });
  const [cands, setCands] = useState<{ idempleado: number; nombre: string }[]>([]);
  const mut = useMutation({
    mutationFn: () => gh.post(`/comites/${idcomite}/convocatorias`, { ...f, candidatos: cands.map((x, i) => ({ id: i + 1, idempleado: x.idempleado, nombre: x.nombre })) }),
    onSuccess: onOk,
  });
  return (
    <Modal titulo="Abrir votación electrónica" onClose={onClose} ancho={600}>
      {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
      <Field label="Título" required><Input value={f.titulo} maxLength={160} placeholder="Elección de representantes 2027-2029" onChange={(e) => setF({ ...f, titulo: e.target.value })} /></Field>
      <Grid cols={2}>
        <Field label="Abre" required><Input type="date" value={f.fechainicio} onChange={(e) => setF({ ...f, fechainicio: e.target.value })} /></Field>
        <Field label="Cierra" required><Input type="date" min={f.fechainicio} value={f.fechafin} onChange={(e) => setF({ ...f, fechafin: e.target.value })} /></Field>
      </Grid>
      <Field label={`Candidatos inscritos (${cands.length})`} required>
        <EmpleadoPicker value={null} estado="ACTIVO" placeholder="Agregar candidato…"
          onChange={(e) => { if (e && !cands.some((x) => x.idempleado === e.idempleado)) setCands([...cands, { idempleado: e.idempleado, nombre: e.nombrecompleto }]); }} />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
          {cands.map((x) => (
            <span key={x.idempleado} style={{ background: '#eef2ff', borderRadius: 999, padding: '3px 10px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              {x.nombre}
              <button type="button" onClick={() => setCands(cands.filter((y) => y.idempleado !== x.idempleado))} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#64748b' }}>×</button>
            </span>
          ))}
        </div>
      </Field>
      <p style={{ fontSize: 12, color: '#64748b' }}>El voto es secreto: el sistema guarda quién votó, pero no por quién. Los resultados se ven al cerrar la votación.</p>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 10 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="how_to_vote" disabled={!f.titulo.trim() || !f.fechafin || cands.length < 2 || mut.isPending} onClick={() => mut.mutate()}>Abrir votación</Btn>
      </div>
    </Modal>
  );
}
