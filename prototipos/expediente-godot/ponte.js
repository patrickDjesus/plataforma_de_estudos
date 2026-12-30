/* Ponte do Expediente (Godot) com o SQL de verdade (sql.js) e a IA do claude.ai.
   O Godot chama window.expSql e window.expAI por JavaScriptBridge (sqlb.gd).
   montar.mjs põe este arquivo, o sql-wasm.js e o .wasm em base64 dentro do HTML exportado. */
(() => {
  'use strict';
  /* ---------- banco da Loja Ponto Azul (igual ao protótipo three.js) ---------- */
  const rnd = (() => { let x = 20261230; return () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648 })();
  const CLI = [['Ana Souza','São Paulo','SP'],['Bruno Lima','Campinas','SP'],['Carla Dias','Rio de Janeiro','RJ'],['Diego Alves','Niterói','RJ'],['Elisa Rocha','Belo Horizonte','MG'],['Fábio Nunes','Curitiba','PR'],['Gabi Torres','Porto Alegre','RS'],['Heitor Melo','Recife','PE'],['Iara Costa','Salvador','BA'],['João Pires','São Paulo','SP'],['Karen Luz','Belo Horizonte','MG'],['Léo Martins','Rio de Janeiro','RJ']];
  const PROD = [['Caneca Azul','Casa',39.9],['Camiseta Básica','Roupas',59.9],['Moletom','Roupas',149.9],['Fone Bluetooth','Eletrônicos',199.9],['Carregador USB-C','Eletrônicos',79.9],['Mochila','Acessórios',189.9],['Garrafa Térmica','Casa',89.9],['Boné','Acessórios',49.9],['Teclado Mecânico','Eletrônicos',349.9],['Luminária','Casa',129.9]];
  const STATUS = ['entregue','entregue','entregue','enviado','cancelado','pendente'];
  const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
  let SETUP = `CREATE TABLE clientes(id INTEGER PRIMARY KEY, nome TEXT, cidade TEXT, uf TEXT);
CREATE TABLE produtos(id INTEGER PRIMARY KEY, nome TEXT, categoria TEXT, preco REAL);
CREATE TABLE pedidos(id INTEGER PRIMARY KEY, cliente_id INTEGER, data TEXT, status TEXT);
CREATE TABLE itens(pedido_id INTEGER, produto_id INTEGER, qtd INTEGER);\n`;
  CLI.forEach((c, i) => SETUP += `INSERT INTO clientes VALUES(${i + 1},${q(c[0])},${q(c[1])},${q(c[2])});\n`);
  PROD.forEach((p, i) => SETUP += `INSERT INTO produtos VALUES(${i + 1},${q(p[0])},${q(p[1])},${p[2]});\n`);
  for (let i = 1; i <= 32; i++) {
    const m = i % 3 === 0 ? 12 : 11, d = 1 + Math.floor(rnd() * 27);
    const st = i % 7 === 0 ? 'pendente' : STATUS[Math.floor(rnd() * STATUS.length)];
    SETUP += `INSERT INTO pedidos VALUES(${i},${1 + Math.floor(rnd() * CLI.length)},'2026-${m}-${String(d).padStart(2, '0')}',${q(st)});\n`;
    const n = 1 + Math.floor(rnd() * 3), used = new Set();
    for (let k = 0; k < n; k++) { const p = 1 + Math.floor(rnd() * PROD.length); if (used.has(p)) continue; used.add(p); SETUP += `INSERT INTO itens VALUES(${i},${p},${1 + Math.floor(rnd() * 3)});\n` }
  }

  /* ---------- motor SQL ---------- */
  let SQL = null;
  function runQ(sql) {
    const db = new SQL.Database();
    try { db.run(SETUP); const r = db.exec(sql); const last = r[r.length - 1]; return { cols: last ? last.columns : [], rows: last ? last.values : [] } }
    finally { db.close() }
  }
  const cell = (v) => typeof v === 'number' ? String(Math.round(v * 100) / 100) : String(v ?? '').trim().toLowerCase();
  function compare(user, sol) {
    let a;
    try { a = runQ(user) } catch (e) { return { ok: false, msg: 'Erro no SQL: ' + e.message, cols: [], rows: [] } }
    const b = runQ(sol);
    const out = (ok, msg) => ({ ok, msg, cols: a.cols, rows: a.rows.slice(0, 200) });
    if (a.cols.length !== b.cols.length) return out(false, `Esperava ${b.cols.length} coluna(s), veio ${a.cols.length}.`);
    if (a.rows.length !== b.rows.length) return out(false, a.rows.length > b.rows.length ? `Veio linha a mais (${a.rows.length}, esperava ${b.rows.length}).` : `Faltou linha (${a.rows.length}, esperava ${b.rows.length}).`);
    const key = (r) => r.map(cell).join('|');
    let x = a.rows.map(key), y = b.rows.map(key);
    const ordered = /order\s+by/i.test(sol);
    if (!ordered) { x = x.sort(); y = y.sort() }
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return out(false, ordered && [...x].sort().join() === [...y].sort().join() ? 'Os dados estão certos, mas a ordem não.' : 'Os valores não batem com o que foi pedido.');
    return out(true, '');
  }
  const goodRows = (sql) => { try { const r = runQ(sql); return r.rows.length > 0 && r.rows.length <= 40 } catch { return false } };

  window.expSql = {
    ready: false,
    run(sql) {
      try { const r = runQ(sql); return JSON.stringify({ ok: true, cols: r.cols, rows: r.rows.slice(0, 200), n: r.rows.length }) }
      catch (e) { return JSON.stringify({ ok: false, err: String(e.message || e), cols: [], rows: [] }) }
    },
    check(user, sol) { return JSON.stringify(compare(user, sol)) },
    good(sql) { return goodRows(sql) },
  };

  /* ---------- IA: pedidos novos ---------- */
  const PEOPLE = ['Bia', 'Caio', 'Duda', 'Rafa'];
  let ai = null, busy = false;
  const queue = [];
  window.expAI = {
    on: false,
    take() { const r = queue.shift(); return r ? JSON.stringify(r) : '' },
    async ask(lv, recent) {
      if (!ai || busy || queue.length >= 2 || !SQL) return;
      busy = true;
      try {
        const prompt = `Você cria pedidos de trabalho para um jogo de escritório em que o jogador escreve SQL (SQLite).
Empresa: Loja Ponto Azul (loja online). Banco:
clientes(id, nome, cidade, uf)  -- 12 clientes; uf: SP, RJ, MG, PR, RS, PE, BA
produtos(id, nome, categoria, preco) -- categorias: Casa, Roupas, Eletrônicos, Acessórios
pedidos(id, cliente_id, data TEXT 'AAAA-MM-DD' entre 2026-11-01 e 2026-12-28, status: entregue, enviado, cancelado, pendente)
itens(pedido_id, produto_id, qtd)
Nível: ${lv === 1 ? 'iniciante: SELECT, WHERE, ORDER BY, LIMIT, COUNT simples. Uma tabela só.' : 'intermediário: JOIN, GROUP BY, HAVING, SUM/COUNT/AVG, DISTINCT.'}
Quem pede: um de Bia (gerente), Caio (vendas), Duda (financeiro), Rafa (suporte).
Regras: a fala é informal, em português do Brasil, 1 ou 2 frases, sem nomes de tabela ou coluna, e diz exatamente quais informações quer e se a ordem importa. Valores numéricos com ROUND(...,2). Nada de emoji.
Mudança (em metade das vezes): algo que a pessoa manda depois mudando o pedido (filtro, ordem, coluna a mais), com o SQL novo.
Não repita estes: ${recent || 'nenhum'}
Responda só JSON: {"de":"Bia","canal":"pessoa" ou "celular","fala":"...","sql":"SELECT ...","mud":null ou {"fala":"...","sql":"SELECT ..."}}`;
        const r = await ai.json(prompt, { modelTier: 'default' });
        const sel = (s) => /^\s*(select|with)\b/i.test(s || '');
        if (r && PEOPLE.includes(r.de) && sel(r.sql) && goodRows(r.sql) && typeof r.fala === 'string') {
          if (r.mud && !(sel(r.mud.sql) && typeof r.mud.fala === 'string' && goodRows(r.mud.sql) && JSON.stringify(runQ(r.mud.sql).rows) !== JSON.stringify(runQ(r.sql).rows))) r.mud = null;
          queue.push({ lv, de: r.de, canal: r.canal === 'pessoa' ? 'pessoa' : 'celular', fala: r.fala, sql: r.sql, mud: r.mud || null });
        }
      } catch (e) { if (e && e.code === 'not_granted') { ai = null; window.expAI.on = false } }
      busy = false;
    },
  };

  /* ---------- abrir ---------- */
  (async () => {
    try {
      const b64 = document.getElementById('sql.wasm').textContent.trim();
      const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      SQL = await initSqlJs({ wasmBinary: bin.buffer });
      window.expSql.ready = true;
    } catch (e) { console.error('sql.js não abriu', e) }
    try { ai = (await window.claude?.use?.('sample')) || null } catch { ai = null }
    window.expAI.on = !!ai;
  })();
})();
