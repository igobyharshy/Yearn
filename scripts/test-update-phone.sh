#!/usr/bin/env bash
# Starts an emulator with one version of Android, updates Yearn on it, and stops it: test-update-phone.sh <api> <folder>
# For GitHub's machines. With an emulator of your own, run scripts/test-update.mjs by itself.
set -euo pipefail
api=$1 folder=$2
image="system-images;android-$api;google_apis;x86_64"
tools=$ANDROID_HOME/cmdline-tools/latest/bin
# The two tools below do not agree on where emulators live, unless told.
export ANDROID_AVD_HOME=${ANDROID_AVD_HOME:-$HOME/.android/avd}
mkdir -p "$ANDROID_AVD_HOME"
export PATH=$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH

(yes 2> /dev/null || true) | "$tools/sdkmanager" emulator platform-tools "$image" > /dev/null
echo no | "$tools/avdmanager" create avd --force -n "phone$api" -k "$image" -d pixel_5
emulator -avd "phone$api" -no-window -no-audio -no-boot-anim -gpu swiftshader_indirect -no-snapshot > emulator.log 2>&1 &
trap 'adb emu kill || true; wait || true' EXIT
timeout 300 adb wait-for-device shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 2; done' || { tail -30 emulator.log; exit 1; }
node "$(dirname "$0")/test-update.mjs" "$folder"
