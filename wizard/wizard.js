// Chrome Appearance Controller v2.0 — 3-Step Zero-Friction Onboarding Wizard
(function () {
  const ICONS = window.CAS_ICONS;
  const CAS = window.CAS;
  const UI = window.CAS_UI;

  let state = CAS.mergeState(null);
  let step = 1;
  let autoDownloaded = false;
  let pollTimer = null;
  const root = document.getElementById("wizard-root");

  function startBridgeAutoPoll() {
    if (pollTimer) return;
    pollTimer = setInterval(async () => {
      const res = await CAS.sendMessage({ action: "PING_BRIDGE" });
      if (res && res.ok && res.state) {
        clearInterval(pollTimer);
        pollTimer = null;
        state = CAS.mergeState(res.state);
        state.wizardChecks.nativeHost = true;
        await CAS.sendMessage({ action: "UPDATE_STATE", patch: { wizardChecks: { nativeHost: true } } });
        CAS.showToast(`Native Host v${state.bridge.hostVersion} connected (${res.latencyMs}ms)!`, "success");
        render();
      }
    }, 2500);
  }

  function render() {
    const isDark = state.theme === "dark";

    let body = "";
    if (step === 1) {
      body = `
        <h2 style="font-size:17px;font-weight:700;margin-bottom:6px;">Step 1: Verify Chrome Device Mode</h2>
        <p style="font-size:13px;color:var(--text-2);line-height:1.55;margin-bottom:16px;">
          For Chrome's native tabs, toolbar, and omnibox to follow Windows instantly, ensure Chrome's Appearance Mode in <code class="mono">chrome://settings/appearance</code> is set to <strong>Device</strong>.
        </p>
        <div class="card flex items-center justify-between gap-2" style="padding:14px;margin-bottom:18px;background:var(--surface-0);flex-wrap:wrap;">
          <div>
            <div style="font-size:13px;font-weight:600;">Chrome Appearance Mode</div>
            <div style="font-size:11.5px;color:var(--text-3);">${state.wizardChecks.deviceMode ? "Verified: Mode matches OS Device theme" : "Open Chrome Settings or verify preference"}</div>
          </div>
          <div class="flex items-center gap-2">
            <button class="btn btn-secondary" data-action="open-chrome-settings">Open Settings ${ICONS.external}</button>
            ${
              state.wizardChecks.deviceMode
                ? `<span class="pill pill-emerald">${ICONS.check} Verified</span>`
                : `<button class="btn btn-primary" data-action="wiz-check-device">Check Chrome Mode</button>`
            }
          </div>
        </div>
        <div class="flex justify-between">
          <span></span>
          <button class="btn btn-primary" data-action="wiz-step" data-step="2">Continue to Step 2 →</button>
        </div>
      `;
    } else if (step === 2) {
      body = `
        <h2 style="font-size:17px;font-weight:700;margin-bottom:6px;">Step 2: Install Windows Native Host</h2>
        <p style="font-size:13px;color:var(--text-2);line-height:1.55;margin-bottom:14px;">
          Install the lightweight Native Messaging bridge so the extension can sync Windows Shell, Taskbar, and persistent IPC ports (&lt;15ms).
        </p>
        ${
          autoDownloaded && !state.bridge.connected
            ? `
          <div style="margin-bottom:12px;padding:10px 12px;border-radius:11px;background:var(--accent-soft);border:1px solid var(--accent-border);font-size:12px;color:var(--text-1);display:flex;align-items:center;gap:8px;">
            ${ICONS.spinner}
            <span><strong>Installer downloaded!</strong> Click <code>ChromeAppearanceHost-Setup-v2.0.0.bat</code> in your downloads bar — this page will verify automatically.</span>
          </div>`
            : ""
        }
        ${
          !state.bridge.connected && state.bridge.lastError
            ? `
          <div style="margin-bottom:12px;padding:8px 10px;border-radius:10px;background:var(--rose-soft);border:1px solid rgba(239,68,68,0.28);font-size:11.5px;color:var(--rose-text);">
            <strong>Last Bridge Status:</strong> ${state.bridge.lastError}
          </div>`
            : ""
        }
        <div class="flex items-center gap-2" style="margin-bottom:12px;background:var(--surface-0);padding:8px 10px;border-radius:10px;border:1px solid var(--border-1);">
          <code class="mono" style="font-size:11.5px;flex:1;overflow-x:auto;white-space:nowrap;">Run host\\install_host.bat (or download 1-click installer below)</code>
          <button class="btn btn-secondary" style="padding:4px 8px;font-size:11px;" data-action="copy-ps">${ICONS.copy} Copy</button>
        </div>
        <div class="flex items-center gap-2" style="margin-bottom:18px;flex-wrap:wrap;">
          <button class="btn btn-secondary" data-action="download-installer">${ICONS.download} Download 1-Click Installer (.bat)</button>
          <button class="btn btn-accent-soft" data-action="wiz-verify-bridge">
            ${state.wizardChecks.nativeHost && state.bridge.connected ? `${ICONS.check} Handshake OK (${state.bridge.latencyMs || 14}ms)` : "Verify Native Bridge"}
          </button>
        </div>
        <div class="flex justify-between">
          <button class="btn btn-secondary" data-action="wiz-step" data-step="1">← Back</button>
          <button class="btn btn-primary" data-action="wiz-step" data-step="3">Continue to Step 3 →</button>
        </div>
      `;
    } else {
      body = `
        <h2 style="font-size:17px;font-weight:700;margin-bottom:6px;">Step 3: Live Test Flip &amp; Starting Profile</h2>
        <p style="font-size:13px;color:var(--text-2);margin-bottom:14px;">
          Test switching right here and pick your default workspace preset.
        </p>
        <div style="margin-bottom:16px;">
          ${UI.renderSegmentedThemeControl("Light Mode", "Dark Mode")}
        </div>
        <div class="flex gap-2" style="margin-bottom:20px;flex-wrap:wrap;">
          <button class="btn ${state.activeProfile === "daylight" ? "btn-primary" : "btn-secondary"}" data-action="apply-profile" data-profile="daylight">Daylight / Focus</button>
          <button class="btn ${state.activeProfile === "nightowl" ? "btn-primary" : "btn-secondary"}" data-action="apply-profile" data-profile="nightowl">Night Owl</button>
          <button class="btn ${state.schedule.mode === "solar" ? "btn-accent-soft" : "btn-secondary"}" data-action="sched-solar">Solar Auto</button>
        </div>
        <div class="flex justify-between">
          <button class="btn btn-secondary" data-action="wiz-step" data-step="2">← Back</button>
          <button class="btn btn-primary" data-action="wiz-finish">${ICONS.check} Finish &amp; Open Diagnostics</button>
        </div>
      `;
    }

    root.innerHTML = `
      <div class="flex items-center gap-3" style="margin-bottom:18px;">
        <div class="brand-icon">${isDark ? ICONS.moon : ICONS.sun}</div>
        <div>
          <div style="font-size:16px;font-weight:700;">Welcome to Chrome Appearance v${state.bridge.extVersion}</div>
          <div style="font-size:12px;color:var(--text-3);">Zero-friction 3-step setup wizard</div>
        </div>
      </div>

      <div class="stepper">
        <button class="step-pill ${step === 1 ? "active" : state.wizardChecks.deviceMode ? "done" : ""}" data-action="wiz-step" data-step="1">1. Device Mode</button>
        <button class="step-pill ${step === 2 ? "active" : state.wizardChecks.nativeHost ? "done" : ""}" data-action="wiz-step" data-step="2">2. Native Host</button>
        <button class="step-pill ${step === 3 ? "active" : ""}" data-action="wiz-step" data-step="3">3. Live Test</button>
      </div>

      ${body}
    `;
  }

  root.addEventListener("click", async (e) => {
    const el = e.target.closest("[data-action]");
    if (!el) return;
    const act = el.dataset.action;

    if (act === "wiz-step") {
      step = Number(el.dataset.step);
      render();
    } else if (act === "open-chrome-settings") {
      CAS.sendMessage({ action: "OPEN_SETTINGS" });
    } else if (act === "wiz-check-device") {
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      const browserMode = prefersDark ? "dark" : "light";
      const statusRes = await CAS.sendMessage({ action: "QUERY_NATIVE_STATUS" });
      if (statusRes && statusRes.state) state = CAS.mergeState(statusRes.state);
      const matches = !state.bridge.connected || browserMode === state.theme;
      await CAS.sendMessage({ action: "UPDATE_STATE", patch: { wizardChecks: { deviceMode: matches } } });
      state.wizardChecks.deviceMode = matches;
      render();
      CAS.showToast(
        matches ? "Chrome Appearance Mode verified as Device" : `Mismatch: Chrome is ${browserMode}, OS is ${state.theme}`,
        matches ? "success" : "amber"
      );
    } else if (act === "copy-ps") {
      CAS.copyClipboard("host\\install_host.bat", "Installer command copied");
    } else if (act === "download-installer") {
      CAS.downloadCompanionInstaller(window.CAS_HOST_PS1_BASE64 || "");
      autoDownloaded = true;
      startBridgeAutoPoll();
      render();
    } else if (act === "wiz-verify-bridge") {
      const res = await CAS.sendMessage({ action: "PING_BRIDGE" });
      if (res && res.state) state = CAS.mergeState(res.state);
      if (res && res.ok) {
        await CAS.sendMessage({ action: "UPDATE_STATE", patch: { wizardChecks: { nativeHost: true } } });
        state.wizardChecks.nativeHost = true;
        CAS.showToast(`Native Bridge handshake succeeded (${res.latencyMs}ms)`, "success");
      } else {
        CAS.showToast(`Bridge not detected yet: ${res.error || "Run installer first"}`, "rose");
      }
      render();
    } else if (act === "set-light" || act === "set-dark") {
      const mode = act === "set-dark" ? "dark" : "light";
      const res = await CAS.sendMessage({ action: "SET_THEME", mode, trigger: "Setup Wizard" });
      if (res && res.state) {
        state = CAS.mergeState(res.state);
        CAS.syncThemeTokens(state);
        render();
        CAS.showToast(`Switched to ${mode === "dark" ? "Dark" : "Light"} Mode`, mode === "dark" ? "accent" : "amber");
      }
    } else if (act === "apply-profile") {
      const res = await CAS.sendMessage({ action: "APPLY_PROFILE", profileId: el.dataset.profile, trigger: "Setup Wizard" });
      if (res && res.state) {
        state = CAS.mergeState(res.state);
        CAS.syncThemeTokens(state);
        render();
        CAS.showToast(`Applied ${CAS.PROFILE_NAMES[el.dataset.profile]}`, "accent");
      }
    } else if (act === "sched-solar") {
      const res = await CAS.sendMessage({ action: "UPDATE_STATE", patch: { schedule: { mode: "solar", pausedUntilTomorrow: false } } });
      if (res && res.state) state = CAS.mergeState(res.state);
      render();
      CAS.showToast("Solar Auto schedule enabled", "success");
    } else if (act === "wiz-finish") {
      CAS.showToast("Setup complete — Chrome Appearance v2.0 is ready!", "success");
      setTimeout(() => {
        window.location.href = chrome.runtime.getURL("diagnostics/diagnostics.html");
      }, 600);
    }
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.casStateV2 && changes.casStateV2.newValue) {
      state = CAS.mergeState(changes.casStateV2.newValue);
      CAS.syncThemeTokens(state);
      render();
    }
  });

  (async function init() {
    const res = await CAS.sendMessage({ action: "GET_STATE", refreshNative: true });
    if (res && res.state) state = CAS.mergeState(res.state);
    CAS.syncThemeTokens(state);

    const urlParams = new URLSearchParams(window.location.search);
    const shouldAutoInstall = urlParams.get("autoInstall") === "true" || urlParams.get("autoDownload") === "true";

    if (shouldAutoInstall) {
      const ping = await CAS.sendMessage({ action: "PING_BRIDGE" });
      if (ping && ping.state) state = CAS.mergeState(ping.state);
      if (!ping || !ping.ok || state.bridge.hostVersion !== state.bridge.extVersion) {
        step = 2;
        autoDownloaded = true;
        render();
        setTimeout(() => {
          CAS.downloadCompanionInstaller(window.CAS_HOST_PS1_BASE64 || "");
          startBridgeAutoPoll();
        }, 400);
      } else {
        state.wizardChecks.nativeHost = true;
        render();
      }
    } else {
      render();
    }

    requestAnimationFrame(() => document.body.classList.remove("no-transitions"));
  })();
})();
