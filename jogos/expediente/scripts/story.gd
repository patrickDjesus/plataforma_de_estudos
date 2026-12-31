class_name Story
extends RefCounted
## História por empresa (leva G): capítulos em data/historia/<empresa>.json (gerados e validados por
## tools/historia.py). Aqui ficam só dados e regras; o dia (pedidos, gancho, relatório) é o
## scripts/sys/story_day.gd. Andamento no save: career.story (ver state()).

static var _cache: Dictionary = {}


## Temporada da empresa ({} se não tem história).
static func data(c: String) -> Dictionary:
	if _cache.has(c):
		return _cache[c]
	var out: Dictionary = {}
	var path: String = "res://data/historia/%s.json" % c
	if FileAccess.file_exists(path):
		var v: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
		if v is Dictionary:
			out = v
	_cache[c] = out
	return out


static func has_story(c: String) -> bool:
	return not (data(c).get("chapters", []) as Array).is_empty()


static func chapters(c: String) -> Array:
	return data(c).get("chapters", [])


## Andamento: ch = índice do próximo capítulo; done = ids feitos; flags; got = pedidos do capítulo atual
## já entregues; pending = capítulo esperando a escolha; last = dia de casa em que fechou o último
## capítulo; finals = finais já conquistados; clues = pistas achadas (com o SQL dele); recap = última frase.
static func state(c: String) -> Dictionary:
	var st: Dictionary = G.ensure_car(c, "story", {})
	var defaults: Dictionary = {"ch": 0, "done": [], "flags": {}, "got": {}, "pending": "", "last": -99,
		"finals": [], "clues": [], "recap": "", "ended": false, "picks": {}, "runs": 0}
	for k in defaults:
		if not st.has(k) or typeof(st[k]) != typeof(defaults[k]):
			st[k] = defaults[k]
	return st


static func current(c: String) -> Dictionary:
	var chs: Array = chapters(c)
	var i: int = int(state(c)["ch"])
	if i < 0 or i >= chs.size():
		return {}
	return chs[i]


static func chapter_by_id(c: String, id: String) -> Dictionary:
	for ch in chapters(c):
		if str(ch["id"]) == id:
			return ch
	return {}


## Nível máximo de pedido que o cargo dele libera nesta empresa (mesma conta do G.pick_day_tasks).
static func max_lvl(c: String) -> int:
	var cd: Dictionary = G.COMPANIES[c]
	return mini(int(cd["base_lvl"]) + G.cargo_index(c), int(cd.get("max_lvl", 5)))


static func chapter_lvl(ch: Dictionary) -> int:
	var lv: int = 0
	for t in ch.get("tasks", []):
		lv = maxi(lv, int(t["lvl"]))
	return lv


static func pid(c: String, raw: String) -> String:
	return str(G.ALIAS.get(c, {}).get(raw, raw))


static func flags_ok(st: Dictionary, need: Dictionary) -> bool:
	for k in need:
		if bool(st["flags"].get(k, false)) != bool(need[k]):
			return false
	return true


## O capítulo atual pode rodar hoje? {ok, why, kind}. kind: "fim" (temporada acabou), "escolha"
## (falta decidir), "trancada" (historia não liberada), "espera" (dias/reputação/flags), "nivel" (cargo).
static func ready(c: String) -> Dictionary:
	if not has_story(c):
		return {"ok": false, "kind": "nada", "why": ""}
	if not Unlocks.has("historia"):
		return {"ok": false, "kind": "trancada", "why": ""}
	var st: Dictionary = state(c)
	if bool(st["ended"]):
		return {"ok": false, "kind": "fim", "why": "Temporada encerrada."}
	if str(st["pending"]) != "":
		return {"ok": false, "kind": "escolha", "why": "Falta decidir o que fazer."}
	var ch: Dictionary = current(c)
	if ch.is_empty():
		return {"ok": false, "kind": "fim", "why": ""}
	var car: Dictionary = G.career(c)
	var days: int = int(car["days"])
	if days < int(ch.get("min_days", 0)) or days < int(st["last"]) + 1:
		return {"ok": false, "kind": "espera", "why": "A história continua amanhã."}
	if int(car["rep"]) < int(ch.get("min_rep", 0)) or G.cargo_index(c) < int(ch.get("min_cargo", 0)):
		return {"ok": false, "kind": "espera", "why": "A história continua quando você ganhar mais reputação."}
	if not flags_ok(st, ch.get("need", {})):
		return {"ok": false, "kind": "espera", "why": ""}
	var lv: int = chapter_lvl(ch)
	if lv > max_lvl(c):
		var cargo_need: int = clampi(lv - int(G.COMPANIES[c]["base_lvl"]), 0, G.CARGOS.size() - 1)
		return {"ok": false, "kind": "nivel", "why": "O próximo capítulo pede consultas de %s. Ele espera você chegar lá." % G.CARGOS[cargo_need]}
	return {"ok": true, "kind": "capitulo", "why": ""}


## SQL dos capítulos já abertos (feitos + o atual, se hoje ele roda ou espera escolha), em ordem.
static func patches(c: String, include_current: bool) -> Array:
	var st: Dictionary = state(c)
	var out: Array = []
	var chs: Array = chapters(c)
	var upto: int = int(st["ch"]) + (1 if include_current else 0)
	for i in mini(upto, chs.size()):
		var p: String = str(chs[i].get("patch", ""))
		if p != "":
			out.append(p)
	return out


## Pedido de história pronto para o Day.add_task.
static func make_task(c: String, ch: Dictionary, t: Dictionary) -> Dictionary:
	var x: Dictionary = t.duplicate(true)
	x["from"] = pid(c, str(t["from"]))
	x["story"] = true
	x["story_ch"] = str(ch["id"])
	x["given"] = ""
	x["ordered"] = bool(t.get("ordered", false))
	x["order_keys"] = t.get("order_keys", null)
	x["title"] = str(t["title"])
	return x


# ---------------------------------------------------------------- conferência das pistas (kind "clue")

static func as_num(v: Variant) -> Variant:
	if v is bool:
		return null
	if v is int or v is float:
		return float(v)
	var s: String = str(v).strip_edges()
	if s.is_valid_float() or s.is_valid_int():
		return s.to_float()
	return null


## Uma célula bate com um valor-chave? Número: diferença até 0,01. Texto: igual (sem acento/caixa)
## ou, se a chave tem 4+ letras, a célula contém a chave. Igual ao tools/historia.py.
static func key_match(v: Variant, k: Variant) -> bool:
	if v == null:
		return false
	if (k is int or k is float) and not k is bool:
		var n: Variant = as_num(v)
		return n != null and absf(float(n) - float(k)) <= 0.0101
	var a: String = SqlBox.fold(str(v).strip_edges())
	var b: String = SqlBox.fold(str(k).strip_edges())
	return a == b or (b.length() >= 4 and a.find(b) >= 0)


static func clue_check(rows: Array, find: Array, max_rows: int, need: int = -1) -> Dictionary:
	if need < 0:
		need = find.size()
	var found: int = 0
	for k in find:
		var hit: bool = false
		for r in rows:
			for v in r:
				if key_match(v, k):
					hit = true
					break
			if hit:
				break
		if hit:
			found += 1
	var too_many: bool = rows.size() > max_rows
	return {"ok": not too_many and found >= need and rows.size() > 0, "found": found, "total": find.size(), "too_many": too_many}


# ---------------------------------------------------------------- escolhas e finais

## Opções da escolha do capítulo pendente, com as trancadas marcadas: [{opt, off, why}]
static func choice_opts(c: String) -> Array:
	var st: Dictionary = state(c)
	var ch: Dictionary = chapter_by_id(c, str(st["pending"]))
	var out: Array = []
	if ch.is_empty() or not ch.has("choice"):
		return out
	for o in ch["choice"]["opts"]:
		if not flags_ok(st, o.get("need", {})):
			continue
		var off: bool = false
		var why: String = ""
		var na: Dictionary = o.get("need_aff", {})
		for p in na:
			var key: String = pid(c, str(p))
			if G.aff_in(c, key) < float(na[p]):
				off = true
				why = "precisa ser %s de %s" % [Talk.LEVELS[Talk.level(float(na[p]))], G.person(key)["name"]]
		out.append({"opt": o, "off": off, "why": why})
	return out


## Pedidos do capítulo atual todos entregues: vira escolha pendente ou fecha o capítulo. Devolve o
## resultado de close_chapter ({} se ficou esperando a escolha).
static func solve_chapter(c: String) -> Dictionary:
	var st: Dictionary = state(c)
	var ch: Dictionary = current(c)
	if ch.is_empty():
		return {}
	if ch.has("choice"):
		st["pending"] = str(ch["id"])
		return {}
	return close_chapter(c, {})


## Aplica a opção escolhida (flags, afinidade) e fecha o capítulo pendente.
static func pick(c: String, opt_id: String) -> Dictionary:
	var st: Dictionary = state(c)
	var ch: Dictionary = chapter_by_id(c, str(st["pending"]))
	if ch.is_empty():
		return {}
	var opt: Dictionary = {}
	for o in ch["choice"]["opts"]:
		if str(o["id"]) == opt_id:
			opt = o
	if opt.is_empty():
		return {}
	for k in opt.get("set", {}):
		st["flags"][k] = opt["set"][k]
	var aff: Dictionary = opt.get("aff", {})
	for p in aff:
		var key: String = pid(c, str(p))
		var car: Dictionary = G.career(c)
		car["aff"][key] = clampf(G.aff_in(c, key) + float(aff[p]), 0.0, 100.0)
	st["picks"][str(ch["id"])] = opt_id
	var res: Dictionary = close_chapter(c, opt)
	res["reply"] = str(opt.get("reply", ""))
	res["opt"] = opt
	return res


static func close_chapter(c: String, opt: Dictionary) -> Dictionary:
	var st: Dictionary = state(c)
	var ch: Dictionary = current(c)
	var res: Dictionary = {"chapter": ch, "final": {}}
	if ch.is_empty():
		return res
	if not (st["done"] as Array).has(str(ch["id"])):
		(st["done"] as Array).append(str(ch["id"]))
	st["recap"] = str(ch.get("recap", ""))
	if str(opt.get("recap", "")) != "":
		st["recap"] += " " + str(opt["recap"])
	st["pending"] = ""
	st["got"] = {}
	st["last"] = int(G.career(c)["days"])
	st["ch"] = int(st["ch"]) + 1
	if int(st["ch"]) >= chapters(c).size():
		var f: Dictionary = final_for(c)
		st["ended"] = true
		st["runs"] = int(st["runs"]) + 1
		if not f.is_empty() and not (st["finals"] as Array).has(str(f["id"])):
			(st["finals"] as Array).append(str(f["id"]))
		res["final"] = f
	return res


static func final_for(c: String) -> Dictionary:
	var st: Dictionary = state(c)
	for f in data(c).get("finals", []):
		if flags_ok(st, f.get("if", {})):
			return f
	return {}


static func final_by_id(c: String, id: String) -> Dictionary:
	for f in data(c).get("finals", []):
		if str(f["id"]) == id:
			return f
	return {}


## Recomeçar a temporada (para buscar outro final). Mantém os finais conquistados.
static func replay(c: String) -> void:
	var st: Dictionary = state(c)
	st["ch"] = 0
	st["done"] = []
	st["flags"] = {}
	st["got"] = {}
	st["pending"] = ""
	st["ended"] = false
	st["picks"] = {}
	st["recap"] = ""
	st["last"] = int(G.career(c)["days"])


## Arquivo de casos: uma linha por empresa com temporada começada.
static func archive_lines() -> Array:
	var out: Array = []
	for c in G.COMPANIES:
		if not has_story(c) or not G.save["companies"].has(c):
			continue
		var car: Dictionary = G.career(c)
		if not car.has("story"):
			continue
		var st: Dictionary = state(c)
		var d: Dictionary = data(c)
		var n_fin: int = (d.get("finals", []) as Array).size()
		var names: Array = []
		for fid in st["finals"]:
			var f: Dictionary = final_by_id(c, str(fid))
			if not f.is_empty():
				names.append("\"%s\"" % f["title"])
		var line: String = "%s · %s: " % [G.COMPANIES[c]["name"], d.get("title", "")]
		if names.is_empty():
			line += "em andamento (capítulo %d de %d)" % [mini(int(st["ch"]) + 1, chapters(c).size()), chapters(c).size()]
		else:
			line += "%d de %d finais (%s)" % [names.size(), n_fin, ", ".join(names)]
		out.append(line)
	return out
