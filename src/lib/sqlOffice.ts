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

export const projectPrompt = (level: string, avoid: string[]) => `Você cria um projeto de TREINO DE BANCO DE DADOS no estilo "primeiro emprego": uma empresa brasileira inventada e um(a) gerente que faz pedidos em SQL para um estagiário de Engenharia de Dados.
O banco é SQLite (sem SHOW, AUTO_INCREMENT, NOW(); datas como texto 'AAAA-MM-DD'; use INTEGER PRIMARY KEY).
Nível: ${level}. ${avoid.length ? `Não repita estas empresas: ${avoid.slice(0, 10).join(', ')}.` : ''}
Regras:
- Empresa realista e simpática (padaria, loja de games, clínica vet, academia, transportadora, e-commerce de tênis...). 3 a 5 tabelas em português, sem acento, snake_case, com chaves primárias e estrangeiras, e 8 a 20 linhas por tabela com dados variados (inclua NULL, repetidos, datas de meses diferentes).
- 8 pedidos, do mais fácil ao mais difícil, contando uma história contínua da empresa (uma promoção, um mês ruim, um cliente grande, uma auditoria...). Misture: relatórios (SELECT com filtro, ordenação, agrupamento, JOIN, subconsulta${level === 'Iniciante' ? '' : ', funções de janela, CTE, CASE WHEN, datas com strftime'}), correção de dados (UPDATE/DELETE com cuidado no WHERE), estrutura (CREATE TABLE/ALTER TABLE/INSERT, índice) e limpeza (nomes com espaço, duplicados).
- Exatamente 1 pedido "incidente" entre o 4º e o 7º: a "mudanca" desse pedido SIMULA um acidente de verdade (ex.: um colega rodou UPDATE sem WHERE e zerou os preços, ou apagou os pedidos de um dia) e antes disso guarda uma cópia (CREATE TABLE backup_xxx AS SELECT ... da tabela, feita na véspera, sem os dados de hoje). A mensagem é de pânico ("socorro, os preços sumiram!"). Ele precisa recuperar os dados a partir do backup sem perder o que é de hoje. "resposta": "alteracao", com "conferencia".
- "mensagem": como o(a) gerente escreveria no chat do trabalho, 2 a 4 frases, dizendo exatamente quais colunas trazer e em que ordem (ou o que mudar). Pode ter um pouco de personalidade.
- "resposta": "consulta" se a resposta é um SELECT; "alteracao" se muda o banco.
- "solucao": o SQL certo. Para consulta, termina com o SELECT da resposta; se a ordem importa, peça na mensagem e use ORDER BY.
- "conferencia": só para "alteracao": um SELECT com ORDER BY que mostra se o banco ficou certo. Para consulta, "".
- "mudanca": opcional, SQL que muda a empresa ANTES do pedido (ex.: chegou uma tabela nova de devoluções; ou o acidente do incidente). Use em no máximo 3 pedidos; senão "".
- "dica": uma pista curta que não entrega a resposta.
Responda SOMENTE com JSON:
{"empresa":"","setor":"","resumo":"1 frase sobre a empresa","gerente":{"nome":"","cargo":"","genero":"m"},"montagem":"CREATE TABLE ...; INSERT ...;","pedidos":[{"titulo":"","tipo":"relatorio ou correcao ou estrutura ou incidente","mensagem":"","resposta":"consulta","mudanca":"","solucao":"","conferencia":"","dica":""}]}`

export const managerReplyPrompt = (p: SqlProject, t: SqlTask, code: string, ok: boolean, reason: string) => `Você é ${p.manager.name}, ${p.manager.role} na ${p.company}. Fale como no chat do trabalho, em português do Brasil, 1 a 3 frases curtas, com sua personalidade.
Pedido que você fez: "${t.message}"
SQL que o estagiário entregou:
${code}
Resposta certa (NÃO mostre): ${t.solution}
Resultado: ${ok ? 'CERTO' : `ERRADO: ${reason}`}
${ok ? 'Agradeça e, se der, comente algo do resultado para o negócio (sem inventar números que não viu).' : 'Diga o que não bateu de forma clara e dê uma pista do que olhar, sem entregar a consulta.'}
Responda só a fala.`
