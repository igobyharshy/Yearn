#!/usr/bin/env bash
# Makes Yearn's private signing key, once: make-android-key.sh [folder]
# The key is locked with YEARN_KEY_PASSWORD, so the locked file can live in the repository. The password never does.
set -euo pipefail
: "${YEARN_KEY_PASSWORD:?Set the password first}"
root=$(cd "$(dirname "$0")/.." && pwd)
key=${1:-$root/android/signing}
tools=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
[ ! -e "$key/yearn.p12" ] || { echo "There is a key already. A new one would lock everyone out of updates."; exit 1; }
[ ${#YEARN_KEY_PASSWORD} -ge 20 ] || { echo "The password needs at least 20 characters."; exit 1; }

mkdir -p "$key"
keytool -genkeypair -keystore "$key/yearn.p12" -storetype PKCS12 -storepass:env YEARN_KEY_PASSWORD \
  -alias yearn -keyalg RSA -keysize 4096 -validity 36500 -dname CN=Yearn 2>/dev/null
# An APK signed only with the test key can no longer replace one signed with the private key.
"$tools/apksigner" rotate --out "$key/lineage" \
  --old-signer --ks "$root/android/app/test.keystore" --ks-pass pass:android --set-rollback false \
  --new-signer --ks "$key/yearn.p12" --ks-pass env:YEARN_KEY_PASSWORD
