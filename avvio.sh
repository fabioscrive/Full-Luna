#!/bin/bash
# Avvia Full-Luna! in X11, che funziona sia nel desktop sia in Modalità Gioco (tramite XWayland).
# Se la grafica va in crash l'app esce con codice 75: la si riavvia in una modalità più prudente.
# Lo script resta attivo, così Steam non crede che il gioco sia finito.
BIN="$(dirname "$(readlink -f "$0")")/full-luna-bin"
stop=0; pid=
trap 'stop=1; [ -n "$pid" ] && kill -TERM "$pid" 2>/dev/null' TERM INT HUP
for n in 1 2 3 4; do
  "$BIN" --ozone-platform=x11 "$@" & pid=$!
  wait "$pid"; code=$?
  while kill -0 "$pid" 2>/dev/null; do wait "$pid"; code=$?; done
  [ "$code" = 75 ] && [ "$stop" = 0 ] || break
done
exit "$code"
