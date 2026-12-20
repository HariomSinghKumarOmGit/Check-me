# Supabase + Firebase + GitHub Actions Setup Guide

Everything is wired so that:
1. **Supabase** stores your study tracker state (`tracker_state`) and phone FCM tokens (`fcm_tokens`).
2. **GitHub Actions Cron** (`.github/workflows/supabase-fcm-cron.yml`) reads your data from Supabase and sends timed **Firebase Cloud Messaging (FCM)** push notifications.
3. **GitHub Actions APK Build** (`.github/workflows/build-android-apk.yml`) builds your signed **base Android APK** and publishes a new **GitHub Release APK** on every push to `main` so future APKs install right on top of the base app as an **update** (keeping all your data).

---

## Step 1: Supabase Setup
1. Create a free project at [supabase.com](https://supabase.com/).
2. Open **SQL Editor → New Query** and run [`supabase/schema.sql`](supabase/schema.sql).
3. Copy these from **Project Settings → API**:
   - Project URL (`SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_URL`)
   - `anon` public key (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)
   - `service_role` secret key (`SUPABASE_SERVICE_ROLE_KEY`)

---

## Step 2: Generate a Persistent Signing Keystore (for Base App → APK Updates)
Android only allows a new APK to **update** an installed base app if both are signed with the **same keystore** and the new APK has a higher `versionCode` (auto-handled via `github.run_number`).

Run once on your computer:
```bash
keytool -genkey -v -keystore checkme-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias checkme
base64 -i checkme-release.jks | pbcopy   # macOS: copies base64 to clipboard
```
*(Keep `checkme-release.jks` and its passwords backed up safely!)*

---

## Step 3: Add GitHub Repository Secrets
Go to **GitHub Repo → Settings → Secrets and variables → Actions → New repository secret**:

### Required for Supabase + Cron Push Notifications
| Secret Name | Value |
|---|---|
| `SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase `service_role` key |
| `NEXT_PUBLIC_SUPABASE_URL` | Same as `SUPABASE_URL` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase `anon` public key |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Full JSON contents from Firebase *Project Settings → Service accounts → Generate new private key* |

### Required for Android APK Build & In-Place Updates
| Secret Name | Value |
|---|---|
| `GOOGLE_SERVICES_JSON_BASE64` | Base64 of `google-services.json` (`base64 -i google-services.json \| pbcopy`) |
| `ANDROID_KEYSTORE_BASE64` | Base64 of `checkme-release.jks` |
| `ANDROID_KEYSTORE_PASSWORD` | Your keystore password |
| `ANDROID_KEY_ALIAS` | `checkme` |
| `ANDROID_KEY_PASSWORD` | Your key password |

*(If keystore secrets aren't added yet, the workflow still builds a downloadable debug APK so you can test immediately.)*

---

## Step 4: Test & Install
1. Push your code to `main` (or trigger **Actions → Build Android APK → Run workflow**).
2. Download the APK from **Releases** (or the workflow **Artifacts**) and install it as your **base app**.
3. Open the app once so it registers its FCM token into Supabase `fcm_tokens`.
4. Trigger **Actions → Supabase + Firebase Cron Notifications → Run workflow** with `slot=test` to verify push delivery!
5. Whenever you change the app and push to `main`, GitHub builds a new APK with a higher `versionCode` (`100 + github.run_number`) signed with the same key, uploads `version.json` to GitHub Releases & Supabase (`tracker_state` row `app_release`), and sends an FCM update notification — tap **Settings → Android App Updates → Download APK** to install right over the existing app without losing data.

> **Note on GitHub Actions Billing**: If a workflow fails in ~7s with *"recent account payments have failed or your spending limit needs to be increased"*, fix your GitHub **Settings → Billing and plans → Actions spending limit** so GitHub Actions runners can start. (Private repos use billed minutes; avoid making this repo public unless you review all history.)
