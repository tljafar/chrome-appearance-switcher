// Shared State, Constants, Messaging & Utilities (Chrome Appearance Controller v2.0)
(function () {
  const DEFAULT_STATE = {
    theme: "light",
    activeProfile: "daylight",
    schedule: {
      mode: "off", // 'solar' | 'custom' | 'off'
      sunrise: "06:12",
      sunset: "18:08",
      customLight: "07:00",
      customDark: "18:30",
      pausedUntilTomorrow: false,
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
      portMode: "persistent", // 'persistent' | 'legacy'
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

  const PROFILES = [
    {
      id: "daylight",
      title: "Daylight / Focus",
      short: "Daylight",
      desc: "Light Mode • Blue Accent • 80% Brightness • New Tab On",
      iconKey: "sun"
    },
    {
      id: "nightowl",
      title: "Night Owl / Late Coding",
      short: "Night Owl",
      desc: "Dark Mode • Indigo Accent • 45% Brightness • Night Light On",
      iconKey: "moon"
    },
    {
      id: "presentation",
      title: "Presentation / Screen Share",
      short: "Present",
      desc: "Locks Light Mode • High Contrast • Pauses Scheduled Dark Mode",
      iconKey: "activity"
    }
  ];

  const PROFILE_NAMES = {
    daylight: "Daylight / Focus",
    nightowl: "Night Owl",
    presentation: "Presentation",
    custom: "Custom"
  };

  const LIGHT_SWATCHES = ["#2563EB", "#0F766E", "#D97706", "#E11D48"];
  const DARK_SWATCHES = ["#6366F1", "#8B5CF6", "#06B6D4", "#10B981"];

  const NTP_TILES = [
    { name: "GitHub", url: "https://github.com", color: "#334155" },
    { name: "Chrome Docs", url: "https://developer.chrome.com/docs/extensions", color: "#2563EB" },
    { name: "Localhost", url: "http://localhost:3000", color: "#10b981" },
    { name: "Figma", url: "https://www.figma.com", color: "#8b5cf6" },
    { name: "Gmail", url: "https://mail.google.com", color: "#ef4444" },
    { name: "YouTube", url: "https://www.youtube.com", color: "#dc2626" }
  ];

  function hexToRgba(hex, alpha) {
    const clean = (hex || "#2563EB").replace("#", "");
    const num = parseInt(clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function mergeState(raw) {
    const merged = {
      ...DEFAULT_STATE,
      ...(raw || {}),
      schedule: { ...DEFAULT_STATE.schedule, ...(raw && raw.schedule ? raw.schedule : {}) },
      windows: { ...DEFAULT_STATE.windows, ...(raw && raw.windows ? raw.windows : {}) },
      bridge: { ...DEFAULT_STATE.bridge, ...(raw && raw.bridge ? raw.bridge : {}) },
      wizardChecks: { ...DEFAULT_STATE.wizardChecks, ...(raw && raw.wizardChecks ? raw.wizardChecks : {}) },
      browsers: raw && Array.isArray(raw.browsers) && raw.browsers.length ? raw.browsers : DEFAULT_STATE.browsers,
      history: raw && Array.isArray(raw.history) ? raw.history : []
    };
    try {
      if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.getManifest) {
        merged.bridge.extVersion = chrome.runtime.getManifest().version || merged.bridge.extVersion;
      }
    } catch (e) {}
    return merged;
  }

  function syncThemeTokens(state) {
    const theme = state.theme === "dark" ? "dark" : "light";
    const accent = theme === "light" ? state.windows.accentLight : state.windows.accentDark;
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.style.setProperty("--accent", accent);
    document.documentElement.style.setProperty("--accent-soft", hexToRgba(accent, 0.12));
    document.documentElement.style.setProperty("--accent-border", hexToRgba(accent, 0.30));
    try {
      localStorage.setItem("cas_theme_v2", theme);
      localStorage.setItem("cas_accent_v2", accent);
    } catch (e) {}
  }

  function sendMessage(payload) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage(payload, (response) => {
          if (chrome.runtime.lastError) {
            resolve({ ok: false, error: chrome.runtime.lastError.message });
          } else {
            resolve(response || { ok: true });
          }
        });
      } catch (err) {
        resolve({ ok: false, error: err.message });
      }
    });
  }

  let toastTimer = null;
  function showToast(msg, tone = "success") {
    let el = document.getElementById("cas-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "cas-toast";
      el.className = "toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      el.innerHTML = `<span id="cas-toast-dot" style="width:8px;height:8px;border-radius:999px;background:#10b981;flex-shrink:0;"></span><span id="cas-toast-msg"></span>`;
      document.body.appendChild(el);
    }
    const dot = document.getElementById("cas-toast-dot");
    const txt = document.getElementById("cas-toast-msg");
    txt.textContent = msg;
    dot.style.background =
      tone === "amber" ? "#f59e0b" : tone === "rose" ? "#ef4444" : tone === "accent" ? "var(--accent)" : "#10b981";
    el.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("visible"), 2400);
  }

  async function copyClipboard(text, msg = "Copied to clipboard") {
    try {
      await navigator.clipboard.writeText(text);
      showToast(msg, "success");
      return true;
    } catch (e) {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        showToast(msg, "success");
        return true;
      } catch (err) {
        showToast("Copy failed", "rose");
        return false;
      }
    }
  }

  function highlightJSON(obj) {
    const str = JSON.stringify(obj, null, 2)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
    return str.replace(
      /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g,
      (m) => {
        let c = "j-num";
        if (/^"/.test(m)) c = /:$/.test(m) ? "j-key" : "j-str";
        else if (/true|false/.test(m)) c = "j-bool";
        return `<span class="${c}">${m}</span>`;
      }
    );
  }

  function exportConfigFile(state) {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "chrome-appearance-v2-config.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("Exported chrome-appearance-v2-config.json", "success");
  }

  function getScheduleStatusLabel(schedule) {
    if (schedule.pausedUntilTomorrow) return "Paused until tomorrow";
    if (schedule.mode === "solar") return "Solar Auto";
    if (schedule.mode === "custom") return `${schedule.customLight}–${schedule.customDark}`;
    return "Schedule Off";
  }

  function downloadCompanionInstaller(hostPs1Base64) {
    const extId = (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id) || "pmemlchnjmekopkkmjbbhfcfbmpbkclo";
    const uniqueOrigins = Array.from(
      new Set([
        "chrome-extension://pmemlchnjmekopkkmjbbhfcfbmpbkclo/",
        "chrome-extension://giipkopljmnjmlkecknneemdkobcapnk/",
        `chrome-extension://${extId}/`
      ])
    );
    const originsBlock = uniqueOrigins
      .map((o, idx) => `  echo     "${o}"${idx < uniqueOrigins.length - 1 ? "," : ""}`)
      .join("\r\n");

    // Chunk Base64 into 120-char lines so cmd.exe NEVER hits its 8,191-char command-line limit
    const b64Chunks = (hostPs1Base64 || "").match(/.{1,120}/g) || [];
    const b64WriteLines = b64Chunks.map((line) => `  echo ${line}`).join("\r\n");

    const batContent = `@echo off
setlocal enabledelayedexpansion
title Chrome Appearance Controller v2.0 - 1-Click Host Setup
color 0B
echo ========================================================
echo   Chrome Appearance Controller v2.0 - Native Host Setup
echo ========================================================
echo.

set "INSTALL_DIR=%USERPROFILE%\\.chrome-appearance-switcher"
if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"

echo [1/3] Installing Native Host v2.0.0 into:
echo       %INSTALL_DIR%
echo.

(
${b64WriteLines}
) > "%INSTALL_DIR%\\host.b64"

powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$b = (Get-Content -Raw '%INSTALL_DIR%\\host.b64') -replace '\\s',''; [System.IO.File]::WriteAllBytes('%INSTALL_DIR%\\host.ps1', [System.Convert]::FromBase64String($b)); Remove-Item '%INSTALL_DIR%\\host.b64' -Force -ErrorAction SilentlyContinue"
if %ERRORLEVEL% NEQ 0 (
  echo [ERROR] Failed to decode host.ps1!
  pause
  exit /b 1
)

(
  echo @echo off
  echo powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File "%%~dp0host.ps1"
) > "%INSTALL_DIR%\\host_launcher.bat"

set "LAUNCHER_FILE=%INSTALL_DIR%\\host_launcher.bat"
set "JSON_PATH=!LAUNCHER_FILE:\\=\\\\!"

(
  echo {
  echo   "name": "com.appearance.switcher",
  echo   "description": "Chrome Appearance Controller v2.0 Native Host",
  echo   "path": "!JSON_PATH!",
  echo   "type": "stdio",
  echo   "allowed_origins": [
${originsBlock}
  echo   ]
  echo }
) > "%INSTALL_DIR%\\com.appearance.switcher.json"

echo [2/3] Registering host in Windows Registry (Chrome + Edge)...
REG ADD "HKCU\\Software\\Google\\Chrome\\NativeMessagingHosts\\com.appearance.switcher" /ve /t REG_SZ /d "%INSTALL_DIR%\\com.appearance.switcher.json" /f >nul
REG ADD "HKCU\\Software\\Microsoft\\Edge\\NativeMessagingHosts\\com.appearance.switcher" /ve /t REG_SZ /d "%INSTALL_DIR%\\com.appearance.switcher.json" /f >nul

echo [3/3] Verification:
REG QUERY "HKCU\\Software\\Google\\Chrome\\NativeMessagingHosts\\com.appearance.switcher"
echo.
echo ========================================================
echo  [SUCCESS] Native Host v2.0.0 registered!
echo  Return to Chrome — it will verify automatically!
echo ========================================================
echo.
pause
`;
    const blob = new Blob([batContent], { type: "application/x-bat" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ChromeAppearanceHost-Setup-v2.0.0.bat";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("Downloaded ChromeAppearanceHost-Setup-v2.0.0.bat", "accent");
  }

  window.CAS = {
    DEFAULT_STATE,
    PROFILES,
    PROFILE_NAMES,
    LIGHT_SWATCHES,
    DARK_SWATCHES,
    NTP_TILES,
    mergeState,
    syncThemeTokens,
    sendMessage,
    showToast,
    copyClipboard,
    highlightJSON,
    exportConfigFile,
    getScheduleStatusLabel,
    downloadCompanionInstaller
  };
})();
