# Mendonça: notas para o Claude

Site pessoal de estudos do Patrick. **Sempre responder em português.** Detalhes de produto em `docs-decisoes.md`; Vercel/Supabase em `docs-supabase.md`.

## Onde roda
- **Uso real:** Artifact do claude.ai → https://claude.ai/artifact/9xDXDsSC1pNCW3nhMhkZV6 (IA pela conta Pro via `sample`, dados na nuvem do claude.ai via `db`). Capabilities: dictation, sample, db, user.
- **Reserva:** Vercel + Supabase (`api/ia.ts`, `src/lib/supabase.ts`). Não está em uso (a API do Claude é paga à parte).

## Publicar uma mudança (sempre os dois)
```bash
npx tsc --noEmit -p . && npx vitest run
npx vite build --mode artifact --base ./ --outDir dist-artifact
rm -f artifact/app.js artifact/app.css && cp dist-artifact/assets/*.js artifact/app.js && cp dist-artifact/assets/*.css artifact/app.css
git add -A && git commit -m "..." && git push origin main
```
Depois publicar `artifact/mendonca.html` com files `{app.js, app.css}` na URL acima (Artifact tool, sem `capabilities` para manter as atuais). O build `--mode artifact` precisa sair num arquivo JS só.

## Stack
React 19, TypeScript, Vite 8, Tailwind v4, react-router 7 (MemoryRouter no Artifact), Dexie 4 (IndexedDB) + sincronização em `src/lib/cloud.ts` (claude.ai `db` ou Supabase). IA em `src/lib/ai.ts`.

## Gosto do usuário (importante)
- Visual atual (tema claro, cartões, ícones com degradê, painel com barra lateral escura no Início) é o que ele gosta. Tentativas de "redesign editorial"/tema creme foram rejeitadas e revertidas: não refazer o visual sem ele pedir.
- Ele gosta de coisas animadas e "gamificadas" (rank, Rush, Mendi a coruja-buraqueira mascote; antes era a Capi, capivara). Mascote desenhada em `src/components/Capybara.tsx` (nome do componente mantido). Emojis viram ícones desenhados em `src/components/Fx.tsx`.
- Textos curtos; sem explicação longa em botões.

## Regras do app que já foram decididas
- Áreas: Faculdade (≥2/3 do tempo), Ensino Médio, Idiomas (Inglês). Semana temática: 1 matéria por área; a do Ensino Médio é sorteada na roleta do check-in.
- Planejamento padrão: **horas por dia** (`Week.dailyMinutes`, blocos `flex` sem hora); horários fixos são opção.
- Bloco não marcado fica **pendente** por 24h depois do fim (no modo horas: depois do fim do dia) antes de virar perdido (`GRACE_MS` em `src/db/repo.ts`).
- Nuvem do claude.ai: limite de 25.000 registros; faxina remove marcas de apagado com mais de 30 dias; contador em Ajustes.
- Rank e emblemas em `src/lib/rank.ts`, `src/components/RankArt.tsx`.
- Progresso único: **Rank** (sem XP/nível; o dinheiro da Carteira não mexe em rank, cargo nem nota) + **Obrigatório do dia** (1 desafio de código, 1 de banco, 10 questões; `src/lib/dailyDuty.ts`). Sequência = dias seguidos fechando o obrigatório (domingo é folga). Meta de 20 questões foi removida.
- Blocos de estudo são **só da matéria** (sem tópico imposto). Ao começar, sugestões de tópico (vermelhos do mapa / não estudados); ao terminar, "o que estudou" opcional (vem marcado se editou nota do tópico).
- Replanejar **reaproveita** blocos (`reuseBlocks` em `src/db/repo.ts`) para não encher a nuvem de marcas de apagado.
- Notas nascem quando você clica no tópico no Caderno (as 360 notas vazias padrão foram removidas).
- Recuperação: abas Hoje (revisões + "Esquecendo") / **Lembrar** / Erros / Cartões. Lembrar (`src/components/NoteRecall.tsx`, `src/lib/recall.ts`): reescrever uma nota do Caderno de memória (colar bloqueado); nota com 120+ palavras permite ler por até 1 min antes e tranca; a Mendi compara as ideias e dá nota (guardada em `Note.recalls`, volta em 1/3/7 dias e alimenta a revisão do tópico). "Mapa e matérias" é uma página só (`/mapa` e `/materias`).
- Banco de dados (Questões): Desafios, **Empresarial** (`SqlOffice`, banco que muda a cada pedido, `src/lib/sqlOffice.ts`) e Terminal livre. Empresarial de banco segue a escada do Código: 4/5/6/7 pedidos por cargo (`SQL_OFFICE`); Estagiário só usa SQL básico, 1 coisa por pedido, 2 tabelas, sem incidente; Estagiário e Júnior recebem o cartão "Novo: COMANDO" (`SqlTask.concept`) quando aparece um comando pela 1ª vez (ele reclamou que tinha que pesquisar tudo). SQLite via sql.js com o .wasm embutido.
- Nuvem: nome do documento passa por `docIdOf` (a nuvem recusa "/").
- Código (Questões): portas Desafios (Treino/Empresarial), **Pipeline** (SELECT extrai, Python transforma; `src/components/CodeExtras.tsx`), **Entrevista** (3 desafios, 45 min, nota) e Falar com a Mendi (Revisar meu código / Tirar dúvida). Python roda de verdade (MicroPython em worker, `src/lib/pyRun.ts`); pandas não dá para embutir, o substituto é o tema "Dados (tabelas)". Desafios gerados só entram se a solução da IA passa nos próprios testes. O editor começa vazio (ele escreve a função do zero, `blankStart`); só Debug, bug, refatorar e revisão trazem código pronto. Pontos fracos em `src/lib/weakness.ts`.
- **Carreira** (`src/lib/career.ts`, `CareerCard`, `PromotionExam`): cargos separados no Código e no Banco, Estagiário → Júnior → Júnior+ → Pleno. Promoção "brutal": requisitos por cargo em `REQS` (entregas 25/40/60, média das últimas 20 ≥ 8/8,3/8,5, dias diferentes 10/15/25, temas 5/7/9, projetos do Empresarial terminados 1/2/3) liberam a **prova** (3 tarefas do próximo cargo, 60 min, acertar as 3; reprovar ou sair = 3 dias de espera; a prova nasce reprovada em `db.exams` e só vira aprovada no fim). Ver a solução antes de resolver grava nota 0 (`fail`). Nota da entrega: 10 − 2 por devolução − 1,5 por dica − 1 se passou do dobro da estimativa (mín. 2). Nunca desce. O nível de Treino, Pipeline, Empresarial e Desafios de banco é travado pelo cargo. No Empresarial só aparece o banner do cargo (`RoleBanner`).
- Treino de código = pedido de trabalho: estimativa de tempo antes de abrir o editor, testes escondidos do QA na entrega (cada devolução tira 2 da nota), pedido incompleto (`hiddenRule`, pergunte a quem pediu), pedido que muda depois da 1ª aprovação (`change`) e biblioteca da empresa (`library`, roda junto com o código). A chance de cada situação cresce com o cargo (`SITUATIONS`).
- **Carteira e loja** (`/carteira`, Mais; no celular pelo selo do saldo no topo): salário por entrega do Treino/Desafios = `RATE[cargo]` × nota/10 (60/110/160/240), bônus de projeto do Empresarial, de promoção e de 5 notas 10 seguidas (`src/lib/wallet.ts`, tudo recalculado das marcas de carreira; `db.wallet` só guarda compras, depósitos e saques). Pagamento cai na **sexta** com holerite animado (`Wallet.tsx`). Poupança rende 1% por sexta; contas da casa só descontam em semana com entrega. Loja (`ShopArt.tsx`, desenhos próprios, sem emoji): itens da mesa (cena da mesa no topo da Carteira), roupas da Mendi (`Capybara.tsx`, prop `outfit`), casas (mudam a janela), temas do editor (`editorThemes.ts`, vars `--cm-*`) e confortos: café (+10 min no prazo, 1/dia), trocar a tarefa em andamento (R$ 80) e folga (salva a sequência do obrigatório, 1/semana). Dinheiro **nunca** compra promoção nem nota.
- **Loja sem fim** (`src/lib/shopCatalog.ts`, catálogo + raridade comum/raro/épico/lendário): abas Mesa, Mendi, Casa, Editor (temas, cursor, efeito ao digitar com combo, som das teclas), Vitórias (efeito e som: `confetti()` em `sfx.ts` usa o equipado; partículas em `src/lib/particles.ts`), Site (cor de destaque, fundo animado, clique, rastro do mouse) e Títulos (aparecem no Início). Equipados em `Settings.equip` por espaço; `src/lib/cosmetics.ts` aplica (vars `--color-brand*`, `html[data-cursor]`, ouvintes). Desenhos em `src/components/CosmeticArt.tsx`. O visual padrão só muda se ele equipar. **Vitrine do dia**: 4 itens limitados sorteados pela data (igual em todo aparelho, `dailyShop`) + 1 oferta −30%; limitados fora da vitrine mostram "Só na vitrine". **Caixa surpresa** R$ 450 sorteia item que ele não tem (o item fica em `WalletEvent.ref`). Selo do saldo pisca quando a vitrine tem lendário que ele não tem.
- **Portfólio** (`/portfolio`, Mais): projetos do modo Empresarial (código e banco) viram cases com README em Markdown (`src/lib/portfolio.ts`); aba "Códigos aprovados" é a antiga Biblioteca. Das ideias de "auge dos estudos" ele só quis essa; as outras (importar ementa, botão único, 3 perguntas no fim do bloco, nota vira revisão, reta final de prova) foram recusadas.

## Testes
`npx vitest run` (unitários). Testes de ponta a ponta eram scripts Playwright temporários fora do repositório; recriar se precisar (a página falsa de `window.claude` simula `sample`, `db` e `user`).
