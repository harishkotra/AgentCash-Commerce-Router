import { config as dotenvConfig } from "dotenv";
import { z } from "zod";
import type { RoutingPolicy } from "../types/domain.js";

dotenvConfig();

const envSchema = z.object({
  NODE_ENV: z.string().default("development"),
  DRY_RUN: z
    .string()
    .optional()
    .transform((v) => (v ?? "true").toLowerCase() === "true"),
  AGENTCASH_BIN: z.string().default("npx"),

  // Tavily
  TAVILY_API_KEY: z.string().optional(),

  // Bright Data MCP/Web
  BRIGHT_DATA_API_TOKEN: z.string().optional(),
  BRIGHT_DATA_MCP_URL: z.string().default("https://mcp.brightdata.com/mcp"),
  BRIGHT_DATA_PRO_MODE: z
    .string()
    .optional()
    .transform((v) => (v ?? "false").toLowerCase() === "true"),
  BRIGHT_DATA_GROUPS: z.string().optional(),
  BRIGHT_DATA_TOOLS: z.string().optional(),

  // OpenAI
  OPENAI_API_KEY: z.string().optional(),

  // Featherless (OpenAI-compatible)
  FEATHERLESS_API_KEY: z.string().optional(),
  FEATHERLESS_BASE_URL: z.string().default("https://api.featherless.ai/v1"),
  FEATHERLESS_MODEL: z.string().default("meta-llama/Meta-Llama-3.1-8B-Instruct"),

  REPORT_RECIPIENT: z.string().default("shafu@merit.systems"),
  REPORT_CC: z.string().default("harishkotra@gmail.com"),
  ROUTING_POLICY: z.enum(["quality", "cost", "speed"]).default("quality")
});

const parsed = envSchema.parse(process.env);

export const env = {
  ...parsed,
  ROUTING_POLICY: parsed.ROUTING_POLICY as RoutingPolicy
};
