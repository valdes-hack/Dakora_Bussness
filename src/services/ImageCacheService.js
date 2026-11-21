/**
 * ImageCacheService — Cache léger basé sur HTMLImageElement.
 *
 * STRATÉGIE : on ne fait PLUS de fetch HEAD. Le navigateur charge
 * l'image directement via un objet Image(). Si ça échoue, on essaie
 * les fallbacks dans l'ordre. Zéro requête réseau supplémentaire.
 *
 * Cache mémoire : URL valides → 1 heure.
 * URLs échouées : mémorisées pour ne pas re-tenter.
 */

class ImageCacheService {
  constructor() {
    this.validUrls  = new Set();           // URLs confirmées OK
    this.failedUrls = new Set();           // URLs définitivement KO
    this.timestamps = new Map();           // URL → timestamp de validation
    this.CACHE_DURATION = 60 * 60 * 1000; // 1 heure
  }

  /** Charge une <img> en mémoire et résout quand prête, rejette si erreur */
  _loadImage(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload  = () => resolve(url);
      img.onerror = () => reject(new Error(`Image load failed: ${url}`));
      img.src = url;
    });
  }

  /** Retourne l'URL valide à utiliser (src ou premier fallback OK) */
  async getImage(url, fallbackUrls = []) {
    if (!url) return this._tryFallbacks(fallbackUrls);

    // Cache hit
    const ts = this.timestamps.get(url);
    if (this.validUrls.has(url) && ts && Date.now() - ts < this.CACHE_DURATION) {
      return url;
    }

    // Déjà échoué
    if (this.failedUrls.has(url)) {
      return this._tryFallbacks(fallbackUrls);
    }

    // Charger via Image()
    try {
      await this._loadImage(url);
      this.validUrls.add(url);
      this.timestamps.set(url, Date.now());
      return url;
    } catch {
      this.failedUrls.add(url);
      return this._tryFallbacks(fallbackUrls);
    }
  }

  async _tryFallbacks(fallbackUrls) {
    if (!fallbackUrls?.length) return null;
    for (const fb of fallbackUrls) {
      if (!fb) continue;
      if (this.failedUrls.has(fb)) continue;
      const ts = this.timestamps.get(fb);
      if (this.validUrls.has(fb) && ts && Date.now() - ts < this.CACHE_DURATION) return fb;
      try {
        await this._loadImage(fb);
        this.validUrls.add(fb);
        this.timestamps.set(fb, Date.now());
        return fb;
      } catch {
        this.failedUrls.add(fb);
      }
    }
    return null;
  }

  /** Précharge un batch sans bloquer */
  preloadBatch(images) {
    if (!Array.isArray(images)) return;
    images.forEach(({ url, fallbacks = [] }) => {
      if (!url || this.validUrls.has(url) || this.failedUrls.has(url)) return;
      this.getImage(url, fallbacks).catch(() => {});
    });
  }

  /** Alias conservé pour la compatibilité avec les anciens appels */
  async validateImageUrl(url) {
    return this.getImage(url);
  }

  invalidateUrl(url) {
    this.validUrls.delete(url);
    this.failedUrls.delete(url);
    this.timestamps.delete(url);
  }

  clearCache() {
    this.validUrls.clear();
    this.failedUrls.clear();
    this.timestamps.clear();
  }

  getStats() {
    return {
      cachedUrls: this.validUrls.size,
      failedUrls: this.failedUrls.size,
    };
  }
}

// Singleton global
export const imageCacheService = new ImageCacheService();
