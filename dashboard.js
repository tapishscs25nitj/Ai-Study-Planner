/**
 * dashboard.js
 * ──────────────────────────────────────────────────────
 * Dashboard page — shows welcome banner, daily stats,
 * upcoming subjects/deadlines, recent sessions, weekly
 * goal progress, and daily motivational quote.
 * ──────────────────────────────────────────────────────
 */

const DashboardPage = {
  render(container) {
    const settings     = Settings.get();
    const subjects     = Subjects.getAll();
    const todaySecs    = Sessions.totalSecondsToday();
    const weekSecs     = Sessions.totalThisWeek();
    const recentSess   = Sessions.getAll().slice(0, 5);
    const goalSecs     = (settings.weeklyGoalHours || 20) * 3600;
    const goalPct      = Math.min(100, Math.round((weekSecs / goalSecs) * 100));
    const quote        = Utils.dailyQuote();

    // ── Upcoming subjects (sorted by deadline, soonest first) ──
    const upcoming = subjects
      .filter(s => s.deadline)
      .map(s => ({ ...s, daysLeft: Utils.daysUntil(s.deadline) }))
      .filter(s => s.daysLeft >= 0)
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, 4);

    // If no deadlines, show all subjects as "active" tasks
    const taskList = upcoming.length > 0 ? upcoming : subjects.slice(0, 4);

    container.innerHTML = `
      <!-- Welcome Banner -->
      <div class="welcome-banner">
        <div class="welcome-text">
          <div class="welcome-greeting">
            Welcome back, ${Utils.escapeHtml(settings.studentName || 'Student')}! 👋
          </div>
          <div class="welcome-sub">
            ${this._getMotivationalGreeting(settings.streak)}</div>
        </div>
        <div class="welcome-emoji">${this._getDayEmoji()}</div>
      </div>

      <!-- Motivational Quote -->
      <div class="quote-card mb-2">
        <span class="quote-icon">💡</span>
        <div>
          <div class="quote-text">"${Utils.escapeHtml(quote.text)}"</div>
          <div class="quote-author">— ${Utils.escapeHtml(quote.author)}</div>
        </div>
      </div>

      <!-- Stats Row -->
      <div class="grid-4 mb-3">
        <div class="stat-card">
          <div class="stat-icon blue">📅</div>
          <div>
            <div class="stat-value">${Utils.formatDuration(todaySecs) || '0m'}</div>
            <div class="stat-label">Studied Today</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon orange">📖</div>
          <div>
            <div class="stat-value">${subjects.length}</div>
            <div class="stat-label">Active Subjects</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon green">⏱️</div>
          <div>
            <div class="stat-value">${Utils.toHours(weekSecs)}h</div>
            <div class="stat-label">This Week</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon purple">🔥</div>
          <div>
            <div class="stat-value">${settings.streak}</div>
            <div class="stat-label">Day Streak</div>
          </div>
        </div>
      </div>

      <!-- Main Grid: Tasks + Sessions -->
      <div class="grid-2 mb-3">

        <!-- Upcoming Tasks / Subjects -->
        <div class="card">
          <div class="card-header">
            <div class="card-title"><span class="icon">📋</span> Upcoming Tasks</div>
            <button class="btn btn-sm btn-ghost" id="dashAddSubjectBtn">+ Add</button>
          </div>
          ${taskList.length === 0
            ? `<div class="subjects-empty">
                <div class="empty-icon">📚</div>
                <p>No subjects yet.<br/>Add your first subject to get started!</p>
               </div>`
            : `<div class="tasks-list">${taskList.map(s => this._renderTaskItem(s)).join('')}</div>`
          }
        </div>

        <!-- Recent Sessions -->
        <div class="card">
          <div class="card-header">
            <div class="card-title"><span class="icon">🕐</span> Recent Sessions</div>
            <button class="btn btn-sm btn-primary" id="dashStartTimerBtn">Start Study</button>
          </div>
          ${recentSess.length === 0
            ? `<div class="history-empty">No study sessions yet.<br/>Start tracking your study time!</div>`
            : recentSess.map(s => this._renderSession(s)).join('')
          }
        </div>
      </div>

      <!-- Weekly Goal Progress -->
      <div class="card mb-3">
        <div class="card-header">
          <div class="card-title"><span class="icon">🎯</span> Weekly Goal Progress</div>
          <span class="text-muted">${Utils.toHours(weekSecs)}h / ${settings.weeklyGoalHours}h</span>
        </div>
        <div class="progress-bar-wrap">
          <div class="progress-bar-fill" style="width: ${goalPct}%"></div>
        </div>
        <div class="goal-meta">
          <span>${goalPct}% of your weekly goal achieved</span>
          <span class="goal-pct">${goalPct >= 100 ? '🎉 Goal reached!' : `${settings.weeklyGoalHours - Utils.toHours(weekSecs)} hours remaining`}</span>
        </div>
      </div>

      <!-- Quick Actions -->
      <div class="card">
        <div class="card-title mb-2"><span class="icon">⚡</span> Quick Actions</div>
        <div class="flex gap-md" style="flex-wrap:wrap">
          <button class="btn btn-primary" id="qaStudyNow">⏱️ Study Now</button>
          <button class="btn btn-accent" id="qaAISchedule">🤖 Generate Schedule</button>
          <button class="btn btn-ghost" id="qaAddSubject">📖 Add Subject</button>
          <button class="btn btn-ghost" id="qaViewAnalytics">📊 View Analytics</button>
        </div>
      </div>
    `;

    // Wire quick-action buttons
    document.getElementById('dashAddSubjectBtn')?.addEventListener('click', () => SubjectModal.open('add'));
    document.getElementById('dashStartTimerBtn')?.addEventListener('click', () => App.navigateTo('timer'));
    document.getElementById('qaStudyNow')?.addEventListener('click',      () => App.navigateTo('timer'));
    document.getElementById('qaAISchedule')?.addEventListener('click',    () => App.navigateTo('schedule'));
    document.getElementById('qaAddSubject')?.addEventListener('click',    () => SubjectModal.open('add'));
    document.getElementById('qaViewAnalytics')?.addEventListener('click', () => App.navigateTo('analytics'));
  },

  _renderTaskItem(subject) {
    const diffClass  = Utils.difficultyClass(subject.difficulty);
    const daysLeft   = Utils.daysUntil(subject.deadline);
    const daysLabel  = daysLeft !== null
      ? (daysLeft === 0 ? '⚠️ Due today' : daysLeft < 0 ? 'Overdue' : `${daysLeft}d left`)
      : 'No deadline';

    return `
      <div class="task-item" style="border-left-color: ${subject.color || '#4F7EF7'}">
        <div>
          <div class="task-name">${Utils.escapeHtml(subject.name)}</div>
          <div class="task-meta">${Utils.escapeHtml(daysLabel)}</div>
        </div>
        <span class="task-badge ${diffClass}">${subject.difficulty}</span>
      </div>
    `;
  },

  _renderSession(s) {
    return `
      <div class="session-item">
        <div class="session-dot" style="background:${s.subjectColor || '#4F7EF7'}"></div>
        <div class="session-info">
          <div class="session-subject">${Utils.escapeHtml(s.subjectName)}</div>
          <div class="session-time">${Utils.formatTimestamp(s.timestamp)}</div>
        </div>
        <span class="session-duration">${Utils.formatDuration(s.duration)}</span>
      </div>
    `;
  },

  _getDayEmoji() {
    const hour = new Date().getHours();
    if (hour < 6)  return '🌙';
    if (hour < 12) return '🌅';
    if (hour < 18) return '☀️';
    if (hour < 21) return '🌆';
    return '🌙';
  },

  _getMotivationalGreeting(streak) {
    if (streak >= 7)  return `🔥 Amazing! You're on a ${streak}-day streak!`;
    if (streak >= 3)  return `💪 Keep it up! ${streak} days in a row!`;
    if (streak === 1) return "Great start! Study every day to build your streak.";
    return "Ready to learn something new today?";
  },
};
