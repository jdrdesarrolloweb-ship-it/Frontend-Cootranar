import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { cont } from '../../../infrastructure/services/contabilidadApi';
import { Alerta, Badge, Btn, Field, MESES, Modal, Tabla, errorMsg, fecha, inputStyle } from './contUi';

/**
 * Asistente de cierre mensual: muestra qué falta antes de cerrar el mes y a qué pantalla ir.
 * Si hay pendientes que bloquean, solo el administrador puede forzar el cierre con un motivo.
 */

interface ItemCierre {
  clave: string; titulo: string; bloquea: boolean; ruta: string; ayuda?: string;
  cantidad: number; ok: boolean; noDisponible?: boolean;
  detalle: { id: number | string; texto: string; motivo?: string }[];
}
export const nombrePeriodo = (p: { anio: number; mes: number }) => `${MESES[p.mes - 1]} ${p.anio}`;

export function AsistenteCierre({ periodo, esAdmin, onClose, onCerrado }: {
  periodo: { idperiodo: number; anio: number; mes: number }; esAdmin: boolean; onClose: () => void; onCerrado: (r: any) => void;
}) {
  const [abierto, setAbierto] = useState<string | null>(null);
  const [motivo, setMotivo] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ['cont', 'cierre', 'checklist', periodo.idperiodo],
    queryFn: () => cont.get<{ items: ItemCierre[]; bloqueantes: string[]; puedeCerrar: boolean }>(`/periodos/${periodo.idperiodo}/checklist`),
  });
  const cerrar = useMutation({
    mutationFn: (forzar: boolean) => cont.patch(`/periodos/${periodo.idperiodo}/cerrar`, forzar ? { forzar: true, motivo: motivo.trim() } : {}),
    onSuccess: onCerrado,
    onError: (e) => { setErr(errorMsg(e)); q.refetch(); },
  });
  const d = q.data;
  const nombre = nombrePeriodo(periodo);

  return (
    <Modal titulo={`Cierre de ${nombre}`} onClose={onClose} ancho={820}>
      <p style={{ margin: '0 0 12px', fontSize: 13, color: '#475569' }}>
        Antes de cerrar, el mes debe estar completo. Los puntos en rojo impiden el cierre; resuélvalos en la pantalla indicada y vuelva a revisar.
      </p>
      {err && <Alerta msg={{ tipo: 'err', texto: err }} onClose={() => setErr(null)} />}
      <Tabla cargando={q.isLoading} filas={d?.items ?? []} clave={(i) => i.clave} columnas={[
        { label: '', width: 34, render: (i) => (
          <span className="material-symbols-outlined" style={{ fontSize: 20, color: i.ok ? '#15803d' : i.bloquea ? '#b91c1c' : '#b45309' }}>
            {i.ok ? 'check_circle' : i.bloquea ? 'cancel' : 'error'}
          </span>
        ) },
        { label: 'Revisión', render: (i) => (
          <div>
            <b>{i.titulo}</b>{!i.bloquea && <span style={{ color: '#64748b', fontSize: 12 }}> · no bloquea</span>}
            {i.noDisponible && <div style={{ fontSize: 12, color: '#b45309' }}>Falta aplicar la migración de cierre: este punto no se verifica todavía.</div>}
            {abierto === i.clave && i.detalle.length > 0 && (
              <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 12.5, color: '#334155' }}>
                {i.detalle.map((x) => <li key={String(x.id)}>{x.texto}{x.motivo ? <span style={{ color: '#64748b' }}> — {x.motivo}</span> : null}</li>)}
                {i.cantidad > i.detalle.length && <li style={{ color: '#64748b' }}>… y {i.cantidad - i.detalle.length} más</li>}
              </ul>
            )}
          </div>
        ) },
        { label: 'Pendientes', align: 'right', render: (i) => (i.ok ? '—' : <Badge tone={i.bloquea ? 'red' : 'amber'}>{i.cantidad}</Badge>) },
        { label: '', align: 'right', render: (i) => (i.ok ? null : (
          <span style={{ display: 'inline-flex', gap: 6 }}>
            {i.detalle.length > 0 && <Btn small variant="ghost" icon={abierto === i.clave ? 'expand_less' : 'expand_more'} onClick={() => setAbierto(abierto === i.clave ? null : i.clave)}>Ver</Btn>}
            <Link to={i.ruta} style={{ fontSize: 12.5, fontWeight: 700, color: '#0D3B8E', alignSelf: 'center' }}>Resolver</Link>
          </span>
        )) },
      ]} />

      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 14, flexWrap: 'wrap' }}>
        <Btn variant="ghost" icon="refresh" disabled={q.isFetching} onClick={() => q.refetch()}>Volver a revisar</Btn>
        {d?.puedeCerrar && (
          <Btn icon="lock" disabled={cerrar.isPending} onClick={() => cerrar.mutate(false)}>Cerrar {nombre}</Btn>
        )}
      </div>

      {d && !d.puedeCerrar && (
        <div style={{ marginTop: 14, padding: 12, borderRadius: 10, background: '#fff7ed', border: '1px solid #fed7aa' }}>
          {esAdmin ? (
            <>
              <Field label="Cierre forzado: motivo (queda en la bitácora y se avisa al revisor fiscal)" required>
                <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={2} maxLength={1000} style={{ ...inputStyle, resize: 'vertical' }}
                  placeholder="Ej.: cierre para el reporte a Supertransporte; los borradores se corrigen en el mes siguiente" />
              </Field>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                <Btn variant="danger" icon="lock" disabled={!motivo.trim() || cerrar.isPending}
                  onClick={() => { if (window.confirm(`¿Cerrar ${nombre} con ${d.bloqueantes.length} punto(s) pendiente(s)?`)) cerrar.mutate(true); }}>
                  Cerrar con pendientes
                </Btn>
              </div>
            </>
          ) : (
            <span style={{ fontSize: 13, color: '#9a3412' }}>Resuelva los puntos en rojo para cerrar. Si el cierre no puede esperar, el administrador puede forzarlo con un motivo.</span>
          )}
        </div>
      )}
    </Modal>
  );
}

const ACCIONES: Record<string, { texto: string; tono: 'green' | 'amber' | 'blue' | 'gray' }> = {
  CIERRE: { texto: 'Cierre', tono: 'green' }, CIERRE_FORZADO: { texto: 'Cierre forzado', tono: 'amber' },
  REAPERTURA: { texto: 'Reapertura', tono: 'amber' }, VISTO_BUENO: { texto: 'Visto bueno del revisor', tono: 'blue' },
};

export function BitacoraPeriodo({ periodo, onClose }: { periodo: { idperiodo: number; anio: number; mes: number }; onClose: () => void }) {
  const q = useQuery({ queryKey: ['cont', 'cierre', 'bitacora', periodo.idperiodo], queryFn: () => cont.get<any[]>(`/periodos/${periodo.idperiodo}/bitacora`) });
  return (
    <Modal titulo={`Bitácora de ${nombrePeriodo(periodo)}`} onClose={onClose} ancho={760}>
      <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(b: any) => b.idbitacora} vacio="Sin cierres ni reaperturas registrados" columnas={[
        { label: 'Fecha', render: (b: any) => fecha(b.fecha) },
        { label: 'Acción', render: (b: any) => <Badge tone={ACCIONES[b.accion]?.tono ?? 'gray'}>{ACCIONES[b.accion]?.texto ?? b.accion}</Badge> },
        { label: 'Usuario', render: (b: any) => b.usuario ?? '—' },
        { label: 'Motivo / pendientes', render: (b: any) => (
          <div style={{ fontSize: 12.5 }}>
            {b.motivo ?? '—'}
            {Array.isArray(b.pendientes) && b.pendientes.length > 0 && (
              <div style={{ color: '#64748b' }}>{b.pendientes.map((p: any) => `${p.titulo} (${p.cantidad})`).join(' · ')}</div>
            )}
          </div>
        ) },
      ]} />
    </Modal>
  );
}
