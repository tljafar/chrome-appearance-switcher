# Chrome Appearance Switcher (v2.0)

[![Version](https://img.shields.io/badge/Version-2.0.0-2563EB.svg)](#)
[![Chrome Web Store](https://img.shields.io/badge/Chrome%20Web%20Store-Available%20Now-brightgreen.svg?logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/chrome-appearance-switche/giipkopljmnjmlkecknneemdkobcapnk)
[![Product Hunt](https://img.shields.io/badge/Product%20Hunt-Featured-orange?logo=producthunt&logoColor=white)](https://www.producthunt.com/products/chrome-appearance-switcher)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Chrome MV3](https://img.shields.io/badge/Chrome%20Extension-Manifest%20V3-success.svg)](#)
[![Platform: Windows](https://img.shields.io/badge/Platform-Windows%2010%20%7C%2011-blue.svg)](#)
[![Privacy: 100% Local](https://img.shields.io/badge/Privacy-100%25%20Local%20%7C%20Zero%20Telemetry-green.svg)](#)

<p align="center">
  <img src="assets/banner.png" alt="Chrome Appearance Switcher v2.0" width="100%">
</p>

> Switch the **actual Google Chrome browser UI** (window frame, tabs, toolbar, omnibox, and new tab) between **Light** and **Dark** mode via a 5-surface extension suite: **5-Tab Popup**, **Chrome Side Panel**, **Omnibox (`theme ...`)**, **Context Menus**, **Upgraded New Tab**, **Pro Diagnostics**, and **3-Step Setup Wizard**.

<p align="center">
  <a href="https://www.producthunt.com/products/chrome-appearance-switcher?embed=true&utm_source=badge-featured&utm_medium=badge&utm_campaign=badge-chrome-appearance-switcher" target="_blank" rel="noopener noreferrer">
    <img alt="Chrome Appearance Switcher - Switch Chrome's actual browser UI to Dark Mode instantly | Product Hunt" width="250" height="54" src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1283126&theme=light" />
  </a>
</p>

🛒 **[Install from the Chrome Web Store](https://chromewebstore.google.com/detail/chrome-appearance-switche/giipkopljmnjmlkecknneemdkobcapnk)** &nbsp;|&nbsp; 😻 **[Support on Product Hunt](https://www.producthunt.com/products/chrome-appearance-switcher)**

---

## 💡 How It Works & Architecture

### The Chrome Sandbox Constraint
In Google Chrome (Manifest V3), extensions operate inside an isolated JavaScript sandbox. Chrome's core security model prohibits standard web extension APIs (`chrome.tabs`, `chrome.storage`, etc.) from directly modifying the browser's C++ native application chrome (top window frame, tab strip, address bar/omnibox, and bookmarks toolbar).

### The v2.0 Solution: Persistent Native IPC & Windows Shell Sync
When Chrome's appearance setting is set to **"Device"** (Chrome's default), Chrome synchronizes its browser frame with Windows' application theme.

**Chrome Appearance Switcher v2.0 bridges this seamlessly:**
1. **5-Surface Manifest V3 Extension**:
   - **5-Tab Popup (392px)**: `Control`, `Profiles`, `Schedule`, `Windows`, and `Settings`.
   - **Chrome Side Panel**: Docked appearance controller with live switch feed, workspace profiles, and brightness/night-light controls.
   - **Upgraded Themed New Tab Page**: Adaptive radial-gradient canvas, live clock, Chrome Search API bar, quick-launch tiles, and floating theme/profile pill.
   - **Pro System Diagnostics**: 6-subsystem health verification, Cross-Browser Registry Support (Chrome, Edge, Brave, Arc), live telemetry, switch history timeline, and JSON config export/import.
   - **3-Step Setup Wizard**: Zero-friction onboarding with auto-download 1-click native installer and live handshake polling.
2. **Persistent Native Messaging Port (`connectNative`)**: Low-latency (<25ms) persistent stdio IPC bridge with automatic fallback to `sendNativeMessage`.
3. **Instant System Repaint (`WM_SETTINGCHANGE`)**: Synchronizes `AppsUseLightTheme`, optional `SystemUsesLightTheme`, and Windows DWM accent color, then broadcasts `WM_SETTINGCHANGE` (`ImmersiveColorSet`) for immediate repaint without restarting Chrome.

---

## 🚀 Installation & Quick Start

### Option 1: ⚡ 1-Click Automated Setup (Recommended)
1. Install or load the extension in Google Chrome.
2. The **3-Step Setup Wizard** opens automatically on first install and downloads `ChromeAppearanceHost-Setup-v2.0.0.bat` if the native host isn't registered yet.
3. Click `ChromeAppearanceHost-Setup-v2.0.0.bat` once in your downloads bar:
   - Installs `host.ps1` v2.0.0 into `%USERPROFILE%\.chrome-appearance-switcher\`.
   - Registers the native host in HKCU for **Google Chrome** and **Microsoft Edge**.
4. Return to Chrome: the wizard automatically detects the handshake and confirms the bridge is live!

---

### Option 2: 🛠️ Manual Installation via Companion ZIP
1. Download **`native-companion-installer-v2.0.0.zip`** from [GitHub Releases](https://github.com/tljafar/chrome-appearance-switcher/releases).
2. Extract to a permanent folder and double-click **`install_host.bat`**.
3. Open the extension popup &rarr; **Diagnostics** &rarr; **[ Run Full Test ]**.

---

### Option 3: 💻 Local Developer Setup (Unpacked Source)
1. Clone the repository:
   ```bash
   git clone https://github.com/tljafar/chrome-appearance-switcher.git
   cd chrome-appearance-switcher
   ```
2. Run **`host/install_host.bat`**.
3. Open `chrome://extensions/`, enable **Developer mode**, click **Load unpacked**, and select the repository root folder.

---

## ⌨️ How to Use

- **5-Tab Popup**: Click the toolbar icon to switch themes, apply **Workspace Profiles** (`Daylight / Focus`, `Night Owl`, `Presentation`), configure **Solar / Custom Schedules**, customize **Windows Shell & Accent Presets**, or jump to Side Panel / Diagnostics / Wizard.
- **Omnibox Commands**: Type `theme` + `Tab` or `Space` in Chrome's address bar:
  - `theme dark` / `theme light` — Switch browser & Windows theme
  - `theme auto` — Enable Solar Sunrise/Sunset schedule
  - `theme focus` / `theme night` / `theme present` — Apply workspace profiles
  - `theme diag` — Open System Diagnostics
- **Global Keyboard Shortcut**: Press **`Alt + Shift + D`** anywhere in Chrome (customizable at `chrome://extensions/shortcuts`).
- **Right-Click Context Menu**: Right-click any page to toggle appearance, apply Night Owl, open the Side Panel, or launch Diagnostics.
- **Chrome Side Panel**: Keep controls docked beside your tabs while browsing or coding.

---

## 📂 Project Structure

```
chrome-appearance-switcher/
├── manifest.json              # Manifest V3 (v2.0.0) with Side Panel, Omnibox, Context Menus, Alarms
├── shared/
│   ├── tokens.css             # Unified v2.0 Light/Dark + dynamic accent design tokens & shared UI styles
│   ├── preinit.js             # Zero-flash pre-paint theme & accent initializer
│   ├── icons.js               # Shared Lucide-style inline SVG icon registry
│   ├── state.js               # Unified state schema, profiles, messaging, JSON & 1-click installer helpers
│   ├── components.js          # Reusable UI components (segmented switcher, Chrome mockup, cards, history)
│   └── host-payload.js        # Base64-encoded v2.0.0 host.ps1 payload for 1-click setup
├── popup/                     # 392px 5-Tab Extension Popup (Control, Profiles, Schedule, Windows, Settings)
├── sidepanel/                 # Docked Chrome Side Panel with live switch feed
├── newtab/                    # Optional Upgraded Themed New Tab Page
├── diagnostics/               # Pro System Diagnostics Dashboard (6 checks, cross-browser registry, JSON sync)
├── wizard/                    # 3-Step Zero-Friction Onboarding Wizard with auto-polling
├── background/
│   └── background.js          # Service worker: persistent connectNative IPC, omnibox, menus, alarms
├── host/
│   ├── host.ps1               # Windows Native Messaging Host v2.0.0 (theme, DWM accent, browser registry)
│   ├── host_launcher.bat      # Stdio launcher invoked by Chrome
│   ├── install_host.bat       # Registry installer (Chrome + Edge)
│   ├── uninstall_host.bat     # Clean uninstaller (Chrome, Edge, Brave, Arc)
│   └── com.appearance.switcher.json
├── build_release.ps1 / .bat   # Multi-target packager (CWS zip, Companion zip, All-in-One zip)
├── PRIVACY_POLICY.md          # Chrome Web Store privacy policy
└── CHROME_WEB_STORE_GUIDE.md  # Publisher deployment guide
```

---

## 🔒 Privacy & Security

- **100% Local Execution**: All operations run strictly on your machine.
- **Zero Telemetry / Analytics**: No external servers, tracking, or network requests.
- **Minimal Permissions**: `nativeMessaging`, `storage`, `search`, `sidePanel`, `contextMenus`, `alarms`, and optional `tabs` (requested only if you enable the Themed New Tab Page).

---

## 📄 License

This project is licensed under the **MIT License** — see [LICENSE](LICENSE).
