import { httpClient } from '../api/httpClient';

/**
 * Cliente de Auditoría (/api/auditoria → ms-auditoria). Devuelve directamente `data`.
 * Consulta: ADMINISTRADOR, AUDITOR y REVISOR_FISCAL. Configuración: ADMINISTRADOR.
 */
type Params = Record<string, string | number | boolean | null | undefined>;
const limpiar = (p: Params = {}) => Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== null && v !== ''));
const base = '/auditoria';
const get = async <T>(ruta: string, params?: Params): Promise<T> => (await httpClient.get(base + ruta, { params: limpiar(params) })).data.data;
const put = async <T>(ruta: string, body?: unknown): Promise<T> => (await httpClient.put(base + ruta, body ?? {})).data.data;
const post = async <T>(ruta: string, body?: unknown): Promise<T> => (await httpClient.post(base + ruta, body ?? {})).data.data;

export type Operacion = 'INSERT' | 'UPDATE' | 'DELETE' | 'TRUNCATE';
export type Json = Record<string, unknown>;

export interface PaginaAuditoria<T> { items: T[]; pagina: number; limite: number; total: number; totalAproximado: boolean; paginas: number }

export interface CambioFila {
  idcambio: number; fecha: string; esquema: string; tabla: string; operacion: Operacion; idregistro: string | null; campos: string[] | null;
  idusuario: number | null; usuario: string | null; correo: string | null; rol: string | null; servicio: string | null;
  ip: string | null; origen: string | null; solicitud: string | null;
}
export interface Diferencia { campo: string; antes: unknown; despues: unknown; oculto?: boolean }
export interface CambioDetalle extends CambioFila {
  clave: Json | null; antes: Json | null; despues: Json | null; txid: string | null; diferencias: Diferencia[];
  relacionados: Pick<CambioFila, 'idcambio' | 'fecha' | 'esquema' | 'tabla' | 'operacion' | 'idregistro' | 'campos'>[];
}
export interface Historial {
  esquema: string; tabla: string; idregistro: string; total: number; eliminado: boolean;
  creadoPor: { usuario: string | null; idusuario: number | null; fecha: string } | null;
  ultimoCambio: { usuario: string | null; idusuario: number | null; fecha: string; operacion: Operacion } | null;
  cambios: (CambioFila & { antes: Json | null; despues: Json | null; diferencias: Diferencia[] })[];
}
export interface EventoFila {
  idevento: number; fecha: string; tipo: string; exito: boolean; idusuario: number | null; usuario: string | null; correo: string | null;
  ip: string | null; agente: string | null; servicio: string | null; detalle: Json | null;
}
export interface MiAcceso { idevento: number; fecha: string; tipo: string; exito: boolean; ip: string | null; agente: string | null; portal: string | null }

export interface ConteoDia { dia: string; inserciones: number; actualizaciones: number; eliminaciones: number }
export interface Resumen {
  desde: string; hasta: string;
  totales: {
    cambios: number; inserciones: number; actualizaciones: number; eliminaciones: number; usuarios: number; sistema: number; operaciones: number;
    logins: number; fallidos: number; usuariosconectados: number;
  };
  porDia: ConteoDia[];
  porEsquema: { esquema: string; cambios: number }[];
  porServicio: { servicio: string; cambios: number }[];
  topTablas: { esquema: string; tabla: string; cambios: number; eliminaciones: number }[];
  topUsuarios: { idusuario: number; usuario: string | null; correo: string | null; cambios: number; eliminaciones: number; ultimo: string }[];
  alertas: {
    accesosFallidos: { por: 'CORREO' | 'IP'; valor: string; intentos: number; ultimo: string }[];
    eliminacionesMasivas: { solicitud: string; idcambio: number; fecha: string; idusuario: number | null; usuario: string | null; tablas: string; filas: number }[];
    fueraDeHorario: { idusuario: number; usuario: string | null; cambios: number; ultimo: string }[];
    criterios: { accesosFallidos: string; eliminacionesMasivas: string; fueraDeHorario: string };
  };
}
export interface ActividadUsuario {
  usuario: { idusuario: number; usuario: string; correo: string | null; documento: string | null; activo: boolean; roles: string | null };
  desde: string; hasta: string;
  totales: { cambios: number; inserciones: number; actualizaciones: number; eliminaciones: number; operaciones: number };
  tablas: { esquema: string; tabla: string; cambios: number; inserciones: number; actualizaciones: number; eliminaciones: number }[];
  porDia: { dia: string; cambios: number }[];
  ultimosCambios: Pick<CambioFila, 'idcambio' | 'fecha' | 'esquema' | 'tabla' | 'operacion' | 'idregistro' | 'campos' | 'servicio' | 'origen'>[];
  accesos: Pick<EventoFila, 'idevento' | 'fecha' | 'tipo' | 'exito' | 'ip' | 'agente'>[];
}
export interface UsuarioBusqueda { idusuario: number; usuario: string; correo: string | null; documento: string | null }
export interface CatalogosAuditoria {
  esquemas: string[]; tablas: { esquema: string; tabla: string; activo: boolean; instalado: boolean }[];
  servicios: string[]; operaciones: Operacion[]; tiposEvento: string[];
}
export interface ConfiguracionAuditoria {
  tablas: { esquema: string; tabla: string; activo: boolean; motivo: string | null; instalado: boolean; fechainstalacion: string | null; trigger: boolean }[];
  parametros: { clave: string; valor: string; descripcion: string | null }[];
  volumen: { cambios: number; eventos: number; primercambio: string | null; tamano: string };
}

export interface FiltrosCambios extends Params {
  desde?: string; hasta?: string; esquema?: string; tabla?: string; operacion?: string; idusuario?: number | string;
  usuario?: string; servicio?: string; idregistro?: string; campo?: string; solicitud?: string; ip?: string; q?: string; pagina?: number; limite?: number;
}

/** Una acción de un usuario en lenguaje natural: "Juan Pérez creó el viaje V-0012". */
export interface Actividad {
  idcambio: number; fecha: string; idusuario: number; usuario: string; correo: string | null; rol: string | null;
  modulo: string; operacion: Operacion; accion: string; registro: string; detalle: string; campos: string[];
}
export type PeriodoActividad = 'hoy' | '7' | '30';

export const auditoriaApi = {
  actividad: (p: { q?: string; periodo: PeriodoActividad; pagina?: number }) =>
    get<{ items: Actividad[]; pagina: number; paginas: number; total: number; desde: string; hasta: string }>('/actividad', p),
  catalogos: () => get<CatalogosAuditoria>('/catalogos'),
  resumen: (p: { desde?: string; hasta?: string }) => get<Resumen>('/resumen', p),
  cambios: (f: FiltrosCambios) => get<PaginaAuditoria<CambioFila>>('/cambios', f),
  cambio: (id: number) => get<CambioDetalle>(`/cambios/${id}`),
  exportar: (f: FiltrosCambios) => get<{ items: (CambioFila & { antes: string | null; despues: string | null; campos: string | null })[]; truncado: boolean; maximo: number }>('/cambios/exportar', f),
  historial: (p: { esquema: string; tabla: string; idregistro: string }) => get<Historial>('/historial', p),
  eventos: (p: Params) => get<PaginaAuditoria<EventoFila>>('/eventos', p),
  usuarios: (q: string) => get<UsuarioBusqueda[]>('/usuarios', { q }),
  actividadUsuario: (id: number, p: { desde?: string; hasta?: string }) => get<ActividadUsuario>(`/usuarios/${id}/actividad`, p),
  misAccesos: () => get<MiAcceso[]>('/mis-accesos'),
  configuracion: () => get<ConfiguracionAuditoria>('/configuracion'),
  guardarTabla: (d: { esquema: string; tabla: string; activo: boolean; motivo?: string }) => put<unknown>('/configuracion/tablas', d),
  guardarParametros: (d: Record<string, string | number>) => put<unknown>('/configuracion/parametros', d),
  reinstalar: () => post<{ accion: string; tablas: number }[]>('/configuracion/reinstalar'),
  depurar: (dias?: number) => post<{ cambios: number; eventos: number; antesde: string }>('/configuracion/depurar', dias ? { dias } : {}),
};
