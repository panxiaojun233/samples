# Status Page

Minimal SaaS status page: overall banner, per-service status list, incident
timeline, mobile-first responsive layout. No build step, no dependencies.

## Run

Open `index.html` via any static server, e.g.:

```sh
npx serve status-page
```

## Test

```sh
cd status-page
npm test
```

Component tests use the built-in `node:test` runner (Node 18+).
