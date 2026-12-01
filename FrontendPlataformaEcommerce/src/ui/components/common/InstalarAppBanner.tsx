import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'cootranar_pwa_banner_dismissed_at';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as any).standalone === true
  );
}

function isIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua);
  return isIOS && isSafari;
}

function wasRecentlyDismissed(): boolean {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    return Date.now() - Number(raw) < SEVEN_DAYS_MS;
  } catch {
    return false;
  }
}

/**
 * Banner discreto para instalar Cootranar como app (PWA) en Android/PC o con guía rápida en Safari iOS.
 * Si el usuario ya está en modo app (standalone) o cerró el aviso recientemente, no se muestra.
 */
export function InstalarAppBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [mostrarIosTip, setMostrarIosTip] = useState(false);
  const [instalando, setInstalando] = useState(false);

  useEffect(() => {
    if (isStandaloneMode() || wasRecentlyDismissed()) return;

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setMostrarIosTip(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);

    let iosTimer: ReturnType<typeof setTimeout> | null = null;
    if (isIosSafari()) {
      iosTimer = setTimeout(() => setMostrarIosTip(true), 3500);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
      if (iosTimer) clearTimeout(iosTimer);
    };
  }, []);

  const cerrar = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // ignorar
    }
    setDeferredPrompt(null);
    setMostrarIosTip(false);
  };

  const instalar = async () => {
    if (!deferredPrompt) return;
    setInstalando(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredPrompt(null);
      }
    } finally {
      setInstalando(false);
    }
  };

  if (!deferredPrompt && !mostrarIosTip) return null;

  return (
    <div
      role="region"
      aria-label="Instalar aplicación Cootranar"
      className="fixed bottom-20 sm:bottom-5 left-3 right-3 sm:left-auto sm:right-5 sm:max-w-sm z-40 bg-[#071d49]/95 backdrop-blur-md text-white border border-white/15 rounded-2xl shadow-2xl p-3.5 flex items-center gap-3"
    >
      <img
        src="/icons/icon-192.png"
        alt="Cootranar"
        className="w-11 h-11 rounded-xl shrink-0 bg-white p-0.5"
      />
      <div className="min-w-0 flex-1">
        <div className="font-bold text-sm leading-tight">Instala la app Cootranar</div>
        {deferredPrompt ? (
          <p className="text-xs text-blue-100/85 mt-0.5 leading-snug">
            Compra tiquetes y consulta tus viajes más rápido desde tu inicio.
          </p>
        ) : (
          <p className="text-xs text-blue-100/85 mt-0.5 leading-snug">
            Toca <span className="font-semibold text-white">Compartir</span> y luego{' '}
            <span className="font-semibold text-white">Agregar a inicio</span>.
          </p>
        )}
      </div>
      {deferredPrompt && (
        <button
          type="button"
          onClick={instalar}
          disabled={instalando}
          className="shrink-0 bg-white text-[#0e3a8c] hover:bg-blue-50 font-bold text-xs px-3.5 py-2 rounded-xl transition-colors cursor-pointer disabled:opacity-60"
        >
          {instalando ? 'Instalando…' : 'Instalar'}
        </button>
      )}
      <button
        type="button"
        onClick={cerrar}
        aria-label="Cerrar aviso de instalación"
        className="shrink-0 text-white/70 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
      >
        <span className="material-symbols-outlined text-lg leading-none">close</span>
      </button>
    </div>
  );
}
