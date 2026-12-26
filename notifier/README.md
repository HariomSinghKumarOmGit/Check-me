# Isolated Cloud Notifier (`notifier/`)

This folder is a **completely isolated, zero-dependency** environment for Check me's phone push notifications. It runs on **GitHub Actions** (not your Mac) and reads your live settings directly from **Supabase**.

## Why it's separate
- **Zero impact on your Mac:** No `npm install`, no background daemon, no LaunchAgent, no Chrome profile required.
- **Local runner can stay killed:** Stopping `Stop-All-Automation.command` kills everything local — phone notifications continue running on GitHub Actions + your Android native AlarmManager.
- **Controlled from inside the app:** All switches live in **Settings → Phone Push Control** and sync to Supabase at `tracker_state.state.settings.alarmPreferences.phonePush`.

## How alerts are delivered
1. **GitHub Actions (`*/15` + exact IST times):**
   - Runs `node notifier/send-fcm.mjs`
   - Sends daily checkpoints (7 AM, 12:30 PM, 5:30 PM, 9 PM IST), upload/log reminders, custom timers, automation errors, and fallback "Are you working?" cloud check-ins via Firebase Cloud Messaging (FCM v1).
   - Respects master toggle, sleep mode, quiet hours, and cooldown.
2. **Android Native AlarmManager (Exact 5-min check-ins):**
   - When **5-min "Are you working?" push** is enabled in the app, the phone itself schedules exact `allowWhileIdle` local push notifications (no GitHub cron delay, no in-app popup when **Push-Only Mode** is on).
   - Includes quick action buttons: **Working**, **Not working**, and **Snooze 15m** — tapping them updates your daily record and syncs to Supabase.

## Required GitHub Actions Secrets
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `FIREBASE_SERVICE_ACCOUNT_JSON`

## Optional local dry-run (never required)
```bash
cd notifier
npm run dry-run
```
