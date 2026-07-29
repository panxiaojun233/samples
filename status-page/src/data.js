// Sample data for the demo status page.
export const services = [
  { id: 'api', name: 'API', status: 'operational' },
  { id: 'web', name: 'Web App', status: 'operational' },
  { id: 'db', name: 'Database', status: 'degraded' },
  { id: 'jobs', name: 'Background Jobs', status: 'operational' },
];

export const incidents = [
  {
    id: 'inc-3',
    title: 'Elevated database latency',
    status: 'monitoring',
    startedAt: '2026-07-29T08:12:00Z',
    updates: [
      { at: '2026-07-29T08:12:00Z', text: 'Investigating slow queries on primary DB.' },
      { at: '2026-07-29T08:40:00Z', text: 'Mitigation applied, monitoring recovery.' },
    ],
  },
  {
    id: 'inc-2',
    title: 'API 5xx spike',
    status: 'resolved',
    startedAt: '2026-07-27T14:03:00Z',
    updates: [
      { at: '2026-07-27T14:03:00Z', text: 'Error rate spiked after deploy.' },
      { at: '2026-07-27T14:20:00Z', text: 'Rolled back. Fully resolved.' },
    ],
  },
];
