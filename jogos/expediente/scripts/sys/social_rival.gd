extends DaySystem
## Leva F · rival de promoção (placar da semana, duelo de pedido opcional) e arbitragem:
## dois colegas discordam de um número e você escreve a consulta que decide.

var duel_t: Dictionary = {}
var arb_done: bool = false
var notes: Array = []


func _init() -> void:
	order = 50


func rival() -> Dictionary:
	return G.ensure_car(G.company, "rival", {})


func on_start() -> void:
	if not Unlocks.has("rival"):
		return
	var rv: Dictionary = rival()
	var team: Array = SocialKit.team_here(day, [str(G.comp()["boss"])])
	if team.is_empty():
		return
	if not team.has(str(rv.get("pid", ""))):
		team.sort_custom(func(a: String, b: String) -> bool: return abs(Talk.skill_of(str(G.person(a)["role"])) - 3) < abs(Talk.skill_of(str(G.person(b)["role"])) - 3))
		rv["pid"] = team[0]
		rv["week"] = -1
		rv["wins"] = 0
		rv["losses"] = 0
	var wk: int = Life.day_index() / 7
	if int(rv.get("week", -1)) != wk:
		if int(rv.get("week", -1)) >= 0:
			var me: int = int(rv.get("me", 0))
			var them: int = int(rv.get("them", 0))
			if me != them:
				rv["wins" if me > them else "losses"] = int(rv.get("wins" if me > them else "losses", 0)) + 1
			Inbox.group(str(rv["pid"]), "Semana passada: %d x %d. %s" % [them, me, "Essa foi minha!" if them > me else "Essa semana eu viro."])
		rv["week"] = wk
		rv["me"] = 0
		rv["them"] = 0


func _skill() -> int:
	return Talk.skill_of(str(G.person(str(rival().get("pid", ""))).get("role", "")))


func on_minute(m: int) -> void:
	var rv: Dictionary = rival()
	if not rv.is_empty() and str(rv.get("pid", "")) != "" and Unlocks.has("rival"):
		if m > 560 and m % 30 == 0 and randf() < 0.15 + 0.05 * _skill():
			rv["them"] = int(rv.get("them", 0)) + 1
			if randf() < 0.3:
				day.office.say(str(rv["pid"]), "ENTREGUEI!", 2.0)
		if m == 720 or m == 1020:
			day._toast("Placar da semana: você %d x %d %s" % [int(rv.get("me", 0)), int(rv.get("them", 0)), G.person(str(rv["pid"]))["name"]], Color("fbbf24"))
	# duelo: o rival termina no tempo dele
	if not duel_t.is_empty() and str(duel_t.get("status", "")) == "aberto" and not duel_t.get("duel_lost", false) and float(m) >= float(duel_t.get("rival_at", 99999.0)):
		duel_t["duel_lost"] = true
		rv["them"] = int(rv.get("them", 0)) + 1
		rv["losses"] = int(rv.get("losses", 0))
		day._toast("%s entregou o duelo primeiro. Ainda dá pra terminar o seu." % G.person(str(duel_t["from"]))["name"], UI.AMBER)
		day.office.say(str(duel_t["from"]), "GANHEI!", 2.5)
	# briga por um número
	if not arb_done and m >= 630 and m <= 960 and m % 15 == 0 and Unlocks.has("arbitro") and randf() < 0.12:
		if day.open_tasks().size() <= 2 and day.visit_queue.is_empty():
			spawn_dispute()


func on_deliver(t: Dictionary, res: Dictionary) -> void:
	if not res.get("ok", false):
		return
	var rv: Dictionary = rival()
	var social: String = str(t.get("social", ""))
	if social == "duelo":
		var pid: String = str(t["from"])
		G.add_aff(pid, -9.0)  # o favor já deu +12; duelo vale +3
		if t.get("duel_lost", false):
			res["say"] = "Chegou depois de mim, mas tá certo. Na próxima!"
		else:
			var bonus: float = round(day.task_pay(t) * 0.6)
			day.earned += bonus
			day.add_rep(4.0, "duelo")
			rv["me"] = int(rv.get("me", 0)) + 1
			SocialMem.note(pid, "duelo", str(t["title"]))
			SocialRumors.spawn("me", 1.5, "você ganhou o duelo da %s" % G.person(pid)["name"], [pid], "duelo")
			res["say"] = "Você ganhou o duelo! +%s  (%s fez cara feia, mas riu.)" % [G.money_str(bonus), G.person(pid)["name"]]
			notes.append("Ganhou o duelo contra %s." % G.person(pid)["name"])
		return
	if social == "arbitro":
		var a: Dictionary = t.get("arb", {})
		var wa: String = str(a.get("a", ""))
		var wb: String = str(a.get("b", ""))
		var win: String = str(a.get("right", ""))
		G.add_aff(wa, 4.0)
		G.add_aff(wb, 4.0)
		G.add_aff(win, 2.0)
		SocialMem.note(wa, "arbitro", str(t["title"]))
		SocialMem.note(wb, "arbitro", str(t["title"]))
		SocialRumors.spawn("me", 2.0, "você resolveu a briga de %s e %s com SQL" % [G.person(wa)["name"], G.person(wb)["name"]], [wa, wb], "arb")
		res["say"] = "Deu %s. %s estava certo(a)! Briga encerrada." % [str(a.get("num", "")), G.person(win)["name"]]
		day.office.emote(win, "coracao")
		notes.append("Resolveu a briga de %s e %s: deu %s." % [G.person(wa)["name"], G.person(wb)["name"], str(a.get("num", ""))])
		return
	if not t.get("favor", false) and not t.get("delegated", false) and not rv.is_empty():
		rv["me"] = int(rv.get("me", 0)) + 1


func social_options(pid: String) -> Array:
	var rv: Dictionary = rival()
	if rv.is_empty() or str(rv.get("pid", "")) != pid:
		return []
	var out: Array = [{"id": "placar", "t": "Placar da semana"}]
	if duel_t.is_empty() and not day.used.has("duelo") and day.open_tasks().size() <= 2:
		out.append({"id": "duelo", "t": "Duelo? Mesmo pedido, quem entregar primeiro"})
	return out


func on_social_pick(pid: String, id: String) -> void:
	var rv: Dictionary = rival()
	match id:
		"placar":
			var me: int = int(rv.get("me", 0))
			var them: int = int(rv.get("them", 0))
			var s: String = "Essa semana: você %d, eu %d. " % [me, them]
			s += "Tô na frente. A promoção é minha." if them > me else ("Empatado. Por enquanto." if them == me else "Você tá na frente... por enquanto.")
			day._social_show(s)
		"duelo":
			day.used["duelo"] = true
			var t: Dictionary = start_duel(pid)
			if t.is_empty():
				day._social_show("Hoje não tem pedido bom pra duelo. Amanhã!")
			else:
				day._social_show("Valendo! Mandei no seu chat. Eu termino em uns %d minutos." % int(float(t["rival_at"]) - day.minute))


func start_duel(pid: String) -> Dictionary:
	var c: Array = SocialKit.pool(["write"], SocialKit.today_ids(day))
	if c.is_empty():
		return {}
	var t: Dictionary = c[0]
	t["title"] = "Duelo: " + str(t["title"])
	t["from"] = pid
	t["favor"] = true
	t["social"] = "duelo"
	var mins: float = randf_range(22.0, 45.0) * (1.0 + 0.25 * int(t["lvl"])) * (1.25 - 0.08 * _skill())
	t["rival_at"] = day.minute + mins
	t["msg"] = "Duelo! O mesmo pedido pra nós dois, quem entregar primeiro ganha. " + str(t["msg"])
	duel_t = day.add_task(t, day.minute, "chat")
	return duel_t


## Dois colegas brigam por um número; o pedido é escrever a consulta que decide.
func spawn_dispute() -> Dictionary:
	var team: Array = SocialKit.team_here(day)
	if team.size() < 2:
		return {}
	team.shuffle()
	var a: String = team[0]
	var b: String = team[1]
	if day.office.visitor_id == a:
		var tmp: String = a
		a = b
		b = tmp
	for c in SocialKit.pool(["write"], SocialKit.today_ids(day)).slice(0, 20):
		var want: float = SocialBugs.single_number(day.sql.run(str(c["sol"])))
		if is_nan(want):
			continue
		var bk: Dictionary = SocialBugs.break_sql(str(c["sol"]), day.sql, str(G.person(b).get("trait", "")))
		if bk.is_empty():
			continue
		var wrong: float = SocialBugs.single_number(bk["bad"])
		if is_nan(wrong) or abs(wrong - want) < 0.005:
			continue
		arb_done = true
		var a_right: bool = randf() < 0.5
		var na: String = SocialBugs.num_str(want if a_right else wrong)
		var nb: String = SocialBugs.num_str(wrong if a_right else want)
		var t: Dictionary = c.duplicate(true)
		t["from"] = a
		t["title"] = "Quem tá certo?"
		t["msg"] = "Eu digo %s, %s diz %s. Escreve a consulta que decide: %s" % [na, G.person(b)["name"], nb, str(c["msg"])]
		t["favor"] = true
		t["social"] = "arbitro"
		t["arb"] = {"a": a, "b": b, "right": a if a_right else b, "num": SocialBugs.num_str(want)}
		day.office.say(a, "DÁ %s!" % na, 3.0)
		day.office.emote(b, "raiva")
		day.get_tree().create_timer(1.6).timeout.connect(func() -> void:
			if is_instance_valid(day) and day.office:
				day.office.say(b, "NÃO! DÁ %s!" % nb, 3.0))
		Inbox.group(a, "Quem tem razão: %s ou %s? Vou pedir pra alguém rodar a consulta." % [na, nb])
		return day.add_task(t, day.minute + 2.0, "pessoa")
	return {}


func on_end(_r: Dictionary) -> void:
	var rv: Dictionary = rival()
	if not rv.is_empty() and str(rv.get("pid", "")) != "" and Unlocks.has("rival"):
		notes.append("Placar da semana com %s: você %d x %d." % [G.person(str(rv["pid"]))["name"], int(rv.get("me", 0)), int(rv.get("them", 0))])
	if not notes.is_empty():
		day.report_extra.append({"title": "Rival e brigas", "lines": notes})
