import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Layout } from '../../components/layout/Layout';
import { gh, type Ausencia, type Paginado } from '../../../infrastructure/services/gestionHumanaApi';
import {
  Card, CardHeader, Btn, Tabla, Paginador, Alerta, Tabs, useMensaje, useTabUrl, Encabezado, Estado, Select, Input, useAreas,
  usePuedeGestionar, etiqueta, fd, hoyCO, MESES, exportarExcel, VerArchivo, Modal, Field, Grid, Check, errorMsg,
} from './ghUi';
import { NuevaAusenciaModal, AusenciaDetalleModal, useTiposAusencia } from './AusenciaModales';
import { RecobrosTab } from './Recobros';

type Tab = 'pendientes' | 'todas' | 'calendario' | 'recobros';
const TABS: readonly Tab[] = ['pendientes', 'todas', 'calendario', 'recobros'];

const COLOR: Record<string, string> = {
  VACACIONES: '#0ea5e9', PERMISO: '#a855f7', LIC_REMUNERADA: '#22c55e', LIC_NO_REMUNERADA: '#64748b',
  LIC_MATERNIDAD: '#ec4899', LIC_PATERNIDAD: '#6366f1', INC_GENERAL: '#f97316', INC_LABORAL: '#ef4444',
};

export const AusentismoPage = () => {
  const puede = usePuedeGestionar();
  const [tab, setTab] = useTabUrl<Tab>('pendientes', TABS);
  const m = useMensaje();
  const [nueva, setNueva] = useState(false);
  const [colectivas, setColectivas] = useState(false);
  const [ver, setVer] = useState<Ausencia | null>(null);
  const pend = useQuery({ queryKey: ['gh', 'ausencias', 'conteo-pendientes'], queryFn: () => gh.get<Paginado<Ausencia>>('/ausencias', { estado: 'SOLICITADA', limit: 1 }) });
  const nPend = pend.data?.paginacion.total ?? 0;
  return (
    <Layout>
      <Encabezado icono="event_busy" titulo="Ausentismo" subtitulo="Vacaciones, permisos, licencias e incapacidades">
        {puede && <Btn variant="secondary" icon="beach_access" onClick={() => setColectivas(true)}>Vacaciones colectivas</Btn>}
        {puede && <Btn icon="add" onClick={() => setNueva(true)}>Registrar ausencia</Btn>}
      </Encabezado>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'pendientes', label: `Por aprobar${nPend ? ` (${nPend})` : ''}`, icon: 'pending_actions' },
        { id: 'todas', label: 'Todas', icon: 'list' }, { id: 'calendario', label: 'Calendario', icon: 'calendar_month' },
        { id: 'recobros', label: 'Recobro de incapacidades', icon: 'request_quote' },
      ]} />
      {tab === 'pendientes' && <ListaAusencias soloPendientes onVer={setVer} />}
      {tab === 'todas' && <ListaAusencias onVer={setVer} />}
      {tab === 'calendario' && <Calendario onVer={setVer} />}
      {tab === 'recobros' && <RecobrosTab />}
      {nueva && <NuevaAusenciaModal onClose={() => setNueva(false)} onOk={(a) => { setNueva(false); m.ok(`${a.nombretipo} de ${a.empleado} registrada (${etiqueta(a.estado)})`); }} />}
      {colectivas && <VacacionesColectivasModal onClose={() => setColectivas(false)} onOk={(r) => { setColectivas(false); m.ok(`Vacaciones colectivas programadas: ${r.creadas} de ${r.total} empleados`); }} />}
      {ver && <AusenciaDetalleModal a={ver} onClose={() => setVer(null)} onCambio={(t) => { setVer(null); m.ok(t); }} />}
    </Layout>
  );
};

function VacacionesColectivasModal({ onClose, onOk }: { onClose: () => void; onOk: (r: { total: number; creadas: number }) => void }) {
  const qc = useQueryClient();
  const areas = useAreas(true);
  const [fechainicio, setInicio] = useState(hoyCO());
  const [fechafin, setFin] = useState(hoyCO());
  const [idarea, setIdarea] = useState('');
  const [anticipadas, setAnticipadas] = useState(true);
  const [observacion, setObs] = useState('Vacaciones colectivas');
  const m = useMutation({
    mutationFn: () => gh.post<{ total: number; creadas: number }>('/ausencias/vacaciones-colectivas', {
      fechainicio, fechafin, idarea: idarea ? Number(idarea) : undefined, anticipadas, observacion,
    }),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ['gh'] }); onOk(r); },
  });
  return (
    <Modal titulo="Programar vacaciones colectivas" onClose={onClose} ancho={520}>
      {m.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(m.error) }} />}
      <Grid cols={2}>
        <Field label="Desde" required><Input type="date" value={fechainicio} onChange={(e) => setInicio(e.target.value)} /></Field>
        <Field label="Hasta" required><Input type="date" value={fechafin} min={fechainicio} onChange={(e) => setFin(e.target.value)} /></Field>
      </Grid>
      <Field label="Área (vacío = toda la planta activa)">
        <Select value={idarea} onChange={setIdarea} vacio="Toda la planta activa" opciones={(areas.data ?? []).map((a) => ({ value: a.idarea, label: a.nombre }))} />
      </Field>
      <Field label="Observación"><Input value={observacion} onChange={(e) => setObs(e.target.value)} /></Field>
      <Check checked={anticipadas} onChange={setAnticipadas} label="Permitir vacaciones anticipadas si el saldo no alcanza" />
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="beach_access" disabled={!fechainicio || !fechafin || m.isPending} onClick={() => m.mutate()}>Programar</Btn>
      </div>
    </Modal>
  );
}

function ListaAusencias({ soloPendientes, onVer }: { soloPendientes?: boolean; onVer: (a: Ausencia) => void }) {
  const tipos = useTiposAusencia();
  const areas = useAreas();
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  const [estado, setEstado] = useState('');
  const [tipo, setTipo] = useState('');
  const [idarea, setIdarea] = useState('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => { const t = setTimeout(() => { setQ(texto.trim()); setPage(1); }, 300); return () => clearTimeout(t); }, [texto]);
  const filtros = { q, estado: soloPendientes ? 'SOLICITADA' : estado, tipo, idarea, desde, hasta };
  const lista = useQuery({
    queryKey: ['gh', 'ausencias', filtros, page],
    queryFn: () => gh.get<Paginado<Ausencia>>('/ausencias', { ...filtros, page, limit: 25 }),
  });
  const exportar = async () => {
    const todos = await gh.get<Paginado<Ausencia>>('/ausencias', { ...filtros, limit: 200 });
    await exportarExcel('ausencias', [{
      nombre: 'Ausencias', filas: todos.items.map((a) => ({
        Documento: a.documento, Empleado: a.empleado, Área: a.area, Cargo: a.cargo, Tipo: a.nombretipo, Subtipo: a.subtipo ? etiqueta(a.subtipo) : '',
        Desde: fd(a.fechainicio), Hasta: fd(a.fechafin), 'Días calendario': a.dias, 'Días hábiles': a.diashabiles, Horas: a.horas ? Number(a.horas) : '',
        Remunerado: a.remunerado ? 'Sí' : 'No', Entidad: a.entidad ?? '', Estado: etiqueta(a.estado), Respuesta: a.respuesta ?? '',
      })),
    }]);
  };
  const d = lista.data;
  return (
    <Card>
      <CardHeader icon={soloPendientes ? 'pending_actions' : 'list'} title={soloPendientes ? 'Solicitudes por aprobar' : 'Todas las ausencias'}>
        <Btn small variant="secondary" icon="download" onClick={exportar}>Excel</Btn>
      </CardHeader>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
        <div style={{ flex: '1 1 220px' }}><Input placeholder="Nombre o documento…" value={texto} onChange={(e) => setTexto(e.target.value)} /></div>
        {!soloPendientes && <div style={{ width: 150 }}><Select value={estado} onChange={(v) => { setEstado(v); setPage(1); }} vacio="Todos los estados" opciones={['SOLICITADA', 'APROBADA', 'RECHAZADA', 'ANULADA']} /></div>}
        <div style={{ width: 210 }}><Select value={tipo} onChange={(v) => { setTipo(v); setPage(1); }} vacio="Todos los tipos" opciones={(tipos.data ?? []).map((t) => ({ value: t.codigo, label: t.nombre }))} /></div>
        <div style={{ width: 170 }}><Select value={idarea} onChange={(v) => { setIdarea(v); setPage(1); }} vacio="Todas las áreas" opciones={(areas.data ?? []).map((a) => ({ value: a.idarea, label: a.nombre }))} /></div>
        <Input type="date" value={desde} title="Desde" onChange={(e) => { setDesde(e.target.value); setPage(1); }} style={{ width: 150 }} />
        <Input type="date" value={hasta} title="Hasta" onChange={(e) => { setHasta(e.target.value); setPage(1); }} style={{ width: 150 }} />
      </div>
      <Tabla cargando={lista.isLoading} filas={d?.items ?? []} clave={(a) => a.idausencia} onFila={onVer}
        vacio={soloPendientes ? 'No hay solicitudes pendientes' : 'Sin ausencias con este filtro'}
        columnas={[
          { label: 'Empleado', render: (a) => <>{a.empleado}<div style={{ fontSize: 11.5, color: '#64748b' }}>{a.cargo} · {a.area}</div></> },
          { label: 'Tipo', render: (a) => <span style={{ borderLeft: `4px solid ${COLOR[a.tipo] ?? '#94a3b8'}`, paddingLeft: 6 }}>{a.nombretipo}{a.subtipo && <span style={{ color: '#64748b' }}> · {etiqueta(a.subtipo)}</span>}</span> },
          { label: 'Desde', render: (a) => fd(a.fechainicio) },
          { label: 'Hasta', render: (a) => fd(a.fechafin) },
          { label: 'Días', align: 'right', render: (a) => a.horas ? `${Number(a.horas)} h` : `${a.dias} / ${a.diashabiles} háb.` },
          { label: 'Soporte', render: (a) => <span onClick={(e) => e.stopPropagation()}><VerArchivo url={a.soporteurl} /></span> },
          { label: 'Solicitada', render: (a) => fd(a.fechasolicitud) },
          { label: 'Estado', render: (a) => <Estado v={a.estado} /> },
        ]} />
      {d && <Paginador pagina={d.paginacion.paginaActual} totalPaginas={d.paginacion.totalPaginas} total={d.paginacion.total} onCambio={setPage} />}
    </Card>
  );
}

/** Calendario mensual: una fila por empleado y una columna por día. */
function Calendario({ onVer }: { onVer: (a: Ausencia) => void }) {
  const areas = useAreas();
  const [mes, setMes] = useState(hoyCO().slice(0, 7));
  const [idarea, setIdarea] = useState('');
  const [anio, nmes] = mes.split('-').map(Number);
  const diasMes = new Date(Date.UTC(anio, nmes, 0)).getUTCDate();
  const desde = `${mes}-01`;
  const hasta = `${mes}-${String(diasMes).padStart(2, '0')}`;
  const q = useQuery({ queryKey: ['gh', 'calendario', desde, hasta, idarea], queryFn: () => gh.get<Ausencia[]>('/ausencias/calendario', { desde, hasta, idarea }) });
  const filas = useMemo(() => {
    const porEmpleado = new Map<number, { empleado: string; area: string; ausencias: Ausencia[] }>();
    for (const a of q.data ?? []) {
      const x = porEmpleado.get(a.idempleado) ?? { empleado: a.empleado, area: a.area, ausencias: [] };
      x.ausencias.push(a); porEmpleado.set(a.idempleado, x);
    }
    return [...porEmpleado.entries()].sort((a, b) => a[1].empleado.localeCompare(b[1].empleado));
  }, [q.data]);
  const mover = (n: number) => { const d = new Date(Date.UTC(anio, nmes - 1 + n, 1)); setMes(d.toISOString().slice(0, 7)); };
  const hoy = hoyCO();
  const dias = Array.from({ length: diasMes }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`);
  const finde = (iso: string) => [0, 6].includes(new Date(`${iso}T12:00:00Z`).getUTCDay());
  return (
    <Card>
      <CardHeader icon="calendar_month" title={`${MESES[nmes - 1]} ${anio}`}>
        <div style={{ width: 180 }}><Select value={idarea} onChange={setIdarea} vacio="Todas las áreas" opciones={(areas.data ?? []).map((a) => ({ value: a.idarea, label: a.nombre }))} /></div>
        <Btn small variant="secondary" icon="chevron_left" title="Mes anterior" onClick={() => mover(-1)} />
        <Btn small variant="secondary" onClick={() => setMes(hoyCO().slice(0, 7))}>Hoy</Btn>
        <Btn small variant="secondary" icon="chevron_right" title="Mes siguiente" onClick={() => mover(1)} />
      </CardHeader>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 11.5, marginBottom: 10, color: '#475569' }}>
        {Object.entries(COLOR).map(([k, c]) => <span key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><span style={{ width: 10, height: 10, borderRadius: 2, background: c }} />{etiqueta(k).replace('Lic ', 'Licencia ').replace('Inc ', 'Incapacidad ')}</span>)}
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><span style={{ width: 10, height: 10, borderRadius: 2, border: '2px dashed #94a3b8' }} />Pendiente de aprobación</span>
      </div>
      {q.isLoading ? <p>Cargando…</p> : !filas.length ? <p style={{ color: '#64748b' }}>No hay ausencias aprobadas ni solicitadas en este mes.</p> : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ borderCollapse: 'collapse', fontSize: 11.5, minWidth: '100%' }}>
            <thead>
              <tr>
                <th style={{ textAlign: 'left', padding: '4px 8px', position: 'sticky', left: 0, background: 'white', minWidth: 180 }}>Empleado</th>
                {dias.map((dd) => (
                  <th key={dd} style={{ width: 24, padding: '4px 0', textAlign: 'center', color: dd === hoy ? '#0D3B8E' : finde(dd) ? '#94a3b8' : '#475569', fontWeight: dd === hoy ? 800 : 600 }}>{Number(dd.slice(8))}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filas.map(([id, x]) => (
                <tr key={id} style={{ borderTop: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '4px 8px', position: 'sticky', left: 0, background: 'white' }}><b>{x.empleado}</b><div style={{ color: '#64748b' }}>{x.area}</div></td>
                  {dias.map((dd) => {
                    const a = x.ausencias.find((z) => z.fechainicio <= dd && z.fechafin >= dd);
                    return (
                      <td key={dd} style={{ padding: 1, background: finde(dd) ? '#f8fafc' : undefined }}>
                        {a && (
                          <button type="button" title={`${a.nombretipo} · ${fd(a.fechainicio)} a ${fd(a.fechafin)} · ${etiqueta(a.estado)}`} onClick={() => onVer(a)}
                            style={{
                              display: 'block', width: '100%', height: 20, cursor: 'pointer', borderRadius: 3, padding: 0,
                              background: a.estado === 'APROBADA' ? COLOR[a.tipo] ?? '#94a3b8' : 'white',
                              border: a.estado === 'APROBADA' ? 'none' : `2px dashed ${COLOR[a.tipo] ?? '#94a3b8'}`,
                            }} />
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
