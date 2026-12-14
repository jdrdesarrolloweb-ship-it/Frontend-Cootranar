import axios from 'axios';
import { descifrarDataRecursivo } from '../../shared/utils/cryptoRsa';
import { isTokenExpired, clearAuthStorage } from '../../shared/utils/authUtils';
import {
  construirClaveCache,
  enqueueOfflineOperation,
  getHttpCache,
  saveHttpCache,
} from '../offline/offlineBridge';

declare module 'axios' {
  interface AxiosRequestConfig {
    _retriedRemote?: boolean;
    _isSyncReplay?: boolean;
  }
}

const isLocalHost = typeof window !== 'undefined' && (
  window.location.hostname === 'localhost' ||
  window.location.hostname === '127.0.0.1' ||
  window.location.hostname === '0.0.0.0'
);

const LOCAL_API_URL = 'http://localhost:3000/api';
const REMOTE_API_URL = (typeof window !== 'undefined' && window.location.hostname.includes('vercel.app'))
  ? '/api'
  : (import.meta.env.VITE_API_URL || 'https://cootranar-api-ecosystem.onrender.com/api');

export const getApiBaseUrl = (): string => {
  if (isLocalHost) {
    return LOCAL_API_URL;
  }
  return REMOTE_API_URL;
};

export const API_BASE_URL = getApiBaseUrl();

export const httpClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true, // Permite enviar y recibir cookies
});

let isRedirecting = false;

httpClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('authToken');
  const url = config.url || '';
  // Endpoints públicos: no llevan sesión (una sesión vencida no debe sacar al usuario
  // de la recuperación de contraseña).
  const isLoginUrl = url.includes('/auth/login') || url.includes('/login')
    || url.includes('/auth/olvide-password') || url.includes('/auth/restablecer-password');

  if (token && !isLoginUrl) {
    if (isTokenExpired(token)) {
      console.warn('⚠️ Token JWT expirado antes de enviar petición. Limpiando sesión...');
      clearAuthStorage();
      if (typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
        window.location.href = '/login';
      }
      return Promise.reject(new axios.Cancel('Sesión expirada'));
    }

    if (config.headers && typeof (config.headers as any).set === 'function') {
      (config.headers as any).set('Authorization', `Bearer ${token}`);
    } else {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  console.log(`[HTTP Request] ${config.method?.toUpperCase()} ${config.url}`);
  return config;
});

httpClient.interceptors.response.use(
  async (response) => {
    if (response.data) {
      response.data = await descifrarDataRecursivo(response.data);
    }
    // Guardar respuestas GET exitosas en SQLite local para consulta offline
    const method = (response.config?.method || 'get').toLowerCase();
    if (method === 'get' && response.config?.url) {
      const cacheKey = construirClaveCache(response.config.url, response.config.params);
      saveHttpCache(cacheKey, response.config.url, response.data).catch(() => {});
    }
    return response;
  },
  async (error) => {
    if (axios.isCancel(error)) {
      return Promise.reject(error);
    }

    // Si estamos en localhost y el gateway local (:3000) no responde, reintentar automáticamente en Render
    if (isLocalHost && !error.response && error.config && !error.config._retriedRemote && REMOTE_API_URL !== LOCAL_API_URL) {
      error.config._retriedRemote = true;
      error.config.baseURL = REMOTE_API_URL;
      return httpClient.request(error.config);
    }

    // Manejo Offline-First: sin respuesta de red o sin internet
    const sinRed = !error.response || (typeof navigator !== 'undefined' && !navigator.onLine);
    if (sinRed && error.config && !error.config._isSyncReplay) {
      const method = (error.config.method || 'get').toLowerCase();
      const reqUrl = error.config.url || '';

      // 1. Lectura offline desde SQLite local
      if (method === 'get' && reqUrl) {
        const cacheKey = construirClaveCache(reqUrl, error.config.params);
        const cached = await getHttpCache(cacheKey);
        if (cached) {
          console.info(`[Offline SQLite] Sirviendo desde caché local: ${cacheKey}`);
          return {
            data: cached.data,
            status: 200,
            statusText: 'OK (Offline Cache)',
            headers: { 'x-offline-cache': '1', 'x-offline-updated-at': cached.updatedAt },
            config: error.config,
          };
        }
      }

      // 2. Escritura offline: encolar en SQLite (excepto login/archivos binarios)
      const esAuthPublico = reqUrl.includes('/auth/login') || reqUrl.includes('/login');
      const esFormData = typeof FormData !== 'undefined' && error.config.data instanceof FormData;
      if (['post', 'put', 'patch', 'delete'].includes(method) && !esAuthPublico && !esFormData && reqUrl) {
        let payload: unknown = error.config.data;
        if (typeof payload === 'string') {
          try {
            payload = JSON.parse(payload);
          } catch {
            // dejar como string
          }
        }
        const op = await enqueueOfflineOperation({
          method,
          url: reqUrl,
          payload,
          description: `${method.toUpperCase()} ${reqUrl}`,
        });
        console.info(`[Offline SQLite] Operación #${op.id} encolada para sincronizar: ${method.toUpperCase()} ${reqUrl}`);
        return {
          data: {
            success: true,
            offlineQueued: true,
            offlineOperationId: op.id,
            message: 'Guardado localmente en SQLite. Se sincronizará automáticamente al recuperar internet.',
            data: payload ?? {},
          },
          status: 202,
          statusText: 'Accepted (Offline Queue)',
          headers: { 'x-offline-queued': '1' },
          config: error.config,
        };
      }
    }

    const status = error.response?.status;
    const url = error.config?.url;
    let data = error.response?.data;

    // Intentar descifrar data si viene cifrado
    if (data) {
      try {
        data = await descifrarDataRecursivo(data);
      } catch {
        // Mantener data tal como está si falla
      }
    }

    console.error(`[HTTP Error] ${status} en ${url}`, data);

    if (status === 403) {
      console.warn('⚠️ Error 403: Sin permisos para este recurso.');
    }

    if (status === 401) {
      const msg = (data?.message || '').toLowerCase();
      const esLoginUrl = url?.includes('/auth/login') || url?.includes('/login');
      const isLoginPage = typeof window !== 'undefined' && window.location.pathname.includes('/login');
      const esPermisos = msg.includes('permiso') || msg.includes('autorizado') || msg.includes('rol') || msg.includes('acceso') || msg.includes('no tiene');

      console.log('[401 Debug] Mensaje:', msg);

      if (esPermisos) {
        console.warn('⚠️ Error 401: Sin permisos suficientes. No se cierra sesión.');
      } else if (!esLoginUrl) {
        // En cualquier petición protegida no autorizada (token expirado, inválido o ausente)
        console.warn('⚠️ Error 401: Sesión no válida o expirada. Redirigiendo a Login...');
        clearAuthStorage();

        if (!isLoginPage && !isRedirecting) {
          isRedirecting = true;
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);
