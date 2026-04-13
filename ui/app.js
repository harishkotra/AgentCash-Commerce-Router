const state = {
  runs: [],
  selectedRunId: null,
  timeline: [],
  activeEventSource: null,
  activeRunId: null
};

const els = {
  health: document.getElementById("health"),
  runForm: document.getElementById("run-form"),
  runBtn: document.getElementById("run-btn"),
  runStatus: document.getElementById("run-status"),
  timelineList: document.getElementById("timeline-list"),
  metricCards: document.getElementById("metric-cards"),
  assetList: document.getElementById("asset-list"),
  artifactList: document.getElementById("artifact-list"),
  previewSelect: document.getElementById("preview-select"),
  previewFrame: document.getElementById("preview-frame"),
  traceBody: document.querySelector("#trace-table tbody"),
  runList: document.getElementById("run-list")
};

async function getJson(url, options) {
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function fmtUsd(v) {
  return `$${Number(v).toFixed(2)}`;
}

function byRunIdDesc(a, b) {
  return b.runId.localeCompare(a.runId);
}

function selectedRun() {
  return state.runs.find((r) => r.runId === state.selectedRunId) ?? state.runs[0] ?? null;
}

function pushTimeline(event) {
  state.timeline.unshift(event);
  state.timeline = state.timeline.slice(0, 200);
}

function renderTimeline() {
  if (state.timeline.length === 0) {
    els.timelineList.innerHTML = "<li>No live events yet. Start a run to stream progress.</li>";
    return;
  }

  els.timelineList.innerHTML = state.timeline
    .map((e) => {
      const step = e.step ? ` · ${e.step}` : "";
      return `<li>
        <div class="t-type-${e.type}"><strong>${e.type}</strong>${step}</div>
        <div>${e.message}</div>
        <div class="t-meta">${e.timestamp} · run=${e.runId}</div>
      </li>`;
    })
    .join("");
}

function renderMetrics(run) {
  if (!run) {
    els.metricCards.innerHTML = "";
    return;
  }

  const m = run.metrics;
  const cards = [
    ["Storefronts", m.storefrontsPublished],
    ["Leads", m.leadsCollected],
    ["Emails Sent", m.emailsSent],
    ["First Paid Calls", m.firstPaidCalls],
    ["Repeat Paid Calls", m.repeatPaidCalls],
    ["Est Revenue", fmtUsd(m.estimatedRevenueUsd)]
  ];

  els.metricCards.innerHTML = cards
    .map(
      ([k, v]) => `
      <article class="card">
        <div class="k">${k}</div>
        <div class="v">${v}</div>
      </article>`
    )
    .join("");
}

function renderAssets(run) {
  if (!run) {
    els.assetList.innerHTML = "";
    return;
  }

  els.assetList.innerHTML = run.assets
    .map((asset) => {
      const previewLink = asset.previewPath
        ? `<br/><a href="${asset.previewPath}" target="_blank" rel="noreferrer">Preview HTML</a>`
        : "";
      return `<li><strong>${asset.name}</strong><br/><a href="${asset.url}" target="_blank" rel="noreferrer">${asset.url}</a>${previewLink}</li>`;
    })
    .join("");
}

function renderArtifacts(run) {
  if (!run || !run.artifacts) {
    els.artifactList.innerHTML = "";
    return;
  }

  els.artifactList.innerHTML = `
    <li><strong>Run Markdown</strong><br/><a href="${run.artifacts.markdownPath}" target="_blank" rel="noreferrer">${run.artifacts.markdownPath}</a></li>
    <li><strong>Run JSON</strong><br/><a href="${run.artifacts.jsonPath}" target="_blank" rel="noreferrer">${run.artifacts.jsonPath}</a></li>
    <li><strong>Bright Data MCP Config</strong><br/><a href="${run.artifacts.brightDataMcpPath}" target="_blank" rel="noreferrer">${run.artifacts.brightDataMcpPath}</a></li>
  `;
}

function renderPreview(run) {
  if (!run) {
    els.previewSelect.innerHTML = "";
    els.previewFrame.removeAttribute("src");
    return;
  }

  const previewable = run.assets.filter((a) => a.previewPath);
  if (previewable.length === 0) {
    els.previewSelect.innerHTML = "<option>No preview files</option>";
    els.previewFrame.removeAttribute("src");
    return;
  }

  els.previewSelect.innerHTML = previewable
    .map((a, i) => `<option value="${a.previewPath}" ${i === 0 ? "selected" : ""}>${a.name}</option>`)
    .join("");

  els.previewFrame.src = previewable[0].previewPath;
  els.previewSelect.onchange = () => {
    const value = els.previewSelect.value;
    if (value) {
      els.previewFrame.src = value;
    }
  };
}

function renderTraces(run) {
  if (!run) {
    els.traceBody.innerHTML = "";
    return;
  }

  els.traceBody.innerHTML = run.traces
    .map((t) => {
      const statusClass = t.success ? "status-ok" : "status-bad";
      const statusText = t.success ? "ok" : "fail";
      return `<tr>
        <td>${t.step}</td>
        <td>${t.provider}</td>
        <td>${fmtUsd(t.costUsd)}</td>
        <td>${t.latencyMs}ms</td>
        <td class="${statusClass}">${statusText}</td>
      </tr>`;
    })
    .join("");
}

function renderRunList() {
  els.runList.innerHTML = state.runs
    .map((r) => {
      const selected = r.runId === state.selectedRunId ? "style='border-color:#4fe0b5'" : "";
      return `<li ${selected}><button data-run='${r.runId}' style="all:unset;cursor:pointer;width:100%;display:block;">
        <strong>${r.runId}</strong><br/>
        <span class="tiny mono">policy=${r.policy} · dryRun=${r.dryRun} · sendEmails=${r.sendEmails}</span><br/>
        <span class="tiny mono">recipient=${r.recipient}</span>
      </button></li>`;
    })
    .join("");

  Array.from(els.runList.querySelectorAll("button[data-run]")).forEach((btn) => {
    btn.addEventListener("click", () => {
      state.selectedRunId = btn.getAttribute("data-run");
      render();
    });
  });
}

function render() {
  const run = selectedRun();
  renderTimeline();
  renderMetrics(run);
  renderAssets(run);
  renderArtifacts(run);
  renderPreview(run);
  renderTraces(run);
  renderRunList();
}

function closeActiveEventSource() {
  if (state.activeEventSource) {
    state.activeEventSource.close();
    state.activeEventSource = null;
  }
}

function followRun(runId) {
  closeActiveEventSource();
  state.activeRunId = runId;

  const es = new EventSource(`/api/run-events/${runId}`);
  state.activeEventSource = es;

  es.onmessage = async (evt) => {
    const event = JSON.parse(evt.data);
    pushTimeline(event);
    renderTimeline();

    if (event.type === "run_completed" || event.type === "run_failed") {
      try {
        await loadRuns();
      } catch {
        // no-op
      }
      els.runStatus.textContent =
        event.type === "run_completed"
          ? `Done: ${runId}`
          : `Run failed: ${event.message}`;
      els.runBtn.disabled = false;
      closeActiveEventSource();
    }
  };

  es.onerror = () => {
    // keep silent; backend may reconnect/close on completion
  };
}

async function loadHealth() {
  try {
    const data = await getJson("/api/health");
    els.health.textContent = data.ok ? "API online" : "API issue";
  } catch {
    els.health.textContent = "API offline";
  }
}

async function loadRuns() {
  const data = await getJson("/api/runs");
  state.runs = (data.runs ?? []).sort(byRunIdDesc);
  if (!state.selectedRunId && state.runs.length > 0) {
    state.selectedRunId = state.runs[0].runId;
  }
  render();
}

els.runForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const form = new FormData(els.runForm);
  const payload = {
    specsPath: String(form.get("specsPath") ?? "examples/specs.json"),
    recipient: String(form.get("recipient") ?? "shafu@merit.systems"),
    policy: String(form.get("policy") ?? "quality"),
    dryRun: form.get("dryRun") === "on",
    sendEmails: form.get("sendEmails") === "on"
  };

  els.runBtn.disabled = true;
  els.runStatus.textContent = "Queued...";

  try {
    const data = await getJson("/api/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const runId = data?.runId;
    if (!runId) {
      throw new Error("Missing runId in response");
    }

    els.runStatus.textContent = `Running: ${runId}`;
    followRun(runId);
  } catch (error) {
    els.runStatus.textContent = `Run failed to start: ${error instanceof Error ? error.message : String(error)}`;
    els.runBtn.disabled = false;
  }
});

await loadHealth();
await loadRuns();
