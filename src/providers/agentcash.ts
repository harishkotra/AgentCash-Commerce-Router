import { env } from "../config/env.js";
import { runShell } from "../utils/shell.js";

export class AgentCashClient {
  constructor(private readonly dryRun: boolean) {}

  async discover(origin: string): Promise<string> {
    if (this.dryRun) {
      return JSON.stringify({
        origin,
        endpoints: [
          { path: "/api/search", method: "POST", price: 0.02 },
          { path: "/api/enrich", method: "POST", price: 0.04 }
        ]
      });
    }

    const result = await runShell(env.AGENTCASH_BIN, ["agentcash@latest", "discover", origin, "--format", "json"]);
    if (result.exitCode !== 0) {
      throw new Error(`agentcash discover failed: ${result.stderr || result.stdout}`);
    }
    return result.stdout;
  }

  async check(endpointUrl: string): Promise<string> {
    if (this.dryRun) {
      return JSON.stringify({ endpoint: endpointUrl, schema: { type: "object" }, price: 0.03 });
    }

    const result = await runShell(env.AGENTCASH_BIN, ["agentcash@latest", "check", endpointUrl, "--format", "json"]);
    if (result.exitCode !== 0) {
      throw new Error(`agentcash check failed: ${result.stderr || result.stdout}`);
    }
    return result.stdout;
  }

  async fetch(url: string, body?: Record<string, unknown>): Promise<string> {
    if (this.dryRun) {
      return JSON.stringify({ ok: true, url, body, paid: false, mode: "dry-run" });
    }

    const args = ["agentcash@latest", "fetch", url, "-m", body ? "POST" : "GET", "--format", "json"];
    if (body) {
      args.push("-b", JSON.stringify(body));
    }

    const result = await runShell(env.AGENTCASH_BIN, args);
    if (result.exitCode !== 0) {
      throw new Error(`agentcash fetch failed: ${result.stderr || result.stdout}`);
    }
    return result.stdout;
  }

  async getBalance(): Promise<string> {
    if (this.dryRun) {
      return JSON.stringify({ totalUsd: 14, network: "base" });
    }
    const result = await runShell(env.AGENTCASH_BIN, ["agentcash@latest", "balance", "--format", "json"]);
    if (result.exitCode !== 0) {
      throw new Error(`agentcash balance failed: ${result.stderr || result.stdout}`);
    }
    return result.stdout;
  }
}
