<p align="center">
  <img src="assets/images/icon.png" alt="Logo Pronote UGA" width="128" />
</p>

<h1 align="center">Pronote UGA</h1>

<p align="center">
  <strong>Ton emploi du temps, tes cours, tes notes et tes mails — au même endroit.</strong><br />
  Application étudiante pour l’IUT de Valence · Université Grenoble Alpes
</p>

<p align="center">
  <img alt="Version 1.4.0" src="https://img.shields.io/badge/version-1.4.0-007E66?style=flat-square" />
  <img alt="Build Android 19" src="https://img.shields.io/badge/build%20Android-19-009982?style=flat-square" />
  <img alt="Expo SDK 58" src="https://img.shields.io/badge/Expo-SDK%2058-68727D?style=flat-square" />
  <img alt="Licence MIT" src="https://img.shields.io/badge/licence-MIT-2E7D32?style=flat-square" />
</p>

<p align="center">
  <a href="#installation">Installation</a> ·
  <a href="#fonctionnalités">Fonctionnalités</a> ·
  <a href="docs/GUIDE.md">Guide complet</a> ·
  <a href="#sécurité-et-confidentialité">Sécurité</a>
</p>

---

> **Projet personnel et non officiel**, sans affiliation avec l’UGA, l’IUT de Valence, Moodle ou Index Éducation.

## Fonctionnalités

| Écran | L’essentiel |
|---|---|
| **Accueil** | Pense-bête, cours du jour, devoirs à venir et dernières notes |
| **Emploi du temps** | ADE détecté via l’intranet, calendrier, salles et enseignants |
| **Devoirs et cours** | Devoirs personnels, contenus Moodle, filtres et rappel la veille à 18 h |
| **Notes** | Import intranet ou saisie manuelle, moyennes par matière et par UE |
| **Webmail** | Zimbra : lecture, réponse, envoi, pièces jointes et recherche |
| **Réglages** | Thème clair/sombre, photo, notifications, profil et cache |

Sur ordinateur, l’EDT affiche toute la semaine et le webmail s’ouvre en deux volets. Le guide détaille aussi les notifications, les raccourcis et le fonctionnement hors ligne.

## Installation

Les installateurs sont disponibles sur [GitHub](https://github.com/Soupax/Pronote-UGA/releases) et sur le [GitLab de l’IUT](https://gitlab.iut-valence.fr/soupaa/pronote-uga/-/releases).

| Plateforme | Fichier | À savoir |
|---|---|---|
| **Android 7+** | `.apk` | Installation directe en autorisant cette source |
| **iPhone / iPad** | `.ipa` non signé | À signer avec SideStore, AltStore ou Sideloadly |
| **Windows 10/11** | `.exe` | Installation utilisateur ; SmartScreen possible car non signé |
| **Linux 64 bits** | `.AppImage` | FUSE 2 requis selon la distribution |

Les étapes détaillées, la mise à jour et la vérification SHA-256 sont dans le [guide d’installation](docs/GUIDE.md#installation).

## Premier démarrage

1. Saisis ton nom, puis choisis **Utiliser l’intranet** pour détecter automatiquement ton EDT.
2. Connecte-toi à **Moodle** sur la page officielle, ou continue sans.
3. Facultatif : ajoute ta photo et connecte le **webmail** depuis Services.

L’import des notes reste un choix manuel dans **Mes notes**.

## Développement

```bash
npm ci
npm start
```

```bash
npx tsc --noEmit
npm --prefix desktop run check
```

- **Expo Go** : scanne le QR code affiché par `npm start`.
- **Ordinateur** : voir [desktop/README.md](desktop/README.md).
- **Tests et compilation iOS** : voir le [guide complet](docs/GUIDE.md#lancer-depuis-le-code).

Stack : **Expo SDK 58 · React Native · TypeScript strict · Expo Router · Electron**.

## Sécurité et confidentialité

- **Aucun serveur intermédiaire** : l’app contacte directement les services de l’université.
- Connexion sur les **pages CAS officielles** ; le mot de passe n’est ni capturé ni enregistré par l’app.
- Jetons dans le **coffre sécurisé du système**, sessions CAS fermées et cookies effacés après usage.
- **Aucune publicité ni mesure d’audience**. Les mails HTML sont assainis et n’exécutent jamais de JavaScript.

Plus de détails dans [Sécurité et vie privée](docs/GUIDE.md#sécurité-et-vie-privée), y compris les limites connues.

## Licence

Code publié sous licence [MIT](LICENSE). Conception et développement : **Alex SOUPA**, avec **Mistral Vibe (Mistral 5 Flash)**.

**Prochaine étape :** coefficients du semestre 2 dès réception du tableur dédié.
