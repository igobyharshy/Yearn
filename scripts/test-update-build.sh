#!/usr/bin/env bash
# Builds what scripts/test-update.mjs needs into a folder: an old and a new version, signed the way a release is, but
# with a throwaway key and with updates coming from this computer.
set -euo pipefail
cd "$(dirname "$0")/.."
out=$1
mkdir -p "$out"
export YEARN_KEY_PASSWORD=only-for-this-test-0123 YEARN_UPDATES_URL=http://10.0.2.2:8123/ YEARN_INSPECT=1
key=$(mktemp -d) other=$(mktemp -d)
bash scripts/make-android-key.sh "$key"
bash scripts/make-android-key.sh "$other"
npm run android:sync
for version in 0.9.0 0.9.1; do
  (cd android && YEARN_VERSION=$version ./gradlew :app:assembleRelease)
  cp android/app/build/outputs/apk/release/app-release.apk "$out/test-key-$version.apk"
  bash scripts/sign-android.sh "$out/test-key-$version.apk" "$out/$version.apk" "$key"
done
bash scripts/sign-android.sh "$out/test-key-0.9.1.apk" "$out/stranger.apk" "$other"
tools=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
"$tools/apksigner" sign --ks "$other/yearn.p12" --ks-pass env:YEARN_KEY_PASSWORD --out "$out/unknown.apk" "$out/test-key-0.9.1.apk"
