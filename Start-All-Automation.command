#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="/Users/hariomsingh/Desktop/Check-me"
RUNNER_SRC="$PROJECT_DIR/scripts/com.checkme.social-runner.plist"
RUNNER_DST="$HOME/Library/LaunchAgents/com.checkme.social-runner.plist"
WEB_SRC="$PROJECT_DIR/scripts/com.checkme.web-server.plist"
WEB_DST="$HOME/Library/LaunchAgents/com.checkme.web-server.plist"

cd "$PROJECT_DIR"
clear
echo "=================================================="
echo "  CHECK-ME · LOCAL POSTING ENGINE (PC-ONLY)"
echo "  Cloud notifications & daily logs stay ONLINE 24/7"
echo "  via Supabase + Firebase FCM + GitHub Actions even"
echo "  when this Mac is off or stopped."
echo "=================================================="
echo ""

mkdir -p "$HOME/Library/LaunchAgents" "$PROJECT_DIR/.tmp-clips"

# 1. Load/refresh 24/7 Check-me web server LaunchAgent
cp "$WEB_SRC" "$WEB_DST"
launchctl unload "$WEB_DST" >/dev/null 2>&1 || true
launchctl load "$WEB_DST"
echo "[OK] Web server LaunchAgent active at http://localhost:3000 (auto-starts on login)"

# 2. Load/refresh macOS launchd social + health runner (every 15 min)
cp "$RUNNER_SRC" "$RUNNER_DST"
launchctl unload "$RUNNER_DST" >/dev/null 2>&1 || true
launchctl load "$RUNNER_DST"
echo "[OK] Autonomous runner + Chrome health watcher active (every 15 min via launchd)"

# 3. Preview today's status & schedule (no accidental double-post)
echo ""
echo "[INFO] Checking due slots & Chrome health (dry-run preview):"
node scripts/mac-autonomous-runner.mjs --dry-run || true
echo ""

echo "=================================================="
echo "  ALL SYSTEMS ARMED (LIGHTWEIGHT LAUNCHD TIMER)"
echo "  - App:         http://localhost:3000"
echo "  - Mode:        Launch Chrome ONLY at post time, then close"
echo "  - Runner log:  .tmp-clips/runner.log"
echo "  - Error log:   .tmp-clips/runner.err.log"
echo "  - Stop all:    double-click Stop-All-Automation.command"
echo "=================================================="
echo ""
echo "You can close this Terminal window — the lightweight macOS launchd timer keeps running at 0% idle CPU."
exit 0
