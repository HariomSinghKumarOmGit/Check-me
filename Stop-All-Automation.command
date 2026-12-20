#!/usr/bin/env bash
set -euo pipefail

RUNNER_DST="$HOME/Library/LaunchAgents/com.checkme.social-runner.plist"
WEB_DST="$HOME/Library/LaunchAgents/com.checkme.web-server.plist"

launchctl unload "$RUNNER_DST" >/dev/null 2>&1 || true
launchctl unload "$WEB_DST" >/dev/null 2>&1 || true

echo "[OK] Autonomous runner AND 24/7 web server stopped."
echo "Double-click Start-All-Automation.command anytime to resume."
read -r -p "Press Enter to close..." _
