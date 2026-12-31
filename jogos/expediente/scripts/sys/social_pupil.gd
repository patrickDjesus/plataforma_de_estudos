extends DaySystem
## Leva F · aprendiz (Unlocks "aprendiz", Pleno+): um estagiário senta do lado e traz dúvidas
## ("O que esse SELECT devolve?", "Onde está o erro?"). Melhora com o que você ensina; no nível 5
## é contratado (+reputação). career.pupil = {pid, lvl, xp, lessons, hired}

const TIMES: Array = [630, 900]

var lessons_today: int = 0
var _want: bool = false
var _busy: bool = false


func _init() -> void:
	order = 60


func pupil() -> Dictionary:
	return G.ensure_car(G.company, "pupil", {})


func active() -> bool:
	return Unlocks.has("aprendiz") and G.cargo_index(G.company) >= 2 or G.save.get("settings", {}).get("all_unlocked", false)


func on_start() -> void:
	if not active():
		return
	var pu: Dictionary = pupil()
	if str(pu.get("pid", "")) == "" or not day.office.people.has(str(pu["pid"])):
		var pid: String = _choose()
		if pid == "":
			return
		var first: bool = str(pu.get("pid", "")) == ""
		pu["pid"] = pid
		pu["lvl"] = 1
		pu["xp"] = 0
		pu["lessons"] = 0
		if first:
			day.get_tree().create_timer(3.0).timeout.connect(func() -> void:
				if is_instance_valid(day):
					day._toast("Novo: %s é seu aprendiz. Vai passar na sua mesa com dúvidas." % G.person(pid)["name"], Color("34d399")))


## mesa extra mais perto da sua (no mesmo andar)
func _choose() -> String:
	var o: Office = day.office
	var best: String = ""
	var bd: float = INF
	for id in o.extras:
		var h: Dictionary = o.homes.get(id, {})
		if h.is_empty():
			continue
		var d: float = abs(float(h["x"]) - float(o.player_desk["x"])) + (0.0 if int(h["floor"]) == int(o.player_desk["floor"]) else 1000.0)
		if d < bd:
			bd = d
			best = id
	if best == "":
		# empresa sem mesa extra: o colega de cargo mais simples vira o aprendiz
		var team: Array = SocialKit.team_here(day, [str(G.comp()["boss"]), str(G.career(G.company).get("rival", {}).get("pid", ""))])
		if team.is_empty():
			team = SocialKit.team_here(day, [str(G.comp()["boss"])])
		team.sort_custom(func(a: String, b: String) -> bool: return Talk.skill_of(str(G.person(a)["role"])) < Talk.skill_of(str(G.person(b)["role"])))
		if not team.is_empty():
			best = team[0]
	return best


func on_minute(m: int) -> void:
	if not active() or lessons_today >= TIMES.size():
		return
	if m >= int(TIMES[lessons_today]) and m < 1020:
		_want = true


func _process(_delta: float) -> void:
	if not _want or _busy or day == null or day.over or not SocialModal.can_open(day):
		return
	_want = false
	lesson()


func lesson() -> SocialModal:
	var pu: Dictionary = pupil()
	var pid: String = str(pu.get("pid", ""))
	if pid == "" or not day.office.people.has(pid):
		return null
	var q: Dictionary = _make_question(int(pu.get("lvl", 1)))
	if q.is_empty():
		return null
	lessons_today += 1
	SocialKit.walk_to_desk(day, pid, 24.0)
	var m: SocialModal = SocialModal.open(day, pid)
	_busy = true
	m.closed.connect(func() -> void:
		_busy = false
		SocialKit.send_home(day, pid))
	var hello: Array = ["Com licença... posso te perguntar uma coisa?", "Oi! Travei numa coisa de novo.", "Você tem 2 minutos? Prometo que é rápido.", "Fiz a lição de casa! Olha só.", "Essa eu quase sei. Confere comigo?"]
	var lv: int = clampi(int(pu.get("lvl", 1)) - 1, 0, hello.size() - 1)
	var opts: Array = []
	for i in (q["opts"] as Array).size():
		opts.append({"t": str(q["opts"][i]), "cb": _answer.bind(m, pid, q, i)})
	m.set_body(SocialKit.code_block(str(q["sql"])))
	m.show_line(str(hello[lv]) + " " + str(q["q"]), opts, "duvida")
	return m


## Pergunta da lição: {q, sql, opts, right, why}
func _make_question(lvl: int) -> Dictionary:
	var cands: Array = SocialKit.pool(["write"]).slice(0, 16)
	var kinds: Array = ["devolve", "erro"]
	kinds.shuffle()
	for kind in kinds:
		for c in cands:
			var sol: String = str(c["sol"])
			if kind == "devolve":
				var r: Dictionary = day.sql.run(sol)
				if not r.get("ok", false):
					continue
				var n: int = (r["rows"] as Array).size()
				var wr: Array = []
				var bk: Dictionary = SocialBugs.break_sql(sol, day.sql, "piadista")
				if not bk.is_empty():
					wr.append("%d linha%s" % [(bk["bad"]["rows"] as Array).size(), "" if (bk["bad"]["rows"] as Array).size() == 1 else "s"])
				wr.append_array(["%d linhas" % (n + 3), "%d linha%s" % [max(1, n - 2), "" if max(1, n - 2) == 1 else "s"], "%d linhas" % (n * 2 + 1)])
				var right: String = "%d linha%s" % [n, "" if n == 1 else "s"]
				var o: Array = SocialKit.options3(right, wr)
				return {"q": "Quantas linhas esse SELECT devolve?", "sql": sol, "opts": o[0], "right": o[1], "why": "Devolve %s. (Roda no seu PC para conferir.)" % right}
			else:
				var bk2: Dictionary = SocialBugs.break_sql(sol, day.sql, ["ansioso", "focado", "piadista"][randi() % 3], bool(c.get("ordered", false)))
				if bk2.is_empty():
					continue
				var decoys: Array = []
				for v in SocialBugs.variants(sol):
					if str(v["kind"]) != str(bk2["kind"]):
						decoys.append(str(v["why"]))
				decoys.shuffle()
				decoys.append_array(["Faltou o ponto e vírgula no fim.", "Não pode escrever SQL em minúsculo.", "O SELECT tinha que vir depois do FROM."])
				var o2: Array = SocialKit.options3(str(bk2["why"]), decoys)
				return {"q": "O pedido era: \"%s\" Fiz assim e não bateu. Onde está o erro?" % str(c["msg"]).left(110), "sql": str(bk2["sql"]), "opts": o2[0], "right": o2[1], "why": str(bk2["why"])}
	return {}


func _answer(m: SocialModal, pid: String, q: Dictionary, i: int) -> void:
	var pu: Dictionary = pupil()
	var good: bool = i == int(q["right"])
	var lvl0: int = int(pu.get("lvl", 1))
	pu["xp"] = max(0, int(pu.get("xp", 0)) + (1 if good else -1))
	pu["lessons"] = int(pu.get("lessons", 0)) + 1
	pu["lvl"] = clampi(1 + int(pu["xp"]) / 3, 1, 5)
	m.clear_body()
	if not good:
		m.show_line("Ah, então é assim? Vou usar sempre!  (Na verdade: %s)" % q["why"], [], "triste")
		return
	G.add_aff(pid, 3.0)
	if int(pu["lvl"]) >= 5 and not pu.get("hired", false):
		pu["hired"] = true
		day.add_rep(10.0, "aprendiz contratado")
		SocialMem.note(str(G.comp()["boss"]), "aprendiz")
		SocialRumors.spawn("me", 3.0, "seu aprendiz %s foi contratado" % G.person(pid)["name"], [pid, str(G.comp()["boss"])], "contratado")
		m.show_line("Fui contratado(a)! O chefe disse que eu aprendi com a melhor pessoa daqui. Obrigado!", [], "feliz")
		day._toast("%s foi contratado(a)! +10 rep." % G.person(pid)["name"], Color("34d399"))
		pu["pid"] = ""
		return
	var up: String = "  (Subiu para o nível %d.)" % int(pu["lvl"]) if int(pu["lvl"]) > lvl0 else ""
	m.show_line(["Ahh, entendi! Valeu.", "Faz sentido! Anotei aqui.", "Agora eu vejo. Obrigado!"][randi() % 3] + " " + str(q["why"]) + up, [], "feliz")


func on_end(_r: Dictionary) -> void:
	var pu: Dictionary = pupil()
	if lessons_today > 0 and str(pu.get("pid", "")) != "":
		day.report_extra.append({"title": "Aprendiz", "lines": ["%s: nível %d/5 (%d lições)." % [G.person(str(pu["pid"]))["name"], int(pu.get("lvl", 1)), int(pu.get("lessons", 0))]]})
