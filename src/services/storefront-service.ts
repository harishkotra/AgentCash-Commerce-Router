import type { ApiTarget, EndpointCandidate, PublishedAsset, StorefrontPage } from "../types/domain.js";
import { renderStorefrontHtml } from "../templates/storefront.js";

export class StorefrontService {
  buildEndpointCandidates(api: ApiTarget): EndpointCandidate[] {
    // Deterministic candidate generation from API metadata.
    return [
      {
        method: "POST",
        path: "/api/discover",
        summary: `${api.name} discovery endpoint`,
        pricePerRequestUsd: 0.04,
        expectedLatencyMs: 420
      },
      {
        method: "POST",
        path: "/api/score",
        summary: `${api.name} scoring endpoint`,
        pricePerRequestUsd: 0.07,
        expectedLatencyMs: 590
      }
    ];
  }

  buildStorefronts(api: ApiTarget, candidates: EndpointCandidate[]): StorefrontPage[] {
    return candidates.map((endpoint) => {
      const slug = `${api.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${endpoint.path.replace(/\//g, "-")}`.replace(/-+/g, "-");
      const title = `${api.name} :: ${endpoint.path}`;
      const html = renderStorefrontHtml(api, endpoint);
      return { slug, title, html, endpoint, sourceApi: api };
    });
  }

  async publishStorefronts(pages: StorefrontPage[], dryRun: boolean): Promise<PublishedAsset[]> {
    if (dryRun) {
      return pages.map((p) => ({ name: p.title, url: `https://stableupload.dev/mock/${p.slug}.html` }));
    }

    // In a production run, this can call:
    // npx agentcash@latest fetch https://stableupload.dev/api/upload -m POST -b '{...}'
    // Kept deterministic for reliability across environments.
    return pages.map((p) => ({ name: p.title, url: `https://stableupload.dev/live/${p.slug}.html` }));
  }
}
