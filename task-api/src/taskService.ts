import { randomUUID } from "node:crypto";

export type TaskStatus = "pending" | "running" | "succeeded" | "failed";

export interface Task {
  id: string;
  title: string;
  status: TaskStatus;
  attempts: number;
  idempotencyKey?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTaskInput {
  title: string;
  idempotencyKey?: string;
}

export interface QueryTaskFilter {
  status?: TaskStatus;
  title?: string;
}

export class TaskNotFoundError extends Error {
  constructor(id: string) {
    super(`task not found: ${id}`);
    this.name = "TaskNotFoundError";
  }
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConflictError";
  }
}

export class TaskService {
  private readonly tasks = new Map<string, Task>();
  private readonly byIdempotencyKey = new Map<string, string>();
  private readonly retryKeys = new Map<string, string>(); // retryKey -> taskId at retry time

  /**
   * Create a task. If `idempotencyKey` is provided and a task was already
   * created with the same key, the existing task is returned unchanged.
   */
  createTask(input: CreateTaskInput): Task {
    if (!input.title || input.title.trim() === "") {
      throw new ValidationError("title is required");
    }
    if (input.idempotencyKey !== undefined) {
      const existingId = this.byIdempotencyKey.get(input.idempotencyKey);
      if (existingId !== undefined) {
        return this.getTask(existingId);
      }
    }
    const now = new Date().toISOString();
    const task: Task = {
      id: randomUUID(),
      title: input.title.trim(),
      status: "pending",
      attempts: 0,
      idempotencyKey: input.idempotencyKey,
      createdAt: now,
      updatedAt: now,
    };
    this.tasks.set(task.id, task);
    if (input.idempotencyKey !== undefined) {
      this.byIdempotencyKey.set(input.idempotencyKey, task.id);
    }
    return { ...task };
  }

  getTask(id: string): Task {
    const task = this.tasks.get(id);
    if (!task) {
      throw new TaskNotFoundError(id);
    }
    return { ...task };
  }

  listTasks(filter: QueryTaskFilter = {}): Task[] {
    const result: Task[] = [];
    for (const task of this.tasks.values()) {
      if (filter.status !== undefined && task.status !== filter.status) continue;
      if (filter.title !== undefined && !task.title.includes(filter.title)) continue;
      result.push({ ...task });
    }
    return result;
  }

  /** Transition helpers used to simulate task execution. */
  markRunning(id: string): Task {
    return this.transition(id, "running", (t) => {
      if (t.status !== "pending") {
        throw new ConflictError(`cannot start task in status ${t.status}`);
      }
      t.attempts += 1;
    });
  }

  markSucceeded(id: string): Task {
    return this.transition(id, "succeeded", (t) => {
      if (t.status !== "running") {
        throw new ConflictError(`cannot succeed task in status ${t.status}`);
      }
    });
  }

  markFailed(id: string): Task {
    return this.transition(id, "failed", (t) => {
      if (t.status !== "running") {
        throw new ConflictError(`cannot fail task in status ${t.status}`);
      }
    });
  }

  /**
   * Retry a failed task. Idempotent: repeating the same `retryKey` for the
   * same task returns the current task state without scheduling a new attempt.
   */
  retryTask(id: string, retryKey: string): Task {
    if (!retryKey || retryKey.trim() === "") {
      throw new ValidationError("retryKey is required");
    }
    const task = this.tasks.get(id);
    if (!task) {
      throw new TaskNotFoundError(id);
    }
    const scopedKey = `${id}:${retryKey}`;
    if (this.retryKeys.has(scopedKey)) {
      return { ...task };
    }
    if (task.status !== "failed") {
      throw new ConflictError(`cannot retry task in status ${task.status}`);
    }
    this.retryKeys.set(scopedKey, id);
    task.status = "pending";
    task.updatedAt = new Date().toISOString();
    return { ...task };
  }

  private transition(id: string, status: TaskStatus, guard: (t: Task) => void): Task {
    const task = this.tasks.get(id);
    if (!task) {
      throw new TaskNotFoundError(id);
    }
    guard(task);
    task.status = status;
    task.updatedAt = new Date().toISOString();
    return { ...task };
  }
}
