import type { SqlProject, SqlTask } from '../db/types'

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
    rules: `PRIMEIRO EMPREGO, ele está aprendendo SQL agora. Só pode usar: SELECT com colunas escolhidas, WHERE (=, >, <, AND, OR, LIKE simples), ORDER BY, LIMIT, COUNT/SUM/AVG/MIN/MAX, GROUP BY simples, e no máximo 1 pedido com JOIN simples entre as 2 tabelas (o último). Pode ter 1 pedido de UPDATE ou INSERT simples, com WHERE pela chave. PROIBIDO: subconsulta, HAVING, LEFT JOIN, CASE WHEN, funções de janela, CTE, strftime, ALTER, índice, DELETE, incidente, backup e "mudanca".
- Cada pedido pede UMA coisa só (uma consulta com 1 ou 2 colunas, um filtro ou uma conta). Nada de "traga X, Y e Z ordenado por W filtrando V".
- A "mensagem" tem 1 ou 2 frases curtas, com palavras do dia a dia, e diz o nome exato das colunas. Sem jargão de banco que ele não conhece.`,
  },
  Júnior: {
    tasks: 5,
    tables: '2 ou 3 tabelas',
    rows: '8 a 14',
    concepts: true,
    rules: `Pode usar o do Estagiário mais: JOIN, LEFT JOIN, HAVING, CASE WHEN simples, subconsulta simples no WHERE, DELETE e UPDATE com WHERE, datas como texto (comparar 'AAAA-MM-DD'). PROIBIDO: funções de janela, CTE, índice, incidente, backup. No máximo 1 pedido com "mudanca".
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

export const projectPrompt = (role: string, avoid: string[]) => {
  const lv = SQL_OFFICE[role] ?? SQL_OFFICE.Estagiário
  const incidente = role !== 'Estagiário' && role !== 'Júnior'
  return `Você cria um projeto de TREINO DE BANCO DE DADOS no estilo "primeiro emprego": uma empresa brasileira inventada e um(a) gerente que faz pedidos em SQL para quem trabalha com dados lá.
O banco é SQLite (sem SHOW, AUTO_INCREMENT, NOW(); datas como texto 'AAAA-MM-DD'; use INTEGER PRIMARY KEY).
Cargo de quem recebe os pedidos: ${role}. ${avoid.length ? `Não repita estas empresas: ${avoid.slice(0, 10).join(', ')}.` : ''}
Regras:
- Empresa realista e simpática (padaria, loja de games, clínica vet, academia, transportadora, e-commerce de tênis...). ${lv.tables}, nomes em português, sem acento, snake_case, com chave primária, e ${lv.rows} linhas por tabela com dados variados.
- Exatamente ${lv.tasks} pedidos, do mais fácil ao mais difícil, contando uma história curta da empresa.
- ${lv.rules}
${incidente ? `- Pedido "incidente": a "mudanca" desse pedido SIMULA um acidente (ex.: um colega rodou UPDATE sem WHERE e zerou os preços) e antes disso guarda uma cópia (CREATE TABLE backup_xxx AS SELECT ... da tabela, feita na véspera). A mensagem é de pânico. Ele recupera os dados a partir do backup sem perder o que é de hoje. "resposta": "alteracao", com "conferencia".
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
