import { Command } from "commander";
import { resolve } from "node:path";
import { env } from "../config/env.js";
import { Orchestrator } from "../services/orchestrator.js";
import { loadProjectInput } from "../services/spec-loader.js";
import type { RoutingPolicy } from "../types/domain.js";
import { logStep } from "../utils/log.js";

export function buildProgram(): Command {
  const program = new Command();

  program
    .name("agentcash-commerce-router")
    .description("API Storefront Autopilot + Auto-Seller Loop")
    .version("0.1.0");

  program
    .command("run")
    .requiredOption("--specs <path>", "Path to project input JSON")
    .option("--dry-run", "Disable real side effects")
    .option("--no-send-emails", "Skip paid outreach/summary email sends")
    .option("--policy <policy>", "Routing policy (quality|cost|speed)")
    .option("--recipient <email>", "Summary email recipient")
    .action(
      async (opts: { specs: string; dryRun?: boolean; policy?: string; recipient?: string; sendEmails?: boolean }) => {
      const inputPath = resolve(process.cwd(), opts.specs);
      const input = await loadProjectInput(inputPath);
      const policy = (opts.policy ?? env.ROUTING_POLICY) as RoutingPolicy;
      const dryRun = opts.dryRun ?? env.DRY_RUN;
      const recipient = opts.recipient ?? env.REPORT_RECIPIENT;
      const sendEmails = opts.sendEmails ?? true;

      const orchestrator = new Orchestrator({
        input,
        policy,
        recipient,
        dryRun,
        sendEmails
      });

      const summary = await orchestrator.run();
      logStep(
        "done",
        `run=${summary.runId} storefronts=${summary.metrics.storefrontsPublished} emails=${summary.metrics.emailsSent} revenue=$${summary.metrics.estimatedRevenueUsd}`
      );
    });

  return program;
}
