/**
 * analytics.js
 * ──────────────────────────────────────────────────────
 * Analytics page — visual progress dashboard using
 * Chart.js for bar charts, plus progress cards and
 * per-subject study breakdowns.
 * ──────────────────────────────────────────────────────
 */

const AnalyticsPage = {
  render(container) {
    const subjects       = Subjects.getAll();
    const settings       = Settings.get();
    const allSessions    = Sessions.getAll();
    const totalPerSubj   = Sessions.totalPerSubject();
    const weekSecs       = Sessions.totalThisWeek();
    const todaySecs      = Sessions.totalSecondsToday();
    const dailyData      = Sessions.dailyTotals(7);

    // Total all-time seconds
    const totalSecs = allSessions.reduce((a, s) => a + s.duration, 0);

    // Longest single session
    const longestSession = allSessions.reduce((max, s) => s.duration > max ? s.duration : max, 0);

    // Active study days (unique dates with sessions)
    const uniqueDays = new Set(allSessions.map(s => s.date)).size;

    container.innerHTML = `
      <div class="section-header">
        <div>
          <div class="section-title"><span>📊</span> Analytics</div>
          <div class="section-subtitle">Your study progress at a glance</div>
        </div>
      </div>

      <!-- Top Stat Cards -->
      <div class="grid-4 mb-3">
        <div class="analytics-stat">
          <span class="as-value">${Utils.toHours(totalSecs)}h</span>
          <div class="as-label">Total Hours Studied</div>
        </div>
        <div class="analytics-stat">
          <span class="as-value" style="color:var(--accent)">${Utils.toHours(weekSecs)}h</span>
          <div class="as-label">This Week</div>
        </div>
        <div class="analytics-stat">
          <span class="as-value" style="color:var(--success)">${settings.streak}</span>
          <div class="as-label">Day Streak 🔥</div>
        </div>
        <div class="analytics-stat">
          <span class="as-value" style="color:var(--info)">${uniqueDays}</span>
          <div class="as-label">Study Days</div>
        </div>
      </div>

      <!-- Charts Row -->
      <div class="grid-2 mb-3">

        <!-- Daily Study Hours (last 7 days) Bar Chart -->
        <div class="chart-card">
          <div class="card-header">
            <div class="card-title"><span class="icon">📅</span> Daily Study (Last 7 Days)</div>
          </div>
          <canvas id="dailyChart"></canvas>
          ${allSessions.length === 0 ? `<div class="text-muted text-center" style="padding:2rem 0">No sessions yet.</div>` : ''}
        </div>

        <!-- Per-Subject Pie / Doughnut Chart -->
        <div class="chart-card">
          <div class="card-header">
            <div class="card-title"><span class="icon">🎯</span> Time Per Subject</div>
          </div>
          <canvas id="subjectChart"></canvas>
          ${subjects.length === 0 ? `<div class="text-muted text-center" style="padding:2rem 0">No subjects yet.</div>` : ''}
        </div>
      </div>

      <!-- Per-Subject Progress Bars -->
      <div class="card mb-3">
        <div class="card-header">
          <div class="card-title"><span class="icon">📚</span> Subject Breakdown</div>
          <span class="text-muted" style="font-size:.78rem">${Utils.pluralize(subjects.length, 'subject')}</span>
        </div>
        ${subjects.length === 0
          ? `<p class="text-muted">No subjects added yet.</p>`
          : this._renderSubjectBreakdown(subjects, totalPerSubj)
        }
      </div>

      <!-- Extra Stats Row -->
      <div class="grid-2 mb-3">

        <!-- Sessions breakdown -->
        <div class="card">
          <div class="card-title mb-2"><span class="icon">📋</span> Session Stats</div>
          <div style="display:flex; flex-direction:column; gap:.6rem">
            ${this._renderStatRow('Total Sessions',      allSessions.length,                   '🗂️')}
            ${this._renderStatRow('Today',               Utils.formatDuration(todaySecs),       '📅')}
            ${this._renderStatRow('Longest Session',     Utils.formatDuration(longestSession),  '🏆')}
            ${this._renderStatRow('Avg Session Length',  this._avgSessionDuration(allSessions), '⚖️')}
          </div>
        </div>

        <!-- Weekly goal -->
        <div class="card">
          <div class="card-title mb-2"><span class="icon">🎯</span> Weekly Goal</div>
          ${this._renderWeeklyGoal(weekSecs, settings.weeklyGoalHours)}
          <div style="margin-top:1rem">
            <label style="font-size:.82rem; color:var(--text-muted); font-weight:600; display:block; margin-bottom:.4rem">
              Update Goal (hrs/week)
            </label>
            <div class="flex gap-sm items-center">
              <input type="number" id="weeklyGoalInput" min="1" max="100"
                value="${settings.weeklyGoalHours || 20}"
                style="max-width:90px; text-align:center"
              />
              <button class="btn btn-primary btn-sm" id="saveGoalBtn">Save</button>
            </div>
          </div>
        </div>

      </div>
    `;

    // Initialize charts
    if (allSessions.length > 0) {
      this._initDailyChart(dailyData);
    }
    if (subjects.length > 0 && Object.keys(totalPerSubj).length > 0) {
      this._initSubjectChart(subjects, totalPerSubj);
    }

    // Save goal button
    document.getElementById('saveGoalBtn')?.addEventListener('click', () => {
      const val = parseInt(document.getElementById('weeklyGoalInput').value);
      if (!val || val < 1) { Utils.toast('Enter a valid goal (1–100 hrs)', 'warning'); return; }
      Settings.save({ weeklyGoalHours: val });
      Utils.toast(`Weekly goal set to ${val} hours! 🎯`, 'success');
      App.navigateTo('analytics'); // re-render
    });
  },

  /* ─── Charts ─── */

  _initDailyChart(dailyData) {
    const canvas = document.getElementById('dailyChart');
    if (!canvas || !window.Chart) return;

    const isDark = document.documentElement.dataset.theme === 'dark';
    const textColor = isDark ? '#94A3B8' : '#64748B';
    const gridColor = isDark ? '#334155' : '#E2E8F0';

    const labels = dailyData.map(d => {
      const dt = new Date(d.date + 'T00:00:00');
      return dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    });
    const data = dailyData.map(d => Math.round((d.totalSeconds / 3600) * 10) / 10);

    if (!window._chartInstances) window._chartInstances = {};
    window._chartInstances.daily = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Study Hours',
          data,
          backgroundColor: 'rgba(79,126,247,.75)',
          borderColor: '#4F7EF7',
          borderWidth: 2,
          borderRadius: 6,
          borderSkipped: false,
        }],
      },
      options: {
        responsive: true,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: ctx => `${ctx.parsed.y}h studied`,
            },
          },
        },
        scales: {
          x: {
            ticks: { color: textColor, font: { size: 11 } },
            grid: { color: gridColor },
          },
          y: {
            beginAtZero: true,
            ticks: {
              color: textColor,
              font: { size: 11 },
              callback: v => v + 'h',
            },
            grid: { color: gridColor },
          },
        },
      },
    });
  },

  _initSubjectChart(subjects, totalPerSubj) {
    const canvas = document.getElementById('subjectChart');
    if (!canvas || !window.Chart) return;

    // Only subjects that have been studied
    const studied = subjects.filter(s => totalPerSubj[s.id] > 0);
    if (studied.length === 0) return;

    const labels     = studied.map(s => s.name);
    const data       = studied.map(s => Math.round((totalPerSubj[s.id] / 3600) * 10) / 10);
    const colors     = studied.map(s => s.color || '#4F7EF7');

    if (!window._chartInstances) window._chartInstances = {};
    window._chartInstances.subject = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data,
          backgroundColor: colors.map(c => Utils.hexToRgba(c, .85)),
          borderColor: colors,
          borderWidth: 2,
          hoverOffset: 8,
        }],
      },
      options: {
        responsive: true,
        cutout: '60%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: document.documentElement.dataset.theme === 'dark' ? '#94A3B8' : '#64748B',
              font: { size: 11 },
              padding: 12,
              boxWidth: 12,
              boxHeight: 12,
            },
          },
          tooltip: {
            callbacks: {
              label: ctx => ` ${ctx.label}: ${ctx.parsed}h`,
            },
          },
        },
      },
    });
  },

  /* ─── Helpers ─── */

  _renderSubjectBreakdown(subjects, totalPerSubj) {
    const maxSecs = Math.max(...subjects.map(s => totalPerSubj[s.id] || 0), 1);
    return subjects.map(s => {
      const secs = totalPerSubj[s.id] || 0;
      const pct  = Math.round((secs / maxSecs) * 100);
      return `
        <div class="subject-progress-row">
          <div class="spr-name" title="${Utils.escapeHtml(s.name)}">${Utils.escapeHtml(s.name)}</div>
          <div class="spr-bar">
            <div class="progress-bar-wrap" style="height:10px">
              <div class="progress-bar-fill" style="width:${pct}%; background:${s.color || 'var(--primary)'}"></div>
            </div>
          </div>
          <div class="spr-hrs">${Utils.formatDuration(secs)}</div>
        </div>
      `;
    }).join('');
  },

  _renderStatRow(label, value, icon) {
    return `
      <div class="flex justify-between items-center" style="padding:.5rem .7rem; background:var(--bg); border-radius:8px">
        <span style="font-size:.85rem; color:var(--text-secondary);">${icon} ${label}</span>
        <span style="font-weight:700; font-size:.9rem; color:var(--text-primary)">${value}</span>
      </div>
    `;
  },

  _renderWeeklyGoal(weekSecs, goalHours) {
    const goalSecs = (goalHours || 20) * 3600;
    const pct = Math.min(100, Math.round((weekSecs / goalSecs) * 100));
    const weekHours = Utils.toHours(weekSecs);
    return `
      <div style="text-align:center; margin-bottom:.75rem">
        <div style="font-size:2.2rem; font-weight:800; color:var(--primary)">${pct}%</div>
        <div style="font-size:.82rem; color:var(--text-muted)">${weekHours}h of ${goalHours}h goal</div>
      </div>
      <div class="progress-bar-wrap">
        <div class="progress-bar-fill" style="width:${pct}%"></div>
      </div>
      ${pct >= 100 ? `<p style="text-align:center;margin-top:.5rem;font-size:.85rem;color:var(--success);font-weight:700">🎉 Goal achieved this week!</p>` : ''}
    `;
  },

  _avgSessionDuration(sessions) {
    if (sessions.length === 0) return '—';
    const avg = sessions.reduce((a, s) => a + s.duration, 0) / sessions.length;
    return Utils.formatDuration(Math.round(avg));
  },
};
