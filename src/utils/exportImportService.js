import { supabase } from '../api/supabaseClient';

/**
 * Service pour exporter et importer des produits/catégories avec images
 */

// ════════════════════════════════════════════════════════════════════════════
// EXPORT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Télécharge une image depuis une URL et retourne base64
 */
export const downloadImageAsBase64 = async (url) => {
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (error) {
    console.warn(`Failed to download image: ${url}`, error);
    return null;
  }
};

/**
 * Exporte tous les produits avec images et variants en JSON
 */
export const exportProducts = async (selectedIds = null) => {
  try {
    let query = supabase
      .from('products')
      .select('*, categories(id, name_fr, name_en, slug), variants(*), product_images(*)');

    if (selectedIds && selectedIds.length > 0) {
      query = query.in('id', selectedIds);
    }

    const { data: products, error } = await query.order('created_at', { ascending: false });
    
    if (error) throw error;

    // Télécharger toutes les images
    const productsWithImages = await Promise.all(
      products.map(async (product) => ({
        ...product,
        product_images: await Promise.all(
          (product.product_images || []).map(async (img) => ({
            ...img,
            base64_data: await downloadImageAsBase64(img.url),
          }))
        ),
      }))
    );

    const exportData = {
      version: '1.0',
      type: 'dakora_products',
      exportDate: new Date().toISOString(),
      count: productsWithImages.length,
      products: productsWithImages,
    };

    // Créer et télécharger le fichier
    const filename = `dakora_products_${new Date().toISOString().split('T')[0]}.json`;
    downloadJSON(exportData, filename);

    return { success: true, count: productsWithImages.length };
  } catch (error) {
    console.error('Export error:', error);
    throw error;
  }
};

/**
 * Exporte toutes les catégories en JSON
 */
export const exportCategories = async (selectedIds = null) => {
  try {
    let query = supabase.from('categories').select('*');

    if (selectedIds && selectedIds.length > 0) {
      query = query.in('id', selectedIds);
    }

    const { data: categories, error } = await query.order('order_index', { ascending: true });
    
    if (error) throw error;

    const exportData = {
      version: '1.0',
      type: 'dakora_categories',
      exportDate: new Date().toISOString(),
      count: categories.length,
      categories,
    };

    const filename = `dakora_categories_${new Date().toISOString().split('T')[0]}.json`;
    downloadJSON(exportData, filename);

    return { success: true, count: categories.length };
  } catch (error) {
    console.error('Export error:', error);
    throw error;
  }
};

/**
 * Utilitaire pour télécharger JSON
 */
const downloadJSON = (data, filename) => {
  const element = document.createElement('a');
  element.setAttribute('href', 'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(data, null, 2)));
  element.setAttribute('download', filename);
  element.style.display = 'none';
  document.body.appendChild(element);
  element.click();
  document.body.removeChild(element);
};

// ════════════════════════════════════════════════════════════════════════════
// IMPORT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Importe les images vers Supabase Storage
 */
const uploadImagesForProduct = async (productId, images) => {
  const uploadedImages = [];

  for (const img of images) {
    if (!img.base64_data) continue;

    try {
      // Convertir base64 en blob
      const blob = dataURLtoBlob(img.base64_data);
      const filename = `products/${productId}/${Date.now()}_${img.id || Math.random().toString(36).substr(2, 9)}.webp`;

      const { data, error } = await supabase.storage
        .from('product-images')
        .upload(filename, blob, { upsert: true });

      if (error) throw error;

      // Récupérer l'URL publique
      const { data: publicData } = supabase.storage
        .from('product-images')
        .getPublicUrl(filename);

      uploadedImages.push({
        ...img,
        url: publicData.publicUrl,
      });
    } catch (error) {
      console.warn(`Failed to upload image for product ${productId}:`, error);
      uploadedImages.push(img);
    }
  }

  return uploadedImages;
};

/**
 * Utilitaire pour convertir base64 en Blob
 */
const dataURLtoBlob = (dataURL) => {
  const arr = dataURL.split(',');
  const mime = arr[0].match(/:(.*?);/)[1];
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }
  return new Blob([u8arr], { type: mime });
};

/**
 * Importe les produits depuis un fichier JSON
 */
export const importProducts = async (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = async (e) => {
      try {
        const importData = JSON.parse(e.target.result);

        // Validation
        if (!importData.products || !Array.isArray(importData.products)) {
          throw new Error('Format de fichier invalide');
        }

        if (importData.type !== 'dakora_products') {
          throw new Error('Ce fichier n\'est pas un export de produits Dakora');
        }

        const results = {
          success: 0,
          failed: 0,
          errors: [],
          productIds: [],
        };

        for (const productData of importData.products) {
          try {
            // Préparer les données du produit (sans images ni variants)
            const { product_images, variants, ...productBase } = productData;

            // Supprimer l'ID pour créer un nouveau produit
            delete productBase.id;
            delete productBase.created_at;
            delete productBase.updated_at;

            // Créer le produit
            const { data: newProduct, error: productError } = await supabase
              .from('products')
              .insert([productBase])
              .select()
              .single();

            if (productError) throw productError;

            const newProductId = newProduct.id;

            // Importer les variants
            if (variants && variants.length > 0) {
              const variantsToInsert = variants.map((v) => ({
                ...v,
                product_id: newProductId,
              }));
              delete variantsToInsert[0]?.id;

              const { error: variantError } = await supabase
                .from('variants')
                .insert(variantsToInsert);

              if (variantError) console.warn('Variant import warning:', variantError);
            }

            // Importer les images
            if (product_images && product_images.length > 0) {
              const uploadedImages = await uploadImagesForProduct(newProductId, product_images);

              const imagesToInsert = uploadedImages.map((img) => ({
                product_id: newProductId,
                url: img.url,
                alt_text: img.alt_text,
                position: img.position,
              }));

              const { error: imageError } = await supabase
                .from('product_images')
                .insert(imagesToInsert);

              if (imageError) console.warn('Image import warning:', imageError);
            }

            results.success++;
            results.productIds.push(newProductId);
          } catch (error) {
            results.failed++;
            results.errors.push({
              product: productData.name_fr || 'Unknown',
              error: error.message,
            });
          }
        }

        resolve(results);
      } catch (error) {
        reject(error);
      }
    };

    reader.onerror = () => reject(new Error('Erreur de lecture du fichier'));
    reader.readAsText(file);
  });
};

/**
 * Importe les catégories depuis un fichier JSON
 */
export const importCategories = async (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = async (e) => {
      try {
        const importData = JSON.parse(e.target.result);

        // Validation
        if (!importData.categories || !Array.isArray(importData.categories)) {
          throw new Error('Format de fichier invalide');
        }

        if (importData.type !== 'dakora_categories') {
          throw new Error('Ce fichier n\'est pas un export de catégories Dakora');
        }

        const results = {
          success: 0,
          failed: 0,
          errors: [],
          categoryIds: [],
        };

        for (const categoryData of importData.categories) {
          try {
            const { id, created_at, updated_at, ...categoryBase } = categoryData;

            const { data: newCategory, error } = await supabase
              .from('categories')
              .insert([categoryBase])
              .select()
              .single();

            if (error) throw error;

            results.success++;
            results.categoryIds.push(newCategory.id);
          } catch (error) {
            results.failed++;
            results.errors.push({
              category: categoryData.name_fr || 'Unknown',
              error: error.message,
            });
          }
        }

        resolve(results);
      } catch (error) {
        reject(error);
      }
    };

    reader.onerror = () => reject(new Error('Erreur de lecture du fichier'));
    reader.readAsText(file);
  });
};
