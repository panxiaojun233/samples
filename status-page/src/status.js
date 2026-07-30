// Core domain logic for the minimal SaaS status page.

export const STATUS_LEVELS = ['operational', 'degraded', 'outage', 'maintenance'];

const STATUS_LABELS = {
  operational: 'Operational',
  degraded: 'Degraded Performance',
  outage: 'Major Outage',
  maintenance: 'Under Maintenance',
};

// Higher number = more severe.
const SEVERITY = { operational: 0, maintenance: 1, degraded: 2, outage: 3 };

export function statusLabel(status) {
  const label = STATUS_LABELS[status];
  if (!label) throw new Error(`Unknown status: ${status}`);
  return label;
}

// Overall status is the most severe status among all services.
export function overallStatus(services) {
  if (!Array.isArray(services) || services.length === 0) return 'operational';
  return services.reduce(
    (worst, svc) => (SEVERITY[svc.status] > SEVERITY[worst] ? svc.status : worst),
    'operational'
  );
}

export function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// Sort incident events newest first.
export function sortEvents(events) {
  return [...events].sort((a, b) => new Date(b.at) - new Date(a.at));
}
