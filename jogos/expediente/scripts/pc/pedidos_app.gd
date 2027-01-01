class_name PcPedidos
extends VSplitContainer
## App Pedidos: lista dos pedidos de hoje e a leitura do escolhido (prazo, o que se espera, Ajuda,
## e o fio das entregas: cada devolução vira resposta com o SQL que ele mandou). [leva B]

var pc: PCScreen
var list_box: VBoxContainer
var read_scroll: ScrollContainer
var read_box: VBoxContainer
var help_b: MenuButton
var _shown_uid: int = -1
var _want_cache: Dictionary = {}  # uid -> {cols, rows}


func setup(p: PCScreen) -> void:
	pc = p
	split_offset = 0
	add_theme_constant_override("separation", 10)
	var top: VBoxContainer = UI.vbox(6)
	top.custom_minimum_size.y = 150
	top.add_child(UI.os_label("HOJE", 16, Color("aab6d3"), true, true))
	var sc: ScrollContainer = ScrollContainer.new()
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	list_box = UI.vbox(6)
	list_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sc.add_child(list_box)
	top.add_child(sc)
	add_child(top)
	var bottom: PanelContainer = PanelContainer.new()
	bottom.add_theme_stylebox_override("panel", UI.px_box(Color("1a1f31"), UI.OS_DARK, UI.OS_LIGHT, UI.OS_LINE, 2, 6))
	read_scroll = ScrollContainer.new()
	read_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	read_box = UI.vbox(10)
	read_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	read_scroll.add_child(read_box)
	bottom.add_child(read_scroll)
	add_child(bottom)


func _ready() -> void:
	# a lista fica com ~38% da altura
	await get_tree().process_frame
	split_offset = int(size.y * 0.38) - int(size.y / 2.0)


# ---------------------------------------------------------------- lista

func refresh_list() -> void:
	for c in list_box.get_children():
		c.queue_free()
	var any: bool = false
	for t in pc.day.tasks:
		if t["status"] == "futuro":
			continue
		list_box.add_child(_card(t))
		any = true
	if not any:
		list_box.add_child(UI.px_wrap("Ainda nenhum pedido. Quando alguém pedir, aparece aqui.", 17, UI.OS_MUTED))


func _card(t: Dictionary) -> Button:
	var b: Button = Button.new()
	b.focus_mode = Control.FOCUS_NONE
	b.custom_minimum_size.y = 62
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	var sel: bool = not pc.cur.is_empty() and pc.cur.get("uid", -1) == t["uid"]
	var base: Color = Color("2b3552") if sel else Color("20263a")
	UI.px_style_button(b, base, 15)
	if sel:
		b.add_theme_stylebox_override("normal", UI.px_box(base, G.comp()["color"], G.comp()["color"].darkened(0.4), UI.OS_LINE, 2, 12))
	if t.get("golden", false):  # [leva J] pedido dourado
		b.add_theme_stylebox_override("normal", UI.px_box(Color("3a3110") if sel else Color("2c2610"), Color("facc15"), Color("a16207"), UI.OS_LINE, 3, 12))
	b.pressed.connect(func() -> void:
		Sfx.play("click")
		pc.select(t))
	var h: HBoxContainer = UI.hbox(8)
	h.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	h.offset_left = 10
	h.offset_right = -10
	h.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var av: Control = UI.avatar(t["from"], 34)
	av.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var ac: CenterContainer = CenterContainer.new()
	ac.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ac.add_child(av)
	h.add_child(ac)
	var v: VBoxContainer = UI.vbox(2)
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var tl: Label = UI.os_label(str(t["title"]), 17, Color.WHITE, true)
	tl.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	tl.custom_minimum_size.x = 80
	tl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.add_child(tl)
	var sub: Label
	match str(t["status"]):
		"entregue":
			sub = UI.os_label("Entregue  +%s" % G.money_str(t["paid"]), 15, Color("86efac"), true)
		"delegado":
			sub = UI.os_label("Com %s" % G.person(t["deleg_to"])["name"], 15, Color("93c5fd"))
		_:
			var left: float = float(t["deadline"]) - pc.day.minute
			if t.get("favor", false):
				sub = UI.os_label("Favor pessoal", 15, Color("f9a8d4"))
			elif left < 0:
				sub = UI.os_label("Atrasado %s" % PCScreen.dur(-left), 15, Color("fca5a5"), true)
			else:
				sub = UI.os_label("Até %s · %s%s" % [UI.hhmm(t["deadline"]), PCScreen.dur(left), "  · voltou" if int(t.get("tries", 0)) > 0 else ""], 15, UI.OS_MUTED)
	sub.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.add_child(sub)
	if t["status"] == "aberto":
		v.add_child(_seg_bar(t))
	h.add_child(v)
	if t.get("via", "") == "chat":
		var ic: TextureRect = TextureRect.new()
		ic.texture = PcIcons.get_icon("chat", 2)
		ic.stretch_mode = TextureRect.STRETCH_KEEP_CENTERED
		ic.mouse_filter = Control.MOUSE_FILTER_IGNORE
		ic.tooltip_text = "Chegou pelo chat"
		h.add_child(ic)
	b.add_child(h)
	if t["status"] == "entregue":
		b.modulate = Color(1, 1, 1, 0.7)
	return b


## Barra de prazo em quadradinhos (pixel).
func _seg_bar(t: Dictionary) -> Control:
	var frac: float = clamp((float(t["deadline"]) - pc.day.minute) / max(1.0, float(t["deadline"]) - float(t["arrived"])), 0.0, 1.0)
	var c: Color = UI.GREEN if frac > 0.5 else (UI.AMBER if frac > 0.2 else UI.RED)
	var bar: Control = Control.new()
	bar.custom_minimum_size.y = 6
	bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	bar.draw.connect(func() -> void:
		var n: int = 14
		var w: float = floor(bar.size.x / n)
		for i in n:
			var on: bool = float(i) / n < frac
			bar.draw_rect(Rect2(i * w, 0, w - 2, 6), c if on else Color(1, 1, 1, 0.08)))
	return bar


# ---------------------------------------------------------------- leitura

func show_task(t: Dictionary, keep_scroll: bool = false) -> void:
	var sv: int = read_scroll.scroll_vertical
	for c in read_box.get_children():
		c.queue_free()
	help_b = null
	if t.is_empty() or t.get("status", "") == "futuro":
		_shown_uid = -1
		read_box.add_child(UI.os_label("RASCUNHO LIVRE", 16, Color("aab6d3"), true, true))
		read_box.add_child(UI.px_wrap("Sem pedido aberto. Teste consultas no editor à vontade (Ctrl+Enter roda).", 18, UI.OS_TEXT))
		read_box.add_child(UI.px_wrap("Dica: abra o Banco e clique numa tabela para ver os dados.", 16, UI.OS_MUTED))
		return
	var same: bool = _shown_uid == int(t["uid"])
	_shown_uid = int(t["uid"])
	var who: Dictionary = G.person(t["from"])
	var head: HBoxContainer = UI.hbox(10)
	head.add_child(UI.avatar(t["from"], 46))
	var hv: VBoxContainer = UI.vbox(0)
	hv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hv.add_child(UI.px_wrap(str(t["title"]), 22, Color.WHITE, true))
	hv.add_child(UI.px_wrap("%s · %s · %s" % [who.get("name", "?"), who.get("role", ""), "pelo chat" if t.get("via", "") == "chat" else "na sua mesa"], 15, UI.OS_MUTED))
	head.add_child(hv)
	read_box.add_child(head)
	var chips: HFlowContainer = HFlowContainer.new()
	chips.add_theme_constant_override("h_separation", 6)
	chips.add_theme_constant_override("v_separation", 6)
	var kind: String = str(t.get("kind", "write"))
	if kind == "fix":
		chips.add_child(UI.px_chip("Consertar", UI.AMBER))
	elif kind == "finish":
		chips.add_child(UI.px_chip("Terminar", Color("a78bfa")))
	elif kind == "clue":  # [leva G] pedido de investigação da história
		var mr: int = int(t.get("max_rows", 5))
		chips.add_child(UI.px_chip("Investigação · até %d linha%s" % [mr, "" if mr == 1 else "s"], Color("f472b6")))
	elif kind != "write":
		chips.add_child(UI.px_chip(str(t.get("chip", kind)), UI.RED if kind == "incidente" else Color("2dd4bf")))
	elif t.has("chip"):  # [v194] pegadinha de dado
		chips.add_child(UI.px_chip(str(t["chip"]), UI.AMBER))
	for xc in TaskExtras.chips(t):  # [v194] tema do dia, cliente difícil, inglês
		chips.add_child(UI.px_chip(str(xc[0]), xc[1]))
	if t.get("story", false) and kind != "clue":  # [leva G]
		chips.add_child(UI.px_chip("História", Color("f472b6")))
	chips.add_child(UI.px_chip("Nível %d" % int(t.get("lvl", 1)), G.comp()["color"]))
	match str(t["status"]):
		"entregue":
			chips.add_child(UI.px_chip("Entregue", UI.GREEN))
		"delegado":
			chips.add_child(UI.px_chip("Com colega", UI.BLUE))
		_:
			var left: float = float(t["deadline"]) - pc.day.minute
			if left < 0:
				chips.add_child(UI.px_chip("Atrasado", UI.RED))
			elif left < 20:
				chips.add_child(UI.px_chip("Urgente", UI.RED))
	read_box.add_child(chips)
	# o pedido, num papel
	var paper: PanelContainer = PanelContainer.new()
	paper.add_theme_stylebox_override("panel", UI.px_box(Color("f4ecd8"), Color("fffaf0"), Color("cbbf9f"), UI.OS_LINE, 2, 12))
	var ml: Label = UI.px_wrap(str(t["msg"]), 19, Color("2a2217"))
	paper.add_child(ml)
	read_box.add_child(paper)
	var xp: Control = TaskExtras.panel(t, pc)  # [v194]
	if xp != null:
		read_box.add_child(xp)
	# prazo e forma esperada
	var info: VBoxContainer = UI.vbox(2)
	if t["status"] == "aberto":
		var left2: float = float(t["deadline"]) - pc.day.minute
		info.add_child(UI.px_wrap("Prazo: %s  (%s)" % [UI.hhmm(t["deadline"]), ("faltam " + PCScreen.dur(left2)) if left2 >= 0 else ("atrasado " + PCScreen.dur(-left2))], 17, Color("fde68a") if left2 >= 20 else Color("fca5a5")))
	var want: Dictionary = want_shape(t) if not (t.get("vague", false) and int(t.get("asked", 0)) < 1) else {}
	if not want.is_empty():
		var ccount: int = (want["cols"] as Array).size()
		info.add_child(UI.px_wrap("Esperado: %d linha%s, %d coluna%s" % [int(want["rows"]), "" if int(want["rows"]) == 1 else "s", ccount, "" if ccount == 1 else "s"], 17, Color("bfdbfe")))
		if ccount > 0 and ccount <= 8:
			# nome de coluna sem apelido é a própria conta da solução: não mostra
			var shown: PackedStringArray = []
			var rx_id: RegEx = RegEx.create_from_string("^[A-Za-z_][A-Za-z0-9_]*$")
			for cname in want["cols"]:
				shown.append(str(cname) if rx_id.search(str(cname)) else "(conta)")
			var cl: Label = UI.label("(" + ", ".join(shown) + ")", 15, Color("93c5fd"), G.font_mono)
			cl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			cl.custom_minimum_size.x = 40
			info.add_child(cl)
	read_box.add_child(info)
	# ajuda num menu
	if t["status"] == "aberto":
		var row: HBoxContainer = UI.hbox(8)
		help_b = MenuButton.new()
		help_b.text = "Ajuda"
		help_b.flat = false
		help_b.focus_mode = Control.FOCUS_NONE
		help_b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
		UI.px_style_button(help_b, Color("4c3a8a"), 16)
		help_b.about_to_popup.connect(func() -> void: _fill_help(t))
		help_b.get_popup().id_pressed.connect(func(id: int) -> void: _help_pick(t, id))
		row.add_child(help_b)
		var hn: int = int(t.get("hints", 0))
		if hn > 0:
			row.add_child(UI.os_label("Dicas usadas: %d/3 (no Chat)" % hn, 15, UI.OS_MUTED))
		read_box.add_child(row)
	# cartão "Comando novo" nas 2 primeiras vezes do conceito
	var cpt: String = str(t.get("concept", ""))
	var inf: Array = Concepts.info(cpt)
	if t["status"] == "aberto" and not inf.is_empty() and int(G.save["concepts"].get(cpt, 0)) < 2:
		var cp: PanelContainer = PanelContainer.new()
		cp.add_theme_stylebox_override("panel", UI.px_box(Color("2a2148"), Color("5b4a9a"), Color("140f26"), UI.OS_LINE, 2, 10))
		var cv: VBoxContainer = UI.vbox(4)
		cv.add_child(UI.os_label("COMANDO NOVO: " + cpt.to_upper(), 16, Color("ddd6fe"), true, true))
		cv.add_child(UI.px_wrap(str(inf[0]), 17, Color("ede9fe")))
		var ex: Label = UI.label(str(inf[1]), 15, Color("c4b5fd"), G.font_mono)
		ex.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		ex.custom_minimum_size.x = 40
		cv.add_child(ex)
		cp.add_child(cv)
		read_box.add_child(cp)
	# fio das entregas
	var thread: Array = t.get("thread", [])
	if not thread.is_empty():
		read_box.add_child(UI.os_label("CONVERSA", 16, Color("aab6d3"), true, true))
		for e in thread:
			read_box.add_child(_reply(t, e))
	if keep_scroll or same:
		await get_tree().process_frame
		read_scroll.scroll_vertical = sv


## Resposta no fio: carimbo, fala de quem pediu, forma do resultado e o SQL anexado (recolhido).
func _reply(t: Dictionary, e: Dictionary) -> Control:
	var ok: bool = bool(e.get("ok", false))
	var p: PanelContainer = PanelContainer.new()
	var bg: Color = Color("15301f") if ok else Color("34161a")
	p.add_theme_stylebox_override("panel", UI.px_box(bg, bg.lightened(0.15), bg.darkened(0.4), UI.OS_LINE, 2, 10))
	var v: VBoxContainer = UI.vbox(6)
	var h: HBoxContainer = UI.hbox(8)
	var rt: Label = UI.px_wrap("RE: %s" % str(t["title"]), 16, UI.OS_MUTED, true)  # quebra linha: título longo empurrava a janela [v198]
	rt.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h.add_child(rt)
	var chip: Control = UI.px_chip("Aprovado" if ok else "Devolvido", UI.GREEN if ok else UI.RED, 14)
	chip.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	chip.size_flags_horizontal = Control.SIZE_SHRINK_END
	h.add_child(chip)
	v.add_child(h)
	v.add_child(UI.px_wrap("%s  %s" % [UI.hhmm(float(e.get("m", 0))), str(e.get("say", ""))], 17, Color("dcfce7") if ok else Color("fee2e2")))
	var shp: String = str(e.get("shape", ""))
	if shp != "":
		v.add_child(UI.px_wrap(shp, 16, Color("fde68a")))
	var sql: String = str(e.get("sql", ""))
	if sql != "":
		var code: Label = UI.label(sql, 14, Color("cbd5e1"), G.font_mono)
		code.autowrap_mode = TextServer.AUTOWRAP_ARBITRARY
		code.custom_minimum_size.x = 40
		code.visible = false
		var cbox: PanelContainer = PanelContainer.new()
		cbox.add_theme_stylebox_override("panel", UI.px_box(Color("0d1019"), UI.OS_DARK, UI.OS_LIGHT, UI.OS_LINE, 2, 8))
		cbox.add_child(code)
		cbox.visible = false
		var tb: Button = UI.os_button("Anexo: seu SQL", Color("2a3350"), func() -> void:
			cbox.visible = not cbox.visible
			code.visible = cbox.visible, 14)
		tb.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
		var row: HBoxContainer = UI.hbox(6)
		row.add_child(tb)
		if not ok and t["status"] == "aberto":
			row.add_child(UI.os_button("Pôr no editor", Color("2a3350"), func() -> void: pc.set_editor_text(sql), 14))
		v.add_child(row)
		v.add_child(cbox)
	p.add_child(v)
	return p


## Forma do resultado esperado (só contagens e nomes de coluna, nunca os valores).
func want_shape(t: Dictionary) -> Dictionary:
	var uid: int = int(t.get("uid", -1))
	if _want_cache.has(uid):
		return _want_cache[uid]
	var out: Dictionary = {}
	var kind: String = str(t.get("kind", "write"))
	if not pc.day.checkers.has(kind) and str(t.get("sol", "")) != "":
		var r: Dictionary = pc.day.sql.run(str(t["sol"]))
		if r.get("ok", false):
			out = {"cols": r["cols"], "rows": (r["rows"] as Array).size(), "more": r.get("more", false)}
	_want_cache[uid] = out
	return out


func _fill_help(t: Dictionary) -> void:
	var pm: PopupMenu = help_b.get_popup()
	pm.clear()
	var hn: int = int(t.get("hints", 0))
	var free_left: int = int(t.get("free", 0)) - hn
	var costs: Array = ["Ideia", "Esqueleto", "Caminho"]
	var pens: Array = ["-5%", "-12%", "-25%"]
	if hn < 3:
		pm.add_item("Dica %d/3: %s  (%s)" % [hn + 1, costs[hn], "grátis" if free_left > 0 else pens[hn]], 1)
	else:
		pm.add_item("Sem mais dicas", 1)
		pm.set_item_disabled(pm.get_item_index(1), true)
	var cd: Dictionary = G.comp()
	if str(cd.get("help", "")) != "":
		var hname: String = str(G.person(cd["help"])["name"])
		pm.add_item(("Perguntar a %s  (%d grátis)" % [hname, max(0, 2 - pc.day.help_used)]) if pc.day.help_used < 2 else ("Perguntar a %s" % hname), 2)
		pm.set_item_disabled(pm.get_item_index(2), hn >= 3)
	var cap: int = pc.day.deleg_cap()
	if cap > 0 and not t.get("favor", false):
		var bd: String = pc.day.best_delegate(t)
		pm.add_item(("Passar para %s  (%d/%d hoje)" % [G.person(bd)["name"], pc.day.delegated, cap]) if bd != "" else "Passar pedido  (%d/%d)" % [pc.day.delegated, cap], 3)
		pm.set_item_disabled(pm.get_item_index(3), pc.day.delegated >= cap or bd == "")
	if pc.has_app("overflow"):
		pm.add_separator()
		pm.add_item("Procurar no DadoOverflow", 4)
	pm.add_item("Ver o mapa do banco", 5)


func _help_pick(t: Dictionary, id: int) -> void:
	Sfx.play("click")
	match id:
		1:
			pc.day.use_hint(t)
		2:
			pc.day.ask_help(t)
		3:
			pc.day.delegate(t)
		4:
			pc.open_app("overflow")
		5:
			pc.open_map()
