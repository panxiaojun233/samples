import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  overallStatus,
  statusLabel,
  escapeHtml,
  sortEvents,
} from '../src/status.js';
import {
  renderOverallBanner,
  renderServiceList,
  renderTimeline,
  renderStatusPage,
} from '../src/components.js';

test('overallStatus picks the most severe status', () => {
  assert.equal(overallStatus([]), 'operational');
  assert.equal(overallStatus([{ status: 'operational' }]), 'operational');
  assert.equal(
    overallStatus([{ status: 'operational' }, { status: 'maintenance' }]),
    'maintenance'
  );
  assert.equal(
    overallStatus([{ status: 'degraded' }, { status: 'maintenance' }]),
    'degraded'
  );
  assert.equal(
    overallStatus([{ status: 'outage' }, { status: 'degraded' }]),
    'outage'
  );
});

test('statusLabel maps statuses and rejects unknown values', () => {
  assert.equal(statusLabel('operational'), 'Operational');
  assert.equal(statusLabel('outage'), 'Major Outage');
  assert.throws(() => statusLabel('bogus'), /Unknown status/);
});

test('escapeHtml neutralizes markup', () => {
  assert.equal(
    escapeHtml(`<img src=x onerror="a('b')">&`),
    '&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;'
  );
});

test('sortEvents orders newest first without mutating input', () => {
  const events = [
    { at: '2026-07-28T10:00:00Z', title: 'old' },
    { at: '2026-07-30T10:00:00Z', title: 'new' },
  ];
  const sorted = sortEvents(events);
  assert.equal(sorted[0].title, 'new');
  assert.equal(events[0].title, 'old'); // input untouched
});

test('renderOverallBanner reflects worst service status', () => {
  const html = renderOverallBanner([
    { name: 'API', status: 'operational' },
    { name: 'DB', status: 'outage' },
  ]);
  assert.match(html, /banner--outage/);
  assert.match(html, /Major Outage/);
  assert.match(html, /role="status"/);
});

test('renderServiceList renders each service with status class', () => {
  const html = renderServiceList([
    { name: 'API', status: 'operational' },
    { name: 'DB', status: 'degraded' },
  ]);
  assert.match(html, /service--operational/);
  assert.match(html, /service--degraded/);
  assert.match(html, />API</);
  assert.match(html, /Degraded Performance/);
});

test('renderServiceList escapes service names', () => {
  const html = renderServiceList([{ name: '<script>', status: 'operational' }]);
  assert.ok(!html.includes('<script>'));
  assert.match(html, /&lt;script&gt;/);
});

test('renderTimeline renders events newest first', () => {
  const html = renderTimeline([
    { at: '2026-07-28T10:00:00Z', status: 'operational', title: 'Older', message: 'a' },
    { at: '2026-07-30T10:00:00Z', status: 'outage', title: 'Newer', message: 'b' },
  ]);
  assert.ok(html.indexOf('Newer') < html.indexOf('Older'));
  assert.match(html, /event--outage/);
  assert.match(html, /datetime="2026-07-30T10:00:00Z"/);
});

test('renderTimeline shows empty state', () => {
  assert.match(renderTimeline([]), /No incidents reported/);
});

test('renderStatusPage composes banner, services and timeline', () => {
  const html = renderStatusPage({
    services: [{ name: 'API', status: 'operational' }],
    events: [
      { at: '2026-07-30T10:00:00Z', status: 'operational', title: 'Fine', message: 'ok' },
    ],
  });
  assert.match(html, /banner--operational/);
  assert.match(html, /class="service-list"/);
  assert.match(html, /class="timeline"/);
  assert.match(html, /Incident Timeline/);
});
