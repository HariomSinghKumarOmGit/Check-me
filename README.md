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
       - Start/Stop timer with live stopwatch and manual `+15m`, `+30m`, `+1h` controls.
       - Target: 4–6 hours is *"on target"*; 6–8 hours is *"incredible"*.
       - Thin progress ring and progress bar toward 6 hours.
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

## 📊 Weekly Scoring Formula

- **Weights (from 1 Dec onwards)**:
  - Sitting hours: **40%** ($\min(\text{hours} / 6, 1) \times 40\%$)
  - Syllabus tasks: **40%** (20% Track A + 20% Track B)
  - College study: **10%** ($\min(\text{hours} / 1, 1) \times 10\%$)
  - Gym workout: **10%** (logged workout $= 10\%$)
  - Total = **100%**

- **Before 1 Dec**:
  - Gym has no weight (0%). Its share (10%) moves to College and Syllabus proportionally:
    - Sitting hours: **44.4%** ($40/90$)
    - Syllabus tasks: **44.4%** ($40/90$)
    - College study: **11.1%** ($10/90$, skippable without penalty)

- **Weekly Score**: Average of the 7 daily scores.
- **Labels**:
  - Below 50%: **"Needs work"**
  - 50%+ to 69.9%: **"Good"**
  - 70%+ to 99.9%: **"Fabulous"**
  - 100%: **"Peak - your absolute best"**

---

## 📅 Semester Exam Datesheet & Calendar (.ics)

Built directly into the app with one-click export for **Google Calendar**, **Apple Calendar**, and **Outlook** via `/api/calendar/ics` (or `public/exams.ics`).

### 📝 November Midterms
- **16 Nov**: CM (Computational Methods)
- **17 Nov**: DM (Discrete Mathematics)
- **18 Nov**: OOPs (Object-Oriented Programming)
- **19 Nov**: DS (Data Structures)
- **20 Nov**: DLCD (Digital Logic & Circuit Design)

### 🔬 Practical & Lab Examinations
- **26 Nov – 02 Dec**: Full week of practical and laboratory examinations.

### 🏖️ College Holidays
- **05 Dec onwards**: College holidays and final preparation leave.

### 🎓 December Final Semester Exams
- **16 Dec**: CM (Computational Methods)
- **18 Dec**: DM (Discrete Mathematics)
- **21 Dec**: DLCD (Digital Logic & Circuit Design)
- **23 Dec**: DS (Data Structures)
- **26 Dec**: OOPs (Object-Oriented Programming)

---

## ⏰ Reminders & Web Push (Works Even When App is Closed)

- Web Push notifications (service worker + VAPID) deliver alerts every 4 hours around the clock.
- Notifications dynamically check both **upcoming exams** and **lagging daily study tasks**:
  > *"🚨 TODAY'S EXAM: CM (Computational Methods)! • Track A Day 1 pending • 4h sitting left"*
- Triggered by a scheduled **GitHub Actions cron** calling the protected `/api/reminders/trigger` route.

### Enabling Push on iPhone (iOS 16.4+)
1. Open your deployed URL in **Safari** on iPhone.
2. Tap the **Share** button in Safari and choose **"Add to Home Screen"**.
3. Launch the app from your iPhone Home Screen.
4. Tap the **gear icon (Settings)** → tap **"Enable Device Push"**.

---

## 💾 Zero-Database Sync

All data is stored as a single JSON document read and written through `/api/sync`:
- **Private GitHub Repo File** (Recommended): Set `GITHUB_TOKEN` and `GITHUB_REPO` in your env. Reads and writes `study-data.json` via GitHub API.
- **Vercel Blob** (Alternative): Add a Vercel Blob store (`BLOB_READ_WRITE_TOKEN`).
- **Local Filesystem Fallback**: If neither is set, data is automatically saved to `data/sync-store.json`.
- Uses **last-write-wins with timestamps** and **local caching (localStorage)** with optimistic updates so the UI feels instant and functions completely offline.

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
