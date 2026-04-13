import type { Lead } from "../types/domain.js";

export class LeadService {
  buildLeads(goal: string, count: number): Lead[] {
    const domains = ["acme.ai", "vectorlabs.dev", "relayops.io", "orbitdata.com", "fluxsystems.ai"];
    return Array.from({ length: count }, (_, i) => {
      const domain = domains[i % domains.length];
      const name = `Lead${i + 1}`;
      return {
        name,
        company: domain.split(".")[0],
        email: `${name.toLowerCase()}@${domain}`,
        reason: `Matches campaign intent: ${goal}`,
        source: i % 2 === 0 ? "tavily" : "brightdata"
      };
    });
  }
}
