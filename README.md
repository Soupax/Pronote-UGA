# Pronote UGA

Application personnelle pour suivre ses études à l'IUT de Valence (Université Grenoble Alpes) : emploi du temps, devoirs, notes, cours Moodle et mails au même endroit. Elle existe pour **Android**, **Windows** et **Linux**. L'interface s'inspire de Pronote Mobile.

> **Projet étudiant, personnel et non officiel.** Il n'est ni affilié à l'Université Grenoble Alpes, à l'IUT de Valence ou à Moodle, ni à Index Éducation, éditeur de Pronote. Le logo de l'IUT de Valence y figure pour un usage privé et reste la propriété de l'université ; aucun logo de Pronote n'est utilisé. Le nom, le design et les logos sont à revoir avant toute diffusion publique.

> **Développé avec [Claude Code](https://claude.com/claude-code)**, l'assistant de programmation d'Anthropic : le code a été écrit par Claude, à partir des besoins, des choix et des essais de l'auteur.

## Fonctionnalités

| Écran | Contenu |
|---|---|
| **Accueil** | Cours du jour ou du prochain jour de cours, pauses, devoirs des 14 prochains jours, dernières notes, services. Accueil personnalisé avec le prénom et le nom |
| **EDT** | Emploi du temps ADE par jour : salles, enseignants, examens. Glisser pour changer de jour (week-ends sans cours sautés), calendrier du mois. Consultable hors ligne une fois chargé |
| **Devoirs** | Devoirs personnels et échéances Moodle, « À venir » et « Terminés » : cocher « Fait » range le devoir dans Terminés. Rappel la veille à 18 h (facultatif) |
| **Cours** | Cours Moodle : sections, fichiers, liens et notes visibles dans Moodle |
| **Notes** | Notes récupérées sur l'intranet de l'IUT en un bouton, ou saisies à la main, moyennes par matière et par UE |
| **Webmail** | Mails Zimbra : lire, écrire, répondre, pièces jointes, corbeille |
| **Notifications** | Nouveaux mails et devoirs du lendemain, à activer dans les réglages |
| **Réglages** | Thème clair (par défaut), sombre ou automatique (celui du système), profil, Moodle, notifications, stockage |
| **Impression** | Accès au service d'impression de l'UGA dans le navigateur |
| **Intranet IUT** | Accès à l'intranet de l'IUT de Valence dans le navigateur |

Sur téléphone, on passe d'une page à l'autre en glissant, sauf dans l'EDT.

### Sur ordinateur

- Barre latérale à la place des onglets, et pages sur deux colonnes quand la fenêtre est large.
- **EDT de la semaine entière**, du lundi au vendredi. Les flèches du clavier changent de semaine, et un clic sur un cours affiche son détail.
- **Webmail en deux volets** : la liste à gauche, le message à droite.
- Actualiser : bouton dans l'en-tête, F5 ou Ctrl+R. Taille du texte : Ctrl +, Ctrl − et Ctrl 0.
- Dans une fenêtre étroite, la présentation redevient celle du téléphone.
- Option **Continuer en arrière-plan** : fermer la fenêtre garde l'app près de l'horloge, pour les notifications. Pour quitter, faire un clic droit sur son icône ou Ctrl+Q.
- Option **Lancer à l'ouverture de session** : l'app démarre réduite.

### Notifications

- **Devoirs** : rappel la veille à 18 h pour ceux qui ne sont pas faits.
- **Nouveaux mails** : expéditeur et objet, vérifiés toutes les 15 minutes environ. L'option est grisée tant que le webmail n'est pas connecté avec « Rester connecté ».
- Sur ordinateur, l'app doit être ouverte, ou réduite près de l'horloge avec « Continuer en arrière-plan ». Un rappel de devoirs manqué, ordinateur éteint à 18 h, est encore affiché jusqu'à 21 h.
- Android peut retarder les vérifications. Si elles n'arrivent pas, mettre la batterie de l'app sur « Sans restriction ». « Forcer l'arrêt » les suspend jusqu'à la prochaine ouverture.

### Notes de l'intranet

- Dans l'onglet Notes, **Récupérer les notes de l'intranet** ouvre la page de connexion de l'université. Une fois connecté, l'app lit les notes publiées, les range, puis **ferme la session**. On recommence quand on veut les mettre à jour.
- Chaque note est rangée dans sa matière d'après le code de l'intitulé (« R1.04 », « R113 », « SAÉ 1.02 »…). Sans code reconnu, elle est listée dans « Matière à classer », hors des moyennes, jusqu'à ce qu'on lui choisisse une matière.
- Quand l'évaluation a une colonne « Note finale », seule celle-ci est importée. Sinon, chaque colonne donne une note, avec le barème (« /10 ») et le coefficient (« (2) ») de son en-tête.
- Une note déjà récupérée n'est jamais ajoutée une seconde fois. Sa matière, son intitulé et son coefficient peuvent être changés dans l'app et sont gardés ; seule sa valeur suit l'intranet. Une note supprimée dans l'app ne revient pas, et les notes ne sont jamais retirées seules : l'intranet peut ne montrer que le semestre en cours.
- L'onglet Notes indique la date de la dernière récupération et ce qu'elle a apporté.

### Calcul des notes

- Les 16 ressources et 5 SAÉ notées du **semestre 1 de BUT R&T** sont préremplies avec leurs coefficients dans chaque UE (Administrer, Connecter, Programmer). Ils sont modifiables dans l'app.
- Le coefficient demandé pour une note pondère les évaluations **d'une même matière**. Celui de l'UE s'applique ensuite automatiquement.
- Les moyennes ne comptent que les matières déjà notées. Elles sont **indicatives** et ne remplacent pas les résultats officiels.

## Installation

### Télécharger l'APK (Android 7 ou plus)

1. Télécharger le fichier `.apk` de la [dernière version](https://gitlab.iut-valence.fr/soupaa/pronote-uga/-/releases).
2. L'ouvrir sur le téléphone et autoriser l'installation depuis cette source.

Les données saisies dans Expo Go ne sont pas reprises par l'APK.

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

#### App pour ordinateur

Lancement, construction et fonctionnement : voir [desktop/README.md](desktop/README.md).

### Premier démarrage

1. Saisir son prénom, son nom et le numéro de son emploi du temps : c'est la fin de l'adresse `https://intranet.iut-valence.fr/edt/<numéro>`.
2. Se connecter à Moodle sur la page officielle, ou continuer sans.
3. Facultatif : se connecter au webmail depuis **Accueil → Services → Webmail**.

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
plugins/          réglages de compilation Android
scripts/          construction et publication des versions
src/
├── app/          écrans et navigation
│   ├── (tabs)/   accueil, EDT, devoirs, cours, notes
│   ├── cours/    détail d'un cours Moodle
│   └── mail/     boîte, lecture, rédaction
├── components/   composants d'interface
├── lib/          iCal, Moodle, Zimbra, notes, stockage, cache
├── store.tsx     état de l'app et synchronisation
└── theme.ts      couleurs
```

Les fichiers `*.web.ts(x)` servent à l'app pour ordinateur. Dans un simple navigateur (`npm run web`), ils ne servent qu'au développement : rien n'y est chiffré, et Moodle et le webmail n'y fonctionnent pas.

### Vérifier le code

```bash
npx tsc --noEmit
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

### Données sur le téléphone

| Donnée | Stockage | Chiffrement par l'app |
|---|---|---|
| Mot de passe Moodle (CAS) | Non enregistré par l'app | – |
| Session de l'intranet (cookies) | Le temps de récupérer les notes : cookies du système (Android), mémoire (ordinateur). Effacée ensuite | – |
| Jeton Moodle | Coffre sécurisé | Oui |
| Session et identifiant mail, « Rester connecté » coché | Coffre sécurisé | Oui |
| Session et identifiant mail, décoché | Mémoire, perdus à la fermeture | – |
| Mot de passe mail | Voir ci-dessous | Oui, s'il est conservé |
| Contenu des mails | Non enregistré | – |
| EDT, devoirs, notes, liste des cours | Base SQLite locale | Non |
| Fichiers ouverts ou envoyés | Cache temporaire | Non |

Sur Android, le coffre sécurisé est `expo-secure-store`, qui s'appuie sur le Keystore d'Android. Les autres données sont dans l'espace privé de l'app.

Sur ordinateur, le coffre est celui du système : DPAPI sous Windows, KWallet ou GNOME Keyring sous Linux. Les autres données sont dans le dossier de l'app. Le détail figure dans [desktop/README.md](desktop/README.md).

### Moodle

- La connexion se fait sur la **page CAS officielle**, affichée avec son nom d'hôte visible. Sur ordinateur, elle s'ouvre dans une fenêtre à part dont le titre indique le site. L'app n'y injecte aucun script : elle intercepte seulement l'adresse de retour, qui contient le jeton.
- La signature de cette réponse est vérifiée avant d'accepter le jeton.
- Les cookies de connexion sont effacés ensuite : seul le jeton est conservé.
- Aucune fonction connue ne permet à une app de révoquer son jeton. La déconnexion propose donc d'ouvrir la page des clés de sécurité de Moodle ; au retour, l'app **vérifie auprès de Moodle** que le jeton est bien refusé.

### Intranet (notes)

- La connexion se fait sur la **page CAS officielle**, sans script ajouté ; l'app ne voit pas le mot de passe. Elle se sert de la **session** de l'intranet (cookies) le temps de lire la page des notes, puis la ferme.
- Cette session ne sert qu'à l'intranet et au CAS : sur Android, Moodle et le webmail refusent explicitement les cookies ; sur ordinateur, elle est isolée dans une session Electron dont les requêtes de l'app ne peuvent joindre que ces deux serveurs.
- La page de connexion peut charger d'autres pages https de l'université (authentification renforcée…) ; les requêtes de l'app, elles, restent limitées à l'intranet et au CAS.
- En quittant l'écran de connexion, notes récupérées ou non, l'app ferme la session auprès du CAS puis efface les cookies. Sur ordinateur, la session n'est jamais écrite sur le disque.
- La page des notes est lue telle qu'elle s'affiche : si l'intranet change sa présentation, l'import peut s'arrêter. L'app affiche alors une erreur plutôt que de modifier les notes.

### Webmail

- « Rester connecté » est **décoché par défaut** : rien n'est alors écrit sur l'appareil.
- S'il est coché, l'utilisateur choisit ce qui se passe quand la session expire. La durée est fixée par le serveur, et la date est affichée dans le webmail :
  - **Retaper** (par défaut) : le mot de passe n'est jamais enregistré ;
  - **Biométrie** (Android) : il est chiffré et verrouillé par elle. Si elle est refusée ou absente, il n'est pas enregistré ;
  - **Automatique** : il est chiffré, mais utilisable par l'app sans demande. C'est le choix le moins protégé.
- Un mot de passe refusé n'est jamais réessayé en boucle : les identifiants sont effacés, pour éviter de bloquer le compte.
- La déconnexion demande aussi au serveur de **fermer la session** et signale s'il ne l'a pas confirmé.
- Les notifications de nouveaux mails sont **désactivées par défaut** et demandent « Rester connecté ». L'app interroge directement le serveur, toutes les 15 minutes au mieux, et affiche l'expéditeur et l'objet. Sans le mode Automatique, elles s'arrêtent à l'expiration de la session.
- Les mails sont affichés en **texte** : ni script, ni image distante. Pour les mails HTML, l'adresse réelle des liens est affichée.

### Réseau et fichiers

- Les échanges avec ces services passent par HTTPS, et les jetons ne sont envoyés qu'aux serveurs concernés.
- L'app n'intègre ni publicité, ni outil de mesure d'audience.
- Sur ordinateur, la page de l'app ne peut contacter que ces serveurs, et les programmes reçus (`.exe`, scripts…) ne sont jamais lancés : leur dossier est affiché.
- Le cache est effacé au démarrage, puis pour les fichiers de plus d'une heure à chaque retour dans l'app, et à la déconnexion du service concerné. Un bouton permet aussi de le vider.

### Limites connues

- Pas de verrou à l'ouverture : un téléphone déverrouillé ou une session d'ordinateur ouverte donne accès à l'app, y compris au webmail tant que la session est valable.
- Un téléphone rooté ou infecté peut contourner ces protections.
- Pour télécharger un fichier Moodle, le jeton figure dans l'URL : il est chiffré pendant le transport, mais peut apparaître dans les journaux du serveur.
- Se déconnecter de Moodle sans révoquer laisse le jeton valable côté serveur.
- Les notes et devoirs n'ont pas de sauvegarde : désinstaller l'app les efface, et ils ne sont pas partagés entre le téléphone et l'ordinateur.
- Les versions Windows et Linux ne sont pas signées, et ne se mettent pas à jour seules.
- Expo Go est un environnement de développement : préférer l'APK pour l'usage courant.
- L'app utilise le service prévu pour l'application Moodle officielle. L'université peut en modifier ou en bloquer l'accès, et il revient à chacun de vérifier sa charte informatique.
- Le code n'a pas fait l'objet d'un audit de sécurité indépendant.

## État du projet

- [x] Emploi du temps, devoirs et notes
- [x] Connexion à Moodle
- [x] Lecture et envoi de mails
- [ ] Validation complète sur téléphone : pièces jointes envoyées, biométrie, cache, révocation
- [x] Import des notes de l'intranet
- [ ] Validation de l'import des notes sur téléphone et ordinateur
- [ ] Coefficients du semestre 2
- [x] Icône personnalisée
- [x] APK Android
- [x] Version Windows et Linux
- [x] Validation sur Windows
