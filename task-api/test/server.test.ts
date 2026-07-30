import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createApp } from "../src/server.js";

let server: Server;
let base: string;

before(async () => {
  server = createApp();
  await new Promise<void>((resolve) => server.listen(0, resolve));
  base = `http://localhost:${(server.address() as AddressInfo).port}`;
});

after(() => new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve()))));

async function api(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { "content-type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

describe("HTTP API", () => {
  it("POST /tasks creates a task", async () => {
    const res = await api("POST", "/tasks", { title: "http task" });
    assert.equal(res.status, 201);
    assert.equal(res.body.title, "http task");
    assert.equal(res.body.status, "pending");
  });

  it("POST /tasks is idempotent with Idempotency-Key header", async () => {
    const a = await api("POST", "/tasks", { title: "once" }, { "idempotency-key": "http-k1" });
    const b = await api("POST", "/tasks", { title: "twice" }, { "idempotency-key": "http-k1" });
    assert.equal(b.body.id, a.body.id);
    assert.equal(b.body.title, "once");
  });

  it("POST /tasks validates title and JSON body", async () => {
    assert.equal((await api("POST", "/tasks", { title: "" })).status, 400);
    const bad = await fetch(`${base}/tasks`, { method: "POST", body: "not json" });
    assert.equal(bad.status, 400);
  });

  it("GET /tasks/:id returns the task, 404 for unknown id", async () => {
    const created = await api("POST", "/tasks", { title: "lookup" });
    const found = await api("GET", `/tasks/${created.body.id}`);
    assert.equal(found.status, 200);
    assert.equal(found.body.id, created.body.id);
    assert.equal((await api("GET", "/tasks/nope")).status, 404);
  });

  it("GET /tasks filters by status and title", async () => {
    await api("POST", "/tasks", { title: "filter-me-unique" });
    const byTitle = await api("GET", "/tasks?title=filter-me-unique");
    assert.equal(byTitle.status, 200);
    assert.equal(byTitle.body.length, 1);
    assert.equal((await api("GET", "/tasks?status=bogus")).status, 400);
  });

  it("POST /tasks/:id/retry rejects non-failed tasks and missing retryKey", async () => {
    const created = await api("POST", "/tasks", { title: "retry-http" });
    assert.equal((await api("POST", `/tasks/${created.body.id}/retry`, {})).status, 400);
    assert.equal((await api("POST", `/tasks/${created.body.id}/retry`, { retryKey: "r1" })).status, 409);
    assert.equal((await api("POST", "/tasks/nope/retry", { retryKey: "r1" })).status, 404);
  });

  it("returns 404 for unknown routes", async () => {
    assert.equal((await api("GET", "/unknown")).status, 404);
  });
});
