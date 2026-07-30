import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ConflictError,
  TaskNotFoundError,
  TaskService,
  ValidationError,
} from "../src/taskService.js";

describe("TaskService.createTask", () => {
  it("creates a pending task with generated id and timestamps", () => {
    const svc = new TaskService();
    const task = svc.createTask({ title: "build" });
    assert.ok(task.id);
    assert.equal(task.title, "build");
    assert.equal(task.status, "pending");
    assert.equal(task.attempts, 0);
    assert.ok(task.createdAt);
    assert.equal(task.createdAt, task.updatedAt);
  });

  it("rejects empty title", () => {
    const svc = new TaskService();
    assert.throws(() => svc.createTask({ title: "" }), ValidationError);
    assert.throws(() => svc.createTask({ title: "   " }), ValidationError);
  });

  it("is idempotent for the same idempotency key", () => {
    const svc = new TaskService();
    const a = svc.createTask({ title: "deploy", idempotencyKey: "k1" });
    const b = svc.createTask({ title: "deploy again", idempotencyKey: "k1" });
    assert.equal(b.id, a.id);
    assert.equal(b.title, "deploy");
    assert.equal(svc.listTasks().length, 1);
  });

  it("creates distinct tasks for distinct keys or no key", () => {
    const svc = new TaskService();
    const a = svc.createTask({ title: "t", idempotencyKey: "k1" });
    const b = svc.createTask({ title: "t", idempotencyKey: "k2" });
    const c = svc.createTask({ title: "t" });
    const d = svc.createTask({ title: "t" });
    const ids = new Set([a.id, b.id, c.id, d.id]);
    assert.equal(ids.size, 4);
  });
});

describe("TaskService query", () => {
  it("gets a task by id and throws for unknown id", () => {
    const svc = new TaskService();
    const task = svc.createTask({ title: "x" });
    assert.equal(svc.getTask(task.id).id, task.id);
    assert.throws(() => svc.getTask("missing"), TaskNotFoundError);
  });

  it("lists tasks with status and title filters", () => {
    const svc = new TaskService();
    const a = svc.createTask({ title: "alpha job" });
    const b = svc.createTask({ title: "beta job" });
    svc.markRunning(b.id);

    assert.equal(svc.listTasks().length, 2);
    assert.deepEqual(svc.listTasks({ status: "pending" }).map((t) => t.id), [a.id]);
    assert.deepEqual(svc.listTasks({ status: "running" }).map((t) => t.id), [b.id]);
    assert.deepEqual(svc.listTasks({ title: "alpha" }).map((t) => t.id), [a.id]);
    assert.equal(svc.listTasks({ status: "pending", title: "beta" }).length, 0);
  });

  it("returns copies so callers cannot mutate stored state", () => {
    const svc = new TaskService();
    const task = svc.createTask({ title: "safe" });
    const fetched = svc.getTask(task.id);
    fetched.status = "failed";
    assert.equal(svc.getTask(task.id).status, "pending");
  });
});

describe("TaskService lifecycle", () => {
  it("follows pending -> running -> succeeded and counts attempts", () => {
    const svc = new TaskService();
    const task = svc.createTask({ title: "run" });
    assert.equal(svc.markRunning(task.id).attempts, 1);
    assert.equal(svc.markSucceeded(task.id).status, "succeeded");
  });

  it("guards invalid transitions", () => {
    const svc = new TaskService();
    const task = svc.createTask({ title: "guard" });
    assert.throws(() => svc.markSucceeded(task.id), ConflictError);
    assert.throws(() => svc.markFailed(task.id), ConflictError);
    svc.markRunning(task.id);
    assert.throws(() => svc.markRunning(task.id), ConflictError);
  });
});

describe("TaskService.retryTask", () => {
  function failedTask(svc: TaskService) {
    const task = svc.createTask({ title: "flaky" });
    svc.markRunning(task.id);
    svc.markFailed(task.id);
    return task;
  }

  it("moves a failed task back to pending", () => {
    const svc = new TaskService();
    const task = failedTask(svc);
    const retried = svc.retryTask(task.id, "r1");
    assert.equal(retried.status, "pending");
    assert.equal(retried.attempts, 1);
  });

  it("is idempotent for the same retry key", () => {
    const svc = new TaskService();
    const task = failedTask(svc);
    svc.retryTask(task.id, "r1");
    svc.markRunning(task.id);
    // Duplicate retry with same key: no state change, no error.
    const dup = svc.retryTask(task.id, "r1");
    assert.equal(dup.status, "running");
    assert.equal(dup.attempts, 2);
  });

  it("allows a new retry with a different key after another failure", () => {
    const svc = new TaskService();
    const task = failedTask(svc);
    svc.retryTask(task.id, "r1");
    svc.markRunning(task.id);
    svc.markFailed(task.id);
    const retried = svc.retryTask(task.id, "r2");
    assert.equal(retried.status, "pending");
  });

  it("rejects retry of non-failed tasks and missing keys", () => {
    const svc = new TaskService();
    const task = svc.createTask({ title: "fresh" });
    assert.throws(() => svc.retryTask(task.id, "r1"), ConflictError);
    assert.throws(() => svc.retryTask(task.id, ""), ValidationError);
    assert.throws(() => svc.retryTask("missing", "r1"), TaskNotFoundError);
  });

  it("scopes retry keys per task", () => {
    const svc = new TaskService();
    const a = failedTask(svc);
    const b = failedTask(svc);
    assert.equal(svc.retryTask(a.id, "shared").status, "pending");
    assert.equal(svc.retryTask(b.id, "shared").status, "pending");
  });
});
