/**
 * Utilitaires image pour gestion robuste
 */
import { imageCacheService } from '../services/ImageCacheService';

/**
 * Hook pour charger une image avec fallback et error handling
 * Retourne {url, loading, error}
 */
export const useImageLoader = (primaryUrl, fallbackUrls = []) => {
  const [imageUrl, setImageUrl] = React.useState(primaryUrl);
  const [loading, setLoading] = React.useState(!!primaryUrl);
  const [error, setError] = React.useState(null);

  React.useEffect(() => {
    if (!primaryUrl) {
      setLoading(false);
      return;
    }

    (async () => {
      try {
        setLoading(true);
        const validUrl = await imageCacheService.getImage(primaryUrl, fallbackUrls);

        if (validUrl) {
          setImageUrl(validUrl);
          setError(null);
        } else {
          setImageUrl(null);
          setError('Image not available');
        }
      } catch (err) {
        setImageUrl(null);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [primaryUrl, fallbackUrls]);

  return { url: imageUrl, loading, error };
};

/**
 * Extrait URLs de secours d'un produit
 */
export const getImageFallbacks = (product) => {
  if (!product || !product.product_images) return [];
  
  // Retourner toutes les images sauf la première (principale)
  return product.product_images
    .slice(1)
    .map(img => img.url)
    .filter(Boolean);
};

/**
 * Valide et sanitize une URL d'image
 */
export const sanitizeImageUrl = (url) => {
  if (!url || typeof url !== 'string') return null;
  
  try {
    // Vérifier que c'est une URL valide
    new URL(url);
    return url.trim();
  } catch {
    console.warn('Invalid image URL:', url);
    return null;
  }
};

/**
 * Crée une URL avec params de cache busting
 */
export const addCacheBustParam = (url) => {
  if (!url) return url;
  
  try {
    const urlObj = new URL(url);
    // Ajouter timestamp pour forcer refresh
    urlObj.searchParams.set('t', Date.now().toString());
    return urlObj.toString();
  } catch {
    return url;
  }
};

/**
 * Récupère l'image principale d'un produit
 */
export const getPrimaryImage = (product) => {
  if (!product?.product_images?.length) return null;
  
  // Chercher l'image marquée comme principale
  const mainImage = product.product_images.find(img => img.is_main);
  return mainImage?.url || product.product_images[0]?.url;
};

/**
 * Validateur localStorage avec gestion erreurs
 */
export const safeSetLocalStorage = (key, value, maxSize = 4 * 1024 * 1024) => {
  try {
    const json = JSON.stringify(value);
    
    // Vérifier taille approximative
    if (json.length > maxSize) {
      console.warn(`LocalStorage item "${key}" exceeds ${maxSize} bytes, truncating...`);
      // Truncate si liste (ex: products)
      if (Array.isArray(value) && value.length > 10) {
        value = value.slice(0, Math.floor(value.length * 0.8));
        return safeSetLocalStorage(key, value, maxSize);
      }
    }

    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    if (error.name === 'QuotaExceededError') {
      console.error(`LocalStorage quota exceeded for "${key}"`);
      // Essayer de libérer de la place
      try {
        localStorage.removeItem('dakora_cache_temp');
        localStorage.setItem(key, JSON.stringify(value));
        return true;
      } catch {
        console.error('Cannot write to localStorage');
        return false;
      }
    }
    console.error(`LocalStorage error for "${key}":`, error);
    return false;
  }
};

/**
 * Récupérateur localStorage sécurisé
 */
export const safeGetLocalStorage = (key, defaultValue = null) => {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : defaultValue;
  } catch (error) {
    console.warn(`LocalStorage parse error for "${key}":`, error);
    return defaultValue;
  }
};

/**
 * Monitor localStorage size
 */
export const getLocalStorageSize = () => {
  try {
    let total = 0;
    for (const key in localStorage) {
      if (localStorage.hasOwnProperty(key)) {
        total += localStorage.getItem(key).length + key.length;
      }
    }
    return total;
  } catch {
    return 0;
  }
};
