/**
 * DataCacheContext — Cache global des données Supabase (v3 - RAPID REFRESH)
 *
 * Principe : on charge produits + catégories au démarrage de l'app.
 * Rafraîchissement automatique toutes les 2s pour les données temps réel (promotions, prix, stock).
 * Toutes les pages lisent depuis ce cache en mémoire → 0ms d'attente.
 * Protection contre les plantages : debouncing, retry automatique, error handling.
 *
 * ARCHITECTURE:
 * - TTL: 2s (rafraîchissement temps réel)
 * - Debouncing: Évite les appels simultanés
 * - Retry: 3 tentatives avec exponential backoff (500ms → 1s → 2s)
 * - Error handling: Fallback localStorage, logging étendu
 * - Memory management: Cleanup interval, limite de logs
 * - Stability checks: Validation des données, déduplication
 */
import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../api/supabaseClient';
import { imageCacheService } from '../services/ImageCacheService';
import { dataSyncMonitor } from '../services/DataSyncMonitor';
import { safeSetLocalStorage, safeGetLocalStorage, getLocalStorageSize } from '../utils/imageUtils';

const DataCacheContext = createContext({});

// RAPID REFRESH TIMING - Toutes les 2 secondes
const CACHE_TTL = 2 * 1000; // 2 secondes
const INITIAL_LOAD_TTL = 0; // Charger immédiatement au démarrage
const RETRY_DELAYS = [500, 1000, 2000]; // Exponential backoff: 500ms, 1s, 2s
const MAX_ERROR_LOGS = 50; // Limiter les logs pour ne pas planter la mémoire

export const DataCacheProvider = ({ children }) => {
  // État principal
  const [products, setProducts]     = useState(() => safeGetLocalStorage('dakora_products', []));
  const [categories, setCategories] = useState(() => safeGetLocalStorage('dakora_categories', []));
  const [banners, setBanners]       = useState(() => safeGetLocalStorage('dakora_banners', []));
  const [ready, setReady]           = useState(() => !!safeGetLocalStorage('dakora_products'));
  const [error, setError]           = useState(null);
  const [storageWarning, setStorageWarning] = useState(null);
  const [syncStatus, setSyncStatus] = useState('idle'); // idle, syncing, error
  
  // Refs pour gérer l'état sans causer de re-renders
  const lastFetch = useRef(0);
  const isRefreshing = useRef(false);
  const retryCount = useRef(0);
  const productsRef = useRef([]);
  const errorLogs = useRef([]);
  const dataHash = useRef(''); // Pour détecter les changements réels

  // Synchronise le ref à chaque changement d'état
  useEffect(() => { productsRef.current = products; }, [products]);

  /**
   * Calcule un hash simple pour détecter les changements
   * @private
   */
  const calculateDataHash = useCallback((data) => {
    try {
      return JSON.stringify({
        count: data.length,
        ids: data.map(p => p.id).sort().join(','),
        prices: data.flatMap(p => p.variants?.map(v => v.price) || []).sort().join(',')
      });
    } catch {
      return '';
    }
  }, []);

  /**
   * Log les erreurs avec limite de mémoire
   * @private
   */
  const logError = useCallback((source, err) => {
    const logEntry = {
      timestamp: new Date().toISOString(),
      source,
      message: err?.message || String(err)
    };
    
    errorLogs.current.push(logEntry);
    if (errorLogs.current.length > MAX_ERROR_LOGS) {
      errorLogs.current.shift(); // Supprimer le plus ancien
    }
    
    console.error(`[DataCache/${source}]`, err);
  }, []);

  /**
   * Récupère toutes les données avec retry automatique
   * Pas de rafraîchissement simultané (debouncing)
   */
  const fetchAll = useCallback(async (force = false) => {
    const now = Date.now();
    
    // Éviter les appels simultanés (debouncing critique)
    if (isRefreshing.current) {
      console.warn('[DataCache] Fetch already in progress, skipping');
      return;
    }
    
    // Respect du TTL (sauf si force=true)
    if (!force && now - lastFetch.current < CACHE_TTL && productsRef.current.length > 0) {
      return;
    }

    isRefreshing.current = true;
    setSyncStatus('syncing');

    let attempt = 0;
    let lastError = null;

    while (attempt <= RETRY_DELAYS.length) {
      try {
        // Ajouter un timeout global pour éviter les freezes
        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Fetch timeout (15s)')), 15000)
        );

        const fetchPromise = Promise.all([
          supabase
            .from('categories')
            .select('id, name_fr, name_en, icon_url, slug, order_index')
            .order('order_index'),

          supabase
            .from('products')
            .select(`
              id, name_fr, name_en, badge, category_id, is_active, order_index,
              description_fr, description_en,
              categories(id, name_fr, name_en),
              variants(id, label_fr, label_en, price, old_price, stock_quantity),
              product_images(id, url, is_main, order_index)
            `)
            .eq('is_active', true)
            .order('order_index')
            .order('created_at', { ascending: false }),

          supabase
            .from('stories')
            .select('*')
            .eq('is_active', true)
            .order('created_at', { ascending: false })
        ]);

        const [
          { data: cats, error: catErr },
          { data: prods, error: prodErr },
          { data: stories, error: storiesErr }
        ] = await Promise.race([fetchPromise, timeoutPromise]);

        // Vérifier les erreurs
        if (catErr) throw new Error(`Categories error: ${catErr.message}`);
        if (prodErr) throw new Error(`Products error: ${prodErr.message}`);
        if (storiesErr) throw new Error(`Stories error: ${storiesErr.message}`);

        // Valider les données
        if (!Array.isArray(cats) || !Array.isArray(prods) || !Array.isArray(stories)) {
          throw new Error('Invalid data format from Supabase');
        }

        // Mettre à jour les catégories
        if (cats?.length > 0) {
          setCategories(cats);
          safeSetLocalStorage('dakora_categories', cats);
        }

        // Mettre à jour les banners
        if (stories?.length > 0) {
          setBanners(stories);
          safeSetLocalStorage('dakora_banners', stories);
        }

        // Mettre à jour les produits avec déduplication
        if (prods?.length > 0) {
          const sorted = prods.map(p => ({
            ...p,
            product_images: [...(p.product_images || [])].sort((a, b) => {
              if (a.is_main) return -1;
              if (b.is_main) return 1;
              return (a.order_index ?? 99) - (b.order_index ?? 99);
            })
          }));

          // Vérifier si les données ont réellement changé
          const newHash = calculateDataHash(sorted);
          if (newHash !== dataHash.current) {
            dataHash.current = newHash;
            setProducts(sorted);
            
            // Sauvegarder avec gestion quota
            const success = safeSetLocalStorage('dakora_products', sorted);
            if (!success) {
              setStorageWarning('localStorage quota exceeded - using memory cache only');
            }
          }

          // Précharger les images (non-blocking)
          const imagePreloads = sorted.map(p => ({
            url: p.product_images?.[0]?.url,
            fallbacks: p.product_images?.slice(1).map(img => img.url).filter(Boolean) || []
          })).filter(img => img.url);
          
          if (imagePreloads.length > 0) {
            imageCacheService.preloadBatch(imagePreloads);
          }
        }

        // Succès
        lastFetch.current = Date.now();
        setError(null);
        setSyncStatus('idle');
        retryCount.current = 0;
        
        // Enregistrer le succès dans le monitor
        dataSyncMonitor.recordSyncAttempt(true);
        
        console.log('[DataCache] ✓ Sync successful', {
          products: prods?.length,
          categories: cats?.length,
          stories: stories?.length
        });

        break; // Sortir de la boucle de retry
      } catch (err) {
        lastError = err;
        logError(`Attempt ${attempt + 1}`, err);
        
        // Enregistrer l'erreur dans le monitor
        dataSyncMonitor.recordSyncAttempt(false, err);

        // Retry logic
        if (attempt < RETRY_DELAYS.length) {
          const delayMs = RETRY_DELAYS[attempt];
          console.warn(`[DataCache] Retrying in ${delayMs}ms (attempt ${attempt + 1}/${RETRY_DELAYS.length})`);
          await new Promise(resolve => setTimeout(resolve, delayMs));
          attempt++;
        } else {
          // Tous les retries ont échoué
          setSyncStatus('error');
          setError(lastError.message);
          console.error('[DataCache] ✗ All retry attempts failed');
          break;
        }
      }
    }

    isRefreshing.current = false;
    setReady(true);
  }, [calculateDataHash, logError]);

  // Chargement initial immédiat
  useEffect(() => {
    fetchAll(true);
  }, [fetchAll]);

  // Rafraîchissement automatique toutes les 2 secondes
  useEffect(() => {
    const interval = setInterval(() => {
      fetchAll(false); // Respecte le TTL
    }, CACHE_TTL);

    return () => clearInterval(interval);
  }, [fetchAll]);

  // Cleanup: vider les logs en arrière-plan
  useEffect(() => {
    const cleanupInterval = setInterval(() => {
      if (errorLogs.current.length > MAX_ERROR_LOGS / 2) {
        errorLogs.current = errorLogs.current.slice(-MAX_ERROR_LOGS / 2);
      }
    }, 60000); // Cleanup toutes les 60s

    return () => clearInterval(cleanupInterval);
  }, []);

  /** Appelé après une sauvegarde/suppression admin */
  const invalidateCache = useCallback(() => {
    lastFetch.current = 0;
    dataHash.current = '';
    imageCacheService.clearCache();
    fetchAll(true);
  }, [fetchAll]);

  const value = { 
    products, 
    categories, 
    banners, 
    ready, 
    error, 
    storageWarning,
    syncStatus,
    invalidateCache,
    // API de debug
    _getErrorLogs: () => errorLogs.current,
    _getStats: () => ({
      syncStatus,
      lastFetch: new Date(lastFetch.current).toISOString(),
      productsCount: products.length,
      errorLogCount: errorLogs.current.length
    })
  };

  return (
    <DataCacheContext.Provider value={value}>
      {children}
    </DataCacheContext.Provider>
  );
};

export const useDataCache = () => useContext(DataCacheContext);
