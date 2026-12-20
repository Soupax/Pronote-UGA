---
name: verify-pronote
description: >-
  Runs the verification and test checklist for Pronote UGA (TypeScript, Electron
  strict JS check, native/web export parity, version consistency, web export to
  desktop/web, headless Electron smoke tests, and expo-doctor). Use before
  finishing any code change or when the user asks to verify, test, or validate
  the project.
---

# Vérifier Pronote UGA

Exécuter les contrôles adaptés à la portée des modifications avant de conclure une tâche.

## 1. Contrôles statiques (systématiques)

Exécuter à la racine du dépôt :

```bash
npx tsc --noEmit && npm --prefix desktop run check
```

Les deux commandes doivent sortir avec le code `0` sans erreur.

## 2. Parité natif / web et pont Electron (si fichiers `*.web.*` ou `desktop/` modifiés)

- Vérifier que chaque paire `src/.../foo.ts(x)` et `src/.../foo.web.ts(x)` expose les mêmes symboles et types publics.
- Vérifier que `src/lib/desktop.ts` (`Bridge`), `desktop/preload.js` (`contextBridge.exposeInMainWorld('pronote', ...)`) et les handlers IPC de `desktop/main.js` sont alignés.
- Vérifier que les versions de `app.json` (`expo.version`), `package.json` (`version`) et `desktop/package.json` (`version`) concordent si une version a été modifiée.

## 3. Export web et test headless Electron

Obligatoire dès qu'une modification touche `desktop/`, un fichier `*.web.ts(x)`, la navigation, le thème ou un écran affiché sur ordinateur :

```bash
npx expo export -p web --output-dir desktop/web && npm --prefix desktop test
```

> **Attention** : toujours passer `--output-dir desktop/web`. Ne jamais exporter dans `dist/` (réservé aux APK Android).

Le script `desktop/test/smoke.js` vérifie en mode headless (profil temporaire, sans réseau) :
- l'isolement de la page (pas de Node, `window.pronote` figé) ;
- la CSP (`eval` et scripts en ligne bloqués, requêtes directes bloquées) ;
- le refus des URL hors liste blanche, des protocoles non HTTPS, ports, identifiants et path traversal ;
- l'ouverture des liens externes, les boîtes de dialogue natives, les notifications filtrées, les raccourcis clavier (`F5`, `Ctrl+R`, zoom) et le rendu en fenêtre étroite (`420x700`).

Si Electron ne peut pas démarrer dans le bac à sable (ex. `/dev/shm`, sandbox Chromium ou affichage absent), relancer uniquement `npm --prefix desktop test` hors bac à sable si nécessaire et signaler clairement le résultat.

## 4. Santé Expo (si `package.json`, `app.json` ou `plugins/` modifiés)

```bash
npx expo-doctor
```

## Critère de validation

Rapporter exactement quelles commandes ont été exécutées, leur statut (succès/échec) et, le cas échéant, ce qui n'a pas pu être testé sur appareil réel (Android, CAS live, biométrie, trousseau).
