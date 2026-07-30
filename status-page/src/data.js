// Sample data used by the demo page.

export const services = [
  { name: 'API', status: 'operational' },
  { name: 'Web App', status: 'operational' },
  { name: 'Database', status: 'degraded' },
  { name: 'Background Jobs', status: 'maintenance' },
];

export const events = [
  {
    at: '2026-07-30T08:15:00Z',
    status: 'degraded',
    title: 'Elevated database latency',
    message: 'We are investigating slow queries affecting some dashboards.',
  },
  {
    at: '2026-07-29T21:00:00Z',
    status: 'maintenance',
    title: 'Scheduled maintenance for job workers',
    message: 'Background jobs paused during a rolling upgrade.',
  },
  {
    at: '2026-07-28T10:30:00Z',
    status: 'operational',
    title: 'Incident resolved',
    message: 'API error rates returned to normal after a config rollback.',
  },
];
