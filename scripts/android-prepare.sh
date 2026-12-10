#!/usr/bin/env bash
# Règle le projet Android créé par « npx cap add android » : icône, version, nom, portrait.
# Lancé automatiquement par GitHub Actions.
set -euo pipefail
APP="android/app"
VERSION_NAME="${APP_VERSION:-1.0}"
VERSION_CODE="${APP_BUILD:-1}"

# Version (numéro affiché + numéro interne qui doit augmenter à chaque envoi)
sed -i -E "s/versionCode [0-9]+/versionCode ${VERSION_CODE}/; s/versionName \"[^\"]*\"/versionName \"${VERSION_NAME}\"/" "$APP/build.gradle"

# Nom affiché sous l'icône
sed -i -E 's#<string name="app_name">[^<]*</string>#<string name="app_name">Family Rewards</string>#; s#<string name="title_activity_main">[^<]*</string>#<string name="title_activity_main">Family Rewards</string>#' "$APP/src/main/res/values/strings.xml"

# Icône : on met notre icône partout (et on retire l'icône adaptative par défaut)
RES="$APP/src/main/res"
rm -rf "$RES"/mipmap-anydpi-v26
for d in mdpi:48 hdpi:72 xhdpi:96 xxhdpi:144 xxxhdpi:192; do
  dir="mipmap-${d%%:*}"; sz="${d##*:}"
  mkdir -p "$RES/$dir"
  convert resources/icon.png -resize ${sz}x${sz} "$RES/$dir/ic_launcher.png"
  convert resources/icon.png -resize ${sz}x${sz} \( +clone -alpha extract -fill black -colorize 100 -fill white -draw "circle $((sz/2)),$((sz/2)) $((sz/2)),0" \) -alpha off -compose copy_opacity -composite "$RES/$dir/ic_launcher_round.png"
  rm -f "$RES/$dir/ic_launcher_foreground.png"
done

# Portrait uniquement
MAN="$APP/src/main/AndroidManifest.xml"
grep -q 'screenOrientation' "$MAN" || sed -i 's#<activity#<activity android:screenOrientation="portrait"#' "$MAN"

# Appareil photo / photos : pas de permission spéciale à déclarer (le sélecteur d'image du système est utilisé).
echo "Projet Android préparé (version ${VERSION_NAME}, build ${VERSION_CODE})."
