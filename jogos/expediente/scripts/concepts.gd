class_name Concepts
extends RefCounted
## Cartão "Comando novo" e as dicas em degraus.

const INFO: Dictionary = {
	"SELECT": ["Escolhe as colunas que você quer ver.", "SELECT nome, preco FROM produtos"],
	"WHERE": ["Filtra as linhas. Texto vai entre aspas simples.", "SELECT * FROM produtos WHERE categoria = 'Doces'"],
	"ORDER BY": ["Ordena o resultado. DESC = do maior pro menor.", "SELECT nome, preco FROM produtos ORDER BY preco DESC"],
	"LIMIT": ["Pega só as primeiras N linhas (use junto com ORDER BY).", "SELECT nome FROM produtos ORDER BY preco LIMIT 5"],
	"COUNT": ["Conta linhas. COUNT(*) conta tudo; COUNT(coluna) ignora vazios.", "SELECT COUNT(*) FROM vendas"],
	"SUM": ["Soma os valores de uma coluna.", "SELECT SUM(qtd) FROM vendas"],
	"AVG": ["Média dos valores.", "SELECT AVG(preco) FROM produtos"],
	"MIN": ["Menor valor (MAX = maior).", "SELECT MIN(preco), MAX(preco) FROM produtos"],
	"AND": ["Junta duas condições: as duas têm que valer. OR = basta uma.", "WHERE preco > 5 AND categoria = 'Pães'"],
	"OR": ["Basta uma das condições valer.", "WHERE cidade = 'BH' OR cidade = 'SP'"],
	"IN": ["Atalho para vários OR: o valor está na lista?", "WHERE cidade IN ('BH', 'SP', 'RJ')"],
	"LIKE": ["Procura um pedaço de texto. % = qualquer coisa.", "WHERE nome LIKE '%queijo%'"],
	"BETWEEN": ["Entre dois valores, incluindo as pontas.", "WHERE data BETWEEN '2026-12-01' AND '2026-12-31'"],
	"IS NULL": ["Acha campo vazio. Nunca use = NULL.", "WHERE telefone IS NULL"],
	"DISTINCT": ["Tira as linhas repetidas.", "SELECT DISTINCT categoria FROM produtos"],
	"GROUP BY": ["Junta as linhas em grupos e calcula uma conta por grupo.", "SELECT categoria, COUNT(*) FROM produtos GROUP BY categoria"],
	"HAVING": ["Filtra GRUPOS (depois do GROUP BY). WHERE filtra linhas.", "GROUP BY cliente HAVING COUNT(*) > 3"],
	"JOIN": ["Junta duas tabelas pela coluna que liga uma na outra.", "SELECT v.id, p.nome FROM vendas v JOIN produtos p ON p.id = v.produto_id"],
	"LEFT JOIN": ["Como JOIN, mas mantém quem não tem par do outro lado (vem NULL).", "FROM clientes c LEFT JOIN pedidos p ON p.cliente_id = c.id"],
	"CASE": ["Um 'se... então' dentro da consulta.", "CASE WHEN preco > 10 THEN 'caro' ELSE 'barato' END"],
	"COALESCE": ["Troca NULL por um valor padrão.", "COALESCE(SUM(valor), 0)"],
	"subconsulta": ["Uma consulta dentro da outra, entre parênteses.", "WHERE preco > (SELECT AVG(preco) FROM produtos)"],
	"self join": ["A tabela junta com ela mesma (ex.: funcionário e o chefe dele).", "FROM funcionarios f JOIN funcionarios g ON g.id = f.gerente_id"],
	"datas": ["Datas são texto AAAA-MM-DD. date() faz contas com elas.", "WHERE data >= date('2026-12-30', '-7 days')"],
	"strftime": ["Pega um pedaço da data (mês, ano, dia da semana).", "strftime('%m', data) AS mes"],
	"CTE": ["WITH dá nome a uma consulta pra usar depois, como um rascunho.", "WITH t AS (SELECT ...) SELECT * FROM t"],
	"ROW_NUMBER": ["Numera as linhas dentro de cada grupo (janela).", "ROW_NUMBER() OVER (PARTITION BY filial ORDER BY valor DESC)"],
	"RANK": ["Posição no ranking; empatados ganham o mesmo número.", "RANK() OVER (ORDER BY total DESC)"],
	"DENSE_RANK": ["Como RANK, mas sem pular posições depois do empate.", "DENSE_RANK() OVER (ORDER BY total DESC)"],
	"janela": ["Função de janela: calcula olhando outras linhas sem juntar em grupo.", "SUM(valor) OVER (PARTITION BY mes)"],
	"LAG": ["Pega o valor da linha anterior (LEAD = da próxima).", "LAG(total) OVER (ORDER BY mes)"],
	"NOT EXISTS": ["Fica com quem NÃO tem par na outra tabela.", "WHERE NOT EXISTS (SELECT 1 FROM pedidos p WHERE p.cliente_id = c.id)"],
	"cálculo": ["Dá pra fazer conta direto nas colunas.", "SELECT qtd * preco AS total"],
	"tipos": ["CAST troca o tipo. Inteiro dividido por inteiro vira inteiro!", "CAST(acertos AS REAL) / total"],
	"ROUND": ["Arredonda. ROUND(x, 2) = 2 casas.", "ROUND(AVG(preco), 2)"],
	"UNION": ["Empilha o resultado de duas consultas.", "SELECT nome FROM a UNION SELECT nome FROM b"],
	"recursiva": ["WITH RECURSIVE repete uma consulta até acabar (hierarquias, calendários).", "WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM n WHERE x < 10) SELECT x FROM n"],
}

const KEYWORDS: Array = ["SELECT", "FROM", "WHERE", "AND", "OR", "NOT", "IN", "IS", "NULL", "LIKE", "BETWEEN", "ORDER", "BY",
	"ASC", "DESC", "GROUP", "HAVING", "LIMIT", "JOIN", "LEFT", "INNER", "ON", "AS", "DISTINCT", "COUNT", "SUM", "AVG", "MIN", "MAX",
	"ROUND", "CASE", "WHEN", "THEN", "ELSE", "END", "WITH", "RECURSIVE", "OVER", "PARTITION", "ROW_NUMBER", "RANK", "DENSE_RANK",
	"LAG", "LEAD", "EXISTS", "UNION", "ALL", "COALESCE", "CAST", "STRFTIME", "DATE", "JULIANDAY", "UPPER", "LOWER", "LENGTH", "ROWS", "PRECEDING", "CURRENT", "ROW"]


static func info(c: String) -> Array:
	if INFO.has(c):
		return INFO[c]
	for k in INFO:
		if c.to_lower().find(str(k).to_lower()) >= 0:
			return INFO[k]
	return []


## Esqueleto: mantém palavras-chave e nomes de tabela, troca o resto por ___
static func skeleton(sol: String, tables: Array) -> String:
	var re: RegEx = RegEx.create_from_string("'[^']*'|[A-Za-z_][A-Za-z_0-9]*|\\d+(\\.\\d+)?|\\S")
	var out: String = ""
	var last_blank: bool = false
	var tnames: Array = []
	for t in tables:
		tnames.append(str(t["name"]).to_lower())
	var prev_end: int = 0
	for m in re.search_all(sol):
		var tok: String = m.get_string()
		var gap: String = sol.substr(prev_end, m.get_start() - prev_end)
		prev_end = m.get_end()
		var keep: bool = KEYWORDS.has(tok.to_upper()) or tnames.has(tok.to_lower()) or tok in ["(", ")", ",", "*", "=", "<", ">", "."]
		if keep:
			out += gap + tok
			last_blank = false
		elif not last_blank:
			out += gap + "___"
			last_blank = true
	return out
