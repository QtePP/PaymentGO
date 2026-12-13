#!/bin/zsh
set -e
cd "$(dirname "$0")"
./paymentgo -serve &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT INT TERM
for i in {1..30}; do
  kill -0 "$pid" 2>/dev/null || { wait "$pid"; exit 1; }
  if [[ "$(curl --noproxy '*' -fsS http://127.0.0.1:48628/api/live 2>/dev/null)" == "PaymentGo-Review/3" ]]; then
    open "http://127.0.0.1:48628"
    break
  fi
  sleep 0.2
done
wait "$pid"
