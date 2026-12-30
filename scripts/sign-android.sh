#!/usr/bin/env bash
# Signs an APK with Yearn's private key: sign-android.sh <in.apk> <out.apk> [folder with the key]
#
# Versions up to 0.3.0 were signed with the test key in this repository. The file `lineage` is that key's word that the
# private key follows it, so Android accepts an update from one to the other. Android 13 and later then only accept the
# private key. Android 12 and earlier do not know this well enough and stay with the test key.
set -euo pipefail
: "${YEARN_KEY_PASSWORD:?The password of the signing key is missing}"
in=$1 out=$2
root=$(cd "$(dirname "$0")/.." && pwd)
key=${3:-$root/android/signing}
tools=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)

"$tools/apksigner" sign --lineage "$key/lineage" \
  --ks "$root/android/app/test.keystore" --ks-pass pass:android \
  --next-signer --ks "$key/yearn.p12" --ks-pass env:YEARN_KEY_PASSWORD \
  --out "$out" "$in"

# Never hand on an APK that phones with Yearn on them would refuse.
own=$(keytool -list -v -keystore "$key/yearn.p12" -storepass:env YEARN_KEY_PASSWORD 2>/dev/null | sed -n 's/.*SHA256: //p' | tr -d ':' | tr 'A-F' 'a-f')
"$tools/apksigner" verify --print-certs "$out" > "$out.certs"
grep -q "minSdkVersion=33.*certificate SHA-256 digest: $own" "$out.certs"
grep -q 'maxSdkVersion=32.*certificate SHA-256 digest: 58f1cec6eeb82b102b96382c835ca1d9a61a92b7b63e614ac56cc0a93fb1e213' "$out.certs"
rm -f "$out.certs" "$out.idsig"
