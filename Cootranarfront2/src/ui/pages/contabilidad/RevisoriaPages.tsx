import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Layout } from '../../components/layout/Layout';
import { cont } from '../../../infrastructure/services/contabilidadApi';
import {
  Alerta, Badge, Btn, Card, CardHeader, Field, FiltroFechas, Grid, MESES, Modal, Tabla, Valor,
  errorMsg, fecha, hoyCO, inicioMes, inputStyle, useMensaje, usePermisosContables,
} from './contUi';

/**
 * Revisoría fiscal (Principio #7: el revisor solo lee y dictamina).
 * - Excepciones: operaciones que merecen revisión; el revisor las marca como revisadas.
 * - Hallazgos: el revisor los registra, la administración responde con su plan y el revisor los cierra.
 * - Integridad y cierres: verificaciones automáticas del libro y visto bueno de los meses cerrados.
 */

const sel: React.CSSProperties = { padding: '7px 10px', borderRadius: 7, border: '1px solid #cbd5e1', fontFamily: 'inherit' };

// ── Excepciones ─────────────────────────────────────────────────────────────
export const RevisoriaExcepcionesPage = () => {
  const qc = useQueryClient();
  const m = useMensaje();
  const { esRevisor } = usePermisosContables();
  const [desde, setDesde] = useState(inicioMes());
  const [hasta, setHasta] = useState(hoyCO());
  const [tipo, setTipo] = useState('');
  const [estado, setEstado] = useState('PENDIENTES');
  const q = useQuery({
    queryKey: ['cont', 'revisoria', 'excepciones', desde, hasta, tipo, estado],
    queryFn: () => cont.get<any>('/revisoria/excepciones', { desde, hasta, tipo, estado }),
  });
  const marcar = useMutation({
    mutationFn: (referencia: string) => {
      const obs = window.prompt('Observación de la revisión (opcional):');
      if (obs === null) return Promise.resolve(null);
      return cont.post('/revisoria/excepciones/revisar', { referencias: [referencia], observacion: obs.trim() || undefined });
    },
    onSuccess: (r) => { if (r) { m.ok('Marcada como revisada'); qc.invalidateQueries({ queryKey: ['cont', 'revisoria'] }); } },
    onError: (e) => m.err(e),
  });
  const d = q.data;
  return (
    <Layout>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Card>
        <CardHeader icon="rule" title="Excepciones por revisar">
          <FiltroFechas desde={desde} hasta={hasta} onDesde={setDesde} onHasta={setHasta} />
          <select value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Tipo" style={sel}>
            <option value="">Todos los tipos</option>
            {(d?.resumen ?? []).map((r: any) => <option key={r.tipo} value={r.tipo}>{r.nombre} ({r.pendientes}/{r.total})</option>)}
          </select>
          <select value={estado} onChange={(e) => setEstado(e.target.value)} aria-label="Estado" style={sel}>
            <option value="PENDIENTES">Sin revisar</option>
            <option value="REVISADAS">Revisadas</option>
            <option value="">Todas</option>
          </select>
        </CardHeader>
        <Tabla cargando={q.isLoading} filas={d?.items ?? []} clave={(x: any) => x.referencia} vacio="No hay excepciones en el rango" columnas={[
          { label: 'Fecha', render: (x: any) => fecha(x.fecha, false) },
          { label: 'Tipo', render: (x: any) => <Badge tone="blue">{x.nombretipo}</Badge> },
          { label: 'Descripción', render: (x: any) => <span style={{ fontSize: 12.5 }}>{x.descripcion}</span> },
          { label: 'Valor', align: 'right', render: (x: any) => (x.valor === null ? '—' : <Valor v={x.valor} />) },
          { label: 'Usuario', render: (x: any) => x.usuario ?? '—' },
          { label: 'Revisión', render: (x: any) => (x.revision
            ? <span style={{ fontSize: 12 }}><Badge tone="green">Revisada</Badge> {x.revision.revisor ?? ''}{x.revision.observacion ? ` · ${x.revision.observacion}` : ''}</span>
            : esRevisor ? <Btn small icon="task_alt" disabled={marcar.isPending} onClick={() => marcar.mutate(x.referencia)}>Revisada</Btn> : <Badge tone="amber">Sin revisar</Badge>) },
        ]} />
      </Card>
    </Layout>
  );
};

// ── Hallazgos ───────────────────────────────────────────────────────────────
const RIESGO: Record<string, 'red' | 'amber' | 'gray'> = { ALTO: 'red', MEDIO: 'amber', BAJO: 'gray' };
const ESTADO_H: Record<string, 'amber' | 'blue' | 'green'> = { ABIERTO: 'amber', RESPONDIDO: 'blue', CERRADO: 'green' };

export const RevisoriaHallazgosPage = () => {
  const qc = useQueryClient();
  const m = useMensaje();
  const { esRevisor, puedeContabilizar } = usePermisosContables();
  const [estado, setEstado] = useState('');
  const [nuevo, setNuevo] = useState(false);
  const [responder, setResponder] = useState<any | null>(null);
  const [ver, setVer] = useState<any | null>(null);
  const q = useQuery({ queryKey: ['cont', 'revisoria', 'hallazgos', estado], queryFn: () => cont.get<any[]>('/revisoria/hallazgos', { estado }) });
  const inv = () => qc.invalidateQueries({ queryKey: ['cont', 'revisoria'] });
  const cerrar = useMutation({
    mutationFn: (h: any) => {
      const obs = window.prompt(`Cerrar el hallazgo «${h.titulo}». ¿Cómo verificó que se corrigió?`);
      if (!obs?.trim()) return Promise.resolve(null);
      return cont.patch(`/revisoria/hallazgos/${h.idhallazgo}/cerrar`, { observacion: obs.trim() });
    },
    onSuccess: (r) => { if (r) { m.ok('Hallazgo cerrado'); inv(); } },
    onError: (e) => m.err(e),
  });
  return (
    <Layout>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Card>
        <CardHeader icon="find_in_page" title="Hallazgos del revisor fiscal">
          <select value={estado} onChange={(e) => setEstado(e.target.value)} aria-label="Estado" style={sel}>
            <option value="">Todos</option><option value="ABIERTO">Abiertos</option><option value="RESPONDIDO">Respondidos</option><option value="CERRADO">Cerrados</option>
          </select>
          {esRevisor && <Btn icon="add" onClick={() => setNuevo(true)}>Nuevo hallazgo</Btn>}
        </CardHeader>
        <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(h: any) => h.idhallazgo} vacio="Sin hallazgos registrados" onFila={setVer} columnas={[
          { label: 'Fecha', render: (h: any) => fecha(h.fechacreacion, false) },
          { label: 'Riesgo', render: (h: any) => <Badge tone={RIESGO[h.riesgo]}>{h.riesgo}</Badge> },
          { label: 'Hallazgo', render: (h: any) => <div><b>{h.titulo}</b><div style={{ fontSize: 12, color: '#64748b' }}>{h.area}</div></div> },
          { label: 'Estado', render: (h: any) => <span><Badge tone={ESTADO_H[h.estado]}>{h.estado}</Badge>{h.vencido && <> <Badge tone="red">Vencido</Badge></>}</span> },
          { label: 'Compromiso', render: (h: any) => (h.fechacompromiso ? `${fecha(h.fechacompromiso, false)}${h.responsable ? ` · ${h.responsable}` : ''}` : '—') },
          { label: '', align: 'right', render: (h: any) => (
            <span style={{ display: 'inline-flex', gap: 6 }} onClick={(e) => e.stopPropagation()}>
              {puedeContabilizar && h.estado !== 'CERRADO' && <Btn small variant="secondary" icon="reply" onClick={() => setResponder(h)}>{h.estado === 'RESPONDIDO' ? 'Actualizar respuesta' : 'Responder'}</Btn>}
              {esRevisor && h.estado !== 'CERRADO' && <Btn small icon="done_all" disabled={cerrar.isPending} onClick={() => cerrar.mutate(h)}>Cerrar</Btn>}
            </span>
          ) },
        ]} />
      </Card>
      {nuevo && <NuevoHallazgo onClose={() => setNuevo(false)} onOk={() => { setNuevo(false); m.ok('Hallazgo registrado: se avisó a la administración'); inv(); }} />}
      {responder && <ResponderHallazgo h={responder} onClose={() => setResponder(null)} onOk={() => { setResponder(null); m.ok('Respuesta registrada'); inv(); }} />}
      {ver && (
        <Modal titulo={ver.titulo} onClose={() => setVer(null)}>
          <div style={{ display: 'grid', gap: 10, fontSize: 13.5 }}>
            <div><b>Descripción:</b> {ver.descripcion}</div>
            {ver.recomendacion && <div><b>Recomendación:</b> {ver.recomendacion}</div>}
            {ver.respuesta && <div><b>Respuesta de la administración</b> ({ver.respondidopor ?? ''}, {fecha(ver.fecharespuesta)}): {ver.respuesta}</div>}
            {ver.plan && <div><b>Plan de acción:</b> {ver.plan}</div>}
            {ver.observacioncierre && <div><b>Cierre</b> ({fecha(ver.fechacierre)}): {ver.observacioncierre}</div>}
          </div>
        </Modal>
      )}
    </Layout>
  );
};

function NuevoHallazgo({ onClose, onOk }: { onClose: () => void; onOk: () => void }) {
  const [f, setF] = useState({ titulo: '', area: '', riesgo: 'MEDIO', descripcion: '', recomendacion: '' });
  const [err, setErr] = useState<string | null>(null);
  const g = useMutation({ mutationFn: () => cont.post('/revisoria/hallazgos', f), onSuccess: onOk, onError: (e) => setErr(errorMsg(e)) });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal titulo="Nuevo hallazgo" onClose={onClose}>
      {err && <Alerta msg={{ tipo: 'err', texto: err }} onClose={() => setErr(null)} />}
      <Grid cols={3}>
        <Field label="Título" required style={{ gridColumn: 'span 2' }}><input value={f.titulo} onChange={set('titulo')} maxLength={200} style={inputStyle} /></Field>
        <Field label="Riesgo" required>
          <select value={f.riesgo} onChange={set('riesgo')} style={inputStyle}><option>ALTO</option><option>MEDIO</option><option>BAJO</option></select>
        </Field>
        <Field label="Área" required><input value={f.area} onChange={set('area')} maxLength={60} placeholder="Tesorería, Nómina, Caja…" style={inputStyle} /></Field>
      </Grid>
      <Field label="Descripción" required><textarea value={f.descripcion} onChange={set('descripcion')} rows={4} maxLength={4000} style={{ ...inputStyle, resize: 'vertical' }} /></Field>
      <Field label="Recomendación"><textarea value={f.recomendacion} onChange={set('recomendacion')} rows={2} maxLength={2000} style={{ ...inputStyle, resize: 'vertical' }} /></Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
        <Btn icon="save" disabled={g.isPending || !f.titulo.trim() || !f.area.trim() || !f.descripcion.trim()} onClick={() => g.mutate()}>Registrar</Btn>
      </div>
    </Modal>
  );
}

function ResponderHallazgo({ h, onClose, onOk }: { h: any; onClose: () => void; onOk: () => void }) {
  const [f, setF] = useState({ respuesta: h.respuesta ?? '', plan: h.plan ?? '', responsable: h.responsable ?? '', fechacompromiso: h.fechacompromiso ?? '' });
  const [err, setErr] = useState<string | null>(null);
  const g = useMutation({ mutationFn: () => cont.patch(`/revisoria/hallazgos/${h.idhallazgo}/responder`, f), onSuccess: onOk, onError: (e) => setErr(errorMsg(e)) });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal titulo={`Responder: ${h.titulo}`} onClose={onClose}>
      {err && <Alerta msg={{ tipo: 'err', texto: err }} onClose={() => setErr(null)} />}
      <p style={{ margin: '0 0 10px', fontSize: 13, color: '#475569' }}>{h.descripcion}</p>
      <Field label="Respuesta" required><textarea value={f.respuesta} onChange={set('respuesta')} rows={3} maxLength={2000} style={{ ...inputStyle, resize: 'vertical' }} /></Field>
      <Field label="Plan de acción"><textarea value={f.plan} onChange={set('plan')} rows={2} maxLength={2000} style={{ ...inputStyle, resize: 'vertical' }} /></Field>
      <Grid cols={2}>
        <Field label="Responsable"><input value={f.responsable} onChange={set('responsable')} maxLength={120} style={inputStyle} /></Field>
        <Field label="Fecha de compromiso"><input type="date" value={f.fechacompromiso} onChange={set('fechacompromiso')} style={inputStyle} /></Field>
      </Grid>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
        <Btn icon="send" disabled={g.isPending || !f.respuesta.trim()} onClick={() => g.mutate()}>Guardar respuesta</Btn>
      </div>
    </Modal>
  );
}

// ── Integridad y cierres ────────────────────────────────────────────────────
export const RevisoriaIntegridadPage = () => {
  const qc = useQueryClient();
  const m = useMensaje();
  const { esRevisor } = usePermisosContables();
  const integ = useQuery({ queryKey: ['cont', 'revisoria', 'integridad'], queryFn: () => cont.get<any>('/revisoria/integridad') });
  const cierres = useQuery({ queryKey: ['cont', 'revisoria', 'cierres'], queryFn: () => cont.get<any[]>('/revisoria/cierres') });
  const [abierto, setAbierto] = useState<string | null>(null);
  const vb = useMutation({
    mutationFn: (p: any) => {
      const obs = window.prompt(`Visto bueno del cierre de ${MESES[p.mes - 1]} ${p.anio}. Observación (opcional):`);
      if (obs === null) return Promise.resolve(null);
      return cont.patch(`/periodos/${p.idperiodo}/visto-bueno`, obs.trim() ? { observacion: obs.trim() } : {});
    },
    onSuccess: (r) => { if (r) { m.ok('Visto bueno registrado'); qc.invalidateQueries({ queryKey: ['cont'] }); } },
    onError: (e) => m.err(e),
  });
  return (
    <Layout>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Card>
        <CardHeader icon="fact_check" title="Integridad del libro">
          {integ.data && <Badge tone={integ.data.ok ? 'green' : 'red'}>{integ.data.ok ? 'Todo cuadra' : 'Hay inconsistencias'}</Badge>}
          <Btn variant="ghost" icon="refresh" disabled={integ.isFetching} onClick={() => integ.refetch()}>Verificar de nuevo</Btn>
        </CardHeader>
        <Tabla cargando={integ.isLoading} filas={integ.data?.items ?? []} clave={(i: any) => i.clave} columnas={[
          { label: '', width: 34, render: (i: any) => <span className="material-symbols-outlined" style={{ fontSize: 20, color: i.ok ? '#15803d' : '#b91c1c' }}>{i.ok ? 'check_circle' : 'cancel'}</span> },
          { label: 'Verificación', render: (i: any) => (
            <div>
              <b>{i.titulo}</b>
              {abierto === i.clave && (
                <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 12.5 }}>
                  {i.muestra.map((x: any, n: number) => <li key={n}>{x.caso}{x.fecha ? ` · ${fecha(x.fecha, false)}` : ''}</li>)}
                </ul>
              )}
            </div>
          ) },
          { label: 'Casos', align: 'right', render: (i: any) => (i.ok ? '—' : <Badge tone="red">{i.cantidad}</Badge>) },
          { label: '', align: 'right', render: (i: any) => (!i.ok && i.muestra.length > 0
            ? <Btn small variant="ghost" icon={abierto === i.clave ? 'expand_less' : 'expand_more'} onClick={() => setAbierto(abierto === i.clave ? null : i.clave)}>Ver</Btn> : null) },
        ]} />
      </Card>
      <div style={{ height: 16 }} />
      <Card>
        <CardHeader icon="verified" title="Cierres mensuales y visto bueno" />
        <Tabla cargando={cierres.isLoading} filas={cierres.data ?? []} clave={(p: any) => p.idperiodo} vacio="No hay meses cerrados" columnas={[
          { label: 'Período', render: (p: any) => <b>{MESES[p.mes - 1]} {p.anio}</b> },
          { label: 'Cierre', render: (p: any) => (
            <span>{fecha(p.fechacierre)} · {p.cerradopornombre ?? ''} {p.tipocierre === 'CIERRE_FORZADO' && <Badge tone="amber">Forzado</Badge>}
              {p.motivocierre && <div style={{ fontSize: 12, color: '#64748b' }}>{p.motivocierre}</div>}</span>
          ) },
          { label: 'Reaperturas', align: 'right', render: (p: any) => (p.reaperturas ? <Badge tone="amber">{p.reaperturas}</Badge> : '0') },
          { label: 'Visto bueno', render: (p: any) => (p.fechavistobueno
            ? <span><Badge tone="green">{fecha(p.fechavistobueno, false)}</Badge> {p.vistobuenonombre ?? ''}{p.observacionrevisor && <div style={{ fontSize: 12, color: '#64748b' }}>{p.observacionrevisor}</div>}</span>
            : esRevisor ? <Btn small icon="verified" disabled={vb.isPending} onClick={() => vb.mutate(p)}>Dar visto bueno</Btn> : <Badge tone="amber">Pendiente</Badge>) },
        ]} />
      </Card>
    </Layout>
  );
};
