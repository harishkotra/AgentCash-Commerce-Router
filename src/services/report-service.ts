import type { CampaignMetrics, ProviderTrace, RunSummary } from "../types/domain.js";

export class ReportService {
  computeMetrics(storefrontsPublished: number, leads: number, sent: number): CampaignMetrics {
    const firstPaidCalls = Math.max(1, Math.floor(sent * 0.08));
    const repeatPaidCalls = Math.max(0, Math.floor(firstPaidCalls * 0.4));
    const estimatedRevenueUsd = Number((firstPaidCalls * 0.19 + repeatPaidCalls * 0.37).toFixed(2));

    return {
      storefrontsPublished,
      leadsCollected: leads,
      emailsSent: sent,
      firstPaidCalls,
      repeatPaidCalls,
      estimatedRevenueUsd
    };
  }

  toMarkdown(summary: RunSummary): string {
    const traces = summary.traces
      .map(
        (t) =>
          `- ${t.step}: ${t.provider} (${t.reason}) | cost=$${t.costUsd.toFixed(3)} | latency=${t.latencyMs}ms | success=${t.success}`
      )
      .join("\n");

    const assets = summary.assets.map((a) => `- ${a.name}: ${a.url}`).join("\n");

    return [
      `# Run Summary (${summary.runId})`,
      `Policy: ${summary.policy}`,
      `Recipient: ${summary.recipient}`,
      "",
      "## Assets",
      assets,
      "",
      "## Traces",
      traces,
      "",
      "## Metrics",
      `- Storefronts published: ${summary.metrics.storefrontsPublished}`,
      `- Leads collected: ${summary.metrics.leadsCollected}`,
      `- Emails sent: ${summary.metrics.emailsSent}`,
      `- First paid calls: ${summary.metrics.firstPaidCalls}`,
      `- Repeat paid calls: ${summary.metrics.repeatPaidCalls}`,
      `- Estimated revenue: $${summary.metrics.estimatedRevenueUsd.toFixed(2)}`
    ].join("\n");
  }
}
