import { readFile } from "node:fs/promises";
import { z } from "zod";
import type { ProjectInput } from "../types/domain.js";

const schema = z.object({
  apis: z
    .array(
      z.object({
        name: z.string().min(1),
        openApiUrl: z.string().url(),
        origin: z.string().url()
      })
    )
    .min(1),
  campaign: z.object({
    goal: z.string().min(1),
    leadCount: z.number().int().positive()
  })
});

export async function loadProjectInput(path: string): Promise<ProjectInput> {
  const raw = await readFile(path, "utf-8");
  return schema.parse(JSON.parse(raw));
}
