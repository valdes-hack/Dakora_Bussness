/**
 * ResponsiveImage — Composant robuste pour affichage images avec:
 * - Retry automatique
 * - Fallback vers images alternatives
 * - Placeholder intelligents
 * - Cache validation
 */
import React, { useState, useEffect } from 'react';
import { imageCacheService } from '../../services/ImageCacheService';

/**
 * Composant image sécurisé avec retry et fallback
 * 
 * @param {string} src - URL primaire
 * @param {Array} fallbacks - URLs alternatives
 * @param {string} alt - Texte alternatif
 * @param {string} className - Classes Tailwind
 * @param {Function} onLoad - Callback quand image chargée
 * @param {Function} onError - Callback quand erreur
 * @param {number} maxRetries - Max tentatives
 */
export const ResponsiveImage = React.forwardRef(({
  src,
  fallbacks = [],
  alt = 'Image',
  className = '',
  onLoad,
  onError,
  maxRetries = 3,
  ...imgProps
}, ref) => {
  const [displaySrc, setDisplaySrc] = useState(src);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!src) {
      setLoading(false);
      setError(true);
      return;
    }

    (async () => {
      try {
        setLoading(true);
        setError(false);

        // Valider l'URL avec le service de cache
        const validUrl = await imageCacheService.getImage(src, fallbacks);

        if (validUrl) {
          setDisplaySrc(validUrl);
          setError(false);
        } else {
          setError(true);
          onError?.({ type: 'no_valid_url' });
        }
      } catch (err) {
        console.warn('Image validation error:', err);
        setError(true);
        onError?.({ type: 'validation_error', message: err.message });
      } finally {
        setLoading(false);
      }
    })();
  }, [src, fallbacks]);

  const handleError = () => {
    if (retryCount < maxRetries && fallbacks.length > 0) {
      // Essayer les fallbacks
      const nextFallback = fallbacks[retryCount];
      setDisplaySrc(nextFallback);
      setRetryCount(prev => prev + 1);
    } else {
      setError(true);
      onError?.({ type: 'load_error', url: displaySrc });
    }
  };

  const handleLoad = () => {
    setLoading(false);
    setError(false);
    setRetryCount(0);
    onLoad?.();
  };

  if (error) {
    // Afficher placeholder élégant au lieu de cassé
    return (
      <div
        className={`${className} bg-gradient-to-br from-gray-100 to-gray-200 dark:from-neutral-800 dark:to-neutral-700 flex flex-col items-center justify-center`}
        title={`Image not available: ${src || 'no URL'}`}
      >
        <span className="text-3xl md:text-5xl opacity-50">📦</span>
        {alt && <span className="text-[8px] text-gray-400 mt-1 font-bold">Image indisponible</span>}
      </div>
    );
  }

  return (
    <img
      ref={ref}
      src={displaySrc}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={handleError}
      onLoad={handleLoad}
      className={className}
      {...imgProps}
    />
  );
});

ResponsiveImage.displayName = 'ResponsiveImage';

export default ResponsiveImage;
