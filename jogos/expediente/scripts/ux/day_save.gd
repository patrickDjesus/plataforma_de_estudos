class_name DaySave
extends RefCounted
## [leva I] Salvar no meio do dia: foto do expediente (relógio, pedidos, dinheiro, humor...) num arquivo ao lado do save.
## Grava a cada entrega, a cada hora e ao fechar a janela. "Continuar" no título usa `pending` e o Day.start restaura.

static var pending: Dictionary = {}

const INT_KEYS: Array = ["uid", "hints", "free", "tries", "lvl", "runs"]
const DAY_KEYS: Array = ["minute", "earned", "mood", "help_used", "delegated", "rejections", "first_try", "active_s",
	"uid", "rep_gain", "spent", "favors", "deadline_deals", "meeting_done"]


static func path() -> String:
	return G.SAVE_PATH.get_basename() + "_dia.json"


static func exists() -> bool:
	return FileAccess.file_exists(path())


static func read() -> Dictionary:
	if not exists():
		return {}
	var data: Variant = JSON.parse_string(FileAccess.get_file_as_string(path()))
	if not data is Dictionary or not G.COMPANIES.has(str(data.get("company", ""))):
		return {}
	return data


static func clear() -> void:
	if exists():
		DirAccess.remove_absolute(ProjectSettings.globalize_path(path()))


## "Padaria Pão de Ouro · 11:40 · 2/5 pedidos"
static func summary(d: Dictionary) -> String:
	if d.is_empty():
		return ""
	var done: int = 0
	var seen: int = 0
	for t in d.get("tasks", []):
		if str(t.get("status", "")) == "futuro" or bool(t.get("favor", false)):
			continue
		seen += 1
		if str(t.get("status", "")) == "entregue":
			done += 1
	var cn: String = str(G.COMPANIES[str(d["company"])]["name"])
	return "%s · %s · %d/%d pedidos" % [cn, UI.hhmm(float(d.get("minute", 540.0))), done, seen]


static func snapshot(day: Day) -> Dictionary:
	var d: Dictionary = {"v": 1, "company": G.company, "saved_at": int(Time.get_unix_time_from_system())}
	for k in DAY_KEYS:
		d[k] = day.get(k)
	d["used"] = day.used
	d["mods"] = day.mods
	d["half"] = bool(day.get_meta("half_day", false))
	d["report_extra"] = day.report_extra
	var ts: Array = []
	for t in day.tasks:
		var x: Dictionary = (t as Dictionary).duplicate(true)
		x.erase("last_result")
		# visita que ainda não falou: volta para a fila
		if str(x.get("status", "")) == "futuro":
			x.erase("queued")
		ts.append(x)
	d["tasks"] = ts
	var o: Office = day.office
	if o and o.player:
		d["player"] = {"floor": o.player.floor_i, "x": o.player.position.x, "sit": o.player.sitting}
	var sys: Dictionary = {}
	for ds in day.systems:
		if ds.has_method("snapshot"):
			sys[(ds.get_script() as Script).resource_path.get_file()] = ds.call("snapshot")
	d["systems"] = sys
	return d


static func write(day: Day) -> void:
	if day == null or day.over:
		return
	var f: FileAccess = FileAccess.open(path(), FileAccess.WRITE)
	if f == null:
		return
	f.store_string(JSON.stringify(snapshot(day)))


static func _fix_task(t: Dictionary) -> Dictionary:
	for k in INT_KEYS:
		if t.has(k) and (t[k] is float):
			t[k] = int(t[k])
	return t


## Day.start: pedidos do dia salvo no lugar dos sorteados.
static func restore_tasks(day: Day, d: Dictionary) -> void:
	day.tasks.clear()
	for t in d.get("tasks", []):
		var x: Dictionary = _fix_task(t)
		if str(x.get("status", "")) == "futuro":
			x["queued"] = false
		day.tasks.append(x)


## Depois de montar a interface e os sistemas: relógio, dinheiro, chat e posição.
static func restore_state(day: Day, d: Dictionary) -> void:
	for k in DAY_KEYS:
		if d.has(k):
			var cur: Variant = day.get(k)
			if cur is int:
				day.set(k, int(d[k]))
			elif cur is bool:
				day.set(k, bool(d[k]))
			else:
				day.set(k, float(d[k]))
	if d.get("used") is Dictionary:
		day.used = d["used"]
	if d.get("mods") is Dictionary:
		for k in d["mods"]:
			day.mods[k] = d["mods"][k]
	if d.get("report_extra") is Array:
		day.report_extra = d["report_extra"]
	day.set_meta("half_day", bool(d.get("half", false)))
	for t in day.tasks:
		if str(t["status"]) == "aberto" and str(t.get("via", "")) == "chat":
			day.pc.add_chat(t["from"], t["msg"])
	var sys: Dictionary = d.get("systems", {})
	for ds in day.systems:
		var key: String = (ds.get_script() as Script).resource_path.get_file()
		if sys.has(key) and ds.has_method("restore"):
			ds.call("restore", sys[key])
	day.pc.refresh()
	var pl: Dictionary = d.get("player", {})
	var o: Office = day.office
	if not pl.is_empty() and o.player and not bool(pl.get("sit", true)):
		o.player.stand_up()
		o.player.floor_i = int(pl["floor"])
		o.player.position = Vector2(float(pl["x"]), o.fy(int(pl["floor"])))
		o.cam.position = Vector2(o.W / 2.0, o.player.position.y - 40.0)
