---
name: dual-platform-feature
description: >-
  Guides the implementation of features spanning Android (React Native / Expo)
  and Desktop (Electron + React Native Web), including adding or extending
  window.pronote IPC capabilities. Use when adding screens, platform-specific
  modules (*.web.ts/tsx), or Electron bridge methods.
---

# Développer une fonctionnalité Android + Ordinateur

Pronote UGA partage une base unique `src/` entre Android (Expo / React Native) et Windows/Linux (export web servi sur `app://pronote` dans Electron).

## 1. Choisir le bon niveau d'abstraction

1. **Logique pure** (`src/lib/dates.ts`, `ical.ts`, `grades.ts`, `intranet.ts`, `moodle.ts`, `zimbra.ts`, `s1.ts`) : un seul fichier partagé, sans dépendance plateforme.
2. **Adaptation responsive d'interface** : utiliser `src/lib/layout.ts` et `Platform.OS === 'web'` avant de dupliquer tout un écran.
3. **API dépendant de la plateforme** (stockage, réseau, notifications, fichiers, raccourcis, WebView CAS) : créer ou mettre à jour une paire `foo.ts(x)` (Android/natif) et `foo.web.ts(x)` (ordinateur/web).

## 2. Règles pour les paires `*.ts(x)` / `*.web.ts(x)`

- Exporter **exactement les mêmes noms et signatures TypeScript** dans les deux fichiers (Metro résout `.web.ts(x)` automatiquement lors de l'export web).
- Dans `*.web.ts(x)`, importer `desktop` depuis `src/lib/desktop.ts` et prévoir un repli propre quand `desktop` est `undefined` (aperçu navigateur `npm run web`).
- Utiliser `makeStyles((C) => ({ ... }))` de `src/theme.ts` pour supporter les thèmes clair/sombre.
- Utiliser `thisDevice` et `press` de `src/lib/desktop.ts` pour les libellés dépendant de l'appareil.

## 3. Étendre le pont Electron (`window.pronote`)

Quand la version ordinateur a besoin d'une capacité système ou réseau, modifier les **4 couches** de manière synchronisée :

1. **Module métier (`desktop/lib/*.js`)** :
   - Ajouter `// @ts-check` et `'use strict';`.
   - Valider strictement les entrées (types, bornes, chemins, hôtes via `allowedUrl` de `desktop/lib/config.js`).
   - Ne jamais contourner `apiSession()` ou `intranetSession()`.
2. **Handler IPC (`desktop/main.js`)** :
   - Vérifier que l'appel provient de la fenêtre principale sur l'origine de l'app (`isAppUrl`).
   - Valider tous les arguments reçus du renderer avant d'appeler `desktop/lib/*.js`.
   - Retourner des messages d'erreur en français lisibles et sans fuite de secrets ni de chemins internes sensibles.
3. **Pont (`desktop/preload.js`)** :
   - Exposer la méthode minimale dans `contextBridge.exposeInMainWorld('pronote', ...)` en passant par `call(...)` ou `ipcRenderer.send(...)`.
   - Ne jamais exposer d'objets Electron/Node ni de canal générique.
4. **Contrat TypeScript (`src/lib/desktop.ts`)** :
   - Mettre à jour le type `Bridge` pour refléter exactement la signature exposée par `preload.js`.

## 4. Tests et validation

1. Ajouter au moins une vérification de non-régression ou de sécurité dans `desktop/test/smoke.js` si un nouveau canal IPC, une règle de filtrage ou un comportement desktop est introduit.
2. Enchaîner avec le skill `verify-pronote` (`tsc --noEmit`, `desktop run check`, export vers `desktop/web`, `desktop test`).
3. Pour tout changement touchant `desktop/`, l'auth ou le réseau, solliciter le sous-agent `pronote-security-auditor`.
