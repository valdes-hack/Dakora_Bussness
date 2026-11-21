/**
 * useSyncStatus — Hook pour accéder au statut de synchronisation
 *
 * Utilisation :
 * const { syncStatus, isError, isSyncing, lastError } = useSyncStatus();
 */

import { useDataCache } from '../context/DataCacheContext';

export const useSyncStatus = () => {
  const { syncStatus, error } = useDataCache();

  return {
    syncStatus, // 'idle' | 'syncing' | 'error'
    isError: syncStatus === 'error',
    isSyncing: syncStatus === 'syncing',
    isReady: syncStatus === 'idle',
    lastError: error
  };
};
