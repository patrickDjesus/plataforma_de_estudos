class_name Formats
extends RefCounted
## Formatos rápidos gerados NA HORA de um pedido "write" (sem dados novos):
## prever (3-4 grades), revisar (achar a linha + consertar), montar (peças + 1 falsa),
## lacunas (3 opções por lacuna) e colega (SQL do colega com bug = pedido "fix").

const KINDS: Array = ["prever", "revisar", "montar", "lacunas", "colega"]
const VIEW_KINDS: Array = ["prever", "revisar", "montar", "lacunas"]  # têm tela própria
const PAY: Dictionary = {"prever": 0.5, "revisar": 0.9, "montar": 0.6, "lacunas": 0.6, "colega": 1.0}
const LABEL: Dictionary = {"prever": "PREVER", "revisar": "REVISAR", "montar": "MONTAR", "lacunas": "LACUNAS", "colega": "BUG DO COLEGA"}
const COLOR: Dictionary = {"prever": Color("38bdf8"), "revisar": Color("f472b6"), "montar": Color("34d399"), "lacunas": Color("a78bfa"), "colega": Color("f59e0b")}
const SWAP_IDS: Array = ["left_inner", "inner_left", "cmp", "and_or", "count_star", "count_nodistinct", "agg_swap", "asc_desc",
	"eq_null", "like_eq", "add_distinct", "drop_distinct", "drop_group_col", "int_div", "drop_partition", "drop_round", "drop_coalesce"]
const BREAK_BEFORE: Array = ["FROM", "WHERE", "GROUP", "HAVING", "ORDER", "LIMIT", "UNION"]


## Põe cada cláusula de topo numa linha (as linhas viram as peças e o "clique na linha do bug").
static func pretty(sql: String) -> String:
	var toks: Array = Mutate.tokens(SqlBox.clean(sql))
	var out: String = ""
	var first_word: bool = true
	for i in toks.size():
		var t: Dictionary = toks[i]
		if t["k"] == "_":
			if str(t["t"]).begins_with("--") or str(t["t"]).begins_with("/*"):
				continue
			out += " "
			continue
		if int(t["d"]) == 0 and t["k"] == "w" and not first_word:
			var u: String = t["u"]
			var pv: String = Mutate._u(toks, Mutate._pv(toks, i))
			var br: bool = BREAK_BEFORE.has(u)
			if u in ["LEFT", "INNER", "CROSS"]:
				br = true
			if u == "JOIN" and not pv in ["LEFT", "INNER", "OUTER", "CROSS"]:
				br = true
			if u == "SELECT" and pv in [")", "UNION", "ALL"]:
				br = true
			if br:
				out = out.strip_edges(false, true) + "\n"
		if t["k"] == "w":
			first_word = false
		out += str(t["t"])
	var lines: PackedStringArray = []
	for ln in out.split("\n"):
		lines.append(ln.strip_edges())
	return "\n".join(lines)


static func _colleague(t: Dictionary) -> String:
	var team: Array = G.comp().get("team", [])
	var boss: String = str(G.comp().get("boss", ""))
	var pool: Array = []
	for p in team:
		if p != boss and p != t.get("from", "") and not bool(G.person(p).get("remote", false)):
			pool.append(p)
	if pool.is_empty():
		return str(t.get("from", boss))
	return str(pool[abs(hash(str(t.get("id", "")))) % pool.size()])


static func _sig(r: Dictionary) -> String:
	var rows: Array = r["rows"]
	return "%d|%d|%s" % [rows.size(), (r["cols"] as Array).size(), "|".join(SqlBox._norm(rows.slice(0, 5), true, 2))]


## Transforma um pedido write no formato `kind`. Devolve o pedido novo ou {} se não deu.
static func derive(t: Dictionary, kind: String, box: SqlBox) -> Dictionary:
	if str(t.get("kind", "write")) != "write":
		return {}
	var sol: String = pretty(str(t["sol"]))
	var ordered: bool = bool(t.get("ordered", false))
	var want: Dictionary = box.run(sol)
	if not want.get("ok", false):
		return {}
	var muts: Array = Mutate.valid(box, sol, ordered)
	if muts.is_empty():
		return {}
	var x: Dictionary = t.duplicate(true)
	x["sol"] = sol
	x["fmt"] = kind
	x["orig_msg"] = str(t["msg"])
	x["pay_mult"] = float(t.get("pay_mult", 1.0)) * float(PAY.get(kind, 1.0))
	match kind:
		"prever":
			if (want["rows"] as Array).size() > 40:
				return {}
			var choices: Array = [{"cols": want["cols"], "rows": want["rows"], "why": "", "right": true}]
			var sigs: Array = [_sig(want)]
			var pool: Array = muts.duplicate()
			pool.shuffle()
			for m in pool:
				var r: Dictionary = m["result"]
				if (r["rows"] as Array).size() > 40:
					continue
				var sg: String = _sig(r)
				if sigs.has(sg):
					continue
				sigs.append(sg)
				choices.append({"cols": r["cols"], "rows": r["rows"], "why": m["why"], "right": false})
				if choices.size() >= 4:
					break
			if choices.size() < 3:
				return {}
			choices.shuffle()
			for i in choices.size():
				if choices[i]["right"]:
					x["answer"] = i
			x["choices"] = choices
			x["kind"] = "prever"
			x["given"] = sol
			x["from"] = _colleague(t)
			x["title"] = "O que sai? " + str(t["title"])
			x["msg"] = "Rodei isto aqui e esqueci de anotar o resultado. Qual dessas tabelas sai?"
			x["out"] = []
		"revisar", "colega":
			var nlines: int = sol.split("\n").size()
			var pick: Dictionary = {}
			var pool2: Array = muts.duplicate()
			pool2.shuffle()
			for m in pool2:
				if kind == "revisar" and (not SWAP_IDS.has(m["id"]) or str(m["sql"]).split("\n").size() != nlines):
					continue
				pick = m
				break
			if pick.is_empty():
				return {}
			x["given"] = str(pick["sql"])
			x["bug_line"] = int(pick["line"])
			x["bug_why"] = str(pick["why"])
			x["bug_concept"] = str(pick["concept"])
			x["from"] = _colleague(t)
			if kind == "revisar":
				x["kind"] = "revisar"
				x["title"] = "Revisar: " + str(t["title"])
				x["msg"] = "Meu SQL tá dando resultado errado. Clica na linha do erro e conserta? Era para: " + _first_sentence(str(t["msg"]))
			else:
				x["kind"] = "fix"
				x["title"] = "Me salva? " + str(t["title"])
				x["msg"] = "Revisa meu SQL? Tá dando número errado. Era para: " + _first_sentence(str(t["msg"]))
		"montar":
			var lines: Array = Array(sol.split("\n"))
			if lines.size() < 3 or lines.size() > 9:
				return {}
			var decoy: String = ""
			for m in muts:
				var ml: Array = Array(str(m["sql"]).split("\n"))
				if ml.size() != lines.size():
					continue
				for i in ml.size():
					if str(ml[i]) != str(lines[i]) and not lines.has(ml[i]) and str(ml[i]).strip_edges() != "":
						decoy = str(ml[i])
						break
				if decoy != "":
					x["decoy_why"] = str(m["why"])
					break
			if decoy == "":
				return {}
			var pieces: Array = lines.duplicate()
			pieces.append(decoy)
			pieces.shuffle()
			x["pieces"] = pieces
			x["decoy"] = decoy
			x["right_pieces"] = lines
			x["kind"] = "montar"
			x["given"] = ""
			x["title"] = "Monte: " + str(t["title"])
			x["msg"] = str(t["msg"]) + " (Monte o SQL com as peças. Uma delas está sobrando.)"
		"lacunas":
			var fill: Dictionary = _make_fill(sol, Concepts.canon(str(t.get("concept", "")), sol))
			if (fill["blanks"] as Array).size() < 2:
				return {}
			x["fill"] = fill
			x["kind"] = "lacunas"
			x["given"] = ""
			x["title"] = "Complete: " + str(t["title"])
			x["msg"] = str(t["msg"]) + " (Escolha o que vai em cada lacuna.)"
		_:
			return {}
	return x


static func _first_sentence(s: String) -> String:
	var m: RegExMatch = RegEx.create_from_string("^.*?[.!?](\\s|$)").search(s)
	var out: String = m.get_string().strip_edges() if m else s
	if out.length() < 30 and s.length() > out.length():
		var m2: RegExMatch = RegEx.create_from_string("^.*?[.!?](\\s|$).*?[.!?](\\s|$)").search(s)
		if m2:
			out = m2.get_string().strip_edges()
	return out


## Lacunas: trechos trocáveis da solução, cada um com 3 opções (a certa + 2 parecidas).
static func _make_fill(sol: String, main: String) -> Dictionary:
	var toks: Array = Mutate.tokens(sol)
	var cands: Array = []  # [a, b, certo, opções, conceito]
	var in_b: bool = false
	for i in toks.size():
		var t: Dictionary = toks[i]
		if t["k"] == "_" or t["k"] == "s":
			continue
		var u: String = t["u"]
		var nx: int = Mutate._nx(toks, i)
		match u:
			"LEFT":
				var j: int = nx
				if Mutate._u(toks, j) == "JOIN":
					cands.append([i, j + 1, "LEFT JOIN", ["JOIN", "LEFT JOIN", "CROSS JOIN"], "left_join"])
			"JOIN":
				var pv: String = Mutate._u(toks, Mutate._pv(toks, i))
				if not pv in ["LEFT", "INNER", "OUTER", "CROSS"]:
					cands.append([i, i + 1, "JOIN", ["JOIN", "LEFT JOIN", "CROSS JOIN"], "join"])
			"COUNT", "SUM", "AVG", "MIN", "MAX":
				if nx < toks.size() and toks[nx]["t"] == "(":
					var others: Array = ["COUNT", "SUM", "AVG", "MAX", "MIN"]
					if Mutate._u(toks, Mutate._nx(toks, nx)) == "*":
						others = ["COUNT", "SUM", "MAX"]
					cands.append([i, i + 1, str(t["t"]).to_upper(), others, "agg"])
			">", ">=", "<", "<=":
				var near: Dictionary = {">": [">", ">=", "<"], ">=": [">=", ">", "<="], "<": ["<", "<=", ">"], "<=": ["<=", "<", ">="]}
				cands.append([i, i + 1, u, near[u], "where"])
			"BETWEEN":
				in_b = true
			"AND", "OR":
				if u == "AND" and in_b:
					in_b = false
				else:
					cands.append([i, i + 1, u, ["AND", "OR", "NOT"], "and_or"])
			"WHERE":
				cands.append([i, i + 1, "WHERE", ["WHERE", "HAVING", "ON"], "where"])
			"HAVING":
				cands.append([i, i + 1, "HAVING", ["HAVING", "WHERE", "ON"], "having"])
			"GROUP", "ORDER", "PARTITION":
				if Mutate._u(toks, nx) == "BY":
					cands.append([i, nx + 1, u + " BY", ["GROUP BY", "ORDER BY", "PARTITION BY"], "group_by" if u == "GROUP" else ("order_by" if u == "ORDER" else "row_number")])
			"DESC", "ASC":
				cands.append([i, i + 1, u, ["DESC", "ASC", "LIMIT"], "order_by"])
			"IS":
				if Mutate._u(toks, nx) == "NULL":
					cands.append([i, nx + 1, "IS NULL", ["IS NULL", "= NULL", "IS NOT NULL"], "is_null"])
				elif Mutate._u(toks, nx) == "NOT":
					var nn: int = Mutate._nx(toks, nx)
					cands.append([i, nn + 1, "IS NOT NULL", ["IS NOT NULL", "IS NULL", "<> NULL"], "is_null"])
			"DISTINCT":
				cands.append([i, i + 1, "DISTINCT", ["DISTINCT", "ALL", "UNIQUE"], "distinct"])
			"LIKE":
				cands.append([i, i + 1, "LIKE", ["LIKE", "=", "IN"], "like"])
			"ROW_NUMBER", "RANK", "DENSE_RANK":
				cands.append([i, i + 1, u, ["ROW_NUMBER", "RANK", "DENSE_RANK"], "row_number"])
			"LAG", "LEAD":
				cands.append([i, i + 1, u, ["LAG", "LEAD", "FIRST_VALUE"], "lag_lead"])
	# prefere os do conceito principal, depois os outros (sem pegar dois colados)
	cands.sort_custom(func(a: Array, b: Array) -> bool: return (0 if str(a[4]) == main else 1) < (0 if str(b[4]) == main else 1))
	var chosen: Array = []
	for c in cands:
		var clash: bool = false
		for o in chosen:
			if abs(int(c[0]) - int(o[0])) <= 2:
				clash = true
		if not clash:
			chosen.append(c)
		if chosen.size() >= 3:
			break
	chosen.sort_custom(func(a: Array, b: Array) -> bool: return int(a[0]) < int(b[0]))
	var parts: Array = []
	var blanks: Array = []
	var pos: int = 0
	for c in chosen:
		parts.append(_tok_text(toks, pos, int(c[0])))
		var opts: Array = (c[3] as Array).duplicate()
		if not opts.has(c[2]):
			opts[0] = c[2]
		opts.shuffle()
		blanks.append({"opts": opts, "ok": opts.find(c[2]), "concept": c[4]})
		pos = int(c[1])
	parts.append(_tok_text(toks, pos, toks.size()))
	return {"parts": parts, "blanks": blanks}


static func _tok_text(toks: Array, a: int, b: int) -> String:
	var s: String = ""
	for k in range(a, b):
		s += str(toks[k]["t"])
	return s


static func fill_text(fill: Dictionary, picks: Array) -> String:
	var s: String = ""
	var parts: Array = fill["parts"]
	var blanks: Array = fill["blanks"]
	for i in parts.size():
		s += str(parts[i])
		if i < blanks.size():
			var p: int = int(picks[i]) if i < picks.size() else -1
			s += str(blanks[i]["opts"][p]) if p >= 0 else "___"
	return s


## Resposta certa (para o teste automático).
static func right_answer(t: Dictionary) -> String:
	match str(t.get("kind", "")):
		"prever":
			return str(t["answer"])
		"revisar":
			return "L:%d\n%s" % [int(t["bug_line"]), str(t["sol"])]
		"montar":
			return "\n".join(PackedStringArray(t["right_pieces"]))
		"lacunas":
			var picks: Array = []
			for b in t["fill"]["blanks"]:
				picks.append(int(b["ok"]))
			return fill_text(t["fill"], picks)
	return str(t.get("sol", ""))
