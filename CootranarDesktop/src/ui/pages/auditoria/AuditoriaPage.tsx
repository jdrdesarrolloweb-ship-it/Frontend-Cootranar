import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Layout } from '../../components/layout/Layout';
import { auditoriaApi, type Actividad, type PeriodoActividad } from '../../../infrastructure/services/auditoriaApi';
import { Alerta, Badge, Btn, Card, Encabezado, Input, Modal, Paginador, Tabla, errorMsg, fhs, valorTexto } from './audUi';

const PERIODOS: { id: PeriodoActividad; label: string }[] = [
  { id: 'hoy', label: 'Hoy' }, { id: '7', label: 'Últimos 7 días' }, { id: '30', label: 'Últimos 30 días' },
];
const TONO_ACCION: Record<string, 'green' | 'blue' | 'red' | 'amber' | 'gray'> = {
  'creó': 'green', 'actualizó': 'blue', 'activó': 'green', 'desactivó': 'amber', 'anuló': 'red', 'eliminó': 'red', 'vació': 'red',
};

/** Qué cambió en una acción: valor anterior y nuevo de cada campo. */
function DetalleModal({ a, onClose }: { a: Actividad; onClose: () => void }) {
  const q = useQuery({ queryKey: ['auditoria', 'cambio', a.idcambio], queryFn: () => auditoriaApi.cambio(a.idcambio) });
  const c = q.data;
  const op = a.operacion;
  return (
    <Modal titulo={`${a.usuario} ${a.accion} ${a.registro}`} onClose={onClose} ancho={760}>
      <div style={{ fontSize: 13, color: '#475569', marginBottom: 12 }}>
        {fhs(a.fecha)}{a.detalle && <> · <b>{a.detalle}</b></>}{c?.ip && <> · IP {c.ip}</>}
      </div>
      {q.isLoading && <div style={{ color: '#94a3b8' }}>Cargando…</div>}
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      {c && (
        <div style={{ overflowX: 'auto', border: '1px solid #e8edf2', borderRadius: 8 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: '#f8fafc', color: '#64748b', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', textAlign: 'left' }}>
                <th style={{ padding: '8px 10px' }}>Campo</th>
                {op !== 'INSERT' && <th style={{ padding: '8px 10px' }}>{op === 'DELETE' ? 'Valor que tenía' : 'Antes'}</th>}
                {op !== 'DELETE' && <th style={{ padding: '8px 10px' }}>{op === 'INSERT' ? 'Valor' : 'Después'}</th>}
              </tr>
            </thead>
            <tbody>
              {c.diferencias.map((d) => (
                <tr key={d.campo} style={{ borderTop: '1px solid #f1f5f9', verticalAlign: 'top' }}>
                  <td style={{ padding: '7px 10px', fontWeight: 600, color: '#334155' }}>{d.campo}</td>
                  {op !== 'INSERT' && <td style={{ padding: '7px 10px', wordBreak: 'break-word', background: op === 'UPDATE' ? '#fef2f2' : undefined }}>{d.oculto ? 'Valor protegido' : valorTexto(d.antes)}</td>}
                  {op !== 'DELETE' && <td style={{ padding: '7px 10px', wordBreak: 'break-word', background: op === 'UPDATE' ? '#f0fdf4' : undefined }}>{d.oculto ? 'Valor protegido' : valorTexto(d.despues)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}

/**
 * Auditoría: una tabla con lo que hace cada usuario en el sistema
 * ("Juan Pérez creó el viaje V-0012", "María actualizó el documento SOAT del vehículo ABC123").
 */
export function AuditoriaPage() {
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  const [periodo, setPeriodo] = useState<PeriodoActividad>('7');
  const [pagina, setPagina] = useState(1);
  const [detalle, setDetalle] = useState<Actividad | null>(null);
  useEffect(() => {
    const t = setTimeout(() => { setQ(texto.trim()); setPagina(1); }, 350);
    return () => clearTimeout(t);
  }, [texto]);
  const r = useQuery({
    queryKey: ['auditoria', 'actividad', q, periodo, pagina],
    queryFn: () => auditoriaApi.actividad({ q, periodo, pagina }),
    placeholderData: (p) => p,
  });

  return (
    <Layout>
      <Encabezado icono="policy" titulo="Auditoría" subtitulo="Quién creó, modificó o eliminó información en el sistema" />
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
        <div style={{ flex: '1 1 320px', maxWidth: 480 }}>
          <Input value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Buscar"
            placeholder="Buscar por usuario, tipo de registro o dato (ej. Juan, viaje, ABC123)" />
        </div>
        {PERIODOS.map((p) => (
          <Btn key={p.id} small variant={periodo === p.id ? 'primary' : 'secondary'} onClick={() => { setPeriodo(p.id); setPagina(1); }}>{p.label}</Btn>
        ))}
      </div>
      {r.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(r.error) }} />}
      <Card>
        <Tabla<Actividad>
          cargando={r.isLoading}
          filas={r.data?.items ?? []}
          clave={(a) => a.idcambio}
          onFila={setDetalle}
          vacio={q ? 'No hay actividad que coincida con la búsqueda' : 'No hay actividad en este período'}
          columnas={[
            { label: 'Fecha', width: 150, render: (a) => <span style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', color: '#475569' }}>{fhs(a.fecha).slice(0, 16)}</span> },
            {
              label: 'Usuario', width: 200, render: (a) => (
                <div><div style={{ fontWeight: 700, color: '#0f172a' }}>{a.usuario}</div>
                  {a.rol && <div style={{ fontSize: 11.5, color: '#94a3b8' }}>{a.rol.replace(/_/g, ' ').toLowerCase()}</div>}</div>
              ),
            },
            {
              label: 'Acción', render: (a) => (
                <div>
                  <Badge tone={TONO_ACCION[a.accion] ?? 'gray'}>{a.accion}</Badge>{' '}
                  <span>{a.registro}</span>{a.detalle && <> <b style={{ color: '#0f172a' }}>{a.detalle}</b></>}
                  {a.campos.length > 0 && <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 3 }}>Cambió: {a.campos.join(', ')}</div>}
                </div>
              ),
            },
            { label: 'Módulo', width: 130, render: (a) => <span style={{ fontSize: 12, color: '#64748b' }}>{a.modulo}</span> },
          ]}
        />
        {r.data && <Paginador pagina={r.data.pagina} totalPaginas={r.data.paginas} total={r.data.total} onCambio={setPagina} />}
      </Card>
      {detalle && <DetalleModal a={detalle} onClose={() => setDetalle(null)} />}
    </Layout>
  );
}
