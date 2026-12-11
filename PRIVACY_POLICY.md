# Privacy Policy for Chrome Appearance Switcher

**Last updated:** December 11, 2026

Chrome Appearance Switcher ("we", "our", or "the extension") is committed to protecting your privacy. This Privacy Policy explains our practices regarding user data and information handling.

---

### 1. Zero Data Collection

Chrome Appearance Switcher **does not collect, transmit, store, track, sell, or share any personal information, browsing history, or analytics data**.

* **No Personal Data**: We do not collect names, email addresses, IP addresses, location data, or device identifiers.
* **No Browsing History**: We do not monitor, log, or transmit the websites you visit or your web activity.
* **No Analytics / Tracking**: We do not use Google Analytics, cookies, tracking pixels, or any third-party telemetry tools.
* **No External Servers**: The extension communicates exclusively with your local computer via local Windows Native Messaging. No data is sent over the Internet.

---

### 2. Local Storage and Data Usage

The extension uses Chrome's client-side local storage API (`chrome.storage.local`) solely for persisting your interface preferences on your device:

* **Theme & Profile State**: Saves your preferred appearance mode (`light` or `dark`), active workspace profile, and accent color presets.
* **Schedule & Windows Preferences**: Remembers your optional Solar/Custom schedule window and Windows Taskbar / Shell sync preferences.
* **New Tab Setting**: Remembers whether you enabled or disabled the optional Themed New Tab Page (disabled by default).
* **Local Switch History**: Stores the last 12 local theme switch timestamps and IPC latency measurements for the Diagnostics timeline.

This data remains strictly on your local machine and can be cleared at any time by uninstalling the extension or clearing extension data in `chrome://settings`.

---

### 3. Permissions Explained

Chrome Appearance Switcher requests only the minimum permissions necessary for its single purpose:

* **`nativeMessaging`**: Sends theme and registry status commands to the local companion host (`com.appearance.switcher`) running on your Windows device.
* **`storage`**: Saves your selected theme, profiles, and schedule settings locally.
* **`search`**: Used strictly on the optional Themed New Tab Page to execute searches through the user's default search provider via `chrome.search.query`.
* **`sidePanel`**: Displays the docked Chrome Appearance Side Panel beside your browser tabs.
* **`contextMenus`**: Provides right-click shortcuts to switch appearance, apply profiles, or open Diagnostics.
* **`alarms`**: Runs a local 1-minute timer to evaluate your optional Sunrise/Sunset or Custom Window theme schedule.
* **`tabs` (Optional)**: Only requested on demand if the user explicitly turns ON the optional Themed New Tab Page toggle in Settings. Not requested at install time.

---

### 4. Third-Party Services and Remote Code

* The extension contains **no remote code** (`script-src 'self'`). All scripts, stylesheets, and assets are bundled locally in the extension package in compliance with Chrome Manifest V3 guidelines.
* We do not integrate with third-party advertising, profiling, or data brokerage networks.

---

### 5. Changes to This Privacy Policy

If we ever make updates to this Privacy Policy, the revised version will be published here with an updated revision date.

---

### 6. Contact Us

If you have any questions or feedback regarding this Privacy Policy, please open an issue on our GitHub repository:
* **GitHub Repository:** [https://github.com/tljafar/chrome-appearance-switcher](https://github.com/tljafar/chrome-appearance-switcher)
