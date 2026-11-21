/**
 * useImageValidation — Hook pour valider et charger images avec fallback
 * 
 * Usage:
 * const { url, loading, error } = useImageValidation(primaryUrl, fallbackUrls);
 */
import { useState, useEffect } from 'react';
import { imageCacheService } from '../services/ImageCacheService';

export const useImageValidation = (primaryUrl, fallbackUrls = []) => {
  const [url, setUrl] = useState(null);
  const [loading, setLoading] = useState(!!primaryUrl);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!primaryUrl) {
      setLoading(false);
      setUrl(null);
      return;
    }

    (async () => {
      try {
        setLoading(true);
        setError(null);

        // Utiliser le service de cache pour valider
        const validUrl = await imageCacheService.getImage(primaryUrl, fallbackUrls);

        if (validUrl) {
          setUrl(validUrl);
        } else {
          setUrl(null);
          setError('Image not available');
        }
      } catch (err) {
        console.warn('Image validation error:', err);
        setUrl(null);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [primaryUrl, fallbackUrls]);

  return { url, loading, error };
};

export default useImageValidation;
