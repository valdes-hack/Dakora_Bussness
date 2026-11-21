/**
 * syncConfig — Configuration du système de synchronisation 2s
 *
 * Initialise :
 * - Monitoring des syncs
 * - Alertes automatiques
 * - Récupération après erreurs
 * - Logging centralisé
 */

import { dataSyncMonitor } from '../services/DataSyncMonitor';

export const initializeSyncMonitoring = () => {
  // Alerte 1: Détection de freeze
  dataSyncMonitor.on('freeze', (data) => {
    console.error('🔴 SYNC FREEZE DETECTED', {
      timeSinceLastSync: `${(data.timeSinceLastSync / 1000).toFixed(1)}s`,
      threshold: `${(data.threshold / 1000).toFixed(1)}s`,
      lastSync: data.lastSyncTime
    });

    // Afficher une notification utilisateur en prod
    if (typeof window !== 'undefined' && window.__showSyncAlert) {
      window.__showSyncAlert(
        'Connexion ralentie',
        'Le site a du mal à se synchroniser. Vérifiez votre connexion internet.',
        'warning'
      );
    }
  });

  // Alerte 2: Trop d'erreurs consécutives
  dataSyncMonitor.on('tooManyErrors', (data) => {
    console.error('🔴 TOO MANY SYNC ERRORS', {
      errorCount: data.errorCount,
      lastError: data.lastError,
      errors: data.errors
    });

    // Notification utilisateur
    if (typeof window !== 'undefined' && window.__showSyncAlert) {
      window.__showSyncAlert(
        'Problème de synchronisation',
        'Impossible de récupérer les données actuellement. Veuillez rafraîchir la page.',
        'error'
      );
    }
  });

  // Alerte 3: Problème de mémoire
  dataSyncMonitor.on('memoryWarning', (data) => {
    console.warn('⚠️ MEMORY WARNING', {
      localStorageSizeMB: data.localStorageSizeMB,
      keys: data.keys
    });

    // Nettoyer les anciens caches
    try {
      const keysToClean = Object.keys(localStorage)
        .filter(k => k.startsWith('dakora_') && k !== 'dakora_products' && k !== 'dakora_categories' && k !== 'dakora_banners')
        .slice(0, 5); // Nettoyer les 5 premiers vieux caches
      
      keysToClean.forEach(k => localStorage.removeItem(k));
      console.log(`[Cleanup] Removed ${keysToClean.length} old cache entries`);
    } catch (err) {
      console.error('[Cleanup] Failed:', err);
    }
  });

  // Logs périodiques pour le debug (en dev seulement)
  if (process.env.NODE_ENV === 'development') {
    setInterval(() => {
      const stats = dataSyncMonitor.getStats();
      console.log('[SyncMonitor] Stats:', stats);
    }, 30000); // Toutes les 30s
  }

  console.log('✓ Sync monitoring initialized');
};

/**
 * API de debug globale (accessible dans la console)
 */
export const setupSyncDebugAPI = () => {
  window.__sync_debug = {
    // Afficher les stats
    stats: () => {
      const monitor = dataSyncMonitor.getStats();
      console.table(monitor);
      return monitor;
    },

    // Vérifier les données en cache
    cache: () => {
      const products = localStorage.getItem('dakora_products');
      const categories = localStorage.getItem('dakora_categories');
      return {
        productsSize: products ? (products.length / 1024).toFixed(2) + ' KB' : 'none',
        categoriesSize: categories ? (categories.length / 1024).toFixed(2) + ' KB' : 'none',
        keys: Object.keys(localStorage).filter(k => k.startsWith('dakora_'))
      };
    },

    // Forcer un nettoyage de cache
    clearCache: () => {
      Object.keys(localStorage)
        .filter(k => k.startsWith('dakora_'))
        .forEach(k => localStorage.removeItem(k));
      console.log('✓ Cache cleared');
    },

    // Vérifier la taille mémoire
    memoryUsage: () => {
      if (performance.memory) {
        return {
          usedJSHeapSize: `${(performance.memory.usedJSHeapSize / 1048576).toFixed(2)} MB`,
          totalJSHeapSize: `${(performance.memory.totalJSHeapSize / 1048576).toFixed(2)} MB`,
          jsHeapSizeLimit: `${(performance.memory.jsHeapSizeLimit / 1048576).toFixed(2)} MB`
        };
      }
      return 'Not available in this browser';
    }
  };

  console.log('✓ Debug API available at window.__sync_debug');
};
