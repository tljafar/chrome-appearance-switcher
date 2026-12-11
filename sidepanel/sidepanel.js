// Chrome Appearance Controller v2.0 — Docked Side Panel Controller
(function () {
  const ICONS = window.CAS_ICONS;
  const CAS = window.CAS;
  const UI = window.CAS_UI;

  let state = CAS.mergeState(null);
  const root = document.getElementById("sidepanel-root");

  function render() {
    const isDark = state.theme === "dark";
    const activeBright = isDark ? state.windows.brightnessDark : state.windows.brightnessLight;

    root.innerHTML = `
      <div class="flex items-center justify-between" style="padding-bottom:10px;border-bottom:1px solid var(--border-1);">
        <div class="flex items-center gap-2">
          <div class="brand-icon" style="width:28px;height:28px;border-radius:8px;">${isDark ? ICONS.moon : ICONS.sun}</div>
          <div>
            <div style="font-size:13.5px;font-weight:700;">Appearance Panel</div>
            <div style="font-size:10px;color:var(--text-4);">v${state.bridge.extVersion}</div>
          </div>
        </div>
        <span class="pill pill-emerald" style="font-size:10px;padding:2px 7px;">Docked</span>
      </div>

      ${UI.renderSegmentedThemeControl("Light", "Dark")}

      <div>
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--text-3);margin-bottom:6px;">Workspace Profiles</div>
        <div class="flex gap-1" style="flex-wrap:wrap;">
          ${CAS.PROFILES.map(
            (p) => `
            <button class="btn ${state.activeProfile === p.id ? "btn-primary" : "btn-secondary"}" style="font-size:11px;padding:5px 9px;" data-action="apply-profile" data-profile="${p.id}">
              ${p.short}
            </button>`
          ).join("")}
        </div>
      </div>

      <div class="card" style="padding:11px 12px;">
        <div class="flex items-center justify-between" style="margin-bottom:8px;">
          <span style="font-size:12px;font-weight:600;">Windows Night Light</span>
          <button class="switch" role="switch" aria-checked="${state.windows.nightLightSync}" data-action="toggle-nightlight"></button>
        </div>
        <div style="font-size:11px;color:var(--text-3);display:flex;justify-content:space-between;margin-bottom:4px;">
          <span>Active Brightness</span>
          <span class="mono">${activeBright}%</span>
        </div>
        <input type="range" min="15" max="100" value="${activeBright}" data-action="active-bright" />
      </div>

      <div style="flex:1;">
        <div class="flex items-center justify-between" style="margin-bottom:6px;">
          <span style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--text-3);">Live Switch Feed</span>
          <span style="font-size:10.5px;color:var(--text-4);">${state.bridge.connected ? `${state.bridge.latencyMs || 14}ms IPC` : "Offline"}</span>
        </div>
        <div class="col gap-1">
          ${
            state.history.length
              ? state.history.slice(0, 6).map((h) => UI.renderHistoryRow(h, true)).join("")
              : `<div style="font-size:11.5px;color:var(--text-4);padding:10px;border-radius:8px;background:var(--surface-0);border:1px solid var(--border-1);">No theme switches recorded yet.</div>`
          }
        </div>
      </div>

      <div class="flex items-center justify-between gap-2" style="padding-top:10px;border-top:1px solid var(--border-1);">
        <button class="btn btn-secondary" style="flex:1;font-size:11.5px;padding:6px 8px;" data-action="goto-diag">${ICONS.activity} Diagnostics</button>
        <button class="btn btn-accent-soft" style="flex:1;font-size:11.5px;padding:6px 8px;" data-action="goto-wizard">Setup Wizard</button>
      </div>
    `;
  }

  root.addEventListener("click", async (e) => {
    const el = e.target.closest("[data-action]");
    if (!el) return;
    const act = el.dataset.action;

    if (act === "set-light" || act === "set-dark") {
      const mode = act === "set-dark" ? "dark" : "light";
      const res = await CAS.sendMessage({ action: "SET_THEME", mode, trigger: "Side Panel" });
      if (res && res.state) {
        state = CAS.mergeState(res.state);
        CAS.syncThemeTokens(state);
        render();
        CAS.showToast(`Switched to ${mode === "dark" ? "Dark" : "Light"} Mode`, mode === "dark" ? "accent" : "amber");
      }
    } else if (act === "apply-profile") {
      const res = await CAS.sendMessage({ action: "APPLY_PROFILE", profileId: el.dataset.profile, trigger: "Side Panel" });
      if (res && res.state) {
        state = CAS.mergeState(res.state);
        CAS.syncThemeTokens(state);
        render();
        CAS.showToast(`Applied ${CAS.PROFILE_NAMES[el.dataset.profile]}`, "accent");
      }
    } else if (act === "toggle-nightlight") {
      const res = await CAS.sendMessage({
        action: "UPDATE_STATE",
        patch: { windows: { nightLightSync: !state.windows.nightLightSync } }
      });
      if (res && res.state) {
        state = CAS.mergeState(res.state);
        render();
      }
    } else if (act === "goto-diag") {
      CAS.sendMessage({ action: "OPEN_PAGE", path: "diagnostics/diagnostics.html" });
    } else if (act === "goto-wizard") {
      CAS.sendMessage({ action: "OPEN_PAGE", path: "wizard/wizard.html" });
    }
  });

  root.addEventListener("input", async (e) => {
    const el = e.target;
    if (el.dataset.action === "active-bright") {
      const val = Number(el.value);
      const key = state.theme === "dark" ? "brightnessDark" : "brightnessLight";
      state.windows[key] = val;
      render();
      await CAS.sendMessage({ action: "SET_BRIGHTNESS", brightness: val });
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
    render();
    requestAnimationFrame(() => document.body.classList.remove("no-transitions"));
  })();
})();
