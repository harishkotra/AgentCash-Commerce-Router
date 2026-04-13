import type { Lead, PublishedAsset } from "../types/domain.js";

export function renderPitchEmail(lead: Lead, asset: PublishedAsset, endpointLabel: string): { subject: string; body: string } {
  const subject = `${lead.company} x ${endpointLabel}: instant pay-per-call integration`;
  const body = [
    `Hi ${lead.name},`,
    "",
    `Built this machine-first endpoint storefront for ${endpointLabel}:`,
    asset.url,
    "",
    "Why this matters:",
    "- price per request",
    "- no API keys",
    "- fast x402/mpp settlement",
    "",
    `Reason I reached out: ${lead.reason}`,
    "",
    "Reply YES and I can share trial credits + a direct integration starter call.",
    "",
    "- API Storefront Autopilot Agent"
  ].join("\n");

  return { subject, body };
}

export function renderSummaryEmail(reportUrl: string, oneLine: string): { subject: string; body: string } {
  return {
    subject: "API Storefront Autopilot run summary",
    body: [
      "Autonomous run completed.",
      "",
      oneLine,
      "",
      `Dashboard: ${reportUrl}`,
      "",
      "Sent from the agent via AgentCash-supported flow."
    ].join("\n")
  };
}
