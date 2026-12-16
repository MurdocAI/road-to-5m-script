// ==UserScript==
// @name         Scoremer – Alerta Golo Tardio (Road to 5M)
// @namespace    road-to-5m
// @updateURL    https://raw.githubusercontent.com/MurdocAI/road-to-5m-script/main/scoremer-late-goal-alert.user.js
// @downloadURL  https://raw.githubusercontent.com/MurdocAI/road-to-5m-script/main/scoremer-late-goal-alert.user.js
// @version      {{VER}}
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
const R5M_EMBED_VER = '{{VER}}';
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
// ----- versão embutida (v{{VER}}) -----
{{CORE}}
}
