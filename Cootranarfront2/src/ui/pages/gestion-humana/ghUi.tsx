import React, { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { gh, type Area, type Cargo, type Catalogos, type EmpleadoFila, type Paginado, type Turno, type ConductoresPesv } from '../../../infrastructure/services/gestionHumanaApi';
import { archivosApi } from '../../../infrastructure/services/vehiculosApi';
import { httpClient } from '../../../infrastructure/api/httpClient';
import { useAuth } from '../../hooks/useAuth';
import { useNavigate } from 'react-router-dom';
import { Badge, Btn, errorMsg, inputStyle } from '../contabilidad/contUi';

export * from '../contabilidad/contUi';

/** Fecha sin hora (YYYY-MM-DD o timestamp) → dd/mm/aaaa, sin desfase de zona horaria. */
export const fd = (v: unknown) => {
  if (!v) return '—';
  const s = String(v).slice(0, 10);
  const [a, m, d] = s.split('-');
  return a && m && d ? `${d}/${m}/${a}` : s;
};

/** Etiqueta legible de un código (OBRA_LABOR → Obra labor). */
export const etiqueta = (codigo: unknown) => {
  const s = String(codigo ?? '');
  return ETIQUETAS[s] ?? (s ? s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ') : '—');
};
const ETIQUETAS: Record<string, string> = {
  FIJO: 'Término fijo', INDEFINIDO: 'Término indefinido', OBRA_LABOR: 'Obra o labor', APRENDIZAJE: 'Aprendizaje', PRACTICAS: 'Prácticas',
  COMPLETA: 'Tiempo completo', MEDIO_TIEMPO: 'Medio tiempo', TIEMPO_PARCIAL: 'Tiempo parcial',
  SIN_CONTRATO: 'Sin contrato', SIN_JUSTA_CAUSA: 'Sin justa causa', JUSTA_CAUSA: 'Justa causa', MUTUO_ACUERDO: 'Mutuo acuerdo',
  PERIODO_PRUEBA: 'Período de prueba', FIN_OBRA: 'Fin de la obra', PENSION: 'Pensión', OTROSI: 'Otrosí', PRORROGA: 'Prórroga',
  TECNICO: 'Técnico', TECNOLOGO: 'Tecnólogo', ESPECIALIZACION: 'Especialización', MAESTRIA: 'Maestría',
  CONYUGE: 'Cónyuge', DOCUMENTO_IDENTIDAD: 'Documento de identidad', HOJA_VIDA: 'Hoja de vida',
  CERTIFICADO_ESTUDIO: 'Certificado de estudio', CERTIFICADO_LABORAL: 'Certificado laboral', EXAMEN_MEDICO: 'Examen médico',
  LICENCIA_CONDUCCION: 'Licencia de conducción', AFILIACION_SEGURIDAD_SOCIAL: 'Afiliación seguridad social',
  CERTIFICADO_BANCARIO: 'Certificado bancario', CONTRATO_FIRMADO: 'Contrato firmado', CITA_MEDICA: 'Cita médica',
  VOTACION: 'Votación', UNION_LIBRE: 'Unión libre', NOMINA: 'Nómina',
  PSICOSENSOMETRICO: 'Psicosensométrico', PRUEBA_TEORICA: 'Prueba teórica', PRUEBA_PRACTICA: 'Prueba práctica',
  APTO_RESTRICCIONES: 'Apto con restricciones', NO_APTO: 'No apto', PRE_DESPACHO: 'Pre-despacho', POST_SINIESTRO: 'Post-siniestro',
  SIN_DANOS: 'Sin daños', SOLO_DANOS: 'Solo daños', SALIDA_VIA: 'Salida de vía', EN_INVESTIGACION: 'En investigación',
  ACUERDO_PAGO: 'Acuerdo de pago', SALIDA_ANTICIPADA: 'Salida anticipada', SIN_HOJA_DE_VIDA: 'Sin hoja de vida',
  // SG-SST
  INGRESO: 'Ingreso', PERIODICO: 'Periódico', EGRESO: 'Egreso', POST_INCAPACIDAD: 'Post-incapacidad', CAMBIO_OCUPACION: 'Cambio de ocupación',
  APLAZADO: 'Aplazado', ACCIDENTE: 'Accidente de trabajo', INCIDENTE: 'Incidente', ENFERMEDAD_LABORAL: 'Enfermedad laboral',
  LEVE: 'Leve', GRAVE: 'Grave', MORTAL: 'Mortal', EPP: 'EPP', DOTACION: 'Dotación',
  NUEVO: 'Nuevo', REPOSICION: 'Reposición', DETERIORO: 'Deterioro', PERDIDA: 'Pérdida',
  SIN_EXAMEN: 'Sin examen', ENTREGADA: 'Entregada', VENCIDA: 'Vencida', NO_APLICA: 'No aplica',
  // Selección
  ABIERTA: 'Abierta', CERRADA: 'Cerrada', CANCELADA: 'Cancelada',
  RECIBIDA: 'Recibida', PRESELECCION: 'Preselección', ENTREVISTA: 'Entrevista', PRUEBAS: 'Pruebas',
  VERIFICACION: 'Verificación', SELECCIONADO: 'Seleccionado', CONTRATADO: 'Contratado', DESCARTADO: 'Descartado',
  REFERIDO: 'Referido', BOLSA_EMPLEO: 'Bolsa de empleo', SPE: 'SPE', REDES: 'Redes sociales', PAGINA_WEB: 'Página web', ESPONTANEA: 'Espontánea', OTRA: 'Otra',
  // Disciplinario
  ABIERTO: 'Abierto', CITADO: 'Citado a descargos', DESCARGOS: 'En descargos', DECIDIDO: 'Decidido', IMPUGNADO: 'Impugnado',
  ARCHIVO: 'Archivo', LLAMADO_ATENCION: 'Llamado de atención', SUSPENSION: 'Suspensión', MULTA: 'Multa', TERMINACION: 'Terminación justa causa',
  CONFIRMA: 'Confirma', MODIFICA: 'Modifica', REVOCA: 'Revoca',
  // Desempeño y Capacitación
  BORRADOR: 'Borrador', FINALIZADA: 'Finalizada',
  SOBRESALIENTE: 'Sobresaliente', SATISFACTORIO: 'Satisfactorio', POR_MEJORAR: 'Por mejorar', INSUFICIENTE: 'Insuficiente',
  PROGRAMADA: 'Programada', REALIZADA: 'Realizada', SEGURIDAD_VIAL: 'Seguridad vial', SST: 'SG-SST', INDUCCION: 'Inducción', FORMACION: 'Formación',
  // Trámites
  RETIRO: 'Retiro',
  // Comités y convivencia
  CONVIVENCIA: 'Convivencia laboral', COPASST: 'COPASST', VIGIA_SST: 'Vigía de SST', BRIGADA: 'Brigada de emergencias', EMPLEADOR: 'Empleador', TRABAJADORES: 'Trabajadores',
  PRINCIPAL: 'Principal', SUPLENTE: 'Suplente', PRESIDENTE: 'Presidente', SECRETARIO: 'Secretario', ORDINARIA: 'Ordinaria', EXTRAORDINARIA: 'Extraordinaria',
  PERSECUCION: 'Persecución', DISCRIMINACION: 'Discriminación', ENTORPECIMIENTO: 'Entorpecimiento', INEQUIDAD: 'Inequidad', DESPROTECCION: 'Desprotección',
  ACOSO_SEXUAL: 'Acoso sexual', EN_EXAMEN: 'En examen', ESCUCHA: 'Escucha de las partes', PLAN_MEJORA: 'Plan de mejora',
  ACUERDO_CUMPLIDO: 'Acuerdo cumplido', SIN_ACUERDO: 'Sin acuerdo', INCUMPLIMIENTO: 'Incumplimiento', DESISTIMIENTO: 'Desistimiento',
  NO_COMPETENCIA: 'No competencia (remitida)', NO_ACOSO: 'No constituye acoso', CUMPLIDO: 'Cumplido', INCUMPLIDO: 'Incumplido', CANCELADO: 'Cancelado',
  SIN_COMITE: 'Sin comité', PERIODO_VENCIDO: 'Período vencido', PERIODO_POR_VENCER: 'Período por vencer', SIN_REUNION: 'Sin reunión',
  COMPROMISO_VENCIDO: 'Compromiso vencido', QUEJA_REMITIR: 'Remitir queja', QUEJA_VENCIDA: 'Queja vencida', QUEJA_ETAPA: 'Etapa vencida',
  // Planeación SST
  PLANEAR: 'Planear', HACER: 'Hacer', VERIFICAR: 'Verificar', ACTUAR: 'Actuar', EJECUTADA: 'Ejecutada', REPROGRAMADA: 'Reprogramada',
  BIOLOGICO: 'Biológico', FISICO: 'Físico', QUIMICO: 'Químico', PSICOSOCIAL: 'Psicosocial', BIOMECANICO: 'Biomecánico',
  CONDICIONES_SEGURIDAD: 'Condiciones de seguridad', FENOMENOS_NATURALES: 'Fenómenos naturales',
  NO_ACEPTABLE: 'No aceptable', NO_ACEPTABLE_CONTROL: 'No aceptable o con control', MEJORABLE: 'Mejorable', ACEPTABLE: 'Aceptable',
  CUMPLE: 'Cumple', NO_CUMPLE: 'No cumple', CRITICO: 'Crítico', MODERADAMENTE_ACEPTABLE: 'Moderadamente aceptable',
  // Bienestar
  RECREACION: 'Recreación', DEPORTE: 'Deporte', CULTURA: 'Cultura', SALUD: 'Salud', FAMILIA: 'Familia', RECONOCIMIENTO: 'Reconocimiento',
  CELEBRACION: 'Celebración', CONDICIONES: 'Condiciones de trabajo', LIDERAZGO: 'Liderazgo', COMUNICACION: 'Comunicación',
  TRABAJO_EN_EQUIPO: 'Trabajo en equipo', SEGURIDAD: 'Seguridad', COMPENSACION: 'Compensación', PERTENENCIA: 'Pertenencia',
  COMENTARIOS: 'Comentarios', DESARROLLO: 'Desarrollo',
  // Expediente, contratos y aprobaciones
  AUTORIZACION_DATOS: 'Autorización de datos personales', FALTANTE: 'Faltante', POR_VERIFICAR: 'Por verificar', POR_VENCER: 'Por vencer', ENTREGADO: 'Entregado',
  ROJO: 'Faltan documentos', AMARILLO: 'Por revisar', VERDE: 'Completo', EN_VACACIONES: 'En vacaciones', EN_LICENCIA: 'En licencia', SUSPENDIDO: 'Suspendido',
  CUENTA_PAGO: 'Cuenta de pago', CONTRATO: 'Contrato sobre las plazas', DATOS: 'Datos del trabajador',
  PLAZO: 'Fin del contrato', PRUEBA: 'Período de prueba', SIN_FIRMA: 'Sin firma', MAXIMO_LEGAL: 'Máximo legal',
  APROBADO: 'Aprobado', REEMPLAZADO: 'Reemplazado', MEJOR_OFERTA: 'Mejor oferta', CLIMA_LABORAL: 'Clima laboral', CARGA_LABORAL: 'Carga laboral',
  DECISION_EMPRESA: 'Decisión de la empresa',
};

const TONO: Record<string, 'green' | 'red' | 'blue' | 'amber' | 'gray'> = {
  ACTIVO: 'green', VIGENTE: 'green', APROBADA: 'green', RETIRADO: 'gray', TERMINADO: 'gray', SIN_CONTRATO: 'amber',
  ANULADO: 'red', ANULADA: 'red', RECHAZADA: 'red', SOLICITADA: 'amber', VENCIDO: 'red', PREAVISO_VENCIDO: 'red', POR_VENCER: 'amber',
  HABILITADO: 'green', ALERTA: 'amber', INHABILITADO: 'red', LISTO: 'green', BLOQUEADO: 'red', SIN_HOJA_DE_VIDA: 'amber',
  APTO: 'green', APTO_RESTRICCIONES: 'amber', APLAZADO: 'amber', NO_APTO: 'red', NEGATIVO: 'green', POSITIVO: 'red',
  PENDIENTE: 'amber', ACUERDO_PAGO: 'blue', PAGADO: 'green', IMPUGNADO: 'amber', EXONERADO: 'gray', EN_INVESTIGACION: 'amber', CERRADO: 'gray',
  CUMPLIDO: 'green', RETARDO: 'amber', SALIDA_ANTICIPADA: 'amber', INCOMPLETO: 'amber', AUSENTE: 'red', JUSTIFICADO: 'blue',
  SIN_DANOS: 'gray', SOLO_DANOS: 'amber', HERIDOS: 'red', FATAL: 'red',
  LEVE: 'amber', GRAVE: 'red', MORTAL: 'red', SIN_EXAMEN: 'red', ENTREGADA: 'green', VENCIDA: 'red', NO_APLICA: 'gray',
  ABIERTA: 'green', CERRADA: 'gray', CANCELADA: 'red',
  RECIBIDA: 'gray', PRESELECCION: 'blue', ENTREVISTA: 'blue', PRUEBAS: 'blue', VERIFICACION: 'amber', EXAMEN_MEDICO: 'amber', SELECCIONADO: 'green', CONTRATADO: 'green', DESCARTADO: 'red',
  ABIERTO: 'blue', CITADO: 'amber', DESCARGOS: 'amber', DECIDIDO: 'blue',
  ARCHIVO: 'gray', LLAMADO_ATENCION: 'amber', SUSPENSION: 'red', MULTA: 'amber', TERMINACION: 'red',
  CONFIRMA: 'blue', MODIFICA: 'amber', REVOCA: 'green',
  BORRADOR: 'gray', FINALIZADA: 'green',
  SOBRESALIENTE: 'green', SATISFACTORIO: 'blue', POR_MEJORAR: 'amber', INSUFICIENTE: 'red',
  PROGRAMADA: 'blue', REALIZADA: 'green',
  EJECUTADA: 'green', REPROGRAMADA: 'amber', INCUMPLIDO: 'red', CANCELADO: 'gray',
  CUMPLE: 'green', NO_CUMPLE: 'red', CRITICO: 'red', MODERADAMENTE_ACEPTABLE: 'amber', ACEPTABLE: 'green',
  ORDINARIA: 'blue', EXTRAORDINARIA: 'amber',
  FALTANTE: 'red', POR_VERIFICAR: 'blue', ENTREGADO: 'green', ROJO: 'red', AMARILLO: 'amber', VERDE: 'green', EN_VACACIONES: 'blue', EN_LICENCIA: 'blue', SUSPENDIDO: 'red',
  PLAZO: 'amber', PRUEBA: 'blue', SIN_FIRMA: 'red', MAXIMO_LEGAL: 'red', APROBADO: 'green', REEMPLAZADO: 'gray',
};
export function Estado({ v }: { v: string | null | undefined }) {
  return <Badge tone={TONO[String(v)] ?? 'gray'}>{etiqueta(v)}</Badge>;
}

/** Gestión Humana y Dirección GH editan; el Contador solo consulta. */
export function usePuedeGestionar() {
  const { user } = useAuth();
  const roles = [user?.rolActivo, user?.nombrerol].filter(Boolean) as string[];
  return roles.some((r) => r === 'ADMINISTRADOR' || r === 'GESTION_HUMANA' || r === 'DIRECTOR_GH');
}

/** Roles frente a Gestión Humana: gestiona, director, SST, líder PESV, comité convivencia, jefe, lector o solo despacho. */
export function useRolGh() {
  const { user } = useAuth();
  const roles = [user?.rolActivo, user?.nombrerol].filter(Boolean) as string[];
  const admin = roles.includes('ADMINISTRADOR');
  const directorGh = admin || roles.includes('DIRECTOR_GH');
  const gestiona = directorGh || roles.includes('GESTION_HUMANA');
  const sst = gestiona || roles.includes('SST');
  const liderPesv = admin || roles.includes('LIDER_PESV');
  const comiteConvivencia = roles.includes('COMITE_CONVIVENCIA');
  const jefe = roles.includes('JEFE');
  const lector = gestiona || sst || liderPesv || jefe || roles.includes('CONTADOR');
  return { gestiona, directorGh, sst, liderPesv, comiteConvivencia, jefe, lector, soloDespacho: !lector };
}

/** Fechas ISO (YYYY-MM-DD) sin zona horaria. */
export const sumarDiasISO = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const lunesISO = (iso: string) => sumarDiasISO(iso, -((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7));
export const DIAS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
/** 'YYYY-MM-DDTHH:MM' → dd/mm/aaaa HH:MM */
export const fh = (v: unknown) => (v ? `${fd(v)} ${String(v).slice(11, 16)}` : '—');
/** Horas con un decimal. */
export const hh = (v: unknown) => `${(Math.round((Number(v) || 0) * 10) / 10).toLocaleString('es-CO')} h`;

export function useCatalogos() {
  return useQuery({ queryKey: ['gh', 'catalogos'], queryFn: () => gh.get<Catalogos>('/catalogos'), staleTime: 3600_000 });
}
export function usePlantillas(activos = false) {
  return useQuery({ queryKey: ['gh', 'turnos', 'plantillas', activos], queryFn: () => gh.get<Turno[]>('/turnos/plantillas', { activos: activos || undefined }) });
}
/** Conductores (con su habilitación PESV de hoy) para elegir en los registros del PESV. */
export function useConductores() {
  return useQuery({ queryKey: ['gh', 'pesv', 'conductores', 'lista'], queryFn: () => gh.get<ConductoresPesv>('/pesv/conductores'), staleTime: 60_000 });
}
export function ConductorSelect({ value, onChange, vacio = 'Seleccione el conductor…' }: { value: number | string | null | undefined; onChange: (id: string) => void; vacio?: string }) {
  const q = useConductores();
  return <Select value={value ?? ''} onChange={onChange} vacio={vacio}
    opciones={(q.data?.conductores ?? []).map((c) => ({ value: c.idempleado, label: `${c.nombrecompleto} · ${c.documento}` }))} />;
}
export function useAreas(activas = false) {
  return useQuery({ queryKey: ['gh', 'areas', activas], queryFn: () => gh.get<Area[]>('/areas', { activas: activas || undefined }) });
}
export function useCargos(activos = false) {
  return useQuery({ queryKey: ['gh', 'cargos', activos], queryFn: () => gh.get<Cargo[]>('/cargos', { activos: activos || undefined }) });
}

export function Select({ value, onChange, opciones, vacio, disabled }: {
  value: string | number | null | undefined; onChange: (v: string) => void; disabled?: boolean;
  opciones: (string | { value: string | number; label: string })[]; vacio?: string;
}) {
  return (
    <select value={value ?? ''} onChange={(e) => onChange(e.target.value)} disabled={disabled} style={inputStyle}>
      {vacio !== undefined && <option value="">{vacio}</option>}
      {opciones.map((o) => typeof o === 'string'
        ? <option key={o} value={o}>{etiqueta(o)}</option>
        : <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export const Input = (p: React.InputHTMLAttributes<HTMLInputElement>) => <input {...p} style={{ ...inputStyle, ...p.style }} />;
export const TextoLargo = (p: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea rows={3} {...p} style={{ ...inputStyle, resize: 'vertical', ...p.style }} />;

export function Check({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#334155', cursor: disabled ? 'default' : 'pointer' }}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} /> {label}
    </label>
  );
}

/** Abre un archivo guardado en Supabase con URL firmada. */
export async function abrirArchivo(url: string) {
  try {
    const res = await archivosApi.obtenerUrlFirmada(url);
    window.open(res.data?.data?.url || url, '_blank', 'noopener');
  } catch {
    window.open(url, '_blank', 'noopener');
  }
}
export function VerArchivo({ url, texto = 'Ver' }: { url?: string | null; texto?: string }) {
  if (!url) return <span style={{ color: '#94a3b8' }}>—</span>;
  return <Btn small variant="ghost" icon="attach_file" onClick={() => abrirArchivo(url)}>{texto}</Btn>;
}

/** Carga un archivo y entrega la URL; muestra el nombre del archivo cargado. */
export function SubirArchivo({ value, onChange, propio, idempleado, etiquetaBtn = 'Adjuntar soporte' }: {
  value: string | null | undefined; onChange: (url: string | null) => void; propio?: boolean; idempleado?: number; etiquetaBtn?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [nombre, setNombre] = useState('');
  const [error, setError] = useState('');
  const elegir = async (f: File | undefined) => {
    if (!f) return;
    setError(''); setSubiendo(true);
    try {
      const r = await gh.subir(f, { propio, idempleado });
      setNombre(r.nombre); onChange(r.url);
    } catch (e) {
      setError(errorMsg(e, 'No se pudo cargar el archivo'));
    } finally {
      setSubiendo(false);
      if (ref.current) ref.current.value = '';
    }
  };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
      <input ref={ref} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" hidden onChange={(e) => elegir(e.target.files?.[0])} />
      <Btn small variant="secondary" icon={subiendo ? 'hourglass_top' : 'upload_file'} disabled={subiendo} onClick={() => ref.current?.click()}>
        {subiendo ? 'Cargando…' : value ? 'Reemplazar' : etiquetaBtn}
      </Btn>
      {value && <>
        <VerArchivo url={value} texto={nombre || 'Ver archivo'} />
        <Btn small variant="ghost" icon="close" title="Quitar" onClick={() => { onChange(null); setNombre(''); }} />
      </>}
      {error && <span style={{ color: '#b91c1c', fontSize: 12 }}>{error}</span>}
    </div>
  );
}

/** Buscador de empleados (nombre o documento). */
export function EmpleadoPicker({ value, onChange, estado, placeholder = 'Buscar empleado (nombre o documento)…' }: {
  value: { idempleado: number; nombrecompleto: string } | null;
  onChange: (e: EmpleadoFila | null) => void; estado?: string; placeholder?: string;
}) {
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  const [abierto, setAbierto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const t = setTimeout(() => setQ(texto.trim()), 250); return () => clearTimeout(t); }, [texto]);
  useEffect(() => {
    const fuera = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setAbierto(false); };
    document.addEventListener('mousedown', fuera);
    return () => document.removeEventListener('mousedown', fuera);
  }, []);
  const r = useQuery({
    queryKey: ['gh', 'empleados', 'picker', q, estado],
    queryFn: () => gh.get<Paginado<EmpleadoFila>>('/empleados', { q, estado, limit: 8 }),
    enabled: abierto,
  });
  if (value) {
    return (
      <div style={{ ...inputStyle, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ fontWeight: 600 }}>{value.nombrecompleto}</span>
        <Btn small variant="ghost" icon="close" title="Cambiar" onClick={() => onChange(null)} />
      </div>
    );
  }
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <input value={texto} placeholder={placeholder} style={inputStyle}
        onChange={(e) => { setTexto(e.target.value); setAbierto(true); }} onFocus={() => setAbierto(true)} />
      {abierto && (
        <div style={{ position: 'absolute', zIndex: 30, top: '100%', left: 0, right: 0, background: 'white', border: '1px solid #e2e8f0', borderRadius: 8, boxShadow: '0 8px 24px rgba(15,23,42,.12)', marginTop: 4, maxHeight: 280, overflowY: 'auto' }}>
          {r.isLoading ? <div style={{ padding: 10, fontSize: 13, color: '#64748b' }}>Buscando…</div>
            : !r.data?.items.length ? <div style={{ padding: 10, fontSize: 13, color: '#64748b' }}>Sin resultados</div>
              : r.data.items.map((e) => (
                <button key={e.idempleado} type="button" onClick={() => { onChange(e); setTexto(''); setAbierto(false); }}
                  style={{ display: 'block', width: '100%', textAlign: 'left', padding: '8px 12px', border: 'none', background: 'white', cursor: 'pointer', fontFamily: 'inherit', borderBottom: '1px solid #f1f5f9' }}>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{e.nombrecompleto}</div>
                  <div style={{ fontSize: 11.5, color: '#64748b' }}>{e.tipodocumento} {e.documento} · {e.cargo ?? 'Sin cargo'} · {etiqueta(e.estado)}</div>
                </button>
              ))}
        </div>
      )}
    </div>
  );
}

/** Lista de avisos devueltos por el backend (no bloquean la operación). */
export function Avisos({ avisos }: { avisos?: string[] | null }) {
  if (!avisos?.length) return null;
  return (
    <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '10px 14px', margin: '10px 0', fontSize: 13, color: '#92400e' }}>
      <b style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>warning</span>Tenga en cuenta</b>
      <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>{avisos.map((a) => <li key={a}>{a}</li>)}</ul>
    </div>
  );
}

/** Título de página con ícono y acciones a la derecha. */
/** Botón de encabezado que lleva a una página relacionada (registro propio, no pestaña). */
export function IrA({ ruta, icono, children }: { ruta: string; icono: string; children: React.ReactNode }) {
  const nav = useNavigate();
  return <Btn variant="secondary" icon={icono} onClick={() => nav(ruta)}>{children}</Btn>;
}

export function Encabezado({ icono, titulo, subtitulo, children }: { icono: string; titulo: string; subtitulo?: string; children?: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span className="material-symbols-outlined" style={{ fontSize: 30, color: '#0D3B8E', background: '#e0e7ff', borderRadius: 10, padding: 8 }}>{icono}</span>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#0f172a' }}>{titulo}</h1>
          {subtitulo && <p style={{ margin: '2px 0 0', fontSize: 13, color: '#64748b' }}>{subtitulo}</p>}
        </div>
      </div>
      {children && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{children}</div>}
    </div>
  );
}

/** Saldo de vacaciones en tarjetas pequeñas. */
export function SaldoVacacionesView({ s }: { s?: { contratoVigente: boolean; causados: number; disfrutados: number; programados: number; solicitados: number; compensados: number; pendientes: number; fechaingreso?: string } | null }) {
  if (!s) return null;
  if (!s.contratoVigente) return <p style={{ fontSize: 13, color: '#64748b' }}>Sin contrato vigente: no hay saldo de vacaciones.</p>;
  const items: [string, number, string][] = [
    ['Causados', s.causados, '#0D3B8E'], ['Disfrutados', s.disfrutados, '#475569'], ['Programados', s.programados, '#475569'],
    ['Compensados', s.compensados, '#475569'], ['Solicitados', s.solicitados, '#b45309'], ['Pendientes', s.pendientes, s.pendientes < 0 ? '#b91c1c' : '#15803d'],
  ];
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 8 }}>
      {items.map(([l, v, c]) => (
        <div key={l} style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: '8px 10px', background: 'white' }}>
          <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>{l}</div>
          <div style={{ fontSize: 20, fontWeight: 800, color: c }}>{v.toLocaleString('es-CO', { maximumFractionDigits: 2 })}</div>
        </div>
      ))}
      {s.fechaingreso && <div style={{ gridColumn: '1 / -1', fontSize: 12, color: '#64748b' }}>Días hábiles. Ingreso: {fd(s.fechaingreso)}. Solicitados = pendientes de aprobación (no descuentan aún).</div>}
    </div>
  );
}

/** Ciudades activas (para residencia del empleado y lugar de trabajo del contrato). */
export function useCiudades() {
  return useQuery({
    queryKey: ['gh', 'ciudades'],
    staleTime: 3600_000,
    queryFn: async () => {
      const r = await httpClient.get('/ciudades/activas', { params: { limit: 1000 } });
      const lista = r.data?.data?.ciudades ?? r.data?.ciudades ?? r.data?.data ?? [];
      return (Array.isArray(lista) ? lista : []) as { idciudad: number; nombre: string }[];
    },
  });
}
