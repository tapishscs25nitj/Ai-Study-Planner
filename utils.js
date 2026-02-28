/**
 * utils.js
 * ──────────────────────────────────────────────────────
 * Shared utility functions for StudyAI.
 * Includes: UUID, time formatting, toast notifications,
 * date helpers, color utilities, and motivational quotes.
 * ──────────────────────────────────────────────────────
 */

const Utils = {
  /* ─── UUID (RFC 4122 v4 compatible) ─── */
  uuid() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = (Math.random() * 16) | 0;
      return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    });
  },

  /* ─── Time Formatting ─── */

  /**
   * Format seconds → "HH:MM:SS"
   */
  formatTime(seconds) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) {
      return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
    }
    return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  },

  /**
   * Format seconds → human readable "Xh Ym" or "Ym Zs"
   */
  formatDuration(seconds) {
    if (!seconds || seconds < 1) return '0m';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0 && m > 0) return `${h}h ${m}m`;
    if (h > 0)           return `${h}h`;
    if (m > 0 && s > 0)  return `${m}m ${s}s`;
    if (m > 0)           return `${m}m`;
    return `${s}s`;
  },

  /**
   * Convert seconds to decimal hours (e.g., 5400 → 1.5)
   */
  toHours(seconds) {
    return Math.round((seconds / 3600) * 10) / 10;
  },

  /* ─── Date Helpers ─── */

  /**
   * Returns today's date as "YYYY-MM-DD".
   */
  today() {
    return new Date().toISOString().split('T')[0];
  },

  /**
   * Format a date string → "Mon, Feb 27"
   */
  formatDate(dateStr) {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  },

  /**
   * Format timestamp → "Feb 27, 10:30 AM"
   */
  formatTimestamp(ts) {
    const d = new Date(ts);
    return d.toLocaleString('en-US', {
      month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  },

  /**
   * Days until a deadline date string ("YYYY-MM-DD").
   * Returns null if no deadline.
   */
  daysUntil(dateStr) {
    if (!dateStr) return null;
    const target = new Date(dateStr + 'T00:00:00');
    const todayStart = new Date();
    todayStart.setHours(0,0,0,0);
    return Math.ceil((target - todayStart) / 86400000);
  },

  /**
   * Get the full name of a weekday index (0=Mon).
   */
  weekdayName(idx) {
    return ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'][idx];
  },

  /**
   * Get short weekday name.
   */
  weekdayShort(idx) {
    return ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][idx];
  },

  /* ─── Color Utilities ─── */

  /**
   * Lighten a hex color and return rgba string for bg.
   */
  hexToRgba(hex, alpha = 0.15) {
    const r = parseInt(hex.slice(1,3), 16);
    const g = parseInt(hex.slice(3,5), 16);
    const b = parseInt(hex.slice(5,7), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  },

  /**
   * Map difficulty to a display string with emoji.
   */
  difficultyLabel(diff) {
    const map = { Easy: '😊 Easy', Medium: '😐 Medium', Hard: '😤 Hard' };
    return map[diff] || diff;
  },

  /**
   * Badge class for difficulty.
   */
  difficultyClass(diff) {
    return { Easy: 'diff-easy', Medium: 'diff-medium', Hard: 'diff-hard' }[diff] || '';
  },

  /**
   * Badge class from difficulty string.
   */
  badgeClass(diff) {
    return { Easy: 'badge-easy', Medium: 'badge-medium', Hard: 'badge-hard' }[diff] || '';
  },

  /**
   * Extract the first letter(s) of a name for avatar display.
   */
  initials(name = '') {
    return name.trim().split(' ')
      .slice(0, 2)
      .map(w => w[0] || '')
      .join('')
      .toUpperCase() || 'S';
  },

  /* ─── Motivational Quotes ─── */
  quotes: [
    { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
    { text: "It always seems impossible until it's done.", author: "Nelson Mandela" },
    { text: "Study hard, for the well is deep and our brains are shallow.", author: "Richard Baxter" },
    { text: "Education is the most powerful weapon you can use to change the world.", author: "Nelson Mandela" },
    { text: "The expert in anything was once a beginner.", author: "Helen Hayes" },
    { text: "Don't watch the clock; do what it does. Keep going.", author: "Sam Levenson" },
    { text: "Success is the sum of small efforts repeated day in and day out.", author: "R. Collier" },
    { text: "Believe you can and you're halfway there.", author: "Theodore Roosevelt" },
    { text: "Learning is not attained by chance; it must be sought with ardor and attended with diligence.", author: "Abigail Adams" },
    { text: "The more that you read, the more things you will know.", author: "Dr. Seuss" },
    { text: "Push yourself, because no one else is going to do it for you.", author: "Anonymous" },
    { text: "Great things never come from comfort zones.", author: "Anonymous" },
  ],

  /**
   * Returns a deterministic daily quote (changes each day).
   */
  dailyQuote() {
    const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 86400000);
    return this.quotes[dayOfYear % this.quotes.length];
  },

  /* ─── Toast Notifications ─── */

  /**
   * Show a toast notification.
   * @param {string} message
   * @param {'success'|'error'|'info'|'warning'} type
   * @param {number} duration - ms before auto-dismiss
   */
  toast(message, type = 'info', duration = 3500) {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };

    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.innerHTML = `
      <span class="toast-icon">${icons[type] || icons.info}</span>
      <span>${this.escapeHtml(message)}</span>
    `;
    container.appendChild(el);

    setTimeout(() => {
      el.classList.add('removing');
      setTimeout(() => el.remove(), 300);
    }, duration);
  },

  /* ─── HTML Safety ─── */
  escapeHtml(str) {
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(String(str)));
    return div.innerHTML;
  },

  /**
   * Pluralize a word based on count.
   */
  pluralize(count, word, plural) {
    return count === 1 ? `${count} ${word}` : `${count} ${plural || word + 's'}`;
  },

  /* ─── DOM Helpers ─── */
  $(sel, parent) { return (parent || document).querySelector(sel); },
  $$(sel, parent) { return Array.from((parent || document).querySelectorAll(sel)); },

  /**
   * Create an element with optional properties and children.
   */
  el(tag, props = {}, ...children) {
    const elem = document.createElement(tag);
    Object.entries(props).forEach(([k, v]) => {
      if (k === 'className') elem.className = v;
      else if (k === 'innerHTML') elem.innerHTML = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(elem.style, v);
      else elem.setAttribute(k, v);
    });
    children.forEach(child => {
      if (typeof child === 'string') elem.appendChild(document.createTextNode(child));
      else if (child) elem.appendChild(child);
    });
    return elem;
  },

  /**
   * Empty a DOM element.
   */
  empty(el) {
    while (el.firstChild) el.removeChild(el.firstChild);
  },
};
