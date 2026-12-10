const state = {
  campers: [],
  monitors: [],
  year: null,
  search: '',
  paid: 'all',
  monitorFilter: 'all',
  sort: null,
  view: 'campers',
  editing: null, // camper en edición (null = alta)
  editingMonitor: null,
  detail: null,
  pendingDelete: null, // { kind, item }
};

const SUSCEPTIBLE = ['Oídos', 'Garganta', 'Bronquitis', 'Asma', 'Dolor de cabeza', 'Mareos', 'Trastornos digestivos', 'Resfrío y tos'];

const $ = (id) => document.getElementById(id);

// Todo dato del usuario se inserta escapado: nunca se concatena crudo en innerHTML.
const escapeHtml = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]
  );

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  if (response.status === 401) {
    window.location.href = '/login';
    throw new Error('Sesión expirada');
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || 'Error inesperado');
  }
  return response.status === 204 ? null : response.json();
}

function showStatus(message) {
  const box = $('statusMessage');
  box.textContent = message || '';
  box.classList.toggle('hidden', !message);
}

const open = (id) => {
  $(id).classList.remove('hidden');
  document.body.style.overflow = 'hidden';
};
const close = (id) => {
  $(id).classList.add('hidden');
  if (!document.querySelector('.overlay:not(.hidden)')) document.body.style.overflow = '';
};

const monitorNames = (camper) =>
  camper.monitorIds
    .map((id) => state.monitors.find((monitor) => monitor.id === id)?.name)
    .filter(Boolean)
    .join(', ');

// ---------- listado de campamentistas ----------

function visibleCampers() {
  const term = state.search.trim().toLowerCase();
  let list = state.campers.filter((camper) => {
    const matchesSearch =
      !term || camper.name.toLowerCase().includes(term) || String(camper.dni).includes(term);
    const matchesPaid =
      state.paid === 'all' || (state.paid === 'paid' ? camper.isPaid : !camper.isPaid);
    const matchesMonitor =
      state.monitorFilter === 'all' ||
      (state.monitorFilter === 'none' ? !camper.monitorIds.length : camper.monitorIds.includes(state.monitorFilter));
    return matchesSearch && matchesPaid && matchesMonitor;
  });
  if (state.sort) {
    const { key, dir } = state.sort;
    list = [...list].sort((a, b) => {
      const result =
        key === 'name' ? a.name.localeCompare(b.name, 'es') : Number(a[key]) - Number(b[key]);
      return result * dir;
    });
  }
  return list;
}

const payButton = (camper) =>
  `<button data-action="pay" class="togglepay" aria-pressed="${camper.isPaid}" title="Cambiar estado de pago">` +
  `<span class="togglepay__box">${camper.isPaid ? '✓' : ''}</span>${camper.isPaid ? 'Pagó' : 'Sin pagar'}</button>`;

function renderCampers() {
  const list = visibleCampers();
  const paidCount = state.campers.filter((camper) => camper.isPaid).length;
  const total = state.campers.length;
  $('summary').innerHTML = total
    ? `<b>${total}</b> inscriptos · <b>${paidCount}</b> pagaron · <b>${total - paidCount}</b> sin pagar · <b>${state.monitors.length}</b> monitores`
    : 'Todavía no hay inscriptos.';

  document.querySelectorAll('th[data-sort]').forEach((th) => {
    const active = state.sort?.key === th.dataset.sort;
    if (active) th.setAttribute('aria-sort', state.sort.dir === 1 ? 'ascending' : 'descending');
    else th.removeAttribute('aria-sort');
  });

  $('tableBody').innerHTML = list.length
    ? list
        .map(
          (camper) => `
      <tr data-id="${escapeHtml(camper.id)}">
        <td class="cell-name"><span class="person__name">${escapeHtml(camper.name)}</span>${
          camper.source === 'manual' ? '<span class="person__tag">carga manual</span>' : ''
        }</td>
        <td class="cell-age" data-label="Edad">${escapeHtml(camper.age)} años</td>
        <td class="cell-dni" data-label="Cédula">${escapeHtml(camper.dni)}</td>
        <td class="cell-phone" data-label="Contacto padre/tutor">${escapeHtml(camper.parentsCellphone)}</td>
        <td class="cell-monitor" data-label="Monitores">${escapeHtml(monitorNames(camper) || 'Sin asignar')}</td>
        <td class="cell-paid">${payButton(camper)}</td>
        <td class="cell-actions">
          <button data-action="view" class="btn btn--sm">Ver ficha</button>
          <button data-action="edit" class="btn btn--sm">Editar</button>
          <button data-action="delete" class="btn btn--sm btn--danger">Eliminar</button>
        </td>
      </tr>`
        )
        .join('')
    : `<tr><td colspan="7" class="empty">${
        state.campers.length ? 'Ninguna ficha coincide con la búsqueda' : 'Todavía no hay inscriptos en este campamento'
      }</td></tr>`;
}

// ---------- monitores ----------

function renderMonitorOptions() {
  const options = state.monitors.map(
    (monitor) => `<option value="${escapeHtml(monitor.id)}">${escapeHtml(monitor.name)}</option>`
  );
  const current = state.monitorFilter;
  $('monitorFilter').innerHTML =
    '<option value="all">Todos los monitores</option><option value="none">Sin monitor</option>' + options.join('');
  $('monitorFilter').value = [...$('monitorFilter').options].some((o) => o.value === current) ? current : 'all';
  state.monitorFilter = $('monitorFilter').value;
}

function renderMonitors() {
  $('monitorBody').innerHTML = state.monitors.length
    ? state.monitors
        .map((monitor) => {
          const count = state.campers.filter((camper) => camper.monitorIds.includes(monitor.id)).length;
          return `
      <tr data-id="${escapeHtml(monitor.id)}">
        <td class="cell-name"><span class="person__name">${escapeHtml(monitor.name)}</span></td>
        <td class="cell-phone" data-label="Celular">${escapeHtml(monitor.telephone || '—')}</td>
        <td data-label="Chicos a cargo">${count}</td>
        <td class="cell-actions">
          <button data-action="edit" class="btn btn--sm">Editar</button>
          <button data-action="delete" class="btn btn--sm btn--danger">Eliminar</button>
        </td>
      </tr>`;
        })
        .join('')
    : '<tr><td colspan="4" class="empty">Todavía no cargaste monitores para este campamento</td></tr>';
}

function setView(view) {
  state.view = view;
  $('campersView').hidden = view !== 'campers';
  $('monitorsView').hidden = view !== 'monitors';
  $('tabCampers').setAttribute('aria-selected', view === 'campers');
  $('tabMonitors').setAttribute('aria-selected', view === 'monitors');
}

function render() {
  renderMonitorOptions();
  renderCampers();
  renderMonitors();
}

async function loadAll() {
  showStatus('');
  try {
    [state.campers, state.monitors] = await Promise.all([
      api(`/api/campers?year=${state.year}`),
      api(`/api/monitors?year=${state.year}`),
    ]);
  } catch (error) {
    state.campers = [];
    state.monitors = [];
    showStatus(error.message);
  }
  $('pdfLink').href = `/api/pdf/generate?year=${state.year}`;
  render();
}

async function loadYears() {
  const select = $('yearSelect');
  const current = Number(select.dataset.currentYear);
  let years = [current];
  try {
    years = await api('/api/campers/years');
  } catch (error) {
    showStatus(error.message);
  }
  select.innerHTML = years
    .map((year) => `<option value="${year}">Campamento ${year}</option>`)
    .join('');
  state.year = years.includes(current) ? current : years[0];
  select.value = state.year;
}

// ---------- pago y eliminación ----------

async function togglePaid(camper) {
  try {
    const updated = await api(`/api/campers/${camper.id}`, {
      method: 'PUT',
      body: JSON.stringify({ isPaid: !camper.isPaid }),
    });
    Object.assign(camper, updated);
    showStatus('');
    render();
  } catch (error) {
    showStatus(`No se pudo actualizar el pago de ${camper.name}: ${error.message}`);
  }
}

function askDelete(kind, item) {
  state.pendingDelete = { kind, item };
  $('confirmTitle').textContent = kind === 'camper' ? 'Eliminar ficha' : 'Eliminar monitor';
  $('confirmText').textContent =
    kind === 'camper'
      ? `¿Seguro que querés eliminar la ficha de ${item.name}? No se puede deshacer.`
      : `¿Eliminar a ${item.name}? Los chicos que lo tengan asignado siguen con sus otros monitores.`;
  open('confirmModal');
}

function closeConfirm() {
  state.pendingDelete = null;
  close('confirmModal');
}

async function confirmDelete() {
  const pending = state.pendingDelete;
  if (!pending) return;
  closeConfirm();
  const { kind, item } = pending;
  try {
    await api(`/api/${kind === 'camper' ? 'campers' : 'monitors'}/${item.id}`, { method: 'DELETE' });
    showStatus('');
    await loadAll();
  } catch (error) {
    showStatus(`No se pudo eliminar a ${item.name}: ${error.message}`);
  }
}

// ---------- ficha ----------

const item = (label, value, wide = false, cls = '') =>
  `<div class="${[wide ? 'wide' : '', cls].join(' ').trim()}"><dt>${label}</dt><dd>${escapeHtml(value || '—')}</dd></div>`;

function openDetail(camper) {
  state.detail = camper;
  const medications = camper.medications.length
    ? `<table class="meds"><thead><tr><th>Medicamento</th><th>Dosis y horario</th></tr></thead><tbody>${camper.medications
        .map((med) => `<tr><td>${escapeHtml(med.name)}</td><td>${escapeHtml(med.dosage || '—')}</td></tr>`)
        .join('')}</tbody></table>`
    : '<dd>Ninguna</dd>';

  $('modalTitle').textContent = camper.name;
  $('modalContent').innerHTML = `
    <section class="detail">
      <h3>Datos personales</h3>
      <dl>
        ${item('Edad', `${camper.age} años`)}
        ${item('Cédula', camper.dni)}
        ${item('Domicilio', camper.direction, true)}
        ${item('Monitores', monitorNames(camper) || 'Sin asignar')}
        ${item('Pago', camper.isPaid ? 'Pagó' : 'Sin pagar')}
      </dl>
    </section>
    <section class="detail">
      <h3>Contacto</h3>
      <dl>
        ${item('Celular de padre/madre', camper.parentsCellphone)}
        ${item('Teléfono particular', camper.telephone)}
      </dl>
    </section>
    <section class="detail">
      <h3>Salud</h3>
      <dl>
        ${item('Sociedad médica', camper.hospital)}
        ${item('Emergencia médica', camper.medicalEmergency)}
        ${item('Enfermedad', camper.illness, true)}
        ${item('Propenso a sufrir', camper.susceptibleIllness.join(', ') || 'Ninguna', true)}
        ${item('Tratamiento', camper.treatment, true)}
        ${item('Contraindicaciones', camper.contraindications, true, camper.contraindications !== 'Ninguna' ? 'warn' : '')}
        <div class="wide"><dt>Medicación</dt>${medications}</div>
      </dl>
    </section>`;
  open('modal');
}

// ---------- alta / edición de campamentista ----------

const NONE = ['ninguna', 'ninguno'];
const noneToEmpty = (value) => (NONE.includes(String(value).toLowerCase()) ? '' : value);
const FIELDS = ['name', 'age', 'dni', 'direction', 'parentsCellphone', 'telephone', 'hospital', 'medicalEmergency', 'illness', 'treatment', 'contraindications'];

function medRow(med = { name: '', dosage: '' }) {
  const row = document.createElement('div');
  row.className = 'medrow';
  row.innerHTML = `
    <input class="input" data-med="name" placeholder="Medicamento" maxlength="100" value="${escapeHtml(med.name)}" aria-label="Medicamento">
    <input class="input" data-med="dosage" placeholder="Dosis y horario" maxlength="100" value="${escapeHtml(med.dosage)}" aria-label="Dosis y horario">`;
  return row;
}

function openCamperForm(camper = null) {
  state.editing = camper;
  $('camperForm').reset();
  $('formError').textContent = '';
  $('formTitle').textContent = camper ? 'Editar ficha' : 'Agregar campamentista';

  $('f_susceptible').innerHTML = SUSCEPTIBLE.map(
    (name) =>
      `<label><input type="checkbox" value="${escapeHtml(name)}"${
        camper?.susceptibleIllness.includes(name) ? ' checked' : ''
      }>${escapeHtml(name)}</label>`
  ).join('');

  $('f_meds').replaceChildren(...(camper?.medications.length ? camper.medications : []).map(medRow));
  $('f_monitors').innerHTML = state.monitors.length
    ? state.monitors
        .map(
          (monitor) =>
            `<label><input type="checkbox" value="${escapeHtml(monitor.id)}"${
              camper?.monitorIds.includes(monitor.id) ? ' checked' : ''
            }>${escapeHtml(monitor.name)}</label>`
        )
        .join('')
    : '<span class="muted">Todavía no hay monitores cargados para este campamento.</span>';

  if (camper) {
    FIELDS.forEach((field) => {
      $(`f_${field}`).value = noneToEmpty(camper[field] ?? '');
    });
    $('f_isPaid').checked = camper.isPaid;
    // Marcas que no están en la lista fija (cargadas a mano antes) se conservan como extra.
    const extra = camper.susceptibleIllness.filter((name) => !SUSCEPTIBLE.includes(name));
    $('f_susceptible').insertAdjacentHTML(
      'beforeend',
      extra.map((name) => `<label><input type="checkbox" value="${escapeHtml(name)}" checked>${escapeHtml(name)}</label>`).join('')
    );
  }
  close('modal');
  open('formModal');
  $('f_name').focus();
}

function collectCamper() {
  const data = {};
  FIELDS.forEach((field) => {
    data[field] = $(`f_${field}`).value.trim();
  });
  data.susceptibleIllness = [...$('f_susceptible').querySelectorAll('input:checked')].map((box) => box.value);
  data.medications = [...$('f_meds').querySelectorAll('.medrow')]
    .map((row) => ({
      name: row.querySelector('[data-med="name"]').value.trim(),
      dosage: row.querySelector('[data-med="dosage"]').value.trim(),
    }))
    .filter((med) => med.name);
  data.monitors = [...$('f_monitors').querySelectorAll('input:checked')].map((box) => box.value);
  data.isPaid = $('f_isPaid').checked;
  return data;
}

async function saveCamper(event) {
  event.preventDefault();
  $('formError').textContent = '';
  const body = collectCamper();
  const saveBtn = $('formSave');
  saveBtn.disabled = true;
  try {
    if (state.editing) {
      await api(`/api/campers/${state.editing.id}`, { method: 'PUT', body: JSON.stringify(body) });
    } else {
      await api('/api/campers/manual', { method: 'POST', body: JSON.stringify({ ...body, year: state.year }) });
    }
    close('formModal');
    await loadAll();
  } catch (error) {
    $('formError').textContent = error.message;
  } finally {
    saveBtn.disabled = false;
  }
}

// ---------- alta / edición de monitor ----------

function openMonitorForm(monitor = null) {
  state.editingMonitor = monitor;
  $('monitorForm').reset();
  $('monitorError').textContent = '';
  $('monitorTitle').textContent = monitor ? 'Editar monitor' : 'Agregar monitor';
  if (monitor) {
    $('m_name').value = monitor.name;
    $('m_telephone').value = monitor.telephone;
  }
  open('monitorModal');
  $('m_name').focus();
}

async function saveMonitor(event) {
  event.preventDefault();
  $('monitorError').textContent = '';
  const body = { name: $('m_name').value.trim(), telephone: $('m_telephone').value.trim() };
  const saveBtn = $('monitorForm').querySelector('[type=submit]');
  saveBtn.disabled = true;
  try {
    if (state.editingMonitor) {
      await api(`/api/monitors/${state.editingMonitor.id}`, { method: 'PUT', body: JSON.stringify(body) });
    } else {
      await api('/api/monitors', { method: 'POST', body: JSON.stringify({ ...body, year: state.year }) });
    }
    close('monitorModal');
    await loadAll();
  } catch (error) {
    $('monitorError').textContent = error.message;
  } finally {
    saveBtn.disabled = false;
  }
}

// ---------- eventos ----------

$('tableBody').addEventListener('click', (event) => {
  const row = event.target.closest('tr[data-id]');
  const camper = row && state.campers.find((entry) => entry.id === row.dataset.id);
  if (!camper) return;
  const action = event.target.closest('button')?.dataset.action;
  if (action === 'pay') togglePaid(camper);
  else if (action === 'delete') askDelete('camper', camper);
  else if (action === 'edit') openCamperForm(camper);
  else openDetail(camper);
});

$('monitorBody').addEventListener('click', (event) => {
  const row = event.target.closest('tr[data-id]');
  const monitor = row && state.monitors.find((entry) => entry.id === row.dataset.id);
  if (!monitor) return;
  const action = event.target.closest('button')?.dataset.action;
  if (action === 'delete') askDelete('monitor', monitor);
  else openMonitorForm(monitor);
});

document.querySelectorAll('th[data-sort]').forEach((th) =>
  th.addEventListener('click', () => {
    const key = th.dataset.sort;
    const dir = state.sort?.key === key ? -state.sort.dir : 1;
    state.sort = { key, dir };
    renderCampers();
  })
);

$('searchInput').addEventListener('input', (event) => {
  state.search = event.target.value;
  renderCampers();
});
$('sortSelect').addEventListener('change', (event) => {
  const [key, dir] = event.target.value.split(':');
  state.sort = key ? { key, dir: Number(dir) } : null;
  renderCampers();
});
$('paidFilter').addEventListener('change', (event) => {
  state.paid = event.target.value;
  renderCampers();
});
$('monitorFilter').addEventListener('change', (event) => {
  state.monitorFilter = event.target.value;
  renderCampers();
});
$('yearSelect').addEventListener('change', (event) => {
  state.year = Number(event.target.value);
  state.monitorFilter = 'all';
  loadAll();
});
$('tabCampers').addEventListener('click', () => setView('campers'));
$('tabMonitors').addEventListener('click', () => setView('monitors'));

$('addCamper').addEventListener('click', () => openCamperForm());
$('addMonitor').addEventListener('click', () => openMonitorForm());
$('addMed').addEventListener('click', () => {
  const row = medRow();
  $('f_meds').append(row);
  row.querySelector('input').focus();
});
$('camperForm').addEventListener('submit', saveCamper);
$('monitorForm').addEventListener('submit', saveMonitor);

$('modalClose').addEventListener('click', () => close('modal'));
$('modalEdit').addEventListener('click', () => openCamperForm(state.detail));
$('formClose').addEventListener('click', () => close('formModal'));
$('formCancel').addEventListener('click', () => close('formModal'));
$('monitorClose').addEventListener('click', () => close('monitorModal'));
$('monitorCancel').addEventListener('click', () => close('monitorModal'));
$('modal').addEventListener('click', (event) => {
  if (event.target === $('modal')) close('modal');
});
$('confirmCancel').addEventListener('click', closeConfirm);
$('confirmOk').addEventListener('click', confirmDelete);
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  ['confirmModal', 'monitorModal', 'formModal', 'modal'].some((id) => {
    if ($(id).classList.contains('hidden')) return false;
    if (id === 'confirmModal') closeConfirm();
    else close(id);
    return true;
  });
});
$('logoutBtn').addEventListener('click', async () => {
  await fetch('/login/logout', { method: 'POST' }).catch(() => {});
  window.location.href = '/login';
});

loadYears().then(loadAll);
