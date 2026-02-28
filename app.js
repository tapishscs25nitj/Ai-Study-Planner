/**
 * app.js
 * ──────────────────────────────────────────────────────
 * Main application controller for StudyAI.
 * Handles: initialization, routing, sidebar, dark mode,
 * subject modal wiring, profile updates.
 * ──────────────────────────────────────────────────────
 */

/* ─── Page registry ─── */
const PAGES = {
  dashboard: { title: 'Dashboard',    render: DashboardPage.render.bind(DashboardPage) },
  subjects:  { title: 'Subjects',     render: SubjectsPage.render.bind(SubjectsPage) },
  timer:     { title: 'Study Timer',  render: TimerPage.render.bind(TimerPage) },
  schedule:  { title: 'AI Schedule',  render: SchedulePage.render.bind(SchedulePage) },
  analytics: { title: 'Analytics',    render: AnalyticsPage.render.bind(AnalyticsPage) },
};

/* ─── App state ─── */
const App = {
  currentPage: 'dashboard',
  settings: null,

  /* ════════════════════════════════
     INIT
  ════════════════════════════════ */
  init() {
    this.settings = Settings.get();

    // Apply dark mode early to prevent flash
    this.applyTheme(this.settings.darkMode);

    // Update header elements
    this.updateTopbar();
    this.updateProfile();

    // Wire sidebar navigation
    this.wireSidebar();

    // Wire dark mode toggle
    this.wireDarkMode();

    // Wire subject modal (shared across pages)
    SubjectModal.init();

    // Show first-time setup if not done
    if (!this.settings.setupComplete) {
      this.showSetupModal();
    } else {
      this.navigateTo('dashboard');
    }
  },

  /* ════════════════════════════════
     ROUTING
  ════════════════════════════════ */
  navigateTo(pageId) {
    if (!PAGES[pageId]) return;

    // Stop timer if navigating away
    if (this.currentPage === 'timer' && pageId !== 'timer') {
      TimerPage.onLeave && TimerPage.onLeave();
    }

    this.currentPage = pageId;
    const page = PAGES[pageId];

    // Update active nav link
    Utils.$$('.nav-link').forEach(a => {
      a.classList.toggle('active', a.dataset.page === pageId);
    });

    // Update topbar title
    document.getElementById('pageTitle').textContent = page.title;

    // Destroy any existing Chart.js instances before re-render
    if (window._chartInstances) {
      Object.values(window._chartInstances).forEach(c => { try { c.destroy(); } catch(e) {} });
      window._chartInstances = {};
    }

    // Render the page
    const container = document.getElementById('pageContent');
    container.innerHTML = '';
    page.render(container);

    // Close mobile sidebar after navigation
    this.closeSidebar();

    // Smooth scroll to top
    container.parentElement.scrollTo({ top: 0, behavior: 'smooth' });
  },

  /* ════════════════════════════════
     SIDEBAR
  ════════════════════════════════ */
  wireSidebar() {
    const sidebar  = document.getElementById('sidebar');
    const overlay  = document.getElementById('sidebarOverlay');
    const menuBtn  = document.getElementById('menuBtn');
    const closeBtn = document.getElementById('sidebarCloseBtn');

    menuBtn.addEventListener('click', () => this.openSidebar());
    closeBtn.addEventListener('click', () => this.closeSidebar());
    overlay.addEventListener('click', () => this.closeSidebar());

    // Nav link clicks
    Utils.$$('.nav-link').forEach(link => {
      link.addEventListener('click', e => {
        e.preventDefault();
        this.navigateTo(link.dataset.page);
      });
    });
  },

  openSidebar() {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('sidebarOverlay').classList.add('open');
  },

  closeSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarOverlay').classList.remove('open');
  },

  /* ════════════════════════════════
     DARK MODE
  ════════════════════════════════ */
  wireDarkMode() {
    document.getElementById('darkModeBtn').addEventListener('click', () => {
      const isDark = document.documentElement.dataset.theme === 'dark';
      this.applyTheme(!isDark);
      Settings.save({ darkMode: !isDark });
      this.settings = Settings.get();

      // If analytics chart is visible, re-render to pick up new colors
      if (this.currentPage === 'analytics') {
        this.navigateTo('analytics');
      }
    });
  },

  applyTheme(isDark) {
    document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
  },

  /* ════════════════════════════════
     TOPBAR
  ════════════════════════════════ */
  updateTopbar() {
    const settings = Settings.get();

    // Streak badge
    document.getElementById('streakCount').textContent = settings.streak;

    // Current date
    const dateEl = document.getElementById('currentDate');
    if (dateEl) {
      dateEl.textContent = new Date().toLocaleDateString('en-US', {
        weekday: 'long', month: 'long', day: 'numeric'
      });
      dateEl.style.display = 'block';
    }
  },

  /* ════════════════════════════════
     PROFILE
  ════════════════════════════════ */
  updateProfile() {
    const settings = Settings.get();
    const name = settings.studentName || 'Student';
    document.getElementById('profileName').textContent = name;
    document.getElementById('avatarInitials').textContent = Utils.initials(name);
  },

  /* ════════════════════════════════
     FIRST-TIME SETUP MODAL
  ════════════════════════════════ */
  showSetupModal() {
    const backdrop = document.getElementById('nameModalBackdrop');
    backdrop.classList.add('open');

    document.getElementById('setupSaveBtn').addEventListener('click', () => {
      const nameInput = document.getElementById('setupName');
      const goalInput = document.getElementById('setupGoal');
      const name = nameInput.value.trim() || 'Student';
      const goal = parseInt(goalInput.value) || 20;

      Settings.save({ studentName: name, weeklyGoalHours: goal, setupComplete: true });
      this.settings = Settings.get();

      backdrop.classList.remove('open');
      this.updateProfile();
      this.updateTopbar();
      this.navigateTo('dashboard');
      Utils.toast(`Welcome to StudyAI, ${name}! 🎉`, 'success');
    });

    // Allow pressing Enter
    document.getElementById('setupName').addEventListener('keydown', e => {
      if (e.key === 'Enter') document.getElementById('setupSaveBtn').click();
    });
  },
};

/* ════════════════════════════════
   SUBJECT MODAL (shared singleton)
   handles Add + Edit for subjects
════════════════════════════════ */
const SubjectModal = {
  mode: 'add', // 'add' | 'edit'
  editId: null,

  init() {
    const backdrop   = document.getElementById('subjectModalBackdrop');
    const closeBtn   = document.getElementById('subjectModalClose');
    const cancelBtn  = document.getElementById('subjectModalCancel');
    const form       = document.getElementById('subjectForm');

    closeBtn.addEventListener('click',  () => this.close());
    cancelBtn.addEventListener('click', () => this.close());
    backdrop.addEventListener('click', e => { if (e.target === backdrop) this.close(); });

    // Difficulty selector
    Utils.$$('.diff-btn', document.getElementById('difficultySelectorAdd')).forEach(btn => {
      btn.addEventListener('click', () => {
        Utils.$$('.diff-btn', document.getElementById('difficultySelectorAdd')).forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById('subjectDifficulty').value = btn.dataset.diff;
      });
    });

    // Color picker
    Utils.$$('.color-dot', document.getElementById('colorPicker')).forEach(dot => {
      dot.addEventListener('click', () => {
        Utils.$$('.color-dot', document.getElementById('colorPicker')).forEach(d => d.classList.remove('active'));
        dot.classList.add('active');
        document.getElementById('subjectColor').value = dot.dataset.color;
      });
    });

    // Form submit
    form.addEventListener('submit', e => {
      e.preventDefault();
      this.handleSubmit();
    });
  },

  open(mode = 'add', subject = null) {
    this.mode = mode;
    this.editId = subject ? subject.id : null;

    const titleEl  = document.getElementById('subjectModalTitle');
    const submitEl = document.getElementById('subjectModalSubmit');
    const form     = document.getElementById('subjectForm');

    // Reset form
    form.reset();
    document.getElementById('subjectNameError').textContent = '';

    if (mode === 'edit' && subject) {
      titleEl.textContent  = 'Edit Subject';
      submitEl.textContent = 'Save Changes';

      document.getElementById('subjectId').value       = subject.id;
      document.getElementById('subjectName').value     = subject.name;
      document.getElementById('subjectDifficulty').value = subject.difficulty;
      document.getElementById('subjectTopics').value   = (subject.topics || []).join(', ');
      document.getElementById('subjectDeadline').value = subject.deadline || '';
      document.getElementById('subjectColor').value    = subject.color || '#4F7EF7';

      // Sync difficulty buttons
      Utils.$$('.diff-btn', document.getElementById('difficultySelectorAdd')).forEach(btn => {
        btn.classList.toggle('active', btn.dataset.diff === subject.difficulty);
      });

      // Sync color dots
      Utils.$$('.color-dot', document.getElementById('colorPicker')).forEach(dot => {
        dot.classList.toggle('active', dot.dataset.color === subject.color);
      });
    } else {
      titleEl.textContent  = 'Add Subject';
      submitEl.textContent = 'Add Subject';
      document.getElementById('subjectDifficulty').value = 'Medium';
      document.getElementById('subjectColor').value = '#4F7EF7';

      // Reset defaults
      Utils.$$('.diff-btn', document.getElementById('difficultySelectorAdd')).forEach(btn => {
        btn.classList.toggle('active', btn.dataset.diff === 'Medium');
      });
      Utils.$$('.color-dot', document.getElementById('colorPicker')).forEach((dot, i) => {
        dot.classList.toggle('active', i === 0);
      });
    }

    document.getElementById('subjectModalBackdrop').classList.add('open');
    setTimeout(() => document.getElementById('subjectName').focus(), 100);
  },

  close() {
    document.getElementById('subjectModalBackdrop').classList.remove('open');
  },

  handleSubmit() {
    const name = document.getElementById('subjectName').value.trim();
    const errEl = document.getElementById('subjectNameError');

    if (!name) {
      errEl.textContent = 'Subject name is required.';
      document.getElementById('subjectName').focus();
      return;
    }
    errEl.textContent = '';

    const data = {
      name,
      difficulty: document.getElementById('subjectDifficulty').value || 'Medium',
      color:      document.getElementById('subjectColor').value || '#4F7EF7',
      topics:     document.getElementById('subjectTopics').value
                    .split(',').map(t => t.trim()).filter(Boolean),
      deadline:   document.getElementById('subjectDeadline').value || null,
    };

    if (this.mode === 'edit' && this.editId) {
      Subjects.update(this.editId, data);
      Utils.toast('Subject updated! ✏️', 'success');
    } else {
      Subjects.add(data);
      Utils.toast('Subject added! 📚', 'success');
    }

    this.close();

    // Re-render current page if it shows subjects
    if (App.currentPage === 'subjects') App.navigateTo('subjects');
    if (App.currentPage === 'dashboard') App.navigateTo('dashboard');
  },
};

/* ─── Boot the application ─── */
document.addEventListener('DOMContentLoaded', () => App.init());
