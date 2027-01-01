class_name Concepts
extends RefCounted
## Cartão "Comando novo" e as dicas em degraus.

const INFO: Dictionary = {
	"CREATE INDEX": ["Cria um atalho numa coluna: o banco vai direto nas linhas em vez de ler a tabela toda. Bom para colunas usadas no WHERE e no JOIN.", "CREATE INDEX idx_pedidos_cliente ON pedidos (cliente_id)"],
	"CREATE TABLE": ["Cria uma tabela nova: nome, colunas e tipos. PRIMARY KEY identifica cada linha; REFERENCES liga com outra tabela.", "CREATE TABLE notas (id INTEGER PRIMARY KEY, cliente_id INTEGER REFERENCES clientes(id), nota INTEGER NOT NULL)"],
	"UPDATE": ["Muda valores de linhas que já existem. SEMPRE com WHERE, senão muda todas.", "UPDATE produtos SET preco = 12.5 WHERE id = 7"],
	"DELETE": ["Apaga linhas. SEMPRE com WHERE. Antes, rode um SELECT com o mesmo WHERE para ver o que vai sumir.", "DELETE FROM clientes WHERE id = 42"],
	"INSERT": ["Acrescenta uma linha nova. Coluna que você não diz fica NULL (ou o id automático).", "INSERT INTO clientes (nome, cidade) VALUES ('Ana', 'BH')"],
	"BEGIN": ["BEGIN abre uma transação: nada é gravado até o COMMIT. ROLLBACK desfaz tudo desde o BEGIN.", "BEGIN; UPDATE ...; SELECT ...; COMMIT;"],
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


# ================================================================ trilha canônica [leva A]
## 36 conceitos em 10 degraus. id -> {n: nome, d: degrau, pre: pré-requisitos, f: frase, ex: exemplo}
const STEPS: Array = ["Consulta", "Filtro", "Ordem", "Contas", "Agregação", "JOIN", "Subconsulta", "CTE", "Janela", "Padrões"]

const TRACK: Dictionary = {
	"select": {"n": "SELECT", "d": 1, "pre": [], "f": "Escolhe as colunas que você quer ver.", "ex": "SELECT nome, preco FROM produtos"},
	"distinct": {"n": "DISTINCT", "d": 1, "pre": ["select"], "f": "Tira as linhas repetidas.", "ex": "SELECT DISTINCT categoria FROM produtos"},
	"limit": {"n": "LIMIT", "d": 1, "pre": ["select"], "f": "Pega só as primeiras N linhas.", "ex": "SELECT nome FROM produtos LIMIT 5"},
	"where": {"n": "WHERE", "d": 2, "pre": ["select"], "f": "Filtra as linhas. Texto vai entre aspas simples.", "ex": "WHERE categoria = 'Doces'"},
	"and_or": {"n": "AND / OR", "d": 2, "pre": ["where"], "f": "AND: as duas condições valem. OR: basta uma.", "ex": "WHERE preco > 5 AND categoria = 'Pães'"},
	"in": {"n": "IN / BETWEEN", "d": 2, "pre": ["where"], "f": "IN = está na lista. BETWEEN = entre dois valores, com as pontas.", "ex": "WHERE uf IN ('SP', 'RJ')"},
	"like": {"n": "LIKE", "d": 2, "pre": ["where"], "f": "Procura um pedaço de texto. % = qualquer coisa.", "ex": "WHERE nome LIKE '%pão%'"},
	"is_null": {"n": "IS NULL", "d": 2, "pre": ["where"], "f": "Acha campo vazio. = NULL nunca acha nada.", "ex": "WHERE telefone IS NULL"},
	"order_by": {"n": "ORDER BY", "d": 3, "pre": ["select"], "f": "Ordena. DESC = do maior pro menor. Com LIMIT vira top N.", "ex": "ORDER BY preco DESC LIMIT 3"},
	"calc": {"n": "Contas", "d": 4, "pre": ["where"], "f": "Dá para fazer conta direto nas colunas.", "ex": "SELECT qtd * preco AS total"},
	"round": {"n": "ROUND", "d": 4, "pre": ["calc"], "f": "Arredonda. ROUND(x, 2) = 2 casas.", "ex": "ROUND(AVG(preco), 2)"},
	"cast": {"n": "CAST e divisão", "d": 4, "pre": ["calc"], "f": "Inteiro / inteiro corta a vírgula. Use CAST ou 100.0.", "ex": "CAST(acertos AS REAL) / total"},
	"case": {"n": "CASE", "d": 4, "pre": ["where"], "f": "Um 'se... então' dentro da consulta.", "ex": "CASE WHEN preco > 10 THEN 'caro' ELSE 'barato' END"},
	"coalesce": {"n": "COALESCE", "d": 4, "pre": ["is_null"], "f": "Troca NULL por um valor padrão.", "ex": "COALESCE(telefone, 'sem telefone')"},
	"datas": {"n": "Datas", "d": 4, "pre": ["where"], "f": "Datas são texto AAAA-MM-DD. date() e strftime() fazem contas e cortes.", "ex": "strftime('%m', data) AS mes"},
	"agg": {"n": "COUNT / SUM / AVG", "d": 5, "pre": ["where", "order_by"], "f": "Funções de grupo: contam, somam, tiram média, mínimo e máximo.", "ex": "SELECT COUNT(*), SUM(qtd) FROM vendas"},
	"count_distinct": {"n": "COUNT(DISTINCT)", "d": 5, "pre": ["agg", "distinct"], "f": "Conta valores diferentes, sem repetir.", "ex": "COUNT(DISTINCT cliente_id)"},
	"group_by": {"n": "GROUP BY", "d": 5, "pre": ["agg"], "f": "Junta as linhas em grupos e faz uma conta por grupo.", "ex": "SELECT categoria, COUNT(*) FROM produtos GROUP BY categoria"},
	"having": {"n": "HAVING", "d": 5, "pre": ["group_by"], "f": "Filtra GRUPOS, depois do GROUP BY. WHERE filtra linhas.", "ex": "GROUP BY cliente HAVING COUNT(*) > 1"},
	"join": {"n": "JOIN", "d": 6, "pre": ["group_by"], "f": "Junta duas tabelas pela coluna que liga uma na outra.", "ex": "FROM vendas v JOIN produtos p ON p.id = v.produto_id"},
	"left_join": {"n": "LEFT JOIN", "d": 6, "pre": ["join"], "f": "Como JOIN, mas mantém quem não tem par (o outro lado vem NULL).", "ex": "FROM clientes c LEFT JOIN pedidos p ON p.cliente_id = c.id"},
	"anti_join": {"n": "Quem não tem par", "d": 6, "pre": ["left_join", "is_null"], "f": "LEFT JOIN + IS NULL acha quem ficou sem par.", "ex": "LEFT JOIN pedidos p ON p.cliente_id = c.id WHERE p.id IS NULL"},
	"self_join": {"n": "Self join", "d": 6, "pre": ["join"], "f": "A tabela junta com ela mesma (funcionário e o chefe dele).", "ex": "FROM funcionarios f JOIN funcionarios g ON g.id = f.gerente_id"},
	"sub_escalar": {"n": "Subconsulta", "d": 7, "pre": ["join", "agg"], "f": "Uma consulta dentro da outra, entre parênteses.", "ex": "WHERE preco > (SELECT AVG(preco) FROM produtos)"},
	"sub_in": {"n": "IN (SELECT...)", "d": 7, "pre": ["join", "in"], "f": "Filtra pela lista que outra consulta devolve.", "ex": "WHERE id IN (SELECT cliente_id FROM pedidos)"},
	"exists": {"n": "EXISTS", "d": 7, "pre": ["sub_in"], "f": "Pergunta se existe pelo menos uma linha. NOT EXISTS = nenhuma.", "ex": "WHERE NOT EXISTS (SELECT 1 FROM pedidos p WHERE p.cliente_id = c.id)"},
	"union": {"n": "UNION", "d": 7, "pre": ["join"], "f": "Empilha o resultado de duas consultas.", "ex": "SELECT nome FROM a UNION SELECT nome FROM b"},
	"cte": {"n": "CTE (WITH)", "d": 8, "pre": ["sub_escalar"], "f": "WITH dá nome a uma consulta para usar depois, como um rascunho.", "ex": "WITH t AS (SELECT ...) SELECT * FROM t"},
	"recursiva": {"n": "CTE recursiva", "d": 8, "pre": ["cte", "union"], "f": "WITH RECURSIVE repete a consulta até acabar (hierarquias, calendários).", "ex": "WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM n WHERE x < 5) SELECT x FROM n"},
	"row_number": {"n": "ROW_NUMBER", "d": 9, "pre": ["cte", "group_by"], "f": "Numera as linhas, dentro de cada grupo com PARTITION BY.", "ex": "ROW_NUMBER() OVER (PARTITION BY filial ORDER BY valor DESC)"},
	"rank": {"n": "RANK", "d": 9, "pre": ["row_number"], "f": "Posição no ranking; empatados ganham o mesmo número.", "ex": "RANK() OVER (ORDER BY total DESC)"},
	"lag_lead": {"n": "LAG / LEAD", "d": 9, "pre": ["row_number"], "f": "Pega o valor da linha anterior (LAG) ou da próxima (LEAD).", "ex": "LAG(total) OVER (ORDER BY mes)"},
	"acumulado": {"n": "Soma acumulada", "d": 9, "pre": ["row_number"], "f": "SUM/AVG com OVER: acumulado e média móvel sem juntar em grupo.", "ex": "SUM(valor) OVER (ORDER BY mes)"},
	"top_n_grupo": {"n": "Top N por grupo", "d": 10, "pre": ["row_number"], "f": "Numera dentro do grupo e fica só com os primeiros.", "ex": "WITH r AS (... ROW_NUMBER() OVER (PARTITION BY loja ORDER BY total DESC) AS p ...) SELECT * FROM r WHERE p <= 3"},
	"dedup": {"n": "Tirar duplicados", "d": 10, "pre": ["row_number"], "f": "ROW_NUMBER por chave e fica com o número 1.", "ex": "ROW_NUMBER() OVER (PARTITION BY email ORDER BY id) = 1"},
	"gaps_islands": {"n": "Sequências (ilhas)", "d": 10, "pre": ["lag_lead"], "f": "Data menos o número da linha: dias seguidos dão o mesmo valor.", "ex": "julianday(dia) - ROW_NUMBER() OVER (ORDER BY dia)"},
}

## nomes que já existem nos pedidos -> id canônico
const ALIAS: Dictionary = {
	"SELECT": "select", "DISTINCT": "distinct", "LIMIT": "limit", "WHERE": "where", "AND": "and_or", "OR": "and_or",
	"IN": "in", "BETWEEN": "in", "LIKE": "like", "IS NULL": "is_null", "ORDER BY": "order_by", "cálculo": "calc",
	"SUBSTR": "calc", "ROUND": "round", "tipos": "cast", "CAST": "cast", "CASE": "case", "COALESCE": "coalesce",
	"datas": "datas", "strftime": "datas", "julianday": "datas", "COUNT": "agg", "SUM": "agg", "AVG": "agg", "MIN": "agg",
	"MAX": "agg", "COUNT DISTINCT": "count_distinct", "GROUP BY": "group_by", "HAVING": "having", "JOIN": "join",
	"LEFT JOIN": "left_join", "anti join": "anti_join", "self join": "self_join", "subconsulta": "sub_escalar",
	"NOT EXISTS": "exists", "EXISTS": "exists", "UNION": "union", "CTE": "cte", "coorte": "cte", "CTE recursiva": "recursiva",
	"recursiva": "recursiva", "ROW_NUMBER": "row_number", "mediana": "row_number", "RANK": "rank", "DENSE_RANK": "rank",
	"NTILE": "rank", "LAG": "lag_lead", "LEAD": "lag_lead", "AVG OVER": "acumulado", "média móvel": "acumulado",
	"gaps and islands": "gaps_islands", "deduplicação": "dedup", "top N por grupo": "top_n_grupo",
}


static func ids() -> Array:
	return TRACK.keys()


static func cname(id: String) -> String:
	return str(TRACK[id]["n"]) if TRACK.has(id) else id


static func step_of(id: String) -> int:
	return int(TRACK[id]["d"]) if TRACK.has(id) else 1


static func prereqs(id: String) -> Array:
	return TRACK[id]["pre"] if TRACK.has(id) else []


## Id canônico de um pedido: pelo rótulo antigo e, se não tiver, pelo próprio SQL.
static func canon(label: String, sol: String = "") -> String:
	if TRACK.has(label):
		return label
	if ALIAS.has(label):
		return str(ALIAS[label])
	if label == "janela" and sol != "":
		var tags: Array = detect(sol)
		for k in ["lag_lead", "acumulado", "rank", "row_number"]:
			if tags.has(k):
				return k
		return "acumulado"
	for k in ALIAS:
		if label.to_lower() == str(k).to_lower():
			return str(ALIAS[k])
	if sol != "":
		var tg: Array = detect(sol)
		if not tg.is_empty():
			return str(tg[tg.size() - 1])
	return "select"


## Conceito principal + os outros que a solução usa (até 3 selos).
static func tags_of(t: Dictionary) -> Array:
	var main: String = canon(str(t.get("concept", "")), str(t.get("sol", "")))
	var out: Array = [main]
	var det: Array = detect(str(t.get("sol", "")))
	det.reverse()
	for d in det:
		if out.size() >= 3:
			break
		if not out.has(d) and d != "select":
			out.append(d)
	return out


static var _re_cache: Dictionary = {}


static func _re(p: String) -> RegEx:
	if not _re_cache.has(p):
		_re_cache[p] = RegEx.create_from_string(p)
	return _re_cache[p]


## O SQL sem comentários e com os textos trocados por '' (para procurar palavras sem pegar dentro de texto).
static func plain(sql: String) -> String:
	var code: String = str(SqlBox.scan(sql)["code"])
	return _re("'(?:[^']|'')*'").sub(code, "''", true)


## Quais conceitos um SQL usa (ordem da trilha). Roda no SQL da solução e no do jogador.
static func detect(sql: String) -> Array:
	var s: String = plain(sql).to_upper()
	s = _re("\\s+").sub(s, " ", true)
	var found: Dictionary = {}
	if s.strip_edges() == "":
		return []
	found["select"] = true
	var no_over: String = _re("OVER\\s*\\([^()]*\\)").sub(s, "OVER()", true)
	if _re("\\bDISTINCT\\b").search(_re("COUNT\\s*\\(\\s*DISTINCT").sub(s, "", true)):
		found["distinct"] = true
	if _re("\\bLIMIT\\b").search(s):
		found["limit"] = true
	if _re("\\bWHERE\\b").search(s):
		found["where"] = true
	var n_between: int = _re("\\bBETWEEN\\b").search_all(s).size()
	var n_andor: int = _re("\\b(AND|OR)\\b").search_all(s).size()
	if n_andor > n_between:
		found["and_or"] = true
	if n_between > 0 or _re("\\bIN\\s*\\((?!\\s*SELECT)").search(s):
		found["in"] = true
	if _re("\\bLIKE\\b").search(s):
		found["like"] = true
	if _re("\\bIS\\s+(NOT\\s+)?NULL\\b").search(s):
		found["is_null"] = true
	if _re("\\bORDER\\s+BY\\b").search(no_over):
		found["order_by"] = true
	if _has_calc(no_over):
		found["calc"] = true
	if _re("\\bROUND\\s*\\(").search(s):
		found["round"] = true
	if _re("\\bCAST\\s*\\(|\\b\\d+\\.0\\b").search(s):
		found["cast"] = true
	if _re("\\bCASE\\b").search(s):
		found["case"] = true
	if _re("\\b(COALESCE|IFNULL)\\s*\\(").search(s):
		found["coalesce"] = true
	if _re("\\b(DATE|DATETIME|STRFTIME|JULIANDAY)\\s*\\(").search(s):
		found["datas"] = true
	if _re("\\b(COUNT|SUM|AVG|MIN|MAX)\\s*\\(").search(no_over):
		found["agg"] = true
	if _re("COUNT\\s*\\(\\s*DISTINCT").search(s):
		found["count_distinct"] = true
	if _re("\\bGROUP\\s+BY\\b").search(s):
		found["group_by"] = true
	if _re("\\bHAVING\\b").search(s):
		found["having"] = true
	if _re("(?<!LEFT )(?<!LEFT OUTER )\\bJOIN\\b").search(s):
		found["join"] = true
	if _re("\\bLEFT\\s+(OUTER\\s+)?JOIN\\b").search(s):
		found["left_join"] = true
		if _re("\\bIS\\s+NULL\\b").search(s):
			found["anti_join"] = true
	if _self_join(s):
		found["self_join"] = true
	if _re("\\bIN\\s*\\(\\s*SELECT").search(s):
		found["sub_in"] = true
	if _re("\\bEXISTS\\s*\\(").search(s):
		found["exists"] = true
	var subs: int = _re("\\(\\s*SELECT").search_all(s).size()
	var subs_known: int = _re("\\b(IN|EXISTS)\\s*\\(\\s*SELECT").search_all(s).size()
	if subs > subs_known and not _re("^\\s*WITH\\b").search(s):
		found["sub_escalar"] = true
	if _re("\\bUNION\\b").search(s):
		found["union"] = true
	if _re("^\\s*WITH\\b").search(s):
		found["cte"] = true
	if _re("\\bWITH\\s+RECURSIVE\\b").search(s):
		found["recursiva"] = true
	var win: bool = _re("\\bOVER\\s*\\(").search(s) != null
	if win and _re("\\bROW_NUMBER\\s*\\(").search(s):
		found["row_number"] = true
	if win and _re("\\b(DENSE_RANK|RANK|NTILE|PERCENT_RANK)\\s*\\(").search(s):
		found["rank"] = true
	if win and _re("\\b(LAG|LEAD)\\s*\\(").search(s):
		found["lag_lead"] = true
	if win and _re("\\b(SUM|AVG|COUNT|MIN|MAX)\\s*\\([^()]*(\\([^()]*\\))?[^()]*\\)\\s*OVER").search(s):
		found["acumulado"] = true
	if win and _re("PARTITION\\s+BY").search(s) and (found.has("row_number") or found.has("rank")):
		if _re("\\b\\w+\\s*(<=|<|=)\\s*\\d+\\b").search(s.substr(s.find("OVER"))):
			if _re("=\\s*1\\b").search(s.substr(s.find("OVER"))) and _re("PARTITION\\s+BY[^)]*,").search(s):
				found["dedup"] = true
			else:
				found["top_n_grupo"] = true
	if win and _re("-\\s*ROW_NUMBER\\s*\\(").search(s):
		found["gaps_islands"] = true
	var out: Array = []
	for id in TRACK:
		if found.has(id):
			out.append(id)
	return out


static func _has_calc(s: String) -> bool:
	var toks: Array = []
	for m in _re("''|[A-Z_][A-Z_0-9.]*|\\d+(\\.\\d+)?|[()*/+-]|\\S").search_all(s):
		toks.append(m.get_string())
	var kw: Array = ["SELECT", "FROM", "WHERE", "AND", "OR", "BY", "ON", "AS", "DISTINCT", "THEN", "ELSE", "WHEN", "NOT", "IN", "IS", "LIKE", "BETWEEN"]
	for i in range(1, toks.size() - 1):
		var op: String = toks[i]
		if not op in ["+", "-", "*", "/"]:
			continue
		var a: String = toks[i - 1]
		var b: String = toks[i + 1]
		if a == "''" or b == "''":
			continue
		if a == "(" or b == ")" or kw.has(a) or kw.has(b) or a == ",":
			continue
		if op == "*" and (a == "(" or b == ")"):
			continue
		return true
	return false


static func _self_join(s: String) -> bool:
	var names: Dictionary = {}
	for m in _re("\\b(FROM|JOIN)\\s+([A-Z_][A-Z_0-9]*)").search_all(s):
		var n: String = m.get_string(2)
		if names.has(n):
			return true
		names[n] = true
	return false


## Esqueleto com foco: deixa tudo pronto menos o trecho do conceito (1ª vez do conceito).
static func skeleton_focus(sol: String, concept: String) -> String:
	var pats: Dictionary = {
		"where": "(?i)(\\bWHERE\\s+)(.+?)(?=\\s+(GROUP\\s+BY|ORDER\\s+BY|LIMIT|HAVING)\\b|\\s*$)",
		"and_or": "(?i)(\\bWHERE\\s+)(.+?)(?=\\s+(GROUP\\s+BY|ORDER\\s+BY|LIMIT|HAVING)\\b|\\s*$)",
		"in": "(?i)(\\b(?:IN|BETWEEN)\\s*)(\\([^)]*\\)|\\S+\\s+AND\\s+\\S+)",
		"like": "(?i)(\\bLIKE\\s+)('[^']*')",
		"is_null": "(?i)(\\bWHERE\\s+\\S+\\s+)(IS\\s+(?:NOT\\s+)?NULL)",
		"order_by": "(?i)(\\bORDER\\s+BY\\s+)(.+?)(?=\\s+LIMIT\\b|\\s*$)",
		"limit": "(?i)(\\bLIMIT\\s+)(\\d+)",
		"distinct": "(?i)(\\bSELECT\\s+)(DISTINCT)",
		"group_by": "(?i)(\\bGROUP\\s+BY\\s+)(.+?)(?=\\s+(HAVING|ORDER\\s+BY|LIMIT)\\b|\\)|\\s*$)",
		"having": "(?i)(\\bHAVING\\s+)(.+?)(?=\\s+(ORDER\\s+BY|LIMIT)\\b|\\)|\\s*$)",
		"agg": "(?i)()(\\b(?:COUNT|SUM|AVG|MIN|MAX))(?=\\s*\\()",
		"count_distinct": "(?i)(COUNT\\s*\\(\\s*)(DISTINCT)",
		"join": "(?i)(\\bON\\s+)(\\S+\\s*=\\s*\\S+)",
		"left_join": "(?i)()(\\bLEFT\\s+JOIN)",
		"anti_join": "(?i)(\\bWHERE\\s+)(\\S+\\s+IS\\s+NULL)",
		"self_join": "(?i)(\\bON\\s+)(\\S+\\s*=\\s*\\S+)",
		"case": "(?i)(\\bCASE\\s+)(WHEN.+?)(?=\\s+END\\b)",
		"coalesce": "(?i)()(\\bCOALESCE)(?=\\s*\\()",
		"round": "(?i)()(\\bROUND)(?=\\s*\\()",
		"calc": "(?i)(\\bSELECT\\s+)(.+?)(?=\\s+FROM\\b)",
		"datas": "(?i)()(\\b(?:strftime|date|julianday)\\s*\\([^)]*\\))",
		"sub_escalar": "(?i)(\\(\\s*)(SELECT[^()]*(?:\\([^()]*\\)[^()]*)*)(?=\\))",
		"sub_in": "(?i)(\\bIN\\s*\\(\\s*)(SELECT[^()]*)(?=\\))",
		"exists": "(?i)()(\\b(?:NOT\\s+)?EXISTS)(?=\\s*\\()",
		"cte": "(?i)(\\bWITH\\s+)(\\w+)(?=\\s+AS\\b)",
		"row_number": "(?i)(\\bOVER\\s*\\()([^()]*)(?=\\))",
		"rank": "(?i)()(\\b(?:DENSE_RANK|RANK)\\s*\\(\\s*\\))",
		"lag_lead": "(?i)()(\\b(?:LAG|LEAD)\\s*\\([^)]*\\))",
		"acumulado": "(?i)(\\bOVER\\s*\\()([^()]*)(?=\\))",
	}
	if not pats.has(concept):
		return skeleton(sol, [])
	var re: RegEx = RegEx.create_from_string(str(pats[concept]))
	var ms: Array = re.search_all(sol)
	if ms.is_empty():
		return skeleton(sol, [])
	var out: String = sol
	for i in range(ms.size() - 1, -1, -1):
		var m: RegExMatch = ms[i]
		var st: int = m.get_start(2)
		var en: int = m.get_end(2)
		if st < 0:
			continue
		out = out.substr(0, st) + "___" + out.substr(en)
	return out
