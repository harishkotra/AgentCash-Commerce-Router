import type { RoutingPolicy } from "../types/domain.js";

export interface RouteDecision {
  provider: "agentcash" | "tavily" | "brightdata" | "openai" | "featherless";
  reason: string;
}

export class CapabilityRouter {
  constructor(private readonly policy: RoutingPolicy) {}

  forResearchTask(): RouteDecision[] {
    if (this.policy === "speed") {
      return [
        { provider: "tavily", reason: "Fast web research baseline" },
        { provider: "agentcash", reason: "Paid enrichment calls for high-signal data" }
      ];
    }
    if (this.policy === "cost") {
      return [
        { provider: "agentcash", reason: "Consolidated paid API flow" },
        { provider: "tavily", reason: "Selective cheap search expansion" }
      ];
    }
    return [
      { provider: "tavily", reason: "Breadth + relevance for discovery" },
      { provider: "brightdata", reason: "Deep enrichment where available" },
      { provider: "agentcash", reason: "Monetized endpoint proof and execution" }
    ];
  }

  forCopyGeneration(volume: "low" | "high"): RouteDecision {
    if (volume === "high") {
      return {
        provider: this.policy === "quality" ? "openai" : "featherless",
        reason: this.policy === "quality" ? "Higher personalization quality" : "Lower-cost batch generation"
      };
    }

    return {
      provider: "openai",
      reason: "Best concise narrative quality for executive-facing copy"
    };
  }
}
