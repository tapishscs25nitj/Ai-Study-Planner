/**
 * subjects.js
 * ──────────────────────────────────────────────────────
 * Subjects page — full CRUD for subjects.
 * Displays subject cards with difficulty, color,
 * study hours, topics, and deadline info.
 * ──────────────────────────────────────────────────────
 */

const SubjectsPage = {
  render(container) {
    const subjects = Subjects.getAll();
    const totalPerSubject = Sessions.totalPerSubject();

    container.innerHTML = `
      <!-- Header -->
      <div class="section-header">
        <div>
          <div class="section-title"><span>📖</span> My Subjects</div>
          <div class="section-subtitle">${Utils.pluralize(subjects.length, 'subject')} total</div>
        </div>
        <button class="btn btn-primary" id="addSubjectBtn">
          + Add Subject
        </button>
      </div>

      <!-- Difficulty Filter -->
      <div class="flex gap-sm mb-2" style="flex-wrap:wrap" id="filterBar">
        <button class="btn btn-sm btn-primary filter-btn active" data-filter="all">All</button>
        <button class="btn btn-sm btn-ghost filter-btn" data-filter="Hard">😤 Hard</button>
        <button class="btn btn-sm btn-ghost filter-btn" data-filter="Medium">😐 Medium</button>
        <button class="btn btn-sm btn-ghost filter-btn" data-filter="Easy">😊 Easy</button>
      </div>

      <!-- Subject Cards Grid -->
      <div class="grid-auto" id="subjectsGrid">
        ${subjects.length === 0 ? this._renderEmpty() : subjects.map(s => this._renderCard(s, totalPerSubject[s.id] || 0)).join('')}
      </div>
    `;

    // Add Subject button
    document.getElementById('addSubjectBtn').addEventListener('click', () => SubjectModal.open('add'));

    // Filter buttons
    Utils.$$('.filter-btn', document.getElementById('filterBar')).forEach(btn => {
      btn.addEventListener('click', () => {
        Utils.$$('.filter-btn').forEach(b => b.className = 'btn btn-sm btn-ghost filter-btn');
        btn.className = 'btn btn-sm btn-primary filter-btn active';
        this._applyFilter(btn.dataset.filter, totalPerSubject);
      });
    });

    // Wire card action buttons
    this._wireCardButtons();
  },

  _renderEmpty() {
    return `
      <div class="subjects-empty" style="grid-column:1/-1">
        <div class="empty-icon">📚</div>
        <p>No subjects yet.</p>
        <p class="text-muted">Add your first subject to start planning your studies!</p>
        <button class="btn btn-primary mt-2" id="emptyAddBtn">+ Add Your First Subject</button>
      </div>
    `;
  },

  _renderCard(subject, studiedSeconds) {
    const diffClass  = Utils.difficultyClass(subject.difficulty);
    const daysLeft   = Utils.daysUntil(subject.deadline);
    const deadlineLabel = daysLeft !== null
      ? (daysLeft === 0 ? '⚠️ Due today' : daysLeft < 0 ? `⚠️ Overdue by ${Math.abs(daysLeft)}d` : `📅 ${daysLeft}d until exam`)
      : null;

    const topics = (subject.topics || []).slice(0, 5);
    const extraTopics = (subject.topics || []).length - 5;

    return `
      <div class="subject-card" data-id="${subject.id}">
        <div class="subject-card-accent" style="background:${subject.color || '#4F7EF7'}"></div>

        <div class="subject-header">
          <div class="flex gap-sm items-center">
            <div class="subject-icon" style="background:${Utils.hexToRgba(subject.color || '#4F7EF7', .15)}">
              ${this._subjectEmoji(subject.difficulty)}
            </div>
            <div>
              <div class="subject-name">${Utils.escapeHtml(subject.name)}</div>
              <span class="diff-badge ${diffClass}">
                ${Utils.difficultyLabel(subject.difficulty)}
              </span>
            </div>
          </div>
          <div class="subject-actions">
            <button class="icon-btn edit-btn" data-id="${subject.id}" title="Edit">✏️</button>
            <button class="icon-btn delete delete-btn" data-id="${subject.id}" title="Delete">🗑️</button>
          </div>
        </div>

        <!-- Topics -->
        ${topics.length > 0 ? `
          <div class="topics-list">
            ${topics.map(t => `<span class="topic-chip">${Utils.escapeHtml(t)}</span>`).join('')}
            ${extraTopics > 0 ? `<span class="topic-chip" style="background:var(--border);color:var(--text-muted)">+${extraTopics} more</span>` : ''}
          </div>
        ` : ''}

        <!-- Stats -->
        <div class="subject-stats mt-1">
          <span class="subject-stat">⏱️ ${Utils.formatDuration(studiedSeconds)} studied</span>
          ${deadlineLabel ? `<span class="subject-stat" style="color:${daysLeft !== null && daysLeft <= 3 ? 'var(--danger)' : 'var(--text-muted)'}">${deadlineLabel}</span>` : ''}
        </div>

        <!-- Progress bar (vs weekly target) -->
        ${this._renderSubjectProgress(subject, studiedSeconds)}

        <!-- Quick Study Button -->
        <button class="btn btn-sm btn-ghost mt-1 study-quick-btn" data-id="${subject.id}" style="width:100%; margin-top:.7rem; border-color:${subject.color}; color:${subject.color}">
          ▶ Study Now
        </button>
      </div>
    `;
  },

  _renderSubjectProgress(subject, studiedSeconds) {
    // Weekly target based on difficulty
    const targets = { Hard: 6 * 3600, Medium: 3 * 3600, Easy: 1.5 * 3600 };
    const target = targets[subject.difficulty] || 3 * 3600;
    const pct = Math.min(100, Math.round((studiedSeconds / target) * 100));

    return `
      <div class="mt-1">
        <div style="font-size:.72rem; color:var(--text-muted); margin-bottom:.25rem">
          Weekly target: ${Math.round(pct)}%
        </div>
        <div class="progress-bar-wrap" style="height:5px">
          <div class="progress-bar-fill" style="width:${pct}%; background:${subject.color || 'var(--primary)'}"></div>
        </div>
      </div>
    `;
  },

  _subjectEmoji(difficulty) {
    return { Easy: '📗', Medium: '📘', Hard: '📕' }[difficulty] || '📚';
  },

  _wireCardButtons() {
    // Edit buttons
    Utils.$$('.edit-btn').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const subject = Subjects.getById(btn.dataset.id);
        if (subject) SubjectModal.open('edit', subject);
      });
    });

    // Delete buttons
    Utils.$$('.delete-btn').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const subject = Subjects.getById(btn.dataset.id);
        if (!subject) return;
        if (confirm(`Delete "${subject.name}"? All study sessions for this subject will also be removed.`)) {
          Subjects.delete(btn.dataset.id);
          Utils.toast(`"${subject.name}" deleted.`, 'info');
          App.navigateTo('subjects');
        }
      });
    });

    // Quick study now
    Utils.$$('.study-quick-btn').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        // Navigate to timer and pre-select this subject
        TimerPage.preSelectSubjectId = btn.dataset.id;
        App.navigateTo('timer');
      });
    });

    // Empty state add button
    document.getElementById('emptyAddBtn')?.addEventListener('click', () => SubjectModal.open('add'));
  },

  _applyFilter(filter, totalPerSubject) {
    const subjects = filter === 'all'
      ? Subjects.getAll()
      : Subjects.getAll().filter(s => s.difficulty === filter);

    const grid = document.getElementById('subjectsGrid');
    if (subjects.length === 0) {
      grid.innerHTML = `<div class="subjects-empty" style="grid-column:1/-1">
        <div class="empty-icon">🔍</div>
        <p>No ${filter === 'all' ? '' : filter + ' '}subjects found.</p>
      </div>`;
      return;
    }
    grid.innerHTML = subjects.map(s => this._renderCard(s, totalPerSubject[s.id] || 0)).join('');
    this._wireCardButtons();
  },
};
