export function logStep(step: string, message: string): void {
  console.log(`[${new Date().toISOString()}] [${step}] ${message}`);
}
