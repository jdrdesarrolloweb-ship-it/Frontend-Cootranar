import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Layout } from '../../components/layout/Layout';
import {
  gh, type Asignacion, type Malla, type Programacion, type Verificacion,
} from '../../../infrastructure/services/gestionHumanaApi';
import {
  Card, CardHeader, Btn, Alerta, Tabs, Modal, Field, Grid, useMensaje, useTabUrl, Encabezado, Select, Input, Check, Avisos,
  useAreas, usePuedeGestionar, usePlantillas, errorMsg, etiqueta, fd, hh, hoyCO, lunesISO, sumarDiasISO, DIAS_SEMANA,
} from './ghUi';
import { PlantillasTurno, HorasRecargos, CumplimientoTurnos } from './TurnosReportes';

type Tab = 'malla' | 'plantillas' | 'horas' | 'cumplimiento';
const TABS: readonly Tab[] = ['malla', 'plantillas', 'horas', 'cumplimiento'];

/** Módulo 5 — Turnos: malla semanal, plantillas, horas/recargos proyectados y cumplimiento. */
export const TurnosPage = () => {
  const [tab, setTab] = useTabUrl<Tab>('malla', TABS);
  return (
    <Layout>
      <Encabezado icono="calendar_view_week" titulo="Turnos" subtitulo="Programación de turnos, viajes y descansos; horas, recargos y cumplimiento" />
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'malla', label: 'Malla semanal', icon: 'calendar_view_week' },
        { id: 'plantillas', label: 'Plantillas de turno', icon: 'schedule' },
        { id: 'horas', label: 'Horas y recargos', icon: 'more_time' },
        { id: 'cumplimiento', label: 'Cumplimiento', icon: 'fact_check' },
      ]} />
      {tab === 'malla' && <MallaSemanal />}
      {tab === 'plantillas' && <PlantillasTurno />}
      {tab === 'horas' && <HorasRecargos />}
      {tab === 'cumplimiento' && <CumplimientoTurnos />}
    </Layout>
  );
};

const hora = (ts: string | null) => (ts ? ts.slice(11, 16) : '');
type Empleado = Malla['empleados'][number];

/** Etiqueta de una programación (turno, viaje o descanso). */
function Chip({ x }: { x: Programacion }) {
  if (x.tipo === 'DESCANSO') {
    return <div style={{ background: '#f1f5f9', color: '#475569', borderRadius: 5, padding: '2px 6px', fontSize: 11, fontWeight: 700 }}>Descanso</div>;
  }
  const viaje = x.tipo === 'VIAJE';
  const color = viaje ? '#0f766e' : x.color || '#0D3B8E';
  const titulo = viaje
    ? `Viaje ${x.viaje?.codigoviaje ?? ''} · ${x.viaje?.ruta ?? x.lugar ?? ''} · ${x.viaje?.placa ?? ''}`
    : `${x.nombreturno ?? 'Horario manual'}${x.lugar ? ` · ${x.lugar}` : ''}`;
  const borrador = x.publicada === false;
  return (
    <div title={`${titulo}\n${hora(x.inicio)} a ${hora(x.fin)} (${hh(x.horas)})${x.observacion ? `\n${x.observacion}` : ''}${borrador ? '\nSin publicar: el trabajador aún no lo ve' : ''}`}
      style={{ background: `${color}1a`, borderLeft: `3px ${borrador ? 'dotted' : 'solid'} ${color}`, color: '#0f172a', borderRadius: 4, padding: '2px 5px', fontSize: 11, lineHeight: 1.3, textAlign: 'left', opacity: borrador ? 0.75 : 1 }}>
      <b style={{ color }}>{viaje ? <span className="material-symbols-outlined" style={{ fontSize: 12, verticalAlign: -2 }}>directions_bus</span> : x.turno ?? 'Manual'}</b>{' '}
      {hora(x.inicio)}–{hora(x.fin)}
      {viaje && <div style={{ color: '#475569', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 120 }}>{x.viaje?.ruta ?? x.lugar}</div>}
    </div>
  );
}

function MallaSemanal() {
  const puede = usePuedeGestionar();
  const m = useMensaje();
  const areas = useAreas(true);
  const [lunes, setLunes] = useState(lunesISO(hoyCO()));
  const [idarea, setIdarea] = useState('');
  const [soloConductores, setSoloConductores] = useState(false);
  const [texto, setTexto] = useState('');
  const [celda, setCelda] = useState<{ emp: Empleado; fecha: string } | null>(null);
  const [masivo, setMasivo] = useState(false);
  const [copiar, setCopiar] = useState(false);
  const [borrar, setBorrar] = useState(false);
  const [avisos, setAvisos] = useState<string[]>([]);
  const domingo = sumarDiasISO(lunes, 6);
  const dias = Array.from({ length: 7 }, (_, i) => sumarDiasISO(lunes, i));
  const hoy = hoyCO();
  const q = useQuery({
    queryKey: ['gh', 'malla', lunes, idarea, soloConductores],
    queryFn: () => gh.get<Malla>('/turnos/programacion', { desde: lunes, hasta: domingo, idarea, conductores: soloConductores || undefined }),
  });
  const d = q.data;
  const empleados = useMemo(() => {
    const t = texto.trim().toLowerCase();
    return (d?.empleados ?? []).filter((e) => !t || e.nombrecompleto.toLowerCase().includes(t) || e.documento.includes(t));
  }, [d, texto]);
  const items = useMemo(() => {
    const mapa = new Map<string, Programacion[]>();
    for (const x of d?.items ?? []) {
      const k = `${x.idempleado}|${x.fecha}`;
      mapa.set(k, [...(mapa.get(k) ?? []), x]);
    }
    return mapa;
  }, [d]);
  const ausenciaDe = (id: number, f: string) => d?.ausencias.find((a) => a.idempleado === id && a.fechainicio <= f && a.fechafin >= f);
  const festivo = (f: string) => d?.festivos.includes(f) ?? false;
  const jornada = d?.limites?.[0]?.jornadaSemanal ?? 42;
  const maxExtra = d?.limites?.[0]?.maxExtraSemana ?? 12;
  const qc = useQueryClient();
  const publicar = useMutation({
    mutationFn: () => gh.post<{ publicadas: number; notificados: number }>('/turnos/programacion/publicar', { desde: lunes, hasta: domingo }),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ['gh', 'malla'] }); m.ok(`${r.publicadas} programación(es) publicadas; ${r.notificados} persona(s) notificadas`); },
    onError: (e) => m.err(e),
  });
  const resultado = (r: { creadas: number; avisos: string[] }, texto: string) => {
    setAvisos(r.avisos); m.ok(texto.replace('{n}', String(r.creadas)));
  };

  return (
    <>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      {!!avisos.length && (
        <div style={{ position: 'relative' }}>
          <Avisos avisos={avisos} />
          <div style={{ position: 'absolute', top: 6, right: 8 }}><Btn small variant="ghost" icon="close" title="Cerrar avisos" onClick={() => setAvisos([])} /></div>
        </div>
      )}
      <Card>
        <CardHeader icon="calendar_view_week" title={`Semana del ${fd(lunes)} al ${fd(domingo)}`}>
          <Btn small variant="secondary" icon="chevron_left" title="Semana anterior" onClick={() => setLunes(sumarDiasISO(lunes, -7))} />
          <Btn small variant="secondary" onClick={() => setLunes(lunesISO(hoyCO()))}>Esta semana</Btn>
          <Btn small variant="secondary" icon="chevron_right" title="Semana siguiente" onClick={() => setLunes(sumarDiasISO(lunes, 7))} />
          {puede && <>
            <Btn small icon="playlist_add" onClick={() => setMasivo(true)} disabled={!empleados.length}>Asignar en bloque</Btn>
            <Btn small variant="secondary" icon="content_copy" onClick={() => setCopiar(true)}>Copiar semana</Btn>
            <Btn small variant="danger" icon="delete_sweep" onClick={() => setBorrar(true)} disabled={!empleados.length}>Borrar en bloque</Btn>
            {!!d?.sinPublicar && <Btn small icon="campaign" disabled={publicar.isPending} onClick={() => publicar.mutate()}>Publicar y avisar ({d.sinPublicar})</Btn>}
          </>}
        </CardHeader>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ flex: '1 1 200px' }}><Input placeholder="Filtrar por nombre o documento…" value={texto} onChange={(e) => setTexto(e.target.value)} /></div>
          <div style={{ width: 200 }}><Select value={idarea} onChange={setIdarea} vacio="Todas las áreas" opciones={(areas.data ?? []).map((a) => ({ value: a.idarea, label: a.nombre }))} /></div>
          <Check label="Solo conductores" checked={soloConductores} onChange={setSoloConductores} />
          <span style={{ fontSize: 12, color: '#64748b' }}>{puede ? 'Clic en una celda para programar.' : 'Clic en una celda para ver el detalle.'}</span>
        </div>
        {q.error ? <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />
          : q.isLoading ? <p>Cargando…</p>
            : !empleados.length ? <p style={{ color: '#64748b' }}>No hay empleados activos con este filtro.</p> : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: 980, fontSize: 12 }}>
                  <thead>
                    <tr>
                      <th style={{ textAlign: 'left', padding: '6px 8px', position: 'sticky', left: 0, background: 'white', minWidth: 190, zIndex: 1 }}>Empleado</th>
                      {dias.map((f, i) => (
                        <th key={f} style={{ padding: '6px 4px', textAlign: 'center', minWidth: 112, color: festivo(f) || i === 6 ? '#b91c1c' : '#334155', background: f === hoy ? '#eef2ff' : undefined, borderRadius: 6 }}>
                          {DIAS_SEMANA[i]} {Number(f.slice(8))}{festivo(f) && <div style={{ fontSize: 10, fontWeight: 600 }}>Festivo</div>}
                        </th>
                      ))}
                      <th style={{ padding: '6px 8px', textAlign: 'right' }}>Horas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {empleados.map((e) => {
                      const total = dias.reduce((s, f) => s + (items.get(`${e.idempleado}|${f}`) ?? []).reduce((a, x) => a + x.horas, 0), 0);
                      const exceso = total > jornada;
                      const sobreLimite = total > jornada + maxExtra;
                      return (
                        <tr key={e.idempleado} style={{ borderTop: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '6px 8px', position: 'sticky', left: 0, background: 'white', zIndex: 1 }}>
                            <b>{e.nombrecompleto}</b>
                            {e.esconductor && <span className="material-symbols-outlined" title="Conductor" style={{ fontSize: 14, color: '#0f766e', verticalAlign: -3, marginLeft: 4 }}>directions_bus</span>}
                            <div style={{ fontSize: 11, color: '#64748b' }}>{e.cargo ?? 'Sin cargo'}{e.estado !== 'ACTIVO' ? ` · ${etiqueta(e.estado)}` : ''}</div>
                          </td>
                          {dias.map((f) => {
                            const lista = items.get(`${e.idempleado}|${f}`) ?? [];
                            const aus = ausenciaDe(e.idempleado, f);
                            return (
                              <td key={f} style={{ padding: 2, verticalAlign: 'top', background: festivo(f) ? '#fef2f2' : f === hoy ? '#f8faff' : undefined }}>
                                <button type="button" onClick={() => setCelda({ emp: e, fecha: f })}
                                  style={{ display: 'flex', flexDirection: 'column', gap: 2, width: '100%', minHeight: 44, padding: 3, border: '1px dashed #e2e8f0', borderRadius: 6, background: 'transparent', cursor: 'pointer', fontFamily: 'inherit' }}>
                                  {aus && (
                                    <div title={`${aus.nombretipo} (${etiqueta(aus.estado)}) hasta ${fd(aus.fechafin)}`}
                                      style={{ fontSize: 10.5, fontWeight: 700, borderRadius: 4, padding: '1px 5px', color: '#9a3412', background: aus.estado === 'APROBADA' ? '#ffedd5' : 'white', border: aus.estado === 'APROBADA' ? 'none' : '1px dashed #fb923c' }}>
                                      {aus.nombretipo}
                                    </div>
                                  )}
                                  {lista.map((x) => <Chip key={x.idprogramacion} x={x} />)}
                                </button>
                              </td>
                            );
                          })}
                          <td style={{ padding: '6px 8px', textAlign: 'right', fontWeight: 700, color: sobreLimite ? '#b91c1c' : exceso ? '#b45309' : '#0f172a' }}
                            title={sobreLimite ? `Supera ${jornada} h + ${maxExtra} h extra semanales` : exceso ? `${hh(total - jornada)} sobre la jornada de ${jornada} h` : undefined}>{hh(total)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 11.5, color: '#64748b', marginTop: 10 }}>
          <span>Jornada vigente {jornada} h/semana y hasta {maxExtra} h extra. Nocturno desde las 19:00. Dominicales y festivos con recargo.</span>
          <span>Los turnos con borde punteado están sin publicar: el trabajador no los ve hasta que se publiquen.</span>
          <span>Los viajes se programan desde la celda de un conductor; el PESV bloquea a los inhabilitados y los excesos de conducción.</span>
        </div>
      </Card>
      {celda && d && (
        <CeldaModal emp={celda.emp} fecha={celda.fecha} puede={puede} items={items.get(`${celda.emp.idempleado}|${celda.fecha}`) ?? []}
          ausencia={ausenciaDe(celda.emp.idempleado, celda.fecha)} onClose={() => setCelda(null)}
          onCambio={(r, t) => { setCelda(null); if (r) resultado(r, t); else { setAvisos([]); m.ok(t); } }} />
      )}
      {masivo && <MasivoModal empleados={empleados} dias={dias} onClose={() => setMasivo(false)}
        onOk={(r) => { setMasivo(false); resultado(r, '{n} asignaciones guardadas'); }} />}
      {borrar && <BorrarBloqueModal empleados={empleados} dias={dias.filter((f) => f >= hoy)} items={items}
        onClose={() => setBorrar(false)} onOk={(n) => { setBorrar(false); setAvisos([]); m.ok(`${n} programaciones eliminadas`); }} />}
      {copiar && <CopiarSemanaModal origen={lunes} idempleados={idarea || soloConductores || texto ? empleados.map((e) => e.idempleado) : undefined}
        onClose={() => setCopiar(false)} onOk={(r, destino) => { setCopiar(false); setLunes(destino); resultado(r, '{n} turnos y descansos copiados'); }} />}
    </>
  );
}

type Resultado = { creadas: number; avisos: string[] };

/** Detalle de un día de un empleado: programación existente y formulario para agregar. */
function CeldaModal({ emp, fecha, items, ausencia, puede, onClose, onCambio }: {
  emp: Empleado; fecha: string; items: Programacion[]; puede: boolean;
  ausencia?: Malla['ausencias'][number]; onClose: () => void; onCambio: (r: Resultado | null, texto: string) => void;
}) {
  const qc = useQueryClient();
  const plantillas = usePlantillas(true);
  const editable = puede && fecha >= hoyCO();
  const [f, setF] = useState({
    tipo: 'TURNO' as Asignacion['tipo'], idturno: '', manual: false, horainicio: '08:00', horafin: '17:00', descansominutos: '60',
    idviaje: '', lugar: '', observacion: '', reemplazar: false,
  });
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const [error, setError] = useState('');
  const viajes = useQuery({
    queryKey: ['gh', 'pesv', 'verificacion', fecha], enabled: f.tipo === 'VIAJE',
    queryFn: () => gh.get<Verificacion>('/pesv/verificacion', { fecha }),
  });
  const invalidar = () => { qc.invalidateQueries({ queryKey: ['gh', 'malla'] }); qc.invalidateQueries({ queryKey: ['gh', 'pesv', 'verificacion'] }); };
  const guardar = useMutation({
    mutationFn: () => {
      const a: Asignacion = { idempleado: emp.idempleado, tipo: f.tipo, fecha, lugar: f.lugar || undefined, observacion: f.observacion || undefined };
      if (f.tipo === 'TURNO') {
        if (f.manual) Object.assign(a, { horainicio: f.horainicio, horafin: f.horafin, descansominutos: Number(f.descansominutos) || 0 });
        else a.idturno = Number(f.idturno);
      }
      if (f.tipo === 'VIAJE') a.idviaje = Number(f.idviaje);
      return gh.post<Resultado>('/turnos/programacion', { asignaciones: [a], reemplazar: f.reemplazar });
    },
    onSuccess: (r) => { invalidar(); onCambio(r, `Programación de ${emp.nombrecompleto} guardada`); },
    onError: (e) => setError(errorMsg(e)),
  });
  const eliminar = useMutation({
    mutationFn: (id: number) => gh.del(`/turnos/programacion/${id}`),
    onSuccess: () => { invalidar(); onCambio(null, 'Programación eliminada'); },
    onError: (e) => setError(errorMsg(e)),
  });
  const faltante = f.tipo === 'TURNO' ? (!f.manual && !f.idturno) : f.tipo === 'VIAJE' ? !f.idviaje : false;
  const dia = DIAS_SEMANA[(new Date(`${fecha}T12:00:00Z`).getUTCDay() + 6) % 7];

  return (
    <Modal titulo={`${emp.nombrecompleto} · ${dia} ${fd(fecha)}`} onClose={onClose} ancho={640}>
      {error && <Alerta msg={{ tipo: 'err', texto: error }} onClose={() => setError('')} />}
      {ausencia && (
        <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', color: '#9a3412', borderRadius: 8, padding: '8px 12px', fontSize: 13, marginBottom: 10 }}>
          {ausencia.nombretipo} {ausencia.estado === 'APROBADA' ? 'aprobada' : 'solicitada (pendiente)'} del {fd(ausencia.fechainicio)} al {fd(ausencia.fechafin)}.
          {ausencia.estado === 'APROBADA' && ausencia.tipo !== 'PERMISO' && ' No se puede programar trabajo ese día.'}
        </div>
      )}
      <b style={{ fontSize: 13 }}>Programado</b>
      {!items.length ? <p style={{ fontSize: 13, color: '#64748b', margin: '6px 0 12px' }}>Nada programado.</p> : (
        <div style={{ display: 'grid', gap: 6, margin: '6px 0 14px' }}>
          {items.map((x) => (
            <div key={x.idprogramacion} style={{ display: 'flex', alignItems: 'center', gap: 10, border: '1px solid #e2e8f0', borderRadius: 8, padding: '6px 10px', fontSize: 13 }}>
              <div style={{ flex: 1 }}>
                <b>{x.tipo === 'DESCANSO' ? 'Descanso' : x.tipo === 'VIAJE' ? `Viaje ${x.viaje?.codigoviaje ?? ''}` : `${x.turno ?? 'Horario manual'} · ${x.nombreturno ?? ''}`}</b>
                {x.inicio && <span style={{ color: '#475569' }}> · {hora(x.inicio)} a {hora(x.fin)}{x.fin && x.fin.slice(0, 10) !== x.fecha ? ' (+1)' : ''} · {hh(x.horas)}{x.descansominutos ? ` · ${x.descansominutos} min de descanso` : ''}</span>}
                {x.tipo === 'VIAJE' && x.viaje && <div style={{ fontSize: 12, color: '#64748b' }}>{x.viaje.ruta} · {x.viaje.placa}{x.viaje.numeromovil ? ` (móvil ${x.viaje.numeromovil})` : ''}</div>}
                {x.tipo !== 'VIAJE' && x.lugar && <div style={{ fontSize: 12, color: '#64748b' }}>{x.lugar}</div>}
                {x.observacion && <div style={{ fontSize: 12, color: '#64748b' }}>{x.observacion}</div>}
              </div>
              {editable && <Btn small variant="danger" icon="delete" title="Quitar" disabled={eliminar.isPending} onClick={() => eliminar.mutate(x.idprogramacion)} />}
            </div>
          ))}
        </div>
      )}
      {!editable ? (
        <p style={{ fontSize: 12.5, color: '#64748b' }}>{puede ? 'Los días pasados no se modifican: son la base del control de cumplimiento.' : 'Solo Gestión Humana programa turnos.'}</p>
      ) : (
        <>
          <b style={{ fontSize: 13 }}>Agregar</b>
          <div style={{ display: 'flex', gap: 8, margin: '8px 0 12px' }}>
            {(['TURNO', 'DESCANSO', ...(emp.esconductor ? ['VIAJE'] : [])] as Asignacion['tipo'][]).map((t) => (
              <Btn key={t} small variant={f.tipo === t ? 'primary' : 'secondary'} icon={t === 'TURNO' ? 'schedule' : t === 'VIAJE' ? 'directions_bus' : 'bedtime'} onClick={() => set('tipo')(t)}>
                {t === 'TURNO' ? 'Turno' : t === 'VIAJE' ? 'Viaje' : 'Descanso'}
              </Btn>
            ))}
          </div>
          {f.tipo === 'TURNO' && (
            <>
              <Check label="Horario manual (sin plantilla)" checked={f.manual} onChange={set('manual')} />
              <div style={{ marginTop: 8 }}>
                {f.manual ? (
                  <Grid cols={3}>
                    <Field label="Entrada" required><Input type="time" value={f.horainicio} onChange={(e) => set('horainicio')(e.target.value)} /></Field>
                    <Field label="Salida" required><Input type="time" value={f.horafin} onChange={(e) => set('horafin')(e.target.value)} /></Field>
                    <Field label="Descanso (min)"><Input type="number" min={0} max={240} value={f.descansominutos} onChange={(e) => set('descansominutos')(e.target.value)} /></Field>
                  </Grid>
                ) : (
                  <Field label="Turno" required>
                    <Select value={f.idturno} onChange={set('idturno')} vacio="Seleccione…" opciones={(plantillas.data ?? []).map((t) => ({
                      value: t.idturno, label: `${t.codigo} · ${t.nombre} (${t.horainicio}–${t.horafin}${t.cruzaMedianoche ? ' +1' : ''}, ${t.horas} h)`,
                    }))} />
                  </Field>
                )}
              </div>
            </>
          )}
          {f.tipo === 'VIAJE' && (
            <Field label="Viaje del día" required>
              {viajes.isLoading ? <p style={{ fontSize: 13 }}>Cargando viajes…</p>
                : viajes.error ? <Alerta msg={{ tipo: 'err', texto: errorMsg(viajes.error) }} />
                  : !viajes.data?.viajes.length ? <p style={{ fontSize: 13, color: '#64748b' }}>No hay viajes programados para este día.</p> : (
                    <Select value={f.idviaje} onChange={set('idviaje')} vacio="Seleccione…" opciones={viajes.data.viajes.map((v) => ({
                      value: v.idviaje,
                      label: `${v.hora} · ${v.ruta} · ${v.placa}${v.numeromovil ? ` (${v.numeromovil})` : ''}${v.fuente === 'PROGRAMADO' ? ` · ya asignado: ${v.conductores.map((c) => c.nombre).join(', ')}` : ''}`,
                    }))} />
                  )}
            </Field>
          )}
          {f.tipo !== 'DESCANSO' && (
            <Grid cols={2} style={{ marginTop: 10 }}>
              {f.tipo === 'TURNO' && <Field label="Lugar"><Input value={f.lugar} maxLength={100} placeholder="Oficina, terminal…" onChange={(e) => set('lugar')(e.target.value)} /></Field>}
              <Field label="Observación"><Input value={f.observacion} maxLength={300} onChange={(e) => set('observacion')(e.target.value)} /></Field>
            </Grid>
          )}
          <div style={{ marginTop: 10 }}>
            <Check label={f.tipo === 'DESCANSO' ? 'Reemplazar todo lo programado ese día' : 'Reemplazar turnos y descansos de ese día (los viajes se conservan)'} checked={f.reemplazar} onChange={set('reemplazar')} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
            <Btn variant="secondary" onClick={onClose}>Cerrar</Btn>
            <Btn icon="save" disabled={faltante || guardar.isPending} onClick={() => { setError(''); guardar.mutate(); }}>{guardar.isPending ? 'Guardando…' : 'Guardar'}</Btn>
          </div>
        </>
      )}
    </Modal>
  );
}

/** Asigna un turno o descanso a varios empleados en varios días (todo o nada). */
function MasivoModal({ empleados, dias, onClose, onOk }: { empleados: Empleado[]; dias: string[]; onClose: () => void; onOk: (r: Resultado) => void }) {
  const qc = useQueryClient();
  const plantillas = usePlantillas(true);
  const hoy = hoyCO();
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [diasSel, setDiasSel] = useState<Set<string>>(new Set(dias.slice(0, 5).filter((d) => d >= hoy)));
  const [tipo, setTipo] = useState<'TURNO' | 'DESCANSO'>('TURNO');
  const [idturno, setIdturno] = useState('');
  const [reemplazar, setReemplazar] = useState(false);
  const [error, setError] = useState('');
  const alternar = <T,>(s: Set<T>, v: T) => { const n = new Set(s); if (n.has(v)) n.delete(v); else n.add(v); return n; };
  const total = sel.size * diasSel.size;
  const guardar = useMutation({
    mutationFn: () => gh.post<Resultado>('/turnos/programacion', {
      reemplazar,
      asignaciones: [...sel].flatMap((idempleado) => [...diasSel].sort().map((fecha) => (
        tipo === 'TURNO' ? { idempleado, tipo, fecha, idturno: Number(idturno) } : { idempleado, tipo, fecha }
      ))),
    }),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ['gh', 'malla'] }); onOk(r); },
    onError: (e) => setError(errorMsg(e)),
  });
  return (
    <Modal titulo="Asignar en bloque" onClose={onClose} ancho={720}>
      {error && <Alerta msg={{ tipo: 'err', texto: error }} onClose={() => setError('')} />}
      <Grid cols={2}>
        <Field label="Qué asignar">
          <Select value={tipo} onChange={(v) => setTipo(v as 'TURNO' | 'DESCANSO')} opciones={[{ value: 'TURNO', label: 'Turno' }, { value: 'DESCANSO', label: 'Descanso' }]} />
        </Field>
        {tipo === 'TURNO' && (
          <Field label="Turno" required>
            <Select value={idturno} onChange={setIdturno} vacio="Seleccione…" opciones={(plantillas.data ?? []).map((t) => ({ value: t.idturno, label: `${t.codigo} · ${t.nombre} (${t.horainicio}–${t.horafin})` }))} />
          </Field>
        )}
      </Grid>
      <Field label="Días" style={{ marginTop: 12 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {dias.map((d, i) => (
            <Btn key={d} small variant={diasSel.has(d) ? 'primary' : 'secondary'} disabled={d < hoy} onClick={() => setDiasSel(alternar(diasSel, d))}>
              {DIAS_SEMANA[i]} {Number(d.slice(8))}
            </Btn>
          ))}
        </div>
      </Field>
      <Field label={`Empleados (${sel.size} de ${empleados.length})`} style={{ marginTop: 12 }}>
        <div style={{ marginBottom: 6 }}>
          <Btn small variant="ghost" onClick={() => setSel(sel.size === empleados.length ? new Set() : new Set(empleados.map((e) => e.idempleado)))}>
            {sel.size === empleados.length ? 'Quitar todos' : 'Seleccionar todos'}
          </Btn>
        </div>
        <div style={{ maxHeight: 260, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 8, padding: 8, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 4 }}>
          {empleados.map((e) => (
            <Check key={e.idempleado} label={`${e.nombrecompleto}${e.cargo ? ` · ${e.cargo}` : ''}`} checked={sel.has(e.idempleado)} onChange={() => setSel(alternar(sel, e.idempleado))} />
          ))}
        </div>
      </Field>
      <div style={{ marginTop: 10 }}><Check label="Reemplazar lo programado esos días (los viajes se conservan)" checked={reemplazar} onChange={setReemplazar} /></div>
      <p style={{ fontSize: 12, color: '#64748b' }}>Se guardan todas o ninguna: si una asignación falla (ausencia, cruce, sin contrato) no se guarda nada y se indica cuál.</p>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="save" disabled={!total || (tipo === 'TURNO' && !idturno) || guardar.isPending} onClick={() => { setError(''); guardar.mutate(); }}>
          {guardar.isPending ? 'Guardando…' : `Guardar ${total} asignaciones`}
        </Btn>
      </div>
    </Modal>
  );
}

/** Copia los turnos y descansos de la semana visible a otra semana (los viajes no se copian). */
function CopiarSemanaModal({ origen, idempleados, onClose, onOk }: {
  origen: string; idempleados?: number[]; onClose: () => void; onOk: (r: Resultado, destino: string) => void;
}) {
  const qc = useQueryClient();
  const [destino, setDestino] = useState(sumarDiasISO(origen, 7));
  const [reemplazar, setReemplazar] = useState(false);
  const [error, setError] = useState('');
  const lunesDestino = destino ? lunesISO(destino) : '';
  const copiar = useMutation({
    mutationFn: () => gh.post<Resultado>('/turnos/programacion/copiar-semana', { origen, destino: lunesDestino, reemplazar, idempleados }),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ['gh', 'malla'] }); onOk(r, lunesDestino); },
    onError: (e) => setError(errorMsg(e)),
  });
  return (
    <Modal titulo="Copiar semana" onClose={onClose} ancho={520}>
      {error && <Alerta msg={{ tipo: 'err', texto: error }} onClose={() => setError('')} />}
      <p style={{ fontSize: 13, color: '#475569', marginTop: 0 }}>
        Copia los turnos y descansos de la semana del <b>{fd(origen)}</b>{idempleados ? <> para los <b>{idempleados.length}</b> empleados del filtro actual</> : ' para todo el personal activo'}. Los viajes no se copian.
      </p>
      <Field label="Semana de destino (cualquier día de esa semana)" required>
        <Input type="date" value={destino} min={lunesISO(hoyCO())} onChange={(e) => setDestino(e.target.value)} />
      </Field>
      {lunesDestino && <p style={{ fontSize: 12.5, color: '#64748b' }}>Destino: semana del {fd(lunesDestino)} al {fd(sumarDiasISO(lunesDestino, 6))}.</p>}
      <Check label="Reemplazar lo ya programado en la semana de destino" checked={reemplazar} onChange={setReemplazar} />
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="content_copy" disabled={!lunesDestino || lunesDestino === origen || copiar.isPending} onClick={() => { setError(''); copiar.mutate(); }}>
          {copiar.isPending ? 'Copiando…' : 'Copiar'}
        </Btn>
      </div>
    </Modal>
  );
}


/**
 * Elimina en bloque la programación de los empleados visibles (respeta los filtros) en los días
 * elegidos. Solo días de hoy en adelante: los pasados son la base del control de cumplimiento.
 */
function BorrarBloqueModal({ empleados, dias, items, onClose, onOk }: {
  empleados: Empleado[]; dias: string[]; items: Map<string, Programacion[]>; onClose: () => void; onOk: (n: number) => void;
}) {
  const qc = useQueryClient();
  const [sel, setSel] = useState<string[]>(dias);
  const [tipos, setTipos] = useState<Record<string, boolean>>({ TURNO: true, DESCANSO: true, VIAJE: false });
  const ids = useMemo(() => {
    const out: number[] = [];
    for (const e of empleados) for (const f of sel) for (const x of items.get(`${e.idempleado}|${f}`) ?? []) if (tipos[x.tipo]) out.push(x.idprogramacion);
    return out;
  }, [empleados, sel, tipos, items]);
  const mut = useMutation({
    mutationFn: async () => {
      let n = 0;
      // El backend acepta lotes limitados: se envían en grupos de 200.
      for (let i = 0; i < ids.length; i += 200) n += (await gh.post<{ eliminadas: number }>('/turnos/programacion/eliminar', { ids: ids.slice(i, i + 200) })).eliminadas;
      return n;
    },
    onSuccess: (n) => { qc.invalidateQueries({ queryKey: ['gh', 'malla'] }); onOk(n); },
  });
  return (
    <Modal titulo="Borrar programación en bloque" onClose={onClose} ancho={560}>
      {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
      {!dias.length ? <p>Esta semana ya pasó: no se puede borrar programación de días pasados.</p> : <>
        <p style={{ fontSize: 13, color: '#475569', marginTop: 0 }}>
          Aplica a los <b>{empleados.length}</b> empleados que se ven con el filtro actual. Los días pasados no se borran.
        </p>
        <Field label="Días">
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {dias.map((f) => (
              <Check key={f} label={`${DIAS_SEMANA[(new Date(`${f}T12:00:00Z`).getUTCDay() + 6) % 7]} ${Number(f.slice(8))}`} checked={sel.includes(f)}
                onChange={(v) => setSel(v ? [...sel, f] : sel.filter((z) => z !== f))} />
            ))}
          </div>
        </Field>
        <Field label="Qué borrar">
          <div style={{ display: 'flex', gap: 14 }}>
            {(['TURNO', 'DESCANSO', 'VIAJE'] as const).map((t) => (
              <Check key={t} label={etiqueta(t)} checked={!!tipos[t]} onChange={(v) => setTipos({ ...tipos, [t]: v })} />
            ))}
          </div>
        </Field>
        <p style={{ fontSize: 13 }}>Se eliminarán <b>{ids.length}</b> programaciones.</p>
      </>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn variant="danger" icon="delete_sweep" disabled={mut.isPending || !ids.length} onClick={() => mut.mutate()}>Borrar {ids.length || ''}</Btn>
      </div>
    </Modal>
  );
}
