import { useEffect, useRef, useState } from 'react';

/**
 * In-app "new version ready" banner.
 *
 * Registers the service worker manually and watches for an update. When a
 * new version has finished installing in the background, a friendly RTL
 * banner appears; tapping it skips waiting and reloads into the fresh
 * version immediately — no more stale offline copies after a deploy.
 */
export function PwaUpdateBanner() {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const waitingRef = useRef<ServiceWorker | null>(null);
  const refreshedRef = useRef(false);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

    let cancelled = false;
    const base = import.meta.env?.BASE_URL ?? '/';
    const onControllerChange = () => {
      if (refreshedRef.current) return;
      refreshedRef.current = true;
      window.location.reload();
    };

    navigator.serviceWorker
      .register(`${base}sw.js`)
      .then((reg) => {
        if (cancelled) return;

        const checkWaiting = () => {
          // A worker is "waiting" only when an old one still controls the page.
          if (reg.waiting && navigator.serviceWorker.controller) {
            waitingRef.current = reg.waiting;
            setNeedRefresh(true);
          }
        };

        checkWaiting();
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed') checkWaiting();
          });
        });

        // First-ever install (no old controller): let the child know the app
        // now works offline, then tuck the note away after a few seconds.
        if (!navigator.serviceWorker.controller && reg.active) {
          setOfflineReady(true);
          window.setTimeout(() => setOfflineReady(false), 6000);
        }
      })
      .catch(() => {
        // Service worker unavailable (very old browser / offline first visit).
      });

    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

  function applyUpdate() {
    waitingRef.current?.postMessage({ type: 'SKIP_WAITING' });
  }

  if (!needRefresh && !offlineReady) return null;

  if (offlineReady) {
    return (
      <div
        role="status"
        className="fixed inset-x-3 top-16 z-30 mx-auto max-w-md rounded-2xl border border-success/30 bg-white px-4 py-3 text-center shadow-toy"
      >
        <p className="text-sm font-black text-success">✅ برنامه روی گوشی ذخیره شد — بدون اینترنت هم کار می‌کند</p>
      </div>
    );
  }

  return (
    <div
      role="alert"
      className="animate-pop fixed inset-x-3 top-16 z-30 mx-auto max-w-md rounded-3xl border border-accent/40 bg-white px-4 py-3 shadow-toy"
    >
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-2xl" aria-hidden="true">
          🎁
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-black text-slate-800">نسخهٔ تازهٔ همیار آماده است!</p>
          <p className="text-xs text-slate-500">با یک لمس، به نسخهٔ جدید برو.</p>
        </div>
        <button
          type="button"
          onClick={applyUpdate}
          className="shrink-0 rounded-2xl bg-primary px-4 py-2 text-sm font-black text-white shadow-sm transition active:scale-95"
        >
          به‌روزرسانی
        </button>
      </div>
    </div>
  );
}
