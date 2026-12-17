/* Contador de vida do Diário MTG. Aba "Contador": duelo MD3 (registra a partida no diário) e mesa de 2 a 6 jogadores. Tudo offline. */
(() => {
"use strict";
const KEY = "mtg-contador-v1", HKEY = "mtg-contador-hist-v1";
const root = () => document.getElementById("view-count");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const COLORS = ["#2F6F9F", "#B8472E", "#3C8D5A", "#8A5BB0", "#B28A1E", "#2E8C8C"];
const load = k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return null; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

let S = load(KEY);           // partida em andamento (ou null)
let hist = load(HKEY) || []; // partidas encerradas
let setup = { mode: "duel", n: 4, life: 20, first: "random", opp: "", oppDeck: "", event: "" };
let mounted = false, wake = null, tiles = [], deltaTimers = {};

// ---------- tela ligada ----------
async function lockScreen() { try { if (mounted && S && !document.hidden && navigator.wakeLock) wake = await navigator.wakeLock.request("screen"); } catch {} }
function unlockScreen() { try { wake?.release(); } catch {} wake = null; }
document.addEventListener("visibilitychange", () => { if (!document.hidden) lockScreen(); });

// ---------- estado ----------
const persist = () => save(KEY, S);
function mkPlayers(names, life) { return names.map((n, i) => ({ name: n, life, poison: 0, cmd: {}, rot: null })); }
function resetGame(starter) {
  S.players.forEach(p => { p.life = S.startLife; p.poison = 0; p.cmd = {}; });
  S.log = []; S.gameStart = Date.now(); S.starter = starter;
}
function startNew() {
  const duel = setup.mode === "duel";
  const names = duel ? ["Eu", setup.opp.trim() || "Oponente"] : Array.from({ length: setup.n }, (_, i) => "Jogador " + (i + 1));
  if (duel) { const me = window.DiarioMTG?.profileName?.().trim(); if (me) names[0] = me; }
  S = { v: 1, mode: setup.mode, startLife: +setup.life || 20, cmdLoss: true, players: mkPlayers(names, +setup.life || 20), games: [], log: [], date: today(),
    event: setup.event.trim(), oppDeck: setup.oppDeck.trim(), starter: 0, gameStart: Date.now() };
  S.starter = setup.mode === "duel" ? (setup.first === "me" ? 0 : setup.first === "opp" ? 1 : Math.floor(Math.random() * 2)) : Math.floor(Math.random() * S.players.length);
  persist(); lockScreen(); render();
}
function dead(p, i) { return p.life <= 0 || p.poison >= 10 || Object.values(p.cmd).some(v => v >= 21); }
const fmtT = ms => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };

// aplica uma mudança; junta toques seguidos no mesmo jogador (2 s) numa só linha do histórico
function change(pi, kind, d, from) {
  const p = S.players[pi]; if (!d) return;
  let dLife = 0, dPoison = 0, dCmd = 0;
  if (kind === "life") dLife = d;
  else if (kind === "poison") { if (p.poison + d < 0) d = -p.poison; dPoison = d; }
  else { const cur = p.cmd[from] || 0; if (cur + d < 0) d = -cur; dCmd = d; if (S.cmdLoss) dLife = -d; }
  if (!d) return;
  p.life += dLife; p.poison += dPoison; if (kind === "cmd") p.cmd[from] = (p.cmd[from] || 0) + dCmd;
  const now = Date.now(), last = S.log[S.log.length - 1];
  if (last && last.p === pi && last.k === kind && last.f === from && now - last.t < 2000) { last.dl += dLife; last.dp += dPoison; last.dc += dCmd; last.t = now; last.v = p.life; if (!last.dl && !last.dp && !last.dc) S.log.pop(); }
  else S.log.push({ p: pi, k: kind, f: from, dl: dLife, dp: dPoison, dc: dCmd, t: now, v: p.life, at: now - S.gameStart });
  persist(); paint(pi, kind === "life" ? dLife : kind === "poison" ? dPoison : -dCmd);
}
function undo() {
  const e = S.log.pop(); if (!e) return toast("Nada para desfazer");
  const p = S.players[e.p]; p.life -= e.dl; p.poison -= e.dp; if (e.k === "cmd") p.cmd[e.f] = (p.cmd[e.f] || 0) - e.dc;
  persist(); paint(e.p, 0); toast("Desfeito: " + describe(e));
}
function describe(e) {
  const n = S.players[e.p].name, sg = x => (x > 0 ? "+" : "") + x;
  if (e.k === "life") return `${n} ${sg(e.dl)} de vida`;
  if (e.k === "poison") return `${n} ${sg(e.dp)} de veneno`;
  return `${n} ${sg(e.dc)} de comandante (de ${S.players[e.f]?.name || "?"})`;
}

// ---------- pintura ----------
function paint(only, delta) {
  tiles.forEach((t, i) => {
    const p = S.players[i];
    t.life.textContent = p.life;
    t.el.classList.toggle("dead", dead(p, i));
    const b = [];
    if (p.poison) b.push(`<span>☠ ${p.poison}</span>`);
    const cm = Object.entries(p.cmd).filter(([, v]) => v > 0).map(([f, v]) => `${esc(S.players[f]?.name || "?")} ${v}`);
    if (cm.length) b.push(`<span>⚔ ${cm.join(" · ")}</span>`);
    t.badges.innerHTML = b.join("");
    t.start.hidden = S.starter !== i;
    t.nm.textContent = p.name;
    if (i === only && delta) {
      const last = S.log[S.log.length - 1], v = last && last.p === i ? (last.k === "life" ? last.dl : last.k === "poison" ? last.dp : -last.dc) : delta;
      t.delta.textContent = (v > 0 ? "+" : "") + v; t.delta.classList.add("on");
      clearTimeout(deltaTimers[i]); deltaTimers[i] = setTimeout(() => t.delta.classList.remove("on"), 1600);
    }
  });
  const gn = root().querySelector("[data-gn]"); if (gn) gn.textContent = S.mode === "duel" ? `G${S.games.length + 1}` : "✓";
}
function sizeFor(el) { const r = el.getBoundingClientRect(); return Math.max(40, Math.min(r.height * .5, r.width * .42, 190)); }
function fitLife() { tiles.forEach(t => { t.life.style.fontSize = sizeFor(t.el) + "px"; }); }
addEventListener("resize", () => { if (mounted && S) { layout(); fitLife(); } });

function layout() {
  const el = root().querySelector(".ct-tiles"); if (!el) return;
  const n = S.players.length, land = innerWidth > innerHeight;
  let cols, rows;
  if (n === 2) { cols = land ? 2 : 1; rows = land ? 1 : 2; }
  else if (n === 3) { cols = land ? 3 : 1; rows = land ? 1 : 3; }
  else { cols = land ? Math.ceil(n / 2) : 2; rows = land ? 2 : Math.ceil(n / 2); }
  el.style.gridTemplateColumns = `repeat(${cols},1fr)`; el.style.gridTemplateRows = `repeat(${rows},1fr)`;
  // no retrato, a metade de cima da mesa fica de cabeça para baixo; no duelo, "Eu" fica embaixo
  const duel = S.mode === "duel";
  S.players.forEach((p, i) => {
    const pos = duel && !land ? (i === 0 ? 1 : 0) : i;
    const flip = p.rot != null ? p.rot === 180 : (!land && Math.floor(pos / cols) < Math.floor(rows / 2));
    tiles[i].el.classList.toggle("r180", flip);
    tiles[i].el.style.order = pos;
  });
}

function render() {
  const r = root(); if (!r) return;
  if (!S) return renderSetup();
  r.innerHTML = `<div class="ct-table"><div class="ct-tiles"></div>
    <div class="ct-bar">
      <button data-a="menu"><b>☰</b>Menu</button>
      <button data-a="dice"><b>⚄</b>Dados</button>
      <button data-a="undo"><b>↶</b>Desfazer</button>
      <button data-a="hist"><b>≣</b>Histórico</button>
      <button data-a="end" class="end"><b data-gn></b>Fim</button>
    </div></div>`;
  const wrap = r.querySelector(".ct-tiles"); tiles = [];
  S.players.forEach((p, i) => {
    const el = document.createElement("div"); el.className = "ct-tile"; el.style.background = COLORS[i % COLORS.length];
    el.innerHTML = `<div class="inner"><div class="zone m" data-s="-1">−</div><div class="zone p" data-s="1">+</div>
      <div class="top"><button class="nm" data-nm></button></div><div class="life"></div><div class="delta"></div>
      <span class="start">▶ começa</span><div class="badges"></div><button class="info" data-info aria-label="Detalhes">⋯</button></div>`;
    wrap.appendChild(el);
    const q = s => el.querySelector(s);
    tiles.push({ el, life: q(".life"), delta: q(".delta"), badges: q(".badges"), start: q(".start"), nm: q("[data-nm]") });
    el.querySelectorAll(".zone").forEach(z => hold(z, +z.dataset.s, i));
    q("[data-nm]").onclick = () => detail(i); q("[data-info]").onclick = () => detail(i);
    el.addEventListener("contextmenu", e => e.preventDefault());
  });
  layout(); paint(); fitLife(); requestAnimationFrame(fitLife);
}

// toque = ±1; segurar = ±5 repetindo
function hold(z, sign, pi) {
  let t1 = null, t2 = null, held = false;
  const stop = () => { clearTimeout(t1); clearInterval(t2); t1 = t2 = null; };
  z.addEventListener("pointerdown", e => { e.preventDefault(); held = false; stop(); try { z.setPointerCapture(e.pointerId); } catch {}
    t1 = setTimeout(() => { held = true; change(pi, "life", 5 * sign); t2 = setInterval(() => change(pi, "life", 5 * sign), 450); }, 450); });
  z.addEventListener("pointerup", () => { const was = t1 !== null || t2 !== null; stop(); if (was && !held) change(pi, "life", sign); });
  ["pointercancel", "pointerleave"].forEach(ev => z.addEventListener(ev, stop));
}

// ---------- camadas ----------
function modal(html, onMount) {
  closeModal();
  const m = document.createElement("div"); m.className = "ct-modal"; m.id = "ct-modal";
  m.innerHTML = `<div class="ct-sheet"><button class="x" data-x aria-label="Fechar">✕</button>${html}</div>`;
  m.addEventListener("click", e => { if (e.target === m || e.target.closest("[data-x]")) closeModal(); });
  root().appendChild(m); onMount?.(m); return m;
}
const closeModal = () => document.getElementById("ct-modal")?.remove();
function toast(t) { root().querySelector(".ct-toast")?.remove(); const e = document.createElement("div"); e.className = "ct-toast"; e.textContent = t; root().appendChild(e); setTimeout(() => e.remove(), 2200); }

function detail(i) {
  const p = S.players[i], others = S.players.map((q, j) => [q, j]).filter(([, j]) => j !== i);
  const draw = () => {
    const m = document.getElementById("ct-modal"); if (!m) return;
    m.querySelector(".ct-sheet").innerHTML = `<button class="x" data-x>✕</button><h3>${esc(p.name)}</h3>
      <div><label class="l">Nome</label><input id="d-nm" value="${esc(p.name)}" maxlength="24"></div>
      <div><label class="l">Vida exata</label><div class="ct-stepper"><input id="d-life" type="number" inputmode="numeric" value="${p.life}" style="max-width:120px"><button class="ghost2" data-a="setlife" style="width:auto;padding:0 16px">Definir</button></div></div>
      <div class="ct-stepper"><span>☠ Veneno <span class="muted">(10 elimina)</span></span><span class="ct-stepper"><button data-p="-1">−</button><span class="v">${p.poison}</span><button data-p="1">+</button></span></div>
      ${others.map(([q, j]) => `<div class="ct-stepper"><span>⚔ Comandante de ${esc(q.name)} <span class="muted">(21 elimina)</span></span><span class="ct-stepper"><button data-c="${j}:-1">−</button><span class="v">${p.cmd[j] || 0}</span><button data-c="${j}:1">+</button></span></div>`).join("")}
      <div class="hrow"><span>Dano de comandante também tira vida</span><button class="ghost2" data-a="cmdloss">${S.cmdLoss ? "Sim" : "Não"}</button></div>
      <div class="hrow"><span>Virar este jogador de cabeça para baixo</span><button class="ghost2" data-a="rot">Girar</button></div>
      ${S.mode === "duel" ? "" : `<div class="hrow"><span>Quem começa</span><button class="ghost2" data-a="starter">${S.starter === i ? "É este ▶" : "Escolher este"}</button></div>`}
      <button class="big" data-x>Pronto</button>`;
  };
  modal("", m => {
    draw();
    m.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.p) { change(i, "poison", +b.dataset.p); draw(); }
      else if (b.dataset.c) { const [f, d] = b.dataset.c.split(":"); change(i, "cmd", +d, +f); draw(); }
      else if (b.dataset.a === "setlife") { const v = parseInt(m.querySelector("#d-life").value, 10); if (!isNaN(v)) { change(i, "life", v - p.life); draw(); } }
      else if (b.dataset.a === "cmdloss") { S.cmdLoss = !S.cmdLoss; persist(); draw(); }
      else if (b.dataset.a === "rot") { const cur = tiles[i].el.classList.contains("r180"); p.rot = cur ? 0 : 180; persist(); layout(); }
      else if (b.dataset.a === "starter") { S.starter = i; persist(); paint(); draw(); }
    });
    m.addEventListener("change", e => { if (e.target.id === "d-nm") { p.name = e.target.value.trim() || p.name; persist(); paint(); } });
    m.addEventListener("click", e => { if (e.target.closest("[data-x]") ) { const v = m.querySelector("#d-nm"); if (v) { p.name = v.value.trim() || p.name; persist(); paint(); } } }, true);
  });
}

function dice() {
  const lastRolls = [];
  modal(`<h3>Dados, moeda e sorteio</h3><div class="ct-roll" id="r-out">—</div><p class="muted" id="r-his" style="text-align:center;min-height:1.2em"></p>
    <div class="seg2">${[4, 6, 8, 10, 12, 20].map(n => `<button data-d="${n}">d${n}</button>`).join("")}</div>
    <div class="seg2"><button data-coin>Moeda</button><button data-who>Sortear quem começa</button></div>`, m => {
    const out = m.querySelector("#r-out"), his = m.querySelector("#r-his");
    const rnd = n => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
    const show = (t, rec) => { out.textContent = t; if (rec) { lastRolls.unshift(rec); his.textContent = lastRolls.slice(0, 8).join(" · "); } };
    m.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.d) { const v = rnd(+b.dataset.d) + 1; show(v, v); }
      else if ("coin" in b.dataset) { const v = rnd(2) ? "Cara" : "Coroa"; show(v, v); }
      else if ("who" in b.dataset) { const i = rnd(S.players.length); S.starter = i; persist(); paint(); show(S.players[i].name, null); }
    });
  });
}

function history() {
  const gs = S.games.map((g, i) => `<div class="hrow"><span><b>G${i + 1}</b> · ${esc(g.winner == null ? "empate" : S.players[g.winner].name + " venceu")}</span><span class="muted">${g.final.join(" × ")} · ${fmtT(g.dur)}</span></div>`).join("");
  const lg = [...S.log].reverse().map(e => `<div class="hrow"><span>${esc(describe(e))}</span><span class="muted">${fmtT(e.at)} · ${e.v}</span></div>`).join("");
  modal(`<h3>Histórico</h3>${gs ? `<label class="l" style="margin:0">Games encerrados</label>${gs}` : ""}
    <label class="l" style="margin:0">Game atual (${fmtT(Date.now() - S.gameStart)})</label>${lg || '<p class="muted">Nenhuma mudança ainda.</p>'}`);
}

function menu() {
  modal(`<h3>Menu</h3>
    <button class="ghost2" data-a="diary">Voltar ao diário</button>
    <button class="ghost2" data-a="restart">Reiniciar o game (vidas de volta)</button>
    <button class="ghost2" data-a="cancel">Descartar esta partida</button>`, m => m.addEventListener("click", e => {
    const a = e.target.closest("button")?.dataset.a; if (!a) return;
    if (a === "diary") { closeModal(); window.DiarioMTG.showTab("log"); }
    else if (a === "restart") { resetGame(S.starter); persist(); closeModal(); paint(); toast("Game reiniciado"); }
    else if (a === "cancel") { if (confirm("Descartar esta partida sem registrar?")) { S = null; save(KEY, null); unlockScreen(); closeModal(); render(); } }
  }));
}

// ---------- fim do game / da partida ----------
const wins = () => { const w = S.players.map(() => 0); S.games.forEach(g => { if (g.winner != null) w[g.winner]++; }); return w; };
function endGame() {
  if (S.mode === "duel") {
    modal(`<h3>Quem ganhou o game ${S.games.length + 1}?</h3>
      <button class="big" data-w="0">${esc(S.players[0].name)}</button><button class="big" data-w="1">${esc(S.players[1].name)}</button>
      <button class="ghost2" data-w="-1">Empate (game sem vencedor)</button>
      ${S.games.length ? `<button class="ghost2" data-fin>Encerrar a partida agora (tempo)</button>` : ""}`, m => m.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.w != null) recordGame(+b.dataset.w < 0 ? null : +b.dataset.w);
      else if ("fin" in b.dataset) finishMatch();
    }));
  } else {
    modal(`<h3>Quem ganhou?</h3>${S.players.map((p, i) => `<button class="big" data-w="${i}">${esc(p.name)}</button>`).join("")}<button class="ghost2" data-w="-1">Sem vencedor</button>`, m => m.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b || b.dataset.w == null) return;
      const w = +b.dataset.w; const h = { id: "c" + Date.now().toString(36), date: S.date, mode: "multi", names: S.players.map(p => p.name), winner: w < 0 ? null : S.players[w].name, dur: Date.now() - S.gameStart, registered: true };
      hist.unshift(h); hist = hist.slice(0, 40); save(HKEY, hist);
      closeModal(); resetGame(Math.floor(Math.random() * S.players.length)); persist(); paint(); toast("Anotado. Novo game, vidas de volta");
    }));
  }
}
function recordGame(w) {
  S.games.push({ winner: w, starter: S.starter, final: S.players.map(p => p.life), poison: S.players.map(p => p.poison), dur: Date.now() - S.gameStart });
  const ww = wins();
  if (ww.some(x => x >= 2)) return finishMatch();
  // próximo game: quem perdeu escolhe; sugere o perdedor
  const loser = w == null ? S.starter : 1 - w;
  closeModal(); resetGame(loser); persist(); paint();
  modal(`<h3>Game ${S.games.length + 1}: quem começa?</h3><p class="muted">Placar ${ww[0]} × ${ww[1]}. Na MD3 quem perdeu costuma escolher.</p>
    <button class="big" data-f="0">${esc(S.players[0].name)}</button><button class="big" data-f="1">${esc(S.players[1].name)}</button>`, m => m.addEventListener("click", e => {
    const f = e.target.closest("button")?.dataset.f; if (f == null) return; S.starter = +f; persist(); paint(); closeModal();
  }));
}
function matchSummary() {
  const ww = wins(), my = ww[0], op = ww[1], res = `${my}-${op}`, g1 = S.games[0]?.winner;
  const pd = S.games[0] ? (S.games[0].starter === 0 ? "play" : "draw") : null;
  const notes = S.games.map((g, i) => `G${i + 1}: ${g.winner == null ? "empate" : g.winner === 0 ? "ganhei" : "perdi"}, ${g.starter === 0 ? "na play" : "na draw"}, vida final ${g.final[0]} × ${g.final[1]}${g.poison[0] || g.poison[1] ? ` (veneno ${g.poison[0]} × ${g.poison[1]})` : ""}, ${fmtT(g.dur)}`).join("\n");
  return { id: "c" + Date.now().toString(36), date: S.date, mode: "duel", names: S.players.map(p => p.name), res, g1: g1 === 0 ? "W" : g1 === 1 ? "L" : null, pd, oppDeck: S.oppDeck, event: S.event, notes: "Contador de vida:\n" + notes, registered: false };
}
const VALID = ["2-0", "2-1", "1-1", "1-2", "0-2"];
function finishMatch() {
  const h = matchSummary(), ok = VALID.includes(h.res);
  closeModal();
  modal(`<h3>Partida encerrada: ${h.res}</h3>
    <p class="muted">${esc(h.names[0])} × ${esc(h.names[1])}${h.event ? " · " + esc(h.event) : ""}</p>
    ${ok ? "" : `<p class="muted">O diário só aceita placar de MD3 (2-0, 2-1, 1-1, 1-2, 0-2). Vou deixar o placar em branco para você escolher.</p>`}
    <button class="big" data-r>Registrar no diário</button><button class="ghost2" data-n>Só encerrar (registro depois)</button>`, m => m.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if ("r" in b.dataset) { h.registered = true; finishAndStore(h); toDiary(h); }
    else if ("n" in b.dataset) { finishAndStore(h); toast("Guardada no histórico do contador"); }
  }));
}
function finishAndStore(h) { hist.unshift(h); hist = hist.slice(0, 40); save(HKEY, hist); S = null; save(KEY, null); unlockScreen(); closeModal(); render(); }
function toDiary(h) { window.DiarioMTG.prefill({ date: h.date, event: h.event, opp: h.oppDeck, pd: h.pd, g1: h.g1, res: VALID.includes(h.res) ? h.res : null, notes: h.notes }); }

// ---------- início ----------
function renderSetup() {
  const r = root(), duel = setup.mode === "duel";
  const pend = hist.filter(h => h.mode === "duel" && !h.registered);
  r.innerHTML = `<div class="ct-scroll"><div class="ct-in">
    <div style="display:flex;justify-content:space-between;align-items:center"><h2>Contador de vida</h2><button class="ghost2" data-a="diary">← Diário</button></div>
    <div><label class="l">Tipo de jogo</label><div class="seg2" data-g="mode"><button data-v="duel" aria-pressed="${duel}">Duelo (MD3)</button><button data-v="multi" aria-pressed="${!duel}">Mesa (2 a 6)</button></div></div>
    ${duel ? `
      <div><label class="l">Nome do oponente (opcional)</label><input id="s-opp" value="${esc(setup.opp)}" maxlength="24" placeholder="Oponente"></div>
      <div><label class="l">Deck do oponente (opcional, vai para o diário)</label><input id="s-deck" list="dl-opp" value="${esc(setup.oppDeck)}" placeholder="ex.: Mono-Red Aggro" autocomplete="off"></div>
      <div><label class="l">Evento (opcional)</label><input id="s-ev" list="dl-event" value="${esc(setup.event)}" placeholder="Liga, FNM, Challenge…" autocomplete="off"></div>
      <div><label class="l">Quem começa o game 1</label><div class="seg2" data-g="first"><button data-v="me" aria-pressed="${setup.first === "me"}">Eu (play)</button><button data-v="opp" aria-pressed="${setup.first === "opp"}">Oponente</button><button data-v="random" aria-pressed="${setup.first === "random"}">Sortear</button></div></div>`
    : `<div><label class="l">Jogadores</label><div class="seg2" data-g="n">${[2, 3, 4, 5, 6].map(n => `<button data-v="${n}" aria-pressed="${setup.n === n}">${n}</button>`).join("")}</div></div>`}
    <div><label class="l">Vida inicial</label><div class="seg2" data-g="life">${[20, 25, 30, 40].map(n => `<button data-v="${n}" aria-pressed="${setup.life === n}">${n}</button>`).join("")}</div></div>
    <button class="big" data-a="start">Começar</button>
    ${S ? "" : ""}
    ${hist.length ? `<label class="l" style="margin-top:6px">Últimas partidas</label>${hist.slice(0, 8).map(h => `<div class="hrow"><span><b>${h.date.split("-").reverse().slice(0, 2).join("/")}</b> · ${h.mode === "duel" ? `${esc(h.names[1])} · ${h.res}` : `Mesa de ${h.names.length}${h.winner ? ", venceu " + esc(h.winner) : ""}`}</span>${h.mode === "duel" ? (h.registered ? `<span class="muted">no diário ✓</span>` : `<button class="ghost2" data-reg="${h.id}">Registrar</button>`) : ""}</div>`).join("")}` : ""}
    ${pend.length ? `<p class="muted">Partidas sem registro aparecem com o botão “Registrar”.</p>` : ""}
    <p class="muted">A tela fica ligada durante o jogo. Funciona sem internet.</p>
  </div></div>`;
  r.querySelector(".ct-scroll").addEventListener("input", e => { const id = e.target.id; if (id === "s-opp") setup.opp = e.target.value; else if (id === "s-deck") setup.oppDeck = e.target.value; else if (id === "s-ev") setup.event = e.target.value; });
  r.querySelector(".ct-scroll").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    const g = b.closest("[data-g]")?.dataset.g;
    if (g) { setup[g] = g === "n" || g === "life" ? +b.dataset.v : b.dataset.v; if (g === "mode") setup.life = b.dataset.v === "duel" ? 20 : 40; renderSetup(); }
    else if (b.dataset.a === "start") startNew();
    else if (b.dataset.a === "diary") window.DiarioMTG.showTab("log");
    else if (b.dataset.reg) { const h = hist.find(x => x.id === b.dataset.reg); if (h) { h.registered = true; save(HKEY, hist); toDiary(h); } }
  });
}

function mount() { mounted = true; render(); lockScreen(); }
function unmount() { mounted = false; unlockScreen(); closeModal(); }
document.addEventListener("click", e => {
  const b = e.target.closest?.("#view-count .ct-bar [data-a]"); if (!b || !S) return;
  ({ menu, dice, undo, hist: history, end: endGame })[b.dataset.a]?.();
});
window.Contador = { mount, unmount };
if (document.body.classList.contains("in-count")) mount();
})();
