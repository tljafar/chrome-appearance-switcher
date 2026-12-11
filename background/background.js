// Chrome Appearance Controller v2.0 — Background Service Worker
// Persistent Native Port (connectNative), Omnibox, Context Menus, Side Panel, Solar/Custom Alarms

const NATIVE_HOST = "com.appearance.switcher";
const SCHEDULE_ALARM = "cas_schedule_tick";

const DEFAULT_STATE = {
  theme: "light",
  activeProfile: "daylight",
  schedule: {
    mode: "off",
    sunrise: "06:12",
    sunset: "18:08",
    customLight: "07:00",
    customDark: "18:30",
    pausedUntilTomorrow: false,
    pausedDate: null,
    batteryDarkTrigger: true
  },
  windows: {
    syncTaskbar: true,
    accentLight: "#2563EB",
    accentDark: "#6366F1",
    titleBarAccent: true,
    pairedWallpaper: true,
    wallpaperLightPath: "",
    wallpaperDarkPath: "",
    nightLightSync: false,
    brightnessSync: true,
    brightnessLight: 80,
    brightnessDark: 45,
    appTriggers: [
      { name: "VS Code", mode: "dark", enabled: true },
      { name: "Figma", mode: "dark", enabled: true },
      { name: "PowerPoint", mode: "light", enabled: false }
    ]
  },
  bridge: {
    connected: false,
    portMode: "persistent",
    latencyMs: 0,
    hostVersion: "2.0.0",
    extVersion: "2.0.0",
    appsUseLightTheme: 1,
    systemUsesLightTheme: 1,
    lastError: null
  },
  browsers: [
    { id: "chrome", name: "Google Chrome", key: "HKCU\\Software\\Google\\Chrome\\NativeMessagingHosts", registered: true },
    { id: "edge", name: "Microsoft Edge", key: "HKCU\\Software\\Microsoft\\Edge\\NativeMessagingHosts", registered: false },
    { id: "brave", name: "Brave Browser", key: "HKCU\\Software\\BraveSoftware\\Brave-Browser\\NativeMessagingHosts", registered: false },
    { id: "arc", name: "Arc for Windows", key: "HKCU\\Software\\Arc\\NativeMessagingHosts", registered: false }
  ],
  newTabEnabled: false,
  wizardChecks: { deviceMode: false, nativeHost: false },
  history: []
};

let state = structuredClone(DEFAULT_STATE);
let stateLoaded = false;
let lastOnBattery = null;

// Persistent Native Port state
let nativePort = null;
let reqCounter = 0;
const pendingRequests = new Map();

// Offline NOAA Solar Sunrise/Sunset approximation using local timezone (zero network/permissions)
function computeLocalSolarTimes(date = new Date()) {
  const start = new Date(date.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((date - start) / 86400000);
  const tzOffsetHrs = -date.getTimezoneOffset() / 60;
  // Approximate mid-latitude solar declination
  const latRad = (23.0 * Math.PI) / 180;
  const decl = 0.409 * Math.sin(((2 * Math.PI) / 365) * (dayOfYear - 81));
  const cosH = Math.max(-0.99, Math.min(0.99, -Math.tan(latRad) * Math.tan(decl)));
  const halfDayHrs = (Math.acos(cosH) * 180) / Math.PI / 15;
  const solarNoon = 12.0; // Local civil noon approximation
  const fmt = (h) => {
    const totalMin = Math.round(((h + 24) % 24) * 60);
    return `${String(Math.floor(totalMin / 60)).padStart(2, "0")}:${String(totalMin % 60).padStart(2, "0")}`;
  };
  return {
    sunrise: fmt(solarNoon - halfDayHrs),
    sunset: fmt(solarNoon + halfDayHrs),
    tzLabel: `UTC${tzOffsetHrs >= 0 ? "+" : ""}${tzOffsetHrs}`
  };
}

// Dynamic Sun / Moon Toolbar Icon via OffscreenCanvas
function updateDynamicIcon(mode) {
  try {
    if (typeof OffscreenCanvas === "undefined") return;
    const isDark = mode === "dark";
    const accent = isDark ? state.windows.accentDark || "#6366F1" : state.windows.accentLight || "#2563EB";
    const imageData = {};

    for (const size of [16, 32]) {
      const canvas = new OffscreenCanvas(size, size);
      const ctx = canvas.getContext("2d");
      const r = size * 0.24;

      // Rounded gradient pill background
      const grad = ctx.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0, accent);
      grad.addColorStop(1, isDark ? "#312e81" : "#f59e0b");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(r, 0);
      ctx.arcTo(size, 0, size, size, r);
      ctx.arcTo(size, size, 0, size, r);
      ctx.arcTo(0, size, 0, 0, r);
      ctx.arcTo(0, 0, size, 0, r);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#ffffff";
      ctx.fillStyle = "#ffffff";
      ctx.lineWidth = Math.max(1.2, size * 0.09);
      ctx.lineCap = "round";

      const cx = size / 2;
      const cy = size / 2;
      if (isDark) {
        // Crisp crescent moon
        ctx.beginPath();
        ctx.arc(cx, cy, size * 0.27, 0.35 * Math.PI, 1.85 * Math.PI, false);
        ctx.arc(cx + size * 0.12, cy - size * 0.08, size * 0.21, 1.75 * Math.PI, 0.45 * Math.PI, true);
        ctx.closePath();
        ctx.fill();
      } else {
        // Crisp sun + rays
        ctx.beginPath();
        ctx.arc(cx, cy, size * 0.16, 0, Math.PI * 2);
        ctx.fill();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * size * 0.25, cy + Math.sin(a) * size * 0.25);
          ctx.lineTo(cx + Math.cos(a) * size * 0.35, cy + Math.sin(a) * size * 0.35);
          ctx.stroke();
        }
      }
      imageData[size] = ctx.getImageData(0, 0, size, size);
    }

    chrome.action.setIcon({ imageData });
  } catch (e) {
    // Fallback to static icons if OffscreenCanvas unavailable
  }
}

function nowTimeStr() {
  return new Date().toTimeString().slice(0, 8);
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

async function loadState() {
  if (stateLoaded) return state;
  const stored = await chrome.storage.local.get(["casStateV2", "mode", "syncSystemTheme", "enableNewTab"]);
  const manifest = chrome.runtime.getManifest();
  const saved = stored.casStateV2 || {};

  state = {
    ...DEFAULT_STATE,
    ...saved,
    schedule: { ...DEFAULT_STATE.schedule, ...(saved.schedule || {}) },
    windows: { ...DEFAULT_STATE.windows, ...(saved.windows || {}) },
    bridge: {
      ...DEFAULT_STATE.bridge,
      ...(saved.bridge || {}),
      extVersion: manifest.version || "2.0.0"
    },
    wizardChecks: { ...DEFAULT_STATE.wizardChecks, ...(saved.wizardChecks || {}) },
    browsers: Array.isArray(saved.browsers) && saved.browsers.length ? saved.browsers : structuredClone(DEFAULT_STATE.browsers),
    history: Array.isArray(saved.history) ? saved.history : []
  };

  // Migrate v1 keys if first v2 boot
  if (!stored.casStateV2) {
    if (stored.mode) state.theme = stored.mode;
    if (stored.syncSystemTheme !== undefined) state.windows.syncTaskbar = stored.syncSystemTheme;
    if (stored.enableNewTab !== undefined) state.newTabEnabled = stored.enableNewTab;
  }

  // Refresh offline solar sunrise/sunset times for today
  const solar = computeLocalSolarTimes();
  state.schedule.sunrise = solar.sunrise;
  state.schedule.sunset = solar.sunset;

  stateLoaded = true;
  updateBadge(state.theme);
  return state;
}

async function saveState() {
  await chrome.storage.local.set({
    casStateV2: state,
    mode: state.theme,
    enableNewTab: state.newTabEnabled
  });
}

function updateBadge(mode) {
  const isDark = mode === "dark";
  chrome.action.setBadgeText({ text: "" });
  chrome.action.setTitle({
    title: `Chrome Appearance v${state.bridge.extVersion}: ${isDark ? "Dark Mode" : "Light Mode"}`
  });
  updateDynamicIcon(mode);
}

// =====================================================================
// NATIVE IPC BRIDGE (Persistent connectNative + Legacy fallback)
// =====================================================================
function ensurePersistentPort() {
  if (nativePort) return nativePort;
  try {
    nativePort = chrome.runtime.connectNative(NATIVE_HOST);
    nativePort.onMessage.addListener((msg) => {
      if (!msg) return;
      let matchId = msg.reqId && pendingRequests.has(msg.reqId) ? msg.reqId : null;
      // Compatibility fallback for v1.x native host that does not echo reqId
      if (!matchId && pendingRequests.size > 0) {
        matchId = pendingRequests.keys().next().value;
      }
      if (matchId && pendingRequests.has(matchId)) {
        const entry = pendingRequests.get(matchId);
        clearTimeout(entry.timer);
        pendingRequests.delete(matchId);
        entry.resolve({
          ok: msg.status !== "error",
          response: msg,
          latencyMs: Math.max(1, Math.round(performance.now() - entry.start)),
          error: msg.status === "error" ? msg.message : null
        });
      }
    });
    nativePort.onDisconnect.addListener(() => {
      const errMsg = chrome.runtime.lastError?.message || "Native port disconnected";
      nativePort = null;
      for (const [id, entry] of pendingRequests.entries()) {
        clearTimeout(entry.timer);
        entry.resolve({
          ok: false,
          error: errMsg,
          latencyMs: Math.max(1, Math.round(performance.now() - entry.start))
        });
      }
      pendingRequests.clear();
    });
    return nativePort;
  } catch (err) {
    nativePort = null;
    return null;
  }
}

function sendLegacyNativeRequest(payload, start) {
  return new Promise((resolve) => {
    chrome.runtime.sendNativeMessage(NATIVE_HOST, payload, (response) => {
      const latencyMs = Math.max(1, Math.round(performance.now() - start));
      if (chrome.runtime.lastError || !response) {
        resolve({ ok: false, error: chrome.runtime.lastError?.message || "No response", latencyMs });
      } else {
        resolve({ ok: response.status !== "error", response, latencyMs, error: response.message || null });
      }
    });
  });
}

function disconnectPersistentPort() {
  if (nativePort) {
    try {
      nativePort.disconnect();
    } catch (e) {}
    nativePort = null;
  }
}

async function sendNativeRequest(payload) {
  const start = performance.now();

  if (state.bridge.portMode === "legacy") {
    return sendLegacyNativeRequest(payload, start);
  }

  // Persistent Port IPC with automatic fallback to sendNativeMessage on timeout/disconnect
  const port = ensurePersistentPort();
  if (!port) {
    return sendLegacyNativeRequest(payload, start);
  }

  const persistentRes = await new Promise((resolve) => {
    const reqId = `req_${++reqCounter}_${Date.now()}`;
    const timer = setTimeout(() => {
      pendingRequests.delete(reqId);
      disconnectPersistentPort();
      resolve({ ok: false, error: "Native host request timed out", timedOut: true, latencyMs: Math.round(performance.now() - start) });
    }, 8000);

    pendingRequests.set(reqId, { resolve, timer, start });
    try {
      port.postMessage({ ...payload, reqId });
    } catch (err) {
      clearTimeout(timer);
      pendingRequests.delete(reqId);
      disconnectPersistentPort();
      resolve({ ok: false, error: err.message, latencyMs: Math.round(performance.now() - start) });
    }
  });

  if (persistentRes.ok) return persistentRes;
  // Retry once via legacy sendNativeMessage in case persistent port was stale
  return sendLegacyNativeRequest(payload, performance.now());
}

async function queryNativeStatus() {
  await loadState();
  const res = await sendNativeRequest({ action: "get_status" });
  if (res.ok && res.response) {
    state.bridge.connected = true;
    state.bridge.latencyMs = res.latencyMs;
    state.bridge.lastError = null;
    if (res.response.version) state.bridge.hostVersion = res.response.version;
    if (res.response.mode) state.theme = res.response.mode;
    if (res.response.appsUseLightTheme !== undefined) state.bridge.appsUseLightTheme = res.response.appsUseLightTheme;
    if (res.response.systemUsesLightTheme !== undefined) state.bridge.systemUsesLightTheme = res.response.systemUsesLightTheme;
    updateBadge(state.theme);
  } else {
    state.bridge.connected = false;
    state.bridge.lastError = res.error || "Native host unavailable";
  }
  await saveState();
  return { ...res, state };
}

async function pingNativeBridge() {
  await loadState();
  const res = await sendNativeRequest({ action: "ping" });
  if (res.ok && res.response) {
    state.bridge.connected = true;
    state.bridge.latencyMs = res.latencyMs;
    state.bridge.lastError = null;
    if (res.response.version) state.bridge.hostVersion = res.response.version;
  } else {
    state.bridge.connected = false;
    state.bridge.lastError = res.error || "Ping failed";
  }
  await saveState();
  return { ...res, state };
}

async function applyTheme(targetMode, trigger = "Popup", markCustom = true) {
  await loadState();
  const prevLabel = state.theme === "dark" ? "Dark" : "Light";
  const accentColor = targetMode === "dark" ? state.windows.accentDark : state.windows.accentLight;
  const targetBrightness = state.windows.brightnessSync
    ? targetMode === "dark"
      ? state.windows.brightnessDark
      : state.windows.brightnessLight
    : null;
  const wallpaperPath = state.windows.pairedWallpaper
    ? targetMode === "dark"
      ? state.windows.wallpaperDarkPath
      : state.windows.wallpaperLightPath
    : "";

  const res = await sendNativeRequest({
    action: "set_theme",
    mode: targetMode,
    syncSystem: state.windows.syncTaskbar,
    accentColor,
    titleBarAccent: state.windows.titleBarAccent,
    brightness: targetBrightness,
    wallpaperPath: wallpaperPath || undefined
  });

  const resolvedMode = res.ok && res.response?.mode ? res.response.mode : targetMode;
  const nextLabel = resolvedMode === "dark" ? "Dark" : "Light";

  state.theme = resolvedMode;
  if (markCustom) state.activeProfile = "custom";

  if (res.ok && res.response) {
    state.bridge.connected = true;
    state.bridge.latencyMs = res.latencyMs;
    state.bridge.lastError = null;
    if (res.response.version) state.bridge.hostVersion = res.response.version;
    if (res.response.appsUseLightTheme !== undefined) state.bridge.appsUseLightTheme = res.response.appsUseLightTheme;
    if (res.response.systemUsesLightTheme !== undefined) state.bridge.systemUsesLightTheme = res.response.systemUsesLightTheme;
  } else {
    state.bridge.connected = false;
    state.bridge.lastError = res.error || "Native host disconnected";
  }

  state.history.unshift({
    time: nowTimeStr(),
    from: prevLabel,
    to: nextLabel,
    trigger,
    latencyMs: res.latencyMs || 0
  });
  if (state.history.length > 12) state.history.pop();

  updateBadge(state.theme);
  await saveState();
  return { ok: res.ok, error: res.error, latencyMs: res.latencyMs, state };
}

async function applyProfile(profileId, trigger = "Profile") {
  await loadState();
  state.activeProfile = profileId;
  if (profileId === "daylight") {
    state.windows.accentLight = "#2563EB";
    state.windows.brightnessLight = 80;
    state.windows.nightLightSync = false;
    state.newTabEnabled = true;
    state.schedule.pausedUntilTomorrow = false;
    return applyTheme("light", trigger, false);
  } else if (profileId === "nightowl") {
    state.windows.accentDark = "#6366F1";
    state.windows.brightnessDark = 45;
    state.windows.nightLightSync = true;
    return applyTheme("dark", trigger, false);
  } else if (profileId === "presentation") {
    state.windows.accentLight = "#0F766E";
    state.windows.brightnessLight = 95;
    state.schedule.pausedUntilTomorrow = true;
    state.schedule.pausedDate = todayStr();
    return applyTheme("light", trigger, false);
  }
  await saveState();
  return { ok: true, state };
}

// =====================================================================
// SCHEDULE ENGINE (Solar Sunrise/Sunset & Custom Window via chrome.alarms)
// =====================================================================
function timeToMinutes(hhmm) {
  const [h, m] = (hhmm || "00:00").split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

async function evaluateSchedule() {
  await loadState();
  const sched = state.schedule;
  if (sched.mode === "off") return;

  if (sched.pausedUntilTomorrow) {
    if (sched.pausedDate && sched.pausedDate !== todayStr()) {
      sched.pausedUntilTomorrow = false;
      sched.pausedDate = null;
      await saveState();
    } else {
      return;
    }
  }

  const now = new Date();
  const curMin = now.getHours() * 60 + now.getMinutes();
  const lightStart = timeToMinutes(sched.mode === "solar" ? sched.sunrise : sched.customLight);
  const darkStart = timeToMinutes(sched.mode === "solar" ? sched.sunset : sched.customDark);

  const desiredMode = curMin >= lightStart && curMin < darkStart ? "light" : "dark";
  if (desiredMode !== state.theme) {
    const label = sched.mode === "solar" ? "Solar Auto" : "Custom Schedule";
    await applyTheme(desiredMode, label, false);
  }
}

async function evaluatePowerTrigger() {
  await loadState();
  if (!state.schedule.batteryDarkTrigger || !state.bridge.connected) return;
  const res = await sendNativeRequest({ action: "get_power_status" });
  if (res.ok && res.response) {
    const onBattery = !!res.response.onBattery;
    if (lastOnBattery === false && onBattery && state.theme !== "dark") {
      await applyTheme("dark", "Power Event (Battery)", false);
    }
    lastOnBattery = onBattery;
  }
}

function setupAlarms() {
  chrome.alarms.create(SCHEDULE_ALARM, { periodInMinutes: 1 });
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === SCHEDULE_ALARM) {
    evaluateSchedule();
    evaluatePowerTrigger();
  }
});

// =====================================================================
// CONTEXT MENUS & OMNIBOX ("theme <cmd>")
// =====================================================================
function setupContextMenus() {
  if (!chrome.contextMenus) return;
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "cas-toggle",
      title: "Switch Chrome Appearance (Alt+Shift+D)",
      contexts: ["all"]
    });
    chrome.contextMenus.create({
      id: "cas-nightowl",
      title: "Apply Night Owl Profile",
      contexts: ["all"]
    });
    chrome.contextMenus.create({
      id: "cas-sep",
      type: "separator",
      contexts: ["all"]
    });
    chrome.contextMenus.create({
      id: "cas-sidepanel",
      title: "Open Appearance Side Panel",
      contexts: ["all"]
    });
    chrome.contextMenus.create({
      id: "cas-diag",
      title: "Open System Diagnostics",
      contexts: ["all"]
    });
  });
}

if (chrome.contextMenus) {
  chrome.contextMenus.onClicked.addListener((info, tab) => {
    // Must be called synchronously inside the user gesture before any await
    if (info.menuItemId === "cas-sidepanel") {
      if (chrome.sidePanel && tab && tab.windowId) {
        chrome.sidePanel.open({ windowId: tab.windowId }).catch(() => {});
      }
      return;
    }

    (async () => {
      await loadState();
      if (info.menuItemId === "cas-toggle") {
        await applyTheme(state.theme === "dark" ? "light" : "dark", "Context Menu");
      } else if (info.menuItemId === "cas-nightowl") {
        await applyProfile("nightowl", "Context Menu");
      } else if (info.menuItemId === "cas-diag") {
        chrome.tabs.create({ url: chrome.runtime.getURL("diagnostics/diagnostics.html") });
      }
    })();
  });
}

const OMNIBOX_SUGGESTIONS = [
  { content: "dark", description: "Switch Chrome &amp; Windows to Dark Mode" },
  { content: "light", description: "Switch Chrome &amp; Windows to Light Mode" },
  { content: "auto", description: "Enable Sunrise / Sunset solar schedule" },
  { content: "focus", description: "Apply Daylight / Focus profile" },
  { content: "night", description: "Apply Night Owl / Late Coding profile" },
  { content: "present", description: "Apply Presentation / Screen Share profile" },
  { content: "diag", description: "Open System Diagnostics dashboard" }
];

if (chrome.omnibox) {
  chrome.omnibox.setDefaultSuggestion({
    description: "Chrome Appearance v2.0 — type dark, light, auto, focus, night, present, or diag"
  });

  chrome.omnibox.onInputChanged.addListener((text, suggest) => {
    const q = (text || "").trim().toLowerCase();
    const matches = OMNIBOX_SUGGESTIONS.filter(
      (s) => s.content.includes(q) || s.description.toLowerCase().includes(q)
    );
    suggest(matches);
  });

  chrome.omnibox.onInputEntered.addListener(async (text) => {
    await loadState();
    const cmd = (text || "").trim().toLowerCase().replace(/^theme\s+/, "");
    if (cmd === "dark") await applyTheme("dark", "Omnibox");
    else if (cmd === "light") await applyTheme("light", "Omnibox");
    else if (cmd === "auto") {
      state.schedule.mode = "solar";
      state.schedule.pausedUntilTomorrow = false;
      await saveState();
      await evaluateSchedule();
    } else if (cmd === "focus" || cmd === "daylight") await applyProfile("daylight", "Omnibox");
    else if (cmd === "night" || cmd === "nightowl") await applyProfile("nightowl", "Omnibox");
    else if (cmd === "present" || cmd === "presentation") await applyProfile("presentation", "Omnibox");
    else if (cmd === "diag" || cmd === "diagnostics") {
      chrome.tabs.create({ url: chrome.runtime.getURL("diagnostics/diagnostics.html") });
    } else {
      await applyTheme(state.theme === "dark" ? "light" : "dark", "Omnibox");
    }
  });
}

// =====================================================================
// LIFECYCLE & RUNTIME MESSAGE ROUTER
// =====================================================================
chrome.runtime.onInstalled.addListener(async (details) => {
  await loadState();
  setupContextMenus();
  setupAlarms();
  const status = await queryNativeStatus();

  if (details && details.reason === "install") {
    const query = status && status.ok ? "" : "?autoInstall=true";
    chrome.tabs.create({ url: chrome.runtime.getURL(`wizard/wizard.html${query}`) });
  }
});

chrome.runtime.onStartup.addListener(async () => {
  await loadState();
  setupContextMenus();
  setupAlarms();
  queryNativeStatus();
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command === "toggle-theme") {
    await loadState();
    await applyTheme(state.theme === "dark" ? "light" : "dark", "Shortcut");
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    await loadState();

    switch (message.action) {
      case "GET_STATE": {
        sendResponse({ ok: true, state });
        // Background refresh if requested
        if (message.refreshNative) {
          queryNativeStatus();
        }
        break;
      }

      case "SET_THEME": {
        const res = await applyTheme(message.mode, message.trigger || "Popup", message.markCustom !== false);
        sendResponse(res);
        break;
      }

      case "APPLY_PROFILE": {
        const res = await applyProfile(message.profileId, message.trigger || "Profile");
        sendResponse(res);
        break;
      }

      case "UPDATE_STATE": {
        const patch = message.patch || {};
        if (patch.schedule) state.schedule = { ...state.schedule, ...patch.schedule };
        if (patch.windows) state.windows = { ...state.windows, ...patch.windows };
        if (patch.bridge) {
          const prevPortMode = state.bridge.portMode;
          state.bridge = { ...state.bridge, ...patch.bridge };
          if (prevPortMode !== state.bridge.portMode) {
            disconnectPersistentPort();
          }
        }
        if (patch.wizardChecks) state.wizardChecks = { ...state.wizardChecks, ...patch.wizardChecks };
        if (patch.newTabEnabled !== undefined) state.newTabEnabled = !!patch.newTabEnabled;
        if (patch.theme) state.theme = patch.theme;
        if (patch.activeProfile) state.activeProfile = patch.activeProfile;
        if (state.schedule.pausedUntilTomorrow && !state.schedule.pausedDate) {
          state.schedule.pausedDate = todayStr();
        }
        await saveState();
        if (patch.schedule) evaluateSchedule();
        sendResponse({ ok: true, state });
        break;
      }

      case "SET_BRIGHTNESS": {
        const val = Number(message.brightness);
        if (state.theme === "dark") state.windows.brightnessDark = val;
        else state.windows.brightnessLight = val;
        await saveState();
        const res = await sendNativeRequest({ action: "set_brightness", brightness: val });
        sendResponse({ ok: res.ok, applied: res.response?.applied, state });
        break;
      }

      case "PING_BRIDGE": {
        const res = await pingNativeBridge();
        sendResponse(res);
        break;
      }

      case "QUERY_NATIVE_STATUS": {
        const res = await queryNativeStatus();
        sendResponse(res);
        break;
      }

      case "CHECK_BROWSERS": {
        const res = await sendNativeRequest({ action: "check_browsers" });
        if (res.ok && res.response?.browsers) {
          state.browsers = state.browsers.map((b) => ({
            ...b,
            registered: !!res.response.browsers[b.id]
          }));
          await saveState();
        }
        sendResponse({ ok: res.ok, browsers: state.browsers, error: res.error });
        break;
      }

      case "REGISTER_BROWSER": {
        const res = await sendNativeRequest({
          action: "register_browser",
          browserId: message.browserId,
          register: !!message.register
        });
        if (res.ok && res.response) {
          state.browsers = state.browsers.map((b) =>
            b.id === message.browserId ? { ...b, registered: !!res.response.registered } : b
          );
          await saveState();
        }
        sendResponse({ ok: res.ok, browsers: state.browsers, error: res.error });
        break;
      }

      case "IMPORT_CONFIG": {
        const parsed = message.config || {};
        if (parsed.theme) state.theme = parsed.theme;
        if (parsed.windows) state.windows = { ...state.windows, ...parsed.windows };
        if (parsed.schedule) state.schedule = { ...state.schedule, ...parsed.schedule };
        if (parsed.newTabEnabled !== undefined) state.newTabEnabled = !!parsed.newTabEnabled;
        await saveState();
        await applyTheme(state.theme, "Config Import", false);
        sendResponse({ ok: true, state });
        break;
      }

      case "OPEN_SETTINGS": {
        chrome.tabs.create({ url: "chrome://settings/appearance" });
        sendResponse({ ok: true });
        break;
      }

      case "OPEN_SHORTCUTS": {
        chrome.tabs.create({ url: "chrome://extensions/shortcuts" });
        sendResponse({ ok: true });
        break;
      }

      case "OPEN_PAGE": {
        chrome.tabs.create({ url: chrome.runtime.getURL(message.path) });
        sendResponse({ ok: true });
        break;
      }

      case "OPEN_SIDE_PANEL": {
        try {
          const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
          if (chrome.sidePanel && tab && tab.windowId) {
            await chrome.sidePanel.open({ windowId: tab.windowId });
            sendResponse({ ok: true });
          } else {
            sendResponse({ ok: false, error: "Side Panel API unavailable" });
          }
        } catch (err) {
          sendResponse({ ok: false, error: err.message });
        }
        break;
      }

      case "EXECUTE_SEARCH": {
        if (chrome.search && chrome.search.query) {
          chrome.search.query({ text: message.query, disposition: "CURRENT_TAB" });
          sendResponse({ ok: true });
        } else {
          sendResponse({ ok: false });
        }
        break;
      }

      default:
        sendResponse({ ok: false, error: `Unknown action: ${message.action}` });
    }
  })();
  return true;
});

// Conditional Themed New Tab Page interceptor
chrome.tabs.onCreated.addListener(async (tab) => {
  try {
    const data = await chrome.storage.local.get(["enableNewTab"]);
    if (!data.enableNewTab) return;
    const targetUrl = tab.pendingUrl || tab.url;
    if (targetUrl === "chrome://newtab/" || targetUrl === "chrome://newtab") {
      chrome.tabs.update(tab.id, { url: chrome.runtime.getURL("newtab/newtab.html") });
    }
  } catch (e) {}
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo) => {
  try {
    const data = await chrome.storage.local.get(["enableNewTab"]);
    if (!data.enableNewTab) return;
    if (changeInfo.url === "chrome://newtab/" || changeInfo.url === "chrome://newtab") {
      chrome.tabs.update(tabId, { url: chrome.runtime.getURL("newtab/newtab.html") });
    }
  } catch (e) {}
});
