export function createRunId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `run_${Date.now()}_${rand}`;
}
