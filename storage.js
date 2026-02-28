/**
 * storage.js
 * ──────────────────────────────────────────────────────
 * Centralized LocalStorage helper layer for StudyAI.
 * All data is serialized as JSON and grouped by key.
 *
 * Schema:
 *   studyai_subjects   → Subject[]
 *   studyai_sessions   → Session[]
 *   studyai_settings   → Settings object
 *   studyai_schedule   → GeneratedSchedule object
 * ──────────────────────────────────────────────────────
 */

const KEYS = {
  SUBJECTS: 'studyai_subjects',
  SESSIONS: 'studyai_sessions',
  SETTINGS: 'studyai_settings',
  SCHEDULE: 'studyai_schedule',
};

/* ─── Generic helpers ─── */
function _get(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    console.error('[Storage] Read error:', key, e);
    return null;
  }
}

function _set(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.error('[Storage] Write error:', key, e);
  }
}

/* ════════════════════════════════
   SETTINGS
════════════════════════════════ */
const Settings = {
  /**
   * Default settings for first-time users.
   */
  defaults() {
    return {
      studentName: 'Student',
      weeklyGoalHours: 20,
      darkMode: false,
      streak: 0,
      lastStudyDate: null,   // ISO date string 'YYYY-MM-DD'
      setupComplete: false,
    };
  },

  get() {
    return Object.assign({}, this.defaults(), _get(KEYS.SETTINGS) || {});
  },

  save(updates) {
    const current = this.get();
    _set(KEYS.SETTINGS, Object.assign(current, updates));
  },

  /**
   * Update the study streak.
   * Rules:
   *   - Same day → no change
   *   - Consecutive day → streak + 1
   *   - Gap > 1 day → streak reset to 1
   */
  updateStreak() {
    const settings = this.get();
    const today = new Date().toISOString().split('T')[0];

    if (!settings.lastStudyDate) {
      this.save({ streak: 1, lastStudyDate: today });
      return;
    }
    if (settings.lastStudyDate === today) return; // already counted today

    const last = new Date(settings.lastStudyDate);
    const now  = new Date(today);
    const diffDays = Math.round((now - last) / 86400000);

    if (diffDays === 1) {
      this.save({ streak: settings.streak + 1, lastStudyDate: today });
    } else {
      this.save({ streak: 1, lastStudyDate: today });
    }
  },
};

/* ════════════════════════════════
   SUBJECTS
════════════════════════════════ */
const Subjects = {
  getAll() {
    return _get(KEYS.SUBJECTS) || [];
  },

  getById(id) {
    return this.getAll().find(s => s.id === id) || null;
  },

  /**
   * Add a new subject.
   * @param {Object} data - { name, difficulty, color, topics, deadline }
   * @returns {Subject} The newly created subject.
   */
  add(data) {
    const all = this.getAll();
    const subject = {
      id:         Utils.uuid(),
      name:       data.name.trim(),
      difficulty: data.difficulty || 'Medium',
      color:      data.color || '#4F7EF7',
      topics:     (data.topics || []).filter(Boolean),
      deadline:   data.deadline || null,
      createdAt:  Date.now(),
    };
    all.push(subject);
    _set(KEYS.SUBJECTS, all);
    return subject;
  },

  /**
   * Update an existing subject by id.
   */
  update(id, updates) {
    const all = this.getAll();
    const idx = all.findIndex(s => s.id === id);
    if (idx === -1) return null;
    all[idx] = Object.assign({}, all[idx], updates, { id }); // preserve id
    _set(KEYS.SUBJECTS, all);
    return all[idx];
  },

  /**
   * Delete a subject and all its sessions.
   */
  delete(id) {
    const all = this.getAll().filter(s => s.id !== id);
    _set(KEYS.SUBJECTS, all);
    // Cascade delete sessions
    const sessions = Sessions.getAll().filter(s => s.subjectId !== id);
    _set(KEYS.SESSIONS, sessions);
  },

  count() {
    return this.getAll().length;
  },
};

/* ════════════════════════════════
   SESSIONS (Study History)
════════════════════════════════ */
const Sessions = {
  getAll() {
    return _get(KEYS.SESSIONS) || [];
  },

  /**
   * Save a completed study session.
   * @param {Object} s - { subjectId, subjectName, subjectColor, duration (seconds), note }
   */
  save(s) {
    const all = this.getAll();
    const today = new Date().toISOString().split('T')[0];
    const session = {
      id:           Utils.uuid(),
      subjectId:    s.subjectId,
      subjectName:  s.subjectName,
      subjectColor: s.subjectColor || '#4F7EF7',
      duration:     s.duration,   // in seconds
      note:         s.note || '',
      date:         today,
      timestamp:    Date.now(),
    };
    all.unshift(session); // newest first
    _set(KEYS.SESSIONS, all);
    Settings.updateStreak();
    return session;
  },

  /**
   * Get sessions for a specific date (YYYY-MM-DD).
   */
  getByDate(dateStr) {
    return this.getAll().filter(s => s.date === dateStr);
  },

  /**
   * Total seconds studied on a given date.
   */
  totalSecondsToday() {
    const today = new Date().toISOString().split('T')[0];
    return this.getByDate(today).reduce((acc, s) => acc + s.duration, 0);
  },

  /**
   * Total seconds per subject (all time).
   * Returns { subjectId: totalSeconds }
   */
  totalPerSubject() {
    const map = {};
    this.getAll().forEach(s => {
      map[s.subjectId] = (map[s.subjectId] || 0) + s.duration;
    });
    return map;
  },

  /**
   * Total seconds per subject per day (last N days).
   * Returns array of { date, subjects: { subjectId: seconds } }
   */
  dailyTotals(days = 7) {
    const result = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const daySessions = this.getByDate(dateStr);
      const subjects = {};
      daySessions.forEach(s => {
        subjects[s.subjectId] = (subjects[s.subjectId] || 0) + s.duration;
      });
      result.push({ date: dateStr, totalSeconds: daySessions.reduce((a, s) => a + s.duration, 0), subjects });
    }
    return result;
  },

  /**
   * Total study seconds this week (Mon–Sun).
   */
  totalThisWeek() {
    const all = this.getAll();
    const today = new Date();
    const monday = new Date(today);
    monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
    monday.setHours(0,0,0,0);
    return all
      .filter(s => new Date(s.timestamp) >= monday)
      .reduce((acc, s) => acc + s.duration, 0);
  },

  delete(id) {
    _set(KEYS.SESSIONS, this.getAll().filter(s => s.id !== id));
  },
};

/* ════════════════════════════════
   SCHEDULE (AI-generated)
════════════════════════════════ */
const Schedule = {
  get() {
    return _get(KEYS.SCHEDULE);
  },

  save(schedule) {
    _set(KEYS.SCHEDULE, schedule);
  },

  clear() {
    _set(KEYS.SCHEDULE, null);
  },
};
