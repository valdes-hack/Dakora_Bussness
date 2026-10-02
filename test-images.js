/**
 * Script de diagnostic — Vérifier les images et la connexion Supabase
 * Utilisation: node test-images.js
 */

import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://vwchjlmbtgscjjdxonzb.supabase.co';
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_8IIf4sNThHWxzTAx4u4TiA_2z3ULtxk';

console.log('🔍 Diagnostic Images & Supabase\n');
console.log(`URL: ${supabaseUrl}`);
console.log(`Key: ${supabaseKey.substring(0, 20)}...\n`);

const supabase = createClient(supabaseUrl, supabaseKey);

(async () => {
  try {
    // 1. Test de connexion Supabase
    console.log('1️⃣ Test de connexion...');
    const { data: testData, error: testErr } = await supabase
      .from('products')
      .select('id, name_fr')
      .limit(1);
    
    if (testErr) {
      console.log(`❌ Erreur de connexion: ${testErr.message}`);
      process.exit(1);
    }
    console.log('✅ Connexion OK\n');

    // 2. Récupérer les produits avec images
    console.log('2️⃣ Récupération des produits et images...');
    const { data: products, error: prodErr } = await supabase
      .from('products')
      .select(`
        id, name_fr, name_en, is_active,
        product_images(id, url, is_main)
      `)
      .limit(10);

    if (prodErr) {
      console.log(`❌ Erreur: ${prodErr.message}`);
      process.exit(1);
    }

    console.log(`✅ ${products.length} produits trouvés\n`);

    // 3. Analyser les images
    console.log('3️⃣ Analyse des URLs d\'images:\n');
    let totalImages = 0;
    let validUrls = 0;
    let invalidUrls = 0;
    let brokenUrls = 0;

    for (const product of products) {
      if (product.product_images.length > 0) {
        console.log(`\n📦 ${product.name_fr} (${product.id})`);
        console.log(`   Images: ${product.product_images.length}`);

        for (const img of product.product_images) {
          totalImages++;
          const url = img.url;
          
          if (!url) {
            console.log(`   ❌ URL vide`);
            invalidUrls++;
            continue;
          }

          // Vérifier le format de l'URL
          if (url.startsWith('http')) {
            console.log(`   ✅ ${url.substring(0, 80)}...`);
            validUrls++;
          } else {
            console.log(`   ⚠️  Format invalide: ${url.substring(0, 60)}...`);
            invalidUrls++;
          }
        }
      }
    }

    console.log(`\n\n📊 Résumé:`);
    console.log(`   Total images: ${totalImages}`);
    console.log(`   ✅ URLs valides: ${validUrls}`);
    console.log(`   ⚠️  URLs invalides: ${invalidUrls}`);

    // 4. Vérifier le bucket
    console.log(`\n\n4️⃣ Vérification du bucket Supabase Storage...`);
    const { data: buckets, error: bucketsErr } = await supabase
      .storage
      .listBuckets();

    if (bucketsErr) {
      console.log(`❌ Erreur: ${bucketsErr.message}`);
    } else {
      console.log(`Buckets disponibles:`);
      for (const bucket of buckets) {
        console.log(`   - ${bucket.name} (public: ${bucket.public})`);
      }

      // Vérifier le bucket 'products'
      const productsBucket = buckets.find(b => b.name === 'products');
      if (productsBucket) {
        console.log(`\n✅ Bucket 'products' trouvé`);
        console.log(`   Public: ${productsBucket.public ? 'OUI ✅' : 'NON ❌'}`);

        // Lister les fichiers
        if (productsBucket.public) {
          const { data: files, error: filesErr } = await supabase
            .storage
            .from('products')
            .list('', { limit: 5 });

          if (!filesErr && files) {
            console.log(`   Fichiers (exemples):`);
            files.slice(0, 5).forEach(f => {
              console.log(`     - ${f.name}`);
            });
          }
        }
      } else {
        console.log(`❌ Bucket 'products' NON trouvé`);
      }
    }

    console.log(`\n\n🎯 RECOMMENDATIONS:\n`);
    if (invalidUrls === 0 && validUrls > 0) {
      console.log('✅ Les images sont correctement stockées !');
    } else if (invalidUrls > 0) {
      console.log('⚠️  Certaines images ont des URLs invalides');
      console.log('   → Vérifiez que les images sont uploadées correctement');
      console.log('   → Réuploadez les images via le panneau admin');
    }

  } catch (err) {
    console.error(`\n❌ Erreur générale: ${err.message}`);
    process.exit(1);
  }
})();
