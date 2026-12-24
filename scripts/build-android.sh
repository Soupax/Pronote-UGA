#!/usr/bin/env bash
# Construit l'APK Android ARM uniquement, puis le copie dans dist/ avec son empreinte SHA-256.
set -euo pipefail
cd "$(dirname "$0")/.."

ARCHITECTURES=armeabi-v7a,arm64-v8a
VERSION=$(node -p "require('./app.json').expo.version")
VERSION_CODE=$(node -p "require('./app.json').expo.android.versionCode")

[ -x android/gradlew ] || {
  echo "Dossier android/ absent : générer d'abord le projet Android, puis aligner son versionCode sur app.json." >&2
  exit 1
}
[ "$(node -p "require('./package.json').version")" = "$VERSION" ] ||
  { echo "package.json n'est pas en version $VERSION (app.json)." >&2; exit 1; }
[ "$(node -p "require('./desktop/package.json').version")" = "$VERSION" ] ||
  { echo "desktop/package.json n'est pas en version $VERSION (app.json)." >&2; exit 1; }
GRADLE_CODE=$(sed -nE 's/^[[:space:]]*versionCode ([0-9]+).*/\1/p' android/app/build.gradle | head -1)
GRADLE_VERSION=$(sed -nE 's/^[[:space:]]*versionName "([^"]+)".*/\1/p' android/app/build.gradle | head -1)
[ "$GRADLE_CODE" = "$VERSION_CODE" ] ||
  { echo "android/app/build.gradle utilise versionCode $GRADLE_CODE au lieu de $VERSION_CODE." >&2; exit 1; }
[ "$GRADLE_VERSION" = "$VERSION" ] ||
  { echo "android/app/build.gradle utilise versionName $GRADLE_VERSION au lieu de $VERSION." >&2; exit 1; }

[ -d node_modules ] || npm ci
export ANDROID_HOME="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}"
export ANDROID_SDK_ROOT="${ANDROID_SDK_ROOT:-$ANDROID_HOME}"
if [ -z "${JAVA_HOME:-}" ] && [ -d "$HOME/.local/opt/jdk-21" ]; then
  export JAVA_HOME="$HOME/.local/opt/jdk-21"
fi
[ -n "${JAVA_HOME:-}" ] || { echo "Définir JAVA_HOME vers un JDK compatible avec Gradle (21 utilisé ici)." >&2; exit 1; }
export PATH="$JAVA_HOME/bin:$PATH"
# Évite les bibliothèques injectées par certains environnements de développement.
unset LD_LIBRARY_PATH

echo "Construction de Pronote UGA $VERSION (build $VERSION_CODE), architectures : $ARCHITECTURES…"
(cd android && ./gradlew -PreactNativeArchitectures="$ARCHITECTURES" assembleRelease --console=plain)

APK=android/app/build/outputs/apk/release/app-release.apk
[ -f "$APK" ] || { echo "APK introuvable : $APK" >&2; exit 1; }

# Le contrôle porte sur l'APK réellement produit, pas seulement sur la commande Gradle.
python3 - "$APK" <<'PY'
import sys
import zipfile

apk = sys.argv[1]
with zipfile.ZipFile(apk) as archive:
    abis = sorted({
        name.split('/')[1]
        for name in archive.namelist()
        if name.startswith('lib/') and len(name.split('/')) > 2
    })
expected = ['arm64-v8a', 'armeabi-v7a']
if abis != expected:
    raise SystemExit(f'Architectures inattendues : {abis or "aucune"} ; attendu : {expected}.')
print('Architectures vérifiées : ' + ', '.join(abis))
PY

AAPT=${AAPT:-$(find "$ANDROID_HOME/build-tools" -type f -name aapt 2>/dev/null | sort -V | tail -1)}
[ -n "$AAPT" ] && [ -x "$AAPT" ] || { echo "aapt introuvable dans ANDROID_HOME=$ANDROID_HOME." >&2; exit 1; }
BADGING=$("$AAPT" dump badging "$APK")
grep -q "versionCode='$VERSION_CODE'" <<<"$BADGING" || { echo "versionCode absent ou incorrect dans l'APK." >&2; exit 1; }
grep -q "versionName='$VERSION'" <<<"$BADGING" || { echo "versionName absent ou incorrect dans l'APK." >&2; exit 1; }

mkdir -p dist
OUT="dist/pronote-uga-$VERSION.apk"
cp "$APK" "$OUT"
sha256sum "$OUT" > "$OUT.sha256"
printf '\nAPK : %s\nTaille : %s octets\n' "$OUT" "$(stat -c %s "$OUT")"
sha256sum "$OUT"
