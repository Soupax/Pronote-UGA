# Pronote UGA

Application mobile personnelle pour suivre ses études à l'IUT de Valence (Université Grenoble Alpes) : emploi du temps, devoirs, notes, cours Moodle et mails au même endroit. L'interface s'inspire de Pronote Mobile.

> **Projet étudiant, personnel et non officiel.** Il n'est ni affilié à l'Université Grenoble Alpes, à l'IUT de Valence ou à Moodle, ni à Index Éducation, éditeur de Pronote. Le logo de l'IUT de Valence y figure pour un usage privé et reste la propriété de l'université ; aucun logo de Pronote n'est utilisé. Le nom, le design et les logos sont à revoir avant toute diffusion publique.

> **Développé avec [Claude Code](https://claude.com/claude-code)**, l'assistant de programmation d'Anthropic : le code a été écrit par Claude, à partir des besoins, des choix et des essais sur téléphone de l'auteur.

## Fonctionnalités

| Écran | Contenu |
|---|---|
| **Accueil** | Cours du jour ou du prochain jour de cours, pauses, devoirs des 14 prochains jours, dernières notes, services. Accueil personnalisé avec le prénom et le nom |
| **EDT** | Emploi du temps ADE par jour : salles, enseignants, examens. Glisser pour changer de jour (week-ends sans cours sautés), calendrier du mois. Consultable hors ligne une fois chargé |
| **Devoirs** | Devoirs personnels et échéances Moodle, état « Fait », retards, rappel la veille à 18 h (facultatif) |
| **Cours** | Cours Moodle : sections, fichiers, liens et notes visibles dans Moodle |
| **Notes** | Notes saisies à la main, moyennes par matière et par UE |
| **Webmail** | Mails Zimbra : lire, écrire, répondre, pièces jointes, corbeille |
| **Notifications** | Nouveaux mails et devoirs du lendemain, à activer dans les réglages |
| **Réglages** | Thème clair (par défaut), sombre ou automatique (celui du téléphone), profil, Moodle, notifications, stockage |
| **Impression** | Accès au service d'impression de l'UGA dans le navigateur |
| **Intranet IUT** | Accès à l'intranet de l'IUT de Valence dans le navigateur |

On passe d'une page à l'autre en glissant, sauf dans l'EDT.

### Notifications

- **Devoirs** : rappel la veille à 18 h pour ceux qui ne sont pas faits.
- **Nouveaux mails** (APK uniquement) : expéditeur et objet, vérifiés toutes les 15 minutes environ, quand l'app est en arrière-plan. L'option est grisée tant que le webmail n'est pas connecté avec « Rester connecté ».
- Android peut retarder les vérifications. Si elles n'arrivent pas, mettre la batterie de l'app sur « Sans restriction ». « Forcer l'arrêt » les suspend jusqu'à la prochaine ouverture.

### Calcul des notes

- Les 16 ressources et 5 SAÉ notées du **semestre 1 de BUT R&T** sont préremplies avec leurs coefficients dans chaque UE (Administrer, Connecter, Programmer). Ils sont modifiables dans l'app.
- Le coefficient demandé pour une note pondère les évaluations **d'une même matière**. Celui de l'UE s'applique ensuite automatiquement.
- Les moyennes ne comptent que les matières déjà notées. Elles sont **indicatives** et ne remplacent pas les résultats officiels.

## Installation

### Télécharger l'APK (Android 7 ou plus)

1. Télécharger le fichier `.apk` de la [dernière version](https://gitlab.iut-valence.fr/soupaa/pronote-uga/-/releases).
2. L'ouvrir sur le téléphone et autoriser l'installation depuis cette source.

Les données saisies dans Expo Go ne sont pas reprises par l'APK.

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

### Premier démarrage

1. Saisir son prénom, son nom et le numéro de son emploi du temps : c'est la fin de l'adresse `https://intranet.iut-valence.fr/edt/<numéro>`.
2. Se connecter à Moodle sur la page officielle, ou continuer sans.
3. Facultatif : se connecter au webmail depuis **Accueil → Services → Webmail**.

## Fonctionnement

Il n'y a **pas de serveur intermédiaire** : le téléphone parle directement aux services de l'université.

| Service | Accès | Adresse |
|---|---|---|
| Emploi du temps | Fichier iCal public d'ADE | `intranet.iut-valence.fr` |
| Moodle | API web, service mobile | `cours.univ-grenoble-alpes.fr` |
| Mails | API HTTPS de Zimbra | `webmail.etu.univ-grenoble-alpes.fr` |

ADE ne publie que les cours à venir : l'app conserve elle-même l'historique à partir de sa première utilisation.

### Technologies

Expo SDK 58, React Native, TypeScript et Expo Router. Les mails sont vérifiés en arrière-plan avec WorkManager (`expo-background-task`).

```text
index.js          entrée : tâche d'arrière-plan, puis interface
plugins/          réglages de compilation Android
scripts/          publication des versions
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

Les fichiers `*.web.ts(x)` servent à l'aperçu de développement dans un navigateur. Cette version **n'est pas chiffrée** : ne pas y saisir de vraies données.

### Vérifier le code

```bash
npx tsc --noEmit
```

```bash
npx expo-doctor
```

## Sécurité et vie privée

### Données sur le téléphone

| Donnée | Stockage | Chiffrement par l'app |
|---|---|---|
| Mot de passe Moodle (CAS) | Non enregistré par l'app | – |
| Jeton Moodle | Coffre sécurisé | Oui |
| Session et identifiant mail, « Rester connecté » coché | Coffre sécurisé | Oui |
| Session et identifiant mail, décoché | Mémoire, perdus à la fermeture | – |
| Mot de passe mail | Voir ci-dessous | Oui, s'il est conservé |
| Contenu des mails | Non enregistré | – |
| EDT, devoirs, notes, liste des cours | Base SQLite locale | Non |
| Fichiers ouverts ou envoyés | Cache temporaire | Non |

Le coffre sécurisé est `expo-secure-store`, qui s'appuie sur le Keystore d'Android. Les autres données sont dans l'espace privé de l'app.

### Moodle

- La connexion se fait sur la **page CAS officielle**, affichée dans l'app avec son nom d'hôte visible. L'app n'y injecte aucun script : elle intercepte seulement l'adresse de retour, qui contient le jeton.
- La signature de cette réponse est vérifiée avant d'accepter le jeton.
- Les cookies de connexion sont effacés ensuite : seul le jeton est conservé.
- Aucune fonction connue ne permet à une app de révoquer son jeton. La déconnexion propose donc d'ouvrir la page des clés de sécurité de Moodle ; au retour, l'app **vérifie auprès de Moodle** que le jeton est bien refusé.

### Webmail

- « Rester connecté » est **décoché par défaut** : rien n'est alors écrit sur le téléphone.
- S'il est coché, l'utilisateur choisit ce qui se passe quand la session expire. La durée est fixée par le serveur, et la date est affichée dans le webmail :
  - **Retaper** (par défaut) : le mot de passe n'est jamais enregistré ;
  - **Biométrie** : il est chiffré et verrouillé par elle. Si elle est refusée ou absente, il n'est pas enregistré ;
  - **Automatique** : il est chiffré, mais utilisable par l'app sans demande. C'est le choix le moins protégé.
- Un mot de passe refusé n'est jamais réessayé en boucle : les identifiants sont effacés, pour éviter de bloquer le compte.
- La déconnexion demande aussi au serveur de **fermer la session** et signale s'il ne l'a pas confirmé.
- Les notifications de nouveaux mails sont **désactivées par défaut** et demandent « Rester connecté ». Le téléphone interroge directement le serveur, toutes les 15 minutes au mieux, et affiche l'expéditeur et l'objet. Sans le mode Automatique, elles s'arrêtent à l'expiration de la session.
- Les mails sont affichés en **texte** : ni script, ni image distante. Pour les mails HTML, l'adresse réelle des liens est affichée.

### Réseau et fichiers

- Les échanges avec ces services passent par HTTPS, et les jetons ne sont envoyés qu'aux serveurs concernés.
- L'app n'intègre ni publicité, ni outil de mesure d'audience.
- Le cache est effacé au démarrage, puis pour les fichiers de plus d'une heure à chaque retour dans l'app, et à la déconnexion du service concerné. Un bouton permet aussi de le vider.

### Limites connues

- Pas de verrou à l'ouverture : un téléphone déverrouillé donne accès à l'app, y compris au webmail tant que la session est valable.
- Un téléphone rooté ou infecté peut contourner ces protections.
- Pour télécharger un fichier Moodle, le jeton figure dans l'URL : il est chiffré pendant le transport, mais peut apparaître dans les journaux du serveur.
- Se déconnecter de Moodle sans révoquer laisse le jeton valable côté serveur.
- Les notes et devoirs n'ont pas de sauvegarde : désinstaller l'app les efface.
- Expo Go est un environnement de développement : préférer l'APK pour l'usage courant.
- L'app utilise le service prévu pour l'application Moodle officielle. L'université peut en modifier ou en bloquer l'accès, et il revient à chacun de vérifier sa charte informatique.
- Le code n'a pas fait l'objet d'un audit de sécurité indépendant.

## État du projet

- [x] Emploi du temps, devoirs et notes
- [x] Connexion à Moodle
- [x] Lecture et envoi de mails
- [ ] Validation complète sur téléphone : pièces jointes envoyées, biométrie, cache, révocation
- [ ] Coefficients du semestre 2
- [x] Icône personnalisée
- [x] APK Android
