class_name SqlBox
extends RefCounted
## Banco SQLite de verdade (godot-sqlite) com o banco de uma empresa em memória.

var db: Object = null
var tables: Array = []  # [{name, cols:[{name,type}], rows:int}]


func open(company_id: String) -> bool:
	db = ClassDB.instantiate("SQLite")
	if db == null:
		push_error("SQLite não carregou")
		return false
	db.set("path", ":memory:")
	db.set("verbosity_level", 0)
	if not db.call("open_db"):
		return false
	var f: FileAccess = FileAccess.open("res://data/%s.sql" % company_id, FileAccess.READ)
	if f == null:
		return false
	var script: String = f.get_as_text()
	db.call("query", script)
	_load_schema()
	db.call("query", "PRAGMA query_only = ON")
	return true


## Roda SQL que MUDA o banco (patch de evento/história, dados do mundo). Só para o jogo, nunca para o jogador.
## Devolve true se rodou. Volta o banco para "só leitura" no fim.
func exec_write(sql: String) -> bool:
	if db == null:
		return false
	db.call("query", "PRAGMA query_only = OFF")
	var ok: bool = db.call("query", sql)
	if not ok:
		push_warning("exec_write: " + str(db.get("error_message")) + "  SQL: " + sql.substr(0, 200))
	db.call("query", "PRAGMA query_only = ON")
	return ok


## Roda um script com vários comandos (separados por ;) que mudam o banco.
func exec_script(sql: String) -> bool:
	var ok: bool = exec_write(sql)
	_load_schema()
	return ok


## Consulta interna do jogo (sem as travas do jogador). Devolve as linhas como Array de Dictionary.
func select(sql: String) -> Array:
	if db == null:
		return []
	if not db.call("query", sql):
		return []
	return (db.get("query_result") as Array).duplicate(true)


func reload_schema() -> void:
	_load_schema()


func close() -> void:
	if db != null:
		db.call("close_db")
		db = null


func _load_schema() -> void:
	tables.clear()
	db.call("query", "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY rowid")
	var names: Array = db.get("query_result").duplicate()
	for row in names:
		var t: String = str(row["name"])
		db.call("query", "PRAGMA table_info(%s)" % t)
		var cols: Array = []
		for c in db.get("query_result"):
			cols.append({"name": str(c["name"]), "type": str(c["type"])})
		db.call("query", "SELECT COUNT(*) AS n FROM %s" % t)
		var n: int = int(db.get("query_result")[0]["n"])
		tables.append({"name": t, "cols": cols, "rows": n})
		_remember_name(t)  # [leva A] nomes para sugerir no erro ("preço? não seria preco?")
		for c in cols:
			_remember_name(str(c["name"]))
	# [leva C] tabelas do prédio (banco "mundo" anexado pelo WorldSim): entram como "mundo.x"
	db.call("query", "SELECT name FROM pragma_database_list WHERE name = 'mundo'")
	if (db.get("query_result") as Array).size() > 0:
		db.call("query", "SELECT name FROM mundo.sqlite_master WHERE type = 'table' ORDER BY rowid")
		for row in (db.get("query_result") as Array).duplicate():
			var wt: String = str(row["name"])
			db.call("query", "PRAGMA mundo.table_info(%s)" % wt)
			var wcols: Array = []
			for c in db.get("query_result"):
				wcols.append({"name": str(c["name"]), "type": str(c["type"])})
			db.call("query", "SELECT COUNT(*) AS n FROM mundo.%s" % wt)
			tables.append({"name": "mundo." + wt, "cols": wcols, "rows": int(db.get("query_result")[0]["n"]), "world": true})


static func clean(sql: String) -> String:
	var s: String = sql.strip_edges()
	while s.ends_with(";"):
		s = s.substr(0, s.length() - 1).strip_edges()
	return s


## Lê o SQL pulando textos ('...'), nomes entre aspas ("...", `...`, [...]) e comentários.
## Devolve {code: SQL sem comentários, semis: quantos ; fora de texto, depth_ok}
static func scan(sql: String) -> Dictionary:
	var out: String = ""
	var semis: int = 0
	var i: int = 0
	var n: int = sql.length()
	var depth: int = 0
	while i < n:
		var ch: String = sql[i]
		var nx: String = sql[i + 1] if i + 1 < n else ""
		if ch == "-" and nx == "-":
			while i < n and sql[i] != "\n":
				i += 1
			out += " "
			continue
		if ch == "/" and nx == "*":
			i += 2
			while i < n and not (sql[i] == "*" and i + 1 < n and sql[i + 1] == "/"):
				i += 1
			i += 2
			out += " "
			continue
		if ch == "'" or ch == "\"" or ch == "`" or ch == "[":
			var close: String = "]" if ch == "[" else ch
			var j: int = i + 1
			while j < n:
				if sql[j] == close:
					if close != "]" and j + 1 < n and sql[j + 1] == close:
						j += 2
						continue
					break
				j += 1
			out += sql.substr(i, min(j + 1, n) - i)
			i = j + 1
			continue
		if ch == ";":
			semis += 1
		elif ch == "(":
			depth += 1
		elif ch == ")":
			depth -= 1
		out += ch
		i += 1
	return {"code": out, "semis": semis, "depth": depth}


## Põe LIMIT dentro de toda CTE recursiva (consulta sem fim não trava o jogo).
static func _cap_recursive(s: String) -> String:
	var low: String = s.to_lower()
	if low.find("recursive") < 0:
		return s
	var out: String = s
	var pos: int = 0
	while true:
		var low2: String = out.to_lower()
		var a: int = low2.find(" as", pos)
		if a < 0:
			break
		var k: int = a + 3
		while k < out.length() and out[k] in [" ", "\n", "\t"]:
			k += 1
		if k >= out.length() or out[k] != "(":
			pos = a + 3
			continue
		var d: int = 0
		var e: int = k
		while e < out.length():
			if out[e] == "(":
				d += 1
			elif out[e] == ")":
				d -= 1
				if d == 0:
					break
			e += 1
		var body: String = out.substr(k + 1, e - k - 1)
		if body.to_lower().find("union") >= 0 and body.to_lower().find("limit") < 0:
			out = out.substr(0, e) + " LIMIT 20000" + out.substr(e)
			e += 12
		pos = e
	return out


var today: String = "2026-12-30"


## Roda uma consulta. Devolve {ok, cols, rows, err, ms, more}
func run(sql: String, cap: int = 5000) -> Dictionary:
	var sc: Dictionary = scan(sql)
	var s: String = clean(str(sc["code"]))
	if s == "":
		return {"ok": false, "err": "Escreva uma consulta primeiro.", "cols": [], "rows": []}
	if int(scan(s)["semis"]) > 0:
		return {"ok": false, "err": "Rode um comando por vez (tem mais de um ; no texto).", "cols": [], "rows": []}
	if int(sc["depth"]) > 0:
		return {"ok": false, "err": "Faltou fechar um parêntese.", "cols": [], "rows": []}
	if int(sc["depth"]) < 0:
		return {"ok": false, "err": "Tem um ) a mais.", "cols": [], "rows": []}
	var low: String = s.to_lower()
	var is_query: bool = low.begins_with("select") or low.begins_with("with")
	var code_low: String = Sandbox.no_strings(s).to_lower()
	if not is_query:
		var first: String = Sandbox.verb(s)
		if Sandbox.is_typo(first):
			return {"ok": false, "err": "Não reconheci \"%s\". Confira a escrita: a consulta começa com SELECT." % first.to_upper(), "cols": [], "rows": []}
		return {"ok": false, "err": "Aqui no trabalho você só consulta (SELECT). Nada de mexer no banco de produção!", "cols": [], "rows": []}
	if RegEx.create_from_string("\\battach\\b").search(code_low) != null:
		return {"ok": false, "err": "Aqui no trabalho você só consulta (SELECT). Nada de mexer no banco de produção!", "cols": [], "rows": []}
	# data do sistema do jogo: 'now' vira o "hoje" da empresa
	s = RegEx.create_from_string("(?i)'now'").sub(s, "'" + today + "'", true)
	s = _cap_recursive(s)
	var t0: int = Time.get_ticks_usec()
	_last_sql = s  # [leva A] o tradutor de erro olha o SQL
	var ok: bool = db.call("query", "SELECT * FROM (\n" + s + "\n) LIMIT %d" % (cap + 1))
	var ms: float = (Time.get_ticks_usec() - t0) / 1000.0
	if not ok:
		return {"ok": false, "err": translate_error(str(db.get("error_message"))), "cols": [], "rows": [], "ms": ms}
	var res: Array = db.get("query_result")
	var cols: Array = []
	var rows: Array = []
	var more: bool = res.size() > cap
	if res.size() > 0:
		cols = (res[0] as Dictionary).keys()
		for r in res.slice(0, cap):
			rows.append((r as Dictionary).values())
	else:
		cols = _guess_cols(s)
	return {"ok": true, "cols": cols, "rows": rows, "err": "", "ms": ms, "more": more}


func _guess_cols(s: String) -> Array:
	# Sem linhas não há nomes de coluna: tenta pegar pela estrutura com LIMIT 0 numa view temporária
	db.call("query", "PRAGMA query_only = OFF")
	var ok: bool = db.call("query", "CREATE TEMP VIEW IF NOT EXISTS _v AS SELECT * FROM (\n" + s + "\n)")
	var cols: Array = []
	if ok:
		db.call("query", "PRAGMA table_info(_v)")
		for c in db.get("query_result"):
			cols.append(str(c["name"]))
		db.call("query", "DROP VIEW IF EXISTS _v")
	db.call("query", "PRAGMA query_only = ON")
	return cols


static func translate_error(e: String) -> String:
	var smart: String = _smart_error(e)  # [leva A]
	if smart != "":
		return smart
	var m: RegExMatch
	var re: RegEx = RegEx.new()
	re.compile("no such column: (.+)")
	m = re.search(e)
	if m:
		return "A coluna %s não existe. Confira o nome no painel Banco (e se a tabela certa está no FROM/JOIN)." % m.get_string(1)
	re.compile("no such table: (.+)")
	m = re.search(e)
	if m:
		return "A tabela %s não existe neste banco." % m.get_string(1)
	re.compile("near \"(.+)\": syntax error")
	m = re.search(e)
	if m:
		return "Erro de escrita perto de \"%s\". Veja vírgulas, aspas e a ordem SELECT, FROM, WHERE, GROUP BY, HAVING, ORDER BY." % m.get_string(1)
	re.compile("ambiguous column name: (.+)")
	m = re.search(e)
	if m:
		return "A coluna %s existe em mais de uma tabela. Diga de qual: apelido.%s" % [m.get_string(1), m.get_string(1)]
	if e.find("misuse of aggregate") >= 0:
		return "Função de grupo (COUNT, SUM, AVG...) no lugar errado. Filtro de grupo vai no HAVING, não no WHERE."
	if e.find("incomplete input") >= 0:
		return "O comando terminou no meio. Faltou fechar parêntese ou aspas?"
	if e.find("unrecognized token") >= 0:
		return "Tem um símbolo que o SQL não conhece. Aspas abertas sem fechar?"
	if e.find("no such function") >= 0:
		return "Essa função não existe no SQLite: " + e.get_slice(":", 1).strip_edges()
	if e.find("must appear in the GROUP BY") >= 0 or e.find("GROUP BY") >= 0:
		return "Problema no GROUP BY: " + e
	return "Erro do banco: " + e


# ---------------------------------------------------------------- conferência

static func _cell(v: Variant, decimals: int) -> String:
	if v == null:
		return _cell(0.0, decimals)  # NULL e 0 contam igual (SUM sem linhas, CASE sem ELSE)
	if v is float or v is int:
		var f: float = float(v)
		var p: float = pow(10.0, decimals)
		var r: float = round(f * p) / p
		if r == 0.0:
			r = 0.0
		return str(r)
	var t: String = str(v).strip_edges()
	if t.is_valid_float():
		return _cell(t.to_float(), decimals)
	return fold(t)


## minúsculas e sem acento ("Grátis" = "gratis")
static func fold(t: String) -> String:
	var a: String = "áàâãäéèêëíìîïóòôõöúùûüçñ"
	var b: String = "aaaaaeeeeiiiiooooouuuucn"
	var low: String = t.to_lower()
	var out: String = ""
	for ch in low:
		var k: int = a.find(ch)
		out += b[k] if k >= 0 else ch
	return out


static func _norm(rows: Array, ordered: bool, decimals: int, keys: Variant = null) -> Array:
	var out: Array = []
	for r in rows:
		var parts: PackedStringArray = []
		if keys is Array and ordered:
			for k in keys:
				if int(k) < (r as Array).size():
					parts.append(_cell(r[int(k)], decimals))
		else:
			for v in r:
				parts.append(_cell(v, decimals))
		out.append("|".join(parts))
	if not ordered:
		out.sort()
	return out


static func _row_str(r: Array) -> String:
	var p: PackedStringArray = []
	for v in r:
		p.append("∅" if v == null else str(v))
	return " | ".join(p)


## Compara o resultado do jogador com a solução. Devolve {ok, why, tip, extra}
static func compare(got: Dictionary, want: Dictionary, ordered: bool, tol: float = 0.0, keys: Variant = null) -> Dictionary:
	if not got.get("ok", false):
		return {"ok": false, "why": "erro", "tip": str(got.get("err", ""))}
	var dec: int = 1 if tol > 0.0 else 2
	var gc: int = (got["cols"] as Array).size()
	var wc: int = (want["cols"] as Array).size()
	var gr: Array = got["rows"]
	var wr: Array = want["rows"]
	if gc != wc:
		return {"ok": false, "why": "colunas", "tip": "Pedi %d coluna%s e veio %d." % [wc, "" if wc == 1 else "s", gc]}
	if gr.size() != wr.size():
		var dir: String = "a mais" if gr.size() > wr.size() else "faltando"
		return {"ok": false, "why": "linhas", "tip": "Veio %d linha%s, mas eu esperava %d. Tem linha %s: confere os filtros." % [gr.size(), "" if gr.size() == 1 else "s", wr.size(), dir]}
	var a: Array = _norm(gr, false, dec)
	var b: Array = _norm(wr, false, dec)
	if a != b:
		if _same_cols_other_order(gr, wr, dec):
			return {"ok": false, "why": "ordem_col", "tip": "Os dados estão certos, mas as colunas estão em outra ordem. Siga a ordem que pedi."}
		# uma linha sua que não era esperada
		var extra: String = ""
		var wset: Dictionary = {}
		for x in b:
			wset[x] = true
		for i in gr.size():
			var key: String = _norm([gr[i]], false, dec)[0]
			if not wset.has(key):
				extra = _row_str(gr[i])
				break
		return {"ok": false, "why": "valores", "tip": "Quantidade certa, mas alguns valores não batem. Confere as contas, os filtros e o arredondamento.", "extra": extra}
	if ordered and _norm(gr, true, dec, keys) != _norm(wr, true, dec, keys):
		return {"ok": false, "why": "ordem", "tip": "Os dados estão certos, só a ordem das linhas não. Releia como pedi para ordenar."}
	return {"ok": true, "why": "", "tip": ""}


static func _same_cols_other_order(gr: Array, wr: Array, dec: int) -> bool:
	if gr.is_empty():
		return false
	var cg: Array = []
	var cw: Array = []
	var n: int = (gr[0] as Array).size()
	for i in n:
		var x: Array = []
		var y: Array = []
		for r in gr:
			x.append(_cell(r[i], dec))
		for r in wr:
			y.append(_cell(r[i], dec))
		x.sort()
		y.sort()
		cg.append("|".join(PackedStringArray(x)))
		cw.append("|".join(PackedStringArray(y)))
	cg.sort()
	cw.sort()
	return cg == cw


# ================================================================ [leva A] erro traduzido, conferência por coluna, laboratório

static var _names: Dictionary = {}
static var _last_sql: String = ""
const _KW_FIX: Array = ["SELECT", "FROM", "WHERE", "GROUP", "ORDER", "HAVING", "LIMIT", "JOIN", "LEFT", "INNER", "DISTINCT",
	"COUNT", "BETWEEN", "LIKE", "NULL", "DESC", "CASE", "WHEN", "THEN", "ELSE", "END", "WITH", "UNION", "OVER", "PARTITION", "ROUND", "AVG", "SUM"]


static func _remember_name(n: String) -> void:
	_names[n] = true


static func edit_distance(a: String, b: String) -> int:
	# distância com troca de vizinhas valendo 1 (FORM -> FROM)
	var x: String = a.to_lower()
	var y: String = b.to_lower()
	var n: int = x.length()
	var m: int = y.length()
	var d: Array = []
	for i in n + 1:
		var row: Array = []
		row.resize(m + 1)
		row.fill(0)
		row[0] = i
		d.append(row)
	for j in m + 1:
		d[0][j] = j
	for i in range(1, n + 1):
		for j in range(1, m + 1):
			var c: int = 0 if x[i - 1] == y[j - 1] else 1
			var v: int = mini(mini(int(d[i - 1][j]) + 1, int(d[i][j - 1]) + 1), int(d[i - 1][j - 1]) + c)
			if i > 1 and j > 1 and x[i - 1] == y[j - 2] and x[i - 2] == y[j - 1]:
				v = mini(v, int(d[i - 2][j - 2]) + 1)
			d[i][j] = v
	return int(d[n][m])


## Nome conhecido mais parecido (tabela, coluna ou palavra do SQL). "" se nenhum perto.
static func closest(word: String, pool: Array) -> String:
	var best: String = ""
	var bd: int = 99
	var fw: String = fold(word)
	for p in pool:
		var ps: String = str(p)
		if ps.to_lower() == word.to_lower():
			continue
		var d: int = edit_distance(fw, fold(ps))
		if fold(ps) == fw:
			d = 0
		if d < bd:
			bd = d
			best = ps
	var lim: int = 1 if word.length() <= 4 else 2
	return best if bd <= lim else ""


static func _smart_error(e: String) -> String:
	var re: RegEx = RegEx.create_from_string("near \"([^\"]+)\": syntax error")
	var m: RegExMatch = re.search(e)
	if m:
		var w: String = m.get_string(1)
		var kw: String = closest(w, _KW_FIX)
		if kw != "" and w.to_upper() != kw:
			return "%s? Não seria %s? Confira a escrita das palavras do SQL." % [w, kw]
		var plain_sql: String = RegEx.create_from_string("'(?:[^']|'')*'").sub(str(scan(_last_sql)["code"]), "''", true)
		for wm in RegEx.create_from_string("[A-Za-z_]{4,}").search_all(plain_sql):
			var ww: String = wm.get_string()
			if _names.has(ww) or _KW_FIX.has(ww.to_upper()) or Concepts.KEYWORDS.has(ww.to_upper()):
				continue
			var k2: String = closest(ww, _KW_FIX)
			if k2 != "" and edit_distance(ww, k2) <= (1 if ww.length() < 6 else 2):
				return "%s? Não seria %s? Confira a escrita das palavras do SQL." % [ww, k2]
		var low: String = _last_sql.to_lower()
		if w.to_upper() == "FROM" and RegEx.create_from_string(",\\s*from\\b").search(low):
			return "Tem uma vírgula sobrando antes do FROM. A última coluna não leva vírgula."
		if w.to_upper() in ["WHERE", "GROUP", "ORDER", "LIMIT", "HAVING"] and _last_sql != "":
			var order: Array = ["where", "group", "having", "order", "limit"]
			var pos: Array = []
			for o in order:
				pos.append(low.find(o + " ") if low.find(o + " ") >= 0 else (low.find(o + "\n")))
			var last: int = -1
			for i in pos.size():
				if int(pos[i]) >= 0:
					if int(pos[i]) < last:
						return "A ordem das partes está trocada. É sempre: SELECT, FROM, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT."
					last = int(pos[i])
		if w == ")":
			return "Tem um parêntese a mais ou uma vírgula faltando perto do ). Confira os parênteses."
		if w.begins_with("'") or w.begins_with("\""):
			return "Erro perto de %s. Faltou uma vírgula ou um operador (=, >) antes desse texto?" % w
	re = RegEx.create_from_string("no such column: (.+)")
	m = re.search(e)
	if m:
		var col: String = m.get_string(1).strip_edges()
		var bare: String = col.get_slice(".", col.get_slice_count(".") - 1)
		var sug: String = closest(bare, _names.keys())
		if sug != "":
			return "A coluna %s não existe. Não seria %s?" % [col, sug]
		if _last_sql.find("\"") >= 0:
			return "A coluna %s não existe. Texto vai entre aspas simples: '%s'." % [col, bare]
	re = RegEx.create_from_string("no such table: (.+)")
	m = re.search(e)
	if m:
		var tb: String = m.get_string(1).strip_edges()
		var sug2: String = closest(tb, _names.keys())
		if sug2 != "":
			return "A tabela %s não existe. Não seria %s?" % [tb, sug2]
	re = RegEx.create_from_string("no such function: (.+)")
	m = re.search(e)
	if m:
		var fn: String = m.get_string(1).strip_edges()
		var sug3: String = closest(fn, _KW_FIX + ["MIN", "MAX", "COALESCE", "STRFTIME", "DATE", "JULIANDAY", "LOWER", "UPPER", "LENGTH", "SUBSTR", "CAST"])
		if sug3 != "":
			return "A função %s não existe. Não seria %s?" % [fn, sug3]
	if e.find("a GROUP BY clause is required before HAVING") >= 0:
		return "HAVING só funciona depois de um GROUP BY. Para filtrar linhas, use WHERE."
	return ""


## Formato do resultado de um SQL (para "esperado: N linhas, M colunas").
func shape(sql_text: String) -> Dictionary:
	var r: Dictionary = run(sql_text)
	if not r.get("ok", false):
		return {"ok": false, "rows": 0, "cols": 0, "names": []}
	return {"ok": true, "rows": (r["rows"] as Array).size(), "cols": (r["cols"] as Array).size(), "names": r["cols"]}


## Conferência por coluna e por linha. col_ok[i] = a coluna i bate; extra_rows = índices das linhas dele que não eram para vir.
static func compare_detail(got: Dictionary, want: Dictionary, tol: float = 0.0) -> Dictionary:
	var out: Dictionary = {"col_ok": [], "extra_rows": [], "missing": 0, "want_rows": 0, "want_cols": 0, "names": []}
	if not want.get("ok", false):
		return out
	var wr: Array = want["rows"]
	out["want_rows"] = wr.size()
	out["want_cols"] = (want["cols"] as Array).size()
	out["names"] = want["cols"]
	if not got.get("ok", false):
		return out
	var dec: int = 1 if tol > 0.0 else 2
	var gr: Array = got["rows"]
	var gc: int = (got["cols"] as Array).size()
	var wc: int = (want["cols"] as Array).size()
	var col_ok: Array = []
	for i in gc:
		if i >= wc:
			col_ok.append(false)
			continue
		var x: Array = []
		var y: Array = []
		for r in gr:
			x.append(_cell(r[i], dec))
		for r in wr:
			y.append(_cell(r[i], dec))
		if gr.size() != wr.size():
			var sx: Dictionary = {}
			var sy: Dictionary = {}
			for v in x:
				sx[v] = true
			for v in y:
				sy[v] = true
			col_ok.append(sx.keys().all(func(k: Variant) -> bool: return sy.has(k)) and sy.keys().all(func(k: Variant) -> bool: return sx.has(k)))
		else:
			x.sort()
			y.sort()
			col_ok.append(x == y)
	out["col_ok"] = col_ok
	if gc == wc:
		var pool: Dictionary = {}
		for r in wr:
			var k: String = _norm([r], false, dec)[0]
			pool[k] = int(pool.get(k, 0)) + 1
		var extra: Array = []
		for i in gr.size():
			var k2: String = _norm([gr[i]], false, dec)[0]
			if int(pool.get(k2, 0)) > 0:
				pool[k2] = int(pool[k2]) - 1
			else:
				extra.append(i)
		var miss: int = 0
		for k3 in pool:
			miss += int(pool[k3])
		out["extra_rows"] = extra
		out["missing"] = miss
	return out


## Laboratório: banco em memória onde pode tudo (CREATE, INSERT, UPDATE...).
func open_script(script_text: String) -> bool:
	db = ClassDB.instantiate("SQLite")
	if db == null:
		return false
	db.set("path", ":memory:")
	db.set("verbosity_level", 0)
	if not db.call("open_db"):
		return false
	db.call("query", script_text)
	_load_schema()
	return true


## Roda qualquer comando no laboratório. Devolve igual ao run() e mais "changed" (linhas mexidas).
func run_any(sql_text: String) -> Dictionary:
	var sc: Dictionary = scan(sql_text)
	var s: String = clean(str(sc["code"]))
	if s == "":
		return {"ok": false, "err": "Escreva um comando primeiro.", "cols": [], "rows": []}
	var low: String = s.to_lower()
	if low.begins_with("select") or low.begins_with("with"):
		return run(s)
	if RegEx.create_from_string("\\b(attach|detach|pragma|vacuum)\\b").search(low):
		return {"ok": false, "err": "Esse comando não vale no laboratório.", "cols": [], "rows": []}
	var ok: bool = db.call("query", s)
	if not ok:
		return {"ok": false, "err": translate_error(str(db.get("error_message"))), "cols": [], "rows": []}
	db.call("query", "SELECT changes() AS n")
	var n: int = int((db.get("query_result") as Array)[0]["n"])
	_load_schema()
	return {"ok": true, "cols": [], "rows": [], "err": "", "changed": n, "msg": "Feito. %d linha%s mexida%s." % [n, "" if n == 1 else "s", "" if n == 1 else "s"]}
