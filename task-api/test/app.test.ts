import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createApp } from "../src/app.js";
import { TaskService, type Task } from "../src/taskService.js";

let server: Server;
let baseUrl: string;
let service: TaskService;

beforeAll(async () => {
  service = new TaskService();
  server = createApp(service);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const { port } = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) =>
    server.close((err) => (err ? reject(err) : resolve())),
  );
});

async function post(path: string, body?: unknown, headers: Record<string, string> = {}) {
  const res = await fetch(baseUrl + path, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

describe("HTTP task API", () => {
  it("POST /tasks creates a task (201)", async () => {
    const { status, body } = await post("/tasks", { name: "deploy", payload: { env: "ci" } });
    expect(status).toBe(201);
    expect(body.status).toBe("pending");
    expect(body.attempts).toBe(1);
  });

  it("POST /tasks with same Idempotency-Key returns existing task (200)", async () => {
    const first = await post("/tasks", { name: "once" }, { "idempotency-key": "http-k1" });
    const second = await post("/tasks", { name: "once" }, { "idempotency-key": "http-k1" });
    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(second.body.id).toBe(first.body.id);
  });

  it("POST /tasks without name returns 400", async () => {
    const { status } = await post("/tasks", { payload: {} });
    expect(status).toBe(400);
  });

  it("POST /tasks with invalid JSON returns 400", async () => {
    const res = await fetch(baseUrl + "/tasks", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{not json",
    });
    expect(res.status).toBe(400);
  });

  it("GET /tasks/:id returns the task, unknown id returns 404", async () => {
    const created = await post("/tasks", { name: "lookup" });
    const res = await fetch(`${baseUrl}/tasks/${created.body.id}`);
    expect(res.status).toBe(200);
    const task = (await res.json()) as Task;
    expect(task.name).toBe("lookup");

    const missing = await fetch(`${baseUrl}/tasks/does-not-exist`);
    expect(missing.status).toBe(404);
  });

  it("GET /tasks lists tasks", async () => {
    const res = await fetch(`${baseUrl}/tasks`);
    expect(res.status).toBe(200);
    const tasks = (await res.json()) as Task[];
    expect(tasks.length).toBeGreaterThan(0);
  });

  it("POST /tasks/:id/retry retries a failed task and is idempotent", async () => {
    const created = await post("/tasks", { name: "flaky" });
    service.setStatus(created.body.id, "failed");

    const retry1 = await post(`/tasks/${created.body.id}/retry`, undefined, {
      "idempotency-key": "retry-1",
    });
    expect(retry1.status).toBe(202);
    expect(retry1.body.attempts).toBe(2);
    expect(retry1.body.status).toBe("pending");

    const replay = await post(`/tasks/${created.body.id}/retry`, undefined, {
      "idempotency-key": "retry-1",
    });
    expect(replay.status).toBe(200);
    expect(replay.body.attempts).toBe(2);
  });

  it("POST /tasks/:id/retry on non-failed task returns 409", async () => {
    const created = await post("/tasks", { name: "healthy" });
    const { status } = await post(`/tasks/${created.body.id}/retry`);
    expect(status).toBe(409);
  });

  it("unknown route returns 404", async () => {
    const res = await fetch(`${baseUrl}/nope`);
    expect(res.status).toBe(404);
  });
});
