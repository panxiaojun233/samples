# Task API

A minimal TypeScript task API with in-memory storage. No runtime dependencies.

## Features

- **Create**: `POST /tasks` with `{ "title": "..." }`. Pass an `Idempotency-Key`
  header to make creation idempotent — repeating the same key returns the
  original task instead of creating a duplicate.
- **Query**: `GET /tasks/:id`, and `GET /tasks?status=&title=` with filters.
- **Idempotent retry**: `POST /tasks/:id/retry` with `{ "retryKey": "..." }`.
  Only `failed` tasks can be retried; repeating the same `retryKey` for a task
  is a no-op that returns the current state (safe against duplicate requests).

Task lifecycle: `pending -> running -> succeeded | failed`, with `failed ->
pending` via retry. Transition helpers (`markRunning`, `markSucceeded`,
`markFailed`) are exposed on `TaskService` to simulate execution.

## Usage

```bash
npm install
npm test        # compile + run unit and HTTP integration tests
npm run build
node dist/src/index.js   # start server (PORT env, default 3000)
```
