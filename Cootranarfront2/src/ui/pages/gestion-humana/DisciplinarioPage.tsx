import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Layout } from '../../components/layout/Layout';
import { gh, type ProcesoDisciplinario } from '../../../infrastructure/services/gestionHumanaApi';
import {
  Alerta, Avisos, Badge, Btn, Card, CardHeader, Check, EmpleadoPicker, Encabezado, Estado, Field, Grid, Input, Modal,
  Select, SubirArchivo, Tabla, TextoLargo, VerArchivo, errorMsg, etiqueta, fd, fh, hoyCO, money, useCatalogos,
  useMensaje, usePuedeGestionar,
  IrA,
} from './ghUi';
import { ROUTES } from '../../../shared/constants';

export const DisciplinarioPage = () => {
  const puede = usePuedeGestionar();
  const m = useMensaje();
  const [estado, setEstado] = useState('');
  const [q, setQ] = useState('');
  const [nuevo, setNuevo] = useState(false);
  const [verId, setVerId] = useState<number | null>(null);

  const lista = useQuery({
    queryKey: ['gh', 'disciplinario', estado, q],
    queryFn: () => gh.get<ProcesoDisciplinario[]>('/disciplinario', { estado, q: q.trim() || undefined }),
  });

  return (
    <Layout>
      <Encabezado icono="gavel" titulo="Procesos disciplinarios" subtitulo="Debido proceso (CST arts. 111-115, Ley 2466/2025): citación, descargos, decisión e impugnación">
        <IrA ruta={ROUTES.GH_REGLAMENTO} icono="menu_book">Reglamento interno</IrA>
        {puede && <Btn icon="add" onClick={() => setNuevo(true)}>Abrir proceso</Btn>}
      </Encabezado>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Card>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
          <div style={{ flex: '1 1 260px' }}><Input placeholder="Buscar por empleado, documento o número…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div style={{ width: 200 }}><Select value={estado} onChange={setEstado} vacio="Todos los estados" opciones={['ABIERTO', 'CITADO', 'DESCARGOS', 'DECIDIDO', 'IMPUGNADO', 'CERRADO']} /></div>
        </div>
        <Tabla cargando={lista.isLoading} filas={lista.data ?? []} clave={(p) => p.idproceso} onFila={(p) => setVerId(p.idproceso)} vacio="Sin procesos disciplinarios"
          columnas={[
            { label: 'Número', render: (p) => <><b>{p.numero}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>Hechos: {fd(p.fechahechos)}</div></> },
            { label: 'Empleado', render: (p) => <><b>{p.empleado}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>{p.cargo ?? '—'} · {p.area ?? '—'}</div></> },
            { label: 'Faltas', render: (p) => <span style={{ fontSize: 12.5 }}>{p.faltas.slice(0, 80)}{p.faltas.length > 80 ? '…' : ''}</span> },
            { label: 'Descargos', render: (p) => p.fechadescargos ? fh(p.fechadescargos) : '—' },
            { label: 'Decisión', render: (p) => p.decision ? <Estado v={p.decision} /> : '—' },
            { label: 'Estado', render: (p) => <Estado v={p.estado} /> },
          ]} />
      </Card>
      {nuevo && <AbrirProcesoModal onClose={() => setNuevo(false)} onOk={(t) => { setNuevo(false); m.ok(t); }} />}
      {verId && <ProcesoDetalleModal idproceso={verId} onClose={() => setVerId(null)} onOk={m.ok} />}
    </Layout>
  );
};

function AbrirProcesoModal({ onClose, onOk }: { onClose: () => void; onOk: (t: string) => void }) {
  const qc = useQueryClient();
  const [emp, setEmp] = useState<{ idempleado: number; nombrecompleto: string } | null>(null);
  const [f, setF] = useState({ fechahechos: hoyCO(), fechaconocimiento: hoyCO(), hechos: '', faltas: '', pruebas: '', soporteurl: null as string | null });
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const mut = useMutation({
    mutationFn: () => gh.post<ProcesoDisciplinario>('/disciplinario', { ...f, idempleado: emp?.idempleado }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'disciplinario'] }); onOk('Proceso disciplinario abierto'); },
  });
  return (
    <Modal titulo="Abrir proceso disciplinario" onClose={onClose} ancho={680}>
      {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
      <Field label="Empleado con contrato vigente" required><EmpleadoPicker estado="ACTIVO" value={emp} onChange={setEmp} /></Field>
      <Grid cols={2}>
        <Field label="Fecha de los hechos" required><Input type="date" value={f.fechahechos} onChange={(e) => set('fechahechos')(e.target.value)} /></Field>
        <Field label="Fecha de conocimiento" required><Input type="date" value={f.fechaconocimiento} onChange={(e) => set('fechaconocimiento')(e.target.value)} /></Field>
      </Grid>
      <Field label="Descripción de los hechos" required><TextoLargo rows={3} value={f.hechos} onChange={(e) => set('hechos')(e.target.value)} /></Field>
      <Field label="Faltas presuntas (reglamento interno / CST)" required><TextoLargo rows={2} value={f.faltas} onChange={(e) => set('faltas')(e.target.value)} /></Field>
      <Field label="Pruebas iniciales"><TextoLargo rows={2} value={f.pruebas} onChange={(e) => set('pruebas')(e.target.value)} /></Field>
      <Field label="Soporte"><SubirArchivo value={f.soporteurl} onChange={set('soporteurl')} idempleado={emp?.idempleado} /></Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn disabled={!emp || !f.hechos.trim() || !f.faltas.trim() || mut.isPending} onClick={() => mut.mutate()}>Abrir proceso</Btn>
      </div>
    </Modal>
  );
}

function ProcesoDetalleModal({ idproceso, onClose, onOk }: { idproceso: number; onClose: () => void; onOk: (t: string) => void }) {
  const qc = useQueryClient();
  const cat = useCatalogos();
  const q = useQuery({ queryKey: ['gh', 'disciplinario', idproceso], queryFn: () => gh.get<ProcesoDisciplinario>(`/disciplinario/${idproceso}`) });
  const p = q.data;
  const [accion, setAccion] = useState<'citar' | 'descargos' | 'decidir' | 'impugnar' | 'resolver' | null>(null);
  const [avisos, setAvisos] = useState<string[]>([]);

  // Campos de formularios de acción
  const [fechacitacion, setFechaCit] = useState(hoyCO());
  const [fechadescargos, setFechaDesc] = useState(`${hoyCO()}T09:00`);
  const [lugardescargos, setLugarDesc] = useState('Oficina de Gestión Humana');
  const [asistio, setAsistio] = useState(true);
  const [descargos, setDescargos] = useState('');
  const [acompanante, setAcompanante] = useState('');
  const [soporte, setSoporte] = useState<string | null>(null);

  const [decision, setDecision] = useState('LLAMADO_ATENCION');
  const [fundamento, setFundamento] = useState('');
  const [diassuspension, setDiasSusp] = useState('3');
  const [fechainiciosuspension, setInicioSusp] = useState(hoyCO());
  const [valormulta, setValorMulta] = useState('');
  const [argumentos, setArgumentos] = useState('');
  const [resultadoImp, setResultadoImp] = useState('CONFIRMA');
  const [respuestaImp, setRespuestaImp] = useState('');

  const refrescar = (msg: string, av?: string[]) => {
    setAccion(null);
    setSoporte(null);
    if (av?.length) setAvisos(av);
    qc.invalidateQueries({ queryKey: ['gh', 'disciplinario'] });
    onOk(msg);
  };

  const mut = useMutation({
    mutationFn: async () => {
      if (accion === 'citar') return gh.post<ProcesoDisciplinario>(`/disciplinario/${idproceso}/citar`, { fechacitacion, fechadescargos, lugardescargos, citacionurl: soporte });
      if (accion === 'descargos') return gh.post<ProcesoDisciplinario>(`/disciplinario/${idproceso}/descargos`, { asistio, descargos, acompanante: acompanante || undefined, actadescargosurl: soporte });
      if (accion === 'decidir') return gh.post<ProcesoDisciplinario>(`/disciplinario/${idproceso}/decidir`, {
        decision, fundamento, decisionurl: soporte,
        diassuspension: decision === 'SUSPENSION' ? Number(diassuspension) : undefined,
        fechainiciosuspension: decision === 'SUSPENSION' ? fechainiciosuspension : undefined,
        valormulta: decision === 'MULTA' ? Number(valormulta) : undefined,
      });
      if (accion === 'impugnar') return gh.post<ProcesoDisciplinario>(`/disciplinario/${idproceso}/impugnar`, { argumentosimpugnacion: argumentos });
      if (accion === 'resolver') return gh.post<ProcesoDisciplinario>(`/disciplinario/${idproceso}/resolver-impugnacion`, {
        resultadoimpugnacion: resultadoImp, respuestaimpugnacion: respuestaImp,
        ...(resultadoImp === 'MODIFICA' ? {
          decision, fundamento,
          diassuspension: decision === 'SUSPENSION' ? Number(diassuspension) : undefined,
          fechainiciosuspension: decision === 'SUSPENSION' ? fechainiciosuspension : undefined,
          valormulta: decision === 'MULTA' ? Number(valormulta) : undefined,
        } : {}),
      });
      return null;
    },
    onSuccess: (r) => refrescar('Actuación registrada', r?.avisos),
  });

  const cerrar = useMutation({
    mutationFn: () => gh.patch(`/disciplinario/${idproceso}/cerrar`),
    onSuccess: () => refrescar('Proceso cerrado en firme'),
  });

  return (
    <Modal titulo={p ? `Proceso ${p.numero} — ${p.empleado}` : 'Proceso disciplinario'} onClose={onClose} ancho={860}>
      {!p ? <p>Cargando…</p> : (
        <div style={{ display: 'grid', gap: 12 }}>
          {(mut.error || cerrar.error) && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error || cerrar.error) }} />}
          <Avisos avisos={avisos} />

          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: 13 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <Estado v={p.estado} />
              {p.decision && <Estado v={p.decision} />}
              <span>Contrato {p.numerocontrato} · Salario {money(p.salario)}</span>
              {p.plazos.limiteImpugnacion && <Badge tone="amber">Límite impugnación: {fd(p.plazos.limiteImpugnacion)}</Badge>}
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {['ABIERTO', 'CITADO'].includes(p.estado) && <Btn small icon="event" onClick={() => setAccion('citar')}>{p.estado === 'CITADO' ? 'Reprogramar citación' : 'Citar a descargos'}</Btn>}
              {p.estado === 'CITADO' && <Btn small icon="record_voice_over" onClick={() => setAccion('descargos')}>Registrar descargos</Btn>}
              {['ABIERTO', 'CITADO', 'DESCARGOS'].includes(p.estado) && <Btn small variant="secondary" icon="gavel" onClick={() => { setDecision(p.estado === 'DESCARGOS' ? 'LLAMADO_ATENCION' : 'ARCHIVO'); setAccion('decidir'); }}>Decidir</Btn>}
              {p.estado === 'DECIDIDO' && <>
                <Btn small variant="secondary" icon="undo" onClick={() => setAccion('impugnar')}>Registrar impugnación</Btn>
                <Btn small variant="success" icon="lock" disabled={cerrar.isPending} onClick={() => cerrar.mutate()}>Cerrar en firme</Btn>
              </>}
              {p.estado === 'IMPUGNADO' && <Btn small icon="balance" onClick={() => setAccion('resolver')}>Resolver impugnación</Btn>}
            </div>
          </div>

          <div style={{ background: '#f8fafc', padding: 12, borderRadius: 8, fontSize: 13, display: 'grid', gap: 6 }}>
            <div><b>Hechos ({fd(p.fechahechos)}, conocidos el {fd(p.fechaconocimiento)}):</b> {p.hechos}</div>
            <div><b>Faltas imputadas:</b> {p.faltas}</div>
            {p.fechadescargos && <div><b>Descargos:</b> {fh(p.fechadescargos)} · {p.lugardescargos} {p.descargos && `— "${p.descargos}"`}</div>}
            {p.fundamento && <div><b>Fundamento decisión ({fd(p.fechadecision)}):</b> {p.fundamento}</div>}
            {p.argumentosimpugnacion && <div><b>Impugnación ({fd(p.fechaimpugnacion)}):</b> {p.argumentosimpugnacion}</div>}
            {p.respuestaimpugnacion && <div><b>Resolución ({etiqueta(p.resultadoimpugnacion)}):</b> {p.respuestaimpugnacion}</div>}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {p.soporteurl && <VerArchivo url={p.soporteurl} texto="Soporte inicial" />}
              {p.citacionurl && <VerArchivo url={p.citacionurl} texto="Citación" />}
              {p.actadescargosurl && <VerArchivo url={p.actadescargosurl} texto="Acta descargos" />}
              {p.decisionurl && <VerArchivo url={p.decisionurl} texto="Decisión" />}
            </div>
          </div>

          {accion && (
            <Card style={{ borderColor: '#0D3B8E' }}>
              <CardHeader icon="edit_note" title={
                accion === 'citar' ? 'Citación a diligencia de descargos'
                  : accion === 'descargos' ? 'Registro de diligencia de descargos'
                    : accion === 'decidir' ? 'Decisión disciplinaria'
                      : accion === 'impugnar' ? 'Registrar impugnación del trabajador'
                        : 'Resolver impugnación'
              } />
              {accion === 'citar' && (
                <>
                  <Grid cols={2}>
                    <Field label="Fecha de citación" required><Input type="date" value={fechacitacion} onChange={(e) => setFechaCit(e.target.value)} /></Field>
                    <Field label="Fecha y hora de descargos" required><Input type="datetime-local" value={fechadescargos} onChange={(e) => setFechaDesc(e.target.value)} /></Field>
                  </Grid>
                  <Field label="Lugar de la diligencia" required><Input value={lugardescargos} onChange={(e) => setLugarDesc(e.target.value)} /></Field>
                  <Field label="Carta de citación"><SubirArchivo value={soporte} onChange={setSoporte} idempleado={p.idempleado} /></Field>
                </>
              )}
              {accion === 'descargos' && (
                <>
                  <div style={{ marginBottom: 8 }}><Check label="El trabajador asistió a la diligencia" checked={asistio} onChange={setAsistio} /></div>
                  <Field label="Resumen de descargos" required={asistio}><TextoLargo rows={3} value={descargos} onChange={(e) => setDescargos(e.target.value)} /></Field>
                  <Field label="Acompañante / testigo"><Input value={acompanante} onChange={(e) => setAcompanante(e.target.value)} /></Field>
                  <Field label="Acta de descargos firmada"><SubirArchivo value={soporte} onChange={setSoporte} idempleado={p.idempleado} /></Field>
                </>
              )}
              {(accion === 'decidir' || (accion === 'resolver' && resultadoImp === 'MODIFICA')) && (
                <>
                  {accion === 'resolver' && (
                    <Grid cols={2}>
                      <Field label="Resultado" required><Select value={resultadoImp} onChange={setResultadoImp} opciones={cat.data?.resultadosImpugnacion ?? ['CONFIRMA', 'MODIFICA', 'REVOCA']} /></Field>
                      <Field label="Respuesta" required><Input value={respuestaImp} onChange={(e) => setRespuestaImp(e.target.value)} /></Field>
                    </Grid>
                  )}
                  <Grid cols={3}>
                    <Field label="Decisión" required>
                      <Select value={decision} onChange={setDecision} opciones={
                        accion === 'resolver'
                          ? ['LLAMADO_ATENCION', 'SUSPENSION', 'MULTA']
                          : p.estado === 'DESCARGOS' ? (cat.data?.decisionesDisciplinarias ?? ['ARCHIVO', 'LLAMADO_ATENCION', 'SUSPENSION', 'MULTA', 'TERMINACION']) : ['ARCHIVO']
                      } />
                    </Field>
                    {decision === 'SUSPENSION' && <>
                      <Field label="Días suspensión" required><Input type="number" min={1} value={diassuspension} onChange={(e) => setDiasSusp(e.target.value)} /></Field>
                      <Field label="Inicio suspensión" required><Input type="date" value={fechainiciosuspension} onChange={(e) => setInicioSusp(e.target.value)} /></Field>
                    </>}
                    {decision === 'MULTA' && <Field label="Valor multa (máx. 1/5 día)" required><Input type="number" min={1} value={valormulta} onChange={(e) => setValorMulta(e.target.value)} /></Field>}
                  </Grid>
                  <Field label="Fundamento" required><TextoLargo rows={3} value={fundamento} onChange={(e) => setFundamento(e.target.value)} /></Field>
                  {accion === 'decidir' && <Field label="Documento de decisión"><SubirArchivo value={soporte} onChange={setSoporte} idempleado={p.idempleado} /></Field>}
                </>
              )}
              {accion === 'impugnar' && (
                <Field label="Argumentos de la impugnación" required><TextoLargo rows={3} value={argumentos} onChange={(e) => setArgumentos(e.target.value)} /></Field>
              )}
              {accion === 'resolver' && resultadoImp !== 'MODIFICA' && (
                <>
                  <Field label="Resultado de la impugnación" required><Select value={resultadoImp} onChange={setResultadoImp} opciones={cat.data?.resultadosImpugnacion ?? ['CONFIRMA', 'MODIFICA', 'REVOCA']} /></Field>
                  <Field label="Respuesta fundamentada" required><TextoLargo rows={3} value={respuestaImp} onChange={(e) => setRespuestaImp(e.target.value)} /></Field>
                </>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 10 }}>
                <Btn small variant="secondary" onClick={() => setAccion(null)}>Cancelar</Btn>
                <Btn small disabled={mut.isPending} onClick={() => mut.mutate()}>{mut.isPending ? 'Guardando…' : 'Confirmar'}</Btn>
              </div>
            </Card>
          )}

          <Tabla filas={p.actuaciones ?? []} clave={(a) => a.idactuacion} vacio="Sin actuaciones"
            columnas={[
              { label: 'Fecha', render: (a) => fh(a.fecha) },
              { label: 'Etapa', render: (a) => <Estado v={a.etapa} /> },
              { label: 'Actuación', render: (a) => a.descripcion },
            ]} />
        </div>
      )}
    </Modal>
  );
}
