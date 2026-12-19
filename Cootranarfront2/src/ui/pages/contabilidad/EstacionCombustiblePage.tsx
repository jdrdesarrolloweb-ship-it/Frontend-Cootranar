import { useMemo, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Layout } from '../../components/layout/Layout';
import { cont, type Tercero } from '../../../infrastructure/services/contabilidadApi';
import {
  Badge, BannerSoloLectura, Btn, BLUE, Card, CardHeader, Kpi, Tabs, TerceroPicker, Valor,
  errorMsg, hoyCO, inicioMes, inputStyle, money, usePermisosContables,
} from './contUi';

interface Tanque {
  idtanque: number; codigo: string; nombre: string; combustible: 'GASOLINA' | 'ACPM';
  capacidadgalones: number; galonesactuales: number; costopromedio: number; precioventa: number; activo: boolean;
}
interface Surtidor {
  idsurtidor: number; codigo: string; nombre: string; idtanque: number; lecturaactual: number;
  combustible: 'GASOLINA' | 'ACPM'; precioventa: number; costopromedio: number;
}
interface ConciliacionTanque {
  idtanque: number; codigo: string; nombre: string; combustible: string;
  galones: number; costopromedio: number; kardex: number; contable: number; diferencia: number;
}
interface ResumenEds {
  periodo: { desde: string; hasta: string };
  tanques: Tanque[];
  surtidores: Surtidor[];
  indicadores: {
    galonesdespachados: number; ventasmes: number; creditosocios: number;
    consumoflotapropia: number; comprasmes: number;
  };
  conciliacion: ConciliacionTanque[];
  retefuentePct: number;
}
interface VehiculoOpt { idvehiculo: number; placa: string; numeromovil: string; espropio: boolean; propietario?: string }

const gal = (n: unknown) => `${Number(n || 0).toLocaleString('es-CO', { maximumFractionDigits: 3 })} gal`;

/** Tarjeta con título y contenido con margen interno. */
function Seccion({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card style={{ marginBottom: 0 }}>
      <CardHeader title={title} />
      <div style={{ padding: 16 }}>{children}</div>
    </Card>
  );
}

export function EstacionCombustiblePage() {
  const qc = useQueryClient();
  const perm = usePermisosContables();
  const soloLectura = !perm.puedeOperarEds;
  const puedeAdmin = perm.puedeAdminEds;

  const [tab, setTab] = useState<'resumen' | 'despachos' | 'compras' | 'turnos'>('resumen');
  const [desde, setDesde] = useState(inicioMes());
  const [hasta, setHasta] = useState(hoyCO());
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'err'; texto: string } | null>(null);

  const resumenQ = useQuery({
    queryKey: ['cont', 'eds', 'resumen', desde, hasta],
    queryFn: () => cont.get<ResumenEds>('/eds/resumen', { desde, hasta }),
  });
  const despachosQ = useQuery({
    queryKey: ['cont', 'eds', 'despachos', desde, hasta],
    queryFn: () => cont.get<any[]>('/eds/despachos', { desde, hasta }),
    enabled: tab === 'despachos',
  });
  const comprasQ = useQuery({
    queryKey: ['cont', 'eds', 'compras', desde, hasta],
    queryFn: () => cont.get<any[]>('/eds/compras', { desde, hasta }),
    enabled: tab === 'compras',
  });
  const turnosQ = useQuery({
    queryKey: ['cont', 'eds', 'turnos', desde, hasta],
    queryFn: () => cont.get<any[]>('/eds/turnos', { desde, hasta }),
    enabled: tab === 'turnos',
  });
  const vehiculosQ = useQuery({
    queryKey: ['cont', 'transporte', 'vehiculos'],
    queryFn: () => cont.get<VehiculoOpt[]>('/transporte/vehiculos'),
    staleTime: 120_000,
  });

  const refrescar = () => qc.invalidateQueries({ queryKey: ['cont', 'eds'] });
  const ok = (texto: string) => { setMsg({ tipo: 'ok', texto }); refrescar(); };
  const err = (e: unknown) => setMsg({ tipo: 'err', texto: errorMsg(e) });

  // ── Formulario Despacho ──
  const [desp, setDesp] = useState({
    idtanque: '', idsurtidor: '', fecha: hoyCO(), tipocliente: 'SOCIO_CREDITO',
    mediopago: 'CREDITO_SOCIO', idvehiculo: '', galones: '', preciounitario: '',
    kilometraje: '', documento: '', observacion: '',
  });
  const [terceroDesp, setTerceroDesp] = useState<Tercero | null>(null);

  const tanqueDesp = useMemo(
    () => (resumenQ.data?.tanques ?? []).find((t) => String(t.idtanque) === desp.idtanque),
    [resumenQ.data, desp.idtanque],
  );
  const vehiculosFiltrados = useMemo(() => {
    const all = vehiculosQ.data ?? [];
    if (desp.tipocliente === 'FLOTA_PROPIA') return all.filter((v) => v.espropio);
    if (desp.tipocliente === 'SOCIO_CREDITO') return all.filter((v) => !v.espropio);
    return all;
  }, [vehiculosQ.data, desp.tipocliente]);

  const mutDespacho = useMutation({
    mutationFn: () => cont.post('/eds/despachos', {
      ...desp,
      idtanque: Number(desp.idtanque),
      idsurtidor: desp.idsurtidor ? Number(desp.idsurtidor) : undefined,
      idvehiculo: desp.idvehiculo ? Number(desp.idvehiculo) : undefined,
      idtercero: terceroDesp?.idtercero,
      galones: Number(desp.galones),
      preciounitario: desp.preciounitario ? Number(desp.preciounitario) : undefined,
      kilometraje: desp.kilometraje ? Number(desp.kilometraje) : undefined,
    }),
    onSuccess: () => {
      ok('Despacho contabilizado correctamente');
      setDesp((d) => ({ ...d, galones: '', kilometraje: '', documento: '', observacion: '' }));
    },
    onError: err,
  });

  const mutAnularDesp = useMutation({
    mutationFn: ({ id, motivo }: { id: number; motivo: string }) => cont.patch(`/eds/despachos/${id}/anular`, { motivo }),
    onSuccess: () => ok('Despacho anulado y comprobante reversado'),
    onError: err,
  });

  // ── Formulario Compra ──
  const [cmp, setCmp] = useState({
    idtanque: '', fecha: hoyCO(), numerofactura: '', cufe: '',
    galones: '', costounitario: '', sobretasa: '0', soldicom: '0', aplicarRetefuente: true,
  });
  const [provCompra, setProvCompra] = useState<Tercero | null>(null);
  const previewCompra = useMemo(() => {
    const g = Number(cmp.galones) || 0;
    const cu = Number(cmp.costounitario) || 0;
    const sub = Math.round(g * cu);
    const st = Number(cmp.sobretasa) || 0;
    const sol = Number(cmp.soldicom) || 0;
    const pct = cmp.aplicarRetefuente ? (resumenQ.data?.retefuentePct ?? 0.1) : 0;
    const rtf = Math.round((sub * pct) / 100);
    const total = sub + st + sol;
    return { sub, st, sol, rtf, total, neto: total - rtf };
  }, [cmp, resumenQ.data]);

  const mutCompra = useMutation({
    mutationFn: () => cont.post('/eds/compras', {
      ...cmp,
      idtanque: Number(cmp.idtanque),
      idtercero: provCompra?.idtercero,
      galones: Number(cmp.galones),
      costounitario: Number(cmp.costounitario),
      sobretasa: Number(cmp.sobretasa) || 0,
      soldicom: Number(cmp.soldicom) || 0,
    }),
    onSuccess: () => {
      ok('Compra de combustible contabilizada y Kárdex actualizado');
      setCmp((c) => ({ ...c, numerofactura: '', cufe: '', galones: '', sobretasa: '0', soldicom: '0' }));
    },
    onError: err,
  });

  const mutAnularCmp = useMutation({
    mutationFn: ({ id, motivo }: { id: number; motivo: string }) => cont.patch(`/eds/compras/${id}/anular`, { motivo }),
    onSuccess: () => ok('Compra anulada y comprobante reversado'),
    onError: err,
  });

  // ── Formulario Turno Surtidor ──
  const [trn, setTrn] = useState({ idsurtidor: '', fecha: hoyCO(), lecturainicial: '', lecturafinal: '', observacion: '' });
  const mutTurno = useMutation({
    mutationFn: () => cont.post('/eds/turnos', {
      idsurtidor: Number(trn.idsurtidor),
      fecha: trn.fecha,
      lecturainicial: Number(trn.lecturainicial),
      lecturafinal: Number(trn.lecturafinal),
      observacion: trn.observacion,
    }),
    onSuccess: () => {
      ok('Turno de surtidor cerrado y conciliado');
      setTrn((t) => ({ ...t, lecturainicial: t.lecturafinal, lecturafinal: '', observacion: '' }));
    },
    onError: err,
  });

  const mutPrecio = useMutation({
    mutationFn: ({ id, precioventa }: { id: number; precioventa: number }) => cont.put(`/eds/tanques/${id}`, { precioventa }),
    onSuccess: () => ok('Precio de venta actualizado'),
    onError: err,
  });

  const data = resumenQ.data;

  return (
    <Layout>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#0f172a' }}>Estación de Combustible — Servicentro Chapal</h1>
          <p style={{ margin: '2px 0 0', fontSize: 13, color: '#64748b' }}>Control operativo y contable de Gasolina y ACPM (PUC Supersolidaria: 130505 · 413508 · 613508 · 613515 · 613520)</p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <input type="date" aria-label="Desde" value={desde} onChange={(e) => setDesde(e.target.value)} style={{ ...inputStyle, width: 145 }} />
          <input type="date" aria-label="Hasta" value={hasta} onChange={(e) => setHasta(e.target.value)} style={{ ...inputStyle, width: 145 }} />
        </div>
      </div>

      {soloLectura && <BannerSoloLectura />}

      {msg && (
        <div style={{
          padding: '10px 14px', borderRadius: 10, marginBottom: 14, fontSize: 13.5, display: 'flex', justifyContent: 'space-between',
          background: msg.tipo === 'ok' ? '#ecfdf5' : '#fef2f2', color: msg.tipo === 'ok' ? '#065f46' : '#991b1b',
          border: `1px solid ${msg.tipo === 'ok' ? '#a7f3d0' : '#fecaca'}`,
        }}>
          <span>{msg.texto}</span>
          <button type="button" onClick={() => setMsg(null)} style={{ border: 'none', background: 'none', cursor: 'pointer', fontWeight: 700 }}>✕</button>
        </div>
      )}

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'resumen', label: 'Resumen, Tanques y Conciliación' },
          { id: 'despachos', label: 'Despachos / Tanqueos' },
          { id: 'compras', label: 'Compras Mayorista (Terpel)' },
          { id: 'turnos', label: 'Turnos y Mermas' },
        ]}
      />

      {tab === 'resumen' && (
        <div style={{ display: 'grid', gap: 16, marginTop: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
            <Kpi label="Galones despachados" valor={gal(data?.indicadores?.galonesdespachados)} />
            <Kpi label="Ventas del período" valor={money(data?.indicadores?.ventasmes ?? 0)} />
            <Kpi label="Crédito socios (a extracto)" valor={money(data?.indicadores?.creditosocios ?? 0)} />
            <Kpi label="Consumo flota propia" valor={money(data?.indicadores?.consumoflotapropia ?? 0)} />
            <Kpi label="Compras a mayorista" valor={money(data?.indicadores?.comprasmes ?? 0)} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14 }}>
            {(data?.tanques ?? []).map((t) => {
              const pct = Math.min(100, Math.round((Number(t.galonesactuales) / Math.max(1, Number(t.capacidadgalones))) * 100));
              return (
                <Seccion key={t.idtanque} title={`${t.nombre} (${t.codigo})`}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <Badge tone={t.combustible === 'ACPM' ? 'blue' : 'amber'}>{t.combustible}</Badge>
                    <span style={{ fontSize: 13, fontWeight: 700 }}>{gal(t.galonesactuales)} / {gal(t.capacidadgalones)} ({pct}%)</span>
                  </div>
                  <div style={{ height: 10, borderRadius: 99, background: '#e2e8f0', overflow: 'hidden', marginBottom: 12 }}>
                    <div style={{ width: `${pct}%`, height: '100%', background: t.combustible === 'ACPM' ? BLUE : '#f59e0b' }} />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#475569', marginBottom: 8 }}>
                    <span>Costo promedio: <b>{money(t.costopromedio)}</b>/gal</span>
                    <span>Precio venta: <b>{money(t.precioventa)}</b>/gal</span>
                  </div>
                  {puedeAdmin && (
                    <Btn variant="secondary" onClick={() => {
                      const p = window.prompt(`Nuevo precio de venta por galón para ${t.nombre}:`, String(t.precioventa));
                      if (p !== null && !Number.isNaN(Number(p))) mutPrecio.mutate({ id: t.idtanque, precioventa: Number(p) });
                    }}>Cambiar precio venta</Btn>
                  )}
                </Seccion>
              );
            })}
          </div>

          <Seccion title="Conciliación Kárdex de Tanques vs. Contabilidad (13050500003 / 13050500004)">
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ textAlign: 'left', borderBottom: '1px solid #e2e8f0', color: '#64748b' }}>
                    <th style={{ padding: 8 }}>Tanque</th>
                    <th style={{ padding: 8 }}>Combustible</th>
                    <th style={{ padding: 8, textAlign: 'right' }}>Galones</th>
                    <th style={{ padding: 8, textAlign: 'right' }}>Costo prom.</th>
                    <th style={{ padding: 8, textAlign: 'right' }}>Valor Kárdex</th>
                    <th style={{ padding: 8, textAlign: 'right' }}>Saldo contable</th>
                    <th style={{ padding: 8, textAlign: 'right' }}>Diferencia</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.conciliacion ?? []).map((c) => (
                    <tr key={c.idtanque} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: 8, fontWeight: 600 }}>{c.nombre}</td>
                      <td style={{ padding: 8 }}>{c.combustible}</td>
                      <td style={{ padding: 8, textAlign: 'right' }}>{gal(c.galones)}</td>
                      <td style={{ padding: 8, textAlign: 'right' }}><Valor v={c.costopromedio} /></td>
                      <td style={{ padding: 8, textAlign: 'right' }}><Valor v={c.kardex} /></td>
                      <td style={{ padding: 8, textAlign: 'right' }}><Valor v={c.contable} /></td>
                      <td style={{ padding: 8, textAlign: 'right' }}>
                        <Badge tone={Math.abs(c.diferencia) < 1 ? 'green' : 'red'}>{money(c.diferencia)}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Seccion>
        </div>
      )}

      {tab === 'despachos' && (
        <div style={{ display: 'grid', gap: 16, marginTop: 14 }}>
          {!soloLectura && (
            <Seccion title="Registrar despacho / tanqueo">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
                <select value={desp.tipocliente} onChange={(e) => {
                  const tc = e.target.value;
                  const mp = tc === 'SOCIO_CREDITO' ? 'CREDITO_SOCIO' : tc === 'FLOTA_PROPIA' ? 'CONSUMO_PROPIO' : 'EFECTIVO';
                  setDesp({ ...desp, tipocliente: tc, mediopago: mp, idvehiculo: '' });
                }} style={inputStyle}>
                  <option value="SOCIO_CREDITO">Crédito a socio (descuenta en extracto)</option>
                  <option value="TERCERO_CONTADO">Venta a tercero (contado)</option>
                  <option value="FLOTA_PROPIA">Consumo bus propio (al costo)</option>
                </select>
                <select value={desp.idtanque} onChange={(e) => {
                  const t = (data?.tanques ?? []).find((x) => String(x.idtanque) === e.target.value);
                  setDesp({ ...desp, idtanque: e.target.value, idsurtidor: '', preciounitario: t ? String(t.precioventa) : '' });
                }} style={inputStyle}>
                  <option value="">Seleccione tanque…</option>
                  {(data?.tanques ?? []).map((t) => (
                    <option key={t.idtanque} value={t.idtanque}>{t.combustible} · {t.nombre} ({gal(t.galonesactuales)})</option>
                  ))}
                </select>
                <select value={desp.idsurtidor} onChange={(e) => setDesp({ ...desp, idsurtidor: e.target.value })} style={inputStyle}>
                  <option value="">Surtidor (opcional)…</option>
                  {(data?.surtidores ?? []).filter((s) => !desp.idtanque || String(s.idtanque) === desp.idtanque).map((s) => (
                    <option key={s.idsurtidor} value={s.idsurtidor}>{s.codigo} · {s.nombre}</option>
                  ))}
                </select>
                <input type="date" value={desp.fecha} onChange={(e) => setDesp({ ...desp, fecha: e.target.value })} style={inputStyle} />
                {(desp.tipocliente === 'SOCIO_CREDITO' || desp.tipocliente === 'FLOTA_PROPIA') ? (
                  <select value={desp.idvehiculo} onChange={(e) => setDesp({ ...desp, idvehiculo: e.target.value })} style={inputStyle}>
                    <option value="">Seleccione bus…</option>
                    {vehiculosFiltrados.map((v) => (
                      <option key={v.idvehiculo} value={v.idvehiculo}>Móvil {v.numeromovil} · {v.placa}</option>
                    ))}
                  </select>
                ) : (
                  <>
                    <select value={desp.mediopago} onChange={(e) => setDesp({ ...desp, mediopago: e.target.value })} style={inputStyle}>
                      <option value="EFECTIVO">Efectivo (Caja Servicentro 11050500004)</option>
                      <option value="BANCO">Tarjeta / Transferencia (Banco)</option>
                    </select>
                    <TerceroPicker value={terceroDesp} onChange={setTerceroDesp} placeholder="Cliente (opcional = Consumidor final)…" />
                  </>
                )}
                <input type="number" step="0.001" placeholder="Galones" value={desp.galones} onChange={(e) => setDesp({ ...desp, galones: e.target.value })} style={inputStyle} />
                {desp.tipocliente !== 'FLOTA_PROPIA' && (
                  <input type="number" step="1" placeholder="Precio/galón" value={desp.preciounitario} onChange={(e) => setDesp({ ...desp, preciounitario: e.target.value })} style={inputStyle} />
                )}
                <input type="number" placeholder="Kilometraje (opcional)" value={desp.kilometraje} onChange={(e) => setDesp({ ...desp, kilometraje: e.target.value })} style={inputStyle} />
                <input placeholder="Vale / Ticket / Doc" value={desp.documento} onChange={(e) => setDesp({ ...desp, documento: e.target.value })} style={inputStyle} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, flexWrap: 'wrap', gap: 10 }}>
                <div style={{ fontSize: 13, color: '#475569' }}>
                  {desp.tipocliente === 'FLOTA_PROPIA'
                    ? <>Costo interno estimado: <b>{money((Number(desp.galones) || 0) * Number(tanqueDesp?.costopromedio || 0))}</b> (sin ingreso ficticio)</>
                    : <>Valor despacho: <b>{money((Number(desp.galones) || 0) * (Number(desp.preciounitario) || 0))}</b></>}
                </div>
                <Btn onClick={() => mutDespacho.mutate()} disabled={mutDespacho.isPending || !desp.idtanque || !desp.galones}>
                  {mutDespacho.isPending ? 'Contabilizando…' : 'Registrar y contabilizar'}
                </Btn>
              </div>
            </Seccion>
          )}

          <Seccion title="Historial de despachos">
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                <thead>
                  <tr style={{ textAlign: 'left', borderBottom: '1px solid #e2e8f0', color: '#64748b' }}>
                    <th style={{ padding: 8 }}>Fecha</th>
                    <th style={{ padding: 8 }}>Tipo</th>
                    <th style={{ padding: 8 }}>Combustible</th>
                    <th style={{ padding: 8 }}>Vehículo / Tercero</th>
                    <th style={{ padding: 8, textAlign: 'right' }}>Galones</th>
                    <th style={{ padding: 8, textAlign: 'right' }}>Valor</th>
                    <th style={{ padding: 8, textAlign: 'right' }}>Costo</th>
                    <th style={{ padding: 8 }}>Comprobante</th>
                    <th style={{ padding: 8 }}>Estado</th>
                    <th style={{ padding: 8 }}></th>
                  </tr>
                </thead>
                <tbody>
                  {(despachosQ.data ?? []).map((d) => (
                    <tr key={d.iddespacho} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: 8 }}>{String(d.fecha).slice(0, 10)}</td>
                      <td style={{ padding: 8 }}><Badge tone={d.tipocliente === 'SOCIO_CREDITO' ? 'blue' : d.tipocliente === 'FLOTA_PROPIA' ? 'amber' : 'green'}>{d.tipocliente}</Badge></td>
                      <td style={{ padding: 8 }}>{d.combustible}</td>
                      <td style={{ padding: 8 }}>{d.placa ? `Móvil ${d.numeromovil} (${d.placa})` : d.tercero || 'Consumidor final'}</td>
                      <td style={{ padding: 8, textAlign: 'right' }}>{gal(d.galones)}</td>
                      <td style={{ padding: 8, textAlign: 'right' }}><Valor v={d.valor} /></td>
                      <td style={{ padding: 8, textAlign: 'right' }}><Valor v={d.costototal} /></td>
                      <td style={{ padding: 8 }}>{d.comprobante || '—'}</td>
                      <td style={{ padding: 8 }}><Badge tone={d.estado === 'ANULADO' ? 'red' : 'green'}>{d.estado}</Badge></td>
                      <td style={{ padding: 8 }}>
                        {puedeAdmin && d.estado !== 'ANULADO' && (
                          <Btn variant="danger" onClick={() => {
                            const motivo = window.prompt('Motivo de anulación del despacho:');
                            if (motivo) mutAnularDesp.mutate({ id: d.iddespacho, motivo });
                          }}>Anular</Btn>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Seccion>
        </div>
      )}

      {tab === 'compras' && (
        <div style={{ display: 'grid', gap: 16, marginTop: 14 }}>
          {puedeAdmin && (
            <Seccion title="Registrar compra al mayorista (Terpel u otro)">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
                <select value={cmp.idtanque} onChange={(e) => setCmp({ ...cmp, idtanque: e.target.value })} style={inputStyle}>
                  <option value="">Tanque destino…</option>
                  {(data?.tanques ?? []).map((t) => <option key={t.idtanque} value={t.idtanque}>{t.combustible} · {t.nombre}</option>)}
                </select>
                <TerceroPicker value={provCompra} onChange={setProvCompra} placeholder="Proveedor mayorista (ej. Terpel)…" />
                <input type="date" value={cmp.fecha} onChange={(e) => setCmp({ ...cmp, fecha: e.target.value })} style={inputStyle} />
                <input placeholder="Número de factura" value={cmp.numerofactura} onChange={(e) => setCmp({ ...cmp, numerofactura: e.target.value })} style={inputStyle} />
                <input type="number" step="0.001" placeholder="Galones comprados" value={cmp.galones} onChange={(e) => setCmp({ ...cmp, galones: e.target.value })} style={inputStyle} />
                <input type="number" step="1" placeholder="Costo por galón (sin sobretasa)" value={cmp.costounitario} onChange={(e) => setCmp({ ...cmp, costounitario: e.target.value })} style={inputStyle} />
                <input type="number" step="1" placeholder="Sobretasa (613515)" value={cmp.sobretasa} onChange={(e) => setCmp({ ...cmp, sobretasa: e.target.value })} style={inputStyle} />
                <input type="number" step="1" placeholder="SOLDICOM (613520)" value={cmp.soldicom} onChange={(e) => setCmp({ ...cmp, soldicom: e.target.value })} style={inputStyle} />
                <input placeholder="CUFE (opcional)" value={cmp.cufe} onChange={(e) => setCmp({ ...cmp, cufe: e.target.value })} style={inputStyle} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, flexWrap: 'wrap', gap: 10 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                  <input type="checkbox" checked={cmp.aplicarRetefuente} onChange={(e) => setCmp({ ...cmp, aplicarRetefuente: e.target.checked })} />
                  Aplicar retefuente combustible ({data?.retefuentePct ?? 0.1} %): <b>{money(previewCompra.rtf)}</b> · Neto proveedor: <b>{money(previewCompra.neto)}</b>
                </label>
                <Btn onClick={() => mutCompra.mutate()} disabled={mutCompra.isPending || !cmp.idtanque || !provCompra || !cmp.numerofactura || !cmp.galones}>
                  {mutCompra.isPending ? 'Contabilizando…' : 'Registrar compra'}
                </Btn>
              </div>
            </Seccion>
          )}

          <Seccion title="Historial de compras">
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                <thead>
                  <tr style={{ textAlign: 'left', borderBottom: '1px solid #e2e8f0', color: '#64748b' }}>
                    <th style={{ padding: 8 }}>Fecha</th>
                    <th style={{ padding: 8 }}>Factura</th>
                    <th style={{ padding: 8 }}>Proveedor</th>
                    <th style={{ padding: 8 }}>Combustible</th>
                    <th style={{ padding: 8, textAlign: 'right' }}>Galones</th>
                    <th style={{ padding: 8, textAlign: 'right' }}>Subtotal</th>
                    <th style={{ padding: 8, textAlign: 'right' }}>Sobretasa</th>
                    <th style={{ padding: 8, textAlign: 'right' }}>SOLDICOM</th>
                    <th style={{ padding: 8, textAlign: 'right' }}>Retefuente</th>
                    <th style={{ padding: 8, textAlign: 'right' }}>Total</th>
                    <th style={{ padding: 8 }}>Comp.</th>
                    <th style={{ padding: 8 }}></th>
                  </tr>
                </thead>
                <tbody>
                  {(comprasQ.data ?? []).map((c) => (
                    <tr key={c.idcompra} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: 8 }}>{String(c.fecha).slice(0, 10)}</td>
                      <td style={{ padding: 8, fontWeight: 600 }}>{c.numerofactura}</td>
                      <td style={{ padding: 8 }}>{c.proveedor}</td>
                      <td style={{ padding: 8 }}>{c.combustible}</td>
                      <td style={{ padding: 8, textAlign: 'right' }}>{gal(c.galones)}</td>
                      <td style={{ padding: 8, textAlign: 'right' }}><Valor v={c.subtotal} /></td>
                      <td style={{ padding: 8, textAlign: 'right' }}><Valor v={c.sobretasa} /></td>
                      <td style={{ padding: 8, textAlign: 'right' }}><Valor v={c.soldicom} /></td>
                      <td style={{ padding: 8, textAlign: 'right' }}><Valor v={c.retefuente} /></td>
                      <td style={{ padding: 8, textAlign: 'right' }}><Valor v={c.total} fuerte /></td>
                      <td style={{ padding: 8 }}>{c.comprobante || '—'}</td>
                      <td style={{ padding: 8 }}>
                        {puedeAdmin && c.estado !== 'ANULADA' && (
                          <Btn variant="danger" onClick={() => {
                            const motivo = window.prompt('Motivo de anulación de la compra:');
                            if (motivo) mutAnularCmp.mutate({ id: c.idcompra, motivo });
                          }}>Anular</Btn>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Seccion>
        </div>
      )}

      {tab === 'turnos' && (
        <div style={{ display: 'grid', gap: 16, marginTop: 14 }}>
          {!soloLectura && (
            <Seccion title="Cerrar lectura de surtidor (conciliación de mermas / evaporación)">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
                <select value={trn.idsurtidor} onChange={(e) => {
                  const s = (data?.surtidores ?? []).find((x) => String(x.idsurtidor) === e.target.value);
                  setTrn({ ...trn, idsurtidor: e.target.value, lecturainicial: s ? String(s.lecturaactual) : '' });
                }} style={inputStyle}>
                  <option value="">Seleccione surtidor…</option>
                  {(data?.surtidores ?? []).map((s) => (
                    <option key={s.idsurtidor} value={s.idsurtidor}>{s.codigo} · {s.nombre} (lectura: {s.lecturaactual})</option>
                  ))}
                </select>
                <input type="date" value={trn.fecha} onChange={(e) => setTrn({ ...trn, fecha: e.target.value })} style={inputStyle} />
                <input type="number" step="0.001" placeholder="Lectura inicial" value={trn.lecturainicial} onChange={(e) => setTrn({ ...trn, lecturainicial: e.target.value })} style={inputStyle} />
                <input type="number" step="0.001" placeholder="Lectura final" value={trn.lecturafinal} onChange={(e) => setTrn({ ...trn, lecturafinal: e.target.value })} style={inputStyle} />
                <input placeholder="Observación" value={trn.observacion} onChange={(e) => setTrn({ ...trn, observacion: e.target.value })} style={inputStyle} />
              </div>
              <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end' }}>
                <Btn onClick={() => mutTurno.mutate()} disabled={mutTurno.isPending || !trn.idsurtidor || !trn.lecturafinal}>
                  {mutTurno.isPending ? 'Cerrando…' : 'Cerrar turno y conciliar'}
                </Btn>
              </div>
            </Seccion>
          )}

          <Seccion title="Historial de cierres de surtidores">
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                <thead>
                  <tr style={{ textAlign: 'left', borderBottom: '1px solid #e2e8f0', color: '#64748b' }}>
                    <th style={{ padding: 8 }}>Fecha</th>
                    <th style={{ padding: 8 }}>Surtidor</th>
                    <th style={{ padding: 8, textAlign: 'right' }}>Inicial</th>
                    <th style={{ padding: 8, textAlign: 'right' }}>Final</th>
                    <th style={{ padding: 8, textAlign: 'right' }}>Medidos</th>
                    <th style={{ padding: 8, textAlign: 'right' }}>Despachados</th>
                    <th style={{ padding: 8, textAlign: 'right' }}>Diferencia</th>
                    <th style={{ padding: 8, textAlign: 'right' }}>Costo dif.</th>
                    <th style={{ padding: 8 }}>Comp.</th>
                  </tr>
                </thead>
                <tbody>
                  {(turnosQ.data ?? []).map((t) => (
                    <tr key={t.idturno} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: 8 }}>{String(t.fecha).slice(0, 10)}</td>
                      <td style={{ padding: 8 }}>{t.codigosurtidor} · {t.combustible}</td>
                      <td style={{ padding: 8, textAlign: 'right' }}>{t.lecturainicial}</td>
                      <td style={{ padding: 8, textAlign: 'right' }}>{t.lecturafinal}</td>
                      <td style={{ padding: 8, textAlign: 'right' }}>{gal(t.galonesmedidos)}</td>
                      <td style={{ padding: 8, textAlign: 'right' }}>{gal(t.galonesdespachados)}</td>
                      <td style={{ padding: 8, textAlign: 'right' }}>
                        <Badge tone={Number(t.diferenciagalones) === 0 ? 'green' : Number(t.diferenciagalones) > 0 ? 'red' : 'amber'}>
                          {gal(t.diferenciagalones)}
                        </Badge>
                      </td>
                      <td style={{ padding: 8, textAlign: 'right' }}><Valor v={t.costodiferencia} /></td>
                      <td style={{ padding: 8 }}>{t.comprobante || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Seccion>
        </div>
      )}
    </Layout>
  );
}
