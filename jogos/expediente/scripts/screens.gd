class_name Screens
extends RefCounted
## Telas de menu: título, escolha da empresa, relatório do fim do dia.


static func _base() -> Control:
	var root: Control = Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.theme = UI.make_theme()
	# véu em degradê para o texto ler bem sobre a cena
	var g: Gradient = Gradient.new()
	g.set_color(0, Color(0.02, 0.03, 0.05, 0.88))
	g.set_color(1, Color(0.02, 0.03, 0.05, 0.05))
	var gt: GradientTexture2D = GradientTexture2D.new()
	gt.gradient = g
	gt.fill_from = Vector2(0, 0.5)
	gt.fill_to = Vector2(1, 0.5)
	var tr: TextureRect = TextureRect.new()
	tr.texture = gt
	tr.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	tr.stretch_mode = TextureRect.STRETCH_SCALE
	tr.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(tr)
	return root


const GAME_NAME: String = "Trampo"


static func title(on_play: Callable, on_quit: Callable, on_quality: Callable, on_continue: Callable = Callable(), on_back_to: Callable = Callable()) -> Control:
	# Título: logo com a caneca, menu em lista (setas + Enter ou mouse), cartão do dia à direita
	# (ScreensExtra.attach_title) e faixa de números embaixo.
	var root: Control = Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.theme = UI.make_theme()
	root.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	var side: ColorRect = ColorRect.new()
	side.color = Color(0.03, 0.04, 0.08, 0.86)
	side.set_anchors_and_offsets_preset(Control.PRESET_LEFT_WIDE)
	side.offset_right = 690
	side.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(side)
	var edge: TextureRect = _veil(Vector2(0, 0.5), Vector2(1, 0.5), Color(0.03, 0.04, 0.08, 0.86), Color(0.03, 0.04, 0.08, 0.0))
	edge.set_anchors_and_offsets_preset(Control.PRESET_LEFT_WIDE)
	edge.offset_left = 690
	edge.offset_right = 990
	root.add_child(edge)
	root.add_child(_veil(Vector2(0.5, 1), Vector2(0.5, 0.55), Color(0.02, 0.03, 0.06, 0.85), Color(0.02, 0.03, 0.06, 0.0)))
	var col: VBoxContainer = UI.vbox(0)
	col.set_anchors_and_offsets_preset(Control.PRESET_LEFT_WIDE)
	col.offset_left = 80
	col.offset_top = 56
	col.offset_bottom = -90
	col.custom_minimum_size.x = 560
	root.add_child(col)
	# logo
	var logo: HBoxContainer = UI.hbox(18)
	var mug: Mug = Mug.new()
	mug.custom_minimum_size = Vector2(118, 132)
	mug.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	logo.add_child(mug)
	var lv: VBoxContainer = UI.vbox(0)
	lv.alignment = BoxContainer.ALIGNMENT_CENTER
	var word: HBoxContainer = UI.hbox(0)
	word.name = "Logo"
	for part in [["TRAMPO", Color.WHITE]]:
		var t: Label = UI.label(str(part[0]), 104, part[1], G.font_title)
		t.add_theme_color_override("font_shadow_color", Color("7c2d12"))
		t.add_theme_constant_override("shadow_offset_x", 0)
		t.add_theme_constant_override("shadow_offset_y", 8)
		word.add_child(t)
	lv.add_child(word)
	lv.add_child(UI.px_caps("simulador de dev de dados", 15, Color("6ee7b7")))
	logo.add_child(lv)
	col.add_child(logo)
	col.add_child(UI.label("Um expediente de SQL de verdade, da padaria à multinacional.", 18, Color("cbd5e1")))
	var gap: Control = Control.new()
	gap.custom_minimum_size.y = 26
	col.add_child(gap)
	# menu
	var menu: VBoxContainer = UI.vbox(4)
	menu.name = "TitleMenu"
	col.add_child(menu)
	var saved: Dictionary = DaySave.read()
	var last: String = str(G.save["history"][0]["e"]) if (G.save["history"] as Array).size() > 0 else ""
	if not saved.is_empty() and on_continue.is_valid():
		var cb: Button = menu_item("Continuar o dia", DaySave.summary(saved), on_continue, true)
		cb.name = "ContinueBtn"
		menu.add_child(cb)
	if saved.is_empty() and last != "" and G.COMPANIES.has(last) and on_back_to.is_valid():
		menu.add_child(menu_item("Voltar ao trabalho", str(G.COMPANIES[last]["name"]), func() -> void: on_back_to.call(last), true))
	var first: bool = menu.get_child_count() == 0
	var play: Button = menu_item("Procurar emprego", "12 empresas, da pequena à grande", on_play, first)
	play.name = "PlayBtn"
	menu.add_child(play)
	menu.add_child(menu_item("Seu visual", "", func() -> void: root.add_child(CharacterCreator.make(Callable()))))
	menu.add_child(menu_item("Ajustes", "", func() -> void: _settings_overlay(root)))
	menu.add_child(menu_item("Sair", "", on_quit))
	# foco no primeiro item (setas e Enter funcionam)
	root.ready.connect(func() -> void:
		if menu.get_child_count() > 0:
			(menu.get_child(0) as Button).grab_focus())
	# faixa de baixo: números + créditos
	var s: Dictionary = G.save
	var strip: HBoxContainer = UI.hbox(30)
	strip.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	strip.grow_vertical = Control.GROW_DIRECTION_BEGIN
	strip.offset_left = 80
	strip.offset_right = -70
	strip.offset_bottom = -22
	if int(s["days"]) > 0:
		strip.add_child(_stat(G.money_str(float(s["money"])), "na conta"))
		strip.add_child(_stat(str(int(s["days"])), "dias trabalhados"))
		strip.add_child(_stat("%dh%02d" % [int(s["minutes"]) / 60, int(s["minutes"]) % 60], "de SQL"))
		strip.add_child(_stat("%d/%d" % [UxPrefs.concepts_seen(), UxPrefs.concepts_total()], "comandos"))
	strip.add_child(UI.spacer())
	var foot: Label = UI.label("Gente e prédios desenhados pelo jogo · Feito com Godot", 13, Color(1, 1, 1, 0.4))
	foot.size_flags_vertical = Control.SIZE_SHRINK_END
	strip.add_child(foot)
	root.add_child(strip)
	return root


static func _veil(from: Vector2, to: Vector2, a: Color, b: Color) -> TextureRect:
	var g: Gradient = Gradient.new()
	g.set_color(0, a)
	g.set_color(1, b)
	var gt: GradientTexture2D = GradientTexture2D.new()
	gt.gradient = g
	gt.fill_from = from
	gt.fill_to = to
	var tr: TextureRect = TextureRect.new()
	tr.texture = gt
	tr.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	tr.stretch_mode = TextureRect.STRETCH_SCALE
	tr.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return tr


## Item do menu do título: texto grande, linha pequena embaixo, seta e barra amarela quando
## está selecionado (mouse ou setas). `big` = item principal (maior).
static func menu_item(text: String, sub: String, cb: Callable, big: bool = false) -> Button:
	var b: Button = Button.new()
	b.focus_mode = Control.FOCUS_ALL
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	b.custom_minimum_size = Vector2(520, 76 if big else (62 if sub != "" else 50))
	b.add_theme_stylebox_override("normal", StyleBoxEmpty.new())
	var hot: StyleBoxFlat = StyleBoxFlat.new()
	hot.bg_color = Color(1, 1, 1, 0.07)
	hot.border_color = Color("fbbf24")
	hot.border_width_left = 6
	b.add_theme_stylebox_override("hover", hot)
	b.add_theme_stylebox_override("focus", hot)
	b.add_theme_stylebox_override("pressed", hot)
	var h: HBoxContainer = UI.hbox(14)
	h.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	h.offset_left = 22
	h.mouse_filter = Control.MOUSE_FILTER_IGNORE
	b.add_child(h)
	var arrow: Label = UI.px_label(">", 26 if big else 20, Color("fbbf24"), false, Px.bold())
	arrow.custom_minimum_size.x = 18
	arrow.modulate.a = 0.0
	arrow.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	h.add_child(arrow)
	var tv: VBoxContainer = UI.vbox(0)
	tv.alignment = BoxContainer.ALIGNMENT_CENTER
	tv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var tl: Label = UI.label(text, 34 if big else 24, Color("e2e8f0"), G.font_title)
	tl.add_theme_color_override("font_shadow_color", UI.INK)
	tl.add_theme_constant_override("shadow_offset_y", 3)
	tv.add_child(tl)
	if sub != "":
		tv.add_child(UI.label(sub, 14, Color("94a3b8")))
	h.add_child(tv)
	for c in [h, tv]:
		for n in (c as Node).get_children():
			if n is Control:
				(n as Control).mouse_filter = Control.MOUSE_FILTER_IGNORE
	var on: Callable = func(v: bool) -> void:
		arrow.modulate.a = 1.0 if v else 0.0
		tl.add_theme_color_override("font_color", Color("fde68a") if v else Color("e2e8f0"))
		var tw: Tween = b.create_tween()
		tw.tween_property(h, "position:x", 30.0 if v else 22.0, 0.08)
	b.focus_entered.connect(func() -> void:
		on.call(true)
		Sfx.play("hover") if Sfx.has("hover") else null)
	b.focus_exited.connect(func() -> void: on.call(false))
	b.mouse_entered.connect(func() -> void: b.grab_focus())
	if cb.is_valid():
		b.pressed.connect(func() -> void:
			Sfx.play("click")
			cb.call())
	return b


## Caneca de café em pixel com vapor que sobe (logo).
class Mug:
	extends Control
	var t: float = 0.0

	func _process(d: float) -> void:
		t += d
		queue_redraw()

	func _px(x: int, y: int, w: int, h: int, c: Color) -> void:
		var p: float = 6.0
		draw_rect(Rect2(x * p, y * p, w * p, h * p), c)

	func _draw() -> void:
		var ink: Color = Color("0b0f17")
		var cup: Color = Color("f8fafc")
		var sh: Color = Color("cbd5e1")
		# vapor: 3 fios que sobem e balançam
		for i in 3:
			for k in 5:
				var ph: float = fmod(t * 0.7 + k * 0.2 + i * 0.33, 1.0)
				var y: int = int(7 - ph * 7)
				var x: int = 5 + i * 3 + int(round(sin(t * 2.5 + k * 0.9 + i) * 1.0))
				_px(x, y, 1, 1, Color(1, 1, 1, sin(ph * PI) * 0.8))
		# alça (C do lado direito)
		_px(15, 11, 4, 1, ink)
		_px(18, 11, 1, 7, ink)
		_px(15, 17, 4, 1, ink)
		_px(16, 12, 2, 5, cup)
		_px(16, 13, 1, 3, ink)
		# corpo com cantos de baixo arredondados
		_px(2, 8, 14, 1, ink)
		_px(1, 9, 1, 10, ink)
		_px(16, 9, 1, 10, ink)
		_px(2, 19, 1, 1, ink)
		_px(15, 19, 1, 1, ink)
		_px(3, 20, 12, 1, ink)
		_px(2, 9, 14, 10, cup)
		_px(3, 19, 12, 1, sh)
		_px(13, 10, 2, 9, sh)
		_px(3, 10, 1, 7, Color(1, 1, 1))
		# boca da caneca com o café
		_px(2, 9, 14, 2, Color("78350f"))
		_px(3, 9, 5, 1, Color("b45309"))
		# coração de chantilly não: um "<>" de código
		_px(6, 13, 1, 1, Color("f59e0b"))
		_px(5, 14, 1, 1, Color("f59e0b"))
		_px(6, 15, 1, 1, Color("f59e0b"))
		_px(10, 13, 1, 1, Color("f59e0b"))
		_px(11, 14, 1, 1, Color("f59e0b"))
		_px(10, 15, 1, 1, Color("f59e0b"))
		_px(8, 13, 1, 3, Color("f59e0b"))
		# pires
		_px(0, 21, 19, 1, ink)
		_px(0, 20, 1, 1, ink)
		_px(18, 20, 1, 1, ink)
		_px(1, 20, 2, 1, Color("94a3b8"))
		_px(15, 20, 3, 1, Color("94a3b8"))


static func _settings_overlay(root: Control) -> void:
	var cover: ColorRect = ColorRect.new()
	cover.color = Color(0.02, 0.03, 0.05, 0.8)
	cover.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	cover.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	root.add_child(cover)
	var cc: CenterContainer = CenterContainer.new()
	cc.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	cover.add_child(cc)
	var p: PanelContainer = UI.px_panel(Color(0.06, 0.08, 0.12, 0.98), Vector2(18, 14))
	p.custom_minimum_size = Vector2(980, 640)
	cc.add_child(p)
	var v: VBoxContainer = UI.vbox(12)
	p.add_child(v)
	v.add_child(UI.px_label("Ajustes", 32, Color.WHITE, true, G.font_title))
	var body: Control = UxSettings.build(null)
	body.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(body)
	v.add_child(UI.px_button("Fechar", Color("10b981"), func() -> void: cover.queue_free(), 18))
	UI.pop(p)


## [leva I] Tela de carregamento com uma dica de SQL.
static func loading(key: String) -> Control:
	var root: Control = Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.theme = UI.make_theme()
	root.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	var bg: ColorRect = ColorRect.new()
	bg.color = Color(0.03, 0.04, 0.06, 0.96)
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.add_child(bg)
	var cc: CenterContainer = CenterContainer.new()
	cc.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.add_child(cc)
	var v: VBoxContainer = UI.vbox(16)
	v.custom_minimum_size.x = 620
	cc.add_child(v)
	var c: Dictionary = G.COMPANIES.get(key, G.comp())
	v.add_child(UI.px_caps("Abrindo o expediente", 16, Color(c["color"]).lightened(0.3)))
	v.add_child(UI.px_label(str(c["name"]), 44, Color.WHITE))
	var keys: Array = Concepts.INFO.keys()
	var seen: Dictionary = G.save.get("concepts", {})
	var pool: Array = keys.filter(func(k: Variant) -> bool: return seen.has(k))
	if pool.size() < 3:
		pool = ["SELECT", "WHERE", "ORDER BY", "COUNT", "LIKE", "IS NULL", "DISTINCT", "GROUP BY"].filter(func(k: Variant) -> bool: return Concepts.INFO.has(k))
	if pool.is_empty():
		pool = keys
	var k2: String = str(pool[randi() % pool.size()])
	var inf: Array = Concepts.info(k2)
	var p: PanelContainer = UI.px_panel(Color("172033"), Vector2(14, 10))
	var pv: VBoxContainer = UI.vbox(6)
	pv.add_child(UI.px_caps("Você sabia?  " + k2, 14, UI.GOLD))
	if not inf.is_empty():
		pv.add_child(UI.wrap_label(str(inf[0]), 20, Color.WHITE))
		pv.add_child(UI.wrap_label(str(inf[1]), 17, Color("fcd34d"), G.font_mono))
	p.add_child(pv)
	v.add_child(p)
	var dots: Label = UI.px_num("...", 24, UI.MUTED)
	v.add_child(dots)
	var tw: Tween = dots.create_tween().set_loops()
	tw.tween_callback(func() -> void: dots.text = "." if dots.text.length() >= 3 else dots.text + ".").set_delay(0.25)
	return root


static func _stat(big: String, small: String) -> Control:
	var v: VBoxContainer = UI.vbox(2)
	v.add_child(UI.px_num(big, 24, Color.WHITE))
	v.add_child(UI.label(small, 14, UI.MUTED))
	return v


static func pick(on_pick: Callable, on_back: Callable, on_hover: Callable) -> Control:
	var root: Control = Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.theme = UI.make_theme()
	var veil: ColorRect = ColorRect.new()
	veil.color = Color(0.02, 0.03, 0.05, 0.6)
	veil.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	veil.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(veil)
	var v: VBoxContainer = UI.vbox(18)
	v.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	v.offset_left = 60
	v.offset_right = -60
	v.offset_top = 40
	v.offset_bottom = -30
	root.add_child(v)
	var head: HBoxContainer = UI.hbox(16)
	var hv: VBoxContainer = UI.vbox(2)
	hv.add_child(UI.label("VAGAS ABERTAS", 16, Color("6ee7b7"), G.font_bold))
	hv.add_child(UI.label("Onde você vai trabalhar hoje?", 44, Color.WHITE, G.font_bold))
	head.add_child(hv)
	head.add_child(UI.spacer())
	# [leva I] sequência e comandos vistos
	var sk: int = UxPrefs.streak()
	if sk > 0:
		head.add_child(UI.chip("%d dia%s seguido%s" % [sk, "" if sk == 1 else "s", "" if sk == 1 else "s"], UI.GOLD, 15))
	head.add_child(UI.chip("Comandos %d/%d" % [UxPrefs.concepts_seen(), UxPrefs.concepts_total()], Color("6ee7b7"), 15))
	head.add_child(UI.ghost("Voltar", on_back, 17))
	v.add_child(head)
	var row: HBoxContainer = UI.hbox(20)
	row.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(row)
	var last: String = str(G.save["history"][0]["e"]) if (G.save["history"] as Array).size() > 0 else ""
	for sz in ["pequena", "media", "grande"]:
		var slot: PanelContainer = PanelContainer.new()
		slot.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		slot.add_theme_stylebox_override("panel", StyleBoxEmpty.new())
		row.add_child(slot)
		var pick_c: String = last if G.companies_of(sz).has(last) else G.roll_company(sz)
		_fill_slot(slot, sz, pick_c, on_pick, on_hover)
	# onde já trabalhou
	var worked: Array = []
	for c in G.COMPANIES:
		if int(G.career(c)["days"]) > 0:
			worked.append(c)
	if not worked.is_empty():
		var wh: HBoxContainer = UI.hbox(10)
		wh.add_child(UI.label("VOLTAR PARA:", 13, UI.MUTED, G.font_bold))
		for c in worked:
			var cd: Dictionary = G.COMPANIES[c]
			wh.add_child(UI.ghost("%s · %s" % [cd["name"], G.cargo_name(c)], func() -> void: on_pick.call(c), 14))
		v.add_child(wh)
	return root


static func _fill_slot(slot: PanelContainer, sz: String, key: String, on_pick: Callable, on_hover: Callable) -> void:
	for c in slot.get_children():
		c.queue_free()
	var n: int = G.companies_of(sz).size()
	var reroll: Callable = func() -> void:
		Sfx.play("click")
		_fill_slot(slot, sz, G.roll_company(sz, key), on_pick, on_hover)
		on_hover.call(slot.get_meta("key", key))
	slot.set_meta("key", key)
	slot.add_child(_company_card(key, on_pick, on_hover, reroll if n > 1 else Callable(), n))


static func _company_card(key: String, on_pick: Callable, on_hover: Callable, reroll: Callable = Callable(), n_size: int = 1) -> Control:
	var c: Dictionary = G.COMPANIES[key]
	var car: Dictionary = G.career(key)
	var sz: String = str(c.get("size_id", "pequena"))
	var locked: bool = not UxPrefs.size_open(sz) and int(car["days"]) == 0  # [leva I] trava suave
	var rec: bool = UxPrefs.recommended_size() == sz
	var p: PanelContainer = PanelContainer.new()
	p.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var s: StyleBoxFlat = UI.panel_style(Color(0.05, 0.065, 0.09, 0.94), 22)
	s.border_color = Color(c["color"], 0.45)
	s.set_border_width_all(2)
	s.border_width_top = 6
	UI._pad(s, 24, 20)
	p.add_theme_stylebox_override("panel", s)
	p.mouse_entered.connect(func() -> void:
		s.border_color = c["color"]
		on_hover.call(key))
	p.mouse_exited.connect(func() -> void: s.border_color = Color(c["color"], 0.45))
	var v: VBoxContainer = UI.vbox(10)
	p.add_child(v)
	var top: HBoxContainer = UI.hbox(8)
	top.add_child(UI.chip("EMPRESA " + str(G.SIZE_NAMES.get(c["size_id"], "")).to_upper(), c["color"], 14))
	top.add_child(UI.chip(str(c["people"]), Color("94a3b8"), 13))
	if rec and not locked:
		top.add_child(UI.chip("RECOMENDADA", UI.GOLD, 13))
	top.add_child(UI.spacer())
	if reroll.is_valid():
		top.add_child(UI.ghost("Sortear outra (%d)" % n_size, reroll, 13))
	v.add_child(top)
	v.add_child(UI.wrap_label(c["name"], 32, Color.WHITE, G.font_bold))
	if str(c.get("ramo", "")) != "":
		v.add_child(UI.label(str(c["ramo"]), 14, c["color"].lightened(0.35), G.font_bold))
	v.add_child(UI.wrap_label(c["pitch"], 16, Color("cbd5e1")))
	v.add_child(UI.label("VOCÊ VAI USAR", 12, UI.MUTED, G.font_bold))
	v.add_child(UI.wrap_label(c["learn"], 15, Color("e2e8f0"), G.font_mono))
	var grid: GridContainer = GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 24)
	grid.add_theme_constant_override("v_separation", 4)
	grid.add_child(UI.label("Por pedido", 14, UI.MUTED))
	grid.add_child(UI.label(G.money_str(float(c["pay"]) * G.salary_mult(key)), 16, Color("86efac"), G.font_mono_bold))
	grid.add_child(UI.label("Pedidos por dia", 14, UI.MUTED))
	grid.add_child(UI.label(str(c["per_day"]), 16, Color.WHITE, G.font_mono_bold))
	grid.add_child(UI.label("Seu cargo", 14, UI.MUTED))
	grid.add_child(UI.label(G.cargo_name(key), 16, Color.WHITE, G.font_bold))
	grid.add_child(UI.label("Dias aqui", 14, UI.MUTED))
	grid.add_child(UI.label("%d%s" % [int(car["days"]), ("  ·  melhor nota " + str(car["best"])) if str(car["best"]) != "" else ""], 16, Color.WHITE, G.font_bold))
	v.add_child(grid)
	if G.cargo_index(key) < G.CARGOS.size() - 1:
		v.add_child(UI.bar(G.rep_progress(key), c["color"], 8))
		v.add_child(UI.label(G.next_cargo_info(key), 13, UI.MUTED))
	v.add_child(UI.label("QUEM TRABALHA LÁ", 12, UI.MUTED, G.font_bold))
	var tm: HFlowContainer = HFlowContainer.new()
	tm.add_theme_constant_override("h_separation", 8)
	tm.add_theme_constant_override("v_separation", 6)
	for pid in (c["team"] as Array).slice(0, 8):
		var pb: VBoxContainer = UI.vbox(2)
		pb.add_child(UI.avatar(pid, 40))
		pb.tooltip_text = "%s · %s" % [G.person(pid)["name"], G.person(pid).get("role", "")]
		var hl: Label = UI.label(Talk.hearts(G.aff_in(key, pid)).left(int(G.aff_in(key, pid) / 20.0)) if G.aff_in(key, pid) >= 20.0 else "", 10, Color("fda4af"))
		pb.add_child(hl)
		tm.add_child(pb)
	v.add_child(tm)
	var fill: Control = Control.new()
	fill.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(fill)
	if locked:
		p.modulate = Color(0.78, 0.8, 0.86)
		var lk: PanelContainer = UI.px_panel(Color("3b2f12"), Vector2(10, 6))
		var lv: VBoxContainer = UI.vbox(2)
		lv.add_child(UI.px_caps("Ainda puxado para você", 13, UI.GOLD))
		lv.add_child(UI.wrap_label(UxPrefs.size_need(sz), 15, Color("fde68a")))
		lk.add_child(lv)
		v.add_child(lk)
		var fb: Button = UI.ghost("Trabalhar mesmo assim", Callable(), 17)
		fb.custom_minimum_size.y = 50
		var armed: Array = [false]
		fb.pressed.connect(func() -> void:
			Sfx.play("click")
			if not armed[0]:
				armed[0] = true
				fb.text = "Tem certeza? Clique de novo"
				return
			on_pick.call(key))
		v.add_child(fb)
		return p
	var b: Button = UI.action("Trabalhar aqui", c["color"].darkened(0.05), func() -> void: on_pick.call(key), false, 20)
	b.custom_minimum_size.y = 54
	v.add_child(b)
	return p


static func briefing(key: String, on_start: Callable, on_back: Callable) -> Control:
	# [leva I] ritual curto: 1 frase do chefe + "Bater o ponto" (sem parede de texto)
	var root: Control = _base()
	root.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	var c: Dictionary = G.COMPANIES[key]
	var car: Dictionary = G.career(key)
	var card: PanelContainer = UI.px_panel(Color(0.04, 0.05, 0.08, 0.86), Vector2(26, 20))
	card.set_anchors_and_offsets_preset(Control.PRESET_CENTER_LEFT)
	card.grow_vertical = Control.GROW_DIRECTION_BOTH
	card.offset_left = 70
	card.custom_minimum_size.x = 660
	root.add_child(card)
	var v: VBoxContainer = UI.vbox(14)
	card.add_child(v)
	v.add_child(UI.px_caps("%s · dia %d · %s" % [Life.label(), int(car["days"]) + 1, G.cargo_name(key)], 14, Color(c["color"]).lightened(0.3)))
	var nm: Label = UI.wrap_label(c["name"], 54, Color.WHITE, G.font_bold)
	nm.add_theme_color_override("font_shadow_color", UI.INK)
	nm.add_theme_constant_override("shadow_offset_x", 4)
	nm.add_theme_constant_override("shadow_offset_y", 4)
	v.add_child(nm)
	var boss: Dictionary = G.person(c["boss"])
	var lines: Dictionary = {
		"padaria": "Bom dia, meu bem! O caderninho aposentou: agora é tudo no computador.",
		"loja": "Bem-vindo ao time! Hoje o pessoal vai te chamar bastante.",
		"atlas": "Bom dia. Dia cheio no Q4. Se travar, fale com o Marcos.",
	}
	if not lines.has(key):
		lines[key] = "Bom dia! Hoje tem bastante coisa. Aqui todo mundo se ajuda."
	if int(car["days"]) > 0:
		lines[key] = ["Bom dia! Pronto(a) para mais um?", "Chegou! O café tá fresco.", "Bom dia. Hoje vamos com calma... ou não."][int(car["days"]) % 3]
	var qh: HBoxContainer = UI.hbox(14)
	qh.add_child(UI.avatar(c["boss"], 60))
	var q: PanelContainer = UI.px_panel(Color("f8fafc"), Vector2(14, 8))
	q.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var qv: VBoxContainer = UI.vbox(2)
	qv.add_child(UI.label(str(boss["name"]), 14, Color("475569"), G.font_bold))
	qv.add_child(UI.wrap_label(str(lines[key]), 20, Color("0f172a"), G.font_bold))
	q.add_child(qv)
	qh.add_child(q)
	v.add_child(qh)
	# ontem
	for h in G.save.get("history", []):
		if str(h.get("e", "")) == key:
			v.add_child(UI.px_label("Último dia aqui: nota %s · %s" % [h.get("nota", "?"), G.money_str(float(h.get("r", 0)))], 16, Color("cbd5e1")))
			break
	var half: bool = UxPrefs.half_day()
	var chips: HBoxContainer = UI.hbox(8)
	var nped: int = int(c["per_day"])
	var chip_n: PanelContainer = UI.chip("Hoje: %d pedidos" % (min(nped, UxPrefs.HALF_TASKS) if half else nped), Color(c["color"]), 15)
	chips.add_child(chip_n)
	chips.add_child(UI.chip("Ritmo: " + UxPrefs.SPEED_NAMES[clampi(int(G.save["settings"].get("speed", 1)) if bool(G.save["settings"].get("speed_user", false)) else (0 if G.best_cargo() <= 1 else 1), 0, 2)], Color("94a3b8"), 15))
	v.add_child(chips)
	# duração do dia
	var dur: HBoxContainer = UI.hbox(8)
	var full_b: Button = UI.px_button("Dia cheio  09-18", Color("2563eb") if not half else Color("1e293b"), Callable(), 16)
	var half_b: Button = UI.px_button("Meio expediente  09-13", Color("2563eb") if half else Color("1e293b"), Callable(), 16)
	var paint: Callable = func() -> void:
		var hh: bool = UxPrefs.half_day()
		for pair in [[full_b, not hh], [half_b, hh]]:
			var col: Color = Color("2563eb") if pair[1] else Color("1e293b")
			(pair[0] as Button).add_theme_stylebox_override("normal", UI.px_frame(col, 3, Vector2(12, 5)))
			(pair[0] as Button).add_theme_stylebox_override("hover", UI.px_frame(col.lightened(0.14), 3, Vector2(12, 5)))
		(chip_n.get_child(0) as Label).text = "Hoje: %d pedidos" % (min(nped, UxPrefs.HALF_TASKS) if hh else nped)
	full_b.pressed.connect(func() -> void:
		Sfx.play("click")
		G.save["settings"]["half_day"] = false
		paint.call())
	half_b.pressed.connect(func() -> void:
		Sfx.play("click")
		G.save["settings"]["half_day"] = true
		paint.call())
	dur.add_child(full_b)
	dur.add_child(half_b)
	v.add_child(dur)
	# 1º dia: tutorial curto (dá para pular)
	var tut: bool = UxPrefs.tutorial_due(key)
	var skip: Array = [false]
	if tut:
		var th: HBoxContainer = UI.hbox(10)
		th.add_child(UI.px_label("Primeiro dia: %s te mostra o básico." % boss["name"], 16, Color("a7f3d0")))
		var sb: Button = UI.ghost("Já sei jogar", Callable(), 14)
		sb.pressed.connect(func() -> void:
			Sfx.play("click")
			skip[0] = not skip[0]
			sb.text = "Vou pular o tutorial" if skip[0] else "Já sei jogar")
		th.add_child(sb)
		v.add_child(th)
	var row: HBoxContainer = UI.hbox(12)
	var b: Button = UI.px_button("Bater o ponto", Color(c["color"]).darkened(0.1), Callable(), 26)
	b.name = "PunchBtn"
	b.custom_minimum_size = Vector2(320, 66)
	b.pressed.connect(func() -> void:
		Sfx.play("stamp")
		UxPrefs.want_tutorial = tut and not skip[0]
		if tut and skip[0]:
			G.save["tutorial_done"] = true
		G.write_save()
		on_start.call())
	row.add_child(b)
	row.add_child(UI.px_button("Outra empresa", Color("1e293b"), on_back, 16))
	v.add_child(row)
	return root


static func report(r: Dictionary, on_next: Callable, on_change: Callable, on_menu: Callable, on_leave: Callable = Callable()) -> Control:  # [leva E] on_leave
	# [leva I] fim do dia em etapas: carimbo e dinheiro -> pedidos um a um -> cargo e novidades -> amanhã -> botões.
	# Clique ou Espaço pula a animação.
	var root: Control = Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.theme = UI.make_theme()
	root.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	var bg: ColorRect = ColorRect.new()
	bg.color = Color(0.03, 0.04, 0.06, 0.9)
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.add_child(bg)
	var sc: ScrollContainer = ScrollContainer.new()
	sc.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	root.add_child(sc)
	var mc: MarginContainer = MarginContainer.new()
	mc.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	for side in ["left", "right"]:
		mc.add_theme_constant_override("margin_" + side, 70)
	mc.add_theme_constant_override("margin_top", 36)
	mc.add_theme_constant_override("margin_bottom", 36)
	sc.add_child(mc)
	var cols: HBoxContainer = UI.hbox(36)
	mc.add_child(cols)
	var c: Dictionary = G.comp()
	var beats: Array = []  # [Control, atraso]
	# ---------- etapa 1: carimbo + dinheiro
	var left: VBoxContainer = UI.vbox(16)
	left.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	cols.add_child(left)
	left.add_child(UI.px_caps("Fim do expediente · " + str(c["name"]), 15, Color(c["color"]).lightened(0.3)))
	var top: HBoxContainer = UI.hbox(30)
	var stamp: Label = UI.label(r["grade"], 150, _grade_color(r["grade"]), G.font_title)
	stamp.add_theme_color_override("font_outline_color", Color(_grade_color(r["grade"]), 0.25))
	stamp.add_theme_constant_override("outline_size", 18)
	stamp.custom_minimum_size = Vector2(170, 170)
	stamp.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	stamp.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	top.add_child(stamp)
	var tv: VBoxContainer = UI.vbox(4)
	tv.alignment = BoxContainer.ALIGNMENT_CENTER
	var gtxt: Dictionary = {"S": "Lendário. A empresa inteira comentou.", "A": "Dia excelente!", "B": "Bom dia de trabalho.", "C": "Deu conta, mas foi corrido.", "D": "Dia difícil. Amanhã tem mais."}
	tv.add_child(UI.label(gtxt.get(r["grade"], ""), 32, Color.WHITE, G.font_bold))
	var money: Label = UI.px_num("R$ 0", 48, Color("86efac"))
	tv.add_child(money)
	if float(r["bonus"]) > 0.0:
		tv.add_child(UI.label("inclui bônus de nota " + G.money_str(r["bonus"]), 15, Color("a7f3d0")))
	if float(r.get("spent", 0)) > 0.0:
		tv.add_child(UI.label("presentes: −" + G.money_str(r["spent"]), 15, Color("f9a8d4")))
	top.add_child(tv)
	left.add_child(top)
	# ---------- etapa 2: números + pedidos um a um
	var nums: HBoxContainer = UI.hbox(14)
	for st in [["%d/%d" % [r["delivered"], r["total"]], "entregues"], [str(r["first_try"]), "de primeira"], ["%+d" % int(r.get("rep_gain", 0)), "reputação"], ["%d min" % int(r["mins"]), "estudando"]]:
		var sp: PanelContainer = UI.px_panel(Color("141b29"), Vector2(12, 6))
		sp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var spv: VBoxContainer = UI.vbox(2)
		spv.add_child(UI.px_num(str(st[0]), 24, Color.WHITE))
		spv.add_child(UI.label(str(st[1]), 14, UI.MUTED))
		sp.add_child(spv)
		nums.add_child(sp)
	left.add_child(nums)
	beats.append([nums, 1.7])
	var lp: PanelContainer = UI.px_panel(Color("111827"), Vector2(14, 10))
	var lv: VBoxContainer = UI.vbox(8)
	lp.add_child(lv)
	lv.add_child(UI.px_caps("O dia", 13, UI.MUTED))
	left.add_child(lp)
	beats.append([lp, 0.25])
	for it in r["list"]:
		var row: VBoxContainer = UI.vbox(2)
		var h: HBoxContainer = UI.hbox(10)
		h.add_child(UI.avatar(it["from"], 28))
		var tl: Label = UI.label(it["title"], 16, Color.WHITE, G.font_bold)
		tl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		h.add_child(tl)
		var stt: String = it["status"]
		if stt == "entregue":
			var txt: String = "entregue  +" + G.money_str(it["paid"])
			if it["delegated"]:
				txt = "pelo time  +" + G.money_str(it["paid"])
			elif it["late"]:
				txt = "atrasado  +" + G.money_str(it["paid"])
			h.add_child(UI.label(txt, 15, Color("86efac"), G.font_bold))
		else:
			h.add_child(UI.label("faltou", 15, Color("fca5a5"), G.font_bold))
		row.add_child(h)
		if str(it.get("sol", "")) != "":
			row.add_child(UI.wrap_label("Uma resposta: " + str(it["sol"]).replace("\n", " "), 13, Color("94a3b8"), G.font_mono))
		lv.add_child(row)
		beats.append([row, 0.18])
	# ---------- etapa 3: cargo, novidades e seções dos sistemas
	var b3: VBoxContainer = UI.vbox(12)
	if r["promoted"]:
		var pr: PanelContainer = UI.px_panel(Color(c["color"]).darkened(0.35), Vector2(14, 10))
		var ph: VBoxContainer = UI.vbox(2)
		ph.add_child(UI.px_caps("Promoção!", 16, Color.WHITE))
		ph.add_child(UI.wrap_label("Agora você é " + str(r["cargo"]) + ". " + str(r.get("perk", "")), 19, Color.WHITE))
		pr.add_child(ph)
		b3.add_child(pr)
	else:
		b3.add_child(UI.px_bar(float(r.get("rep_prog", 0.0)), Color(c["color"]), 520, 14))
		b3.add_child(UI.label(G.next_cargo_info(G.company), 15, UI.MUTED))
	var fresh: Array = Unlocks.fresh()
	if not fresh.is_empty():
		G.write_save()
		var np: PanelContainer = UI.px_panel(Color("1e1b4b"), Vector2(14, 10))
		var nv: VBoxContainer = UI.vbox(6)
		nv.add_child(UI.px_caps("Novidades liberadas", 14, Color("c4b5fd")))
		for ln in fresh:
			nv.add_child(UI.wrap_label(str(ln), 17, Color.WHITE))
		np.add_child(nv)
		b3.add_child(np)
	if not (r.get("friends", []) as Array).is_empty():
		var fh: HBoxContainer = UI.hbox(14)
		fh.add_child(UI.px_caps("Mais próximos", 13, UI.MUTED))
		for f in r["friends"]:
			var fb: HBoxContainer = UI.hbox(6)
			fb.add_child(UI.avatar(f["id"], 30))
			fb.add_child(UI.label("%s  %s" % [G.person(f["id"])["name"], Talk.hearts(float(f["aff"]))], 15, Color("fda4af")))
			fh.add_child(fb)
		b3.add_child(fh)
	for sec in r.get("extra", []):
		var xp: PanelContainer = UI.px_panel(Color("111827"), Vector2(14, 10))
		var xv: VBoxContainer = UI.vbox(6)
		xp.add_child(xv)
		xv.add_child(UI.px_caps(str(sec.get("title", "")), 13, UI.MUTED))
		for ln in sec.get("lines", []):
			xv.add_child(UI.wrap_label(str(ln), 16, Color.WHITE))
		b3.add_child(xp)
	left.add_child(b3)
	beats.append([b3, 0.5])
	# ---------- direita: amanhã + botões + código do site
	var right: VBoxContainer = UI.vbox(14)
	right.custom_minimum_size.x = 440
	cols.add_child(right)
	var tp: PanelContainer = UI.px_panel(Color("172033"), Vector2(16, 12))
	var tvv: VBoxContainer = UI.vbox(8)
	tvv.add_child(UI.px_caps("Amanhã", 15, UI.GOLD))
	for ln in _tomorrow(r):
		tvv.add_child(UI.wrap_label(str(ln), 18, Color.WHITE))
	tp.add_child(tvv)
	right.add_child(tp)
	beats.append([tp, 0.6])
	var btns: VBoxContainer = UI.vbox(10)
	if on_leave.is_valid():  # [leva E] sair do prédio: rua e casa
		var bl: Button = UI.px_button("Sair do prédio", Color("0f766e"), on_leave, 24)
		bl.name = "LeaveBtn"
		bl.custom_minimum_size.y = 62
		btns.add_child(bl)
	var b1: Button = UI.px_button("Próximo dia aqui", Color(c["color"]).darkened(0.1), on_next, 24)
	b1.name = "NextBtn"
	b1.custom_minimum_size.y = 62
	btns.add_child(b1)
	var br: HBoxContainer = UI.hbox(10)
	var bch: Button = UI.px_button("Trocar de empresa", Color("334155"), on_change, 17)
	bch.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	br.add_child(bch)
	var bm: Button = UI.px_button("Menu", Color("1e293b"), on_menu, 17)
	br.add_child(bm)
	btns.add_child(br)
	right.add_child(btns)
	beats.append([btns, 0.4])
	var cp: PanelContainer = UI.px_panel(Color("0f1520"), Vector2(14, 10))
	var cv: VBoxContainer = UI.vbox(6)
	cp.add_child(cv)
	cv.add_child(UI.px_caps("Código para o site", 13, UI.MUTED))
	cv.add_child(UI.wrap_label("Cole no Mendonça em Banco de dados > Expediente.", 14, Color("cbd5e1")))
	var code: LineEdit = LineEdit.new()
	code.text = r["code"]
	code.editable = false
	code.add_theme_font_override("font", G.font_mono)
	code.add_theme_font_size_override("font_size", 12)
	cv.add_child(code)
	var copied: Label = UI.label("", 14, Color("86efac"), G.font_bold)
	var cb: Button = UI.ghost("Copiar de novo", func() -> void:
		DisplayServer.clipboard_set(r["code"])
		copied.text = "Copiado!"
		Sfx.play("ok"), 14)
	var crow: HBoxContainer = UI.hbox(10)
	crow.add_child(cb)
	crow.add_child(copied)
	cv.add_child(crow)
	right.add_child(cp)
	beats.append([cp, 0.2])
	DisplayServer.clipboard_set(str(r["code"]))
	copied.text = "Já copiado para colar no site."
	# ---------- animação em etapas
	for bt in beats:
		(bt[0] as Control).modulate.a = 0.0
	stamp.pivot_offset = Vector2(85, 85)
	stamp.scale = Vector2(2.4, 2.4)
	stamp.modulate.a = 0.0
	stamp.rotation = -0.3
	var tw: Tween = root.create_tween()
	tw.tween_interval(0.35)
	tw.tween_property(stamp, "modulate:a", 1.0, 0.05)
	tw.parallel().tween_property(stamp, "scale", Vector2.ONE, 0.28).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.parallel().tween_property(stamp, "rotation", -0.08, 0.28)
	tw.tween_callback(func() -> void: Sfx.play("stamp"))
	tw.tween_method(func(x: float) -> void: money.text = G.money_str(x), 0.0, float(r["earned"]), 1.0).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	tw.tween_callback(func() -> void: Sfx.play("cash"))
	for bt in beats:
		var node: Control = bt[0]
		tw.tween_interval(float(bt[1]) * 0.6)
		tw.tween_property(node, "modulate:a", 1.0, 0.25)
		tw.tween_callback(func() -> void: Sfx.play("paper", 1.3))
	if r["promoted"]:
		tw.tween_callback(func() -> void: Sfx.play("promo"))
	var skip: Callable = func() -> void:
		if tw.is_valid() and tw.is_running():
			tw.custom_step(60.0)
	var keyl: KeyCatcher = KeyCatcher.new()
	keyl.cb = skip
	root.add_child(keyl)
	return root


## "Amanhã": gancho para voltar (promoção, comando novo que pode aparecer, colega, dia da semana).
static func _tomorrow(r: Dictionary) -> Array:
	var out: Array = []
	out.append("%s na %s." % [Life.label(), G.comp()["name"]])
	if bool(r.get("promoted", false)):
		out.append("Você começa como %s. Os pedidos ficam maiores." % r.get("cargo", ""))
	var max_lvl: int = int(G.comp()["base_lvl"]) + G.cargo_index(G.company)
	var seen: Dictionary = G.career(G.company)["seen"]
	var known: Dictionary = G.save.get("concepts", {})
	for t in G.load_tasks(G.company):
		if int(t["lvl"]) <= max_lvl and not seen.has(t["id"]) and str(t.get("concept", "")) != "" and not known.has(str(t.get("concept", ""))) and str(t.get("concept", "")) != "SELECT":
			out.append("Pode aparecer um comando novo: %s." % t["concept"])
			break
	var best: String = ""
	var ba: float = 0.0
	for f in r.get("friends", []):
		if float(f["aff"]) > ba:
			ba = float(f["aff"])
			best = str(f["id"])
	if best != "":
		out.append("%s quer saber como foi seu dia." % G.person(best)["name"])
	return out


## Clique, Espaço ou Enter pulam a animação do relatório.
class KeyCatcher:
	extends Node
	var cb: Callable

	func _input(ev: InputEvent) -> void:
		if ev is InputEventMouseButton and (ev as InputEventMouseButton).pressed:
			cb.call()
		var k: InputEventKey = ev as InputEventKey
		if k and k.pressed and k.keycode in [KEY_SPACE, KEY_ENTER, KEY_ESCAPE]:
			cb.call()


static func _grade_color(g: String) -> Color:
	match g:
		"S":
			return Color("facc15")
		"A":
			return Color("4ade80")
		"B":
			return Color("60a5fa")
		"C":
			return Color("fb923c")
	return Color("f87171")
