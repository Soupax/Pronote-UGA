---
name: release-pronote
description: >-
  Walks through preparing a new version of Pronote UGA, building Linux AppImage
  and Windows NSIS installers, and publishing or cleaning up GitLab releases.
  Use when bumping versions, packaging desktop/mobile builds, or managing
  GitLab releases.
---

# Préparer et publier une version de Pronote UGA

## 1. Aligner les numéros de version

Avant tout build, vérifier que les 3 fichiers suivants portent la **même version** `X.Y.Z` :

- `app.json` → `expo.version`, incrémenter `expo.android.versionCode` pour chaque APK **et** `expo.ios.buildNumber` pour chaque IPA.
- `android/app/build.gradle` (local, ignoré par Git) → aligner `versionCode` et `versionName` sur `app.json`.
- `package.json` → `version`.
- `desktop/package.json` → `version`.

Mettre à jour la section « État du projet » de `README.md` si des éléments de la feuille de route sont achevés.

## 2. Vérifier le code avant empaquetage

Exécuter la checklist du skill `verify-pronote` :

```bash
npx tsc --noEmit && npm --prefix desktop run check
npx expo export -p web --output-dir desktop/web && npm --prefix desktop test
```

Vérifier aussi `git status` : aucun fichier secret (`.env*`, `*.ics`) ni artefact temporaire ne doit être suivi.

## 3. Construire l'app ordinateur (Linux / Windows)

Utiliser uniquement le script dédié :

```bash
bash scripts/build-desktop.sh all
# ou ciblé :
bash scripts/build-desktop.sh linux
bash scripts/build-desktop.sh windows
```

Ce script :
- vérifie la cohérence de version entre `app.json` et `desktop/package.json` ;
- exécute `tsc --noEmit` et `desktop` `check` ;
- exporte le web dans `desktop/web` (jamais dans `dist/`) ;
- construit sous `dist/desktop/` l'AppImage Linux et/ou l'installateur Windows NSIS (via un préfixe Wine isolé `~/.cache/pronote-uga-build/wine`, sans toucher `~/.wine`) ;
- génère les fichiers `.sha256` correspondants.

## 4. Construire l'APK Android (ARM uniquement)

Après avoir aligné les versions et incrémenté `versionCode` dans `app.json` **et** `android/app/build.gradle` :

```bash
npm run android:build
```

Le script impose `armeabi-v7a,arm64-v8a`, refuse tout autre binaire dans l'APK, vérifie `versionCode`/`versionName` avec `aapt`, puis produit `dist/pronote-uga-<version>.apk` et son `.sha256`. Ne pas installer l'APK sans autorisation explicite de l'utilisateur.

## 5. Publier ou nettoyer une release (GitLab et GitHub)

- **GitLab** (interactive — le jeton GitLab portée `api` est saisi au prompt sans affichage) :
  ```bash
  bash scripts/release.sh <version>
  ```
  Le script repère automatiquement `dist/pronote-uga-<version>.apk`, `dist/pronote-uga-<version>.ipa`, `dist/desktop/pronote-uga-<version>-linux-x86_64.AppImage` et `dist/desktop/pronote-uga-<version>-windows-setup.exe`, calcule les empreintes SHA-256 et crée la release `v<version>`.
- **GitHub** (interactive — le jeton GitHub `Contents: Read and write` ou `repo` est saisi au prompt sans affichage) :
  ```bash
  bash scripts/release-github.sh <version>
  ```
  Même détection automatique des 4 fichiers, calcul SHA-256 et création ou mise à jour idempotente de la release `v<version>` sur `Soupax/Pronote-UGA`.
- **Suppression d'anciennes releases GitLab** :
  ```bash
  bash scripts/unrelease.sh --anciennes
  # ou :
  bash scripts/unrelease.sh <version>...
  ```

> **Sécurité** : ne jamais passer les jetons GitLab ou GitHub en argument de ligne de commande, ne jamais les écrire dans un fichier et ne jamais les journaliser. Confirmer avec l'utilisateur avant toute action de publication ou suppression distante.
