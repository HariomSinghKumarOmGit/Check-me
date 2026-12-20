#!/usr/bin/env bash
set -euo pipefail

# Builds the Check me Android APK locally once JDK 21 and the Android SDK are installed.
# Usage:
#   ./scripts/build-apk-local.sh            # builds debug APK (installs directly on Android)
#   ./scripts/build-apk-local.sh --release  # builds signed release APK (requires keystore env vars)

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

MODE="debug"
if [[ "${1:-}" == "--release" ]]; then
  MODE="release"
fi

echo "== Check me Local Android APK Builder ($MODE) =="

# Check free disk space (warn under 4 GB)
FREE_GB="$(df -k "$ROOT_DIR" | awk 'NR==2 { printf "%.0f", $4 / 1024 / 1024 }')"
if [[ "$FREE_GB" -lt 4 ]]; then
  echo "[WARN] Only ~${FREE_GB} GB free disk. Android Gradle builds usually need 4-6 GB free."
fi

# Locate Android SDK
if [[ -z "${ANDROID_HOME:-}" && -d "$HOME/Library/Android/sdk" ]]; then
  export ANDROID_HOME="$HOME/Library/Android/sdk"
fi
if [[ -z "${ANDROID_SDK_ROOT:-}" && -n "${ANDROID_HOME:-}" ]]; then
  export ANDROID_SDK_ROOT="$ANDROID_HOME"
fi

if [[ -z "${ANDROID_HOME:-}" || ! -d "${ANDROID_HOME}" ]]; then
  cat <<'EOF'
[ERROR] Android SDK not found.

Install options:
  1. Recommended (keeps Mac disk clean): Use Codemagic (codemagic.yaml) or fix GitHub Actions billing.
  2. Local build on macOS (needs ~5 GB free disk):
     brew install --cask temurin@21
     brew install --cask android-commandlinetools
     yes | sdkmanager --licenses
     sdkmanager "platform-tools" "platforms;android-35" "build-tools;35.0.0"
     export ANDROID_HOME="$HOME/Library/Android/sdk"
EOF
  exit 1
fi

# Prefer JDK 21 if installed via Homebrew or macOS java_home
if [[ -z "${JAVA_HOME:-}" ]]; then
  if /usr/libexec/java_home -v 21 >/dev/null 2>&1; then
    export JAVA_HOME="$(/usr/libexec/java_home -v 21)"
  elif [[ -d "/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home" ]]; then
    export JAVA_HOME="/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home"
  fi
fi

if [[ -n "${JAVA_HOME:-}" ]]; then
  export PATH="$JAVA_HOME/bin:$PATH"
fi

echo "JAVA_HOME=${JAVA_HOME:-<system default>}"
echo "ANDROID_HOME=${ANDROID_HOME}"

if [[ ! -f "android/app/google-services.json" ]]; then
  echo "[WARN] android/app/google-services.json not found."
  echo "       Local alarms & tones will work; Firebase cloud push requires google-services.json."
fi

# Build web static export & sync Capacitor Android assets
npm run app:build
npx cap sync android

# Write local.properties so Gradle finds the SDK automatically
echo "sdk.dir=${ANDROID_HOME}" > android/local.properties

cd android
chmod +x gradlew

if [[ "$MODE" == "release" ]]; then
  if [[ -z "${ANDROID_KEYSTORE_PATH:-}" || ! -f "${ANDROID_KEYSTORE_PATH}" ]]; then
    echo "[ERROR] --release requires ANDROID_KEYSTORE_PATH, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS, ANDROID_KEY_PASSWORD."
    exit 1
  fi
  ./gradlew assembleRelease
  APK_PATH="app/build/outputs/apk/release/app-release.apk"
else
  ./gradlew assembleDebug
  APK_PATH="app/build/outputs/apk/debug/app-debug.apk"
fi

if [[ -f "$APK_PATH" ]]; then
  echo ""
  echo "[OK] APK built successfully:"
  echo "     $ROOT_DIR/android/$APK_PATH"
else
  echo "[ERROR] Gradle finished but APK was not found at $APK_PATH"
  exit 1
fi
