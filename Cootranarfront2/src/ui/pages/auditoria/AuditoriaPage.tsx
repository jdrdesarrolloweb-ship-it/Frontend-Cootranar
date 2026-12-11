import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Layout } from '../../components/layout/Layout';
import { auditoriaApi, type FiltrosCambios, type Resumen } from '../../../infrastructure/services/auditoriaApi';
import {
  Alerta, BarrasH, Btn, Card, CardHeader, CambiosPorDia, Encabezado, FiltroFechas, Grid, StatCard, Tabs, errorMsg, fhs, hoyCO,
  sumarDiasISO, useRolAuditoria, useTabUrl,
} from './audUi';
import { CambiosTab } from './AuditoriaCambios';
import { AccesosTab, ActividadTab } from './AuditoriaAccesos';
import { ConfiguracionTab } from './AuditoriaConfiguracion';

const TABS = ['resumen', 'cambios', 'accesos', 'actividad', 'configuracion'] as const;
type Tab = (typeof TABS)[number];

/** Una alerta del resumen: icono y etiqueta de estado, nunca solo color. */
function GrupoAlerta({ titulo, criterio, n, children }: { titulo: string; criterio: string; n: number; children: React.ReactNode }) {
  return (
    <div style={{ border: `1px solid ${n ? '#fde68a' : '#e8edf2'}`, background: n ? '#fffbeb' : 'white', borderRadius: 8, padding: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 13, color: '#0f172a' }}>
        <span className="material-symbols-outlined" style={{ fontSize: 18, color: n ? '#b45309' : '#15803d' }}>{n ? 'warning' : 'check_circle'}</span>
        {titulo}: {n ? `${n} caso(s)` : 'sin novedad'}
      </div>
      <div style={{ fontSize: 11.5, color: '#64748b', margin: '2px 0 6px 24px' }}>{criterio}</div>
      {n > 0 && <div style={{ marginLeft: 24, display: 'grid', gap: 4, fontSize: 12.5 }}>{children}</div>}
    </div>
  );
}

const enlace: React.CSSProperties = { background: 'none', border: 'none', padding: 0, color: '#0D3B8E', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12.5, textAlign: 'left' };

function ResumenTab({ r, rango, setRango, onCambios, onUsuario, onAccesos }: {
  r?: Resumen; rango: { desde: string; hasta: string }; setRango: (r: { desde: string; hasta: string }) => void;
  onCambios: (f: FiltrosCambios) => void; onUsuario: (id: number) => void; onAccesos: () => void;
}) {
  const preset = (dias: number) => setRango({ desde: sumarDiasISO(hoyCO(), -(dias - 1)), hasta: hoyCO() });
  const t = r?.totales;
  const al = r?.alertas;
  return (
    <>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 16 }}>
        {[1, 7, 30, 90].map((d) => (
          <Btn key={d} small variant={rango.desde === sumarDiasISO(hoyCO(), -(d - 1)) && rango.hasta === hoyCO() ? 'primary' : 'secondary'} onClick={() => preset(d)}>
            {d === 1 ? 'Hoy' : `${d} días`}
          </Btn>
        ))}
        <FiltroFechas desde={rango.desde} hasta={rango.hasta} onDesde={(v) => setRango({ ...rango, desde: v })} onHasta={(v) => setRango({ ...rango, hasta: v })} />
      </div>
      {t && (
        <Grid cols={4} style={{ marginBottom: 20 }}>
          <StatCard icon="edit_note" label="Cambios" valor={t.cambios.toLocaleString('es-CO')} detalle={`${t.operaciones.toLocaleString('es-CO')} operaciones · ${t.sistema.toLocaleString('es-CO')} del sistema`} />
          <StatCard icon="add_circle" label="Creaciones" valor={t.inserciones.toLocaleString('es-CO')} />
          <StatCard icon="sync_alt" label="Actualizaciones" valor={t.actualizaciones.toLocaleString('es-CO')} />
          <StatCard icon="delete" label="Eliminaciones" valor={t.eliminaciones.toLocaleString('es-CO')} tone="#b91c1c" />
          <StatCard icon="group" label="Usuarios que modificaron" valor={t.usuarios.toLocaleString('es-CO')} />
          <StatCard icon="login" label="Inicios de sesión" valor={t.logins.toLocaleString('es-CO')} detalle={`${t.usuariosconectados} usuario(s)`} />
          <StatCard icon="gpp_maybe" label="Intentos fallidos" valor={t.fallidos.toLocaleString('es-CO')} tone={t.fallidos ? '#b45309' : undefined} />
        </Grid>
      )}

      {al && (
        <Card>
          <CardHeader icon="notification_important" title="Alertas del período" />
          <div style={{ padding: 16, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
            <GrupoAlerta titulo="Accesos fallidos" criterio={al.criterios.accesosFallidos} n={al.accesosFallidos.length}>
              {al.accesosFallidos.map((a) => (
                <div key={a.por + a.valor}><b>{a.intentos}</b> intentos {a.por === 'IP' ? 'desde la IP' : 'con el correo'} <b>{a.valor}</b> · último {fhs(a.ultimo).slice(0, 16)}</div>
              ))}
              <button style={enlace} onClick={onAccesos}>Ver eventos de acceso →</button>
            </GrupoAlerta>
            <GrupoAlerta titulo="Eliminaciones masivas" criterio={al.criterios.eliminacionesMasivas} n={al.eliminacionesMasivas.length}>
              {al.eliminacionesMasivas.map((e) => (
                <button key={e.solicitud} style={enlace} onClick={() => onCambios({ solicitud: e.solicitud })}>
                  {e.filas} fila(s) en {e.tablas} · {e.usuario ?? 'Sistema'} · {fhs(e.fecha).slice(0, 16)}
                </button>
              ))}
            </GrupoAlerta>
            <GrupoAlerta titulo="Cambios fuera de horario" criterio={al.criterios.fueraDeHorario} n={al.fueraDeHorario.length}>
              {al.fueraDeHorario.map((u) => (
                <button key={u.idusuario} style={enlace} onClick={() => onUsuario(u.idusuario)}>
                  {u.usuario ?? `#${u.idusuario}`}: {u.cambios} cambio(s) · último {fhs(u.ultimo).slice(0, 16)}
                </button>
              ))}
            </GrupoAlerta>
          </div>
        </Card>
      )}

      {r && (
        <>
          <Card>
            <CardHeader icon="bar_chart" title="Cambios por día" />
            <div style={{ padding: 16 }}><CambiosPorDia dias={r.porDia} /></div>
          </Card>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20 }}>
            <Card>
              <CardHeader icon="table_chart" title="Tablas con más cambios" />
              <div style={{ padding: 16 }}>
                <BarrasH
                  filas={r.topTablas.map((x) => ({ etiqueta: `${x.esquema}.${x.tabla}`, valor: x.cambios, detalle: x.eliminaciones ? `${x.eliminaciones} elim.` : undefined }))}
                  onFila={(i) => onCambios({ esquema: r.topTablas[i].esquema, tabla: r.topTablas[i].tabla, desde: r.desde, hasta: r.hasta })}
                />
              </div>
            </Card>
            <Card>
              <CardHeader icon="group" title="Usuarios con más cambios" />
              <div style={{ padding: 16 }}>
                <BarrasH
                  filas={r.topUsuarios.map((x) => ({ etiqueta: x.usuario ?? x.correo ?? `#${x.idusuario}`, valor: x.cambios, detalle: x.eliminaciones ? `${x.eliminaciones} elim.` : undefined }))}
                  onFila={(i) => onUsuario(r.topUsuarios[i].idusuario)}
                />
              </div>
            </Card>
            <Card>
              <CardHeader icon="hub" title="Cambios por servicio" />
              <div style={{ padding: 16 }}>
                <BarrasH
                  filas={r.porServicio.map((x) => ({ etiqueta: x.servicio === 'SIN_SERVICIO' ? 'Directo en la base de datos' : x.servicio, valor: x.cambios }))}
                  onFila={(i) => r.porServicio[i].servicio !== 'SIN_SERVICIO' && onCambios({ servicio: r.porServicio[i].servicio, desde: r.desde, hasta: r.hasta })}
                />
              </div>
            </Card>
          </div>
        </>
      )}
    </>
  );
}

/**
 * Auditoría del sistema: quién creó, modificó o eliminó cada dato, desde dónde y cuándo,
 * más los accesos (inicios de sesión, intentos fallidos, cambios de contraseña).
 */
export function AuditoriaPage() {
  const { admin } = useRolAuditoria();
  const [tab, setTab] = useTabUrl<Tab>('resumen', TABS);
  const [rango, setRango] = useState({ desde: sumarDiasISO(hoyCO(), -6), hasta: hoyCO() });
  const [filtros, setFiltros] = useState<FiltrosCambios>({ desde: sumarDiasISO(hoyCO(), -29), hasta: hoyCO() });
  const [idusuario, setIdusuario] = useState<number | null>(null);
  const catalogos = useQuery({ queryKey: ['auditoria', 'catalogos'], queryFn: auditoriaApi.catalogos, staleTime: 5 * 60_000 });
  const resumen = useQuery({ queryKey: ['auditoria', 'resumen', rango], queryFn: () => auditoriaApi.resumen(rango), enabled: tab === 'resumen', placeholderData: (p) => p });

  const irCambios = (f: FiltrosCambios) => { setFiltros({ desde: '', hasta: '', ...f, pagina: 1 }); setTab('cambios'); };
  const irUsuario = (id: number) => { setIdusuario(id); setTab('actividad'); };
  const error = catalogos.error ?? (tab === 'resumen' ? resumen.error : null);

  return (
    <Layout>
      <Encabezado icono="policy" titulo="Auditoría" subtitulo="Quién creó, modificó o eliminó cada dato, cuándo y desde dónde; accesos al sistema y alertas" />
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'resumen', label: 'Resumen', icon: 'monitoring' },
        { id: 'cambios', label: 'Cambios', icon: 'manage_history' },
        { id: 'accesos', label: 'Accesos', icon: 'login' },
        { id: 'actividad', label: 'Por usuario', icon: 'person_search' },
        { id: 'configuracion', label: 'Configuración', icon: 'settings' },
      ]} />
      {error && <Alerta msg={{ tipo: 'err', texto: errorMsg(error) }} />}
      {tab === 'resumen' && (
        resumen.isLoading ? <div style={{ color: '#94a3b8', padding: 20 }}>Cargando…</div>
          : <ResumenTab r={resumen.data} rango={rango} setRango={setRango} onCambios={irCambios} onUsuario={irUsuario} onAccesos={() => setTab('accesos')} />
      )}
      {tab === 'cambios' && <CambiosTab catalogos={catalogos.data} filtros={filtros} setFiltros={setFiltros} />}
      {tab === 'accesos' && <AccesosTab catalogos={catalogos.data} onUsuario={irUsuario} />}
      {tab === 'actividad' && <ActividadTab idusuario={idusuario} setIdusuario={setIdusuario} />}
      {tab === 'configuracion' && <ConfiguracionTab admin={admin} />}
    </Layout>
  );
}
