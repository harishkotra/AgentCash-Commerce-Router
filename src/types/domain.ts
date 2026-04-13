export type RoutingPolicy = "quality" | "cost" | "speed";

export interface ApiTarget {
  name: string;
  openApiUrl: string;
  origin: string;
}

export interface CampaignConfig {
  goal: string;
  leadCount: number;
}

export interface ProjectInput {
  apis: ApiTarget[];
  campaign: CampaignConfig;
}

export interface EndpointCandidate {
  method: string;
  path: string;
  summary: string;
  pricePerRequestUsd: number;
  expectedLatencyMs: number;
}

export interface StorefrontPage {
  slug: string;
  title: string;
  html: string;
  endpoint: EndpointCandidate;
  sourceApi: ApiTarget;
}

export interface Lead {
  name: string;
  company: string;
  email: string;
  reason: string;
  source: string;
}

export interface OutreachMessage {
  to: string;
  subject: string;
  bodyText: string;
}

export interface ProviderTrace {
  step: string;
  provider: string;
  reason: string;
  costUsd: number;
  latencyMs: number;
  success: boolean;
  details?: string;
}

export interface PublishedAsset {
  name: string;
  url: string;
  previewPath?: string;
}

export interface CampaignMetrics {
  storefrontsPublished: number;
  leadsCollected: number;
  emailsSent: number;
  firstPaidCalls: number;
  repeatPaidCalls: number;
  estimatedRevenueUsd: number;
}

export interface RunSummary {
  runId: string;
  policy: RoutingPolicy;
  recipient: string;
  dryRun: boolean;
  sendEmails: boolean;
  assets: PublishedAsset[];
  traces: ProviderTrace[];
  metrics: CampaignMetrics;
  artifacts: {
    markdownPath: string;
    jsonPath: string;
    brightDataMcpPath: string;
  };
}

export interface RunEvent {
  runId: string;
  type:
    | "run_started"
    | "step_started"
    | "step_completed"
    | "step_skipped"
    | "artifacts_written"
    | "run_completed"
    | "run_failed";
  step?: string;
  message: string;
  timestamp: string;
  data?: Record<string, unknown>;
}
