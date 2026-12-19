import { useEffect, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { gh, type Ausencia, type Paginado, type SaldoVacaciones, type TipoAusencia } from '../../../infrastructure/services/gestionHumanaApi';
import {
  Alerta, Btn, Badge, Field, Grid, Modal, Select, Input, TextoLargo, Check, EmpleadoPicker, SubirArchivo, VerArchivo, Estado,
  SaldoVacacionesView, errorMsg, etiqueta, fd, hoyCO, usePuedeGestionar,
} from './ghUi';

/** Tipos de ausencia: Gestión Humana usa /catalogos; el empleado, /mi/tipos-ausencia. */
export function useTiposAusencia(propio = false) {
  return useQuery({
    queryKey: ['gh', 'tipos-ausencia', propio],
    staleTime: 3600_000,
    queryFn: async () => propio ? gh.get<TipoAusencia[]>('/mi/tipos-ausencia') : (await gh.get('/catalogos')).tiposAusencia as TipoAusencia[],
  });
}

interface Calculo { fechainicio: string; fechafin: string; dias: number; diashabiles: number; horas: number | null; saldoVacaciones?: SaldoVacaciones }

/**
 * Registro de una ausencia.
 *  - propio: solicitud del empleado (autoservicio), queda SOLICITADA.
 *  - Gestión Humana: puede registrarla ya aprobada (y marcar vacaciones anticipadas).
 */
export function NuevaAusenciaModal({ propio = false, empleado, tipoInicial, onClose, onOk }: {
  propio?: boolean; empleado?: { idempleado: number; nombrecompleto: string } | null; tipoInicial?: string;
  onClose: () => void; onOk: (a: Ausencia) => void;
}) {
  const qc = useQueryClient();
  const tipos = useTiposAusencia(propio);
  const [emp, setEmp] = useState<{ idempleado: number; nombrecompleto: string } | null>(empleado ?? null);
  const [f, setF] = useState({
    tipo: tipoInicial ?? 'VACACIONES', subtipo: '', fechainicio: hoyCO(), fechafin: '', porDias: true, diashabiles: '15',
    horainicio: '', horafin: '', remunerado: true, diagnostico: '', entidad: '', numeroincapacidad: '', idausenciaorigen: '',
    soporteurl: '' as string | null, motivo: '', aprobar: !propio, anticipadas: false,
  });
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const t = tipos.data?.find((x) => x.codigo === f.tipo);
  const vacaciones = f.tipo === 'VACACIONES';
  const usaDias = vacaciones && f.porDias;
  const idemp = propio ? undefined : emp?.idempleado;

  const cuerpo = () => ({
    tipo: f.tipo, idempleado: idemp, fechainicio: f.fechainicio,
    fechafin: usaDias ? undefined : (f.fechafin || (f.tipo === 'PERMISO' ? f.fechainicio : undefined)),
    diashabiles: usaDias ? Number(f.diashabiles) : undefined,
    horainicio: f.tipo === 'PERMISO' && f.horainicio ? f.horainicio : undefined,
    horafin: f.tipo === 'PERMISO' && f.horafin ? f.horafin : undefined,
  });

  // Cálculo en vivo (días calendario/hábiles, fecha de regreso, saldo de vacaciones).
  const [calc, setCalc] = useState<Calculo | null>(null);
  const [calcError, setCalcError] = useState('');
  const clave = JSON.stringify(cuerpo());
  useEffect(() => {
    if (!f.fechainicio || (!propio && !emp) || (!usaDias && !f.fechafin && f.tipo !== 'PERMISO') || (usaDias && !Number(f.diashabiles))) { setCalc(null); return; }
    let vivo = true;
    const tm = setTimeout(async () => {
      try {
        const r = await gh.post<Calculo>(propio ? '/mi/ausencias/simular' : '/ausencias/simular', cuerpo());
        if (vivo) { setCalc(r); setCalcError(''); }
      } catch (e) { if (vivo) { setCalc(null); setCalcError(errorMsg(e)); } }
    }, 350);
    return () => { vivo = false; clearTimeout(tm); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, propio, emp]);

  // Incapacidades aprobadas del mismo tipo (para registrar una prórroga).
  const origenes = useQuery({
    queryKey: ['gh', 'origenes', propio, idemp, f.tipo],
    enabled: !!t?.incapacidad && (propio || !!idemp),
    queryFn: () => gh.get<Paginado<Ausencia>>(propio ? '/mi/ausencias' : '/ausencias', { idempleado: idemp, tipo: f.tipo, estado: 'APROBADA', limit: 20 }),
  });
  const elegirOrigen = async (v: string) => {
    set('idausenciaorigen')(v);
    const o = origenes.data?.items.find((x) => x.idausencia === Number(v));
    if (o) {
      const d = new Date(`${o.fechafin}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 1);
      setF((x) => ({ ...x, idausenciaorigen: v, fechainicio: d.toISOString().slice(0, 10), entidad: x.entidad || o.entidad || '' }));
      if (!propio && o.condiagnostico) {
        try {
          const detalle = await gh.get<Ausencia>(`/ausencias/${o.idausencia}`);
          setF((x) => ({ ...x, diagnostico: x.diagnostico || detalle.diagnostico || '' }));
        } catch { /* se digita a mano */ }
      }
    }
  };

  const guardar = useMutation({
    mutationFn: () => gh.post<Ausencia>(propio ? '/mi/ausencias' : '/ausencias', {
      ...cuerpo(),
      subtipo: f.subtipo || undefined, remunerado: f.tipo === 'PERMISO' ? f.remunerado : undefined,
      diagnostico: f.diagnostico || undefined, entidad: f.entidad || undefined, numeroincapacidad: f.numeroincapacidad || undefined,
      idausenciaorigen: f.idausenciaorigen ? Number(f.idausenciaorigen) : undefined, soporteurl: f.soporteurl || undefined,
      motivo: f.motivo || undefined, aprobar: propio ? undefined : f.aprobar, anticipadas: !propio && vacaciones ? f.anticipadas : undefined,
    }),
    onSuccess: (a) => { qc.invalidateQueries({ queryKey: ['gh'] }); onOk(a); },
  });
  const motivoObligatorio = f.tipo === 'PERMISO' || f.tipo === 'LIC_NO_REMUNERADA';
  const faltaSoporte = !propio && f.aprobar && t?.soporte && !f.soporteurl;
  const listo = (propio || emp) && calc && (!motivoObligatorio || f.motivo.trim()) && (!t?.incapacidad || propio || f.entidad.trim()) && !faltaSoporte;
  const excede = vacaciones && calc?.saldoVacaciones && calc.diashabiles > calc.saldoVacaciones.pendientes;

  return (
    <Modal titulo={propio ? 'Solicitar ausencia' : 'Registrar ausencia'} onClose={onClose} ancho={820}>
      {guardar.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(guardar.error, 'No se pudo registrar') }} />}
      <Grid cols={3}>
        {!propio && (
          <Field label="Empleado" required style={{ gridColumn: 'span 2' }}>
            {empleado ? <Input value={empleado.nombrecompleto} disabled /> : <EmpleadoPicker value={emp} estado="ACTIVO" onChange={(e) => setEmp(e)} />}
          </Field>
        )}
        <Field label="Tipo" required>
          <Select value={f.tipo} onChange={(v) => setF((x) => ({ ...x, tipo: v, subtipo: '', idausenciaorigen: '' }))}
            opciones={(tipos.data ?? []).map((x) => ({ value: x.codigo, label: x.nombre }))} />
        </Field>
        {t?.subtipos && (
          <Field label="Motivo específico"><Select value={f.subtipo} onChange={set('subtipo')} vacio="—" opciones={t.subtipos} /></Field>
        )}
        {t?.incapacidad && (
          <Field label="¿Es prórroga de otra incapacidad?">
            <Select value={f.idausenciaorigen} onChange={elegirOrigen} vacio="No, es inicial"
              opciones={(origenes.data?.items ?? []).map((o) => ({ value: o.idausencia, label: `${fd(o.fechainicio)} a ${fd(o.fechafin)}${o.diagnostico ? ` · ${o.diagnostico}` : ''}` }))} />
          </Field>
        )}
      </Grid>
      {t?.nota && <p style={{ fontSize: 12, color: '#64748b', margin: '4px 0 8px' }}>{t.nota}</p>}

      <Grid cols={4}>
        <Field label="Desde" required><Input type="date" value={f.fechainicio} onChange={(e) => set('fechainicio')(e.target.value)} /></Field>
        {vacaciones && (
          <Field label="Calcular por">
            <Select value={f.porDias ? 'dias' : 'fecha'} onChange={(v) => set('porDias')(v === 'dias')}
              opciones={[{ value: 'dias', label: 'Días hábiles' }, { value: 'fecha', label: 'Fecha final' }]} />
          </Field>
        )}
        {usaDias
          ? <Field label="Días hábiles" required><Input type="number" min={1} max={366} value={f.diashabiles} onChange={(e) => set('diashabiles')(e.target.value)} /></Field>
          : <Field label="Hasta" required={f.tipo !== 'PERMISO'}><Input type="date" value={f.fechafin} min={f.fechainicio} onChange={(e) => set('fechafin')(e.target.value)} /></Field>}
        {f.tipo === 'PERMISO' && <>
          <Field label="Hora inicio"><Input type="time" value={f.horainicio} onChange={(e) => set('horainicio')(e.target.value)} /></Field>
          <Field label="Hora fin"><Input type="time" value={f.horafin} onChange={(e) => set('horafin')(e.target.value)} /></Field>
        </>}
      </Grid>

      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '10px 14px', margin: '10px 0', fontSize: 13 }}>
        {calcError ? <span style={{ color: '#b91c1c' }}>{calcError}</span>
          : !calc ? <span style={{ color: '#64748b' }}>Complete las fechas para ver el cálculo.</span>
            : <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
              <span>Del <b>{fd(calc.fechainicio)}</b> al <b>{fd(calc.fechafin)}</b></span>
              <span><b>{calc.dias}</b> día(s) calendario</span>
              <span><b>{calc.diashabiles}</b> día(s) hábil(es)</span>
              {calc.horas != null && <span><b>{calc.horas}</b> hora(s)</span>}
              {calc.saldoVacaciones?.contratoVigente && (
                <span>Saldo disponible: <b style={{ color: excede ? '#b91c1c' : '#15803d' }}>{calc.saldoVacaciones.pendientes}</b> día(s) hábiles</span>
              )}
            </div>}
        {excede && <div style={{ color: '#b45309', marginTop: 6 }}>Supera el saldo de vacaciones: solo se aprueban si se conceden como anticipadas.</div>}
      </div>

      {t?.incapacidad && (
        <Grid cols={3}>
          <Field label="EPS / ARL que la expidió" required={!propio}><Input value={f.entidad} maxLength={80} onChange={(e) => set('entidad')(e.target.value)} /></Field>
          <Field label="Diagnóstico (CIE-10)"><Input value={f.diagnostico} maxLength={10} placeholder="Ej. J06.9" onChange={(e) => set('diagnostico')(e.target.value.toUpperCase())} /></Field>
          <Field label="Número de incapacidad"><Input value={f.numeroincapacidad} maxLength={40} onChange={(e) => set('numeroincapacidad')(e.target.value)} /></Field>
        </Grid>
      )}
      {f.tipo === 'PERMISO' && <div style={{ margin: '6px 0' }}><Check label="Permiso remunerado" checked={f.remunerado} onChange={set('remunerado')} /></div>}
      <Field label={`Soporte${t?.soporte ? ' (incapacidad, registro civil…)' : ''}`} required={!!t?.soporte && !propio && f.aprobar}>
        <SubirArchivo value={f.soporteurl} onChange={(u) => set('soporteurl')(u)} propio={propio} idempleado={idemp} />
      </Field>
      <Field label="Motivo / observación" required={motivoObligatorio}>
        <TextoLargo value={f.motivo} maxLength={500} onChange={(e) => set('motivo')(e.target.value)} />
      </Field>
      {!propio && (
        <div style={{ display: 'flex', gap: 18, margin: '8px 0', flexWrap: 'wrap' }}>
          <Check label="Registrar como aprobada" checked={f.aprobar} onChange={set('aprobar')} />
          {vacaciones && f.aprobar && <Check label="Conceder como anticipadas (sin saldo suficiente)" checked={f.anticipadas} onChange={set('anticipadas')} />}
        </div>
      )}
      {faltaSoporte && <p style={{ fontSize: 12, color: '#b45309' }}>Para registrarla aprobada adjunte el soporte, o desmarque “Registrar como aprobada”.</p>}
      {propio && t?.soporte && <p style={{ fontSize: 12, color: '#64748b' }}>Gestión Humana necesita el soporte para aprobarla; puedes adjuntarlo después.</p>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="send" disabled={guardar.isPending || !listo} onClick={() => guardar.mutate()}>
          {guardar.isPending ? 'Enviando…' : propio ? 'Enviar solicitud' : f.aprobar ? 'Registrar aprobada' : 'Registrar solicitud'}
        </Btn>
      </div>
    </Modal>
  );
}

/** Detalle de una ausencia con aprobación, rechazo, anulación y soporte. */
export function AusenciaDetalleModal({ a, propio = false, onClose, onCambio }: {
  a: Ausencia; propio?: boolean; onClose: () => void; onCambio: (texto: string) => void;
}) {
  const qc = useQueryClient();
  const puede = usePuedeGestionar() && !propio;
  const [respuesta, setRespuesta] = useState('');
  const [anticipadas, setAnticipadas] = useState(false);
  const [soporte, setSoporte] = useState<string | null>(null);
  const saldo = useQuery({
    queryKey: ['gh', 'vacaciones', a.idempleado],
    enabled: puede && a.tipo === 'VACACIONES' && a.estado === 'SOLICITADA',
    queryFn: () => gh.get<SaldoVacaciones>(`/empleados/${a.idempleado}/vacaciones`),
  });
  // El diagnóstico no viene en el listado: se pide al abrir el detalle y la consulta queda registrada.
  const detalle = useQuery({
    queryKey: ['gh', 'ausencia', a.idausencia], enabled: puede && !!a.condiagnostico,
    queryFn: () => gh.get<Ausencia>(`/ausencias/${a.idausencia}`),
  });
  const accion = useMutation({
    mutationFn: async (tipo: 'aprobar' | 'rechazar' | 'anular' | 'soporte') => {
      const pre = propio ? '/mi/ausencias' : '/ausencias';
      if (tipo === 'aprobar') return gh.patch(`${pre}/${a.idausencia}/aprobar`, { respuesta: respuesta || undefined, anticipadas });
      if (tipo === 'rechazar') return gh.patch(`${pre}/${a.idausencia}/rechazar`, { respuesta });
      if (tipo === 'anular') return gh.patch(`${pre}/${a.idausencia}/anular`, { motivo: respuesta || undefined });
      return gh.patch(`${pre}/${a.idausencia}/soporte`, { soporteurl: soporte });
    },
    onSuccess: (_r, tipo) => {
      qc.invalidateQueries({ queryKey: ['gh'] });
      onCambio({ aprobar: 'Ausencia aprobada', rechazar: 'Ausencia rechazada', anular: propio ? 'Solicitud cancelada' : 'Ausencia anulada', soporte: 'Soporte adjuntado' }[tipo]);
    },
  });
  const abierta = a.estado === 'SOLICITADA' || a.estado === 'APROBADA';
  const fila = (l: string, v: ReactNode) => (
    <div><div style={{ fontSize: 11, color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>{l}</div><div style={{ fontSize: 13.5 }}>{v}</div></div>
  );
  return (
    <Modal titulo={`${a.nombretipo}${propio ? '' : ` · ${a.empleado}`}`} onClose={onClose} ancho={720}>
      {accion.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(accion.error) }} />}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 12 }}>
        {fila('Estado', <><Estado v={a.estado} /> {a.anticipadas && <Badge tone="amber">Anticipadas</Badge>}</>)}
        {fila('Fechas', `${fd(a.fechainicio)} a ${fd(a.fechafin)}`)}
        {fila('Duración', `${a.dias} calendario · ${a.diashabiles} hábiles${a.horas ? ` · ${Number(a.horas)} h` : ''}`)}
        {!propio && fila('Cargo', `${a.cargo} · ${a.area}`)}
        {a.subtipo && fila('Motivo específico', etiqueta(a.subtipo))}
        {a.horainicio && fila('Horario', `${String(a.horainicio).slice(0, 5)} a ${String(a.horafin).slice(0, 5)}`)}
        {a.tipo === 'PERMISO' && fila('Remunerado', a.remunerado ? 'Sí' : 'No')}
        {a.entidad && fila('Entidad', a.entidad)}
        {detalle.data?.diagnostico && fila('Diagnóstico', detalle.data.diagnostico)}
        {a.numeroincapacidad && fila('Número', a.numeroincapacidad)}
        {a.idausenciaorigen && fila('Prórroga de', `Incapacidad #${a.idausenciaorigen}`)}
        {fila('Soporte', <VerArchivo url={a.soporteurl} />)}
      </div>
      {a.motivo && <p style={{ fontSize: 13 }}><b>Motivo:</b> {a.motivo}</p>}
      {a.respuesta && <p style={{ fontSize: 13 }}><b>Respuesta:</b> {a.respuesta}</p>}
      {puede && saldo.data && <div style={{ margin: '10px 0' }}><b style={{ fontSize: 13 }}>Saldo de vacaciones del empleado</b><SaldoVacacionesView s={saldo.data} /></div>}

      {abierta && (puede || propio) && (
        <div style={{ borderTop: '1px solid #e8edf2', paddingTop: 12, marginTop: 12 }}>
          <Field label="Soporte">
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <SubirArchivo value={soporte} onChange={setSoporte} propio={propio} idempleado={a.idempleado} etiquetaBtn={a.soporteurl ? 'Reemplazar soporte' : 'Adjuntar soporte'} />
              {soporte && <Btn small icon="save" disabled={accion.isPending} onClick={() => accion.mutate('soporte')}>Guardar soporte</Btn>}
            </div>
          </Field>
          {(puede || a.estado === 'SOLICITADA') && (
            <Field label={puede ? 'Respuesta / motivo' : 'Motivo de la cancelación (opcional)'}>
              <TextoLargo rows={2} value={respuesta} maxLength={500} onChange={(e) => setRespuesta(e.target.value)} />
            </Field>
          )}
          {puede && a.estado === 'SOLICITADA' && a.tipo === 'VACACIONES' && (
            <Check label="Conceder como anticipadas (si supera el saldo)" checked={anticipadas} onChange={setAnticipadas} />
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            {(puede || a.estado === 'SOLICITADA') && (
              <Btn variant="danger" icon="block" disabled={accion.isPending || (puede && !respuesta.trim())}
                title={puede && !respuesta.trim() ? 'Escriba el motivo' : undefined}
                onClick={() => { if (window.confirm(propio ? '¿Cancelar la solicitud?' : '¿Anular la ausencia?')) accion.mutate('anular'); }}>
                {propio ? 'Cancelar solicitud' : 'Anular'}
              </Btn>
            )}
            {puede && a.estado === 'SOLICITADA' && <>
              <Btn variant="secondary" icon="close" disabled={accion.isPending || !respuesta.trim()} title={!respuesta.trim() ? 'Escriba el motivo del rechazo' : undefined}
                onClick={() => accion.mutate('rechazar')}>Rechazar</Btn>
              <Btn variant="success" icon="check" disabled={accion.isPending} onClick={() => accion.mutate('aprobar')}>Aprobar</Btn>
            </>}
          </div>
        </div>
      )}
    </Modal>
  );
}
