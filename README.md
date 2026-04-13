# AgentCash Commerce Router

**API Storefront Autopilot + Auto-Seller Loop**

A TypeScript app that turns API specs into machine-first storefronts, routes tasks across multiple providers (AgentCash, Tavily, Bright Data, OpenAI, Featherless), runs outreach campaigns, and sends proof-of-work emails from the agent.

<img width="1778" height="2093" alt="AgentCash Commerce Router Demo" src="https://github.com/user-attachments/assets/30a16293-5492-4161-9918-9f195ae3c6a4" />

## Why This Exists

Modern agentic commerce is not just about generating text. It needs:

- Pay-per-call execution rails
- Real-time discovery + enrichment
- Multi-model inference routing
- End-to-end autonomous delivery (including email)

This project is a practical implementation of that loop.

## Core Capabilities

- Ingest OpenAPI targets from JSON input
- Generate endpoint storefront pages with price + latency metadata
- Publish storefront assets (mock/live modes)
- Generate lead lists and outreach payloads
- Send outreach via AgentCash-powered email flow
- Send summary email to final recipient(s) from the agent
- Emit provider/cost/latency traces + campaign metrics
- Output reusable Bright Data MCP config artifact per run

## Tech Stack

- Language/runtime: TypeScript + Node.js
- CLI: `commander`
- Validation: `zod`
- Env loading: `dotenv`
- Execution: `tsx`
- Build: `tsc`
- API surfaces:
  - AgentCash CLI (`discover`, `check`, `fetch`, `balance`)
  - Tavily HTTP API
  - Bright Data MCP-compatible config + hosted endpoint access
  - OpenAI Responses API
  - Featherless OpenAI-compatible Chat Completions API

## Project Structure

```txt
src/
  cli/               # CLI entrypoint + options
  config/            # env schema and typed config
  core/              # routing policy engine
  providers/         # provider clients (AgentCash, Tavily, Bright Data, OpenAI, Featherless)
  services/          # orchestration pipeline and business logic
  templates/         # storefront and email templates
  types/             # domain types
  utils/             # shell/http/log/id helpers
examples/
  specs.json         # input example
output/              # generated run artifacts
```

## Architecture

```mermaid
flowchart TD
    A[CLI Run Command] --> B[Load Input + Env]
    B --> C[Capability Router]
    C --> D1[Tavily Research]
    C --> D2[Bright Data Enrichment]
    C --> D3[AgentCash Balance/Calls]
    B --> E[Storefront Service]
    E --> F[Publish Assets]
    B --> G[Lead Service]
    G --> H[Outreach Service]
    H --> I[AgentCash Email Send]
    B --> J[Report Service]
    J --> K[output/*.md]
    J --> L[output/*.brightdata.mcp.json]
```

## Request Routing Logic

```mermaid
flowchart LR
    P[Policy] --> Q{Task Type}
    Q -->|Research| R[Tavily + Bright Data + AgentCash]
    Q -->|Bulk Copy| S[Featherless when cost/speed]
    Q -->|High-Quality Copy| T[OpenAI]
    Q -->|Payments + Delivery| U[AgentCash]
```

## Quickstart

### 1) Install

```bash
npm install
```

### 2) Configure env

```bash
cp .env.example .env
```

Fill keys as needed:

- `TAVILY_API_KEY`
- `BRIGHT_DATA_API_TOKEN`
- `OPENAI_API_KEY`
- `FEATHERLESS_API_KEY`

### 3) Dry-run

```bash
npm run dev
```

### 4) Real execution

```bash
npm run start
```

### 5) Visual dashboard

```bash
npm run ui
```

Then open `http://127.0.0.1:4173`.
Use the UI to run campaigns, inspect traces, and review run history visually.
By default in the UI, keep `Send Emails` unchecked while testing to avoid paid email usage.

## CLI Usage

```bash
tsx src/index.ts run --specs examples/specs.json
```

Options:

- `--specs <path>`: input JSON path
- `--dry-run`: no real side effects
- `--policy <quality|cost|speed>`: route strategy override
- `--recipient <email>`: summary recipient override

## Input Format

```json
{
  "apis": [
    {
      "name": "Geo Insight API",
      "openApiUrl": "https://example.com/openapi.json",
      "origin": "https://stableenrich.dev"
    }
  ],
  "campaign": {
    "goal": "Generate storefronts and outreach campaign for machine buyers",
    "leadCount": 12
  }
}
```

## Key Implementation Snippets

### Orchestrator run flow

```ts
const orchestrator = new Orchestrator({
  input,
  policy,
  recipient,
  dryRun
});

const summary = await orchestrator.run();
```

### AgentCash email send

```ts
await this.agentcash.fetch("https://stableemail.dev/api/send", {
  to: [this.options.recipient, env.REPORT_CC].filter(Boolean),
  subject: summaryEmail.subject,
  text: summaryEmail.body
});
```

### Featherless OpenAI-compatible call

```ts
await fetch(`${env.FEATHERLESS_BASE_URL}/chat/completions`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${env.FEATHERLESS_API_KEY}`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    model: env.FEATHERLESS_MODEL,
    messages: [...]
  })
});
```

### Bright Data MCP artifact generation

```ts
const brightDataMcpPath = join(outputDir, `${runId}.brightdata.mcp.json`);
await writeFile(brightDataMcpPath, JSON.stringify(brightDataMcpConfig, null, 2), "utf-8");
```

## Output Artifacts

Each run emits:

- `output/<runId>.md` with traces + metrics
- `output/<runId>.json` structured run summary for UI/API consumption
- `output/<runId>.brightdata.mcp.json` with plug-and-play Bright Data MCP config
- `output/storefronts/<runId>/*.html` generated storefront previews rendered directly in the dashboard

## Development

```bash
npm run check
npm run build
npm run dev
npm run ui
```

## How To Fork & Contribute

1. Fork repository and clone your fork
2. Create a feature branch
3. Add tests or deterministic verification around your change
4. Run `npm run check` and `npm run build`
5. Open PR with:
   - problem statement
   - approach
   - before/after behavior
   - sample output artifacts

### Contribution Areas

- Add persistent storage for campaigns and leads
- Add retry/backoff + dead-letter queue for failed sends
- Add pricing optimizer from real conversion telemetry
- Add AB testing for subject lines and CTA
- Add web dashboard (Next.js) for run analytics
- Add unit/integration tests with mocked provider adapters
- Add richer OpenAPI parser to extract real endpoint metadata

## Roadmap

- V1: deterministic orchestration and provider routing
- V1.1: robust schema handling for provider-specific payloads
- V1.2: live conversion tracking + adaptive pricing
- V2: agentic campaign memory + long-running autonomous mode

## Security & Ops Notes

- Keep secrets only in `.env` (never commit)
- Use dry-run first when changing payload contracts
- Validate endpoint schemas via `npx agentcash@latest check <url>` before production sends
- Watch balance pre/post run to verify paid execution path
