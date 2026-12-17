# Conta Google e sincronização (opcional)

O app continua funcionando offline e sem login. Quem quiser entra com o Google (aba Dados → "Conta e sincronização") e o histórico passa a ser copiado para a nuvem e para os outros aparelhos da mesma conta.

## Como funciona
- Backend: **Firebase Authentication (Google) + Cloud Firestore**, plano gratuito **Spark** (sem cartão de crédito). O app usa o Firestore "lite" (REST), sem fila offline do SDK: o offline é o próprio localStorage do app.
- Cada partida, lista, histórico de amigo e o nome do perfil é um documento em `users/{uid}/records`, com carimbo de hora (`u`). Mescla **por registro, último a escrever vence**; apagar vira uma "lápide" para valer nos outros aparelhos. Conflito (mesmo registro editado nos dois lados antes de sincronizar) vence a edição mais recente, e o app avisa quantos foram.
- Primeiro login num aparelho que já tem dados: junta com o que está na conta (nada é apagado). Se o aparelho tinha outra conta, o app pergunta se junta ou limpa.
- Sincroniza ao entrar, ao voltar a ter internet, ao abrir o app e alguns segundos após cada mudança. O `sync.js` (SDK empacotado, ~230 KB) só é carregado se a pessoa já entrou ou clica em "Entrar".
- Backup .json continua igual. "Apagar minha conta e dados da nuvem" apaga os documentos e a conta Google-Firebase (os dados do aparelho ficam).
- Segurança: `firestore.rules` só deixa cada pessoa ler/gravar a própria pasta. A `apiKey` do Firebase é pública por desenho; **não há segredo no repositório**.

## Custos e limites (plano Spark, conferir na página de preços do Firebase)
Cota diária grátis do Firestore na casa de 50 mil leituras, 20 mil gravações e 1 GiB guardado; Authentication com Google sem custo. O app lê só o que mudou (sincronização incremental), então um jogador comum fica longe do limite. Se passar, o Firebase para de responder até o dia seguinte (não cobra, pois sem cartão); o app segue funcionando localmente.
Alternativa: Supabase (Postgres). Também é grátis, mas pausa projetos inativos e exige escrever o SQL e as políticas; o Firebase foi escolhido pela simplicidade.

## O que o Raul precisa fazer (uma vez, ~10 min)
1. Entrar em https://console.firebase.google.com com a conta Google → **Adicionar projeto** (ex.: `diario-mtg`), desligar o Google Analytics.
2. **Build → Authentication → Vamos começar → Provedores de login → Google → Ativar**, escolher o e-mail de suporte, salvar.
3. Authentication → **Configurações → Domínios autorizados → Adicionar domínio**: `raulpullino-cell.github.io` (o app publicado no GitHub Pages). `localhost` já vem na lista.
4. **Build → Firestore Database → Criar banco de dados** → modo de produção → escolher região (ex.: `southamerica-east1`, São Paulo).
5. Firestore → aba **Regras** → colar o conteúdo de `firestore.rules` → **Publicar**.
6. **Configurações do projeto (engrenagem) → Seus apps → `</>` (Web)** → apelido `diario-mtg` (sem Hosting) → copiar o objeto `firebaseConfig` (apiKey, authDomain, projectId, appId).
7. Colar esses valores em `firebase-config.js` (trocando `null`), trocar `VERSION` no `sw.js`, e fazer commit. Ou mandar para mim os valores (são públicos) que eu faço o commit.
8. (Recomendado) Google Cloud Console → APIs e serviços → Credenciais → a chave "Browser key" → **Restrições de aplicativo: sites** → `https://raulpullino-cell.github.io/*` e `https://SEU-PROJETO.firebaseapp.com/*`.

## Limites conhecidos
- Login por popup. No iPhone, no app instalado (tela de início), o popup do Google pode ser bloqueado; se acontecer, entre uma vez pelo Safari normal (a sessão vale só ali) — a ser avaliado após o primeiro teste real.
- Não testei contra um Firebase real (o ambiente de desenvolvimento não alcança o Google): a lógica de mesclagem tem teste (`_build/sync-test.mjs`) e a interface foi conferida, mas o primeiro login precisa ser testado pelo Raul.

## Para desenvolver
`_build/sync-src.js` é o código; `_build/build-sync.sh` gera `sync.js` (precisa de node e internet). Mudou o código, rode o script e troque `VERSION` do `sw.js`. Teste do núcleo: ver comentário em `_build/sync-test.mjs` (empacotar `sync-src.js` com esbuild `--platform=node` e rodar).
