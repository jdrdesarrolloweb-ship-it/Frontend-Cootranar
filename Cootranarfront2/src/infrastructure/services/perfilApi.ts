import { httpClient } from '../api/httpClient';

export interface PerfilUsuario {
  idusuario: number;
  nombre: string;
  apellido?: string;
  correo: string;
  documento?: string;
  tipodocumento?: string;
  telefono?: string;
  idrol?: number;
  nombrerol?: string;
  fotoperfil?: string | null;
  estadousuario?: string;
  nombreoficina?: string;
  nombreagencia?: string;
  direccion?: string;
}

export const perfilApi = {
  obtenerPerfil: async () => {
    try {
      const res = await httpClient.get('/usuarios/perfil');
      return res.data?.data || res.data;
    } catch (error) {
      console.warn('Error al consultar /usuarios/perfil, usando datos locales:', error);
      return null;
    }
  },

  actualizarFotoPerfil: async (formData: FormData) => {
    const res = await httpClient.put('/usuarios/foto-perfil', formData, {
      headers: {
        'Content-Type': undefined,
      },
      timeout: 30000,
    });
    return res.data?.data || res.data;
  },

  actualizarFotoDirecta: async (fotoperfil: string | null) => {
    const res = await httpClient.put(
      '/usuarios/foto-perfil',
      { fotoperfil, eliminar: fotoperfil === null },
      { timeout: 30000 }
    );
    return res.data?.data || res.data;
  },

  cambiarPassword: async (currentPassword: string, newPassword: string) => {
    const res = await httpClient.post('/auth/cambiar-password', {
      currentPassword,
      newPassword,
    });
    return res.data;
  },
};
