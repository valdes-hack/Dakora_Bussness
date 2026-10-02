/**
 * ImageCacheService — Gestion robuste des images avec:
 * - Retry automatique avec exponential backoff
 * - Fallback vers images alternatives
 * - Preload avec gestion erreurs
 * - Cleanup de mémoire
 */

class ImageCacheService {
  constructor() {
    this.cache = new Map(); // URL → { data, timestamp }
    this.failedUrls = new Set(); // URLs qui ont échoué
    this.preloadedImages = new WeakMap(); // Images préchargées (garbage collected)
    this.retryQueue = new Map(); // URL → { attempts, timeout }
    this.MAX_RETRIES = 3;
    this.RETRY_DELAY = 1000; // 1s initial
    this.CACHE_DURATION = 60 * 60 * 1000; // 1 heure
  }

  /**
   * Récupère une image avec retry et cache
   * @param {string} url - URL primaire
   * @param {string[]} fallbackUrls - URLs alternatives
   * @returns {Promise<string>} URL de l'image chargée
   */
  async getImage(url, fallbackUrls = []) {
    if (!url) return null;

    // 1. Vérifier le cache
    const cached = this.cache.get(url);
    if (cached && Date.now() - cached.timestamp < this.CACHE_DURATION) {
      return url; // URL confirmée comme valide
    }

    // 2. Vérifier si URL a déjà échoué définitivement
    if (this.failedUrls.has(url)) {
      return this._tryFallbacks(fallbackUrls);
    }

    // 3. Essayer l'URL primaire
    try {
      await this._validateUrl(url);
      this.cache.set(url, { timestamp: Date.now() });
      return url;
    } catch (error) {
      console.warn(`Image failed: ${url}`, error.message);
      this.failedUrls.add(url);
      // Essayer les fallbacks
      return this._tryFallbacks(fallbackUrls);
    }
  }

  /**
   * Valide une URL en tentant un HEAD request
   * @private
   */
  async _validateUrl(url, attempt = 0) {
    try {
      const response = await fetch(url, {
        method: 'HEAD',
        mode: 'cors',
        cache: 'no-cache'
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      return true;
    } catch (error) {
      if (attempt < this.MAX_RETRIES) {
        const delay = this.RETRY_DELAY * Math.pow(2, attempt); // Exponential backoff
        await new Promise(resolve => setTimeout(resolve, delay));
        return this._validateUrl(url, attempt + 1);
      }
      throw error;
    }
  }

  /**
   * Essaie les URLs de secours
   * @private
   */
  async _tryFallbacks(fallbackUrls) {
    if (!fallbackUrls || fallbackUrls.length === 0) {
      return null;
    }

    for (const fallbackUrl of fallbackUrls) {
      try {
        await this._validateUrl(fallbackUrl);
        this.cache.set(fallbackUrl, { timestamp: Date.now() });
        return fallbackUrl;
      } catch (error) {
        console.warn(`Fallback image failed: ${fallbackUrl}`);
        continue;
      }
    }

    return null;
  }

  /**
   * Précharge un batch d'images en arrière-plan
   * @param {Array<{url: string, fallbacks?: string[]}>} images
   */
  preloadBatch(images) {
    if (!Array.isArray(images)) return;

    images.forEach(({ url, fallbacks = [] }) => {
      if (!url) return;

      // Fire and forget mais track les erreurs
      this.getImage(url, fallbacks)
        .catch(err => {
          console.error(`Preload failed for ${url}:`, err.message);
        });
    });
  }

  /**
   * Valide une URL immédiatement (pour IMG tag)
   * Retourne la même URL si valide, null sinon
   */
  async validateImageUrl(url) {
    if (!url) return null;

    // Quick cache check
    if (this.cache.has(url)) return url;
    if (this.failedUrls.has(url)) return null;

    try {
      // Validation rapide avec timeout
      const promise = Promise.race([
        this._validateUrl(url),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Timeout')), 5000)
        )
      ]);

      await promise;
      return url;
    } catch (error) {
      console.warn(`URL validation failed: ${url}`);
      this.failedUrls.add(url);
      return null;
    }
  }

  /**
   * Invalide le cache pour une URL (quand admin la met à jour)
   */
  invalidateUrl(url) {
    this.cache.delete(url);
    this.failedUrls.delete(url);
  }

  /**
   * Invalide tout le cache
   */
  clearCache() {
    this.cache.clear();
    this.failedUrls.clear();

    // Cleanup retry queue
    Object.values(this.retryQueue).forEach(({ timeout }) => {
      clearTimeout(timeout);
    });
    this.retryQueue.clear();
  }

  /**
   * Récupère stats pour monitoring
   */
  getStats() {
    return {
      cachedUrls: this.cache.size,
      failedUrls: this.failedUrls.size,
      totalErrors: this.failedUrls.size,
      cacheSize: this.cache.size * 100 // Rough estimate
    };
  }
}

// Singleton global
export const imageCacheService = new ImageCacheService();
