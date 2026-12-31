class_name PcMail
extends HSplitContainer
## App E-mail: lê Inbox.mails(). E-mail com escolhas mostra botões (grava `picked` e avisa o mundo);
## anexo SQL abre no editor. [leva B]

signal unread_changed(n: int)

var pc: PCScreen
var list_box: VBoxContainer
var read_box: VBoxContainer
var cur_id: String = ""


func setup(p: PCScreen) -> void:
	pc = p
	split_offset = -60
	var left: PanelContainer = PanelContainer.new()
	left.add_theme_stylebox_override("panel", UI.px_box(UI.OS_BG2, UI.OS_DARK, UI.OS_LIGHT, UI.OS_LINE, 2, 4))
	left.custom_minimum_size.x = 230
	var ls: ScrollContainer = ScrollContainer.new()
	ls.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	list_box = UI.vbox(4)
	list_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	ls.add_child(list_box)
	left.add_child(ls)
	add_child(left)
	var rs: ScrollContainer = ScrollContainer.new()
	rs.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	rs.custom_minimum_size.x = 260
	read_box = UI.vbox(10)
	read_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	rs.add_child(read_box)
	add_child(rs)
	Bus.world_log.connect(_on_world)
	refresh()


func _on_world(kind: String, _d: Dictionary) -> void:
	if kind == "mail":
		refresh()


func refresh() -> void:
	for c in list_box.get_children():
		c.queue_free()
	var ms: Array = Inbox.mails()
	if ms.is_empty():
		list_box.add_child(UI.px_wrap("Caixa vazia.", 17, UI.OS_MUTED))
	for m in ms:
		list_box.add_child(_item(m))
	if cur_id == "" and not ms.is_empty():
		_open(ms[0], false)
	unread_changed.emit(Inbox.unread())


func _item(m: Dictionary) -> Button:
	var b: Button = Button.new()
	b.focus_mode = Control.FOCUS_NONE
	b.custom_minimum_size.y = 52
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	var sel: bool = str(m.get("id", "")) == cur_id
	UI.px_style_button(b, Color("2b3552") if sel else Color("1d2337"), 14)
	b.pressed.connect(func() -> void:
		Sfx.play("click")
		_open(m, true))
	var v: VBoxContainer = UI.vbox(0)
	v.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	v.offset_left = 10
	v.offset_right = -8
	v.offset_top = 6
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var unread: bool = not bool(m.get("read", false))
	var fl: Label = UI.px_label(("* " if unread else "") + _from_name(m), 15, Color("fcd34d") if unread else UI.OS_MUTED, unread)
	fl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	fl.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	v.add_child(fl)
	var sl: Label = UI.px_label(str(m.get("subj", "")), 16, Color.WHITE if unread else UI.OS_TEXT, unread)
	sl.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	sl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.add_child(sl)
	b.add_child(v)
	return b


static func _from_name(m: Dictionary) -> String:
	var f: String = str(m.get("from", ""))
	if f == "":
		return "Sistema"
	if f in ["rh", "RH"]:
		return "RH"
	var pd: Dictionary = G.PEOPLE.get(f, {})
	if pd.is_empty():
		return f.capitalize()
	return str(pd.get("name", f))


func _open(m: Dictionary, mark: bool) -> void:
	cur_id = str(m.get("id", ""))
	if mark and not bool(m.get("read", false)):
		m["read"] = true
		G.write_save()
		unread_changed.emit(Inbox.unread())
	for c in read_box.get_children():
		c.queue_free()
	var head: HBoxContainer = UI.hbox(10)
	var fk: String = str(m.get("from", ""))
	if G.PEOPLE.has(fk):
		head.add_child(UI.avatar(fk, 40))
	var hv: VBoxContainer = UI.vbox(0)
	hv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hv.add_child(UI.px_wrap(str(m.get("subj", "")), 21, Color.WHITE, true))
	hv.add_child(UI.px_label("De: %s · dia %d, %s" % [_from_name(m), int(m.get("d", 0)), UI.hhmm(float(m.get("m", 540)))], 15, UI.OS_MUTED))
	head.add_child(hv)
	read_box.add_child(head)
	if str(m.get("tag", "")) != "":
		read_box.add_child(UI.px_chip(str(m["tag"]), Color("2dd4bf")))
	var paper: PanelContainer = PanelContainer.new()
	paper.add_theme_stylebox_override("panel", UI.px_box(Color("f4ecd8"), Color("fffaf0"), Color("cbbf9f"), UI.OS_LINE, 2, 12))
	paper.add_child(UI.px_wrap(str(m.get("body", "")), 18, Color("2a2217")))
	read_box.add_child(paper)
	var sql: String = str(m.get("sql", ""))
	if sql != "":
		var cb: PanelContainer = PanelContainer.new()
		cb.add_theme_stylebox_override("panel", UI.px_box(Color("0d1019"), UI.OS_DARK, UI.OS_LIGHT, UI.OS_LINE, 2, 8))
		var code: Label = UI.label(sql, 14, Color("cbd5e1"), G.font_mono)
		code.autowrap_mode = TextServer.AUTOWRAP_ARBITRARY
		code.custom_minimum_size.x = 40
		cb.add_child(code)
		read_box.add_child(UI.px_label("ANEXO: CONSULTA.SQL", 16, Color("aab6d3"), true, true))
		read_box.add_child(cb)
		var ob: Button = UI.px_button("Abrir no editor", Color("1d4ed8"), func() -> void: pc.open_in_draft(sql), 15)
		ob.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
		read_box.add_child(ob)
	var ch: Array = m.get("choices", [])
	if not ch.is_empty():
		var picked: String = str(m.get("picked", ""))
		var row: HFlowContainer = HFlowContainer.new()
		row.add_theme_constant_override("h_separation", 8)
		row.add_theme_constant_override("v_separation", 8)
		for c in ch:
			var cid: String = str(c.get("id", ""))
			var b: Button = UI.px_button(str(c.get("label", cid)), Color("15803d") if picked == cid else Color("33405e"), func() -> void: _pick(m, cid), 16)
			b.disabled = picked != "" and picked != cid
			row.add_child(b)
		read_box.add_child(UI.px_label("RESPONDER", 16, Color("aab6d3"), true, true))
		read_box.add_child(row)
		if picked != "":
			read_box.add_child(UI.px_label("Resposta enviada.", 16, Color("86efac")))
	for c in list_box.get_children():
		c.queue_free()
	for mm in Inbox.mails():
		list_box.add_child(_item(mm))


func _pick(m: Dictionary, cid: String) -> void:
	if str(m.get("picked", "")) != "":
		return
	m["picked"] = cid
	m["read"] = true
	G.write_save()
	Sfx.play("paper")
	Bus.world_log.emit("mail_pick", {"id": str(m.get("id", "")), "key": str(m.get("key", "")), "pick": cid, "mail": m})
	_open(m, false)
