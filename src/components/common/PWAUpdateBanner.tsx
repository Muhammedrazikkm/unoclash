import { useEffect, useState } from 'react';
import { RefreshCw, WifiOff, X } from 'lucide-react';
import { useGameStore } from '@/stores/useGameStore';
import { saveGameState } from '@/database/repository';

export function PWAUpdateBanner() {
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const gameState = useGameStore((s) => s.gameState);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistration()
        .then((reg) => {
          if (!reg) return;
          if (reg.waiting) {
            setWaitingWorker(reg.waiting);
            setUpdateAvailable(true);
          }
          reg.addEventListener('updatefound', () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                setWaitingWorker(installing);
                setUpdateAvailable(true);
              }
            });
          });
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const handleApplyUpdate = async () => {
    if (gameState) {
      await saveGameState(gameState, { isAutoSave: true });
    }
    if (waitingWorker) {
      waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    }
    window.location.reload();
  };

  return (
    <>
      {isOffline && (
        <div
          role="status"
          className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-full border border-amber-400/30 bg-slate-900/95 px-3.5 py-1.5 text-xs font-medium text-amber-300 shadow-lg"
        >
          <WifiOff className="h-3.5 w-3.5" />
          <span>Offline Mode — Ready to Play</span>
        </div>
      )}

      {updateAvailable && (
        <div
          role="dialog"
          aria-label="Application update available"
          className="fixed top-4 right-4 z-50 flex items-center gap-3 rounded-xl border border-yellow-400/40 bg-slate-900/95 p-3.5 shadow-2xl text-slate-100 max-w-sm"
        >
          <RefreshCw className="h-5 w-5 text-yellow-400 shrink-0" />
          <div className="text-xs flex-1">
            <p className="font-bold">Update Ready</p>
            <p className="text-slate-300">
              {gameState
                ? 'Your current match will be saved automatically before reloading.'
                : 'Reload to apply the latest version of UNO Clash.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleApplyUpdate}
            className="min-h-[36px] rounded-lg bg-yellow-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-yellow-300"
          >
            Update
          </button>
          <button
            type="button"
            onClick={() => setUpdateAvailable(false)}
            aria-label="Later"
            className="text-slate-400 hover:text-white p-1"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </>
  );
}
