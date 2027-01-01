extends DaySystem
## [v194] Carreira: pedidos de cliente estrangeiro em inglês (empresa grande) e portfólio dos melhores SQL.

static var _en: Dictionary = {}
var portfolio_new: int = 0
var english_done: int = 0


func _init() -> void:
	order = 14


static func english() -> Dictionary:
	if _en.is_empty():
		var v: Variant = JSON.parse_string(FileAccess.get_file_as_string("res://data/ingles.json"))
		if v is Dictionary:
			_en = v
	return _en


func on_start() -> void:
	if not day.restored.is_empty() or Modes.active_id() != "" or bool(day.get_meta("tutorial", false)):
		return
	if not Unlocks.has("ingles_trabalho") or str(G.comp().get("size_id", "")) != "grande":
		return
	var en: Dictionary = english()
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash("%s_%d_en" % [G.company, int(G.save.get("days", 0))])
	var n: int = 0
	for t in day.tasks:
		if n >= 2:
			break
		if str(t.get("status", "")) != "futuro" or not en.has(str(t.get("id", ""))) or t.has("story"):
			continue
		if rng.randf() > 0.5:
			continue
		t["msg_pt"] = str(t["msg"])
		t["msg_en"] = str(en[str(t["id"])])
		t["msg"] = t["msg_en"]
		t["via"] = "chat"
		t["title"] = "Cliente estrangeiro: " + str(t["title"])
		t["pay_mult"] = float(t.get("pay_mult", 1.0)) * 1.15
		n += 1


func on_deliver(t: Dictionary, res: Dictionary) -> void:
	if not res.get("ok", false):
		return
	if str(t.get("msg_en", "")) != "":
		english_done += 1
		if not t.get("translated", false):
			res["say"] = str(res.get("say", "")) + "  Thanks, great job! (entendeu sem traduzir: +15%)"
	if Portfolio.offer(t):
		portfolio_new += 1


func on_end(_r: Dictionary) -> void:
	var lines: Array = []
	if english_done > 0:
		lines.append("Clientes em inglês atendidos: %d" % english_done)
	if portfolio_new > 0:
		lines.append("Entraram no portfólio: %d (Carreira > Portfólio)" % portfolio_new)
	if not lines.is_empty():
		day.report_extra.append({"title": "Carreira", "lines": lines})
