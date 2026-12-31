class_name Mutate
extends RefCounted
## Mutantes da solução: os erros clássicos aplicados no SQL certo.
## Serve para dizer "seu resultado é o de quem trocou LEFT por JOIN" e para gerar os formatos (prever, revisar, bug do colega).
## Cada mutante: {id, sql, why, concept, line}

const STOPS: Array = ["GROUP", "HAVING", "ORDER", "LIMIT", "UNION", "EXCEPT", "INTERSECT", "WINDOW"]

static var _re_tok: RegEx
static var _cache: Dictionary = {}  # "<box id>|<sol>" -> Array de mutantes válidos (com result)


# ---------------------------------------------------------------- tokens

static func tokens(sql: String) -> Array:
	if _re_tok == null:
		_re_tok = RegEx.create_from_string("'(?:[^']|'')*'|\"[^\"]*\"|--[^\\n]*|/\\*[\\s\\S]*?\\*/|\\s+|[A-Za-z_][A-Za-z_0-9]*|\\d+(?:\\.\\d+)?|<=|>=|<>|!=|\\|\\||\\S")
	var out: Array = []
	var depth: int = 0
	for m in _re_tok.search_all(sql):
		var t: String = m.get_string()
		var k: String = "p"
		var c: String = t[0]
		if c == "'":
			k = "s"
		elif t.begins_with("--") or t.begins_with("/*") or c in [" ", "\n", "\t", "\r"]:
			k = "_"
		elif c == "\"" or (c.to_upper() != c.to_lower()) or c == "_":
			k = "w"
		elif c.is_valid_int():
			k = "n"
		if t == ")":
			depth -= 1
		out.append({"t": t, "k": k, "d": depth, "u": t.to_upper()})
		if t == "(":
			depth += 1
	return out


static func join(toks: Array) -> String:
	var s: String = ""
	for t in toks:
		s += str(t["t"])
	return s


static func _nx(toks: Array, i: int) -> int:
	var j: int = i + 1
	while j < toks.size() and toks[j]["k"] == "_":
		j += 1
	return j


static func _pv(toks: Array, i: int) -> int:
	var j: int = i - 1
	while j >= 0 and toks[j]["k"] == "_":
		j -= 1
	return j


static func _u(toks: Array, i: int) -> String:
	return str(toks[i]["u"]) if i >= 0 and i < toks.size() else ""


## Fim (exclusivo) de uma cláusula que começa em i: para no próximo GROUP/ORDER/... da mesma profundidade ou num ")".
static func clause_end(toks: Array, i: int, stops: Array = STOPS) -> int:
	var d: int = int(toks[i]["d"])
	var j: int = i + 1
	while j < toks.size():
		var t: Dictionary = toks[j]
		if int(t["d"]) < d:
			return j
		if int(t["d"]) == d and t["k"] == "w" and stops.has(t["u"]):
			return j
		j += 1
	return toks.size()


## Fecha o parêntese que abre em i (índice do "(").
static func close_of(toks: Array, i: int) -> int:
	var d: int = int(toks[i]["d"])
	for j in range(i + 1, toks.size()):
		if toks[j]["t"] == ")" and int(toks[j]["d"]) == d:
			return j
	return toks.size() - 1


static func _line(toks: Array, i: int) -> int:
	var n: int = 1
	for k in range(0, min(i, toks.size())):
		n += str(toks[k]["t"]).count("\n")
	return n


static func _cut(toks: Array, a: int, b: int) -> Array:
	var nt: Array = toks.duplicate(true)
	for k in range(a, b):
		nt[k]["t"] = ""
	# não deixa espaço duplo onde cortou
	if b < nt.size() and nt[b]["k"] == "_" and a > 0 and nt[a - 1]["k"] == "_":
		nt[b]["t"] = ""
	return nt


static func _set(toks: Array, i: int, txt: String) -> Array:
	var nt: Array = toks.duplicate(true)
	nt[i]["t"] = txt
	return nt


## Separa itens por vírgula de mesma profundidade entre [a, b). Devolve [[ini, fim], ...].
static func split_commas(toks: Array, a: int, b: int) -> Array:
	var out: Array = []
	if a >= b:
		return out
	var d: int = int(toks[a]["d"])
	var st: int = a
	for k in range(a, b):
		if toks[k]["t"] == "," and int(toks[k]["d"]) == d:
			out.append([st, k])
			st = k + 1
	out.append([st, b])
	return out


static func _text(toks: Array, a: int, b: int) -> String:
	var s: String = ""
	for k in range(a, b):
		s += str(toks[k]["t"])
	return s.strip_edges()


# ---------------------------------------------------------------- catálogo

static func _mk(out: Array, toks: Array, nt: Array, i: int, id: String, why: String, concept: String) -> void:
	var sql: String = join(nt).strip_edges()
	sql = RegEx.create_from_string("[ \\t]{2,}").sub(sql, " ", true)
	for m in out:
		if m["sql"] == sql:
			return
	out.append({"id": id, "sql": sql, "why": why, "concept": concept, "line": _line(toks, i)})


## Todos os mutantes possíveis do SQL (sem rodar).
static func all(sol: String) -> Array:
	var toks: Array = tokens(sol)
	var out: Array = []
	var n: int = toks.size()
	var in_between: bool = false
	for i in n:
		var t: Dictionary = toks[i]
		if t["k"] == "_" or t["k"] == "s":
			continue
		var u: String = t["u"]
		var nx: int = _nx(toks, i)
		var pv: int = _pv(toks, i)
		match u:
			"LEFT":
				var j: int = nx
				if _u(toks, j) == "OUTER":
					j = _nx(toks, j)
				if _u(toks, j) == "JOIN":
					_mk(out, toks, _cut(toks, i, j), i, "left_inner", "trocou LEFT JOIN por JOIN: quem não tem par sumiu.", "left_join")
			"JOIN":
				var p: String = _u(toks, pv)
				if p == "INNER":
					_mk(out, toks, _set(toks, pv, "LEFT"), i, "inner_left", "usou LEFT JOIN no lugar de JOIN: vieram linhas sem par, com NULL.", "join")
				elif not p in ["LEFT", "OUTER", "CROSS", "RIGHT", "FULL"]:
					_mk(out, toks, _set(toks, i, "LEFT JOIN"), i, "inner_left", "usou LEFT JOIN no lugar de JOIN: vieram linhas sem par, com NULL.", "join")
			"ON":
				var e: int = clause_end(toks, i, STOPS + ["JOIN", "LEFT", "INNER", "WHERE", "CROSS"])
				var nt: Array = _cut(toks, nx, e)
				nt[nx]["t"] = "1 = 1 "
				_mk(out, toks, nt, i, "drop_on", "errou a ligação do JOIN (o ON): cada linha casou com todas.", "join")
			"WHERE":
				var e: int = clause_end(toks, i)
				var cond: String = _text(toks, nx, e).to_upper()
				var why: String = "esqueceu o filtro do WHERE: vieram linhas demais."
				var cpt: String = "where"
				if cond.find("IS NULL") >= 0 and sol.to_upper().find("LEFT") >= 0:
					why = "esqueceu o WHERE ... IS NULL: vieram também os que têm par."
					cpt = "anti_join"
				_mk(out, toks, _cut(toks, i, e), i, "drop_where", why, cpt)
				_drop_conds(out, toks, i, e)
			">", ">=", "<", "<=":
				var sw: Dictionary = {">": ">=", ">=": ">", "<": "<=", "<=": "<"}
				_mk(out, toks, _set(toks, i, str(sw[u])), i, "cmp", "trocou %s por %s: a ponta entrou ou saiu." % [u, sw[u]], "where")
			"BETWEEN":
				in_between = true
			"AND", "OR":
				if u == "AND" and in_between:
					in_between = false
				else:
					var other: String = "OR" if u == "AND" else "AND"
					_mk(out, toks, _set(toks, i, other), i, "and_or", "usou %s no lugar de %s." % [other, u], "and_or")
			"COUNT":
				if toks[nx]["t"] == "(":
					var c: int = close_of(toks, nx)
					var a: int = _nx(toks, nx)
					if _u(toks, a) == "DISTINCT":
						_mk(out, toks, _cut(toks, a, _nx(toks, a)), i, "count_nodistinct", "esqueceu o DISTINCT dentro do COUNT: repetidos contaram de novo.", "count_distinct")
					elif toks[a]["t"] != "*":
						var nt: Array = _cut(toks, a, c)
						nt[a]["t"] = "*"
						_mk(out, toks, nt, i, "count_star", "usou COUNT(*) no lugar de COUNT(coluna): contou também os vazios (NULL).", "agg")
					else:
						pass
				_agg_swap(out, toks, i, u)
			"SUM", "AVG", "MIN", "MAX":
				_agg_swap(out, toks, i, u)
			"SELECT":
				if _u(toks, nx) == "DISTINCT":
					_mk(out, toks, _cut(toks, nx, _nx(toks, nx)), i, "drop_distinct", "esqueceu o DISTINCT: vieram repetidos.", "distinct")
				elif int(t["d"]) == 0 and _u(toks, pv) != "UNION" and _u(toks, pv) != "ALL":
					_mk(out, toks, _set(toks, i, "SELECT DISTINCT"), i, "add_distinct", "pôs DISTINCT: linhas iguais viraram uma só.", "distinct")
			"ORDER":
				if _u(toks, nx) == "BY":
					var a: int = _nx(toks, nx)
					var e: int = clause_end(toks, i, ["LIMIT", "OFFSET", "ROWS", "RANGE", "UNION"])
					var items: Array = split_commas(toks, a, e)
					var it: Array = items[0]
					var last: int = _pv(toks, int(it[1]))
					var inside_over: bool = _u(toks, _pv(toks, _pv(toks, i))) == "OVER" or int(t["d"]) > 0 and _over_before(toks, i)
					if _u(toks, last) == "DESC":
						_mk(out, toks, _cut(toks, last, last + 1), i, "asc_desc", "inverteu a ordem: DESC virou crescente.", "order_by")
					elif _u(toks, last) == "ASC":
						_mk(out, toks, _set(toks, last, "DESC"), i, "asc_desc", "inverteu a ordem: crescente virou DESC.", "order_by")
					else:
						_mk(out, toks, _set(toks, last, str(toks[last]["t"]) + " DESC"), i, "asc_desc", "inverteu a ordem: crescente virou DESC.", "order_by")
					if not inside_over and int(t["d"]) == 0:
						_mk(out, toks, _cut(toks, i, e), i, "drop_order", "esqueceu o ORDER BY: a ordem veio bagunçada.", "order_by")
			"GROUP":
				if _u(toks, nx) == "BY":
					var a: int = _nx(toks, nx)
					var e: int = clause_end(toks, i, ["HAVING", "ORDER", "LIMIT", "UNION", "WINDOW"])
					var e2: int = e
					if _u(toks, e) == "HAVING":
						e2 = clause_end(toks, e, ["ORDER", "LIMIT", "UNION", "WINDOW"])
					_mk(out, toks, _cut(toks, i, e2), i, "drop_group", "esqueceu o GROUP BY: virou uma conta só para tudo.", "group_by")
					var items: Array = split_commas(toks, a, e)
					if items.size() >= 2:
						for it in items:
							var s0: int = int(it[0])
							var s1: int = int(it[1])
							var nt: Array
							if s1 < e and toks[s1]["t"] == ",":
								nt = _cut(toks, s0, s1 + 1)
							else:
								nt = _cut(toks, s0 - 1, s1)
							_mk(out, toks, nt, i, "drop_group_col", "deixou %s fora do GROUP BY: grupos se misturaram." % _text(toks, s0, s1), "group_by")
			"HAVING":
				var e: int = clause_end(toks, i, ["ORDER", "LIMIT", "UNION", "WINDOW"])
				_mk(out, toks, _cut(toks, i, e), i, "drop_having", "esqueceu o HAVING: vieram todos os grupos.", "having")
			"LIMIT":
				var e: int = clause_end(toks, i, ["UNION"])
				_mk(out, toks, _cut(toks, i, e), i, "drop_limit", "esqueceu o LIMIT: vieram todas as linhas.", "limit")
			"CAST":
				if toks[nx]["t"] == "(":
					var c: int = close_of(toks, nx)
					var as_i: int = -1
					for k in range(nx + 1, c):
						if toks[k]["u"] == "AS" and int(toks[k]["d"]) == int(toks[nx]["d"]) + 1:
							as_i = k
					if as_i > 0 and sol.find("/") >= 0:
						var nt: Array = _cut(toks, i, nx + 1)
						for k in range(as_i, c + 1):
							nt[k]["t"] = ""
						_mk(out, toks, nt, i, "int_div", "fez divisão inteira: inteiro / inteiro corta a vírgula.", "cast")
			"PARTITION":
				if _u(toks, nx) == "BY":
					var e: int = clause_end(toks, i, ["ORDER", "ROWS", "RANGE"])
					_mk(out, toks, _cut(toks, i, e), i, "drop_partition", "esqueceu o PARTITION BY: a janela olhou a tabela toda.", "row_number")
			"IS":
				if _u(toks, nx) == "NULL":
					_mk(out, toks, _cut(_set(toks, i, "="), i + 1, nx), i, "eq_null", "usou = NULL: isso nunca acha nada (o certo é IS NULL).", "is_null")
				elif _u(toks, nx) == "NOT" and _u(toks, _nx(toks, nx)) == "NULL":
					_mk(out, toks, _cut(_set(toks, i, "<>"), i + 1, _nx(toks, nx)), i, "eq_null", "usou <> NULL: isso nunca acha nada (o certo é IS NOT NULL).", "is_null")
			"COALESCE", "IFNULL", "ROUND":
				if toks[nx]["t"] == "(":
					var c: int = close_of(toks, nx)
					var items: Array = split_commas(toks, nx + 1, c)
					if items.size() >= 2:
						var nt: Array = _cut(toks, i, int(items[0][0]))
						for k in range(int(items[0][1]), c + 1):
							nt[k]["t"] = ""
						if u == "ROUND":
							_mk(out, toks, nt, i, "drop_round", "esqueceu o ROUND: o número veio com casas demais.", "round")
						else:
							_mk(out, toks, nt, i, "drop_coalesce", "esqueceu o COALESCE: o vazio ficou NULL.", "coalesce")
			"LIKE":
				if nx < n and toks[nx]["k"] == "s":
					var lit: String = str(toks[nx]["t"]).replace("%", "")
					_mk(out, toks, _set(_set(toks, i, "="), nx, lit), i, "like_eq", "usou = no lugar de LIKE: só acha o texto exato.", "like")
			_:
				if t["k"] == "n" and str(t["t"]).ends_with(".0") and sol.find("/") >= 0:
					_mk(out, toks, _set(toks, i, str(t["t"]).trim_suffix(".0")), i, "int_div", "fez divisão inteira: inteiro / inteiro corta a vírgula.", "cast")
	return out


static func _over_before(toks: Array, i: int) -> bool:
	# o "(" que contém i vem logo depois de OVER?
	var d: int = int(toks[i]["d"])
	for k in range(i - 1, -1, -1):
		if toks[k]["t"] == "(" and int(toks[k]["d"]) == d - 1:
			return _u(toks, _pv(toks, k)) == "OVER"
	return false


static func _agg_swap(out: Array, toks: Array, i: int, u: String) -> void:
	var nx: int = _nx(toks, i)
	if nx >= toks.size() or toks[nx]["t"] != "(":
		return
	var a: int = _nx(toks, nx)
	if toks[a]["t"] == "*" and u == "COUNT":
		return
	var sw: Dictionary = {"SUM": "COUNT", "COUNT": "SUM", "AVG": "SUM", "MIN": "MAX", "MAX": "MIN"}
	var wh: Dictionary = {
		"SUM": "usou COUNT no lugar de SUM: contou as linhas em vez de somar.",
		"COUNT": "usou SUM no lugar de COUNT: somou os valores em vez de contar.",
		"AVG": "usou SUM no lugar de AVG: somou em vez de tirar a média.",
		"MIN": "usou MAX no lugar de MIN.",
		"MAX": "usou MIN no lugar de MAX.",
	}
	_mk(out, toks, _set(toks, i, str(sw[u])), i, "agg_swap", str(wh[u]), "agg")


static func _drop_conds(out: Array, toks: Array, w: int, e: int) -> void:
	var d: int = int(toks[w]["d"])
	var cuts: Array = []  # índices dos AND que separam condições
	var in_b: bool = false
	for k in range(w + 1, e):
		if int(toks[k]["d"]) != d or toks[k]["k"] != "w":
			continue
		if toks[k]["u"] == "BETWEEN":
			in_b = true
		elif toks[k]["u"] == "AND":
			if in_b:
				in_b = false
			else:
				cuts.append(k)
		elif toks[k]["u"] == "OR":
			return
	if cuts.is_empty():
		return
	var parts: Array = []
	var st: int = _nx(toks, w)
	for c in cuts:
		parts.append([st, c])
		st = _nx(toks, c)
	parts.append([st, e])
	for pi in parts.size():
		var p: Array = parts[pi]
		var nt: Array
		if pi < cuts.size():
			nt = _cut(toks, int(p[0]), _nx(toks, int(cuts[pi])))
		else:
			nt = _cut(toks, int(cuts[pi - 1]), int(p[1]))
		_mk(out, toks, nt, int(p[0]), "drop_cond", "esqueceu a condição %s." % _text(toks, int(p[0]), int(p[1])), "and_or")


# ---------------------------------------------------------------- rodar

## Mutantes que rodam e dão resultado diferente da solução (com o resultado em "result"). Guarda em cache.
static func valid(box: SqlBox, sol: String, ordered: bool = false) -> Array:
	var key: String = "%d|%s|%s" % [box.get_instance_id(), sol, ordered]
	if _cache.has(key):
		return _cache[key]
	var want: Dictionary = box.run(sol)
	var out: Array = []
	if not want.get("ok", false):
		_cache[key] = out
		return out
	var seen_res: Array = []
	for m in all(sol):
		if m["id"] == "drop_on":
			continue  # produto cartesiano pode ficar pesado; o lint cuida disso
		var r: Dictionary = box.run(str(m["sql"]), 2000)
		if not r.get("ok", false) or r.get("more", false):
			continue
		if SqlBox.compare(r, want, ordered).get("ok", false):
			continue
		var x: Dictionary = m.duplicate()
		x["result"] = r
		out.append(x)
		if out.size() >= 24:
			break
	_cache[key] = out
	return out


## O resultado do jogador é igual ao de algum mutante? Devolve o mutante (ou {}).
static func diagnose(box: SqlBox, sol: String, ordered: bool, got: Dictionary) -> Dictionary:
	if not got.get("ok", false):
		return {}
	for m in valid(box, sol, ordered):
		if SqlBox.compare(got, m["result"], ordered).get("ok", false):
			return m
	return {}


static func clear_cache() -> void:
	_cache.clear()
