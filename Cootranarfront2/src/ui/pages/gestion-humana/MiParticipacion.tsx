import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { gh } from '../../../infrastructure/services/gestionHumanaApi';
import { Alerta, Avisos, Badge, Btn, Card, CardHeader, Field, Modal, Tabla, TextoLargo, errorMsg, etiqueta, fd } from './ghUi';
import { FormQueja, etapaQueja } from './ComitesPage';

/** Autoservicio: comités que integro, encuestas de clima, bienestar y mis quejas de convivencia. */
interface MiComite { idcomite: number; tipo: string; nombre: string; fechainicio: string; fechafin: string; representa: string; calidad: string; cargocomite: string | null; ultimareunion: string | null }
interface Pregunta { id: string; texto: string; dimension: string; tipo: 'ESCALA' | 'TEXTO' }
interface EncuestaPendiente { idencuesta: number; titulo: string; descripcion: string | null; preguntas: Pregunta[]; fechafin: string }
interface Proxima { idactividad: number; nombre: string; categoria: string; fecha: string; lugar: string | null; descripcion: string | null }
interface MiQueja { idqueja: number; numero: string; modalidad: string; fecharecepcion: string; estado: string; resultado: string | null; fechacierre: string | null }

export function MiParticipacion({ onOk }: { onOk: (t: string) => void }) {
  const comites = useQuery({ queryKey: ['gh', 'mi', 'comites'], queryFn: () => gh.get<MiComite[]>('/mi/comites') });
  const encuestas = useQuery({ queryKey: ['gh', 'mi', 'encuestas'], queryFn: () => gh.get<EncuestaPendiente[]>('/mi/encuestas') });
  const proximas = useQuery({ queryKey: ['gh', 'mi', 'bienestar'], queryFn: () => gh.get<Proxima[]>('/mi/bienestar') });
  const quejas = useQuery({ queryKey: ['gh', 'mi', 'quejas'], queryFn: () => gh.get<MiQueja[]>('/mi/quejas-convivencia') });
  const [responder, setResponder] = useState<EncuestaPendiente | null>(null);
  const [nuevaQueja, setNuevaQueja] = useState(false);
  const [verQueja, setVerQueja] = useState<number | null>(null);
  const [avisos, setAvisos] = useState<string[]>([]);
  const qc = useQueryClient();

  return (
    <>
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
          ]} />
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
          Si eres víctima de acoso laboral puedes presentar tu queja al Comité de Convivencia. Es confidencial: solo la conocen el comité y Gestión Humana.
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
    </>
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
