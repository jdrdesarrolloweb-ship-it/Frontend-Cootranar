import { httpClient } from '../api/httpClient';

/**
 * Cliente de Gestión Humana (/api/gestion-humana). Devuelve directamente `data`.
 * Las rutas se escriben relativas a /gestion-humana (ej. gh.get('/empleados')).
 */
type Params = Record<string, string | number | boolean | null | undefined>;
const limpiar = (p: Params = {}) => Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== null && v !== ''));
const base = '/gestion-humana';

export const gh = {
  get: async <T = any>(ruta: string, params?: Params): Promise<T> => (await httpClient.get(base + ruta, { params: limpiar(params) })).data.data,
  post: async <T = any>(ruta: string, body?: unknown): Promise<T> => (await httpClient.post(base + ruta, body ?? {})).data.data,
  put: async <T = any>(ruta: string, body?: unknown): Promise<T> => (await httpClient.put(base + ruta, body ?? {})).data.data,
  patch: async <T = any>(ruta: string, body?: unknown): Promise<T> => (await httpClient.patch(base + ruta, body ?? {})).data.data,
  del: async <T = any>(ruta: string): Promise<T> => (await httpClient.delete(base + ruta)).data.data,
  /** Sube un soporte (PDF/JPG/PNG/WEBP, máx. 8 MB). `propio` = autoservicio del empleado. */
  subir: async (archivo: File, { propio = false, idempleado }: { propio?: boolean; idempleado?: number } = {}): Promise<{ url: string; nombre: string; tamano: number }> => {
    const fd = new FormData();
    fd.append('archivo', archivo);
    const ruta = propio ? '/mi/archivos' : '/archivos';
    const res = await httpClient.post(base + ruta, fd, {
      params: idempleado && !propio ? { idempleado } : undefined,
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    });
    return res.data.data;
  },
};

export interface Paginado<T> { items: T[]; paginacion: { total: number; totalPaginas: number; paginaActual: number; porPagina: number } }

export interface Area {
  idarea: number; codigo: string; nombre: string; descripcion: string | null; idareapadre: number | null; areapadre: string | null;
  centrocosto: string | null; activo: boolean; cargos: number; empleados: number;
}
export interface Cargo {
  idcargo: number; codigo: string; nombre: string; idarea: number; area: string; idcargojefe: number | null; cargojefe: string | null;
  nivel: string; proposito: string | null; funciones: string[]; requisitos: Record<string, string>;
  salariominimo: string | null; salariomaximo: string | null; claseriesgo: number; plazas: number; rolsistema: string | null;
  activo: boolean; ocupadas: number; vacantes: number; excedido: boolean;
}
export interface NodoOrganigrama {
  idcargo: number; nombre: string; area: string; nivel: string; plazas: number; ocupadas: number;
  ocupantes: { idempleado: number; nombrecompleto: string; fotourl: string | null }[]; subordinados: NodoOrganigrama[];
}
export interface EmpleadoFila {
  idempleado: number; tipodocumento: string; documento: string; nombrecompleto: string; correo: string | null; telefono: string | null;
  fotourl: string | null; idusuario: number | null; estado: 'ACTIVO' | 'RETIRADO' | 'SIN_CONTRATO';
  idcontrato: number | null; numerocontrato: string | null; tipocontrato: string | null; fechaingreso: string | null; fechafincontrato: string | null;
  idcargo: number | null; cargo: string | null; idarea: number | null; area: string | null;
}
export interface Contrato {
  idcontrato: number; numero: string; idempleado: number; idcargo: number; tipo: string; jornada: string; salario: string;
  salariointegral: boolean; auxiliotransporte: boolean; fechainicio: string; fechafin: string | null; fechafinoriginal: string | null;
  fechafinprueba: string | null; idciudad: number | null; descripcionobra: string | null; observacion: string | null;
  estado: 'VIGENTE' | 'TERMINADO' | 'ANULADO'; fechaterminacion: string | null; motivoterminacion: string | null; observacionterminacion: string | null;
  empleado: string; documento: string; tipodocumento?: string; cargo: string; area: string; ciudad?: string | null;
  modificaciones?: { idmodificacion: number; tipo: 'OTROSI' | 'PRORROGA'; fechaefectiva: string; descripcion: string; cambios: Record<string, { antes: unknown; despues: unknown }> }[];
  prorrogas?: number; avisos?: string[];
}
export interface Ausencia {
  idausencia: number; idempleado: number; idcontrato: number; tipo: string; nombretipo: string; subtipo: string | null;
  fechainicio: string; fechafin: string; horainicio: string | null; horafin: string | null; dias: number; diashabiles: number; horas: string | null;
  remunerado: boolean; idausenciaorigen: number | null; diagnostico: string | null; entidad: string | null; numeroincapacidad: string | null;
  soporteurl: string | null; motivo: string | null; estado: 'SOLICITADA' | 'APROBADA' | 'RECHAZADA' | 'ANULADA'; anticipadas: boolean;
  respuesta: string | null; fechasolicitud?: string; fecharespuesta?: string | null;
  documento: string; empleado: string; cargo: string; area: string;
}
export interface SaldoVacaciones {
  idempleado: number; contratoVigente: boolean; fechaingreso?: string; corte?: string; diasLaborados?: number;
  causados: number; disfrutados: number; programados: number; solicitados: number; compensados: number; pendientes: number;
}
export interface TipoAusencia {
  codigo: string; nombre: string; remunerado: boolean; soporte: boolean; nomina: boolean; horas?: boolean; incapacidad?: boolean;
  subtipos?: string[]; nota?: string;
}
export interface Catalogos {
  nivelesCargo: string[]; tiposDocumento: string[]; estadosEmpleado: string[]; tiposContrato: string[]; jornadas: string[];
  motivosTerminacion: string[]; tiposAusencia: TipoAusencia[];
  tiposEvaluacion?: string[]; resultadosEvaluacion?: string[]; motivosPrueba?: string[]; estadosComparendo?: string[]; tiposSiniestro?: string[]; gravedades?: string[];
  categoriasCapacitacion?: string[]; estadosCapacitacion?: string[];
  tiposExamen?: string[]; conceptosExamen?: string[]; tiposAccidente?: string[]; gravedadesAccidente?: string[];
  motivosEntrega?: string[]; etapasSeleccion?: string[]; fuentesCandidato?: string[]; tiposActividad?: string[];
  decisionesDisciplinarias?: string[]; resultadosImpugnacion?: string[]; tiposTramite?: string[];
  nivelesDesempeno?: string[];
  tiposComite?: string[]; modalidadesAcoso?: string[]; estadosQueja?: string[]; resultadosQueja?: string[]; estadosCompromiso?: string[];
  ciclosPhva?: string[]; estadosActividadSst?: string[]; clasificacionesPeligro?: string[]; categoriasBienestar?: string[]; estadosBienestar?: string[];
}

// ── Módulo 5: Turnos ────────────────────────────────────────────────────
export type Categoria = 'HO' | 'RN' | 'RDDF' | 'RNDF' | 'HED' | 'HEN' | 'HEDDF' | 'HENDF';
export interface Turno {
  idturno: number; codigo: string; nombre: string; horainicio: string; horafin: string; descansominutos: number; color: string;
  activo: boolean; horas: number; nocturnas: number; cruzaMedianoche: boolean;
}
export interface Programacion {
  idprogramacion: number; idempleado: number; fecha: string; tipo: 'TURNO' | 'VIAJE' | 'DESCANSO'; idturno: number | null;
  inicio: string | null; fin: string | null; descansominutos: number; idviaje: number | null; lugar: string | null; observacion: string | null;
  turno: string | null; nombreturno: string | null; color: string | null; horas: number;
  viaje?: { idviaje: number; codigoviaje: string; ruta: string; placa: string; numeromovil: string | null } | null;
}
export interface Malla {
  desde: string; hasta: string; festivos: string[]; items: Programacion[];
  empleados: { idempleado: number; nombrecompleto: string; documento: string; cargo: string | null; area: string | null; estado: string; esconductor: boolean }[];
  ausencias: { idausencia: number; idempleado: number; tipo: string; nombretipo: string; estado: 'APROBADA' | 'SOLICITADA'; fechainicio: string; fechafin: string }[];
}
export interface Asignacion {
  idempleado: number; tipo: 'TURNO' | 'VIAJE' | 'DESCANSO'; fecha?: string; idturno?: number; horainicio?: string; horafin?: string;
  descansominutos?: number; idviaje?: number; lugar?: string; observacion?: string;
}
export interface HorasEmpleado {
  idempleado: number; empleado: string; documento: string; cargo: string | null; area: string | null; salario: number; jornadas: number;
  horas: Record<Categoria, number>; total: number; extras: number; conduccion: number; valorRecargos: number;
  semanasExcedidas: { semana: string; horas: number }[];
}
export interface HorasReporte {
  desde: string; hasta: string; recargos: Record<Categoria, number>; horasMes: number; jornadaSemanal: number; inicioNoche: number;
  empleados: HorasEmpleado[]; totales: Record<Categoria, number> & { total: number; valorRecargos: number };
}
export type EstadoCumplimiento = 'CUMPLIDO' | 'RETARDO' | 'SALIDA_ANTICIPADA' | 'INCOMPLETO' | 'AUSENTE' | 'JUSTIFICADO';
export interface Cumplimiento {
  desde: string; hasta: string; disponible: boolean; tolerancia?: number;
  items: {
    idprogramacion: number; idempleado: number; fecha: string; tipo: string; inicio: string; fin: string; turno: string | null;
    empleado: string; documento: string; area: string | null; entrada: string | null; salida: string | null; retardo: number | null;
    salidaAnticipada: number | null; estado: EstadoCumplimiento; ausencia: string | null; horasReales: number | null;
    extrasRelojMin?: number; horasrealesaprobadas?: boolean; finrealaprobado?: string | null; observacionextras?: string | null;
  }[];
  resumen: null | { total: number; cumplidos?: number; retardos?: number; salidasAnticipadas?: number; incompletos?: number; ausentes?: number; justificados?: number; porcentaje?: number | null };
}

// ── Módulo 7: PESV ──────────────────────────────────────────────────────
export type EstadoHabilitacion = 'HABILITADO' | 'ALERTA' | 'INHABILITADO';
export interface CheckPesv { codigo: string; nombre: string; estado: 'OK' | 'ALERTA' | 'BLOQUEO'; detalle: string }
export interface Habilitacion {
  idempleado: number; nombrecompleto: string; documento: string; tipodocumento?: string; cargo: string | null; area: string | null;
  numerolicencia: string | null; categorialicencia: string | null; fechavencimientolicencia: string | null; fecha: string;
  estado: EstadoHabilitacion; checks: CheckPesv[]; motivos: string[];
}
export interface ConductoresPesv {
  fecha: string; conductores: Habilitacion[];
  sinHojaDeVida: { idusuario: number; nombre: string; documento: string; numerolicencia: string | null; categorialicencia: string | null; fechavencimientolicencia: string | null }[];
  resumen: { total: number; habilitados: number; alerta: number; inhabilitados: number };
}
export interface ViajeVerificado {
  idviaje: number; codigoviaje: string; hora: string; ruta: string; duracionmin: number; idvehiculo: number; placa: string; numeromovil: string | null;
  fuente: 'PROGRAMADO' | 'VEHICULO'; estado: 'LISTO' | 'ALERTA' | 'BLOQUEADO';
  conductores: { idempleado: number | null; nombre: string; esremplazo: boolean; estado: EstadoHabilitacion | 'SIN_HOJA_DE_VIDA'; motivos: string[] }[];
}
export interface Verificacion { fecha: string; viajes: ViajeVerificado[]; resumen: { viajes: number; listos: number; conAlerta: number; bloqueados: number } }
export interface EvaluacionPesv {
  idevaluacion: number; idempleado: number; tipo: string; fecha: string; fechavencimiento: string | null; resultado: string;
  restricciones: string | null; entidad: string | null; soporteurl: string | null; observacion: string | null; empleado: string; documento: string; ultima: boolean;
}
export interface PruebaPesv {
  idprueba: number; idempleado: number; fechahora: string; tipo: 'ALCOHOL' | 'SUSTANCIAS'; motivo: string; resultado: 'NEGATIVO' | 'POSITIVO';
  valor: string | null; idvehiculo: number | null; responsable: string | null; accion: string | null; cerrada: boolean; fechacierre: string | null;
  observacioncierre: string | null; soporteurl: string | null; empleado: string; documento: string; placa: string | null;
}
export interface CapacitacionPesv {
  idcapacitacion: number; tema: string; descripcion: string | null; fecha: string; horas: string; modalidad: 'PRESENCIAL' | 'VIRTUAL';
  facilitador: string | null; soporteurl: string | null; asistentes: number | { idempleado: number; aprobo: boolean; calificacion: string | null; empleado: string; documento: string; cargo: string | null }[];
  aprobados?: number;
}
export interface ComparendoPesv {
  idcomparendo: number; idempleado: number; fecha: string; numero: string; codigoinfraccion: string | null; descripcion: string | null;
  idvehiculo: number | null; placa: string | null; valor: string; estado: string; soporteurl: string | null; observacion: string | null; empleado: string; documento: string;
}
export interface SiniestroPesv {
  idsiniestro: number; fechahora: string; idempleado: number | null; idvehiculo: number | null; placa: string | null; lugar: string; tipo: string;
  gravedad: string; lesionados: number; fallecidos: number; descripcion: string; causas: string | null; acciones: string | null; costo: string | null;
  reportearl: boolean; fechareportearl: string | null; idausencia: number | null; estado: 'EN_INVESTIGACION' | 'CERRADO'; fechacierre: string | null;
  soporteurl: string | null; empleado: string | null;
}
export interface IndicadoresPesv {
  desde: string; hasta: string;
  conductores: ConductoresPesv['resumen'] & { sinHojaDeVida: number; porcentajeHabilitados: number | null };
  siniestros: { total: number; fatales: number; conheridos: number; solodanos: number; incidentes: number; lesionados: number; fallecidos: number; costo: number; abiertos: number; km: number; viajes: number; indicePorMillonKm: number | null };
  pruebas: { total: number; positivas: number; conductores: number; porcentajePositivas: number | null; coberturaConductores: number | null };
  capacitacion: { sesiones: number; horas: number; conductores: number; cobertura: number | null };
  comparendos: { total: number; valor: number; pendientes: number; conductores: number; porConductor: number | null };
  porMes: { mes: string; siniestros: number; pruebas: number; positivas: number; comparendos: number }[];
}

// ── Autoservicio nómina (ms-contabilidad) ───────────────────────────────
export const miNomina = {
  desprendibles: async () => (await httpClient.get('/contabilidad/mi/nomina/desprendibles')).data.data as {
    idnomina: number; anio: number; mes: number; descripcion: string | null; fechapago: string | null;
  }[],
  desprendible: async (idnomina: number) => (await httpClient.get(`/contabilidad/mi/nomina/desprendibles/${idnomina}`)).data.data as any,
  certificado220: async (anio: number) => (await httpClient.get(`/contabilidad/mi/nomina/certificado-ingresos/${anio}`)).data.data as any,
};

// ── Módulo 6: SG-SST ────────────────────────────────────────────────────
export interface ExamenOcupacional {
  idexamen: number; idempleado: number; tipo: string; fecha: string; concepto: string;
  restricciones: string | null; recomendaciones: string | null; fechavencimiento: string | null;
  entidad: string | null; medico: string | null; soporteurl: string | null; observacion: string | null;
  empleado: string; documento: string; cargo: string | null; estadoempleado: string; ultimo: boolean;
}
export interface AlertaExamen {
  idempleado: number; empleado: string; cargo: string | null; estado: string; fechavencimiento?: string; detalle: string;
}
export interface AccidenteSst {
  idaccidente: number; numero: string; idempleado: number; tipo: string; fechahora: string; lugar: string; descripcion: string;
  gravedad: string; parteafectada: string | null; tipolesion: string | null; agente: string | null; enlabor: boolean;
  reportearl: boolean; fechareportearl: string | null; numerofurat: string | null; diasincapacidad: number; diascargados: number;
  idausencia: number | null; idsiniestro: number | null; fechainvestigacion: string | null; causas: string | null; acciones: string | null;
  estado: 'EN_INVESTIGACION' | 'CERRADO'; fechacierre: string | null; soporteurl: string | null;
  empleado: string; documento: string; cargo: string | null;
  limiteFurat: string | null; furatVencido: boolean; limiteInvestigacion: string; investigacionVencida: boolean;
}
export interface ElementoSst {
  idelemento: number; nombre: string; categoria: 'EPP' | 'DOTACION'; descripcion: string | null;
  vidautildias: number | null; devolutivo: boolean; activo: boolean;
}
export interface EntregaSst {
  identrega: number; idempleado: number; idelemento: number; fecha: string; cantidad: number; talla: string | null;
  motivo: string; fechadevolucion: string | null; fechareposicion: string | null; soporteurl: string | null; observacion: string | null;
  elemento: string; categoria: 'EPP' | 'DOTACION'; devolutivo: boolean; vidautildias: number | null; empleado: string; documento: string;
}
export interface DotacionReporte {
  anio: number; fechas: string[]; smmlv: number | null; tope: number | null; aviso: string | null;
  empleados: {
    idempleado: number; empleado: string; documento: string; cargo: string | null; area: string | null; salario: number; fechaingreso: string;
    periodos: { fecha: string; estado: 'ENTREGADA' | 'NO_APLICA' | 'VENCIDA' | 'PENDIENTE'; entregada: string | null }[];
  }[];
  resumen: { fecha: string; conDerecho: number; entregadas: number; vencidas: number }[];
}
export interface IndicadoresSst {
  anio: number; promedioTrabajadores: number;
  meses: { mes: string; trabajadores: number; accidentes: number; diasIncapacidadAt: number; diasProgramados: number; diasAusenciaMedica: number; frecuencia: number | null; severidad: number | null; ausentismoMedico: number | null }[];
  anual: { accidentes: number; incidentes: number; mortales: number; proporcionMortales: number | null; frecuencia: number | null; severidad: number | null; incidenciaEnfermedad: number | null; prevalenciaEnfermedad: number | null; ausentismoMedico: number | null };
  formulas: Record<string, string>;
}

// ── Módulo 8: Selección ─────────────────────────────────────────────────
export interface Vacante {
  idvacante: number; codigo: string; idcargo: number; plazas: number; tipocontrato: string | null; salario: string | null;
  idciudad: number | null; descripcion: string | null; requisitos: string | null; fechaapertura: string; fechacierre: string | null;
  estado: 'ABIERTA' | 'CERRADA' | 'CANCELADA'; motivocierre: string | null;
  cargo: string; area: string; ciudad: string | null; postulados: number; enproceso: number; contratados: number;
  postulaciones?: PostulacionFila[]; avisos?: string[];
}
export interface PostulacionFila {
  idpostulacion: number; idvacante: number; idcandidato: number; etapa: string; puntaje: string | null; fechapostulacion: string;
  motivodescarte: string | null; idempleado: number | null; candidato: string; tipodocumento: string; documento: string;
  correo: string | null; telefono: string | null; hojavidaurl: string | null; fuente: string | null; esempleado: boolean;
}
export interface PostulacionDetalle extends PostulacionFila {
  codigo: string; idcargo: number; salario: string | null; tipocontrato: string | null; estadovacante: string; cargo: string;
  actividades: { idactividad: number; tipo: string; fecha: string; etapa: string | null; puntaje: string | null; responsable: string | null; descripcion: string | null; soporteurl: string | null }[];
  avisos?: string[];
}
export interface Candidato {
  idcandidato: number; tipodocumento: string; documento: string; primernombre: string; otrosnombres: string | null;
  primerapellido: string; segundoapellido: string | null; nombre: string; correo: string | null; telefono: string | null;
  idciudad: number | null; ciudad?: string | null; hojavidaurl: string | null; fuente: string | null; observacion: string | null; postulaciones?: number;
}

// ── Módulos 8 y 11: Trámites (Ingreso / Retiro) ─────────────────────────
export interface TramiteFila {
  idtramite: number; tipo: 'INGRESO' | 'RETIRO'; idempleado: number; idcontrato: number | null; fecha: string;
  motivo: string | null; observacion: string | null; estado: 'ABIERTO' | 'CERRADO' | 'ANULADO';
  empleado: string; documento: string; cargo: string | null; area: string | null;
  items: number; resueltos: number; obligatoriospendientes: number;
}
export interface TramiteItem {
  iditem: number; idtramite: number; codigo: string | null; area: string; descripcion: string; obligatorio: boolean;
  orden: number; estado: 'PENDIENTE' | 'CUMPLIDO' | 'NO_APLICA'; observacion: string | null; soporteurl: string | null;
  fecha: string | null; verificacion: { cumple: boolean | null; detalle: string } | null;
}
export interface TramiteDetalle extends Omit<TramiteFila, 'items'> {
  tipodocumento: string; idusuario: number | null; numerocontrato: string | null; estadocontrato: string | null;
  iniciocontrato: string | null; fechaterminacion: string | null; motivoterminacion: string | null;
  items: TramiteItem[]; avisos?: string[];
}

// ── Módulo 9: Procesos Disciplinarios ───────────────────────────────────
export interface ProcesoDisciplinario {
  idproceso: number; numero: string; idempleado: number; idcontrato: number; estado: string;
  fechahechos: string; fechaconocimiento: string; hechos: string; faltas: string; pruebas: string | null; soporteurl: string | null;
  fechacitacion: string | null; fechadescargos: string | null; lugardescargos: string | null; citacionurl: string | null;
  asistio: boolean | null; descargos: string | null; acompanante: string | null; actadescargosurl: string | null;
  fechadecision: string | null; decision: string | null; fundamento: string | null; diassuspension: number | null;
  fechainiciosuspension: string | null; valormulta: string | null; idausencia: number | null; decisionurl: string | null;
  fechaimpugnacion: string | null; argumentosimpugnacion: string | null; resultadoimpugnacion: string | null;
  respuestaimpugnacion: string | null; fecharespuestaimpugnacion: string | null;
  empleado: string; tipodocumento: string; documento: string; cargo: string | null; area: string | null;
  numerocontrato: string; salario: string; estadocontrato: string;
  plazos: { descargosDesde?: string; limiteImpugnacion?: string; impugnable?: boolean; diasDesdeConocimiento?: number };
  actuaciones?: { idactuacion: number; fecha: string; etapa: string; descripcion: string }[];
  antecedentes?: { idproceso: number; numero: string; fechadecision: string; decision: string; diassuspension: number | null; resultadoimpugnacion: string | null }[];
  avisos?: string[];
}

// ── Módulo 10: Desempeño y Capacitación ─────────────────────────────────
export interface CicloDesempeno {
  idciclo: number; nombre: string; desde: string; hasta: string; fechalimite: string | null; idarea: number | null; area: string | null;
  descripcion: string | null; estado: 'BORRADOR' | 'ABIERTO' | 'CERRADO'; evaluaciones: number; finalizadas: number; promedio: number | null;
  criterios?: { idcriterio: number; nombre: string; descripcion: string | null; peso: number; orden: number }[];
  escala?: number; avisos?: string[];
}
export interface EvaluacionDesempeno {
  idevaluacion: number; idciclo: number; idempleado: number; idevaluador: number | null; estado: 'PENDIENTE' | 'BORRADOR' | 'FINALIZADA';
  puntajes: Record<string, number> | null; resultado: number | null; nivel: string | null;
  fortalezas: string | null; aspectosmejora: string | null; planmejora: string | null;
  fechafinalizada: string | null; comentarioempleado: string | null; fechaconocimiento: string | null;
  empleado: string; documento: string; cargo: string | null; area: string | null; evaluador: string | null;
  ciclo: string; estadociclo: string; desde: string; hasta: string; fechalimite: string | null;
  criterios?: { idcriterio: number; nombre: string; descripcion: string | null; peso: number }[]; escala?: number;
}
export interface CapacitacionGeneral {
  idcapacitacion: number; tema: string; descripcion: string | null; fecha: string; horas: string; modalidad: 'PRESENCIAL' | 'VIRTUAL';
  facilitador: string | null; soporteurl: string | null; categoria: string; estado: string; idarea: number | null; area: string | null;
  costo: string | null; asistentes: number | { idempleado: number; aprobo: boolean; calificacion: string | null; empleado: string; documento: string; cargo: string | null }[];
  aprobados?: number;
}

// ── Módulo 12: Certificados Laborales ───────────────────────────────────
export interface CertificadoFila {
  idcertificado: number; codigo: string; idempleado: number; consalario: boolean; dirigidoa: string;
  autoservicio: boolean; fechaexpedicion: string; empleado: string; documento: string;
}
export interface CertificadoDetalle extends CertificadoFila {
  valido?: boolean;
  empresa: { razonsocial: string; nit: string | null; dv: string | null; direccion: string | null; telefono: string | null; ciudad: string | null };
  empleadoInfo?: never;
  contratos: { numero: string; tipo: string; jornada: string; cargo: string; area: string; fechainicio: string; fechafin: string | null; vigente: boolean; salario?: number; salariointegral?: boolean }[];
  firmante: { nombre: string | null; cargo: string };
}
