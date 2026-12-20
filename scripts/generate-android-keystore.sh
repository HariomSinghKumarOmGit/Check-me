#!/usr/bin/env bash
set -euo pipefail

# Generates a persistent Android release keystore ONCE so every future GitHub Actions
# APK build installs cleanly on top of your existing Check me app (in-place update, zero data loss).
#
# Stores the keystore OUTSIDE git tracking (in ~/.checkme-keystore/checkme-release.jks).

KEY_DIR="$HOME/.checkme-keystore"
KEY_PATH="$KEY_DIR/checkme-release.jks"
ALIAS="checkme"

mkdir -p "$KEY_DIR"

if [[ -f "$KEY_PATH" ]]; then
  echo "[INFO] Keystore already exists at $KEY_PATH (reusing it so signatures never break!)."
else
  echo "Creating new persistent signing keystore at $KEY_PATH ..."
  read -r -s -p "Enter a strong keystore password (remember this!): " STORE_PASS
  echo ""
  if [[ ${#STORE_PASS} -lt 6 ]]; then
    echo "[ERROR] Password must be at least 6 characters."
    exit 1
  fi
  keytool -genkeypair -v \
    -keystore "$KEY_PATH" \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -alias "$ALIAS" \
    -storepass "$STORE_PASS" \
    -keypass "$STORE_PASS" \
    -dname "CN=Check me, OU=Personal, O=Check me, L=Local, S=Local, C=IN"
  echo "[OK] Created $KEY_PATH"
fi

echo ""
echo "=================================================================="
echo " Add these 4 GitHub Secrets under:"
echo " Repo -> Settings -> Secrets and variables -> Actions"
echo "=================================================================="
echo "1. ANDROID_KEY_ALIAS         = $ALIAS"
echo "2. ANDROID_KEYSTORE_PASSWORD = <your keystore password>"
echo "3. ANDROID_KEY_PASSWORD      = <same keystore password>"
echo "4. ANDROID_KEYSTORE_BASE64   = (copied to clipboard below on macOS)"
echo ""

if command -v pbcopy >/dev/null 2>&1; then
  base64 -i "$KEY_PATH" | tr -d '\n' | pbcopy
  echo "[OK] ANDROID_KEYSTORE_BASE64 copied to your macOS clipboard!"
else
  echo "Run: base64 -w 0 '$KEY_PATH'"
fi
echo ""
echo "IMPORTANT: Back up $KEY_PATH safely. Every future APK signed with it will update"
echo "your installed Check me app in place without uninstalling or losing local data."
