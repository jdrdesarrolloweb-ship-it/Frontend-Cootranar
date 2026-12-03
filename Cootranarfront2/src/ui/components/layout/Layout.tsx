import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { useSidebar } from '../../context/SidebarContext';
import { usePermisos } from '../../context/PermisosContext';
import { useAuth } from '../../hooks/useAuth';
import { perfilApi } from '../../../infrastructure/services/perfilApi';
import { ROUTES } from '../../../shared/constants';
import { SonarGrid } from '@/components/ui/sonar-grid';

interface LayoutProps {
  children: ReactNode;
  hideHeader?: boolean;
  isLoading?: boolean;
}

export const Layout = ({ children, hideHeader, isLoading = false }: LayoutProps) => {
  const navigate = useNavigate();
  const { collapsed, isMobile, theme } = useSidebar();
  const { rolVistaPrevia, setRolVistaPrevia, roles, obtenerRutasEfectivas } = usePermisos();
  const { user, setUser } = useAuth();
  const ml = isMobile ? 0 : (collapsed ? 98 : 284);
  const isDark = theme === 'dark';

  useEffect(() => {
    const token = localStorage.getItem('authToken');
    if (token && user) {
      perfilApi.obtenerPerfil().then((perfil) => {
        if (perfil && (perfil.fotoperfil !== user.fotoperfil || perfil.nombre !== user.nombre)) {
          setUser({
            ...user,
            fotoperfil: perfil.fotoperfil || user.fotoperfil,
            nombre: perfil.nombre || user.nombre,
            apellido: perfil.apellido !== undefined ? perfil.apellido : user.apellido,
          });
        }
      }).catch(() => {});
    }
  }, []);

  return (
    <div
      className="flex h-screen overflow-hidden relative"
      style={{
        backgroundColor: isDark ? '#09090b' : '#f8fafc',
        color: isDark ? '#f8fafc' : '#0f172a',
        fontFamily: "'Plus Jakarta Sans', sans-serif",
        transition: 'background-color 0.25s ease, color 0.25s ease',
      }}
    >
      {/* Fondo interactivo SonarGrid */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <SonarGrid
          className="w-full h-full cursor-default"
          color={isDark ? 'rgba(96, 165, 250, 0.4)' : 'rgba(13, 59, 142, 0.25)'}
          spacing={28}
          dotRadius={1.4}
          baseOpacity={isDark ? 0.25 : 0.18}
          pingEvery={3.5}
          speed={240}
          ringWidth={95}
          amplitude={2.0}
          interactive={true}
        />
      </div>

      <Sidebar isLoading={isLoading} />
      {/* Main content area - scrollable */}
      <div
        className="flex-1 flex flex-col overflow-hidden relative"
        style={{
          marginLeft: `${ml}px`,
          width: isMobile ? '100%' : 'auto',
          transition: 'margin-left 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
        }}
      >
        {rolVistaPrevia && (
          <div className="bg-[#0D3B8E] text-white px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold shadow-sm z-40 shrink-0 border-b border-blue-950/30">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-base text-blue-200">visibility</span>
              <span>
                Vista previa activa como <strong className="uppercase tracking-wide underline decoration-blue-300">{rolVistaPrevia}</strong>
                <span className="hidden sm:inline font-normal text-blue-100/90"> (tu rol real sigue siendo ADMINISTRADOR)</span>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={rolVistaPrevia}
                onChange={(e) => {
                  const nuevoRol = e.target.value;
                  setRolVistaPrevia(nuevoRol);
                  const rutas = obtenerRutasEfectivas(nuevoRol);
                  navigate(rutas[0] || ROUTES.DASHBOARD);
                }}
                aria-label="Cambiar rol de vista previa"
                className="h-7 px-2 rounded-md bg-white/15 hover:bg-white/20 text-white text-xs font-semibold border border-white/25 outline-none cursor-pointer"
              >
                {roles
                  .filter((r) => r.nombre !== 'ADMINISTRADOR')
                  .map((r) => (
                    <option key={r.idrol} value={r.nombre} className="text-slate-900 bg-white">
                      Ver como: {r.nombre}
                    </option>
                  ))}
              </select>

              <button
                type="button"
                onClick={() => navigate(ROUTES.PERMISOS_ROLES)}
                className="px-2.5 py-1 rounded-md bg-white/15 hover:bg-white/25 text-white text-xs font-semibold border border-white/20 cursor-pointer"
              >
                Permisos
              </button>

              <button
                type="button"
                onClick={() => {
                  setRolVistaPrevia(null);
                  navigate(ROUTES.PERMISOS_ROLES);
                }}
                className="flex items-center gap-1 px-3 py-1 rounded-md bg-white hover:bg-blue-50 text-[#0D3B8E] text-xs font-bold cursor-pointer shadow-xs"
              >
                <span className="material-symbols-outlined text-sm">logout</span>
                Volver a Administrador
              </button>
            </div>
          </div>
        )}

        {!hideHeader && <Header />}
        
        {/* Main scrollable viewport */}
        <div
          className="flex-1 overflow-y-auto flex flex-col justify-between"
          style={{ minHeight: 0 }}
        >
          {/* Main page content */}
          <main
            style={{
              flex: '1 0 auto',
              padding: isMobile ? '12px 14px 24px' : '16px 32px 32px',
              display: 'flex',
              flexDirection: 'column',
              gap: '20px',
            }}
          >
            {children}
          </main>

          {/* Modern Clean Footer */}
          <footer
            style={{
              flexShrink: 0,
              padding: isMobile ? '16px 14px' : '16px 32px',
              borderTop: isDark ? '1px solid rgba(255, 255, 255, 0.05)' : '1px solid rgba(0, 0, 0, 0.05)',
              backgroundColor: isDark ? 'rgba(9, 9, 11, 0.8)' : 'rgba(248, 250, 252, 0.8)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              display: 'flex',
              flexDirection: isMobile ? 'column' : 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: isMobile ? '10px' : '16px',
              transition: 'background-color 0.25s ease, border-color 0.25s ease',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  backgroundColor: '#22c55e',
                  boxShadow: '0 0 8px rgba(34, 197, 94, 0.6)',
                }}
              />
              <p
                style={{
                  color: isDark ? '#71717a' : '#94a3b8',
                  fontSize: '12px',
                  fontWeight: 500,
                  letterSpacing: '-0.01em',
                  margin: 0,
                }}
              >
                © 2026 <strong style={{ color: isDark ? '#cbd5e1' : '#475569', fontWeight: 600 }}>COOTRANAR R.L.</strong> · Sistema de Gestión y Despachos
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  color: isDark ? '#52525b' : '#94a3b8',
                  backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#e2e8f0',
                  padding: '2px 8px',
                  borderRadius: '6px',
                }}
              >
                v2.4
              </span>
              <a
                href="mailto:soporte@cootranar.com"
                style={{
                  color: isDark ? '#a1a1aa' : '#64748b',
                  fontSize: '12px',
                  fontWeight: 600,
                  textDecoration: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  transition: 'color 0.15s ease',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.color = '#3b82f6')}
                onMouseLeave={(e) => (e.currentTarget.style.color = isDark ? '#a1a1aa' : '#64748b')}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>help</span>
                Soporte Técnico
              </a>
              <a
                href="#"
                onClick={(e) => e.preventDefault()}
                style={{
                  color: isDark ? '#a1a1aa' : '#64748b',
                  fontSize: '12px',
                  fontWeight: 600,
                  textDecoration: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  transition: 'color 0.15s ease',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.color = '#3b82f6')}
                onMouseLeave={(e) => (e.currentTarget.style.color = isDark ? '#a1a1aa' : '#64748b')}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>menu_book</span>
                Documentación
              </a>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
};
