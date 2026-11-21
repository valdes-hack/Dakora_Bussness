/**
 * SyncStatusIndicator — Indicateur visuel du statut de synchronisation
 *
 * Affiche un petit badge montrant :
 * - ✓ Synchro en cours / complète
 * - ! Erreur de synchronisation
 * - ... En cours
 */

import { useSyncStatus } from '../../hooks/useSyncStatus';
import { CheckCircle, AlertCircle, Loader } from 'lucide-react';

export const SyncStatusIndicator = ({ position = 'bottom-right' }) => {
  const { syncStatus, isError, isSyncing, lastError } = useSyncStatus();

  if (syncStatus === 'idle') {
    return (
      <div className={`fixed ${position} p-2 md:p-3 bg-green-500/10 border border-green-500/20 rounded-lg flex items-center gap-2`}>
        <CheckCircle size={14} className="text-green-500" />
        <span className="text-[10px] md:text-xs text-green-600 dark:text-green-400 font-bold">Synchro</span>
      </div>
    );
  }

  if (isSyncing) {
    return (
      <div className={`fixed ${position} p-2 md:p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg flex items-center gap-2`}>
        <Loader size={14} className="text-blue-500 animate-spin" />
        <span className="text-[10px] md:text-xs text-blue-600 dark:text-blue-400 font-bold">Sync...</span>
      </div>
    );
  }

  if (isError) {
    return (
      <div className={`fixed ${position} p-2 md:p-3 bg-red-500/10 border border-red-500/20 rounded-lg flex items-center gap-2 group cursor-help`}>
        <AlertCircle size={14} className="text-red-500" />
        <span className="text-[10px] md:text-xs text-red-600 dark:text-red-400 font-bold">Erreur</span>
        {lastError && (
          <div className="absolute bottom-full right-0 mb-2 hidden group-hover:block bg-gray-900 text-white text-[9px] p-2 rounded-lg whitespace-nowrap z-50">
            {lastError}
          </div>
        )}
      </div>
    );
  }

  return null;
};

export default SyncStatusIndicator;
