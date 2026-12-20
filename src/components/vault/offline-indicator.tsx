"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

/**
 * Shows a small "offline" pill while the browser has no network.
 * The service worker keeps serving the cached app shell + previously read
 * notes, so readers lose nothing — this just makes it visible.
 */
export function OfflineIndicator() {
  const [offline, setOffline] = useState<boolean>(false);

  useEffect(() => {
    const update = () => setOffline(navigator.onLine === false);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      aria-label="You are offline — previously read notes are available from cache"
      className="garden-fade-in fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-amber-500/30 bg-surface px-3.5 py-1.5 text-xs font-medium text-amber-600 shadow-lg dark:text-amber-400"
    >
      <WifiOff className="h-3.5 w-3.5" />
      Offline — showing cached notes
    </div>
  );
}
