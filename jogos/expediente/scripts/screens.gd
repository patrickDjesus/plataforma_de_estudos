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


static func title(on_play: Callable, on_quit: Callable, on_quality: Callable) -> Control:
	var root: Control = _base()
	var v: VBoxContainer = UI.vbox(14)
	v.set_anchors_and_offsets_preset(Control.PRESET_CENTER_LEFT)
	v.grow_vertical = Control.GROW_DIRECTION_BOTH
	v.offset_left = 90
	v.custom_minimum_size.x = 620
	root.add_child(v)
	v.add_child(UI.label("SIMULADOR DE DEV DE DADOS  ·  VERSÃO 4 (CADA PESSOA MONTADA NA HORA)", 18, Color("6ee7b7"), G.font_bold))
	var t: Label = UI.label("Expediente", 124, Color.WHITE, G.font_title)
	t.add_theme_constant_override("outline_size", 0)
	v.add_child(t)
	v.add_child(UI.wrap_label("Seja contratado, atenda quem chega na sua mesa e resolva pedidos com SQL de verdade. Da padaria do bairro à multinacional.", 22, Color("cbd5e1")))
	var sp: Control = Control.new()
	sp.custom_minimum_size.y = 18
	v.add_child(sp)
	var row: HBoxContainer = UI.hbox(14)
	var play: Button = UI.action("Procurar emprego", Color("10b981"), on_play, false, 24)
	play.custom_minimum_size = Vector2(300, 66)
	row.add_child(play)
	var gq: Button = UI.ghost("Gráficos: " + G.QUALITY_NAMES[G.quality()], Callable(), 18)
	gq.pressed.connect(func() -> void:
		Sfx.play("click")
		G.save["settings"]["quality"] = (G.quality() + 1) % 3
		G.write_save()
		gq.text = "Gráficos: " + G.QUALITY_NAMES[G.quality()]
		on_quality.call())
	row.add_child(gq)
	row.add_child(UI.ghost("Sair", on_quit, 18))
	v.add_child(row)
	var s: Dictionary = G.save
	if int(s["days"]) > 0:
		var st: HBoxContainer = UI.hbox(26)
		st.add_child(_stat(G.money_str(float(s["money"])), "na conta"))
		st.add_child(_stat(str(int(s["days"])), "dias trabalhados"))
		st.add_child(_stat("%d h %02d" % [int(s["minutes"]) / 60, int(s["minutes"]) % 60], "de SQL"))
		var sp2: Control = Control.new()
		sp2.custom_minimum_size.y = 14
		v.add_child(sp2)
		v.add_child(st)
	var foot: Label = UI.label("Personagens: Kenney (CC0) · Fontes: Google Fonts (OFL) · Motor: Godot", 13, Color(1, 1, 1, 0.35))
	foot.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_LEFT)
	foot.grow_vertical = Control.GROW_DIRECTION_BEGIN
	foot.offset_left = 90
	foot.offset_bottom = -24
	root.add_child(foot)
	return root


static func _stat(big: String, small: String) -> Control:
	var v: VBoxContainer = UI.vbox(0)
	v.add_child(UI.label(big, 30, Color.WHITE, G.font_title))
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
	hv.add_child(UI.label("Onde você vai trabalhar hoje?", 44, Color.WHITE, G.font_title))
	head.add_child(hv)
	head.add_child(UI.spacer())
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
	top.add_child(UI.spacer())
	if reroll.is_valid():
		top.add_child(UI.ghost("Sortear outra (%d)" % n_size, reroll, 13))
	v.add_child(top)
	v.add_child(UI.wrap_label(c["name"], 32, Color.WHITE, G.font_title))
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
	var b: Button = UI.action("Trabalhar aqui", c["color"].darkened(0.05), func() -> void: on_pick.call(key), false, 20)
	b.custom_minimum_size.y = 54
	v.add_child(b)
	return p


static func briefing(key: String, on_start: Callable, on_back: Callable) -> Control:
	var root: Control = _base()
	var c: Dictionary = G.COMPANIES[key]
	var v: VBoxContainer = UI.vbox(14)
	v.set_anchors_and_offsets_preset(Control.PRESET_CENTER_LEFT)
	v.grow_vertical = Control.GROW_DIRECTION_BOTH
	v.offset_left = 90
	v.custom_minimum_size.x = 640
	root.add_child(v)
	var car: Dictionary = G.career(key)
	v.add_child(UI.label(("DIA %d" % (int(car["days"]) + 1)) + "  ·  " + G.cargo_name(key).to_upper(), 18, c["color"].lightened(0.3), G.font_bold))
	v.add_child(UI.wrap_label(c["name"], 76, Color.WHITE, G.font_title))
	var boss: Dictionary = G.person(c["boss"])
	var lines: Dictionary = {
		"padaria": "Bom dia, meu bem! O caderninho aposentou: agora está tudo no computador. Vou te pedindo as coisas, tá?",
		"loja": "Bem-vindo ao time! Hoje o pessoal vai te chamar bastante. Fica de olho no chat também.",
		"atlas": "Bom dia. Dia cheio no Q4. Se travar, fale com o Marcos. Se apertar, passe algo pra Júlia ou pro Pedro.",
	}
	if not lines.has(key):
		var hn: String = str(G.person(c["help"])["name"]) if str(c["help"]) != "" else ""
		lines[key] = "Bom dia! Hoje tem bastante coisa. Conversa com o pessoal, que todo mundo aqui se ajuda." + ((" Se travar, chama %s." % hn) if hn != "" else "")
	if int(car["days"]) > 0:
		lines[key] = ["Bom dia! Pronto(a) para mais um?", "Chegou! O café tá fresco. Já já começam os pedidos.", "Bom dia. Ontem foi puxado, hoje vamos com calma... ou não."][int(car["days"]) % 3]
	var q: PanelContainer = UI.panel(Color(0.05, 0.06, 0.09, 0.9), 16)
	var qh: HBoxContainer = UI.hbox(14)
	qh.add_child(UI.avatar(c["boss"], 56))
	var qv: VBoxContainer = UI.vbox(4)
	qv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	qv.add_child(UI.label(boss["name"] + " · " + boss["role"], 14, UI.MUTED, G.font_bold))
	qv.add_child(UI.wrap_label(lines[key], 19, Color.WHITE))
	qh.add_child(qv)
	q.add_child(qh)
	v.add_child(q)
	var tips: VBoxContainer = UI.vbox(6)
	for tip in ["A/D anda (Shift corre), W/S no elevador. E perto de alguém conversa; na sua mesa abre o computador.",
			"Ctrl+Enter roda a consulta. Ctrl+Shift+Enter entrega para quem pediu.",
			"Rápido e de primeira dá mais reputação. Reputação + dias de casa = cargo e salário maior.",
			"Colega com afinidade alta ajuda, revisa e até pega pedido seu. Pleno para cima, você manda pedidos para o time."]:
		tips.add_child(UI.wrap_label("•  " + tip, 16, Color("cbd5e1")))
	v.add_child(tips)
	var row: HBoxContainer = UI.hbox(12)
	var b: Button = UI.action("Começar o expediente", c["color"].darkened(0.05), on_start, false, 22)
	b.custom_minimum_size = Vector2(320, 62)
	row.add_child(b)
	row.add_child(UI.ghost("Outra empresa", on_back, 17))
	v.add_child(row)
	return root


static func report(r: Dictionary, on_next: Callable, on_change: Callable, on_menu: Callable, on_leave: Callable = Callable()) -> Control:  # [leva E] on_leave
	var root: Control = Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.theme = UI.make_theme()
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
		mc.add_theme_constant_override("margin_" + side, 80)
	mc.add_theme_constant_override("margin_top", 46)
	mc.add_theme_constant_override("margin_bottom", 40)
	sc.add_child(mc)
	var cols: HBoxContainer = UI.hbox(40)
	mc.add_child(cols)
	var c: Dictionary = G.comp()
	# esquerda: carimbo + números
	var left: VBoxContainer = UI.vbox(16)
	left.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	cols.add_child(left)
	left.add_child(UI.label("FIM DO EXPEDIENTE  ·  " + c["name"].to_upper(), 16, c["color"].lightened(0.3), G.font_bold))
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
	tv.add_child(UI.label(gtxt[r["grade"]], 34, Color.WHITE, G.font_title))
	var money: Label = UI.label("R$ 0", 50, Color("86efac"), G.font_mono_bold)
	tv.add_child(money)
	if float(r["bonus"]) > 0.0:
		tv.add_child(UI.label("inclui bônus de nota " + G.money_str(r["bonus"]), 15, Color("a7f3d0")))
	if float(r.get("spent", 0)) > 0.0:
		tv.add_child(UI.label("presentes: −" + G.money_str(r["spent"]), 15, Color("f9a8d4")))
	top.add_child(tv)
	left.add_child(top)
	var grid: GridContainer = GridContainer.new()
	grid.columns = 4
	grid.add_theme_constant_override("h_separation", 16)
	grid.add_theme_constant_override("v_separation", 16)
	var stats: Array = [
		["%d/%d" % [r["delivered"], r["total"]], "pedidos entregues"],
		[str(r["first_try"]), "de primeira"],
		[str(r["rejections"]), "devoluções"],
		["%d min" % int(r["mins"]), "estudando de verdade"],
		["%+d" % int(r.get("rep_gain", 0)), "reputação hoje"],
		[str(r.get("rep", 0)), "reputação total"],
		[str(r.get("favors", 0)), "favores feitos"],
		[str(r["missed"]), "pedidos perdidos"],
	]
	for s in stats:
		var p: PanelContainer = UI.panel(Color(1, 1, 1, 0.05), 14)
		(p.get_theme_stylebox("panel") as StyleBoxFlat).shadow_size = 0
		p.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var pv: VBoxContainer = UI.vbox(0)
		pv.add_child(UI.label(s[0], 30, Color.WHITE, G.font_mono_bold))
		pv.add_child(UI.label(s[1], 14, UI.MUTED))
		p.add_child(pv)
		grid.add_child(p)
	left.add_child(grid)
	if r["promoted"]:
		var pr: PanelContainer = UI.panel(Color(c["color"], 0.25), 16)
		var ph: VBoxContainer = UI.vbox(2)
		ph.add_child(UI.label("PROMOÇÃO!", 16, Color.WHITE, G.font_bold))
		ph.add_child(UI.wrap_label("Agora você é " + str(r["cargo"]) + ". " + str(r.get("perk", "")), 19, Color.WHITE))
		pr.add_child(ph)
		left.add_child(pr)
		Sfx.play("promo")
	else:
		left.add_child(UI.bar(float(r.get("rep_prog", 0.0)), c["color"], 8))
		left.add_child(UI.label(G.next_cargo_info(G.company), 15, UI.MUTED))
	if not (r.get("friends", []) as Array).is_empty():
		var fh: HBoxContainer = UI.hbox(14)
		fh.add_child(UI.label("MAIS PRÓXIMOS", 13, UI.MUTED, G.font_bold))
		for f in r["friends"]:
			var fb: HBoxContainer = UI.hbox(6)
			fb.add_child(UI.avatar(f["id"], 30))
			fb.add_child(UI.label("%s  %s" % [G.person(f["id"])["name"], Talk.hearts(float(f["aff"]))], 15, Color("fda4af")))
			fh.add_child(fb)
		left.add_child(fh)
	# lista de pedidos
	var lp: PanelContainer = UI.panel(Color(1, 1, 1, 0.04), 14)
	(lp.get_theme_stylebox("panel") as StyleBoxFlat).shadow_size = 0
	var lv: VBoxContainer = UI.vbox(8)
	lp.add_child(lv)
	lv.add_child(UI.label("O DIA", 13, UI.MUTED, G.font_bold))
	for it in r["list"]:
		var h: HBoxContainer = UI.hbox(10)
		h.add_child(UI.avatar(it["from"], 28))
		var tl: Label = UI.label(it["title"], 16, Color.WHITE)
		tl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		h.add_child(tl)
		var st: String = it["status"]
		if st == "entregue":
			var txt: String = "+" + G.money_str(it["paid"])
			if it["delegated"]:
				txt = "time  " + txt
			elif it["late"]:
				txt = "atrasado  " + txt
			h.add_child(UI.label(txt, 15, Color("86efac"), G.font_bold))
		else:
			h.add_child(UI.label("faltou", 15, Color("fca5a5"), G.font_bold))
		lv.add_child(h)
		if str(it.get("sol", "")) != "":
			var sl: Label = UI.wrap_label("Uma resposta: " + str(it["sol"]).replace("\n", " "), 13, Color("94a3b8"), G.font_mono)
			lv.add_child(sl)
	left.add_child(lp)
	# seções dos sistemas novos (eventos, história, conceitos...)
	for sec in r.get("extra", []):
		var xp: PanelContainer = UI.panel(Color(1, 1, 1, 0.04), 14)
		(xp.get_theme_stylebox("panel") as StyleBoxFlat).shadow_size = 0
		var xv: VBoxContainer = UI.vbox(6)
		xp.add_child(xv)
		xv.add_child(UI.label(str(sec.get("title", "")).to_upper(), 13, UI.MUTED, G.font_bold))
		for ln in sec.get("lines", []):
			xv.add_child(UI.wrap_label(str(ln), 16, Color.WHITE))
		left.add_child(xp)
	# direita: código do site + botões
	var right: VBoxContainer = UI.vbox(16)
	right.custom_minimum_size.x = 470
	cols.add_child(right)
	var cp: PanelContainer = UI.panel(Color(0.06, 0.08, 0.12, 0.96), 18)
	var cv: VBoxContainer = UI.vbox(10)
	cp.add_child(cv)
	cv.add_child(UI.label("Levar para o site", 26, Color.WHITE, G.font_title))
	cv.add_child(UI.wrap_label("Copie o código e cole no Mendonça em Banco de dados > Expediente. O site conta os minutos e os pedidos como estudo de SQL.", 16, Color("cbd5e1")))
	var code: TextEdit = TextEdit.new()
	code.text = r["code"]
	code.editable = false
	code.wrap_mode = TextEdit.LINE_WRAPPING_BOUNDARY
	code.custom_minimum_size.y = 64
	code.add_theme_font_override("font", G.font_mono)
	code.add_theme_font_size_override("font_size", 13)
	cv.add_child(code)
	var copied: Label = UI.label("", 15, Color("86efac"), G.font_bold)
	var cb: Button = UI.action("Copiar código", Color("2563eb"), func() -> void:
		DisplayServer.clipboard_set(r["code"])
		copied.text = "Copiado! Agora é só colar no site."
		Sfx.play("ok"), false, 19)
	cv.add_child(cb)
	cv.add_child(copied)
	right.add_child(cp)
	if on_leave.is_valid():  # [leva E] sair do prédio: rua e casa
		var bl: Button = UI.action("Sair do prédio", Color("0f766e"), on_leave, false, 21)
		bl.custom_minimum_size.y = 60
		right.add_child(bl)
	var b1: Button = UI.action("Próximo dia aqui", c["color"].darkened(0.05), on_next, false, 21)
	b1.custom_minimum_size.y = 60
	right.add_child(b1)
	right.add_child(UI.action("Trocar de empresa", Color("475569"), on_change, false, 18))
	right.add_child(UI.ghost("Menu inicial", on_menu, 16))
	# animações: carimbo e dinheiro subindo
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
	tw.tween_method(func(x: float) -> void: money.text = G.money_str(x), 0.0, float(r["earned"]), 1.1).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	tw.tween_callback(func() -> void: Sfx.play("cash"))
	return root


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
