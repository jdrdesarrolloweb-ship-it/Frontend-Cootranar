import { httpClient } from '../api/httpClient';

export interface RolPermisoInfo {
  idrol: number;
  nombre: string;
  descripcion: string | null;
  activo: boolean;
}

export interface MatrizPermisosRolesResponse {
  roles: RolPermisoInfo[];
  permisosPorRol: Record<string, string[]>;
  personalizado: Record<string, boolean>;
}

export const permisosRolesApi = {
  async obtenerMatriz(): Promise<MatrizPermisosRolesResponse> {
    const res = await httpClient.get<{ success: boolean; data: MatrizPermisosRolesResponse }>(
      '/roles/permisos'
    );
    return res.data.data;
  },

  async guardarPermisosRol(idRol: number, rutas: string[]): Promise<{ idrol: number; nombre: string; rutas: string[] }> {
    const res = await httpClient.put<{
      success: boolean;
      data: { idrol: number; nombre: string; rutas: string[] };
    }>(`/roles/${idRol}/permisos`, { rutas });
    return res.data.data;
  },

  async restablecerPermisosRol(idRol: number): Promise<void> {
    await httpClient.delete(`/roles/${idRol}/permisos`);
  },
};
