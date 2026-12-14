import { httpClient } from '../api/httpClient';
import type {
  DetallePagoTrazabilidadDTO,
  FiltrosTrazabilidadPagos,
  KpisTrazabilidadDTO,
  OrigenPagoDTO,
  PagosPaginadosDTO,
} from '../../application/dto/TrazabilidadPagosDTO';

function limpiarParams(filtros: FiltrosTrazabilidadPagos = {}) {
  const params: Record<string, string | number> = {};
  if (filtros.search?.trim()) params.search = filtros.search.trim();
  if (filtros.fechaDesde) params.fechaDesde = filtros.fechaDesde;
  if (filtros.fechaHasta) params.fechaHasta = filtros.fechaHasta;
  if (filtros.estado) params.estado = filtros.estado;
  if (filtros.metodo) params.metodo = filtros.metodo;
  if (filtros.idOrigen) params.idOrigen = Number(filtros.idOrigen);
  if (filtros.page) params.page = filtros.page;
  if (filtros.limit) params.limit = filtros.limit;
  return params;
}

export const trazabilidadPagosApi = {
  async obtenerOrigenes(): Promise<OrigenPagoDTO[]> {
    const res = await httpClient.get<{ success: boolean; data: OrigenPagoDTO[] }>(
      '/trazabilidad-pagos/origenes'
    );
    return res.data.data || [];
  },

  async obtenerKpis(filtros: FiltrosTrazabilidadPagos = {}): Promise<KpisTrazabilidadDTO> {
    const res = await httpClient.get<{ success: boolean; data: KpisTrazabilidadDTO }>(
      '/trazabilidad-pagos/kpis',
      { params: limpiarParams(filtros) }
    );
    return res.data.data;
  },

  async listarPagos(filtros: FiltrosTrazabilidadPagos = {}): Promise<PagosPaginadosDTO> {
    const res = await httpClient.get<{ success: boolean; data: PagosPaginadosDTO }>(
      '/trazabilidad-pagos/pagos',
      { params: limpiarParams(filtros) }
    );
    return res.data.data;
  },

  async obtenerDetalle(idOrReferencia: number | string): Promise<DetallePagoTrazabilidadDTO> {
    const res = await httpClient.get<{ success: boolean; data: DetallePagoTrazabilidadDTO }>(
      `/trazabilidad-pagos/pagos/${encodeURIComponent(String(idOrReferencia))}`
    );
    return res.data.data;
  },

  async sincronizarConWompi(idOrReferencia: number | string): Promise<{
    estadoAnterior: string;
    estadoActual: string;
    wompiStatus: string | null;
    wompiTransactionId: string | null;
    duracionMs: number;
  }> {
    const res = await httpClient.post<{
      success: boolean;
      data: {
        estadoAnterior: string;
        estadoActual: string;
        wompiStatus: string | null;
        wompiTransactionId: string | null;
        duracionMs: number;
      };
    }>(`/trazabilidad-pagos/pagos/${encodeURIComponent(String(idOrReferencia))}/sync`);
    return res.data.data;
  },

  async reenviarWebhookOrigen(idOrReferencia: number | string): Promise<{
    notificado: boolean;
    motivo?: string;
    httpStatus?: number;
    error?: string;
    duracionMs?: number;
  }> {
    const res = await httpClient.post<{
      success: boolean;
      data: {
        notificado: boolean;
        motivo?: string;
        httpStatus?: number;
        error?: string;
        duracionMs?: number;
      };
    }>(`/trazabilidad-pagos/pagos/${encodeURIComponent(String(idOrReferencia))}/reenviar-webhook`);
    return res.data.data;
  },

  async exportarCsv(filtros: FiltrosTrazabilidadPagos = {}): Promise<void> {
    const res = await httpClient.get('/trazabilidad-pagos/pagos/exportar', {
      params: limpiarParams(filtros),
      responseType: 'blob',
    });
    const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `trazabilidad-pagos-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};
