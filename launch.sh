#!/bin/bash
# Starts Full-Luna! on X11, which works both on the desktop and in Gaming Mode (through XWayland).
# If graphics crash, the app exits with code 75 or dies suddenly (signal):
# it is restarted in a safer mode. Never if it was closed by Steam or by the user.
# The script keeps running, so Steam does not think the game has ended.
BIN="$(dirname "$(readlink -f "$0")")/full-luna-bin"
stop=0; pid=
export FULL_LUNA_T0="$(date +%s%3N)"
stop_app() {
  stop=1; [ -n "$pid" ] || return
  kill -TERM "$pid" 2>/dev/null
  # if it is still there after 4 seconds, force it
  ( trap '' TERM INT HUP; for i in $(seq 40); do kill -0 "$pid" 2>/dev/null || exit; sleep 0.1; done; kill -KILL "$pid"; pkill -KILL -u "$(id -u)" -f "^$BIN" 2>/dev/null ) &
}
trap stop_app TERM INT HUP
for n in 1 2 3 4; do
  "$BIN" --ozone-platform=x11 "$@" & pid=$!
  wait "$pid"; code=$?
  while kill -0 "$pid" 2>/dev/null; do wait "$pid"; code=$?; done
  [ "$stop" = 0 ] || break
  case "$code" in
    75) unset FULL_LUNA_CRASH ;;
    132|133|134|135|139) export FULL_LUNA_CRASH=1 ;;
    *) break ;;
  esac
done
pkill -KILL -u "$(id -u)" -f "^$BIN" 2>/dev/null          # nothing may stay alive, or Steam thinks the game is still running
rm -f "${XDG_CONFIG_HOME:-$HOME/.config}/Full-Luna/running"   # the console did not freeze
exit "$code"
