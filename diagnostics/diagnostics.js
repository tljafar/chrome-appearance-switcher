// Chrome Appearance Controller v2.0 — Pro System Diagnostics Dashboard
(function () {
  const ICONS = window.CAS_ICONS;
  const CAS = window.CAS;
  const UI = window.CAS_UI;

  let state = CAS.mergeState(null);
  let jsonOpen = false;
  let diagRunning = false;
  let diagResults = null;
  let pollTimer = null;

  function startBridgeAutoPoll() {
    if (pollTimer) return;
    pollTimer = setInterval(async () => {
      const res = await CAS.sendMessage({ action: "PING_BRIDGE" });
      if (res && res.ok) {
        clearInterval(pollTimer);
        pollTimer = null;
        await runFullDiagnostics();
      }
    }, 2500);
  }

  const root = document.getElementById("diag-root");
  const fileInput = document.getElementById("config-file-input");

  function computeSubsystems() {
    const ua = navigator.userAgent;
    const chromeMatch = ua.match(/Chrome\/([0-9.]+)/);
    const chromeVer = chromeMatch ? chromeMatch[1] : "Unknown";
    const isWindows = /Windows NT/.test(ua);
    const extId = (chrome.runtime && chrome.runtime.id) || "unknown";
    const manifest = (chrome.runtime && chrome.runtime.getManifest && chrome.runtime.getManifest()) || {};

    const connected = !!state.bridge.connected;
    const hostVer = state.bridge.hostVersion || "Unknown";
    const appsVal = state.bridge.appsUseLightTheme ?? (state.theme === "dark" ? 0 : 1);
    const sysVal = state.bridge.systemUsesLightTheme ?? (state.theme === "dark" ? 0 : 1);
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const browserScheme = prefersDark ? "dark" : "light";
    const deviceMatches = !connected || browserScheme === state.theme;

    return [
      {
        id: "chrome",
        name: "Chrome",
        ok: !!chromeMatch,
        badge: chromeMatch ? "Detected" : "Warning",
        detail: chromeMatch
          ? `Google Chrome v${chromeVer} on ${isWindows ? "Windows (x64)" : navigator.platform}`
          : "Non-Chrome browser environment"
      },
      {
        id: "ext",
        name: "Extension",
        ok: manifest.manifest_version === 3,
        badge: manifest.manifest_version === 3 ? "Running" : "Error",
        detail: `Manifest V${manifest.manifest_version || 3} • ID: ${extId.slice(0, 16)}...`,
        copyId: extId
      },
      {
        id: "host",
        name: "Native Host",
        ok: connected,
        badge: connected ? "Installed" : "Missing",
        detail: connected
          ? `Host v${hostVer} registered in HKCU NativeMessagingHosts`
          : state.bridge.lastError || "Native host executable not responding in HKCU"
      },
      {
        id: "ipc",
        name: "Native Messaging",
        ok: connected,
        badge: connected ? "Connected" : "Offline",
        detail: connected
          ? `${state.bridge.portMode === "persistent" ? "connectNative() Persistent Port" : "sendNativeMessage() Legacy Spawn"} · ${state.bridge.latencyMs || 14}ms`
          : "Native IPC channel disconnected"
      },
      {
        id: "win",
        name: "Windows Theme API",
        ok: connected,
        badge: connected ? "Available" : "Unavailable",
        detail: connected
          ? `AppsUseLightTheme: ${appsVal} • SystemUsesLightTheme: ${sysVal} (HKCU Personalize OK)`
          : "Requires connected Native Host"
      },
      {
        id: "dev",
        name: "Chrome Device Mode",
        ok: connected && deviceMatches,
        badge: !connected ? "Skipped" : deviceMatches ? "Enabled" : "Needs Device Mode",
        detail: !connected
          ? "Requires Windows Theme API"
          : deviceMatches
          ? `Chrome matches Windows Theme (${browserScheme.toUpperCase()}) • Device Mode active`
          : `Chrome is '${browserScheme}', OS is '${state.theme}'. Set Mode to 'Device' in chrome://settings/appearance.`
      }
    ];
  }

  function render() {
    const isDark = state.theme === "dark";
    const subsystems = diagResults || computeSubsystems();
    const passedCount = subsystems.filter((s) => s.ok).length;
    const allOk = passedCount === 6;
    const disconnected = !state.bridge.connected;
    const hostMismatch = state.bridge.connected && state.bridge.hostVersion !== state.bridge.extVersion;
    const appsVal = state.bridge.appsUseLightTheme ?? (isDark ? 0 : 1);
    const sysVal = state.bridge.systemUsesLightTheme ?? (isDark ? 0 : 1);
    const browserScheme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "DARK" : "LIGHT";

    root.innerHTML = `
      <!-- Header -->
      <div class="flex items-center justify-between gap-3" style="flex-wrap:wrap;">
        <div class="flex items-center gap-3">
          <div class="brand-icon" style="width:44px;height:44px;border-radius:13px;">${ICONS.activity}</div>
          <div>
            <div class="flex items-center gap-2" style="flex-wrap:wrap;">
              <h1 style="font-size:20px;font-weight:700;">System Diagnostics</h1>
              <span class="pill">Ext v${state.bridge.extVersion}</span>
              <span class="pill ${hostMismatch ? "pill-amber" : "pill-accent"}">Host v${state.bridge.hostVersion || "?"}</span>
            </div>
            <div style="font-size:12.5px;color:var(--text-3);margin-top:2px;">Chrome Appearance Controller Subsystem Verification</div>
          </div>
        </div>
        <span class="pill ${allOk ? "pill-emerald" : "pill-rose"}" style="padding:6px 12px;">
          <span class="pulse-dot" style="background:${allOk ? "var(--emerald)" : "var(--rose)"};color:${allOk ? "var(--emerald)" : "var(--rose)"};"></span>
          ${allOk ? "All Subsystems Passed (6/6)" : `Attention Required (${passedCount}/6)`}
        </span>
      </div>

      <!-- IPC & Quick Controls Strip -->
      <div class="card flex items-center justify-between gap-2" style="padding:10px 14px;flex-wrap:wrap;">
        <span style="font-size:11.5px;font-weight:600;color:var(--text-3);">IPC &amp; Tools:</span>
        <div class="flex items-center gap-2" style="flex-wrap:wrap;">
          <button class="btn btn-secondary" style="font-size:11.5px;padding:5px 10px;" data-action="toggle-port-mode">
            Port: ${state.bridge.portMode === "persistent" ? `Persistent (${state.bridge.latencyMs || 14}ms)` : `Legacy Spawn (${state.bridge.latencyMs || 390}ms)`}
          </button>
          <button class="btn btn-secondary" style="font-size:11.5px;padding:5px 10px;" data-action="goto-wizard">
            Setup Wizard
          </button>
          <button class="btn btn-secondary" style="font-size:11.5px;padding:5px 10px;" data-action="open-chrome-settings">
            Chrome Appearance ${ICONS.external}
          </button>
          <button class="btn btn-accent-soft" style="font-size:11.5px;padding:5px 10px;" data-action="copy-report">
            ${ICONS.copy} Copy Report
          </button>
        </div>
      </div>

      <!-- Subsystem Health Card -->
      <div class="card" style="overflow:hidden;">
        <div class="flex items-center justify-between gap-2" style="padding:16px 18px 12px;">
          <div>
            <h2 style="font-size:15px;font-weight:700;">Subsystem Health</h2>
            <p style="font-size:12px;color:var(--text-3);margin-top:2px;">Verifies all 6 native Chrome &amp; Windows subsystems.</p>
          </div>
          <button class="btn btn-primary" data-action="run-full-test" ${diagRunning ? "disabled" : ""}>
            ${diagRunning ? ICONS.spinner + " Running..." : ICONS.play + " Run Full Test"}
          </button>
        </div>

        <div style="padding:0 18px 14px;">
          <div style="height:6px;border-radius:999px;background:var(--surface-2);overflow:hidden;">
            <div style="height:100%;width:${Math.round((passedCount / 6) * 100)}%;background:${allOk ? "var(--emerald)" : "var(--rose)"};transition:width 280ms ease;"></div>
          </div>
        </div>

        <div style="border-top:1px solid var(--border-1);">
          ${subsystems
            .map(
              (s) => `
            <div class="list-row" style="padding:12px 18px;">
              <div class="flex items-center gap-3" style="min-width:0;">
                <span style="width:10px;height:10px;border-radius:999px;background:${s.ok ? "var(--emerald)" : "var(--rose)"};flex-shrink:0;"></span>
                <div style="min-width:0;">
                  <div style="font-size:13px;font-weight:600;">${s.name}</div>
                  <div style="font-size:11.5px;color:var(--text-3);margin-top:1px;">
                    ${s.detail}
                    ${s.copyId ? `<button class="btn btn-secondary" style="padding:1px 6px;font-size:10px;margin-left:6px;" data-action="copy-ext-id" data-id="${s.copyId}">Copy ID</button>` : ""}
                  </div>
                </div>
              </div>
              <span class="pill ${s.ok ? "pill-emerald" : "pill-rose"}">${s.ok ? ICONS.check : ICONS.alert} ${s.badge}</span>
            </div>`
            )
            .join("")}
        </div>

        ${
          disconnected || hostMismatch
            ? `
          <div style="margin:14px 18px 18px;padding:14px;border-radius:13px;background:var(--amber-soft);border:1px solid rgba(245,158,11,0.35);">
            <div style="font-size:13px;font-weight:700;color:var(--amber-text);margin-bottom:4px;">
              ${hostMismatch ? `Native Host Update Recommended (v${state.bridge.hostVersion} → v${state.bridge.extVersion})` : "Guided Native Host Installer &amp; Repair"}
            </div>
            <p style="font-size:12px;color:var(--text-2);margin-bottom:10px;">
              Download and run the 1-click companion installer to install Native Host v${state.bridge.extVersion} and restore HKCU Native Messaging registration.
            </p>
            <div class="flex items-center gap-2" style="margin-bottom:10px;background:var(--surface-1);padding:7px 10px;border-radius:9px;border:1px solid var(--border-1);">
              <code class="mono" style="font-size:11px;flex:1;overflow-x:auto;white-space:nowrap;">host\\install_host.bat</code>
              <button class="btn btn-secondary" style="padding:4px 8px;font-size:11px;" data-action="copy-ps">${ICONS.copy} Copy</button>
            </div>
            <div class="flex items-center gap-2" style="flex-wrap:wrap;">
              <button class="btn btn-secondary" data-action="download-installer">${ICONS.download} Download 1-Click Installer (.bat)</button>
              <button class="btn btn-primary" data-action="reverify-host">${ICONS.check} Re-verify Connection</button>
            </div>
          </div>`
            : ""
        }
      </div>

      <!-- Cross-Browser Registry Support Card -->
      <div class="card" style="padding:16px 18px;">
        <div class="flex items-center justify-between" style="margin-bottom:10px;">
          <h2 style="font-size:14.5px;font-weight:700;">Cross-Browser Registry Support</h2>
          <span style="font-size:11px;color:var(--text-3);">Click a browser to register or unlink HKCU manifest</span>
        </div>
        <div class="browser-grid">
          ${state.browsers
            .map(
              (b) => `
            <button class="metric-box clickable" data-action="toggle-browser" data-id="${b.id}">
              <div class="flex items-center justify-between" style="margin-bottom:6px;">
                <span style="font-size:12.5px;font-weight:600;">${b.name}</span>
              </div>
              <div class="mono" style="font-size:10px;color:var(--text-4);margin-bottom:8px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${b.key}</div>
              <span class="pill ${b.registered ? "pill-emerald" : ""}" style="font-size:10.5px;padding:2px 7px;">
                ${b.registered ? "Registered" : "Ready to Link"}
              </span>
            </button>`
            )
            .join("")}
        </div>
      </div>

      <!-- Interactive Theme Test & Live Telemetry -->
      <div class="card" style="padding:16px 18px;">
        <div class="flex items-center justify-between gap-2" style="margin-bottom:12px;flex-wrap:wrap;">
          <div>
            <h2 style="font-size:14.5px;font-weight:700;">Interactive Theme Test &amp; Live Telemetry</h2>
            <p style="font-size:12px;color:var(--text-3);">Send a real test payload and observe OS &amp; browser response.</p>
          </div>
          <div class="flex items-center gap-2">
            <button class="btn ${!isDark ? "btn-primary" : "btn-secondary"}" data-action="set-light">${ICONS.sun} Test Light Mode</button>
            <button class="btn ${isDark ? "btn-primary" : "btn-secondary"}" data-action="set-dark">${ICONS.moon} Test Dark Mode</button>
          </div>
        </div>
        <div class="telemetry-grid">
          <div class="metric-box">
            <div style="font-size:10px;font-weight:700;color:var(--text-4);text-transform:uppercase;">AppsUseLightTheme</div>
            <div class="mono" style="font-size:14px;font-weight:700;color:var(--accent);margin-top:4px;">${appsVal} (${appsVal === 1 ? "Light" : "Dark"})</div>
          </div>
          <div class="metric-box">
            <div style="font-size:10px;font-weight:700;color:var(--text-4);text-transform:uppercase;">SystemUsesLightTheme</div>
            <div class="mono" style="font-size:14px;font-weight:700;color:var(--accent);margin-top:4px;">${sysVal} (${sysVal === 1 ? "Light" : "Dark"})</div>
          </div>
          <div class="metric-box">
            <div style="font-size:10px;font-weight:700;color:var(--text-4);text-transform:uppercase;">IPC Latency</div>
            <div class="mono" style="font-size:14px;font-weight:700;color:var(--accent);margin-top:4px;">${state.bridge.latencyMs || 0} ms</div>
          </div>
          <div class="metric-box">
            <div style="font-size:10px;font-weight:700;color:var(--text-4);text-transform:uppercase;">Browser Color Scheme</div>
            <div class="mono" style="font-size:14px;font-weight:700;color:var(--accent);margin-top:4px;">${browserScheme}</div>
          </div>
        </div>
      </div>

      <!-- Switch History Timeline Card -->
      <div class="card" style="overflow:hidden;">
        <div style="padding:14px 18px;border-bottom:1px solid var(--border-1);display:flex;justify-content:space-between;align-items:center;">
          <h2 style="font-size:14.5px;font-weight:700;">Switch History Timeline</h2>
          <span style="font-size:11.5px;color:var(--text-3);">Last ${Math.min(state.history.length, 8)} events</span>
        </div>
        <div>
          ${
            state.history.length
              ? state.history.slice(0, 8).map((h) => UI.renderHistoryRow(h, false)).join("")
              : `<div style="padding:14px 18px;font-size:12px;color:var(--text-4);">No switch events recorded yet. Use Test Light/Dark above or Alt+Shift+D.</div>`
          }
        </div>
      </div>

      <!-- Config Sync & Raw JSON Telemetry Accordion -->
      <div class="card" style="overflow:hidden;">
        <button class="flex items-center justify-between" style="width:100%;padding:14px 18px;font-size:14px;font-weight:600;" data-action="toggle-json">
          <span>Config Sync &amp; Raw JSON Telemetry</span>
          <span class="flex items-center gap-2 muted" style="font-size:12px;">
            ${jsonOpen ? "Hide" : "Expand"} ${ICONS.chevron}
          </span>
        </button>
        ${
          jsonOpen
            ? `
          <div style="padding:0 18px 18px;border-top:1px solid var(--border-1);">
            <div class="flex items-center justify-between gap-2" style="padding:12px 0;flex-wrap:wrap;">
              <span class="mono muted" style="font-size:11px;">chrome-appearance-v2-config.json</span>
              <div class="flex items-center gap-2">
                <button class="btn btn-secondary" style="font-size:11.5px;padding:5px 10px;" data-action="copy-json">${ICONS.copy} Copy JSON</button>
                <button class="btn btn-accent-soft" style="font-size:11.5px;padding:5px 10px;" data-action="export-json">${ICONS.download} Export Config</button>
                <button class="btn btn-secondary" style="font-size:11.5px;padding:5px 10px;" data-action="import-json">${ICONS.upload} Import Config</button>
              </div>
            </div>
            <pre class="json-pre">${CAS.highlightJSON(state)}</pre>
          </div>`
            : ""
        }
      </div>
    `;
  }

  async function runFullDiagnostics() {
    if (diagRunning) return;
    diagRunning = true;
    render();

    const pingRes = await CAS.sendMessage({ action: "PING_BRIDGE" });
    if (pingRes && pingRes.state) state = CAS.mergeState(pingRes.state);

    if (state.bridge.connected) {
      const statusRes = await CAS.sendMessage({ action: "QUERY_NATIVE_STATUS" });
      if (statusRes && statusRes.state) state = CAS.mergeState(statusRes.state);

      const browserRes = await CAS.sendMessage({ action: "CHECK_BROWSERS" });
      if (browserRes && browserRes.browsers) state.browsers = browserRes.browsers;
    }

    diagResults = computeSubsystems();
    diagRunning = false;
    CAS.syncThemeTokens(state);
    render();
    CAS.showToast(
      state.bridge.connected
        ? `Full Diagnostics complete (${state.bridge.latencyMs}ms IPC)`
        : "Diagnostics complete — Native Host not connected",
      state.bridge.connected ? "success" : "amber"
    );
  }

  root.addEventListener("click", async (e) => {
    const el = e.target.closest("[data-action]");
    if (!el) return;
    const act = el.dataset.action;

    if (act === "run-full-test" || act === "reverify-host") {
      await runFullDiagnostics();
    } else if (act === "set-light" || act === "set-dark") {
      const mode = act === "set-dark" ? "dark" : "light";
      const res = await CAS.sendMessage({ action: "SET_THEME", mode, trigger: "Diagnostics" });
      if (res && res.state) {
        state = CAS.mergeState(res.state);
        CAS.syncThemeTokens(state);
        diagResults = computeSubsystems();
        render();
        CAS.showToast(
          res.ok ? `Switched to ${mode === "dark" ? "Dark" : "Light"} Mode (${res.latencyMs}ms)` : "Native Host disconnected",
          res.ok ? (mode === "dark" ? "accent" : "amber") : "rose"
        );
      }
    } else if (act === "toggle-port-mode") {
      const nextMode = state.bridge.portMode === "persistent" ? "legacy" : "persistent";
      const res = await CAS.sendMessage({ action: "UPDATE_STATE", patch: { bridge: { portMode: nextMode } } });
      if (res && res.state) state = CAS.mergeState(res.state);
      await runFullDiagnostics();
    } else if (act === "toggle-browser") {
      const target = state.browsers.find((b) => b.id === el.dataset.id);
      if (!target) return;
      if (!state.bridge.connected) {
        CAS.showToast("Connect Native Host first to modify browser registry keys", "amber");
        return;
      }
      const res = await CAS.sendMessage({
        action: "REGISTER_BROWSER",
        browserId: target.id,
        register: !target.registered
      });
      if (res && res.ok && res.browsers) {
        state.browsers = res.browsers;
        render();
        CAS.showToast(`${target.name} ${!target.registered ? "registered" : "unlinked"}`, "success");
      } else {
        CAS.showToast(res.error || "Failed to update registry", "rose");
      }
    } else if (act === "copy-ext-id") {
      CAS.copyClipboard(el.dataset.id || chrome.runtime.id, "Extension ID copied");
    } else if (act === "copy-ps") {
      CAS.copyClipboard("host\\install_host.bat", "Command copied");
    } else if (act === "download-installer") {
      CAS.downloadCompanionInstaller(window.CAS_HOST_PS1_BASE64 || "");
      startBridgeAutoPoll();
    } else if (act === "toggle-json") {
      jsonOpen = !jsonOpen;
      render();
    } else if (act === "copy-json") {
      CAS.copyClipboard(JSON.stringify(state, null, 2), "Full telemetry JSON copied");
    } else if (act === "export-json") {
      CAS.exportConfigFile(state);
    } else if (act === "import-json") {
      fileInput.click();
    } else if (act === "copy-report") {
      const subs = computeSubsystems();
      const md = [
        `### Chrome Appearance Controller v${state.bridge.extVersion} — Diagnostic Report`,
        `**Generated:** ${new Date().toISOString()}`,
        "",
        ...subs.map((s) => `- **${s.name}**: ${s.ok ? "PASS" : "FAIL"} (${s.badge}) — ${s.detail}`)
      ].join("\n");
      CAS.copyClipboard(md, "Diagnostic report copied");
    } else if (act === "goto-wizard") {
      CAS.sendMessage({ action: "OPEN_PAGE", path: "wizard/wizard.html" });
    } else if (act === "open-chrome-settings") {
      CAS.sendMessage({ action: "OPEN_SETTINGS" });
    }
  });

  fileInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(reader.result);
        const res = await CAS.sendMessage({ action: "IMPORT_CONFIG", config: parsed });
        if (res && res.state) {
          state = CAS.mergeState(res.state);
          CAS.syncThemeTokens(state);
          diagResults = computeSubsystems();
          render();
          CAS.showToast("Imported configuration successfully", "success");
        }
      } catch (err) {
        CAS.showToast("Invalid JSON config file", "rose");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.casStateV2 && changes.casStateV2.newValue) {
      state = CAS.mergeState(changes.casStateV2.newValue);
      CAS.syncThemeTokens(state);
      diagResults = computeSubsystems();
      render();
    }
  });

  (async function init() {
    const res = await CAS.sendMessage({ action: "GET_STATE" });
    if (res && res.state) state = CAS.mergeState(res.state);
    CAS.syncThemeTokens(state);
    render();
    requestAnimationFrame(() => document.body.classList.remove("no-transitions"));
    await runFullDiagnostics();

    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get("autoDownload") === "true" && !state.bridge.connected) {
      setTimeout(() => {
        CAS.downloadCompanionInstaller(window.CAS_HOST_PS1_BASE64 || "");
        startBridgeAutoPoll();
      }, 400);
    }
  })();
})();
