// Shared Reusable UI Components (DRY across Popup, Side Panel, New Tab, Diagnostics, Wizard)
(function () {
  function renderSegmentedThemeControl(lightLabel = "Light", darkLabel = "Dark") {
    const ICONS = window.CAS_ICONS;
    return `
      <div class="seg-control">
        <div class="seg-thumb"></div>
        <button class="seg-btn" data-mode="light" data-action="set-light">${ICONS.sun} ${lightLabel}</button>
        <button class="seg-btn" data-mode="dark" data-action="set-dark">${ICONS.moon} ${darkLabel}</button>
      </div>
    `;
  }

  function renderMiniChromePreview() {
    const ICONS = window.CAS_ICONS;
    return `
      <div class="mini-chrome-preview">
        <div class="mini-tab-strip">
          <div class="mini-tab-active">
            <span class="flex items-center gap-1" style="min-width:0;">
              <span style="width:8px;height:8px;border-radius:999px;background:var(--accent);flex-shrink:0;"></span>
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">New Tab</span>
            </span>
            <span style="color:var(--text-4);">×</span>
          </div>
          <div style="padding:5px 8px;font-size:10.5px;color:var(--text-3);">Google</div>
          <div style="padding:5px 6px;font-size:11px;color:var(--text-3);">+</div>
        </div>
        <div class="mini-toolbar-row">
          <div class="flex items-center gap-1" style="color:var(--text-3);">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" opacity="0.4"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>
          </div>
          <div class="mini-omnibox">${ICONS.lock} <span>chrome://newtab</span></div>
        </div>
      </div>
    `;
  }

  function renderProfileCard(profile, activeProfile) {
    const ICONS = window.CAS_ICONS;
    const isActive = activeProfile === profile.id;
    return `
      <button class="profile-card ${isActive ? "active" : ""}" data-action="apply-profile" data-profile="${profile.id}">
        <div class="flex items-center gap-2" style="align-items:flex-start;">
          <div style="width:30px;height:30px;border-radius:9px;background:var(--surface-2);display:flex;align-items:center;justify-content:center;color:var(--accent);flex-shrink:0;">
            ${ICONS[profile.iconKey] || ICONS.sun}
          </div>
          <div>
            <div style="font-size:13px;font-weight:600;color:var(--text-1);">${profile.title}</div>
            <div style="font-size:11px;color:var(--text-3);margin-top:2px;line-height:1.4;">${profile.desc}</div>
          </div>
        </div>
        ${isActive ? `<span class="pill pill-accent" style="padding:3px 6px;">${ICONS.check}</span>` : ""}
      </button>
    `;
  }

  function renderHistoryRow(h, compact = false) {
    if (compact) {
      return `
        <div class="flex items-center justify-between" style="font-size:11px;padding:6px 8px;border-radius:8px;background:var(--surface-0);border:1px solid var(--border-1);">
          <span><strong>${h.from} → ${h.to}</strong> <span class="muted">· ${h.trigger}</span></span>
          <span class="mono muted">${h.latencyMs}ms</span>
        </div>
      `;
    }
    return `
      <div class="list-row" style="padding:9px 18px;font-size:12px;">
        <div class="flex items-center gap-3">
          <span class="mono muted" style="font-size:11px;">${h.time}</span>
          <strong>${h.from} → ${h.to}</strong>
          <span class="pill pill-accent" style="font-size:10.5px;padding:1px 7px;">${h.trigger}</span>
        </div>
        <span class="mono muted" style="font-size:11px;">${h.latencyMs} ms</span>
      </div>
    `;
  }

  function renderBrandIcon(isDark, size = 38, radius = 11, useBrand = false) {
    const folder = useBrand ? "brand" : isDark ? "dark" : "light";
    const src =
      typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.getURL
        ? chrome.runtime.getURL(`icons/${folder}/icon-128.png`)
        : `../icons/${folder}/icon-128.png`;
    return `<img src="${src}" alt="Chrome Appearance" width="${size}" height="${size}" style="width:${size}px;height:${size}px;border-radius:${radius}px;object-fit:cover;flex-shrink:0;display:block;box-shadow:0 4px 12px -2px var(--accent-border);" />`;
  }

  window.CAS_UI = {
    renderBrandIcon,
    renderSegmentedThemeControl,
    renderMiniChromePreview,
    renderProfileCard,
    renderHistoryRow
  };
})();
