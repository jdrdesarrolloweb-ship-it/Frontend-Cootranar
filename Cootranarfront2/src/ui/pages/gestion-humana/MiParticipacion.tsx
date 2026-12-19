import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { gh } from '../../../infrastructure/services/gestionHumanaApi';
import { Alerta, Avisos, Badge, Btn, Card, CardHeader, Check, Field, Input, Modal, Select, Tabla, TextoLargo, errorMsg, etiqueta, fd } from './ghUi';
import { FormQueja, etapaQueja } from './ComitesPage';

/** Autoservicio: comités que integro, elecciones electrónicas, encuestas de clima, bienestar, actos inseguros y quejas. */
interface MiComite { idcomite: number; tipo: string; nombre: string; fechainicio: string; fechafin: string; representa: string; calidad: string; cargocomite: string | null; ultimareunion: string | null }
interface Pregunta { id: string; texto: string; dimension: string; tipo: 'ESCALA' | 'TEXTO' }
interface EncuestaPendiente { idencuesta: number; titulo: string; descripcion: string | null; preguntas: Pregunta[]; fechafin: string }
interface Proxima { idactividad: number; nombre: string; categoria: string; fecha: string; lugar: string | null; descripcion: string | null }
interface MiQueja { idqueja: number; numero: string; modalidad: string; fecharecepcion: string; estado: string; resultado: string | null; fechacierre: string | null }
interface EleccionAbierta { idconvocatoria: number; titulo: string; comite: string; fechafin: string; yavoto: boolean; candidatos: { id: number; nombre: string; cargo?: string | null }[] }

export function MiParticipacion({ onOk }: { onOk: (t: string) => void }) {
  const comites = useQuery({ queryKey: ['gh', 'mi', 'comites'], queryFn: () => gh.get<MiComite[]>('/mi/comites') });
  const encuestas = useQuery({ queryKey: ['gh', 'mi', 'encuestas'], queryFn: () => gh.get<EncuestaPendiente[]>('/mi/encuestas') });
  const proximas = useQuery({ queryKey: ['gh', 'mi', 'bienestar'], queryFn: () => gh.get<Proxima[]>('/mi/bienestar') });
  const quejas = useQuery({ queryKey: ['gh', 'mi', 'quejas'], queryFn: () => gh.get<MiQueja[]>('/mi/quejas-convivencia') });
  const elecciones = useQuery({ queryKey: ['gh', 'mi', 'elecciones'], queryFn: () => gh.get<EleccionAbierta[]>('/mi/elecciones') });
  const [responder, setResponder] = useState<EncuestaPendiente | null>(null);
  const [votar, setVotar] = useState<EleccionAbierta | null>(null);
  const [actoInseguro, setActoInseguro] = useState(false);
  const [nuevaQueja, setNuevaQueja] = useState(false);
  const [verQueja, setVerQueja] = useState<number | null>(null);
  const [avisos, setAvisos] = useState<string[]>([]);
  const qc = useQueryClient();
  const inscribir = useMutation({
    mutationFn: (id: number) => gh.post(`/mi/bienestar/${id}/inscribir`, {}),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'mi', 'bienestar'] }); onOk('Inscripción confirmada'); },
    onError: (e) => setAvisos([errorMsg(e)]),
  });

  return (
    <>
      {!!elecciones.data?.filter((e) => !e.yavoto).length && (
        <Card style={{ border: '1px solid #bbf7d0', background: '#f0fdf4' }}>
          <CardHeader icon="how_to_vote" title="Elecciones de comités abiertas" />
          {elecciones.data.filter((e) => !e.yavoto).map((e) => (
            <div key={e.idconvocatoria} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '6px 0' }}>
              <div><b>{e.titulo}</b><div style={{ fontSize: 12, color: '#475569' }}>{e.comite} · Voto secreto hasta el {fd(e.fechafin)}</div></div>
              <Btn small icon="how_to_vote" onClick={() => setVotar(e)}>Votar</Btn>
            </div>
          ))}
        </Card>
      )}
      {!!encuestas.data?.length && (
        <Card style={{ border: '1px solid #c7d2fe', background: '#eef2ff' }}>
          <CardHeader icon="poll" title="Encuestas pendientes" />
          {encuestas.data.map((e) => (
            <div key={e.idencuesta} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '6px 0' }}>
              <div><b>{e.titulo}</b><div style={{ fontSize: 12, color: '#475569' }}>Anónima · hasta el {fd(e.fechafin)}</div></div>
              <Btn small icon="edit_note" onClick={() => setResponder(e)}>Responder</Btn>
            </div>
          ))}
        </Card>
      )}

      <Card>
        <CardHeader icon="celebration" title="Próximas actividades de bienestar" />
        <Tabla cargando={proximas.isLoading} filas={proximas.data ?? []} clave={(a) => a.idactividad} vacio="No hay actividades programadas"
          columnas={[
            { label: 'Fecha', render: (a) => fd(a.fecha) },
            { label: 'Actividad', render: (a) => <><b>{a.nombre}</b>{a.descripcion && <div style={{ fontSize: 11.5, color: '#64748b' }}>{a.descripcion}</div>}</> },
            { label: 'Tipo', render: (a) => etiqueta(a.categoria) },
            { label: 'Lugar', render: (a) => a.lugar ?? '—' },
            { label: '', align: 'right', render: (a) => <Btn small variant="secondary" icon="event_available" disabled={inscribir.isPending} onClick={() => inscribir.mutate(a.idactividad)}>Inscribirme</Btn> },
          ]} />
      </Card>

      <Card>
        <CardHeader icon="health_and_safety" title="Reporte de actos y condiciones inseguras (SG-SST)">
          <Btn small variant="secondary" icon="report_problem" onClick={() => setActoInseguro(true)}>Reportar condición o acto inseguro</Btn>
        </CardHeader>
        <p style={{ fontSize: 12.5, color: '#475569', margin: 0 }}>
          Puedes reportar cualquier riesgo, acto o condición insegura en terminales, buses, taller o taquillas. El reporte puede ser completamente anónimo.
        </p>
      </Card>

      {!!comites.data?.length && (
        <Card>
          <CardHeader icon="groups" title="Comités que integro" />
          <Tabla filas={comites.data} clave={(c) => c.idcomite}
            columnas={[
              { label: 'Comité', render: (c) => <b>{c.nombre}</b> },
              { label: 'Período', render: (c) => `${fd(c.fechainicio)} — ${fd(c.fechafin)}` },
              { label: 'Represento', render: (c) => (c.representa === 'EMPLEADOR' ? 'Al empleador' : 'A los trabajadores') },
              { label: 'Calidad', render: (c) => `${etiqueta(c.calidad)}${c.cargocomite ? ` · ${etiqueta(c.cargocomite)}` : ''}` },
              { label: 'Última reunión', render: (c) => fd(c.ultimareunion) },
            ]} />
        </Card>
      )}

      <Card>
        <CardHeader icon="handshake" title="Convivencia laboral">
          <Btn small variant="secondary" icon="report" onClick={() => setNuevaQueja(true)}>Presentar una queja</Btn>
        </CardHeader>
        <p style={{ fontSize: 12.5, color: '#475569', marginTop: 0 }}>
          Si eres víctima de acoso laboral puedes presentar tu queja al Comité de Convivencia. Es estrictamente confidencial: solo la conocen los integrantes vigentes del Comité de Convivencia Laboral.
        </p>
        <Avisos avisos={avisos} />
        <Tabla cargando={quejas.isLoading} filas={quejas.data ?? []} clave={(x) => x.idqueja} onFila={(x) => setVerQueja(x.idqueja)} vacio="No has presentado quejas"
          columnas={[
            { label: 'Número', render: (x) => <b>{x.numero}</b> },
            { label: 'Presentada', render: (x) => fd(x.fecharecepcion) },
            { label: 'Modalidad', render: (x) => etiqueta(x.modalidad) },
            { label: 'Etapa', render: (x) => <Badge tone={x.estado === 'CERRADA' ? 'gray' : 'blue'}>{etapaQueja(x.estado)}</Badge> },
            { label: 'Resultado', render: (x) => (x.resultado ? etiqueta(x.resultado) : '—') },
          ]} />
      </Card>

      {responder && <ResponderEncuestaModal encuesta={responder} onClose={() => setResponder(null)} onOk={() => { setResponder(null); onOk('Gracias por responder'); }} />}
      {nuevaQueja && (
        <Modal titulo="Presentar queja de acoso laboral" onClose={() => setNuevaQueja(false)} ancho={720}>
          <FormQueja autoservicio onCancel={() => setNuevaQueja(false)} onSaved={(r) => {
            setNuevaQueja(false); setAvisos(r.avisos ?? []); qc.invalidateQueries({ queryKey: ['gh', 'mi', 'quejas'] }); onOk(`Queja ${r.numero} presentada`);
          }} />
        </Modal>
      )}
      {verQueja && <MiQuejaModal idqueja={verQueja} onClose={() => setVerQueja(null)} />}
      {votar && <VotarEleccionModal eleccion={votar} onClose={() => setVotar(null)} onOk={() => { setVotar(null); qc.invalidateQueries({ queryKey: ['gh', 'mi', 'elecciones'] }); onOk('Tu voto secreto fue registrado'); }} />}
      {actoInseguro && <ReportarActoModal onClose={() => setActoInseguro(false)} onOk={() => { setActoInseguro(false); onOk('Reporte enviado al equipo de SG-SST'); }} />}
    </>
  );
}

function VotarEleccionModal({ eleccion, onClose, onOk }: { eleccion: EleccionAbierta; onClose: () => void; onOk: () => void }) {
  const [candidatoid, setCandidato] = useState<number | null>(null);
  const m = useMutation({
    mutationFn: () => gh.post(`/mi/elecciones/${eleccion.idconvocatoria}/votar`, { candidatoid }),
    onSuccess: onOk,
  });
  return (
    <Modal titulo={`Votación secreta · ${eleccion.titulo}`} onClose={onClose} ancho={480}>
      {m.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(m.error) }} />}
      <p style={{ fontSize: 12.5, color: '#64748b', marginTop: 0 }}>Tu voto es completamente secreto y único: el sistema registra tu participación por separado de tu elección.</p>
      <div style={{ display: 'grid', gap: 8 }}>
        {eleccion.candidatos.map((c) => (
          <label key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', border: `1px solid ${candidatoid === c.id ? '#2563eb' : '#e2e8f0'}`, borderRadius: 8, cursor: 'pointer' }}>
            <input type="radio" name="candidato" checked={candidatoid === c.id} onChange={() => setCandidato(c.id)} />
            <div><b>{c.nombre}</b>{c.cargo && <div style={{ fontSize: 12, color: '#64748b' }}>{c.cargo}</div>}</div>
          </label>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="how_to_vote" disabled={!candidatoid || m.isPending} onClick={() => m.mutate()}>Confirmar voto</Btn>
      </div>
    </Modal>
  );
}

function ReportarActoModal({ onClose, onOk }: { onClose: () => void; onOk: () => void }) {
  const [tipo, setTipo] = useState('CONDICION_INSEGURA');
  const [anonimo, setAnonimo] = useState(true);
  const [sede, setSede] = useState('');
  const [area, setArea] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const m = useMutation({
    mutationFn: () => gh.post('/mi/actos-inseguros', { tipo, anonimo, sede, area, descripcion }),
    onSuccess: onOk,
  });
  return (
    <Modal titulo="Reportar acto o condición insegura" onClose={onClose} ancho={520}>
      {m.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(m.error) }} />}
      <Field label="Tipo de reporte" required>
        <Select value={tipo} onChange={setTipo} opciones={[
          { value: 'CONDICION_INSEGURA', label: 'Condición insegura (instalaciones, equipos, bus)' },
          { value: 'ACTO_INSEGURO', label: 'Acto inseguro (procedimiento o práctica riesgosa)' },
        ]} />
      </Field>
      <Field label="Sede / Terminal / Bus"><Input value={sede} onChange={(e) => setSede(e.target.value)} placeholder="Ej: Terminal Pasto, Bus 412…" /></Field>
      <Field label="Área"><Input value={area} onChange={(e) => setArea(e.target.value)} placeholder="Ej: Taller, Taquilla, Ruta…" /></Field>
      <Field label="Descripción detallada" required><TextoLargo value={descripcion} onChange={(e) => setDescripcion(e.target.value)} maxLength={2000} /></Field>
      <Check checked={anonimo} onChange={setAnonimo} label="Enviar de forma anónima (no se guardará mi nombre)" />
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="send" disabled={!descripcion.trim() || m.isPending} onClick={() => m.mutate()}>Enviar reporte</Btn>
      </div>
    </Modal>
  );
}

function ResponderEncuestaModal({ encuesta, onClose, onOk }: { encuesta: EncuestaPendiente; onClose: () => void; onOk: () => void }) {
  const qc = useQueryClient();
  const [resp, setResp] = useState<Record<string, number | string>>({});
  const faltan = encuesta.preguntas.filter((p) => p.tipo === 'ESCALA' && !resp[p.id]).length;
  const mut = useMutation({
    mutationFn: () => gh.post(`/mi/encuestas/${encuesta.idencuesta}/responder`, { respuestas: resp }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'mi', 'encuestas'] }); onOk(); },
  });
  return (
    <Modal titulo={encuesta.titulo} onClose={onClose} ancho={760}>
      {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
      <p style={{ fontSize: 13, color: '#475569', marginTop: 0 }}>
        {encuesta.descripcion ?? 'Tus respuestas son anónimas: nadie puede ver qué respondiste tú.'} Califica de 1 (muy en desacuerdo) a 5 (muy de acuerdo).
      </p>
      {encuesta.preguntas.map((p, i) => (
        <div key={p.id} style={{ padding: '8px 0', borderBottom: '1px solid #f1f5f9' }}>
          <div style={{ fontSize: 13, marginBottom: 6 }}>{i + 1}. {p.texto}</div>
          {p.tipo === 'ESCALA' ? (
            <div style={{ display: 'flex', gap: 6 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" onClick={() => setResp({ ...resp, [p.id]: n })}
                  style={{ width: 40, height: 34, borderRadius: 8, border: '1px solid #cbd5e1', cursor: 'pointer', fontWeight: 700, fontFamily: 'inherit',
                    background: resp[p.id] === n ? '#0D3B8E' : 'white', color: resp[p.id] === n ? 'white' : '#334155' }}>{n}</button>
              ))}
            </div>
          ) : (
            <Field label=""><TextoLargo rows={2} value={String(resp[p.id] ?? '')} onChange={(e) => setResp({ ...resp, [p.id]: e.target.value })} /></Field>
          )}
        </div>
      ))}
      <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 8, marginTop: 14 }}>
        {faltan > 0 && <span style={{ fontSize: 12, color: '#64748b' }}>Faltan {faltan} preguntas</span>}
        <Btn variant="secondary" onClick={onClose}>Después</Btn>
        <Btn disabled={faltan > 0 || mut.isPending} onClick={() => mut.mutate()}>Enviar respuestas</Btn>
      </div>
    </Modal>
  );
}

function MiQuejaModal({ idqueja, onClose }: { idqueja: number; onClose: () => void }) {
  const q = useQuery({
    queryKey: ['gh', 'mi', 'queja', idqueja],
    queryFn: () => gh.get<MiQueja & { hechos: string; senalado: string; conclusion: string | null; plazos: { limiteTotal: string }; actuaciones: { etapa: string; fecha: string }[] }>(`/mi/quejas-convivencia/${idqueja}`),
  });
  const x = q.data;
  return (
    <Modal titulo={x ? `Queja ${x.numero}` : 'Queja'} onClose={onClose} ancho={680}>
      {!x ? <p>{q.error ? errorMsg(q.error) : 'Cargando…'}</p> : (
        <div style={{ display: 'grid', gap: 10, fontSize: 13 }}>
          <div><Badge tone={x.estado === 'CERRADA' ? 'gray' : 'blue'}>{etapaQueja(x.estado)}</Badge> · Presentada el {fd(x.fecharecepcion)} · {etiqueta(x.modalidad)}</div>
          <div><b>Persona señalada:</b> {x.senalado}</div>
          <div><b>Hechos:</b><div style={{ whiteSpace: 'pre-wrap' }}>{x.hechos}</div></div>
          {x.estado !== 'CERRADA' && <div style={{ color: '#475569' }}>El comité debe tramitarla a más tardar el {fd(x.plazos.limiteTotal)}.</div>}
          {x.resultado && <div><b>Resultado:</b> {etiqueta(x.resultado)}{x.conclusion && <div style={{ whiteSpace: 'pre-wrap' }}>{x.conclusion}</div>}</div>}
          <Tabla filas={x.actuaciones} clave={(a) => `${a.etapa}-${a.fecha}-${x.actuaciones.indexOf(a)}`} columnas={[
            { label: 'Fecha', render: (a) => fd(a.fecha) }, { label: 'Etapa', render: (a) => etapaQueja(a.etapa) },
          ]} />
        </div>
      )}
    </Modal>
  );
}
