/* ═══════════════════════════════════════════════════════
   VESNA — Events Calendar + Registration
═══════════════════════════════════════════════════════ */

'use strict';

(function initCalendar() {
  const root = document.getElementById('calendar');
  if (!root) return;

  const REGISTRATION_EMAIL = 'contact.holistic.hoian@gmail.com';
  const FORMSUBMIT_URL = `https://formsubmit.co/ajax/${REGISTRATION_EMAIL}`;
  const RATE_LIMIT_MS = 60 * 1000;
  const RATE_KEY = 'vesna_reg_last_submit';

  const MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  let events = [];
  let viewYear = new Date().getFullYear();
  let viewMonth = new Date().getMonth();
  let selectedEvent = null;
  let listTitle = '';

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
    modalBack: document.getElementById('cal-modal-back'),
    register: document.getElementById('cal-register'),
    registerEvent: document.getElementById('cal-register-event'),
    form: document.getElementById('reg-form'),
    success: document.getElementById('reg-success'),
    submitBtn: document.getElementById('reg-submit'),
    statusMsg: document.getElementById('reg-status'),
    doneBtn: document.getElementById('reg-done'),
    nameInput: document.getElementById('reg-name'),
    phoneInput: document.getElementById('reg-phone'),
    consentInput: document.getElementById('reg-consent'),
    nameError: document.getElementById('reg-name-error'),
    phoneError: document.getElementById('reg-phone-error'),
    consentError: document.getElementById('reg-consent-error'),
  };

  if (!els.modal || !els.modalClose || !els.form) return;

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

  function formatEventWhen(ev) {
    const start = formatTime(ev.starts_at);
    const end = ev.ends_at ? ` – ${formatTime(ev.ends_at)}` : '';
    const day = new Date(ev.starts_at).toLocaleDateString('en-US', {
      weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
    });
    return `${day} · ${start}${end}`;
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

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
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
    });
    return [
      mk(3, 9, 30, 'Morning Yoga', 'yoga', 'Gentle flow for all levels.'),
      mk(3, 18, 0, 'Meditation Circle', 'class', 'Guided breathwork and stillness.'),
      mk(12, 11, 0, 'PlantLab Workshop', 'workshop', 'Seasonal vegan cooking.'),
      mk(18, 19, 0, 'Bonfire Evening', 'social', 'Stories and tea under the stars.'),
      mk(25, 10, 0, 'Body Practices', 'class', 'Movement and mobility session.'),
    ];
  }

  /* ── Render calendar ───────────────────────────── */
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

    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();
    for (let i = startOffset - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      daysWrap.appendChild(makeDayCell(d, true, false, []));
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dayEvents = eventsForDay(viewYear, viewMonth, d);
      daysWrap.appendChild(makeDayCell(d, false, isToday(d), dayEvents));
    }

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
      dayEvents.slice(0, 3).forEach(ev => {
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

  /* ── Modal views ───────────────────────────────── */
  function openModal(y, m, d, dayEvents) {
    listTitle = formatDayLabel(y, m, d);
    showEventList(dayEvents);
    els.modal.hidden = false;
    els.modal.classList.add('is-open');
    els.modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    els.modalClose.focus();
  }

  function showEventList(dayEvents) {
    selectedEvent = null;
    els.modalTitle.textContent = listTitle;
    els.modalBack.hidden = true;
    els.register.hidden = true;
    els.modalList.hidden = false;
    els.form.hidden = false;
    els.success.hidden = true;
    resetFormUI();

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

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cal-event__register';
      btn.innerHTML = '<span>Register</span><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      btn.addEventListener('click', () => openRegisterForm(ev));
      item.appendChild(btn);

      els.modalList.appendChild(item);
    });
  }

  function openRegisterForm(ev) {
    selectedEvent = ev;
    els.modalList.hidden = true;
    els.register.hidden = false;
    els.modalBack.hidden = false;
    els.form.hidden = false;
    els.success.hidden = true;
    els.modalTitle.textContent = 'Your details';
    resetFormUI();

    els.registerEvent.innerHTML = `
      <p class="cal-register__label">You’re registering for</p>
      <p class="cal-register__title">${escapeHtml(ev.title)}</p>
      <p class="cal-register__when">${escapeHtml(formatEventWhen(ev))}</p>
      ${ev.location ? `<p class="cal-register__where">${escapeHtml(ev.location)}</p>` : ''}
    `;

    requestAnimationFrame(() => els.nameInput.focus());
  }

  function closeModal() {
    els.modal.classList.remove('is-open');
    els.modal.hidden = true;
    els.modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    selectedEvent = null;
    resetFormUI();
  }

  function goBackToList() {
    if (!selectedEvent) {
      closeModal();
      return;
    }
    const p = parseLocalDate(selectedEvent.starts_at);
    const dayEvents = eventsForDay(p.y, p.m, p.d);
    showEventList(dayEvents);
  }

  /* ── Registration form ─────────────────────────── */
  function resetFormUI() {
    els.form.reset();
    clearFieldErrors();
    setStatus('');
    els.submitBtn.disabled = false;
    els.submitBtn.classList.remove('is-loading');
    delete els.submitBtn.dataset.fallbackMailto;
    const label = els.submitBtn.querySelector('.reg-form__submit-label');
    if (label) label.textContent = 'Send registration';
  }

  function clearFieldErrors() {
    els.nameError.textContent = '';
    els.phoneError.textContent = '';
    els.consentError.textContent = '';
    els.nameInput.classList.remove('is-invalid');
    els.phoneInput.classList.remove('is-invalid');
    els.consentInput.classList.remove('is-invalid');
  }

  function setStatus(msg, type = '') {
    if (!msg) {
      els.statusMsg.hidden = true;
      els.statusMsg.textContent = '';
      els.statusMsg.className = 'reg-form__status';
      return;
    }
    els.statusMsg.hidden = false;
    els.statusMsg.textContent = msg;
    els.statusMsg.className = `reg-form__status${type ? ` reg-form__status--${type}` : ''}`;
  }

  function normalizePhone(value) {
    const trimmed = String(value).trim();
    const hasPlus = trimmed.startsWith('+');
    const digits = trimmed.replace(/\D/g, '');
    return hasPlus ? `+${digits}` : digits;
  }

  /** Keep only + (at start) and digits — reject letters and other symbols as the user types. */
  function sanitizePhoneTyping(value) {
    let out = '';
    for (let i = 0; i < value.length; i++) {
      const ch = value[i];
      if (ch === '+' && out.length === 0) {
        out += '+';
      } else if (ch >= '0' && ch <= '9') {
        const digitsSoFar = out.replace(/\D/g, '').length;
        if (digitsSoFar < 15) out += ch;
      }
    }
    return out;
  }

  function isValidPhone(value) {
    const normalized = normalizePhone(value);
    /* E.164: optional +, then 8–15 digits, first digit 1–9 */
    return /^\+?[1-9]\d{7,14}$/.test(normalized);
  }

  function bindPhoneInput() {
    els.phoneInput.addEventListener('beforeinput', (e) => {
      if (e.inputType && e.inputType.startsWith('delete')) return;
      if (e.inputType === 'insertFromPaste' || e.inputType === 'insertFromDrop') return;
      const data = e.data;
      if (data == null) return;
      const start = els.phoneInput.selectionStart || 0;
      for (const ch of data) {
        if (ch === '+') {
          if (start !== 0 || els.phoneInput.value.includes('+')) {
            e.preventDefault();
            return;
          }
        } else if (ch < '0' || ch > '9') {
          e.preventDefault();
          return;
        }
      }
    });

    els.phoneInput.addEventListener('input', () => {
      const cleaned = sanitizePhoneTyping(els.phoneInput.value);
      if (els.phoneInput.value !== cleaned) {
        els.phoneInput.value = cleaned;
      }
      if (els.phoneInput.value && !isValidPhone(els.phoneInput.value)) {
        const digits = els.phoneInput.value.replace(/\D/g, '');
        if (digits.length >= 8) {
          els.phoneError.textContent = 'Enter a valid number with country code, e.g. +84799409293';
          els.phoneInput.classList.add('is-invalid');
        } else {
          els.phoneError.textContent = '';
          els.phoneInput.classList.remove('is-invalid');
        }
      } else {
        els.phoneError.textContent = '';
        els.phoneInput.classList.remove('is-invalid');
      }
    });

    els.phoneInput.addEventListener('paste', (e) => {
      e.preventDefault();
      const text = (e.clipboardData || window.clipboardData).getData('text') || '';
      const cleaned = sanitizePhoneTyping(text.trim());
      els.phoneInput.value = cleaned;
      els.phoneInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }

  function validateForm() {
    clearFieldErrors();
    let ok = true;

    const name = els.nameInput.value.trim();
    const phoneRaw = els.phoneInput.value.trim();
    const phone = normalizePhone(phoneRaw);

    if (name.length < 2) {
      els.nameError.textContent = 'Please enter your full name.';
      els.nameInput.classList.add('is-invalid');
      ok = false;
    } else if (!/^[\p{L}\p{M}\s'.-]+$/u.test(name)) {
      els.nameError.textContent = 'Name should contain letters only.';
      els.nameInput.classList.add('is-invalid');
      ok = false;
    }

    if (!isValidPhone(phoneRaw)) {
      els.phoneError.textContent = 'Enter a valid phone number with country code, e.g. +84799409293';
      els.phoneInput.classList.add('is-invalid');
      ok = false;
    }

    if (!els.consentInput.checked) {
      els.consentError.textContent = 'Please agree to the Privacy Notice to continue.';
      els.consentInput.classList.add('is-invalid');
      ok = false;
    }

    return ok ? { name, phone } : null;
  }

  function isRateLimited() {
    try {
      const last = Number(localStorage.getItem(RATE_KEY) || 0);
      return Date.now() - last < RATE_LIMIT_MS;
    } catch {
      return false;
    }
  }

  function markSubmitted() {
    try {
      localStorage.setItem(RATE_KEY, String(Date.now()));
    } catch { /* ignore */ }
  }

  function buildMailto(name, phone, ev) {
    const subject = `Event registration: ${ev.title}`;
    const body = [
      'New event registration from vesnahoian.com',
      '',
      `Event: ${ev.title}`,
      `When: ${formatEventWhen(ev)}`,
      `Location: ${ev.location || '—'}`,
      '',
      `Name: ${name}`,
      `Phone: ${phone}`,
      '',
      'Consent: Yes — use name & phone only to contact about this registration.',
    ].join('\n');
    return `mailto:${REGISTRATION_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  async function submitRegistration(e) {
    e.preventDefault();
    if (!selectedEvent) return;

    /* After a failed relay, button opens the user's mail client */
    if (els.submitBtn.dataset.fallbackMailto) {
      window.location.href = els.submitBtn.dataset.fallbackMailto;
      return;
    }

    /* Honeypot — silently ignore bots */
    const honey = els.form.querySelector('[name="_honey"]');
    if (honey && honey.value) return;

    const data = validateForm();
    if (!data) return;

    if (isRateLimited()) {
      setStatus('Please wait a moment before sending another registration.', 'error');
      return;
    }

    els.submitBtn.disabled = true;
    els.submitBtn.classList.add('is-loading');
    const label = els.submitBtn.querySelector('.reg-form__submit-label');
    if (label) label.textContent = 'Sending…';
    setStatus('');

    const payload = {
      _subject: `Vesna registration: ${selectedEvent.title}`,
      _template: 'table',
      _captcha: 'false',
      _honey: '',
      name: data.name,
      phone: data.phone,
      event: selectedEvent.title,
      when: formatEventWhen(selectedEvent),
      location: selectedEvent.location || '—',
      consent: 'Yes — name and phone only for this registration',
      source: 'vesnahoian.com schedule',
    };

    try {
      const res = await fetch(FORMSUBMIT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const json = await res.json().catch(() => ({}));
      if (json.success === 'false' || json.error) {
        throw new Error(json.message || 'Submission failed');
      }

      markSubmitted();
      showSuccess();
    } catch (err) {
      console.warn('Registration relay failed, offering mailto fallback.', err);
      setStatus(
        'Could not send automatically. Tap below to open your email app — your details are ready to send.',
        'error'
      );
      if (label) label.textContent = 'Open email app';
      els.submitBtn.disabled = false;
      els.submitBtn.classList.remove('is-loading');
      els.submitBtn.dataset.fallbackMailto = buildMailto(data.name, data.phone, selectedEvent);
    }
  }

  function showSuccess() {
    els.form.hidden = true;
    els.success.hidden = false;
    els.doneBtn.focus();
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
  els.modalBack.addEventListener('click', goBackToList);
  els.form.addEventListener('submit', submitRegistration);
  els.doneBtn.addEventListener('click', closeModal);
  bindPhoneInput();

  if (els.modalPanel) {
    els.modalPanel.addEventListener('click', e => e.stopPropagation());
  }

  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !els.modal.classList.contains('is-open')) return;
    if (!els.register.hidden) goBackToList();
    else closeModal();
  });

  loadEvents().then(renderGrid);
}());
