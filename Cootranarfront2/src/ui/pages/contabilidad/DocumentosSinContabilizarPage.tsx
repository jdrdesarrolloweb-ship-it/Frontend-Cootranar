import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Layout } from '../../components/layout/Layout';
import { cont } from '../../../infrastructure/services/contabilidadApi';
import { Alerta, Badge, Btn, Card, CardHeader, Paginador, Tabla, fecha, useMensaje, usePermisosContables } from './contUi';

/**
 * Documentos sin contabilizar: hechos de los módulos (ventas, compras, nómina, caja…) que el motor
 * contable aún no convirtió en comprobante, con el error que lo impidió y la opción de reintentar.
 * Mientras haya alguno en el mes, el asistente de cierre no deja cerrarlo.
 */
export const DocumentosSinContabilizarPage = () => {
  const qc = useQueryClient();
  const m = useMensaje();
  const { puedeContabilizar } = usePermisosContables();
  const [estado, setEstado] = useState('ERROR,PENDIENTE');
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ['cont', 'sin-contabilizar', estado, page],
    queryFn: () => cont.get<any>('/integraciones/eventos', { estado, page, limit: 50 }),
  });
  const reintentar = useMutation({
    mutationFn: (ids: number[] | null) => cont.post('/integraciones/procesar', ids ? { ids, incluirErrores: true } : { incluirErrores: true }),
    onSuccess: (r: any) => {
      m.ok(`Contabilizados: ${r.procesados} · omitidos: ${r.omitidos} · con error: ${r.errores}`);
      qc.invalidateQueries({ queryKey: ['cont'] });
    },
    onError: (e) => m.err(e),
  });
  const filas = q.data?.items ?? [];
  const pag = q.data?.paginacion;

  return (
    <Layout>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Card>
        <CardHeader icon="pending_actions" title={`Documentos sin contabilizar${pag ? ` (${pag.total})` : ''}`}>
          <select value={estado} onChange={(e) => { setEstado(e.target.value); setPage(1); }} aria-label="Estado"
            style={{ padding: '7px 10px', borderRadius: 7, border: '1px solid #cbd5e1', fontFamily: 'inherit' }}>
            <option value="ERROR,PENDIENTE">Con error y pendientes</option>
            <option value="ERROR">Solo con error</option>
            <option value="PENDIENTE">Solo pendientes</option>
          </select>
          {puedeContabilizar && (
            <Btn icon="replay" disabled={reintentar.isPending || !filas.length} onClick={() => reintentar.mutate(null)}>
              {reintentar.isPending ? 'Procesando…' : 'Reintentar todos'}
            </Btn>
          )}
        </CardHeader>
        <p style={{ margin: '0 0 12px', fontSize: 13, color: '#475569' }}>
          Cada fila es una operación de otro módulo que todavía no tiene comprobante contable. Corrija la causa indicada
          (por ejemplo, una cuenta sin parametrizar o un tercero sin documento) y reintente.
        </p>
        <Tabla cargando={q.isLoading} filas={filas} clave={(e: any) => e.idevento} vacio="No hay documentos pendientes: todo está contabilizado" columnas={[
          { label: 'Fecha', render: (e: any) => fecha(e.fecha, false) },
          { label: 'Origen', render: (e: any) => <b>{e.origen}</b> },
          { label: 'Operación', render: (e: any) => `${String(e.tipoevento).replace(/_/g, ' ').toLowerCase()} #${e.idorigen}` },
          { label: 'Estado', render: (e: any) => <Badge tone={e.estado === 'ERROR' ? 'red' : 'amber'}>{e.estado === 'ERROR' ? 'Con error' : 'Pendiente'}</Badge> },
          { label: 'Causa', render: (e: any) => <span style={{ fontSize: 12.5, color: e.error ? '#b91c1c' : '#64748b' }}>{e.error || 'En cola para contabilizar'}</span> },
          { label: 'Intentos', align: 'right', render: (e: any) => e.intentos ?? 0 },
          { label: '', align: 'right', render: (e: any) => (puedeContabilizar
            ? <Btn small variant="secondary" icon="replay" disabled={reintentar.isPending} onClick={() => reintentar.mutate([e.idevento])}>Reintentar</Btn>
            : null) },
        ]} />
        {pag && pag.totalPaginas > 1 && <Paginador pagina={page} totalPaginas={pag.totalPaginas} total={pag.total} onCambio={setPage} />}
      </Card>
    </Layout>
  );
};
