@echo off
setlocal enabledelayedexpansion

echo =======================================================
echo  Chrome Appearance Controller v2.0 - Native Host Setup
echo =======================================================
echo.

set "SCRIPT_DIR=%~dp0"
if "%SCRIPT_DIR:~-1%"=="\" set "SCRIPT_DIR=%SCRIPT_DIR:~0,-1%"

set "HOST_JSON=%SCRIPT_DIR%\com.appearance.switcher.json"
set "LAUNCHER_BAT=%SCRIPT_DIR%\host_launcher.bat"
set "JSON_PATH=%LAUNCHER_BAT:\=\\%"

set "STORE_ID=%~1"
if "%STORE_ID%"=="" (
    if exist "%SCRIPT_DIR%\webstore_id.txt" (
        set /p STORE_ID=<"%SCRIPT_DIR%\webstore_id.txt"
    )
)

echo [1/3] Generating host manifest v2.0.0 with absolute path...
(
  echo {
  echo   "name": "com.appearance.switcher",
  echo   "description": "Chrome Appearance Controller v2.0 Native Host",
  echo   "path": "!JSON_PATH!",
  echo   "type": "stdio",
  echo   "allowed_origins": [
  echo     "chrome-extension://pmemlchnjmekopkkmjbbhfcfbmpbkclo/",
  echo     "chrome-extension://giipkopljmnjmlkecknneemdkobcapnk/"
  if not "!STORE_ID!"=="" (
    if not "!STORE_ID!"=="giipkopljmnjmlkecknneemdkobcapnk" (
      echo     ,"chrome-extension://!STORE_ID!/"
    )
  )
  echo   ]
  echo }
) > "%HOST_JSON%"

echo [2/3] Registering host in Windows Registry (Chrome + Edge)...
REG ADD "HKCU\Software\Google\Chrome\NativeMessagingHosts\com.appearance.switcher" /ve /t REG_SZ /d "%HOST_JSON%" /f >nul
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Failed to write Chrome registry key!
    pause
    exit /b 1
)
REG ADD "HKCU\Software\Microsoft\Edge\NativeMessagingHosts\com.appearance.switcher" /ve /t REG_SZ /d "%HOST_JSON%" /f >nul

echo [3/3] Verifying Native Host registry entry...
REG QUERY "HKCU\Software\Google\Chrome\NativeMessagingHosts\com.appearance.switcher"

echo.
echo =======================================================
echo  [SUCCESS] Native Host v2.0.0 registered successfully!
echo  Chrome can now communicate over persistent IPC.
echo =======================================================
echo.
pause
