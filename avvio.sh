#!/bin/bash
# Avvia Full-Luna! in X11, che funziona sia nel desktop sia in Modalità Gioco (tramite XWayland).
# Se la grafica va in crash l'app esce con codice 75, oppure cade di colpo (segnale):
# la si riavvia in una modalità più prudente. Mai se è stata chiusa da Steam o dall'utente.
# Lo script resta attivo, così Steam non crede che il gioco sia finito.
BIN="$(dirname "$(readlink -f "$0")")/full-luna-bin"
stop=0; pid=
export FULL_LUNA_T0="$(date +%s%3N)"
chiudi() {
  stop=1; [ -n "$pid" ] || return
  kill -TERM "$pid" 2>/dev/null
  # se dopo 4 secondi e' ancora li', si forza
  ( trap '' TERM INT HUP; sleep 4; kill -0 "$pid" 2>/dev/null || exit; kill -KILL "$pid"; pkill -KILL -u "$(id -u)" -f "^$BIN" 2>/dev/null ) &
}
trap chiudi TERM INT HUP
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
pkill -KILL -u "$(id -u)" -f "^$BIN" 2>/dev/null          # nessun pezzo deve restare vivo, o Steam crede che il gioco continui
rm -f "${XDG_CONFIG_HOME:-$HOME/.config}/Full-Luna/in-corso"   # la console non si è bloccata
exit "$code"
