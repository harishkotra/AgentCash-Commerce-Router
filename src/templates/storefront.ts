import type { EndpointCandidate, ApiTarget } from "../types/domain.js";

export function renderStorefrontHtml(api: ApiTarget, endpoint: EndpointCandidate): string {
  const curlExample = `curl -X ${endpoint.method} '${api.origin}${endpoint.path}' -H 'Content-Type: application/json'`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${api.name} - ${endpoint.path}</title>
  <style>
    :root {
      --bg: #0f1115;
      --card: #151922;
      --text: #f5f7fb;
      --muted: #a3adc2;
      --accent: #47d7ac;
      --accent-2: #6fb3ff;
    }
    * { box-sizing: border-box; }
    body { margin:0; font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif; color:var(--text); background: radial-gradient(circle at top right, #172036 0%, var(--bg) 55%); }
    .wrap { max-width: 980px; margin: 0 auto; padding: 32px 20px 64px; }
    .hero { background: linear-gradient(120deg, rgba(71,215,172,.15), rgba(111,179,255,.15)); border: 1px solid #293247; border-radius: 16px; padding: 20px; }
    h1 { margin: 0 0 10px; font-size: 28px; }
    .meta { color: var(--muted); margin-bottom: 10px; }
    .grid { display:grid; grid-template-columns: repeat(auto-fit,minmax(220px,1fr)); gap: 14px; margin-top:18px; }
    .card { background: var(--card); border:1px solid #293247; border-radius:12px; padding:14px; }
    .label { color:var(--muted); font-size:13px; margin-bottom: 6px; }
    .value { font-size:20px; font-weight:700; }
    pre { white-space: pre-wrap; background:#0b0d12; border:1px solid #1f2431; border-radius:10px; padding:12px; margin-top:16px; color:#c7e7da; }
    .cta { margin-top: 16px; display:inline-block; padding:10px 14px; border-radius:10px; text-decoration:none; color:#061118; background:var(--accent); font-weight:700; }
  </style>
</head>
<body>
  <main class="wrap">
    <section class="hero">
      <h1>${api.name}: ${endpoint.summary}</h1>
      <div class="meta">OpenAPI storefront for machine buyers. Auth-less purchase flow via x402/mpp.</div>
      <div class="grid">
        <article class="card"><div class="label">Endpoint</div><div class="value">${endpoint.method} ${endpoint.path}</div></article>
        <article class="card"><div class="label">Price / Request</div><div class="value">$${endpoint.pricePerRequestUsd.toFixed(2)}</div></article>
        <article class="card"><div class="label">Expected Latency</div><div class="value">${endpoint.expectedLatencyMs} ms</div></article>
      </div>
      <pre>${curlExample}</pre>
      <a class="cta" href="${api.origin}${endpoint.path}">Try Paid Endpoint</a>
    </section>
  </main>
</body>
</html>`;
}
