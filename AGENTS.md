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
   - Le filtre réseau de la session par défaut (`hardenSessions`) annule tout, **sauf les images https** des mails HTML (resourceType `image` uniquement — choix assumé avec l'invariant 4 ; scripts, fetch et navigations restent bloqués).
   - Valider l'origine (`isAppUrl`), les types, longueurs, dossiers et URL dans chaque handler IPC côté `desktop/main.js`.
   - Ne jamais exposer Node, `ipcRenderer` brut ou des requêtes arbitraires via `desktop/preload.js`.
   - Dans `desktop/lib/secrets.js`, ne jamais écrire les secrets en clair si `safeStorage` n'est pas chiffré (`basic_text` / `unknown` sous Linux).
   - Dans `desktop/lib/files.js`, conserver la liste `RISKY` (affichage dans le dossier sans exécution), le marquage `Zone.Identifier` sous Windows et les permissions privées (`0o700` / `0o600`).
4. **Webmail** : les mails HTML sont affichés **assainis** (`sanitizeMailHtml` dans `src/lib/html-mail.ts` : scripts, cadres, formulaires et gestionnaires d'événements supprimés) et le rendu n'**exécute jamais JavaScript** — WebView `javaScriptEnabled={false}` sur mobile (`src/components/mail-body.tsx`), injection dans une div sous CSP stricte sur ordinateur (`src/components/mail-body.web.tsx`, `script-src 'self'`, `form-action 'none'`, `frame-src 'none'`). Les **images distantes se chargent automatiquement** (choix assumé : l'expéditeur peut détecter l'ouverture par pixel de suivi) ; les images inline `cid:` sont téléchargées avec la session du webmail puis inline en `data:` (`src/lib/mail-images.ts` et `.web.ts`, mode `base64` du `fetch` du pont, plafond de 10 Mo par image et de 25 Mo au total, budget réservé avant chaque téléchargement séquentiel, flux interrompu au plafond puis réassainissement final, hôte limité au webmail — jamais de cookie Zimbra vers l’intranet ou Moodle) ; seuls `img-src https:` et les images `data:` matricielles sont autorisés. Les liens ne s'ouvrent que dans le navigateur externe (http/https/mailto), jamais dans le rendu. Ne pas réessayer en boucle un mot de passe refusé.
5. **Secrets et fichiers locaux** : ne jamais journaliser jetons, mots de passe ou cookies (`ZM_AUTH_TOKEN`, `moodleToken`) ; ne jamais commiter `.env*`, `*.ics` ou `desktop/web/`.

## Accueil, intranet et rappels

- **Accueil** : le clic sur la date ouvre le composant `Month` avec les jours de cours marqués. Les flèches utilisent `nextMarkedDay` pour aller au jour avec cours le plus proche dans les deux sens, y compris un week-end avec examen ; l'ancien pas sert seulement de repli si aucun cours n'existe dans cette direction. Ne pas appliquer ce saut dans `edt.tsx`. `settings.showMemo` contrôle le pense-bête (visible par défaut) ; le masquer conserve `memo`. Le petit lien « LICENCE » vers `/licence` est dans `bienvenue.tsx`, pas dans le pied de page de l'accueil.
- **Ordre des réglages** : Apparence → Notifications → Profil → Moodle → Déconnexion générale → Fichiers temporaires, puis Ordinateur sur desktop. Ne pas recréer de carte « Stockage » purement informative sans action ; conserver le bouton de nettoyage dans « Fichiers temporaires ».
- **Intitulés EDT** : `parseSummary` dans `src/lib/ical.ts` reconnaît les listes de codes (`SAE14 et 15`, `R101/R102`, virgules, accents), garde le premier code canonique comme identifiant stable et conserve tous les codes dans `Lesson.codes`. **Les noms `subject`/`fullName` restent ceux d'ADE, y compris pour le S1** ; seuls `kind`/`detail` alimentent les badges (« Examen », « QCM », « TD », etc.). Ne réintroduire aucun catalogue ou renommage S1/S2 dans `ical.ts` ou les composants EDT. Exécuter `npm run test:ical` après tout changement du parseur.
- **Catalogue S1 — Notes uniquement** : `src/lib/s1.ts` reprend les noms et coefficients de `BUT-UE-Compétences.xlsx`, feuille S1. `catalogSubject` et `subjectName` réservent les noms officiels aux notes (chargement et import intranet). `useSubjects(true)` les utilise dans `note.tsx`, `coefs.tsx` et le `SubjectPicker` des notes ; `useSubjects()` garde les noms ADE pour les devoirs. Les codes hors S1 conservent leur libellé. `SAE1.06 — Portfolio` n'a pas de coefficient : laisser ses UE à zéro. Ne pas réintroduire d'`aliases`, de `previousName` ou de correspondance par libellé ADE. Exécuter `npm run test:s1` après toute modification du catalogue.
- **Erreurs de synchronisation** : conserver `syncErrors = { ade, moodle }` dans `src/store.tsx`. Ne pas réunir les messages dans une bannière globale : l'EDT n'affiche que `ade`, Cours et Devoirs que `moodle`.
- **Connexion EDT par l'intranet** : `prepareIntranet` garde le setup temporaire dans le store, jamais dans les paramètres d'URL. Pour une configuration, ouvrir **seulement** `HOME_URL` : ne pas lire `NOTES_URL` et ne modifier ni `grades` ni `notesSyncedAt`. L'import des notes reste un choix explicite dans l'écran Notes. `parseAdeLinks` dans `src/lib/intranet-links.ts` utilise `htmlparser2` et ne lit que les vrais liens (`a`, `area`, `link`, `iframe`) ; il accepte uniquement `/edt/<id>` ou `/ICS_ADE/<id>.ics`, sans suffixe de chemin, et ignore SVG/template/scripts. Avec `excludeSpecializedRooms: true`, il écarte le libellé exact de l'agenda « edt salles spécialisées » d'après son texte visible, `aria-label` ou `title` (casse/accents/espaces ignorés), **jamais d'après son numéro** ; une mention plus large comme « Mon EDT en salle spécialisée B204 » n'est pas exclue. Après les redirections, `validateIntranetPageUrl` n'accepte que l'hôte intranet en HTTPS sans port ni identifiants ; le CAS signale une session non aboutie et tout autre hôte est refusé sans journaliser l'URL. `connectAde` retélécharge et valide l'iCal public avant tout enregistrement. Fermer la session CAS et effacer les cookies **avant** d'afficher un choix entre plusieurs EDT. Ne jamais journaliser le HTML ou les cookies. La saisie manuelle de l'EDT reste dans Réglages → Profil ; « Bienvenue » propose uniquement l'intranet, puis Moodle si aucun jeton n'existe. Pour éviter une impasse si la détection échoue, `intranet.tsx` et `intranet.web.tsx` affichent un champ manuel **uniquement** en cas d'erreur, de fenêtre fermée ou de zéro EDT détecté, jamais pendant le parcours nominal.
- **Déconnexion générale** : `disconnectAll` dans `src/store.tsx` efface d'abord les accès locaux (`adeId`, cours, Moodle), arrête les notifications mail avant `mailLogout`, puis ferme la session intranet. Il **attend la suppression asynchrone du jeton Moodle dans le coffre** et ajoute un avertissement constant si elle échoue, sans journaliser de secret. Il conserve notes, devoirs personnels, pense-bête, photo et réglages ; il ne révoque pas la clé Moodle sur le serveur. Garder la confirmation explicite dans `reglages.tsx` et le retour automatique vers « Bienvenue » lorsque `adeId` devient vide. Ne pas transformer ce bouton en effacement de toutes les données.
- **Validation Android (versionCode 12)** : parcours réel validé par l'utilisateur — connexion CAS, détection automatique de `73758` sans proposer l'agenda des salles spécialisées, absence d'import des notes pendant la configuration, import manuel depuis Notes, déconnexion générale puis reconnexion. Conserver ces scénarios dans les tests lors de toute évolution du flux.
- **Routes Expo Router** : ne jamais déclarer deux fois le même `Stack.Screen` dans des gardes différentes (assertion d'unicité en développement et redirections incorrectes en production). `intranet` et `licence` sont déclarés une seule fois chacun, hors gardes et après les écrans protégés ; les gardes portent `redirectTo="/"` et `redirectTo="/bienvenue"` pour que ces écrans libres ne deviennent pas la route de repli. Après tout changement de `_layout.tsx`, vérifier la route initiale à froid et l'accès à `/intranet` et `/licence` dans les deux états `ready`. Le smoke Electron couvre aussi la présence du lien LICENCE sur Bienvenue et son absence sur l'accueil.
- **Rappels de 18 h** : `syncReminders` renvoie `''` ou une raison lisible, pas un booléen. Demander les permissions avant d'annuler les anciens rappels. Sur Android, `SCHEDULE_EXACT_ALARM` est déclarée dans `app.json` et `android/app/src/main/AndroidManifest.xml` pour éviter les reports système ; le switch passe par `setReminders`, sans double programmation. Sur ordinateur, un rappel manqué reste rattrapable jusqu'à 21 h, sans doublon. Exécuter `npm run test:notifications` après tout changement de `notifications*`, du store ou des réglages associés.
- **Détection EDT et URL intranet** : exécuter `npm run test:intranet` après tout changement de `parseAdeLinks`, de `validateIntranetPageUrl` ou du flux de connexion.

## Webmail : lecture, réponse et envoi

- **Composant partagé** : `MailReader` et `src/app/mail/ecrire.tsx` utilisent `MailBody` pour le corps HTML. Dans « Répondre », le champ `text` ne contient que la nouvelle réponse ; le mail d’origine est un aperçu non éditable chargé avec `readMail` puis `resolveInlineImages`. Ne pas réinjecter cet aperçu HTML dans le `TextInput`.
- **Deux HTML à ne pas confondre** : `originHtml` dans l’écran de réponse est l’aperçu local avec images `data:` ; il ne doit **jamais** servir à construire un envoi. L’envoi utilise `origin.html` et `origin.inline`. `displayMailHtml`/`restoreMailImagesForDisplay` restaurent `dfsrc` **puis réassainissent** pour l’affichage local uniquement.
- **Format d’envoi** : un nouveau message ou une réponse à un original sans HTML garde l’unique partie `text/plain`. Pour un original HTML, `draftBody` dans `src/lib/zimbra.ts` construit `multipart/alternative` avec `text/plain` en premier, puis `text/html` ou `multipart/related` si des images inline sont rattachées. Les nouvelles pièces jointes restent dans `attach.aid` au niveau du message ; leur encapsulation `multipart/mixed` avec un conteneur `alternative` a été validée sur serveur et doit rester couverte par un test d’intégration.
- **Citation HTML** : `buildReplyText` dans `src/lib/mail-reply.ts` conserve le repli texte avec lignes préfixées par `> `. `buildReplyHtml` échappe la réponse et les métadonnées, assainit le fragment d’origine avant de l’insérer dans un `blockquote`, puis `draftBody` réassainit l’ensemble et ajoute l’unique `<html><body>`. Ne jamais insérer le HTML d’origine sans cette double barrière.
- **Limite assumée du filtre d’affichage** : `sanitizeMailHtml` reste une couche regex de défense en profondeur, pas un parseur HTML complet ; des attributs marginaux séparés par `/` peuvent lui échapper. Ne pas réintroduire un séparateur `/` global dans ses regex : il tronque des valeurs quotées légitimes. La WebView sans JS, la CSP et l’interception des liens restent les barrières principales ; ne pas le remplacer par le sanitizer d’envoi aux règles différentes.
- **Assainisseur d’envoi distinct** : `sanitizeOutgoingHtml` dans `src/lib/outgoing-html.ts` utilise `htmlparser2`/`domhandler` et une liste blanche ; ne pas le remplacer par `sanitizeMailHtml`, conçu pour l’affichage sous CSP/WebView sans JS. Entités décodées, scripts, feuilles de style, SVG/MathML, formulaires, gestionnaires d’événements, `data:`, `srcset`, URL relatives ou dangereuses et CSS actif sont refusés. Les liens HTTP(S)/mailto simples, le CSS passif inline et les images matricielles sont conservés. Après une mise à jour de ces dépendances, relire la liste blanche et relancer les tests offensifs.
- **Images inline et threading** : les `cid:` sont canoniques sans chevrons des deux côtés. Les images sont rattachées dans `related` avec `{ ct, ci, cd: 'inline', attach: { mp: { mid: origin.id, part } } }`, sans télécharger de contenu ni exposer la session. Le message original doit encore exister dans la même boîte ; ne pas réessayer automatiquement après un échec incertain pour éviter un doublon. `origid`, `rt: 'r'` et `irt` restent conservés. Seules les nouvelles pièces jointes sont envoyées, pas celles de l’original.
- **Risques acceptés du HTML cité** : les libellés de liens HTTP(S) sont conservés et peuvent être trompeurs. Sur choix explicite de l’utilisateur, les images distantes déjà en `src` **et celles défangues en `dfsrc` HTTP(S)** sont réactivées dans la citation après validation stricte de l’URL ; le serveur distant peut donc détecter leur chargement par le destinataire (pixel de suivi). Ne pas élargir ce choix à `data:`, aux autres schémas ou au CSS actif sans nouvelle décision et revue sécurité. Un `dfsrc="cid:…"` n’est rétabli que si le `cid` est présent dans les images autorisées et rattachées.
- **Mesure des mails Android** : `scripts/patch-webview.js`, exécuté par `postinstall`, ajoute à `react-native-webview` 14.0.1 l’émission native de la hauteur utilisée par `src/components/mail-body.tsx`. La hauteur initiale Android est volontairement petite (240 px) pour que `computeVerticalScrollRange()` mesure le document plutôt que le cadre, même lorsque la WebView charge sous le pli ; l’estimation ne sert que de repli temporisé et à iOS. **Ne pas réintroduire une mesure à chaque scroll parent avec `ViewTreeObserver`** : associée à `computeVerticalScrollRange()`, elle peut suivre la hauteur du cadre et faire grandir le vide. Ne pas modifier directement `node_modules` ; après une mise à jour de la dépendance, relire et adapter ce patch. Il n’active aucun JavaScript dans le HTML des mails.
- **Limites des fichiers** : les constantes de `src/lib/file-limits.ts` sont communes au natif et au web, avec les plafonds réseau correspondants dans `desktop/lib/network.js` : 10 Mo par image inline, 25 Mo de budget total réservé pour un mail même en cas d'échec, 30 Mo par fichier envoyé et 100 Mo par fichier téléchargé. `downloadCapped` interrompt le flux natif sur la progression ou la longueur annoncée, puis revérifie la taille réelle. Le `maxBytes` du pont, validé côté main, borne aussi `readCapped` pendant la lecture Electron. Sur le web, la limite d'envoi est contrôlée avant `arrayBuffer()`. Les réponses texte Electron passent par `readText`, plafonné à 25 Mo.
- **Tests des images inline et téléchargements** : après un changement de `html-mail.ts`, `mail-images*.ts`, `mail.ts` ou `file-limits.ts`, exécuter `npm run test:mail-images` ; après `download.ts` ou `open-file.ts`, exécuter aussi `npm run test:download` ; après `desktop/lib/network.js`, `desktop/lib/intranet.js` ou `desktop/lib/login.js`, exécuter `npm run test:desktop-network` (Node 24, sans réseau).
- **Tests de réponse HTML** : après un changement de `outgoing-html.ts`, `mail-reply.ts`, `zimbra.ts` ou `ecrire.tsx`, exécuter `npm run test:mail-reply` (Node 24, sans réseau). Pour un test réel, n’utiliser que le destinataire explicitement autorisé, relire le message dans « Envoyés » et vérifier la structure `alternative`/`related`/`mixed`, les images, l’absence de script/`data:` et de double pièce jointe. Le test « Formation » a validé `mixed`/`alternative`, la citation HTML, une image distante `dfsrc` et une pièce jointe ; le chemin `related`/`cid:` reste à valider avec un vrai mail contenant des images inline de ce type.
- **Validation sur appareil** : après un changement de `mail-body*`, `ecrire.tsx` ou du patch, tester dans **le lecteur et « Répondre »** avec un mail court, un long mail HTML sans image et un long mail avec image inline. Vérifier le contenu jusqu’à la fin, l’absence de grand vide, le scroll global et l’absence de scroll interne. Ne pas envoyer de mail réel sans autorisation.

## Pièges et règles de build

- **Export web** : **toujours** exporter vers `desktop/web` :
  ```bash
  npx expo export -p web --output-dir desktop/web
  ```
  Ne jamais exporter dans le dossier par défaut `dist/`, qui contient les APK Android.
- **Versions synchronisées** : `app.json` (`expo.version`), `package.json` (`version`) et `desktop/package.json` (`version`) doivent porter la même version. Pour chaque APK, incrémenter **à la fois** `expo.android.versionCode` dans `app.json` et `versionCode` dans `android/app/build.gradle` (le build bare utilise ce dernier), puis vérifier le résultat avec `aapt dump badging`. Pour chaque IPA, incrémenter aussi `expo.ios.buildNumber` et vérifier `CFBundleVersion` dans le fichier produit.
- **Build Android ARM uniquement** : utiliser `npm run android:build` (ou `bash scripts/build-android.sh`). Le script impose `armeabi-v7a,arm64-v8a`, vérifie les versions et les binaires réellement présents dans l'APK, puis le copie dans `dist/` avec son SHA-256. Ne pas rétablir `x86` ou `x86_64` ; comme `android/` est ignoré par Git, ne pas se fier uniquement à son `gradle.properties` local.
- **Développement desktop en direct** :
  - Terminal 1 : `npm run web` (port `8081`)
  - Terminal 2 : `PRONOTE_DEV_URL=http://localhost:8081 npm run desktop` (utilise un dossier de données séparé `Pronote UGA (dev)`).

## Vérifications après modification

- Tests métier sans réseau : `npm run test:intranet`, `npm run test:ical`, `npm run test:s1`, `npm run test:dates`, `npm run test:notifications`, `npm run test:mail-reply`, `npm run test:mail-images`, `npm run test:download` et `npm run test:desktop-network`.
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
