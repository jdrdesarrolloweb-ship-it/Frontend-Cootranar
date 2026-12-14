import { httpClient } from '../api/httpClient';
import {
  listOfflineQueue,
  markOperationFailed,
  markOperationSynced,
} from './offlineBridge';

let sincronizandoEnCurso = false;

export interface ResultadoSync {
  sincronizadas: number;
  fallidas: number;
  total: number;
}

/**
 * Reenvía al servidor todas las operaciones pendientes guardadas en SQLite local
 * en orden estricto FIFO (primero en entrar, primero en salir).
 */
export async function sincronizarColaOffline(): Promise<ResultadoSync> {
  if (sincronizandoEnCurso) {
    return { sincronizadas: 0, fallidas: 0, total: 0 };
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { sincronizadas: 0, fallidas: 0, total: 0 };
  }

  sincronizandoEnCurso = true;
  let sincronizadas = 0;
  let fallidas = 0;

  try {
    const pendientes = await listOfflineQueue();
    for (const op of pendientes) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        break;
      }
      try {
        const data = op.payloadJson ? JSON.parse(op.payloadJson) : undefined;
        await httpClient.request({
          method: op.method,
          url: op.url,
          data,
          _isSyncReplay: true,
        });
        await markOperationSynced(op.id);
        sincronizadas++;
      } catch (err: any) {
        const msg =
          err?.response?.data?.message ||
          err?.message ||
          'No se pudo sincronizar con el servidor';
        await markOperationFailed(op.id, String(msg));
        fallidas++;
      }
    }
    return { sincronizadas, fallidas, total: pendientes.length };
  } finally {
    sincronizandoEnCurso = false;
  }
}
