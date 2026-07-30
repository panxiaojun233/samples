// HTML-rendering components (pure functions returning markup strings).

import { escapeHtml, overallStatus, sortEvents, statusLabel } from './status.js';

export function renderOverallBanner(services) {
  const status = overallStatus(services);
  return `<section class="banner banner--${status}" role="status" aria-live="polite">
  <span class="banner__dot" aria-hidden="true"></span>
  <span class="banner__text">${escapeHtml(statusLabel(status))}</span>
</section>`;
}

export function renderServiceList(services) {
  const items = services
    .map(
      (svc) => `<li class="service service--${svc.status}">
    <span class="service__name">${escapeHtml(svc.name)}</span>
    <span class="service__status">${escapeHtml(statusLabel(svc.status))}</span>
  </li>`
    )
    .join('\n  ');
  return `<ul class="service-list">
  ${items}
</ul>`;
}

export function renderTimeline(events) {
  if (!events.length) {
    return `<p class="timeline-empty">No incidents reported.</p>`;
  }
  const items = sortEvents(events)
    .map(
      (evt) => `<li class="event event--${evt.status}">
    <time class="event__time" datetime="${escapeHtml(evt.at)}">${escapeHtml(evt.at)}</time>
    <h3 class="event__title">${escapeHtml(evt.title)}</h3>
    <p class="event__message">${escapeHtml(evt.message)}</p>
  </li>`
    )
    .join('\n  ');
  return `<ol class="timeline">
  ${items}
</ol>`;
}

export function renderStatusPage({ services, events }) {
  return `${renderOverallBanner(services)}
<h2 class="section-title">Services</h2>
${renderServiceList(services)}
<h2 class="section-title">Incident Timeline</h2>
${renderTimeline(events)}`;
}
