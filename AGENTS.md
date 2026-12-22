# Pronote UGA — Règles du projet

Application personnelle étudiante pour l'IUT de Valence (UGA) : emploi du temps ADE, devoirs, notes (manuelles + import intranet), cours Moodle et webmail Zimbra. Aucun serveur intermédiaire : l'app parle directement aux services de l'université.

## Stack et organisation

- **Mobile (Android)** : Expo SDK 58, React Native 0.88, React 19, TypeScript strict (`tsconfig.json`, alias `@/*` → `src/*`), Expo Router (`typedRoutes` + `reactCompiler`).
- **Ordinateur (Windows / Linux)** : Electron 45 (`desktop/`) affichant l'export web (`desktop/web/`) sur `app://pronote`, vérifié par TypeScript en mode JS strict (`desktop/jsconfig.json`, `// @ts-check`).
- **Arborescence clé** :
  - `index.js` : point d'entrée — `import './src/lib/mail-watch';` **doit rester avant** `import 'expo-router/entry';` (enregistrement de la tâche WorkManager en arrière-plan).
  - `src/app/` : écrans Expo Router (`(tabs)/`, `cours/`, `mail/`, modales et écrans dédiés).
  - `src/components/` : composants réutilisables (`ui.tsx`, `avatar.tsx`, `pronote-drawer.tsx`, `form-screen.tsx`, `frame*.tsx`, `week-view.tsx`, `day-pager.tsx`, `month.tsx`, `mail-reader.tsx`, `subject-picker.tsx`).
  - `src/lib/` : clients et logique métier (`ical`, `moodle`, `zimbra`, `mail`, `intranet`, `grades`, `s1`, `storage`, `http`, `cache`, `avatar`, `nav`, `notifications`, `desktop`, etc.).
  - `src/store.tsx` : état global, persistance SQLite/web et synchronisation.
  - `src/theme.ts` : palettes clair/sombre (`useTheme`, `useDark`, `makeStyles`, `subjectColor`).
  - `desktop/` : processus principal (`main.js`), pont isolé (`preload.js`), modules (`lib/*.js`), test headless Playwright/Electron (`test/smoke.js`).
  - `plugins/no-minify.js` : désactive R8/shrink sur Android (requis sous AGP 9 pour ne pas casser WorkManager par réflexion).
  - `metro.config.js` : exclut `desktop/` de Metro (`desktop/` a son propre `node_modules`).
  - `scripts/` : `build-desktop.sh`, `release.sh`, `unrelease.sh`.

## Conventions de code et d'interface

- **Langue** : interface utilisateur, commentaires, messages d'erreur, documentation et messages de commit en **français** soigné (guillemets français `« … »`, formulation claire pour l'utilisateur).
- **Textes adaptés à l'appareil** : utiliser `thisDevice` (« ce téléphone » / « cet ordinateur ») et `press` (« Appuie » / « Clique ») de `src/lib/desktop.ts`.
- **Styles et thèmes** : toujours passer par `makeStyles((C) => ({ ... }))` et `useTheme()` de `src/theme.ts` (vert UI `#007E66`, icône/splash Android `#009982`) ; ne jamais coder en dur des couleurs d'interface hors `src/theme.ts` (et `BG` de pré-rendu dans `desktop/main.js`).
- **Typage** :
  - `src/` : TypeScript strict (`npx tsc --noEmit`). Éviter `any` sauf cas justifié.
  - `desktop/` : CommonJS (`'use strict';`) avec `// @ts-check` et annotations JSDoc vérifiées par `npm --prefix desktop run check`.
- **Parité natif / web** : tout module ou écran dédoublé (`*.ts(x)` + `*.web.ts(x)`) doit exposer exactement la même signature publique. Dans `*.web.ts(x)`, gérer proprement l'absence de `desktop` (`window.pronote`) pour l'aperçu navigateur (`npm run web`).
- **Pont Electron** : `desktop/preload.js`, les handlers IPC de `desktop/main.js` et le type `Bridge` dans `src/lib/desktop.ts` doivent rester strictement synchronisés.

## Invariants de sécurité (ne jamais affaiblir)

1. **Hôtes HTTPS autorisés uniquement** (sans port, sans identifiants dans l'URL, redirections contrôlées) :
   - `intranet.iut-valence.fr` (ADE + notes intranet)
   - `cours.univ-grenoble-alpes.fr` (Moodle)
   - `webmail.etu.univ-grenoble-alpes.fr` (Zimbra)
   - `authentification.univ-grenoble-alpes.fr` **uniquement** dans le flux CAS dédié (`desktop/lib/intranet.js`, écran de connexion).
2. **Authentification CAS / Moodle / Intranet** :
   - Connexion sur la page officielle uniquement ; **aucun script injecté** dans les fenêtres/WebViews de connexion, **aucune capture ni stockage** du mot de passe CAS.
   - Toujours fermer la session CAS et effacer les cookies après récupération du jeton Moodle ou des notes de l'intranet.
   - Sur ordinateur, garder les sessions `api` et `intranet` en mémoire (`cache: false`), isolées de la fenêtre principale.
3. **Durcissement Electron (`desktop/`)** :
   - Conserver `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, la CSP stricte dans `desktop/main.js` (pas de `eval`, pas de script en ligne, pas de `connect-src` externe) et les `electronFuses` de `desktop/package.json`.
   - Valider l'origine (`isAppUrl`), les types, longueurs, dossiers et URL dans chaque handler IPC côté `desktop/main.js`.
   - Ne jamais exposer Node, `ipcRenderer` brut ou des requêtes arbitraires via `desktop/preload.js`.
   - Dans `desktop/lib/secrets.js`, ne jamais écrire les secrets en clair si `safeStorage` n'est pas chiffré (`basic_text` / `unknown` sous Linux).
   - Dans `desktop/lib/files.js`, conserver la liste `RISKY` (affichage dans le dossier sans exécution), le marquage `Zone.Identifier` sous Windows et les permissions privées (`0o700` / `0o600`).
4. **Webmail** : les mails HTML sont affichés **assainis** (`sanitizeMailHtml` dans `src/lib/html-mail.ts` : scripts, cadres, formulaires et gestionnaires d'événements supprimés) et le rendu n'**exécute jamais JavaScript** — WebView `javaScriptEnabled={false}` sur mobile (`src/components/mail-body.tsx`), injection dans une div sous CSP stricte sur ordinateur (`src/components/mail-body.web.tsx`, `script-src 'self'`, `form-action 'none'`, `frame-src 'none'`). Les **images distantes se chargent automatiquement** (choix assumé : l'expéditeur peut détecter l'ouverture par pixel de suivi) ; seuls `img-src https:` et les images `data:` matricielles sont autorisés. Les liens ne s'ouvrent que dans le navigateur externe (http/https/mailto), jamais dans le rendu. Ne pas réessayer en boucle un mot de passe refusé.
5. **Secrets et fichiers locaux** : ne jamais journaliser jetons, mots de passe ou cookies (`ZM_AUTH_TOKEN`, `moodleToken`) ; ne jamais commiter `.env*`, `*.ics` ou `desktop/web/`.

## Pièges et règles de build

- **Export web** : **toujours** exporter vers `desktop/web` :
  ```bash
  npx expo export -p web --output-dir desktop/web
  ```
  Ne jamais exporter dans le dossier par défaut `dist/`, qui contient les APK Android.
- **Versions synchronisées** : `app.json` (`expo.version`), `package.json` (`version`) et `desktop/package.json` (`version`) doivent porter la même version (et incrémenter `expo.android.versionCode` pour chaque APK).
- **Développement desktop en direct** :
  - Terminal 1 : `npm run web` (port `8081`)
  - Terminal 2 : `PRONOTE_DEV_URL=http://localhost:8081 npm run desktop` (utilise un dossier de données séparé `Pronote UGA (dev)`).

## Vérifications après modification

- TypeScript (`src/`) : `npx tsc --noEmit`
- Typecheck Electron (`desktop/`) : `npm --prefix desktop run check`
- Test headless Electron (après changement UI web/desktop/IPC/sécurité) :
  ```bash
  npx expo export -p web --output-dir desktop/web && npm --prefix desktop test
  ```
- Santé Expo (après changement de dépendances ou `app.json`) : `npx expo-doctor`

## Customizations du workspace

- **Skills** (`.agents/skills/`) :
  - `verify-pronote` : procédure complète de vérification avant livraison.
  - `dual-platform-feature` : guide pour les évolutions Android + Electron / pont IPC.
  - `release-pronote` : checklist de montée de version, build desktop et publication GitLab.
- **Sous-agents** (`.vibe/agents/*.toml`, configs Vibe ; sources Antigravity d'origine conservées dans `.agents/plugins/pronote-uga/agents/`) :
  - `pronote-security-auditor` : audit lecture seule des frontières de sécurité (Electron, CAS, réseau, stockage, webmail).
  - `pronote-platform-verifier` : vérification de parité natif/web et exécution des contrôles techniques.
