import sys, re
src, out, target = sys.argv[1], sys.argv[2], sys.argv[3]   # target: app | artifact
h = open(src, encoding="utf-8").read()
APP = target == "app"
def rep(old, new, count=1):
    global h
    n = h.count(old)
    if n != count: sys.exit(f"esperava {count}x, achei {n}: {old[:70]!r}")
    h = h.replace(old, new)

# A. tira o invólucro do artefato
h = h[h.index("<!DOCTYPE html>"):]
h = h[:h.rindex("</html>") + len("</html>")] + "\n"

# B. fontes locais + PWA
if APP:
    fonts = open(sys.argv[4], encoding="utf-8").read()
    rep('''<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap">''',
'''<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#EEF0F4" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#12151D" media="(prefers-color-scheme: dark)">
<link rel="icon" href="icons/icon-192.png" type="image/png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Diário MTG">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<style>
''' + fonts + '''</style>''')
    rep('body{margin:0;background:var(--bg);color:var(--ink);font-family:var(--f-body);font-size:15px;line-height:1.5;padding:0 16px}',
        'body{margin:0;background:var(--bg);color:var(--ink);font-family:var(--f-body);font-size:15px;line-height:1.5;padding:env(safe-area-inset-top) max(16px,env(safe-area-inset-right)) env(safe-area-inset-bottom) max(16px,env(safe-area-inset-left))}\n.banner{background:var(--accent-soft);border-radius:8px;padding:10px 14px;font-size:.9rem;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap}')
    rep('<div class="wrap">\n  <header>', '<div class="wrap">\n  <div class="banner" id="upd" hidden><span>Há uma versão nova do app.</span><button type="button" class="primary small" id="upd-btn">Atualizar agora</button></div>\n  <header>')

# C. painéis novos na aba Dados
panels = '''      <div class="panel full" id="bk-panel">
        <h2>Backup completo</h2>
        <p class="sub">Um arquivo .json com tudo: partidas, listas (mesmo sem partidas), históricos de amigos e seu nome. Use para guardar uma cópia ou levar tudo para outro aparelho.</p>
        <div class="stack">
          <div class="chips"><button type="button" class="primary" id="bk-save">Baixar backup</button><button type="button" class="ghost" id="bk-share" hidden>Enviar backup (WhatsApp, Drive…)</button></div>
          <p class="hint" id="bk-last"></p>
          <div class="field"><label class="label" for="bk-file">Restaurar de um backup</label><input type="file" id="bk-file" accept=".json,application/json"></div>
          <div id="bk-preview" class="preview" hidden></div>
          <p class="err" id="bk-msg" role="alert"></p>
        </div>
      </div>
'''
if APP:
    panels = '''      <div class="panel full" id="inst-panel">
        <h2>Instalar no aparelho</h2>
        <p class="sub" id="inst-sub">Instalado, o diário abre como um app, sem barra do navegador, e funciona sem internet.</p>
        <div class="stack"><div><button type="button" class="primary" id="inst-btn" hidden>Instalar o app</button></div><p class="hint" id="inst-hint"></p></div>
      </div>
''' + panels
rep('''      <div class="panel full">
        <h2>Importar CSV</h2>''', panels + '''      <div class="panel full">
        <h2>Importar CSV</h2>''')
rep('''<p class="sub">Todo o seu histórico, com listas, cartas e detalhes.</p>
        <div class="stack"><div><button type="button" class="primary" id="exp-btn">Exportar meu histórico</button></div>''',
'''<p class="sub">Todo o seu histórico, com listas, cartas e detalhes. É o formato para mandar a um amigo.</p>
        <div class="stack"><div class="chips"><button type="button" class="primary" id="exp-btn">Exportar meu histórico</button><button type="button" class="ghost" id="exp-share" hidden>Enviar (WhatsApp, Drive…)</button></div>''')

# D/E. status e salvar arquivo
where = "Salvo neste aparelho" if APP else "Salvo neste navegador"
if APP:
    h = h.replace('"Salvo neste navegador"', '"Salvo neste aparelho"')
    rep('if (!d) { mode = "local"; lsLoad(); setStatus("Salvo neste aparelho"); renderAll(); return; }',
        'if (!d) { mode = "local"; lsLoad(); setStatus("Salvo neste aparelho"); renderAll(); try { navigator.storage?.persist?.(); } catch {} return; }')

rep('''  try {
    if (!dlCap) throw new Error("nodl");
    await dlCap.save({ filename, data: csv }); msg.textContent = ""; setStatus("CSV exportado");
  } catch (err) {
    if (err?.code === "declined") { msg.textContent = "Download cancelado."; return; }
    $("#exp-fallback").hidden = false; $("#exp-text").value = csv;
  }
});''', '''  const r = await saveFile(filename, csv, "text/csv");
  if (r === "declined") { msg.textContent = "Download cancelado."; return; }
  if (r === "fail") { $("#exp-fallback").hidden = false; $("#exp-text").value = csv; return; }
  msg.textContent = ""; setStatus("CSV exportado");
});
function csvExport() {
  const name = ($("#p-name").value || D.profile.name || "").trim();
  if (!name || !D.matches.length) return null;
  return { filename: `diario-mtg-${norm(name).replace(/ /g, "-") || "historico"}-${today()}.csv`, text: toCSV([...D.matches].sort(byDateAsc).map(m => matchToRow(m, name))), type: "text/csv" };
}
$("#exp-share").addEventListener("click", async () => {
  const f = csvExport(), msg = $("#exp-msg");
  if (!f) { msg.textContent = "Preencha “Meu nome” e registre partidas antes de enviar."; return; }
  const r = await shareFile(f.filename, f.text, f.type); msg.textContent = r === "fail" ? "Não consegui abrir o compartilhamento. Use “Exportar”." : "";
});

// ---- salvar e compartilhar arquivos ----
async function saveFile(filename, text, type) {
  if (dlCap) { try { await dlCap.save({ filename, data: text }); return "ok"; } catch (e) { if (e?.code === "declined") return "declined"; } }
  try {
    const url = URL.createObjectURL(new Blob([type === "text/csv" ? "\\ufeff" + text : text], { type: type + ";charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000); return "ok";
  } catch { return "fail"; }
}
const canShareFiles = (() => { try { return !!navigator.canShare && navigator.canShare({ files: [new File(["x"], "x.txt", { type: "text/plain" })] }); } catch { return false; } })();
async function shareFile(filename, text, type) {
  try { await navigator.share({ files: [new File([text], filename, { type })], title: filename }); return "ok"; }
  catch (e) { return e?.name === "AbortError" ? "ok" : "fail"; }
}
if (canShareFiles) { $("#exp-share").hidden = false; $("#bk-share").hidden = false; }

// ---- backup completo (.json) ----
const BKK = "mtg-last-backup";
function backupData() {
  const strip = a => a.map(x => clean(x));
  return { app: "diario-mtg", kind: "backup", version: 1, exportedAt: new Date().toISOString(),
    profile: { name: D.profile.name || "" }, matches: strip(D.matches), lists: strip(D.lists), imported: strip(D.imported) };
}
function syncBackupHint() {
  let t = 0; try { t = +localStorage.getItem(BKK) || 0; } catch {}
  const n = D.matches.length + D.lists.length + D.imported.length;
  if (!t) { $("#bk-last").textContent = n ? "Você ainda não fez nenhum backup neste aparelho." : ""; return; }
  const days = Math.floor((Date.now() - t) / 864e5);
  $("#bk-last").textContent = "Último backup: " + (days === 0 ? "hoje" : days === 1 ? "ontem" : `há ${days} dias`) + ".";
}
async function doBackup(share) {
  const msg = $("#bk-msg"), data = backupData();
  if (!data.matches.length && !data.lists.length && !data.imported.length) { msg.textContent = "Ainda não há nada para guardar."; return; }
  const filename = `diario-mtg-backup-${today()}.json`, text = JSON.stringify(data);
  const r = share ? await shareFile(filename, text, "application/json") : await saveFile(filename, text, "application/json");
  if (r === "ok") { try { localStorage.setItem(BKK, String(Date.now())); } catch {} msg.textContent = ""; setStatus("Backup salvo"); syncBackupHint(); }
  else msg.textContent = r === "declined" ? "Download cancelado." : "Não consegui salvar o arquivo aqui.";
}
$("#bk-save").addEventListener("click", () => doBackup(false));
$("#bk-share").addEventListener("click", () => doBackup(true));
let pendingBackup = null;
$("#bk-file").addEventListener("change", async e => {
  const f = e.target.files[0], el = $("#bk-preview"), msg = $("#bk-msg"); if (!f) return;
  msg.textContent = ""; pendingBackup = null; el.hidden = true;
  let o; try { o = JSON.parse(await f.text()); } catch { msg.textContent = "Este arquivo não é um backup válido."; return; }
  const ok = a => Array.isArray(a) && a.every(x => x && typeof x === "object" && typeof x.id === "string" && x.id);
  if (o?.app !== "diario-mtg" || o.kind !== "backup" || !ok(o.matches) || !ok(o.lists) || !ok(o.imported || [])) { msg.textContent = "Este arquivo não é um backup do Diário. Para CSV, use “Importar CSV” abaixo."; return; }
  o.imported = o.imported || [];
  pendingBackup = o; el.hidden = false;
  el.innerHTML = `<div class="stack"><div>Backup de <strong>${esc(fmtDate(String(o.exportedAt || "").slice(0, 10)) || "data desconhecida")}</strong>: <strong>${o.matches.length}</strong> partidas, <strong>${o.lists.length}</strong> listas e <strong>${o.imported.length}</strong> partidas de amigos.</div>
    <div class="chips"><button type="button" class="primary" data-bk="merge">Juntar ao que já tenho</button><button type="button" class="ghost" data-bk="replace">Substituir tudo por este backup</button></div>
    <p class="hint">Juntar mantém o que você já tem e acrescenta o que falta. Substituir apaga os dados deste aparelho antes (pede confirmação).</p></div>`;
});
$("#bk-preview").addEventListener("click", async e => {
  const b = e.target.closest("[data-bk]"); if (!b || !pendingBackup) return;
  const o = pendingBackup, replace = b.dataset.bk === "replace", msg = $("#bk-msg");
  const run = async () => {
    b.disabled = true; msg.textContent = "";
    try {
      if (replace) for (const col of ["matches", "lists", "imported"]) for (const id of D[col].map(x => x.id)) await del(col, id);
      for (const col of ["lists", "matches", "imported"]) {
        const have = new Set(D[col].map(x => x.id));
        await putMany(col, o[col].filter(x => replace || !have.has(x.id)).map(x => { const { id, ...r } = x; return [id, r]; }), "Restaurando…");
      }
      if (o.profile?.name && (replace || !D.profile.name)) await put("meta", "profile", { name: o.profile.name });
      $("#bk-preview").innerHTML = `<strong class="ok-text">Backup restaurado.</strong>`; $("#bk-file").value = ""; pendingBackup = null;
      setStatus(mode === "db" ? "Salvo na nuvem" : "''' + where + '''"); renderAll();
    } catch { msg.textContent = "Não foi possível restaurar tudo. Tente de novo."; b.disabled = false; }
  };
  if (replace) armDelete(b, run); else run();
});''')

rep('function fillDataTab() { $("#p-name").value = D.profile.name || ""; fillMerge(); }',
    'function fillDataTab() { $("#p-name").value = D.profile.name || ""; fillMerge(); syncBackupHint(); }')

# G. service worker, instalação, atualização
if APP:
    rep('''indexLists(); resetForm(); showTab(startTab);
init();''', '''indexLists(); resetForm(); showTab(startTab);
init();

// ================= app instalável (PWA) =================
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
let deferredInstall = null;
function syncInstall() {
  const btn = $("#inst-btn"), hint = $("#inst-hint");
  if (standalone()) { $("#inst-sub").textContent = "O app já está instalado neste aparelho e funciona sem internet."; btn.hidden = true; hint.textContent = ""; return; }
  btn.hidden = !deferredInstall;
  hint.textContent = deferredInstall ? "" : isIOS ? "No iPhone: abra no Safari, toque em Compartilhar (quadrado com seta) e depois em “Adicionar à Tela de Início”."
    : "No Chrome ou Edge: use o ícone de instalar na barra de endereço ou o menu ⋮ → “Instalar app” (no Android: “Adicionar à tela inicial”).";
}
addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredInstall = e; syncInstall(); });
addEventListener("appinstalled", () => { deferredInstall = null; syncInstall(); setStatus("App instalado"); });
$("#inst-btn").addEventListener("click", async () => { if (!deferredInstall) return; deferredInstall.prompt(); try { await deferredInstall.userChoice; } catch {} deferredInstall = null; syncInstall(); });
syncInstall();
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (reloading) return; reloading = true; location.reload(); });
  navigator.serviceWorker.register("sw.js").then(reg => {
    const offer = w => { $("#upd").hidden = false; $("#upd-btn").onclick = () => w.postMessage("skipWaiting"); };
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener("updatefound", () => { const w = reg.installing; w?.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) offer(w); }); });
    setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
  }).catch(() => {});
}''')

# H. textos da ajuda
if APP:
    rep('<li><strong>Onde ficam:</strong> no claude.ai, na nuvem da sua conta, o mesmo histórico em qualquer computador. No arquivo HTML solto, só no navegador em que você abriu: limpar os dados do navegador apaga tudo. Exporte um CSV de vez em quando como backup.</li>',
        '<li><strong>Onde ficam:</strong> no próprio aparelho, sem internet e sem conta. Cada aparelho (PC, celular) tem o seu histórico. Desinstalar o app ou limpar os dados do navegador apaga tudo, então faça o <strong>backup completo</strong> na aba Dados de vez em quando.</li>\n        <li><strong>Passar tudo para outro aparelho:</strong> na aba Dados, “Baixar backup” (ou “Enviar backup” pelo WhatsApp/Drive) e, no outro aparelho, “Restaurar de um backup”. Juntar mantém o que já existe lá; substituir troca tudo.</li>\n        <li><strong>Sem internet:</strong> registrar, editar, dashboard, decks, exportar e importar funcionam offline. Só a análise do relato com a chave de API precisa de internet; o copiar e colar funciona quando você voltar a ter sinal.</li>')
    rep('<li><strong>O botão “Analisar relato” não aparece.</strong> Você está no arquivo solto: use o copiar e colar, a chave de API ou peça ao Claude para publicar o HTML como artefato.</li>',
        '<li><strong>O botão “Analisar relato” não aparece.</strong> No app instalado a análise é pelo copiar e colar ou pela sua chave de API (seção 3).</li>\n        <li><strong>Como instalo?</strong> Na aba Dados, painel “Instalar no aparelho”. No iPhone é pelo Safari: Compartilhar → “Adicionar à Tela de Início”.</li>\n        <li><strong>Apareceu “Há uma versão nova do app”.</strong> Toque em “Atualizar agora”. Seus dados continuam.</li>')
    rep('<p class="hint">Quem recebeu o app como arquivo HTML solto não tem o Claude embutido. Neste caso há três caminhos:</p>',
        '<p class="hint">O app instalado e o arquivo HTML solto não têm o Claude embutido. Neste caso há três caminhos:</p>')
else:
    rep('Exporte um CSV de vez em quando como backup.</li>', 'Faça o backup completo (.json) na aba Dados de vez em quando.</li>')

open(out, "w", encoding="utf-8").write(h)
print("ok", target, len(h))
