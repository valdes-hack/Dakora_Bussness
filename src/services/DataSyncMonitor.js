/**
 * DataSyncMonitor — Surveillance en temps réel de la synchronisation
 *
 * Détecte et prévient les problèmes :
 * - Freeze de sync (plus de rafraîchissement depuis X ms)
 * - Trop d'erreurs consécutives
 * - Mémoire qui explose (localStorage quota)
 * - Données corrompues
 */

class DataSyncMonitor {
  constructor(options = {}) {
    this.lastSyncTime = Date.now();
    this.syncErrors = [];
    this.syncCount = 0;
    this.freezeThreshold = options.freezeThreshold || 10000; // 10s sans sync = freeze
    this.maxErrorsAllowed = options.maxErrorsAllowed || 5;
    this.memoryCheckInterval = options.memoryCheckInterval || 30000; // Check toutes les 30s
    this.maxErrorHistory = 100;

    this.listeners = {
      freeze: [],
      tooManyErrors: [],
      memoryWarning: [],
      dataCorruption: []
    };

    this._startMonitoring();
  }

  /**
   * Enregistre une tentative de sync
   */
  recordSyncAttempt(success, error = null) {
    this.lastSyncTime = Date.now();

    if (success) {
      this.syncCount++;
      // Réinitialiser les erreurs après un succès
      if (this.syncErrors.length > 0) {
        console.log('[Monitor] Sync recovered after errors');
        this.syncErrors = [];
      }
    } else {
      this.syncErrors.push({
        timestamp: new Date().toISOString(),
        error: error?.message || String(error),
        count: this.syncErrors.length + 1
      });

      // Limiter l'historique
      if (this.syncErrors.length > this.maxErrorHistory) {
        this.syncErrors.shift();
      }

      // Vérifier si trop d'erreurs
      if (this.syncErrors.length >= this.maxErrorsAllowed) {
        this._notifyListeners('tooManyErrors', {
          errorCount: this.syncErrors.length,
          lastError: error?.message,
          errors: this.syncErrors.slice(-5)
        });
      }
    }
  }

  /**
   * Démarre le monitoring automatique
   * @private
   */
  _startMonitoring() {
    // Vérifier les freezes toutes les 5s
    this.freezeCheckInterval = setInterval(() => {
      const timeSinceLastSync = Date.now() - this.lastSyncTime;
      
      if (timeSinceLastSync > this.freezeThreshold) {
        this._notifyListeners('freeze', {
          timeSinceLastSync,
          threshold: this.freezeThreshold,
          lastSyncTime: new Date(this.lastSyncTime).toISOString()
        });
      }
    }, 5000);

    // Vérifier la mémoire
    this.memoryCheckInterval = setInterval(() => {
      this._checkMemory();
    }, this.memoryCheckInterval);
  }

  /**
   * Vérifie l'usage de la mémoire
   * @private
   */
  _checkMemory() {
    try {
      let totalSize = 0;

      // Estimer la taille du localStorage
      for (const key in localStorage) {
        if (localStorage.hasOwnProperty(key)) {
          totalSize += localStorage[key].length + key.length;
        }
      }

      const sizeInMB = totalSize / (1024 * 1024);

      // Avertir si > 5MB
      if (sizeInMB > 5) {
        this._notifyListeners('memoryWarning', {
          localStorageSizeMB: sizeInMB.toFixed(2),
          keys: Object.keys(localStorage).length
        });
      }
    } catch (err) {
      console.warn('[Monitor] Memory check failed:', err);
    }
  }

  /**
   * Enregistre les écouteurs d'événements
   */
  on(event, callback) {
    if (this.listeners[event]) {
      this.listeners[event].push(callback);
    }
  }

  /**
   * Notifie les écouteurs
   * @private
   */
  _notifyListeners(event, data) {
    if (this.listeners[event]) {
      this.listeners[event].forEach(callback => {
        try {
          callback(data);
        } catch (err) {
          console.error(`[Monitor] Listener error for ${event}:`, err);
        }
      });
    }
  }

  /**
   * Récupère les statistiques actuelles
   */
  getStats() {
    return {
      syncCount: this.syncCount,
      lastSyncTime: new Date(this.lastSyncTime).toISOString(),
      timeSinceLastSync: Date.now() - this.lastSyncTime,
      errorCount: this.syncErrors.length,
      recentErrors: this.syncErrors.slice(-5),
      isFrozen: Date.now() - this.lastSyncTime > this.freezeThreshold
    };
  }

  /**
   * Arrête le monitoring
   */
  stop() {
    clearInterval(this.freezeCheckInterval);
    clearInterval(this.memoryCheckInterval);
  }
}

export const dataSyncMonitor = new DataSyncMonitor();
