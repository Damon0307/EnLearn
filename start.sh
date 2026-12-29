#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "未检测到 Node.js 或 npm。"
  echo "请先安装 Node.js (LTS 18+):"
  echo "  - 官网下载: https://nodejs.org/"
  echo "  - macOS Homebrew: brew install node"
  exit 1
fi

if [ ! -x "node_modules/.bin/vite" ]; then
  echo "首次启动或依赖不完整，正在安装项目依赖..."
  npm install
fi

echo "正在启动 EnLearn 研发英语工作台并自动打开浏览器..."
exec npm run dev -- --open
