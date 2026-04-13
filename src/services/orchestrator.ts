import { writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { env } from "../config/env.js";
import { AgentCashClient } from "../providers/agentcash.js";
import { BrightDataClient } from "../providers/brightdata.js";
import { FeatherlessClient } from "../providers/featherless.js";
import { OpenAIClient } from "../providers/openai.js";
import { TavilyClient } from "../providers/tavily.js";
import { CapabilityRouter } from "../core/router.js";
import { renderSummaryEmail } from "../templates/email.js";
import type { ProjectInput, ProviderTrace, RoutingPolicy, RunSummary, StorefrontPage, RunEvent } from "../types/domain.js";
import { createRunId } from "../utils/ids.js";
import { logStep } from "../utils/log.js";
import { LeadService } from "./lead-service.js";
import { OutreachService } from "./outreach-service.js";
import { ReportService } from "./report-service.js";
import { StorefrontService } from "./storefront-service.js";

interface OrchestratorOptions {
  input: ProjectInput;
  policy: RoutingPolicy;
  recipient: string;
  dryRun: boolean;
  sendEmails?: boolean;
  runId?: string;
  onEvent?: (event: RunEvent) => void;
}

export class Orchestrator {
  private readonly agentcash: AgentCashClient;
  private readonly tavily = new TavilyClient();
  private readonly brightData = new BrightDataClient();
  private readonly openai = new OpenAIClient();
  private readonly featherless = new FeatherlessClient();
  private readonly storefrontService = new StorefrontService();
  private readonly leadService = new LeadService();
  private readonly outreachService = new OutreachService();
  private readonly reportService = new ReportService();

  constructor(private readonly options: OrchestratorOptions) {
    this.agentcash = new AgentCashClient(options.dryRun);
  }

  private emit(event: Omit<RunEvent, "timestamp">): void {
    this.options.onEvent?.({
      ...event,
      timestamp: new Date().toISOString()
    });
  }

  private async writeStorefrontPreviews(runId: string, pages: StorefrontPage[]): Promise<string[]> {
    const previewsDir = join(process.cwd(), "output", "storefronts", runId);
    await mkdir(previewsDir, { recursive: true });

    await Promise.all(
      pages.map((p) => writeFile(join(previewsDir, `${p.slug}.html`), p.html, "utf-8"))
    );

    return pages.map((p) => `/output/storefronts/${runId}/${p.slug}.html`);
  }

  async run(): Promise<RunSummary> {
    const runId = this.options.runId ?? createRunId();
    const traces: ProviderTrace[] = [];
    const router = new CapabilityRouter(this.options.policy);
    const sendEmails = this.options.sendEmails ?? true;
    this.emit({
      runId,
      type: "run_started",
      message: `Run started (policy=${this.options.policy}, dryRun=${this.options.dryRun}, sendEmails=${sendEmails})`
    });

    logStep(
      "run",
      `starting ${runId} with policy=${this.options.policy} dryRun=${this.options.dryRun} sendEmails=${sendEmails}`
    );

    const brightDataMcpConfig = this.brightData.getMcpConfigSnippet();
    const researchDecisions = router.forResearchTask();
    for (const decision of researchDecisions) {
      this.emit({
        runId,
        type: "step_started",
        step: "research_routing",
        message: `Running research via ${decision.provider}`
      });
      const started = Date.now();
      try {
        if (decision.provider === "tavily") {
          await this.tavily.search(this.options.input.campaign.goal);
        } else if (decision.provider === "brightdata") {
          await this.brightData.enrichCompanyHints("machine-buyers");
        } else if (decision.provider === "agentcash") {
          await this.agentcash.getBalance();
        }

        traces.push({
          step: "research_routing",
          provider: decision.provider,
          reason: decision.reason,
          costUsd: decision.provider === "agentcash" ? 0.01 : 0,
          latencyMs: Date.now() - started,
          success: true
        });
        this.emit({
          runId,
          type: "step_completed",
          step: "research_routing",
          message: `Research via ${decision.provider} completed`,
          data: { provider: decision.provider }
        });
      } catch (error) {
        traces.push({
          step: "research_routing",
          provider: decision.provider,
          reason: decision.reason,
          costUsd: 0,
          latencyMs: Date.now() - started,
          success: false,
          details: error instanceof Error ? error.message : String(error)
        });
        this.emit({
          runId,
          type: "step_completed",
          step: "research_routing",
          message: `Research via ${decision.provider} failed`,
          data: { provider: decision.provider, error: error instanceof Error ? error.message : String(error) }
        });
      }
    }

    const allPages = this.options.input.apis.flatMap((api) => {
      const candidates = this.storefrontService.buildEndpointCandidates(api);
      return this.storefrontService.buildStorefronts(api, candidates);
    });

    const previewPaths = await this.writeStorefrontPreviews(runId, allPages);
    const publishedAssets = await this.storefrontService.publishStorefronts(allPages, this.options.dryRun);
    const assets = publishedAssets.map((asset, i) => ({
      ...asset,
      previewPath: previewPaths[i]
    }));

    traces.push({
      step: "publish_storefronts",
      provider: "agentcash",
      reason: "Storefront publication through paid rails",
      costUsd: this.options.dryRun ? 0 : Number((assets.length * 0.02).toFixed(2)),
      latencyMs: 120,
      success: true
    });
    this.emit({
      runId,
      type: "step_completed",
      step: "publish_storefronts",
      message: `Published ${assets.length} storefront assets`
    });

    const leads = this.leadService.buildLeads(this.options.input.campaign.goal, this.options.input.campaign.leadCount);
    const primaryAsset = assets[0];
    const messages = this.outreachService.createMessages(leads, primaryAsset, primaryAsset.name);

    const copyChoice = router.forCopyGeneration(messages.length > 20 ? "high" : "low");
    this.emit({
      runId,
      type: "step_started",
      step: "copy_generation",
      message: `Generating copy with ${copyChoice.provider}`
    });
    const copyStart = Date.now();
    if (copyChoice.provider === "openai") {
      await this.openai.generateText(`Write a 2-line executive summary for: ${this.options.input.campaign.goal}`);
    } else {
      await this.featherless.generateBulkLines(`Bulk personalize outreach for ${this.options.input.campaign.goal}`, 5);
    }
    traces.push({
      step: "copy_generation",
      provider: copyChoice.provider,
      reason: copyChoice.reason,
      costUsd: copyChoice.provider === "openai" ? 0.04 : 0.01,
      latencyMs: Date.now() - copyStart,
      success: true
    });
    this.emit({
      runId,
      type: "step_completed",
      step: "copy_generation",
      message: `Copy generation completed with ${copyChoice.provider}`
    });

    let sentCount = 0;
    if (sendEmails) {
      this.emit({
        runId,
        type: "step_started",
        step: "outreach_send",
        message: `Sending ${messages.length} outreach emails`
      });
      for (const msg of messages) {
        const sendStart = Date.now();
        try {
          await this.agentcash.fetch("https://stableemail.dev/api/send", {
            to: [msg.to],
            subject: msg.subject,
            text: msg.bodyText
          });
          sentCount += 1;

          traces.push({
            step: "outreach_send",
            provider: "agentcash",
            reason: "Agent-sent email via paid API",
            costUsd: this.options.dryRun ? 0 : 0.02,
            latencyMs: Date.now() - sendStart,
            success: true
          });
          this.emit({
            runId,
            type: "step_completed",
            step: "outreach_send",
            message: `Outreach sent to ${msg.to}`
          });
        } catch (error) {
          traces.push({
            step: "outreach_send",
            provider: "agentcash",
            reason: "Agent-sent email via paid API",
            costUsd: 0,
            latencyMs: Date.now() - sendStart,
            success: false,
            details: error instanceof Error ? error.message : String(error)
          });
          this.emit({
            runId,
            type: "step_completed",
            step: "outreach_send",
            message: `Outreach failed for ${msg.to}`,
            data: { error: error instanceof Error ? error.message : String(error) }
          });
        }
      }
    } else {
      traces.push({
        step: "outreach_send",
        provider: "agentcash",
        reason: "Skipped by UI toggle: sendEmails=false",
        costUsd: 0,
        latencyMs: 0,
        success: true
      });
      this.emit({
        runId,
        type: "step_skipped",
        step: "outreach_send",
        message: "Skipped outreach emails (sendEmails=false)"
      });
    }

    const metrics = this.reportService.computeMetrics(assets.length, leads.length, sentCount);

    const outputDir = join(process.cwd(), "output");
    await mkdir(outputDir, { recursive: true });
    const reportPath = join(outputDir, `${runId}.md`);
    const reportJsonPath = join(outputDir, `${runId}.json`);
    const brightDataMcpPath = join(outputDir, `${runId}.brightdata.mcp.json`);

    const summary: RunSummary = {
      runId,
      policy: this.options.policy,
      recipient: this.options.recipient,
      dryRun: this.options.dryRun,
      sendEmails,
      assets,
      traces,
      metrics,
      artifacts: {
        markdownPath: `/output/${runId}.md`,
        jsonPath: `/output/${runId}.json`,
        brightDataMcpPath: `/output/${runId}.brightdata.mcp.json`
      }
    };

    const reportAssetUrl = this.options.dryRun
      ? `https://stableupload.dev/mock/reports/${runId}.md`
      : `https://stableupload.dev/live/reports/${runId}.md`;

    if (sendEmails) {
      this.emit({
        runId,
        type: "step_started",
        step: "application_email",
        message: "Sending summary email"
      });
      const summaryEmail = renderSummaryEmail(
        reportAssetUrl,
        `Published ${metrics.storefrontsPublished} storefronts and sent ${metrics.emailsSent} outreach emails.`
      );

      const summaryRecipients = [this.options.recipient];
      if (env.REPORT_CC && !summaryRecipients.includes(env.REPORT_CC)) {
        summaryRecipients.push(env.REPORT_CC);
      }

      await this.agentcash.fetch("https://stableemail.dev/api/send", {
        to: summaryRecipients,
        subject: summaryEmail.subject,
        text: summaryEmail.body
      });

      traces.push({
        step: "application_email",
        provider: "agentcash",
        reason: "Requirement: send output from the agent",
        costUsd: this.options.dryRun ? 0 : 0.02,
        latencyMs: 140,
        success: true
      });
      this.emit({
        runId,
        type: "step_completed",
        step: "application_email",
        message: "Summary email sent"
      });
    } else {
      traces.push({
        step: "application_email",
        provider: "agentcash",
        reason: "Skipped by UI toggle: sendEmails=false",
        costUsd: 0,
        latencyMs: 0,
        success: true
      });
      this.emit({
        runId,
        type: "step_skipped",
        step: "application_email",
        message: "Skipped summary email (sendEmails=false)"
      });
    }

    const reportMarkdown = this.reportService.toMarkdown(summary);
    await writeFile(reportPath, reportMarkdown, "utf-8");
    await writeFile(reportJsonPath, JSON.stringify(summary, null, 2), "utf-8");
    await writeFile(brightDataMcpPath, JSON.stringify(brightDataMcpConfig, null, 2), "utf-8");
    logStep("report", `saved report to ${reportPath}`);
    this.emit({
      runId,
      type: "artifacts_written",
      message: "Run artifacts written to output/"
    });
    this.emit({
      runId,
      type: "run_completed",
      message: "Run completed successfully",
      data: { runId, emailsSent: summary.metrics.emailsSent }
    });

    return summary;
  }
}
