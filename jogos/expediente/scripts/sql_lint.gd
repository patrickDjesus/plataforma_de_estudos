class_name SqlLint
extends RefCounted
## Erros comuns olhando o SQL e os DADOS do banco ("você procurou 'doces'; no banco está 'Doces'").
## check(sql, got, want, box) -> [{id, msg, concept}]. `want` pode ser {} (no Rodar, sem gabarito).

static func _re(p: String) -> RegEx:
	return Concepts._re(p)


static func check(sql: String, got: Dictionary, want: Dictionary, box: SqlBox) -> Array:
	var out: Array = []
	var code: String = str(SqlBox.scan(sql)["code"])
	var plain: String = Concepts.plain(sql)
	var up: String = _re("\\s+").sub(plain.to_upper(), " ", true)
	var wrong: bool = not want.is_empty() and want.get("ok", false) and not SqlBox.compare(got, want, false).get("ok", false)
	var empty: bool = got.get("ok", false) and (got["rows"] as Array).is_empty()
	# = NULL
	if _re("(=|<>|!=)\\s*NULL\\b").search(up):
		out.append({"id": "eq_null", "msg": "= NULL nunca acha nada: para campo vazio use IS NULL (ou IS NOT NULL).", "concept": "is_null"})
	# texto entre aspas duplas
	var dq: RegExMatch = _re("(=|<>|LIKE|IN\\s*\\()\\s*\"([^\"]*)\"").search(code)
	if dq:
		out.append({"id": "dq_text", "msg": "Texto vai entre aspas simples: '%s'. Aspas duplas são para nome de coluna." % dq.get_string(2), "concept": "where"})
	# JOIN sem ON
	var jn: RegExMatch = _re("\\bJOIN\\s+(\\w+)(\\s+(AS\\s+)?(\\w+))?\\s*(?=\\bJOIN\\b|\\bLEFT\\b|\\bWHERE\\b|\\bGROUP\\b|\\bORDER\\b|\\bLIMIT\\b|\\)|$)").search(up)
	if jn and jn.get_string(4) != "ON":
		var tb: String = jn.get_string(1)
		var fm: RegExMatch = _re("\\bFROM\\s+(\\w+)").search(up)
		var na: int = _rows_of(box, fm.get_string(1) if fm else "")
		var nb: int = _rows_of(box, tb)
		var msg: String = "JOIN sem ON: cada linha de uma tabela casou com todas da outra."
		if na > 0 and nb > 0:
			msg = "JOIN sem ON: cada linha casou com todas (%d × %d = %d linhas). Diga a ligação: ON a.x = b.y." % [na, nb, na * nb]
		out.append({"id": "join_no_on", "msg": msg, "concept": "join"})
	elif _re("\\bFROM\\s+\\w+(\\s+\\w+)?\\s*,\\s*\\w+").search(up) and not _re("\\bWHERE\\b").search(up):
		out.append({"id": "join_no_on", "msg": "FROM a, b sem ligação: cada linha casou com todas. Use JOIN ... ON.", "concept": "join"})
	# filtro no WHERE que desfaz o LEFT JOIN
	var lj: RegExMatch = _re("LEFT\\s+(OUTER\\s+)?JOIN\\s+(\\w+)(\\s+(AS\\s+)?(\\w+))?\\s+ON").search(up)
	if lj:
		var al: String = lj.get_string(5) if lj.get_string(5) != "" else lj.get_string(2)
		var wpos: int = up.find(" WHERE ", lj.get_end())
		if wpos >= 0:
			var wtxt: String = up.substr(wpos)
			var stop: RegExMatch = _re("\\b(GROUP|ORDER|LIMIT|HAVING)\\b").search(wtxt)
			if stop:
				wtxt = wtxt.substr(0, stop.get_start())
			var cond: RegExMatch = _re("\\b" + al + "\\.\\w+\\s*(=|<>|!=|>=|<=|>|<|\\bLIKE\\b|\\bIN\\b|\\bBETWEEN\\b)").search(wtxt)
			if cond:
				out.append({"id": "left_undone", "msg": "Filtro na tabela da direita (%s) no WHERE desfaz o LEFT JOIN: quem não tem par some. Ponha essa condição no ON." % al.to_lower(), "concept": "left_join"})
		if wrong and _re("COUNT\\s*\\(\\s*\\*\\s*\\)").search(up):
			out.append({"id": "count_star_left", "msg": "Com LEFT JOIN, COUNT(*) conta 1 até para quem não tem par. Conte uma coluna da direita: COUNT(x.id).", "concept": "left_join"})
	# coluna solta fora do GROUP BY
	var gcol: String = _loose_group_col(sql)
	if gcol != "":
		out.append({"id": "group_col", "msg": "%s está no SELECT mas não no GROUP BY: o SQLite escolhe uma linha qualquer do grupo." % gcol, "concept": "group_by"})
	# LIMIT sem ORDER BY
	var toks: Array = Mutate.tokens(sql)
	var has_limit: bool = false
	var has_order: bool = false
	for t in toks:
		if int(t["d"]) == 0 and t["u"] == "LIMIT":
			has_limit = true
		if int(t["d"]) == 0 and t["u"] == "ORDER":
			has_order = true
	if has_limit and not has_order:
		out.append({"id": "limit_no_order", "msg": "LIMIT sem ORDER BY pega linhas ao acaso. Ordene antes de cortar.", "concept": "limit"})
	# divisão inteira
	if up.find("/") >= 0 and not _re("CAST\\s*\\(|\\d+\\.\\d+|\\bREAL\\b").search(up):
		if want.is_empty() or (wrong and _has_fraction(want) and not _has_fraction(got)):
			out.append({"id": "int_div", "msg": "Inteiro / inteiro = inteiro (3 / 4 dá 0). Use CAST(x AS REAL) ou 100.0 * x / y.", "concept": "cast"})
	# texto que não existe do jeito que ele escreveu (maiúscula, acento, espaço)
	if box != null and (empty or wrong):
		var lit: Dictionary = _literal_case(code, up, box)
		if not lit.is_empty():
			out.append(lit)
	if box != null and (empty or wrong) and out.size() < 2:
		var lk: Dictionary = _like_case(code, box)
		if not lk.is_empty():
			out.append(lk)
	return out.slice(0, 2)


static func _rows_of(box: SqlBox, name: String) -> int:
	if box == null:
		return 0
	for t in box.tables:
		if str(t["name"]).to_upper() == name.to_upper():
			return int(t["rows"])
	return 0


static func _has_fraction(r: Dictionary) -> bool:
	if not r.get("ok", false):
		return false
	for row in (r["rows"] as Array).slice(0, 50):
		for v in row:
			if v is float and abs(float(v) - round(float(v))) > 0.0001:
				return true
	return false


## Tabelas do FROM/JOIN do SQL.
static func tables_in(code_up: String, box: SqlBox) -> Array:
	var out: Array = []
	for m in _re("\\b(FROM|JOIN)\\s+(\\w+)").search_all(code_up):
		var n: String = m.get_string(2)
		for t in box.tables:
			if str(t["name"]).to_upper() == n and not out.has(t):
				out.append(t)
	return out


static func _literal_case(code: String, up: String, box: SqlBox) -> Dictionary:
	var lits: Array = []
	for m in _re("(=|<>|IN\\s*\\(|,)\\s*'((?:[^']|'')*)'").search_all(code):
		var v: String = m.get_string(2).replace("''", "'")
		if v != "" and not v.contains("%") and not _re("^\\d{4}-\\d{2}").search(v):
			lits.append(v)
	if lits.is_empty():
		return {}
	var tabs: Array = tables_in(up, box)
	for lit in lits:
		var exact: bool = false
		var near: String = ""
		for t in tabs:
			for c in t["cols"]:
				var ty: String = str(c["type"]).to_upper()
				if ty.find("INT") >= 0 or ty.find("REAL") >= 0 or ty.find("NUM") >= 0:
					continue
				var vals: Array = box.select("SELECT DISTINCT \"%s\" AS v FROM \"%s\" LIMIT 400" % [c["name"], t["name"]])
				for row in vals:
					var s: String = str(row["v"])
					if s == lit:
						exact = true
						break
					if near == "" and SqlBox.fold(s.strip_edges()) == SqlBox.fold(lit.strip_edges()):
						near = s
				if exact:
					break
			if exact:
				break
		if not exact and near != "":
			return {"id": "case_lit", "msg": "Você procurou '%s'; no banco está '%s'. Texto tem que ser igualzinho." % [lit, near], "concept": "where"}
	return {}


static func _like_case(code: String, box: SqlBox) -> Dictionary:
	var m: RegExMatch = _re("(?i)(\\w+)\\s+LIKE\\s+'([^']*)'").search(code)
	if m == null:
		return {}
	var col: String = m.get_string(1).get_slice(".", m.get_string(1).get_slice_count(".") - 1)
	var pat: String = m.get_string(2).replace("%", "").replace("_", "")
	if pat == "":
		return {}
	for t in box.tables:
		for c in t["cols"]:
			if str(c["name"]).to_lower() != col.to_lower():
				continue
			var vals: Array = box.select("SELECT DISTINCT \"%s\" AS v FROM \"%s\" LIMIT 400" % [c["name"], t["name"]])
			for row in vals:
				var s: String = str(row["v"])
				if s.to_lower().find(pat.to_lower()) < 0 and SqlBox.fold(s).find(SqlBox.fold(pat)) >= 0:
					var a: int = SqlBox.fold(s).find(SqlBox.fold(pat))
					return {"id": "like_accent", "msg": "No banco está escrito '%s' (com acento). O LIKE não ignora acento: procure '%%%s%%'." % [s, s.substr(a, pat.length())], "concept": "like"}
	return {}


## Coluna simples no SELECT que não está no GROUP BY (e nem é o id do grupo). "" se tudo certo.
static func _loose_group_col(sql: String) -> String:
	var toks: Array = Mutate.tokens(sql)
	var sel: int = -1
	var frm: int = -1
	var grp: int = -1
	for i in toks.size():
		var t: Dictionary = toks[i]
		if int(t["d"]) != 0 or t["k"] != "w":
			continue
		if t["u"] == "SELECT":
			sel = i
			frm = -1
			grp = -1
		elif t["u"] == "FROM" and sel >= 0 and frm < 0:
			frm = i
		elif t["u"] == "GROUP" and frm >= 0:
			grp = i
	if sel < 0 or frm < 0 or grp < 0:
		return ""
	var ge: int = Mutate.clause_end(toks, grp, ["HAVING", "ORDER", "LIMIT", "UNION", "WINDOW"])
	var gnames: Array = []
	var gtables: Array = []
	for it in Mutate.split_commas(toks, Mutate._nx(toks, Mutate._nx(toks, grp)), ge):
		var tx: String = Mutate._text(toks, int(it[0]), int(it[1])).to_lower()
		gnames.append(tx.get_slice(".", tx.get_slice_count(".") - 1))
		gnames.append(tx)
		if tx.ends_with(".id") or tx.ends_with("_id"):
			gtables.append(tx.get_slice(".", 0))
	if gnames.has("id"):
		return ""
	for it in Mutate.split_commas(toks, Mutate._nx(toks, sel), frm):
		var tx: String = Mutate._text(toks, int(it[0]), int(it[1]))
		var m: RegExMatch = _re("^(?i)(?:DISTINCT\\s+)?((\\w+)\\.)?(\\w+)(\\s+(AS\\s+)?(\\w+))?$").search(tx)
		if m == null:
			continue
		var col: String = m.get_string(3).to_lower()
		var tab: String = m.get_string(2).to_lower()
		var al: String = m.get_string(6).to_lower()
		if col.is_valid_int() or gnames.has(col) or (al != "" and gnames.has(al)) or gnames.has((tab + "." + col)):
			continue
		if tab != "" and gtables.has(tab):
			continue
		return m.get_string(0).get_slice(" ", 0)
	return ""
