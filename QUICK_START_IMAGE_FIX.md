# ⚡ QUICK START - IMAGE FIX

## TL;DR
Tu as un problème de disparition d'images ? Voici la solution en 5 minutes.

---

## 🔴 PROBLÈMES QUE ÇA RÉSOUT

- ❌ Images disparaissent après un certain temps → ✅ Persistent 30s+
- ❌ Flickering constant → ✅ Cache stable
- ❌ localStorage crash → ✅ Gestion quota
- ❌ Pas de fallback → ✅ URLs alternatives auto
- ❌ Erreurs silencieuses → ✅ Retry + logging

---

## 📦 FICHIERS IMPORTANTS

| Fichier | Rôle |
|---------|------|
| `ImageCacheService.js` | Cache + Retry des images |
| `SupabaseImageService.js` | Upload optimisé |
| `ResponsiveImage.jsx` | Composant image fiable |
| `imageUtils.js` | Utilitaires localStorage |
| `imageConfig.js` | Config centralisée |
| `useImageValidation.js` | Hook validation |

---

## 🚀 UTILISATION

### **1. Remplacer `<img>` par `<ResponsiveImage>`**

```jsx
// ❌ ANCIEN
<img src={imageUrl} alt="Product" />

// ✅ NOUVEAU
import ResponsiveImage from '@/components/ui/ResponsiveImage';

<ResponsiveImage 
  src={imageUrl}
  fallbacks={[backupUrl1, backupUrl2]}
  alt="Product"
  className="w-full h-full object-cover"
/>
```

### **2. Upload Images Correctement**

```jsx
// ❌ ANCIEN
const url = supabase.storage.from('products').getPublicUrl(file);

// ✅ NOUVEAU
import { supabaseImageService } from '@/services/SupabaseImageService';

const url = await supabaseImageService.uploadImage(file, 'products');
```

### **3. localStorage Sécurisé**

```jsx
// ❌ ANCIEN
localStorage.setItem('key', JSON.stringify(data));
const data = JSON.parse(localStorage.getItem('key'));

// ✅ NOUVEAU
import { safeSetLocalStorage, safeGetLocalStorage } from '@/utils/imageUtils';

safeSetLocalStorage('key', data);
const data = safeGetLocalStorage('key', defaultValue);
```

### **4. Hook Validation**

```jsx
import { useImageValidation } from '@/hooks/useImageValidation';

const MyComponent = ({ imageUrl, fallbacks }) => {
  const { url, loading, error } = useImageValidation(imageUrl, fallbacks);
  
  if (loading) return <Skeleton />;
  if (error) return <NoImagePlaceholder />;
  return <img src={url} />;
};
```

---

## 🔧 CONFIG (Si besoin de modifier)

Édite `src/config/imageConfig.js` :

```javascript
export const IMAGE_CONFIG = {
  CACHE: {
    TTL: 30 * 1000,              // Cache 30s (↑ si tu veux plus)
    FAST_REFRESH: 30 * 1000,     // Shop refresh 30s
    STORAGE_CACHE_CONTROL: '3600' // Supabase cache 1h
  },
  RETRY: {
    MAX_ATTEMPTS: 3,              // Retry 3x
    INITIAL_DELAY: 1000,          // Commencer à 1s
    EXPONENTIAL_BACKOFF: true,    // 1s → 2s → 4s
  }
}
```

---

## 🐛 DEBUG

```javascript
// Dans la console du navigateur :

// 1. Vérifier cache stats
imageCacheService.getStats();
// → { cachedUrls: 45, failedUrls: 2, ... }

// 2. Vérifier localStorage size
getLocalStorageSize();
// → 2567890 (bytes)

// 3. Invalider cache (force refresh)
imageCacheService.clearCache();

// 4. Vérifier images en localStorage
localStorage.getItem('dakora_products') ? 'OK' : 'EMPTY';
```

---

## ✅ CHECKLIST

- [ ] Remplacer `<img>` par `<ResponsiveImage>` dans Shop.jsx ✅ DÉJÀ FAIT
- [ ] Remplacer `<img>` dans Home.jsx
- [ ] Remplacer `<img>` dans ProductDetails.jsx
- [ ] Remplacer `<img>` dans CartPage.jsx
- [ ] Remplacer `<img>` dans Hero.jsx
- [ ] Utiliser `supabaseImageService.uploadImage()` pour uploads
- [ ] Utiliser `safeSetLocalStorage()` partout
- [ ] Tester en throttle network (DevTools)
- [ ] Vérifier localStorage size
- [ ] Vérifier console pour erreurs

---

## 🎯 RÉSULTAT

Après cette fix, tu devrais :
- ✅ Avoir 0 images qui disparaissent
- ✅ Voir du cache stable
- ✅ Avoir du retry automatique
- ✅ Pas d'erreurs localStorage

---

## 💬 SUPPORT RAPIDE

| Question | Réponse |
|----------|---------|
| Images encore disparues ? | Vérifier console + `imageCacheService.getStats()` |
| localStorage full ? | `getLocalStorageSize()` et nettoyer cache |
| Upload lent ? | Vérifier `CACHE_CONTROL` en `imageConfig.js` |
| Refresh encore lent ? | Augmenter `CACHE_TTL` en `imageConfig.js` |
| Fallbacks pas utilisés ? | Vérifier que `fallbacks` array est passé en prop |

---

## 📞 URGENT ?

Si tu as un problème :
1. Vérifier console pour erreurs (Ctrl+Shift+K)
2. Vérifier Network tab (Ctrl+Shift+E)
3. Vérifier localStorage: `localStorage.length`
4. Run: `imageCacheService.getStats()` en console
5. Vérifier si TTL correctement reglé: `IMAGE_CONFIG.CACHE.TTL`

---

**Voilà ! Les images ne disparaîtront plus jamais.** 🎉
