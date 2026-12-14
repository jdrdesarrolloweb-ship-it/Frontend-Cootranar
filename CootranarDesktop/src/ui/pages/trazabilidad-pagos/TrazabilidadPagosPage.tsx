import React, { useCallback, useEffect, useState } from 'react';
import { Layout } from '../../components/layout/Layout';
import { DatePicker } from '@/components/ui/date-picker';
import { trazabilidadPagosApi } from '../../../infrastructure/services/trazabilidadPagosApi';
import type {
  DetallePagoTrazabilidadDTO,
  FiltrosTrazabilidadPagos,
  KpisTrazabilidadDTO,
  OrigenPagoDTO,
  PagoTrazabilidadItemDTO,
} from '../../../application/dto/TrazabilidadPagosDTO';
import { ModalDetallePagoTimeline } from '../../components/trazabilidad-pagos/ModalDetallePagoTimeline';

function formatearCOP(valor: number) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(valor || 0);
}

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
  });
}

function badgeEstado(estado: string) {
  const e = String(estado || '').toUpperCase();
  if (e === 'APROBADO' || e === 'APPROVED') {
    return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300';
  }
  if (e === 'PENDIENTE' || e === 'PENDING') {
    return 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300';
  }
  return 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300';
}

function obtenerTarifaWompiItem(p: PagoTrazabilidadItemDTO) {
  const e = String(p.estado || '').toUpperCase();
  const aprobado = e === 'APROBADO' || e === 'APPROVED';
  if (!aprobado) {
    return { aplicada: false, comision: 0, iva: 0, total: 0, neto: 0 };
  }
  if (p.total_tarifa_wompi != null && p.comision_wompi != null && p.iva_comision_wompi != null) {
    return {
      aplicada: true,
      comision: Number(p.comision_wompi),
      iva: Number(p.iva_comision_wompi),
      total: Number(p.total_tarifa_wompi),
      neto: Number(p.monto_neto ?? Math.max(0, Number(p.monto) - Number(p.total_tarifa_wompi))),
    };
  }
  const monto = Number(p.monto) || 0;
  const comision = Math.round(monto * 0.0265 + 700);
  const iva = Math.round(comision * 0.19);
  const total = comision + iva;
  return { aplicada: true, comision, iva, total, neto: Math.max(0, Math.round(monto - total)) };
}

export const TrazabilidadPagosPage: React.FC = () => {
  const [filtros, setFiltros] = useState<FiltrosTrazabilidadPagos>({
    search: '',
    fechaDesde: '',
    fechaHasta: '',
    estado: '',
    metodo: '',
    idOrigen: '',
    page: 1,
    limit: 20,
  });

  const [origenes, setOrigenes] = useState<OrigenPagoDTO[]>([]);
  const [kpis, setKpis] = useState<KpisTrazabilidadDTO | null>(null);
  const [pagos, setPagos] = useState<PagoTrazabilidadItemDTO[]>([]);
  const [paginacion, setPaginacion] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [cargando, setCargando] = useState(true);
  const [exportando, setExportando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modal de detalle y timeline
  const [pagoSeleccionadoId, setPagoSeleccionadoId] = useState<number | null>(null);
  const [detalle, setDetalle] = useState<DetallePagoTrazabilidadDTO | null>(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);

  useEffect(() => {
    trazabilidadPagosApi.obtenerOrigenes().then(setOrigenes).catch(() => {});
  }, []);

  const cargarDatos = useCallback(async (f: FiltrosTrazabilidadPagos) => {
    setCargando(true);
    setError(null);
    try {
      const [kpisData, listado] = await Promise.all([
        trazabilidadPagosApi.obtenerKpis(f),
        trazabilidadPagosApi.listarPagos(f),
      ]);
      setKpis(kpisData);
      setPagos(listado.items || []);
      setPaginacion(listado.paginacion || { page: 1, limit: 20, total: 0, totalPages: 1 });
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'No se pudo cargar la trazabilidad de pagos.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void cargarDatos(filtros);
    }, 250);
    return () => clearTimeout(timer);
  }, [filtros, cargarDatos]);

  const abrirDetalle = async (idPagoWompi: number) => {
    setPagoSeleccionadoId(idPagoWompi);
    setCargandoDetalle(true);
    setDetalle(null);
    try {
      const d = await trazabilidadPagosApi.obtenerDetalle(idPagoWompi);
      setDetalle(d);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'No se pudo cargar el detalle de la transacción.');
      setPagoSeleccionadoId(null);
    } finally {
      setCargandoDetalle(false);
    }
  };

  const recargarDetalleYLista = async () => {
    await cargarDatos(filtros);
    if (pagoSeleccionadoId != null) {
      const d = await trazabilidadPagosApi.obtenerDetalle(pagoSeleccionadoId);
      setDetalle(d);
    }
  };

  const handleExportarCsv = async () => {
    setExportando(true);
    try {
      await trazabilidadPagosApi.exportarCsv(filtros);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Error exportando CSV.');
    } finally {
      setExportando(false);
    }
  };

  const actualizarFiltro = (cambios: Partial<FiltrosTrazabilidadPagos>) => {
    setFiltros((prev) => ({ ...prev, ...cambios, page: cambios.page ?? 1 }));
  };

  return (
    <Layout>
      <div className="p-4 md:p-6 space-y-6 max-w-[1440px] mx-auto">
      {/* Encabezado */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <span className="material-symbols-outlined text-[#0D3B8E] dark:text-blue-400">monitoring</span>
            Trazabilidad de Pagos (Wompi)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Auditoría de ciclo de vida, webhooks, conciliación automática y sincronización en vivo con Wompi.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void cargarDatos(filtros)}
            disabled={cargando}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
          >
            <span className="material-symbols-outlined text-base">refresh</span>
            Actualizar
          </button>
          <button
            type="button"
            onClick={handleExportarCsv}
            disabled={exportando}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0D3B8E] hover:bg-blue-900 text-white text-xs font-bold disabled:opacity-60 cursor-pointer"
          >
            <span className="material-symbols-outlined text-base">download</span>
            {exportando ? 'Exportando...' : 'Exportar CSV'}
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-[11px] font-bold uppercase text-slate-400">Total Recaudado</span>
          <p className="text-xl font-extrabold text-[#0D3B8E] dark:text-blue-400 mt-1">
            {formatearCOP(kpis?.totalRecaudado ?? 0)}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {kpis?.totalTarifasWompi != null
              ? `Wompi: -${formatearCOP(kpis.totalTarifasWompi)} · Neto: ${formatearCOP(kpis.totalNetoRecaudado ?? 0)}`
              : `${kpis?.totalTransacciones ?? 0} transacciones`}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-[11px] font-bold uppercase text-slate-400">Tasa de Aprobación</span>
          <p className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
            {kpis?.tasaAprobacion ?? 0}%
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">{kpis?.aprobados ?? 0} aprobados</p>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-[11px] font-bold uppercase text-slate-400">Pendientes</span>
          <p className="text-xl font-extrabold text-amber-600 dark:text-amber-400 mt-1">
            {kpis?.pendientes ?? 0}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Conciliación cada 3 min</p>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-[11px] font-bold uppercase text-slate-400">Rechazados / Fallidos</span>
          <p className="text-xl font-extrabold text-red-600 dark:text-red-400 mt-1">
            {kpis?.rechazados ?? 0}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Declined / Voided / Error</p>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs col-span-2 lg:col-span-1">
          <span className="text-[11px] font-bold uppercase text-slate-400">Confirmación Prom.</span>
          <p className="text-xl font-extrabold text-slate-900 dark:text-slate-100 mt-1">
            {kpis?.tiempoPromedioConfirmacionSeg != null ? `${kpis.tiempoPromedioConfirmacionSeg}s` : '—'}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {(kpis?.desgloseMetodos || []).slice(0, 2).map((m) => `${m.metodo}: ${m.cantidad}`).join(' · ') || 'Sin desglose'}
          </p>
        </div>
      </div>

      {/* Filtros avanzados */}
      <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div className="lg:col-span-2">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Buscar (Referencia, Wompi ID, Documento)
            </label>
            <input
              type="text"
              value={filtros.search || ''}
              onChange={(e) => actualizarFiltro({ search: e.target.value })}
              placeholder="Ej: COOTRANAR-123, cédula o correo..."
              className="w-full h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-[#0D3B8E]"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Desde</label>
            <DatePicker
              value={filtros.fechaDesde || ''}
              onChange={(val) => actualizarFiltro({ fechaDesde: val })}
              inputClassName="h-[38px] text-xs rounded-lg"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Hasta</label>
            <DatePicker
              value={filtros.fechaHasta || ''}
              onChange={(val) => actualizarFiltro({ fechaHasta: val })}
              inputClassName="h-[38px] text-xs rounded-lg"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Estado</label>
            <select
              value={filtros.estado || ''}
              onChange={(e) => actualizarFiltro({ estado: e.target.value })}
              className="w-full h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100"
            >
              <option value="">Todos los estados</option>
              <option value="APROBADO">Aprobado</option>
              <option value="PENDIENTE">Pendiente</option>
              <option value="RECHAZADO">Rechazado / Fallido</option>
            </select>
          </div>

          <div className="flex gap-2">
            <div className="flex-1">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Método</label>
              <select
                value={filtros.metodo || ''}
                onChange={(e) => actualizarFiltro({ metodo: e.target.value })}
                className="w-full h-[38px] px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100"
              >
                <option value="">Todos</option>
                <option value="CARD">CARD</option>
                <option value="NEQUI">NEQUI</option>
                <option value="PSE">PSE</option>
                <option value="BANCOLOMBIA_TRANSFER">BANCOLOMBIA</option>
              </select>
            </div>

            {origenes.length > 0 && (
              <div className="flex-1">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Origen</label>
                <select
                  value={filtros.idOrigen || ''}
                  onChange={(e) => actualizarFiltro({ idOrigen: e.target.value ? Number(e.target.value) : '' })}
                  className="w-full h-[38px] px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100"
                >
                  <option value="">Todos</option>
                  {origenes.map((o) => (
                    <option key={o.id_origen} value={o.id_origen}>
                      {o.nombre}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* Tabla maestra */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase text-slate-500">
                <th className="py-3 px-4 font-bold">Referencia / Wompi ID</th>
                <th className="py-3 px-4 font-bold">Cliente</th>
                <th className="py-3 px-4 font-bold">Origen</th>
                <th className="py-3 px-4 font-bold">Método</th>
                <th className="py-3 px-4 font-bold">Monto</th>
                <th className="py-3 px-4 font-bold" title="Tarifa Wompi (2.65% + $700) + IVA 19%">Tarifa / Imp. Wompi</th>
                <th className="py-3 px-4 font-bold">Estado</th>
                <th className="py-3 px-4 font-bold">Fecha</th>
                <th className="py-3 px-4 font-bold text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {cargando ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    Cargando transacciones...
                  </td>
                </tr>
              ) : pagos.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    No se encontraron pagos con los filtros aplicados.
                  </td>
                </tr>
              ) : (
                pagos.map((p) => {
                  const tarifa = obtenerTarifaWompiItem(p);
                  return (
                  <tr
                    key={p.id_pago_wompi}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-mono font-bold text-slate-900 dark:text-slate-100">{p.referencia}</div>
                      {p.wompi_transaction_id && (
                        <div className="text-[11px] font-mono text-slate-400">{p.wompi_transaction_id}</div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {p.nombre_cliente || '—'}
                      </div>
                      <div className="text-[11px] text-slate-400">{p.documento_cliente || p.correo_cliente || ''}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{p.origen_nombre}</td>
                    <td className="py-3 px-4">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {p.metodo_pago_wompi || '—'}
                      </span>
                      {p.card_last4 && (
                        <div className="text-[10px] font-mono text-slate-400">
                          {p.card_brand || 'CARD'} •••• {p.card_last4}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {formatearCOP(p.monto)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {tarifa.aplicada ? (
                        <div>
                          <div className="font-bold text-rose-600 dark:text-rose-400">
                            -{formatearCOP(tarifa.total)}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Com. {formatearCOP(tarifa.comision)} + IVA {formatearCOP(tarifa.iva)}
                          </div>
                          <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                            Neto: {formatearCOP(tarifa.neto)}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold ${badgeEstado(p.estado)}`}>
                        {p.estado}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatearFecha(p.fecha_creacion)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => void abrirDetalle(p.id_pago_wompi)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-[#0D3B8E] dark:text-blue-300 font-bold hover:bg-blue-100 dark:hover:bg-blue-900/50 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-sm">timeline</span>
                        Timeline ({p.total_eventos ?? 0})
                      </button>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        {paginacion.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            <span>
              Página {paginacion.page} de {paginacion.totalPages} ({paginacion.total} registros)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={paginacion.page <= 1}
                onClick={() => actualizarFiltro({ page: paginacion.page - 1 })}
                className="px-3 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
              >
                Anterior
              </button>
              <button
                type="button"
                disabled={paginacion.page >= paginacion.totalPages}
                onClick={() => actualizarFiltro({ page: paginacion.page + 1 })}
                className="px-3 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
              >
                Siguiente
              </button>
            </div>
          </div>
        )}
      </div>

      {pagoSeleccionadoId !== null && (
        <ModalDetallePagoTimeline
          detalle={detalle}
          cargando={cargandoDetalle}
          onCerrar={() => {
            setPagoSeleccionadoId(null);
            setDetalle(null);
          }}
          onActualizado={recargarDetalleYLista}
        />
      )}
      </div>
    </Layout>
  );
};
