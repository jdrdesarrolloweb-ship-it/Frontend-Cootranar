import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { permisosRolesApi, type RolPermisoInfo } from '../../infrastructure/services/permisosRolesApi';
import { obtenerRutasPorDefecto } from '../../shared/constants/paginasPermisos';
import { ROUTES } from '../../shared/constants';
import { getAuthUser, getAuthToken } from '../../shared/utils/authUtils';

const STORAGE_KEY_PREVIEW = 'cootranar_rol_vista_previa';

interface PermisosContextValue {
  roles: RolPermisoInfo[];
  permisosPorRol: Record<string, string[]>;
  personalizado: Record<string, boolean>;
  cargando: boolean;
  /** Rol que el ADMINISTRADOR está previsualizando temporalmente (null = vista real). */
  rolVistaPrevia: string | null;
  /** Rol efectivo para renderizar UI (Sidebar, Dashboard): vista previa si está activa, o rol real. */
  rolActivoVista: string;
  setRolVistaPrevia: (rol: string | null) => void;
  recargarPermisos: () => Promise<void>;
  obtenerRutasEfectivas: (rol?: string | null) => string[];
  tieneAccesoRuta: (ruta: string, rolOverride?: string | null) => boolean;
}

const PermisosContext = createContext<PermisosContextValue>({
  roles: [],
  permisosPorRol: {},
  personalizado: {},
  cargando: false,
  rolVistaPrevia: null,
  rolActivoVista: '',
  setRolVistaPrevia: () => {},
  recargarPermisos: async () => {},
  obtenerRutasEfectivas: () => [],
  tieneAccesoRuta: () => true,
});

export const PermisosProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [roles, setRoles] = useState<RolPermisoInfo[]>([]);
  const [permisosPorRol, setPermisosPorRol] = useState<Record<string, string[]>>({});
  const [personalizado, setPersonalizado] = useState<Record<string, boolean>>({});
  const [cargando, setCargando] = useState(false);

  const [rolVistaPreviaState, setRolVistaPreviaState] = useState<string | null>(() => {
    try {
      const user = getAuthUser();
      if (String(user?.nombrerol || '').toUpperCase() !== 'ADMINISTRADOR') return null;
      const saved = sessionStorage.getItem(STORAGE_KEY_PREVIEW);
      return saved ? saved.toUpperCase() : null;
    } catch {
      return null;
    }
  });

  const setRolVistaPrevia = useCallback((rol: string | null) => {
    const user = getAuthUser();
    const esAdminReal = String(user?.nombrerol || '').toUpperCase() === 'ADMINISTRADOR';
    if (!esAdminReal || !rol || rol.toUpperCase() === 'ADMINISTRADOR') {
      setRolVistaPreviaState(null);
      try {
        sessionStorage.removeItem(STORAGE_KEY_PREVIEW);
      } catch { /* silencioso */ }
      return;
    }
    const normalizado = rol.toUpperCase();
    setRolVistaPreviaState(normalizado);
    try {
      sessionStorage.setItem(STORAGE_KEY_PREVIEW, normalizado);
    } catch { /* silencioso */ }
  }, []);

  const recargarPermisos = useCallback(async () => {
    const token = getAuthToken();
    if (!token) return;
    setCargando(true);
    try {
      const data = await permisosRolesApi.obtenerMatriz();
      setRoles(data.roles || []);
      setPermisosPorRol(data.permisosPorRol || {});
      setPersonalizado(data.personalizado || {});
    } catch {
      // Silencioso: si falla o aún no está autenticado, se usan los permisos por defecto
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void recargarPermisos();
  }, [recargarPermisos]);

  const rolReal = String(getAuthUser()?.nombrerol || '').toUpperCase();
  const rolVistaPrevia = rolReal === 'ADMINISTRADOR' ? rolVistaPreviaState : null;
  const rolActivoVista = rolVistaPrevia || rolReal;

  const obtenerRutasEfectivas = useCallback(
    (rol?: string | null): string[] => {
      const nombreRol = String(rol || rolActivoVista || '').toUpperCase();
      if (!nombreRol) return [];

      const alias = nombreRol === 'EMPLEADO_ENCOMIENDAS' ? 'ENCOMIENDAS' : nombreRol;
      if (personalizado[nombreRol]) {
        return permisosPorRol[nombreRol] || [];
      }
      if (personalizado[alias]) {
        return permisosPorRol[alias] || [];
      }
      return obtenerRutasPorDefecto(nombreRol);
    },
    [permisosPorRol, personalizado, rolActivoVista]
  );

  const tieneAccesoRuta = useCallback(
    (rutaCompleta: string, rolOverride?: string | null): boolean => {
      const ruta = rutaCompleta.split(/[?#]/)[0]; // los accesos directos pueden traer ?tab=…
      if (ruta === ROUTES.PERFIL) return true;
      const nombreRol = String(rolOverride || rolActivoVista || '').toUpperCase();
      if (!nombreRol) return false;
      if (nombreRol === 'ADMINISTRADOR' && ruta === ROUTES.PERMISOS_ROLES) return true;

      const efectivas = obtenerRutasEfectivas(nombreRol);
      return efectivas.some((r) => ruta === r || (r !== '/' && ruta.startsWith(`${r}/`)));
    },
    [obtenerRutasEfectivas, rolActivoVista]
  );

  return (
    <PermisosContext.Provider
      value={{
        roles,
        permisosPorRol,
        personalizado,
        cargando,
        rolVistaPrevia,
        rolActivoVista,
        setRolVistaPrevia,
        recargarPermisos,
        obtenerRutasEfectivas,
        tieneAccesoRuta,
      }}
    >
      {children}
    </PermisosContext.Provider>
  );
};

export const usePermisos = () => useContext(PermisosContext);
