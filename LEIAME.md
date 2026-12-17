# Diário de Partidas MTG — app instalável (PWA)

App offline do diário de Magic (17/12/2026), feito a partir do artefato "Diário de Partidas MTG" no claude.ai.
O mesmo código roda no PC (Windows: Edge/Chrome → "Instalar app") e no celular (Android: Chrome → "Instalar app"; iPhone: Safari → Compartilhar → "Adicionar à Tela de Início").

- Dados: ficam no aparelho (localStorage), sem conta e sem internet. Cada aparelho tem o seu histórico, a não ser que a pessoa entre com o Google para sincronizar (opcional, ver `SYNC.md`).
- Backup: aba Dados → "Baixar backup" / "Enviar backup" (.json com tudo) e "Restaurar de um backup" (juntar ou substituir).
- CSV: o mesmo formato do artefato, para trocar histórico com amigos.
- Análise do relato: sem Claude embutido; copiar e colar ou chave de API própria (precisa de internet).

## Arquivos
- `index.html`: o app (gerado; não editar à mão, editar o artefato e rodar o build).
- `sw.js`: guarda o app para uso offline. **A cada versão nova, mude `VERSION`**, senão os aparelhos não atualizam.
- `manifest.webmanifest`, `icons/`, `fonts/` (Bricolage Grotesque e IBM Plex, licença OFL, só latin e latin-ext).
- `_build/build.py`: transforma o HTML do artefato no app (`python3 -I build.py artefato.html index.html app fonts.css`) ou no artefato com backup (`... artifact`). `fonts.py` baixa as fontes; `icons.js` desenha os ícones (Playwright).

## Precisa estar num endereço https
O modo offline e o "Instalar" só funcionam servidos por https (GitHub Pages, Netlify, Cloudflare Pages). Abrir o `index.html` direto do disco funciona, mas sem instalar e sem offline garantido.

## Contador de vida (17/12/2026)
Aba "Contador" (também atalho `#contador`). Arquivos próprios: `contador.js` e `contador.css`, carregados pelo `index.html`; **o `index.html` do app agora tem 6 edições à mão** (aba, seção, ponte `window.DiarioMTG`, links), então rodar o `build.py` apaga o contador: refazer as edições ou editar o index direto.
- Duelo MD3: vida, veneno, desfazer, dados, histórico; "Fim" registra cada game e, ao fechar a partida, abre o formulário do diário preenchido (data, evento, deck do oponente, play/draw, G1 e placar; o relato fica vazio de propósito).
- Mesa de 2 a 6: vida, veneno, dano de comandante, eliminação; resultado fica só no histórico do contador (o diário é 1 contra 1).
- Estado em localStorage (`mtg-contador-v1`, `mtg-contador-hist-v1`). Tela ligada via Wake Lock.

## Conta Google e sincronização (17/12/2026)
Opcional, Firebase Auth + Firestore. Arquivos: `sync.js` (gerado), `firebase-config.js` (config pública, `null` = desligado), `firestore.rules`, `SYNC.md` (passo a passo do Firebase). O `index.html` ganhou mais edições à mão (carimbo `syncMark`, ponte `applyRemote`, painel `#sy-panel`), então o `build.py` também apaga isso.
