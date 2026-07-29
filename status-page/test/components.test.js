import test from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeHtml,
  overallStatus,
  renderServiceStatus,
  renderServiceList,
  renderIncident,
  renderTimeline,
  renderStatusPage,
} from '../src/components.js';
import { services, incidents } from '../src/data.js';

test('escapeHtml escapes dangerous characters', () => {
  assert.equal(
    escapeHtml(`<img src="x" onerror='a&b'>`),
    '&lt;img src=&quot;x&quot; onerror=&#39;a&amp;b&#39;&gt;'
  );
});

test('overallStatus picks the worst service status', () => {
  assert.equal(overallStatus([{ status: 'operational' }]), 'operational');
  assert.equal(
    overallStatus([{ status: 'operational' }, { status: 'degraded' }]),
    'degraded'
  );
  assert.equal(
    overallStatus([{ status: 'degraded' }, { status: 'outage' }]),
    'outage'
  );
});

test('renderServiceStatus renders name, badge and status class', () => {
  const html = renderServiceStatus({ id: 'api', name: 'API', status: 'operational' });
  assert.match(html, /service--operational/);
  assert.match(html, /data-service-id="api"/);
  assert.match(html, />API</);
  assert.match(html, />Operational</);
});

test('renderServiceStatus escapes untrusted service names', () => {
  const html = renderServiceStatus({ id: 'x', name: '<script>', status: 'outage' });
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
});

test('renderServiceList renders one item per service', () => {
  const html = renderServiceList(services);
  const count = (html.match(/data-service-id=/g) || []).length;
  assert.equal(count, services.length);
});

test('renderIncident renders title, status and all updates', () => {
  const html = renderIncident(incidents[0]);
  assert.match(html, /Elevated database latency/);
  assert.match(html, /incident--monitoring/);
  const updates = (html.match(/incident__update"/g) || []).length;
  assert.equal(updates, incidents[0].updates.length);
});

test('renderTimeline sorts incidents newest first', () => {
  const html = renderTimeline(incidents);
  const posNew = html.indexOf('inc-3');
  const posOld = html.indexOf('inc-2');
  assert.ok(posNew !== -1 && posOld !== -1);
  assert.ok(posNew < posOld, 'newest incident should appear first');
});

test('renderTimeline handles empty incident list', () => {
  assert.match(renderTimeline([]), /No incidents reported/);
});

test('renderStatusPage composes banner, services and timeline', () => {
  const html = renderStatusPage({ services, incidents });
  assert.match(html, /banner--degraded/); // db is degraded in sample data
  assert.match(html, /Service Status/);
  assert.match(html, /Incident Timeline/);
  assert.match(html, /class="service-list"/);
  assert.match(html, /class="timeline"/);
});
