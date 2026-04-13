import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile, readdir } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { env } from "../config/env.js";
import { Orchestrator } from "../services/orchestrator.js";
import { loadProjectInput } from "../services/spec-loader.js";
import { createRunId } from "../utils/ids.js";
import type { RunSummary, RoutingPolicy, RunEvent } from "../types/domain.js";

const HOST = "127.0.0.1";
const PORT = Number(process.env.UI_PORT ?? 4173);
const UI_DIR = resolve(process.cwd(), "ui");
const OUTPUT_DIR = resolve(process.cwd(), "output");

type RunStatus = "queued" | "running" | "completed" | "failed";

interface ActiveRunState {
  runId: string;
  status: RunStatus;
  events: RunEvent[];
  summary?: RunSummary;
  error?: string;
}

const runStates = new Map<string, ActiveRunState>();
const sseClients = new Map<string, Set<ServerResponse>>();

const mimeByExt: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8"
};

function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

async function readJsonBody<T>(req: IncomingMessage): Promise<T> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString("utf-8");
  return JSON.parse(raw) as T;
}

function ensureRunState(runId: string): ActiveRunState {
  const existing = runStates.get(runId);
  if (existing) return existing;
  const state: ActiveRunState = { runId, status: "queued", events: [] };
  runStates.set(runId, state);
  return state;
}

function pushEvent(event: RunEvent): void {
  const state = ensureRunState(event.runId);
  state.events.push(event);

  const clients = sseClients.get(event.runId);
  if (!clients) return;

  const line = `data: ${JSON.stringify(event)}\n\n`;
  for (const client of clients) {
    client.write(line);
  }
}

function openSse(res: ServerResponse): void {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive"
  });
}

async function loadRunSummaries(): Promise<RunSummary[]> {
  try {
    const files = await readdir(OUTPUT_DIR);
    const runFiles = files.filter((f) => f.endsWith(".json") && !f.endsWith(".brightdata.mcp.json"));

    const summaries = await Promise.all(
      runFiles.map(async (filename) => {
        const raw = await readFile(join(OUTPUT_DIR, filename), "utf-8");
        return JSON.parse(raw) as RunSummary;
      })
    );

    return summaries.sort((a, b) => b.runId.localeCompare(a.runId));
  } catch {
    return [];
  }
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);

    if (req.method === "GET" && url.pathname === "/api/health") {
      sendJson(res, 200, { ok: true, status: "up" });
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/runs") {
      const runs = await loadRunSummaries();
      sendJson(res, 200, { runs });
      return;
    }

    if (req.method === "GET" && url.pathname.startsWith("/api/run-status/")) {
      const runId = url.pathname.replace("/api/run-status/", "");
      const state = runStates.get(runId);
      sendJson(res, 200, {
        ok: true,
        state: state ?? { runId, status: "queued", events: [] }
      });
      return;
    }

    if (req.method === "GET" && url.pathname.startsWith("/api/run-events/")) {
      const runId = url.pathname.replace("/api/run-events/", "");
      const state = ensureRunState(runId);

      openSse(res);

      const clients = sseClients.get(runId) ?? new Set<ServerResponse>();
      clients.add(res);
      sseClients.set(runId, clients);

      for (const event of state.events) {
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      }

      req.on("close", () => {
        const current = sseClients.get(runId);
        if (!current) return;
        current.delete(res);
        if (current.size === 0) sseClients.delete(runId);
      });

      return;
    }

    if (req.method === "POST" && url.pathname === "/api/run") {
      interface RunRequest {
        specsPath?: string;
        recipient?: string;
        policy?: RoutingPolicy;
        dryRun?: boolean;
        sendEmails?: boolean;
      }

      const body = await readJsonBody<RunRequest>(req);
      const runId = createRunId();
      const state = ensureRunState(runId);
      state.status = "queued";

      const specsPath = resolve(process.cwd(), body.specsPath ?? "examples/specs.json");

      void (async () => {
        try {
          const input = await loadProjectInput(specsPath);
          state.status = "running";

          const orchestrator = new Orchestrator({
            runId,
            input,
            policy: (body.policy ?? env.ROUTING_POLICY) as RoutingPolicy,
            recipient: body.recipient ?? env.REPORT_RECIPIENT,
            dryRun: body.dryRun ?? env.DRY_RUN,
            sendEmails: body.sendEmails ?? false,
            onEvent: (event) => pushEvent(event)
          });

          const summary = await orchestrator.run();
          state.summary = summary;
          state.status = "completed";
        } catch (error) {
          state.status = "failed";
          state.error = error instanceof Error ? error.message : String(error);
          pushEvent({
            runId,
            type: "run_failed",
            message: state.error,
            timestamp: new Date().toISOString()
          });
        }
      })();

      sendJson(res, 202, { ok: true, runId, status: "queued" });
      return;
    }

    if (req.method === "GET" && url.pathname.startsWith("/output/")) {
      const outputPath = join(process.cwd(), url.pathname.replace(/\.\./g, ""));
      const file = await readFile(outputPath);
      const ext = extname(outputPath);
      res.writeHead(200, { "Content-Type": mimeByExt[ext] ?? "text/plain; charset=utf-8" });
      res.end(file);
      return;
    }

    const pathname = url.pathname === "/" ? "/index.html" : url.pathname;
    const safePath = pathname.replace(/\.\./g, "");
    const filePath = join(UI_DIR, safePath);

    const file = await readFile(filePath);
    const ext = extname(filePath);
    res.writeHead(200, { "Content-Type": mimeByExt[ext] ?? "text/plain; charset=utf-8" });
    res.end(file);
  } catch (error) {
    sendJson(res, 500, {
      ok: false,
      error: error instanceof Error ? error.message : String(error)
    });
  }
}).listen(PORT, HOST, () => {
  console.log(`UI running on http://${HOST}:${PORT}`);
});
