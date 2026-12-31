@echo off
setlocal
cd /d "%~dp0"
if not exist node_modules\vite\package.json (
  call npm.cmd ci
  if errorlevel 1 goto fail
)
if not exist dist\index.html (
  call npm.cmd run build
  if errorlevel 1 goto fail
)
echo Starting CivicLens AI at http://127.0.0.1:5050/?demo=1
start "" "http://127.0.0.1:5050/?demo=1"
call npm.cmd start
pause
exit /b
:fail
echo Setup failed. Review the error above.
pause
exit /b 1
