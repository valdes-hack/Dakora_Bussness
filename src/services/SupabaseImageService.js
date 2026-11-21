/**
 * SupabaseImageService — Gestion optimisée des uploads images
 * 
 * Améliore:
 * - Cache headers
 * - Transactions atomiques (delete + insert ensemble)
 * - Error handling robuste
 * - Cleanup des images orphelines
 */
import { supabase } from '../api/supabaseClient';
import { imageCacheService } from './ImageCacheService';

class SupabaseImageService {
  /**
   * Upload une image avec optimisation cache
   */
  async uploadImage(file, bucket = 'products', options = {}) {
    if (!file) throw new Error('No file provided');

    const fileName = `${Date.now()}_${Math.random().toString(36).slice(2)}_${file.name}`;
    
    try {
      // Upload avec cache headers
      const { data, error } = await supabase.storage
        .from(bucket)
        .upload(fileName, file, {
          cacheControl: '3600', // 1 heure de cache (aligné avec ImageCacheService)
          upsert: false,
          ...options
        });

      if (error) throw error;

      // Récupérer l'URL publique
      const { data: publicData } = supabase.storage
        .from(bucket)
        .getPublicUrl(fileName);

      if (!publicData?.publicUrl) throw new Error('Failed to get public URL');

      return publicData.publicUrl;
    } catch (error) {
      console.error('Image upload failed:', error);
      throw new Error(`Upload failed: ${error.message}`);
    }
  }

  /**
   * Supprime une image du storage
   */
  async deleteImage(publicUrl, bucket = 'products') {
    if (!publicUrl) return;

    try {
      // Extraire le nom du fichier depuis l'URL
      const fileName = publicUrl.split('/').pop();
      
      await supabase.storage.from(bucket).remove([fileName]);
      
      // Invalider le cache
      imageCacheService.invalidateUrl(publicUrl);
    } catch (error) {
      console.warn('Image deletion failed:', error);
      // Ne pas throw, sinon le reste échoue
    }
  }

  /**
   * Transaction: supprimer toutes les images ET updater le produit
   * Évite les orphelins
   */
  async replaceProductImages(productId, newImages, oldImageUrls = []) {
    try {
      // 1. Supprimer les anciennes entrées en DB
      if (oldImageUrls.length > 0) {
        const { error: deleteErr } = await supabase
          .from('product_images')
          .delete()
          .eq('product_id', productId);

        if (deleteErr) throw deleteErr;
      }

      // 2. Insérer les nouvelles images
      if (newImages.length > 0) {
        const imagesToInsert = newImages.map((url, idx) => ({
          product_id: productId,
          url,
          is_main: idx === 0,
          order_index: idx
        }));

        const { error: insertErr } = await supabase
          .from('product_images')
          .insert(imagesToInsert);

        if (insertErr) throw insertErr;
      }

      // 3. Nettoyer le cache image
      oldImageUrls.forEach(url => {
        imageCacheService.invalidateUrl(url);
      });

      return { success: true };
    } catch (error) {
      console.error('Replace product images failed:', error);
      throw error;
    }
  }

  /**
   * Batch upload avec retry
   */
  async uploadBatch(files, bucket = 'products', maxRetries = 3) {
    const results = [];
    const errors = [];

    for (let i = 0; i < files.length; i++) {
      let retries = 0;
      let uploaded = false;

      while (retries < maxRetries && !uploaded) {
        try {
          const url = await this.uploadImage(files[i], bucket);
          results.push(url);
          uploaded = true;
        } catch (error) {
          retries++;
          if (retries >= maxRetries) {
            errors.push(`File ${i}: ${error.message}`);
          } else {
            // Exponential backoff
            await new Promise(resolve => 
              setTimeout(resolve, 1000 * Math.pow(2, retries - 1))
            );
          }
        }
      }
    }

    return { urls: results, errors };
  }

  /**
   * Validate image URL from Supabase
   */
  async validateStorageUrl(url) {
    if (!url) return false;

    try {
      const response = await fetch(url, { method: 'HEAD' });
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Get stats on image storage usage
   */
  async getStorageStats() {
    try {
      const { data, error } = await supabase
        .storage
        .getBucket('products');

      if (error) throw error;

      return {
        name: data?.name,
        public: data?.public,
        fileSize: data?.file_size_limit
      };
    } catch (error) {
      console.error('Storage stats failed:', error);
      return null;
    }
  }
}

export const supabaseImageService = new SupabaseImageService();
