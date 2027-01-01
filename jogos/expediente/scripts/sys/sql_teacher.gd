extends DaySystem
## Leva A: pedagogia do SQL no expediente.
## Formatos gerados na hora, andaime que some, memória por conceito, devolução que ensina,
## prova de promoção, apps do PC (Manual, Mapa, Laboratório, Raio-X) e relatório dos conceitos.

var before: Dictionary = {}
var mistakes_today: Dictionary = {}
var exam_on: bool = false
var exam_cargo: int = 0


func _init() -> void:
	order = 20


func on_start() -> void:
	before = Mastery.snapshot()
	for k in Formats.VIEW_KINDS:
		day.checkers[k] = func(t: Dictionary, text: String) -> Dictionary: return Check.run(t, text, day.sql)
	var first_seen: Dictionary = {}
	for t in day.tasks:
		_prepare(t, first_seen)
	_maybe_exam()
	for txt in Unlocks.fresh():
		day._toast(txt, Color("a78bfa"))


func _prepare(t: Dictionary, first_seen: Dictionary) -> void:
	var main: String = str(t.get("main", Concepts.canon(str(t.get("concept", "")), str(t.get("sol", "")))))
	t["main"] = main
	var fmt: String = str(t.get("want_fmt", ""))
	if fmt != "":
		var x: Dictionary = Formats.derive(t, fmt, day.sql)
		if not x.is_empty():
			for k in x:
				t[k] = x[k]
			t["sql"] = str(t.get("given", ""))
			return
	if str(t.get("kind", "write")) != "write":
		return
	# andaime que some: 1ª vez = completar, 2ª = esqueleto grátis, depois vazio
	var r: Dictionary = Mastery.rec(main)
	var ok: int = int(r.get("ok", 0))
	if first_seen.has(main):
		ok = max(ok, 1)
	first_seen[main] = true
	if ok <= 1 or Mastery.state(main) == Mastery.NOVO:
		TaskExtras.unvague(t)  # [v194] com andaime não é "cliente difícil"
	if ok == 0 or Mastery.state(main) == Mastery.NOVO:
		t["kind"] = "finish"
		t["given"] = Formats.pretty(Concepts.skeleton_focus(str(t["sol"]), main))
		t["sql"] = t["given"]
		t["scaffold"] = 1
		if main == "join" and not bool(G.save.get("join_scene_done", false)) and not JoinScene.parse(str(t["sol"])).is_empty():
			t["join_scene"] = true
	elif ok == 1:
		var sk: String = Concepts.skeleton(str(t["sol"]), day.sql.tables)
		t["given"] = "-- Esqueleto de graça (preencha os ___ embaixo):\n-- " + sk + "\n"
		t["sql"] = t["given"]
		t["scaffold"] = 2


func on_task_arrived(t: Dictionary) -> void:
	for tag in Concepts.tags_of(t):
		Mastery.touch(str(tag))
	if t.get("join_scene", false):
		G.save["join_scene_done"] = true


func on_deliver(t: Dictionary, res: Dictionary) -> void:
	var main: String = str(t.get("main", "select"))
	var kind: String = str(t.get("kind", "write"))
	if not res.get("ok", false):
		if not Formats.VIEW_KINDS.has(kind) and res.has("cmp"):
			var got: Dictionary = res.get("result", {})
			var want: Dictionary = day.sql.run(str(t["sol"]))
			var tip: String = Check.explain(t, str(t.get("sql", "")), got, want, day.sql, res["cmp"])
			var who: String = str(G.person(t["from"])["name"])
			res["say"] = "%s devolveu: %s" % [who, tip]
			if int(t["tries"]) >= 2 and str(res["cmp"].get("extra", "")) != "":
				res["say"] += "  Essa linha sua não era pra vir: " + str(res["cmp"]["extra"])
		var dc: String = str(t.get("diag_concept", main))
		if Concepts.TRACK.has(dc):
			Mastery.record(dc, "erro")
		if t.has("diag_id"):
			mistakes_today[str(t["diag_id"])] = int(mistakes_today.get(str(t["diag_id"]), 0)) + 1
		t.erase("diag_concept")
		t.erase("diag_id")
		return
	# acertou: crédito no conceito principal e no que ele de fato usou
	var strong: bool = int(t["tries"]) == 1 and int(t["hints"]) == 0 and int(t.get("travei", 0)) == 0
	var credit: Array = [main]
	if not Formats.VIEW_KINDS.has(kind):
		var mine: Array = Concepts.detect(str(t.get("sql", "")))
		for tag in Concepts.tags_of(t):
			if mine.has(tag) and not credit.has(tag):
				credit.append(tag)
	for c in credit:
		Mastery.record(str(c), "forte" if strong else "fraco")
	if t.get("review", false):
		res["say"] = str(res.get("say", "")) + "  Revisão: +15%."
	if t.get("exam", false):
		_exam_progress()


func on_minute(m: int) -> void:
	if not exam_on:
		return
	# 1 dica grátis na prova inteira
	var used: bool = false
	for t in day.tasks:
		if t.get("exam", false) and int(t["hints"]) > 0:
			used = true
	for t in day.tasks:
		if t.get("exam", false) and int(t["hints"]) == 0 and used:
			t["free"] = 0
	# prova que não terminou não conta como pedido perdido: tenta amanhã
	if m >= int(day.end_min()) - 2:
		for t in day.tasks.duplicate():
			if t.get("exam", false) and str(t["status"]) != "entregue":
				day.tasks.erase(t)
		exam_on = false


func on_end(pre: Dictionary) -> void:
	var lines: Array = []
	var now: Dictionary = Mastery.snapshot()
	for id in now:
		var a: String = str(before.get(id, Mastery.NOVO))
		var b: String = str(now[id])
		if a != b:
			lines.append("%s: %s > %s" % [Concepts.cname(str(id)), Mastery.SHORT[a], Mastery.SHORT[b]])
	var due: Array = []
	for id in now:
		if str(now[id]) == Mastery.REVISAR:
			due.append(Concepts.cname(str(id)))
	if not due.is_empty():
		lines.append("Bom para revisar amanhã (+15%): " + ", ".join(PackedStringArray(due.slice(0, 4))))
	var worst: String = ""
	var wn: int = 0
	for k in mistakes_today:
		if int(mistakes_today[k]) > wn:
			wn = int(mistakes_today[k])
			worst = str(k)
	if worst != "":
		lines.append("Erro do dia: %s (%d×)" % [Check.MISTAKE_NAMES.get(worst, worst), wn])
	if exam_on:
		lines.append("A prova fica para amanhã. Sem perda nenhuma.")
	if not lines.is_empty():
		day.report_extra.append({"title": "Conceitos", "lines": lines})
	var pl: Dictionary = pre.get("payload", {})
	pl["m"] = Mastery.site_map()
	pre["payload"] = pl


# ---------------------------------------------------------------- prova de promoção

func _maybe_exam() -> void:
	if Modes.active_id() != "":  # [integração] a prova é só em dia normal
		return
	var car: Dictionary = G.career(G.company)
	if not Unlocks.has("prova") or not car.get("exam_ready", false):
		return
	if int(car["cargo"]) >= G.CARGOS.size() - 1:
		return
	exam_cargo = int(car["cargo"]) + 1
	var cd: Dictionary = G.comp()
	var lvl: int = mini(int(cd["base_lvl"]) + exam_cargo, int(cd.get("max_lvl", 5)))
	var pool: Array = G.load_tasks(G.company).filter(func(x: Dictionary) -> bool: return str(x.get("kind", "write")) == "write" and int(x["lvl"]) <= lvl)
	if pool.size() < 3:
		return
	pool.shuffle()
	pool.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return int(a["lvl"]) > int(b["lvl"]))
	var at: float = Day.START + 60.0
	for i in 3:
		var x: Dictionary = G.instantiate_task(pool[i])
		x["main"] = Concepts.canon(str(x.get("concept", "")), str(x["sol"]))
		x["exam"] = true
		x["title"] = "Prova %d/3: %s" % [i + 1, x["title"]]
		x["from"] = cd["boss"]
		if i == 0:
			x["msg"] = "Hora da sua avaliação para %s. São 3 pedidos do cargo novo, uma dica grátis. Sem pressa. %s" % [G.CARGOS[exam_cargo], x["msg"]]
		var tt: Dictionary = day.add_task(x, at + i * 2.0, "pessoa" if i == 0 else "chat")
		tt["free"] = 1
	exam_on = true


func _exam_progress() -> void:
	var left: int = 0
	for t in day.tasks:
		if t.get("exam", false) and str(t["status"]) != "entregue":
			left += 1
	if left > 0:
		day._toast("Prova: falta%s %d." % ["" if left == 1 else "m", left], Color("f472b6"))
		return
	exam_on = false
	G.career(G.company)["exam_pass"] = true
	day._toast("Aprovado na prova! No fim do dia você vira %s." % G.CARGOS[exam_cargo], UI.GREEN)
	Sfx.play("ok")
	Juice.stamp("APROVADO", UI.GREEN)


# ---------------------------------------------------------------- apps do PC

func pc_apps() -> Array:
	var out: Array = []
	if Unlocks.has("manual"):
		out.append({"id": "manual", "title": "Manual", "build": func() -> Control: return ManualApp.make(day)})
	if Unlocks.has("mapa"):
		out.append({"id": "conceitos", "title": "Conceitos", "build": func() -> Control: return ConceptMap.make(day)})
	if Unlocks.has("laboratorio"):
		out.append({"id": "laboratorio", "title": "Lab", "build": func() -> Control: return LabApp.make(day)})
	if Unlocks.has("raio_x"):
		out.append({"id": "raio_x", "title": "Raio-X", "build": func() -> Control: return XRayApp.make(day)})
	return out
