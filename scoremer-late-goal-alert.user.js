// ==UserScript==
// @name         Scoremer – Alerta Golo Tardio (Road to 5M)
// @namespace    road-to-5m
// @updateURL    https://raw.githubusercontent.com/MurdocAI/road-to-5m-script/main/scoremer-late-goal-alert.user.js
// @downloadURL  https://raw.githubusercontent.com/MurdocAI/road-to-5m-script/main/scoremer-late-goal-alert.user.js
// @version      3.31
// @description  Lê a lista live completa (lv.scoremer.com) a cada minuto; alerta Telegram quando um jogo cumpre as 3 regras. Atualiza-se sozinho a partir do GitHub.
// @match        https://lv.scoremer.com/pt/
// @match        https://lv.scoremer.com/pt/#*
// @match        https://lv.scoremer.com/pt/?*
// @grant        GM_xmlhttpRequest
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_registerMenuCommand
// @grant        unsafeWindow
// @connect      api.telegram.org
// @connect      www.scoremer.com
// @connect      hc-ping.com
// @connect      api.github.com
// @connect      raw.githubusercontent.com
// @connect      127.0.0.1
// @run-at       document-idle
// ==/UserScript==

// ===================== CARREGADOR (v3.20) =====================
// Corre a versão mais recente do código principal (core.js no GitHub), guardada no Tampermonkey.
// Se não houver versão mais recente guardada, ou se não a conseguir correr, corre a versão EMBUTIDA abaixo.
// De 15 em 15 min pergunta ao GitHub se há versão nova (não toca no Scoremer). Se houver, recarrega a página
// UMA vez, num minuto em que nenhum jogo com |AH| >= 1 esteja nas janelas (30–38' / 76–85'), no máximo 45 min depois.
const R5M_CORE_URL = 'https://raw.githubusercontent.com/MurdocAI/road-to-5m-script/main/core.js';
const R5M_EMBED_VER = '3.31';
const r5mVer = code => ((String(code || '').match(/^\/\/ CORE (\d+(?:\.\d+)*)/) || [])[1]) || '';
const r5mCmp = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };
function r5mTg(text) {
  const tok = GM_getValue('tg_token', ''), cid = GM_getValue('chat_id', ''), dev = GM_getValue('device_name', '');
  if (!tok || !cid) return;
  GM_xmlhttpRequest({ method: 'POST', url: `https://api.telegram.org/bot${tok}/sendMessage`, headers: { 'Content-Type': 'application/json' },
    data: JSON.stringify({ chat_id: cid, text: (dev ? '[' + dev + '] ' : '') + text, disable_web_page_preview: true }), onload: () => {}, onerror: () => {} });
}
let r5mRunning = R5M_EMBED_VER, r5mRan = false;
{
  const cached = GM_getValue('core_code', '');
  if (cached && r5mCmp(r5mVer(cached), R5M_EMBED_VER) > 0 && GM_getValue('core_bad', '') !== r5mVer(cached)) {
    try {
      eval('0'); // o navegador deixa correr código descarregado?
      eval(cached);
      r5mRunning = r5mVer(cached); r5mRan = true;
    } catch (e) {
      GM_setValue('core_bad', r5mVer(cached));
      if (GM_getValue('core_err_sent', '') !== r5mVer(cached)) { GM_setValue('core_err_sent', r5mVer(cached)); r5mTg(`⚠️ Atualização automática: não consegui correr a v${r5mVer(cached)} (${String(e).slice(0, 120)}). Continuo na v${R5M_EMBED_VER}.`); }
    }
  }
}
if (GM_getValue('core_announced', '') !== r5mRunning) {
  if (GM_getValue('core_announced', '')) r5mTg(`🔄 Script atualizado automaticamente para v${r5mRunning}.`);
  GM_setValue('core_announced', r5mRunning);
}
let r5mPendingSince = 0;
function r5mCheck() {
  GM_xmlhttpRequest({
    method: 'GET', url: R5M_CORE_URL + '?t=' + Date.now(),
    onload: r => {
      if (r.status !== 200) return;
      const code = r.responseText, v = r5mVer(code);
      if (!v || code.indexOf('(function () {') < 0) return; // ficheiro incompleto: ignora
      if (GM_getValue('core_code', '') !== code) GM_setValue('core_code', code);
      if (r5mCmp(v, r5mRunning) > 0 && GM_getValue('core_bad', '') !== v && !r5mPendingSince) r5mPendingSince = Date.now();
    },
    onerror: () => {}
  });
}
function r5mMaybeReload() {
  if (!r5mPendingSince) return;
  const rows = [...document.querySelectorAll('tr[id^="r"]')];
  if (!rows.length) { // sem lista: só recarrega se for página de ERRO do Scoremer (nunca na verificação da Cloudflare)
    const txt = (document.title || '') + ' ' + (document.body ? document.body.innerText.slice(0, 3000) : '');
    const challenge = /Just a moment|Verify you are human|Performing security verification/i.test(txt) || !!document.querySelector('#challenge-form, iframe[src*="challenges.cloudflare.com"]');
    if (!challenge && /Error code 5\d\d|A timeout occurred|Bad gateway|Web server is down|Service (temporarily )?unavailable/i.test(txt) && Date.now() - r5mPendingSince > 3 * 60000) location.reload();
    return;
  }
  const busy = rows.some(r => {
    const c = r.children; if (!c || c.length < 3) return false;
    const m = parseInt(c[1].textContent); const hc = (c[2].textContent.match(/\(([-+]?\d+(?:\.\d+)?)\)/) || [])[1];
    return hc !== undefined && Math.abs(parseFloat(hc)) >= 1 && ((m >= 30 && m <= 38) || (m >= 76 && m <= 85));
  });
  if (!busy || Date.now() - r5mPendingSince > 45 * 60000) location.reload();
}
setTimeout(r5mCheck, 90 * 1000);
setInterval(r5mCheck, 15 * 60000);
setInterval(r5mMaybeReload, 60 * 1000);
// =============================================================

if (!r5mRan) {
// ----- versão embutida (v3.31) -----
(function () {
  'use strict';

  // ===================== CONFIGURAÇÃO =====================
  const CFG = {
    TELEGRAM_TOKEN: '',     // vazio = usa o token guardado (ou cola-o na caixa que aparece)
    TELEGRAM_CHAT_ID: '',   // vazio = descobre sozinho
    HCAP_MIN: 2.0,          // |handicap inicial| >= 2.0
    CONCEDED_MIN: 2.0,      // pelo menos uma equipa com média de golos sofridos > 2.0
    CONCEDED_MODE: 'all',   // 'all' = últimos 6 jogos (casa+fora, filtro Todos); 'venue' = filtro HA
    LAST_N: 6,
    MIN_GAMES: 6,           // as DUAS equipas têm de ter 6 jogos no histórico
    RECENT_GAMES: 3,        // os últimos 3 jogos de cada equipa…
    RECENT_DAYS: 40,        // …têm de ser dos últimos 40 dias (era 30 até v3.9) (senão: estatística antiga -> exclui)
    NO_GOAL_MIN_1H: 10,     // 1ª parte: sem golo nos últimos 10'
    NO_GOAL_MIN_2H: 15,     // 2ª parte: sem golo nos últimos 15'
    MIN_GOALS: 1,           // pelo menos 1 golo no jogo (0-0 descartado sempre)
    PRESSAO_MIN_PCT: 0,     // (desde v3.9 só INFORMATIVO, não rejeita) ritmo de ataques perigosos nos últ.10' >= ritmo nos últ.20' + X% (0 = não abrandou)
    COLLECT: true,          // regista (sem alertar) todos os jogos nas janelas, para procurar padrões
    COLLECT_HCAP_MIN: 1.0,  // …com |handicap| >= 1.0
    STRATS: true,           // estratégias por evento (vermelho, golo de honra, remontada, etc.)
    STRAT_HCAP_MIN: 1.0,    // favorito = |handicap| >= 1.0
    S3_ON: true,            // S3 (amarelos) só nas ligas/taças da lista abaixo (têm mercado de cartões)
    // ids das competições no Scoremer: Premier League 35, LaLiga 36, Serie A 37, Bundesliga 38, Ligue 1 39, Eredivisie 40,
    // Liga Portugal 108, Bélgica 1ª A 1813, Süper Lig 158 | Champions 117, Liga Europa 128, Conference 3483, Supertaça UEFA 699 |
    // FA Cup 184, Taça da Liga ING 1797, Copa del Rey 804, DFB Pokal 206, Coppa Italia 692, Coupe de France 904, Taça de Portugal 185 |
    // Seleções: Liga das Nações 2525, Qualif. Mundial Europa 1823, Qualif. Mundial América do Sul 1375, Mundial 2026 3559, Euro 3560
    S3_LEAGUES: ['35', '36', '37', '38', '39', '40', '108', '1813', '158', '117', '128', '3483', '699', '184', '1797', '804', '206', '692', '904', '185', '2525', '1823', '1375', '3559', '3560'],
    AUTO_FAV: true,         // marca o jogo como favorito no Scoremer (notificações de golo)
    WIN_1H: [32, 37],       // janela de alerta 1ª parte (minuto do jogo)
    WIN_2H: [77, 82],       // janela de alerta 2ª parte
    HOUR_FROM: 8,           // (v3.31, 18/12) volta às 8h–23h — D8 alterada: bloqueio do servidor + verificações Cloudflare de madrugada sem ninguém
    HOUR_TO: 23,            // …até às 23h; resultados e sinal de vida continuam fora de horas
    POLL_SEC: 60,
    SUMMARY_HOUR: 23,       // resumo diário no Telegram às 23:30
    SUMMARY_MIN: 30,
    RESOLVE_MIN: 3,         // de quantos em quantos minutos verifica o resultado dos alertas
    STALE_RELOAD_MIN: 5,    // (v3.11) já não recarrega de 30 em 30 min: só recarrega se a lista de jogos ao vivo parar há X min
    CF_WARN_MIN: 10         // (v3.11) avisa no Telegram (e pára o healthchecks) se a página estiver bloqueada há X min
  };
  // ========================================================

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const pad = n => String(n).padStart(2, '0');
  const now = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };

  function gmGet(url) {
    return new Promise((res, rej) => GM_xmlhttpRequest({
      method: 'GET', url,
      onload: r => (r.status === 200 ? res(r.responseText) : rej(new Error('HTTP ' + r.status))),
      onerror: () => rej(new Error('rede'))
    }));
  }

  // ---------- Telegram ----------
  const TOKEN = () => CFG.TELEGRAM_TOKEN || GM_getValue('tg_token', '');

  async function chatId() {
    const saved = CFG.TELEGRAM_CHAT_ID || GM_getValue('chat_id', '');
    if (saved) return saved;
    try {
      const u = (JSON.parse(await gmGet(`https://api.telegram.org/bot${TOKEN()}/getUpdates`)).result || []).reverse();
      const m = u.find(x => x.message && x.message.chat);
      if (m) { GM_setValue('chat_id', String(m.message.chat.id)); return String(m.message.chat.id); }
    } catch (e) { /* ignora */ }
    return '';
  }

  // v3.29: notificação push da app via o enviador local do servidor (r5m-push, 127.0.0.1:8765).
  // Só se o carregador instalado já tiver '@connect 127.0.0.1' (senão o Tampermonkey abria um pedido de autorização).
  // Não espera resposta e ignora falhas: o Telegram fica exatamente igual.
  const canPush = () => { try { return ((GM_info && GM_info.script && GM_info.script.connects) || []).includes('127.0.0.1'); } catch (e) { return false; } };
  // v3.30: título/corpo em PT + EN (app escolhe pela língua); sem a linha 🔗 do Scoremer (o "[servidor]" só existe no Telegram)
  const H_EN = h => String(h).replace(/(^|\()([12])T\b/g, '$1$2H');
  function push(text, tag, en) {
    if (!canPush()) return false;
    const clean = t => String(t).split('\n').filter(l => !l.startsWith('🔗'));
    const lines = clean(text), le = en ? clean(en) : null;
    try {
      GM_xmlhttpRequest({
        method: 'POST', url: 'http://127.0.0.1:8765/push', timeout: 5000,
        headers: { 'Content-Type': 'application/json', 'X-R5M': '1' },
        data: JSON.stringify(Object.assign({ title: lines[0], body: lines.slice(1).join('\n') }, le ? { title_en: le[0], body_en: le.slice(1).join('\n') } : {}, { tag: String(tag || ''), url: '/#historial' })),
        onload: () => {}, onerror: () => {}, ontimeout: () => {}
      });
    } catch (e) { /* ignora */ }
    return true;
  }

  async function tg(text, tag, en) {
    if (tag !== undefined) push(text, tag, en); // v3.29: só alertas, estratégias e ✅/❌ passam tag
    if (!TOKEN()) { status('Falta o token do Telegram — cola-o na caixa'); return false; }
    const cid = await chatId();
    if (!cid) { status('Sem chat id — manda uma mensagem ao teu bot no Telegram'); return false; }
    return new Promise(res => GM_xmlhttpRequest({
      method: 'POST',
      url: `https://api.telegram.org/bot${TOKEN()}/sendMessage`,
      headers: { 'Content-Type': 'application/json' },
      data: JSON.stringify({ chat_id: cid, text: (GM_getValue('device_name', '') ? '[' + GM_getValue('device_name', '') + '] ' : '') + text, disable_web_page_preview: true }),
      onload: r => res(r.status === 200),
      onerror: () => res(false)
    }));
  }

  // cartões mostrados na linha de cada equipa (atualizam ao vivo)
  function cards(c) {
    const n = (cell, cls) => parseInt((cell.querySelector('span.' + cls) || {}).textContent) || 0;
    return { redH: n(c[2], 'redCard'), redA: n(c[4], 'redCard'), yelH: n(c[2], 'yellowCard'), yelA: n(c[4], 'yellowCard') };
  }

  // ---------- Lista live (lida da página, que se atualiza sozinha) ----------
  function liveList() {
    const out = [];
    for (const r of document.querySelectorAll('tr[id^="r"]')) {
      const c = r.children;
      if (c.length < 6) continue;
      const mm = c[1].textContent.trim().match(/^(\d+)(?:\+\d+)?'/);
      if (!mm) continue; // HT, FT, não iniciado
      const hc = c[2].textContent.match(/\(([-+]?\d+(?:\.\d+)?)\)/);
      if (!hc) continue;
      const sc = c[3].textContent.trim().match(/^(\d+) : (\d+)/);
      const ln = c[4].textContent.match(/\((\d+(?:\.\d+)?)\)/);
      const aH = c[2].querySelector('a'), aA = [...c[4].querySelectorAll('a')].pop();
      const goals = splitEvents(c[5].textContent).filter(isGoal).map(t => parseInt(t));
      out.push({
        id: r.id.slice(1),
        lg: c[0].textContent.trim(),
        lgId: (((c[0].querySelector('a') || {}).pathname || '').match(/-(\d+)$/) || [])[1] || '',
        min: +mm[1],
        home: aH ? aH.textContent.trim() : '?',
        away: aA ? aA.textContent.trim() : '?',
        score: sc ? `${sc[1]}-${sc[2]}` : '?',
        hcap: parseFloat(hc[1]),
        line: ln ? ln[1] : '-',
        last: goals.length ? Math.max(...goals) : null,
        status: c[1].textContent.trim(),
        ...cards(c)
      });
    }
    return out;
  }

  // pedido feito pela própria página (leva os cookies da Cloudflare); se falhar, tenta via Tampermonkey
  // v3.26: a verificação da Cloudflare pode vir com HTTP 200 → reconhecida pelo título / cf_chl_opt e tratada como falha
  // (antes o HTML da verificação era lido como uma página sem golos). Falhas guardadas para o aviso no Telegram (pageWatch).
  const isChallengeHtml = h => /<title>\s*(Just a moment|Um momento)/i.test(h) || /cf_chl_opt/.test(h);
  function pgFail() { const t = Date.now(); if (!GM_getValue('pg_fail_since', 0)) GM_setValue('pg_fail_since', t); GM_setValue('pg_fail_last', t); }
  // v3.27: com HTTP 403 (servidor do Scoremer a recusar o nosso endereço) pára de pedir páginas de jogos durante 60 min
  // e depois faz 1 pedido de teste — insistir todos os minutos pode manter o bloqueio vivo (12/12)
  const PG_PAUSE_MIN = 60;
  async function pageGet(url) {
    if (Date.now() < GM_getValue('pg_block_until', 0)) { pgFail(); throw new Error('páginas de jogo em pausa (403) até ' + new Date(GM_getValue('pg_block_until', 0)).toTimeString().slice(0, 5)); }
    let h = null;
    try {
      const r = await unsafeWindow.fetch(url + (url.includes('?') ? '&' : '?') + '_=' + Date.now(), { credentials: 'include', cache: 'no-store' });
      if (r.status === 403) { GM_setValue('pg_block_until', Date.now() + PG_PAUSE_MIN * 60000); pgFail(); throw Object.assign(new Error('página do jogo bloqueada (HTTP 403) — pausa de ' + PG_PAUSE_MIN + ' min'), { fatal: true }); }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      h = await r.text();
      if (isChallengeHtml(h)) throw new Error('Cloudflare');
    } catch (e) {
      if (e.fatal) throw e;
      try { h = await gmGet(url); } catch (e2) {
        if (/403/.test(e2.message)) GM_setValue('pg_block_until', Date.now() + PG_PAUSE_MIN * 60000);
        pgFail(); throw new Error('página do jogo bloqueada (' + e2.message + ')');
      }
      if (isChallengeHtml(h)) { pgFail(); throw new Error('página do jogo com verificação Cloudflare'); }
    }
    GM_setValue('pg_fail_since', 0);
    return h;
  }

  // ---------- Golos ATUALIZADOS (página do jogo, não a lista) ----------
  const splitEvents = t => t.split(/(?<![\d+])(?=\d+(?:\+\d+)?' - )/);
  // v3.19: no Scoremer o ESTADO da linha nos descontos tem "+": "45'+3", "46'+3" (1T) ou "92'+4" (2T); o prolongamento é "97'", "116'" (sem +).
  // Nos EVENTOS (lista e página do jogo) os descontos são "45+2'" / "90+3'" → parseInt dá 45 / 90.
  const inStoppage = st => /^\d+'\s*\+/.test(st);
  // v3.21: golos anulados aparecem como "77' - 4.° Golo - Equipa(Disallowed Goal)" — não contam
  const isGoal = t => /^\d+(?:\+\d+)?' - (?:\d+\.° Golo|\d+º Gol\b)/.test(t) && !/anulad|disallowed|cancel/i.test(t);
  // v3.23: golos NOVOS depois de um registo = os golos (por ordem) a seguir aos `known` que já existiam no registo.
  // Conta-se por NÚMERO de golos e não pelo minuto: a página do jogo às vezes vai 1' à frente da lista
  // (registo aos 77' com o golo dos 78' já no resultado) — antes esse golo contava como novo → falso ✅.
  const newGoalsAfter = (list, regMin, known, get = g => g) => list.slice().sort((a, b) => get(a) - get(b)).slice(Math.max(0, known || 0));
  async function freshGoals(id) {
    const h = await pageGet('https://www.scoremer.com/pt/match_live/' + id);
    const d = new DOMParser().parseFromString(h, 'text/html');
    const t = (d.querySelector('main') || d.body).textContent.replace(/\s+/g, ' ');
    return { goals: splitEvents(t).filter(isGoal).map(x => parseInt(x)), html: h };
  }

  // ---------- Pressão: séries minuto a minuto dos gráficos da página do jogo ----------
  function chartSeries(h) {
    const arr = (str, from) => { const i = str.indexOf('[', from); let dd = 0; for (let j = i; j < str.length; j++) { if (str[j] === '[') dd++; else if (str[j] === ']') { dd--; if (!dd) return str.slice(i, j + 1); } } return null; };
    const parts = h.split(/\w+_chart_options\.title\s*=\s*\{\s*"text":\s*"([^"]*)"\s*\}/);
    const out = {};
    for (let i = 1; i < parts.length; i += 2) {
      const title = parts[i].replace(/\s*\d+\s*:\s*\d+\s*$/, '').trim(), body = parts[i + 1];
      const ds = []; let pos = 0;
      while (ds.length < 2) { const k = body.indexOf("'data':", pos); if (k < 0) break; try { ds.push(JSON.parse(arr(body, k)).map(q => [q.x, q.y])); } catch (e) { ds.push([]); } pos = k + 7; }
      out[title] = ds;
    }
    return out; // { 'No Alvo': [casa, fora], 'Fora do Alvo': [...], 'Ataques Perigosos': [...], 'Ataques': [...] }
  }
  const valAt = (pts, t) => { let v = 0; for (const [x, y] of pts || []) if (x <= t) v = y; return v; };
  const sumAt = (pair, t) => (pair || []).reduce((a, pts) => a + valAt(pts, t), 0);
  function pressure(h, m) {
    const c = chartSeries(h);
    const da = c['Ataques Perigosos'];
    if (!da || !da.length || !da[0].length) return null;
    const shots = t => sumAt(c['No Alvo'], t) + sumAt(c['Fora do Alvo'], t);
    const d10 = sumAt(da, m) - sumAt(da, m - 10), d20 = sumAt(da, m) - sumAt(da, m - 20);
    const r10 = d10 / 10, r20 = d20 / 20;
    const team = (pair, i) => (pair && pair[i]) ? pair[i] : [];
    const one = i => { const p = team(da, i); const a10 = valAt(p, m) - valAt(p, m - 10), a20 = valAt(p, m) - valAt(p, m - 20); return { a10, a20, pct: a20 > 0 ? Math.round(((a10 / 10) / (a20 / 20) - 1) * 100) : null, s10: (valAt(team(c['No Alvo'], i), m) - valAt(team(c['No Alvo'], i), m - 10)) + (valAt(team(c['Fora do Alvo'], i), m) - valAt(team(c['Fora do Alvo'], i), m - 10)), ot10: valAt(team(c['No Alvo'], i), m) - valAt(team(c['No Alvo'], i), m - 10) }; };
    return { d10, d20, r10, r20, pct: r20 > 0 ? Math.round((r10 / r20 - 1) * 100) : null, s10: shots(m) - shots(m - 10), s20: shots(m) - shots(m - 20), H: one(0), A: one(1) };
  }

  // ---------- Eventos: vermelhos e cantos (da página do jogo) ----------
  function eventsInfo(h, m, home, away) {
    const d = new DOMParser().parseFromString(h, 'text/html');
    const t = (d.querySelector('main') || d.body).textContent.replace(/\s+/g, ' ');
    const ev = splitEvents(t).filter(e => /^\d+(?:\+\d+)?' - /.test(e));
    const side = e => { const n = e.split(' - ').slice(2).join(' - ').trim().toLowerCase(); const h5 = home.toLowerCase().slice(0, 8), a5 = away.toLowerCase().slice(0, 8); return n.startsWith(h5) ? 'H' : n.startsWith(a5) ? 'A' : '?'; };
    const reds = ev.filter(e => /Cart[aã]o Vermelho|Segundo Amarelo/i.test(e));
    const corners10 = ev.filter(e => /° Canto/.test(e) && parseInt(e) > m - 10);
    return { verm_casa: reds.filter(e => side(e) === 'H').length, verm_fora: reds.filter(e => side(e) === 'A').length, cantos10_casa: corners10.filter(e => side(e) === 'H').length, cantos10_fora: corners10.filter(e => side(e) === 'A').length };
  }

  // ---------- Histórico: golos sofridos + qualidade dos dados ----------
  const parseD = s => { const m = String(s).match(/^(\d\d)\/(\d\d)\/(\d\d)/); return m ? new Date(2000 + +m[1], +m[2] - 1, +m[3]) : null; };
  const daysAgo = d => (d ? Math.round((Date.now() - d.getTime()) / 864e5) : null);
  // v3.27: o histórico das equipas não muda durante o jogo → 1 pedido por jogo (guardado 3 h em memória)
  const concCache = {};
  async function conceded(id) {
    const ck = concCache[id];
    if (ck && Date.now() - ck.t < 3 * 3600000) return ck.v;
    const v = await concededFetch(id);
    concCache[id] = { t: Date.now(), v };
    return v;
  }
  async function concededFetch(id) {
    const h = await pageGet('https://www.scoremer.com/pt/match_statistics/' + id);
    const hid = +(h.match(/home_id\.push\((\d+)\)/) || [])[1];
    const gid = +(h.match(/guest_id\.push\((\d+)\)/) || [])[1];
    if (!hid || !gid) throw new Error('estatísticas sem dados');
    const rows = [...h.matchAll(/race\[\d+\]\s*=\s*(\[[^\n]*?\]);/g)]
      .map(m => { try { return JSON.parse(m[1].replace(/tmp_\w+/g, 'null').replace(/'/g, '"')); } catch (e) { return null; } })
      .filter(r => r && String(r[0]) !== String(id) && !isNaN(parseInt(r[19])) && !isNaN(parseInt(r[20])));
    // r[2]=data 'yy/mm/dd HH:MM', r[4]=id casa, r[7]=id fora, r[19]:r[20]=resultado final
    const calc = (tid, side) => {
      let ms = rows.filter(r => CFG.CONCEDED_MODE === 'venue'
        ? (side === 'H' ? r[4] === tid : r[7] === tid)
        : (r[4] === tid || r[7] === tid));
      ms.sort((a, b) => b[2].localeCompare(a[2]));
      const seen = new Set();
      ms = ms.filter(r => !seen.has(r[0]) && seen.add(r[0])).slice(0, CFG.LAST_N);
      const ga = ms.map(r => (r[4] === tid ? parseInt(r[20]) : parseInt(r[19])));
      const n = ms.length;
      const recentD = n >= CFG.RECENT_GAMES ? daysAgo(parseD(ms[CFG.RECENT_GAMES - 1][2])) : null;
      return {
        n,
        avg: n ? +(ga.reduce((a, b) => a + b, 0) / n).toFixed(2) : null,
        scored: n ? +(ms.map(r => (r[4] === tid ? parseInt(r[19]) : parseInt(r[20]))).reduce((a, b) => a + b, 0) / n).toFixed(2) : null,
        lastDays: n ? daysAgo(parseD(ms[0][2])) : null,       // dias desde o último jogo
        recentDays: recentD,                                   // dias desde o 3º jogo mais recente
        oldestDays: n ? daysAgo(parseD(ms[n - 1][2])) : null   // dias desde o jogo mais antigo usado
      };
    };
    return { H: calc(hid, 'H'), A: calc(gid, 'A') };
  }

  // ---------- Armazenamento (Tampermonkey + cópia na página para a revisão diária) ----------
  const LOG_KEY = 'alert_log', NEAR_KEY = 'near_log', SENT_KEY = 'sent_keys', PEND_KEY = 'pending';
  const getLog = () => GM_getValue(LOG_KEY, []);
  const getNear = () => GM_getValue(NEAR_KEY, []);
  function mirror() {
    try {
      unsafeWindow.localStorage.setItem('r5m_log', JSON.stringify(getLog()));
      unsafeWindow.localStorage.setItem('r5m_near', JSON.stringify(getNear().slice(-500)));
      unsafeWindow.localStorage.setItem('r5m_col', JSON.stringify(GM_getValue('col_log', []).slice(-1500)));
      unsafeWindow.localStorage.setItem('r5m_strat', JSON.stringify(GM_getValue('strat_log', []).slice(-1000)));
      unsafeWindow.localStorage.setItem('r5m_cfg', JSON.stringify({ ver: VER, cfg: { ...CFG, TELEGRAM_TOKEN: undefined, TELEGRAM_CHAT_ID: undefined }, updated: now() }));
    } catch (e) { /* ignora */ }
  }
  function addRow(key, row) { const l = GM_getValue(key, []); l.push(row); GM_setValue(key, key === LOG_KEY ? l : l.slice(-6000)); mirror(); }
  function updRow(key, uid, patch) { const l = GM_getValue(key, []); const r = l.find(x => x.uid === uid); if (r) Object.assign(r, patch); GM_setValue(key, l); mirror(); }

  function exportCSV(rows, name) {
    const cols = [...new Set(rows.flatMap(r => Object.keys(r)))];
    const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [cols.join(','), ...rows.map(r => cols.map(c => esc(r[c])).join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `${name}_${now().slice(0, 10)}.csv`;
    a.click();
  }

  // ---------- Badge de estado ----------
  const badge = document.createElement('div');
  badge.style.cssText = 'position:fixed;bottom:10px;left:10px;z-index:99999;background:#222;color:#fff;font:12px/1.4 Arial;padding:6px 10px;border-radius:4px;opacity:.9;max-width:90vw';
  document.body.appendChild(badge);
  const VER = 'v3.31 · sofridos ' + (CFG.CONCEDED_MODE === 'all' ? 'TODOS' : 'HA');
  const status = t => { badge.textContent = `⚽ Alerta golo tardio (${VER}) — ` + t; };

  // ---------- Caixa para colar o token (só aparece se faltar) ----------
  if (!TOKEN()) {
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;bottom:50px;left:10px;z-index:99999;background:#fff;border:2px solid #222;font:13px Arial;padding:10px;border-radius:4px;width:340px';
    box.innerHTML = '<b>Alerta golo tardio — setup</b><br>Cola aqui o token do bot do Telegram:<br>' +
      '<input id="r5m_tok" type="password" style="width:100%;margin:6px 0;padding:4px">' +
      '<button id="r5m_save" style="padding:4px 10px">Guardar e testar</button> <span id="r5m_msg"></span>';
    document.body.appendChild(box);
    box.querySelector('#r5m_save').onclick = async () => {
      const v = box.querySelector('#r5m_tok').value.trim();
      if (!/^\d+:[\w-]+$/.test(v)) { box.querySelector('#r5m_msg').textContent = 'Token inválido'; return; }
      GM_setValue('tg_token', v);
      const ok = await tg('✅ Teste: script Scoremer ligado.');
      box.querySelector('#r5m_msg').textContent = ok ? 'OK — mensagem enviada!' : 'Falhou — manda "olá" ao bot e tenta de novo';
      if (ok) setTimeout(() => box.remove(), 4000);
    };
  }

  GM_registerMenuCommand('Exportar alertas (CSV)', () => exportCSV(getLog(), 'scoremer_alertas'));
  GM_registerMenuCommand('Exportar quase-alertas (CSV)', () => exportCSV(getNear(), 'scoremer_quase_alertas'));
  GM_registerMenuCommand('Exportar recolha geral (CSV)', () => exportCSV(GM_getValue('col_log', []), 'scoremer_recolha'));
  GM_registerMenuCommand('Exportar estratégias (CSV)', () => exportCSV(GM_getValue('strat_log', []), 'scoremer_estrategias'));
  GM_registerMenuCommand('Enviar resumo de hoje agora', () => sendSummary(true));
  GM_registerMenuCommand('Definir link de monitorização (healthchecks.io)', () => { const v = prompt('Cola o link de ping do healthchecks.io (https://hc-ping.com/...). Deixa vazio para desligar.', GM_getValue('hc_url', '')); if (v !== null) { GM_setValue('hc_url', v.trim()); alert(v.trim() ? 'Monitorização ligada.' : 'Monitorização desligada.'); } });
  GM_registerMenuCommand('Configurar envio de dados (GitHub)', async () => {
    const t = prompt('Cola o token do GitHub (fine-grained, só para o repositório road-to-5m-data). Deixa vazio para desligar.', '');
    if (t === null) return;
    GM_setValue('gh_token', t.trim());
    if (!t.trim()) { alert('Envio para o GitHub desligado.'); return; }
    const n = prompt('Nome deste computador (ex.: servidor ou mac):', GM_getValue('device_name', '') || 'servidor');
    GM_setValue('device_name', String(n || 'servidor').toLowerCase().replace(/[^a-z0-9-]/g, '') || 'servidor');
    alert((await pushDay(ymd(new Date()))) ? `OK — dados de hoje enviados (dados/${ymd(new Date())}_${DEVICE()}.json).` : 'Falhou — verifica o token (permissão Contents: Read and write no repositório road-to-5m-data).');
  });
  GM_registerMenuCommand('Enviar dados de hoje para o GitHub', async () => alert((await pushDay(ymd(new Date()))) ? 'Enviado.' : 'Falhou — configura primeiro o token do GitHub.'));
  GM_registerMenuCommand('Enviar histórico completo para o GitHub', async () => { if (!GM_getValue('gh_token', '')) { alert('Configura primeiro o token do GitHub.'); return; } const r = await pushAll(); alert(`Histórico enviado: ${r.ok}/${r.total} dias.`); });
  GM_registerMenuCommand('Enviar notificação de teste (app)', () => alert(push('🔔 Teste de notificação\nSe vês isto em português, as notificações estão ligadas.', 'teste', '🔔 Notification test\nIf you see this in English, notifications are on.') ? 'Pedido enviado ao enviador local' : 'Sem permissão: falta @connect 127.0.0.1 — atualiza o script no Tampermonkey'));
  GM_registerMenuCommand('Enviar mensagem de teste', async () => alert((await tg('✅ Teste: script Scoremer ligado.')) ? 'Enviado' : 'Falhou — verifica token / mensagem ao bot'));
  GM_registerMenuCommand('Trocar token do Telegram', () => { GM_setValue('tg_token', ''); GM_setValue('chat_id', ''); location.reload(); });
  GM_registerMenuCommand('Limpar log', () => { if (confirm('Apagar todos os alertas guardados?')) { [LOG_KEY, NEAR_KEY, PEND_KEY, 'col_log', 'strat_log', 'strat_pending', 'final_track'].forEach(k => GM_setValue(k, [])); GM_setValue(SENT_KEY, {}); mirror(); } });

  // marca o jogo com ⭐ nos favoritos do Scoremer (só se ainda não estiver)
  function favStar(id) {
    try {
      const fi = document.querySelector(`#r${id} a.fav-icon`);
      if (fi && fi.querySelector('i.fa-star-o')) {
        fi.click();
        setTimeout(() => { if (fi.querySelector('i.fa-star-o')) status('⚠️ não consegui marcar ⭐ no jogo ' + id); }, 3000);
      }
    } catch (e) { /* ignora */ }
  }

  // ---------- Scan ----------
  let errStreak = 0, errWarned = false;
  const scoreSeen = {}, lastChange = {}; // deteta golos pela mudança do resultado entre scans
  let lastList = [];
  const COL_KEY = 'col_log';
  const totalOf = sc => String(sc).split('-').reduce((a, b) => a + (parseInt(b) || 0), 0);

  // Contexto "de campo": favorito, estado do jogo, quem está a atacar, histórico de cada lado
  // v3.28: COBERTURA (só contagem, nenhum pedido novo ao Scoremer) — cada jogo |AH| ≥ COLLECT_HCAP_MIN que entra na janela
  // fica com 1 linha: registado (reg 'S') ou não, com o último motivo. Vai nos dados (`cobertura`) para a revisão medir a % por hora.
  const COV_KEY = 'cov_log';
  function covSet(x, patch) {
    const l = GM_getValue(COV_KEY, []);
    const k = x.id + x.half;
    let r = l.find(e => e.k === k);
    if (!r) { r = { k, t: now(), id: x.id, half: x.half, lg: x.lg, home: x.home, away: x.away, hcap: x.hcap, reg: 'N', motivo: 'ainda não lido' }; l.push(r); }
    if (r.reg !== 'S') Object.assign(r, patch);
    const lim = Date.now() - 4 * 864e5;
    GM_setValue(COV_KEY, l.filter(e => new Date(e.t.replace(' ', 'T')).getTime() > lim));
  }
  const readAt = {}; // v3.27: última leitura da página por jogo+parte
  async function features(x) {
    const fg = await freshGoals(x.id);
    const g = fg.goals;
    if (g.length) x.last = Math.max(x.last ?? 0, ...g);
    x.n0 = Math.max(totalOf(x.score), g.length); // v3.21: golos já existentes no momento do registo
    const pr = pressure(fg.html, x.min);
    const evi = eventsInfo(fg.html, x.min, x.home, x.away);
    let c = null; try { c = await conceded(x.id); } catch (e) { /* sem histórico */ }
    const [gh, ga] = x.score.split('-').map(n => parseInt(n) || 0);
    const fav = x.hcap < 0 ? 'casa' : x.hcap > 0 ? 'fora' : 'nenhum';
    const F = fav === 'fora' ? 'A' : 'H', U = F === 'H' ? 'A' : 'H';
    const diffFav = fav === 'nenhum' ? gh - ga : (F === 'H' ? gh - ga : ga - gh);
    const estado = fav === 'nenhum' ? 'sem favorito' : diffFav >= 2 ? 'fav +2 ou mais' : diffFav === 1 ? 'fav +1' : diffFav === 0 ? 'empate' : 'fav a perder';
    const hist = c ? c : { H: {}, A: {} };
    const f = {
      fav, estado, dif_fav: diffFav, golos_total: gh + ga,
      min_desde_ult_golo: x.last === null ? '' : x.min - x.last,
      golos_esperados_linha: x.line,
      // histórico (últimos 6, Todos)
      sof_casa: hist.H.avg ?? '', sof_fora: hist.A.avg ?? '', marc_casa: hist.H.scored ?? '', marc_fora: hist.A.scored ?? '',
      sof_azarao: hist[U].avg ?? '', marc_fav: hist[F].scored ?? '', sof_fav: hist[F].avg ?? '', marc_azarao: hist[U].scored ?? '',
      jogos_casa: hist.H.n ?? '', jogos_fora: hist.A.n ?? '',
      dias_ult_jogo_casa: hist.H.lastDays ?? '', dias_ult_jogo_fora: hist.A.lastDays ?? '',
      dias_3o_jogo_casa: hist.H.recentDays ?? '', dias_3o_jogo_fora: hist.A.recentDays ?? '',
      dias_jogo_mais_antigo_casa: hist.H.oldestDays ?? '', dias_jogo_mais_antigo_fora: hist.A.oldestDays ?? '',
      // pressão (total e por lado)
      ap10: pr ? pr.d10 : 'n/d', ap20: pr ? pr.d20 : '', ritmo_pct: pr ? pr.pct : '', rem10: pr ? pr.s10 : '', rem20: pr ? pr.s20 : '',
      fav_ap10: pr ? pr[F].a10 : '', fav_ritmo_pct: pr ? pr[F].pct : '', fav_rem10: pr ? pr[F].s10 : '', fav_alvo10: pr ? pr[F].ot10 : '',
      azar_ap10: pr ? pr[U].a10 : '', azar_ritmo_pct: pr ? pr[U].pct : '', azar_rem10: pr ? pr[U].s10 : '', azar_alvo10: pr ? pr[U].ot10 : '',
      fav_quota_ap10_pct: pr && pr.d10 > 0 ? Math.round(pr[F].a10 / pr.d10 * 100) : '',
      ...evi
    };
    return { f, g, pr, c };
  }

  function logRow(key, x, extra, alert, label) {
    const uid = key + x.id + x.half + '_' + Date.now();
    addRow(key, { uid, t: now(), id: x.id, lg: x.lg, home: x.home, away: x.away, half: x.half, min: x.min, score: x.score, hcap: x.hcap, line: x.line, last: x.last ?? '', ...extra, res: '', golo_min: '' });
    addPending({ uid, key, id: x.id, half: x.half, min: x.min, total0: Math.max(totalOf(x.score), x.n0 || 0), t0: Date.now(), alert, label: label || '' });
    addFinal(key, uid, x);
  }

  function onceKey(k) { const sent = GM_getValue(SENT_KEY, {}); if (sent[k]) return false; sent[k] = Date.now(); GM_setValue(SENT_KEY, sent); return true; }

  async function scan() {
    const hr = new Date().getHours();
    const list = liveList();
    lastList = list;
    for (const x of list) {
      if (scoreSeen[x.id] && scoreSeen[x.id] !== x.score) lastChange[x.id] = x.min;
      scoreSeen[x.id] = x.score;
      if (lastChange[x.id] != null) x.last = Math.max(x.last ?? 0, lastChange[x.id]);
    }
    if (hr < CFG.HOUR_FROM || hr >= CFG.HOUR_TO) { status(`fora de horas (${now()}) | a seguir resultados: ${GM_getValue(PEND_KEY, []).length}`); return; }

    const inWin = (m, w) => m >= w[0] && m <= w[1];
    for (const x of list) {
      x.half = inWin(x.min, CFG.WIN_1H) ? '1T' : inWin(x.min, CFG.WIN_2H) ? '2T' : null;
      x.total = totalOf(x.score);
      x.gap = x.half === '1T' ? CFG.NO_GOAL_MIN_1H : CFG.NO_GOAL_MIN_2H;
    }
    const sent = GM_getValue(SENT_KEY, {});
    const inWinList = list.filter(x => x.half);
    for (const k in readAt) if (Date.now() - readAt[k] > 3 * 3600000) delete readAt[k];
    let statErr = '', rej = 0, col = 0;

    for (const x of inWinList) {
      const isCand = Math.abs(x.hcap) >= CFG.HCAP_MIN && !sent[x.id + x.half];
      const wantCol = CFG.COLLECT && Math.abs(x.hcap) >= CFG.COLLECT_HCAP_MIN && !sent['C' + x.id + x.half];
      if (wantCol) covSet(x, {}); // v3.28: conta o jogo (sem pedidos)
      if (!isCand && !wantCol) continue;
      // candidato com golo recente: espera pelo minuto seguinte (só recolhe se estiver a sair da janela)
      if (isCand && !wantCol && x.last !== null && x.min - x.last < x.gap) continue;

      // v3.27: cada jogo é lido no máximo 1 vez em cada 3 min na mesma parte (antes: todos os minutos)
      const rk = x.id + x.half;
      if (Date.now() - (readAt[rk] || 0) < 3 * 60000) continue;
      readAt[rk] = Date.now();
      let F;
      try { F = await features(x); } catch (e) { statErr = 'eventos: ' + e.message; if (wantCol) covSet(x, { motivo: e.message.slice(0, 80) }); continue; }
      const { f, g, pr, c } = F;

      // --- recolha geral (sem alerta) ---
      if (wantCol && g.length >= x.total && onceKey('C' + x.id + x.half)) { col++; logRow(COL_KEY, x, f, false); covSet(x, { reg: 'S', motivo: '' }); }
      else if (wantCol && g.length < x.total) covSet(x, { motivo: 'golo ainda sem minuto na página' });

      if (!isCand) { await sleep(250); continue; }
      // --- regras do alerta ---
      if (x.total < CFG.MIN_GOALS) { rej++; if (onceKey('N' + x.id + x.half)) logRow(NEAR_KEY, x, { motivo: '0-0', ...f }, false); continue; }
      if (g.length < x.total) continue;                         // golo ainda sem minuto
      if (x.last === null || x.min - x.last < x.gap) continue;  // golo recente: tenta no minuto seguinte
      let motivo = '';
      if (!c) motivo = 'sem histórico';
      else if (c.H.n < CFG.MIN_GAMES || c.A.n < CFG.MIN_GAMES) motivo = `histórico < ${CFG.MIN_GAMES} jogos`;
      else if (c.H.recentDays === null || c.A.recentDays === null || c.H.recentDays > CFG.RECENT_DAYS || c.A.recentDays > CFG.RECENT_DAYS) motivo = `estatística antiga (3º jogo > ${CFG.RECENT_DAYS} dias)`;
      else if (!(c.H.avg > CFG.CONCEDED_MIN || c.A.avg > CFG.CONCEDED_MIN)) motivo = `sofridos ≤ ${CFG.CONCEDED_MIN}`;
      if (motivo) { rej++; if (onceKey('N' + x.id + x.half)) logRow(NEAR_KEY, x, { motivo, ...f }, false); await sleep(250); continue; }

      // pressão: só informativa (não rejeita) até haver ≥ 30 casos resolvidos
      const abrandou = !!(pr && pr.r20 > 0 && pr.r10 < pr.r20 * (1 + CFG.PRESSAO_MIN_PCT / 100));
      // --- ALERTA ---
      const link = `https://www.scoremer.com/pt/match_live/${x.id}`;
      const msg = [
        `⚽ GOLO TARDIO · ${x.half} ${x.min}'`,
        `${x.home} ${x.score} ${x.away}`,
        `🏆 ${x.lg}`,
        '',
        `📋 Favorito claro + equipa que sofre muitos golos, sem golo há ${x.min - x.last}' → jogo deve ter mais um golo`,
        `💰 APOSTA: Over ${x.total}.5 golos ${x.half === '1T' ? '1ª parte — mais 1 golo até ao intervalo' : '(jogo) — mais 1 golo até ao fim'}`,
        `⚠️ Confirma odd ≥ 2.0`,
        abrandou ? `⚠️ ABRANDOU: pressão a cair nos últ.10' — observar` : null,
        '',
        `📊 Dados`,
        `• AH inicial ${x.hcap} (fav: ${f.fav}) | linha golos ${x.line} | ${f.estado}`,
        `• Sofridos últ.6: casa ${c.H.avg} / fora ${c.A.avg} | azarão sofre ${f.sof_azarao}, fav marca ${f.marc_fav}`,
        pr ? `• Pressão AP: últ.10' ${pr.d10} vs últ.20' ${pr.d20} (${pr.pct === null ? 'n/d' : (pr.pct >= 0 ? '+' : '') + pr.pct + '%'}) | fav ${f.fav_quota_ap10_pct}% dos AP` : `• ⚠️ Pressão n/d (sem gráficos) — confirma tu`,
        pr ? `• Remates últ.10': fav ${f.fav_rem10} / azarão ${f.azar_rem10}` : null,
        (f.verm_casa || f.verm_fora) ? `• 🟥 Vermelhos: casa ${f.verm_casa} / fora ${f.verm_fora}` : null,
        `• Último golo: ${x.last}' (há ${x.min - x.last}', mín. ${x.gap}')`,
        `🔗 ${link}`
      ].filter(l => l !== null).join('\n');

      const hEn = H_EN(x.half);
      const msgEn = [
        `⚽ LATE GOAL · ${hEn} ${x.min}'`,
        `${x.home} ${x.score} ${x.away}`,
        `🏆 ${x.lg}`,
        '',
        `📋 Clear favourite + team that concedes a lot, no goal for ${x.min - x.last}' → match should have one more goal`,
        `💰 BET: Over ${x.total}.5 goals ${x.half === '1T' ? '1st half — 1 more goal before half-time' : '(match) — 1 more goal before full time'}`,
        `⚠️ Check odds ≥ 2.0`,
        abrandou ? `⚠️ SLOWED DOWN: pressure dropping in the last 10' — watch` : null,
        '',
        `📊 Data`,
        `• Opening AH ${x.hcap} (fav: ${FAV_EN[f.fav] || f.fav}) | goal line ${x.line} | ${ESTADO_EN[f.estado] || f.estado}`,
        `• Conceded last 6: home ${c.H.avg} / away ${c.A.avg} | underdog concedes ${f.sof_azarao}, fav scores ${f.marc_fav}`,
        pr ? `• Pressure (dangerous attacks): last 10' ${pr.d10} vs last 20' ${pr.d20} (${pr.pct === null ? 'n/a' : (pr.pct >= 0 ? '+' : '') + pr.pct + '%'}) | fav ${f.fav_quota_ap10_pct}% of DA` : `• ⚠️ Pressure n/a (no charts) — check yourself`,
        pr ? `• Shots last 10': fav ${f.fav_rem10} / underdog ${f.azar_rem10}` : null,
        (f.verm_casa || f.verm_fora) ? `• 🟥 Red cards: home ${f.verm_casa} / away ${f.verm_fora}` : null,
        `• Last goal: ${x.last}' (${x.min - x.last}' ago, min. ${x.gap}')`
      ].filter(l => l !== null).join('\n');

      if (await tg(msg, x.id, msgEn)) {
        sent[x.id + x.half] = Date.now();
        GM_setValue(SENT_KEY, sent);
        if (CFG.AUTO_FAV) favStar(x.id);
        logRow(LOG_KEY, x, { ...f, abrandou: abrandou ? 'S' : 'N', link, entrei: '', odd: '' }, true, `${x.home} ${x.score} ${x.away} (${x.half} ${x.min}')`);
      }
      await sleep(250);
    }
    const today = now().slice(0, 10);
    status(`último scan ${now().slice(11)} | live ${list.length} | na janela ${inWinList.length} (rej. ${rej}) | alertas hoje ${getLog().filter(r => r.t.startsWith(today)).length} | recolhidos hoje ${GM_getValue(COL_KEY, []).filter(r => r.t.startsWith(today)).length} | a seguir ${GM_getValue(PEND_KEY, []).length}${statErr ? ' | ⚠️ ' + statErr : ''}`);
  }

  // ---------- Resultado automático (houve golo depois do registo?) ----------
  function addPending(p) { const l = GM_getValue(PEND_KEY, []); l.push(p); GM_setValue(PEND_KEY, l); }
  async function resolvePending() {
    const pend = GM_getValue(PEND_KEY, []);
    if (!pend.length) return;
    const keep = [];
    let fetches = 0;
    for (const p of pend) {
      const rowEl = document.querySelector('#r' + p.id);
      const st = rowEl ? rowEl.children[1].textContent.trim() : '';
      const mm = st.match(/^(\d+)/); const curMin = mm ? +mm[1] : null;
      const sc = rowEl ? (rowEl.children[3].textContent.trim().match(/^(\d+) : (\d+)/) || []) : [];
      const curTotal = sc.length ? (+sc[1] + +sc[2]) : null;
      const ageMin = (Date.now() - p.t0) / 60000;
      const increased = curTotal !== null && curTotal > (p.total0 ?? 0);
      if (/^(HT|Int)/i.test(st)) p.sawHT = true;
      // v3.19: descontos da 1.ª parte ("46'+3") ainda são 1.ª parte — só acaba no intervalo
      const halfOver = p.half === '1T'
        ? (!rowEl || /^(HT|Int|FT)/i.test(st) || !!p.sawHT || (curMin !== null && curMin >= 55 && !inStoppage(st)) || ageMin > 75)
        : (!rowEl || /^FT/i.test(st) || ageMin > 50);
      const ambiguous = p.half === '1T' && increased && curMin !== null && curMin >= 46; // golo pode ter sido já na 2ª parte
      // v3.26: guarda o que a LISTA mostrou até ao fim da parte (para fechar sem a página do jogo, se estiver bloqueada)
      if (increased && !p.listEnd) p.everUp = true;
      if (rowEl && (p.half === '1T' ? (/^(HT|Int|FT)/i.test(st) || (curMin !== null && curMin >= 55 && !inStoppage(st))) : /^FT/i.test(st))) p.listEnd = true;
      if (increased && !ambiguous && !p.alert) { updRow(p.key, p.uid, { res: 'S', golo_min: curMin ?? '' }); continue; }
      if (!increased && !halfOver) { keep.push(p); continue; }
      // confirma na página do jogo (minuto exato) — alertas, casos ambíguos e fechos
      if (fetches >= 15) { keep.push(p); continue; }
      fetches++;
      let goals;
      try { goals = (await freshGoals(p.id)).goals; } catch (e) {
        // v3.26: página do jogo indisponível — se a lista acompanhou a parte até ao fim sem o marcador subir e já passaram
        // 2,5 h, fecha N pela lista (um golo anulado nunca faz subir o marcador). Antes ficava à espera sem limite → res vazio.
        if (p.listEnd && !p.everUp && ageMin > 150) {
          updRow(p.key, p.uid, { res: 'N', golo_min: '', res_fonte: 'lista' });
          if (p.alert) await tg(`❌ ⚽ ${p.label}\nSem golo (marcador da lista; página do jogo indisponível) → aposta perde`, p.id, `❌ ⚽ ${H_EN(p.label)}\nNo goal (live score; match page unavailable) → bet loses`);
        } else keep.push(p);
        continue;
      }
      // v3.13: a lista ao vivo atualiza mais depressa do que a página do jogo — usa a fonte com mais golos
      const listGoals = rowEl && rowEl.children[5] ? splitEvents(rowEl.children[5].textContent).filter(isGoal).map(t => parseInt(t)) : [];
      if (listGoals.length > goals.length) goals = listGoals;
      const complete = curTotal === null || goals.length >= curTotal; // todos os golos do marcador já têm minuto?
      const after = newGoalsAfter(goals, p.min, p.total0 ?? 0).filter(m => p.half === '2T' || m <= 45); // v3.21
      if (after.length) {
        updRow(p.key, p.uid, { res: 'S', golo_min: after[0] });
        if (p.alert) await tg(`✅ ⚽ ${p.label}\nGolo aos ${after[0]}' → aposta ganha`, p.id, `✅ ⚽ ${H_EN(p.label)}\nGoal at ${after[0]}' → bet wins`);
      } else if (!complete && ageMin < 150) {
        keep.push(p); // há golo no marcador ainda sem minuto (página atrasada): espera e volta a tentar — nunca dá ❌ à pressa
      } else if (!complete && increased && !ambiguous) {
        updRow(p.key, p.uid, { res: 'S', golo_min: '' });
        if (p.alert) await tg(`✅ ⚽ ${p.label}\nGolo (minuto por confirmar) → aposta ganha`, p.id, `✅ ⚽ ${H_EN(p.label)}\nGoal (minute to be confirmed) → bet wins`);
      } else if (halfOver) {
        updRow(p.key, p.uid, { res: 'N', golo_min: '' });
        if (p.alert) await tg(`❌ ⚽ ${p.label}\nSem golo → aposta perde`, p.id, `❌ ⚽ ${H_EN(p.label)}\nNo goal → bet loses`);
      } else keep.push(p);
      await sleep(250);
    }
    GM_setValue(PEND_KEY, keep);
  }


  // =================== ESTRATÉGIAS POR EVENTO ===================
  const STRAT_KEY = 'strat_log', SPEND_KEY = 'strat_pending', MSTATE_KEY = 'mstate';
  const STRATS = {
    S1: 'Vermelho no favorito (ainda sem golo dele) → jogo deve ter mais um golo',
    S2: 'Favorito a perder por 3+ (desde antes dos 80\') sem marcar → jogo deve ter mais um golo',
    S3: 'Favorito a perder/empatar e a carregar desde os 80\' → mais um amarelo',
    S4: 'Favorito esteve a perder por 3+ e já está a 1 → jogo deve ter mais um golo',
    S5: 'Favorito a perder por 2 na 1ª parte e fez o 2-1 → mais um golo antes do intervalo',
    S6: '0-0 aos 75\' e o favorito marcou → jogo deve ter mais um golo'
  };
  const STRATS_EN = {
    S1: 'Red card on the favourite (no goal from them yet) → match should have one more goal',
    S2: 'Favourite 3+ down (since before 80\') without scoring → match should have one more goal',
    S3: 'Favourite losing/level and pushing since 80\' → one more yellow',
    S4: 'Favourite was 3+ down and is now 1 behind → match should have one more goal',
    S5: 'Favourite 2 down in the 1st half and made it 2-1 → one more goal before half-time',
    S6: '0-0 at 75\' and the favourite scored → match should have one more goal'
  };
  const STRAT_NAME_EN = { S1: 'Red card on favourite', S2: 'Consolation goal', S3: 'One more yellow', S4: 'Comeback to level', S5: 'Reaction before half-time', S6: 'After the late 1-0' };
  const ESTADO_EN = { 'sem favorito': 'no favourite', 'fav +2 ou mais': 'fav +2 or more', 'fav +1': 'fav +1', 'empate': 'level', 'fav a perder': 'fav losing' };
  const FAV_EN = { casa: 'home', fora: 'away', nenhum: 'none' };
  const STRAT_NAME = { S1: 'Vermelho no favorito', S2: 'Golo de honra', S3: 'Mais um amarelo', S4: 'Remontada até ao empate', S5: 'Reação antes do intervalo', S6: 'Depois do 1-0 tardio' };
  function favView(x) {
    const [gh, ga] = x.score.split('-').map(n => parseInt(n) || 0);
    const F = x.hcap < 0 ? 'H' : 'A';
    return { F, fg: F === 'H' ? gh : ga, ug: F === 'H' ? ga : gh, red: F === 'H' ? x.redH : x.redA, yel: x.yelH + x.yelA };
  }
  async function stratScan(list) {
    if (!CFG.STRATS) return;
    const ms = GM_getValue(MSTATE_KEY, {});
    const sent = GM_getValue(SENT_KEY, {});
    for (const x of list) {
      if (Math.abs(x.hcap) < CFG.STRAT_HCAP_MIN || x.score === '?') continue;
      const v = favView(x), d = v.ug - v.fg;
      const st = ms[x.id] || (ms[x.id] = { maxDef: 0, maxDef1H: 0, z75: false, t: Date.now() });
      st.t = Date.now();
      st.maxDef = Math.max(st.maxDef, d);
      if (x.min <= 45) st.maxDef1H = Math.max(st.maxDef1H, d);
      if (x.min >= 75 && v.fg + v.ug === 0) st.z75 = true;

      const fire = [];
      if (v.red > 0 && v.fg === 0 && x.min < 85) fire.push('S1');
      if (d >= 3 && v.fg === 0 && x.last !== null && x.last < 80 && x.min < 88) fire.push('S2'); // v3.17: o 3.º golo do azarão tem de ser antes dos 80'
      if (st.maxDef >= 3 && d === 1 && x.min < 88) fire.push('S4');
      if (x.min <= 42 && st.maxDef1H >= 2 && d === 1 && v.fg >= 1) fire.push('S5');
      if (st.z75 && v.fg === 1 && v.ug === 0 && x.min < 88) fire.push('S6');
      if (CFG.S3_ON && CFG.S3_LEAGUES.includes(x.lgId) && x.min >= 80 && x.min <= 84 && d >= 0 && !sent['S3' + x.id]) {
        // "a carregar": favorito com >= 60% dos ataques perigosos dos últimos 10' (e pelo menos 6)
        try {
          const fg = await freshGoals(x.id); const pr = pressure(fg.html, x.min);
          if (pr && pr[v.F].a10 >= 6 && pr.d10 > 0 && pr[v.F].a10 / pr.d10 >= 0.6) { x._pr = pr; fire.push('S3'); }
        } catch (e) { /* ignora */ }
      }
      for (const sId of fire) {
        if (sent[sId + x.id]) continue;
        sent[sId + x.id] = Date.now(); GM_setValue(SENT_KEY, sent);
        const fav = v.F === 'H' ? x.home : x.away;
        const extra = sId === 'S3' && x._pr ? `\nFavorito com ${Math.round(x._pr[v.F].a10 / x._pr.d10 * 100)}% dos ataques perigosos nos últ.10' | amarelos até agora: ${v.yel}` : '';
        const cardsTot = x.yelH + x.yelA + x.redH + x.redA;
        const tot = v.fg + v.ug, azar = v.F === 'H' ? x.away : x.home;
        const bet = {
          S3: `Over ${v.yel}.5 cartões amarelos (jogo) — mais 1 amarelo até ao fim (vermelhos não contam)`,
          S5: `Over ${tot}.5 golos 1ª parte — mais 1 golo (qualquer equipa) até ao intervalo`
        }[sId] || `Over ${tot}.5 golos (jogo) — mais 1 golo de qualquer equipa`;
        const msg = [
          `🎯 ${sId} · ${STRAT_NAME[sId]}`,
          `${x.home} ${x.score} ${x.away} | ${x.min}'`,
          `🏆 ${x.lg}`,
          '',
          `📋 ${STRATS[sId]}`,
          `💰 APOSTA: ${bet}`,
          `⚠️ Confirma odd ≥ 2.0`,
          '',
          `📊 Dados`,
          `• Favorito: ${fav} (AH ${x.hcap}) | azarão: ${azar}`,
          `• Cartões: 🟨 ${v.yel} | 🟥 casa ${x.redH} / fora ${x.redA}`,
          extra ? `• ${extra.trim()}` : null,
          `🔗 https://www.scoremer.com/pt/match_live/${x.id}`
        ].filter(l => l !== null).join('\n');
        const betEn = {
          S3: `Over ${v.yel}.5 yellow cards (match) — 1 more yellow before full time (red cards don't count)`,
          S5: `Over ${tot}.5 goals 1st half — 1 more goal (either team) before half-time`
        }[sId] || `Over ${tot}.5 goals (match) — 1 more goal from either team`;
        const msgEn = [
          `🎯 ${sId} · ${STRAT_NAME_EN[sId]}`,
          `${x.home} ${x.score} ${x.away} | ${x.min}'`,
          `🏆 ${x.lg}`,
          '',
          `📋 ${STRATS_EN[sId]}`,
          `💰 BET: ${betEn}`,
          `⚠️ Check odds ≥ 2.0`,
          '',
          `📊 Data`,
          `• Favourite: ${fav} (AH ${x.hcap}) | underdog: ${azar}`,
          `• Cards: 🟨 ${v.yel} | 🟥 home ${x.redH} / away ${x.redA}`,
          sId === 'S3' && x._pr ? `• S3: Favourite with ${Math.round(x._pr[v.F].a10 / x._pr.d10 * 100)}% of dangerous attacks in the last 10' | yellows so far: ${v.yel}` : null
        ].filter(l => l !== null).join('\n');
        if (await tg(msg, x.id, msgEn)) {
          if (CFG.AUTO_FAV) favStar(x.id);
          const uid = sId + x.id + '_' + Date.now();
          addRow(STRAT_KEY, { uid, t: now(), estrategia: sId, id: x.id, lg: x.lg, home: x.home, away: x.away, min: x.min, score: x.score, hcap: x.hcap, fav, red_fav: v.red, amarelos: v.yel, res: '', res_min: '' });
          const pl = GM_getValue(SPEND_KEY, []);
          pl.push({ uid, sId, id: x.id, F: v.F, fg0: v.fg, tot0: v.fg + v.ug, yel0: v.yel, red0: x.redH + x.redA, favName: fav, azarName: azar, t0: Date.now(), label: `🎯 ${sId} · ${x.home} ${x.score} ${x.away} (${x.min}')` });
          addFinal(STRAT_KEY, uid, x, { sId, half: sId === 'S5' ? '1T' : '' });
          GM_setValue(SPEND_KEY, pl);
        }
      }
    }
    for (const k in ms) if (Date.now() - ms[k].t > 6 * 3600e3) delete ms[k];
    GM_setValue(MSTATE_KEY, ms);
  }
  // conta golos e cartões na página do jogo (último recurso antes de dar ❌)
  async function pageCounts(id, maxMin = 90) {
    const fg = await freshGoals(id);
    const d = new DOMParser().parseFromString(fg.html, 'text/html');
    const t = (d.querySelector('main') || d.body).textContent.replace(/\s+/g, ' ');
    const ev = splitEvents(t).filter(e => /^\d+(?:\+\d+)?' - /.test(e));
    return { goals: fg.goals.length, yellows: ev.filter(e => parseInt(e) <= maxMin && /Cart[aã]o Amarelo/i.test(e) && !/anulad|cancel/i.test(e)).length, reds: ev.filter(e => parseInt(e) <= maxMin && /Cart[aã]o Vermelho|Segundo Amarelo/i.test(e) && !/anulad|cancel/i.test(e)).length }; // eventos: descontos "90+3'" → 90 (contam); prolongamento "97'" → 97 (não conta)
  }
  async function stratResolve() {
    const pl = GM_getValue(SPEND_KEY, []);
    if (!pl.length) return;
    const keep = [];
    for (const p of pl) {
      const rowEl = document.querySelector('#r' + p.id);
      const st = rowEl ? rowEl.children[1].textContent.trim() : '';
      const age = (Date.now() - p.t0) / 60000;
      // v3.14: se o jogo não está na lista "ao vivo" (descontos "90+", HT, FT), lê a própria linha
      let x = lastList.find(y => y.id === p.id);
      if (!x && rowEl) {
        const sc = rowEl.children[3].textContent.trim().match(/^(\d+) : (\d+)/), mm = st.match(/^(\d+)/);
        if (sc) x = { id: p.id, score: `${sc[1]}-${sc[2]}`, hcap: p.F === 'H' ? -1 : 1, min: mm ? +mm[1] : (/^(HT|Int)/i.test(st) ? 45 : 999), ...cards(rowEl.children) };
      }
      // v3.19: estado nos descontos = "92'+4" (com +) → ainda é tempo regulamentar. Prolongamento = minuto > 90 SEM + ("97'"), ou ET/Pen.
      const numeric = /^\d+/.test(st);
      if (x && numeric && x.min >= 88) p.seen88 = true;
      const etNow = /\b(ET|AET|Prol\w*|Pen\w*)\b/i.test(st) || (numeric && x && x.min > 90 && !inStoppage(st));
      const regEnd = !!p.seen88 && (!numeric || etNow);
      let hit = false, min = x ? x.min : '', scorer = '';
      if (x) {
        const v = favView(x), anyGoal = p.tot0 !== undefined, tot = v.fg + v.ug; // v3.12: aposta = mais 1 golo de qualquer equipa
        if (p.sId === 'S3') {
          if (!etNow && numeric) { // a lista só serve enquanto é tempo regulamentar; no fim, decide a página do jogo (eventos ≤ 90+x)
            hit = v.yel > p.yel0; // aposta: só amarelos (vermelhos/2.º amarelo não contam na casa de apostas)
            if (p.red0 !== undefined && (x.redH || 0) + (x.redA || 0) > p.red0) p.evento = true; // estatística: houve cartão
          }
        }
        else if (p.sId === 'S5') hit = (anyGoal ? tot > p.tot0 : v.fg > p.fg0) && (x.min <= 45 || inStoppage(st) || /^(HT|Int)/i.test(st)); // v3.19: só golos da 1.ª parte (descontos "46'+3" incluídos)
        else hit = anyGoal ? tot > p.tot0 : v.fg > p.fg0;
        if (hit && p.sId !== 'S3') scorer = v.fg > p.fg0 ? (p.favName || 'favorito') : (p.azarName || 'azarão');
      }
      const over = p.sId === 'S5'
        ? (!rowEl || /^(HT|Int|FT)/i.test(st) || (x && x.min >= 55 && !inStoppage(st)) || age > 40)
        : (!rowEl || /^FT/i.test(st) || age > 120 || (p.sId === 'S3' && regEnd));
      // v3.14: antes de dar ❌, confirma na página do jogo (cartão/golo nos descontos que a lista não mostrou a tempo)
      if (!hit && over && p.sId !== 'S5') {
        try {
          const pc = await pageCounts(p.id);
          if (p.sId === 'S3' ? pc.yellows > p.yel0 : (p.tot0 !== undefined && pc.goals > p.tot0)) { hit = true; min = 'fim'; }
          if (p.sId === 'S3' && p.red0 !== undefined && pc.reds > p.red0) p.evento = true;
        } catch (e) { if (age < 200) { keep.push(p); continue; } }
      }
      const evPatch = p.sId === 'S3' ? { res_evento: hit || p.evento ? 'S' : 'N' } : {};
      if (hit) { updRow(STRAT_KEY, p.uid, { res: 'S', res_min: min, ...evPatch }); await tg(`✅ ${p.label}\n${p.sId === 'S3' ? 'Novo cartão' : 'Golo'} ${min === 'fim' ? 'no fim do jogo' : 'aos ' + min + "'"}${scorer ? ' (' + scorer + ')' : ''} → aposta ganha`, p.id, `✅ ${p.label}\n${p.sId === 'S3' ? 'New card' : 'Goal'} ${min === 'fim' ? 'at the end of the match' : 'at ' + min + "'"}${scorer ? ' (' + scorer + ')' : ''} → bet wins`); }
      else if (over) { updRow(STRAT_KEY, p.uid, { res: 'N', res_min: '', ...evPatch }); await tg(`❌ ${p.label}\n${p.sId === 'S3' ? 'Sem mais amarelos' : 'Sem mais golos'} → aposta perde${p.evento ? '\n(houve vermelho/2.º amarelo: conta na estatística, não na aposta)' : ''}`, p.id, `❌ ${p.label}\n${p.sId === 'S3' ? 'No more yellows' : 'No more goals'} → bet loses${p.evento ? '\n(there was a red/2nd yellow: counts in the stats, not in the bet)' : ''}`); }
      else keep.push(p);
      await sleep(250);
    }
    GM_setValue(SPEND_KEY, keep);
  }
  // =============================================================

  // ---------- Dados finais (v3.12): segue cada jogo registado até ao fim, só pela lista ao vivo ----------
  const FIN_KEY = 'final_track';
  const scOf = str => { const m = String(str).match(/(\d+)\D+(\d+)/); return m ? [+m[1], +m[2]] : null; };
  function addFinal(key, uid, x, extra = {}) {
    const sc = scOf(x.score); if (!sc) return;
    const l = GM_getValue(FIN_KEY, []);
    l.push({ key, uid, id: x.id, half: x.half || '', min: x.min, home: x.home, away: x.away, n0: Math.max(sc[0] + sc[1], x.n0 || 0), t0: Date.now(), sc0: sc, last: sc, scPart: null, F: x.hcap < 0 ? 'H' : x.hcap > 0 ? 'A' : '', first: '', ...extra });
    GM_setValue(FIN_KEY, l);
  }
  // v3.21: golos da página do jogo com a equipa que marcou (anulados ficam de fora)
  async function pageGoalSides(id, home, away) {
    const h = await pageGet('https://www.scoremer.com/pt/match_live/' + id);
    const d = new DOMParser().parseFromString(h, 'text/html');
    const t = (d.querySelector('main') || d.body).textContent.replace(/\s+/g, ' ');
    const nm = v => String(v || '').toLowerCase().replace(/\s+/g, ' ').trim();
    const H = nm(home).slice(0, 8), A = nm(away).slice(0, 8);
    return splitEvents(t).filter(isGoal).map(e => {
      const team = nm(e.split(' - ').slice(2).join(' - '));
      return { m: parseInt(e), side: H && team.startsWith(H) && !(A && team.startsWith(A)) ? 'H' : A && team.startsWith(A) ? 'A' : '?' };
    });
  }
  async function trackFinal() {
    const l = GM_getValue(FIN_KEY, []);
    if (!l.length) return;
    const keep = [];
    let fetches = 0;
    for (const p of l) {
      const rowEl = document.querySelector('#r' + p.id);
      const age = (Date.now() - p.t0) / 60000;
      let ft = false;
      if (rowEl) {
        const st = rowEl.children[1].textContent.trim();
        const mm = st.match(/^(\d+)/), curMin = mm ? +mm[1] : null;
        ft = /^(FT|Fim|Term)/i.test(st);
        const sc = scOf((rowEl.children[3].textContent.trim().match(/^\d+ : \d+/) || [''])[0]);
        if (sc) {
          // fim da parte apostada (1T): guarda o resultado ao intervalo
          if (p.half === '1T' && !p.scPart && (/^(HT|Int)/i.test(st) || (curMin !== null && curMin >= 55 && !inStoppage(st)))) p.scPart = p.last; // v3.19: "46'+3" ainda é 1.ª parte
          // quem marcou o 1.º golo depois do registo
          if (!p.first && sc[0] + sc[1] > p.sc0[0] + p.sc0[1]) {
            const dh = sc[0] - p.sc0[0], da = sc[1] - p.sc0[1];
            const side = dh > 0 && da > 0 ? 'ambos' : dh > 0 ? 'H' : 'A';
            p.first = side === 'ambos' ? 'ambos' : !p.F ? (side === 'H' ? 'casa' : 'fora') : side === p.F ? 'fav' : 'azar';
          }
          p.last = sc;
        }
        const cr = cards(rowEl.children); p.rH = cr.redH; p.rA = cr.redA;
      }
      if (ft && !p.ftAt) p.ftAt = Date.now();
      const ftWait = p.ftAt && Date.now() - p.ftAt < 3 * 60000; // v3.21: espera 3 min depois do FT (VAR / página atrasada)
      if (((ft && !ftWait) || (!rowEl && age > 130) || age > 240)) {
        // v3.21: a página do jogo é a fonte final (a lista às vezes fica parada ou conta golos anulados)
        let pg = null;
        if (p.home && p.away) {
          if (fetches >= 8 && age < 300) { keep.push(p); continue; }
          try { fetches++; pg = await pageGoalSides(p.id, p.home, p.away); } catch (e) { if (age < 300) { keep.push(p); continue; } }
          if (pg && pg.some(g => g.side === '?')) pg = null; // não percebi de que equipa é algum golo → fica a lista
        }
        if (pg) {
          const side = s => !p.F ? (s === 'H' ? 'casa' : 'fora') : s === p.F ? 'fav' : 'azar';
          const fin = [pg.filter(g => g.side === 'H').length, pg.filter(g => g.side === 'A').length];
          const nw = newGoalsAfter(pg, p.min ?? 0, p.n0 ?? (p.sc0[0] + p.sc0[1]), g => g.m);
          const nwPart = p.half === '1T' ? nw.filter(g => g.m <= 45) : nw;
          const first = nw.length ? (nw.length > 1 && nw[1].m === nw[0].m && nw[1].side !== nw[0].side ? 'ambos' : side(nw[0].side)) : '';
          const patch = { final: `${fin[0]}-${fin[1]}`, marcou: first, golos_depois_parte: nwPart.length, golos_depois_jogo: nw.length, verm_final_casa: p.rH ?? '', verm_final_fora: p.rA ?? '', fonte_final: 'página' };
          const row = (GM_getValue(p.key, []) || []).find(r => r.uid === p.uid) || {};
          if (p.key === STRAT_KEY) {
            if (p.sId && p.sId !== 'S3') {
              const base = p.sId === 'S5' ? nwPart : nw;
              if (p.F) patch.res_fav = base.some(g => g.side === p.F) ? 'S' : 'N';
              const res = base.length ? 'S' : 'N';
              if (row.res && row.res !== res) { patch.res = res; patch.res_min = res === 'S' ? base[0].m : ''; patch.res_corrigido = 'página'; await tg(`⚠️ Correção ${p.sId} · ${p.home} ${fin[0]}-${fin[1]} ${p.away}\nNa página do jogo: ${res === 'S' ? 'houve golo aos ' + base[0].m + "' → ✅" : 'sem golo válido (anulado?) → ❌'}`, p.id, `⚠️ Correction ${p.sId} · ${p.home} ${fin[0]}-${fin[1]} ${p.away}\nOn the match page: ${res === 'S' ? 'goal at ' + base[0].m + "' → ✅" : 'no valid goal (disallowed?) → ❌'}`); }
            }
          } else {
            const res = nwPart.length ? 'S' : 'N';
            if (row.res === 'S' && res === 'S' && (row.golo_min === '' || row.golo_min == null)) patch.golo_min = nwPart[0].m; // v3.23: completa o minuto que faltava
            if (row.res && row.res !== res) {
              patch.res = res; patch.golo_min = res === 'S' ? nwPart[0].m : ''; patch.res_corrigido = 'página';
              if (p.key === LOG_KEY) await tg(`⚠️ Correção alerta · ${p.home} ${fin[0]}-${fin[1]} ${p.away} (${p.half})\nNa página do jogo: ${res === 'S' ? 'houve golo aos ' + nwPart[0].m + "' → ✅" : 'sem golo válido (anulado?) → ❌'}`, p.id, `⚠️ Correction alert · ${p.home} ${fin[0]}-${fin[1]} ${p.away} (${H_EN(p.half)})\nOn the match page: ${res === 'S' ? 'goal at ' + nwPart[0].m + "' → ✅" : 'no valid goal (disallowed?) → ❌'}`);
            }
          }
          updRow(p.key, p.uid, patch);
          continue;
        }
        const tot = a => a[0] + a[1], t0 = tot(p.sc0);
        const part = p.half === '1T' ? (p.scPart || p.last) : p.last;
        const patch = { final: `${p.last[0]}-${p.last[1]}`, marcou: p.first, golos_depois_parte: tot(part) - t0, golos_depois_jogo: tot(p.last) - t0, verm_final_casa: p.rH ?? '', verm_final_fora: p.rA ?? '' };
        if (p.key === STRAT_KEY && p.sId && p.sId !== 'S3' && p.F) {
          const fi = p.F === 'H' ? 0 : 1, base = p.sId === 'S5' ? (p.scPart || p.last) : p.last;
          patch.res_fav = base[fi] > p.sc0[fi] ? 'S' : 'N'; // regra original: o favorito marcou?
        }
        updRow(p.key, p.uid, patch);
      } else keep.push(p);
    }
    GM_setValue(FIN_KEY, keep);
  }

  // ---------- Dados para o GitHub (revisão diária sem depender do Mac) ----------
  const GH_REPO = 'MurdocAI/road-to-5m-data';
  const b64 = str => btoa(unescape(encodeURIComponent(str)));
  const DEVICE = () => GM_getValue('device_name', '') || 'sem-nome';
  function ghReq(method, path, body) {
    return new Promise(res => GM_xmlhttpRequest({
      method, url: `https://api.github.com/repos/${GH_REPO}/contents/${path}`,
      headers: { Authorization: 'Bearer ' + GM_getValue('gh_token', ''), Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
      data: body ? JSON.stringify(body) : undefined,
      onload: r => { let j = null; try { j = JSON.parse(r.responseText); } catch (e) { /* ignora */ } res({ status: r.status, json: j }); },
      onerror: () => res({ status: 0, json: null })
    }));
  }
  function dayData(date) {
    const f = r => String(r.t || '').startsWith(date);
    return {
      date, device: DEVICE(), ver: VER, exported: now(),
      cfg: { ...CFG, TELEGRAM_TOKEN: undefined, TELEGRAM_CHAT_ID: undefined },
      alertas: getLog().filter(f), quase: getNear().filter(f),
      recolha: GM_getValue('col_log', []).filter(f), estrategias: GM_getValue('strat_log', []).filter(f),
      cobertura: GM_getValue(COV_KEY, []).filter(f).map(({ k, ...r }) => r), // v3.28
      lista_ok: Object.fromEntries(Object.entries(GM_getValue('cov_scan', {})).filter(([h]) => h.startsWith(date))) // v3.28: por hora [min. com lista OK, min. vigiados]
    };
  }
  async function pushDay(date) {
    if (!GM_getValue('gh_token', '')) return false;
    const path = `dados/${date}_${DEVICE()}.json`;
    const cur = await ghReq('GET', path);
    const body = { message: `dados ${date} (${DEVICE()})`, content: b64(JSON.stringify(dayData(date), null, 1)) };
    if (cur.status === 200 && cur.json && cur.json.sha) body.sha = cur.json.sha;
    const r = await ghReq('PUT', path, body);
    return r.status === 200 || r.status === 201;
  }
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  async function ghDaily() {
    if (!GM_getValue('gh_token', '')) return;
    const d = new Date(), today = ymd(d), yest = ymd(new Date(d.getTime() - 864e5));
    // de manhã: reenvia o dia anterior (apanha resultados fechados depois das 23:35)
    if (d.getHours() >= 8 && GM_getValue('gh_yest', '') !== yest) { if (await pushDay(yest)) GM_setValue('gh_yest', yest); }
    // de hora a hora (24h desde a v3.24): envia o dia de hoje, para se poder analisar a qualquer momento
    const hk = today + ' ' + d.getHours();
    if (d.getHours() >= CFG.HOUR_FROM && d.getHours() <= CFG.HOUR_TO && GM_getValue('gh_hour', '') !== hk) { if (await pushDay(today)) GM_setValue('gh_hour', hk); }
    // 23:35: envia o dia de hoje (a revisão corre às 23:45)
    if (d.getHours() * 60 + d.getMinutes() >= 23 * 60 + 35 && GM_getValue('gh_date', '') !== today) {
      if (await pushDay(today)) GM_setValue('gh_date', today);
      else if (GM_getValue('gh_fail', '') !== today) { GM_setValue('gh_fail', today); tg('⚠️ Não consegui enviar os dados de hoje para o GitHub — a revisão das 23:45 pode ficar sem dados.'); }
    }
  }
  async function pushAll() {
    const all = [...getLog(), ...getNear(), ...GM_getValue('col_log', []), ...GM_getValue('strat_log', [])];
    const dates = [...new Set(all.map(r => String(r.t || '').slice(0, 10)).filter(x => /^\d{4}-\d\d-\d\d$/.test(x)))].sort();
    let ok = 0;
    for (const dt of dates) { status(`a enviar histórico para o GitHub: ${dt} (${ok}/${dates.length})`); if (await pushDay(dt)) ok++; await sleep(500); }
    return { ok, total: dates.length };
  }

  // ---------- Resumo diário ----------
  function rate(rows) { const r = rows.filter(x => x.res === 'S' || x.res === 'N'); const s = r.filter(x => x.res === 'S').length; return { n: r.length, s, pct: r.length ? Math.round(s / r.length * 100) : 0 }; }
  async function sendSummary(force) {
    const today = now().slice(0, 10);
    if (!force && GM_getValue('summary_date', '') === today) return;
    const L = getLog(), N = getNear();
    const lt = L.filter(r => r.t.startsWith(today)), nt = N.filter(r => r.t.startsWith(today));
    const a = rate(lt), all = rate(L), nr = rate(nt);
    const by = k => [...new Set(nt.map(r => r.motivo))].map(m => { const z = rate(nt.filter(r => r.motivo === m)); return `• ${m}: ${z.s}/${z.n}`; }).join('\n');
    const msg = [
      `📊 Resumo ${today}`,
      `Alertas: ${lt.length} | resolvidos ${a.n} → ✅ ${a.s} (${a.pct}%) | pendentes ${lt.length - a.n}`,
      `Acumulado: ${all.n} resolvidos → ✅ ${all.s} (${all.pct}%)`,
      `Quase-alertas (rejeitados): ${nt.length} → teriam dado golo ${nr.s}/${nr.n}`,
      (() => { const ct = GM_getValue('col_log', []).filter(r => r.t.startsWith(today)); const z = rate(ct); return `Recolha geral: ${ct.length} jogos registados → golo ${z.s}/${z.n} (${z.pct}%)`; })(),
      by(),
      (() => { const S = GM_getValue('strat_log', []); const lines = Object.keys(STRATS).map(k => { const all = rate(S.filter(r => r.estrategia === k)); const td = rate(S.filter(r => r.estrategia === k && r.t.startsWith(today))); return all.n || td.n ? `• ${k}: hoje ${td.s}/${td.n} | total ${all.s}/${all.n} (${all.pct}%)` : ''; }).filter(Boolean); return lines.length ? '🎯 Estratégias:\n' + lines.join('\n') : ''; })(),
      `(Ponto de equilíbrio com odd 2.0 = 50%)`
    ].filter(Boolean).join('\n');
    if (await tg(msg)) GM_setValue('summary_date', today);
  }

  // ---------- Vigilância da página (Cloudflare / lista parada) ----------
  const isChallenge = () => {
    const txt = (document.title || '') + ' ' + (document.body ? document.body.innerText.slice(0, 3000) : '');
    return /Just a moment|Verify you are human|Performing security verification|Um momento|Verifique que é humano/i.test(txt)
      || !!document.querySelector('#challenge-form, #cf-challenge-running, iframe[src*="challenges.cloudflare.com"]');
  };
  // v3.22: página de ERRO do próprio Scoremer (servidor deles em baixo: 524/502/503/timeout) — diferente da verificação da Cloudflare
  const isOriginError = () => {
    if (isChallenge()) return false;
    const txt = (document.title || '') + ' ' + (document.body ? document.body.innerText.slice(0, 3000) : '');
    return /Error code 5\d\d|A timeout occurred|Bad gateway|Web server is down|Service (temporarily )?unavailable|Connection timed out|origin is unreachable|\b5(02|03|04|20|21|22|23|24|25|26)\b:/i.test(txt);
  };
  const ERR_WAITS = [3, 5, 10, 15]; // minutos entre recargas enquanto o Scoremer está em baixo (depois fica nos 15)
  const blockedNow = () => Date.now() - GM_getValue('pw_ok', Date.now()) > CFG.CF_WARN_MIN * 60000;
  function pageWatch() {
    const nowMs = Date.now(), hr = new Date().getHours(), inHours = hr >= CFG.HOUR_FROM && hr < CFG.HOUR_TO;
    const rowsEl = [...document.querySelectorAll('tr[id^="r"]')];
    const liveRows = rowsEl.filter(r => r.children[1] && /^\d+(?:\+\d+)?'/.test(r.children[1].textContent.trim()));
    const ok = !isChallenge() && rowsEl.length > 0;
    // v3.28: por hora, quantos minutos a lista estava legível (só contagem)
    try { const hk = now().slice(0, 13), cs = GM_getValue('cov_scan', {}); const v = cs[hk] || [0, 0]; v[1]++; if (ok) v[0]++; cs[hk] = v;
      const keys = Object.keys(cs).sort(); while (keys.length > 120) delete cs[keys.shift()]; GM_setValue('cov_scan', cs); } catch (e) { /* ignora */ }
    if (ok) GM_setValue('pw_ok', nowMs);
    // v3.22: Scoremer em baixo → recarrega com intervalos crescentes (3, 5, 10, 15, 15… min + 0–60 s ao acaso)
    if (!ok && isOriginError()) {
      if (!GM_getValue('err_since', 0)) {
        GM_setValue('err_since', nowMs); GM_setValue('err_n', 0); GM_setValue('err_last', nowMs);
        if (inHours) tg('⚠️ O site do Scoremer está em baixo (erro do servidor deles). Vou recarregar sozinho a cada 3, 5, 10 e depois 15 min até voltar.');
      }
      const n = GM_getValue('err_n', 0), wait = ERR_WAITS[Math.min(n, ERR_WAITS.length - 1)] * 60000 + (GM_getValue('err_jit', 0) || 0);
      if (nowMs - GM_getValue('err_last', nowMs) >= wait) {
        GM_setValue('err_n', n + 1); GM_setValue('err_last', nowMs); GM_setValue('err_jit', Math.floor(Math.random() * 60000));
        location.reload();
      }
      status(`Scoremer em baixo — próxima tentativa daqui a ${Math.max(0, Math.round((wait - (nowMs - GM_getValue('err_last', nowMs))) / 60000))} min`);
      return;
    }
    if (ok && GM_getValue('err_since', 0)) {
      const mins = Math.round((nowMs - GM_getValue('err_since', nowMs)) / 60000), nr = GM_getValue('err_n', 0);
      GM_setValue('err_since', 0); GM_setValue('err_n', 0);
      if (inHours) tg(`✅ Scoremer de volta (esteve em baixo ~${mins} min, ${nr} recargas) — a vigiar jogos.`);
      GM_setValue('pw_warned', false);
    }
    // aviso: página bloqueada (Cloudflare) ou sem lista há mais de CF_WARN_MIN minutos
    if (!ok && inHours && blockedNow() && !GM_getValue('pw_warned', false)) {
      GM_setValue('pw_warned', true);
      tg(`⚠️ Scoremer bloqueado (${isChallenge() ? 'verificação Cloudflare' : 'sem lista de jogos'}) há mais de ${CFG.CF_WARN_MIN} min — liga-te pela Windows App e marca "Verify you are human".`);
    }
    if (ok && GM_getValue('pw_warned', false)) { GM_setValue('pw_warned', false); tg('✅ Scoremer de volta — a vigiar jogos.'); }
    // v3.26: lista OK mas as PÁGINAS DOS JOGOS bloqueadas (Cloudflare) → recolha/alertas parados (11/12, pedido 15)
    const pgSince = GM_getValue('pg_fail_since', 0), pgLast = GM_getValue('pg_fail_last', 0);
    if (ok && pgSince && nowMs - pgSince > CFG.CF_WARN_MIN * 60000 && nowMs - pgLast < 5 * 60000 && !GM_getValue('pg_warned', false)) {
      GM_setValue('pg_warned', true);
      tg(`⚠️ Páginas dos jogos bloqueadas (verificação Cloudflare) há mais de ${CFG.CF_WARN_MIN} min — recolha e alertas parados (as estratégias continuam). Liga-te pela Windows App, abre um jogo no Scoremer e marca "Verify you are human".`);
    }
    if (!pgSince && GM_getValue('pg_warned', false)) { GM_setValue('pg_warned', false); tg('✅ Páginas dos jogos de volta — recolha e alertas a funcionar.'); }
    // lista parada: só recarrega se há jogos ao vivo e os minutos não mudam há STALE_RELOAD_MIN min (máx. 1 vez a cada 10 min)
    const sig = liveRows.slice(0, 40).map(r => r.id + r.children[1].textContent.trim()).join('|');
    if (sig !== GM_getValue('pw_sig', '')) { GM_setValue('pw_sig', sig); GM_setValue('pw_change', nowMs); }
    if (ok && liveRows.length && nowMs - GM_getValue('pw_change', nowMs) > CFG.STALE_RELOAD_MIN * 60000 && nowMs - GM_getValue('pw_reload', 0) > 10 * 60000) {
      GM_setValue('pw_reload', nowMs); GM_setValue('pw_change', nowMs); location.reload();
    }
  }

  // ---------- Vigilância: ping externo + aviso de paragens + bom dia ----------
  function heartbeat() {
    const nowMs = Date.now(), d = new Date(), hr = d.getHours();
    const inHours = hr >= CFG.HOUR_FROM && hr < CFG.HOUR_TO;
    const last = GM_getValue('last_beat', 0);
    GM_setValue('last_beat', nowMs);
    const hm = t => { const x = new Date(t); return pad(x.getHours()) + ':' + pad(x.getMinutes()); };
    if (inHours && last && nowMs - last > 10 * 60000 && new Date(last).toDateString() === d.toDateString()) {
      tg(`⚠️ O script esteve parado das ${hm(last)} às ${hm(nowMs)} (${Math.round((nowMs - last) / 60000)} min). Já voltou a funcionar.`);
    }
    const today = now().slice(0, 10);
    if (inHours && hr >= 8 && GM_getValue('hello_date', '') !== today) { GM_setValue('hello_date', today); tg(`🟢 Script ativo (${VER}) — a vigiar jogos ${CFG.HOUR_TO >= 24 && CFG.HOUR_FROM <= 0 ? '24h por dia' : 'até às ' + CFG.HOUR_TO + 'h'}.`); }
    const hc = GM_getValue('hc_url', '');
    // v3.25: o sinal de vida continua mesmo com a página bloqueada (Cloudflare/site em baixo) — assim o vigilante só reage
    // quando o script morre de verdade; o bloqueio é avisado no Telegram pelo pageWatch (reiniciar não resolve a verificação)
    if (hc && /^https:\/\/hc-ping\.com\//.test(hc)) GM_xmlhttpRequest({ method: 'GET', url: hc, onload: () => {}, onerror: () => {} });
  }

  async function loop() {
    try { pageWatch(); } catch (e) { /* ignora */ }
    try { heartbeat(); } catch (e) { /* ignora */ }
    try {
      await scan();
      await resolvePending();
      if (new Date().getHours() >= CFG.HOUR_FROM && new Date().getHours() < CFG.HOUR_TO) { try { await stratScan(lastList); } catch (e) { status('⚠️ estratégias: ' + e.message); } }
      try { await stratResolve(); } catch (e) { /* ignora */ }
      try { await trackFinal(); } catch (e) { /* ignora */ }
      { const _d = new Date(); if (_d.getHours() * 60 + _d.getMinutes() >= CFG.SUMMARY_HOUR * 60 + (CFG.SUMMARY_MIN || 0)) await sendSummary(false); }
      try { await ghDaily(); } catch (e) { /* ignora */ }
      errStreak = 0; errWarned = false;
    } catch (e) {
      errStreak++;
      status(`ERRO: ${e.message} (${errStreak}x)`);
      if (errStreak >= 5 && !errWarned) {
        errWarned = true;
        await tg(`⚠️ Script Scoremer com erros (${e.message}). Abre o Chrome e recarrega a página.`);
      }
    }
  }

  // limpa chaves antigas (>24h)
  const s = GM_getValue(SENT_KEY, {});
  for (const k in s) if (Date.now() - s[k] > 864e5) delete s[k];
  GM_setValue(SENT_KEY, s);
  mirror();

  status('a iniciar…');
  setTimeout(loop, 8000); // dá tempo à página para carregar a lista
  setInterval(loop, CFG.POLL_SEC * 1000);
})();
}
