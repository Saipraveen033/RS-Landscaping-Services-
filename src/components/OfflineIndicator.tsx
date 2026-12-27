import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export function OfflineIndicator() {
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);

    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      className="fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-[90] flex items-center gap-2 rounded-full bg-[#142019] text-white px-4 py-2 text-xs font-semibold shadow-lg border border-white/10 max-w-[calc(100vw-24px)]"
      role="status"
      aria-live="polite"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-300 shrink-0" />
      <span className="truncate">You are offline. Live prices &amp; orders require internet.</span>
    </div>
  );
}
