# Pronote UGA — guide complet

[← Retour à la page d’accueil](../README.md)

Application personnelle pour suivre ses études à l'IUT de Valence (Université Grenoble Alpes) : emploi du temps, devoirs, notes, cours Moodle et mails au même endroit. Elle existe pour **Android**, **iOS** (via SideStore / AltStore), **Windows** et **Linux**. L'interface reprend fidèlement les codes de Pronote Mobile.

> **Projet étudiant, personnel et non officiel.** Il n'est ni affilié à l'Université Grenoble Alpes, à l'IUT de Valence ou à Moodle, ni à Index Éducation, éditeur de Pronote. Le logo de l'IUT de Valence y figure pour un usage privé et reste la propriété de l'université ; aucun logo de Pronote n'est utilisé. Le nom, le design et les logos sont à revoir avant toute diffusion publique.

> **Développé avec Mistral Vibe (Mistral 5 Flash)**, à partir des besoins, des choix et des essais d'Alex SOUPA.

## Fonctionnalités

| Écran | Contenu |
|---|---|
| **Page d'accueil** | Pense-bête personnel éditable et masquable, travail à faire pour les prochains jours, emploi du temps interactif du jour (flèches sautant les jours sans cours, calendrier mensuel, pauses et repas du midi), dernières notes, services UGA et bascule thème clair/sombre |
| **Emploi du temps** | Emploi du temps ADE par jour : salles, enseignants, examens, créneaux libres et pause méridienne. Glisser ou utiliser `<` / `>` pour changer de jour (week-ends sans cours sautés), calendrier du mois. Consultable hors ligne une fois chargé |
| **Travail à faire** | Devoirs personnels et échéances Moodle, vues « À venir » et « Hebdomadaire », filtres par matière et par état (« À faire » / « Fait »), case « J'ai terminé ». Rappel la veille à 18 h (facultatif) |
| **Contenus et ressources** | Cours Moodle avec recherche et filtre par matière : sections, fichiers, liens et notes visibles dans Moodle |
| **Mes notes** | Notes récupérées sur l'intranet de l'IUT en un bouton ou saisies à la main, vues **Date**, **Matière** et **UE**, recherche intégrée, moyennes par matière, par pôle (Ressources / SAÉ) et par UE |
| **Webmail** | Mails Zimbra : lire, écrire, répondre, pièces jointes, corbeille, filtre « Non lus » et recherche |
| **Notifications** | Nouveaux mails et devoirs du lendemain, à activer dans les réglages |
| **Réglages** | Thème automatique (par défaut), clair ou sombre, notifications, profil et **photo de profil personnalisable**, Moodle, déconnexion générale et fichiers temporaires |
| **Impression** | Accès au service d'impression de l'UGA dans le navigateur |
| **Intranet IUT** | Accès à l'intranet de l'IUT de Valence dans le navigateur |

Sur téléphone, la navigation passe par le bandeau supérieur (photo de profil, bouton Accueil, tiroir latéral accordéon) et les boutons « Tout voir ↗ » de l'accueil.

### Sur ordinateur

- Barre latérale à la place du tiroir, et pages sur deux colonnes quand la fenêtre est large.
- **EDT de la semaine entière**, du lundi au vendredi. Les flèches du clavier changent de semaine, et un clic sur un cours affiche son détail.
- **Webmail en deux volets** : la liste à gauche, le message à droite.
- Actualiser : bouton dans l'en-tête, F5 ou Ctrl+R. Taille du texte : Ctrl +, Ctrl − et Ctrl 0.
- Dans une fenêtre étroite, la présentation redevient celle du téléphone (avec le tiroir latéral).
- Option **Continuer en arrière-plan** : fermer la fenêtre garde l'app près de l'horloge, pour les notifications. Pour quitter, faire un clic droit sur son icône ou Ctrl+Q.
- Option **Lancer à l'ouverture de session** : l'app démarre réduite.

### Notifications

- **Devoirs** : rappel la veille à 18 h pour ceux qui ne sont pas faits. Sur Android, l’activation demande les notifications et, si nécessaire, l’autorisation système « Alarmes et rappels » pour éviter que le rappel soit décalé.
- **Nouveaux mails** : expéditeur et objet, vérifiés toutes les 15 minutes environ. L'option est grisée tant que le webmail n'est pas connecté avec « Rester connecté ».
- Sur ordinateur, l'app doit être ouverte, ou réduite près de l'horloge avec « Continuer en arrière-plan ». Un rappel de devoirs manqué, ordinateur éteint à 18 h, est encore affiché jusqu'à 21 h.
- Android peut retarder les vérifications. Si elles n'arrivent pas, mettre la batterie de l'app sur « Sans restriction ». « Forcer l'arrêt » les suspend jusqu'à la prochaine ouverture.

### Notes de l'intranet

- Dans **Mes notes**, **Récupérer les notes de l'intranet** ouvre la page de connexion de l'université. Une fois connecté, l'app lit les notes publiées, les range, puis **ferme la session**. On recommence quand on veut les mettre à jour.
- Chaque note est rangée dans sa matière d'après le code de l'intitulé (« R1.04 », « R113 », « SAÉ 1.02 »…). Sans code reconnu, elle est listée dans « Matière à classer », hors des moyennes, jusqu'à ce qu'on lui choisisse une matière.
- Quand l'évaluation a une colonne « Note finale », seule celle-ci est importée. Sinon, chaque colonne donne une note, avec le barème (« /10 ») et le coefficient (« (2) ») de son en-tête.
- Une note déjà récupérée n'est jamais ajoutée une seconde fois. Sa matière, son intitulé et son coefficient peuvent être changés dans l'app et sont gardés ; seule sa valeur suit l'intranet. Une note supprimée dans l'app ne revient pas, et les notes ne sont jamais retirées seules : l'intranet peut ne montrer que le semestre en cours.
- L'écran Mes notes indique la date de la dernière récupération et ce qu'elle a apporté.

### Calcul des notes

- Les 16 ressources et 6 SAÉ du **semestre 1 de BUT R&T** reprennent les noms du tableur, avec leurs coefficients dans chaque UE (Administrer, Connecter, Programmer) lorsqu'ils y sont renseignés ; `SAE1.06 — Portfolio` reste sans coefficient, comme dans le fichier. Tout ancien libellé S1 est automatiquement remplacé par le nom officiel.
- Dans l'EDT, les noms restent ceux d'**ADE**, y compris pour le S1 ; les précisions comme « Examen », « QCM », « Rattrapage » ou « TP » apparaissent dans le petit badge à côté. Dans **Notes**, les codes S1 utilisent au contraire leur nom exact du tableur. Le **S2 n'est pas modifié** en attendant le fichier Excel dédié.
- Le coefficient demandé pour une note pondère les évaluations **d'une même matière**. Celui de l'UE s'applique ensuite automatiquement.
- Les moyennes ne comptent que les matières déjà notées. Elles sont **indicatives** et ne remplacent pas les résultats officiels.

## Installation

Les installateurs prêts à l'emploi sont disponibles sur les [releases GitHub](https://github.com/Soupax/Pronote-UGA/releases) et sur le [GitLab de l'IUT](https://gitlab.iut-valence.fr/soupaa/pronote-uga/-/releases).

### Télécharger l'APK (Android 7 ou plus)

1. Télécharger le fichier `.apk` de la [dernière version](https://gitlab.iut-valence.fr/soupaa/pronote-uga/-/releases).
2. L'ouvrir sur le téléphone et autoriser l'installation depuis cette source.

Les données saisies dans Expo Go ne sont pas reprises par l'APK.

### iPhone / iPad (iOS via SideStore, AltStore ou Sideloadly)

1. Télécharger `pronote-uga-<version>.ipa` depuis la [dernière version](https://gitlab.iut-valence.fr/soupaa/pronote-uga/-/releases) (archive non signée, sans compte Apple Developer payant).
2. L'importer dans **SideStore**, **AltStore** ou **Sideloadly** afin de la signer avec un compte Apple gratuit.
3. Avec un compte Apple gratuit, l'app doit être rafraîchie tous les 7 jours (automatisable depuis SideStore).

### Windows 10 et 11 (64 bits)

1. Télécharger `pronote-uga-<version>-windows-setup.exe` depuis la [dernière version](https://gitlab.iut-valence.fr/soupaa/pronote-uga/-/releases).
2. L'ouvrir. Le fichier n'est pas signé : Windows SmartScreen affiche « Windows a protégé votre ordinateur ». Cliquer sur **Informations complémentaires**, puis **Exécuter quand même**.
3. L'app s'installe pour l'utilisateur, sans droits d'administrateur. Ses raccourcis sont créés sur le Bureau et dans le menu Démarrer, puis elle s'ouvre.

Pour mettre à jour, installer la nouvelle version par-dessus : les données sont conservées. La désinstallation (Paramètres → Applications) efface les données de l'app.

### Linux (64 bits)

1. Télécharger `pronote-uga-<version>-linux-x86_64.AppImage` depuis la [dernière version](https://gitlab.iut-valence.fr/soupaa/pronote-uga/-/releases).
2. Le rendre exécutable, puis le lancer (ou double-cliquer dessus) :

```bash
chmod +x pronote-uga-*-linux-x86_64.AppImage
```

```bash
./pronote-uga-*-linux-x86_64.AppImage
```

- Si rien ne se passe, installer FUSE 2 : paquet `fuse2` (Arch), `libfuse2` (Debian) ou `libfuse2t64` (Ubuntu 24.04 et plus).
- Pour l'ajouter au menu des applications, utiliser [Gear Lever](https://flathub.org/apps/it.mijorus.gearlever) ou AppImageLauncher.
- Les connexions Moodle et webmail ne sont gardées qu'avec un trousseau : KWallet ou GNOME Keyring. Sans trousseau, elles sont oubliées à la fermeture.

Les données sont dans `~/.config/Pronote UGA`. Supprimer l'AppImage ne les efface pas.

### Vérifier un fichier téléchargé

L'empreinte SHA-256 de chaque fichier figure dans la description de la version.

```bash
sha256sum pronote-uga-*
```

### Lancer depuis le code

#### Prérequis

- Node.js 24 LTS
- Un téléphone avec **Expo Go** compatible avec le SDK 58, sur le même réseau que l'ordinateur

#### Lancer l'app

```bash
npm ci
```

```bash
npm start
```

Scanner ensuite le QR code avec Expo Go. Si le chargement est infini, vérifier que le pare-feu de l'ordinateur autorise le port TCP 8081 depuis le réseau local, et seulement celui-ci.

#### Compiler l'APK Android (ARM uniquement)

Avec un JDK compatible avec Gradle (21 utilisé sur le poste de développement), le SDK Android et le dossier local `android/` déjà généré, aligner `versionCode` et `versionName` de `android/app/build.gradle` sur `app.json`, puis lancer :

```bash
npm run android:build
```

Le script impose **ARM 32 bits et ARM 64 bits** (`armeabi-v7a`, `arm64-v8a`), sans `x86` ni `x86_64`. Il vérifie les architectures et les versions dans l'APK réellement produit, puis copie celui-ci dans `dist/pronote-uga-<version>.apk` avec son fichier `.sha256`. Il ne l'installe sur aucun appareil.

#### App pour ordinateur

Lancement, construction et fonctionnement : voir [desktop/README.md](../desktop/README.md).

#### Compiler le `.ipa` iOS (sans Mac, via EAS gratuit)

Le profil `ios-unsigned` défini dans [eas.json](../eas.json) et [.eas/build/ios-unsigned.yml](../.eas/build/ios-unsigned.yml) compile un `.ipa` non signé sur les serveurs macOS d'Expo (sans compte Apple Developer payant). Incrémenter `expo.ios.buildNumber` dans `app.json` pour chaque IPA, puis **committer et pousser le code avant le build** : EAS compile le commit distant, pas les modifications locales non commitées.

```bash
npx eas-cli login # uniquement à la première utilisation
npx eas-cli build -p ios --profile ios-unsigned
```

Après téléchargement, vérifier dans `Payload/*.app/Info.plist` que `CFBundleShortVersionString` correspond à `expo.version` et `CFBundleVersion` à `expo.ios.buildNumber`.

### Premier démarrage

1. Saisir son prénom et son nom, puis choisir **Utiliser l’intranet** : après la connexion officielle, l’app recherche le lien de l’emploi du temps et le valide en téléchargeant son iCal. Si plusieurs EDT sont proposés, elle demande lequel utiliser. La saisie du numéro reste disponible en secours si aucun lien n’est détecté.
2. Se connecter à Moodle sur la page officielle, ou continuer sans.
3. Facultatif : personnaliser sa photo de profil dans **Réglages → Profil** et se connecter au webmail depuis **Services → Webmail**.

## Fonctionnement

Il n'y a **pas de serveur intermédiaire** : l'app parle directement aux services de l'université.

| Service | Accès | Adresse |
|---|---|---|
| Emploi du temps | Fichier iCal public d'ADE | `intranet.iut-valence.fr` |
| Moodle | API web, service mobile | `cours.univ-grenoble-alpes.fr` |
| Mails | API HTTPS de Zimbra | `webmail.etu.univ-grenoble-alpes.fr` |
| Notes | Page des notes de l'intranet, après connexion par le CAS | `intranet.iut-valence.fr`, `authentification.univ-grenoble-alpes.fr` |

ADE ne publie que les cours à venir : l'app conserve elle-même l'historique à partir de sa première utilisation.

### Technologies

Expo SDK 58, React Native, TypeScript et Expo Router. Sur Android, les mails sont vérifiés en arrière-plan avec WorkManager (`expo-background-task`). Sur ordinateur, la version web de l'app est affichée par Electron.

```text
index.js          entrée : tâche d'arrière-plan, puis interface
desktop/          app pour Windows et Linux (Electron)
.eas/             profil EAS Custom Build pour iOS (.ipa non signé)
plugins/          réglages de compilation Android
scripts/          construction et publication des versions
src/
├── app/          écrans et navigation
│   ├── (tabs)/   accueil, EDT, devoirs, cours, notes
│   ├── cours/    détail d'un cours Moodle
│   └── mail/     boîte, lecture, rédaction
├── components/   composants d'interface (en-tête, tiroir Pronote, avatar…)
├── lib/          iCal, Moodle, Zimbra, notes, stockage, avatar, cache
├── store.tsx     état de l'app et synchronisation
└── theme.ts      couleurs et thèmes clair / sombre
```

Les fichiers `*.web.ts(x)` servent à l'app pour ordinateur. Dans un simple navigateur (`npm run web`), ils ne servent qu'au développement : rien n'y est conservé en dehors de la mémoire de session, et Moodle et le webmail n'y fonctionnent pas.

### Vérifier le code

```bash
npx tsc --noEmit
```

```bash
npm run test:intranet
npm run test:ical
npm run test:s1
npm run test:dates
npm run test:notifications
npm run test:mail-reply
npm run test:mail-images
npm run test:download
npm run test:desktop-network
```

```bash
npx expo-doctor
```

```bash
npm --prefix desktop run check
```

```bash
npm --prefix desktop test
```

## Sécurité et vie privée

### Données sur l'appareil

| Donnée | Stockage | Chiffrement par l'app |
|---|---|---|
| Mot de passe Moodle (CAS) | Non enregistré par l'app | – |
| Session de l'intranet (cookies) | Le temps de récupérer les notes et les liens EDT : cookies du système (mobile), mémoire (ordinateur). Effacée ensuite | – |
| Jeton Moodle | Coffre sécurisé | Oui |
| Session et identifiant mail, « Rester connecté » coché | Coffre sécurisé | Oui |
| Session et identifiant mail, décoché | Mémoire, perdus à la fermeture | – |
| Mot de passe mail | Voir ci-dessous | Oui, s'il est conservé |
| Contenu des mails | Non enregistré | – |
| EDT, devoirs, notes, pense-bête, liste des cours | Base locale (SQLite / stockage local) | Non |
| Photo de profil | Stockage local privé de l'app | Non |
| Fichiers ouverts ou envoyés | Cache temporaire | Non |

Sur Android et iOS, le coffre sécurisé est `expo-secure-store` (Keystore Android / Trousseau iOS). Les autres données sont dans l'espace privé de l'app.

Sur ordinateur, le coffre est celui du système : DPAPI sous Windows, KWallet ou GNOME Keyring sous Linux. Les autres données sont dans le dossier de l'app. Le détail figure dans [desktop/README.md](../desktop/README.md).

### Moodle

- La connexion se fait sur la **page CAS officielle**, affichée avec son nom d'hôte visible (extrait par parsing d'URL strict). Sur ordinateur, elle s'ouvre dans une fenêtre à part dont le titre indique le site. L'app n'y injecte aucun script : elle intercepte seulement l'adresse de retour `moodlemobile://token=…`.
- La signature de cette réponse est vérifiée avant d'accepter le jeton.
- La session CAS est fermée et les cookies de connexion sont effacés ensuite : seul le jeton est conservé.
- Aucune fonction connue ne permet à une app de révoquer son jeton. La déconnexion propose donc d'ouvrir la page des clés de sécurité de Moodle ; au retour, l'app **vérifie auprès de Moodle** que le jeton est bien refusé.

### Intranet (notes et emploi du temps)

- La connexion se fait sur la **page CAS officielle**, sans script ajouté ; l'app ne voit pas le mot de passe. Elle se sert de la **session** de l'intranet (cookies) le temps de lire la page demandée, puis la ferme.
- Pour configurer ou retrouver l'EDT, l'app ouvre **uniquement l'accueil de l'intranet** et ne lit pas les notes. Grâce au parseur HTML, elle reconnaît `/edt/<numéro>` et `/ICS_ADE/<numéro>.ics`, sans suffixe de chemin, et écarte l'agenda « edt salles spécialisées » d'après son libellé, quel que soit son numéro. Un seul identifiant personnel est connecté automatiquement après validation de l'iCal public ; plusieurs identifiants affichent un choix. La session CAS est fermée **avant** ce choix. L'import des notes reste manuel dans **Notes**, et la saisie manuelle de l'EDT reste dans **Réglages → Profil**. Pour éviter tout blocage, un champ manuel apparaît aussi uniquement si la détection intranet échoue ou ne trouve aucun EDT.
- Cette session ne sert qu'à l'intranet et au CAS : sur mobile, ADE, Moodle et le webmail refusent explicitement les cookies (`credentials: 'omit'`) ; sur ordinateur, elle est isolée dans une session Electron dont les requêtes de l'app ne peuvent joindre que ces deux serveurs.
- La page de connexion peut charger d'autres pages https de l'université (authentification renforcée…) ; les requêtes de l'app, elles, restent limitées à l'intranet et au CAS. Après les redirections, la page finale est également vérifiée : seul l'hôte intranet en HTTPS, sans port ni identifiants, est accepté pour lire son contenu.
- Après chaque lecture et en quittant l'écran de connexion, l'app ferme la session auprès du CAS puis efface les cookies. Sur ordinateur, la session n'est jamais écrite sur le disque.
- La page des notes est lue telle qu'elle s'affiche : si l'intranet change sa présentation, l'import manuel peut s'arrêter. L'app affiche alors une erreur plutôt que de modifier les notes.

### Déconnexion générale

**Réglages → Déconnexion générale → Se déconnecter de tous les services** retire l'emploi du temps et ses cours, puis déconnecte Moodle, l'intranet et le webmail de l'app. Les notes, devoirs personnels, pense-bête, photo et réglages sont conservés. La clé Moodle n'est pas révoquée sur le serveur ; sa révocation reste proposée séparément dans la carte Moodle.

Le parcours complet a été validé sur Android en `versionCode 12` : détection automatique de l'EDT personnel sans l'agenda des salles spécialisées, absence d'import des notes pendant la configuration, import manuel depuis Notes, puis déconnexion générale et reconnexion.

### Webmail

- « Rester connecté » est **décoché par défaut** : rien n'est alors écrit sur l'appareil.
- S'il est coché, l'utilisateur choisit ce qui se passe quand la session expire. La durée est fixée par le serveur, et la date est affichée dans le webmail :
  - **Retaper** (par défaut) : le mot de passe n'est jamais enregistré ;
  - **Biométrie** (mobile) : il est chiffré et verrouillé par empreinte ou Face ID. Si elle est refusée ou absente, il n'est pas enregistré ;
  - **Automatique** : il est chiffré, mais utilisable par l'app sans demande. C'est le choix le moins protégé.
- Un mot de passe refusé (ou un compte verrouillé / 2FA) n'est jamais réessayé en boucle : les identifiants sont effacés, pour éviter de bloquer le compte.
- La déconnexion demande aussi au serveur de **fermer la session** et signale s'il ne l'a pas confirmé.
- Les notifications de nouveaux mails sont **désactivées par défaut** et demandent « Rester connecté ». L'app interroge directement le serveur, toutes les 15 minutes au mieux, et affiche l'expéditeur et l'objet. Sans le mode Automatique, elles s'arrêtent à l'expiration de la session.
- Les mails HTML sont affichés **mis en forme** (mise en page, images) après nettoyage : scripts, formulaires et cadres sont supprimés, et le rendu n'exécute **jamais de JavaScript** (WebView sans JS sur mobile, CSP stricte sur ordinateur). Les **images distantes se chargent automatiquement** : l'expéditeur peut ainsi savoir que tu as ouvert le mail (pixel de suivi). Les images inline `cid:` sont limitées à **10 Mo chacune et 25 Mo au total** : le budget est réservé avant chaque téléchargement séquentiel, même en cas d'échec, et chaque flux est interrompu à son plafond. Le HTML est ensuite assaini une dernière fois après leur insertion ; seules les images matricielles PNG, JPEG, GIF et WebP sont acceptées. Les liens s'ouvrent dans le navigateur externe.

### Réseau et fichiers

- Les échanges avec ces services passent par HTTPS, et les jetons ne sont envoyés qu'aux serveurs concernés (redirections contrôlées). Le téléchargement `base64` des images inline est limité au webmail : le cookie Zimbra n'est jamais envoyé à l'intranet ou à Moodle. Les envois de fichiers sont limités à **30 Mo** et les téléchargements à **100 Mo**, sur mobile comme sur ordinateur, avec interruption du flux au-delà du plafond. Sur ordinateur, les réponses texte sont également bornées à **25 Mo**.
- L'app n'intègre ni publicité, ni outil de mesure d'audience.
- Sur ordinateur, la page de l'app ne peut contacter que ces serveurs, et les programmes, scripts, fichiers Office à macros ou fichiers web actifs (`.exe`, `.sh`, `.docm`, `.svg`, `.html`…) ne sont jamais lancés : leur dossier est affiché. Les noms sont nettoyés des caractères de contrôle et Unicode BiDi.
- Le cache est effacé au démarrage, puis pour les fichiers de plus d'une heure à chaque retour dans l'app, et à la déconnexion du service concerné. **Réglages → Fichiers temporaires → Nettoyer** supprime seulement les pièces jointes téléchargées et les fichiers en cours d’envoi ; les devoirs, notes, cours, pense-bête, réglages et connexions sont conservés.

### Limites connues

- Pas de verrou à l'ouverture : un téléphone déverrouillé ou une session d'ordinateur ouverte donne accès à l'app, y compris au webmail tant que la session est valable.
- Un téléphone rooté, jailbreaké ou infecté peut contourner ces protections.
- Pour télécharger un fichier Moodle, le jeton figure dans l'URL : il est chiffré pendant le transport, mais peut apparaître dans les journaux du serveur.
- Se déconnecter de Moodle sans révoquer laisse le jeton valable côté serveur.
- Les notes, devoirs, pense-bête et photo de profil n'ont pas de sauvegarde : désinstaller l'app les efface, et ils ne sont pas partagés entre le téléphone et l'ordinateur.
- Les versions Windows et Linux ne sont pas signées, et ne se mettent pas à jour seules ; la version iOS nécessite un outil de sideloading (SideStore / AltStore / Sideloadly).
- Expo Go est un environnement de développement : préférer l'APK (Android) ou l'IPA (iOS) pour l'usage courant.
- L'app utilise le service prévu pour l'application Moodle officielle. L'université peut en modifier ou en bloquer l'accès, et il revient à chacun de vérifier sa charte informatique.
- Le filtre HTML d'affichage est une couche de défense en profondeur à base d'expressions régulières, pas un parseur HTML complet : certaines formes marginales, comme des attributs séparés par `/`, peuvent lui échapper. La WebView sans JavaScript, la CSP et l'interception des liens restent les barrières principales.
- Le code a fait l'objet de reviews de sécurité internes (revue de code assistée), pas d'audit de sécurité indépendant.

## État du projet

- [x] Emploi du temps, devoirs et notes
- [x] Connexion à Moodle
- [x] Lecture et envoi de mails
- [x] Import des notes de l'intranet
- [x] Refonte interface fidèle à Pronote Mobile (en-tête, tiroir latéral, pense-bête, photo de profil)
- [x] Icône personnalisée
- [x] APK Android
- [x] Version Windows et Linux
- [x] Validation sur Windows
- [x] Configuration de build iOS (`.ipa` non signé pour SideStore / AltStore via EAS)
- [x] Validation complète sur iPhone (SideStore)
- [ ] Validation complète sur téléphone : pièces jointes envoyées, biométrie, cache, révocation
- [ ] Validation de l'import des notes sur téléphone et ordinateur
- [ ] Coefficients du semestre 2

## Licence

Le code est publié sous licence [MIT](../LICENSE). Conception et développement : **Alex SOUPA**, avec **Mistral Vibe (Mistral 5 Flash)**. L'écran « Licence » de l'app (icône balance sous la roue crantée du tiroir, ou lien **LICENCE** en bas de **Bienvenue**) rappelle ces mentions. Il reste accessible avant comme après la configuration du profil.
