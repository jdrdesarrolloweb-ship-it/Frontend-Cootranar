import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Layout } from '../../components/layout/Layout';
import { cont } from '../../../infrastructure/services/contabilidadApi';
import {
  Alerta, Badge, Btn, Card, CardHeader, Field, Grid, Kpi, Modal, Tabla, Tabs, escHtml, exportarExcel, hoyCO, imprimirDocumento,
  inputStyle, money, useMensaje,
} from './contUi';

/** Flota: alertas, mantenimientos (revisión e insumos), rutinas preventivas y plan de rodamiento. */
type Pestana = 'alertas' | 'mantenimientos' | 'rutinas' | 'rodamiento';
const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const useVehiculos = () => useQuery({ queryKey: ['cont', 'flota', 'vehiculos'], queryFn: () => cont.get<any[]>('/flota/vehiculos'), staleTime: 60_000 });
const etiquetaVeh = (v: any) => `${v.numeromovil} · ${v.placa}`;

export const FlotaPage = () => {
  const [tab, setTab] = useState<Pestana>('alertas');
  return (
    <Layout>
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'alertas', label: 'Alertas', icon: 'notification_important' }, { id: 'mantenimientos', label: 'Mantenimientos', icon: 'build' },
        { id: 'rutinas', label: 'Rutinas preventivas', icon: 'checklist' }, { id: 'rodamiento', label: 'Plan de rodamiento', icon: 'calendar_month' },
      ]} />
      {tab === 'alertas' && <Alertas />}
      {tab === 'mantenimientos' && <Mantenimientos />}
      {tab === 'rutinas' && <Rutinas />}
      {tab === 'rodamiento' && <Rodamiento />}
    </Layout>
  );
};

function Alertas() {
  const [dias, setDias] = useState(30);
  const q = useQuery({ queryKey: ['cont', 'flota', 'alertas', dias], queryFn: () => cont.get<any>('/flota/alertas', { dias }) });
  const vs = q.data?.vehiculos ?? [];
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 12 }}>
        <Kpi label="Vehículos con alertas" valor={vs.length} /><Kpi label="Alertas vencidas" valor={q.data?.vencidas ?? 0} tono="#b91c1c" />
        <Kpi label="Bloqueados para rodamiento" valor={vs.filter((v: any) => v.bloqueado).length} tono="#b45309" />
      </div>
      <Card>
        <CardHeader icon="notification_important" title="Alertas de mantenimiento y documentos">
          <select value={dias} onChange={(e) => setDias(Number(e.target.value))} style={{ ...inputStyle, width: 170 }} aria-label="Horizonte"><option value={15}>Próximos 15 días</option><option value={30}>Próximos 30 días</option><option value={60}>Próximos 60 días</option></select>
        </CardHeader>
        <p style={{ padding: '0 20px', fontSize: 12, color: '#64748b' }}>Rutinas vencidas o próximas (por kilómetros o por fecha), revisiones técnicas NO APTO y documentos del vehículo (SOAT, tecnomecánica, licencia y pólizas). Un documento vencido o una revisión NO APTO saca el bus del plan de rodamiento.</p>
        <Tabla cargando={q.isLoading} filas={vs} clave={(v: any) => v.idvehiculo} vacio="Sin alertas: todo al día" columnas={[
          { label: 'Vehículo', render: (v: any) => <b>{etiquetaVeh(v)}</b> }, { label: 'Km', align: 'right', render: (v: any) => v.kilometraje?.toLocaleString('es-CO') ?? '—' },
          { label: 'Alertas', render: (v: any) => <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>{v.alertas.map((a: any, i: number) => (
            <span key={i}><Badge tone={a.estado === 'VENCIDO' ? 'red' : 'amber'}>{a.clase === 'DOCUMENTO' ? 'Documento' : a.clase === 'REVISION' ? 'Revisión' : 'Mantenimiento'}</Badge> {a.detalle}{a.proximoKm ? ` · a los ${a.proximoKm.toLocaleString('es-CO')} km` : ''}{a.proximaFecha && a.clase === 'MANTENIMIENTO' ? ` · ${a.proximaFecha}` : ''}</span>))}</div> },
          { label: 'Rodamiento', render: (v: any) => v.bloqueado ? <Badge tone="red">Fuera</Badge> : <Badge tone="green">Disponible</Badge> },
        ]} />
      </Card>
    </>
  );
}

function Mantenimientos() {
  const m = useMensaje();
  const qc = useQueryClient();
  const vehs = useVehiculos();
  const rutinas = useQuery({ queryKey: ['cont', 'flota', 'rutinas'], queryFn: () => cont.get<any[]>('/flota/rutinas') });
  const [idv, setIdv] = useState<number | ''>('');
  const q = useQuery({ queryKey: ['cont', 'flota', 'mant', idv], queryFn: () => cont.get<any[]>('/flota/mantenimientos', { idvehiculo: idv || undefined }) });
  const [form, setForm] = useState<any | null>(null);
  const guardar = useMutation({
    mutationFn: () => cont.post('/flota/mantenimientos', { ...form, idvehiculo: Number(form.idvehiculo), idrutina: form.idrutina ? Number(form.idrutina) : undefined, kilometraje: form.kilometraje === '' ? undefined : Number(form.kilometraje), costo: form.costo === '' ? undefined : Number(form.costo), insumos: form.insumos.filter((x: any) => x.nombre).map((x: any) => ({ ...x, cantidad: Number(x.cantidad || 1), valor: Number(x.valor || 0) })) }),
    onSuccess: () => { m.ok('Mantenimiento registrado'); setForm(null); qc.invalidateQueries({ queryKey: ['cont', 'flota'] }); }, onError: (e) => m.err(e),
  });
  const anular = useMutation({ mutationFn: (id: number) => cont.patch(`/flota/mantenimientos/${id}/anular`), onSuccess: () => { m.ok('Registro anulado'); qc.invalidateQueries({ queryKey: ['cont', 'flota'] }); }, onError: (e) => m.err(e) });
  const total = (q.data ?? []).reduce((a: number, x: any) => a + Number(x.costo || 0), 0);
  const nuevo = (rutina?: any) => setForm({ idvehiculo: idv || '', idrutina: rutina?.idrutina ?? '', tipo: rutina ? 'PREVENTIVO' : 'CORRECTIVO', fecha: hoyCO(), kilometraje: '', descripcion: rutina?.nombre ?? '', proveedor: '', costo: '', resultado: '', insumos: (rutina?.insumos ?? []).map((x: any) => ({ ...x })) });
  return (
    <>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Card>
        <CardHeader icon="build" title="Mantenimientos, revisiones e insumos">
          <select value={idv} onChange={(e) => setIdv(e.target.value ? Number(e.target.value) : '')} style={{ ...inputStyle, width: 200 }} aria-label="Vehículo"><option value="">Todos los vehículos</option>{(vehs.data ?? []).map((v: any) => <option key={v.idvehiculo} value={v.idvehiculo}>{etiquetaVeh(v)}</option>)}</select>
          <Btn variant="secondary" icon="download" disabled={!q.data?.length} onClick={() => exportarExcel('mantenimientos', [{ nombre: 'Mantenimientos', filas: (q.data ?? []).map((x: any) => ({ Fecha: String(x.fecha).slice(0, 10), Movil: x.numeromovil, Placa: x.placa, Tipo: x.tipo, Rutina: x.rutina ?? '', Km: x.kilometraje, Descripcion: x.descripcion, Proveedor: x.proveedor ?? '', Costo: Number(x.costo), Resultado: x.resultado ?? '', 'Próximo km': x.proximokm ?? '', 'Próxima fecha': x.proximafecha ? String(x.proximafecha).slice(0, 10) : '' })) }])}>Excel</Btn>
          <Btn icon="add" onClick={() => nuevo()}>Registrar</Btn>
        </CardHeader>
        <p style={{ padding: '0 20px', fontSize: 12, color: '#64748b' }}>Total en el listado: <b>{money(total)}</b>. Para cobrar un arreglo de un bus de socio, regístrelo también como cargo en <i>Liquidación a propietarios › Cargos al socio</i>.</p>
        <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(x: any) => x.idmantenimiento} vacio="Sin registros" columnas={[
          { label: 'Fecha', render: (x: any) => String(x.fecha).slice(0, 10) }, { label: 'Vehículo', render: (x: any) => `${x.numeromovil} · ${x.placa}` },
          { label: 'Tipo', render: (x: any) => <Badge tone={x.tipo === 'PREVENTIVO' ? 'blue' : x.tipo === 'REVISION' ? 'gray' : 'amber'}>{x.tipo}</Badge> },
          { label: 'Detalle', render: (x: any) => <>{x.descripcion}{x.rutina ? <span style={{ color: '#64748b' }}> · {x.rutina}</span> : null}{x.insumos?.length ? <div style={{ fontSize: 11.5, color: '#64748b' }}>{x.insumos.map((i: any) => `${i.cantidad} ${i.unidad} ${i.nombre}`).join(', ')}</div> : null}</> },
          { label: 'Km', align: 'right', render: (x: any) => x.kilometraje?.toLocaleString('es-CO') ?? '—' }, { label: 'Costo', align: 'right', render: (x: any) => money(x.costo) },
          { label: 'Resultado', render: (x: any) => x.resultado ? <Badge tone={x.resultado === 'APROBADO' ? 'green' : x.resultado === 'NO_APTO' ? 'red' : 'amber'}>{x.resultado.replace('_', ' ')}</Badge> : '—' },
          { label: 'Próximo', render: (x: any) => [x.proximokm && `${x.proximokm.toLocaleString('es-CO')} km`, x.proximafecha && String(x.proximafecha).slice(0, 10)].filter(Boolean).join(' · ') || '—' },
          { label: '', render: (x: any) => <Btn small variant="ghost" icon="block" title="Anular" onClick={() => { if (window.confirm('¿Anular este registro?')) anular.mutate(x.idmantenimiento); }} /> },
        ]} />
      </Card>
      {form && (
        <Modal titulo="Registrar mantenimiento o revisión" onClose={() => setForm(null)} ancho={940}>
          <Grid cols={4}>
            <Field label="Vehículo" required><select value={form.idvehiculo} onChange={(e) => setForm({ ...form, idvehiculo: e.target.value })} style={inputStyle}><option value="">— Elegir —</option>{(vehs.data ?? []).map((v: any) => <option key={v.idvehiculo} value={v.idvehiculo}>{etiquetaVeh(v)}</option>)}</select></Field>
            <Field label="Tipo" required><select value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })} style={inputStyle}><option value="PREVENTIVO">Preventivo</option><option value="CORRECTIVO">Correctivo</option><option value="REVISION">Revisión técnica</option></select></Field>
            <Field label="Rutina"><select value={form.idrutina} onChange={(e) => { const r = (rutinas.data ?? []).find((x: any) => String(x.idrutina) === e.target.value); setForm({ ...form, idrutina: e.target.value, descripcion: form.descripcion || r?.nombre || '', insumos: form.insumos.length ? form.insumos : (r?.insumos ?? []).map((x: any) => ({ ...x })) }); }} style={inputStyle}><option value="">— Ninguna —</option>{(rutinas.data ?? []).filter((r: any) => r.activo).map((r: any) => <option key={r.idrutina} value={r.idrutina}>{r.nombre}</option>)}</select></Field>
            <Field label="Fecha" required><input type="date" value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })} style={inputStyle} /></Field>
            <Field label="Kilometraje"><input type="number" min={0} value={form.kilometraje} onChange={(e) => setForm({ ...form, kilometraje: e.target.value })} style={inputStyle} /></Field>
            <Field label="Descripción" required><input value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} style={inputStyle} /></Field>
            <Field label="Proveedor / taller"><input value={form.proveedor} onChange={(e) => setForm({ ...form, proveedor: e.target.value })} style={inputStyle} /></Field>
            {form.tipo === 'REVISION'
              ? <Field label="Resultado"><select value={form.resultado} onChange={(e) => setForm({ ...form, resultado: e.target.value })} style={inputStyle}><option value="">—</option><option value="APROBADO">Aprobado</option><option value="CON_NOVEDAD">Con novedad</option><option value="NO_APTO">No apto</option></select></Field>
              : <Field label="Costo total"><input type="number" min={0} value={form.costo} onChange={(e) => setForm({ ...form, costo: e.target.value })} style={inputStyle} placeholder="Suma de insumos" /></Field>}
          </Grid>
          <h4 style={{ fontSize: 13, margin: '12px 0 6px' }}>Insumos</h4>
          {form.insumos.map((x: any, i: number) => {
            const set = (c: any) => setForm({ ...form, insumos: form.insumos.map((y: any, j: number) => (j === i ? { ...y, ...c } : y)) });
            return (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: '3fr 1fr 1fr 1.5fr 40px', gap: 6, marginBottom: 6 }}>
                <input value={x.nombre} onChange={(e) => set({ nombre: e.target.value })} style={inputStyle} placeholder="Insumo" aria-label="Insumo" />
                <input type="number" value={x.cantidad} onChange={(e) => set({ cantidad: e.target.value })} style={inputStyle} aria-label="Cantidad" />
                <input value={x.unidad ?? ''} onChange={(e) => set({ unidad: e.target.value })} style={inputStyle} placeholder="UND" aria-label="Unidad" />
                <input type="number" value={x.valor} onChange={(e) => set({ valor: e.target.value })} style={inputStyle} placeholder="Valor unitario" aria-label="Valor" />
                <Btn small variant="ghost" icon="delete" title="Quitar" onClick={() => setForm({ ...form, insumos: form.insumos.filter((_: any, j: number) => j !== i) })} />
              </div>
            );
          })}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10 }}>
            <Btn variant="secondary" icon="add" onClick={() => setForm({ ...form, insumos: [...form.insumos, { nombre: '', cantidad: 1, unidad: 'UND', valor: '' }] })}>Insumo</Btn>
            <div style={{ display: 'flex', gap: 8 }}>
              <Btn variant="secondary" onClick={() => setForm(null)}>Cancelar</Btn>
              <Btn icon="save" disabled={!form.idvehiculo || !form.descripcion || guardar.isPending} onClick={() => guardar.mutate()}>Guardar</Btn>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

function Rutinas() {
  const m = useMensaje();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['cont', 'flota', 'rutinas'], queryFn: () => cont.get<any[]>('/flota/rutinas') });
  const [form, setForm] = useState<any | null>(null);
  const guardar = useMutation({
    mutationFn: () => { const b = { ...form, cadakm: form.cadakm ? Number(form.cadakm) : undefined, cadadias: form.cadadias ? Number(form.cadadias) : undefined, insumos: form.insumos.filter((x: any) => x.nombre).map((x: any) => ({ ...x, cantidad: Number(x.cantidad || 1), valor: Number(x.valor || 0) })) }; return form.idrutina ? cont.put(`/flota/rutinas/${form.idrutina}`, b) : cont.post('/flota/rutinas', b); },
    onSuccess: () => { m.ok('Rutina guardada'); setForm(null); qc.invalidateQueries({ queryKey: ['cont', 'flota'] }); }, onError: (e) => m.err(e),
  });
  return (
    <>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Card>
        <CardHeader icon="checklist" title="Rutinas de mantenimiento preventivo">
          <Btn icon="add" onClick={() => setForm({ nombre: '', cadakm: '', cadadias: '', activo: true, insumos: [] })}>Nueva rutina</Btn>
        </CardHeader>
        <p style={{ padding: '0 20px', fontSize: 12, color: '#64748b' }}>Ej.: cambio de aceite cada 10.000 km o 180 días, alineación cada 20.000 km, revisión de frenos cada 90 días. La alerta sale con lo que se cumpla primero.</p>
        <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(r: any) => r.idrutina} onFila={(r: any) => setForm({ ...r, cadakm: r.cadakm ?? '', cadadias: r.cadadias ?? '', insumos: r.insumos ?? [] })} vacio="Sin rutinas" columnas={[
          { label: 'Rutina', render: (r: any) => r.nombre }, { label: 'Cada km', align: 'right', render: (r: any) => r.cadakm?.toLocaleString('es-CO') ?? '—' },
          { label: 'Cada días', align: 'right', render: (r: any) => r.cadadias ?? '—' }, { label: 'Insumos', render: (r: any) => (r.insumos ?? []).map((x: any) => x.nombre).join(', ') || '—' },
          { label: 'Estado', render: (r: any) => <Badge tone={r.activo ? 'green' : 'gray'}>{r.activo ? 'Activa' : 'Inactiva'}</Badge> },
        ]} />
      </Card>
      {form && (
        <Modal titulo={form.idrutina ? 'Editar rutina' : 'Nueva rutina'} onClose={() => setForm(null)} ancho={800}>
          <Grid cols={4}>
            <Field label="Nombre" required><input value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} style={inputStyle} /></Field>
            <Field label="Cada km"><input type="number" min={1} value={form.cadakm} onChange={(e) => setForm({ ...form, cadakm: e.target.value })} style={inputStyle} /></Field>
            <Field label="Cada días"><input type="number" min={1} value={form.cadadias} onChange={(e) => setForm({ ...form, cadadias: e.target.value })} style={inputStyle} /></Field>
            <Field label="Estado"><select value={form.activo ? 'si' : 'no'} onChange={(e) => setForm({ ...form, activo: e.target.value === 'si' })} style={inputStyle}><option value="si">Activa</option><option value="no">Inactiva</option></select></Field>
          </Grid>
          <h4 style={{ fontSize: 13, margin: '12px 0 6px' }}>Insumos típicos</h4>
          {form.insumos.map((x: any, i: number) => {
            const set = (c: any) => setForm({ ...form, insumos: form.insumos.map((y: any, j: number) => (j === i ? { ...y, ...c } : y)) });
            return (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: '3fr 1fr 1fr 1.5fr 40px', gap: 6, marginBottom: 6 }}>
                <input value={x.nombre} onChange={(e) => set({ nombre: e.target.value })} style={inputStyle} placeholder="Insumo" aria-label="Insumo" />
                <input type="number" value={x.cantidad} onChange={(e) => set({ cantidad: e.target.value })} style={inputStyle} aria-label="Cantidad" />
                <input value={x.unidad ?? ''} onChange={(e) => set({ unidad: e.target.value })} style={inputStyle} placeholder="UND" aria-label="Unidad" />
                <input type="number" value={x.valor} onChange={(e) => set({ valor: e.target.value })} style={inputStyle} placeholder="Valor estimado" aria-label="Valor" />
                <Btn small variant="ghost" icon="delete" title="Quitar" onClick={() => setForm({ ...form, insumos: form.insumos.filter((_: any, j: number) => j !== i) })} />
              </div>
            );
          })}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10 }}>
            <Btn variant="secondary" icon="add" onClick={() => setForm({ ...form, insumos: [...form.insumos, { nombre: '', cantidad: 1, unidad: 'UND', valor: '' }] })}>Insumo</Btn>
            <div style={{ display: 'flex', gap: 8 }}>
              <Btn variant="secondary" onClick={() => setForm(null)}>Cancelar</Btn>
              <Btn icon="save" disabled={!form.nombre || (!form.cadakm && !form.cadadias) || guardar.isPending} onClick={() => guardar.mutate()}>Guardar</Btn>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

function Rodamiento() {
  const m = useMensaje();
  const qc = useQueryClient();
  const vehs = useVehiculos();
  const rutas = useQuery({ queryKey: ['cont', 'flota', 'rutas'], queryFn: () => cont.get<any[]>('/flota/rutas'), staleTime: 60_000 });
  const planes = useQuery({ queryKey: ['cont', 'flota', 'planes'], queryFn: () => cont.get<any[]>('/flota/rodamiento') });
  const [cfg, setCfg] = useState<any | null>(null);
  const [vista, setVista] = useState<any | null>(null);
  const [ver, setVer] = useState<number | null>(null);
  const plan = useQuery({ queryKey: ['cont', 'flota', 'plan', ver], queryFn: () => cont.get<any>(`/flota/rodamiento/${ver}`), enabled: !!ver });
  const cuerpo = () => ({ ...cfg, turnos: cfg.turnos.filter((t: any) => t.idruta && t.hora).map((t: any) => ({ idruta: Number(t.idruta), hora: t.hora })), idvehiculos: cfg.idvehiculos });
  const generar = useMutation({ mutationFn: () => cont.post('/flota/rodamiento/generar', cuerpo()), onSuccess: setVista, onError: (e) => m.err(e) });
  const guardar = useMutation({ mutationFn: () => cont.post('/flota/rodamiento', cuerpo()), onSuccess: (r: any) => { m.ok(`Plan guardado: ${r.asignaciones} turno(s)${r.avisos.length ? ` · ${r.avisos.length} sin vehículo` : ''}`); setCfg(null); setVista(null); qc.invalidateQueries({ queryKey: ['cont', 'flota'] }); }, onError: (e) => m.err(e) });
  const estado = useMutation({ mutationFn: ({ id, estado }: any) => cont.patch(`/flota/rodamiento/${id}/estado`, { estado }), onSuccess: () => { m.ok('Estado actualizado'); qc.invalidateQueries({ queryKey: ['cont', 'flota'] }); }, onError: (e) => m.err(e) });
  const cambiar = useMutation({ mutationFn: (d: any) => cont.put(`/flota/rodamiento/${ver}/turno`, d), onSuccess: () => { m.ok('Turno actualizado'); plan.refetch(); }, onError: (e) => m.err(e) });
  const vehMap = useMemo(() => new Map((vehs.data ?? []).map((v: any) => [v.idvehiculo, v])), [vehs.data]);
  const rutaMap = useMemo(() => new Map((rutas.data ?? []).map((r: any) => [r.idruta, r.nombre])), [rutas.data]);
  const imprimir = (p: any) => {
    const fechas = [...new Set(p.detalle.map((d: any) => d.fecha))] as string[];
    const turnos = [...new Set(p.detalle.map((d: any) => `${d.hora}|${d.ruta}`))] as string[];
    const celda = (f: string, t: string) => { const d = p.detalle.find((x: any) => x.fecha === f && `${x.hora}|${x.ruta}` === t); return d?.numeromovil ? `${d.numeromovil}` : '—'; };
    imprimirDocumento(`Rodamiento ${p.nombre}`, `<h1>Plan de rodamiento · ${escHtml(p.nombre)}</h1><div class="muted">${escHtml(String(p.desde).slice(0, 10))} a ${escHtml(String(p.hasta).slice(0, 10))} · ${escHtml(p.estado)}</div>
      <table><thead><tr><th>Turno</th>${fechas.map((f) => `<th>${escHtml(f.slice(5))}<br/>${DIAS[new Date(`${f}T12:00:00Z`).getUTCDay()]}</th>`).join('')}</tr></thead>
      <tbody>${turnos.map((t) => `<tr><td>${escHtml(t.split('|')[0])} ${escHtml(t.split('|')[1])}</td>${fechas.map((f) => `<td>${escHtml(celda(f, t))}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
  };
  const lista = vista?.asignaciones ?? [];
  return (
    <>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Card>
        <CardHeader icon="calendar_month" title="Planes de rodamiento">
          <Btn icon="add" onClick={() => { setVista(null); setCfg({ nombre: '', desde: hoyCO(), hasta: hoyCO(), turnos: [{ idruta: '', hora: '06:00' }], idvehiculos: [], diasSemana: [], respetarDocumentos: true }); }}>Nuevo plan</Btn>
        </CardHeader>
        <p style={{ padding: '0 20px', fontSize: 12, color: '#64748b' }}>Reparte los buses entre las rutas y horarios de cada día rotando para que todos trabajen parejo, sin repetir un bus en el mismo día mientras haya otros, y saltando los que tienen documentos vencidos o revisión NO APTO. Los viajes se siguen creando en <i>Viajes</i>; el plan marca cuáles ya están creados.</p>
        <Tabla cargando={planes.isLoading} filas={planes.data ?? []} clave={(p: any) => p.idplan} onFila={(p: any) => setVer(p.idplan)} vacio="Sin planes" columnas={[
          { label: 'Plan', render: (p: any) => p.nombre }, { label: 'Desde', render: (p: any) => String(p.desde).slice(0, 10) }, { label: 'Hasta', render: (p: any) => String(p.hasta).slice(0, 10) },
          { label: 'Turnos', align: 'right', render: (p: any) => p.turnos }, { label: 'Sin bus', align: 'right', render: (p: any) => p.sinvehiculo ? <Badge tone="red">{p.sinvehiculo}</Badge> : '—' },
          { label: 'Estado', render: (p: any) => <Badge tone={p.estado === 'PUBLICADO' ? 'green' : p.estado === 'BORRADOR' ? 'amber' : 'red'}>{p.estado}</Badge> },
        ]} />
      </Card>
      {cfg && (
        <Modal titulo="Nuevo plan de rodamiento" onClose={() => setCfg(null)} ancho={1100}>
          <Grid cols={4}>
            <Field label="Nombre" required><input value={cfg.nombre} onChange={(e) => setCfg({ ...cfg, nombre: e.target.value })} style={inputStyle} placeholder="Rodamiento diciembre semana 1" /></Field>
            <Field label="Desde" required><input type="date" value={cfg.desde} onChange={(e) => setCfg({ ...cfg, desde: e.target.value })} style={inputStyle} /></Field>
            <Field label="Hasta" required><input type="date" value={cfg.hasta} onChange={(e) => setCfg({ ...cfg, hasta: e.target.value })} style={inputStyle} /></Field>
            <Field label="Documentos"><select value={cfg.respetarDocumentos ? 'si' : 'no'} onChange={(e) => setCfg({ ...cfg, respetarDocumentos: e.target.value === 'si' })} style={inputStyle}><option value="si">Excluir vencidos</option><option value="no">No validar</option></select></Field>
          </Grid>
          <div style={{ marginTop: 10, fontSize: 12.5 }}>Días: {DIAS.map((d, i) => (
            <label key={d} style={{ marginRight: 10 }}><input type="checkbox" checked={!cfg.diasSemana.length || cfg.diasSemana.includes(i)} onChange={(e) => {
              const base = cfg.diasSemana.length ? cfg.diasSemana : [0, 1, 2, 3, 4, 5, 6];
              const nuevo = e.target.checked ? [...base, i] : base.filter((x: number) => x !== i);
              setCfg({ ...cfg, diasSemana: nuevo.length === 7 ? [] : [...new Set(nuevo)].sort() });
            }} /> {d}</label>))}</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginTop: 12 }}>
            <div>
              <h4 style={{ fontSize: 13, margin: '0 0 6px' }}>Turnos (ruta y hora de salida)</h4>
              {cfg.turnos.map((t: any, i: number) => (
                <div key={i} style={{ display: 'grid', gridTemplateColumns: '3fr 1fr 40px', gap: 6, marginBottom: 6 }}>
                  <select value={t.idruta} onChange={(e) => setCfg({ ...cfg, turnos: cfg.turnos.map((x: any, j: number) => (j === i ? { ...x, idruta: e.target.value } : x)) })} style={inputStyle} aria-label="Ruta"><option value="">— Ruta —</option>{(rutas.data ?? []).filter((r: any) => r.activo).map((r: any) => <option key={r.idruta} value={r.idruta}>{r.nombre}</option>)}</select>
                  <input type="time" value={t.hora} onChange={(e) => setCfg({ ...cfg, turnos: cfg.turnos.map((x: any, j: number) => (j === i ? { ...x, hora: e.target.value } : x)) })} style={inputStyle} aria-label="Hora" />
                  <Btn small variant="ghost" icon="delete" title="Quitar" onClick={() => setCfg({ ...cfg, turnos: cfg.turnos.filter((_: any, j: number) => j !== i) })} />
                </div>))}
              <Btn small variant="secondary" icon="add" onClick={() => setCfg({ ...cfg, turnos: [...cfg.turnos, { idruta: '', hora: '' }] })}>Turno</Btn>
            </div>
            <div>
              <h4 style={{ fontSize: 13, margin: '0 0 6px' }}>Vehículos que rotan (en orden)</h4>
              <div style={{ maxHeight: 220, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 8, padding: 6 }}>
                {(vehs.data ?? []).filter((v: any) => v.activo).map((v: any) => (
                  <label key={v.idvehiculo} style={{ display: 'block', fontSize: 12.5 }}><input type="checkbox" checked={cfg.idvehiculos.includes(v.idvehiculo)} onChange={(e) => setCfg({ ...cfg, idvehiculos: e.target.checked ? [...cfg.idvehiculos, v.idvehiculo] : cfg.idvehiculos.filter((x: number) => x !== v.idvehiculo) })} /> {etiquetaVeh(v)}</label>))}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
            <Btn variant="secondary" icon="calculate" disabled={!cfg.idvehiculos.length || !cfg.turnos.some((t: any) => t.idruta && t.hora) || generar.isPending} onClick={() => generar.mutate()}>Generar vista previa</Btn>
          </div>
          {vista && <>
            {(vista.avisos.length > 0 || vista.excluidos.length > 0) && <div style={{ background: '#fef3c7', borderRadius: 8, padding: 8, fontSize: 12.5, margin: '10px 0' }}>
              {vista.excluidos.map((x: any) => <div key={x.idvehiculo}>Fuera: {vehMap.get(x.idvehiculo) ? etiquetaVeh(vehMap.get(x.idvehiculo)) : x.idvehiculo} — {x.motivo}</div>)}
              {vista.avisos.slice(0, 8).map((a: string) => <div key={a}>{a}</div>)}
            </div>}
            <div style={{ maxHeight: 260, overflowY: 'auto' }}>
              <Tabla filas={lista} clave={(a: any) => `${a.fecha}-${a.idruta}-${a.hora}`} columnas={[
                { label: 'Fecha', render: (a: any) => `${a.fecha} ${DIAS[new Date(`${a.fecha}T12:00:00Z`).getUTCDay()]}` }, { label: 'Hora', render: (a: any) => a.hora },
                { label: 'Ruta', render: (a: any) => rutaMap.get(a.idruta) ?? a.idruta },
                { label: 'Vehículo', render: (a: any) => a.idvehiculo ? etiquetaVeh(vehMap.get(a.idvehiculo) ?? { numeromovil: a.idvehiculo, placa: '' }) : <Badge tone="red">Sin vehículo</Badge> },
              ]} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
              <Btn variant="secondary" onClick={() => setCfg(null)}>Cancelar</Btn>
              <Btn icon="save" disabled={!cfg.nombre || guardar.isPending} onClick={() => guardar.mutate()}>Guardar plan</Btn>
            </div>
          </>}
        </Modal>
      )}
      {ver && plan.data && (
        <Modal titulo={`Rodamiento · ${plan.data.nombre}`} onClose={() => setVer(null)} ancho={1000}>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginBottom: 10 }}>
            <Btn variant="secondary" icon="print" onClick={() => imprimir(plan.data)}>Imprimir</Btn>
            {plan.data.estado === 'BORRADOR' && <Btn variant="success" icon="publish" onClick={() => estado.mutate({ id: ver, estado: 'PUBLICADO' })}>Publicar</Btn>}
            {plan.data.estado !== 'ANULADO' && <Btn variant="danger" icon="block" onClick={() => { if (window.confirm('¿Anular el plan?')) estado.mutate({ id: ver, estado: 'ANULADO' }); }}>Anular</Btn>}
          </div>
          <div style={{ maxHeight: 460, overflowY: 'auto' }}>
            <Tabla filas={plan.data.detalle} clave={(d: any) => `${d.fecha}-${d.idruta}-${d.hora}`} columnas={[
              { label: 'Fecha', render: (d: any) => `${d.fecha} ${DIAS[new Date(`${d.fecha}T12:00:00Z`).getUTCDay()]}` }, { label: 'Hora', render: (d: any) => d.hora }, { label: 'Ruta', render: (d: any) => d.ruta },
              { label: 'Vehículo', render: (d: any) => (
                <select value={d.idvehiculo ?? ''} disabled={plan.data.estado === 'ANULADO'} onChange={(e) => cambiar.mutate({ fecha: d.fecha, idruta: d.idruta, hora: d.hora, idvehiculo: e.target.value ? Number(e.target.value) : null })} style={{ ...inputStyle, width: 170 }} aria-label="Vehículo">
                  <option value="">— Sin vehículo —</option>{(vehs.data ?? []).map((v: any) => <option key={v.idvehiculo} value={v.idvehiculo}>{etiquetaVeh(v)}</option>)}
                </select>) },
              { label: 'Viaje', render: (d: any) => d.viajeCreado ? <Badge tone="green">Creado</Badge> : <Badge tone="gray">Por crear</Badge> },
            ]} />
          </div>
        </Modal>
      )}
    </>
  );
}
