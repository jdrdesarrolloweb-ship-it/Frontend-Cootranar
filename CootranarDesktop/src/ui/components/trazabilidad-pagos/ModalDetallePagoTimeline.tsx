import React, { useState } from 'react';
import type { DetallePagoTrazabilidadDTO } from '../../../application/dto/TrazabilidadPagosDTO';
import { trazabilidadPagosApi } from '../../../infrastructure/services/trazabilidadPagosApi';

interface Props {
  detalle: DetallePagoTrazabilidadDTO | null;
  cargando: boolean;
  onCerrar: () => void;
  onActualizado: () => Promise<void> | void;
}

const COLOR_FUENTE: Record<string, string> = {
  API: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
  WEBHOOK: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300',
  SCHEDULER: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  ADMIN: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  FRONTEND: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

function formatearFecha(iso?: string | null) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('es-CO', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatearCOP(valor: number) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(valor || 0);
}

export const ModalDetallePagoTimeline: React.FC<Props> = ({
  detalle,
  cargando,
  onCerrar,
  onActualizado,
}) => {
  const [tab, setTab] = useState<'timeline' | 'webhooks'>('timeline');
  const [payloadAbierto, setPayloadAbierto] = useState<Record<string, boolean>>({});
  const [sincronizando, setSincronizando] = useState(false);
  const [reenviando, setReenviando] = useState(false);
  const [mensajeAccion, setMensajeAccion] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);

  const togglePayload = (key: string) => {
    setPayloadAbierto((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSincronizar = async () => {
    if (!detalle) return;
    setSincronizando(true);
    setMensajeAccion(null);
    try {
      const r = await trazabilidadPagosApi.sincronizarConWompi(detalle.pago.id_pago_wompi);
      setMensajeAccion({
        tipo: 'ok',
        texto: `Sincronización completada (${r.duracionMs} ms): estado ${r.estadoAnterior} → ${r.estadoActual}${r.wompiStatus ? ` (Wompi: ${r.wompiStatus})` : ''}.`,
      });
      await onActualizado();
    } catch (err: any) {
      setMensajeAccion({
        tipo: 'error',
        texto: err?.response?.data?.message || err?.message || 'Error al sincronizar con Wompi.',
      });
    } finally {
      setSincronizando(false);
    }
  };

  const handleReenviarWebhook = async () => {
    if (!detalle) return;
    setReenviando(true);
    setMensajeAccion(null);
    try {
      const r = await trazabilidadPagosApi.reenviarWebhookOrigen(detalle.pago.id_pago_wompi);
      setMensajeAccion({
        tipo: r.notificado ? 'ok' : 'error',
        texto: r.notificado
          ? `Webhook reenviado al origen (HTTP ${r.httpStatus}, ${r.duracionMs} ms).`
          : r.motivo || r.error || 'No se pudo notificar al sistema origen.',
      });
      await onActualizado();
    } catch (err: any) {
      setMensajeAccion({
        tipo: 'error',
        texto: err?.response?.data?.message || err?.message || 'Error reenviando webhook.',
      });
    } finally {
      setReenviando(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
      onClick={onCerrar}
    >
      <div
        style={{ width: '100%', maxWidth: '900px' }}
        className="w-full max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <span className="material-symbols-outlined text-[#0D3B8E] dark:text-blue-400">timeline</span>
              Trazabilidad de Transacción
            </h2>
            {detalle && (
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                {detalle.pago.referencia}
                {detalle.pago.wompi_transaction_id ? ` · Wompi ID: ${detalle.pago.wompi_transaction_id}` : ''}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onCerrar}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {cargando || !detalle ? (
            <div className="py-16 text-center text-slate-500 dark:text-slate-400 text-sm">
              Cargando línea de tiempo y auditoría de eventos...
            </div>
          ) : (
            <>
              {/* Resumen del pago + acciones */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-800/60 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Monto / Estado</span>
                  <p className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                    {formatearCOP(detalle.pago.monto)}
                  </p>
                  {detalle.pago.total_tarifa_wompi != null && detalle.pago.total_tarifa_wompi > 0 && (
                    <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold mt-0.5">
                      Wompi: -{formatearCOP(detalle.pago.total_tarifa_wompi)} (Neto: {formatearCOP(detalle.pago.monto_neto ?? 0)})
                    </p>
                  )}
                  <span className="inline-block mt-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300">
                    {detalle.pago.estado}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Cliente</span>
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {detalle.pago.nombre_cliente || 'Sin nombre'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Doc: {detalle.pago.documento_cliente || '—'}
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">{detalle.pago.correo_cliente || ''}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Método / Tarjeta (PCI)</span>
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {detalle.pago.metodo_pago_wompi || 'Sin definir'}
                  </p>
                  {detalle.pago.card_last4 && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      {detalle.pago.card_brand || 'CARD'} •••• {detalle.pago.card_last4}
                      {detalle.pago.cuotas ? ` (${detalle.pago.cuotas}x)` : ''}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-400">{detalle.pago.origen_nombre}</p>
                </div>
                <div className="flex flex-col justify-center gap-2">
                  <button
                    type="button"
                    disabled={sincronizando}
                    onClick={handleSincronizar}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0D3B8E] hover:bg-blue-900 text-white text-xs font-bold disabled:opacity-60 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-sm">sync</span>
                    {sincronizando ? 'Sincronizando...' : 'Sincronizar con Wompi'}
                  </button>
                  <button
                    type="button"
                    disabled={reenviando}
                    onClick={handleReenviarWebhook}
                    className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold disabled:opacity-60 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-sm">send</span>
                    {reenviando ? 'Enviando...' : 'Reenviar webhook origen'}
                  </button>
                </div>
              </div>

              {mensajeAccion && (
                <div
                  className={`px-4 py-2.5 rounded-xl text-xs font-semibold border ${
                    mensajeAccion.tipo === 'ok'
                      ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                      : 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
                  }`}
                >
                  {mensajeAccion.texto}
                </div>
              )}

              {/* Tabs */}
              <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setTab('timeline')}
                  className={`px-4 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                    tab === 'timeline'
                      ? 'border-[#0D3B8E] text-[#0D3B8E] dark:border-blue-400 dark:text-blue-400'
                      : 'border-transparent text-slate-500 hover:text-slate-700'
                  }`}
                >
                  Línea de Tiempo ({detalle.eventos.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTab('webhooks')}
                  className={`px-4 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                    tab === 'webhooks'
                      ? 'border-[#0D3B8E] text-[#0D3B8E] dark:border-blue-400 dark:text-blue-400'
                      : 'border-transparent text-slate-500 hover:text-slate-700'
                  }`}
                >
                  Webhooks & Idempotencia ({detalle.webhooks.length})
                </button>
              </div>

              {/* Contenido Tab Timeline */}
              {tab === 'timeline' && (
                <div className="space-y-3">
                  {detalle.eventos.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                      No hay eventos registrados aún para este pago (pago histórico anterior a la activación de trazabilidad).
                      Usa «Sincronizar con Wompi» para consultar y registrar su estado actual.
                    </p>
                  ) : (
                    <ol className="relative border-l-2 border-slate-200 dark:border-slate-700 ml-3 space-y-4">
                      {detalle.eventos.map((ev) => {
                        const key = `ev-${ev.id_evento}`;
                        const abierto = !!payloadAbierto[key];
                        return (
                          <li key={ev.id_evento} className="ml-5">
                            <span className="absolute -left-[9px] flex h-4 w-4 items-center justify-center rounded-full bg-[#0D3B8E] dark:bg-blue-500 ring-4 ring-white dark:ring-slate-900" />
                            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                                    {ev.tipo_evento}
                                  </span>
                                  <span
                                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                      COLOR_FUENTE[ev.fuente] || COLOR_FUENTE.FRONTEND
                                    }`}
                                  >
                                    {ev.fuente}
                                  </span>
                                  {(ev.estado_anterior || ev.estado_nuevo) && (
                                    <span className="text-[11px] font-mono text-slate-600 dark:text-slate-300">
                                      {ev.estado_anterior || '—'} → {ev.estado_nuevo || '—'}
                                    </span>
                                  )}
                                  {ev.http_status && (
                                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                                      HTTP {ev.http_status}
                                    </span>
                                  )}
                                  {ev.duracion_ms != null && (
                                    <span className="text-[10px] font-mono text-slate-400">
                                      {ev.duracion_ms} ms
                                    </span>
                                  )}
                                </div>
                                <span className="text-[11px] text-slate-400 font-mono">
                                  {formatearFecha(ev.creado_en)}
                                </span>
                              </div>

                              {ev.notas && (
                                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5">{ev.notas}</p>
                              )}

                              <div className="flex items-center justify-between mt-2">
                                <span className="text-[11px] text-slate-400">
                                  Actor: <strong className="text-slate-600 dark:text-slate-300">{ev.actor || 'SYSTEM'}</strong>
                                </span>
                                {ev.payload_json && (
                                  <button
                                    type="button"
                                    onClick={() => togglePayload(key)}
                                    className="text-[11px] font-semibold text-[#0D3B8E] dark:text-blue-400 hover:underline cursor-pointer"
                                  >
                                    {abierto ? 'Ocultar JSON' : 'Ver payload JSON (PCI sanitizado)'}
                                  </button>
                                )}
                              </div>

                              {abierto && ev.payload_json && (
                                <pre className="mt-2 p-3 rounded-lg bg-slate-950 text-emerald-300 text-[11px] overflow-x-auto max-h-60 font-mono">
                                  {JSON.stringify(ev.payload_json, null, 2)}
                                </pre>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </div>
              )}

              {/* Contenido Tab Webhooks */}
              {tab === 'webhooks' && (
                <div className="space-y-3">
                  {detalle.webhooks.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                      No hay entregas de webhooks registradas para esta transacción.
                    </p>
                  ) : (
                    detalle.webhooks.map((wh) => {
                      const key = `wh-${wh.id_entrega}`;
                      const abierto = !!payloadAbierto[key];
                      return (
                        <div
                          key={wh.id_entrega}
                          className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 space-y-1.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                                {wh.direccion === 'INBOUND_WOMPI' ? 'Entrante (Wompi)' : 'Saliente (Origen)'}
                              </span>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                                {wh.estado}
                              </span>
                              {wh.firma_valida !== null && (
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                    wh.firma_valida
                                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                                      : 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300'
                                  }`}
                                >
                                  {wh.firma_valida ? 'Firma válida' : 'Firma inválida'}
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-slate-400 font-mono">
                              {formatearFecha(wh.creado_en)}
                            </span>
                          </div>
                          {wh.checksum && (
                            <p className="text-[11px] font-mono text-slate-500 truncate">
                              Checksum: {wh.checksum}
                            </p>
                          )}
                          {wh.ultimo_error && (
                            <p className="text-xs text-red-600 dark:text-red-400">{wh.ultimo_error}</p>
                          )}
                          {wh.payload_json && (
                            <div>
                              <button
                                type="button"
                                onClick={() => togglePayload(key)}
                                className="text-[11px] font-semibold text-[#0D3B8E] dark:text-blue-400 hover:underline cursor-pointer"
                              >
                                {abierto ? 'Ocultar payload' : 'Ver payload JSON'}
                              </button>
                              {abierto && (
                                <pre className="mt-2 p-3 rounded-lg bg-slate-950 text-sky-300 text-[11px] overflow-x-auto max-h-60 font-mono">
                                  {JSON.stringify(wh.payload_json, null, 2)}
                                </pre>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
