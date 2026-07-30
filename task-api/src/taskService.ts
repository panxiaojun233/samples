import { randomUUID } from "node:crypto";

export type TaskStatus = "pending" | "running" | "succeeded" | "failed";

export interface Task {
  id: string;
  name: string;
  payload: Record<string, unknown>;
  status: TaskStatus;
  attempts: number;
  createdAt: string;
  updatedAt: string;
}

export class TaskNotFoundError extends Error {
  constructor(id: string) {
    super(`task not found: ${id}`);
    this.name = "TaskNotFoundError";
  }
}

export class TaskConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TaskConflictError";
  }
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

export interface CreateTaskInput {
  name: string;
  payload?: Record<string, unknown>;
  /** Same key returns the previously created task instead of creating a new one. */
  idempotencyKey?: string;
}

export interface CreateTaskResult {
  task: Task;
  created: boolean;
}

export interface RetryResult {
  task: Task;
  retried: boolean;
}

export class TaskService {
  private tasks = new Map<string, Task>();
  private byIdempotencyKey = new Map<string, string>();
  /** retryKey -> attempts count observed when the retry was first applied */
  private retryKeys = new Map<string, { taskId: string; attempts: number }>();

  create(input: CreateTaskInput): CreateTaskResult {
    if (!input || typeof input.name !== "string" || input.name.trim() === "") {
      throw new ValidationError("name is required");
    }
    if (input.idempotencyKey !== undefined) {
      const existingId = this.byIdempotencyKey.get(input.idempotencyKey);
      if (existingId !== undefined) {
        return { task: this.get(existingId), created: false };
      }
    }
    const now = new Date().toISOString();
    const task: Task = {
      id: randomUUID(),
      name: input.name,
      payload: input.payload ?? {},
      status: "pending",
      attempts: 1,
      createdAt: now,
      updatedAt: now,
    };
    this.tasks.set(task.id, task);
    if (input.idempotencyKey !== undefined) {
      this.byIdempotencyKey.set(input.idempotencyKey, task.id);
    }
    return { task, created: true };
  }

  get(id: string): Task {
    const task = this.tasks.get(id);
    if (!task) throw new TaskNotFoundError(id);
    return task;
  }

  list(): Task[] {
    return [...this.tasks.values()];
  }

  /** Test/demo helper to move a task through its lifecycle. */
  setStatus(id: string, status: TaskStatus): Task {
    const task = this.get(id);
    task.status = status;
    task.updatedAt = new Date().toISOString();
    return task;
  }

  /**
   * Retry a failed task. Idempotent: replaying the same retryKey returns the
   * current task state without incrementing attempts again.
   */
  retry(id: string, retryKey?: string): RetryResult {
    const task = this.get(id);
    if (retryKey !== undefined) {
      const seen = this.retryKeys.get(retryKey);
      if (seen !== undefined) {
        if (seen.taskId !== id) {
          throw new TaskConflictError(
            `retry key already used for another task`,
          );
        }
        return { task, retried: false };
      }
    }
    if (task.status !== "failed") {
      throw new TaskConflictError(
        `only failed tasks can be retried (status: ${task.status})`,
      );
    }
    task.status = "pending";
    task.attempts += 1;
    task.updatedAt = new Date().toISOString();
    if (retryKey !== undefined) {
      this.retryKeys.set(retryKey, { taskId: id, attempts: task.attempts });
    }
    return { task, retried: true };
  }
}
