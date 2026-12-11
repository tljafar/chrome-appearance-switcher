@echo off
echo =======================================================
echo  Chrome Appearance Controller v2.0 - Native Host Uninstaller
echo =======================================================
echo.

echo Removing HKCU NativeMessagingHosts entries (Chrome, Edge, Brave, Arc)...
REG DELETE "HKCU\Software\Google\Chrome\NativeMessagingHosts\com.appearance.switcher" /f >nul 2>&1
REG DELETE "HKCU\Software\Microsoft\Edge\NativeMessagingHosts\com.appearance.switcher" /f >nul 2>&1
REG DELETE "HKCU\Software\BraveSoftware\Brave-Browser\NativeMessagingHosts\com.appearance.switcher" /f >nul 2>&1
REG DELETE "HKCU\Software\Arc\NativeMessagingHosts\com.appearance.switcher" /f >nul 2>&1

set "INSTALL_DIR=%USERPROFILE%\.chrome-appearance-switcher"
if exist "%INSTALL_DIR%" (
    echo Removing %INSTALL_DIR%...
    rmdir /s /q "%INSTALL_DIR%"
)

echo.
echo [SUCCESS] Native Host unregistered and cleaned up.
echo.
pause
