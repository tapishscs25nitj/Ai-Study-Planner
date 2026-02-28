# 📚 StudyAI — Student Study Planner

A complete, production-ready **AI-powered Study Planner** web app for college students.
Built with vanilla HTML/CSS/JavaScript — no frameworks required. Runs directly in your browser.

---

## ✨ Features

| Feature | Description |
|---|---|
| 🏠 **Dashboard** | Welcome banner, daily stats, upcoming tasks, weekly goal progress, motivational quote |
| 📖 **Subjects** | Add / Edit / Delete subjects with difficulty, color, topics, and deadline |
| ⏱️ **Study Timer** | Start / Pause / Stop stopwatch with circular progress clock, session notes, and history |
| 🤖 **AI Schedule** | Rule-based engine generates a personalized weekly timetable based on difficulty & deadlines |
| 📊 **Analytics** | Bar chart (daily study hours), doughnut chart (per-subject), progress bars, streak tracking |
| 🌙 **Dark Mode** | Full dark theme toggle with system-aware colors |
| 🔥 **Streak Tracking** | Automatically tracks consecutive study days |
| 🎯 **Weekly Goal** | Customizable weekly hour goal with progress tracking |

---

## 🚀 How to Run Locally

### Option 1 — Open directly in browser (simplest)
```
Double-click:  study-planner/frontend/index.html
```
Or drag `index.html` into any modern browser (Chrome, Edge, Firefox, Safari).

> ✅ No server, no install, no build step needed.

### Option 2 — Serve with VS Code Live Server
1. Install the **Live Server** extension in VS Code
2. Right-click `index.html` → **Open with Live Server**
3. App opens at `http://127.0.0.1:5500`

### Option 3 — Serve with Python
```bash
cd study-planner/frontend
python -m http.server 3000
# Open http://localhost:3000
```

### Option 4 — Serve with Node.js
```bash
npx serve study-planner/frontend
# Opens on http://localhost:3000
```

---

## 📁 Project Structure

```
study-planner/
└── frontend/
    ├── index.html          # Single-page app shell (sidebar + modals)
    ├── css/
    │   └── style.css       # Full UI theme (light/dark, responsive)
    └── js/
        ├── storage.js      # LocalStorage CRUD layer (Subjects, Sessions, Settings, Schedule)
        ├── utils.js        # Shared utilities (UUID, time format, toast, dates, colors, quotes)
        ├── app.js          # App controller (routing, sidebar, dark mode, subject modal)
        ├── dashboard.js    # Dashboard page (stats, tasks, recent sessions, quote)
        ├── subjects.js     # Subject manager page (CRUD cards, filter, difficulty badges)
        ├── timer.js        # Study timer page (stopwatch, circular clock, session history)
        ├── schedule.js     # AI schedule page + AIScheduler engine
        └── analytics.js    # Analytics page (Chart.js charts, subject breakdown, goals)
```

---

## 🧠 AI Schedule Logic

The `AIScheduler.generate()` function uses a **rule-based engine** (no paid API):

1. **Weekly hours** per subject based on difficulty:
   - 😤 Hard → 5.5 hrs/week
   - 😐 Medium → 3 hrs/week
   - 😊 Easy → 1.5 hrs/week

2. **Deadline urgency multiplier**:
   - ≤ 3 days left → 2× boost
   - ≤ 7 days left → 1.6× boost
   - ≤ 14 days left → 1.3× boost
   - ≤ 30 days left → 1.1× boost

3. **Session distribution**: 3 time slots per day (Morning / Afternoon / Evening)
   across 7 days with smart spreading (no clustering of the same subject)

4. **Output**: A timetable grid (days × slots) + subject summary cards

---

## 💾 Data Storage

All data persists in **browser LocalStorage** — no database or backend required:

| Key | Contents |
|---|---|
| `studyai_subjects` | Array of subject objects |
| `studyai_sessions` | Array of study session records |
| `studyai_settings` | Student name, weekly goal, dark mode, streak |
| `studyai_schedule` | Most recently generated AI schedule |

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| HTML | Semantic HTML5 |
| CSS | Pure CSS with custom properties (no framework) |
| JavaScript | Vanilla ES6+ (no frameworks, no bundler) |
| Charts | [Chart.js 4.4](https://www.chartjs.org/) via CDN |
| Storage | Browser `localStorage` |

---

## 📱 Responsive Design

- **Desktop**: Fixed sidebar + scrollable main content area
- **Tablet**: Collapsible sidebar with overlay
- **Mobile**: Hamburger menu, single-column layout, optimized touch targets

---

## 🎨 Theme

| Color | Usage |
|---|---|
| `#4F7EF7` Blue | Primary brand, navigation, buttons |
| `#F59E0B` Orange | Accent, streaks, warnings |
| `#10B981` Green | Success, easy difficulty |
| `#EF4444` Red | Danger, hard difficulty, delete |
| `#1E293B` Dark | Dark mode surfaces |

---

## 🌟 Bonus Features Implemented

- ✅ Dark mode toggle (persisted)
- ✅ Weekly goal setting (editable in Analytics)
- ✅ Motivational quote (changes daily, deterministic)
- ✅ 🔥 Study streak counter (auto-updated on session save)
- ✅ Quick subject color coding (8 color options)
- ✅ "Study Now" shortcut from Subjects → Timer page
- ✅ Toast notification system

---

*StudyAI v1.0 — Built for college students everywhere 🎓*
