import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { gh, type ConductoresPesv, type Habilitacion, type IndicadoresPesv, type Verificacion } from '../../../infrastructure/services/gestionHumanaApi';
import { ROUTES } from '../../../shared/constants';
import {
  Card, CardHeader, Btn, Tabla, Alerta, Tabs, Modal, Kpi, StatCard, useTabUrl, Encabezado, Estado, Select, Input, useRolGh,
  errorMsg, etiqueta, fd, money, hoyCO, exportarExcel, BLUE,
} from './ghUi';
import { Evaluaciones, Pruebas, Capacitaciones, Comparendos, Siniestros } from './PesvRegistros';
import { Excepciones, ExcepcionModal, Preoperacionales, ResultadoInspeccion, admiteExcepcion } from './PesvControles';

type Tab = 'conductores' | 'verificacion' | 'preoperacional' | 'excepciones' | 'evaluaciones' | 'pruebas' | 'capacitaciones' | 'comparendos' | 'siniestros' | 'indicadores';
const TABS: readonly Tab[] = ['conductores', 'verificacion', 'preoperacional', 'excepciones', 'evaluaciones', 'pruebas', 'capacitaciones', 'comparendos', 'siniestros', 'indicadores'];
const DESPACHO: readonly Tab[] = ['conductores', 'verificacion'];
/** Datos de salud y pruebas: solo Gestión Humana y el administrador. */
const RESERVADAS: readonly Tab[] = ['excepciones', 'evaluaciones', 'pruebas'];

/** Módulo 7 — PESV de conductores (Res. 40595 de 2022). */
export const PesvPage = () => {
  const { gestiona, soloDespacho } = useRolGh();
  const visibles = soloDespacho ? DESPACHO : gestiona ? TABS : TABS.filter((t) => !RESERVADAS.includes(t));
  const [tab, setTab] = useTabUrl<Tab>('conductores', visibles);
  const todas: { id: Tab; label: string; icon: string }[] = [
    { id: 'conductores', label: 'Conductores', icon: 'traffic' },
    { id: 'verificacion', label: 'Verificación del día', icon: 'checklist' },
    { id: 'preoperacional', label: 'Preoperacional', icon: 'build_circle' },
    { id: 'excepciones', label: 'Excepciones', icon: 'gpp_maybe' },
    { id: 'evaluaciones', label: 'Exámenes', icon: 'stethoscope' },
    { id: 'pruebas', label: 'Alcohol y sustancias', icon: 'local_bar' },
    { id: 'capacitaciones', label: 'Capacitaciones', icon: 'school' },
    { id: 'comparendos', label: 'Comparendos', icon: 'receipt_long' },
    { id: 'siniestros', label: 'Siniestros', icon: 'car_crash' },
    { id: 'indicadores', label: 'Indicadores', icon: 'insights' },
  ];
  return (
    <Layout>
      <Encabezado icono="health_and_safety" titulo="PESV · Conductores" subtitulo="Plan Estratégico de Seguridad Vial: habilitación, exámenes, pruebas, capacitación, comparendos y siniestros" />
      <Tabs value={tab} onChange={setTab} tabs={todas.filter((t) => visibles.includes(t.id))} />
      {tab === 'conductores' && <ConductoresTab />}
      {tab === 'verificacion' && <VerificacionTab />}
      {tab === 'preoperacional' && <Preoperacionales />}
      {tab === 'excepciones' && <Excepciones />}
      {tab === 'evaluaciones' && <Evaluaciones />}
      {tab === 'pruebas' && <Pruebas />}
      {tab === 'capacitaciones' && <Capacitaciones />}
      {tab === 'comparendos' && <Comparendos />}
      {tab === 'siniestros' && <Siniestros />}
      {tab === 'indicadores' && <IndicadoresTab />}
    </Layout>
  );
};

const COLOR_CHECK = { OK: '#15803d', ALERTA: '#b45309', BLOQUEO: '#b91c1c' } as const;
const ICONO_CHECK = { OK: 'check_circle', ALERTA: 'warning', BLOQUEO: 'block' } as const;

/** Detalle de la habilitación: cada requisito con su estado. */
export function HabilitacionDetalle({ h }: { h: Habilitacion }) {
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      {h.checks.map((c) => (
        <div key={c.codigo} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', border: '1px solid #e2e8f0', borderRadius: 8, padding: '8px 10px' }}>
          <span className="material-symbols-outlined" style={{ color: COLOR_CHECK[c.estado], fontSize: 20 }}>{ICONO_CHECK[c.estado]}</span>
          <div>
            <b style={{ fontSize: 13 }}>{c.nombre}</b>
            <div style={{ fontSize: 12.5, color: c.estado === 'OK' ? '#475569' : COLOR_CHECK[c.estado] }}>{c.detalle}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

function ConductoresTab() {
  const { lector, gestiona } = useRolGh();
  const [excepcion, setExcepcion] = useState<Habilitacion | null>(null);
  const nav = useNavigate();
  const [fecha, setFecha] = useState(hoyCO());
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  const [estado, setEstado] = useState('');
  const [ver, setVer] = useState<Habilitacion | null>(null);
  useEffect(() => { const t = setTimeout(() => setQ(texto.trim()), 300); return () => clearTimeout(t); }, [texto]);
  const r = useQuery({
    queryKey: ['gh', 'pesv', 'conductores', fecha, q, estado],
    queryFn: () => gh.get<ConductoresPesv>('/pesv/conductores', { fecha, q, estado, todos: false }),
  });
  const d = r.data;
  const exportar = () => d && exportarExcel(`habilitacion-conductores-${fecha}`, [{
    nombre: 'Conductores', filas: d.conductores.map((c) => ({
      Documento: c.documento, Conductor: c.nombrecompleto, Licencia: c.numerolicencia ?? '', Categoría: c.categorialicencia ?? '',
      'Vence licencia': fd(c.fechavencimientolicencia), Estado: etiqueta(c.estado), Motivos: c.motivos.join(' | '),
    })),
  }]);
  return (
    <>
      {d && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12, marginBottom: 16 }}>
          <StatCard icon="groups" label="Conductores activos" valor={d.resumen.total} />
          <StatCard icon="check_circle" label="Habilitados" valor={d.resumen.habilitados} tone="#15803d" />
          <StatCard icon="warning" label="Con alerta" valor={d.resumen.alerta} detalle="Pueden conducir; revisar pronto" tone="#b45309" />
          <StatCard icon="block" label="Inhabilitados" valor={d.resumen.inhabilitados} detalle="No pueden salir a ruta" tone="#b91c1c" />
        </div>
      )}
      <Card>
        <CardHeader icon="traffic" title={`Habilitación al ${fd(fecha)}`}>
          <Btn small variant="secondary" icon="download" disabled={!d?.conductores.length} onClick={exportar}>Excel</Btn>
        </CardHeader>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
          <div style={{ flex: '1 1 220px' }}><Input placeholder="Nombre o documento…" value={texto} onChange={(e) => setTexto(e.target.value)} /></div>
          <div style={{ width: 180 }}><Select value={estado} onChange={setEstado} vacio="Todos los estados" opciones={['HABILITADO', 'ALERTA', 'INHABILITADO']} /></div>
          <Input type="date" value={fecha} title="Evaluar en la fecha" onChange={(e) => setFecha(e.target.value || hoyCO())} style={{ width: 160 }} />
        </div>
        {r.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(r.error) }} />}
        <Tabla cargando={r.isLoading} filas={d?.conductores ?? []} clave={(c) => c.idempleado} onFila={setVer} vacio="No hay conductores con este filtro"
          columnas={[
            { label: 'Conductor', render: (c) => <>{c.nombrecompleto}<div style={{ fontSize: 11.5, color: '#64748b' }}>{c.documento} · {c.cargo ?? 'Sin cargo'}</div></> },
            { label: 'Licencia', render: (c) => (c.numerolicencia ? <>{c.categorialicencia} · {c.numerolicencia}<div style={{ fontSize: 11.5, color: '#64748b' }}>Vence {fd(c.fechavencimientolicencia)}</div></> : <span style={{ color: '#b91c1c' }}>Sin licencia</span>) },
            { label: 'Estado', render: (c) => <Estado v={c.estado} /> },
            {
              label: 'Motivos', render: (c) => !c.motivos.length ? <span style={{ color: '#15803d', fontSize: 12 }}>Todo al día</span> : (
                <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12, color: '#475569' }}>
                  {c.motivos.slice(0, 3).map((x) => <li key={x}>{x}</li>)}
                  {c.motivos.length > 3 && <li>y {c.motivos.length - 3} más…</li>}
                </ul>
              ),
            },
          ]} />
      </Card>
      {!!d?.sinHojaDeVida.length && (
        <Card style={{ marginTop: 16 }}>
          <CardHeader icon="person_off" title={`Conductores sin hoja de vida en Gestión Humana (${d.sinHojaDeVida.length})`}>
            {lector && <Btn small variant="secondary" icon="person_add" onClick={() => nav(`${ROUTES.GH_EMPLEADOS}?nuevo=1`)}>Crear hoja de vida</Btn>}
          </CardHeader>
          <p style={{ fontSize: 12.5, color: '#64748b', marginTop: 0 }}>
            Tienen licencia registrada en Conductores pero no están vinculados a un empleado: no se pueden evaluar ni programar. Cree su hoja de vida con el mismo usuario.
          </p>
          <Tabla filas={d.sinHojaDeVida} clave={(x) => x.idusuario}
            columnas={[
              { label: 'Nombre', render: (x) => x.nombre },
              { label: 'Documento', render: (x) => x.documento },
              { label: 'Licencia', render: (x) => `${x.categorialicencia ?? '—'} · ${x.numerolicencia ?? '—'}` },
              { label: 'Vence', render: (x) => fd(x.fechavencimientolicencia) },
            ]} />
        </Card>
      )}
      {ver && (
        <Modal titulo={`${ver.nombrecompleto} · ${etiqueta(ver.estado)}`} onClose={() => setVer(null)} ancho={560}>
          <p style={{ fontSize: 13, color: '#475569', marginTop: 0 }}>Evaluado al {fd(ver.fecha)}. Documento {ver.documento}.</p>
          <HabilitacionDetalle h={ver} />
          {lector && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
              <Btn variant="secondary" icon="badge" onClick={() => nav(`${ROUTES.GH_EMPLEADOS}/${ver.idempleado}`)}>Hoja de vida</Btn>
              <Btn variant="secondary" icon="id_card" onClick={() => nav(`${ROUTES.GH_PESV_FICHA}?id=${ver.idempleado}`)}>Ficha PESV</Btn>
              {gestiona && <Btn variant="secondary" icon="stethoscope" onClick={() => { setVer(null); nav(`${ROUTES.GH_PESV}?tab=evaluaciones&idempleado=${ver.idempleado}`); }}>Exámenes</Btn>}
              {gestiona && admiteExcepcion(ver) && <Btn icon="gpp_maybe" onClick={() => { setExcepcion(ver); setVer(null); }}>Autorizar excepción</Btn>}
            </div>
          )}
        </Modal>
      )}
      {excepcion && <ExcepcionModal h={excepcion} onClose={() => setExcepcion(null)} onOk={() => { setExcepcion(null); nav(`${ROUTES.GH_PESV}?tab=excepciones`); }} />}
    </>
  );
}

/** Verificación previa al despacho: viajes del día con la habilitación de sus conductores. */
function VerificacionTab() {
  const { lector } = useRolGh();
  const nav = useNavigate();
  const [fecha, setFecha] = useState(hoyCO());
  const [estado, setEstado] = useState('');
  const r = useQuery({
    queryKey: ['gh', 'pesv', 'verificacion', fecha], refetchInterval: 60_000,
    queryFn: () => gh.get<Verificacion>('/pesv/verificacion', { fecha }),
  });
  const d = r.data;
  const filas = (d?.viajes ?? []).filter((v) => !estado || v.estado === estado);
  const TONO_VIAJE = { LISTO: '#15803d', ALERTA: '#b45309', BLOQUEADO: '#b91c1c' } as const;
  return (
    <>
      {d && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 16 }}>
          <StatCard icon="directions_bus" label="Viajes" valor={d.resumen.viajes} />
          <StatCard icon="check_circle" label="Listos" valor={d.resumen.listos} tone="#15803d" />
          <StatCard icon="warning" label="Con alerta" valor={d.resumen.conAlerta} tone="#b45309" />
          <StatCard icon="block" label="Bloqueados" valor={d.resumen.bloqueados} detalle="Sin conductor habilitado" tone="#b91c1c" />
        </div>
      )}
      <Card>
        <CardHeader icon="checklist" title={`Verificación previa al despacho · ${fd(fecha)}`}>
          {lector && <Btn small variant="secondary" icon="calendar_view_week" onClick={() => nav(ROUTES.GH_TURNOS)}>Programar conductores</Btn>}
        </CardHeader>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
          <Input type="date" value={fecha} onChange={(e) => setFecha(e.target.value || hoyCO())} style={{ width: 160 }} />
          <div style={{ width: 180 }}><Select value={estado} onChange={setEstado} vacio="Todos los viajes" opciones={['LISTO', 'ALERTA', 'BLOQUEADO']} /></div>
        </div>
        {r.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(r.error) }} />}
        <Tabla cargando={r.isLoading} filas={filas} clave={(v) => v.idviaje} vacio="No hay viajes (de buses reales) en la fecha"
          columnas={[
            { label: 'Salida', render: (v) => <b>{v.hora}</b> },
            { label: 'Ruta', render: (v) => <>{v.ruta}<div style={{ fontSize: 11.5, color: '#64748b' }}>{v.codigoviaje} · {Math.floor(v.duracionmin / 60)} h {v.duracionmin % 60} min</div></> },
            { label: 'Bus', render: (v) => <>{v.placa}{v.numeromovil && <div style={{ fontSize: 11.5, color: '#64748b' }}>Móvil {v.numeromovil}</div>}</> },
            {
              label: 'Conductores', render: (v) => !v.conductores.length ? <span style={{ color: '#b91c1c', fontSize: 12.5 }}>Sin conductor asignado al bus ni programado</span> : (
                <div style={{ display: 'grid', gap: 4 }}>
                  {v.conductores.map((c, i) => (
                    <div key={`${c.idempleado ?? c.nombre}-${i}`} title={c.motivos.join('\n')} style={{ fontSize: 12.5 }}>
                      <Estado v={c.estado} /> {c.nombre}{c.esremplazo ? ' (reemplazo)' : ''}
                      {c.estado !== 'HABILITADO' && !!c.motivos.length && <div style={{ fontSize: 11.5, color: '#64748b', marginLeft: 4 }}>{c.motivos[0]}{c.motivos.length > 1 ? ` (+${c.motivos.length - 1})` : ''}</div>}
                    </div>
                  ))}
                </div>
              ),
            },
            {
              label: 'Inspección', render: (v) => (v.inspeccion
                ? <span title={v.inspeccion.observacion ?? ''}><ResultadoInspeccion v={v.inspeccion.resultado} /> <span style={{ fontSize: 11.5, color: '#64748b' }}>{v.inspeccion.hora}</span></span>
                : <span style={{ fontSize: 12.5, color: '#b45309' }}>Sin registrar</span>),
            },
            { label: 'Según', render: (v) => <span style={{ fontSize: 12 }}>{v.fuente === 'PROGRAMADO' ? 'Programación' : 'Conductores del bus'}</span> },
            { label: 'Estado', render: (v) => <b style={{ color: TONO_VIAJE[v.estado] }}>{etiqueta(v.estado)}</b> },
          ]} />
        <p style={{ fontSize: 12, color: '#64748b', marginBottom: 0 }}>
          Listo: al menos un conductor habilitado. Si el viaje tiene conductor programado en Turnos se evalúa ese; si no, los conductores activos del bus.
          Con una falla crítica en la inspección preoperacional el viaje queda bloqueado. Se actualiza cada minuto.
        </p>
      </Card>
    </>
  );
}

function IndicadoresTab() {
  const hoy = hoyCO();
  const [desde, setDesde] = useState(`${Number(hoy.slice(0, 4)) - 1}${hoy.slice(4)}`);
  const [hasta, setHasta] = useState(hoy);
  const r = useQuery({ queryKey: ['gh', 'pesv', 'indicadores', desde, hasta], enabled: !!desde && !!hasta, queryFn: () => gh.get<IndicadoresPesv>('/pesv/indicadores', { desde, hasta }) });
  const d = r.data;
  const pct = (v: number | null | undefined) => (v == null ? '—' : `${v} %`);
  return (
    <>
      <Card style={{ marginBottom: 16 }}>
        <CardHeader icon="insights" title="Indicadores del PESV">
          <Input type="date" value={desde} max={hasta} title="Desde" onChange={(e) => setDesde(e.target.value)} style={{ width: 150 }} />
          <Input type="date" value={hasta} max={hoy} title="Hasta" onChange={(e) => setHasta(e.target.value)} style={{ width: 150 }} />
        </CardHeader>
        {r.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(r.error) }} />}
        {r.isLoading && <p>Cargando…</p>}
        {d && (
          <div style={{ display: 'grid', gap: 18 }}>
            <Seccion titulo="Conductores (hoy)">
              <Kpi label="Habilitados" valor={pct(d.conductores.porcentajeHabilitados)} tono="#15803d" />
              <Kpi label="Conductores activos" valor={d.conductores.total} />
              <Kpi label="Con alerta" valor={d.conductores.alerta} tono="#b45309" />
              <Kpi label="Inhabilitados" valor={d.conductores.inhabilitados} tono="#b91c1c" />
              <Kpi label="Sin hoja de vida" valor={d.conductores.sinHojaDeVida} tono="#64748b" />
            </Seccion>
            <Seccion titulo="Siniestralidad">
              <Kpi label="Siniestros" valor={d.siniestros.total} />
              <Kpi label="Por millón de km" valor={d.siniestros.indicePorMillonKm ?? '—'} tono={BLUE} />
              <Kpi label="Fatales" valor={d.siniestros.fatales} tono="#b91c1c" />
              <Kpi label="Con heridos" valor={d.siniestros.conheridos} tono="#b91c1c" />
              <Kpi label="Lesionados / fallecidos" valor={`${d.siniestros.lesionados} / ${d.siniestros.fallecidos}`} />
              <Kpi label="Costo" valor={money(d.siniestros.costo)} />
              <Kpi label="En investigación" valor={d.siniestros.abiertos} tono="#b45309" />
              <Kpi label="Km recorridos" valor={Math.round(d.siniestros.km).toLocaleString('es-CO')} />
            </Seccion>
            <Seccion titulo="Prevención">
              <Kpi label="Pruebas de alcohol/sustancias" valor={d.pruebas.total} />
              <Kpi label="Positivas" valor={`${d.pruebas.positivas} (${pct(d.pruebas.porcentajePositivas)})`} tono={d.pruebas.positivas ? '#b91c1c' : undefined} />
              <Kpi label="Conductores evaluados" valor={pct(d.pruebas.coberturaConductores)} />
              <Kpi label="Capacitaciones" valor={`${d.capacitacion.sesiones} (${d.capacitacion.horas} h)`} />
              <Kpi label="Cobertura capacitación" valor={pct(d.capacitacion.cobertura)} tono="#15803d" />
              {d.preoperacional && <Kpi label="Inspecciones preoperacionales" valor={`${d.preoperacional.realizadas} de ${d.preoperacional.programadas} (${pct(d.preoperacional.cumplimiento)})`} />}
              <Kpi label="Comparendos" valor={d.comparendos.total} />
              <Kpi label="Comparendos pendientes" valor={d.comparendos.pendientes} tono="#b45309" />
              <Kpi label="Valor comparendos" valor={money(d.comparendos.valor)} />
            </Seccion>
          </div>
        )}
      </Card>
      {d && (
        <Card>
          <CardHeader icon="calendar_month" title="Por mes" />
          <Tabla filas={d.porMes} clave={(x) => x.mes}
            columnas={[
              { label: 'Mes', render: (x) => x.mes },
              { label: 'Siniestros', align: 'right', render: (x) => x.siniestros },
              { label: 'Pruebas', align: 'right', render: (x) => x.pruebas },
              { label: 'Positivas', align: 'right', render: (x) => <span style={{ color: x.positivas ? '#b91c1c' : undefined }}>{x.positivas}</span> },
              { label: 'Comparendos', align: 'right', render: (x) => x.comparendos },
            ]} />
          <p style={{ fontSize: 12, color: '#64748b', marginBottom: 0 }}>
            Índice de siniestralidad = siniestros / km recorridos × 1.000.000 (km según la distancia de las rutas de los viajes realizados).
          </p>
        </Card>
      )}
    </>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div>
      <div style={{ fontSize: 12, fontWeight: 800, color: '#475569', textTransform: 'uppercase', marginBottom: 8 }}>{titulo}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>{children}</div>
    </div>
  );
}
