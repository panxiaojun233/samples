import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import {
  ConflictError,
  TaskNotFoundError,
  TaskService,
  ValidationError,
  type QueryTaskFilter,
  type TaskStatus,
} from "./taskService.js";

const STATUSES: TaskStatus[] = ["pending", "running", "succeeded", "failed"];

/**
 * HTTP API on top of TaskService (no external dependencies).
 *
 * POST   /tasks                 body: { title }, optional header Idempotency-Key
 * GET    /tasks                 query: ?status=&title=
 * GET    /tasks/:id
 * POST   /tasks/:id/retry       body: { retryKey }
 */
export function createApp(service: TaskService = new TaskService()): Server {
  return createServer((req, res) => {
    handle(service, req, res).catch((err) => sendError(res, err));
  });
}

async function handle(service: TaskService, req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? "/", "http://localhost");
  const parts = url.pathname.split("/").filter(Boolean);

  try {
    if (req.method === "POST" && parts.length === 1 && parts[0] === "tasks") {
      const body = await readJson(req);
      const idempotencyKey = header(req, "idempotency-key");
      const task = service.createTask({ title: body.title ?? "", idempotencyKey });
      return sendJson(res, 201, task);
    }
    if (req.method === "GET" && parts.length === 1 && parts[0] === "tasks") {
      const filter: QueryTaskFilter = {};
      const status = url.searchParams.get("status");
      if (status !== null) {
        if (!STATUSES.includes(status as TaskStatus)) {
          throw new ValidationError(`invalid status: ${status}`);
        }
        filter.status = status as TaskStatus;
      }
      const title = url.searchParams.get("title");
      if (title !== null) filter.title = title;
      return sendJson(res, 200, service.listTasks(filter));
    }
    if (req.method === "GET" && parts.length === 2 && parts[0] === "tasks") {
      return sendJson(res, 200, service.getTask(parts[1]));
    }
    if (req.method === "POST" && parts.length === 3 && parts[0] === "tasks" && parts[2] === "retry") {
      const body = await readJson(req);
      return sendJson(res, 200, service.retryTask(parts[1], body.retryKey ?? ""));
    }
    sendJson(res, 404, { error: "not found" });
  } catch (err) {
    sendError(res, err);
  }
}

function header(req: IncomingMessage, name: string): string | undefined {
  const value = req.headers[name];
  return Array.isArray(value) ? value[0] : value;
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown> & { title?: string; retryKey?: string }> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const raw = Buffer.concat(chunks).toString("utf8");
  if (raw.trim() === "") return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new ValidationError("invalid JSON body");
  }
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(payload));
}

function sendError(res: ServerResponse, err: unknown): void {
  if (err instanceof ValidationError) return sendJson(res, 400, { error: err.message });
  if (err instanceof TaskNotFoundError) return sendJson(res, 404, { error: err.message });
  if (err instanceof ConflictError) return sendJson(res, 409, { error: err.message });
  sendJson(res, 500, { error: "internal error" });
}
