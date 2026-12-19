/* eslint-disable react-refresh/only-export-components */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { gh, type ExcepcionPesv, type Habilitacion, type InspeccionPreoperacional, type MiPreoperacional } from '../../../infrastructure/services/gestionHumanaApi';
import {
  Alerta, Badge, Btn, Card, CardHeader, Field, Grid, Input, Modal, Select, SubirArchivo, Tabla, TextoLargo, VerArchivo, errorMsg, fd, hoyCO, sumarDiasISO, useMensaje,
} from './ghUi';

const RESULTADO = { APTO: ['Apto', 'green'], CON_FALLAS: ['Con fallas', 'amber'], NO_APTO: ['No puede salir', 'red'] } as const;
export const ResultadoInspeccion = ({ v }: { v: keyof typeof RESULTADO }) => <Badge tone={RESULTADO[v][1]}>{RESULTADO[v][0]}</Badge>;

// ── Excepciones al bloqueo de despacho ──────────────────────────────────
export function Excepciones() {
  const qc = useQueryClient();
  const m = useMensaje();
  const q = useQuery({ queryKey: ['gh', 'pesv', 'excepciones'], queryFn: () => gh.get<ExcepcionPesv[]>('/pesv/excepciones') });
  const revocar = useMutation({
    mutationFn: (id: number) => gh.patch(`/pesv/excepciones/${id}/revocar`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'pesv'] }); m.ok('Excepción revocada'); },
    onError: (e) => m.err(e),
  });
  return (
    <Card>
      <CardHeader icon="gpp_maybe" title="Excepciones autorizadas" />
      <Alerta msg={m.msg} onClose={m.cerrar} />
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(x) => x.idexcepcion} vacio="No se han autorizado excepciones"
        columnas={[
          { label: 'Conductor', render: (x) => <>{x.empleado}<div style={{ fontSize: 11.5, color: '#64748b' }}>{x.documento}</div></> },
          { label: 'Vigencia', render: (x) => `${fd(x.fechadesde)} a ${fd(x.fechahasta)}` },
          { label: 'Requisito pendiente', render: (x) => <span style={{ fontSize: 12.5 }}>{x.motivos}</span> },
          { label: 'Justificación', render: (x) => <span style={{ fontSize: 12.5 }}>{x.justificacion}</span> },
          { label: 'Autorizó', render: (x) => x.autorizo || '—' },
          { label: 'Soporte', render: (x) => <VerArchivo url={x.soporteurl} /> },
          {
            label: 'Estado', render: (x) => x.vigente
              ? <><Badge tone="amber">Vigente</Badge> <Btn small variant="ghost" disabled={revocar.isPending} onClick={() => { if (window.confirm('¿Revocar la excepción? El conductor vuelve a quedar inhabilitado.')) revocar.mutate(x.idexcepcion); }}>Revocar</Btn></>
              : <Badge tone="gray">{x.revocada ? 'Revocada' : 'Terminada'}</Badge>,
          },
        ]} />
      <p style={{ fontSize: 12, color: '#64748b', padding: '0 16px 12px', margin: '8px 0 0' }}>
        Se autorizan desde Conductores, en el detalle de un conductor inhabilitado. No aplican a licencia, pruebas positivas, contrato, ausencias ni conceptos médicos no aptos.
      </p>
    </Card>
  );
}

/** ¿Los bloqueos del conductor admiten una excepción? */
export const admiteExcepcion = (h: Habilitacion) => {
  const bloqueos = h.checks.filter((c) => c.estado === 'BLOQUEO');
  return bloqueos.length > 0 && bloqueos.every((c) => !c.absoluto);
};

export function ExcepcionModal({ h, onClose, onOk }: { h: Habilitacion; onClose: () => void; onOk: () => void }) {
  const qc = useQueryClient();
  const hoy = hoyCO();
  const [f, setF] = useState({ fechadesde: h.fecha > hoy ? h.fecha : hoy, fechahasta: h.fecha > hoy ? h.fecha : hoy, justificacion: '', soporteurl: null as string | null });
  const guardar = useMutation({
    mutationFn: () => gh.post('/pesv/excepciones', { ...f, idempleado: h.idempleado }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'pesv'] }); onOk(); },
  });
  return (
    <Modal titulo={`Autorizar excepción · ${h.nombrecompleto}`} onClose={onClose} ancho={600}>
      {guardar.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(guardar.error) }} />}
      <ul style={{ margin: '0 0 12px 18px', padding: 0, fontSize: 13, color: '#b91c1c' }}>
        {h.checks.filter((c) => c.estado === 'BLOQUEO').map((c) => <li key={c.codigo}>{c.nombre}: {c.detalle}</li>)}
      </ul>
      <Grid cols={2}>
        <Field label="Desde" required><Input type="date" min={hoy} value={f.fechadesde} onChange={(e) => setF({ ...f, fechadesde: e.target.value })} /></Field>
        <Field label="Hasta" required><Input type="date" min={f.fechadesde} value={f.fechahasta} onChange={(e) => setF({ ...f, fechahasta: e.target.value })} /></Field>
      </Grid>
      <Field label="Justificación" required style={{ marginTop: 10 }}><TextoLargo maxLength={500} value={f.justificacion} onChange={(e) => setF({ ...f, justificacion: e.target.value })} /></Field>
      <Field label="Soporte" style={{ marginTop: 10 }}><SubirArchivo value={f.soporteurl} onChange={(v) => setF({ ...f, soporteurl: v })} idempleado={h.idempleado} /></Field>
      <p style={{ fontSize: 12, color: '#b45309' }}>Queda registrada a su nombre como evidencia del PESV.</p>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="gpp_maybe" disabled={guardar.isPending || f.justificacion.trim().length < 20 || !f.fechadesde || !f.fechahasta} onClick={() => guardar.mutate()}>Autorizar</Btn>
      </div>
    </Modal>
  );
}

// ── Inspecciones preoperacionales ───────────────────────────────────────
export function Preoperacionales() {
  const [desde, setDesde] = useState(sumarDiasISO(hoyCO(), -7));
  const [hasta, setHasta] = useState(hoyCO());
  const [resultado, setResultado] = useState('');
  const q = useQuery({
    queryKey: ['gh', 'pesv', 'preoperacionales', desde, hasta, resultado], enabled: !!desde && !!hasta,
    queryFn: () => gh.get<InspeccionPreoperacional[]>('/pesv/preoperacionales', { desde, hasta, resultado }),
  });
  return (
    <Card>
      <CardHeader icon="build_circle" title="Inspecciones preoperacionales">
        <Input type="date" title="Desde" value={desde} max={hasta} onChange={(e) => setDesde(e.target.value)} style={{ width: 150 }} />
        <Input type="date" title="Hasta" value={hasta} max={hoyCO()} onChange={(e) => setHasta(e.target.value)} style={{ width: 150 }} />
        <div style={{ width: 180 }}>
          <Select value={resultado} onChange={setResultado} vacio="Todos los resultados" opciones={Object.entries(RESULTADO).map(([value, [label]]) => ({ value, label }))} />
        </div>
      </CardHeader>
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(x) => x.idpreoperacional} vacio="Sin inspecciones en estas fechas"
        columnas={[
          { label: 'Fecha', render: (x) => `${fd(x.fecha)} ${x.hora}` },
          { label: 'Bus', render: (x) => <>{x.placa}{x.numeromovil && <div style={{ fontSize: 11.5, color: '#64748b' }}>Móvil {x.numeromovil}</div>}</> },
          { label: 'Conductor', render: (x) => x.empleado },
          { label: 'Kilometraje', align: 'right', render: (x) => x.kilometraje?.toLocaleString('es-CO') ?? '—' },
          { label: 'Resultado', render: (x) => <ResultadoInspeccion v={x.resultado} /> },
          { label: 'Fallas', render: (x) => <span style={{ fontSize: 12.5 }}>{x.fallas.join(', ') || '—'}{x.observacion && <div style={{ color: '#64748b' }}>{x.observacion}</div>}</span> },
          { label: 'Foto', render: (x) => <VerArchivo url={x.fotourl} /> },
        ]} />
      <p style={{ fontSize: 12, color: '#64748b', padding: '0 16px 12px', margin: '8px 0 0' }}>Los conductores la registran desde su perfil, en Mi Gestión Humana.</p>
    </Card>
  );
}

// ── Autoservicio del conductor ──────────────────────────────────────────
const OPCIONES = [['BIEN', 'Bien', '#15803d'], ['MAL', 'Mal', '#b91c1c'], ['NO_APLICA', 'N/A', '#64748b']] as const;

/** Inspección diaria del bus antes de salir. Solo aparece si el usuario es conductor. */
export function MiInspeccion({ onOk }: { onOk: (t: string) => void }) {
  const [abierta, setAbierta] = useState(false);
  const q = useQuery({ queryKey: ['gh', 'mi', 'preoperacional'], retry: false, queryFn: () => gh.get<MiPreoperacional>('/mi/preoperacional') });
  if (!q.data?.esconductor) return null;
  const d = q.data;
  const deHoy = d.inspecciones.filter((x) => x.fecha === hoyCO());
  return (
    <Card>
      <CardHeader icon="build_circle" title="Inspección preoperacional">
        {d.vehiculos.length > 0 && <Btn small icon="checklist" onClick={() => setAbierta(true)}>{deHoy.length ? 'Registrar otra' : 'Registrar la de hoy'}</Btn>}
      </CardHeader>
      {!d.vehiculos.length && <p style={{ fontSize: 13, color: '#475569', padding: '0 16px' }}>Hoy no tienes un bus asignado.</p>}
      {d.vehiculos.length > 0 && !deHoy.length && <p style={{ fontSize: 13, color: '#b45309', padding: '0 16px' }}>Aún no has registrado la inspección de hoy. Hazla antes de salir.</p>}
      <Tabla filas={d.inspecciones.slice(0, 10)} clave={(x) => x.idpreoperacional} vacio="Sin inspecciones en los últimos 30 días"
        columnas={[
          { label: 'Fecha', render: (x) => `${fd(x.fecha)} ${x.hora}` },
          { label: 'Bus', render: (x) => x.placa },
          { label: 'Resultado', render: (x) => <ResultadoInspeccion v={x.resultado} /> },
          { label: 'Fallas', render: (x) => x.fallas.join(', ') || '—' },
        ]} />
      {abierta && <InspeccionModal d={d} onClose={() => setAbierta(false)} onOk={(t) => { setAbierta(false); onOk(t); }} />}
    </Card>
  );
}

function InspeccionModal({ d, onClose, onOk }: { d: MiPreoperacional; onClose: () => void; onOk: (t: string) => void }) {
  const qc = useQueryClient();
  const [idvehiculo, setVehiculo] = useState(d.vehiculos.length === 1 ? String(d.vehiculos[0].idvehiculo) : '');
  const [kilometraje, setKm] = useState('');
  const [items, setItems] = useState<Record<string, string>>({});
  const [observacion, setObservacion] = useState('');
  const [fotourl, setFoto] = useState<string | null>(null);
  const guardar = useMutation({
    mutationFn: () => gh.post<{ resultado: keyof typeof RESULTADO }>('/mi/preoperacional', { idvehiculo: Number(idvehiculo), kilometraje: Number(kilometraje), items, observacion: observacion || null, fotourl }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['gh', 'mi', 'preoperacional'] });
      onOk(r.resultado === 'NO_APTO' ? 'Inspección registrada: el bus NO puede salir. Avisa a despacho.' : 'Inspección registrada');
    },
  });
  const malos = d.puntos.filter((p) => items[p.codigo] === 'MAL');
  const faltan = d.puntos.filter((p) => !items[p.codigo]).length;
  const critico = malos.some((p) => p.critico);
  return (
    <Modal titulo="Inspección antes de salir" onClose={onClose} ancho={600}>
      {guardar.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(guardar.error) }} />}
      <Grid cols={2}>
        <Field label="Bus" required>
          <Select value={idvehiculo} vacio="Seleccione…" onChange={setVehiculo} opciones={d.vehiculos.map((v) => ({ value: String(v.idvehiculo), label: `${v.placa}${v.numeromovil ? ` · móvil ${v.numeromovil}` : ''}` }))} />
        </Field>
        <Field label="Kilometraje" required><Input type="number" min={0} inputMode="numeric" value={kilometraje} onChange={(e) => setKm(e.target.value)} /></Field>
      </Grid>
      <div style={{ margin: '14px 0' }}>
        {d.puntos.map((p) => (
          <div key={p.codigo} role="radiogroup" aria-label={p.nombre}
            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '8px 0', borderBottom: '1px solid #f1f5f9' }}>
            <span style={{ fontSize: 13.5, flex: '1 1 200px' }}>{p.nombre}</span>
            <span style={{ display: 'flex', gap: 6 }}>
              {OPCIONES.map(([v, l, color]) => {
                const activo = items[p.codigo] === v;
                return (
                  <button key={v} type="button" role="radio" aria-checked={activo} onClick={() => setItems((s) => ({ ...s, [p.codigo]: v }))}
                    style={{ minWidth: 54, padding: '8px 10px', borderRadius: 7, fontFamily: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer', border: `1px solid ${activo ? color : '#cbd5e1'}`, background: activo ? color : 'white', color: activo ? 'white' : '#334155' }}>{l}</button>
                );
              })}
            </span>
          </div>
        ))}
      </div>
      {critico && <Alerta msg={{ tipo: 'err', texto: 'Con esta falla el bus no puede salir. Avisa a despacho de inmediato.' }} />}
      <Field label="Describe las fallas" required={malos.length > 0}><TextoLargo maxLength={500} value={observacion} onChange={(e) => setObservacion(e.target.value)} /></Field>
      <Field label="Foto" style={{ marginTop: 10 }}><SubirArchivo propio value={fotourl} onChange={setFoto} etiquetaBtn="Adjuntar foto" /></Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 8, marginTop: 14 }}>
        {faltan > 0 && <span style={{ fontSize: 12.5, color: '#64748b' }}>Faltan {faltan} puntos</span>}
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="save" disabled={guardar.isPending || !idvehiculo || kilometraje === '' || faltan > 0 || (malos.length > 0 && !observacion.trim())} onClick={() => guardar.mutate()}>Registrar</Btn>
      </div>
    </Modal>
  );
}
