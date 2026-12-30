// Junta o HTML exportado pelo Godot com o sql.js e a ponte (ponte.js).
// Uso: node montar.mjs <game-web.html> <pasta do sql.js dist> <saida.html>
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [, , game, dist, out] = process.argv;
if (!game || !dist || !out) { console.error('uso: node montar.mjs game.html dist/ saida.html'); process.exit(1) }
const here = dirname(fileURLToPath(import.meta.url));
let html = readFileSync(game, 'utf8');
const sqljs = readFileSync(join(dist, 'sql-wasm.js'), 'utf8');
const wasm = readFileSync(join(dist, 'sql-wasm.wasm')).toString('base64');
const ponte = readFileSync(join(here, 'ponte.js'), 'utf8');
if (sqljs.includes('</script') || ponte.includes('</script')) throw new Error('script com </script> dentro');
const inject = `<script type="text/plain" id="sql.wasm">${wasm}</script>\n<script>${sqljs}</script>\n<script>${ponte}</script>\n`;
const at = html.indexOf('</head>');
if (at < 0) throw new Error('sem </head>');
html = html.slice(0, at) + inject + html.slice(at);
html = html.replace('<html lang="en">', '<html lang="pt-BR">');
// A trava de rede do export (Content-Security-Policy) bloquearia o runtime do artefato (window.claude);
// o artefato já tem a sua própria política.
html = html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n?/, '');
const SEARCH = 'Jogo 3D de escritório feito no Godot: você é dev de dados de uma loja, colegas chegam na sua mesa ou mandam mensagem no celular com pedidos, e você escreve SQL de verdade no computador para entregar no prazo. Simulador de trabalho com relógio, dinheiro, humor do chefe e nota no fim do dia. Treino de banco de dados em forma de jogo.';
html = html.replace('<title>Expediente</title>', '<title>Expediente</title>\n<meta name="claude:search" content="' + SEARCH + '">');
const PT = [
  ['>Loading Expediente<', '>Abrindo o Expediente<'],
  ['This game needs JavaScript. Open the file in a browser that has it turned on.', 'Este jogo precisa de JavaScript ligado no navegador.'],
  ['`The game did not start in this browser (${error?.message ?? error}). Try a current Chrome, Edge, Firefox or Safari.`', '`O jogo não abriu neste navegador (${error?.message ?? error}). Tente um Chrome, Edge, Firefox ou Safari atual.`'],
  ['"The game has crashed. Reload the page to play again."', '"O jogo travou. Recarregue a página para jogar de novo."'],
  ['"This file is not complete. Get it again, and then open it."', '"O arquivo veio incompleto. Baixe de novo e abra."'],
  ['"The game has ended. Reload the page to play again. If it ends at once each time, it is broken."', '"O jogo fechou. Recarregue a página para jogar de novo."'],
];
for (const [a, b] of PT) html = html.replace(a, b);
writeFileSync(out, html);
console.log(out, (html.length / 1e6).toFixed(1) + ' MB');
