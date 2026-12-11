# Chrome Web Store & Native Companion Deployment Guide (v2.0)

This guide walks you through publishing **Chrome Appearance Switcher v2.0.0** on the **Chrome Web Store** and hosting the **Native Companion Installer**.

---

## 🏗️ Architecture Overview

| Component | Where It Is Hosted | What It Contains |
| :--- | :--- | :--- |
| **Chrome Extension** | **Chrome Web Store** | Manifest V3 (`2.0.0`), `shared/`, `popup/`, `sidepanel/`, `newtab/`, `diagnostics/`, `wizard/`, `background/`, `icons/`. |
| **Native Companion** | **GitHub Releases / Embedded 1-Click Setup** | Windows installer (`install_host.bat`), PowerShell bridge (`host.ps1` v2.0.0), uninstaller (`uninstall_host.bat`). |

---

## 📦 Step 1: Generate Release Packages

Double-click **`build_release.bat`** (or run `.\build_release.ps1`). It produces:
1. **`release/chrome-web-store-v2.0.0.zip`** → Upload to Chrome Web Store Developer Console (automatically strips `"key"` from `manifest.json`).
2. **`release/native-companion-installer-v2.0.0.zip`** → Upload to GitHub Releases.
3. **`Chrome-Appearance-Switcher-v2.0.0.zip`** → All-in-one unpacked delivery bundle.

---

## 🚀 Step 2: Publish to Chrome Web Store

### 1. Upload the Extension Package
* Open the [Chrome Developer Dashboard](https://chrome.google.com/webstore/devconsole).
* Select your **Chrome Appearance Switcher** item and upload **`release/chrome-web-store-v2.0.0.zip`**.

### 2. Store Listing Copy
* **Name**: Chrome Appearance Switcher
* **Summary**: Switch Chrome's actual browser UI (tabs, toolbar, omnibox & frame) between Light and Dark mode with Profiles, Side Panel, Omnibox & Solar Scheduling.
* **Description**:
  ```text
  Switch the actual Google Chrome browser UI (tabs, toolbar, omnibox, and window frame) between Light and Dark mode in milliseconds.

  ✨ New in v2.0:
  - 5-Tab Control Center: Control, Workspace Profiles, Solar/Custom Schedule, Windows Shell, and Settings.
  - Chrome Side Panel Mode: Keep appearance controls and a live switch feed docked beside your tabs.
  - Omnibox Commands: Type "theme dark", "theme light", "theme auto", "theme night", or "theme diag" right in Chrome's address bar.
  - Right-Click Context Menus & Global Shortcut (Alt+Shift+D).
  - Upgraded Themed New Tab Page (optional, disabled by default) with live clock, Chrome Search API bar, and quick-switch pill.
  - Pro System Diagnostics with persistent Native IPC (<25ms), cross-browser registry support (Chrome, Edge, Brave, Arc), and JSON config import/export.
  - 3-Step Zero-Friction Setup Wizard with 1-click native host setup.

  ⚠️ Note for Windows Users:
  Chrome extensions run in a sandboxed environment. To alter the OS-drawn browser frame, a lightweight local companion bridge is required. The Setup Wizard guides you through 1-click installation in seconds.
  ```

### 3. Privacy Practices Tab (Permission Justifications)
* **`nativeMessaging`**: *"Communicates with the local Windows companion host (`com.appearance.switcher`) over stdio to synchronize the Windows application theme (`AppsUseLightTheme`), enabling Chrome's native window frame, tabs, and toolbar to switch instantly."*
* **`storage`**: *"Saves user appearance preferences, workspace profiles, schedule configuration, and switch history locally on the device."*
* **`search`**: *"Executes searches from the optional Themed New Tab Page through the user's chosen default search provider via `chrome.search.query`."*
* **`sidePanel`**: *"Provides a docked Appearance Side Panel so users can switch themes and profiles without closing the panel."*
* **`contextMenus`**: *"Adds right-click context menu shortcuts to toggle Chrome appearance, apply the Night Owl profile, or open the Side Panel and Diagnostics."*
* **`alarms`**: *"Evaluates optional user-configured Sunrise/Sunset or Custom Window theme schedules in the background."*
* **`tabs` (Optional)**: *"Requested only if the user explicitly enables the optional Themed New Tab Page toggle in Settings."*
* **Single Purpose Description**: *"Provides an appearance controller to switch Chrome's native browser UI (tabs, toolbar, omnibox, and frame) between Light and Dark themes with matching workspace presets, scheduling, and diagnostics."*

---

## 🔗 Live Chrome Web Store Release

* **Web Store Listing**: [Chrome Appearance Switcher on Chrome Web Store](https://chromewebstore.google.com/detail/chrome-appearance-switche/giipkopljmnjmlkecknneemdkobcapnk)
* **Official Extension ID**: `giipkopljmnjmlkecknneemdkobcapnk`
* **Local Unpacked ID**: `pmemlchnjmekopkkmjbbhfcfbmpbkclo`
