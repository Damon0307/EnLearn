@echo off
chcp 65001 >nul
setlocal

cd /d "%~dp0"

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo 未检测到 Node.js。
  echo 请先安装 Node.js ^(LTS 18+^):
  echo   - 官网下载: https://nodejs.org/
  echo   - PowerShell 命令: winget install OpenJS.NodeJS.LTS
  pause
  exit /b 1
)

where npm >nul 2>nul
if %errorlevel% neq 0 (
  echo 未检测到 npm。
  echo 请先安装或重新安装 Node.js ^(LTS 18+^):
  echo   - 官网下载: https://nodejs.org/
  echo   - PowerShell 命令: winget install OpenJS.NodeJS.LTS
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo 首次启动，正在安装项目依赖...
  call npm install
  if %errorlevel% neq 0 (
    echo 依赖安装失败，请检查网络连接或 Node.js 环境后重试。
    pause
    exit /b 1
  )
)

echo 正在启动 EnLearn 研发英语工作台并自动打开浏览器...
call npm run dev -- --open
pause
