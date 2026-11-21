/**
 * DataCacheContext — Cache global des données Supabase (v4 - OPTIMISÉ PERFORMANCE)
 *
 * Changements v4 :
 * - TTL : 30s au lieu de 2s (réduction massive des requêtes réseau)
 * - Realtime Supabase : souscription aux changements produits/catégories
 *   → mise à jour instantanée SANS polling agressif
 * - Retry : conservé (3 tentatives, backoff exponentiel)
 * - localStorage : conservé comme cache persistant
 */
import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../api/supabaseClient';
import { imageCacheService } from '../services/ImageCacheService';
import { dataSyncMonitor } from '../services/DataSyncMonitor';
import { safeSetLocalStorage, safeGetLocalStorage } from '../utils/imageUtils';

const DataCacheContext = createContext({});

// TIMING — 30s est suffisant ; les changements admin arrivent via Realtime
const CACHE_TTL      = 30 * 1000;  // 30 secondes
const RETRY_DELAYS   = [500, 1000, 2000];
const MAX_ERROR_LOGS = 50;

export const DataCacheProvider = ({ children }) => {
  const [products,       setProducts]       = useState(() => safeGetLocalStorage('dakora_products', []));
  const [categories,     setCategories]     = useState(() => safeGetLocalStorage('dakora_categories', []));
  const [banners,        setBanners]        = useState(() => safeGetLocalStorage('dakora_banners', []));
  const [ready,          setReady]          = useState(() => !!safeGetLocalStorage('dakora_products'));
  const [error,          setError]          = useState(null);
  const [storageWarning, setStorageWarning] = useState(null);
  const [syncStatus,     setSyncStatus]     = useState('idle');

  const lastFetch    = useRef(0);
  const isRefreshing = useRef(false);
  const retryCount   = useRef(0);
  const productsRef  = useRef([]);
  const errorLogs    = useRef([]);
  const dataHash     = useRef('');

  useEffect(() => { productsRef.current = products; }, [products]);

  const calculateDataHash = useCallback((data) => {
    try {
      return JSON.stringify({
        count:  data.length,
        ids:    data.map(p => p.id).sort().join(','),
        prices: data.flatMap(p => p.variants?.map(v => v.price) || []).sort().join(',')
      });
    } catch { return ''; }
  }, []);

  const logError = useCallback((source, err) => {
    const entry = { timestamp: new Date().toISOString(), source, message: err?.message || String(err) };
    errorLogs.current.push(entry);
    if (errorLogs.current.length > MAX_ERROR_LOGS) errorLogs.current.shift();
    console.error(`[DataCache/${source}]`, err);
  }, []);

  const fetchAll = useCallback(async (force = false) => {
    const now = Date.now();
    if (isRefreshing.current) return;
    if (!force && now - lastFetch.current < CACHE_TTL && productsRef.current.length > 0) return;

    isRefreshing.current = true;
    setSyncStatus('syncing');

    let attempt = 0;
    let lastError = null;

    while (attempt <= RETRY_DELAYS.length) {
      try {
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
          { data: cats,    error: catErr    },
          { data: prods,   error: prodErr   },
          { data: stories, error: storiesErr }
        ] = await Promise.race([fetchPromise, timeoutPromise]);

        if (catErr)     throw new Error(`Categories error: ${catErr.message}`);
        if (prodErr)    throw new Error(`Products error: ${prodErr.message}`);
        if (storiesErr) throw new Error(`Stories error: ${storiesErr.message}`);
        if (!Array.isArray(cats) || !Array.isArray(prods) || !Array.isArray(stories)) {
          throw new Error('Invalid data format from Supabase');
        }

        if (cats?.length > 0) {
          setCategories(cats);
          safeSetLocalStorage('dakora_categories', cats);
        }

        if (stories?.length > 0) {
          setBanners(stories);
          safeSetLocalStorage('dakora_banners', stories);
        }

        if (prods?.length > 0) {
          const sorted = prods.map(p => ({
            ...p,
            product_images: [...(p.product_images || [])].sort((a, b) => {
              if (a.is_main) return -1;
              if (b.is_main) return 1;
              return (a.order_index ?? 99) - (b.order_index ?? 99);
            })
          }));

          const newHash = calculateDataHash(sorted);
          if (newHash !== dataHash.current) {
            dataHash.current = newHash;
            setProducts(sorted);
            const success = safeSetLocalStorage('dakora_products', sorted);
            if (!success) setStorageWarning('localStorage quota exceeded - using memory cache only');
          }

          // Précharger les images (non-bloquant)
          const imagePreloads = sorted
            .map(p => ({
              url: p.product_images?.[0]?.url,
              fallbacks: p.product_images?.slice(1).map(img => img.url).filter(Boolean) || []
            }))
            .filter(img => img.url);
          if (imagePreloads.length > 0) imageCacheService.preloadBatch(imagePreloads);
        }

        lastFetch.current = Date.now();
        setError(null);
        setSyncStatus('idle');
        retryCount.current = 0;
        dataSyncMonitor.recordSyncAttempt(true);

        console.log('[DataCache] ✓ Sync', { products: prods?.length, categories: cats?.length, stories: stories?.length });
        break;

      } catch (err) {
        lastError = err;
        logError(`Attempt ${attempt + 1}`, err);
        dataSyncMonitor.recordSyncAttempt(false, err);

        if (attempt < RETRY_DELAYS.length) {
          await new Promise(r => setTimeout(r, RETRY_DELAYS[attempt]));
          attempt++;
        } else {
          setSyncStatus('error');
          setError(lastError.message);
          break;
        }
      }
    }

    isRefreshing.current = false;
    setReady(true);
  }, [calculateDataHash, logError]);

  // Chargement initial
  useEffect(() => { fetchAll(true); }, [fetchAll]);

  // Polling allégé : 30s
  useEffect(() => {
    const interval = setInterval(() => fetchAll(false), CACHE_TTL);
    return () => clearInterval(interval);
  }, [fetchAll]);

  // Realtime Supabase : invalidation immédiate sur changement admin
  useEffect(() => {
    const channel = supabase
      .channel('dakora-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' },  () => { lastFetch.current = 0; fetchAll(true); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'variants' },  () => { lastFetch.current = 0; fetchAll(true); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'product_images' }, () => { lastFetch.current = 0; fetchAll(true); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'stories' },   () => { lastFetch.current = 0; fetchAll(true); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' },() => { lastFetch.current = 0; fetchAll(true); })
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [fetchAll]);

  // Cleanup logs
  useEffect(() => {
    const id = setInterval(() => {
      if (errorLogs.current.length > MAX_ERROR_LOGS / 2)
        errorLogs.current = errorLogs.current.slice(-MAX_ERROR_LOGS / 2);
    }, 60000);
    return () => clearInterval(id);
  }, []);

  const invalidateCache = useCallback(() => {
    lastFetch.current = 0;
    dataHash.current  = '';
    imageCacheService.clearCache();
    fetchAll(true);
  }, [fetchAll]);

  const value = {
    products, categories, banners, ready, error, storageWarning, syncStatus,
    invalidateCache,
    _getErrorLogs: () => errorLogs.current,
    _getStats: () => ({
      syncStatus,
      lastFetch:     new Date(lastFetch.current).toISOString(),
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
