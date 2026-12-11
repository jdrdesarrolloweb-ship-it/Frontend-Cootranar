import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  auditoriaApi, type CambioFila, type CatalogosAuditoria, type Diferencia, type FiltrosCambios, type Operacion,
} from '../../../infrastructure/services/auditoriaApi';
import {
  Alerta, Btn, Card, CardHeader, Field, FiltroFechas, Grid, Input, Modal, OperacionBadge, OPERACION_TXT, Paginador, Select, Tabla,
  errorMsg, exportarExcel, fhs, useMensaje, valorTexto,
} from './audUi';

const UsuarioCelda = ({ c }: { c: Pick<CambioFila, 'usuario' | 'correo' | 'idusuario' | 'rol'> }) => (
  c.idusuario
    ? <div><div style={{ fontWeight: 600 }}>{c.usuario ?? `Usuario #${c.idusuario}`}</div><div style={{ fontSize: 11.5, color: '#94a3b8' }}>{c.rol ?? c.correo ?? ''}</div></div>
    : <span style={{ color: '#94a3b8' }} title="Cambio hecho por un proceso interno, una migración o directamente en la base de datos">Sistema</span>
);

/** Tabla de diferencias campo a campo: valor anterior y nuevo. */
export function TablaDiferencias({ diferencias, operacion }: { diferencias: Diferencia[]; operacion: Operacion }) {
  if (operacion === 'TRUNCATE') return <Alerta msg={{ tipo: 'err', texto: 'Se vació la tabla completa: no se guarda el detalle de cada fila.' }} />;
  if (!diferencias.length) return <div style={{ color: '#94a3b8', fontSize: 13 }}>Sin campos registrados.</div>;
  const celda = (v: unknown, oculto?: boolean, tono?: string) => (
    <td style={{ padding: '7px 10px', fontSize: 12.5, verticalAlign: 'top', wordBreak: 'break-word', background: tono, fontFamily: 'ui-monospace, monospace' }}>
      {oculto ? <span style={{ color: '#94a3b8', fontStyle: 'italic', fontFamily: 'inherit' }}>Valor protegido</span> : valorTexto(v)}
    </td>
  );
  return (
    <div style={{ overflowX: 'auto', border: '1px solid #e8edf2', borderRadius: 8 }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 520 }}>
        <thead>
          <tr style={{ background: '#f8fafc', fontSize: 10.5, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em', textAlign: 'left' }}>
            <th style={{ padding: '8px 10px', width: '24%' }}>Campo</th>
            {operacion !== 'INSERT' && <th style={{ padding: '8px 10px' }}>{operacion === 'DELETE' ? 'Valor eliminado' : 'Antes'}</th>}
            {operacion !== 'DELETE' && <th style={{ padding: '8px 10px' }}>{operacion === 'INSERT' ? 'Valor creado' : 'Después'}</th>}
          </tr>
        </thead>
        <tbody>
          {diferencias.map((d) => (
            <tr key={d.campo} style={{ borderTop: '1px solid #f1f5f9' }}>
              <td style={{ padding: '7px 10px', fontSize: 12.5, fontWeight: 700, color: '#334155', verticalAlign: 'top' }}>{d.campo}</td>
              {operacion !== 'INSERT' && celda(d.antes, d.oculto, operacion === 'UPDATE' ? '#fef2f2' : undefined)}
              {operacion !== 'DELETE' && celda(d.despues, d.oculto, operacion === 'UPDATE' ? '#f0fdf4' : undefined)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Detalle de un cambio: quién, cuándo, desde dónde, qué cambió y el resto de la operación. */
export function DetalleCambioModal({ id, onClose, onFiltrar }: { id: number; onClose: () => void; onFiltrar?: (f: FiltrosCambios) => void }) {
  const [actual, setActual] = useState(id);
  const [historial, setHistorial] = useState(false);
  const q = useQuery({ queryKey: ['auditoria', 'cambio', actual], queryFn: () => auditoriaApi.cambio(actual) });
  const c = q.data;
  const dato = (label: string, v: React.ReactNode) => (
    <div><div style={{ fontSize: 10.5, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</div>
      <div style={{ fontSize: 13, color: '#0f172a', wordBreak: 'break-word' }}>{v || '—'}</div></div>
  );
  return (
    <Modal titulo={`Cambio #${actual}`} onClose={onClose} ancho={900}>
      {q.isLoading && <div style={{ color: '#94a3b8' }}>Cargando…</div>}
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      {c && (
        <div style={{ display: 'grid', gap: 16 }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <OperacionBadge op={c.operacion} />
            <b style={{ fontSize: 15 }}>{c.esquema}.{c.tabla}</b>
            {c.idregistro && <span style={{ color: '#64748b', fontSize: 13 }}>registro {c.idregistro}</span>}
          </div>
          <Grid cols={4}>
            {dato('Fecha y hora', fhs(c.fecha))}
            {dato('Usuario', c.idusuario ? `${c.usuario ?? `#${c.idusuario}`}${c.correo ? ` (${c.correo})` : ''}` : 'Sistema (sin usuario)')}
            {dato('Rol', c.rol)}
            {dato('Servicio', c.servicio)}
            {dato('IP', c.ip)}
            {dato('Acción', c.origen)}
            {dato('Solicitud', c.solicitud ? <code style={{ fontSize: 11.5 }}>{c.solicitud}</code> : null)}
            {dato('Campos modificados', c.operacion === 'UPDATE' ? (c.campos ?? []).join(', ') : OPERACION_TXT[c.operacion])}
          </Grid>
          <TablaDiferencias diferencias={c.diferencias} operacion={c.operacion} />
          {c.relacionados.length > 0 && (
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#64748b', marginBottom: 6 }}>
                En la misma operación también se registraron {c.relacionados.length} cambio(s):
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {c.relacionados.slice(0, 40).map((r) => (
                  <button key={r.idcambio} onClick={() => setActual(r.idcambio)}
                    style={{ border: '1px solid #e2e8f0', background: 'white', borderRadius: 16, padding: '4px 10px', fontSize: 12, cursor: 'pointer', fontFamily: 'inherit' }}>
                    {OPERACION_TXT[r.operacion]} · {r.tabla}{r.idregistro ? ` ${r.idregistro}` : ''}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            {c.idregistro && <Btn variant="secondary" icon="history" onClick={() => setHistorial(true)}>Historial del registro</Btn>}
            {onFiltrar && c.solicitud && <Btn variant="secondary" icon="account_tree" onClick={() => { onFiltrar({ solicitud: c.solicitud! }); onClose(); }}>Ver la operación completa</Btn>}
            {onFiltrar && c.idusuario && <Btn variant="secondary" icon="person_search" onClick={() => { onFiltrar({ idusuario: c.idusuario!, desde: c.fecha.slice(0, 10), hasta: c.fecha.slice(0, 10) }); onClose(); }}>Lo que hizo ese día</Btn>}
          </div>
          {historial && c.idregistro && (
            <HistorialModal esquema={c.esquema} tabla={c.tabla} idregistro={c.idregistro} onClose={() => setHistorial(false)} />
          )}
        </div>
      )}
    </Modal>
  );
}

/** Línea de tiempo de un registro: quién lo creó y cada cambio posterior. */
export function HistorialModal({ esquema, tabla, idregistro, onClose }: { esquema: string; tabla: string; idregistro: string; onClose: () => void }) {
  const q = useQuery({ queryKey: ['auditoria', 'historial', esquema, tabla, idregistro], queryFn: () => auditoriaApi.historial({ esquema, tabla, idregistro }) });
  const h = q.data;
  const [abierto, setAbierto] = useState<number | null>(null);
  return (
    <Modal titulo={`Historial de ${esquema}.${tabla} · registro ${idregistro}`} onClose={onClose} ancho={860}>
      {q.isLoading && <div style={{ color: '#94a3b8' }}>Cargando…</div>}
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      {h && (
        <div style={{ display: 'grid', gap: 14 }}>
          <Grid cols={3}>
            <div style={{ fontSize: 13 }}><b>Creado por:</b> {h.creadoPor ? `${h.creadoPor.usuario ?? 'Sistema'} · ${fhs(h.creadoPor.fecha)}` : 'Antes de activar la auditoría'}</div>
            <div style={{ fontSize: 13 }}><b>Último cambio:</b> {h.ultimoCambio ? `${h.ultimoCambio.usuario ?? 'Sistema'} · ${fhs(h.ultimoCambio.fecha)}` : '—'}</div>
            <div style={{ fontSize: 13 }}><b>Cambios:</b> {h.total}{h.eliminado && <span style={{ color: '#b91c1c', fontWeight: 700 }}> · eliminado</span>}</div>
          </Grid>
          <ol style={{ listStyle: 'none', margin: 0, padding: 0, borderLeft: '2px solid #e2e8f0' }}>
            {h.cambios.map((c) => (
              <li key={c.idcambio} style={{ position: 'relative', padding: '0 0 14px 18px' }}>
                <span style={{ position: 'absolute', left: -7, top: 3, width: 12, height: 12, borderRadius: '50%', background: 'white', border: '2px solid #0D3B8E' }} />
                <button onClick={() => setAbierto(abierto === c.idcambio ? null : c.idcambio)} aria-expanded={abierto === c.idcambio}
                  style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
                  <OperacionBadge op={c.operacion} />
                  <span style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>{c.usuario ?? (c.idusuario ? `#${c.idusuario}` : 'Sistema')}</span>
                  <span style={{ fontSize: 12, color: '#64748b' }}>{fhs(c.fecha)}{c.servicio ? ` · ${c.servicio}` : ''}</span>
                  {c.operacion === 'UPDATE' && <span style={{ fontSize: 12, color: '#475569' }}>({(c.campos ?? []).join(', ')})</span>}
                </button>
                {abierto === c.idcambio && <div style={{ marginTop: 8 }}><TablaDiferencias diferencias={c.diferencias} operacion={c.operacion} /></div>}
              </li>
            ))}
          </ol>
        </div>
      )}
    </Modal>
  );
}

const vacioFiltros = (f: FiltrosCambios): FiltrosCambios => ({ desde: '', hasta: '', ...f });

/** Pestaña de cambios: filtros, listado paginado, detalle y exportación. */
export function CambiosTab({ catalogos, filtros, setFiltros }: {
  catalogos?: CatalogosAuditoria; filtros: FiltrosCambios; setFiltros: (f: FiltrosCambios) => void;
}) {
  const m = useMensaje();
  const [borrador, setBorrador] = useState<FiltrosCambios>(filtros);
  const [detalle, setDetalle] = useState<number | null>(null);
  const [exportando, setExportando] = useState(false);
  useEffect(() => setBorrador(filtros), [filtros]);
  const q = useQuery({ queryKey: ['auditoria', 'cambios', filtros], queryFn: () => auditoriaApi.cambios(filtros), placeholderData: (p) => p });
  const set = (k: keyof FiltrosCambios, v: string) => setBorrador((b) => ({ ...b, [k]: v }));
  const aplicar = () => setFiltros({ ...borrador, pagina: 1 });
  const tablas = useMemo(
    () => (catalogos?.tablas ?? []).filter((t) => !borrador.esquema || t.esquema === borrador.esquema),
    [catalogos, borrador.esquema],
  );
  const especiales = (['solicitud', 'idusuario', 'idregistro'] as const).filter((k) => filtros[k]);

  const exportar = async () => {
    setExportando(true);
    try {
      const r = await auditoriaApi.exportar(filtros);
      await exportarExcel(`auditoria_cambios_${new Date().toISOString().slice(0, 10)}`, [{
        nombre: 'Cambios',
        filas: r.items.map((c) => ({
          'ID': c.idcambio, 'Fecha': fhs(c.fecha), 'Operación': OPERACION_TXT[c.operacion], 'Esquema': c.esquema, 'Tabla': c.tabla,
          'Registro': c.idregistro ?? '', 'Campos': c.campos ?? '', 'Usuario': c.usuario ?? (c.idusuario ? `#${c.idusuario}` : 'Sistema'),
          'Correo': c.correo ?? '', 'Rol': c.rol ?? '', 'Servicio': c.servicio ?? '', 'IP': c.ip ?? '', 'Acción': c.origen ?? '',
          'Solicitud': c.solicitud ?? '', 'Antes': c.antes ?? '', 'Después': c.despues ?? '',
        })),
      }]);
      m.ok(r.truncado ? `Se exportaron los ${r.maximo.toLocaleString('es-CO')} cambios más recientes; acote los filtros para ver el resto.` : `Se exportaron ${r.items.length} cambio(s).`);
    } catch (e) { m.err(e, 'No se pudo exportar'); } finally { setExportando(false); }
  };

  return (
    <>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Card>
        <CardHeader icon="filter_alt" title="Filtros">
          <FiltroFechas desde={borrador.desde ?? ''} hasta={borrador.hasta ?? ''} onDesde={(v) => set('desde', v)} onHasta={(v) => set('hasta', v)} />
        </CardHeader>
        <form onSubmit={(e) => { e.preventDefault(); aplicar(); }} style={{ padding: 16, display: 'grid', gap: 12 }}>
          <Grid cols={4}>
            <Field label="Esquema">
              <Select value={borrador.esquema ?? ''} onChange={(v) => setBorrador((b) => ({ ...b, esquema: v, tabla: '' }))} vacio="Todos"
                opciones={(catalogos?.esquemas ?? []).map((e) => ({ value: e, label: e }))} />
            </Field>
            <Field label="Tabla">
              <Select value={borrador.tabla ?? ''} onChange={(v) => set('tabla', v)} vacio="Todas"
                opciones={tablas.map((t) => ({ value: t.tabla, label: borrador.esquema ? t.tabla : `${t.esquema}.${t.tabla}` }))} />
            </Field>
            <Field label="Operación">
              <Select value={borrador.operacion ?? ''} onChange={(v) => set('operacion', v)} vacio="Todas"
                opciones={(catalogos?.operaciones ?? []).map((o) => ({ value: o, label: OPERACION_TXT[o] }))} />
            </Field>
            <Field label="Servicio">
              <Select value={borrador.servicio ?? ''} onChange={(v) => set('servicio', v)} vacio="Todos"
                opciones={(catalogos?.servicios ?? []).map((s) => ({ value: s, label: s }))} />
            </Field>
            <Field label="Usuario"><Input value={borrador.usuario ?? ''} onChange={(e) => set('usuario', e.target.value)} placeholder="Nombre, correo o documento" /></Field>
            <Field label="ID del registro"><Input value={borrador.idregistro ?? ''} onChange={(e) => set('idregistro', e.target.value)} placeholder="Ej. 125" /></Field>
            <Field label="Campo modificado"><Input value={borrador.campo ?? ''} onChange={(e) => set('campo', e.target.value)} placeholder="Ej. salario" /></Field>
            <Field label="Buscar en valores"><Input value={borrador.q ?? ''} onChange={(e) => set('q', e.target.value)} placeholder="Texto en los datos" /></Field>
          </Grid>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between', flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {especiales.map((k) => (
                <button key={k} type="button" onClick={() => setFiltros({ ...filtros, [k]: undefined, pagina: 1 })}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4, border: '1px solid #bfdbfe', background: '#eff6ff', color: '#1d4ed8', borderRadius: 16, padding: '3px 10px', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                  {k === 'solicitud' ? 'Operación' : k === 'idusuario' ? 'Usuario #' : 'Registro'} {String(filtros[k]).slice(0, 12)}
                  <span className="material-symbols-outlined" style={{ fontSize: 14 }}>close</span>
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Btn variant="ghost" icon="restart_alt" onClick={() => setFiltros(vacioFiltros({}))}>Limpiar</Btn>
              <Btn type="submit" icon="search">Buscar</Btn>
            </div>
          </div>
        </form>
      </Card>

      <Card>
        <CardHeader icon="manage_history" title="Cambios registrados">
          <span style={{ fontSize: 12, color: '#94a3b8' }}>{!filtros.desde && !filtros.hasta && !filtros.idregistro && !filtros.solicitud ? 'Últimos 30 días' : ''}</span>
          <Btn variant="secondary" icon="download" onClick={exportar} disabled={exportando || !q.data?.total}>{exportando ? 'Exportando…' : 'Excel'}</Btn>
        </CardHeader>
        {q.error && <div style={{ padding: 16 }}><Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} /></div>}
        <Tabla<CambioFila>
          cargando={q.isLoading}
          filas={q.data?.items ?? []}
          clave={(c) => c.idcambio}
          onFila={(c) => setDetalle(c.idcambio)}
          vacio="No hay cambios con estos filtros"
          columnas={[
            { label: 'Fecha', render: (c) => <span style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{fhs(c.fecha)}</span> },
            { label: 'Operación', render: (c) => <OperacionBadge op={c.operacion} /> },
            { label: 'Tabla', render: (c) => <div><div style={{ fontWeight: 600 }}>{c.tabla}</div><div style={{ fontSize: 11.5, color: '#94a3b8' }}>{c.esquema}</div></div> },
            { label: 'Registro', render: (c) => c.idregistro ?? '—' },
            { label: 'Campos', render: (c) => <span style={{ fontSize: 12, color: '#475569' }}>{c.operacion === 'UPDATE' ? (c.campos ?? []).join(', ') : '—'}</span> },
            { label: 'Usuario', render: (c) => <UsuarioCelda c={c} /> },
            { label: 'Origen', render: (c) => <div style={{ fontSize: 12 }}><div>{c.servicio ?? '—'}</div><div style={{ color: '#94a3b8' }}>{c.ip ?? ''}</div></div> },
          ]}
        />
        {q.data && (
          <Paginador pagina={q.data.pagina} totalPaginas={q.data.paginas} total={q.data.total} onCambio={(p) => setFiltros({ ...filtros, pagina: p })} />
        )}
        {q.data?.totalAproximado && <div style={{ padding: '0 16px 12px', fontSize: 12, color: '#b45309' }}>Más de {q.data.total.toLocaleString('es-CO')} cambios: acote los filtros.</div>}
      </Card>
      {detalle && <DetalleCambioModal id={detalle} onClose={() => setDetalle(null)} onFiltrar={(f) => setFiltros(vacioFiltros({ ...f, pagina: 1 }))} />}
    </>
  );
}
