# Minimal SaaS Status Page

A dependency-free status page with:

- **Overall status banner** — derived from the most severe service status.
- **Service status list** — per-service state (operational / degraded / outage / maintenance).
- **Incident timeline** — events rendered newest first, with an empty state.
- **Mobile-first layout** — single column by default, two-column service grid at ≥600px.

## Run the demo

Serve the folder with any static server, e.g.:

```bash
cd status-page
npx serve .   # or: python3 -m http.server
```

Then open `index.html` in a browser. Sample data lives in `src/data.js`.

## Run the tests

Component tests use the built-in Node.js test runner (Node 18+):

```bash
cd status-page
npm test
```
