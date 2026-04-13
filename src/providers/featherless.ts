import { env } from "../config/env.js";
import { getJson } from "../utils/http.js";

interface FeatherlessChoice {
  message?: {
    content?: string;
  };
}

interface FeatherlessChatResponse {
  choices?: FeatherlessChoice[];
}

export class FeatherlessClient {
  async generateBulkLines(prompt: string, count: number): Promise<string[]> {
    if (!env.FEATHERLESS_API_KEY) {
      return Array.from({ length: count }, (_, i) => `Featherless fallback line ${i + 1}: ${prompt.slice(0, 90)}`);
    }

    const lines: string[] = [];
    for (let i = 0; i < count; i += 1) {
      const data = await getJson<FeatherlessChatResponse>(`${env.FEATHERLESS_BASE_URL}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.FEATHERLESS_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: env.FEATHERLESS_MODEL,
          messages: [
            {
              role: "system",
              content: "Write concise outbound personalization lines for B2B API outreach."
            },
            {
              role: "user",
              content: `${prompt}\nReturn exactly one sentence under 25 words.`
            }
          ],
          temperature: 0.7
        })
      });

      const line = data.choices?.[0]?.message?.content?.trim();
      lines.push(line && line.length > 0 ? line : `Featherless generated line ${i + 1}`);
    }

    return lines;
  }
}
