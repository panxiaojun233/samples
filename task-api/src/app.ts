import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import {
  TaskConflictError,
  TaskNotFoundError,
  TaskService,
  ValidationError,
} from "./taskService.js";

const TASK_ROUTE = /^\/tasks\/([^/]+)$/;
const RETRY_ROUTE = /^\/tasks\/([^/]+)\/retry$/;

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const raw = Buffer.concat(chunks).toString("utf8");
  if (raw.trim() === "") return {};
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      throw new ValidationError("body must be a JSON object");
    }
    return parsed as Record<string, unknown>;
  } catch (err) {
    if (err instanceof ValidationError) throw err;
    throw new ValidationError("invalid JSON body");
  }
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

export function createApp(service: TaskService = new TaskService()): Server {
  return createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const path = url.pathname;
    try {
      if (req.method === "POST" && path === "/tasks") {
        const body = await readJsonBody(req);
        const idempotencyKey =
          typeof req.headers["idempotency-key"] === "string"
            ? req.headers["idempotency-key"]
            : undefined;
        const { task, created } = service.create({
          name: body.name as string,
          payload: body.payload as Record<string, unknown> | undefined,
          idempotencyKey,
        });
        sendJson(res, created ? 201 : 200, task);
        return;
      }
      if (req.method === "GET" && path === "/tasks") {
        sendJson(res, 200, service.list());
        return;
      }
      const getMatch = path.match(TASK_ROUTE);
      if (req.method === "GET" && getMatch) {
        sendJson(res, 200, service.get(decodeURIComponent(getMatch[1])));
        return;
      }
      const retryMatch = path.match(RETRY_ROUTE);
      if (req.method === "POST" && retryMatch) {
        const retryKey =
          typeof req.headers["idempotency-key"] === "string"
            ? req.headers["idempotency-key"]
            : undefined;
        const { task, retried } = service.retry(
          decodeURIComponent(retryMatch[1]),
          retryKey,
        );
        sendJson(res, retried ? 202 : 200, task);
        return;
      }
      sendJson(res, 404, { error: "not found" });
    } catch (err) {
      if (err instanceof ValidationError) {
        sendJson(res, 400, { error: err.message });
      } else if (err instanceof TaskNotFoundError) {
        sendJson(res, 404, { error: err.message });
      } else if (err instanceof TaskConflictError) {
        sendJson(res, 409, { error: err.message });
      } else {
        sendJson(res, 500, { error: "internal error" });
      }
    }
  });
}
