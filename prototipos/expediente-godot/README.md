# Expediente (Godot)

O Expediente refeito no Godot 4.8, exportado para web. Mesmo jogo do protótipo three.js (`../escritorio/`), com escritório, pessoas e interface desenhados em código, sem arquivos de imagem ou som.

- Jogo: artefato https://claude.ai/artifact/1WKTVWN859At8w2ULFwYK4 (capability `sample` para a IA criar pedidos).
- `expediente.html`: o jogo inteiro num arquivo só (14 MB), já com o SQL de verdade.
- `projeto/`: o projeto Godot (abre no editor: importar `project.godot`). Feito e exportado pelo conector Pagespool Game Builder for Godot (projeto salvo `c992d61437`).
- `ponte.js`: banco da Loja Ponto Azul em sql.js, conferência da entrega e pedidos da IA. O Godot chama `window.expSql` e `window.expAI` por `JavaScriptBridge` (`projeto/sqlb.gd`).
- `montar.mjs`: junta o HTML exportado com o sql.js e a ponte.

## Montar de novo

1. Exportar para web pelo conector (`build_godot_game`, target `web`, projeto `c992d61437`) e baixar o `game-web.html`.
2. `npm i sql.js@1.13.0` numa pasta à parte.
3. `node montar.mjs game-web.html node_modules/sql.js/dist expediente.html`
4. Atualizar o artefato com `expediente.html` como `index.html`.

## Arquivos do projeto

- `main.gd`: dia de trabalho (relógio, pedidos, visitas, mudanças, atraso, entrega, nota do dia). Teclas F2–F6 só no editor.
- `world.gd` ← `props.gd` ← `room.gd` ← `wkit.gd`: câmera, porta, celular na mão, móveis, sala, janela, cidade e luz do dia.
- `person.gd`: pessoas montadas em código (andar, girar, acenar, falar, beber água, olhar para você).
- `ui.gd`, `pc.gd`, `phone.gd`: HUD, balão de fala, avisos, telas de início/pausa/fim, PontoOS e conversa no celular.
- `gbtn.gd`, `ic.gd`, `bar.gd`, `stamp.gd`, `uikit.gd`: botões em degradê, ícones, barras, carimbo da nota.
- `data.gd`: pessoas e pedidos de reserva. `sfx.gd`: sons feitos em código.

## Pendente

- Câmera em pé mais fechada (`world.gd`, `_apply_aspect` e `_pose`): já corrigida no `projeto/`, mas o `expediente.html` ainda é o export anterior (acabaram as gerações do dia no conector).
