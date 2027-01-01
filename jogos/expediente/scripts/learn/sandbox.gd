class_name Sandbox
extends RefCounted
## Cópia do banco da empresa onde pode tudo (UPDATE, DELETE, INSERT, CREATE TABLE, CREATE INDEX).
## Nunca é o banco do dia: serve para os pedidos de escrita, índice e modelagem, e para conferir.

var box: SqlBox
var company: String = ""


static func make(company_id: String, patch: String = "") -> Sandbox:
	var s: Sandbox = Sandbox.new()
	s.company = company_id
	s.box = SqlBox.new()
	s.box.today = str(G.comp().get("today", "2026-12-30")) if G.company == company_id else "2026-12-30"
	var f: FileAccess = FileAccess.open("res://data/%s.sql" % company_id, FileAccess.READ)
	if f == null or not s.box.open_script(f.get_as_text()):
		return null
	if patch != "":
		s.box.db.call("query", patch)
	s.box.reload_schema()
	return s


func close() -> void:
	if box != null:
		box.close()
		box = null


## Consulta interna (sem travas).
func select(sql: String) -> Array:
	return box.select(sql)


## Quebra um texto em comandos, respeitando textos entre aspas e comentários.
static func split(sql_text: String) -> Array:
	var out: Array = []
	var cur: String = ""
	var i: int = 0
	var n: int = sql_text.length()
	while i < n:
		var ch: String = sql_text[i]
		var nx: String = sql_text[i + 1] if i + 1 < n else ""
		if ch == "-" and nx == "-":
			while i < n and sql_text[i] != "\n":
				i += 1
			continue
		if ch == "/" and nx == "*":
			i += 2
			while i < n and not (sql_text[i] == "*" and i + 1 < n and sql_text[i + 1] == "/"):
				i += 1
			i += 2
			continue
		if ch == "'" or ch == "\"":
			var j: int = i + 1
			while j < n:
				if sql_text[j] == ch:
					if j + 1 < n and sql_text[j + 1] == ch:
						j += 2
						continue
					break
				j += 1
			cur += sql_text.substr(i, min(j + 1, n) - i)
			i = j + 1
			continue
		if ch == ";":
			if cur.strip_edges() != "":
				out.append(cur.strip_edges())
			cur = ""
			i += 1
			continue
		cur += ch
		i += 1
	if cur.strip_edges() != "":
		out.append(cur.strip_edges())
	return out


static func verb(stmt: String) -> String:
	var w: PackedStringArray = stmt.strip_edges().split(" ", false, 2)
	if w.is_empty():
		return ""
	var v: String = w[0].to_upper().replace("\n", "")
	if v == "CREATE" and w.size() > 1:
		var rest: String = stmt.strip_edges().substr(6).strip_edges().to_upper()
		if rest.begins_with("UNIQUE INDEX") or rest.begins_with("INDEX"):
			return "CREATE INDEX"
		if rest.begins_with("TABLE"):
			return "CREATE TABLE"
		return "CREATE"
	if v == "END":
		return "COMMIT"
	return v


## Roda um comando e devolve {ok, verb, err, changed, cols, rows}.
func run_one(stmt: String) -> Dictionary:
	var v: String = verb(stmt)
	if v in ["SELECT", "WITH"]:
		var r: Dictionary = box.run(stmt)
		r["verb"] = v
		return r
	if RegEx.create_from_string("(?i)\\b(attach|detach|pragma|vacuum)\\b").search(stmt):
		return {"ok": false, "verb": v, "err": "Esse comando não vale aqui.", "cols": [], "rows": []}
	var ok: bool = box.db.call("query", stmt)
	if not ok:
		return {"ok": false, "verb": v, "err": SqlBox.translate_error(str(box.db.get("error_message"))), "cols": [], "rows": []}
	var n: int = 0
	if v in ["UPDATE", "DELETE", "INSERT", "REPLACE"]:
		box.db.call("query", "SELECT changes() AS n")
		n = int((box.db.get("query_result") as Array)[0]["n"])
	box.reload_schema()
	return {"ok": true, "verb": v, "err": "", "changed": n, "cols": [], "rows": []}


## Roda vários comandos em ordem; para no primeiro erro. Devolve {ok, steps:[...], err}
func run_script(sql_text: String) -> Dictionary:
	var steps: Array = []
	for st in split(sql_text):
		var r: Dictionary = run_one(st)
		r["sql"] = st
		steps.append(r)
		if not r.get("ok", false):
			return {"ok": false, "steps": steps, "err": str(r.get("err", ""))}
	return {"ok": true, "steps": steps, "err": ""}


## Está dentro de uma transação aberta (BEGIN sem COMMIT/ROLLBACK)?
func in_tx() -> bool:
	# BEGIN dentro de transação dá erro: é o teste mais confiável
	var began: bool = box.db.call("query", "BEGIN")
	if began:
		box.db.call("query", "ROLLBACK")
		return false
	return true


## Conteúdo da tabela, ordenado, para comparar estados.
func snapshot(table: String) -> Array:
	var rows: Array = select("SELECT * FROM \"%s\"" % table)
	var out: Array = []
	for r in rows:
		var parts: Array = []
		for k in (r as Dictionary).keys():
			parts.append(str(k) + "=" + SqlBox._cell((r as Dictionary)[k], 2))
		out.append("|".join(parts))
	out.sort()
	return out


# ---------------------------------------------------------------- plano de execução

## EXPLAIN QUERY PLAN de uma consulta em qualquer SqlBox. Devolve [{id, parent, detail}]
static func plan_of(b: SqlBox, sql_text: String) -> Array:
	var s: String = SqlBox.clean(str(SqlBox.scan(sql_text)["code"]))
	if s == "":
		return []
	s = RegEx.create_from_string("(?i)'now'").sub(s, "'" + b.today + "'", true)
	if not b.db.call("query", "EXPLAIN QUERY PLAN " + s):
		return []
	var out: Array = []
	for r in (b.db.get("query_result") as Array):
		out.append({"id": int(r.get("id", 0)), "parent": int(r.get("parent", 0)), "detail": str(r.get("detail", ""))})
	return out


## Traduz uma linha do plano para português. Devolve {kind: scan|search|temp|sub|other, text, table}
static func explain_step(detail: String) -> Dictionary:
	var d: String = detail
	var up: String = d.to_upper()
	var rx_t: RegEx = RegEx.create_from_string("(?i)(?:SCAN|SEARCH)\\s+(?:TABLE\\s+)?(\\w+)")
	var m: RegExMatch = rx_t.search(d)
	var tname: String = m.get_string(1) if m else ""
	if up.begins_with("SCAN"):
		if up.find("COVERING INDEX") >= 0 or up.find("USING INDEX") >= 0:
			return {"kind": "search", "table": tname, "text": "Leu %s pela ordem do índice (não precisou ordenar depois)." % tname}
		return {"kind": "scan", "table": tname, "text": "Varreu a tabela %s inteira, linha por linha." % tname}
	if up.begins_with("SEARCH"):
		var rx_i: RegEx = RegEx.create_from_string("(?i)USING (?:COVERING )?(?:INDEX (\\w+)|INTEGER PRIMARY KEY)")
		var mi: RegExMatch = rx_i.search(d)
		var how: String = "pela chave primária" if up.find("PRIMARY KEY") >= 0 else ("pelo índice " + (mi.get_string(1) if mi else ""))
		return {"kind": "search", "table": tname, "text": "Foi direto nas linhas certas de %s %s." % [tname, how]}
	if up.find("USE TEMP B-TREE FOR ORDER BY") >= 0:
		return {"kind": "temp", "table": "", "text": "Ordenou o resultado numa área temporária (ORDER BY)."}
	if up.find("USE TEMP B-TREE FOR GROUP BY") >= 0:
		return {"kind": "temp", "table": "", "text": "Juntou os grupos numa área temporária (GROUP BY)."}
	if up.find("USE TEMP B-TREE FOR DISTINCT") >= 0:
		return {"kind": "temp", "table": "", "text": "Tirou as repetições numa área temporária (DISTINCT)."}
	if up.find("AUTOMATIC") >= 0 and up.find("INDEX") >= 0:
		return {"kind": "temp", "table": tname, "text": "Criou um índice provisório só para esta consulta (sinal de que faltava um índice de verdade)."}
	if up.begins_with("CORRELATED") or up.find("SUBQUERY") >= 0:
		return {"kind": "sub", "table": "", "text": "Rodou uma subconsulta" + (" para cada linha (correlacionada: cara!)." if up.begins_with("CORRELATED") else ".")}
	if up.begins_with("CO-ROUTINE") or up.begins_with("MATERIALIZE"):
		return {"kind": "sub", "table": "", "text": "Montou um resultado intermediário (CTE ou subconsulta no FROM)."}
	if up.begins_with("COMPOUND") or up.find("UNION") >= 0:
		return {"kind": "sub", "table": "", "text": "Juntou resultados (UNION)."}
	return {"kind": "other", "table": tname, "text": d}


## Custo de mentira mas coerente: tabelas varridas pesam o número de linhas; buscas por índice quase nada.
## Escala "produção" = 2000× o banco do jogo. Devolve segundos.
static func est_seconds(b: SqlBox, plan: Array) -> float:
	var rows_of: Dictionary = {}
	for t in b.tables:
		rows_of[str(t["name"]).to_lower()] = int(t.get("rows", 0))
	var cost: float = 0.0
	var scans: Array = []
	for st in plan:
		var e: Dictionary = explain_step(str(st["detail"]))
		var n: float = float(rows_of.get(str(e.get("table", "")).to_lower(), 50))
		match str(e["kind"]):
			"scan":
				scans.append(n)
			"search":
				cost += log(n + 2.0) * 2.0
			"temp":
				cost += 30.0
	# varreduras em laço (JOIN sem índice) multiplicam
	if scans.size() >= 2:
		var prod: float = 1.0
		for s in scans:
			prod *= maxf(1.0, s)
		cost += minf(prod, 1e9) * 0.0008
	for s in scans:
		cost += s
	return maxf(0.004, cost * 2000.0 / 1.0e6)


static func fmt_secs(s: float) -> String:
	if s < 1.0:
		return "%d ms" % int(round(s * 1000.0))
	if s < 60.0:
		return ("%.1f s" % s).replace(".", ",")
	return "%d min %02d s" % [int(s / 60.0), int(s) % 60]


# ---------------------------------------------------------------- esquema

## Colunas de uma tabela: [{name, type, pk, notnull}]
static func cols_of(b: SqlBox, table: String) -> Array:
	var out: Array = []
	for r in b.select("PRAGMA table_info(\"%s\")" % table):
		out.append({"name": str(r["name"]), "type": str(r["type"]).to_upper(), "pk": int(r["pk"]), "notnull": int(r["notnull"])})
	return out


## Nome da chave primária inteira (ou "").
static func int_pk(b: SqlBox, table: String) -> String:
	var pks: Array = cols_of(b, table).filter(func(c: Dictionary) -> bool: return int(c["pk"]) > 0)
	if pks.size() == 1 and str(pks[0]["type"]).begins_with("INT"):
		return str(pks[0]["name"])
	return ""


static func row_count(b: SqlBox, table: String) -> int:
	var r: Array = b.select("SELECT COUNT(*) AS n FROM \"%s\"" % table)
	return int(r[0]["n"]) if not r.is_empty() else 0


static func q(v: Variant) -> String:
	if v == null:
		return "NULL"
	if v is int or v is float:
		return str(v)
	return "'" + str(v).replace("'", "''") + "'"
