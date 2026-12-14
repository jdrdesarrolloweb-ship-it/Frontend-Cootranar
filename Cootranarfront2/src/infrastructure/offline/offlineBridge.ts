import { invoke } from '@tauri-apps/api/core';

export interface OfflineOperation {
  id: number;
  method: string;
  url: string;
  payloadJson?: string | null;
  headersJson?: string | null;
  description: string;
  status: 'PENDING' | 'FAILED' | 'SYNCED';
  errorMessage?: string | null;
  attempts: number;
  createdAt: string;
  syncedAt?: string | null;
}

export interface OfflineStats {
  cachedEntries: number;
  pendingOperations: number;
  failedOperations: number;
  syncedOperations: number;
  dbPath: string;
}

export interface CacheEntry {
  cacheKey: string;
  url: string;
  responseJson: string;
  updatedAt: string;
}

export const OFFLINE_EVENT = 'cootranar:offline-updated';

export const esEntornoTauri = (): boolean =>
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

const notificarCambio = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OFFLINE_EVENT));
  }
};

// Fallback ligero en localStorage cuando se abre en navegador fuera de Tauri
const LS_CACHE_PREFIX = 'cootranar_offline_cache::';
const LS_QUEUE_KEY = 'cootranar_offline_queue';

function leerColaLocal(): OfflineOperation[] {
  try {
    const raw = localStorage.getItem(LS_QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function guardarColaLocal(items: OfflineOperation[]) {
  try {
    localStorage.setItem(LS_QUEUE_KEY, JSON.stringify(items));
  } catch {
    // storage lleno
  }
}

export function construirClaveCache(url: string, params?: Record<string, unknown>): string {
  if (!params || Object.keys(params).length === 0) return url;
  const ordenados = Object.keys(params)
    .sort()
    .filter((k) => params[k] !== undefined && params[k] !== null && params[k] !== '')
    .map((k) => `${k}=${String(params[k])}`)
    .join('&');
  return ordenados ? `${url}?${ordenados}` : url;
}

export async function saveHttpCache(key: string, url: string, data: unknown): Promise<void> {
  const responseJson = JSON.stringify(data);
  if (esEntornoTauri()) {
    await invoke('offline_save_cache', { key, url, responseJson });
  } else {
    try {
      const entry: CacheEntry = {
        cacheKey: key,
        url,
        responseJson,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem(LS_CACHE_PREFIX + key, JSON.stringify(entry));
    } catch {
      // ignorar si excede cuota del navegador
    }
  }
  notificarCambio();
}

export async function getHttpCache<T = unknown>(key: string): Promise<{ data: T; updatedAt: string } | null> {
  try {
    if (esEntornoTauri()) {
      const entry = await invoke<CacheEntry | null>('offline_get_cache', { key });
      if (!entry) return null;
      return { data: JSON.parse(entry.responseJson) as T, updatedAt: entry.updatedAt };
    }
    const raw = localStorage.getItem(LS_CACHE_PREFIX + key);
    if (!raw) return null;
    const entry = JSON.parse(raw) as CacheEntry;
    return { data: JSON.parse(entry.responseJson) as T, updatedAt: entry.updatedAt };
  } catch {
    return null;
  }
}

export async function clearHttpCache(): Promise<void> {
  if (esEntornoTauri()) {
    await invoke('offline_clear_cache');
  } else {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(LS_CACHE_PREFIX)) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
  }
  notificarCambio();
}

export async function enqueueOfflineOperation(params: {
  method: string;
  url: string;
  payload?: unknown;
  headers?: Record<string, unknown>;
  description: string;
}): Promise<OfflineOperation> {
  const payloadJson = params.payload !== undefined ? JSON.stringify(params.payload) : null;
  const headersJson = params.headers ? JSON.stringify(params.headers) : null;

  let op: OfflineOperation;
  if (esEntornoTauri()) {
    op = await invoke<OfflineOperation>('offline_enqueue', {
      method: params.method.toUpperCase(),
      url: params.url,
      payloadJson,
      headersJson,
      description: params.description,
    });
  } else {
    const cola = leerColaLocal();
    const nextId = cola.length > 0 ? Math.max(...cola.map((x) => x.id)) + 1 : 1;
    op = {
      id: nextId,
      method: params.method.toUpperCase(),
      url: params.url,
      payloadJson,
      headersJson,
      description: params.description,
      status: 'PENDING',
      errorMessage: null,
      attempts: 0,
      createdAt: new Date().toISOString(),
      syncedAt: null,
    };
    cola.push(op);
    guardarColaLocal(cola);
  }
  notificarCambio();
  return op;
}

export async function listOfflineQueue(): Promise<OfflineOperation[]> {
  if (esEntornoTauri()) {
    return invoke<OfflineOperation[]>('offline_list_queue');
  }
  return leerColaLocal().filter((op) => op.status !== 'SYNCED');
}

export async function markOperationSynced(id: number): Promise<void> {
  if (esEntornoTauri()) {
    await invoke('offline_mark_synced', { id });
  } else {
    const cola = leerColaLocal().map((op) =>
      op.id === id ? { ...op, status: 'SYNCED' as const, errorMessage: null, syncedAt: new Date().toISOString() } : op
    );
    guardarColaLocal(cola);
  }
  notificarCambio();
}

export async function markOperationFailed(id: number, errorMessage: string): Promise<void> {
  if (esEntornoTauri()) {
    await invoke('offline_mark_failed', { id, errorMessage });
  } else {
    const cola = leerColaLocal().map((op) =>
      op.id === id ? { ...op, status: 'FAILED' as const, errorMessage, attempts: op.attempts + 1 } : op
    );
    guardarColaLocal(cola);
  }
  notificarCambio();
}

export async function deleteOfflineOperation(id: number): Promise<void> {
  if (esEntornoTauri()) {
    await invoke('offline_delete_operation', { id });
  } else {
    guardarColaLocal(leerColaLocal().filter((op) => op.id !== id));
  }
  notificarCambio();
}

export async function getOfflineStats(): Promise<OfflineStats> {
  if (esEntornoTauri()) {
    return invoke<OfflineStats>('offline_stats');
  }
  let cachedEntries = 0;
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(LS_CACHE_PREFIX)) cachedEntries++;
  }
  const cola = leerColaLocal();
  return {
    cachedEntries,
    pendingOperations: cola.filter((x) => x.status === 'PENDING').length,
    failedOperations: cola.filter((x) => x.status === 'FAILED').length,
    syncedOperations: cola.filter((x) => x.status === 'SYNCED').length,
    dbPath: 'localStorage (modo navegador)',
  };
}
