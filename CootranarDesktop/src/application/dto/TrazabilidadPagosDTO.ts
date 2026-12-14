export interface OrigenPagoDTO {
  id_origen: number;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  webhook_url: string | null;
  activo: boolean;
  creado_en: string;
}

export interface DesgloseMetodoDTO {
  metodo: string;
  cantidad: number;
  monto: number;
}

export interface KpisTrazabilidadDTO {
  totalTransacciones: number;
  totalRecaudado: number;
  totalTarifasWompi?: number;
  totalNetoRecaudado?: number;
  tarifaWompiConfig?: {
    tasaPorcentaje: number;
    tarifaFija: number;
    ivaPorcentaje: number;
  };
  aprobados: number;
  pendientes: number;
  rechazados: number;
  tasaAprobacion: number;
  tiempoPromedioConfirmacionSeg: number | null;
  desgloseMetodos: DesgloseMetodoDTO[];
}

export interface PagoTrazabilidadItemDTO {
  id_pago_wompi: number;
  referencia: string;
  wompi_transaction_id: string | null;
  id_origen: number | null;
  origen_codigo: string;
  origen_nombre: string;
  tiene_webhook_origen?: boolean;
  documento_cliente: string | null;
  nombre_cliente: string | null;
  correo_cliente: string | null;
  telefono_cliente: string | null;
  monto: number;
  monto_centavos: number;
  comision_wompi?: number;
  iva_comision_wompi?: number;
  total_tarifa_wompi?: number;
  monto_neto?: number;
  moneda: string;
  metodo_pago_wompi: string | null;
  card_brand: string | null;
  card_last4: string | null;
  cuotas: number | null;
  estado: string;
  status_message: string | null;
  wompi_finalized_at: string | null;
  fecha_creacion: string;
  actualizado_en: string;
  total_eventos?: number;
  estado_webhook_origen?: string | null;
}

export interface EventoTrazabilidadDTO {
  id_evento: number;
  id_pago_wompi: number | null;
  referencia: string;
  tipo_evento: string;
  estado_anterior: string | null;
  estado_nuevo: string | null;
  fuente: string;
  http_status: number | null;
  duracion_ms: number | null;
  payload_json: Record<string, unknown> | null;
  notas: string | null;
  actor: string | null;
  creado_en: string;
}

export interface EntregaWebhookDTO {
  id_entrega: number;
  id_pago_wompi: number | null;
  referencia: string | null;
  direccion: 'INBOUND_WOMPI' | 'OUTBOUND_ORIGIN';
  event_id: string | null;
  checksum: string | null;
  firma_valida: boolean | null;
  url_destino: string | null;
  http_status: number | null;
  intentos: number;
  max_intentos: number;
  estado: string;
  payload_json: Record<string, unknown> | null;
  respuesta_body: string | null;
  ultimo_error: string | null;
  creado_en: string;
  actualizado_en: string;
}

export interface DetallePagoTrazabilidadDTO {
  pago: PagoTrazabilidadItemDTO;
  eventos: EventoTrazabilidadDTO[];
  webhooks: EntregaWebhookDTO[];
}

export interface FiltrosTrazabilidadPagos {
  search?: string;
  fechaDesde?: string;
  fechaHasta?: string;
  estado?: string;
  metodo?: string;
  idOrigen?: number | '';
  page?: number;
  limit?: number;
}

export interface PagosPaginadosDTO {
  items: PagoTrazabilidadItemDTO[];
  paginacion: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
