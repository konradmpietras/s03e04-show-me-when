import { fetchIncidents, ack } from './api.js';

const list = document.querySelector('[data-testid="incident-list"]');
const loader = document.querySelector('[data-testid="loader"]');
const empty = document.querySelector('[data-testid="empty"]');
const status = document.querySelector('[role="status"]');
const rows = new Map();
const acknowledged = new Set();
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
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.testid = 'ack';
  button.textContent = 'Ack';
  button.setAttribute('aria-label', `Acknowledge ${incident.id}`);
  button.addEventListener('click', async () => {
    if (acknowledged.has(incident.id)) return;
    button.disabled = true;
    button.textContent = 'Acknowledging…';
    try {
      await ack(incident.id);
      acknowledged.add(incident.id);
      const mark = document.createElement('span');
      mark.dataset.testid = 'acked';
      mark.textContent = 'Acked';
      button.replaceWith(mark);
      status.textContent = `${incident.id} acknowledged.`;
    } catch {
      button.disabled = false;
      button.textContent = 'Ack';
      status.textContent = `Could not acknowledge ${incident.id}. Try again.`;
    }
  });
  row.append(button);
  return row;
}

function render(incidents) {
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
