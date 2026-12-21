@echo off
setlocal
cd /d "%~dp0"

set "ADB=%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe"
set "EMU=%LOCALAPPDATA%\Android\Sdk\emulator\emulator.exe"

echo [1/3] Don dep cong 3000 / 8081 neu con tien trinh cu...
for %%P in (3000 8081) do (
  for /f "tokens=5" %%A in ('netstat -ano ^| findstr /R /C:":%%P .*LISTENING"') do (
    taskkill /F /PID %%A >nul 2>&1
  )
)

echo [2/3] Kiem tra thiet bi / Android Emulator...
"%ADB%" start-server >nul 2>&1
"%ADB%" devices | findstr /R /C:"device$" >nul
if errorlevel 1 (
  echo Chua thay thiet bi. Dang khoi dong Android Emulator Medium_Phone...
  start "" "%EMU%" -avd Medium_Phone
  "%ADB%" wait-for-device
  echo Cho emulator khoi dong xong...
  timeout /t 8 /nobreak >nul
)

echo [3/3] Khoi dong Firestore Emulator + API (3000) + Metro (8081) + Android App...
call npm run demo:emulator
if errorlevel 1 (
  echo.
  echo Co loi khi chay demo:emulator.
  pause
)
