import { fetchIncidents, ack } from './api.js';

const list = document.querySelector('[data-testid="incident-list"]');
const loader = document.querySelector('[data-testid="loader"]');
const empty = document.querySelector('[data-testid="empty"]');
const status = document.querySelector('main > [role="status"]');
const panel = document.querySelector('[data-testid="incident-panel"]');
const panelAck = panel.querySelector('[data-testid="panel-ack"]');
const panelStatus = panel.querySelector('.panel-status');
const rows = new Map();
const acknowledged = new Set();
const acknowledging = new Set();
let currentIncidents = new Map();
let selectedId = null;
let refreshing = false;

const timeFormat = new Intl.DateTimeFormat(navigator.language, {
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
});

function createRow(incident) {
  const row = document.createElement('li');
  row.dataset.testid = 'incident-row';
  row.dataset.id = incident.id;
  for (const className of ['id', 'sev', 'what']) {
    const span = document.createElement('span');
    span.className = className;
    row.append(span);
  }
  row.append(document.createElement('time'));
  const mark = document.createElement('span');
  mark.className = 'ownership';
  row.append(mark);
  row.tabIndex = 0;
  row.setAttribute('role', 'button');
  row.setAttribute('aria-label', `Open incident ${incident.id}`);
  row.setAttribute('aria-controls', 'incident-panel');
  row.setAttribute('aria-expanded', 'false');
  row.addEventListener('click', () => selectIncident(incident.id));
  row.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      selectIncident(incident.id);
    }
  });
  return row;
}

function selectIncident(id) {
  selectedId = id;
  panelStatus.textContent = '';
  updatePanel();
  updateSelection();
}

function updateSelection() {
  for (const [id, row] of rows) row.setAttribute('aria-expanded', String(id === selectedId));
}

function updatePanel() {
  const incident = currentIncidents.get(selectedId);
  panel.hidden = !incident;
  if (!incident) return;
  panel.dataset.id = incident.id;
  panel.querySelector('h2').textContent = incident.id;
  panel.querySelector('.panel-summary').textContent = incident.summary;
  panel.querySelector('.panel-service').textContent = `${incident.service} · ${incident.region} · ${incident.severity}`;
  const time = panel.querySelector('time');
  time.dateTime = incident.openedAt;
  time.textContent = timeFormat.format(new Date(incident.openedAt));
  const acked = acknowledged.has(incident.id);
  panelAck.hidden = acked;
  panelAck.disabled = acknowledging.has(incident.id);
  panelAck.textContent = acknowledging.has(incident.id) ? 'Acknowledging…' : 'Ack';
  panelAck.setAttribute('aria-label', `Acknowledge ${incident.id}`);
  panel.querySelector('[data-testid="panel-acked"]').hidden = !acked;
}

panelAck.addEventListener('click', async () => {
  const id = selectedId;
  if (!currentIncidents.has(id) || acknowledged.has(id) || acknowledging.has(id)) return;
  acknowledging.add(id);
  panelStatus.textContent = '';
  updatePanel();
  try {
    await ack(id);
    acknowledged.add(id);
    const mark = rows.get(id)?.querySelector('.ownership');
    if (mark) {
      mark.dataset.testid = 'acked';
      mark.textContent = 'Acked';
    }
    if (selectedId === id) panelStatus.textContent = `${id} acknowledged.`;
  } catch {
    if (selectedId === id) panelStatus.textContent = `Could not acknowledge ${id}. Try again.`;
  } finally {
    acknowledging.delete(id);
    updatePanel();
  }
});

panel.querySelector('.panel-close').addEventListener('click', () => {
  const previous = rows.get(selectedId);
  selectedId = null;
  updatePanel();
  updateSelection();
  previous?.focus();
});

function render(incidents) {
  currentIncidents = new Map(incidents.map((incident) => [incident.id, incident]));
  const sorted = [...incidents].sort((a, b) => Date.parse(b.openedAt) - Date.parse(a.openedAt));
  const active = new Set(sorted.map((incident) => incident.id));
  for (const [id, row] of rows) {
    if (!active.has(id)) {
      row.remove();
      rows.delete(id);
    }
  }
  sorted.forEach((incident, index) => {
    let row = rows.get(incident.id);
    if (!row) {
      row = createRow(incident);
      rows.set(incident.id, row);
    }
    row.className = `row ${incident.severity}`;
    row.querySelector('.id').textContent = incident.id;
    row.querySelector('.sev').textContent = incident.severity;
    row.querySelector('.what').textContent = `${incident.service} · ${incident.region} · ${incident.summary}`;
    const time = row.querySelector('time');
    time.dateTime = incident.openedAt;
    time.textContent = timeFormat.format(new Date(incident.openedAt));
    time.title = incident.openedAt;
    if (list.children[index] !== row) list.insertBefore(row, list.children[index] ?? null);
  });
  empty.hidden = sorted.length !== 0;
  updatePanel();
  updateSelection();
}

async function refresh() {
  if (refreshing) return;
  refreshing = true;
  try {
    const page = await fetchIncidents();
    render(page.incidents);
    loader.remove();
    status.textContent = 'Live · refreshes every 2 seconds';
  } catch {
    status.textContent = 'Could not update incidents. Retrying automatically.';
  } finally {
    refreshing = false;
  }
}

void refresh();
setInterval(refresh, 2000);
