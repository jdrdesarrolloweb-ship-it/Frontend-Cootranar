import React, { useCallback, useEffect, useState } from 'react';
import {
  clearHttpCache,
  deleteOfflineOperation,
  esEntornoTauri,
  getOfflineStats,
  listOfflineQueue,
  OFFLINE_EVENT,
  type OfflineOperation,
  type OfflineStats,
} from '../../../infrastructure/offline/offlineBridge';
import { sincronizarColaOffline } from '../../../infrastructure/offline/syncEngine';

export const OfflineStatusWidget: React.FC = () => {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [abierto, setAbierto] = useState(false);
  const [sincronizando, setSincronizando] = useState(false);
  const [stats, setStats] = useState<OfflineStats | null>(null);
  const [cola, setCola] = useState<OfflineOperation[]>([]);
  const [ultimoResumen, setUltimoResumen] = useState<string | null>(null);

  const refrescar = useCallback(async () => {
    try {
      const [s, q] = await Promise.all([getOfflineStats(), listOfflineQueue()]);
      setStats(s);
      setCola(q);
    } catch {
      // ignorar si aún no está listo
    }
  }, []);

  const ejecutarSync = useCallback(async () => {
    if (!navigator.onLine) return;
    setSincronizando(true);
    try {
      const r = await sincronizarColaOffline();
      if (r.total > 0) {
        setUltimoResumen(
          r.fallidas === 0
            ? `${r.sincronizadas} operación(es) sincronizada(s)`
            : `${r.sincronizadas} sincronizadas · ${r.fallidas} con error`
        );
      }
    } finally {
      setSincronizando(false);
      await refrescar();
    }
  }, [refrescar]);

  useEffect(() => {
    refrescar();
    const onOnline = () => {
      setOnline(true);
      ejecutarSync();
    };
    const onOffline = () => {
      setOnline(false);
      refrescar();
    };
    const onUpdated = () => {
      refrescar();
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener(OFFLINE_EVENT, onUpdated);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener(OFFLINE_EVENT, onUpdated);
    };
  }, [refrescar, ejecutarSync]);

  const totalPendientes = (stats?.pendingOperations ?? 0) + (stats?.failedOperations ?? 0);
  const enTauri = esEntornoTauri();

  // En la versión Web (Vercel) cuando hay internet y 0 pendientes, no mostrar nada para mantener la UI limpia
  if (!enTauri && online && totalPendientes === 0 && !abierto) {
    return null;
  }

  return (
    <>
      {/* Pill flotante discreto */}
      <button
        type="button"
        onClick={() => {
          refrescar();
          setAbierto((v) => !v);
        }}
        title="Estado de conexión y base de datos local SQLite"
        style={{
          position: 'fixed',
          bottom: '16px',
          right: '16px',
          zIndex: 9000,
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          padding: '8px 14px',
          borderRadius: '999px',
          border: `1px solid ${!online ? '#fca5a5' : totalPendientes > 0 ? '#fcd34d' : '#cbd5e1'}`,
          backgroundColor: !online ? '#fef2f2' : totalPendientes > 0 ? '#fffbeb' : '#ffffff',
          color: !online ? '#991b1b' : totalPendientes > 0 ? '#92400e' : '#0f172a',
          boxShadow: '0 8px 24px rgba(15, 23, 42, 0.14)',
          cursor: 'pointer',
          fontSize: '12.5px',
          fontWeight: 700,
          fontFamily: 'inherit',
        }}
      >
        <span
          style={{
            width: '9px',
            height: '9px',
            borderRadius: '50%',
            backgroundColor: !online ? '#dc2626' : sincronizando ? '#2563eb' : totalPendientes > 0 ? '#d97706' : '#16a34a',
          }}
        />
        <span>
          {!online
            ? 'Sin conexión (Modo Offline)'
            : sincronizando
              ? 'Sincronizando...'
              : totalPendientes > 0
                ? `${totalPendientes} pendiente(s)`
                : enTauri
                  ? 'Desktop · En línea'
                  : 'En línea'}
        </span>
        <span className="material-symbols-outlined" style={{ fontSize: '16px', opacity: 0.7 }}>
          {abierto ? 'expand_more' : 'database'}
        </span>
      </button>

      {/* Panel de estado y cola offline */}
      {abierto && (
        <div
          style={{
            position: 'fixed',
            bottom: '62px',
            right: '16px',
            width: 'min(420px, calc(100vw - 32px))',
            maxHeight: '72vh',
            display: 'flex',
            flexDirection: 'column',
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            boxShadow: '0 20px 45px rgba(15, 23, 42, 0.22)',
            zIndex: 9001,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              padding: '14px 16px',
              background: 'linear-gradient(135deg, #0D3B8E 0%, #1e40af 100%)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '14px' }}>
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>storage</span>
                Motor Offline-First
              </div>
              <div style={{ fontSize: '11px', opacity: 0.85, marginTop: '2px' }}>
                {enTauri ? 'Rust + SQLite nativo (Tauri 2)' : 'Modo navegador (localStorage fallback)'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAbierto(false)}
              style={{ background: 'rgba(255,255,255,0.16)', border: 'none', color: '#fff', borderRadius: '8px', padding: '4px', cursor: 'pointer', display: 'flex' }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>close</span>
            </button>
          </div>

          {/* Métricas */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', padding: '12px 16px', backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
            <div style={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '8px 10px' }}>
              <div style={{ fontSize: '10.5px', color: '#64748b', fontWeight: 600 }}>Caché local</div>
              <div style={{ fontSize: '17px', fontWeight: 800, color: '#0D3B8E' }}>{stats?.cachedEntries ?? 0}</div>
            </div>
            <div style={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '8px 10px' }}>
              <div style={{ fontSize: '10.5px', color: '#64748b', fontWeight: 600 }}>Pendientes</div>
              <div style={{ fontSize: '17px', fontWeight: 800, color: totalPendientes > 0 ? '#d97706' : '#16a34a' }}>{totalPendientes}</div>
            </div>
            <div style={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '8px 10px' }}>
              <div style={{ fontSize: '10.5px', color: '#64748b', fontWeight: 600 }}>Sincronizadas</div>
              <div style={{ fontSize: '17px', fontWeight: 800, color: '#15803d' }}>{stats?.syncedOperations ?? 0}</div>
            </div>
          </div>

          {ultimoResumen && (
            <div style={{ padding: '8px 16px', fontSize: '12px', backgroundColor: '#eff6ff', color: '#1e40af', borderBottom: '1px solid #dbeafe', fontWeight: 600 }}>
              {ultimoResumen}
            </div>
          )}

          {/* Lista de cola */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {cola.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '20px 8px', color: '#64748b', fontSize: '12.5px' }}>
                <span className="material-symbols-outlined" style={{ fontSize: '30px', color: '#16a34a', display: 'block', marginBottom: '6px' }}>
                  cloud_done
                </span>
                Todo está sincronizado. Las consultas recientes quedan guardadas en SQLite para trabajar sin internet.
              </div>
            ) : (
              cola.map((op) => (
                <div
                  key={op.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border: `1px solid ${op.status === 'FAILED' ? '#fecaca' : '#fde68a'}`,
                    backgroundColor: op.status === 'FAILED' ? '#fef2f2' : '#fffbeb',
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: '10px',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>
                      <span style={{ padding: '1px 6px', borderRadius: '6px', backgroundColor: '#0D3B8E', color: '#fff', fontSize: '10px' }}>
                        {op.method}
                      </span>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{op.description}</span>
                    </div>
                    <div style={{ fontSize: '11px', color: '#475569', marginTop: '3px', wordBreak: 'break-all' }}>{op.url}</div>
                    {op.errorMessage && (
                      <div style={{ fontSize: '11px', color: '#b91c1c', marginTop: '4px', fontWeight: 600 }}>
                        Error: {op.errorMessage}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteOfflineOperation(op.id);
                      refrescar();
                    }}
                    title="Descartar operación"
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#dc2626', padding: '2px', flexShrink: 0 }}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>delete</span>
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Footer acciones */}
          <div style={{ padding: '12px 16px', borderTop: '1px solid #e2e8f0', backgroundColor: '#f8fafc', display: 'flex', gap: '8px', justifyContent: 'space-between' }}>
            <button
              type="button"
              onClick={async () => {
                await clearHttpCache();
                setUltimoResumen('Caché local limpiada');
                refrescar();
              }}
              style={{
                padding: '8px 12px',
                borderRadius: '9px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                color: '#475569',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              Limpiar caché
            </button>
            <button
              type="button"
              disabled={!online || sincronizando || cola.length === 0}
              onClick={ejecutarSync}
              style={{
                padding: '8px 14px',
                borderRadius: '9px',
                border: 'none',
                backgroundColor: '#0D3B8E',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: 700,
                cursor: !online || sincronizando || cola.length === 0 ? 'not-allowed' : 'pointer',
                opacity: !online || sincronizando || cola.length === 0 ? 0.55 : 1,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontFamily: 'inherit',
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>sync</span>
              {sincronizando ? 'Sincronizando...' : 'Sincronizar ahora'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
