import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { auditoriaApi, type CatalogosAuditoria, type EventoFila } from '../../../infrastructure/services/auditoriaApi';
import {
  Alerta, Badge, BarrasH, Btn, Card, CardHeader, EVENTO_TXT, Field, FiltroFechas, Grid, Input, OperacionBadge, Paginador, Select,
  StatCard, Tabla, agenteCorto, errorMsg, fhs, hoyCO, sumarDiasISO,
} from './audUi';
import { DetalleCambioModal } from './AuditoriaCambios';

const EventoBadge = ({ e }: { e: Pick<EventoFila, 'tipo' | 'exito'> }) => (
  <Badge tone={!e.exito ? 'red' : e.tipo === 'LOGIN' ? 'green' : e.tipo.endsWith('AUDITORIA') || e.tipo === 'EXPORTACION' ? 'amber' : 'gray'}>
    {EVENTO_TXT[e.tipo] ?? e.tipo}{!e.exito && e.tipo !== 'LOGIN_FALLIDO' ? ' (falló)' : ''}
  </Badge>
);

const detalleEvento = (d: EventoFila['detalle']) => {
  if (!d) return '—';
  const partes = [d.portal && `Portal ${String(d.portal).toLowerCase()}`, d.motivo, d.accion, d.filas !== undefined && `${d.filas} filas`]
    .filter(Boolean).map(String);
  return partes.length ? partes.join(' · ') : '—';
};

/** Inicios de sesión, intentos fallidos, cambios de contraseña y acciones sobre la auditoría. */
export function AccesosTab({ catalogos, onUsuario }: { catalogos?: CatalogosAuditoria; onUsuario: (id: number) => void }) {
  const [f, setF] = useState({ desde: sumarDiasISO(hoyCO(), -29), hasta: hoyCO(), tipo: '', exito: '', usuario: '', ip: '', pagina: 1 });
  const [borrador, setBorrador] = useState(f);
  const q = useQuery({ queryKey: ['auditoria', 'eventos', f], queryFn: () => auditoriaApi.eventos(f), placeholderData: (p) => p });
  const set = (k: keyof typeof f, v: string) => setBorrador((b) => ({ ...b, [k]: v }));
  return (
    <>
      <Card>
        <CardHeader icon="filter_alt" title="Filtros">
          <FiltroFechas desde={borrador.desde} hasta={borrador.hasta} onDesde={(v) => set('desde', v)} onHasta={(v) => set('hasta', v)} />
        </CardHeader>
        <form onSubmit={(e) => { e.preventDefault(); setF({ ...borrador, pagina: 1 }); }} style={{ padding: 16 }}>
          <Grid cols={4}>
            <Field label="Evento">
              <Select value={borrador.tipo} onChange={(v) => set('tipo', v)} vacio="Todos"
                opciones={(catalogos?.tiposEvento ?? []).map((t) => ({ value: t, label: EVENTO_TXT[t] ?? t }))} />
            </Field>
            <Field label="Resultado">
              <Select value={borrador.exito} onChange={(v) => set('exito', v)} vacio="Todos" opciones={[{ value: 'true', label: 'Exitoso' }, { value: 'false', label: 'Fallido' }]} />
            </Field>
            <Field label="Usuario o correo"><Input value={borrador.usuario} onChange={(e) => set('usuario', e.target.value)} placeholder="Nombre o correo" /></Field>
            <Field label="IP"><Input value={borrador.ip} onChange={(e) => set('ip', e.target.value)} placeholder="Ej. 190.0.0.1" /></Field>
          </Grid>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}><Btn type="submit" icon="search">Buscar</Btn></div>
        </form>
      </Card>
      <Card>
        <CardHeader icon="login" title="Eventos de acceso" />
        {q.error && <div style={{ padding: 16 }}><Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} /></div>}
        <Tabla<EventoFila>
          cargando={q.isLoading} filas={q.data?.items ?? []} clave={(e) => e.idevento} vacio="Sin eventos en el período"
          columnas={[
            { label: 'Fecha', render: (e) => <span style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{fhs(e.fecha)}</span> },
            { label: 'Evento', render: (e) => <EventoBadge e={e} /> },
            {
              label: 'Usuario', render: (e) => (
                <div>
                  {e.idusuario
                    ? <button onClick={() => onUsuario(e.idusuario!)} style={{ background: 'none', border: 'none', padding: 0, color: '#0D3B8E', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13 }}>{e.usuario ?? `#${e.idusuario}`}</button>
                    : <span style={{ color: '#94a3b8' }}>Desconocido</span>}
                  <div style={{ fontSize: 11.5, color: '#94a3b8' }}>{e.correo ?? ''}</div>
                </div>
              ),
            },
            { label: 'IP', render: (e) => e.ip ?? '—' },
            { label: 'Navegador', render: (e) => <span title={e.agente ?? ''}>{agenteCorto(e.agente)}</span> },
            { label: 'Detalle', render: (e) => <span style={{ fontSize: 12, color: '#475569' }}>{detalleEvento(e.detalle)}</span> },
          ]}
        />
        {q.data && <Paginador pagina={q.data.pagina} totalPaginas={q.data.paginas} total={q.data.total} onCambio={(p) => setF({ ...f, pagina: p })} />}
      </Card>
    </>
  );
}

/** Buscador de usuarios del sistema (nombre, correo o documento). */
function BuscarUsuario({ onElegir }: { onElegir: (id: number) => void }) {
  const [texto, setTexto] = useState('');
  const [debounced, setDebounced] = useState('');
  useEffect(() => { const t = setTimeout(() => setDebounced(texto.trim()), 300); return () => clearTimeout(t); }, [texto]);
  const q = useQuery({ queryKey: ['auditoria', 'usuarios', debounced], queryFn: () => auditoriaApi.usuarios(debounced), enabled: debounced.length >= 2 });
  return (
    <div style={{ position: 'relative', minWidth: 280 }}>
      <Input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar usuario (nombre, correo o documento)…" aria-label="Buscar usuario" />
      {debounced.length >= 2 && (q.data?.length ?? 0) > 0 && texto && (
        <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 20, background: 'white', border: '1px solid #e2e8f0', borderRadius: 8, boxShadow: '0 8px 20px rgba(15,23,42,0.12)', marginTop: 4, maxHeight: 280, overflowY: 'auto' }}>
          {q.data!.map((u) => (
            <button key={u.idusuario} onClick={() => { onElegir(u.idusuario); setTexto(''); }}
              style={{ display: 'block', width: '100%', textAlign: 'left', padding: '8px 12px', border: 'none', background: 'white', cursor: 'pointer', fontFamily: 'inherit', borderBottom: '1px solid #f1f5f9' }}>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{u.usuario}</div>
              <div style={{ fontSize: 11.5, color: '#94a3b8' }}>{[u.correo, u.documento].filter(Boolean).join(' · ')}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Actividad de un usuario: qué cambió, en qué tablas y sus accesos. */
export function ActividadTab({ idusuario, setIdusuario }: { idusuario: number | null; setIdusuario: (id: number) => void }) {
  const [rango, setRango] = useState({ desde: sumarDiasISO(hoyCO(), -29), hasta: hoyCO() });
  const [detalle, setDetalle] = useState<number | null>(null);
  const q = useQuery({
    queryKey: ['auditoria', 'actividad', idusuario, rango], queryFn: () => auditoriaApi.actividad(idusuario!, rango), enabled: !!idusuario,
  });
  const a = q.data;
  return (
    <>
      <Card>
        <CardHeader icon="person_search" title={a ? a.usuario.usuario : 'Actividad por usuario'}>
          <BuscarUsuario onElegir={setIdusuario} />
          <FiltroFechas desde={rango.desde} hasta={rango.hasta} onDesde={(v) => setRango((r) => ({ ...r, desde: v }))} onHasta={(v) => setRango((r) => ({ ...r, hasta: v }))} />
        </CardHeader>
        {!idusuario && <div style={{ padding: 30, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>Busque un usuario para ver lo que hizo en el sistema.</div>}
        {q.error && <div style={{ padding: 16 }}><Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} /></div>}
        {a && (
          <div style={{ padding: 16, display: 'grid', gap: 14 }}>
            <div style={{ fontSize: 13, color: '#475569' }}>
              {[a.usuario.correo, a.usuario.documento && `Doc. ${a.usuario.documento}`, a.usuario.roles].filter(Boolean).join(' · ')}
              {!a.usuario.activo && <> · <Badge tone="red">Inactivo</Badge></>}
            </div>
            <Grid cols={4}>
              <StatCard icon="edit_note" label="Cambios" valor={a.totales.cambios.toLocaleString('es-CO')} detalle={`${a.totales.operaciones} operaciones`} />
              <StatCard icon="add_circle" label="Creaciones" valor={a.totales.inserciones.toLocaleString('es-CO')} />
              <StatCard icon="sync_alt" label="Actualizaciones" valor={a.totales.actualizaciones.toLocaleString('es-CO')} />
              <StatCard icon="delete" label="Eliminaciones" valor={a.totales.eliminaciones.toLocaleString('es-CO')} tone="#b91c1c" />
            </Grid>
          </div>
        )}
      </Card>
      {a && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20 }}>
            <Card>
              <CardHeader icon="table_chart" title="Tablas que modificó" />
              <div style={{ padding: 16 }}>
                <BarrasH filas={a.tablas.map((t) => ({
                  etiqueta: `${t.esquema}.${t.tabla}`, valor: t.cambios,
                  detalle: [t.inserciones && `${t.inserciones} creac.`, t.actualizaciones && `${t.actualizaciones} act.`, t.eliminaciones && `${t.eliminaciones} elim.`].filter(Boolean).join(', '),
                }))} vacio="No hizo cambios en el período" />
              </div>
            </Card>
            <Card>
              <CardHeader icon="login" title="Últimos accesos" />
              <Tabla
                filas={a.accesos} clave={(e) => e.idevento} vacio="Sin accesos registrados"
                columnas={[
                  { label: 'Fecha', render: (e) => <span style={{ whiteSpace: 'nowrap' }}>{fhs(e.fecha)}</span> },
                  { label: 'Evento', render: (e) => <EventoBadge e={e} /> },
                  { label: 'IP', render: (e) => e.ip ?? '—' },
                  { label: 'Navegador', render: (e) => agenteCorto(e.agente) },
                ]}
              />
            </Card>
          </div>
          <Card>
            <CardHeader icon="manage_history" title="Últimos cambios" />
            <Tabla
              filas={a.ultimosCambios} clave={(c) => c.idcambio} onFila={(c) => setDetalle(c.idcambio)} vacio="Sin cambios en el período"
              columnas={[
                { label: 'Fecha', render: (c) => <span style={{ whiteSpace: 'nowrap' }}>{fhs(c.fecha)}</span> },
                { label: 'Operación', render: (c) => <OperacionBadge op={c.operacion} /> },
                { label: 'Tabla', render: (c) => `${c.esquema}.${c.tabla}` },
                { label: 'Registro', render: (c) => c.idregistro ?? '—' },
                { label: 'Campos', render: (c) => <span style={{ fontSize: 12 }}>{c.operacion === 'UPDATE' ? (c.campos ?? []).join(', ') : '—'}</span> },
                { label: 'Acción', render: (c) => <span style={{ fontSize: 12, color: '#475569' }}>{c.origen ?? c.servicio ?? '—'}</span> },
              ]}
            />
          </Card>
        </>
      )}
      {detalle && <DetalleCambioModal id={detalle} onClose={() => setDetalle(null)} />}
    </>
  );
}
