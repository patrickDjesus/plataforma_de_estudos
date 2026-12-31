class_name PcOverflow
extends VBoxContainer
## DadoOverflow: navegador com o fórum de mentira. Abre no conceito do pedido atual. [leva B]

var pc: PCScreen
var addr: LineEdit
var search_e: LineEdit
var list: VBoxContainer
var scroll: ScrollContainer
var cur_key: String = ""
var _voted: Dictionary = {}


func setup(p: PCScreen) -> void:
	pc = p
	add_theme_constant_override("separation", 6)
	var top: HBoxContainer = UI.hbox(6)
	var back: Button = UI.os_button("Início", Color("2a3350"), func() -> void: show_concept(""), 14)
	top.add_child(back)
	addr = LineEdit.new()
	addr.editable = false
	addr.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	addr.add_theme_font_override("font", G.font_mono)
	addr.add_theme_font_size_override("font_size", 14)
	top.add_child(addr)
	add_child(top)
	var banner: PanelContainer = PanelContainer.new()
	banner.add_theme_stylebox_override("panel", UI.px_box(Color("f48024").darkened(0.35), Color("f48024"), Color("5a2a08"), UI.OS_LINE, 2, 8))
	var bh: HBoxContainer = UI.hbox(10)
	var ic: TextureRect = TextureRect.new()
	ic.texture = PcIcons.get_icon("overflow", 3)
	ic.stretch_mode = TextureRect.STRETCH_KEEP_CENTERED
	bh.add_child(ic)
	var bv: VBoxContainer = UI.vbox(0)
	bv.add_child(UI.os_label("DADOOVERFLOW", 24, Color.WHITE, true, true))
	bv.add_child(UI.os_label("Perguntas de quem já travou no mesmo lugar.", 15, Color("ffe4cc")))
	bh.add_child(bv)
	banner.add_child(bh)
	add_child(banner)
	search_e = LineEdit.new()
	search_e.placeholder_text = "Procurar (ex.: NULL, média, juntar tabelas)"
	search_e.text_submitted.connect(func(q: String) -> void: _search(q))
	add_child(search_e)
	scroll = ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	list = UI.vbox(10)
	list.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.add_child(list)
	add_child(scroll)
	show_concept("")


## Abre no conceito do pedido aberto (ou na página inicial).
func open_for_current() -> void:
	var cpt: String = ""
	if not pc.cur.is_empty():
		cpt = str(pc.cur.get("concept", ""))
	show_concept(OverflowData.key_for(cpt) if cpt != "" else "")


func show_concept(key: String) -> void:
	cur_key = key
	for c in list.get_children():
		c.queue_free()
	if key == "" or not OverflowData.POSTS.has(key):
		addr.text = "dadooverflow.com/"
		list.add_child(UI.os_label("TEMAS", 16, Color("aab6d3"), true, true))
		var flow: HFlowContainer = HFlowContainer.new()
		flow.add_theme_constant_override("h_separation", 6)
		flow.add_theme_constant_override("v_separation", 6)
		for k in OverflowData.POSTS:
			var kk: String = k
			flow.add_child(UI.os_button(kk, Color("2a3350"), func() -> void: show_concept(kk), 14))
		list.add_child(flow)
		return
	addr.text = "dadooverflow.com/tag/" + key.to_lower().replace(" ", "-")
	list.add_child(UI.os_label("PERGUNTAS SOBRE " + key.to_upper(), 16, Color("fdba74"), true, true))
	for p in OverflowData.POSTS[key]:
		list.add_child(_post(key, p))
	var see: Array = OverflowData.SEE_ALSO.get(key, [])
	if not see.is_empty():
		var row: HBoxContainer = UI.hbox(6)
		row.add_child(UI.os_label("Ver também:", 16, UI.OS_MUTED))
		for s in see:
			var sk: String = str(s)
			if OverflowData.POSTS.has(sk):
				row.add_child(UI.os_button(sk, Color("2a3350"), func() -> void: show_concept(sk), 14))
		list.add_child(row)
	scroll.scroll_vertical = 0


func _search(q: String) -> void:
	var res: Array = OverflowData.search(q)
	for c in list.get_children():
		c.queue_free()
	addr.text = "dadooverflow.com/busca?q=" + q.uri_encode()
	if res.is_empty():
		list.add_child(UI.px_wrap("Nada encontrado. Tente outra palavra (ex.: COUNT, data, NULL).", 17, UI.OS_MUTED))
		return
	for r in res.slice(0, 12):
		list.add_child(_post(str(r[0]), r[1]))


func _post(key: String, p: Array) -> Control:
	var card: PanelContainer = PanelContainer.new()
	card.add_theme_stylebox_override("panel", UI.px_box(Color("1a1f31"), UI.OS_LIGHT, UI.OS_DARK, UI.OS_LINE, 2, 10))
	var h: HBoxContainer = UI.hbox(10)
	# votos
	var vv: VBoxContainer = UI.vbox(0)
	vv.custom_minimum_size.x = 46
	var pid: String = key + "|" + str(p[0])
	var votes: Label = UI.os_label(str(int(p[2]) + (1 if _voted.has(pid) else 0)), 22, Color.WHITE, true)
	votes.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var up: Button = UI.os_button("+", Color("2a3350"), func() -> void:
		if not _voted.has(pid):
			_voted[pid] = true
			votes.text = str(int(p[2]) + 1)
			UI.pop(votes), 14)
	vv.add_child(up)
	vv.add_child(votes)
	vv.add_child(UI.os_label("votos", 13, UI.OS_MUTED))
	h.add_child(vv)
	var v: VBoxContainer = UI.vbox(6)
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	v.add_child(UI.px_wrap(str(p[0]), 19, Color("93c5fd"), true))
	v.add_child(UI.os_label("perguntado por %s  ·  [%s]" % [p[1], key], 14, UI.OS_MUTED))
	var ans: VBoxContainer = UI.vbox(6)
	ans.visible = false
	var ah: HBoxContainer = UI.hbox(6)
	ah.add_child(UI.px_chip("Resposta aceita", UI.GREEN, 13))
	ah.add_child(UI.os_label("%s · %d votos" % [p[4], int(p[5])], 14, UI.OS_MUTED))
	ans.add_child(ah)
	ans.add_child(UI.px_wrap(str(p[3]), 18))
	var code: PanelContainer = PanelContainer.new()
	code.add_theme_stylebox_override("panel", UI.px_box(Color("0d1019"), UI.OS_DARK, UI.OS_LIGHT, UI.OS_LINE, 2, 8))
	var cl: Label = UI.label(str(p[6]), 15, Color("a5f3fc"), G.font_mono)
	cl.autowrap_mode = TextServer.AUTOWRAP_ARBITRARY
	cl.custom_minimum_size.x = 40
	code.add_child(cl)
	ans.add_child(code)
	ans.add_child(UI.os_label("Exemplo noutro banco: adapte para as suas tabelas.", 14, UI.OS_MUTED))
	var tb: Button = UI.os_button("Ver resposta", Color("2a3350"), func() -> void: pass, 14)
	tb.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	tb.pressed.connect(func() -> void:
		Sfx.play("click")
		ans.visible = not ans.visible
		tb.text = "Esconder" if ans.visible else "Ver resposta")
	v.add_child(tb)
	v.add_child(ans)
	h.add_child(v)
	card.add_child(h)
	return card
