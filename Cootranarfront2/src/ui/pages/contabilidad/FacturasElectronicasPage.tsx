import { useEffect, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Layout } from '../../components/layout/Layout';
import { cont } from '../../../infrastructure/services/contabilidadApi';
import { httpClient } from '../../../infrastructure/api/httpClient';
import {
  Alerta, Badge, Btn, Card, CardHeader, FiltroFechas, Grid, Kpi, Modal, Paginador, Tabla, Valor,
  exportarExcel, hoyCO, inicioMes, inputStyle, money, useMensaje,
} from './contUi';

/**
 * Facturación electrónica: todos los documentos electrónicos que genera el sistema en un solo lugar
 * (facturas de tiquetes, encomiendas y almacén, notas crédito y nómina electrónica).
 */

const ORIGENES: Record<string, { nombre: string; icono: string }> = {
  TIQUETES: { nombre: 'Tiquetes', icono: 'confirmation_number' },
  ENCOMIENDAS: { nombre: 'Encomiendas', icono: 'package_2' },
  ALMACEN: { nombre: 'Almacén', icono: 'storefront' },
  NOMINA: { nombre: 'Nómina electrónica', icono: 'badge' },
};
const TIPOS: Record<string, string> = { FACTURA: 'Factura', NOTA_CREDITO: 'Nota crédito', NOMINA: 'Nómina', AJUSTE_NOMINA: 'Ajuste de nómina' };
const TONO: Record<string, 'green' | 'amber' | 'red' | 'gray'> = { APROBADA: 'green', PENDIENTE: 'amber', ERROR: 'red', ANULADA: 'gray' };
const ESTADOS: Record<string, string> = { APROBADA: 'Aprobadas', PENDIENTE: 'Pendientes', ERROR: 'Con error', ANULADA: 'Anuladas' };
const urlDian = (cufe: string) => `https://catalogo-vpfe.dian.gov.co/document/searchqr?documentkey=${encodeURIComponent(cufe)}`;
const fechaHora = (f: string) => String(f).replace('T', ' ').slice(0, 16);

export const FacturasElectronicasPage = () => {
  const qc = useQueryClient();
  const m = useMensaje();
  const [desde, setDesde] = useState(inicioMes());
  const [hasta, setHasta] = useState(hoyCO());
  const [origen, setOrigen] = useState('');
  const [estado, setEstado] = useState('');
  const [tipo, setTipo] = useState('');
  const [texto, setTexto] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [page, setPage] = useState(1);
  const [ver, setVer] = useState<any | null>(null);
  const [exportando, setExportando] = useState(false);
  const [reenviandoId, setReenviandoId] = useState<string | null>(null);
  const [enviandoCorreoId, setEnviandoCorreoId] = useState<string | null>(null);
  const [avisoModal, setAvisoModal] = useState<{ tipo: 'ok' | 'err'; texto: string } | null>(null);
  useEffect(() => { const t = setTimeout(() => { setBusqueda(texto.trim()); setPage(1); }, 300); return () => clearTimeout(t); }, [texto]);

  const abrirModal = (doc: any) => {
    setAvisoModal(null);
    setVer(doc);
  };

  const reenviarCorreo = async (doc: any) => {
    const key = `${doc.origen}-${doc.tipo}-${doc.idorigen}`;
    setEnviandoCorreoId(key);
    setAvisoModal(null);
    try {
      const r: any = await cont.post(`/facturas-electronicas/${doc.origen}/${doc.idorigen}/reenviar-correo`, { tipo: doc.tipo });
      const textoOk = r?.mensaje || `Documento reenviado al correo ${doc.correo}`;
      m.ok(textoOk);
      setAvisoModal({ tipo: 'ok', texto: textoOk });
    } catch (e: any) {
      const textoErr = e?.response?.data?.message || e?.message || 'No se pudo reenviar el correo';
      m.err(e);
      setAvisoModal({ tipo: 'err', texto: textoErr });
    } finally {
      setEnviandoCorreoId(null);
    }
  };

  const refrescar = () => {
    qc.invalidateQueries({ queryKey: ['cont', 'fe'] });
  };

  const reenviarTiquete = async (idTiquete: number) => {
    setReenviandoId(`T-${idTiquete}`);
    try {
      const { data } = await httpClient.post(`/wompi/tiquetes/${idTiquete}/reenviar-dian`, {});
      const r = data?.data ?? data;
      if (r?.estado === 'APROBADA') {
        m.ok(r.mensaje || `Tiquete #${idTiquete} validado por la DIAN`);
        refrescar();
        setVer((prev: any) => (prev && prev.origen === 'TIQUETES' && prev.idorigen === idTiquete
          ? { ...prev, numero: r.numero ?? prev.numero, cufe: r.cufe ?? prev.cufe, urlpdf: r.urlpdf ?? prev.urlpdf, estado: 'APROBADA', estadonormal: 'APROBADA' }
          : prev));
      } else {
        m.err(new Error(r?.mensaje || 'Factus no pudo validar el tiquete en este momento'));
      }
    } catch (e) {
      m.err(e);
    } finally {
      setReenviandoId(null);
    }
  };

  const reenviarAlmacen = async (idVenta: number, esNotaCredito: boolean) => {
    setReenviandoId(`A-${idVenta}-${esNotaCredito ? 'NC' : 'F'}`);
    try {
      const ruta = esNotaCredito ? `/almacen/ventas/${idVenta}/nota-credito` : `/almacen/ventas/${idVenta}/facturar`;
      const { data } = await httpClient.patch(ruta, {});
      const v = data?.data ?? data;
      const estadoRes = esNotaCredito ? v?.estadonotacredito : v?.estadofactura;
      const errorRes = esNotaCredito ? v?.errornotacredito : v?.errorfactura;
      if (estadoRes === 'APROBADA') {
        m.ok(esNotaCredito ? `Nota crédito ${v?.numeronotacredito ?? ''} aprobada por la DIAN` : `Factura ${v?.numerofactura ?? ''} aprobada por la DIAN`);
        refrescar();
        setVer((prev: any) => (prev && prev.origen === 'ALMACEN' && prev.idorigen === idVenta
          ? { ...prev, numero: esNotaCredito ? v?.numeronotacredito : v?.numerofactura, cufe: esNotaCredito ? v?.cufenotacredito : v?.cufe, urlpdf: v?.urlfactura ?? prev.urlpdf, estado: 'APROBADA', estadonormal: 'APROBADA', mensaje: null }
          : prev));
      } else {
        m.err(new Error(errorRes || 'Factus no pudo validar el documento de almacén'));
        refrescar();
      }
    } catch (e) {
      m.err(e);
    } finally {
      setReenviandoId(null);
    }
  };

  const reenviarPendientes = async () => {
    setReenviandoId('LOTE');
    try {
      const { data } = await httpClient.post('/wompi/tiquetes/reenviar-pendientes-dian', { limite: 20 });
      const r = data?.data ?? data;
      if (r?.omitido) {
        m.ok(r.mensaje || 'Ya hay un reenvío en curso');
      } else if (r?.bloqueado) {
        m.err(new Error(
          r.aprobadas > 0
            ? `Se aprobaron ${r.aprobadas} factura(s), pero Factus bloqueó la cola: ${r.mensaje || 'factura pendiente en Factus (409)'}`
            : `Factus bloqueó el envío (409): ${r.mensaje || 'hay una factura pendiente en cola en el sandbox de Factus'}`
        ));
        if (r.aprobadas > 0) refrescar();
      } else if (r?.pendientes === 0) {
        m.ok('No hay tiquetes pendientes por enviar a la DIAN');
      } else if (r?.aprobadas > 0) {
        m.ok(`Se validaron ${r.aprobadas} de ${r.pendientes} tiquete(s) ante la DIAN`);
        refrescar();
      } else {
        m.err(new Error(r?.mensaje || 'No se pudieron validar los tiquetes pendientes'));
      }
    } catch (e) {
      m.err(e);
    } finally {
      setReenviandoId(null);
    }
  };

  const filtros = { desde, hasta, origen: origen || undefined, estado: estado || undefined, tipo: tipo || undefined, busqueda: busqueda || undefined };
  const resumen = useQuery({ queryKey: ['cont', 'fe', 'resumen', desde, hasta, tipo, busqueda], queryFn: () => cont.get<any>('/facturas-electronicas/resumen', filtros) });
  const q = useQuery({ queryKey: ['cont', 'fe', 'lista', filtros, page], queryFn: () => cont.get<any>('/facturas-electronicas', { ...filtros, page, limit: 30 }) });
  const r = resumen.data;
  const cambiar = (fn: () => void) => { fn(); setPage(1); };

  const excel = async () => {
    setExportando(true);
    try {
      const todo = await cont.get<any>('/facturas-electronicas', { ...filtros, page: 1, limit: 5000 });
      exportarExcel(`facturacion-electronica-${desde}-${hasta}`, [{
        nombre: 'Documentos', filas: todo.items.map((d: any) => ({
          Fecha: fechaHora(d.fecha), Módulo: ORIGENES[d.origen]?.nombre, Documento: TIPOS[d.tipo] ?? d.tipo, Número: d.numero ?? '', Estado: d.estado,
          Cliente: d.cliente ?? '', Identificación: d.documento ?? '', Valor: d.valor, Referencia: d.referencia, CUFE: d.cufe ?? '', Mensaje: d.mensaje ?? '',
        })),
      }]);
    } catch (e) { m.err(e); } finally { setExportando(false); }
  };

  return (
    <Layout>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, marginBottom: 14 }}>
        <Kpi label="Documentos del período" valor={r ? r.totales.documentos : '—'} />
        <Kpi label="Aprobadas" valor={r ? r.totales.aprobadas : '—'} tono="#15803d" />
        <Kpi label="Pendientes" valor={r ? r.totales.pendientes : '—'} tono="#b45309" />
        <Kpi label="Con error" valor={r ? r.totales.errores : '—'} tono="#b91c1c" />
        <Kpi label="Valor aprobado" valor={r ? money(r.totales.valorAprobado) : '—'} tono="#0D3B8E" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, marginBottom: 16 }}>
        {(r?.porOrigen ?? []).map((o: any) => (
          <button key={o.origen} type="button" onClick={() => cambiar(() => setOrigen(origen === o.origen ? '' : o.origen))}
            style={{ textAlign: 'left', background: 'white', borderRadius: 10, padding: '12px 14px', cursor: 'pointer', fontFamily: 'inherit',
              border: origen === o.origen ? '2px solid #0D3B8E' : '1px solid #e8edf2' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 13.5, color: '#0f172a' }}>
              <span className="material-symbols-outlined" style={{ fontSize: 20, color: '#0D3B8E' }}>{ORIGENES[o.origen].icono}</span>{o.nombre}
              <span style={{ marginLeft: 'auto', fontSize: 18 }}>{o.documentos}</span>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
              <Badge tone="green">{o.aprobadas} aprobadas</Badge>
              {o.pendientes > 0 && <Badge tone="amber">{o.pendientes} pendientes</Badge>}
              {o.errores > 0 && <Badge tone="red">{o.errores} con error</Badge>}
              {o.anuladas > 0 && <Badge tone="gray">{o.anuladas} anuladas</Badge>}
            </div>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 6 }}>Aprobado: {money(o.valorAprobado)}</div>
          </button>
        ))}
      </div>

      <Card>
        <CardHeader icon="receipt" title="Documentos electrónicos generados">
          <FiltroFechas desde={desde} hasta={hasta} onDesde={(v) => cambiar(() => setDesde(v))} onHasta={(v) => cambiar(() => setHasta(v))} />
          <select value={origen} onChange={(e) => cambiar(() => setOrigen(e.target.value))} style={{ ...inputStyle, width: 'auto', padding: '7px 10px' }} aria-label="Módulo">
            <option value="">Todos los módulos</option>{Object.entries(ORIGENES).map(([k, v]) => <option key={k} value={k}>{v.nombre}</option>)}
          </select>
          <select value={estado} onChange={(e) => cambiar(() => setEstado(e.target.value))} style={{ ...inputStyle, width: 'auto', padding: '7px 10px' }} aria-label="Estado">
            <option value="">Todos los estados</option>{Object.entries(ESTADOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select value={tipo} onChange={(e) => cambiar(() => setTipo(e.target.value))} style={{ ...inputStyle, width: 'auto', padding: '7px 10px' }} aria-label="Documento">
            <option value="">Todos los documentos</option>{Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Número, CUFE, cliente o cédula" style={{ ...inputStyle, width: 220, padding: '7px 10px' }} />
          {(r?.porOrigen?.find((o: any) => o.origen === 'TIQUETES')?.pendientes ?? 0) > 0 && (
            <Btn variant="secondary" icon="send" disabled={reenviandoId !== null} onClick={reenviarPendientes}>
              {reenviandoId === 'LOTE' ? 'Enviando a DIAN…' : 'Reenviar pendientes a DIAN'}
            </Btn>
          )}
          <Btn variant="secondary" icon="download" disabled={exportando || !q.data?.items?.length} onClick={excel}>{exportando ? 'Exportando…' : 'Excel'}</Btn>
        </CardHeader>
        <Tabla cargando={q.isLoading} filas={q.data?.items ?? []} clave={(d: any) => `${d.origen}-${d.tipo}-${d.idorigen}`} onFila={abrirModal} vacio="No hay documentos electrónicos con esos filtros" columnas={[
          { label: 'Fecha', render: (d: any) => <span style={{ fontSize: 12.5 }}>{fechaHora(d.fecha)}</span> },
          { label: 'Módulo', render: (d: any) => <><span className="material-symbols-outlined" style={{ fontSize: 16, verticalAlign: 'middle', color: '#64748b' }}>{ORIGENES[d.origen]?.icono}</span> {ORIGENES[d.origen]?.nombre}</> },
          { label: 'Documento', render: (d: any) => <><b>{d.numero ?? 'Sin número'}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>{TIPOS[d.tipo] ?? d.tipo} · {d.referencia}</div></> },
          { label: 'Cliente / empleado', render: (d: any) => <>{d.cliente ?? '—'}<div style={{ fontSize: 11.5, color: '#64748b' }}>{d.documento ?? ''}</div></> },
          { label: 'Valor', align: 'right', render: (d: any) => <Valor v={d.valor} /> },
          { label: 'Estado', render: (d: any) => <><Badge tone={TONO[d.estadonormal]}>{d.estado}</Badge>{d.cufe && <div style={{ fontSize: 10.5, color: '#15803d', marginTop: 2 }}>con CUFE</div>}</> },
          { label: '', render: (d: any) => (
            <div style={{ display: 'flex', gap: 2 }} onClick={(e) => e.stopPropagation()}>
              {d.origen === 'TIQUETES' && !d.cufe && (
                <Btn small variant="ghost" icon="send" title="Reenviar a la DIAN" disabled={reenviandoId !== null} onClick={() => reenviarTiquete(d.idorigen)} />
              )}
              {d.origen === 'ALMACEN' && d.estadonormal !== 'APROBADA' && (
                <Btn small variant="ghost" icon="send" title="Reenviar documento de almacén a la DIAN" disabled={reenviandoId !== null} onClick={() => reenviarAlmacen(d.idorigen, d.tipo === 'NOTA_CREDITO')} />
              )}
              {d.correo && (
                <Btn small variant="ghost" icon="mail" title={`Reenviar al correo (${d.correo})`} disabled={enviandoCorreoId !== null} onClick={() => reenviarCorreo(d)} />
              )}
              {d.urlpdf && <Btn small variant="ghost" icon="picture_as_pdf" title="Ver PDF" onClick={() => window.open(d.urlpdf, '_blank', 'noopener')} />}
              {d.cufe && <Btn small variant="ghost" icon="verified" title="Verificar en la DIAN" onClick={() => window.open(urlDian(d.cufe), '_blank', 'noopener')} />}
            </div>
          ) },
        ]} />
        {q.data && <Paginador pagina={page} totalPaginas={q.data.paginacion.totalPaginas} total={q.data.paginacion.total} onCambio={setPage} />}
      </Card>

      {ver && (
        <Modal titulo={`${TIPOS[ver.tipo] ?? ver.tipo} ${ver.numero ?? ''}`} onClose={() => { setVer(null); setAvisoModal(null); }} ancho={720}>
          {avisoModal && <div style={{ marginBottom: 12 }}><Alerta msg={avisoModal} onClose={() => setAvisoModal(null)} /></div>}
          <Grid cols={2}>
            <Dato k="Módulo" v={ORIGENES[ver.origen]?.nombre} />
            <Dato k="Referencia" v={ver.referencia} />
            <Dato k="Fecha" v={fechaHora(ver.fecha)} />
            <Dato k="Estado" v={<Badge tone={TONO[ver.estadonormal]}>{ver.estado}</Badge>} />
            <Dato k="Cliente / empleado" v={ver.cliente} />
            <Dato k="Identificación" v={ver.documento} />
            <Dato k="Correo registrado" v={ver.correo ?? <span style={{ color: '#94a3b8' }}>Sin correo registrado</span>} />
            <Dato k="Valor" v={money(ver.valor)} />
            <Dato k="Número" v={ver.numero ?? 'Sin número (no aprobado)'} />
          </Grid>
          <Dato k={ver.origen === 'NOMINA' ? 'CUNE' : 'CUFE'} v={<span style={{ fontFamily: 'monospace', fontSize: 11.5, wordBreak: 'break-all' }}>{ver.cufe ?? '—'}</span>} />
          {ver.mensaje && <div style={{ marginTop: 10 }}><Alerta msg={{ tipo: 'err', texto: ver.mensaje }} /></div>}
          <div style={{ display: 'flex', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
            {ver.origen === 'TIQUETES' && !ver.cufe && (
              <Btn variant="secondary" icon="send" disabled={reenviandoId !== null} onClick={() => reenviarTiquete(ver.idorigen)}>
                {reenviandoId === `T-${ver.idorigen}` ? 'Enviando a DIAN…' : 'Reenviar a DIAN'}
              </Btn>
            )}
            {ver.origen === 'ALMACEN' && ver.estadonormal !== 'APROBADA' && (
              <Btn variant="secondary" icon="send" disabled={reenviandoId !== null} onClick={() => reenviarAlmacen(ver.idorigen, ver.tipo === 'NOTA_CREDITO')}>
                {reenviandoId?.startsWith(`A-${ver.idorigen}-`) ? 'Enviando a DIAN…' : 'Reenviar a DIAN'}
              </Btn>
            )}
            <Btn
              variant="secondary"
              icon="mail"
              disabled={!ver.correo || enviandoCorreoId !== null}
              title={ver.correo ? `Reenviar factura a ${ver.correo}` : 'Este documento no tiene un correo registrado'}
              onClick={() => reenviarCorreo(ver)}
            >
              {enviandoCorreoId === `${ver.origen}-${ver.tipo}-${ver.idorigen}` ? 'Enviando correo…' : 'Reenviar al correo'}
            </Btn>
            {ver.cufe && <Btn variant="secondary" icon="verified" onClick={() => window.open(urlDian(ver.cufe), '_blank', 'noopener')}>Verificar en la DIAN</Btn>}
            {ver.urlpdf && <Btn icon="picture_as_pdf" onClick={() => window.open(ver.urlpdf, '_blank', 'noopener')}>Ver PDF</Btn>}
          </div>
        </Modal>
      )}
    </Layout>
  );
};

function Dato({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div style={{ marginBottom: 8 }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{k}</div>
      <div style={{ fontSize: 13.5 }}>{v ?? '—'}</div>
    </div>
  );
}
