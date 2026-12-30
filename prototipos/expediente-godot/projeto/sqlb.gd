extends RefCounted

# Ponte com o sql.js da página (window.expSql) e com a IA (window.expAI).

static func web() -> bool:
	return OS.has_feature("web")

static func ready() -> bool:
	if not web():
		return false
	var r: Variant = JavaScriptBridge.eval("(window.expSql && window.expSql.ready) ? 1 : 0", true)
	return int(r) == 1

static func _call(expr: String) -> Dictionary:
	if not web():
		return _fake(expr)
	if not ready():
		return {"ok": false, "err": "O banco ainda está abrindo. Tente de novo.", "msg": "O banco ainda está abrindo.", "cols": [], "rows": []}
	var s: Variant = JavaScriptBridge.eval(expr, true)
	var parsed: Variant = JSON.parse_string(str(s))
	if parsed is Dictionary:
		return parsed
	return {"ok": false, "err": "Sem resposta do banco.", "msg": "Sem resposta do banco.", "cols": [], "rows": []}

# Fora do navegador (teste no editor) devolve dados de exemplo.
static func _fake(expr: String) -> Dictionary:
	var rows: Array = [["Ana Souza", "São Paulo"], ["Bruno Lima", "Campinas"], ["João Pires", "São Paulo"]]
	if expr.begins_with("expSql.check"):
		var ok: bool = expr.contains("WHERE")
		return {"ok": ok, "msg": "Esperava 2 colunas, veio 1.", "cols": ["nome", "cidade"], "rows": rows}
	return {"ok": true, "cols": ["nome", "cidade"], "rows": rows}

static func run(sql: String) -> Dictionary:
	return _call("expSql.run(" + JSON.stringify(sql) + ")")

static func check(user: String, sol: String) -> Dictionary:
	return _call("expSql.check(" + JSON.stringify(user) + "," + JSON.stringify(sol) + ")")

static func good(sql: String) -> bool:
	if not ready():
		return true
	var r: Variant = JavaScriptBridge.eval("expSql.good(" + JSON.stringify(sql) + ") ? 1 : 0", true)
	return int(r) == 1

static func ai_on() -> bool:
	if not web():
		return false
	var r: Variant = JavaScriptBridge.eval("(window.expAI && window.expAI.on) ? 1 : 0", true)
	return int(r) == 1

static func ai_ask(lv: int, recent: String) -> void:
	if ai_on():
		JavaScriptBridge.eval("window.expAI.ask(" + str(lv) + "," + JSON.stringify(recent) + ")", true)

static func ai_take() -> Dictionary:
	if not ai_on():
		return {}
	var s: Variant = JavaScriptBridge.eval("window.expAI.take()", true)
	var txt: String = str(s)
	if txt == "":
		return {}
	var parsed: Variant = JSON.parse_string(txt)
	if parsed is Dictionary:
		var d: Dictionary = parsed
		if d.get("mud") == null:
			d["mud"] = {}
		return d
	return {}
