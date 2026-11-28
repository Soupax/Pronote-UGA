# Pronote UGA pour Windows et Linux

Application Electron qui affiche la version web de Pronote UGA (`npx expo export -p web`) dans une fenêtre sécurisée. Le code de l'interface est le même que sur Android : les fichiers `src/**/*.web.ts(x)` contiennent ce qui change sur ordinateur.

## Organisation

| Fichier | Rôle |
|---|---|
| `main.js` | Processus principal : fenêtre, page `app://pronote`, demandes de la page, raccourcis |
| `preload.js` | Pont `window.pronote` donné à la page (réseau, coffre, fichiers, notifications…) |
| `lib/config.js` | Serveurs autorisés et adresse de l'app |
| `lib/network.js` | Requêtes vers l'IUT et l'UGA, téléchargements, envoi de pièces jointes |
| `lib/secrets.js` | Jeton Moodle et session du webmail, chiffrés par le système |
| `lib/login.js` | Fenêtre de connexion Moodle |
| `lib/intranet.js` | Connexion à l'intranet (CAS) et page des notes |
| `lib/files.js` | Fichiers ouverts depuis l'app (dossier temporaire) |
| `lib/settings.js` | Réglages propres à l'ordinateur (`desktop.json`) |
| `lib/system.js` | Notifications, icône près de l'horloge, lancement à l'ouverture de session |
| `build/` | Icône et ajouts à l'installateur Windows |
| `test/smoke.js` | Test automatique |
| `web/` | Export web de l'app (généré, non suivi par Git) |

## Développer

À la racine du projet, une seule fois :

```bash
npm ci
```

```bash
npm --prefix desktop ci
```

### Avec l'export web

Reprend l'app telle qu'elle sera empaquetée. Toujours exporter dans `desktop/web` : l'export par défaut (`dist/`) effacerait les APK.

```bash
npx expo export -p web --output-dir desktop/web
```

```bash
npm run desktop
```

### Avec rechargement automatique

Dans un premier terminal :

```bash
npm run web
```

Dans un second, une fois le serveur Expo prêt :

```bash
PRONOTE_DEV_URL=http://localhost:8081 npm run desktop
```

En développement, les données sont dans un dossier à part (`Pronote UGA (dev)`), ou dans celui de `PRONOTE_USER_DATA`. L'app installée n'est jamais touchée. Ctrl+Maj+I ouvre les outils de développement.

### Vérifier

```bash
npx tsc --noEmit
```

```bash
npm --prefix desktop run check
```

```bash
npm --prefix desktop test
```

Le test lance l'app sans fenêtre, avec un profil temporaire et sans réseau. Il vérifie notamment :

- l'isolement de la page et la politique de sécurité (CSP) ;
- le refus des adresses non autorisées ;
- les liens, les boîtes de dialogue et les notifications ;
- les raccourcis clavier et une fenêtre étroite.

## Construire

```bash
npm run desktop:build
```

Le script `scripts/build-desktop.sh [linux|windows|all]` vérifie le code, exporte la version web, puis crée dans `dist/desktop/` :

- `pronote-uga-<version>-linux-x86_64.AppImage` ;
- `pronote-uga-<version>-windows-setup.exe`, installateur pour Windows 10 et 11 (64 bits) ;
- un fichier `.sha256` pour chacun.

La version est celle d'`app.json`, qui doit être reportée dans `desktop/package.json`.

Sous Linux, la version Windows demande **Wine** pour créer le désinstalleur. Le script utilise un préfixe à part, dans `~/.cache/pronote-uga-build/wine`, sans fenêtre ni installation de Mono ou Gecko. Le préfixe `~/.wine` n'est pas touché.

Les fichiers ne sont pas signés : Windows SmartScreen affiche un avertissement au premier lancement de l'installateur (voir le README principal).

## Sécurité

La page de l'app ne peut ni lire de fichiers, ni contacter d'autres serveurs que ceux de l'app :

- **Fenêtre** : bac à sable, isolement du contexte, pas de Node, pas d'outils de développement dans l'app installée.
- **Politique de sécurité (CSP)** : scripts de l'app seulement, ni `eval` ni script en ligne, aucune connexion externe.
- **Réseau** : la page passe par le processus principal, qui n'accepte que trois serveurs en HTTPS, sans port ni identifiants dans l'adresse. Les redirections sont vérifiées de la même façon :
  - `intranet.iut-valence.fr` ;
  - `cours.univ-grenoble-alpes.fr` ;
  - `webmail.etu.univ-grenoble-alpes.fr`.
- **Demandes de la page** : acceptées seulement de la fenêtre principale et de l'adresse `app://pronote`. Les valeurs reçues sont contrôlées (type, longueur, dossier, adresse).
- **Liens** : ouverts dans le navigateur, seulement en `http` et `https`. Aucune autre fenêtre ne peut s'ouvrir dans l'app.
- **Moodle** : la page de connexion officielle s'ouvre dans une fenêtre à part, sans pont ni script ajouté, avec une session en mémoire effacée ensuite. Le titre de la fenêtre affiche le site visité. Seule l'adresse de retour `moodlemobile://token=…` est interceptée.
- **Intranet (notes)** : la page de connexion officielle de l'université s'ouvre dans une fenêtre à part, sans pont ni script ajouté. Elle utilise une session Electron réservée : la fenêtre y charge ce que demande la page de l'université (en https), mais les requêtes de l'app n'y joignent que `intranet.iut-valence.fr` et `authentification.univ-grenoble-alpes.fr`. La page de l'app ne choisit aucune adresse : elle demande seulement « connexion », « page des notes » ou « déconnexion ». Cette session reste en mémoire, sans rien écrire sur le disque ; après chaque récupération des notes, l'app ferme la session du CAS puis l'efface.
- **Coffre** : jeton Moodle et session du webmail chiffrés avec `safeStorage` :
  - Windows : DPAPI, lié au compte Windows ;
  - Linux : KWallet ou GNOME Keyring. Sans trousseau, rien n'est écrit : les connexions sont oubliées à la fermeture, et les réglages l'indiquent.
- **Fichiers** : enregistrés dans un dossier temporaire privé, puis ouverts avec l'application du système. Les programmes et scripts (`.exe`, `.bat`, `.ps1`, `.sh`, `.AppImage`…) ne sont jamais lancés : leur dossier est affiché. Sous Windows, les fichiers reçoivent la marque « provenant d'Internet ».
- **Electron** : fusibles activés à la construction. `ELECTRON_RUN_AS_NODE`, `NODE_OPTIONS` et `--inspect` sont désactivés, l'app n'est chargée que depuis son archive, et cette archive est vérifiée sous Windows.

## Données

| | Windows | Linux |
|---|---|---|
| Devoirs, notes, réglages, coffre chiffré | `%APPDATA%\Pronote UGA` | `~/.config/Pronote UGA` |
| Fichiers ouverts depuis l'app | `%TEMP%\Pronote UGA` | `~/.cache/pronote-uga` |
| Lancement à l'ouverture de session | Registre, clé `Run` de l'utilisateur | `~/.config/autostart/pronote-uga.desktop` |

Sous Windows, la désinstallation efface tout cela. Une mise à jour (installer une version plus récente) conserve les données. Sous Linux, supprimer l'AppImage ne touche pas aux données.
