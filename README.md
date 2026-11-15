# Study Command — 20-Day Parallel Sprint Tracker

A modern, high-performance Next.js web application built for dual 20-day parallel study tracks, 4-hour reminder ticks, college exam countdowns, sitting focus tracking, hydration and gym schedules, and instant zero-database cross-device synchronization.

Deployable directly to **Vercel** with zero external database configuration.

---

## ⚡ Core Features & User Requirements

### 1. Dual 20-Day Parallel Tracks (CampusX ML + Rust Systems)
- **Track 1: CampusX 20-Day Machine Learning Schedule**:
  - Full 20-day duration-balanced roadmap (134 videos, 3,770 minutes / 62h 50m).
  - Exact video ranges per day, duration timestamps, and formulas/notes scratchpad.
- **Track 2: Rust Systems 20-Day Intensive Sprint**:
  - All 29 lessons from your raw syllabus organized into 20 focused sprint days.
  - Covers variables, memory layouts, move semantics, borrowing (`&` vs `&mut`), structs, enums, generics, trait objects, lifecycles, and closures.
- **Real-Time Visibility**:
  - *"What I am doing right now"*: Highlighted hero cards for today's active day on both tracks.
  - *"How far I am gonna achieve it"*: Progress bars, completed days, and remaining video/lesson counts.

### 2. Deep Focus / Sitting Tracker (40% Weightage)
- Daily baseline goal: **4 to 6 Hours** (earns full 40/40 points).
- Hardcore / Superhuman streak: **6 to 8 Hours** (earns the golden beast mode badge).
- Built-in live focus stopwatch (Start / Pause / Reset), plus quick increment buttons (`+30m`, `+1h`, `+2h`, `-30m`) and custom decimal hour input.

### 3. College Exam Countdown & 1-Hour Study Allotment
- **Countdown to 16 December**: Live countdown ticker down to the second.
- **1-Hour Daily College Study**:
  - **Pre-December Mode (Before Dec 1)**: Flexible and skippable with full score credit as requested.
  - **December Mode (Dec 1 onwards)**: Mandatory 1 hour included in your daily score.

### 4. Hydration & Gym Tracking
- **2.0 Liters Water Goal**: Visual water fill cylinder with quick `+250ml`, `+500ml`, and `+1000ml` buttons.
- **Gym Tracker**:
  - Officially scheduled to unlock on **1 December** (auto-credited before Dec 1).
  - Allows early workout logging anytime (Push, Pull, Legs, Cardio, Notes).

### 5. Exact Scoring System & Weekly Feedback
- **Daily Score Formula (100% Total)**:
  $$\text{Score} = \underbrace{\text{Sitting Focus}}_{40\%} + \underbrace{\text{Parallel Studies (20\% ML + 20\% Rust)}}_{40\%} + \underbrace{\text{Gym + College + 2L Water}}_{20\%}$$
- **Weekly Tier Evaluation**:
  - **> 50%**: **Good** 👍
  - **> 70%**: **Fabulous** 🔥
  - **100%**: **Peak Hard Work & Extremely Best** 🏆

### 6. 4-Hour Recurring Reminders ("Even When Sleeping")
- Periodic background ticker with browser notifications & gentle audio wake chime.
- Dynamically analyzes **exact items left incomplete today** (e.g. *"ML Day 3 (Videos 14-20) pending, 1h 45m Sitting focus left, 750ml water left"*).
- Includes a *"Test 4-Hour Reminder Now"* button for immediate testing.

### 7. Zero-Database Cross-Device Sync
- Zero database setup required — works directly on Vercel serverless edge.
- **Instant Phone Camera QR Code**: Scan the screen with your phone camera to instantly open and pair the app on mobile.
- **Room Sync Code** (e.g., `TRACK-4482`): Pair any laptop, phone, or tablet.
- **One-Click JSON Backup & Restore**: Complete data ownership.

---

## 🚀 How to Run Locally

```bash
# 1. Install dependencies
npm install

# 2. Run the development server
npm run dev

# 3. Open in your browser
http://localhost:3000
```

---

## ☁️ Deploying to Vercel in 2 Minutes

1. Push this folder to your GitHub repository:
   ```bash
   git init
   git add .
   git commit -m "feat: Study Command tracker"
   git remote add origin https://github.com/your-username/study-command.git
   git push -u origin main
   ```
2. Go to [vercel.com](https://vercel.com) and click **"Add New Project"**.
3. Import your repository and click **Deploy**.
4. No environment variables or external database configs are required.
