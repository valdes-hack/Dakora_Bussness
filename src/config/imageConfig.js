/**
 * IMAGE CONFIGURATION — Configuration centralisée pour toute gestion d'images
 * 
 * Cette configuration garantit la cohérence à travers toute l'application
 */

export const IMAGE_CONFIG = {
  // Cache durations (en ms)
  CACHE: {
    TTL: 30 * 1000, // 30 secondes (au lieu de 2s = moins de flickering)
    FAST_REFRESH: 30 * 1000, // 30 secondes (shop/home)
    STORAGE_CACHE_CONTROL: '3600', // 1 heure Supabase cache
    BROWSER_MAX_AGE: 3600 // 1 heure browser cache
  },

  // Image retry settings
  RETRY: {
    MAX_ATTEMPTS: 3,
    INITIAL_DELAY: 1000, // 1s
    EXPONENTIAL_BACKOFF: true, // 1s, 2s, 4s...
    TIMEOUT: 5000 // 5s timeout per request
  },

  // Upload settings
  UPLOAD: {
    MAX_FILE_SIZE: 5 * 1024 * 1024, // 5MB
    ALLOWED_TYPES: ['image/jpeg', 'image/png', 'image/webp'],
    BUCKET_NAME: 'products',
    AUTO_OPTIMIZE: true // Resize/optimize on upload
  },

  // Local storage settings
  STORAGE: {
    KEYS: {
      PRODUCTS: 'dakora_products',
      CATEGORIES: 'dakora_categories',
      BANNERS: 'dakora_banners'
    },
    MAX_SIZE: 5 * 1024 * 1024, // 5MB max per key
    QUOTA_WARNING_THRESHOLD: 4 * 1024 * 1024 // Alert at 4MB
  },

  // Image preload settings
  PRELOAD: {
    BATCH_SIZE: 10, // Précharger 10 images à la fois
    CONCURRENT: 3, // 3 requêtes simultanées
    PRIORITY: ['main', 'featured', 'home'] // Par priorité
  },

  // Fallback/Placeholder
  FALLBACK: {
    PLACEHOLDER: '📦', // Emoji fallback
    PLACEHOLDER_BG: 'bg-gradient-to-br from-gray-100 to-gray-200 dark:from-neutral-800 dark:to-neutral-700',
    SHOW_ERROR_MESSAGE: false // Ne pas afficher "Image indisponible"
  },

  // Monitoring
  MONITORING: {
    LOG_FAILURES: true,
    TRACK_PERFORMANCE: true,
    MAX_LOG_SIZE: 1000 // Keep last 1000 events
  }
};

/**
 * Validation de configuration au startup
 */
export const validateImageConfig = () => {
  const errors = [];

  if (!IMAGE_CONFIG.CACHE.TTL || IMAGE_CONFIG.CACHE.TTL < 1000) {
    errors.push('CACHE.TTL must be at least 1s');
  }

  if (IMAGE_CONFIG.UPLOAD.MAX_FILE_SIZE > 10 * 1024 * 1024) {
    errors.push('UPLOAD.MAX_FILE_SIZE is too large (>10MB)');
  }

  if (IMAGE_CONFIG.RETRY.MAX_ATTEMPTS < 1) {
    errors.push('RETRY.MAX_ATTEMPTS must be >= 1');
  }

  if (errors.length > 0) {
    console.error('Image configuration errors:', errors);
    return false;
  }

  return true;
};

/**
 * Get cache TTL based on page context
 */
export const getCacheTTL = (context = 'default') => {
  const ttlMap = {
    'shop': IMAGE_CONFIG.CACHE.FAST_REFRESH,
    'home': IMAGE_CONFIG.CACHE.FAST_REFRESH,
    'product': IMAGE_CONFIG.CACHE.TTL,
    'admin': IMAGE_CONFIG.CACHE.TTL,
    'default': IMAGE_CONFIG.CACHE.TTL
  };

  return ttlMap[context] || IMAGE_CONFIG.CACHE.TTL;
};

export default IMAGE_CONFIG;
