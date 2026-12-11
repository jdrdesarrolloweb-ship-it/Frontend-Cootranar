/* eslint-disable react-refresh/only-export-components */
import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { Badge } from '../gestion-humana/ghUi';
import type { ConteoDia, Operacion } from '../../../infrastructure/services/auditoriaApi';

export * from '../gestion-humana/ghUi';

/** Roles con acceso a la auditoría y quién la configura. */
export function useRolAuditoria() {
  const { user } = useAuth();
  const roles = [user?.rolActivo, user?.nombrerol, ...(user?.roles ?? [])].filter(Boolean) as string[];
  const admin = roles.includes('ADMINISTRADOR');
  return { admin, consulta: admin || roles.includes('AUDITOR') || roles.includes('REVISOR_FISCAL') };
}

/** Fecha local "YYYY-MM-DDTHH:MM:SS" (hora Colombia, la entrega así el servidor) → "dd/mm/aaaa hh:mm:ss". */
export const fhs = (v: unknown) => {
  if (!v) return '—';
  const s = String(v);
  const [a, m, d] = s.slice(0, 10).split('-');
  return `${d}/${m}/${a} ${s.slice(11, 19)}`;
};

export const OPERACION_TXT: Record<Operacion, string> = { INSERT: 'Creación', UPDATE: 'Actualización', DELETE: 'Eliminación', TRUNCATE: 'Vaciado' };
const OPERACION_TONO: Record<Operacion, 'green' | 'blue' | 'red' | 'amber'> = { INSERT: 'green', UPDATE: 'blue', DELETE: 'red', TRUNCATE: 'red' };
export const OperacionBadge = ({ op }: { op: Operacion }) => <Badge tone={OPERACION_TONO[op] ?? 'gray'}>{OPERACION_TXT[op] ?? op}</Badge>;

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

// ── Gráficos ────────────────────────────────────────────────────────────────
// Paleta categórica validada (orden fijo): azul, naranja, aguamarina. Los textos van en tinta de texto.
const SERIES = [
  { clave: 'inserciones', nombre: 'Creaciones', color: '#257de0' },
  { clave: 'actualizaciones', nombre: 'Actualizaciones', color: '#f47230' },
  { clave: 'eliminaciones', nombre: 'Eliminaciones', color: '#00b894' },
] as const;
const TINTA = '#0f172a'; const TINTA2 = '#64748b'; const REJILLA = '#eef2f6';

const escalaBonita = (max: number) => {
  if (max <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((v) => v >= max) ?? max;
};
const diaCorto = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/** Columnas apiladas de cambios por día (creaciones, actualizaciones y eliminaciones), con tooltip y vista de tabla. */
export function CambiosPorDia({ dias }: { dias: ConteoDia[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const [tabla, setTabla] = useState(false);
  // El SVG usa el ancho real del contenedor: el texto conserva su tamaño en pantallas pequeñas.
  const caja = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(720);
  useEffect(() => {
    const el = caja.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [tabla]);
  const H = 220, M = { t: 12, r: 8, b: 26, l: 40 };
  const iw = W - M.l - M.r, ih = H - M.t - M.b;
  const totales = dias.map((d) => d.inserciones + d.actualizaciones + d.eliminaciones);
  const tope = escalaBonita(Math.max(1, ...totales));
  const paso = iw / Math.max(1, dias.length);
  const ancho = Math.max(4, Math.min(36, paso * 0.62));
  const y = (v: number) => (v / tope) * ih;
  const cadaN = Math.max(1, Math.ceil(dias.length / Math.max(2, Math.floor(iw / 56))));   // ~56px por etiqueta
  const marcas = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(tope * f));

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }} aria-label="Leyenda">
          {SERIES.map((s) => (
            <span key={s.clave} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: TINTA2, fontWeight: 600 }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: s.color }} />{s.nombre}
            </span>
          ))}
        </div>
        <button onClick={() => setTabla((v) => !v)} style={{ background: 'none', border: 'none', color: '#0D3B8E', fontWeight: 700, fontSize: 12, cursor: 'pointer', fontFamily: 'inherit' }}>
          {tabla ? 'Ver gráfico' : 'Ver tabla'}
        </button>
      </div>
      {tabla ? (
        <div style={{ overflowX: 'auto', maxHeight: 260 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
            <thead><tr style={{ color: TINTA2, textAlign: 'right' }}><th style={{ textAlign: 'left', padding: 6 }}>Día</th>{SERIES.map((s) => <th key={s.clave} style={{ padding: 6 }}>{s.nombre}</th>)}<th style={{ padding: 6 }}>Total</th></tr></thead>
            <tbody>{dias.map((d, i) => (
              <tr key={d.dia} style={{ borderTop: '1px solid #f1f5f9', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                <td style={{ textAlign: 'left', padding: 6 }}>{d.dia.split('-').reverse().join('/')}</td>
                {SERIES.map((s) => <td key={s.clave} style={{ padding: 6 }}>{d[s.clave].toLocaleString('es-CO')}</td>)}
                <td style={{ padding: 6, fontWeight: 700 }}>{totales[i].toLocaleString('es-CO')}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : (
        <div ref={caja} style={{ position: 'relative' }}>
          <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label="Cambios por día" style={{ display: 'block' }} onMouseLeave={() => setHover(null)}>
            {marcas.map((m) => (
              <g key={m}>
                <line x1={M.l} x2={W - M.r} y1={M.t + ih - y(m)} y2={M.t + ih - y(m)} stroke={m === 0 ? '#cbd5e1' : REJILLA} strokeWidth={1} />
                <text x={M.l - 6} y={M.t + ih - y(m) + 4} textAnchor="end" fontSize={10.5} fill={TINTA2}>{m.toLocaleString('es-CO')}</text>
              </g>
            ))}
            {dias.map((d, i) => {
              const cx = M.l + paso * i + paso / 2;
              let base = M.t + ih;
              const visibles = SERIES.filter((s) => d[s.clave] > 0);
              return (
                <g key={d.dia}>
                  <rect x={M.l + paso * i} y={M.t} width={paso} height={ih} fill={hover === i ? '#f1f5f9' : 'transparent'}
                    onMouseEnter={() => setHover(i)} />
                  {visibles.map((s, k) => {
                    const h = y(d[s.clave]);
                    const gap = k > 0 ? 2 : 0;           // separación de 2px entre segmentos
                    const alto = Math.max(1, h - gap);
                    const top = base - h;
                    const ultimo = k === visibles.length - 1;
                    base = top;
                    const r = ultimo ? Math.min(4, alto, ancho / 2) : 0;
                    const x0 = cx - ancho / 2, y0 = top, yb = top + alto;
                    const path = r
                      ? `M${x0},${yb} V${y0 + r} Q${x0},${y0} ${x0 + r},${y0} H${x0 + ancho - r} Q${x0 + ancho},${y0} ${x0 + ancho},${y0 + r} V${yb} Z`
                      : `M${x0},${yb} V${y0} H${x0 + ancho} V${yb} Z`;
                    return <path key={s.clave} d={path} fill={s.color} pointerEvents="none" />;
                  })}
                  {(i % cadaN === 0 || (i === dias.length - 1 && i % cadaN >= cadaN / 2)) && (
                    <text x={cx} y={H - 8} textAnchor="middle" fontSize={10.5} fill={TINTA2}>{diaCorto(d.dia)}</text>
                  )}
                </g>
              );
            })}
          </svg>
          {hover !== null && dias[hover] && (
            <div role="tooltip" style={{
              position: 'absolute', top: 4, pointerEvents: 'none',
              left: Math.min(W - 170, Math.max(0, M.l + paso * hover + paso / 2 + 12)),
              background: 'white', border: '1px solid #e2e8f0', borderRadius: 8, padding: '8px 10px', boxShadow: '0 6px 18px rgba(15,23,42,0.12)', fontSize: 12, minWidth: 150,
            }}>
              <div style={{ fontWeight: 800, color: TINTA, marginBottom: 4 }}>{dias[hover].dia.split('-').reverse().join('/')}</div>
              {SERIES.map((s) => (
                <div key={s.clave} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, color: TINTA2 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: s.color }} />{s.nombre}</span>
                  <b style={{ color: TINTA, fontVariantNumeric: 'tabular-nums' }}>{dias[hover][s.clave].toLocaleString('es-CO')}</b>
                </div>
              ))}
              <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #f1f5f9', marginTop: 4, paddingTop: 4, color: TINTA }}>
                <span>Total</span><b style={{ fontVariantNumeric: 'tabular-nums' }}>{totales[hover].toLocaleString('es-CO')}</b>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Barras horizontales de una sola serie con el valor al final (ranking). */
export function BarrasH({ filas, vacio = 'Sin datos en el período', onFila }: {
  filas: { etiqueta: string; valor: number; detalle?: string }[]; vacio?: string; onFila?: (i: number) => void;
}) {
  if (!filas.length) return <div style={{ padding: 20, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>{vacio}</div>;
  const max = Math.max(1, ...filas.map((f) => f.valor));
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      {filas.map((f, i) => {
        const contenido = (
          <>
            <span style={{ fontSize: 12.5, color: TINTA, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={f.etiqueta}>{f.etiqueta}</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ height: 12, width: `${Math.max(1.5, (f.valor / max) * 100)}%`, background: '#257de0', borderRadius: '0 4px 4px 0' }} />
              <span style={{ fontSize: 12, color: TINTA, fontWeight: 700, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                {f.valor.toLocaleString('es-CO')}{f.detalle && <span style={{ color: TINTA2, fontWeight: 500 }}> · {f.detalle}</span>}
              </span>
            </span>
          </>
        );
        const estilo: React.CSSProperties = { display: 'grid', gridTemplateColumns: 'minmax(110px, 38%) 1fr', alignItems: 'center', gap: 10, padding: '3px 4px', borderRadius: 6, textAlign: 'left' };
        return onFila ? (
          <button key={i} onClick={() => onFila(i)} title={`${f.etiqueta}: ${f.valor.toLocaleString('es-CO')}`}
            style={{ ...estilo, border: 'none', background: 'none', cursor: 'pointer', fontFamily: 'inherit', width: '100%' }}
            onMouseEnter={(e) => (e.currentTarget.style.background = '#f8fafc')} onMouseLeave={(e) => (e.currentTarget.style.background = 'none')}>
            {contenido}
          </button>
        ) : <div key={i} style={estilo} title={`${f.etiqueta}: ${f.valor.toLocaleString('es-CO')}`}>{contenido}</div>;
      })}
    </div>
  );
}
