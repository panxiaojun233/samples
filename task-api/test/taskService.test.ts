import { describe, expect, it } from "vitest";
import {
  TaskConflictError,
  TaskNotFoundError,
  TaskService,
  ValidationError,
} from "../src/taskService.js";

describe("TaskService.create", () => {
  it("creates a pending task with attempts=1", () => {
    const svc = new TaskService();
    const { task, created } = svc.create({ name: "build", payload: { n: 1 } });
    expect(created).toBe(true);
    expect(task.id).toBeTruthy();
    expect(task.status).toBe("pending");
    expect(task.attempts).toBe(1);
    expect(task.payload).toEqual({ n: 1 });
  });

  it("rejects empty name", () => {
    const svc = new TaskService();
    expect(() => svc.create({ name: "" })).toThrow(ValidationError);
    expect(() => svc.create({ name: "   " })).toThrow(ValidationError);
  });

  it("is idempotent for the same idempotencyKey", () => {
    const svc = new TaskService();
    const first = svc.create({ name: "a", idempotencyKey: "k1" });
    const second = svc.create({ name: "a", idempotencyKey: "k1" });
    expect(second.created).toBe(false);
    expect(second.task.id).toBe(first.task.id);
    expect(svc.list()).toHaveLength(1);
  });

  it("creates separate tasks for different keys or no key", () => {
    const svc = new TaskService();
    svc.create({ name: "a", idempotencyKey: "k1" });
    svc.create({ name: "a", idempotencyKey: "k2" });
    svc.create({ name: "a" });
    svc.create({ name: "a" });
    expect(svc.list()).toHaveLength(4);
  });
});

describe("TaskService.get / list", () => {
  it("returns a task by id", () => {
    const svc = new TaskService();
    const { task } = svc.create({ name: "x" });
    expect(svc.get(task.id)).toEqual(task);
  });

  it("throws TaskNotFoundError for unknown id", () => {
    const svc = new TaskService();
    expect(() => svc.get("missing")).toThrow(TaskNotFoundError);
  });

  it("lists all tasks", () => {
    const svc = new TaskService();
    svc.create({ name: "a" });
    svc.create({ name: "b" });
    expect(svc.list().map((t) => t.name).sort()).toEqual(["a", "b"]);
  });
});

describe("TaskService.retry", () => {
  function failedTask(svc: TaskService) {
    const { task } = svc.create({ name: "job" });
    svc.setStatus(task.id, "failed");
    return task;
  }

  it("retries a failed task: pending again, attempts incremented", () => {
    const svc = new TaskService();
    const task = failedTask(svc);
    const { task: after, retried } = svc.retry(task.id, "r1");
    expect(retried).toBe(true);
    expect(after.status).toBe("pending");
    expect(after.attempts).toBe(2);
  });

  it("is idempotent: same retryKey does not increment attempts again", () => {
    const svc = new TaskService();
    const task = failedTask(svc);
    svc.retry(task.id, "r1");
    const replay = svc.retry(task.id, "r1");
    expect(replay.retried).toBe(false);
    expect(replay.task.attempts).toBe(2);
    // replay works even after status changed
    svc.setStatus(task.id, "running");
    const replay2 = svc.retry(task.id, "r1");
    expect(replay2.retried).toBe(false);
    expect(replay2.task.attempts).toBe(2);
  });

  it("rejects retry of non-failed tasks", () => {
    const svc = new TaskService();
    const { task } = svc.create({ name: "job" });
    expect(() => svc.retry(task.id, "r1")).toThrow(TaskConflictError);
  });

  it("rejects reusing a retryKey on a different task", () => {
    const svc = new TaskService();
    const t1 = failedTask(svc);
    const t2 = failedTask(svc);
    svc.retry(t1.id, "shared");
    expect(() => svc.retry(t2.id, "shared")).toThrow(TaskConflictError);
  });

  it("allows multiple retries with distinct keys", () => {
    const svc = new TaskService();
    const task = failedTask(svc);
    svc.retry(task.id, "r1");
    svc.setStatus(task.id, "failed");
    const { task: after } = svc.retry(task.id, "r2");
    expect(after.attempts).toBe(3);
  });

  it("throws for unknown task id", () => {
    const svc = new TaskService();
    expect(() => svc.retry("missing")).toThrow(TaskNotFoundError);
  });
});
