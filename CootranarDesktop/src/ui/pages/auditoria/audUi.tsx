/* eslint-disable react-refresh/only-export-components */
export * from '../gestion-humana/ghUi';

/** Fecha local "YYYY-MM-DDTHH:MM:SS" (hora Colombia, la entrega así el servidor) → "dd/mm/aaaa hh:mm:ss". */
export const fhs = (v: unknown) => {
  if (!v) return '—';
  const s = String(v);
  const [a, m, d] = s.slice(0, 10).split('-');
  return `${d}/${m}/${a} ${s.slice(11, 19)}`;
};

export const EVENTO_TXT: Record<string, string> = {
  LOGIN: 'Inicio de sesión', LOGIN_FALLIDO: 'Intento fallido', LOGOUT: 'Cierre de sesión', CAMBIO_PASSWORD: 'Cambio de contraseña',
  RECUPERACION_PASSWORD: 'Recuperación de contraseña', RESTABLECER_PASSWORD: 'Contraseña restablecida',
  CONFIGURACION_AUDITORIA: 'Configuración de auditoría', DEPURACION_AUDITORIA: 'Depuración de auditoría', EXPORTACION: 'Exportación de auditoría',
};

/** Valor de un campo auditado como texto legible. */
export function valorTexto(v: unknown): string {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'boolean') return v ? 'Sí' : 'No';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

/** Navegador y sistema resumidos del User-Agent. */
export function agenteCorto(ua?: string | null) {
  if (!ua) return '—';
  const nav = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Otro';
  const so = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return so ? `${nav} · ${so}` : nav;
}
