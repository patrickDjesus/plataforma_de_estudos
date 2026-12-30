# Expediente: passagem para refazer no Godot

Responder sempre em português. O usuário é o Patrick (dono do site "Mendonça", veja o `CLAUDE.md` da raiz).

## O que é
O Expediente é um protótipo de jogo que pode substituir o modo **Empresarial** do site. Você é dev de dados da **Loja Ponto Azul** e passa o dia na sua mesa de escritório. Colegas chegam pela porta, ou mandam mensagem no **celular**, com pedidos de dados. Você vai até o **computador do jogo** e escreve **SQL de verdade** para entregar cada pedido no prazo.

- Versão atual (three.js): `prototipos/escritorio/index.html`.
- Artefato do claude.ai: https://claude.ai/artifact/S1t24FpapVq8239sVqHAEf (slug `ca93e857-b3cc-4a09-b839-0d9ac077d0dc`, capability `sample`).
- Ele achou o visual da versão atual **ainda muito ruim**, mesmo depois de 3 designers (3D, animação, UI) aprovarem com nota 8. Por isso pediu para refazer com a skill **Godot Game Design** (plugin Pagespool, que roda pelo conector "Pagespool Game Builder for Godot").

## O que ele pediu (em ordem)
1. Jogo simples no lugar do Empresarial. A pessoa chega e fala, ou manda mensagem no celular, e você resolve no PC do jogo.
2. Visual em 3D.
3. Pegar o celular de verdade: ele aparece na mão, do lado, mostrando a conversa. O escritório tem que ser **menos cartunesco** e as **pessoas de melhor qualidade**. Ninguém pode atravessar parede (o colega atravessava a janela).
4. Câmera: ele disse que estava boa. É a de uma pessoa em pé atrás da mesa, olhando para a mesa, o monitor e a porta à esquerda.
5. Agora: refazer no Godot para o 3D, o design e o estilo melhorarem de verdade.

## Gosto dele
- Gosta de coisas animadas e "gamificadas", com retorno forte ao acertar.
- Textos curtos, sem emoji (só ícones desenhados).
- Botões em degradê, nunca chapados.
- Não gostou de: personagens que parecem bonecos de massinha ou de plástico, sala vazia, braço travado, gente atravessando coisas, balão lento.

## Mecânica atual (refazer igual ou melhor)
- **Dia:** das 09:00 às 18:00, 1 minuto do jogo = 2 s. O relógio para enquanto alguém fala. Pausar está no HUD e também dentro do PC.
- **Pedidos:**
  - O 1º chega às 09:02, os outros a cada 15 a 30 min, com no máximo 3 abertos.
  - Canal "pessoa": anda até a mesa, acena e fala num balão com o botão "Pode deixar!".
  - Canal "celular": o aparelho vibra na mesa, ganha um selo vermelho e aparece um aviso.
  - Se a pessoa chega e você está no PC, ela espera 10 min. Depois vai embora, o humor do chefe cai 3 e o pedido vai pelo celular.
- **Prazo:** 75 min (Iniciante) ou 95 min (Intermediário). Atrasar tira 8 do humor e paga metade. Alguns pedidos mudam no meio, por mensagem ("Mudança no pedido"), com +15 min de prazo.
- **PC (PontoOS):**
  - Lista de pedidos, cada um com barra de prazo, e "Atrasado há N min" quando passa.
  - Objetivo, as tabelas (clicar mostra os dados) e o editor SQL. Shift+Enter roda, Ctrl+Enter entrega.
  - **Conferência:** roda a solução e compara colunas, número de linhas e valores (a ordem só conta se a solução tem ORDER BY).
  - Erro: devolve com o motivo ("Esperava 2 colunas", "Faltou linha", "a ordem não") e o editor treme.
  - Acerto: R$ 120 (Iniciante) ou R$ 200 (Intermediário) voam até o dinheiro, e aparece o botão "Próximo pedido".
- **Banco (SQLite):**
  - `clientes(id, nome, cidade, uf)`
  - `produtos(id, nome, categoria, preco)`
  - `pedidos(id, cliente_id, data, status)`
  - `itens(pedido_id, produto_id, qtd)`
  - Gerado com semente fixa. O banco de pedidos prontos (`BANK`) está em `index.html`.
- **IA:** se houver `sample` (claude.ai), gera pedidos novos (o prompt está em `askAI`); senão usa o `BANK`.
- **Pessoas:** Bia (gerente, roxo), Caio (vendas), Duda (financeiro), Rafa (suporte) e um colega de terno que só passa para beber água.
- **Fim do dia:** carimbo S/A/B/C/D, R$ em destaque, números subindo e a lista dos pedidos (Entregue/Faltou).

## O que os designers apontaram (vale para o Godot também)
- **3D:**
  - Janela de verdade mostrando a cidade.
  - Sol baixo entrando pela janela; à tarde (16h às 18h) a luz fica laranja e as luzes dos prédios acendem.
  - Cantos com sombra e sala cheia: 2ª mesa, cabideiro, lixeira, ar-condicionado, planta e bebedouro.
  - Materiais sem cor chapada, pessoas sem cara de plástico e mãos não grandes demais.
- **Animação:**
  - Em pé reto (não agachado) e andar natural.
  - Girar parado antes de mudar de direção.
  - Acenar ao chegar e gesticular com a palma aberta ao falar.
  - Olhar para o jogador.
  - A porta abre antes de a pessoa passar.
  - Beber água com copo na mão.
- **UI e sensação de jogo:**
  - HUD visível também dentro do PC.
  - Acerto com festa ("+R$" voando e pop) e erro com tremida.
  - Barra de prazo, pausa com tela própria, tela de início sobre a cena com 3 ícones.
  - **Celular em pé (390x844) tem que dar para jogar:** câmera própria e chat numa folha de baixo.

## Pontos técnicos para o Godot
- **SQL no navegador:** o builder do Godot não roda add-ons (godot-sqlite fica de fora). O caminho provável é exportar para `web` e rodar o SQL no **sql.js** da própria página, chamando pelo `JavaScriptBridge`. Os arquivos `sql-wasm.js` e `sql-wasm.wasm` estão em `node_modules/sql.js/dist` do repositório.
  - Outra saída: um avaliador próprio em GDScript só com o SQL que os pedidos usam. É arriscado.
  - Confirmar que o export web do Godot abre dentro de um Artifact do claude.ai. A CSP só aceita imagens via data:/blob:. O `.wasm` do sql.js já funciona lá.
- **Editor de texto:** `CodeEdit` do Godot com destaque de SQL.
- **Personagens:** os da versão atual são Kenney "Animated Characters Protagonists" (CC0, arquivos `.glb` nesta pasta, créditos em `CREDITOS.txt`). Pode trocar por algo de mais qualidade, desde que seja CC0 ou próprio.

## Regras do projeto
- Commits terminam com as linhas de coautoria e sessão (veja as mensagens anteriores). Push com `git push origin main`.
- Não mexer nos dados dele no site (nuvem do claude.ai).
- Ao atualizar um artefato, dizer "atualizei" ou "criei", nunca "publiquei".
