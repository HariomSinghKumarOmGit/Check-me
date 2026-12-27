# Cloud vs. Local Setup (Check-me)

Your **notifications and daily logs are now cleanly separated from your local PC** and run 24/7 online. Your Mac can be shut down, asleep, or offline and your notifications and daily log reminders will still fire.

---

## 1. 100% Online (Works When PC Is OFF)

| Feature | Runs On | Files |
| :--- | :--- | :--- |
| Daily logs & study state | **Supabase** (`tracker_state`, `fcm_tokens`, `automation_posts`, `automation_alerts`, `stream_sessions`) | [schema.sql](./supabase/schema.sql), [supabaseClient.ts](./src/lib/supabaseClient.ts) |
| Push notifications (7 AM, 12:30 PM, 5:30 PM, 9 PM IST + custom timers + upload/log reminders + error alerts) | **GitHub Actions → Firebase Cloud Messaging (FCM v1)** | [supabase-fcm-cron.yml](./.github/workflows/supabase-fcm-cron.yml), [send-fcm-from-supabase.mjs](./scripts/send-fcm-from-supabase.mjs) |
| Web Push backup alerts | **GitHub Actions → Vercel API** | [reminders.yml](./.github/workflows/reminders.yml), [route.ts](./src/app/api/reminders/trigger/route.ts) |
| API-based cloud posting & YouTube RSS watcher | **GitHub Actions** | [social-automation.yml](./.github/workflows/social-automation.yml), [run-social-automation.mjs](./scripts/run-social-automation.mjs) |

### What We Fixed in the Cloud Notifier
- **Deduplication persisted in Supabase:** Overlapping GitHub cron schedules (`*/15` + exact IST times) no longer double-buzz the same checkpoint, upload reminder, custom timer, or error alert.
- **Non-blocking errors:** An unread `automation_error` alert no longer blocks your daily check-ins or upload/log reminders from firing.
- **All reminder slots exposed in GitHub Actions:** You can manually trigger `upload_log`, `first_log`, `second_log`, `automation_error`, `start_automation`, `7am`, `1230pm`, `530pm`, `9pm`, or `test` from the Actions tab.

---

## 2. Local PC Only (Optional, Stop Anytime)

Running [Stop-All-Automation.command](./Stop-All-Automation.command) stops **only** the local Mac services below — cloud notifications and daily logs keep running:

- `com.checkme.web-server` (`http://localhost:3000`)
- `com.checkme.social-runner` ([mac-autonomous-runner.mjs](./scripts/mac-autonomous-runner.mjs)) — uses your signed-in local Chrome profiles (`9321–9328`) and local media rendering (`ffmpeg`).

Double-click [Start-All-Automation.command](./Start-All-Automation.command) whenever you want the local Chrome posting engine running.

---

## 3. How to Move **ALL** Posting to the Cloud (So Your PC Stays Off)

You have two practical options depending on which platforms you want automated:

### Option A — Free Official APIs on GitHub Actions ($0, zero server to maintain)
Already wired in [social-automation.yml](./.github/workflows/social-automation.yml) and [run-social-automation.mjs](./scripts/run-social-automation.mjs). Add these secrets in **GitHub Repo → Settings → Secrets and variables → Actions**:

| Platform | Required GitHub Secrets | Cost |
| :--- | :--- | :--- |
| **Bluesky** | `BSKY_HANDLE`, `BSKY_APP_PASSWORD` | Free |
| **Dev.to** (weekly Sunday digest) | `DEVTO_API_KEY` | Free |
| **YouTube RSS watcher** | `YOUTUBE_CHANNEL_ID` | Free |
| **LinkedIn** | `LINKEDIN_ACCESS_TOKEN`, `LINKEDIN_AUTHOR_URN` | Free (token expires every ~60 days, needs refresh) |
| **X (Twitter)** | `X_USER_ACCESS_TOKEN` | Requires X API write access |
| **Gemini caption polish** (optional) | `GEMINI_API_KEY` | Free tier (capped daily) |

### Option B — Always-On Cloud VM for Chrome-Based Posting (LinkedIn, Reddit, Substack, Gemini Web)
Sites without free/easy APIs currently rely on signed-in Chrome profiles. To stop keeping your Mac on (100% cloud-only):
1. Use a free/cheap Linux VM:
   - **\$0 / month (Free forever):** **Oracle Cloud Always Free ARM VM** (up to 4 OCPU / 24 GB RAM — best free option that can actually run Chromium without sleeping; requires a card check at signup and regional capacity can vary).
   - **Note on other free tiers:** Render, Fly.io, and Railway free tiers sleep, have tight RAM limits, or ephemeral disks, so they aren't reliable for persistent Chromium sessions.
   - **Low-cost backup:** Any \$4–\$6/mo VPS (Hetzner, DigitalOcean, Linode) with 2 GB+ RAM + swap.
2. Install Node 22, Chromium, and `ffmpeg`.
3. Clone this repo, copy your `.env.local`, and sign into the Chrome profiles once over VNC/X11 forwarding.
4. Run `node scripts/mac-autonomous-runner.mjs` via `cron` every 15 minutes (`*/15 * * * *`) or a `systemd` timer.
5. Pass `--text-only` if you want ultra-low bandwidth/memory usage (skips media rendering & attaches text only).
6. Because `mac-autonomous-runner.mjs` already syncs through Supabase, your phone/web app and FCM error alerts work identically — with your Mac completely powered off.

> **X (Twitter) status:** Currently **paused** in `PAUSED_PLATFORMS` (`scripts/social-config.mjs`) and disabled by default so the temporary bot label can clear naturally. Do not run Chrome automation on X while flagged.

*(Keep Reddit/Substack/X cookies off GitHub Actions public/ephemeral runners — use a persistent VM or official APIs instead.)*

### Option C — Recommended \$0 Cloud-Only Stack (Zero Mac, Zero VM Maintenance)
If you want **zero server to babysit** right now at **\$0/mo**:
- **GitHub Actions** (2,000 free min/mo on private repos, unlimited on public) — runs [social-automation.yml](./.github/workflows/social-automation.yml) + [supabase-fcm-cron.yml](./.github/workflows/supabase-fcm-cron.yml) + [stream-clipper.yml](./.github/workflows/stream-clipper.yml)
- **Supabase Free Tier** — stores all daily logs, post history, alerts & FCM tokens
- **Firebase Cloud Messaging** — free push notifications to Android/web
- **Vercel Hobby (free)** — hosts your dashboard & API routes
- **Official free posting APIs:** **Bluesky** (`BSKY_HANDLE` + `BSKY_APP_PASSWORD`), **Dev.to** (`DEVTO_API_KEY`), **LinkedIn** (`LINKEDIN_ACCESS_TOKEN` + `LINKEDIN_AUTHOR_URN` via free LinkedIn Developer App, refresh token ~every 60 days), and **YouTube RSS** (`YOUTUBE_CHANNEL_ID`).

*(For Reddit & Substack without running your Mac, you need Option B above since neither provides a simple free personal-posting API without app approval/restrictions.)*

---

## 4. Quick Health Check

Run this locally anytime (prints no secrets):

```bash
node scripts/check-cloud-health.mjs
```

It confirms:
- Supabase `tracker_state` last sync timestamp & number of daily log days saved online
- Unread automation alerts stored in the cloud
- Registered FCM device tokens that will receive push alerts even when your PC is off

Required GitHub Actions secrets for 24/7 cloud notifications:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `FIREBASE_SERVICE_ACCOUNT_JSON`
