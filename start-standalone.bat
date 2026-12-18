@echo off
chcp 65001 >nul
cd /d "%~dp0"

if not exist node_modules (
  echo Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo Install failed.
    pause
    exit /b 1
  )
)

echo Building BD2 asset browser (React + Vite + TS)...
call npm run build
if errorlevel 1 (
  echo Build failed.
  pause
  exit /b 1
)

echo Opening BD2 asset browser (browser-only, no server)...
echo Resources are cached in this browser's IndexedDB.
echo.

start "" "%~dp0dist\index.html"

echo.
echo If the page did not open, double-click dist\index.html manually.
pause
