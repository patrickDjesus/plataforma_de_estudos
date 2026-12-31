class_name UxGoals
extends RefCounted
## [leva I] 3 metas do dia (sorteadas pela data e empresa): dão direção, pagam pouco (+3 rep cada no fim do dia).

const POOL: Array = ["first", "talk2", "concept", "nolate", "fast", "nohint"]


static func pick(day: Day) -> Array:
	var ids: Array = POOL.duplicate()
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash(G.today_iso() + G.company + str(int(G.career(G.company)["days"])))
	for i in range(ids.size() - 1, 0, -1):
		var j: int = rng.randi() % (i + 1)
		var tmp: Variant = ids[i]
		ids[i] = ids[j]
		ids[j] = tmp
	var cpt: String = _day_concept(day)
	if cpt == "":
		ids.erase("concept")
	return ids.slice(0, 3)


static func _day_concept(day: Day) -> String:
	for t in day.tasks:
		var c: String = str(t.get("concept", ""))
		if c != "" and not bool(t.get("favor", false)):
			return c
	return ""


static func _talked(day: Day) -> int:
	var team: Array = G.comp()["team"]
	var who: Dictionary = {}
	for k in day.used:
		var parts: PackedStringArray = str(k).split(":")
		if parts.size() == 2 and team.has(parts[1]):
			who[parts[1]] = true
	return who.size()


static func status(day: Day) -> Array:
	if day == null:
		return []
	var ids: Array = day.get_meta("ux_goals", [])
	if ids.is_empty():
		ids = pick(day)
		day.set_meta("ux_goals", ids)
	var out: Array = []
	for id in ids:
		match str(id):
			"first":
				out.append({"id": id, "t": "Entregue 1 pedido de primeira", "ok": day.first_try > 0})
			"talk2":
				out.append({"id": id, "t": "Converse com 2 colegas", "ok": _talked(day) >= 2})
			"concept":
				var c: String = _day_concept(day)
				var ok: bool = false
				for t in day.tasks:
					if str(t["status"]) == "entregue" and str(t.get("concept", "")) == c and not t.get("delegated", false):
						ok = true
				out.append({"id": id, "t": "Use %s num pedido" % c, "ok": ok})
			"nolate":
				var late: bool = false
				var any: bool = false
				for t in day.tasks:
					if str(t["status"]) == "entregue":
						any = true
						if bool(t.get("late", false)):
							late = true
				out.append({"id": id, "t": "Nenhuma entrega atrasada", "ok": any and not late})
			"fast":
				var f: bool = false
				for t in day.tasks:
					if str(t["status"]) == "entregue" and not t.get("delegated", false) and float(t.get("done_at", 9999.0)) - float(t.get("arrived", 0.0)) <= 15.0:
						f = true
				out.append({"id": id, "t": "Entregue 1 pedido em até 15 min", "ok": f})
			"nohint":
				var nh: bool = false
				for t in day.tasks:
					if str(t["status"]) == "entregue" and int(t.get("hints", 0)) == 0 and not t.get("delegated", false):
						nh = true
				out.append({"id": id, "t": "Entregue 1 pedido sem dica", "ok": nh})
	return out
