@echo off
setlocal
cd /d "%~dp0"
title Canine Lens - Dog Breed Classification System

if exist ".venv\Scripts\activate.bat" (
    call ".venv\Scripts\activate.bat"
) else if exist "venv\Scripts\activate.bat" (
    call "venv\Scripts\activate.bat"
) else (
    echo No virtual environment found. Creating venv...
    python -m venv venv
    if errorlevel 1 goto setup_failed
    call "venv\Scripts\activate.bat"
    if errorlevel 1 goto setup_failed
    echo Installing requirements...
    python -m pip install -r requirements.txt
    if errorlevel 1 goto setup_failed
)

dir /b /a-d "*.keras" >nul 2>&1
if errorlevel 1 echo WARNING: No .keras model file was found in "%~dp0".

dir /b /a-d "*.json" >nul 2>&1
if errorlevel 1 echo WARNING: No .json breed-list file was found in "%~dp0".

python -c "import waitress" >nul 2>&1
if errorlevel 1 (
    echo Installing Waitress production server...
    python -m pip install --quiet waitress
    if errorlevel 1 goto setup_failed
)

echo.
echo CanineLens is ready:
echo   Local: http://127.0.0.1:5000
set "FOUND_LAN="
for /f "usebackq delims=" %%A in (`powershell -NoProfile -Command "Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } | Select-Object -ExpandProperty IPAddress"`) do (
    echo   LAN:   http://%%A:5000
    set "FOUND_LAN=1"
)
if not defined FOUND_LAN echo   LAN:   no local IPv4 address detected

echo Opening Canine Lens in your browser in 3 seconds...
start "" /b powershell.exe -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 3; Start-Process 'http://127.0.0.1:5000'"
echo Starting Waitress with 4 worker threads...
waitress-serve --host=0.0.0.0 --port=5000 --threads=4 app:app
echo.
echo CanineLens has stopped. Check any errors above.
pause
exit /b

:setup_failed
echo.
echo ERROR: Virtual environment setup or dependency installation failed.
pause
exit /b 1
