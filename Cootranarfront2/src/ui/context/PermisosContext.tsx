import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { permisosRolesApi, type RolPermisoInfo } from '../../infrastructure/services/permisosRolesApi';
import { obtenerRutasPorDefecto } from '../../shared/constants/paginasPermisos';
import { ROUTES } from '../../shared/constants';
import { getAuthUser, getAuthToken } from '../../shared/utils/authUtils';

interface PermisosContextValue {
  roles: RolPermisoInfo[];
  permisosPorRol: Record<string, string[]>;
  personalizado: Record<string, boolean>;
  cargando: boolean;
  recargarPermisos: () => Promise<void>;
  obtenerRutasEfectivas: (rol?: string | null) => string[];
  tieneAccesoRuta: (ruta: string, rolOverride?: string | null) => boolean;
}

const PermisosContext = createContext<PermisosContextValue>({
  roles: [],
  permisosPorRol: {},
  personalizado: {},
  cargando: false,
  recargarPermisos: async () => {},
  obtenerRutasEfectivas: () => [],
  tieneAccesoRuta: () => true,
});

export const PermisosProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [roles, setRoles] = useState<RolPermisoInfo[]>([]);
  const [permisosPorRol, setPermisosPorRol] = useState<Record<string, string[]>>({});
  const [personalizado, setPersonalizado] = useState<Record<string, boolean>>({});
  const [cargando, setCargando] = useState(false);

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

  const obtenerRutasEfectivas = useCallback(
    (rol?: string | null): string[] => {
      const nombreRol = String(rol || getAuthUser()?.nombrerol || '').toUpperCase();
      if (!nombreRol) return [];

      // Compatibilidad EMPLEADO_ENCOMIENDAS <-> ENCOMIENDAS
      const alias = nombreRol === 'EMPLEADO_ENCOMIENDAS' ? 'ENCOMIENDAS' : nombreRol;
      if (personalizado[nombreRol]) {
        return permisosPorRol[nombreRol] || [];
      }
      if (personalizado[alias]) {
        return permisosPorRol[alias] || [];
      }
      return obtenerRutasPorDefecto(nombreRol);
    },
    [permisosPorRol, personalizado]
  );

  const tieneAccesoRuta = useCallback(
    (ruta: string, rolOverride?: string | null): boolean => {
      if (ruta === ROUTES.PERFIL) return true;
      const nombreRol = String(rolOverride || getAuthUser()?.nombrerol || '').toUpperCase();
      if (!nombreRol) return false;
      if (nombreRol === 'ADMINISTRADOR' && ruta === ROUTES.PERMISOS_ROLES) return true;

      const efectivas = obtenerRutasEfectivas(nombreRol);
      // Coincidencia exacta o subruta (ej. /rutas/:id/tarifas cubierto por /rutas)
      return efectivas.some((r) => ruta === r || (r !== '/' && ruta.startsWith(`${r}/`)));
    },
    [obtenerRutasEfectivas]
  );

  return (
    <PermisosContext.Provider
      value={{
        roles,
        permisosPorRol,
        personalizado,
        cargando,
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
