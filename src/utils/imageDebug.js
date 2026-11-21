/**
 * Image Debug Utilities — Pour tester et monitorer les images
 * 
 * À utiliser dans la console du navigateur pour diagnostiquer les problèmes
 */

import { imageCacheService } from '../services/ImageCacheService';
import { getLocalStorageSize, safeGetLocalStorage } from './imageUtils';
import { IMAGE_CONFIG } from '../config/imageConfig';

/**
 * Rapport complet santé des images
 */
export const getImageHealthReport = () => {
  const stats = imageCacheService.getStats();
  const lsSize = getLocalStorageSize();
  const products = safeGetLocalStorage('dakora_products', []);
  const categories = safeGetLocalStorage('dakora_categories', []);
  const banners = safeGetLocalStorage('dakora_banners', []);

  const totalImages = [
    ...products.flatMap(p => p.product_images || []),
    ...banners
  ].length;

  return {
    timestamp: new Date().toISOString(),
    config: {
      cacheTTL: IMAGE_CONFIG.CACHE.TTL / 1000 + 's',
      fastRefresh: IMAGE_CONFIG.CACHE.FAST_REFRESH / 1000 + 's',
      maxRetries: IMAGE_CONFIG.RETRY.MAX_ATTEMPTS,
      storageQuota: IMAGE_CONFIG.STORAGE.MAX_SIZE / (1024 * 1024) + 'MB'
    },
    cache: {
      ...stats,
      cachedBytes: stats.cacheSize * 100
    },
    localStorage: {
      usedBytes: lsSize,
      usedMB: (lsSize / (1024 * 1024)).toFixed(2),
      quotaMB: (IMAGE_CONFIG.STORAGE.MAX_SIZE / (1024 * 1024)).toFixed(2),
      usage: ((lsSize / IMAGE_CONFIG.STORAGE.MAX_SIZE) * 100).toFixed(1) + '%',
      items: {
        products: products.length,
        categories: categories.length,
        banners: banners.length
      }
    },
    images: {
      total: totalImages,
      cached: stats.cachedUrls,
      failed: stats.failedUrls,
      status: totalImages > 0 ? 
        ((stats.cachedUrls / totalImages) * 100).toFixed(1) + '% cached' :
        'No images'
    },
    health: {
      cacheOK: stats.cachedUrls >= 0,
      localStorageOK: lsSize < IMAGE_CONFIG.STORAGE.MAX_SIZE,
      productsOK: products.length > 0,
      imagesOK: stats.failedUrls === 0
    }
  };
};

/**
 * Test validation d'une URL
 */
export const testImageUrl = async (url) => {
  console.log(`Testing image URL: ${url}`);
  
  try {
    const validUrl = await imageCacheService.getImage(url);
    console.log(`✅ Valid: ${validUrl || 'Failed with fallbacks'}`);
    return { valid: !!validUrl, url: validUrl };
  } catch (error) {
    console.error(`❌ Error: ${error.message}`);
    return { valid: false, error: error.message };
  }
};

/**
 * Teste un batch d'URLs
 */
export const testImageBatch = async (urls) => {
  console.log(`Testing ${urls.length} image URLs...`);
  
  const results = await Promise.all(
    urls.map(url => testImageUrl(url))
  );
  
  const valid = results.filter(r => r.valid).length;
  console.log(`Results: ${valid}/${urls.length} valid`);
  
  return results;
};

/**
 * Simule une disparition d'image (pour tester recovery)
 */
export const simulateImageDisappearance = (productId) => {
  console.log(`Simulating image disappearance for product ${productId}`);
  
  const products = safeGetLocalStorage('dakora_products', []);
  const product = products.find(p => p.id === productId);
  
  if (!product) {
    console.error('Product not found');
    return false;
  }
  
  // Clear images
  product.product_images = [];
  localStorage.setItem('dakora_products', JSON.stringify(products));
  
  console.log('✅ Images cleared (simulated disappearance)');
  console.log('Images should reload from cache in next refresh');
  
  return true;
};

/**
 * Simule localStorage quota exceeded
 */
export const simulateStorageQuota = () => {
  console.log('Simulating localStorage quota exceeded...');
  
  const largeData = new Array(1000000)
    .fill('x')
    .join('');
  
  try {
    localStorage.setItem('dakora_quota_test', largeData);
    console.log('⚠️ Quota not exceeded (data written)');
    localStorage.removeItem('dakora_quota_test');
  } catch (error) {
    console.log('✅ Quota exceeded (as expected)');
    console.log('Error:', error.message);
  }
};

/**
 * Clear tout le cache image
 */
export const clearImageCache = () => {
  console.log('Clearing image cache...');
  imageCacheService.clearCache();
  console.log('✅ Cache cleared');
  console.log('Next refresh will reload all images from Supabase');
};

/**
 * Clear localStorage
 */
export const clearLocalStorage = () => {
  console.log('Clearing localStorage...');
  localStorage.removeItem('dakora_products');
  localStorage.removeItem('dakora_categories');
  localStorage.removeItem('dakora_banners');
  console.log('✅ LocalStorage cleared');
  console.log('Refresh page to reload all data');
};

/**
 * Export debug stats
 */
export const exportStats = () => {
  const report = getImageHealthReport();
  const json = JSON.stringify(report, null, 2);
  console.log(json);
  
  // Copier en clipboard
  navigator.clipboard.writeText(json).then(() => {
    console.log('✅ Stats copied to clipboard');
  });
  
  return report;
};

/**
 * Setup console API pour debug facile
 */
export const setupDebugAPI = () => {
  if (window.__dakora__) return;
  
  window.__dakora__ = {
    imageHealth: getImageHealthReport,
    testImageUrl,
    testImageBatch,
    simulateDisappearance: simulateImageDisappearance,
    simulateQuota: simulateStorageQuota,
    clearCache: clearImageCache,
    clearStorage: clearLocalStorage,
    exportStats,
    imageCache: imageCacheService
  };
  
  console.log('🎯 Dakora Debug API ready!');
  console.log('Available commands:');
  console.log('  window.__dakora__.imageHealth() - Full health report');
  console.log('  window.__dakora__.testImageUrl(url) - Test single URL');
  console.log('  window.__dakora__.clearCache() - Clear image cache');
  console.log('  window.__dakora__.exportStats() - Export as JSON');
  console.log('');
};

/**
 * Initialiser au démarrage
 */
if (typeof window !== 'undefined') {
  setupDebugAPI();
}

export default {
  getImageHealthReport,
  testImageUrl,
  testImageBatch,
  simulateImageDisappearance,
  simulateStorageQuota,
  clearImageCache,
  clearLocalStorage,
  exportStats,
  setupDebugAPI
};
