/**
 * ImageHealthMonitor — Composant de monitoring pour images (Admin)
 * 
 * Affiche en temps réel:
 * - Cache stats
 * - localStorage usage
 * - Failed images
 * - Health status
 */

import React, { useState, useEffect } from 'react';
import { imageCacheService } from '../../services/ImageCacheService';
import { getLocalStorageSize, safeGetLocalStorage } from '../../utils/imageUtils';
import { IMAGE_CONFIG } from '../../config/imageConfig';
import { Activity, AlertCircle, CheckCircle2, HardDrive, Database, Zap } from 'lucide-react';

export const ImageHealthMonitor = ({ compact = false }) => {
  const [stats, setStats] = useState(null);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const updateStats = () => {
      const cacheStats = imageCacheService.getStats();
      const lsSize = getLocalStorageSize();
      const products = safeGetLocalStorage('dakora_products', []);

      const totalImages = products.flatMap(p => p.product_images || []).length;

      setStats({
        cache: {
          cached: cacheStats.cachedUrls,
          failed: cacheStats.failedUrls
        },
        localStorage: {
          used: lsSize,
          usedMB: (lsSize / (1024 * 1024)).toFixed(2),
          quota: (IMAGE_CONFIG.STORAGE.MAX_SIZE / (1024 * 1024)).toFixed(1),
          percent: ((lsSize / IMAGE_CONFIG.STORAGE.MAX_SIZE) * 100).toFixed(1)
        },
        images: {
          total: totalImages,
          cached: cacheStats.cachedUrls
        },
        health: {
          storage: lsSize < IMAGE_CONFIG.STORAGE.MAX_SIZE,
          cache: cacheStats.failedUrls < totalImages * 0.1, // < 10% errors
          all: (lsSize < IMAGE_CONFIG.STORAGE.MAX_SIZE) && 
               (cacheStats.failedUrls < totalImages * 0.1)
        }
      });
    };

    updateStats();
    const interval = setInterval(updateStats, 2000);
    return () => clearInterval(interval);
  }, []);

  if (!stats) return <div className="animate-pulse h-20 bg-gray-100 rounded-lg" />;

  if (compact) {
    return (
      <div className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-white/5 rounded-lg border border-gray-200 dark:border-white/10">
        <div className={`w-2 h-2 rounded-full ${stats.health.all ? 'bg-green-500' : 'bg-red-500'}`} />
        <span className="text-xs font-bold text-gray-600 dark:text-gray-300">
          {stats.images.cached}/{stats.images.total} images • {stats.localStorage.usedMB}/{stats.localStorage.quota}MB
        </span>
      </div>
    );
  }

  return (
    <div className="p-6 bg-white dark:bg-neutral-900 rounded-2xl border border-gray-200 dark:border-white/10 space-y-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-black uppercase tracking-tight flex items-center gap-2">
          <Activity size={18} className="text-dakora-green" />
          Image Health
        </h3>
        <button
          onClick={() => setRefresh(r => r + 1)}
          className="text-xs font-bold text-gray-400 hover:text-dakora-green px-3 py-1 rounded-lg hover:bg-gray-50 dark:hover:bg-white/5"
        >
          Refresh
        </button>
      </div>

      {/* Status Overall */}
      <div className={`p-4 rounded-xl border-2 flex items-center gap-3 ${
        stats.health.all 
          ? 'bg-green-50 dark:bg-green-500/10 border-green-200 dark:border-green-500/20'
          : 'bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/20'
      }`}>
        {stats.health.all ? (
          <CheckCircle2 size={24} className="text-green-500" />
        ) : (
          <AlertCircle size={24} className="text-red-500" />
        )}
        <div>
          <p className={`font-black text-sm ${stats.health.all ? 'text-green-700' : 'text-red-700'}`}>
            {stats.health.all ? '✅ All Systems OK' : '⚠️ Issues Detected'}
          </p>
          <p className={`text-xs ${stats.health.all ? 'text-green-600' : 'text-red-600'}`}>
            Images and cache are working properly
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {/* Cache Stats */}
        <div className="p-4 bg-blue-50 dark:bg-blue-500/10 rounded-xl border border-blue-200 dark:border-blue-500/20">
          <div className="flex items-center gap-2 mb-2">
            <Zap size={16} className="text-blue-500" />
            <p className="text-xs font-bold text-blue-700 uppercase">Cache</p>
          </div>
          <p className="text-2xl font-black text-blue-900 dark:text-blue-300">
            {stats.cache.cached}
          </p>
          <p className="text-xs text-blue-600 mt-1">
            {stats.cache.failed > 0 && `${stats.cache.failed} failed`}
          </p>
        </div>

        {/* Images Stats */}
        <div className="p-4 bg-purple-50 dark:bg-purple-500/10 rounded-xl border border-purple-200 dark:border-purple-500/20">
          <div className="flex items-center gap-2 mb-2">
            <Database size={16} className="text-purple-500" />
            <p className="text-xs font-bold text-purple-700 uppercase">Images</p>
          </div>
          <p className="text-2xl font-black text-purple-900 dark:text-purple-300">
            {stats.images.cached}/{stats.images.total}
          </p>
          <p className="text-xs text-purple-600 mt-1">
            {((stats.images.cached / (stats.images.total || 1)) * 100).toFixed(0)}% cached
          </p>
        </div>

        {/* LocalStorage */}
        <div className="col-span-2 p-4 bg-orange-50 dark:bg-orange-500/10 rounded-xl border border-orange-200 dark:border-orange-500/20">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <HardDrive size={16} className="text-orange-500" />
              <p className="text-xs font-bold text-orange-700 uppercase">Local Storage</p>
            </div>
            <span className={`text-xs font-black px-2 py-1 rounded-lg ${
              stats.health.storage 
                ? 'bg-green-100 text-green-700' 
                : 'bg-red-100 text-red-700'
            }`}>
              {stats.localStorage.percent}%
            </span>
          </div>
          <div className="space-y-2">
            <div className="w-full bg-orange-200 dark:bg-orange-500/20 rounded-full h-2 overflow-hidden">
              <div
                className={`h-full transition-all ${
                  stats.health.storage 
                    ? 'bg-orange-500' 
                    : 'bg-red-500'
                }`}
                style={{ width: `${stats.localStorage.percent}%` }}
              />
            </div>
            <p className="text-xs text-orange-600">
              {stats.localStorage.usedMB} / {stats.localStorage.quota} MB
            </p>
          </div>
        </div>
      </div>

      {/* Config Info */}
      <div className="p-3 bg-gray-50 dark:bg-white/5 rounded-lg text-xs text-gray-600 dark:text-gray-400">
        <p className="font-bold mb-1">Configuration:</p>
        <p>• Cache TTL: {IMAGE_CONFIG.CACHE.TTL / 1000}s</p>
        <p>• Retry: {IMAGE_CONFIG.RETRY.MAX_ATTEMPTS}x with backoff</p>
        <p>• Storage Quota: {IMAGE_CONFIG.STORAGE.MAX_SIZE / (1024 * 1024)}MB</p>
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        <button
          onClick={() => {
            imageCacheService.clearCache();
            setRefresh(r => r + 1);
          }}
          className="flex-1 px-3 py-2 bg-red-100 dark:bg-red-500/20 text-red-700 text-xs font-bold rounded-lg hover:bg-red-200 dark:hover:bg-red-500/30 transition-all"
        >
          Clear Cache
        </button>
        <button
          onClick={() => {
            navigator.clipboard.writeText(JSON.stringify(stats, null, 2));
          }}
          className="flex-1 px-3 py-2 bg-blue-100 dark:bg-blue-500/20 text-blue-700 text-xs font-bold rounded-lg hover:bg-blue-200 dark:hover:bg-blue-500/30 transition-all"
        >
          Export Stats
        </button>
      </div>
    </div>
  );
};

export default ImageHealthMonitor;
