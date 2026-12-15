import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { gh } from '../../../infrastructure/services/gestionHumanaApi';
import { ROUTES } from '../../../shared/constants';
import { errorMsg, etiqueta, fd, money } from './ghUi';

interface Verificacion {
  valido: boolean; codigo: string; fechaexpedicion?: string; dirigidoa?: string; consalario?: boolean;
  empresa?: { razonsocial?: string; nit?: string; dv?: string };
  empleado?: { nombre: string; tipodocumento: string; documento: string };
  contratos?: { numero: string; tipo: string; cargo: string; area: string; fechainicio: string; fechafin: string | null; vigente: boolean; salario?: number; salariointegral?: boolean }[];
}

/** Oculta el documento salvo los 4 últimos dígitos (la página es pública). */
const ocultarDoc = (d?: string) => (d ? `${'•'.repeat(Math.max(0, d.length - 4))}${d.slice(-4)}` : '');

/**
 * Página pública (sin sesión) para que un banco, arrendador o entidad confirme que un
 * certificado laboral fue expedido por la cooperativa: /verificar-certificado/:codigo
 */
export function VerificarCertificadoPage() {
  const { codigo: param } = useParams();
  const navigate = useNavigate();
  const [codigo, setCodigo] = useState(param ?? '');
  const q = useQuery({
    queryKey: ['verificar-certificado', param], enabled: !!param, retry: false,
    queryFn: () => gh.get<Verificacion>(`/certificados/verificar/${encodeURIComponent(param!)}`),
  });
  const buscar = (e: React.FormEvent) => {
    e.preventDefault();
    const c = codigo.trim().toUpperCase();
    if (c) navigate(`${ROUTES.VERIFICAR_CERTIFICADO}/${c}`);
  };
  const v = q.data;

  return (
    <div style={{ minHeight: '100vh', background: '#f1f5f9', display: 'flex', justifyContent: 'center', padding: '48px 16px', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ width: '100%', maxWidth: 680 }}>
        <div style={{ background: '#fff', borderRadius: 12, boxShadow: '0 1px 3px rgba(0,0,0,.08)', padding: 28 }}>
          <h1 style={{ margin: 0, fontSize: 22, color: '#0D3B8E' }}>Verificación de certificado laboral</h1>
          <p style={{ color: '#475569', fontSize: 14 }}>Escriba el código de verificación impreso al pie del certificado.</p>
          <form onSubmit={buscar} style={{ display: 'flex', gap: 8 }}>
            <input value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} maxLength={12} placeholder="Código"
              aria-label="Código de verificación"
              style={{ flex: 1, padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: 15, letterSpacing: '0.08em' }} />
            <button type="submit" style={{ background: '#0D3B8E', color: '#fff', border: 0, borderRadius: 8, padding: '10px 18px', fontWeight: 600, cursor: 'pointer' }}>
              Verificar
            </button>
          </form>

          {q.isLoading && <p style={{ marginTop: 20 }}>Verificando…</p>}
          {q.error && <p style={{ marginTop: 20, color: '#dc2626' }}>{errorMsg(q.error, 'No se pudo verificar el código')}</p>}
          {v && !v.valido && (
            <div style={{ marginTop: 20, padding: 14, borderRadius: 8, background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b' }}>
              <b>Código {v.codigo} no encontrado.</b> El certificado no fue expedido por la cooperativa o el código está mal escrito.
            </div>
          )}
          {v?.valido && (
            <div style={{ marginTop: 20 }}>
              <div style={{ padding: 14, borderRadius: 8, background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#166534' }}>
                <b>Certificado auténtico.</b> Expedido por {v.empresa?.razonsocial ?? 'la cooperativa'}
                {v.empresa?.nit ? ` (NIT ${v.empresa.nit}${v.empresa.dv ? `-${v.empresa.dv}` : ''})` : ''} el {fd(v.fechaexpedicion)}.
              </div>
              <p style={{ fontSize: 14, marginTop: 16 }}>
                <b>Trabajador:</b> {v.empleado?.nombre} · {v.empleado?.tipodocumento} {ocultarDoc(v.empleado?.documento)}<br />
                <b>Dirigido a:</b> {v.dirigidoa ?? 'A quien interese'}
              </p>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: '#f8fafc', textAlign: 'left' }}>
                    <th style={{ padding: 6 }}>Cargo</th><th style={{ padding: 6 }}>Tipo</th><th style={{ padding: 6 }}>Inicio</th><th style={{ padding: 6 }}>Fin</th>
                    {v.consalario && <th style={{ padding: 6, textAlign: 'right' }}>Salario</th>}
                  </tr>
                </thead>
                <tbody>
                  {(v.contratos ?? []).map((k) => (
                    <tr key={k.numero} style={{ borderTop: '1px solid #e2e8f0' }}>
                      <td style={{ padding: 6 }}>{k.cargo}</td>
                      <td style={{ padding: 6 }}>{etiqueta(k.tipo)}</td>
                      <td style={{ padding: 6 }}>{fd(k.fechainicio)}</td>
                      <td style={{ padding: 6 }}>{k.vigente ? 'Vigente' : fd(k.fechafin)}</td>
                      {v.consalario && <td style={{ padding: 6, textAlign: 'right' }}>{money(k.salario ?? 0)}{k.salariointegral ? ' (integral)' : ''}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p style={{ fontSize: 12, color: '#64748b', marginTop: 12 }}>
                La información corresponde a la fecha de expedición; la vinculación pudo cambiar después.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
