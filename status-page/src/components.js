// Pure rendering components: take data, return HTML strings.
// Framework-free so they run in the browser and under node:test alike.

const STATUS_LABELS = {
  operational: 'Operational',
  degraded: 'Degraded',
  outage: 'Outage',
};

export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function overallStatus(services) {
  if (services.some((s) => s.status === 'outage')) return 'outage';
  if (services.some((s) => s.status === 'degraded')) return 'degraded';
  return 'operational';
}

export function renderServiceStatus(service) {
  const label = STATUS_LABELS[service.status] ?? service.status;
  return `<li class="service service--${escapeHtml(service.status)}" data-service-id="${escapeHtml(service.id)}">
  <span class="service__name">${escapeHtml(service.name)}</span>
  <span class="service__badge">${escapeHtml(label)}</span>
</li>`;
}

export function renderServiceList(services) {
  return `<ul class="service-list">
${services.map(renderServiceStatus).join('\n')}
</ul>`;
}

export function renderIncident(incident) {
  const updates = incident.updates
    .map(
      (u) => `    <li class="incident__update">
      <time datetime="${escapeHtml(u.at)}">${escapeHtml(u.at.replace('T', ' ').replace('Z', ' UTC'))}</time>
      <p>${escapeHtml(u.text)}</p>
    </li>`
    )
    .join('\n');
  return `<article class="incident incident--${escapeHtml(incident.status)}" data-incident-id="${escapeHtml(incident.id)}">
  <h3 class="incident__title">${escapeHtml(incident.title)}</h3>
  <span class="incident__status">${escapeHtml(incident.status)}</span>
  <ol class="incident__updates">
${updates}
  </ol>
</article>`;
}

export function renderTimeline(incidents) {
  if (incidents.length === 0) {
    return '<p class="timeline timeline--empty">No incidents reported.</p>';
  }
  const sorted = [...incidents].sort(
    (a, b) => new Date(b.startedAt) - new Date(a.startedAt)
  );
  return `<section class="timeline">
${sorted.map(renderIncident).join('\n')}
</section>`;
}

export function renderStatusPage({ services, incidents }) {
  const overall = overallStatus(services);
  const label = STATUS_LABELS[overall];
  return `<header class="banner banner--${overall}">
  <h1>Service Status</h1>
  <p class="banner__overall">${label}</p>
</header>
<main>
  <h2>Services</h2>
${renderServiceList(services)}
  <h2>Incident Timeline</h2>
${renderTimeline(incidents)}
</main>`;
}
