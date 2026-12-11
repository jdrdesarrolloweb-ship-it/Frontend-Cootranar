import { useQuery } from '@tanstack/react-query';
import { auditoriaApi } from '../../../infrastructure/services/auditoriaApi';
import { EVENTO_TXT, agenteCorto, fhs } from '../auditoria/audUi';

/**
 * Últimos accesos de la propia cuenta (inicios de sesión, intentos fallidos, cambios de contraseña),
 * para que cada usuario detecte si alguien más usó su cuenta.
 */
export function MisAccesos({ colors }: { colors: { title: string; textMuted: string; border: string; bgInner: string } }) {
  const q = useQuery({ queryKey: ['auditoria', 'mis-accesos'], queryFn: auditoriaApi.misAccesos, retry: false });
  if (q.isError) return null; // la auditoría no está instalada: no se muestra la sección
  const filas = q.data ?? [];
  const fallidos = filas.filter((e) => !e.exito).length;
  return (
    <div style={{ marginTop: 28, border: `1px solid ${colors.border}`, borderRadius: 12, padding: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
        <span className="material-symbols-outlined" style={{ fontSize: 20, color: colors.title }}>history</span>
        <h4 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: colors.title }}>Mis últimos accesos</h4>
      </div>
      <p style={{ margin: '0 0 12px', fontSize: 12.5, color: colors.textMuted }}>
        Si ve un acceso que no reconoce, cambie su contraseña y avise al administrador.
        {fallidos > 0 && <b> Hay {fallidos} intento(s) fallido(s) en la lista.</b>}
      </p>
      {q.isLoading ? <div style={{ fontSize: 13, color: colors.textMuted }}>Cargando…</div> : filas.length === 0 ? (
        <div style={{ fontSize: 13, color: colors.textMuted }}>Aún no hay accesos registrados.</div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 480 }}>
            <thead>
              <tr style={{ color: colors.textMuted, fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.06em', textAlign: 'left' }}>
                <th style={{ padding: '6px 8px' }}>Fecha</th><th style={{ padding: '6px 8px' }}>Evento</th>
                <th style={{ padding: '6px 8px' }}>IP</th><th style={{ padding: '6px 8px' }}>Navegador</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((e) => (
                <tr key={e.idevento} style={{ borderTop: `1px solid ${colors.border}`, color: colors.title }}>
                  <td style={{ padding: '7px 8px', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{fhs(e.fecha).slice(0, 16)}</td>
                  <td style={{ padding: '7px 8px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 600, color: e.exito ? colors.title : '#dc2626' }}>
                      <span className="material-symbols-outlined" style={{ fontSize: 16 }}>{e.exito ? 'check_circle' : 'error'}</span>
                      {EVENTO_TXT[e.tipo] ?? e.tipo}
                    </span>
                  </td>
                  <td style={{ padding: '7px 8px' }}>{e.ip ?? '—'}</td>
                  <td style={{ padding: '7px 8px' }} title={e.agente ?? ''}>{agenteCorto(e.agente)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
