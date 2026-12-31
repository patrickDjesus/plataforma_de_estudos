extends DaySystem
## Leva F · núcleo social: lembranças das entregas, fofoca que anda a cada hora, fama (prazo +10%),
## aniversários (Parabéns e bolo na copa às 16h), grupo da firma e a aba "Equipe" na pausa.

var bdays: Array = []  # quem faz aniversário hoje (ou no fim de semana, se hoje é sexta)
var first_today: int = 0
var cake_done: bool = false
var cake_people: Array = []
var notes: Array = []  # linhas para o relatório


func _init() -> void:
	order = 40


func on_start() -> void:
	var car: Dictionary = G.career(G.company)
	G.ensure_car(G.company, "mem", {})
	G.ensure_car(G.company, "rumors", [])
	G.ensure_car(G.company, "soc", {})
	# fama: boa = prazos 10% maiores
	var fk: String = SocialRumors.fame_kind(day.office)
	if fk == "boa":
		day.mods["deadline"] = float(day.mods.get("deadline", 1.0)) * 1.1
		notes.append("Fama boa no escritório: prazos 10% maiores hoje.")
	elif fk == "ruim":
		notes.append("Fama ruim: tem gente que não aceita pegar pedido seu.")
	_find_bdays()
	_group_morning()
	Bus.world_log.connect(_on_world)
	if not bdays.is_empty():
		var who: String = str(G.person(bdays[0])["name"])
		day.get_tree().create_timer(2.5).timeout.connect(func() -> void:
			if is_instance_valid(day):
				day._toast("Hoje é aniversário de %s! Bolo às 16h na copa." % who, Color("f472b6")))
	car["soc_last"] = int(car.get("days", 0))


func _people() -> Array:
	return SocialRumors.people(day.office)


func _find_bdays() -> void:
	var dates: Array = [Life.date_dict(0)]
	if Life.weekday() == 4:
		dates.append(Life.date_dict(1))
		dates.append(Life.date_dict(2))
	for pid in _people():
		var pd: Dictionary = G.person(pid)
		for d in dates:
			if Persona.bday_on(pd, d):
				bdays.append(pid)
				break
	# forçado pelo teste
	if G.save.get("settings", {}).has("force_bday"):
		var f: String = str(G.save["settings"]["force_bday"])
		if not bdays.has(f):
			bdays.append(f)


func _group_morning() -> void:
	var team: Array = SocialKit.team_here(day)
	if team.is_empty():
		return
	var msgs: Array = []
	var today: int = int(G.career(G.company).get("days", 0))
	for pid in team:
		for e in SocialMem.of(pid):
			if int(e.get("d", -1)) != today - 1:
				continue
			match str(e.get("k", "")):
				"entrega":
					msgs.append([pid, "Valeu pelo \"%s\" de ontem! Ficou certinho." % e.get("x", "")])
				"salvou":
					msgs.append([pid, "Bom dia, gente! Ontem aprendi muito com uma pessoa aqui."])
				"arbitro":
					msgs.append([pid, "Discussão encerrada com SQL. Recomendo."])
			break
	for pid in bdays:
		var fest: String = _festeiro(team)
		msgs.append([fest, "HOJE É ANIVERSÁRIO DE %s! Bolo às 16h na copa." % str(G.person(pid)["name"]).to_upper()])
	for r in SocialRumors.list():
		if str(r["about"]) == "me" and int(r.get("d", -9)) == today - 1:
			var fofo: String = _festeiro(team, "fofoqueiro")
			msgs.append([fofo, "Alguém confirma se é verdade que %s?" % r["txt"]])
			break
	if msgs.size() < 2:
		var pid2: String = team[randi() % team.size()]
		msgs.append([pid2, Talk.line(str(G.person(pid2).get("trait", "piadista")), 540.0, str(G.person(team[0])["name"]))])
	for m in msgs.slice(0, 4):
		Inbox.group(str(m[0]), str(m[1]))


func _festeiro(team: Array, tr: String = "festeiro") -> String:
	for pid in team:
		if str(G.person(pid).get("trait", "")) == tr:
			return pid
	return team[randi() % team.size()]


func _on_world(kind: String, data: Dictionary) -> void:
	# acontecimento do prédio (evento, história, mistério) vira boato sobre o "mundo"
	if not is_instance_valid(day) or kind in ["group", "mail"]:
		return
	var txt: String = str(data.get("rumor", data.get("text", data.get("title", ""))))
	if txt == "" or txt.length() > 90 or not kind in ["evento", "event", "historia", "misterio", "rumor"]:
		return
	var ppl: Array = _people()
	if ppl.is_empty():
		return
	SocialRumors.spawn("mundo", 0.0, txt.to_lower().left(1) + txt.substr(1), [ppl[randi() % ppl.size()]], "mundo:" + txt)


func on_minute(m: int) -> void:
	if m > 540 and m % 60 == 0:
		var ev: Array = SocialRumors.spread(day.office)
		var shown: int = 0
		for e in ev:
			if shown >= 2:
				break
			shown += 1
			day.office.say(str(e[0]), ["PSIU...", "SABIA?", "OLHA SÓ..."][randi() % 3], 2.0)
			day.office.emote(str(e[1]), "!")
	if m == 960 and not bdays.is_empty() and not cake_done:
		_cake()
	if m == 1000 and cake_done:
		for pid in cake_people:
			SocialKit.send_home(day, pid)


func _cake() -> void:
	cake_done = true
	var o: Office = day.office
	var f: int = o.floor_of_kind(["coffee", "cooler", "vending"])
	var x: float = o.prop_x(f, ["coffee", "cooler", "vending"])
	var b: String = bdays[0]
	var group: Array = [b]
	for pid in SocialKit.team_here(day, [b]):
		if group.size() >= 5 or o.visitor_id == pid:
			continue
		group.append(pid)
	var i: int = 0
	for pid in group:
		var p: Pawn = o.people.get(pid)
		if p == null:
			continue
		var my: int = o._go(p, f, x + (i - 2) * 14.0)
		cake_people.append(pid)
		var bd: String = b
		o._after_trip(p, my, func() -> void:
			if pid == bd:
				o.say(pid, "OBRIGADO!", 3.0)
				o.emote(pid, "coracao")
			else:
				o.say(pid, "PARABÉNS!", 2.5))
		i += 1
	day._toast("Bolo na copa para %s! Passe lá e dê parabéns (E perto dele)." % G.person(b)["name"], Color("f472b6"))
	Inbox.group(_festeiro(SocialKit.team_here(day)), "Bolo na copa AGORA! Corre que é de brigadeiro.")


func on_deliver(t: Dictionary, res: Dictionary) -> void:
	if not res.get("ok", false):
		return
	var from: String = str(t.get("from", ""))
	var title: String = str(t.get("title", ""))
	if t.get("favor", false):
		if str(t.get("social", "")) == "":
			SocialMem.note(from, "favor", title)
		return
	if bool(t.get("late", false)):
		SocialMem.note(from, "atraso", title)
		SocialRumors.spawn("me", -2.0, "você atrasou o pedido de %s" % G.person(from)["name"], [from], "atraso:" + from)
	elif int(t.get("tries", 0)) == 1:
		SocialMem.note(from, "entrega", title, str(t.get("concept", "")))
		first_today += 1
		if first_today == 3:
			SocialRumors.spawn("me", 2.0, "você entregou três de primeira hoje", [from, str(G.comp()["boss"])], "tres")


func social_options(pid: String) -> Array:
	var out: Array = []
	if bdays.has(pid) and not day.used.has("parabens:" + pid):
		out.append({"id": "parabens", "t": "Parabéns pelo aniversário!"})
	return out


func on_social_pick(pid: String, id: String) -> void:
	if id == "parabens":
		day.used["parabens:" + pid] = true
		var tr: String = str(G.person(pid).get("trait", ""))
		day._spend_time(2.0)
		day._gain(pid, 10.0 if tr == "festeiro" else 6.0)
		SocialMem.note(pid, "parabens")
		SocialRumors.spawn("me", 1.0, "você lembrou do aniversário de %s" % G.person(pid)["name"], [pid], "parabens:" + pid)
		notes.append("Deu parabéns para %s." % G.person(pid)["name"])
		SocialUI.next_expr[pid] = "feliz"
		day.office.emote(pid, "coracao")
		day._social_show(["Você lembrou! Que alegria. Pega um pedaço de bolo depois.", "Ahhh, obrigado(a)! Ninguém tinha falado ainda.", "Valeu! Mais um ano de SELECT na conta."][randi() % 3])


func on_end(_r: Dictionary) -> void:
	var lines: Array = notes.duplicate()
	var tl: Array = SocialRumors.titles()
	if not tl.is_empty():
		lines.append("O pessoal te chama de: " + ", ".join(tl.slice(0, 2)))
	var f: float = SocialRumors.fame(day.office)
	if abs(f) >= 1.0:
		lines.append("Fama no escritório: %s" % ("boa" if f > 0 else "ruim"))
	var about: int = 0
	for r in SocialRumors.list():
		if str(r["about"]) == "me" and int(r.get("d", -9)) == int(G.career(G.company).get("days", 0)):
			about += 1
	if about > 0:
		lines.append("%d boato%s novo%s sobre você correndo pelo prédio." % [about, "" if about == 1 else "s", "" if about == 1 else "s"])
	if not lines.is_empty():
		day.report_extra.append({"title": "Vida no escritório", "lines": lines})


func pause_tabs() -> Array:
	return [{"title": "Equipe", "build": func() -> Control: return _team_tab()}]


class TeamTab extends VBoxContainer:
	var sys: Node

	func refresh() -> void:
		for c in get_children():
			c.queue_free()
		add_child(UI.label("Equipe", 34, Color.WHITE, G.font_title))
		var f: float = SocialRumors.fame(sys.day.office)
		var fk: String = SocialRumors.fame_kind(sys.day.office)
		var fl: String = {"boa": "Boa (prazos 10% maiores)", "ruim": "Ruim (tem gente que não pega pedido seu)", "": "Neutra"}[fk]
		add_child(UI.label("Fama: %s  (%+.1f)" % [fl, f], 16, Color("c4b5fd"), G.font_bold))
		var tl: Array = SocialRumors.titles()
		if not tl.is_empty():
			add_child(UI.label("Te chamam de: " + ", ".join(tl), 15, UI.MUTED))
		var rv: Dictionary = G.career(G.company).get("rival", {})
		if not rv.is_empty() and G.person(str(rv.get("pid", ""))).has("name"):
			add_child(UI.label("Rival da semana: %s  ·  você %d x %d" % [G.person(str(rv["pid"]))["name"], int(rv.get("me", 0)), int(rv.get("them", 0))], 16, Color("fbbf24"), G.font_bold))
		var pu: Dictionary = G.career(G.company).get("pupil", {})
		if not pu.is_empty() and str(pu.get("pid", "")) != "":
			add_child(UI.label("Aprendiz: %s  ·  nível %d/5" % [G.person(str(pu["pid"]))["name"], int(pu.get("lvl", 1))], 16, Color("34d399"), G.font_bold))
		add_child(UI.label("Pessoas", 14, UI.MUTED, G.font_bold))
		for pid in SocialKit.team_here(sys.day):
			var row: HBoxContainer = UI.hbox(10)
			row.add_child(UI.avatar(pid, 34))
			var pd: Dictionary = G.person(pid)
			var sc: Array = G.career(G.company).get("scenes", {}).get(pid, [])
			var b: String = "  ·  faz aniversário %s" % Persona.bday_text(pd) if SocialMem.of(pid).size() >= 0 and (G.career(G.company)["know"].get(pid, []) as Array).has("aniver") else ""
			row.add_child(UI.label("%s  %s %s  ·  %d cena%s%s" % [pd["name"], Talk.hearts(G.aff(pid)), Talk.LEVELS[Talk.level(G.aff(pid))], sc.size(), "" if sc.size() == 1 else "s", b], 15, UI.TEXT))
			add_child(row)
		var shown: int = 0
		for r in SocialRumors.list():
			if str(r["about"]) != "me" or shown >= 3:
				continue
			if shown == 0:
				add_child(UI.label("Boatos sobre você", 14, UI.MUTED, G.font_bold))
			shown += 1
			add_child(UI.wrap_label("\"%s\"  ·  %d sabem" % [r["txt"], (r["knows"] as Array).size()], 15, Color("fca5a5") if float(r["val"]) < 0 else Color("86efac")))


func _team_tab() -> Control:
	var t: TeamTab = TeamTab.new()
	t.sys = self
	t.add_theme_constant_override("separation", 8)
	t.refresh()
	return t
