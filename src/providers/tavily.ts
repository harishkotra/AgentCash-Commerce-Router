import { env } from "../config/env.js";
import { getJson } from "../utils/http.js";

interface TavilyResponse {
  results?: Array<{ title?: string; content?: string; url?: string }>;
}

export class TavilyClient {
  async search(query: string): Promise<string[]> {
    if (!env.TAVILY_API_KEY) {
      return [
        `Fallback Tavily insight for: ${query}`,
        "Machine-first API docs outperform human-only landing pages in agentic discovery."
      ];
    }

    const body = {
      api_key: env.TAVILY_API_KEY,
      query,
      max_results: 5,
      include_answer: false
    };

    const data = await getJson<TavilyResponse>("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });

    return (data.results ?? []).map((r) => `${r.title ?? "Untitled"}: ${r.content ?? ""}`.trim());
  }
}
