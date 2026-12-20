#!/bin/sh
set -eu
export DISPLAY=:99
Xvfb "$DISPLAY" -screen 0 1440x1000x24 -nolisten tcp &
xvfb_pid=$!
trap 'kill "$xvfb_pid" 2>/dev/null || true' EXIT
for i in $(seq 1 100); do
  if xdpyinfo -display "$DISPLAY" >/dev/null 2>&1; then break; fi
  sleep 0.1
done
xdpyinfo -display "$DISPLAY" >/dev/null
fluxbox >/tmp/fluxbox.log 2>&1 &
x11vnc -display "$DISPLAY" -localhost -nopw -forever -shared -rfbport 5900 >/tmp/x11vnc.log 2>&1 &
websockify --web=/usr/share/novnc 6080 localhost:5900 >/tmp/novnc.log 2>&1 &
node /app/apps/page-studio/integration/host.cjs >/tmp/studio.log 2>&1 &
node /app/apps/browser-runtime/server.cjs &
agent_pid=$!
trap 'kill "$agent_pid" "$xvfb_pid" 2>/dev/null || true' INT TERM EXIT
wait "$agent_pid"
