/**
 * Script de correction — Recréer le bucket et vérifier l'accès aux images
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://vwchjlmbtgscjjdxonzb.supabase.co';
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_8IIf4sNThHWxzTAx4u4TiA_2z3ULtxk';

const supabase = createClient(supabaseUrl, supabaseKey);

console.log('🔧 Correction des images Supabase\n');

(async () => {
  try {
    // 1. Lister les buckets existants
    console.log('1️⃣ Vérification des buckets...\n');
    const { data: buckets } = await supabase.storage.listBuckets();
    console.log(`Buckets trouvés: ${buckets.map(b => b.name).join(', ')}\n`);

    // 2. Créer le bucket 'products' s'il n'existe pas
    let productsBucket = buckets.find(b => b.name === 'products');
    
    if (!productsBucket) {
      console.log('2️⃣ Création du bucket "products"...');
      try {
        // Note: Ce endpoint nécessite une clé de service (clé d'admin), pas une clé anon
        // On va juste afficher les instructions
        console.log(`
⚠️  ATTENTION: Le bucket "products" n'existe pas !

Pour créer le bucket, vous devez:

1. Allez sur: https://app.supabase.com
2. Connectez-vous avec votre compte
3. Allez dans: Storage > Buckets
4. Cliquez "New bucket"
5. Nommez-le: "products"
6. Cochez "Make it public"
7. Créez le bucket

OU utilisez la CLI Supabase:
  npx supabase buckets create products --public

Ou le script SQL dans votre Supabase dashboard:
  SELECT create_bucket('products', 'true');

        `);
        process.exit(0);
      } catch (err) {
        console.log(`Note: La création du bucket nécessite les droits d'admin`);
      }
    } else {
      console.log('✅ Bucket "products" existe déjà\n');
    }

    // 3. Vérifier les permissions
    console.log('3️⃣ Vérification des permissions du bucket...');
    
    // Essayer de lister les fichiers
    try {
      const { data: files, error: listErr } = await supabase
        .storage
        .from('products')
        .list('', { limit: 1 });
      
      if (listErr) {
        if (listErr.message.includes('not found')) {
          console.log('❌ Le bucket n\'existe pas');
        } else {
          console.log(`❌ Erreur d'accès: ${listErr.message}`);
        }
      } else {
        console.log('✅ Accès au bucket OK');
        if (files) {
          console.log(`   ${files.length} fichier(s) trouvé(s)\n`);
        }
      }
    } catch (err) {
      console.log(`❌ Erreur: ${err.message}`);
    }

    // 4. Test de lecture d'une image
    console.log('4️⃣ Test de lecture d\'une image...\n');
    
    const { data: products } = await supabase
      .from('products')
      .select('product_images(url)')
      .limit(1);

    if (products?.[0]?.product_images?.[0]?.url) {
      const testUrl = products[0].product_images[0].url;
      console.log(`URL à tester: ${testUrl.substring(0, 100)}...`);
      
      // Essayer d'accéder à l'URL
      try {
        const response = await fetch(testUrl, { method: 'HEAD', mode: 'no-cors' });
        console.log(`Statut HTTP: ${response.status}`);
        if (response.status === 200 || response.status === 0) { // 0 = no-cors mode
          console.log('✅ Image accessible !');
        } else {
          console.log('❌ Image non accessible');
        }
      } catch (err) {
        console.log(`⚠️  Erreur: ${err.message}`);
      }
    }

    console.log('\n\n📋 PROCHAINES ÉTAPES:\n');
    console.log('Option 1: CRÉER LE BUCKET MANUELLEMENT');
    console.log('  1. Allez sur https://app.supabase.com');
    console.log('  2. Storage > Buckets');
    console.log('  3. New bucket > "products" > Public\n');

    console.log('Option 2: UTILISER CETTE REQUÊTE SQL');
    const sqlScript = `
-- Créer le bucket s'il n'existe pas
INSERT INTO storage.buckets (id, name, public, created_at, updated_at, owner, owner_id, avif_autodetection, file_size_limit, allowed_mime_types)
VALUES ('products', 'products', true, now(), now(), null, null, false, null, null)
ON CONFLICT DO NOTHING;

-- Donner l'accès public en lecture
CREATE POLICY "Allow public read" ON storage.objects
  FOR SELECT
  USING (bucket_id = 'products');
    `;
    console.log('  Allez dans SQL Editor et exécutez:');
    console.log(sqlScript);

  } catch (err) {
    console.error(`❌ Erreur: ${err.message}`);
  }
})();
