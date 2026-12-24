import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { gh, type Categoria, type Cumplimiento, type HorasReporte, type Turno } from '../../../infrastructure/services/gestionHumanaApi';
import {
  Card, CardHeader, Btn, Tabla, Alerta, Modal, Field, Grid, Badge, Kpi, useMensaje, Select, Input, Estado, useAreas, useCargos, usePuedeGestionar, usePlantillas, Check,
  errorMsg, etiqueta, fd, fh, hh, money, hoyCO, lunesISO, sumarDiasISO, exportarExcel,
} from './ghUi';

// ── Plantillas de turno ─────────────────────────────────────────────────
export function PlantillasTurno() {
  const puede = usePuedeGestionar();
  const qc = useQueryClient();
  const m = useMensaje();
  const lista = usePlantillas();
  const [editar, setEditar] = useState<Turno | 'nuevo' | null>(null);
  const estado = useMutation({
    mutationFn: (t: Turno) => gh.patch(`/turnos/plantillas/${t.idturno}/${t.activo ? 'desactivar' : 'activar'}`),
    onSuccess: (_r, t) => { qc.invalidateQueries({ queryKey: ['gh', 'turnos', 'plantillas'] }); m.ok(`Turno ${t.codigo} ${t.activo ? 'desactivado' : 'activado'}`); },
    onError: (e) => m.err(e),
  });
  return (
    <Card>
      <CardHeader icon="schedule" title="Plantillas de turno">
        {puede && <Btn small icon="add" onClick={() => setEditar('nuevo')}>Nuevo turno</Btn>}
      </CardHeader>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Tabla cargando={lista.isLoading} filas={lista.data ?? []} clave={(t) => t.idturno} vacio="Sin plantillas"
        onFila={puede ? (t) => setEditar(t) : undefined}
        columnas={[
          { label: 'Código', render: (t) => <span style={{ borderLeft: `4px solid ${t.color}`, paddingLeft: 8, fontWeight: 700 }}>{t.codigo}</span> },
          { label: 'Nombre', render: (t) => t.nombre },
          { label: 'Horario', render: (t) => `${t.horainicio} a ${t.horafin}${t.cruzaMedianoche ? ' (día siguiente)' : ''}` },
          { label: 'Descanso', align: 'right', render: (t) => `${t.descansominutos} min` },
          { label: 'Aplica a', render: (t) => <span style={{ fontSize: 12.5 }}>{t.cargos?.length ? t.cargos.join(', ') : 'Todos los cargos'}</span> },
          { label: 'Horas', align: 'right', render: (t) => hh(t.horas) },
          { label: 'Nocturnas', align: 'right', render: (t) => (t.nocturnas ? hh(t.nocturnas) : '—') },
          { label: 'Estado', render: (t) => <Badge tone={t.activo ? 'green' : 'gray'}>{t.activo ? 'Activo' : 'Inactivo'}</Badge> },
          ...(puede ? [{
            label: '', align: 'right' as const, render: (t: Turno) => (
              <span onClick={(e) => e.stopPropagation()}>
                <Btn small variant="ghost" icon={t.activo ? 'toggle_on' : 'toggle_off'} title={t.activo ? 'Desactivar' : 'Activar'} disabled={estado.isPending} onClick={() => estado.mutate(t)} />
              </span>
            ),
          }] : []),
        ]} />
      <p style={{ fontSize: 12, color: '#64748b', marginBottom: 0 }}>
        Las horas descuentan el descanso. Si la salida es menor o igual a la entrada, el turno termina al día siguiente. Las horas nocturnas cuentan desde las 19:00 hasta las 06:00.
      </p>
      {editar && <PlantillaModal t={editar === 'nuevo' ? null : editar} onClose={() => setEditar(null)} onOk={(texto) => { setEditar(null); m.ok(texto); }} />}
    </Card>
  );
}

function PlantillaModal({ t, onClose, onOk }: { t: Turno | null; onClose: () => void; onOk: (texto: string) => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    codigo: t?.codigo ?? '', nombre: t?.nombre ?? '', horainicio: t?.horainicio ?? '06:00', horafin: t?.horafin ?? '14:00',
    descansominutos: String(t?.descansominutos ?? 60), color: t?.color ?? '#0D3B8E',
  });
  const cargos = useCargos(true);
  const [idcargos, setIdcargos] = useState<number[]>(t?.idcargos ?? []);
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const [error, setError] = useState('');
  const guardar = useMutation({
    mutationFn: () => {
      const body = { ...f, descansominutos: Number(f.descansominutos) || 0, idcargos };
      return t ? gh.put(`/turnos/plantillas/${t.idturno}`, body) : gh.post('/turnos/plantillas', body);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'turnos', 'plantillas'] }); onOk(`Turno ${f.codigo.toUpperCase()} guardado`); },
    onError: (e) => setError(errorMsg(e)),
  });
  return (
    <Modal titulo={t ? `Editar turno ${t.codigo}` : 'Nuevo turno'} onClose={onClose} ancho={560}>
      {error && <Alerta msg={{ tipo: 'err', texto: error }} onClose={() => setError('')} />}
      <Grid cols={2}>
        <Field label="Código" required><Input value={f.codigo} maxLength={10} onChange={(e) => set('codigo')(e.target.value.toUpperCase())} /></Field>
        <Field label="Nombre" required><Input value={f.nombre} maxLength={60} onChange={(e) => set('nombre')(e.target.value)} /></Field>
        <Field label="Entrada" required><Input type="time" value={f.horainicio} onChange={(e) => set('horainicio')(e.target.value)} /></Field>
        <Field label="Salida" required><Input type="time" value={f.horafin} onChange={(e) => set('horafin')(e.target.value)} /></Field>
        <Field label="Descanso (minutos)"><Input type="number" min={0} max={240} value={f.descansominutos} onChange={(e) => set('descansominutos')(e.target.value)} /></Field>
        <Field label="Color"><Input type="color" value={f.color} onChange={(e) => set('color')(e.target.value)} style={{ height: 38, padding: 2 }} /></Field>
      </Grid>
      <Field label="Cargos a los que aplica (ninguno marcado = todos)">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 14px', maxHeight: 140, overflowY: 'auto', padding: '6px 2px' }}>
          {(cargos.data ?? []).map((c) => (
            <Check key={c.idcargo} label={c.nombre} checked={idcargos.includes(c.idcargo)}
              onChange={(v) => setIdcargos((x) => (v ? [...x, c.idcargo] : x.filter((y) => y !== c.idcargo)))} />
          ))}
        </div>
      </Field>
      {t && <p style={{ fontSize: 12, color: '#64748b' }}>El cambio aplica a las nuevas asignaciones; lo ya programado conserva su horario.</p>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="save" disabled={!f.codigo || !f.nombre || guardar.isPending} onClick={() => { setError(''); guardar.mutate(); }}>{guardar.isPending ? 'Guardando…' : 'Guardar'}</Btn>
      </div>
    </Modal>
  );
}

// ── Horas y recargos proyectados ────────────────────────────────────────
const CATS: { k: Categoria; label: string; titulo: string }[] = [
  { k: 'HO', label: 'HO', titulo: 'Horas ordinarias diurnas' },
  { k: 'RN', label: 'RN', titulo: 'Recargo nocturno' },
  { k: 'RDDF', label: 'RDDF', titulo: 'Recargo dominical/festivo diurno' },
  { k: 'RNDF', label: 'RNDF', titulo: 'Recargo nocturno dominical/festivo' },
  { k: 'HED', label: 'HED', titulo: 'Hora extra diurna' },
  { k: 'HEN', label: 'HEN', titulo: 'Hora extra nocturna' },
  { k: 'HEDDF', label: 'HEDDF', titulo: 'Hora extra diurna dominical/festiva' },
  { k: 'HENDF', label: 'HENDF', titulo: 'Hora extra nocturna dominical/festiva' },
];

export function HorasRecargos() {
  const areas = useAreas();
  const lunes = lunesISO(hoyCO());
  const [desde, setDesde] = useState(lunes);
  const [hasta, setHasta] = useState(sumarDiasISO(lunes, 6));
  const [idarea, setIdarea] = useState('');
  const q = useQuery({
    queryKey: ['gh', 'turnos', 'horas', desde, hasta, idarea], enabled: !!desde && !!hasta,
    queryFn: () => gh.get<HorasReporte>('/turnos/horas', { desde, hasta, idarea }),
  });
  const d = q.data;
  const exportar = () => d && exportarExcel(`horas-${desde}-${hasta}`, [{
    nombre: 'Horas', filas: d.empleados.map((e) => ({
      Documento: e.documento, Empleado: e.empleado, Área: e.area ?? '', Cargo: e.cargo ?? '', Jornadas: e.jornadas,
      ...Object.fromEntries(CATS.map((c) => [c.label, e.horas[c.k]])), Total: e.total, Extras: e.extras, Conducción: e.conduccion,
      'Valor recargos y extras': e.valorRecargos,
    })),
  }]);
  return (
    <Card>
      <CardHeader icon="more_time" title="Horas y recargos proyectados">
        <Btn small variant="secondary" icon="download" disabled={!d?.empleados.length} onClick={exportar}>Excel</Btn>
      </CardHeader>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12, alignItems: 'center' }}>
        <Input type="date" value={desde} title="Desde" onChange={(e) => setDesde(e.target.value)} style={{ width: 150 }} />
        <Input type="date" value={hasta} title="Hasta" onChange={(e) => setHasta(e.target.value)} style={{ width: 150 }} />
        <div style={{ width: 200 }}><Select value={idarea} onChange={setIdarea} vacio="Todas las áreas" opciones={(areas.data ?? []).map((a) => ({ value: a.idarea, label: a.nombre }))} /></div>
        <span style={{ fontSize: 12, color: '#64748b' }}>Máximo 62 días.</span>
      </div>
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      {d && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 14 }}>
          <Kpi label="Horas programadas" valor={hh(d.totales.total)} />
          <Kpi label="Horas extra" valor={hh(d.totales.HED + d.totales.HEN + d.totales.HEDDF + d.totales.HENDF)} tono="#b45309" />
          <Kpi label="Nocturnas (RN)" valor={hh(d.totales.RN + d.totales.RNDF)} />
          <Kpi label="Dominicales/festivas" valor={hh(d.totales.RDDF + d.totales.RNDF)} />
          <Kpi label="Valor recargos y extras" valor={money(d.totales.valorRecargos)} tono="#15803d" />
        </div>
      )}
      <Tabla cargando={q.isLoading} filas={d?.empleados ?? []} clave={(e) => e.idempleado} vacio="No hay horas programadas en el rango"
        columnas={[
          {
            label: 'Empleado', render: (e) => (
              <>{e.empleado}<div style={{ fontSize: 11.5, color: '#64748b' }}>{e.cargo ?? '—'} · {e.jornadas} jornadas</div>
                {!!e.semanasExcedidas.length && <div style={{ fontSize: 11.5, color: '#b91c1c' }}>Excede {d?.jornadaSemanal} h: {e.semanasExcedidas.map((s) => `sem. ${fd(s.semana)} (${hh(s.horas)})`).join(', ')}</div>}
              </>
            ),
          },
          ...CATS.map((c) => ({ label: c.label, align: 'right' as const, render: (e: HorasReporte['empleados'][number]) => (e.horas[c.k] ? e.horas[c.k].toLocaleString('es-CO') : <span style={{ color: '#cbd5e1' }}>0</span>) })),
          { label: 'Total', align: 'right', render: (e) => <b>{hh(e.total)}</b> },
          { label: 'Conducción', align: 'right', render: (e) => (e.conduccion ? hh(e.conduccion) : '—') },
          { label: 'Valor', align: 'right', render: (e) => (e.salario ? money(e.valorRecargos) : <span title="Sin contrato vigente o sin salario" style={{ color: '#94a3b8' }}>—</span>) },
        ]} />
      {d && (
        <p style={{ fontSize: 12, color: '#64748b', marginBottom: 0 }}>
          Proyección según la malla. {CATS.map((c) => `${c.label}: ${c.titulo} (${d.recargos[c.k]} %)`).join(' · ')}. Valor hora = salario / {d.horasMes} h.
          Nocturno desde las {d.inicioNoche}:00. La nómina liquida con las novedades reales.
        </p>
      )}
    </Card>
  );
}

// ── Cumplimiento: programado vs. marcaciones ────────────────────────────
export function CumplimientoTurnos() {
  const puede = usePuedeGestionar();
  const qc = useQueryClient();
  const m = useMensaje();
  const areas = useAreas();
  const hoy = hoyCO();
  const [desde, setDesde] = useState(sumarDiasISO(hoy, -6));
  const [hasta, setHasta] = useState(hoy);
  const [idarea, setIdarea] = useState('');
  const [estado, setEstado] = useState('');
  const q = useQuery({
    queryKey: ['gh', 'turnos', 'cumplimiento', desde, hasta, idarea], enabled: !!desde && !!hasta,
    queryFn: () => gh.get<Cumplimiento>('/turnos/cumplimiento', { desde, hasta, idarea }),
  });
  const aprobarExtras = useMutation({
    mutationFn: ({ id, aprobar, finreal }: { id: number; aprobar: boolean; finreal?: string | null }) =>
      gh.post(`/turnos/programacion/${id}/aprobar-extras`, { aprobar, finreal }),
    onSuccess: (_r, vars) => {
      m.ok(vars.aprobar ? 'Horas extra del reloj aprobadas para nómina' : 'Aprobación de horas extra revocada');
      qc.invalidateQueries({ queryKey: ['gh', 'turnos'] });
    },
    onError: (e) => m.err(e),
  });
  const d = q.data;
  const filas = (d?.items ?? []).filter((x) => !estado || x.estado === estado);
  const r = d?.resumen;
  const exportar = () => d && exportarExcel(`cumplimiento-${desde}-${hasta}`, [{
    nombre: 'Cumplimiento', filas: d.items.map((x) => ({
      Fecha: fd(x.fecha), Documento: x.documento, Empleado: x.empleado, Área: x.area ?? '', Tipo: etiqueta(x.tipo), Turno: x.turno ?? '',
      Inicio: fh(x.inicio), Fin: fh(x.fin), Entrada: x.entrada ? fh(x.entrada) : '', Salida: x.salida ? fh(x.salida) : '',
      'Retardo (min)': x.retardo ?? '', 'Salida anticipada (min)': x.salidaAnticipada ?? '', 'Horas reales': x.horasReales ?? '',
      Estado: etiqueta(x.estado), Ausencia: x.ausencia ?? '',
    })),
  }]);
  return (
    <Card>
      <CardHeader icon="fact_check" title="Cumplimiento de la programación">
        <Btn small variant="secondary" icon="download" disabled={!d?.items.length} onClick={exportar}>Excel</Btn>
      </CardHeader>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12, alignItems: 'center' }}>
        <Input type="date" value={desde} max={hoy} title="Desde" onChange={(e) => setDesde(e.target.value)} style={{ width: 150 }} />
        <Input type="date" value={hasta} max={hoy} title="Hasta" onChange={(e) => setHasta(e.target.value)} style={{ width: 150 }} />
        <div style={{ width: 200 }}><Select value={idarea} onChange={setIdarea} vacio="Todas las áreas" opciones={(areas.data ?? []).map((a) => ({ value: a.idarea, label: a.nombre }))} /></div>
        <div style={{ width: 190 }}><Select value={estado} onChange={setEstado} vacio="Todos los estados" opciones={['CUMPLIDO', 'RETARDO', 'SALIDA_ANTICIPADA', 'INCOMPLETO', 'AUSENTE', 'JUSTIFICADO']} /></div>
        <span style={{ fontSize: 12, color: '#64748b' }}>Máximo 31 días.</span>
      </div>
      {m.msg && <Alerta msg={m.msg} onClose={m.cerrar} />}
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      {d && !d.disponible ? (
        <p style={{ fontSize: 13, color: '#64748b' }}>El control de marcaciones de la nómina (Contabilidad → Nómina) no está instalado: no hay con qué comparar.</p>
      ) : (
        <>
          {r && r.total > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10, marginBottom: 14 }}>
              <Kpi label="Cumplimiento" valor={r.porcentaje != null ? `${r.porcentaje} %` : '—'} tono={(r.porcentaje ?? 0) >= 90 ? '#15803d' : '#b45309'} />
              <Kpi label="Jornadas" valor={r.total} />
              <Kpi label="Retardos" valor={r.retardos ?? 0} tono="#b45309" />
              <Kpi label="Salidas anticipadas" valor={r.salidasAnticipadas ?? 0} tono="#b45309" />
              <Kpi label="Incompletas" valor={r.incompletos ?? 0} tono="#b45309" />
              <Kpi label="Ausentes" valor={r.ausentes ?? 0} tono="#b91c1c" />
              <Kpi label="Justificadas" valor={r.justificados ?? 0} tono="#1d4ed8" />
            </div>
          )}
          <Tabla cargando={q.isLoading} filas={filas} clave={(x) => x.idprogramacion} vacio="No hay jornadas programadas ya iniciadas en el rango"
            columnas={[
              { label: 'Fecha', render: (x) => fd(x.fecha) },
              { label: 'Empleado', render: (x) => <>{x.empleado}<div style={{ fontSize: 11.5, color: '#64748b' }}>{x.area ?? ''}</div></> },
              { label: 'Programado', render: (x) => <>{x.tipo === 'VIAJE' ? 'Viaje' : x.turno ?? 'Manual'} · {x.inicio.slice(11)}–{x.fin.slice(11)}</> },
              { label: 'Entrada', render: (x) => (x.entrada ? x.entrada.slice(11) : '—') },
              { label: 'Salida', render: (x) => (x.salida ? x.salida.slice(11) : '—') },
              { label: 'Retardo', align: 'right', render: (x) => (x.retardo ? `${x.retardo} min` : '—') },
              { label: 'Sale antes', align: 'right', render: (x) => (x.salidaAnticipada ? `${x.salidaAnticipada} min` : '—') },
              { label: 'Horas reales', align: 'right', render: (x) => (x.horasReales != null ? hh(x.horasReales) : '—') },
              {
                label: 'Extras reloj',
                render: (x) => {
                  const minExtra = x.extrasRelojMin ?? 0;
                  if (x.horasrealesaprobadas) {
                    return (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <Badge tone="green">Aprobadas ({x.finrealaprobado?.slice(11) ?? '—'})</Badge>
                        {puede && (
                          <Btn small variant="ghost" disabled={aprobarExtras.isPending}
                            onClick={() => aprobarExtras.mutate({ id: x.idprogramacion, aprobar: false })}>
                            Revocar
                          </Btn>
                        )}
                      </div>
                    );
                  }
                  if (minExtra > 0 && x.salida) {
                    const hExtra = Math.round((minExtra / 60) * 100) / 100;
                    return (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <Badge tone="amber">+{hh(hExtra)}</Badge>
                        {puede && (
                          <Btn small variant="secondary" icon="check" disabled={aprobarExtras.isPending}
                            title="Aprobar salida real del reloj para que entre a nómina (modelo híbrido)"
                            onClick={() => aprobarExtras.mutate({ id: x.idprogramacion, aprobar: true, finreal: x.salida })}>
                            Aprobar
                          </Btn>
                        )}
                      </div>
                    );
                  }
                  return <span style={{ color: '#94a3b8' }}>—</span>;
                },
              },
              { label: 'Estado', render: (x) => <><Estado v={x.estado} />{x.ausencia && <div style={{ fontSize: 11.5, color: '#64748b' }}>{x.ausencia}</div>}</> },
            ]} />
          <p style={{ fontSize: 12, color: '#64748b', marginBottom: 0 }}>
            Compara cada jornada con las marcaciones de entrada y salida registradas en la nómina (desde 3 h antes hasta 4 h después). Tolerancia: {d?.tolerancia ?? 5} min.
            Una ausencia aprobada justifica la falta de marcaciones.
          </p>
        </>
      )}
    </Card>
  );
}
