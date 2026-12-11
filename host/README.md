# Chrome Appearance Controller v2.0 — Native Companion Host (Windows)

This directory contains the lightweight Windows Native Messaging host companion (**v2.0.0**) for the **Chrome Appearance Switcher** extension.

---

## 💡 Why Is This Companion Needed?

Google Chrome extensions run in an isolated, sandboxed JavaScript environment (Manifest V3) and cannot directly modify Chrome's C++ native window frame, tab strip, omnibox, or toolbar.

When Chrome's Appearance mode is set to **"Device"** (`chrome://settings/appearance`), Chrome synchronizes its frame with Windows' application theme. This companion acts as a persistent local stdio bridge:
1. Maintains a persistent `connectNative()` IPC channel (~14–25ms roundtrip).
2. Reads and writes `AppsUseLightTheme`, optional `SystemUsesLightTheme`, and optional Windows DWM accent colors.
3. Broadcasts `WM_SETTINGCHANGE` (`ImmersiveColorSet`) so Chrome repaints immediately without restarting.
4. Supports cross-browser HKCU Native Messaging registration (Google Chrome, Microsoft Edge, Brave Browser, Arc for Windows).

---

## 📂 File Manifest

| File | Purpose |
| :--- | :--- |
| **`install_host.bat`** | Registers `com.appearance.switcher` in HKCU for Chrome and Edge. |
| **`uninstall_host.bat`** | Cleanly removes HKCU registry keys (Chrome, Edge, Brave, Arc) and `%USERPROFILE%\.chrome-appearance-switcher\`. |
| **`host_launcher.bat`** | Stdio launcher executed by Chrome to start `host.ps1` hidden with Bypass execution policy. |
| **`host.ps1`** | Native Messaging Host v2.0.0 (`ping`, `get_status`, `set_theme`, `check_browsers`, `register_browser`). |
| **`com.appearance.switcher.json`** | Native Messaging Host manifest defining allowed Chrome extension origins. |

---

## 🚀 Installation

### Option 1: 1-Click Automated Setup (Recommended)
Open the extension's **Setup Wizard** or **Diagnostics** page and click **Download 1-Click Installer (.bat)**. Run `ChromeAppearanceHost-Setup-v2.0.0.bat` once — the extension detects the handshake automatically.

### Option 2: Manual Setup
Extract the companion ZIP (or clone this repo) and double-click **`install_host.bat`**.

---

## 🗑️ Uninstallation

Double-click **`uninstall_host.bat`** to remove all HKCU Native Messaging registry keys and delete `%USERPROFILE%\.chrome-appearance-switcher\`.

---

## 🔒 Security & Privacy

- **100% Local**: Zero network communication.
- **User-Scope Only (`HKCU`)**: Requires no administrator privileges.
- **Standard Protocol**: Uses Chrome's official 4-byte length-prefixed JSON stdio protocol.
