extends DaySystem
## [v194] Diversão e tensão: dia temático (cada dia da semana um assunto), cliente difícil (pedido vago),
## corrida do dia com o rival de mesa e temporadas da firma (Black Friday, fechamento, auditoria).

const THEMES: Array = [
	{"name": "Datas", "c": ["datas"]},
	{"name": "Filtros", "c": ["where", "and_or", "in", "like", "is_null", "distinct"]},
	{"name": "JOINs", "c": ["join", "left_join", "anti_join", "self_join"]},
	{"name": "Agrupar", "c": ["agg", "count_distinct", "group_by", "having"]},
	{"name": "Livre", "c": []},
]
const SEASONS: Dictionary = {
	"blackfriday": {"name": "Black Friday da firma", "sub": "Mais pedidos, prazos curtos, salário +25%.", "color": Color("f43f5e")},
	"fechamento": {"name": "Fechamento do mês", "sub": "Tudo é data e soma. Salário +15%.", "color": Color("f59e0b")},
	"auditoria": {"name": "Auditoria externa", "sub": "Paga +30%, mas cada devolução tira reputação.", "color": Color("38bdf8")},
}

var rng: RandomNumberGenerator = RandomNumberGenerator.new()
var theme: Dictionary = {}
var season: String = ""
var before: Dictionary = {}
# corrida
var rival_pid: String = ""
var race_me: int = 0
var race_them: int = 0
var race_next: float = -1.0
var race_gap: float = 60.0
var race_box: PanelContainer
var race_l: Label


func _init() -> void:
	order = 15


func on_start() -> void:
	rng.seed = hash("%s_%d_div" % [G.company, int(G.save.get("days", 0))])
	if Modes.active_id() != "" or bool(day.get_meta("tutorial", false)):
		return
	season = _season()
	var fresh: bool = day.restored.is_empty()
	if Unlocks.has("tema_dia"):
		var wd: int = Life.weekday()
		theme = THEMES[clampi(wd, 0, THEMES.size() - 1)] if wd < 5 else {}
		if season == "fechamento":
			theme = {"name": "Fechamento", "c": ["datas", "agg", "group_by"]}
		if fresh and not (theme.get("c", []) as Array).is_empty():
			_swap_theme(theme)
		for c in theme.get("c", []):
			before[c] = Mastery.strength(str(c))
	if fresh:
		_apply_season()
		if Unlocks.has("cliente_dificil") and rng.randf() < 0.45:
			_make_vague()
	_setup_race()
	if fresh:
		_announce()


func _season() -> String:
	if not Unlocks.has("temporada"):
		return ""
	var wk: int = Life.day_index() / 7
	return ["", "blackfriday", "", "fechamento", "", "auditoria"][wk % 6]


func _announce() -> void:
	var parts: Array = []
	if season != "":
		parts.append(str(SEASONS[season]["name"]))
	if not theme.is_empty() and str(theme["name"]) != "Livre":
		parts.append("Dia de " + str(theme["name"]))
	if parts.is_empty():
		return
	await get_tree().create_timer(1.6).timeout
	if not is_instance_valid(day):
		return
	if season != "":
		Juice.spotlight(str(SEASONS[season]["name"]).to_upper(), str(SEASONS[season]["sub"]))
		Sfx.play("drum_roll")
	if not theme.is_empty() and str(theme["name"]) != "Livre":
		day._toast("Hoje é dia de %s: os pedidos puxam esse assunto." % theme["name"], Color("a78bfa"))


# ---------------------------------------------------------------- dia temático

func _theme_of(t: Dictionary, cs: Array) -> bool:
	for tag in Concepts.tags_of(t):
		if cs.has(tag):
			return true
	return false


func _swap_theme(th: Dictionary) -> void:
	var cs: Array = th["c"]
	var cd: Dictionary = G.comp()
	var max_lvl: int = mini(int(cd["base_lvl"]) + G.cargo_index(G.company), int(cd.get("max_lvl", 5)))
	var ids: Array = day.tasks.map(func(t: Dictionary) -> String: return str(t.get("id", "")))
	var pool: Array = G.load_tasks(G.company).filter(func(t: Dictionary) -> bool:
		return int(t["lvl"]) <= max_lvl and not ids.has(str(t["id"])) and _theme_of(t, cs))
	pool.shuffle()
	var have: int = day.tasks.filter(func(t: Dictionary) -> bool: return _theme_of(t, cs)).size()
	var want: int = mini(3, day.tasks.size() - 1)
	for t in day.tasks:
		if have >= want or pool.is_empty():
			break
		if str(t.get("status", "")) != "futuro" or str(t.get("kind", "write")) != "write" or _theme_of(t, cs) or t.get("review", false) or t.has("story"):
			continue
		var nt: Dictionary = pool.pop_back()
		for k in ["uid", "status", "arrive_at", "hints", "free", "tries", "sql", "paid", "from", "via"]:
			nt[k] = t[k]
		nt["sql"] = ""
		nt["theme"] = th["name"]
		var i: int = day.tasks.find(t)
		day.tasks[i] = nt
		have += 1
	for t in day.tasks:
		if _theme_of(t, cs):
			t["theme"] = th["name"]


# ---------------------------------------------------------------- cliente difícil

func _make_vague() -> void:
	var cands: Array = day.tasks.filter(func(t: Dictionary) -> bool:
		return str(t.get("status", "")) == "futuro" and str(t.get("kind", "write")) == "write" and not t.has("story") and not t.get("review", false) and str(t.get("msg_en", "")) == "")
	if cands.size() < 2:
		return
	var t: Dictionary = cands[rng.randi_range(1, cands.size() - 1)]
	TaskExtras.make_vague(t, day.sql, rng)


func on_deliver(t: Dictionary, res: Dictionary) -> void:
	if t.get("vague", false):
		if res.get("ok", false):
			if int(t.get("asked", 0)) == 0:
				res["say"] = str(res.get("say", "")) + "  Adivinhou sem perguntar! +30%."
		elif int(t.get("asked", 0)) < 2 and not t.get("revealed", false) and res.has("cmp"):
			# errou: ele explica, mas o bônus de "sem perguntar" acabou
			t["revealed"] = true
			if int(t.get("asked", 0)) == 0:
				t["pay_mult"] = float(t.get("pay_mult", 1.0)) / 1.3
			if day.pc != null:
				day.pc.add_chat(str(t["from"]), "Não era isso! Eu queria: " + str(t.get("orig_msg", "")))
	if season == "auditoria" and not res.get("ok", false) and res.has("cmp"):
		day.add_rep(-3.0, "Auditoria")
	if res.get("ok", false) and str(t.get("status", "")) == "entregue" and not t.get("favor", false) and not t.get("delegated", false):
		race_me += 1
		_race_refresh()


# ---------------------------------------------------------------- temporadas

func _apply_season() -> void:
	match season:
		"blackfriday":
			day.mods["pay"] = float(day.mods.get("pay", 1.0)) * 1.25
			day.mods["deadline"] = float(day.mods.get("deadline", 1.0)) * 0.75
			var ids: Array = day.tasks.map(func(t: Dictionary) -> String: return str(t.get("id", "")))
			var extra: Array = G.pick_day_tasks(G.company).filter(func(t: Dictionary) -> bool: return not ids.has(str(t["id"])))
			for i in mini(2, extra.size()):
				var x: Dictionary = day.add_task(extra[i], Day.START + rng.randf_range(60.0, 360.0))
				x["season_fx"] = true
				x["season_name"] = "Black Friday"
		"fechamento":
			day.mods["pay"] = float(day.mods.get("pay", 1.0)) * 1.15
		"auditoria":
			day.mods["pay"] = float(day.mods.get("pay", 1.0)) * 1.3
			day.mods["audit"] = true
	if season != "":
		for t in day.tasks:
			t["season_fx"] = true
			t["season_name"] = str(SEASONS[season]["name"])


# ---------------------------------------------------------------- corrida com o rival

func _setup_race() -> void:
	if not Unlocks.has("corrida") or not Unlocks.has("rival"):
		return
	var rv: Dictionary = G.ensure_car(G.company, "rival", {})
	var car: Dictionary = G.career(G.company)
	var saved: Dictionary = car.get("race", {})
	var today_n: int = int(G.save.get("days", 0))
	var cont: bool = not day.restored.is_empty() and int(saved.get("day", -1)) == today_n
	rival_pid = str(saved.get("pid", "")) if cont else str(rv.get("pid", ""))
	if rival_pid == "":
		var team: Array = SocialKit.team_here(day, [str(G.comp()["boss"])])
		if team.is_empty():
			return
		rival_pid = str(team[0])
	var skill: int = Talk.skill_of(str(G.person(rival_pid).get("role", "")))
	# ritmo pelo dia de verdade: meio expediente e Black Friday mudam a conta
	var n: float = float(day.tasks.size()) * (0.55 + 0.12 * skill)
	race_gap = maxf(20.0, (day.end_min() - Day.START)) / maxf(2.0, n)
	race_next = Day.START + race_gap * rng.randf_range(0.8, 1.3)
	if not day.restored.is_empty():
		# dia continuado: só o que EU entreguei (passado para colega e favor não contam)
		var mnow: float = float(day.restored.get("minute", Day.START))
		race_me = day.tasks.filter(func(t: Dictionary) -> bool:
			return str(t.get("status", "")) == "entregue" and not t.get("delegated", false) and not t.get("favor", false)).size()
		race_them = int(saved.get("them", 0)) if cont else int(maxf(0.0, mnow - Day.START) / race_gap)
		race_next = mnow + race_gap * rng.randf_range(0.6, 1.2)
	car["race"] = {"day": today_n, "pid": rival_pid, "them": race_them}
	# selo no alto da tela, embaixo do objetivo
	race_box = PanelContainer.new()
	race_box.add_theme_stylebox_override("panel", UI.px_box(Color(0.1, 0.07, 0.12, 0.92), Color("7c3aed"), Color("1e0b2e"), UI.OS_LINE, 2, 6))
	race_box.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	race_box.grow_horizontal = Control.GROW_DIRECTION_BOTH
	race_box.offset_top = 104
	race_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var h: HBoxContainer = UI.hbox(8)
	h.add_child(UI.avatar(rival_pid, 26))
	race_l = UI.os_label("", 17, Color.WHITE, true)
	race_l.add_theme_font_override("font", G.font_mono)
	h.add_child(race_l)
	race_box.add_child(h)
	day.hud.add_child(race_box)
	race_box.tooltip_text = "Corrida do dia: quem entregar mais pedidos ganha."
	_race_refresh()


func _race_refresh() -> void:
	if race_l == null:
		return
	var nm: String = str(G.person(rival_pid)["name"]).get_slice(" ", 0)
	race_l.text = "CORRIDA  %s %d  x  %d você" % [nm, race_them, race_me]
	race_l.add_theme_color_override("font_color", UI.GREEN if race_me > race_them else (UI.RED if race_them > race_me else Color.WHITE))


func on_minute(m: int) -> void:
	if race_next > 0.0 and float(m) >= race_next and float(m) < day.end_min() - 20.0:
		race_next = float(m) + race_gap * rng.randf_range(0.75, 1.35)
		race_them += 1
		G.career(G.company)["race"] = {"day": int(G.save.get("days", 0)), "pid": rival_pid, "them": race_them}
		_race_refresh()
		if rng.randf() < 0.5 and day.office != null:
			day.office.say(rival_pid, ["Mais um!", "ENTREGUEI!", "Fácil essa.", "Tô na frente!"][rng.randi() % 4], 2.0)
		if race_them == race_me + 2:
			day._toast("%s abriu 2 de vantagem na corrida." % G.person(rival_pid)["name"], Color("c084fc"))
	if race_box != null:
		race_box.visible = not day.in_pc


func on_end(r: Dictionary) -> void:
	var lines: Array = []
	if season != "":
		lines.append("Temporada: " + str(SEASONS[season]["name"]))
	if not theme.is_empty() and str(theme["name"]) != "Livre":
		var ups: PackedStringArray = []
		for c in before:
			var d: int = int(round((Mastery.strength(str(c)) - float(before[c])) * 100.0))
			if d != 0:
				ups.append("%s %s%d%%" % [Concepts.cname(str(c)), "+" if d > 0 else "", d])
		lines.append("Dia de %s: %s" % [theme["name"], ", ".join(ups) if not ups.is_empty() else "memória igual"])
	if rival_pid != "":
		var nm: String = str(G.person(rival_pid)["name"])
		if race_me > race_them:
			var prize: float = round(float(G.comp()["pay"]) * 0.6)
			day.earned += prize
			day.add_rep(3.0, "Corrida")
			lines.append("Corrida: você %d x %d %s. Ganhou! +%s e +3 rep." % [race_me, race_them, nm, G.money_str(prize)])
		elif race_me < race_them:
			lines.append("Corrida: você %d x %d %s. Amanhã tem revanche." % [race_me, race_them, nm])
		else:
			lines.append("Corrida: empate em %d." % race_me)
	if not lines.is_empty():
		day.report_extra.append({"title": "Dia", "lines": lines})
