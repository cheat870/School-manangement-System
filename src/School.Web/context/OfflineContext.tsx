'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getOfflineQueue, OfflineQueueItem, onOfflineUpdate } from '@/lib/offlineSync';
import { prefetchOfflineData, syncPendingOfflineMutations } from '@/lib/api';

interface OfflineContextType {
  isOnline: boolean;
  pendingItems: OfflineQueueItem[];
  pendingCount: number;
  isSyncing: boolean;
  syncNotice: string | null;
  syncNow: () => Promise<void>;
}

const OfflineContext = createContext<OfflineContextType | undefined>(undefined);

export function OfflineProvider({ children }: { children: React.ReactNode }) {
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [pendingItems, setPendingItems] = useState<OfflineQueueItem[]>([]);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const refreshQueue = useCallback(() => {
    setPendingItems(getOfflineQueue());
  }, []);

  const syncNow = useCallback(async () => {
    if (typeof window === 'undefined' || !navigator.onLine) return;
    const currentQueue = getOfflineQueue();
    if (currentQueue.length === 0) return;

    setIsSyncing(true);
    try {
      const result = await syncPendingOfflineMutations();
      refreshQueue();
      if (result.syncedCount > 0) {
        setSyncNotice(`បាន Sync ទិន្នន័យ ${result.syncedCount} ជំហានចូល Database វិញដោយជោគជ័យ!`);
        await prefetchOfflineData();
        setTimeout(() => setSyncNotice(null), 5000);
      }
    } finally {
      setIsSyncing(false);
    }
  }, [refreshQueue]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    setIsOnline(navigator.onLine);
    refreshQueue();

    // Register Service Worker for full offline app shell loading
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    const handleOnline = () => {
      setIsOnline(true);
      syncNow();
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    const unsubQueue = onOfflineUpdate(refreshQueue);

    if (navigator.onLine && getOfflineQueue().length > 0) {
      syncNow();
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      unsubQueue();
    };
  }, [refreshQueue, syncNow]);

  return (
    <OfflineContext.Provider
      value={{
        isOnline,
        pendingItems,
        pendingCount: pendingItems.length,
        isSyncing,
        syncNotice,
        syncNow
      }}
    >
      {children}
    </OfflineContext.Provider>
  );
}

export function useOffline() {
  const ctx = useContext(OfflineContext);
  if (!ctx) {
    throw new Error('useOffline must be used within an OfflineProvider');
  }
  return ctx;
}
