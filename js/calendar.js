/* ═══════════════════════════════════════════════════════
   VESNA — Events Calendar
═══════════════════════════════════════════════════════ */

'use strict';

(function initCalendar() {
  const root = document.getElementById('calendar');
  if (!root) return;

  const MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  let events = [];
  let viewYear = new Date().getFullYear();
  let viewMonth = new Date().getMonth();

  const els = {
    grid: root.querySelector('#cal-grid'),
    label: root.querySelector('#cal-month-label'),
    prev: root.querySelector('#cal-prev'),
    next: root.querySelector('#cal-next'),
    status: root.querySelector('#cal-status'),
    modal: document.getElementById('cal-modal'),
    modalPanel: document.getElementById('cal-modal-panel'),
    modalTitle: document.getElementById('cal-modal-title'),
    modalList: document.getElementById('cal-modal-list'),
    modalClose: document.getElementById('cal-modal-close'),
    modalBackdrop: document.getElementById('cal-modal-backdrop'),
  };

  if (!els.modal || !els.modalClose) return;

  /* ── Helpers ─────────────────────────────────────── */
  function pad(n) { return String(n).padStart(2, '0'); }

  function dateKey(y, m, d) {
    return `${y}-${pad(m + 1)}-${pad(d)}`;
  }

  function parseLocalDate(iso) {
    const d = new Date(iso);
    return {
      y: d.getFullYear(),
      m: d.getMonth(),
      d: d.getDate(),
      h: d.getHours(),
      min: d.getMinutes(),
    };
  }

  function formatTime(iso) {
    const p = parseLocalDate(iso);
    const h12 = p.h % 12 || 12;
    const ampm = p.h < 12 ? 'AM' : 'PM';
    return `${h12}:${pad(p.min)} ${ampm}`;
  }

  function formatDayLabel(y, m, d) {
    const dt = new Date(y, m, d);
    return dt.toLocaleDateString('en-US', {
      weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
    });
  }

  function eventsForDay(y, m, d) {
    const key = dateKey(y, m, d);
    return events.filter(ev => {
      const p = parseLocalDate(ev.starts_at);
      return dateKey(p.y, p.m, p.d) === key;
    }).sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
  }

  function categoryColor(cat) {
    const key = (cat || '').toLowerCase();
    const map = {
      yoga: 'var(--green)',
      class: 'var(--green-mid)',
      workshop: 'var(--gold)',
      social: '#8b5a2b',
      meditation: '#5a7a6a',
      bonfire: '#a0522d',
      therapy: '#6b5b7a',
    };
    return map[key] || 'var(--gold)';
  }

  /* ── Data ──────────────────────────────────────── */
  async function loadEvents() {
    els.status.textContent = 'Loading schedule…';
    els.status.hidden = false;

    const client = getSupabaseClient();
    if (!client) {
      events = getDemoEvents();
      els.status.textContent = 'Demo schedule — connect Supabase to show live events.';
      return;
    }

    try {
      const start = new Date(viewYear, viewMonth - 1, 1).toISOString();
      const end = new Date(viewYear, viewMonth + 2, 0, 23, 59, 59).toISOString();

      const { data, error } = await client
        .from('events')
        .select('*')
        .eq('published', true)
        .gte('starts_at', start)
        .lte('starts_at', end)
        .order('starts_at', { ascending: true });

      if (error) throw error;
      events = data || [];
      els.status.hidden = true;
    } catch (err) {
      console.error(err);
      events = getDemoEvents();
      els.status.textContent = 'Could not load events. Showing demo schedule.';
    }
  }

  function getDemoEvents() {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const mk = (day, h, min, title, cat, desc) => ({
      id: `demo-${day}-${h}`,
      title,
      description: desc,
      starts_at: new Date(y, m, day, h, min).toISOString(),
      category: cat,
      location: 'Studio',
      google_form_url: '',
    });
    return [
      mk(3, 9, 30, 'Morning Yoga', 'yoga', 'Gentle flow for all levels.'),
      mk(3, 18, 0, 'Meditation Circle', 'class', 'Guided breathwork and stillness.'),
      mk(12, 11, 0, 'PlantLab Workshop', 'workshop', 'Seasonal vegan cooking.'),
      mk(18, 19, 0, 'Bonfire Evening', 'social', 'Stories and tea under the stars.'),
      mk(25, 10, 0, 'Body Practices', 'class', 'Movement and mobility session.'),
    ];
  }

  /* ── Render ────────────────────────────────────── */
  function renderWeekdays() {
    const row = document.createElement('div');
    row.className = 'cal__weekdays';
    row.setAttribute('role', 'row');
    WEEKDAYS.forEach(wd => {
      const cell = document.createElement('div');
      cell.className = 'cal__weekday';
      cell.textContent = wd;
      cell.setAttribute('role', 'columnheader');
      row.appendChild(cell);
    });
    return row;
  }

  function renderGrid() {
    els.label.textContent = `${MONTHS[viewMonth]} ${viewYear}`;

    const firstDay = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    /* Monday = 0 … Sunday = 6 */
    let startOffset = firstDay.getDay() - 1;
    if (startOffset < 0) startOffset = 6;

    const today = new Date();
    const isToday = (d) =>
      today.getFullYear() === viewYear &&
      today.getMonth() === viewMonth &&
      today.getDate() === d;

    els.grid.innerHTML = '';
    els.grid.appendChild(renderWeekdays());

    const daysWrap = document.createElement('div');
    daysWrap.className = 'cal__days';
    daysWrap.setAttribute('role', 'grid');

    /* trailing days from prev month */
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();
    for (let i = startOffset - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      daysWrap.appendChild(makeDayCell(d, true, false, []));
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dayEvents = eventsForDay(viewYear, viewMonth, d);
      daysWrap.appendChild(makeDayCell(d, false, isToday(d), dayEvents));
    }

    /* fill remaining cells */
    const totalCells = startOffset + daysInMonth;
    const remainder = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);
    for (let d = 1; d <= remainder; d++) {
      daysWrap.appendChild(makeDayCell(d, true, false, []));
    }

    els.grid.appendChild(daysWrap);
  }

  function makeDayCell(day, muted, today, dayEvents) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cal__day';
    if (muted) btn.classList.add('cal__day--muted');
    if (today) btn.classList.add('cal__day--today');
    if (dayEvents.length) btn.classList.add('cal__day--has-events');

    btn.setAttribute('aria-label', dayEvents.length
      ? `${dayEvents.length} event(s) on day ${day}`
      : `Day ${day}`);

    const num = document.createElement('span');
    num.className = 'cal__day-num';
    num.textContent = day;
    btn.appendChild(num);

    if (dayEvents.length) {
      const dots = document.createElement('span');
      dots.className = 'cal__dots';
      dots.setAttribute('aria-hidden', 'true');
      const shown = dayEvents.slice(0, 3);
      shown.forEach(ev => {
        const dot = document.createElement('span');
        dot.className = 'cal__dot';
        dot.style.background = categoryColor(ev.category);
        dots.appendChild(dot);
      });
      btn.appendChild(dots);
    }

    if (!muted && dayEvents.length) {
      btn.addEventListener('click', () => openModal(viewYear, viewMonth, day, dayEvents));
    } else if (!muted) {
      btn.disabled = true;
      btn.classList.add('cal__day--empty');
    }

    return btn;
  }

  /* ── Modal ─────────────────────────────────────── */
  function openModal(y, m, d, dayEvents) {
    els.modalTitle.textContent = formatDayLabel(y, m, d);
    els.modalList.innerHTML = '';

    dayEvents.forEach(ev => {
      const item = document.createElement('article');
      item.className = 'cal-event';

      const time = document.createElement('time');
      time.className = 'cal-event__time';
      time.textContent = formatTime(ev.starts_at);
      if (ev.ends_at) time.textContent += ` – ${formatTime(ev.ends_at)}`;

      const title = document.createElement('h3');
      title.className = 'cal-event__title';
      title.textContent = ev.title;

      item.appendChild(time);
      item.appendChild(title);

      if (ev.location) {
        const loc = document.createElement('p');
        loc.className = 'cal-event__meta';
        loc.textContent = ev.location;
        item.appendChild(loc);
      }

      if (ev.description) {
        const desc = document.createElement('p');
        desc.className = 'cal-event__desc';
        desc.textContent = ev.description;
        item.appendChild(desc);
      }

      if (ev.google_form_url) {
        const link = document.createElement('a');
        link.className = 'btn btn--gold cal-event__register magnetic';
        link.href = ev.google_form_url;
        link.target = '_blank';
        link.rel = 'noopener';
        link.innerHTML = '<span>Register</span>';
        item.appendChild(link);
      }

      els.modalList.appendChild(item);
    });

    els.modal.hidden = false;
    els.modal.classList.add('is-open');
    els.modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    els.modalClose.focus();
  }

  function closeModal() {
    els.modal.classList.remove('is-open');
    els.modal.hidden = true;
    els.modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  /* ── Navigation ────────────────────────────────── */
  async function changeMonth(delta) {
    viewMonth += delta;
    if (viewMonth > 11) { viewMonth = 0; viewYear++; }
    if (viewMonth < 0) { viewMonth = 11; viewYear--; }
    await loadEvents();
    renderGrid();
  }

  els.prev.addEventListener('click', () => changeMonth(-1));
  els.next.addEventListener('click', () => changeMonth(1));
  els.modalClose.addEventListener('click', e => { e.stopPropagation(); closeModal(); });
  els.modalBackdrop.addEventListener('click', closeModal);
  if (els.modalPanel) {
    els.modalPanel.addEventListener('click', e => e.stopPropagation());
  }

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && els.modal.classList.contains('is-open')) closeModal();
  });

  loadEvents().then(renderGrid);
}());
