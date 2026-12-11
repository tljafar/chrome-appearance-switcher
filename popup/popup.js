// Chrome Appearance Controller v2.0 — 5-Tab Popup Controller
(function () {
  const ICONS = window.CAS_ICONS;
  const CAS = window.CAS;
  const UI = window.CAS_UI;

  let state = CAS.mergeState(null);
  let activeTab = "control"; // 'control' | 'profiles' | 'schedule' | 'windows' | 'settings'
  let currentWindowId = null;
  const root = document.getElementById("popup-root");

  try {
    chrome.windows.getCurrent((win) => {
      if (win && win.id) currentWindowId = win.id;
    });
  } catch (e) {}

  function render() {
    const isDark = state.theme === "dark";
    const bridgeOk = !!state.bridge.connected;
    const hostMismatch = bridgeOk && state.bridge.hostVersion && state.bridge.hostVersion !== state.bridge.extVersion;
    const portLabel =
      state.bridge.portMode === "persistent"
        ? `Persistent Port · ${state.bridge.latencyMs || 14}ms`
        : `Legacy Spawn · ${state.bridge.latencyMs || 390}ms`;
    const schedStatus = CAS.getScheduleStatusLabel(state.schedule);

    let tabContent = "";

    if (activeTab === "control") {
      tabContent = `
        <div class="card" style="padding:13px;">
          <div class="flex items-center justify-between" style="margin-bottom:10px;">
            <span style="font-size:11px;font-weight:700;letter-spacing:0.07em;text-transform:uppercase;color:var(--text-2);">Browser Theme</span>
            <span style="font-size:11px;color:var(--text-4);">Tabs, Toolbar &amp; Omnibox</span>
          </div>

          ${UI.renderSegmentedThemeControl("Light", "Dark")}
          ${UI.renderMiniChromePreview()}
        </div>

        <div class="card" style="padding:12px 13px;">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2" style="min-width:0;">
              <span class="pulse-dot" style="background:${bridgeOk ? "var(--emerald)" : "var(--rose)"};color:${bridgeOk ? "var(--emerald)" : "var(--rose)"};"></span>
              <span style="font-size:12.5px;font-weight:600;">Native Bridge</span>
              <span class="pill ${bridgeOk ? "pill-emerald" : "pill-rose"}" style="font-size:10.5px;padding:2px 7px;">
                ${bridgeOk ? portLabel : "Disconnected"}
              </span>
            </div>
          </div>
          <div class="flex items-center justify-between gap-2" style="margin-top:10px;">
            <span style="font-size:11px;color:var(--text-3);">Controls Chrome frame &amp; Windows Shell</span>
            <div class="flex items-center gap-1">
              <button class="btn btn-secondary" style="padding:4px 9px;font-size:11px;" data-action="ping-bridge">Ping</button>
              <button class="btn btn-accent-soft" style="padding:4px 9px;font-size:11px;" data-action="goto-diag">Diagnostics</button>
            </div>
          </div>
        </div>

        <div class="flex items-center justify-between" style="padding:2px 4px;font-size:11px;color:var(--text-3);">
          <div class="flex items-center gap-1">
            <span class="pill pill-accent" style="font-size:10.5px;padding:2px 7px;">${CAS.PROFILE_NAMES[state.activeProfile] || "Custom"}</span>
            <span class="pill" style="font-size:10.5px;padding:2px 7px;">${schedStatus}</span>
          </div>
          <button class="flex items-center gap-1" data-action="open-shortcuts" title="Customize Shortcut" style="color:var(--text-3);">
            <span class="kbd">Alt</span>+<span class="kbd">Shift</span>+<span class="kbd">D</span>
          </button>
        </div>
      `;
    } else if (activeTab === "profiles") {
      tabContent = `
        <div class="col gap-2">
          ${CAS.PROFILES.map((p) => UI.renderProfileCard(p, state.activeProfile)).join("")}
        </div>
      `;
    } else if (activeTab === "schedule") {
      tabContent = `
        <div class="card" style="padding:13px;">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-3);margin-bottom:8px;">Automation Mode</div>
          <div class="popup-tabs" style="grid-template-columns:repeat(3,1fr);margin-bottom:12px;">
            <button class="popup-tab-btn ${state.schedule.mode === "off" ? "active" : ""}" data-action="sched-mode" data-val="off">Off</button>
            <button class="popup-tab-btn ${state.schedule.mode === "solar" ? "active" : ""}" data-action="sched-mode" data-val="solar">Sunrise / Sunset</button>
            <button class="popup-tab-btn ${state.schedule.mode === "custom" ? "active" : ""}" data-action="sched-mode" data-val="custom">Custom Window</button>
          </div>

          ${
            state.schedule.mode === "solar"
              ? `
            <div style="background:var(--surface-2);border-radius:12px;padding:10px 12px;border:1px solid var(--border-1);margin-bottom:10px;">
              <div class="flex items-center justify-between" style="font-size:11.5px;margin-bottom:8px;">
                <span style="font-weight:600;">Local Solar Cycle</span>
                <span class="pill pill-accent" style="font-size:10px;padding:2px 6px;">Solar Arc</span>
              </div>
              <svg width="100%" height="36" viewBox="0 0 300 40" fill="none">
                <path d="M15 35 Q 150 -10 285 35" stroke="var(--accent)" stroke-width="2" stroke-dasharray="4 4" opacity="0.6"/>
                <circle cx="15" cy="35" r="4" fill="#f59e0b"/>
                <circle cx="285" cy="35" r="4" fill="#6366f1"/>
                <circle cx="${isDark ? "255" : "150"}" cy="${isDark ? "25" : "12"}" r="5.5" fill="var(--accent)"/>
              </svg>
              <div class="flex items-center justify-between mono" style="font-size:11px;color:var(--text-2);margin-top:2px;">
                <span>Sunrise ${state.schedule.sunrise}</span>
                <span>Sunset ${state.schedule.sunset}</span>
              </div>
            </div>`
              : state.schedule.mode === "custom"
              ? `
            <div class="flex gap-2" style="margin-bottom:10px;">
              <div style="flex:1;background:var(--surface-2);padding:8px 10px;border-radius:10px;border:1px solid var(--border-1);">
                <div style="font-size:10.5px;color:var(--text-3);margin-bottom:4px;">Light starts</div>
                <input type="time" value="${state.schedule.customLight}" data-action="custom-light" style="width:100%;background:transparent;border:none;font-family:var(--font-mono);font-size:12.5px;font-weight:600;outline:none;" />
              </div>
              <div style="flex:1;background:var(--surface-2);padding:8px 10px;border-radius:10px;border:1px solid var(--border-1);">
                <div style="font-size:10.5px;color:var(--text-3);margin-bottom:4px;">Dark starts</div>
                <input type="time" value="${state.schedule.customDark}" data-action="custom-dark" style="width:100%;background:transparent;border:none;font-family:var(--font-mono);font-size:12.5px;font-weight:600;outline:none;" />
              </div>
            </div>`
              : `<div style="font-size:11.5px;color:var(--text-3);padding:8px 0 10px;">Automatic theme scheduling is currently disabled.</div>`
          }

          <div class="flex items-center justify-between" style="padding-top:8px;border-top:1px solid var(--border-1);">
            <span style="font-size:12px;font-weight:500;">Pause schedule until tomorrow</span>
            <button class="switch" role="switch" aria-checked="${state.schedule.pausedUntilTomorrow}" data-action="toggle-pause"></button>
          </div>
        </div>

        <div class="card" style="padding:12px 13px;">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span style="color:var(--accent);">${ICONS.battery}</span>
              <div>
                <div style="font-size:12.5px;font-weight:600;">Auto-Dark on Battery Power</div>
                <div class="mono" style="font-size:10.5px;color:var(--text-3);">WM_POWERBROADCAST hook</div>
              </div>
            </div>
            <button class="switch" role="switch" aria-checked="${state.schedule.batteryDarkTrigger}" data-action="toggle-battery"></button>
          </div>
          <div style="margin-top:10px;display:flex;justify-content:flex-end;">
            <button class="btn btn-secondary" style="font-size:11px;padding:5px 9px;" data-action="sim-unplug">Trigger Battery Dark</button>
          </div>
        </div>
      `;
    } else if (activeTab === "windows") {
      tabContent = `
        <div class="card" style="overflow:hidden;">
          <div class="list-row">
            <div>
              <div style="font-size:12.5px;font-weight:600;">Sync Windows Taskbar &amp; Shell</div>
              <div style="font-size:10.5px;color:var(--text-3);">AppsUseLightTheme &amp; SystemUsesLightTheme</div>
            </div>
            <button class="switch" role="switch" aria-checked="${state.windows.syncTaskbar}" data-action="toggle-win" data-key="syncTaskbar"></button>
          </div>

          <div class="list-row col" style="align-items:stretch;">
            <div class="flex items-center justify-between">
              <span style="font-size:12.5px;font-weight:600;">Paired Light / Dark Wallpapers</span>
              <button class="switch" role="switch" aria-checked="${state.windows.pairedWallpaper}" data-action="toggle-win" data-key="pairedWallpaper"></button>
            </div>
            <div class="flex gap-2" style="margin-top:6px;">
              <div class="wallpaper-thumb ${!isDark ? "active" : ""}" style="background:linear-gradient(135deg,#38bdf8,#818cf8,#f472b6);">
                <span>Daylight Peak</span>${!isDark ? ICONS.check : ""}
              </div>
              <div class="wallpaper-thumb ${isDark ? "active" : ""}" style="background:linear-gradient(135deg,#0f172a,#312e81,#4c1d95);">
                <span>Midnight Ridge</span>${isDark ? ICONS.check : ""}
              </div>
            </div>
            ${
              state.windows.pairedWallpaper
                ? `
              <div class="col gap-1" style="margin-top:6px;">
                <input type="text" placeholder="Light wallpaper path (optional, e.g. C:\\Wallpapers\\day.jpg)" value="${(state.windows.wallpaperLightPath || "").replace(/"/g, "&quot;")}" data-action="wp-light" style="width:100%;padding:5px 8px;border-radius:7px;border:1px solid var(--border-1);background:var(--surface-2);font-size:10.5px;outline:none;" />
                <input type="text" placeholder="Dark wallpaper path (optional, e.g. C:\\Wallpapers\\night.jpg)" value="${(state.windows.wallpaperDarkPath || "").replace(/"/g, "&quot;")}" data-action="wp-dark" style="width:100%;padding:5px 8px;border-radius:7px;border:1px solid var(--border-1);background:var(--surface-2);font-size:10.5px;outline:none;" />
              </div>`
                : ""
            }
          </div>

          <div class="list-row col" style="align-items:stretch;">
            <div class="flex items-center justify-between">
              <span style="font-size:12.5px;font-weight:600;">Windows Accent Presets</span>
              <label class="flex items-center gap-1" style="font-size:11px;color:var(--text-3);cursor:pointer;">
                <input type="checkbox" ${state.windows.titleBarAccent ? "checked" : ""} data-action="toggle-titlebar" /> Title Bars
              </label>
            </div>
            <div class="flex items-center justify-between" style="margin-top:6px;">
              <div class="flex items-center gap-2">
                <span style="font-size:10.5px;color:var(--text-3);">Light</span>
                <div class="swatch-row">
                  ${CAS.LIGHT_SWATCHES.map((c) => `<button class="swatch ${state.windows.accentLight === c ? "active" : ""}" style="background:${c};" data-action="accent-light" data-color="${c}"></button>`).join("")}
                </div>
              </div>
              <div class="flex items-center gap-2">
                <span style="font-size:10.5px;color:var(--text-3);">Dark</span>
                <div class="swatch-row">
                  ${CAS.DARK_SWATCHES.map((c) => `<button class="swatch ${state.windows.accentDark === c ? "active" : ""}" style="background:${c};" data-action="accent-dark" data-color="${c}"></button>`).join("")}
                </div>
              </div>
            </div>
          </div>

          <div class="list-row col" style="align-items:stretch;">
            <div class="flex items-center justify-between">
              <span style="font-size:12.5px;font-weight:600;">Night Light &amp; DDC/CI Brightness</span>
              <button class="switch" role="switch" aria-checked="${state.windows.nightLightSync}" data-action="toggle-win" data-key="nightLightSync"></button>
            </div>
            <div class="flex gap-2" style="margin-top:6px;font-size:11px;">
              <div style="flex:1;">
                <div class="flex justify-between"><span>Light</span><span class="mono">${state.windows.brightnessLight}%</span></div>
                <input type="range" min="30" max="100" value="${state.windows.brightnessLight}" data-action="bright-light" />
              </div>
              <div style="flex:1;">
                <div class="flex justify-between"><span>Dark</span><span class="mono">${state.windows.brightnessDark}%</span></div>
                <input type="range" min="15" max="80" value="${state.windows.brightnessDark}" data-action="bright-dark" />
              </div>
            </div>
          </div>

          <div class="list-row col" style="align-items:stretch;">
            <span style="font-size:12px;font-weight:600;margin-bottom:4px;">App-Specific Triggers</span>
            ${state.windows.appTriggers
              .map(
                (app, idx) => `
              <div class="flex items-center justify-between" style="padding:3px 0;font-size:11.5px;">
                <span>${app.name} <span class="muted">→ ${app.mode === "dark" ? "Dark" : "Light"}</span></span>
                <button class="switch" role="switch" aria-checked="${app.enabled}" data-action="toggle-app" data-idx="${idx}"></button>
              </div>`
              )
              .join("")}
          </div>
        </div>
      `;
    } else if (activeTab === "settings") {
      tabContent = `
        <div class="card" style="overflow:hidden;">
          <div class="list-row">
            <div>
              <div style="font-size:12.5px;font-weight:600;">Themed New Tab Page</div>
              <div style="font-size:10.5px;color:var(--text-3);">Adaptive minimalist dashboard</div>
            </div>
            <div class="flex items-center gap-2">
              <button class="btn btn-accent-soft" style="padding:4px 8px;font-size:11px;" data-action="goto-newtab">Preview ${ICONS.external}</button>
              <button class="switch" role="switch" aria-checked="${state.newTabEnabled}" data-action="toggle-ntp"></button>
            </div>
          </div>
          <div class="list-row">
            <div>
              <div style="font-size:12.5px;font-weight:600;">Chrome Appearance Settings</div>
              <div style="font-size:10.5px;color:var(--text-3);">Verify Mode is set to 'Device'</div>
            </div>
            <button class="btn btn-secondary" style="padding:4px 9px;font-size:11px;" data-action="open-chrome-settings">Open ${ICONS.external}</button>
          </div>
          <div class="list-row">
            <div>
              <div style="font-size:12.5px;font-weight:600;">Keyboard Shortcut</div>
              <div style="font-size:10.5px;color:var(--text-3);">Toggle anywhere globally</div>
            </div>
            <button class="flex items-center gap-1" data-action="open-shortcuts" title="Customize Shortcut">
              <span class="kbd">Alt</span>+<span class="kbd">Shift</span>+<span class="kbd">D</span>
            </button>
          </div>
          <div class="list-row">
            <div>
              <div style="font-size:12.5px;font-weight:600;">Side Panel Mode</div>
              <div style="font-size:10.5px;color:var(--text-3);">Keep controls docked beside tabs</div>
            </div>
            <button class="btn btn-accent-soft" style="padding:4px 9px;font-size:11px;" data-action="open-sidepanel">Open ${ICONS.external}</button>
          </div>
          <div class="list-row">
            <div>
              <div style="font-size:12.5px;font-weight:600;">Onboarding &amp; Setup</div>
              <div style="font-size:10.5px;color:var(--text-3);">Re-run 3-step installation wizard</div>
            </div>
            <button class="btn btn-secondary" style="padding:4px 9px;font-size:11px;" data-action="goto-wizard">Run Wizard</button>
          </div>
        </div>
      `;
    }

    root.innerHTML = `
      <div class="popup-inner">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <div class="brand-icon">${isDark ? ICONS.moon : ICONS.sun}</div>
            <div>
              <div style="font-size:14.5px;font-weight:700;line-height:1.2;">Chrome Appearance</div>
              <div class="flex items-center gap-1" style="margin-top:2px;">
                <span class="pill pill-accent" style="font-size:9.5px;padding:1px 6px;">Manifest V3</span>
                <span style="font-size:10px;color:var(--text-4);">v${state.bridge.extVersion}</span>
              </div>
            </div>
          </div>
          <div class="flex items-center gap-1">
            <span class="pill" style="font-size:11px;padding:4px 8px;">
              <span class="pulse-dot" style="background:${isDark ? "#818cf8" : "#f59e0b"};color:${isDark ? "#818cf8" : "#f59e0b"};"></span>
              ${isDark ? "Dark Mode" : "Light Mode"}
            </span>
            <button class="btn btn-secondary" style="padding:5px;" data-action="open-sidepanel" title="Open Docked Side Panel">${ICONS.sidepanel}</button>
            <button class="btn btn-secondary" style="padding:5px;" data-action="goto-diag" title="Open System Diagnostics">${ICONS.activity}</button>
          </div>
        </div>

        ${
          hostMismatch
            ? `
          <div class="flex items-center justify-between gap-2" style="padding:8px 10px;border-radius:11px;background:var(--amber-soft);border:1px solid rgba(245,158,11,0.35);font-size:11.5px;color:var(--amber-text);">
            <span class="flex items-center gap-1">${ICONS.alert} Native Host v${state.bridge.hostVersion} out of sync</span>
            <button class="btn btn-primary" style="padding:3px 8px;font-size:10.5px;" data-action="goto-diag">Update v${state.bridge.extVersion}</button>
          </div>`
            : !bridgeOk
            ? `
          <div class="flex items-center justify-between gap-2" style="padding:8px 10px;border-radius:11px;background:var(--amber-soft);border:1px solid rgba(245,158,11,0.35);font-size:11.5px;color:var(--amber-text);">
            <span class="flex items-center gap-1">${ICONS.alert} Native Host not connected</span>
            <button class="btn btn-primary" style="padding:3px 8px;font-size:10.5px;" data-action="auto-install-bridge">1-Click Setup</button>
          </div>`
            : ""
        }

        <div class="popup-tabs">
          ${["control", "profiles", "schedule", "windows", "settings"]
            .map(
              (t) =>
                `<button class="popup-tab-btn ${activeTab === t ? "active" : ""}" data-action="popup-tab" data-tab="${t}">${t.charAt(0).toUpperCase() + t.slice(1)}</button>`
            )
            .join("")}
        </div>

        ${tabContent}
      </div>
    `;
  }

  async function patchState(patch) {
    const res = await CAS.sendMessage({ action: "UPDATE_STATE", patch });
    if (res && res.state) {
      state = CAS.mergeState(res.state);
      CAS.syncThemeTokens(state);
      render();
    }
  }

  root.addEventListener("click", async (e) => {
    const el = e.target.closest("[data-action]");
    if (!el) return;
    const act = el.dataset.action;

    if (act === "popup-tab") {
      activeTab = el.dataset.tab;
      render();
    } else if (act === "set-light" || act === "set-dark") {
      const mode = act === "set-dark" ? "dark" : "light";
      state.theme = mode;
      CAS.syncThemeTokens(state);
      render();
      const res = await CAS.sendMessage({ action: "SET_THEME", mode, trigger: "Popup" });
      if (res && res.state) {
        state = CAS.mergeState(res.state);
        CAS.syncThemeTokens(state);
        render();
        CAS.showToast(
          res.ok ? `Switched to ${mode === "dark" ? "Dark" : "Light"} Mode (${res.latencyMs}ms)` : "Native Host not connected",
          res.ok ? (mode === "dark" ? "accent" : "amber") : "rose"
        );
      }
    } else if (act === "apply-profile") {
      const res = await CAS.sendMessage({ action: "APPLY_PROFILE", profileId: el.dataset.profile, trigger: "Profile" });
      if (res && res.state) {
        state = CAS.mergeState(res.state);
        CAS.syncThemeTokens(state);
        render();
        CAS.showToast(`Applied ${CAS.PROFILE_NAMES[el.dataset.profile]}`, "accent");
      }
    } else if (act === "ping-bridge") {
      const res = await CAS.sendMessage({ action: "PING_BRIDGE" });
      if (res && res.state) {
        state = CAS.mergeState(res.state);
        render();
      }
      CAS.showToast(
        res.ok ? `Native Bridge ping OK (${res.latencyMs}ms)` : `Bridge offline: ${res.error || "Not installed"}`,
        res.ok ? "success" : "rose"
      );
    } else if (act === "sched-mode") {
      await patchState({ schedule: { mode: el.dataset.val } });
      CAS.showToast(`Schedule set to ${el.dataset.val}`, "accent");
    } else if (act === "toggle-pause") {
      const next = !state.schedule.pausedUntilTomorrow;
      await patchState({ schedule: { pausedUntilTomorrow: next } });
      CAS.showToast(next ? "Schedule paused until tomorrow" : "Schedule resumed", "accent");
    } else if (act === "toggle-battery") {
      await patchState({ schedule: { batteryDarkTrigger: !state.schedule.batteryDarkTrigger } });
    } else if (act === "sim-unplug") {
      const res = await CAS.sendMessage({ action: "SET_THEME", mode: "dark", trigger: "Power Event (Battery)" });
      if (res && res.state) {
        state = CAS.mergeState(res.state);
        CAS.syncThemeTokens(state);
        render();
        CAS.showToast("Switched to Dark Mode (Battery Trigger)", "accent");
      }
    } else if (act === "toggle-win") {
      const key = el.dataset.key;
      await patchState({ windows: { [key]: !state.windows[key] } });
    } else if (act === "accent-light") {
      await patchState({ windows: { accentLight: el.dataset.color } });
    } else if (act === "accent-dark") {
      await patchState({ windows: { accentDark: el.dataset.color } });
    } else if (act === "toggle-app") {
      const idx = Number(el.dataset.idx);
      const triggers = state.windows.appTriggers.map((a, i) => (i === idx ? { ...a, enabled: !a.enabled } : a));
      await patchState({ windows: { appTriggers: triggers } });
    } else if (act === "toggle-ntp") {
      const next = !state.newTabEnabled;
      if (next && chrome.permissions) {
        chrome.permissions.request({ permissions: ["tabs"] }, async (granted) => {
          if (granted) {
            await patchState({ newTabEnabled: true });
            CAS.showToast("Themed New Tab enabled", "success");
          } else {
            CAS.showToast("Tabs permission required for New Tab", "amber");
          }
        });
      } else {
        await patchState({ newTabEnabled: false });
        CAS.showToast("Themed New Tab disabled", "accent");
      }
    } else if (act === "goto-diag") {
      CAS.sendMessage({ action: "OPEN_PAGE", path: "diagnostics/diagnostics.html" });
    } else if (act === "goto-newtab") {
      CAS.sendMessage({ action: "OPEN_PAGE", path: "newtab/newtab.html" });
    } else if (act === "goto-wizard") {
      CAS.sendMessage({ action: "OPEN_PAGE", path: "wizard/wizard.html" });
    } else if (act === "auto-install-bridge") {
      CAS.sendMessage({ action: "OPEN_PAGE", path: "wizard/wizard.html?autoInstall=true" });
    } else if (act === "open-sidepanel") {
      if (chrome.sidePanel && currentWindowId !== null) {
        chrome.sidePanel
          .open({ windowId: currentWindowId })
          .then(() => window.close())
          .catch((err) => CAS.showToast(err.message || "Could not open Side Panel", "rose"));
      } else {
        await CAS.sendMessage({ action: "OPEN_SIDE_PANEL" });
        window.close();
      }
    } else if (act === "open-chrome-settings") {
      CAS.sendMessage({ action: "OPEN_SETTINGS" });
    } else if (act === "open-shortcuts") {
      CAS.sendMessage({ action: "OPEN_SHORTCUTS" });
    }
  });

  root.addEventListener("input", async (e) => {
    const el = e.target;
    const act = el.dataset.action;
    if (act === "bright-light") {
      state.windows.brightnessLight = Number(el.value);
      render();
      patchState({ windows: { brightnessLight: Number(el.value) } });
      if (state.theme === "light") CAS.sendMessage({ action: "SET_BRIGHTNESS", brightness: Number(el.value) });
    } else if (act === "bright-dark") {
      state.windows.brightnessDark = Number(el.value);
      render();
      patchState({ windows: { brightnessDark: Number(el.value) } });
      if (state.theme === "dark") CAS.sendMessage({ action: "SET_BRIGHTNESS", brightness: Number(el.value) });
    } else if (act === "wp-light") {
      patchState({ windows: { wallpaperLightPath: el.value.trim() } });
    } else if (act === "wp-dark") {
      patchState({ windows: { wallpaperDarkPath: el.value.trim() } });
    } else if (act === "custom-light") {
      patchState({ schedule: { customLight: el.value } });
    } else if (act === "custom-dark") {
      patchState({ schedule: { customDark: el.value } });
    } else if (act === "toggle-titlebar") {
      patchState({ windows: { titleBarAccent: el.checked } });
    }
  });

  // Live sync when state changes from Side Panel, Omnibox, Shortcut, or Diagnostics
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.casStateV2 && changes.casStateV2.newValue) {
      state = CAS.mergeState(changes.casStateV2.newValue);
      CAS.syncThemeTokens(state);
      render();
    }
  });

  // Initial load
  (async function init() {
    const res = await CAS.sendMessage({ action: "GET_STATE", refreshNative: true });
    if (res && res.state) {
      state = CAS.mergeState(res.state);
    }
    CAS.syncThemeTokens(state);
    render();
    requestAnimationFrame(() => document.body.classList.remove("no-transitions"));
  })();
})();
