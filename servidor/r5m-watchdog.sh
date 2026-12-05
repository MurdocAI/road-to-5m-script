#!/bin/bash
# r5m-watchdog — vigilante do script Scoremer (Road to 5M) no servidor.
# Faz sozinho o que já sabemos que resolve:
#   1) sem sessão do manu            -> abre a sessão (= login no Windows App; o Chrome abre sozinho pelo autostart)
#   2) script sem sinal de vida 5 min -> fecha a sessão e abre outra (= logout/login)
#   3) continua sem sinal depois do 2 -> reinicia o servidor (= reinício pela Hetzner)
# Limites: máx. 3 logouts/logins e 1 reinício por 6 h; depois disso só regista (o Healthchecks avisa).
# Segredos (só o root lê): /root/.r5m/manu_pw (password do manu) e /root/.r5m/hc_key (chave read-only do Healthchecks).
set -u
USER_NAME=manu
CHECK_NAME="${R5M_CHECK_NAME:-Schedule}"
STALE=300          # 5 min sem ping = parado
WAIT_AFTER=720     # depois de uma ação, espera 12 min antes de decidir outra
WIN=21600          # janela dos limites: 6 h
MAX_A=3; MAX_B=1
DIR=/root/.r5m; STATE=/var/lib/r5m; ACT=$STATE/actions.log
DRY="${R5M_DRY:-0}"   # R5M_DRY=1 → só diz o que faria
mkdir -p "$STATE"; touch "$ACT"
log(){ echo "r5m-watchdog: $*"; logger -t r5m-watchdog -- "$*" 2>/dev/null || true; }
# aviso no Telegram (opcional): /root/.r5m/tg_token e /root/.r5m/tg_chat
tg(){
  [ -s "$DIR/tg_token" ] && [ -s "$DIR/tg_chat" ] || return 0
  [ "$DRY" = 1 ] && { log "[DRY] Telegram: $*"; return 0; }
  curl -s -m 15 -o /dev/null "https://api.telegram.org/bot$(tr -d ' \n' < "$DIR/tg_token")/sendMessage" \
    --data-urlencode "chat_id=$(tr -d ' \n' < "$DIR/tg_chat")" --data-urlencode "text=[servidor] 🛠 Vigilante: $*" || true
}
now=$(date +%s)
count(){ awk -v t=$((now-WIN)) -v k="$1" '$1>=t && $2==k' "$ACT" | wc -l; }
last_epoch(){ awk -v k="$1" '$2==k{e=$1} END{print e+0}' "$ACT"; }
record(){ echo "$now $1" >> "$ACT"; }
run(){ if [ "$DRY" = 1 ]; then log "[DRY] $*"; else "$@"; fi; }

session_up(){ pgrep -u "$USER_NAME" -x xfce4-session >/dev/null; }
start_session(){
  run bash -c "xrdp-sesrun -F 0 -g 1440x900 -b 24 $USER_NAME < $DIR/manu_pw"
}
stop_session(){
  run pkill -TERM -u "$USER_NAME" -x xfce4-session
  for i in $(seq 1 30); do session_up || break; sleep 1; done
  run pkill -TERM -u "$USER_NAME" -f /opt/google/chrome
  sleep 5
  run pkill -KILL -u "$USER_NAME" -f /opt/google/chrome
  sleep 2
}

# 0) reinício preventivo diário (timer r5m-diario, 06:30): logout/login programado
if [ "${1:-}" = "--diario" ]; then
  log "reinício preventivo diário → LOGOUT/LOGIN do $USER_NAME"; record D; stop_session; start_session; exit 0
fi

# 1) sem sessão → abrir (logo após o arranque ou depois de um logout)
if ! session_up; then
  # não abrir 2 vezes seguidas em menos de 3 min
  if [ $((now - $(last_epoch L))) -lt 180 ]; then log "sem sessão, abertura recente — aguarda"; exit 0; fi
  log "sem sessão do $USER_NAME → abre sessão (login)"; record L; tg "não havia sessão aberta no servidor → abri uma (login automático). O Chrome arranca sozinho no Scoremer."; start_session; exit 0
fi

# 2) idade do último sinal de vida (Healthchecks, chave só de leitura)
age=$(python3 - "$DIR/hc_key" "$CHECK_NAME" <<'PY'
import sys, json, urllib.request, datetime
key=open(sys.argv[1]).read().strip(); name=sys.argv[2]
r=urllib.request.Request('https://healthchecks.io/api/v3/checks/', headers={'X-Api-Key': key})
d=json.load(urllib.request.urlopen(r, timeout=20))
c=[x for x in d.get('checks',[]) if x.get('name')==name] or d.get('checks',[])
lp=c[0].get('last_ping') if c else None
if not lp: print(-1); sys.exit()
t=datetime.datetime.fromisoformat(lp.replace('Z','+00:00'))
print(int((datetime.datetime.now(datetime.timezone.utc)-t).total_seconds()))
PY
) || { log "não consegui ler o Healthchecks — não faço nada"; exit 0; }
[ "$age" -lt 0 ] 2>/dev/null && { log "Healthchecks sem último ping — não faço nada"; exit 0; }

[ "$DRY" = 1 ] && log "[DRY] último sinal de vida há ${age}s (limite ${STALE}s)"
if [ "$age" -lt "$STALE" ]; then exit 0; fi   # tudo bem

lastA=$(last_epoch A); lastB=$(last_epoch B); lastL=$(last_epoch L); lastD=$(last_epoch D)
lastAny=$(( lastA > lastB ? lastA : lastB )); lastAny=$(( lastAny > lastL ? lastAny : lastL )); lastAny=$(( lastAny > lastD ? lastAny : lastD ))
if [ $((now - lastAny)) -lt "$WAIT_AFTER" ]; then log "sem sinal há ${age}s, ação recente — aguarda"; exit 0; fi

# 3) logout/login já tentado nos últimos 30 min e continua parado → reinício
if [ $((now - lastA)) -lt 1800 ] && [ "$(count B)" -lt "$MAX_B" ]; then
  log "sem sinal há ${age}s depois de logout/login → REINICIA o servidor"; record B; tg "script sem sinal de vida há $((age/60)) min, mesmo depois do logout/login → vou REINICIAR o servidor."; run systemctl reboot; exit 0
fi
if [ "$(count A)" -lt "$MAX_A" ]; then
  log "sem sinal há ${age}s → LOGOUT/LOGIN do $USER_NAME"; record A; tg "script sem sinal de vida há $((age/60)) min → fiz logout/login automático da sessão."; stop_session; start_session; exit 0
fi
log "sem sinal há ${age}s, limites atingidos (${MAX_A} logouts / ${MAX_B} reinício em 6 h) — só regista"
if [ $((now - $(last_epoch X))) -gt 3600 ]; then record X; tg "⚠️ script continua parado ($((age/60)) min) e já usei os limites (${MAX_A} logouts + ${MAX_B} reinício em 6 h). Precisa de ti."; fi
