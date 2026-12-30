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
	return true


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


static func clean(sql: String) -> String:
	var s: String = sql.strip_edges()
	while s.ends_with(";"):
		s = s.substr(0, s.length() - 1).strip_edges()
	return s


static func _has_inner_semicolon(s: String) -> bool:
	var q: bool = false
	for i in s.length():
		var ch: String = s[i]
		if ch == "'":
			q = not q
		elif ch == ";" and not q:
			return true
	return false


static func _strip_comments(s: String) -> String:
	var out: PackedStringArray = []
	for line in s.split("\n"):
		var l: String = line
		var p: int = l.find("--")
		if p >= 0:
			l = l.substr(0, p)
		out.append(l)
	return "\n".join(out)


## Roda uma consulta. Devolve {ok, cols, rows, err, ms, kind}
func run(sql: String) -> Dictionary:
	var s: String = clean(_strip_comments(sql))
	if s == "":
		return {"ok": false, "err": "Escreva uma consulta primeiro.", "cols": [], "rows": []}
	if _has_inner_semicolon(s):
		return {"ok": false, "err": "Rode um comando por vez (tem mais de um ; no texto).", "cols": [], "rows": []}
	var low: String = s.to_lower()
	var is_query: bool = low.begins_with("select") or low.begins_with("with")
	if not is_query:
		return {"ok": false, "err": "Aqui no trabalho você só consulta (SELECT). Nada de mexer no banco de produção!", "cols": [], "rows": []}
	var t0: int = Time.get_ticks_usec()
	var ok: bool = db.call("query", "SELECT * FROM (\n" + s + "\n)")
	var ms: float = (Time.get_ticks_usec() - t0) / 1000.0
	if not ok:
		return {"ok": false, "err": translate_error(str(db.get("error_message"))), "cols": [], "rows": [], "ms": ms}
	var res: Array = db.get("query_result")
	var cols: Array = []
	var rows: Array = []
	if res.size() > 0:
		cols = (res[0] as Dictionary).keys()
		for r in res:
			rows.append((r as Dictionary).values())
	else:
		cols = _guess_cols(s)
	return {"ok": true, "cols": cols, "rows": rows, "err": "", "ms": ms}


func _guess_cols(s: String) -> Array:
	# Sem linhas não há nomes de coluna: tenta pegar pela estrutura com LIMIT 0 numa view temporária
	var ok: bool = db.call("query", "CREATE TEMP VIEW IF NOT EXISTS _v AS SELECT * FROM (\n" + s + "\n)")
	var cols: Array = []
	if ok:
		db.call("query", "PRAGMA table_info(_v)")
		for c in db.get("query_result"):
			cols.append(str(c["name"]))
		db.call("query", "DROP VIEW IF EXISTS _v")
	return cols


static func translate_error(e: String) -> String:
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
		return "∅"
	if v is float or v is int:
		var f: float = float(v)
		var p: float = pow(10.0, decimals)
		var r: float = round(f * p) / p
		if r == 0.0:
			r = 0.0
		return str(r)
	return str(v).strip_edges()


static func _norm(rows: Array, ordered: bool, decimals: int) -> Array:
	var out: Array = []
	for r in rows:
		var parts: PackedStringArray = []
		for v in r:
			parts.append(_cell(v, decimals))
		out.append("|".join(parts))
	if not ordered:
		out.sort()
	return out


## Compara o resultado do jogador com a solução. Devolve {ok, why, tip}
static func compare(got: Dictionary, want: Dictionary, ordered: bool, tol: float = 0.0) -> Dictionary:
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
		# colunas certas em outra ordem?
		if _same_cols_other_order(gr, wr, dec):
			return {"ok": false, "why": "ordem_col", "tip": "Os dados estão certos, mas as colunas estão em outra ordem. Siga a ordem que pedi."}
		return {"ok": false, "why": "valores", "tip": "Quantidade certa, mas alguns valores não batem. Confere as contas, os filtros e o arredondamento."}
	if ordered and _norm(gr, true, dec) != _norm(wr, true, dec):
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
