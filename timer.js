/**
 * timer.js
 * ──────────────────────────────────────────────────────
 * Study Timer page — precise stopwatch with start/pause/
 * stop, subject selection, circular progress clock,
 * animated state changes, and session history sidebar.
 * ──────────────────────────────────────────────────────
 */

const TimerPage = {
  /* ─── Timer State ─── */
  _seconds: 0,
  _intervalId: null,
  _state: 'idle',         // 'idle' | 'running' | 'paused'
  _selectedSubjectId: null,
  preSelectSubjectId: null, // set externally by other pages

  /* Circumference of the clock SVG circle (r=98) */
  CIRCUMFERENCE: 2 * Math.PI * 98,

  /* ════════════════════════════════
     RENDER
  ════════════════════════════════ */
  render(container) {
    const subjects = Subjects.getAll();
    const sessions = Sessions.getAll();

    container.innerHTML = `
      <div class="section-header">
        <div>
          <div class="section-title"><span>⏱️</span> Study Timer</div>
          <div class="section-subtitle">Track your study sessions accurately</div>
        </div>
      </div>

      <div class="timer-layout">

        <!-- ── Left: Timer ── -->
        <div class="timer-main-card">

          <!-- Subject Selector -->
          <div class="subject-select-wrap">
            <label for="timerSubjectSelect">Select Subject to Study</label>
            <select id="timerSubjectSelect">
              <option value="">— Choose a subject —</option>
              ${subjects.map(s => `
                <option value="${s.id}" data-color="${s.color || '#4F7EF7'}"
                  ${this.preSelectSubjectId === s.id ? 'selected' : ''}>
                  ${Utils.escapeHtml(s.name)} (${s.difficulty})
                </option>
              `).join('')}
            </select>
            ${subjects.length === 0 ? `<p class="text-muted mt-1" style="font-size:.8rem; text-align:center">No subjects yet. <a href="#" id="timerGoAddSubject" style="color:var(--primary)">Add one first</a>.</p>` : ''}
          </div>

          <!-- Clock Face -->
          <div class="clock-face" id="clockFace">
            <svg class="clock-svg" viewBox="0 0 220 220">
              <circle class="clock-track"    cx="110" cy="110" r="98" />
              <circle class="clock-progress" cx="110" cy="110" r="98"
                stroke-dasharray="${this.CIRCUMFERENCE}"
                stroke-dashoffset="${this.CIRCUMFERENCE}"
                id="clockProgressCircle"
              />
            </svg>
            <div class="clock-display">
              <div class="clock-time" id="clockTime">00:00</div>
              <div class="clock-status" id="clockStatus">Ready</div>
            </div>
          </div>

          <!-- Controls -->
          <div class="timer-controls">
            <button class="btn btn-success" id="timerStartBtn">▶ Start</button>
            <button class="btn btn-accent"  id="timerPauseBtn" disabled>⏸ Pause</button>
            <button class="btn btn-danger"  id="timerStopBtn"  disabled>⏹ Stop</button>
          </div>

          <!-- Session Note -->
          <div class="session-note-wrap">
            <label for="sessionNote">Session Note (optional)</label>
            <textarea id="sessionNote" rows="2" placeholder="What are you studying today?"></textarea>
          </div>
        </div>

        <!-- ── Right: Session History ── -->
        <div>
          <div class="card">
            <div class="card-header">
              <div class="card-title"><span class="icon">📋</span> Session History</div>
              <span class="text-muted" style="font-size:.78rem">${sessions.length} sessions</span>
            </div>
            <div class="history-list" id="historyList">
              ${sessions.length === 0
                ? `<div class="history-empty">📭 No sessions yet.<br/>Start studying to see history here.</div>`
                : sessions.slice(0, 30).map(s => this._renderHistItem(s)).join('')
              }
            </div>
          </div>

          <!-- Today's Summary card -->
          <div class="card mt-2">
            <div class="card-title mb-1"><span class="icon">📊</span> Today's Summary</div>
            <div id="todaySummaryContent">${this._renderTodaySummary()}</div>
          </div>
        </div>

      </div>
    `;

    // Re-apply any pre-select state
    this.preSelectSubjectId = null;

    // Wire controls
    this._wireControls();

    // Restore display from current timer state (if navigating back while paused)
    this._updateDisplay();
    this._setButtonStates();
    if (this._state === 'running') {
      this._setClockClass('timer-active');
      document.getElementById('clockStatus').textContent = 'Studying…';
    } else if (this._state === 'paused') {
      this._setClockClass('timer-paused');
      document.getElementById('clockStatus').textContent = 'Paused';
      // Restore selected subject label
      if (this._selectedSubjectId) {
        const sel = document.getElementById('timerSubjectSelect');
        if (sel) sel.value = this._selectedSubjectId;
        sel.disabled = true;
      }
    }
  },

  /* ════════════════════════════════
     WIRE CONTROLS
  ════════════════════════════════ */
  _wireControls() {
    document.getElementById('timerStartBtn').addEventListener('click', () => this._start());
    document.getElementById('timerPauseBtn').addEventListener('click', () => this._pause());
    document.getElementById('timerStopBtn').addEventListener('click',  () => this._stop());

    document.getElementById('timerSubjectSelect').addEventListener('change', e => {
      this._selectedSubjectId = e.target.value || null;
    });

    // If a subject was pre-selected, read its id
    const sel = document.getElementById('timerSubjectSelect');
    if (sel.value) this._selectedSubjectId = sel.value;

    // Navigate to subjects page
    document.getElementById('timerGoAddSubject')?.addEventListener('click', e => {
      e.preventDefault();
      App.navigateTo('subjects');
    });
  },

  /* ════════════════════════════════
     TIMER ENGINE
  ════════════════════════════════ */
  _start() {
    if (!this._selectedSubjectId) {
      Utils.toast('Please select a subject first.', 'warning');
      document.getElementById('timerSubjectSelect').focus();
      return;
    }
    if (this._state === 'running') return;

    this._state = 'running';
    this._intervalId = setInterval(() => {
      this._seconds++;
      this._updateDisplay();
    }, 1000);

    this._setButtonStates();
    this._setClockClass('timer-active');
    document.getElementById('clockStatus').textContent = 'Studying…';
    document.getElementById('timerSubjectSelect').disabled = true;
  },

  _pause() {
    if (this._state !== 'running') return;

    clearInterval(this._intervalId);
    this._intervalId = null;
    this._state = 'paused';

    this._setButtonStates();
    this._setClockClass('timer-paused');
    document.getElementById('clockStatus').textContent = 'Paused';
  },

  _stop() {
    if (this._state === 'idle') return;

    clearInterval(this._intervalId);
    this._intervalId = null;

    const duration = this._seconds;
    this._seconds = 0;
    this._state = 'idle';

    this._updateDisplay();
    this._setButtonStates();
    this._setClockClass('');
    document.getElementById('clockStatus').textContent = 'Ready';
    document.getElementById('timerSubjectSelect').disabled = false;

    if (duration < 5) {
      Utils.toast('Session too short (< 5 seconds). Not saved.', 'warning');
      return;
    }

    // Save session
    const subjectId = this._selectedSubjectId;
    const subject   = Subjects.getById(subjectId);
    if (!subject) return;

    const note = document.getElementById('sessionNote').value.trim();
    Sessions.save({
      subjectId,
      subjectName:  subject.name,
      subjectColor: subject.color,
      duration,
      note,
    });

    document.getElementById('sessionNote').value = '';
    Utils.toast(`Session saved! ${Utils.formatDuration(duration)} for ${subject.name}. 🎉`, 'success');

    // Update streak badge in topbar
    const streak = Settings.get().streak;
    document.getElementById('streakCount').textContent = streak;

    // Refresh history list
    this._refreshHistory();
    this._refreshTodaySummary();
  },

  /* ════════════════════════════════
     DISPLAY UPDATE
  ════════════════════════════════ */
  _updateDisplay() {
    const timeEl    = document.getElementById('clockTime');
    const circleEl  = document.getElementById('clockProgressCircle');
    if (!timeEl) return;

    timeEl.textContent = Utils.formatTime(this._seconds);

    // Rotate progress ring (full loop = 60 minutes = 3600s)
    const cycleSeconds = 3600; // 1 hour cycle
    const progress = (this._seconds % cycleSeconds) / cycleSeconds;
    const offset   = this.CIRCUMFERENCE * (1 - progress);
    circleEl.style.strokeDashoffset = offset;
  },

  _setButtonStates() {
    const startBtn = document.getElementById('timerStartBtn');
    const pauseBtn = document.getElementById('timerPauseBtn');
    const stopBtn  = document.getElementById('timerStopBtn');
    if (!startBtn) return;

    const isRunning = this._state === 'running';
    const isPaused  = this._state === 'paused';
    const isIdle    = this._state === 'idle';

    startBtn.disabled = isRunning;
    pauseBtn.disabled = !isRunning;
    stopBtn.disabled  = isIdle;

    startBtn.textContent = isPaused ? '▶ Resume' : '▶ Start';
  },

  _setClockClass(cls) {
    const face = document.getElementById('clockFace');
    if (!face) return;
    face.className = 'clock-face';
    if (cls) face.classList.add(cls);
  },

  /* ════════════════════════════════
     HISTORY & SUMMARY
  ════════════════════════════════ */
  _renderHistItem(s) {
    return `
      <div class="history-item">
        <div class="hist-color" style="background:${s.subjectColor || '#4F7EF7'}"></div>
        <div class="hist-info">
          <div class="hist-subject">${Utils.escapeHtml(s.subjectName)}</div>
          <div class="hist-date">${Utils.formatTimestamp(s.timestamp)}</div>
        </div>
        <span class="hist-dur">${Utils.formatDuration(s.duration)}</span>
      </div>
    `;
  },

  _renderTodaySummary() {
    const today = Utils.today();
    const todaySessions = Sessions.getByDate(today);
    if (todaySessions.length === 0) {
      return `<p class="text-muted" style="font-size:.85rem">No sessions today yet.</p>`;
    }

    // Aggregate by subject
    const bySubject = {};
    todaySessions.forEach(s => {
      if (!bySubject[s.subjectId]) {
        bySubject[s.subjectId] = { name: s.subjectName, color: s.subjectColor, seconds: 0 };
      }
      bySubject[s.subjectId].seconds += s.duration;
    });

    return Object.values(bySubject).map(sv => `
      <div class="session-item">
        <div class="session-dot" style="background:${sv.color}"></div>
        <div class="session-info">
          <div class="session-subject">${Utils.escapeHtml(sv.name)}</div>
        </div>
        <span class="session-duration">${Utils.formatDuration(sv.seconds)}</span>
      </div>
    `).join('');
  },

  _refreshHistory() {
    const sessions = Sessions.getAll();
    const list = document.getElementById('historyList');
    if (!list) return;
    list.innerHTML = sessions.length === 0
      ? `<div class="history-empty">📭 No sessions yet.</div>`
      : sessions.slice(0, 30).map(s => this._renderHistItem(s)).join('');
  },

  _refreshTodaySummary() {
    const el = document.getElementById('todaySummaryContent');
    if (el) el.innerHTML = this._renderTodaySummary();
  },

  /* Called when navigating away from timer page */
  onLeave() {
    if (this._state === 'running') {
      this._pause();
      Utils.toast('Timer paused. Come back to resume!', 'info');
    }
  },
};
