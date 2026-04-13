import { buildProgram } from "./cli/program.js";

const program = buildProgram();
program.parseAsync(process.argv).catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
