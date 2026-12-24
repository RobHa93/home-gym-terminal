@echo off
rem Startet LiftShift unter Windows. Funktioniert auch, wenn Node.js noch nicht im Suchpfad ist.
setlocal
cd /d "%~dp0"
set "PATH=%ProgramFiles%\nodejs;%PATH%"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js fehlt. Bitte Version 26 oder neuer von https://nodejs.org installieren.
  pause
  exit /b 1
)

if not exist node_modules call npm.cmd ci
if errorlevel 1 goto failed
call npm.cmd run build
if errorlevel 1 goto failed

echo.
echo Im Browser oeffnen: http://localhost:3000   (Beenden mit Strg+C)
echo.
call npm.cmd start
if errorlevel 1 goto failed
exit /b 0

:failed
echo.
echo Der Start ist fehlgeschlagen, siehe Meldung oben.
pause
exit /b 1
