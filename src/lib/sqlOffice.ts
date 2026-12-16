import type { SqlProject, SqlTask } from '../db/types'
import { heatMood, sqlHeatRules } from './heat'

/*
 * Modo Empresarial de banco de dados: o banco da empresa muda a cada pedido.
 * Estado antes do pedido i = montagem + (mudança e solução de cada pedido anterior que alterou o banco) + mudança do pedido i.
 */

/** SQL que monta o banco do jeito que ele está quando o pedido `i` chega. */
export function stateBefore(p: Pick<SqlProject, 'setup' | 'tasks'>, i: number): string {
  const parts = [p.setup]
  p.tasks.slice(0, i).forEach((t) => {
    if (t.patch) parts.push(t.patch)
    if (t.answer === 'alteracao') parts.push(t.solution)
  })
  const cur = p.tasks[i]
  if (cur?.patch) parts.push(cur.patch)
  return parts.map((x) => x.trim().replace(/;?\s*$/, ';')).join('\n')
}

export const KIND_LABEL: Record<SqlTask['kind'], string> = { relatorio: 'Relatório', correcao: 'Correção de dados', estrutura: 'Estrutura', incidente: 'Incidente' }

/** O que cada cargo recebe no Empresarial de banco (mesma escada do Código: 4, 5, 6, 7 pedidos). */
export const SQL_OFFICE: Record<string, { tasks: number; tables: string; rows: string; rules: string; concepts: boolean }> = {
  Estagiário: {
    tasks: 4,
    tables: '2 tabelas pequenas (no máximo 5 colunas cada), ligadas por uma chave estrangeira',
    rows: '6 a 10',
    concepts: true,
    rules: `PRIMEIRO EMPREGO, ele está aprendendo SQL agora. Só pode usar: SELECT com colunas escolhidas, apelido com AS, conta entre colunas, DISTINCT, WHERE (=, >, <, AND, OR, LIKE simples, IN, BETWEEN, IS NULL), ORDER BY, LIMIT, COUNT/SUM/AVG/MIN/MAX, GROUP BY simples, JOIN simples entre as 2 tabelas, UPDATE ou INSERT simples com WHERE pela chave. PROIBIDO: subconsulta, HAVING, LEFT JOIN, CASE WHEN, funções de janela, CTE, strftime, ALTER, índice, DELETE, incidente, backup e "mudanca".
- Cada pedido pede UMA coisa só (uma consulta com 1 ou 2 colunas, um filtro ou uma conta). Nada de "traga X, Y e Z ordenado por W filtrando V".
- A "mensagem" tem 1 ou 2 frases curtas, com palavras do dia a dia, e diz o nome exato das colunas. Sem jargão de banco que ele não conhece.`,
  },
  Júnior: {
    tasks: 5,
    tables: '2 ou 3 tabelas',
    rows: '8 a 14',
    concepts: true,
    rules: `Pode usar o do Estagiário mais: LEFT JOIN, COUNT(DISTINCT), HAVING, CASE WHEN simples, subconsulta simples no WHERE, DELETE e UPDATE com WHERE, datas como texto (comparar 'AAAA-MM-DD'). PROIBIDO: funções de janela, CTE, índice, incidente, backup. No máximo 1 pedido com "mudanca".
- Cada pedido pede no máximo 2 coisas. "mensagem" com 2 frases, dizendo as colunas.`,
  },
  'Júnior+': {
    tasks: 6,
    tables: '3 ou 4 tabelas',
    rows: '8 a 18',
    concepts: false,
    rules: `Relatórios (filtro, agrupamento, JOIN, subconsulta, CASE WHEN, datas com strftime, CTE simples), correção de dados (UPDATE/DELETE com cuidado no WHERE), estrutura (CREATE TABLE/ALTER TABLE/INSERT) e limpeza (nomes com espaço, duplicados). Pode ter 1 pedido "incidente" (veja abaixo). No máximo 2 pedidos com "mudanca".`,
  },
  Pleno: {
    tasks: 7,
    tables: '3 a 5 tabelas',
    rows: '8 a 20',
    concepts: false,
    rules: `Tudo vale: funções de janela, CTE, CASE WHEN, subconsulta correlacionada, datas com strftime, índice, correção de dados, estrutura e limpeza. Exatamente 1 pedido "incidente" (veja abaixo). No máximo 3 pedidos com "mudanca". "mensagem" de 2 a 4 frases, com personalidade.`,
  },
  Sênior: {
    tasks: 7,
    tables: '4 a 6 tabelas',
    rows: '10 a 25',
    concepts: false,
    rules: `Banco de empresa madura, com legado: nomes ruins em colunas antigas, dados duplicados e uma tabela de log grande (gerada com WITH RECURSIVE). Tudo do Pleno e mais: deduplicar mantendo a linha mais recente, carga incremental (upsert com ON CONFLICT), relatório com várias CTEs encadeadas e funções de janela (LAG, ranking, média móvel), e 1 pedido de desempenho (criar o índice certo; a "conferencia" é EXPLAIN QUERY PLAN da consulta lenta). Exatamente 1 "incidente". Pelo menos 1 pedido VAGO de propósito ("o número de clientes ativos tá estranho"): a regra certa está escondida nos dados. No máximo 3 com "mudanca".`,
  },
  'Tech Lead': {
    tasks: 7,
    tables: '5 ou 6 tabelas',
    rows: '10 a 25',
    concepts: false,
    rules: `Ele lidera o time de dados. Tudo do Sênior e mais: 1 pedido de modelagem (criar tabelas novas com chaves e restrições para uma necessidade de negócio e migrar os dados das antigas), 1 pedido de qualidade (consulta que lista as linhas que quebram regras: chave órfã, valor fora da faixa, data no futuro), 1 relatório executivo (crescimento mês a mês, retenção ou funil) e 1 "incidente" grave (dois problemas juntos). Mensagens curtas, de diretor, sem detalhe técnico: ele decide como fazer. No máximo 3 com "mudanca".`,
  },
}

export const projectPrompt = (role: string, avoid: string[], plan: Focus[] = [], hook = '', sector = '', heat = 1) => {
  const chaos = sqlHeatRules(heat)
  const lv = SQL_OFFICE[role] ?? SQL_OFFICE.Estagiário
  const incidente = plan.length ? plan.some((f) => f.tipo === 'incidente') : role !== 'Estagiário' && role !== 'Júnior'
  return `Você cria um projeto de TREINO DE BANCO DE DADOS no estilo "primeiro emprego": uma empresa brasileira inventada e um(a) gerente que faz pedidos em SQL para quem trabalha com dados lá.
O banco é SQLite (sem SHOW, AUTO_INCREMENT, NOW(); datas como texto 'AAAA-MM-DD'; use INTEGER PRIMARY KEY).
Cargo de quem recebe os pedidos: ${role}. ${avoid.length ? `Não repita estas empresas: ${avoid.slice(0, 10).join(', ')}.` : ''}
Regras:
- Empresa realista e simpática${sector ? ` do ramo: ${sector}` : ' (padaria, loja de games, clínica vet, academia, transportadora, e-commerce de tênis...)'}. ${lv.tables}, nomes em português, sem acento, snake_case, com chave primária, e ${lv.rows} linhas por tabela com dados variados (inclua o que os pedidos vão precisar: datas, campos vazios, textos parecidos...).
- Exatamente ${plan.length || lv.tasks} pedidos contando uma história curta da empresa${hook ? `. Situação deste mês: ${hook}` : ''}.
${plan.length ? `- ROTEIRO OBRIGATÓRIO (um pedido por item, nesta ordem; o comando do foco é o centro do pedido e a "solucao" usa ele):
${plan.map((f, i) => `  ${i + 1}. [${f.tipo}] ${f.text}`).join('\n')}
` : ''}- ${lv.rules}
${chaos ? `${chaos}
` : ''}${incidente ? `- Pedido "incidente": a "mudanca" desse pedido SIMULA um acidente (ex.: um colega rodou UPDATE sem WHERE e zerou os preços) e antes disso guarda uma cópia (CREATE TABLE backup_xxx AS SELECT ... da tabela, feita na véspera). A mensagem é de pânico. Ele recupera os dados a partir do backup sem perder o que é de hoje. "resposta": "alteracao", com "conferencia".
` : ''}- "resposta": "consulta" se a resposta é um SELECT; "alteracao" se muda o banco.
- "solucao": o SQL certo. Para consulta, termina com o SELECT da resposta; se a ordem importa, peça na mensagem e use ORDER BY.
- "conferencia": só para "alteracao": um SELECT com ORDER BY que mostra se o banco ficou certo. Para consulta, "".
- "mudanca": SQL que muda a empresa ANTES do pedido (ex.: chegou uma tabela nova). Só onde as regras deixam; senão "".
- "dica": uma pista curta que não entrega a resposta.
${lv.concepts ? `- "conceito": quando o pedido usa um comando que ainda não apareceu nos pedidos anteriores deste projeto (além de SELECT e FROM), explique ele: {"nome":"GROUP BY","explicacao":"1 ou 2 frases bem simples, como para quem nunca viu","exemplo":"um SQL de 1 ou 2 linhas usando uma tabela INVENTADA (produtos, alunos...), NÃO a resposta do pedido"}. Senão null.` : '- "conceito": null.'}
Responda SOMENTE com JSON:
{"empresa":"","setor":"","resumo":"1 frase sobre a empresa","gerente":{"nome":"","cargo":"","genero":"m"},"montagem":"CREATE TABLE ...; INSERT ...;","pedidos":[{"titulo":"","tipo":"relatorio ou correcao ou estrutura${incidente ? ' ou incidente' : ''}","mensagem":"","resposta":"consulta","mudanca":"","solucao":"","conferencia":"","dica":"","conceito":null}]}`
}

export const managerReplyPrompt = (p: SqlProject, t: SqlTask, code: string, ok: boolean, reason: string) => `Você é ${p.manager.name}, ${p.manager.role} na ${p.company}. Fale como no chat do trabalho, em português do Brasil, 1 a 3 frases curtas, com sua personalidade.
Pedido que você fez: "${t.message}"
SQL que o estagiário entregou:
${code}
Resposta certa (NÃO mostre): ${t.solution}
Resultado: ${ok ? 'CERTO' : `ERRADO: ${reason}`}
${heatMood(p.heat)}
${ok ? 'Agradeça e, se der, comente algo do resultado para o negócio (sem inventar números que não viu).' : 'Diga o que não bateu de forma clara e dê uma pista do que olhar, sem entregar a consulta.'}
Responda só a fala.`

/** Avaliação final do projeto de banco: o SQL de cada pedido, por critério. */
export const finalPrompt = (p: SqlProject) => `Você é ${p.manager.name}, ${p.manager.role} na ${p.company}, fechando o projeto de banco de dados de alguém no cargo ${p.level}.
Pedidos e o SQL que ele entregou (já aprovados pelo resultado):
${p.tasks.map((t, i) => `${i + 1}. [${KIND_LABEL[t.kind]}] ${t.title}: "${t.message.slice(0, 220)}"\nEntregas até aprovar: ${t.attempts}\n\`\`\`sql\n${t.code.trim().slice(0, 1200)}\n\`\`\``).join('\n')}
Dê a avaliação final, rígida mas justa para o cargo ${p.level}. Nota de 0 a 10 por critério:
- "clareza": formatação, apelidos claros, sem coisa sobrando;
- "eficiencia": JOIN no lugar de subconsulta repetida, filtra cedo, não lê a tabela à toa;
- "seguranca": UPDATE e DELETE sempre com WHERE certo, não apaga dado sem precisar, recupera sem perder o que é novo;
- "testes": quantas entregas precisou até aprovar (1 por pedido = 10; muitas tentativas baixam).
A "nota" geral é a média arredondada. Veredito de 1 a 2 frases e até 3 dicas concretas (cite trechos do SQL).
Português do Brasil, tom de chefe que quer ver a pessoa crescer.
Responda SOMENTE com JSON: {"nota":8,"notas":{"clareza":8,"eficiencia":7,"seguranca":9,"testes":8},"veredito":"","dicas":[""]}`

/* ---------------- Roteiro do projeto ---------------- */

/** Um foco possível de pedido: o comando que é o centro dele. `lv` é a dificuldade (só para a ordem). */
export type Focus = { id: string; text: string; tipo: SqlTask['kind']; lv: number }
const f = (id: string, lv: number, text: string, tipo: SqlTask['kind'] = 'relatorio'): Focus => ({ id, text, tipo, lv })

export const FOCUS: Record<string, Focus> = Object.fromEntries(
  [
    f('where', 1, 'filtrar linhas com WHERE (=, >, <, AND ou OR)'),
    f('like', 1, 'buscar por parte de um texto com LIKE'),
    f('in', 1, 'filtrar por uma lista ou faixa com IN ou BETWEEN'),
    f('top', 1, 'os N maiores ou menores com ORDER BY e LIMIT'),
    f('distinct', 1, 'listar valores sem repetir com DISTINCT'),
    f('insert', 1, 'cadastrar uma linha nova com INSERT', 'estrutura'),
    f('null', 2, 'achar campos vazios com IS NULL'),
    f('calc', 2, 'coluna calculada com apelido (ex.: preco * quantidade AS total)'),
    f('agg', 2, 'um número só com COUNT, SUM, AVG, MIN ou MAX'),
    f('update', 2, 'corrigir um valor com UPDATE ... WHERE pela chave', 'correcao'),
    f('group', 3, 'contar ou somar por grupo com GROUP BY'),
    f('join', 3, 'juntar duas tabelas com JOIN'),
    f('countd', 2, 'contar valores diferentes com COUNT(DISTINCT ...)'),
    f('delete', 2, 'apagar só as linhas certas com DELETE ... WHERE', 'correcao'),
    f('datas', 3, "filtrar um período com datas em texto ('AAAA-MM-DD' com BETWEEN ou >=)"),
    f('left', 3, 'achar quem não tem par com LEFT JOIN ... IS NULL'),
    f('having', 3, 'filtrar grupos com HAVING'),
    f('case', 3, 'classificar em faixas com CASE WHEN'),
    f('update2', 3, 'UPDATE de várias linhas com uma regra (ex.: reajuste de 10% numa categoria)', 'correcao'),
    f('joingroup', 4, 'JOIN com GROUP BY (total por cliente, por categoria...)'),
    f('sub', 4, 'comparar com a média ou com outra consulta usando subconsulta'),
    f('exists', 4, 'EXISTS ou NOT EXISTS'),
    f('strftime', 4, 'agrupar por mês ou dia da semana com strftime'),
    f('cte', 4, 'consulta em etapas com WITH (CTE)'),
    f('pct', 4, 'percentual de cada parte sobre o total'),
    f('alter', 4, 'ALTER TABLE ADD COLUMN e preencher a coluna nova com UPDATE', 'estrutura'),
    f('ctas', 4, 'criar uma tabela de resumo com CREATE TABLE ... AS SELECT', 'estrutura'),
    f('limpeza', 4, 'limpar textos (TRIM, LOWER) e acertar duplicados', 'correcao'),
    f('updsub', 4, 'UPDATE usando dados de outra tabela (subconsulta)', 'correcao'),
    f('pivot', 5, 'tabela cruzada (pivô) com SUM(CASE WHEN ...)'),
    f('corr', 5, 'subconsulta correlacionada'),
    f('rownum', 5, 'top N de cada grupo com ROW_NUMBER() OVER (PARTITION BY ...)'),
    f('lag', 5, 'comparar com o período anterior com LAG'),
    f('acum', 5, 'total acumulado com SUM() OVER (ORDER BY ...)'),
    f('rank', 5, 'ranking com empate usando RANK ou DENSE_RANK'),
    f('qualidade', 5, 'listar as linhas que quebram regras (chave órfã, valor fora da faixa, data no futuro)'),
    f('upsert', 5, 'carga incremental de uma tabela de staging com INSERT ... ON CONFLICT DO UPDATE', 'estrutura'),
    f('indice', 6, 'criar o índice certo para uma consulta lenta (conferência: EXPLAIN QUERY PLAN)', 'estrutura'),
    f('dedup', 6, 'deduplicar mantendo a linha mais recente', 'correcao'),
    f('movel', 6, 'média móvel com AVG() OVER (... ROWS BETWEEN ...)'),
    f('ctes', 6, 'relatório com várias CTEs encadeadas'),
    f('vago', 6, 'pedido VAGO de propósito ("o número de clientes ativos tá estranho"): a regra certa está escondida nos dados'),
    f('modelagem', 6, 'modelagem: criar tabelas novas com chaves e restrições e migrar os dados das antigas', 'estrutura'),
    f('executivo', 6, 'relatório executivo: crescimento mês a mês, retenção ou funil'),
    f('incidente', 7, 'incidente: um colega quebrou dados; recuperar do backup sem perder o que é de hoje', 'incidente'),
    f('incidente2', 7, 'incidente grave: dois problemas juntos; recuperar do backup sem perder o que é de hoje', 'incidente'),
  ].map((x) => [x.id, x]),
)

const BASIC = ['where', 'like', 'in', 'top', 'distinct', 'insert', 'null', 'calc', 'agg', 'update', 'group', 'join']
const JUNIOR = ['like', 'in', 'top', 'null', 'calc', 'agg', 'group', 'join', 'countd', 'delete', 'datas', 'left', 'having', 'case', 'update2', 'joingroup', 'sub']
const JUNIOR_MAIS = ['datas', 'left', 'having', 'case', 'update2', 'joingroup', 'sub', 'exists', 'strftime', 'cte', 'pct', 'alter', 'ctas', 'limpeza', 'updsub', 'countd', 'delete', 'incidente']
const PLENO = ['strftime', 'cte', 'pct', 'limpeza', 'updsub', 'exists', 'pivot', 'corr', 'rownum', 'lag', 'acum', 'rank', 'qualidade', 'upsert', 'indice', 'alter', 'ctas']
const SENIOR = ['pivot', 'corr', 'rownum', 'lag', 'acum', 'rank', 'qualidade', 'upsert', 'dedup', 'movel', 'ctes', 'limpeza', 'pct', 'ctas', 'strftime']

/** De onde cada cargo sorteia os focos, quantas alterações no máximo e o que não pode faltar. */
export const PLAN_POOL: Record<string, { pool: string[]; maxChange: number; must: string[] }> = {
  Estagiário: { pool: BASIC, maxChange: 1, must: [] },
  Júnior: { pool: JUNIOR, maxChange: 2, must: [] },
  'Júnior+': { pool: JUNIOR_MAIS, maxChange: 3, must: [] },
  Pleno: { pool: PLENO, maxChange: 3, must: ['incidente'] },
  Sênior: { pool: SENIOR, maxChange: 4, must: ['incidente', 'indice', 'vago'] },
  'Tech Lead': { pool: SENIOR, maxChange: 4, must: ['incidente2', 'modelagem', 'qualidade', 'executivo'] },
}

/**
 * Sorteia o roteiro do projeto: focos diferentes entre si, evitando os dos últimos projetos,
 * do mais fácil ao mais difícil, mas com folga para a ordem não ficar sempre igual.
 */
export function planProject(role: string, recent: string[] = [], rnd: () => number = Math.random): Focus[] {
  const cfg = PLAN_POOL[role] ?? PLAN_POOL.Estagiário
  const n = (SQL_OFFICE[role] ?? SQL_OFFICE.Estagiário).tasks
  const seen = new Set(recent)
  const picked: Focus[] = cfg.must.map((id) => FOCUS[id])
  const changes = () => picked.filter((x) => x.tipo !== 'relatorio' && x.tipo !== 'incidente').length
  // Pesos: foco que apareceu nos últimos projetos tem bem menos chance
  let pool = cfg.pool.filter((id) => !cfg.must.includes(id)).map((id) => ({ f: FOCUS[id], w: seen.has(id) ? 0.15 : 1 }))
  while (picked.length < n && pool.length) {
    const total = pool.reduce((a, b) => a + b.w, 0)
    let r = rnd() * total
    let k = 0
    while (k < pool.length - 1 && (r -= pool[k].w) > 0) k++
    const { f: cur } = pool[k]
    pool = pool.filter((_, j) => j !== k)
    if (cur.tipo !== 'relatorio' && changes() >= cfg.maxChange) continue
    picked.push(cur)
  }
  // Ordem: dificuldade + sorteio (um foco difícil pode vir antes de um fácil, mas incidente fica no fim)
  return picked
    .map((x) => ({ x, k: x.tipo === 'incidente' ? 99 : x.lv + rnd() * 2.5 }))
    .sort((a, b) => a.k - b.k)
    .map((o) => o.x)
}

/** Situação da empresa no mês, para a história não ser sempre a mesma. */
export const HOOKS = [
  'a empresa vai abrir uma segunda unidade',
  'vem aí uma data forte de vendas (Black Friday, Dia das Mães, Natal...)',
  'o contador pediu números para fechar o mês',
  'chegou uma onda de reclamações de clientes',
  'o sistema antigo está sendo trocado e os dados vieram bagunçados',
  'o dono quer cortar o que não vende',
  'um fornecedor aumentou os preços',
  'auditoria de estoque na semana que vem',
  'campanha para trazer de volta clientes sumidos',
  'reunião com um investidor na sexta',
  'contrataram gente nova e precisam organizar as escalas',
  'fim de ano: prêmio para quem mais vendeu',
  'a empresa entrou num aplicativo de entregas',
  'um cliente grande ameaçou cancelar o contrato',
]

export const SECTORS = [
  'padaria', 'loja de games', 'clínica veterinária', 'academia', 'transportadora', 'e-commerce de tênis', 'escola de idiomas', 'hamburgueria',
  'livraria', 'oficina mecânica', 'floricultura', 'pet shop', 'cinema de bairro', 'agência de viagens', 'lavanderia', 'loja de instrumentos musicais',
  'sorveteria', 'imobiliária', 'estúdio de tatuagem', 'mercadinho', 'clube de futebol amador', 'hostel', 'farmácia', 'brechó online',
]

/** Tema de carreira de um pedido do Empresarial de banco, pelo comando principal do SQL (os mesmos nomes dos Desafios). */
export function sqlTopicOf(sql: string | undefined, kind?: SqlTask['kind']): string {
  if (kind === 'incidente') return 'Incidentes'
  const s = ` ${(sql ?? '')
    .replace(/--[^\n]*/g, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/'(?:[^']|'')*'/g, "''")
    .toUpperCase()
    .replace(/\s+/g, ' ')} `
  const has = (re: RegExp) => re.test(s)
  if (has(/\bOVER\s*\(/)) return 'Funções de janela'
  if (has(/\bCREATE\s+(UNIQUE\s+)?INDEX\b/) || has(/\bEXPLAIN\b/)) return 'Índices e desempenho'
  if (has(/\bON\s+CONFLICT\b/) || has(/\bINSERT\s+OR\s+(REPLACE|IGNORE)\b/) || (has(/\bINSERT\b/) && has(/\bNOT\s+EXISTS\b/))) return 'Carga incremental'
  if (has(/\bWITH\s+(RECURSIVE\s+)?\w+\s*(\([^)]*\)\s*)?AS\s*\(/)) return 'CTE (WITH)'
  if (has(/\bCREATE\s+TABLE\b/) || has(/\bALTER\s+TABLE\b/)) return 'Modelagem (criar tabelas)'
  if (has(/\b(UPDATE|DELETE)\b/) && has(/\b(TRIM|LTRIM|RTRIM|LOWER|UPPER|REPLACE|CAST)\s*\(/)) return 'Limpeza de dados'
  if (has(/\bLEFT\s+(OUTER\s+)?JOIN\b/) && has(/\bIS\s+NULL\b/)) return 'Qualidade de dados'
  if (has(/\bCASE\b/)) return 'CASE WHEN'
  if (has(/\(\s*SELECT\b/) || has(/\bEXISTS\b/)) return 'Subconsultas'
  if (has(/\b(STRFTIME|JULIANDAY|DATE|DATETIME)\s*\(/)) return 'Datas'
  if (has(/\bHAVING\b/) || has(/\bGROUP\s+BY\b/)) return 'GROUP BY e HAVING'
  if (has(/\bJOIN\b/)) return 'JOIN'
  if (has(/\b(INSERT|UPDATE|DELETE)\b/)) return 'INSERT, UPDATE e DELETE'
  if (has(/\b(COUNT|SUM|AVG|MIN|MAX)\s*\(/)) return 'COUNT, SUM e AVG'
  if (has(/\bORDER\s+BY\b/) || has(/\bLIMIT\b/)) return 'ORDER BY e LIMIT'
  return 'SELECT e WHERE'
}

/** Conserta a solução de um pedido que não rodou no banco (a IA errou o SQL na hora de montar a empresa). */
export function repairPrompt(state: string, t: { mensagem: string; resposta: 'consulta' | 'alteracao'; solucao: string; conferencia?: string }, error: string): string {
  return `Este pedido de um treino de SQL veio com a resposta de referência quebrada. Conserte só o SQL. Tudo roda em SQLite.

Banco do jeito que está antes do pedido:
${state.slice(0, 7000)}

Pedido do gerente: ${t.mensagem}
Tipo de resposta: ${t.resposta === 'consulta' ? 'consulta (o último SELECT é a resposta)' : 'alteração no banco (UPDATE/INSERT/DELETE/ALTER) + "conferencia" = SELECT que mostra como o banco ficou'}
Solução que falhou: ${t.solucao}
${t.resposta === 'alteracao' ? `Conferência que veio: ${t.conferencia || '(nenhuma)'}\n` : ''}Erro: ${error}

Devolva só JSON: {"solucao":"SQL certo que atende o pedido usando só tabelas e colunas que existem acima"${t.resposta === 'alteracao' ? ',"conferencia":"SELECT ..."' : ''}}`
}

/** Montagem que não abriu (chave repetida, chave estrangeira órfã, NOT NULL…): tira as chaves
 * estrangeiras e ignora a linha que quebra uma regra, para o banco abrir mesmo assim. */
export function looseSetup(setup: string): string {
  const act = String.raw`(?:\s+ON\s+(?:DELETE|UPDATE)\s+(?:CASCADE|RESTRICT|NO\s+ACTION|SET\s+NULL|SET\s+DEFAULT))*`
  return setup
    .replace(new RegExp(String.raw`,\s*(?:CONSTRAINT\s+\w+\s+)?FOREIGN\s+KEY\s*\([^)]*\)\s*REFERENCES\s+["\w]+\s*(?:\([^)]*\))?` + act, 'gi'), '')
    .replace(new RegExp(String.raw`\s+REFERENCES\s+["\w]+\s*(?:\([^)]*\))?` + act, 'gi'), '')
    .replace(/\bINSERT\s+INTO\b/gi, 'INSERT OR IGNORE INTO')
}
