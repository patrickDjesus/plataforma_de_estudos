class_name UxDiary
extends HBoxContainer
## [leva I] Diário (tecla J): Metas, Comandos vistos, Erros (com a resposta certa) e Pessoas (o que você sabe de cada um).
## Funciona com ou sem Day (day = null fora do expediente).

const PAGES: Array = ["Metas", "Comandos", "Erros", "Pessoas"]

var day: Day
var page: String = "Metas"
var nav: VBoxContainer
var body: VBoxContainer


func setup(d: Day) -> UxDiary:
	day = d
	add_theme_constant_override("separation", 16)
	nav = UI.vbox(8)
	nav.custom_minimum_size.x = 170
	add_child(nav)
	var sc: ScrollContainer = ScrollContainer.new()
	sc.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	body = UI.vbox(10)
	body.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sc.add_child(body)
	add_child(sc)
	return self


func refresh() -> void:
	for c in nav.get_children():
		c.queue_free()
	for p in PAGES:
		var pg: String = p
		var b: Button = UI.px_button(p, Color("2563eb") if p == page else Color("1e293b"), func() -> void:
			page = pg
			refresh(), 18)
		nav.add_child(b)
	for c in body.get_children():
		c.queue_free()
	match page:
		"Metas":
			_goals()
		"Comandos":
			_commands()
		"Erros":
			_mistakes()
		"Pessoas":
			_people()


func _h(t: String) -> void:
	body.add_child(UI.px_caps(t, 14, UI.GOLD))


func _goals() -> void:
	var c: String = G.company
	_h("Seu cargo em " + str(G.comp()["name"]))
	body.add_child(UI.px_label(G.cargo_name(c), 26, Color.WHITE))
	var i: int = G.cargo_index(c)
	if i < G.CARGOS.size() - 1:
		var car: Dictionary = G.career(c)
		var rep_now: int = int(car["rep"]) + (int(day.rep_gain) if day else 0)
		body.add_child(UI.px_label("Próximo: %s" % G.CARGOS[i + 1], 18, Color("c4b5fd")))
		body.add_child(UI.label("Reputação %d / %d" % [rep_now, G.CARGO_REP[i + 1]], 16, UI.MUTED))
		body.add_child(UI.px_bar(clampf(float(rep_now) / float(G.CARGO_REP[i + 1]), 0.0, 1.0), Color("a78bfa"), 420, 14))
		body.add_child(UI.label("Dias de casa %d / %d" % [int(car["days"]), G.CARGO_DAYS[i + 1]], 16, UI.MUTED))
		body.add_child(UI.px_bar(clampf(float(car["days"]) / float(max(1, G.CARGO_DAYS[i + 1])), 0.0, 1.0), Color("60a5fa"), 420, 14))
		body.add_child(UI.wrap_label("Libera: " + str(G.CARGO_PERKS[i + 1]), 16, Color("cbd5e1")))
	if day:
		_h("Metas de hoje  (+3 rep cada)")
		for gl in UxGoals.status(day):
			var gh: HBoxContainer = UI.hbox(10)
			gh.add_child(UI.px_label("feito" if bool(gl["ok"]) else "a fazer", 16, UI.GREEN if bool(gl["ok"]) else UI.MUTED))
			gh.add_child(UI.label(str(gl["t"]), 17, Color.WHITE))
			body.add_child(gh)
	var st: int = UxPrefs.streak()
	_h("Sequência")
	body.add_child(UI.label("%d dia%s seguido%s trabalhando · %d de %d comandos vistos" % [st, "" if st == 1 else "s", "" if st == 1 else "s", UxPrefs.concepts_seen(), UxPrefs.concepts_total()], 17, Color.WHITE))


func _commands() -> void:
	var seen: Dictionary = G.save.get("concepts", {})
	var sqls: Dictionary = G.save.get("ux_sql", {})
	_h("Comandos que você já usou  (%d de %d)" % [UxPrefs.concepts_seen(), UxPrefs.concepts_total()])
	if seen.is_empty():
		body.add_child(UI.wrap_label("Ainda nenhum. Cada pedido entregue ensina um comando, e ele aparece aqui com exemplo.", 17, UI.MUTED))
	var keys: Array = seen.keys().filter(func(k: Variant) -> bool: return str(k) != "")
	keys.sort_custom(func(a: Variant, b: Variant) -> bool: return int(seen[a]) > int(seen[b]))
	for k in keys:
		var inf: Array = Concepts.info(str(k))
		var p: PanelContainer = UI.px_panel(Color("172033"), Vector2(10, 6))
		var v: VBoxContainer = UI.vbox(4)
		var h: HBoxContainer = UI.hbox(10)
		h.add_child(UI.px_label(str(k), 20, Color("6ee7b7")))
		h.add_child(UI.px_label("%d×" % int(seen[k]), 16, UI.MUTED))
		v.add_child(h)
		if not inf.is_empty():
			v.add_child(UI.wrap_label(str(inf[0]), 16, Color.WHITE))
			v.add_child(UI.wrap_label(str(inf[1]), 15, Color("fcd34d"), G.font_mono))
		if sqls.has(k):
			v.add_child(UI.wrap_label("Seu último certo: " + str(sqls[k].get("sql", "")).replace("\n", " "), 14, Color("93c5fd"), G.font_mono))
		p.add_child(v)
		body.add_child(p)


func _mistakes() -> void:
	var ms: Array = G.save.get("ux_mistakes", [])
	_h("Erros e pedidos perdidos  (com a resposta certa)")
	if ms.is_empty():
		body.add_child(UI.wrap_label("Nada por aqui. Quando um pedido voltar ou faltar, ele fica anotado com uma resposta certa.", 17, UI.MUTED))
	for m in ms.slice(0, 30):
		var p: PanelContainer = UI.px_panel(Color("1f1722") if not bool(m.get("fixed", false)) else Color("152218"), Vector2(10, 6))
		var v: VBoxContainer = UI.vbox(4)
		var h: HBoxContainer = UI.hbox(10)
		h.add_child(UI.px_label(str(m.get("title", "")), 19, Color.WHITE))
		h.add_child(UI.px_label(str(m.get("concept", "")), 15, Color("c4b5fd")))
		var stt: String = "consertou depois" if bool(m.get("fixed", false)) else ("perdido" if str(m.get("kind", "")) == "perdido" else "voltou")
		h.add_child(UI.px_label(stt, 15, UI.GREEN if bool(m.get("fixed", false)) else Color("fca5a5")))
		v.add_child(h)
		if str(m.get("why", "")) != "":
			v.add_child(UI.wrap_label(str(m["why"]), 15, Color("fecaca")))
		if str(m.get("sql", "")).strip_edges() != "":
			v.add_child(UI.wrap_label("Você mandou: " + str(m["sql"]).replace("\n", " "), 14, Color("94a3b8"), G.font_mono))
		v.add_child(UI.wrap_label("Uma resposta certa: " + str(m.get("sol", "")).replace("\n", " "), 14, Color("86efac"), G.font_mono))
		p.add_child(v)
		body.add_child(p)


func _people() -> void:
	_h("Quem trabalha com você")
	var car: Dictionary = G.career(G.company)
	for pid in G.comp()["team"]:
		var pd: Dictionary = G.person(str(pid))
		var h: HBoxContainer = UI.hbox(12)
		h.add_child(UI.avatar(str(pid), 48))
		var v: VBoxContainer = UI.vbox(2)
		v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var lv: int = Talk.level(G.aff(str(pid)))
		v.add_child(UI.px_label("%s · %s" % [pd.get("name", ""), pd.get("role", "")], 19, Color.WHITE))
		v.add_child(UI.px_label("%s  %s" % [Talk.hearts(G.aff(str(pid))), Talk.LEVELS[lv]], 15, Color("fda4af")))
		var known: Array = car.get("know", {}).get(pid, [])
		var fx: Dictionary = Persona.facts(pd)
		var lines: Array = []
		for f in known:
			if fx.has(f):
				lines.append(str(fx[f][0]))
		v.add_child(UI.wrap_label("  ·  ".join(lines) if not lines.is_empty() else "Você ainda não sabe nada. Puxe assunto (E perto dele).", 15, Color("cbd5e1") if not lines.is_empty() else UI.MUTED))
		h.add_child(v)
		body.add_child(h)
