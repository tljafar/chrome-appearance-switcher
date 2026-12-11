# Chrome Appearance Controller v2.0 - Native Messaging Host (Windows)
# Supports persistent stdio port (connectNative) & legacy single-shot calls.
# Handles: ping, get_status, set_theme, set_brightness, get_power_status,
#          set_wallpaper, check_browsers, register_browser

$HOST_VERSION = "2.0.0"

[Console]::InputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$stdin = [System.Console]::OpenStandardInput()
$stdout = [System.Console]::OpenStandardOutput()

# C# P/Invoke for WM_SETTINGCHANGE (instant UI repaint) & SPI_SETDESKWALLPAPER
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

public class NativeThemeNotifier {
    [DllImport("user32.dll", SetLastError = true, CharSet = CharSet.Auto)]
    public static extern IntPtr SendMessageTimeout(
        IntPtr hWnd,
        uint Msg,
        UIntPtr wParam,
        string lParam,
        uint fuFlags,
        uint uTimeout,
        out UIntPtr lpdwResult);

    [DllImport("user32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    public static extern bool SystemParametersInfo(
        uint uiAction,
        uint uiParam,
        string pvParam,
        uint fWinIni);

    [StructLayout(LayoutKind.Sequential)]
    public struct SYSTEM_POWER_STATUS {
        public byte ACLineStatus;
        public byte BatteryFlag;
        public byte BatteryLifePercent;
        public byte SystemStatusFlag;
        public int BatteryLifeTime;
        public int BatteryFullLifeTime;
    }

    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern bool GetSystemPowerStatus(out SYSTEM_POWER_STATUS sps);
}
'@

function Notify-ThemeChange {
    try {
        $result = [UIntPtr]::Zero
        [void][NativeThemeNotifier]::SendMessageTimeout([IntPtr]0xffff, 0x001A, [UIntPtr]::Zero, "ImmersiveColorSet", 2, 200, [ref]$result)
    } catch {}
}

function Send-NativeResponse([hashtable]$data) {
    $json = ($data | ConvertTo-Json -Compress -Depth 6)
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
    $lenBytes = [System.BitConverter]::GetBytes([int]$bytes.Length)

    [void]$stdout.Write($lenBytes, 0, 4)
    [void]$stdout.Write($bytes, 0, $bytes.Length)
    [void]$stdout.Flush()
}

$regKey = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize"
$dwmKey = "HKCU:\Software\Microsoft\Windows\DWM"
$hostName = "com.appearance.switcher"

$browserRegPaths = @{
    chrome = "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$hostName"
    edge   = "HKCU:\Software\Microsoft\Edge\NativeMessagingHosts\$hostName"
    brave  = "HKCU:\Software\BraveSoftware\Brave-Browser\NativeMessagingHosts\$hostName"
    arc    = "HKCU:\Software\Arc\NativeMessagingHosts\$hostName"
}

function Get-ManifestPath {
    $chromeKey = $browserRegPaths["chrome"]
    try {
        $val = (Get-ItemProperty -Path $chromeKey -ErrorAction SilentlyContinue).'(default)'
        if ($val) { return $val }
    } catch {}
    return (Join-Path $PSScriptRoot "$hostName.json")
}

function Set-WindowsAccent([string]$hexColor, [bool]$titleBar) {
    try {
        if ($hexColor -match '^#?([0-9a-fA-F]{6})$') {
            $hex = $Matches[1]
            $r = [Convert]::ToInt32($hex.Substring(0, 2), 16)
            $g = [Convert]::ToInt32($hex.Substring(2, 2), 16)
            $b = [Convert]::ToInt32($hex.Substring(4, 2), 16)
            $abgr = [uint32]((0xFF -shl 24) -bor ($b -shl 16) -bor ($g -shl 8) -bor $r)
            $signed = [BitConverter]::ToInt32([BitConverter]::GetBytes($abgr), 0)
            Set-ItemProperty -Path $dwmKey -Name "AccentColor" -Value $signed -Type DWord -Force -ErrorAction SilentlyContinue
            Set-ItemProperty -Path $dwmKey -Name "ColorPrevalence" -Value $(if ($titleBar) { 1 } else { 0 }) -Type DWord -Force -ErrorAction SilentlyContinue
        }
    } catch {}
}

function Set-DisplayBrightness([int]$level) {
    try {
        $clamped = [Math]::Max(5, [Math]::Min(100, $level))
        $monitors = Get-WmiObject -Namespace root/WMI -Class WmiMonitorBrightnessMethods -ErrorAction SilentlyContinue
        if ($monitors) {
            foreach ($m in $monitors) {
                $m.WmiSetBrightness(1, $clamped) | Out-Null
            }
            return $true
        }
    } catch {}
    return $false
}

function Set-DesktopWallpaper([string]$path) {
    try {
        if ($path -and (Test-Path -LiteralPath $path)) {
            # SPI_SETDESKWALLPAPER = 0x0014, SPIF_UPDATEINIFILE | SPIF_SENDCHANGE = 0x03
            return [NativeThemeNotifier]::SystemParametersInfo(0x0014, 0, $path, 0x03)
        }
    } catch {}
    return $false
}

function Get-PowerInfo {
    $sps = New-Object NativeThemeNotifier+SYSTEM_POWER_STATUS
    $ok = [NativeThemeNotifier]::GetSystemPowerStatus([ref]$sps)
    if ($ok) {
        return @{
            onBattery = ($sps.ACLineStatus -eq 0)
            acOnline  = ($sps.ACLineStatus -eq 1)
            percent   = [int]$sps.BatteryLifePercent
        }
    }
    return @{ onBattery = $false; acOnline = $true; percent = 100 }
}

while ($true) {
    $lenBytes = New-Object byte[] 4
    $read = $stdin.Read($lenBytes, 0, 4)
    if ($read -lt 4) { break }

    $msgLen = [System.BitConverter]::ToInt32($lenBytes, 0)
    if ($msgLen -le 0 -or $msgLen -gt 1048576) { break }

    $buffer = New-Object byte[] $msgLen
    $totalRead = 0
    while ($totalRead -lt $msgLen) {
        $chunk = $stdin.Read($buffer, $totalRead, $msgLen - $totalRead)
        if ($chunk -le 0) { break }
        $totalRead += $chunk
    }
    if ($totalRead -lt $msgLen) { break }

    $rawText = [System.Text.Encoding]::UTF8.GetString($buffer, 0, $totalRead)

    try {
        $msg = $rawText | ConvertFrom-Json
        $action = $msg.action
        $reqId = $msg.reqId

        if ($action -eq "ping") {
            Send-NativeResponse @{
                status  = "ok"
                pong    = $true
                version = $HOST_VERSION
                reqId   = $reqId
            }
        }
        elseif ($action -eq "get_status") {
            $appsLight = 1
            $sysLight = 1
            try {
                $prop = Get-ItemProperty -Path $regKey -ErrorAction SilentlyContinue
                if ($null -ne $prop.AppsUseLightTheme) { $appsLight = [int]$prop.AppsUseLightTheme }
                if ($null -ne $prop.SystemUsesLightTheme) { $sysLight = [int]$prop.SystemUsesLightTheme }
            } catch {}

            $mode = if ($appsLight -eq 1) { "light" } else { "dark" }
            $power = Get-PowerInfo
            Send-NativeResponse @{
                status               = "ok"
                version              = $HOST_VERSION
                mode                 = $mode
                appsUseLightTheme    = $appsLight
                systemUsesLightTheme = $sysLight
                onBattery            = $power.onBattery
                batteryPercent       = $power.percent
                reqId                = $reqId
            }
        }
        elseif ($action -eq "get_power_status") {
            $power = Get-PowerInfo
            Send-NativeResponse @{
                status         = "ok"
                onBattery      = $power.onBattery
                acOnline       = $power.acOnline
                batteryPercent = $power.percent
                reqId          = $reqId
            }
        }
        elseif ($action -eq "set_brightness") {
            $applied = Set-DisplayBrightness -level ([int]$msg.brightness)
            Send-NativeResponse @{
                status     = "ok"
                applied    = $applied
                brightness = [int]$msg.brightness
                reqId      = $reqId
            }
        }
        elseif ($action -eq "set_wallpaper") {
            $applied = Set-DesktopWallpaper -path ([string]$msg.path)
            Send-NativeResponse @{
                status  = "ok"
                applied = $applied
                reqId   = $reqId
            }
        }
        elseif ($action -eq "set_theme") {
            $targetMode = $msg.mode
            $currentApps = 1
            try {
                $prop = Get-ItemProperty -Path $regKey -ErrorAction SilentlyContinue
                if ($null -ne $prop.AppsUseLightTheme) { $currentApps = [int]$prop.AppsUseLightTheme }
            } catch {}

            $newLightVal = 1
            if ($targetMode -eq "toggle") {
                $newLightVal = if ($currentApps -eq 1) { 0 } else { 1 }
            } elseif ($targetMode -eq "dark") {
                $newLightVal = 0
            } else {
                $newLightVal = 1
            }

            Set-ItemProperty -Path $regKey -Name "AppsUseLightTheme" -Value $newLightVal -Type DWord -Force

            if ($null -eq $msg.syncSystem -or $msg.syncSystem -eq $true) {
                Set-ItemProperty -Path $regKey -Name "SystemUsesLightTheme" -Value $newLightVal -Type DWord -Force
            }

            if ($msg.accentColor) {
                $tb = if ($null -ne $msg.titleBarAccent) { [bool]$msg.titleBarAccent } else { $true }
                Set-WindowsAccent -hexColor $msg.accentColor -titleBar $tb
            }

            $brightnessApplied = $false
            if ($null -ne $msg.brightness) {
                $brightnessApplied = Set-DisplayBrightness -level ([int]$msg.brightness)
            }

            $wallpaperApplied = $false
            if ($msg.wallpaperPath) {
                $wallpaperApplied = Set-DesktopWallpaper -path ([string]$msg.wallpaperPath)
            }

            Notify-ThemeChange

            $finalMode = if ($newLightVal -eq 1) { "light" } else { "dark" }
            $currSysLight = 1
            try {
                $currSysLight = [int](Get-ItemProperty -Path $regKey -ErrorAction SilentlyContinue).SystemUsesLightTheme
            } catch {}

            Send-NativeResponse @{
                status               = "ok"
                version              = $HOST_VERSION
                mode                 = $finalMode
                appsUseLightTheme    = $newLightVal
                systemUsesLightTheme = $currSysLight
                brightnessApplied    = $brightnessApplied
                wallpaperApplied     = $wallpaperApplied
                reqId                = $reqId
            }
        }
        elseif ($action -eq "check_browsers") {
            $statuses = @{}
            foreach ($id in $browserRegPaths.Keys) {
                $statuses[$id] = (Test-Path $browserRegPaths[$id])
            }
            Send-NativeResponse @{
                status   = "ok"
                version  = $HOST_VERSION
                browsers = $statuses
                reqId    = $reqId
            }
        }
        elseif ($action -eq "register_browser") {
            $bid = $msg.browserId
            $enable = [bool]$msg.register
            if ($browserRegPaths.ContainsKey($bid)) {
                $path = $browserRegPaths[$bid]
                if ($enable) {
                    $manifestPath = Get-ManifestPath
                    if (-not (Test-Path $path)) {
                        New-Item -Path $path -Force | Out-Null
                    }
                    Set-ItemProperty -Path $path -Name "(default)" -Value $manifestPath -Force
                } else {
                    if (Test-Path $path) {
                        Remove-Item -Path $path -Force -ErrorAction SilentlyContinue
                    }
                }
                Send-NativeResponse @{
                    status     = "ok"
                    browserId  = $bid
                    registered = (Test-Path $path)
                    reqId      = $reqId
                }
            } else {
                Send-NativeResponse @{
                    status  = "error"
                    message = "Unknown browserId: $bid"
                    reqId   = $reqId
                }
            }
        }
        else {
            Send-NativeResponse @{
                status  = "error"
                message = "Unknown action: $action"
                reqId   = $reqId
            }
        }
    } catch {
        Send-NativeResponse @{
            status  = "error"
            message = $_.Exception.Message
            reqId   = $reqId
        }
    }
}
