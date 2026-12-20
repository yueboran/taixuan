@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 拾卷 - 独立服务
if exist "runtime\node.exe" (
  "runtime\node.exe" integration\host.cjs
) else (
  node integration\host.cjs
)
if errorlevel 1 pause
