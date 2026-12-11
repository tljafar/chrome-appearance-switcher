// Chrome Appearance Controller v2.0 — Upgraded Themed New Tab Page
(function () {
  const ICONS = window.CAS_ICONS;
  const CAS = window.CAS;

  let state = CAS.mergeState(null);
  const root = document.getElementById("ntp-root");

  function render() {
    const isDark = state.theme === "dark";
    const now = new Date();
    const hhmm = now.toTimeString().slice(0, 5);
    const dateStr = now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
    const hr = now.getHours();
    const greeting = hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening";
    const profileLabel = CAS.PROFILE_NAMES[state.activeProfile] || "Custom Mode";

    root.innerHTML = `
      <span class="pill pill-accent" style="margin-bottom:14px;">${profileLabel} • ${isDark ? "Dark" : "Light"} Surface</span>
      <div class="ntp-clock" id="ntp-clock">${hhmm}</div>
      <div style="font-size:14px;color:var(--text-3);margin-top:6px;">${greeting} &bull; ${dateStr}</div>

      <form class="ntp-search" id="ntp-search-form">
        ${ICONS.search}
        <input id="ntp-search-input" type="text" placeholder="Search Google or type a URL..." autocomplete="off" />
        <span class="kbd">Enter</span>
      </form>

      <div class="ntp-grid">
        ${CAS.NTP_TILES.map(
          (t) => `
          <a class="ntp-tile" href="${t.url}">
            <div style="width:36px;height:36px;border-radius:10px;background:${t.color};color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:14px;">
              ${t.name[0]}
            </div>
            <span style="font-size:11.5px;font-weight:600;color:var(--text-2);">${t.name}</span>
          </a>`
        ).join("")}
      </div>

      <div class="flex items-center gap-2" style="margin-top:26px;flex-wrap:wrap;justify-content:center;">
        <span class="pill">${isDark ? "Next Light: " + (state.schedule.mode === "custom" ? state.schedule.customLight : state.schedule.sunrise) : "Next Dark: " + (state.schedule.mode === "custom" ? state.schedule.customDark : state.schedule.sunset)}</span>
        <span class="pill">Brightness: ${isDark ? state.windows.brightnessDark : state.windows.brightnessLight}%</span>
        <span class="pill">Night Light: ${state.windows.nightLightSync ? "Synced" : "Off"}</span>
      </div>

      <div class="ntp-fab">
        <button class="btn btn-primary" style="border-radius:999px;padding:7px 12px;font-size:12px;" data-action="quick-toggle">
          ${isDark ? ICONS.sun + " Light" : ICONS.moon + " Dark"}
        </button>
        <button class="btn btn-secondary" style="border-radius:999px;padding:7px 11px;font-size:12px;" data-action="cycle-profile">
          Cycle Profile
        </button>
      </div>
    `;

    const form = document.getElementById("ntp-search-form");
    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const val = document.getElementById("ntp-search-input").value.trim();
        if (!val) return;
        if (/^https?:\/\//i.test(val) || (/^[\w-]+(\.[\w-]+)+/.test(val) && !val.includes(" "))) {
          window.location.href = /^https?:\/\//i.test(val) ? val : `https://${val}`;
        } else {
          CAS.sendMessage({ action: "EXECUTE_SEARCH", query: val });
        }
      });
    }
  }

  root.addEventListener("click", async (e) => {
    const el = e.target.closest("[data-action]");
    if (!el) return;
    const act = el.dataset.action;

    if (act === "quick-toggle") {
      const next = state.theme === "dark" ? "light" : "dark";
      const res = await CAS.sendMessage({ action: "SET_THEME", mode: next, trigger: "New Tab Pill" });
      if (res && res.state) {
        state = CAS.mergeState(res.state);
        CAS.syncThemeTokens(state);
        render();
        CAS.showToast(`Switched to ${next === "dark" ? "Dark" : "Light"} Mode`, next === "dark" ? "accent" : "amber");
      }
    } else if (act === "cycle-profile") {
      const order = ["daylight", "nightowl", "presentation"];
      const next = order[(order.indexOf(state.activeProfile) + 1) % order.length];
      const res = await CAS.sendMessage({ action: "APPLY_PROFILE", profileId: next, trigger: "New Tab Pill" });
      if (res && res.state) {
        state = CAS.mergeState(res.state);
        CAS.syncThemeTokens(state);
        render();
        CAS.showToast(`Applied ${CAS.PROFILE_NAMES[next]}`, "accent");
      }
    }
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.casStateV2 && changes.casStateV2.newValue) {
      state = CAS.mergeState(changes.casStateV2.newValue);
      CAS.syncThemeTokens(state);
      render();
    }
  });

  setInterval(() => {
    const clk = document.getElementById("ntp-clock");
    if (clk) clk.textContent = new Date().toTimeString().slice(0, 5);
  }, 15000);

  (async function init() {
    const res = await CAS.sendMessage({ action: "GET_STATE", refreshNative: true });
    if (res && res.state) state = CAS.mergeState(res.state);
    CAS.syncThemeTokens(state);
    render();
    requestAnimationFrame(() => document.body.classList.remove("no-transitions"));
  })();
})();
