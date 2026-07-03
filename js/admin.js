/* ═══════════════════════════════════════════════════════
   VESNA — Admin Panel
═══════════════════════════════════════════════════════ */

'use strict';

(function initAdmin() {
  const loginView = document.getElementById('admin-login');
  const panelView = document.getElementById('admin-panel');
  if (!loginView || !panelView) return;

  const form = document.getElementById('login-form');
  const logoutBtn = document.getElementById('admin-logout');
  const eventForm = document.getElementById('event-form');
  const eventsList = document.getElementById('events-list');
  const formTitle = document.getElementById('form-title');
  const submitBtn = document.getElementById('event-submit');
  const cancelBtn = document.getElementById('event-cancel');
  const alertBox = document.getElementById('admin-alert');
  const configWarning = document.getElementById('config-warning');

  let editingId = null;
  let client = null;

  function showAlert(msg, type = 'error') {
    alertBox.textContent = msg;
    alertBox.className = `admin-alert admin-alert--${type}`;
    alertBox.hidden = false;
  }

  function hideAlert() {
    alertBox.hidden = true;
  }

  function getClient() {
    if (!isSupabaseConfigured()) return null;
    return getSupabaseClient();
  }

  function showLogin() {
    loginView.hidden = false;
    panelView.hidden = true;
  }

  function showPanel() {
    loginView.hidden = true;
    panelView.hidden = false;
    loadEventsList();
  }

  async function checkSession() {
    client = getClient();
    if (!client) {
      configWarning.hidden = false;
      return;
    }
    configWarning.hidden = true;

    const { data: { session } } = await client.auth.getSession();
    if (session) showPanel();
    else showLogin();
  }

  /* ── Auth ──────────────────────────────────────── */
  form.addEventListener('submit', async e => {
    e.preventDefault();
    hideAlert();
    client = getClient();
    if (!client) {
      showAlert('Supabase is not configured. Add URL and anon key in js/supabase-config.js');
      return;
    }

    const email = form.email.value.trim();
    const password = form.password.value;

    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) {
      showAlert(error.message);
      return;
    }
    showPanel();
  });

  logoutBtn.addEventListener('click', async () => {
    if (client) await client.auth.signOut();
    form.reset();
    resetEventForm();
    showLogin();
  });

  /* ── Events CRUD ─────────────────────────────── */
  function resetEventForm() {
    editingId = null;
    eventForm.reset();
    formTitle.textContent = 'New Event';
    submitBtn.textContent = 'Create Event';
    cancelBtn.hidden = true;
  }

  cancelBtn.addEventListener('click', resetEventForm);

  eventForm.addEventListener('submit', async e => {
    e.preventDefault();
    hideAlert();
    if (!client) return;

    const payload = {
      title: eventForm.title.value.trim(),
      description: eventForm.description.value.trim() || null,
      starts_at: new Date(eventForm.starts_at.value).toISOString(),
      ends_at: eventForm.ends_at.value ? new Date(eventForm.ends_at.value).toISOString() : null,
      category: eventForm.category.value.trim() || 'Class',
      location: eventForm.location.value.trim() || 'Studio',
      google_form_url: eventForm.google_form_url.value.trim() || null,
      published: eventForm.published.checked,
    };

    if (!payload.title || !eventForm.starts_at.value) {
      showAlert('Title and start date/time are required.');
      return;
    }

    submitBtn.disabled = true;

    let error;
    if (editingId) {
      ({ error } = await client.from('events').update(payload).eq('id', editingId));
    } else {
      ({ error } = await client.from('events').insert(payload));
    }

    submitBtn.disabled = false;

    if (error) {
      showAlert(error.message);
      return;
    }

    const wasEdit = Boolean(editingId);
    resetEventForm();
    loadEventsList();
    showAlert(wasEdit ? 'Event updated.' : 'Event created.', 'success');
    setTimeout(hideAlert, 2500);
  });

  function toLocalInput(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const off = d.getTimezoneOffset();
    const local = new Date(d.getTime() - off * 60000);
    return local.toISOString().slice(0, 16);
  }

  async function loadEventsList() {
    if (!client) return;
    eventsList.innerHTML = '<p class="admin-loading">Loading…</p>';

    const { data, error } = await client
      .from('events')
      .select('*')
      .order('starts_at', { ascending: true });

    if (error) {
      eventsList.innerHTML = `<p class="admin-error">${error.message}</p>`;
      return;
    }

    if (!data.length) {
      eventsList.innerHTML = '<p class="admin-empty">No events yet. Create your first one above.</p>';
      return;
    }

    eventsList.innerHTML = '';
    data.forEach(ev => {
      const card = document.createElement('article');
      card.className = 'admin-event-card';

      const start = new Date(ev.starts_at);
      const dateStr = start.toLocaleDateString('en-US', {
        weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
      });
      const timeStr = start.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

      card.innerHTML = `
        <div class="admin-event-card__head">
          <span class="admin-event-card__chip">${escapeHtml(formatCategory(ev.category))}</span>
          ${ev.published ? '' : '<span class="admin-event-card__draft">Draft</span>'}
        </div>
        <h3 class="admin-event-card__title">${escapeHtml(ev.title)}</h3>
        <p class="admin-event-card__when">${dateStr} · ${timeStr}</p>
        ${ev.location ? `<p class="admin-event-card__loc">${escapeHtml(ev.location)}</p>` : ''}
        <div class="admin-event-card__actions">
          <button type="button" class="admin-btn admin-btn--ghost" data-edit="${ev.id}">Edit</button>
          <button type="button" class="admin-btn admin-btn--danger" data-delete="${ev.id}">Delete</button>
        </div>
      `;

      card.querySelector('[data-edit]').addEventListener('click', () => fillForm(ev));
      card.querySelector('[data-delete]').addEventListener('click', () => deleteEvent(ev.id, ev.title));

      eventsList.appendChild(card);
    });
  }

  function fillForm(ev) {
    editingId = ev.id;
    formTitle.textContent = 'Edit Event';
    submitBtn.textContent = 'Save Changes';
    cancelBtn.hidden = false;

    eventForm.title.value = ev.title;
    eventForm.description.value = ev.description || '';
    eventForm.starts_at.value = toLocalInput(ev.starts_at);
    eventForm.ends_at.value = toLocalInput(ev.ends_at);
    eventForm.category.value = ev.category || 'Class';
    eventForm.location.value = ev.location || '';
    eventForm.google_form_url.value = ev.google_form_url || '';
    eventForm.published.checked = ev.published !== false;

    eventForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function deleteEvent(id, title) {
    if (!confirm(`Delete "${title}"?`)) return;
    const { error } = await client.from('events').delete().eq('id', id);
    if (error) {
      showAlert(error.message);
      return;
    }
    loadEventsList();
  }

  function escapeHtml(str) {
    const d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
  }

  function formatCategory(cat) {
    if (!cat) return 'Class';
    return cat.charAt(0).toUpperCase() + cat.slice(1);
  }

  checkSession();
}());
