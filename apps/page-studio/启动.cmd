@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 拾卷 - 独立服务
if not exist "runtime\node.exe" (
  echo 找不到随附的运行时。请完整解压应用后再启动。
  pause
  exit /b 1
)
"runtime\node.exe" integration\host.cjs
if errorlevel 1 pause
