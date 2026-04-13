import { env } from "../config/env.js";
import { getJson } from "../utils/http.js";

interface OpenAIResponse {
  output?: Array<{ content?: Array<{ text?: string }> }>;
}

export class OpenAIClient {
  async generateText(prompt: string): Promise<string> {
    if (!env.OPENAI_API_KEY) {
      return `OpenAI fallback draft: ${prompt.slice(0, 140)}...`;
    }

    const data = await getJson<OpenAIResponse>("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.OPENAI_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "gpt-5-mini",
        input: prompt
      })
    });

    return data.output?.[0]?.content?.[0]?.text ?? "";
  }
}
