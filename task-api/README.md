# Task API

Minimal TypeScript task API with in-memory storage.

## Features

- `POST /tasks` — create a task; `Idempotency-Key` header makes creation idempotent (replay returns 200 with the original task).
- `GET /tasks` — list tasks.
- `GET /tasks/:id` — fetch a task.
- `POST /tasks/:id/retry` — retry a failed task; `Idempotency-Key` header makes the retry idempotent (replay returns 200 without incrementing attempts).

Task shape: `{ id, name, payload, status, attempts, createdAt, updatedAt }` with status `pending | running | succeeded | failed`.

## Develop

```bash
npm install
npm run build   # type check
npm test        # vitest (unit + HTTP integration tests)
```
