@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 goto :no_node

where npm >nul 2>nul
if errorlevel 1 goto :no_node

if exist "node_modules\.bin\vite.cmd" goto :run_dev
echo [EnLearn] First run detected. Installing dependencies (npm install)...
call npm install
if errorlevel 1 goto :install_failed

:run_dev
echo [EnLearn] Starting dev server and opening browser...
call npm run dev -- --open
if errorlevel 1 goto :run_failed
goto :eof

:no_node
echo [EnLearn] Node.js or npm was not found.
echo Please install Node.js LTS (18+): https://nodejs.org/
echo Or run in PowerShell: winget install OpenJS.NodeJS.LTS
pause
exit /b 1

:install_failed
echo [EnLearn] npm install failed. Please check your network and retry.
pause
exit /b 1

:run_failed
echo [EnLearn] Dev server exited with an error.
pause
exit /b 1
