class_name ScreensExtra
extends RefCounted
## Telas da leva J: painel do título (sequência + desafio do dia), Quadro de modos, Desafio do dia,
## Carreira (resumo, conquistas, ficha, álbum, coleção) e o resultado dos modos.
## `main` é o nó do main.gd (usa _show, show_title, start_day).

const GOLD: Color = Color("facc15")


static func _go(main: Node, c: Control) -> void:
	main.call("_show", c)


static func _back_title(main: Node) -> void:
	main.call("show_title")


static func _play(main: Node, id: String, company: String) -> void:
	Modes.start(id, company)
	main.call("start_day")


# ---------------------------------------------------------------- painel no título

## Engate do título: acrescenta o painel da direita.
static func attach_title(screen: Control, main: Node) -> void:
	Modes.clear()
	if screen == null:
		return
	var p: PanelContainer = _pix_panel(Color(0.04, 0.05, 0.08, 0.9), Color("fb923c"))
	p.set_anchors_and_offsets_preset(Control.PRESET_CENTER_RIGHT)
	p.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	p.grow_vertical = Control.GROW_DIRECTION_BOTH
	p.offset_right = -70
	p.custom_minimum_size.x = 400
	p.theme = UI.make_theme()
	var v: VBoxContainer = UI.vbox(12)
	p.add_child(v)
	var top: HBoxContainer = UI.hbox(14)
	var fl: PixelIcon = PixelIcon.new()
	fl.kind = "chama"
	fl.dim = Daily.streak_now() == 0
	fl.custom_minimum_size = Vector2(64, 64)
	top.add_child(fl)
	var sv: VBoxContainer = UI.vbox(0)
	sv.add_child(UI.label("SEQUÊNCIA", 16, Color("fdba74"), Px.bold()))
	var sn: int = Daily.streak_now()
	sv.add_child(UI.label("%d dia%s" % [sn, "" if sn == 1 else "s"], 34, Color.WHITE, G.font_title))
	sv.add_child(UI.label("recorde %d · domingo é folga" % int(Daily.streak()["best"]), 13, UI.MUTED))
	top.add_child(sv)
	v.add_child(top)
	# desafio do dia
	var dc: PanelContainer = _pix_panel(Color(1, 1, 1, 0.04), Color(GOLD, 0.6), 2)
	var dv: VBoxContainer = UI.vbox(6)
	dc.add_child(dv)
	var d: Dictionary = Time.get_date_dict_from_system()
	dv.add_child(UI.label("DESAFIO DE %02d/%02d" % [int(d["day"]), int(d["month"])], 16, GOLD, Px.bold()))
	if Unlocks.has("desafio"):
		var ch: Dictionary = Daily.today_challenge()
		dv.add_child(UI.wrap_label(str(ch.get("title", "")), 18, Color.WHITE, G.font_bold))
		dv.add_child(UI.label("%s · %s" % [Album.canon(str(ch.get("c", ""))) if Album.canon(str(ch.get("c", ""))) != "" else str(ch.get("c", "")), G.COMPANIES[str(ch["e"])]["name"]], 14, Color("cbd5e1")))
		var done: bool = Daily.done_today()
		var b: Button = UI.action("Feito hoje. Ver de novo" if done else "Fazer o desafio", Color("b45309") if done else Color("d97706"), func() -> void: _go(main, daily(main)), false, 17)
		dv.add_child(b)
	else:
		dv.add_child(UI.wrap_label("Abre depois do seu primeiro expediente.", 15, UI.MUTED))
	v.add_child(dc)
	# Modos e Carreira entram no menu do título (antes de "Seu visual")
	var menu: Node = screen.find_child("TitleMenu", true, false)
	if menu:
		var at: int = menu.get_node("PlayBtn").get_index() + 1 if menu.has_node("PlayBtn") else menu.get_child_count()
		var mb: Button = Screens.menu_item("Modos de jogo", "Desafio, Plantão, Contra o relógio", func() -> void: _go(main, board(main)))
		menu.add_child(mb)
		menu.move_child(mb, at)
		var cb: Button = Screens.menu_item("Carreira", "Conquistas, ficha e álbum", func() -> void: _go(main, career(main)))
		menu.add_child(cb)
		menu.move_child(cb, at + 1)
	v.add_child(UI.label("%d/%d conquistas · %d cartas no álbum" % [Achievements.unlocked_count(), Achievements.list().size(), Album.count_tier(1)], 13, UI.MUTED))
	screen.add_child(p)


# ---------------------------------------------------------------- base das telas

static func _page(eyebrow: String, title: String, main: Node, back: Callable = Callable()) -> Array:
	var root: Control = Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.theme = UI.make_theme()
	var veil: ColorRect = ColorRect.new()
	veil.color = Color(0.02, 0.03, 0.05, 0.93)
	veil.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.add_child(veil)
	var v: VBoxContainer = UI.vbox(16)
	v.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	v.offset_left = 60
	v.offset_right = -60
	v.offset_top = 36
	v.offset_bottom = -26
	root.add_child(v)
	var head: HBoxContainer = UI.hbox(16)
	var hv: VBoxContainer = UI.vbox(2)
	hv.add_child(UI.label(eyebrow, 16, Color("fdba74"), Px.bold()))
	hv.add_child(UI.label(title, 44, Color.WHITE, G.font_title))
	head.add_child(hv)
	head.add_child(UI.spacer())
	head.add_child(UI.ghost("Voltar", back if back.is_valid() else func() -> void: _back_title(main), 17))
	v.add_child(head)
	return [root, v]


static func _pix_panel(bg: Color, border: Color, bw: int = 3) -> PanelContainer:
	var p: PanelContainer = PanelContainer.new()
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.bg_color = bg
	s.border_color = border
	s.set_border_width_all(bw)
	s.shadow_color = Color(0, 0, 0, 0.45)
	s.shadow_offset = Vector2(5, 5)
	s.content_margin_left = 18
	s.content_margin_right = 18
	s.content_margin_top = 14
	s.content_margin_bottom = 14
	p.add_theme_stylebox_override("panel", s)
	return p


static func _scroll(c: Control) -> ScrollContainer:
	var sc: ScrollContainer = ScrollContainer.new()
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	c.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sc.add_child(c)
	return sc


static func _stat(big: String, small: String, col: Color = Color.WHITE) -> Control:
	var p: PanelContainer = _pix_panel(Color(1, 1, 1, 0.05), Color(1, 1, 1, 0.1), 2)
	p.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var v: VBoxContainer = UI.vbox(0)
	v.add_child(UI.label(big, 28, col, G.font_mono_bold))
	v.add_child(UI.label(small, 14, UI.MUTED))
	p.add_child(v)
	return p


# ---------------------------------------------------------------- quadro de modos

static func board(main: Node, sel: Dictionary = {}) -> Control:
	var pg: Array = _page("MODOS DE JOGO", "Jogue do seu jeito", main)
	var root: Control = pg[0]
	var v: VBoxContainer = pg[1]
	var comps: Array = Daily.open_companies()
	var row: HBoxContainer = UI.hbox(18)
	row.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(row)
	for id in ["desafio", "relogio", "plantao"]:
		var info: Dictionary = Modes.INFO[id]
		var col: Color = info["color"]
		var p: PanelContainer = _pix_panel(Color(0.05, 0.06, 0.09, 0.95), col)
		p.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var cv: VBoxContainer = UI.vbox(10)
		p.add_child(cv)
		var ic: PixelIcon = PixelIcon.new()
		ic.kind = {"desafio": "calendario", "relogio": "cronometro", "plantao": "lua"}[id]
		ic.custom_minimum_size = Vector2(96, 96)
		var unlock_id: String = id
		var open: bool = Unlocks.has(unlock_id)
		ic.dim = not open
		cv.add_child(ic)
		cv.add_child(UI.label(str(info["name"]), 30, Color.WHITE, G.font_title))
		cv.add_child(UI.wrap_label(str(info["short"]), 16, Color("cbd5e1")))
		var fill: Control = Control.new()
		fill.size_flags_vertical = Control.SIZE_EXPAND_FILL
		if not open:
			var need: Array = Unlocks.TABLE.get(unlock_id, [0, 0, ""])
			var why: String = "Abre com %d dias de trabalho." % int(need[0]) if int(need[1]) == 0 else "Abre quando você chegar a %s." % G.CARGOS[int(need[1])]
			cv.add_child(fill)
			cv.add_child(UI.wrap_label("Trancado. " + why, 15, Color("fca5a5"), G.font_bold))
			row.add_child(p)
			continue
		if id == "desafio":
			var ch: Dictionary = Daily.today_challenge()
			cv.add_child(UI.label("Hoje: %s" % G.COMPANIES[str(ch["e"])]["name"], 15, col.lightened(0.3), G.font_bold))
			cv.add_child(UI.label("Sequência: %d · recorde %d" % [Daily.challenge_streak_now(), int(Daily.challenge_state()["best_streak"])], 14, UI.MUTED))
			cv.add_child(fill)
			cv.add_child(UI.action("Abrir o desafio", col.darkened(0.25), func() -> void: _go(main, daily(main)), false, 18))
		else:
			var cur: String = str(sel.get(id, comps[0]))
			if not comps.has(cur):
				cur = comps[0]
			cv.add_child(UI.label("EMPRESA", 12, UI.MUTED, G.font_bold))
			var fl: HFlowContainer = HFlowContainer.new()
			fl.add_theme_constant_override("h_separation", 6)
			fl.add_theme_constant_override("v_separation", 6)
			for c in comps:
				var b: Button = UI.ghost(str(G.COMPANIES[c]["name"]), Callable(), 13)
				b.toggle_mode = true
				b.button_pressed = c == cur
				var cc: String = c
				b.pressed.connect(func() -> void:
					var s2: Dictionary = sel.duplicate()
					s2[id] = cc
					Sfx.play("click")
					_go(main, board(main, s2)))
				fl.add_child(b)
			cv.add_child(fl)
			var bst: int = Modes.best(id, cur)
			var rec: String = "Recorde aqui: " + (("%s" % Stats.fmt_secs(bst)) if id == "relogio" else ("%d pontos" % bst)) if bst > 0 else "Sem recorde aqui ainda."
			cv.add_child(UI.label(rec, 15, col.lightened(0.3), G.font_bold))
			cv.add_child(UI.label("Partidas: %d" % int(Modes.data(id)["runs"]), 14, UI.MUTED))
			cv.add_child(fill)
			cv.add_child(UI.action("Jogar", col.darkened(0.25), func() -> void: _play(main, id, cur), false, 18))
		row.add_child(p)
	# pilha de retrabalho e pedido dourado (entram sozinhos nos dias normais)
	var row2: HBoxContainer = UI.hbox(18)
	v.add_child(row2)
	row2.add_child(_info_card("pilha", "Pilha de retrabalho", "%d pedido%s na pilha" % [Modes.redo_count(), "" if Modes.redo_count() == 1 else "s"],
		"Pedido que voltou 2 vezes ou pediu muita dica volta em 1, 3 e 7 dias como Revisão.", Color("fb923c")))
	row2.add_child(_info_card("bau", "Pedido dourado", "%d prêmio%s na coleção" % [Modes.items().size(), "" if Modes.items().size() == 1 else "s"],
		"Em alguns dias chega um pedido mais difícil com borda dourada. Entregou, ganhou um prêmio raro.", GOLD))
	return root


static func _info_card(icon: String, title: String, big: String, txt: String, col: Color) -> Control:
	var p: PanelContainer = _pix_panel(Color(0.05, 0.06, 0.09, 0.95), Color(col, 0.7), 2)
	p.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var h: HBoxContainer = UI.hbox(14)
	var ic: PixelIcon = PixelIcon.new()
	ic.kind = icon
	ic.custom_minimum_size = Vector2(64, 64)
	h.add_child(ic)
	var v: VBoxContainer = UI.vbox(2)
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	v.add_child(UI.label(title.to_upper(), 16, col, Px.bold()))
	v.add_child(UI.label(big, 22, Color.WHITE, G.font_title))
	v.add_child(UI.wrap_label(txt, 14, Color("94a3b8")))
	h.add_child(v)
	p.add_child(h)
	return p


# ---------------------------------------------------------------- desafio do dia

static func daily(main: Node) -> Control:
	var pg: Array = _page("DESAFIO DO DIA", "Um pedido por dia", main)
	var root: Control = pg[0]
	var v: VBoxContainer = pg[1]
	var cols: HBoxContainer = UI.hbox(28)
	cols.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(cols)
	# esquerda: chama + 14 dias
	var left: VBoxContainer = UI.vbox(16)
	left.custom_minimum_size.x = 520
	cols.add_child(left)
	var fp: PanelContainer = _pix_panel(Color(0.05, 0.06, 0.09, 0.95), Color("fb923c"))
	var fh: HBoxContainer = UI.hbox(20)
	var fl: PixelIcon = PixelIcon.new()
	fl.kind = "chama"
	var cs: int = Daily.challenge_streak_now()
	fl.dim = cs == 0
	fl.custom_minimum_size = Vector2(112, 112)
	fh.add_child(fl)
	var fv: VBoxContainer = UI.vbox(2)
	fv.alignment = BoxContainer.ALIGNMENT_CENTER
	fv.add_child(UI.label("SEQUÊNCIA DE DESAFIOS", 16, Color("fdba74"), Px.bold()))
	fv.add_child(UI.label("%d dia%s" % [cs, "" if cs == 1 else "s"], 52, Color.WHITE, G.font_title))
	fv.add_child(UI.label("recorde %d · domingo não quebra" % int(Daily.challenge_state()["best_streak"]), 15, UI.MUTED))
	fh.add_child(fv)
	fp.add_child(fh)
	left.add_child(fp)
	var cal: DaysStrip = DaysStrip.new()
	cal.custom_minimum_size = Vector2(500, 92)
	left.add_child(cal)
	left.add_child(UI.label("Dourado = desafio feito · verde = jogou · cinza = não jogou", 13, UI.MUTED))
	# melhores tempos
	var bests: Array = []
	var days: Dictionary = Daily.challenge_state()["days"]
	for k in days:
		bests.append([str(k), int(days[k].get("secs", 0))])
	bests.sort_custom(func(a: Array, b: Array) -> bool: return int(a[1]) < int(b[1]))
	if not bests.is_empty():
		var bp: PanelContainer = _pix_panel(Color(1, 1, 1, 0.04), Color(1, 1, 1, 0.1), 2)
		var bv: VBoxContainer = UI.vbox(4)
		bv.add_child(UI.label("SEUS MELHORES TEMPOS", 16, UI.MUTED, Px.bold()))
		for i in mini(5, bests.size()):
			var pr: Array = (str(bests[i][0])).split("-")
			bv.add_child(UI.label("%d.  %s/%s   %s" % [i + 1, pr[2], pr[1], Stats.fmt_secs(int(bests[i][1]))], 16, Color.WHITE, G.font_mono))
		bp.add_child(bv)
		left.add_child(bp)
	# direita: o pedido de hoje
	var ch: Dictionary = Daily.today_challenge()
	var c: String = str(ch["e"])
	var cd: Dictionary = G.COMPANIES[c]
	var rp: PanelContainer = _pix_panel(Color(0.05, 0.06, 0.09, 0.95), GOLD)
	rp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	cols.add_child(rp)
	var rv: VBoxContainer = UI.vbox(12)
	rp.add_child(rv)
	var dd: Dictionary = Time.get_date_dict_from_system()
	rv.add_child(UI.label("HOJE, %02d/%02d" % [int(dd["day"]), int(dd["month"])], 16, GOLD, Px.bold()))
	rv.add_child(UI.wrap_label(str(ch.get("title", "")), 34, Color.WHITE, G.font_title))
	var chips: HBoxContainer = UI.hbox(8)
	chips.add_child(UI.chip(str(cd["name"]), cd["color"], 14))
	chips.add_child(UI.chip("Nível %d" % int(ch.get("lvl", 1)), Color("94a3b8"), 14))
	var cn: String = Album.canon(str(ch.get("c", "")))
	chips.add_child(UI.chip(cn if cn != "" else str(ch.get("c", "")), Color("60a5fa"), 14))
	rv.add_child(chips)
	var inf: Array = Concepts.info(cn if cn != "" else str(ch.get("c", "")))
	rv.add_child(UI.wrap_label("Escolhido para treinar o que você mais erra. Mesmo pedido o dia todo.", 16, Color("cbd5e1")))
	if inf.size() > 1:
		var ip: PanelContainer = _pix_panel(Color(0, 0, 0, 0.3), Color(1, 1, 1, 0.08), 1)
		var iv: VBoxContainer = UI.vbox(4)
		iv.add_child(UI.wrap_label(str(inf[0]), 15, Color("e2e8f0")))
		iv.add_child(UI.wrap_label(str(inf[1]), 14, Color("a7f3d0"), G.font_mono))
		ip.add_child(iv)
		rv.add_child(ip)
	var done: bool = Daily.done_today()
	if done:
		var dt: Dictionary = Daily.challenge_state()["days"][G.today_iso()]
		rv.add_child(UI.label("Feito hoje em %s. Pode jogar de novo pelo tempo." % Stats.fmt_secs(int(dt.get("secs", 0))), 16, Color("86efac"), G.font_bold))
	else:
		rv.add_child(UI.label("Prêmio: +5 de reputação (+10 de primeira) e a sequência.", 16, GOLD, G.font_bold))
	var fill: Control = Control.new()
	fill.size_flags_vertical = Control.SIZE_EXPAND_FILL
	rv.add_child(fill)
	var b: Button = UI.action("Jogar de novo" if done else "Começar o desafio", Color("d97706"), func() -> void: _play(main, "desafio", c), false, 22)
	b.custom_minimum_size.y = 60
	rv.add_child(b)
	return root


# ---------------------------------------------------------------- resultado de um modo

static func mode_result(rr: Dictionary, main: Node) -> Control:
	var r: Dictionary = Modes.last_result
	var id: String = str(r.get("id", Modes.active_id()))
	var c: String = str(r.get("company", G.company))
	Modes.clear()
	var col: Color = Modes.INFO.get(id, {"color": GOLD})["color"]
	var pg: Array = _page(("FIM · " + Modes.title_of(id)).to_upper(), str(G.COMPANIES[c]["name"]), main)
	var root: Control = pg[0]
	var v: VBoxContainer = pg[1]
	var cols: HBoxContainer = UI.hbox(30)
	v.add_child(cols)
	var left: VBoxContainer = UI.vbox(16)
	left.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	cols.add_child(left)
	var big: String = ""
	var sub: String = ""
	var ok: bool = bool(r.get("ok", false))
	match id:
		"plantao":
			big = "%d pontos" % int(r.get("points", 0))
			sub = "Sobreviveu ao plantão!" if ok else "As vidas acabaram. A noite foi dura."
		"relogio":
			big = Stats.fmt_secs(int(r.get("secs", 0))) if ok else "%d/%d" % [int(r.get("resolved", 0)), int(r.get("total", 0))]
			sub = "Tempo com as penalidades (+20 s por devolução, +30 s por dica)." if ok else "Não terminou os 5 a tempo."
		_:
			big = Stats.fmt_secs(int(r.get("secs", 0))) if ok else "Ficou para amanhã"
			sub = ("Desafio do dia feito! Sequência: %d." % int(r.get("streak", 0))) if ok else "Tudo bem: amanhã tem outro."
	var top: HBoxContainer = UI.hbox(24)
	var ic: PixelIcon = PixelIcon.new()
	ic.kind = {"desafio": "calendario", "relogio": "cronometro", "plantao": "lua"}.get(id, "chama")
	ic.custom_minimum_size = Vector2(128, 128)
	top.add_child(ic)
	var tv: VBoxContainer = UI.vbox(4)
	tv.alignment = BoxContainer.ALIGNMENT_CENTER
	tv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var bl: Label = UI.label(big, 64, col.lightened(0.2), G.font_title)
	tv.add_child(bl)
	tv.add_child(UI.wrap_label(sub, 20, Color.WHITE))
	top.add_child(tv)
	left.add_child(top)
	if bool(r.get("record", false)):
		var st: Label = UI.label("NOVO RECORDE!", 40, GOLD, Px.bold())
		st.rotation = -0.06
		left.add_child(st)
		st.pivot_offset = Vector2(160, 20)
		st.scale = Vector2(2.2, 2.2)
		st.modulate.a = 0.0
		var tw: Tween = st.create_tween()
		tw.tween_interval(0.4)
		tw.tween_property(st, "modulate:a", 1.0, 0.05)
		tw.parallel().tween_property(st, "scale", Vector2.ONE, 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
		tw.tween_callback(func() -> void: Sfx.play("stamp"))
	var grid: GridContainer = GridContainer.new()
	grid.columns = 4
	grid.add_theme_constant_override("h_separation", 14)
	grid.add_theme_constant_override("v_separation", 14)
	grid.add_child(_stat("%d/%d" % [int(r.get("resolved", 0)), int(r.get("total", 0))], "resolvidos"))
	match id:
		"plantao":
			grid.add_child(_stat(str(int(r.get("lives", 0))), "vidas sobrando", Color("fca5a5")))
			grid.add_child(_stat("x%d" % int(r.get("combo", 0)), "maior combo", Color("c4b5fd")))
			grid.add_child(_stat("%d" % int(r.get("best", 0)), "recorde aqui", GOLD))
		"relogio":
			grid.add_child(_stat(Stats.fmt_secs(int(r.get("best", 0))), "recorde aqui", GOLD))
			grid.add_child(_stat(str(int(Modes.data("relogio")["runs"])), "partidas"))
			grid.add_child(_stat("%d min" % int(r.get("mins", 0)), "estudando"))
		_:
			grid.add_child(_stat(str(int(r.get("tries", 0))), "tentativas"))
			grid.add_child(_stat(str(int(r.get("hints", 0))), "dicas"))
			grid.add_child(_stat("+%d" % int(r.get("rep", 0)), "reputação", Color("c4b5fd")))
	left.add_child(grid)
	left.add_child(UI.wrap_label("Modos não mexem no seu cargo nem no dinheiro. Os minutos contam como estudo no site.", 14, UI.MUTED))
	# direita: código + botões
	var right: VBoxContainer = UI.vbox(14)
	right.custom_minimum_size.x = 440
	cols.add_child(right)
	var code: String = str(r.get("code", rr.get("code", "")))
	var cp: PanelContainer = _pix_panel(Color(0.06, 0.08, 0.12, 0.96), Color(1, 1, 1, 0.12), 2)
	var cv: VBoxContainer = UI.vbox(8)
	cp.add_child(cv)
	cv.add_child(UI.label("Levar para o site", 24, Color.WHITE, G.font_title))
	var te: TextEdit = TextEdit.new()
	te.text = code
	te.editable = false
	te.wrap_mode = TextEdit.LINE_WRAPPING_BOUNDARY
	te.custom_minimum_size.y = 64
	te.add_theme_font_override("font", G.font_mono)
	te.add_theme_font_size_override("font_size", 12)
	cv.add_child(te)
	var copied: Label = UI.label("", 14, Color("86efac"), G.font_bold)
	cv.add_child(UI.action("Copiar código", Color("2563eb"), func() -> void:
		DisplayServer.clipboard_set(code)
		copied.text = "Copiado!", false, 17))
	cv.add_child(copied)
	right.add_child(cp)
	var again: Button = UI.action("Jogar de novo", col.darkened(0.25), func() -> void: _play(main, id, c), false, 20)
	again.custom_minimum_size.y = 56
	right.add_child(again)
	right.add_child(UI.action("Quadro de modos", Color("475569"), func() -> void: _go(main, board(main)), false, 17))
	right.add_child(UI.ghost("Menu inicial", func() -> void: _back_title(main), 16))
	return root


# ---------------------------------------------------------------- carreira

static func career(main: Node, tab: String = "resumo") -> Control:
	var pg: Array = _page("CARREIRA", "Tudo o que você fez", main)
	var root: Control = pg[0]
	var v: VBoxContainer = pg[1]
	var tabs: HBoxContainer = UI.hbox(8)
	v.add_child(tabs)
	var body: VBoxContainer = UI.vbox(14)
	body.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(body)
	var names: Array = [["resumo", "Resumo"], ["conquistas", "Conquistas"], ["ficha", "Ficha do dev"], ["album", "Álbum"], ["colecao", "Coleção"], ["portfolio", "Portfólio"]]
	var btns: Array = []
	for n in names:
		var b: Button = UI.ghost(str(n[1]), Callable(), 17)
		b.toggle_mode = true
		btns.append(b)
		tabs.add_child(b)
	var show_tab: Callable = func(id: String) -> void:
		for i in names.size():
			(btns[i] as Button).button_pressed = names[i][0] == id
		for ch in body.get_children():
			ch.queue_free()
		var content: Control
		match id:
			"conquistas":
				content = _tab_ach()
			"ficha":
				content = _tab_stats()
			"album":
				content = _tab_album()
			"colecao":
				content = _tab_items()
			"portfolio":
				content = Portfolio.tab()
			_:
				content = _tab_summary()
		body.add_child(_scroll(content))
	for i in names.size():
		var tid: String = names[i][0]
		(btns[i] as Button).pressed.connect(func() -> void:
			Sfx.play("click")
			show_tab.call(tid))
	show_tab.call(tab)
	root.set_meta("show_tab", show_tab)
	return root


static func _tab_summary() -> Control:
	var v: VBoxContainer = UI.vbox(16)
	var tt: Dictionary = Stats.totals()
	var g: GridContainer = GridContainer.new()
	g.columns = 4
	g.add_theme_constant_override("h_separation", 14)
	g.add_theme_constant_override("v_separation", 14)
	g.add_child(_stat("%d dia%s" % [Daily.streak_now(), "" if Daily.streak_now() == 1 else "s"], "sequência (recorde %d)" % int(Daily.streak()["best"]), Color("fdba74")))
	g.add_child(_stat(str(int(tt["n"])), "entregas registradas"))
	g.add_child(_stat("%d%%" % int(round(float(tt["rate"]) * 100.0)), "de primeira", GOLD))
	g.add_child(_stat("%d/%d" % [Achievements.unlocked_count(), Achievements.list().size()], "conquistas", Color("c4b5fd")))
	g.add_child(_stat("%d/%d" % [Album.count_tier(1), Album.concepts().size()], "cartas no álbum", Color("60a5fa")))
	g.add_child(_stat(str(int(G.save.get("days", 0))), "expedientes"))
	g.add_child(_stat("%d h %02d" % [int(G.save.get("minutes", 0)) / 60, int(G.save.get("minutes", 0)) % 60], "de SQL"))
	g.add_child(_stat(str(Modes.redo_count()), "na pilha de retrabalho", Color("fb923c")))
	v.add_child(g)
	# recordes
	var rp: PanelContainer = _pix_panel(Color(1, 1, 1, 0.04), Color(1, 1, 1, 0.1), 2)
	var rv: VBoxContainer = UI.vbox(6)
	rp.add_child(rv)
	rv.add_child(UI.label("RECORDES", 16, GOLD, Px.bold()))
	var any: bool = false
	for c in G.COMPANIES:
		var rl: int = Modes.best("relogio", c)
		var pl: int = Modes.best("plantao", c)
		if rl > 0 or pl > 0:
			any = true
			rv.add_child(UI.label("%s   ·   Contra o relógio: %s   ·   Plantão: %s" % [G.COMPANIES[c]["name"], Stats.fmt_secs(rl), ("%d pts" % pl) if pl > 0 else "—"], 16, Color.WHITE))
	rv.add_child(UI.label("Desafio do dia: sequência recorde %d, %d feitos" % [int(Daily.challenge_state()["best_streak"]), (Daily.challenge_state()["days"] as Dictionary).size()], 16, Color.WHITE))
	if not any:
		rv.add_child(UI.label("Jogue Contra o relógio e Plantão para ter recordes por empresa.", 15, UI.MUTED))
	v.add_child(rp)
	# cargos
	var cp: PanelContainer = _pix_panel(Color(1, 1, 1, 0.04), Color(1, 1, 1, 0.1), 2)
	var cv: VBoxContainer = UI.vbox(6)
	cp.add_child(cv)
	cv.add_child(UI.label("ONDE VOCÊ TRABALHOU", 16, UI.MUTED, Px.bold()))
	var worked: int = 0
	for c in G.COMPANIES:
		var car: Dictionary = G.career(c)
		if int(car.get("days", 0)) <= 0:
			continue
		worked += 1
		var h: HBoxContainer = UI.hbox(12)
		var nm: Label = UI.label(str(G.COMPANIES[c]["name"]), 17, Color.WHITE, G.font_bold)
		nm.custom_minimum_size.x = 280
		h.add_child(nm)
		h.add_child(UI.chip(G.cargo_name(c), G.COMPANIES[c]["color"], 13))
		h.add_child(UI.label("%d dias · melhor nota %s · %d rep" % [int(car["days"]), str(car.get("best", "")) if str(car.get("best", "")) != "" else "—", int(car.get("rep", 0))], 15, UI.MUTED))
		cv.add_child(h)
	if worked == 0:
		cv.add_child(UI.label("Ainda nenhum expediente.", 15, UI.MUTED))
	v.add_child(cp)
	return v


static func _tab_ach() -> Control:
	var v: VBoxContainer = UI.vbox(12)
	var all: Array = Achievements.list()
	var counts: Dictionary = {}
	for a in all:
		var rr: String = str(a.get("raridade", "bronze"))
		if Achievements.has(str(a["id"])):
			counts[rr] = int(counts.get(rr, 0)) + 1
	var sum: HBoxContainer = UI.hbox(18)
	sum.add_child(UI.label("%d de %d" % [Achievements.unlocked_count(), all.size()], 26, Color.WHITE, G.font_title))
	for rr in Achievements.RARITY:
		sum.add_child(UI.label("%s %d" % [Achievements.RARITY_NAME[rr], int(counts.get(rr, 0))], 16, (Achievements.RAMP[rr] as Array)[1], Px.bold()))
	v.add_child(sum)
	var grid: GridContainer = GridContainer.new()
	grid.columns = 4
	grid.add_theme_constant_override("h_separation", 12)
	grid.add_theme_constant_override("v_separation", 12)
	# ganhas primeiro, depois as mais perto
	var sorted: Array = all.duplicate()
	sorted.sort_custom(func(a: Dictionary, b: Dictionary) -> bool:
		var ha: int = 1 if Achievements.has(str(a["id"])) else 0
		var hb: int = 1 if Achievements.has(str(b["id"])) else 0
		if ha != hb:
			return ha > hb
		return float(Achievements.progress(a)[0]) > float(Achievements.progress(b)[0]))
	for a in sorted:
		grid.add_child(_ach_card(a))
	v.add_child(grid)
	return v


static func _ach_card(a: Dictionary) -> Control:
	var got: bool = Achievements.has(str(a["id"]))
	var secret: bool = bool(a.get("secreta", false)) and not got
	var rr: String = str(a.get("raridade", "bronze"))
	var ramp: Array = Achievements.RAMP.get(rr, Achievements.RAMP["bronze"])
	var p: PanelContainer = _pix_panel(Color(1, 1, 1, 0.06) if got else Color(1, 1, 1, 0.025), Color(ramp[1], 0.8) if got else Color(1, 1, 1, 0.08), 2)
	p.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	p.custom_minimum_size = Vector2(300, 0)
	var h: HBoxContainer = UI.hbox(12)
	var art: Achievements.TrophyArt = Achievements.TrophyArt.new()
	art.rarity = rr
	art.icon = str(a.get("icone", "estrela"))
	art.unlocked = got
	art.secret = secret
	art.custom_minimum_size = Vector2(64, 64)
	h.add_child(art)
	var v: VBoxContainer = UI.vbox(3)
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	v.add_child(UI.wrap_label("???" if secret else str(a.get("nome", "")), 17, Color.WHITE if got else Color("94a3b8"), G.font_bold))
	v.add_child(UI.wrap_label("Conquista secreta." if secret else str(a.get("desc", "")), 13, Color("cbd5e1") if got else UI.MUTED))
	if got:
		var d: String = str(Achievements.state()[str(a["id"])].get("d", ""))
		v.add_child(UI.label("%s · %s" % [Achievements.RARITY_NAME.get(rr, ""), d], 12, ramp[0], G.font_bold))
	elif not secret:
		var pr: Array = Achievements.progress(a)
		var hb: HBoxContainer = UI.hbox(8)
		var bar: ProgressBar = UI.bar(float(pr[0]), ramp[1], 6)
		bar.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		bar.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		hb.add_child(bar)
		hb.add_child(UI.label(str(pr[1]), 12, UI.MUTED, G.font_mono))
		v.add_child(hb)
	h.add_child(v)
	p.add_child(h)
	return p


static func _tab_stats() -> Control:
	var v: VBoxContainer = UI.vbox(16)
	var tt: Dictionary = Stats.totals()
	if int(tt["n"]) + int(tt["miss"]) == 0:
		v.add_child(UI.wrap_label("A ficha começa a encher quando você entregar o primeiro pedido.", 18, UI.MUTED))
		return v
	var g: GridContainer = GridContainer.new()
	g.columns = 5
	g.add_theme_constant_override("h_separation", 12)
	g.add_theme_constant_override("v_separation", 12)
	g.add_child(_stat(str(int(tt["n"])), "entregas"))
	g.add_child(_stat(Stats.fmt_secs(int(tt["avg_secs"])), "tempo médio"))
	g.add_child(_stat(Stats.fmt_secs(int(tt["fast"])), "mais rápida", Color("7dd3fc")))
	g.add_child(_stat(str(tt["fav"]) if str(tt["fav"]) != "" else "—", "comando favorito", Color("86efac")))
	g.add_child(_stat(str(tt["weak"]) if str(tt["weak"]) != "" else "—", "bom para treinar", Color("fdba74")))
	v.add_child(g)
	var row: HBoxContainer = UI.hbox(16)
	v.add_child(row)
	# entregas por dia
	var dp: PanelContainer = _pix_panel(Color(1, 1, 1, 0.04), Color(1, 1, 1, 0.1), 2)
	dp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var dv: VBoxContainer = UI.vbox(6)
	dp.add_child(dv)
	dv.add_child(UI.label("ENTREGAS POR DIA (14 DIAS)", 16, UI.MUTED, Px.bold()))
	var bars: Stats.Bars = Stats.Bars.new()
	for d in Stats.per_day(14):
		var parts: PackedStringArray = str(d["d"]).split("-")
		bars.data.append({"label": "%s/%s" % [parts[2], parts[1]], "v": int(d["n"]), "v2": int(d["first"])})
	bars.custom_minimum_size = Vector2(560, 220)
	dv.add_child(bars)
	dv.add_child(UI.label("amarelo = de primeira", 13, Color("fbbf24")))
	row.add_child(dp)
	# taxa de primeira
	var mp: PanelContainer = _pix_panel(Color(1, 1, 1, 0.04), Color(1, 1, 1, 0.1), 2)
	mp.custom_minimum_size.x = 380
	var mv: VBoxContainer = UI.vbox(8)
	mp.add_child(mv)
	mv.add_child(UI.label("TAXA DE PRIMEIRA", 16, UI.MUTED, Px.bold()))
	mv.add_child(UI.label("%d%%" % int(round(float(tt["rate"]) * 100.0)), 64, GOLD, G.font_title))
	var me: Stats.Meter = Stats.Meter.new()
	me.value = float(tt["rate"])
	me.custom_minimum_size = Vector2(340, 60)
	mv.add_child(me)
	var bh: int = int(tt["best_hour"])
	mv.add_child(UI.wrap_label(("Você rende mais por volta das %dh." % bh) if bh >= 0 else "", 15, Color("cbd5e1")))
	mv.add_child(UI.label("SQL mais longo: %d caracteres" % int(tt["longest"]), 14, UI.MUTED))
	row.add_child(mp)
	# conceitos
	var bc: Array = Stats.by_concept()
	var cp: PanelContainer = _pix_panel(Color(1, 1, 1, 0.04), Color(1, 1, 1, 0.1), 2)
	var cv: VBoxContainer = UI.vbox(8)
	cp.add_child(cv)
	cv.add_child(UI.label("CONCEITOS MAIS FEITOS  ·  % DE PRIMEIRA", 16, UI.MUTED, Px.bold()))
	var h2: HBoxContainer = UI.hbox(24)
	var hb1: Stats.HBars = Stats.HBars.new()
	var hb2: Stats.HBars = Stats.HBars.new()
	hb2.max_v = 1.0
	for o in bc.slice(0, 10):
		hb1.data.append({"label": str(o["c"]), "v": int(o["n"]), "txt": str(int(o["n"])), "color": Album.family(str(o["c"]))[1]})
		var rate: float = float(o["rate"])
		hb2.data.append({"label": str(o["c"]), "v": rate, "txt": "%d%%" % int(round(rate * 100.0)),
			"color": Color("4ade80") if rate >= 0.7 else (Color("fbbf24") if rate >= 0.4 else Color("fb923c"))})
	hb1.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hb2.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h2.add_child(hb1)
	h2.add_child(hb2)
	cv.add_child(h2)
	v.add_child(cp)
	return v


static func _tab_album() -> Control:
	var v: VBoxContainer = UI.vbox(12)
	var list: Array = Album.concepts()
	var h: HBoxContainer = UI.hbox(18)
	h.add_child(UI.label("%d de %d cartas" % [Album.count_tier(1), list.size()], 26, Color.WHITE, G.font_title))
	for t in range(1, 5):
		h.add_child(UI.label("%s %d" % [Album.TIERS[t], Album.count_tier(t)], 16, Album.TIER_COL[t], Px.bold()))
	h.add_child(UI.spacer())
	h.add_child(UI.label("Bronze 1 · Prata 5 · Ouro 12 · Holo 25 entregas", 14, UI.MUTED))
	v.add_child(h)
	var detail: VBoxContainer = UI.vbox(8)
	var grid: GridContainer = GridContainer.new()
	grid.columns = 8
	grid.add_theme_constant_override("h_separation", 12)
	grid.add_theme_constant_override("v_separation", 12)
	for c in list:
		var card: Album.CardArt = Album.CardArt.new()
		card.concept = str(c)
		card.custom_minimum_size = Vector2(150, 210)
		card.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
		card.tooltip_text = "%s · %s" % [str(c), Album.next_text(str(c))]
		var cc: String = str(c)
		card.gui_input.connect(func(e: InputEvent) -> void:
			if e is InputEventMouseButton and (e as InputEventMouseButton).pressed:
				Sfx.play("paper")
				_card_detail(detail, cc))
		grid.add_child(card)
	v.add_child(detail)
	v.add_child(grid)
	return v


static func _card_detail(box: VBoxContainer, c: String) -> void:
	for ch in box.get_children():
		ch.queue_free()
	var p: PanelContainer = _pix_panel(Color(0.05, 0.06, 0.09, 0.95), Album.TIER_COL[Album.tier(c)])
	var h: HBoxContainer = UI.hbox(20)
	var card: Album.CardArt = Album.CardArt.new()
	card.concept = c
	card.big = true
	card.custom_minimum_size = Vector2(250, 350)
	h.add_child(card)
	var v: VBoxContainer = UI.vbox(8)
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	v.add_child(UI.label(c, 36, Color.WHITE, G.font_title))
	var inf: Array = Concepts.info(c)
	if inf.size() > 1:
		v.add_child(UI.wrap_label(str(inf[0]), 18, Color("e2e8f0")))
		v.add_child(UI.wrap_label(str(inf[1]), 16, Color("a7f3d0"), G.font_mono))
	var e: Dictionary = Album.entry(c)
	v.add_child(UI.label("%d entregas · %d de primeira · %d sem dica · %d empresa%s" % [int(e["n"]), int(e.get("f", 0)), int(e.get("nh", 0)), (e.get("cos", []) as Array).size(), "" if (e.get("cos", []) as Array).size() == 1 else "s"], 15, UI.MUTED))
	v.add_child(UI.label(Album.next_text(c), 16, Album.TIER_COL[mini(4, Album.tier(c) + 1)], G.font_bold))
	v.add_child(UI.ghost("Fechar", func() -> void: p.queue_free(), 15))
	h.add_child(v)
	p.add_child(h)
	box.add_child(p)
	UI.pop(p)


static func _tab_items() -> Control:
	var v: VBoxContainer = UI.vbox(12)
	var its: Array = Modes.items()
	v.add_child(UI.label("Prêmios do pedido dourado: %d de %d" % [its.size(), Modes.PRIZES.size()], 26, Color.WHITE, G.font_title))
	var grid: GridContainer = GridContainer.new()
	grid.columns = 4
	grid.add_theme_constant_override("h_separation", 12)
	grid.add_theme_constant_override("v_separation", 12)
	var have: Dictionary = {}
	for it in its:
		have[str(it.get("id", ""))] = it
	for pz in Modes.PRIZES:
		var got: bool = have.has(str(pz["id"]))
		var rr: String = str(pz.get("rarity", "ouro"))
		var p: PanelContainer = _pix_panel(Color(1, 1, 1, 0.06) if got else Color(1, 1, 1, 0.025), Color((Achievements.RAMP[rr] as Array)[1], 0.8) if got else Color(1, 1, 1, 0.08), 2)
		p.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var h: HBoxContainer = UI.hbox(12)
		var art: Achievements.TrophyArt = Achievements.TrophyArt.new()
		art.rarity = rr
		art.icon = str(pz.get("icon", "estrela"))
		art.unlocked = got
		art.secret = not got
		art.custom_minimum_size = Vector2(56, 56)
		h.add_child(art)
		var iv: VBoxContainer = UI.vbox(2)
		iv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		iv.add_child(UI.wrap_label(str(pz["name"]) if got else "???", 16, Color.WHITE if got else UI.MUTED, G.font_bold))
		var sub: String = "Ganho em %s · %s" % [str(have[str(pz["id"])].get("d", "")), str(G.COMPANIES.get(str(have[str(pz["id"])].get("e", "")), {}).get("name", ""))] if got else "Entregue um pedido dourado."
		iv.add_child(UI.wrap_label(sub, 13, UI.MUTED))
		h.add_child(iv)
		p.add_child(h)
		grid.add_child(p)
	v.add_child(grid)
	return v


# ---------------------------------------------------------------- desenhos em pixel

## Ícones 16x16 (chama, cronômetro, lua, calendário, pilha, baú).
class PixelIcon:
	extends Control
	var kind: String = "chama"
	var dim: bool = false
	var _t: float = 0.0

	const PAL: Dictionary = {
		"o": Color("140c1c"), "y": Color("facc15"), "b": Color("a16207"), "w": Color("f8fafc"), "g": Color("94a3b8"),
		"r": Color("ef4444"), "u": Color("fde68a"), "k": Color("1e293b"), "a": Color("38bdf8"), "p": Color("a78bfa"), "n": Color("f97316"),
	}
	const MAPS: Dictionary = {
		"chama": [
			".......o........", "......oyo.......", "......oyyo......", ".....oyyyo..o...", "....oynnyo.oo...", "....oynnnnyooyo.",
			"...oynrrrnnyyyo.", "...oynrrrrrnnyo.", "..oynrrrrrrrnnyo", "..oynrryyyyrrnyo", "..oynrywwwwyrnyo", "..oynrywwwwyrnyo",
			"...oynrywwyrnyo.", "....oynryyrnyo..", ".....oooooooo...", "................"],
		"cronometro": [
			"......oooo......", ".......oo.......", ".....oooooo..o..", "...ooawwwwaoooo.", "..oawwwwwwwwao..", ".oawwwwgwwwwwao.",
			".owwwwwgwwwwwwo.", ".owwwwwgwwwwwwo.", ".owwwwwggggwwwo.", ".owwwwwwwwwwwwo.", ".oawwwwwwwwwwao.", "..oawwwwwwwwao..",
			"...ooawwwwaoo...", ".....oooooo.....", "................", "................"],
		"lua": [
			"..........ooo...", ".........ouuo...", "........ouuo....", "........ouuo....", ".........ouuo...", "..........ooo...",
			"..oooooooooo....", "..okukkkukko....", "..okkkkkkkko.oo.", "..okukkkkkko.ok.", "..okkkkukkko.ok.", "..okkkkkkkko.ok.",
			"..okukkkkuko.ok.", "..okkkkkkkko.ok.", "oooooooooooooooo", "................"],
		"calendario": [
			"...o.......o....", "..oooooooooooo..", "..orrrrrrrrrro..", "..orrrrrrrrrro..", "..oooooooooooo..", "..owwwwwwwwwwo..",
			"..owgwgwgwgwwo..", "..owwwwwwwwwwo..", "..owgwgwyywgwo..", "..owwwwwyywwwo..", "..owgwgwgwgwwo..", "..owwwwwwwwwwo..",
			"..oooooooooooo..", "................", "................", "................"],
		"pilha": [
			"................", "....oooooooo....", "...owwwwwwwwo...", "...owgggggwwo...", "...owwwwwwwwo...", "..oowgggwwwwoo..",
			"..owwwwwwwwwwo..", "..owgggggggwwo..", ".oowwwwwwwwwwoo.", ".owwgggggwwwwwo.", ".owwwwwwwwwwwwo.", ".oooooooooooooo.",
			"................", "................", "................", "................"],
		"bau": [
			"................", "...oooooooooo...", "..oyyyyyyyyyyo..", ".oybbbbbbbbbbyo.", ".oybbbbbbbbbbyo.", ".oyyyyyooyyyyyo.",
			".oooooowwoooooo.", ".oybbbbowobbbyo.", ".oybbbbbobbbbyo.", ".oybbbbbbbbbbyo.", ".oyyyyyyyyyyyyo.", ".oooooooooooooo.",
			"................", "................", "................", "................"],
	}

	func _process(delta: float) -> void:
		_t += delta
		queue_redraw()

	func _draw() -> void:
		var m: Array = MAPS.get(kind, MAPS["chama"])
		var px: float = floor(min(size.x, size.y) / 16.0)
		px = max(px, 1.0)
		var off: Vector2 = ((size - Vector2(16, 16) * px) / 2.0).floor()
		var bob: float = 0.0
		if not dim and kind in ["chama", "bau"]:
			bob = -px if int(_t * 3.0) % 2 == 0 else 0.0
		for y in m.size():
			var row: String = m[y]
			for x in mini(16, row.length()):
				var ch: String = row[x]
				if ch == ".":
					continue
				var c: Color = PAL.get(ch, Color.MAGENTA)
				if kind == "chama" and not dim and ch in ["y", "w"] and (x * 7 + y * 3 + int(_t * 8.0)) % 9 == 0:
					c = c.lightened(0.4)
				if kind == "lua" and ch == "u" and y >= 6 and int(_t * 1.5 + x) % 5 == 0:
					c = Color("1e293b")
				if kind == "cronometro" and ch == "g" and y < 8:
					c = Color("ef4444")
				if dim:
					c = Color(c.v * 0.3, c.v * 0.32, c.v * 0.38)
				var yy: float = y * px + (bob if y < 8 else 0.0)
				draw_rect(Rect2(off + Vector2(x * px, yy), Vector2(px, px)), c)
		if kind == "cronometro" and not dim:
			# ponteiro girando
			var ang: float = _t * TAU / 6.0
			var ctr: Vector2 = off + Vector2(8, 8.5) * px
			for i in 4:
				var p: Vector2 = ctr + Vector2(sin(ang), -cos(ang)) * px * (i + 0.5)
				draw_rect(Rect2(p.floor(), Vector2(px, px)), Color("ef4444"))


## Últimos 14 dias reais: quadrado dourado = desafio feito, verde = jogou, cinza = não jogou.
class DaysStrip:
	extends Control

	func _draw() -> void:
		var n: int = 14
		var w: float = floor((size.x - (n - 1) * 6.0) / n)
		var played: Dictionary = Daily.streak()["days"]
		var ch: Dictionary = Daily.challenge_state()["days"]
		for i in n:
			var iso: String = Stats.iso_offset(i - (n - 1))
			var wd: int = Stats.weekday_of(iso)
			var x: float = i * (w + 6.0)
			var c: Color = Color(1, 1, 1, 0.07)
			if ch.has(iso):
				c = Color("facc15")
			elif played.has(iso):
				c = Color("4ade80")
			var r: Rect2 = Rect2(x, 22, w, w)
			draw_rect(r, Color(0, 0, 0, 0.5))
			draw_rect(Rect2(r.position + Vector2(2, 2), r.size - Vector2(4, 4)), c)
			if ch.has(iso) or played.has(iso):
				draw_rect(Rect2(r.position + Vector2(2, 2), Vector2(r.size.x - 4, 3)), c.lightened(0.4))
			if i == n - 1:
				draw_rect(Rect2(r.position - Vector2(3, 3), Vector2(r.size.x + 6, 3)), Color.WHITE)
				draw_rect(Rect2(r.position + Vector2(-3, r.size.y), Vector2(r.size.x + 6, 3)), Color.WHITE)
			var lb: String = Stats.WEEK_SHORT[wd]
			draw_string(Px.font(), Vector2(x + w / 2.0 - Px.text_w(lb, 8) / 2.0, 14), lb, HORIZONTAL_ALIGNMENT_LEFT, -1, 8, Color(1, 1, 1, 0.35) if wd == 6 else Color(1, 1, 1, 0.7))
			var dn: String = iso.right(2)
			draw_string(Px.bold(), Vector2(x + w / 2.0 - Px.text_w(dn, 16, true) / 2.0, 22 + w / 2.0 + 6), dn, HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Color(0, 0, 0, 0.6) if (ch.has(iso) or played.has(iso)) else Color(1, 1, 1, 0.4))
