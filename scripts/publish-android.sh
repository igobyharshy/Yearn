#!/usr/bin/env bash
# Offers a signed APK to every phone with Yearn on it: publish-android.sh <signed.apk> <version>
# Needs GH_TOKEN, which may write to the public repository below and to nothing else.
set -euo pipefail
apk=$1 version=$2
repo=igobyharshy/yearn-updates
IFS=. read -r major minor patch <<< "$version"

# GitHub does not make a release in an empty repository.
if ! gh api "repos/$repo/commits?per_page=1" > /dev/null 2>&1; then
  gh api -X PUT "repos/$repo/contents/README.md" -f message='Add README' \
    -f content="$(printf '# Yearn updates\n\nThe Yearn app for Android gets its updates from here.\n' | base64 -w0)" > /dev/null
fi
gh api "repos/$repo/releases/tags/android" > /dev/null 2>&1 ||
  gh api "repos/$repo/releases" -f tag_name=android -f name='Yearn for Android' -f body='The newest version is the one named in android.json. Yearn updates itself from here.' > /dev/null

files=$(mktemp -d)
cp "$apk" "$files/Yearn-$version.apk"
printf '{"versionCode":%d,"versionName":"%s","apk":"Yearn-%s.apk","size":%d,"sha256":"%s"}\n' \
  $((major * 10000 + minor * 100 + patch)) "$version" "$version" "$(stat -c %s "$apk")" "$(sha256sum "$apk" | cut -d' ' -f1)" > "$files/android.json"

# The description goes last, so it never names an APK that is not there. Older APKs stay, for phones that are mid-download.
gh release upload android "$files/Yearn-$version.apk" -R "$repo" --clobber
gh release upload android "$files/android.json" -R "$repo" --clobber
