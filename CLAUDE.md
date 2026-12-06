# Notion Quick Add — règles du projet

Appli perso de Japon : saisie rapide (Tâche / Note / Idée) vers Notion + widget Android.
PWA React (Vite, Tailwind) sur Vercel, API serveur dans `api/`, appli Android dans `android/` : saisie en pop-up (WebView flottante, se ferme après un envoi réussi), widget, 3 entrées de partage, TWA plein écran pour le lien du QR code.
Cahier des charges : dossier fonctionnel « Saisie rapide + widget Notion » (conversation de création).

## 🔒 Sécurité — PRIORITÉ ABSOLUE (dépôt PUBLIC)
- **Aucun secret dans le dépôt, jamais, même temporairement** (un secret commité reste dans l'historique Git).
  - Clé Notion : uniquement `NOTION_TOKEN` dans les variables d'environnement Vercel.
  - Code d'accès : uniquement `ACCESS_CODE` (≥ 12 caractères) dans Vercel.
  - Clé de signature Android : uniquement les secrets GitHub `ANDROID_KEYSTORE_B64` / `ANDROID_KEYSTORE_PASSWORD`.
  - `.env*`, `*.jks`, `*.keystore` sont ignorés par Git ; ne pas forcer leur ajout.
- La clé Notion n'est **jamais** envoyée au navigateur ni à l'APK : seul le code `api/` l'utilise.
- Le pont JavaScript du pop-up (`QuickAddNative`) n'est exposé qu'à notre domaine : toute autre adresse s'ouvre hors de la WebView.
- Toute route `api/` commence par `checkAuth()` (code d'accès comparé en temps constant).
- Les erreurs renvoyées au client ne contiennent ni clé ni détail interne de Notion.
- `api/widget` ne modifie que des pages de la base Tâches (vérification du parent).
- Le CI scanne **tout l'historique** avec gitleaks à chaque PR : un échec bloque le merge.
- Si un secret fuit : le révoquer immédiatement (nouvelle clé Notion / nouveau code / nouveau keystore), puis nettoyer l'historique.
- Faire un audit de sécurité (relecture de `api/`, en-têtes, historique Git) avant toute mise en prod d'un changement touchant l'API ou l'auth.

## Livraison
- Jamais de push direct sur `main` : une branche + une PR par sujet ; correctifs sur la même branche.
- **Chaque merge sur `main` doit être validé explicitement par Japon**, merge en squash.
- Avant de dire « fini » : `npm run typecheck`, `npm test`, `npm run build` ; le CI construit aussi l'APK.
- APK : publié par le CI. Lien fixe de la dernière version :
  `https://github.com/luzzosanr/notion-quickadd/releases/latest/download/notion-quickadd.apk`
  Aperçu d'une PR : `https://github.com/luzzosanr/notion-quickadd/releases/download/preview/notion-quickadd-preview.apk`
  Donner à Japon un QR code de ce lien quand l'APK change.
- Pas de Play Store.

## Code
- Logique pure et testée dans `src/shared/` (utilisée par la PWA et l'API). Garder les fichiers courts.
- Identifiants Notion (non secrets) dans `api/_lib/config.ts`.
- Le domaine Vercel est dans `android/gradle.properties` (`webHost`) et doit correspondre à la prod.
- L'empreinte SHA-256 de la clé de signature est dans `public/.well-known/assetlinks.json`.
