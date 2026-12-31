class_name EventsDirector
extends DaySystem
## Diretor de eventos do dia (data/eventos.json + Events): calendário, eventos leves, crises (Pleno+),
## cadeias entre dias, cartas da manhã e a parte "Acontecimentos" do relatório.

var planned: Array = []  # [{id, at, fired, pid?}]
var task_q: Array = []  # [{at, ev, spec}]
var says: Array = []  # [{at, pid, text}]
var card: String = ""
var server_down: bool = false
var lines: Array = []
var fired_ids: Array = []
var day_n: int = 0
var r: RandomNumberGenerator = RandomNumberGenerator.new()
var _restore: Array = []  # [{at, what}]
var _ev_tasks: Dictionary = {}  # uid -> {ev, rep}
var _audit: bool = false
var _cards_ui: Control


func _init() -> void:
	order = 10


func is_director() -> bool:
	return true


func world() -> Node:
	for s in day.systems:
		if s is WorldSim:
			return s
	return null


func on_start() -> void:
	var car: Dictionary = G.career(G.company)
	day_n = int(car.get("days", 0))
	r.seed = hash(G.company + ":dir:" + str(day_n))
	var o: Office = day.office
	var dd: Dictionary = Life.date_dict()
	var next_dd: Dictionary = Life.date_dict(3 if Life.weekday() == 4 else 1)
	var cd: Dictionary = G.comp()
	var team: Array = []
	for pid in cd["team"]:
		if o.people.has(pid) and not bool(G.person(pid).get("remote", false)):
			team.append(pid)
	var bday: String = ""
	var today_md: String = Life.iso().substr(5)
	for i in team.size():
		if World.birthday(team[i], i) == today_md:
			bday = team[i]
	var ctx: Dictionary = {
		"day_n": day_n, "cargo": G.cargo_index(G.company), "size": str(cd.get("size_id", "")), "home_days": day_n,
		"kinds": cd.get("floors", []), "props": func(k: Array) -> bool: return not o.spot(k).is_empty(),
		"customers": _has_street(), "birthday": bday, "weekday": Life.weekday(),
		"month_end": int(next_dd["month"]) != int(dd["month"]),
		"blackfriday": int(dd["month"]) == 11 and int(dd["day"]) >= 23 and Life.weekday() == 4,
		"eventos": Unlocks.has("eventos"), "crises": Unlocks.has("crises"),
	}
	planned = Events.plan(ctx)
	var force: String = str(G.save.get("settings", {}).get("force_event", ""))
	if force != "" and not Events.by_id(force).is_empty():
		var pe: Dictionary = Events._at(r, Events.by_id(force))
		if force == "aniversario":
			pe["pid"] = team[0] if not team.is_empty() else ""
		planned.append(pe)
	# tarefas que chegam antes do evento (aniversário: a lista vem de manhã)
	for p in planned:
		var e: Dictionary = Events.by_id(str(p["id"]))
		var tk: Dictionary = e.get("task", {})
		if not tk.is_empty() and float(tk.get("delay", 0)) < 0.0:
			task_q.append({"at": maxf(float(day.minute) + 5.0, float(p["at"]) + float(tk["delay"])), "ev": p, "spec": tk})
	if Unlocks.has("cartas") and not bool(G.save.get("settings", {}).get("no_cards", false)):
		_show_cards.call_deferred()


func _has_street() -> bool:
	return day.office.has_signal("customer_bought")


## Atraso na chegada (chuva): minutos a somar na rotina da pessoa.
func arrive_shift(pid: String) -> float:
	for p in planned:
		var fx: Dictionary = Events.by_id(str(p["id"])).get("fx", {})
		if fx.has("late"):
			var lt: Array = fx["late"]
			var rr: RandomNumberGenerator = Agenda.rng_for(pid, day_n, "chuva")
			if rr.randf() < float(lt[0]):
				return rr.randf_range(float(lt[1]), float(lt[2]))
	return 0.0


# ---------------------------------------------------------------- cartas da manhã

func _show_cards() -> void:
	var cs: Array = Events.cards(G.cargo_index(G.company), day_n)
	if cs.is_empty():
		return
	day.paused = true
	day.office.frozen = true
	var cover: ColorRect = ColorRect.new()
	cover.color = Color(0.02, 0.03, 0.05, 0.82)
	cover.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_cards_ui = cover
	var v: VBoxContainer = UI.vbox(18)
	v.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	v.grow_horizontal = Control.GROW_DIRECTION_BOTH
	v.grow_vertical = Control.GROW_DIRECTION_BOTH
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	var t: Label = UI.px_caps("Carta do dia", 18, Color("fde68a"))
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(t)
	var t2: Label = UI.px_label("Escolha uma para hoje", 30, Color.WHITE)
	t2.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(t2)
	var h: HBoxContainer = UI.hbox(18)
	h.alignment = BoxContainer.ALIGNMENT_CENTER
	var i: int = 0
	for c in cs:
		var cc: Dictionary = c
		var p: PanelContainer = PanelContainer.new()  # [integração] carta no pixel do jogo
		p.add_theme_stylebox_override("panel", UI.px_box(Color("1e2236"), Color("3b4562"), Color("0b0d16"), UI.OS_LINE, 3, 16))
		p.custom_minimum_size = Vector2(270, 250)
		var pv: VBoxContainer = UI.vbox(10)
		var num: PanelContainer = UI.px_chip("%d" % (i + 1), Color("a78bfa"), 14)
		num.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
		pv.add_child(num)
		pv.add_child(UI.px_wrap(str(cc["name"]), 24, Color("fde68a"), true))
		var tx: Label = UI.px_wrap(str(cc["text"]), 18, Color("e2e8f0"))
		tx.size_flags_vertical = Control.SIZE_EXPAND_FILL
		pv.add_child(tx)
		var pick: Button = UI.px_button("Escolher", Color("7c3aed"), func() -> void: _pick_card(str(cc["id"])), 18, str(i + 1))
		pick.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		pv.add_child(pick)
		p.add_child(pv)
		h.add_child(p)
		i += 1
	v.add_child(h)
	var skip: Button = UI.px_button("Pular", Color("2a3350"), func() -> void: _pick_card(""), 18, "Esc")
	skip.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	v.add_child(skip)
	cover.add_child(v)
	cover.set_meta("cards", cs)
	day.layer.add_child(cover)
	UI.pop(v)


func _input(event: InputEvent) -> void:
	if _cards_ui == null or not is_instance_valid(_cards_ui):
		return
	if not (event is InputEventKey and event.pressed and not event.echo):
		return
	var k: InputEventKey = event
	var cs: Array = _cards_ui.get_meta("cards")
	get_viewport().set_input_as_handled()
	if k.keycode == KEY_ESCAPE:
		_pick_card("")
		return
	var n: int = k.keycode - KEY_1
	if n >= 0 and n < cs.size():
		_pick_card(str(cs[n]["id"]))


func _pick_card(id: String) -> void:
	if _cards_ui != null and is_instance_valid(_cards_ui):
		_cards_ui.queue_free()
	_cards_ui = null
	day.paused = false
	day.office.frozen = false
	card = id
	if id == "":
		return
	Sfx.play("ok")
	var w: Node = world()
	match id:
		"cafe_duplo":
			day.mods["deadline"] = float(day.mods.get("deadline", 1.0)) * 1.15
			day.mods["mood_rate"] = float(day.mods.get("mood_rate", 1.0)) * 1.3
		"foco":
			day.mods["pay"] = float(day.mods.get("pay", 1.0)) * 1.1
		"bom_humor":
			day.mood = maxf(day.mood, 85.0)
		"vizinhanca":
			for pid in G.comp()["team"]:
				G.add_aff(pid, 3.0)
		"extra":
			day.mods["pay"] = float(day.mods.get("pay", 1.0)) * 1.1
			if w != null and Unlocks.has("predio"):
				w.world_slots.append({"at": float(r.randi_range(820, 900)), "done": false})
			else:
				_company_task({"delay": 0}, {"id": "extra", "at": day.minute + 90.0}, day.minute + 90.0)
		"detetive":
			if w != null:
				w.call("force_mystery")
	day._toast("Carta do dia: %s." % _card_name(id), Color("fde68a"))


func _card_name(id: String) -> String:
	for c in Events.CARDS:
		if str(c["id"]) == id:
			return str(c["name"])
	return id


# ---------------------------------------------------------------- relógio

func on_minute(m: int) -> void:
	for p in planned:
		if not bool(p["fired"]) and float(p["at"]) <= float(m):
			p["fired"] = true
			_fire(p, m)
	for q in task_q.duplicate():
		if float(q["at"]) <= float(m):
			task_q.erase(q)
			_make_task(q["ev"], q["spec"], m)
	for s in says.duplicate():
		if float(s["at"]) <= float(m):
			says.erase(s)
			if day.office.people.has(str(s["pid"])) and day.office.is_present(str(s["pid"])):
				day.office.say(str(s["pid"]), str(s["text"]), 3.0)
				if s.has("emote"):
					day.office.emote(str(s["pid"]), str(s["emote"]))
	for x in _restore.duplicate():
		if float(x["at"]) <= float(m):
			_restore.erase(x)
			_undo(str(x["what"]))
	# cliente da Black Friday / foco: o "Modo foco" manda tudo pelo chat até 12:00
	if card == "foco" and m < 720:
		for t in day.tasks:
			if str(t["status"]) == "futuro" and str(t.get("via", "")) == "pessoa" and not t.get("queued", false):
				t["via"] = "chat"


func _fire(p: Dictionary, m: int) -> void:
	var e: Dictionary = Events.by_id(str(p["id"]))
	if e.is_empty():
		return
	var id: String = str(e["id"])
	var w: Node = world()
	var o: Office = day.office
	fired_ids.append(id)
	var sv: Dictionary = Events.save_data()
	sv["last"][id] = day_n
	var lg: Array = sv["log"]
	lg.append({"d": day_n, "id": id})
	while lg.size() > 30:
		lg.pop_front()
	var vals: Dictionary = w.call("values") if w != null else {}
	vals["hora_ev"] = World.hhmm(m)
	var bpid: String = str(p.get("pid", ""))
	if bpid != "":
		vals["pessoa"] = str(G.person(bpid)["name"])
	p["vals"] = vals
	var toast: String = _fill(str(e["toast"]), vals)
	var col: Color = Color("f43f5e") if str(e["fam"]) == "crise" else Color("38bdf8")
	day._toast(toast, col)
	lines.append("%s %s: %s" % [World.hhmm(m), e["name"], toast])
	Music.sting("crise" if str(e["fam"]) == "crise" else "evento")
	var intro: Dictionary = e.get("intro", {})
	if not intro.is_empty() and w != null:
		var who: String = str(w.call("who_of", str(intro["who"])))
		says.append({"at": float(m), "pid": who, "text": str(intro["say"]), "emote": "!"})
	var fx: Dictionary = e.get("fx", {})
	if fx.has("weather") and o.has_method("set_weather"):
		o.set_weather(str(fx["weather"]))
		_restore.append({"at": float(m) + float(r.randi_range(240, 420)), "what": "weather"})
	if fx.has("crowd"):
		o.crowd = float(fx["crowd"])
	if fx.has("decor") and o.has_method("set_decor"):
		o.set_decor(str(fx["decor"]))
	if fx.has("mood"):
		day.mood = clampf(day.mood + float(fx["mood"]), 0.0, 100.0)
	if fx.has("mood_rate"):
		day.mods["mood_rate"] = float(day.mods.get("mood_rate", 1.0)) * float(fx["mood_rate"])
	if fx.has("mods"):
		for k in fx["mods"]:
			day.mods[k] = float(day.mods.get(k, 1.0)) * float(fx["mods"][k])
	if fx.has("gather") and w != null:
		var g: Dictionary = fx["gather"]
		var who2: Variant = g.get("who", "team")
		var moved: Array = w.call("gather", float(m) + 1.0, float(g.get("dur", 15)), str(g["act"]), str(g.get("place", "copa")), who2, str(g.get("item", "")), bool(g.get("stagger", false)))
		if bool(g.get("sing", false)):
			for pid in moved:
				if pid != bpid:
					says.append({"at": float(m) + 6.0 + r.randf_range(0.0, 1.0), "pid": pid, "text": "Parabéns pra você!"})
			if bpid != "":
				says.append({"at": float(m) + 9.0, "pid": bpid, "text": "Ai, gente, obrigado(a)!", "emote": "coracao"})
		if str(g["act"]) == "pizza":
			for pid in moved:
				# cada um pega 1 a 3 fatias: linhas a mais na copa
				for k in r.randi_range(0, 2):
					w.call("_ins", "copa", ["hora", "pessoa_id", "item"], [World.hhmm(m + 3 + k * 4), pid, "pizza"])
	if fx.has("pc_off") or fx.has("power_off"):
		var mins: float = float(fx.get("power_off", fx.get("pc_off", 0)))
		day.mods["pc_off_until"] = float(m) + mins
		if day.in_pc:
			day.leave_pc()
		if fx.has("power_off"):
			if o.has_method("set_power"):
				o.set_power(false)
			for t in day.tasks:
				if str(t["status"]) == "aberto" and t.has("deadline"):
					t["deadline"] = minf(float(t["deadline"]) + mins, day.end_min())
		_restore.append({"at": float(m) + mins, "what": "power"})
	if fx.has("alarm"):
		Sfx.play("error", 0.7)
	if bool(fx.get("audit", false)):
		_audit = true
	if fx.has("guest"):
		_guest(fx["guest"], m)
	if bool(fx.get("dup_sale", false)) and w != null:
		vals["cliente"] = str(w.call("dup_sale"))
	if fx.has("extra_tasks"):
		for k in int(fx["extra_tasks"]):
			if w != null and Unlocks.has("predio"):
				w.world_slots.append({"at": float(m) + 30.0 + k * 70.0, "done": false})
			else:
				_company_task({}, p, float(m) + 30.0 + k * 70.0)
	if fx.has("server_down"):
		server_down = true
	if id == "servidor":
		server_down = true
		_restore.append({"at": float(m) + 22.0, "what": "server"})
		var sp: Dictionary = o.spot(["server"])
		vals["andar_ev"] = int(sp.get("floor", 0))
	if bool(fx.get("audit_report", false)):
		var ok: bool = bool(sv["flags"].get("auditoria_ok", false))
		var msg: String = "Relatório da auditoria: tudo em ordem. A diretoria agradece." if ok else "Relatório da auditoria: achou falhas. O chefe ficou de cara feia."
		day._toast(msg, UI.GREEN if ok else UI.AMBER)
		lines.append(msg)
		if ok:
			day.add_rep(4.0, "auditoria")
			day.mood = minf(100.0, day.mood + 5.0)
		else:
			day.mood = maxf(0.0, day.mood - 5.0)
	var tk: Dictionary = e.get("task", {})
	if not tk.is_empty() and float(tk.get("delay", 0)) >= 0.0:
		task_q.append({"at": float(m) + float(tk.get("delay", 0)), "ev": p, "spec": tk})


func _undo(what: String) -> void:
	var o: Office = day.office
	match what:
		"weather":
			if o.has_method("set_weather"):
				o.set_weather("nublado")
			o.crowd = maxf(o.crowd, 0.8)
		"power":
			day.mods.erase("pc_off_until")
			if o.has_method("set_power"):
				o.set_power(true)
			day._toast("Voltou! O computador já liga.", UI.GREEN)
		"server":
			server_down = false
			day._toast("Servidor de volta.", UI.GREEN)
		"guest":
			pass


func _guest(g: Dictionary, m: int) -> void:
	var o: Office = day.office
	var key: String = str(g["key"])
	G.PEOPLE[key] = {"name": str(g["name"]), "role": str(g["role"]), "look": key, "fem": key == "auditor",
		"trait": "focado", "color": Color("e2e8f0"), "guest": true}
	var dur: float = float(g.get("dur", 40))
	var floors: Array = []
	for pid in o.homes:
		var f: int = int(o.homes[pid]["floor"])
		if not floors.has(f):
			floors.append(f)
	floors.sort()
	var per: float = maxf(6.0, dur / maxf(1.0, float(floors.size())))
	var steps: Array = [{"at": 0.0, "act": "fora", "dur": 0.0, "with": [], "item": "", "place": "", "floor": 0}]
	var t: float = float(m) + 1.0
	for f in floors:
		steps.append({"at": t, "act": "visita", "dur": per, "with": [], "item": "", "place": "", "floor": f, "x": r.randf_range(80.0, o.W - o.LIFT_W - 60.0), "talk": true})
		t += per
	steps.append({"at": t, "act": "sair", "dur": 0.0, "with": [], "item": "", "place": "", "floor": 0})
	o.add_guest(key, steps)
	# o chefe acompanha
	var boss: String = str(G.comp()["boss"])
	var w: Node = world()
	if w != null and w.steps.has(boss):
		var st: Array = w.steps[boss]
		for s in steps:
			if str(s["act"]) == "visita":
				st = Agenda.override(st, float(s["at"]), float(s["dur"]), "visita", "", "")
		st = w.call("_resolve", boss, st)
		for s in st:
			for s2 in steps:
				if str(s["act"]) == "visita" and str(s2["act"]) == "visita" and float(s["at"]) == float(s2["at"]):
					s["floor"] = int(s2["floor"])
					s["x"] = clampf(float(s2["x"]) + 20.0, 14.0, o.W - o.LIFT_W - 14.0)
					s["talk"] = true
		w.steps[boss] = st
		o.set_agenda(boss, st)
		o.agenda_cur[boss] = -1
	says.append({"at": float(m) + 3.0, "pid": key, "text": ["Então esse é o time. Muito bem.", "Bom dia! Só observando."][r.randi() % 2]})


# ---------------------------------------------------------------- tarefas dos eventos

func _fill(s: String, vals: Dictionary) -> String:
	var out: String = s
	for k in vals:
		out = out.replace("{" + str(k) + "}", str(vals[k]))
	return out


func _make_task(p: Dictionary, spec: Dictionary, m: int) -> void:
	var e: Dictionary = Events.by_id(str(p["id"]))
	var w: Node = world()
	var vals: Dictionary = p.get("vals", w.call("values") if w != null else {})
	var t: Dictionary = {}
	var gen: String = str(spec.get("gen", ""))
	if gen == "empresa":
		_company_task(spec, p, float(m) + 0.5)
		return
	if gen != "":
		var gg: Dictionary = Events.gen(gen, day.sql, r)
		if gg.is_empty():
			return
		day.sql.exec_write(str(gg["patch"]))
		day.sql.reload_schema()
		if day.pc != null and day.pc.has_method("refresh_schema"):
			day.pc.call("refresh_schema")
		t = {"title": gg["title"], "msg": gg["msg"], "sol": gg["sol"], "hint": gg["hint"], "concept": gg["concept"]}
	else:
		if not Unlocks.has("predio"):
			return
		t = {"title": _fill(str(spec["title"]), vals), "msg": _fill(str(spec["msg"]), vals), "sol": _fill(str(spec["sol"]), vals),
			"hint": _fill(str(spec["hint"]), vals), "concept": str(spec.get("concept", "WHERE"))}
	var res: Dictionary = day.sql.run(str(t["sol"]))
	if not bool(res.get("ok", false)) or (res["rows"] as Array).is_empty():
		return
	t["id"] = "ev_" + str(e["id"]) + ("_" + gen if gen != "" else "")
	t["lvl"] = mini(int(spec.get("lvl", 1)), 2 if G.cargo_index(G.company) < 1 else 5)
	t["ordered"] = bool(spec.get("ordered", false))
	t["order_keys"] = null
	t["kind"] = "write"
	t["pay_mult"] = maxf(1.0, float(spec.get("pay", 1.0)))
	var who_tag: String = str(spec.get("who", (e.get("intro", {}) as Dictionary).get("who", "$boss")))
	t["from"] = str(w.call("who_of", who_tag)) if w != null else str(G.comp()["boss"])
	t["event"] = str(e["id"])
	var added: Dictionary = day.add_task(t, float(m) + 0.5)
	_ev_tasks[int(added["uid"])] = {"ev": str(e["id"]), "rep": float(spec.get("rep", 0))}


## Pedido da própria empresa (do JSON dela), com prefixo e pagamento do evento.
func _company_task(spec: Dictionary, p: Dictionary, at: float) -> void:
	var pool: Array = G.load_tasks(G.company)
	var cargo: int = G.cargo_index(G.company)
	var want: int = mini(int(G.comp().get("base_lvl", 1)) + cargo + int(spec.get("up", 0)), 5)
	var kind: String = str(spec.get("kind", "write"))
	var used: Array = []
	for t0 in day.tasks:
		used.append(str(t0.get("id", "")))
	var cands: Array = pool.filter(func(t: Dictionary) -> bool: return int(t["lvl"]) <= want and not used.has(str(t["id"])) and (kind == "write" or str(t.get("kind", "write")) == kind))
	if cands.is_empty():
		cands = pool.filter(func(t: Dictionary) -> bool: return int(t["lvl"]) <= want and not used.has(str(t["id"])))
	if cands.is_empty():
		return
	cands.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return int(a["lvl"]) > int(b["lvl"]))
	var t2: Dictionary = G.instantiate_task(cands[r.randi() % mini(3, cands.size())].duplicate(true))
	t2["title"] = str(spec.get("title_prefix", "")) + str(t2["title"])
	t2["pay_mult"] = maxf(1.0, float(spec.get("pay", 1.0)))
	var w: Node = world()
	if spec.has("who") and w != null:
		t2["from"] = str(w.call("who_of", str(spec["who"])))
	if bool(spec.get("favor", false)):
		t2["favor"] = true
	var e_id: String = str(p.get("id", ""))
	t2["event"] = e_id
	var added: Dictionary = day.add_task(t2, at)
	_ev_tasks[int(added["uid"])] = {"ev": e_id, "rep": float(spec.get("rep", 0))}


func on_deliver(t: Dictionary, res: Dictionary) -> void:
	if not bool(res.get("ok", false)):
		return
	var uid: int = int(t.get("uid", -1))
	var info: Dictionary = _ev_tasks.get(uid, {})
	if not info.is_empty():
		if float(info["rep"]) > 0.0:
			day.add_rep(float(info["rep"]), "evento")
		var sv: Dictionary = Events.save_data()
		if str(info["ev"]) == "ceo" and not bool(t.get("late", false)):
			sv["flags"]["ceo_ok"] = day_n
		lines.append("Você resolveu \"%s\"." % t["title"])
	if _audit and int(t["tries"]) == 1 and not t.get("favor", false):
		day.add_rep(3.0, "auditoria")
	var extra: float = 0.0
	var base: float = float(t.get("paid", 0.0))
	match card:
		"rascunho":
			if int(t.get("runs", 0)) == 0 and int(t["tries"]) == 1:
				extra = round(base * 0.3)
		"sem_atraso":
			if bool(t.get("late", false)):
				extra = -base
			else:
				extra = round(base * 0.25)
	if extra != 0.0:
		t["paid"] = base + extra
		day.earned += extra


func on_end(pre: Dictionary) -> void:
	var sv: Dictionary = Events.save_data()
	var grade: String = str(pre.get("grade", "C"))
	if card == "aposta":
		if grade in ["S", "A"]:
			var b: float = float(G.comp()["pay"]) * (1.5 if grade == "S" else 0.7)
			day.earned += b
			lines.append("Aposta do chefe: nota %s, bônus dobrado (+R$ %d)." % [grade, int(b)])
		elif grade in ["C", "D"]:
			day.add_rep(-10.0)
			lines.append("Aposta do chefe: nota %s, -10 de reputação." % grade)
	if card != "":
		lines.push_front("Carta do dia: %s." % _card_name(card))
	if fired_ids.has("auditoria"):
		sv["flags"]["auditoria_ok"] = grade in ["S", "A", "B"]
	# cadeias para os próximos dias
	for id in fired_ids:
		for ch in Events.by_id(id).get("chain", []):
			var cond: String = str(ch.get("if", ""))
			if cond != "" and int(sv["flags"].get(cond, -1)) != day_n:
				continue
			sv["pending"].append({"id": str(ch["id"]), "day": day_n + 1 + int(ch.get("in", 1)) - 1})


func report_lines() -> Array:
	return lines
