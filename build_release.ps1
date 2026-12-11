# Chrome Appearance Switcher - Multi-Target Release Packager
# Packages:
# 1. Chrome Web Store upload package (.zip)
# 2. Native Companion standalone installer (.zip)
# 3. All-In-One Client Delivery bundle (.zip)

$ErrorActionPreference = "Stop"

$rootDir = $PSScriptRoot
if (-not $rootDir) { $rootDir = (Get-Location).Path }

Write-Host "========================================================" -ForegroundColor Cyan
Write-Host " Chrome Appearance Switcher - Release Packager" -ForegroundColor Cyan
Write-Host " Targets: Chrome Web Store + Native Companion Host" -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host ""

# 1. Read manifest to extract metadata
$manifestPath = Join-Path $rootDir "manifest.json"
if (-not (Test-Path $manifestPath)) {
    Write-Host "[ERROR] manifest.json not found at $manifestPath" -ForegroundColor Red
    exit 1
}

$manifest = Get-Content $manifestPath -Raw | ConvertFrom-Json
$version = $manifest.version

Write-Host "[1/5] Parsed extension version: v$version" -ForegroundColor Green

# 2. Setup release directories
$releaseDir = Join-Path $rootDir "release"
$stagingDir = Join-Path $releaseDir "staging"
$extStagingDir = Join-Path $stagingDir "Chrome-Extension"
$webStoreStagingDir = Join-Path $stagingDir "Chrome-Web-Store"
$hostStagingDir = Join-Path $stagingDir "Native-Host-Installer"

# Target Zip Paths
$allInOneZip = Join-Path $rootDir "Chrome-Appearance-Switcher-v$version.zip"
$webStoreZip = Join-Path $releaseDir "chrome-web-store-v$version.zip"
$companionZip = Join-Path $releaseDir "native-companion-installer-v$version.zip"

# Clean previous build artifacts
if (Test-Path $stagingDir) { Remove-Item -Path $stagingDir -Recurse -Force }
if (-not (Test-Path $releaseDir)) { New-Item -ItemType Directory -Force -Path $releaseDir | Out-Null }
if (Test-Path $allInOneZip) { Remove-Item -Path $allInOneZip -Force }
if (Test-Path $webStoreZip) { Remove-Item -Path $webStoreZip -Force }
if (Test-Path $companionZip) { Remove-Item -Path $companionZip -Force }

New-Item -ItemType Directory -Force -Path $extStagingDir | Out-Null
New-Item -ItemType Directory -Force -Path $webStoreStagingDir | Out-Null
New-Item -ItemType Directory -Force -Path $hostStagingDir | Out-Null

Write-Host "[2/5] Created clean staging directory structure..." -ForegroundColor Green

# 3. Copy Extension Files
Write-Host "[3/5] Packaging extension components..." -ForegroundColor Yellow

# 3a. For local unpacked testing / client delivery (includes "key" for fixed ID)
Copy-Item (Join-Path $rootDir "manifest.json") $extStagingDir -Force
Copy-Item (Join-Path $rootDir "shared") $extStagingDir -Recurse -Force
Copy-Item (Join-Path $rootDir "popup") $extStagingDir -Recurse -Force
Copy-Item (Join-Path $rootDir "sidepanel") $extStagingDir -Recurse -Force
Copy-Item (Join-Path $rootDir "background") $extStagingDir -Recurse -Force
Copy-Item (Join-Path $rootDir "newtab") $extStagingDir -Recurse -Force
Copy-Item (Join-Path $rootDir "diagnostics") $extStagingDir -Recurse -Force
Copy-Item (Join-Path $rootDir "wizard") $extStagingDir -Recurse -Force
Copy-Item (Join-Path $rootDir "icons") $extStagingDir -Recurse -Force

# 3b. For Chrome Web Store (Google STRICTLY forbids the "key" property in uploaded zips)
Copy-Item (Join-Path $rootDir "shared") $webStoreStagingDir -Recurse -Force
Copy-Item (Join-Path $rootDir "popup") $webStoreStagingDir -Recurse -Force
Copy-Item (Join-Path $rootDir "sidepanel") $webStoreStagingDir -Recurse -Force
Copy-Item (Join-Path $rootDir "background") $webStoreStagingDir -Recurse -Force
Copy-Item (Join-Path $rootDir "newtab") $webStoreStagingDir -Recurse -Force
Copy-Item (Join-Path $rootDir "diagnostics") $webStoreStagingDir -Recurse -Force
Copy-Item (Join-Path $rootDir "wizard") $webStoreStagingDir -Recurse -Force
Copy-Item (Join-Path $rootDir "icons") $webStoreStagingDir -Recurse -Force

# Read original pretty-formatted manifest and strip the "key" property line cleanly
$rawManifest = Get-Content $manifestPath -Raw
# Remove "key": "...", line while keeping perfect 2-space pretty JSON structure
$wsManifestJson = $rawManifest -replace '(?m)^\s*"key":\s*"[^"]*",?\r?\n', ''
Set-Content -Path (Join-Path $webStoreStagingDir "manifest.json") -Value $wsManifestJson -Encoding UTF8
Write-Host "      Generated Chrome Web Store manifest (pretty JSON, removed 'key' field)" -ForegroundColor Gray

# 4. Copy Native Host Files
Write-Host "[4/5] Packaging native host installer components..." -ForegroundColor Yellow

Copy-Item (Join-Path $rootDir "host\install_host.bat") $hostStagingDir -Force
Copy-Item (Join-Path $rootDir "host\uninstall_host.bat") $hostStagingDir -Force
Copy-Item (Join-Path $rootDir "host\host_launcher.bat") $hostStagingDir -Force
Copy-Item (Join-Path $rootDir "host\host.ps1") $hostStagingDir -Force
Copy-Item (Join-Path $rootDir "host\com.appearance.switcher.json") $hostStagingDir -Force
if (Test-Path (Join-Path $rootDir "host\README.md")) {
    Copy-Item (Join-Path $rootDir "host\README.md") $hostStagingDir -Force
}

# Create Client Quick-Start Guide inside the package
$clientGuideContent = @"
# Chrome Appearance Switcher v$version - Client Delivery Package

Thank you for your order! This package contains everything needed to install and run **Chrome Appearance Switcher v$version**.

---

## 📦 Package Contents

- **`Native-Host-Installer/`**: 1-click Windows registration script for the v$version persistent native theme bridge (Chrome + Edge).
- **`Chrome-Extension/`**: Clean Google Chrome Manifest V3 extension folder ready to load in developer mode.

---

## 🚀 Quick 60-Second Setup Guide

### Step 1: Run the Native Host Installer (One-time setup)
1. Open **`Native-Host-Installer`** and double-click **`install_host.bat`**.
2. A command prompt confirms the registry keys are created. Press any key to finish.
*(To uninstall later, run `uninstall_host.bat`.)*

### Step 2: Load the Extension into Google Chrome
1. Open `chrome://extensions` and toggle ON **Developer mode** (top-right).
2. Click **Load unpacked** and select the **`Chrome-Extension`** folder.
3. Pin **Chrome Appearance Switcher** from Chrome's Extensions toolbar menu.

### Step 3: Verify Chrome Appearance Mode
1. Visit `chrome://settings/appearance` and confirm **Mode** is set to **Device**.

---

## 🎯 v2.0 Features
- **5-Tab Popup**: Control, Workspace Profiles, Solar/Custom Schedule, Windows Shell (Taskbar, Accent, Brightness, Wallpapers), and Settings.
- **Chrome Side Panel**: Docked appearance panel with live switch feed.
- **Omnibox Commands**: Type `theme dark`, `theme light`, `theme auto`, `theme focus`, `theme night`, `theme present`, or `theme diag` in Chrome's address bar.
- **Global Shortcut**: Press **`Alt + Shift + D`** anywhere in Chrome.
- **Right-Click Context Menu & Pro Diagnostics**: Verify all 6 subsystems, Cross-Browser Registry (Chrome, Edge, Brave, Arc), and export/import JSON config.
"@

$clientGuidePath = Join-Path $stagingDir "CLIENT_INSTALLATION_GUIDE.md"
Set-Content -Path $clientGuidePath -Value $clientGuideContent -Encoding UTF8

# Companion-specific README
$companionReadme = @"
# Chrome Appearance Controller v$version - Native Companion Host (Windows)

Lightweight Windows persistent stdio companion allowing Chrome Appearance Switcher to switch Chrome's native window frame, tabs, toolbar, omnibox, Windows accent, brightness, and wallpapers.

INSTALLATION:
1. Double-click 'install_host.bat'.
2. Open Chrome and click 'Ping' or 'Diagnostics' in the extension popup.

UNINSTALL:
Double-click 'uninstall_host.bat' to remove all HKCU registry entries and local files.
"@
Set-Content -Path (Join-Path $hostStagingDir "README.txt") -Value $companionReadme -Encoding UTF8

# 5. Compress packages
Write-Host "[5/5] Compressing multi-target packages..." -ForegroundColor Yellow

# Target 1: Chrome Web Store Zip (contains clean build WITHOUT "key" field)
Compress-Archive -Path "$webStoreStagingDir\*" -DestinationPath $webStoreZip -CompressionLevel Optimal

# Remove temporary Web Store staging folder so it is not in the client delivery bundle
Remove-Item -Path $webStoreStagingDir -Recurse -Force

# Target 2: Standalone Native Companion Installer Zip
Compress-Archive -Path "$hostStagingDir\*" -DestinationPath $companionZip -CompressionLevel Optimal

# Target 3: All-In-One Client Delivery Bundle Zip (contains Chrome-Extension + Native-Host-Installer)
Compress-Archive -Path "$stagingDir\*" -DestinationPath $allInOneZip -CompressionLevel Optimal

# Cleanup staging temp folder
Remove-Item -Path $stagingDir -Recurse -Force

Write-Host ""
Write-Host "========================================================" -ForegroundColor Green
Write-Host " [SUCCESS] All Release Packages Generated!" -ForegroundColor Green
Write-Host "========================================================" -ForegroundColor Green
Write-Host " 1. Chrome Web Store Package: (Upload to Chrome Developer Console)" -ForegroundColor Cyan
Write-Host "    $webStoreZip" -ForegroundColor White
Write-Host " 2. Native Companion Installer: (Host on GitHub Releases / Website)" -ForegroundColor Cyan
Write-Host "    $companionZip" -ForegroundColor White
Write-Host " 3. All-In-One Client Bundle: (Direct freelance delivery)" -ForegroundColor Cyan
Write-Host "    $allInOneZip" -ForegroundColor White
Write-Host "========================================================" -ForegroundColor Green
Write-Host ""
