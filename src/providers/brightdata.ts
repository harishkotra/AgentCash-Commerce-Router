import { env } from "../config/env.js";
import { getJson } from "../utils/http.js";

interface BrightDataSearchResult {
  title?: string;
  description?: string;
  url?: string;
}

interface BrightDataDiscoverResponse {
  results?: BrightDataSearchResult[];
}

interface BrightDataMcpConfig {
  mcpServers: {
    "Bright Data": {
      command: "npx";
      args: ["@brightdata/mcp"];
      env: Record<string, string>;
    };
  };
}

export class BrightDataClient {
  getMcpConfigSnippet(): BrightDataMcpConfig {
    const mcpEnv: Record<string, string> = {
      API_TOKEN: env.BRIGHT_DATA_API_TOKEN ?? "<your-api-token-here>"
    };

    if (env.BRIGHT_DATA_PRO_MODE) {
      mcpEnv.PRO_MODE = "true";
    }
    if (env.BRIGHT_DATA_GROUPS) {
      mcpEnv.GROUPS = env.BRIGHT_DATA_GROUPS;
    }
    if (env.BRIGHT_DATA_TOOLS) {
      mcpEnv.TOOLS = env.BRIGHT_DATA_TOOLS;
    }

    return {
      mcpServers: {
        "Bright Data": {
          command: "npx",
          args: ["@brightdata/mcp"],
          env: mcpEnv
        }
      }
    };
  }

  async enrichCompanyHints(company: string): Promise<string[]> {
    if (!env.BRIGHT_DATA_API_TOKEN) {
      return [
        `Fallback Bright Data signal for ${company}`,
        "Set BRIGHT_DATA_API_TOKEN to enable hosted MCP discover calls."
      ];
    }

    const endpoint = `${env.BRIGHT_DATA_MCP_URL}?token=${encodeURIComponent(env.BRIGHT_DATA_API_TOKEN)}`;

    const body = {
      query: `${company} API platform buyers`,
      limit: 5
    };

    // Bright Data MCP docs describe discover/search capabilities. We call hosted MCP URL
    // using a simple JSON body and tolerate shape variation with defensive parsing.
    const data = await getJson<BrightDataDiscoverResponse>(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    }).catch(() => ({ results: [] }));

    const results = (data.results ?? [])
      .map((r) => `${r.title ?? "Untitled"}: ${r.description ?? r.url ?? ""}`.trim())
      .filter(Boolean);

    if (results.length === 0) {
      return [
        `Bright Data token detected for ${company}`,
        "No parsed discover results from hosted endpoint response; verify group/tool setup (e.g. GROUPS=research,business)."
      ];
    }

    return results;
  }
}
