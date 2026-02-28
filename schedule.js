/**
 * schedule.js
 * ──────────────────────────────────────────────────────
 * AI Study Schedule Generator (Rule-Based Engine)
 *
 * Algorithm:
 *  1. Reads all subjects + their difficulty, deadline, etc.
 *  2. Assigns weekly hours based on difficulty rules:
 *       Hard   → 5–6 hrs/week
 *       Medium → 3–4 hrs/week
 *       Easy   → 1.5–2 hrs/week
 *  3. Boosts hours for subjects with close deadlines.
 *  4. Distributes sessions across Mon–Sun using three
 *     time slots per day (Morning / Afternoon / Evening).
 *  5. Balances workload so hard subjects don't cluster.
 *  6. Outputs a structured weekly timetable + summary.
 * ──────────────────────────────────────────────────────
 */

/* ─── Core AI function (exported to SchedulePage) ─── */
const AIScheduler = {
  /**
   * Generate a weekly study plan for all current subjects.
   * @returns {GeneratedSchedule|null}
   */
  generate() {
    const subjects = Subjects.getAll();
    if (subjects.length === 0) return null;

    const DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
    const SLOTS = ['Morning (8–10 AM)', 'Afternoon (2–4 PM)', 'Evening (7–9 PM)'];

    /* ── 1. Compute weekly session count per subject ── */
    const subjectPlans = subjects.map(s => {
      const baseHours = this._baseHours(s.difficulty);
      const urgency   = this._urgencyMultiplier(s.deadline);
      const totalHours = Math.min(8, baseHours * urgency); // cap at 8h/week

      // Convert hours to 60-minute sessions
      const sessionCount = Math.round(totalHours * 60 / 60); // sessions of 60 min
      return {
        ...s,
        totalHours,
        sessionCount: Math.max(1, sessionCount),
        sessionsLeft: Math.max(1, sessionCount),
      };
    });

    /* ── 2. Sort: Hard first, then deadline urgency ── */
    subjectPlans.sort((a, b) => {
      const diffScore = { Hard: 3, Medium: 2, Easy: 1 };
      return (diffScore[b.difficulty] || 0) - (diffScore[a.difficulty] || 0);
    });

    /* ── 3. Build a pool of (day, slot) combinations ── */
    // Priority: spread subjects across different days
    const pool = [];
    for (let dayIdx = 0; dayIdx < 7; dayIdx++) {
      SLOTS.forEach((slot, slotIdx) => {
        pool.push({ day: DAYS[dayIdx], dayIdx, slot, slotIdx });
      });
    }
    // Shuffle pool slightly deterministically so it looks natural
    // (use day modulo without true randomness for reproducibility)
    const shuffled = this._pseudoShuffle(pool);

    /* ── 4. Assign sessions to slots ── */
    // grid[day][slot] = array of assigned subject slots
    const grid = {};
    DAYS.forEach(d => { grid[d] = {}; SLOTS.forEach(s => { grid[d][s] = []; }); });

    // Max 2 subjects per slot, 1 subject not more than 2 slots/day
    const subjectDayCount = {}; // subjectId → { dayName: count }

    // Build assignment queue - each subject contributes its sessions
    const assignments = [];
    subjectPlans.forEach(sp => {
      for (let i = 0; i < sp.sessionCount; i++) {
        assignments.push({ subject: sp, preferSpread: i % 2 === 0 });
      }
    });

    // Round-robin style assignment for even distribution
    let poolIdx = 0;
    assignments.forEach(task => {
      const sp = task.subject;
      let placed = false;
      let attempts = 0;
      while (!placed && attempts < shuffled.length) {
        const candidate = shuffled[poolIdx % shuffled.length];
        poolIdx++;
        attempts++;

        const { day, slot } = candidate;
        const slotItems = grid[day][slot];

        // Constraints:
        const dayCount = (subjectDayCount[sp.id] || {})[day] || 0;
        const maxPerDay = sp.difficulty === 'Hard' ? 2 : 1;

        if (slotItems.length < 2 && dayCount < maxPerDay) {
          slotItems.push({
            subjectId: sp.id,
            subjectName: sp.name,
            color: sp.color || '#4F7EF7',
            difficulty: sp.difficulty,
            duration: 60, // minutes
          });
          if (!subjectDayCount[sp.id]) subjectDayCount[sp.id] = {};
          subjectDayCount[sp.id][day] = dayCount + 1;
          placed = true;
        }
      }
    });

    /* ── 5. Build summary ── */
    const summary = subjectPlans.map(sp => ({
      id:          sp.id,
      name:        sp.name,
      color:       sp.color || '#4F7EF7',
      difficulty:  sp.difficulty,
      totalHours:  Math.round(sp.totalHours * 10) / 10,
      sessionCount: sp.sessionCount,
    }));

    const schedule = {
      generatedAt: Date.now(),
      weekStart:   this._getWeekStart(),
      days:        grid,
      dayNames:    DAYS,
      slots:       SLOTS,
      summary,
    };

    Schedule.save(schedule);
    return schedule;
  },

  /**
   * Base weekly hours by difficulty.
   */
  _baseHours(difficulty) {
    return { Hard: 5.5, Medium: 3, Easy: 1.5 }[difficulty] || 2;
  },

  /**
   * Urgency multiplier based on days until deadline.
   *  ≤ 3 days  → 2.0× (critical!)
   *  ≤ 7 days  → 1.6×
   *  ≤ 14 days → 1.3×
   *  ≤ 30 days → 1.1×
   *  no deadline → 1.0×
   */
  _urgencyMultiplier(deadline) {
    if (!deadline) return 1.0;
    const days = Utils.daysUntil(deadline);
    if (days === null || days < 0) return 1.0;
    if (days <= 3)  return 2.0;
    if (days <= 7)  return 1.6;
    if (days <= 14) return 1.3;
    if (days <= 30) return 1.1;
    return 1.0;
  },

  /**
   * Get the Monday date string of the current week.
   */
  _getWeekStart() {
    const d = new Date();
    const day = d.getDay(); // 0 = Sun
    const diff = d.getDate() - ((day === 0 ? 7 : day) - 1);
    return new Date(d.setDate(diff)).toISOString().split('T')[0];
  },

  /**
   * Deterministic pseudo-shuffle (not crypto-random).
   * Ensures schedule looks natural but is reproducible.
   */
  _pseudoShuffle(arr) {
    const seed = new Date().getDay(); // 0-6
    return [...arr].sort((a, b) =>
      ((a.dayIdx * 3 + a.slotIdx + seed) % 7) - ((b.dayIdx * 3 + b.slotIdx + seed) % 7)
    );
  },
};

/* ══════════════════════════════════════════════════════
   SCHEDULE PAGE
══════════════════════════════════════════════════════ */
const SchedulePage = {
  render(container) {
    const subjects = Subjects.getAll();
    const cached   = Schedule.get();

    container.innerHTML = `
      <div class="section-header">
        <div>
          <div class="section-title"><span>🤖</span> AI Study Schedule</div>
          <div class="section-subtitle">Smart weekly plan based on your subjects & difficulty</div>
        </div>
        <button class="btn btn-primary" id="generateBtn">
          ✨ Generate / Refresh
        </button>
      </div>

      <!-- Info Banner -->
      <div class="schedule-info mb-2">
        <span class="schedule-info-icon">💡</span>
        <p>
          The AI analyzes your subjects' <strong>difficulty levels</strong> and <strong>deadlines</strong>
          to create a balanced weekly schedule. Hard subjects get more time slots, and subjects with
          upcoming exams are prioritized automatically.
        </p>
      </div>

      <!-- Schedule Container -->
      <div id="scheduleContent">
        ${subjects.length === 0
          ? this._renderNoSubjects()
          : cached
            ? this._renderSchedule(cached)
            : this._renderPrompt()
        }
      </div>
    `;

    document.getElementById('generateBtn').addEventListener('click', () => {
      if (subjects.length === 0) {
        Utils.toast('Add some subjects first!', 'warning');
        return;
      }
      const schedule = AIScheduler.generate();
      document.getElementById('scheduleContent').innerHTML = this._renderSchedule(schedule);
      Utils.toast('AI schedule generated! 🤖', 'success');
    });
  },

  _renderNoSubjects() {
    return `
      <div class="empty-schedule">
        <div class="icon">📚</div>
        <p>You haven't added any subjects yet.</p>
        <button class="btn btn-primary" id="schedGoSubjects">Add Subjects First</button>
      </div>
    `;
  },

  _renderPrompt() {
    return `
      <div class="empty-schedule">
        <div class="icon">🤖</div>
        <p>Ready to create your personalized study schedule?</p>
        <button class="btn btn-primary" id="schedGenerateInline">✨ Generate My Schedule</button>
      </div>
    `;
  },

  _renderSchedule(schedule) {
    if (!schedule) return this._renderPrompt();

    const { days, dayNames, slots, summary, generatedAt } = schedule;

    return `
      <!-- Subject summary chips -->
      <div class="schedule-summary">
        ${summary.map(s => `
          <div class="summary-card" style="background: linear-gradient(135deg, ${s.color}, ${this._darken(s.color)})">
            <div class="summary-dot"></div>
            <div>
              <div class="summary-name">${Utils.escapeHtml(s.name)}</div>
              <div class="summary-hours">${s.totalHours}h/week · ${s.sessionCount} sessions</div>
            </div>
          </div>
        `).join('')}
      </div>

      <!-- Timetable -->
      <div class="card mb-2">
        <div class="card-header">
          <div class="card-title"><span class="icon">📅</span> Weekly Timetable</div>
          <span class="text-muted" style="font-size:.78rem">
            Generated ${Utils.formatTimestamp(generatedAt)}
          </span>
        </div>
        <div class="timetable-wrapper">
          <div class="timetable" id="timetable">
            <!-- Corner cell -->
            <div style="border-radius:8px; background:var(--bg); display:flex; align-items:center; justify-content:center; font-size:.7rem; color:var(--text-muted); font-weight:600;">
              Time / Day
            </div>
            <!-- Day headers -->
            ${dayNames.map(d => `<div class="tt-header-day">${d.slice(0,3)}</div>`).join('')}

            <!-- Rows for each slot -->
            ${slots.map(slot => `
              <div class="tt-time-label">${this._shortSlot(slot)}</div>
              ${dayNames.map(day => {
                const items = (days[day] && days[day][slot]) ? days[day][slot] : [];
                return `
                  <div class="tt-cell">
                    ${items.map(item => `
                      <div class="tt-slot" style="background:${item.color || '#4F7EF7'}" title="${Utils.escapeHtml(item.subjectName)} · ${item.duration} min">
                        <div>${Utils.escapeHtml(item.subjectName.length > 12 ? item.subjectName.slice(0,11) + '…' : item.subjectName)}</div>
                        <div class="slot-dur">${item.duration}m</div>
                      </div>
                    `).join('')}
                  </div>
                `;
              }).join('')}
            `).join('')}
          </div>
        </div>
      </div>

      <!-- AI Explanation -->
      <div class="card">
        <div class="card-title mb-2"><span class="icon">🧠</span> AI Reasoning</div>
        <div style="display:flex; flex-direction:column; gap:.6rem">
          ${this._generateExplanation(summary)}
        </div>
      </div>
    `;
  },

  _shortSlot(slot) {
    // "Morning (8–10 AM)" → "🌅 Morning"
    if (slot.includes('Morning'))   return '🌅 Morn.';
    if (slot.includes('Afternoon')) return '☀️ Aftn.';
    if (slot.includes('Evening'))   return '🌙 Even.';
    return slot.slice(0, 6);
  },

  _generateExplanation(summary) {
    return summary.map(s => {
      let reason = '';
      if (s.difficulty === 'Hard')   reason = `Allocated ${s.totalHours}h/week — hard subjects need more practice and repetition.`;
      if (s.difficulty === 'Medium') reason = `Allocated ${s.totalHours}h/week — balanced review sessions recommended.`;
      if (s.difficulty === 'Easy')   reason = `Allocated ${s.totalHours}h/week — lighter review is sufficient.`;

      return `
        <div class="flex gap-sm items-center" style="padding:.6rem; background:var(--bg); border-radius:8px; border-left: 3px solid ${s.color}">
          <div style="width:8px; height:8px; border-radius:50%; background:${s.color}; flex-shrink:0"></div>
          <div>
            <span style="font-weight:600; font-size:.88rem">${Utils.escapeHtml(s.name)}</span>
            <span class="diff-badge ${Utils.difficultyClass(s.difficulty)}" style="margin-left:.4rem">${s.difficulty}</span>
            <br/>
            <span style="font-size:.8rem; color:var(--text-muted)">${reason}</span>
          </div>
        </div>
      `;
    }).join('');
  },

  _darken(hex) {
    // Darken a hex color by 20% for gradient
    try {
      let r = parseInt(hex.slice(1,3),16);
      let g = parseInt(hex.slice(3,5),16);
      let b = parseInt(hex.slice(5,7),16);
      r = Math.max(0, r - 40);
      g = Math.max(0, g - 40);
      b = Math.max(0, b - 40);
      return `#${r.toString(16).padStart(2,'0')}${g.toString(16).padStart(2,'0')}${b.toString(16).padStart(2,'0')}`;
    } catch { return hex; }
  },
};

// Wirer for inline buttons injected by render
document.addEventListener('click', e => {
  if (e.target.id === 'schedGoSubjects') App.navigateTo('subjects');
  if (e.target.id === 'schedGenerateInline') {
    const schedule = AIScheduler.generate();
    const content = document.getElementById('scheduleContent');
    if (content) {
      content.innerHTML = SchedulePage._renderSchedule(schedule);
      Utils.toast('AI schedule generated! 🤖', 'success');
    }
  }
});
