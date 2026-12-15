# Personal Study Tracker (PWA)

A minimal, mobile-first personal study tracker built as a Progressive Web App (PWA) in **Next.js (App Router, TypeScript, Tailwind CSS)**, deployable on **Vercel**.

Designed with a premium, sleek Apple aesthetic: generous whitespace, SF-style system font stack (`-apple-system`, `Inter`), soft rounded corners (`rounded-2xl`), hairline borders, and subtle motion. No clutter, no extra features.

---

## 📱 Three Simple Screens

1. **Main Screen (Center)**:
   - Displays **only today's goals** (or the selected date).
   - **Top-left**: A three-horizontal-line (hamburger) button to open the sidebar.
   - **Top-right**: A single gear button to open the Settings sheet.
   - **No bottom navigation bar, no tabs**.
   - **Top slim line**: *"Exams in N days"* counting down to 16 December.
   - **Split into two halves**:
     - **First Half: Syllabus Tasks**: Two parallel 20-day tracks:
       - **Track A**: CampusX Machine Learning (134 videos across 20 days).
       - **Track B**: Rust Programming (29 lessons across 20 days).
       - Each track shows a checkbox, "Day X of 20", and a thin progress bar.
       - A free-text notes field for what was done and what didn't get done (*"Didn't in first half"*).
     - **Second Half: Sitting Hours (Deep Work)**:
       - Manual `+15m`, `+30m`, `+1h`, and `-15m` quick-log controls.
       - Target: 4–6 hours is *"on target"*; 6–8 hours is *"incredible"*.
       - Thin progress ring toward 4–6 hours.
       - A free-text notes field for focus takeaways and missed focus (*"Didn't in second half"*).
     - **Small Extras (single row each)**:
       - **College Study**: 1 hour/day (skippable before 1 Dec without penalty, becomes required from 1 Dec).
       - **Gym**: Active from 1 Dec only (completely hidden before 1 Dec). Expands to a clean log form (exercise, sets, reps, weight, notes).

2. **Left Sidebar**:
   - Opens and closes with the hamburger button (hidden by default on mobile).
   - **Weekly Consistency Sparkline**: A tiny historical sparkline at the top showing your consistency over time across all weeks.
   - **List of Weeks** (`Week 1`, `Week 2`, `Week 3`, ...):
     - Each week shows its weekly score percentage and label (*"Needs work"*, *"Good"*, *"Fabulous"*, *"Peak - your absolute best"*).
     - Each week expands to **Mon–Sun**.
     - Each day shows a completion dot and day score percentage.
     - Tapping any day switches the center screen to view and edit that day's goals.

3. **Settings Sheet**:
   - Opens as a sheet/column from the gear button only.
   - **Subtle Income Goal**: A discreet line *"Income goal ₹2L"* (visible only in Settings, never on the main screen).
   - **Theme**: Light (soft off-white), Dark (near-black), or System.
   - **Reminder Interval**: Adjustable (1h, 2h, 4h, 6h, 8h — default 4 hours).
   - **Web Push Notifications**: One-tap device registration + test notification trigger.
   - **Exam & Start Dates**: Customizable exam date (default 16 Dec 2026) and start date.
   - **Weekly Score Weights**: Summary of the 40/40/20 weights.
   - **Zero-DB Sync**: Personal passcode protection, cloud sync status, instant Sync Now, and JSON backup export/import.
   - **Integrations**: Optional toggles for Google Calendar and Google Sign-in.

---

## 📊 Scoring Formula (100 Points)

- **Exam Focus Mode (through 26 Dec 2026)**:
  - College Exam Whole Units: **90 pts** (4 units or college study completed)
  - Drink Water (4 bottles = 2L): **10 pts**
  - Total = **100 pts**

- **Post-Exam Point Allotment (27 Dec 2026 onwards)**:
  - Sitting hours (4–6h baseline): **40 pts** ($\min(\text{minutes} / 240, 1) \times 40$)
  - ML learning: **30 pts**
  - Rust learning: **10 pts**
  - College studies (60m target): **10 pts**
  - Gym workout: **6 pts**
  - Drink water (4 bottles = 2L): **4 pts**
  - Total = **100 pts**

- **Weekly Score**: Average of the 7 daily scores.
- **Labels**:
  - Below 50%: **"Needs work"**
  - 50% to 69.9%: **"Good"**
  - 70% to 99.4%: **"Fabulous"**
  - 99.5%+: **"Peak - your absolute best"**

---

## 📅 Semester Exam Datesheet & Calendar (.ics)

Built directly into the app with one-click export for **Google Calendar**, **Apple Calendar**, and **Outlook** via `/api/calendar/ics` (or `public/exams.ics`).

### 📝 November Midterms
- **16 Nov**: CM (Computational Methods)
- **17 Nov**: DM (Discrete Mathematics)
- **18 Nov**: OOPs (Object-Oriented Programming)
- **19 Nov**: DS (Data Structures)
- **20 Nov**: DLCD (Digital Logic & Circuit Design)

### 🔬 Practical & Lab Examinations (2nd Shift: 1:30 PM – 4:30 PM)
- **26 Nov (Thu)**: ES 251 — Computational Methods Lab (CM Lab) • *Dr. Jaya Bhadauria*
- **30 Nov (Mon)**: CIC 255 — Data Structures Lab (DS Lab) • *Ms. Gunjan Sethi*
- **02 Dec (Wed)**: CIC 257 — Object Oriented Programming using C++ Lab (OOPS Lab) • *Ms. Pooja Dahiya*
- **04 Dec (Fri)**: ECC 253 — Digital Logic and Computer Design Lab (DLCD Lab) • *Dr. Purnima Bhardwaj*

### 🏖️ College Holidays
- **05 Dec onwards**: College holidays and final preparation leave.

### 🎓 December Final Semester Exams
- **16 Dec**: CM (Computational Methods)
- **18 Dec**: DM (Discrete Mathematics)
- **21 Dec**: DLCD (Digital Logic & Circuit Design)
- **23 Dec**: DS (Data Structures)
- **26 Dec**: OOPs (Object-Oriented Programming)

---

## ⏰ Independent Push Notifications (Works Even When App is Closed)

Check me delivers notifications independently to your phone and laptop even when the app is completely closed:

### 1. Four Mandatory Daily Checkpoints (Dispatched Automatically)
Regardless of whether you opened the app or logged anything today, 4 mandatory push notifications are scheduled:
1. **🌅 07:00 AM IST**: Morning Points Allotment (100 Pts) • Exam/lunar focus, ML, Rust, Sitting 4-6h, College 1h, Gym, Water breakdown.
2. **⚡ 12:30 PM IST**: Midday Check-in & First Half Review • ML progress, 4-6h sitting baseline, first-half logging prompt.
3. **📚 05:30 PM IST**: Evening College 1h Study & Sitting Target • Mandatory unit formula & deep work sitting hours remaining.
4. **🌙 09:00 PM IST**: Night Wrap-up & Streak Defense • Second half log prompt, 100-pt score tally, streak protection before sleep.

### 2. Dynamic 4-Hour Post-Wake Calculator ("on it calculato")
In addition to the 4 mandatory fixed checkpoints, the wake calculator evaluates your exact wake schedule and pushes alerts every 4 hours (4h, 8h, 12h) listing unfinished tasks (ML videos, exact sitting hours left, college study).

### 3. Independent Cloud Dispatchers
- **GitHub Actions Cron** (`.github/workflows/reminders.yml`): Runs in the cloud at 7:00 AM, 12:30 PM, 5:30 PM, 9:00 PM IST and hourly.
- **Vercel Cron** (`vercel.json`): Daily trigger hook directly on serverless infrastructure.
- **Service Worker** (`public/sw.js`): Receives Web Push in the background and displays system notifications with vibration and sound.

### Enabling Push on iPhone (iOS 16.4+)
1. Open your deployed URL in **Safari** on iPhone.
2. Tap the **Share** button (square with arrow up) ➔ **"Add to Home Screen"**.
3. Open Check me from your **Home Screen**.
4. Tap **Enable** on the top banner or in **Settings** → **"Enable Push"**. All alerts will now arrive on your phone lock screen!

---

## 💾 Zero-Database Sync

All data is stored as a single JSON document read and written through `/api/sync`:
- **Private GitHub Repo File** (Recommended): Set `GITHUB_TOKEN` and `GITHUB_REPO` in your env. Reads and writes `study-data.json` via GitHub API.
- **Vercel Blob** (Alternative): Add a Vercel Blob store (`BLOB_READ_WRITE_TOKEN`).
- **Local Filesystem Fallback**: If neither is set, data is automatically saved to `data/sync-store.json`.
- Uses **per-date `updatedAt` merging** (so stale tabs don't overwrite newer daily logs), **10s debounced cloud sync**, and **local caching (`localStorage`)** with optimistic updates so the UI feels instant and functions offline.

---

## 🚀 One-Command Local Run

```bash
# 1. Install dependencies
npm install

# 2. Start the local development server
npm run dev

# 3. Open in your browser
http://localhost:3000
```

---

## ☁️ Step-by-Step Vercel Deployment

1. **Push your code to GitHub**:
   ```bash
   git add .
   git commit -m "feat: Minimal Apple-style study tracker PWA"
   git push origin main
   ```

2. **Deploy on Vercel**:
   - Go to [vercel.com](https://vercel.com) and click **"Add New Project"**.
   - Import your GitHub repository.
   - Under **Environment Variables**, add:
     - `SYNC_PASSCODE`: Your personal passcode (e.g. `TRACKER-2026`).
     - `CRON_SECRET`: Secret token for the scheduled reminders (can be the same as `SYNC_PASSCODE`).
     - `VAPID_PUBLIC_KEY` & `VAPID_PRIVATE_KEY`: Your VAPID keys (or use the defaults from `.env.example`).
     - `GITHUB_TOKEN`: Your GitHub Personal Access Token (with `repo` scope).
     - `GITHUB_REPO`: `yourusername/your-repo` where data will be stored (or use Vercel Blob).
   - Click **Deploy**.

---

## ⚙️ GitHub Actions Scheduled Reminders Setup

1. In your GitHub repository, navigate to **Settings** → **Secrets and variables** → **Actions**.
2. Add two Repository Secrets:
   - `APP_URL`: Your deployed Vercel domain (e.g., `https://your-study-tracker.vercel.app`).
   - `CRON_SECRET`: The exact secret configured in Vercel.
3. The workflow file at `.github/workflows/reminders.yml` will automatically run every 4 hours (`0 */4 * * *`) and call `/api/reminders/trigger` to dispatch web push notifications to your registered devices. You can also trigger it manually from the GitHub Actions tab anytime.
