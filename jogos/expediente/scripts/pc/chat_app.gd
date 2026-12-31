class_name PcChat
extends HBoxContainer
## Chat da empresa: canais por pessoa (DM) e #geral. Pedido que chega pelo chat tem botão para abrir. [leva B]

signal open_task(t: Dictionary)
signal unread_changed(n: int)

var pc: PCScreen
var chans: Dictionary = {}  # canal -> {box: VBoxContainer, unread: int, btn: Button, name}
var order: Array = []
var current: String = ""
var list_box: VBoxContainer
var msg_scroll: ScrollContainer
var msg_holder: Control
var head_l: Label
var unread_total: int = 0


func setup(p: PCScreen) -> void:
	pc = p
	add_theme_constant_override("separation", 8)
	var left: PanelContainer = PanelContainer.new()
	left.add_theme_stylebox_override("panel", UI.px_box(UI.OS_BG2, UI.OS_DARK, UI.OS_LIGHT, UI.OS_LINE, 2, 4))
	left.custom_minimum_size.x = 92
	var ls: ScrollContainer = ScrollContainer.new()
	ls.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	list_box = UI.vbox(4)
	list_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	ls.add_child(list_box)
	left.add_child(ls)
	add_child(left)
	var right: VBoxContainer = UI.vbox(6)
	right.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	head_l = UI.px_label("#geral", 16, Color("aab6d3"), true, true)
	right.add_child(head_l)
	msg_scroll = ScrollContainer.new()
	msg_scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	msg_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	msg_holder = MarginContainer.new()
	msg_holder.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	msg_scroll.add_child(msg_holder)
	right.add_child(msg_scroll)
	add_child(right)
	_chan("geral")
	for pid in G.comp().get("team", []):
		_chan(str(pid))
	switch_to("geral")


func _chan(id: String) -> Dictionary:
	if chans.has(id):
		return chans[id]
	var box: VBoxContainer = UI.vbox(8)
	box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	box.visible = false
	msg_holder.add_child(box)
	var nm: String = "#geral" if id == "geral" else str(G.person(id).get("name", id))
	var b: Button = Button.new()
	b.focus_mode = Control.FOCUS_NONE
	b.toggle_mode = true
	b.custom_minimum_size = Vector2(80, 44)
	b.tooltip_text = nm
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	UI.px_style_button(b, Color("232a40"), 13)
	b.pressed.connect(func() -> void:
		Sfx.play("click")
		switch_to(id))
	var h: HBoxContainer = UI.hbox(4)
	h.mouse_filter = Control.MOUSE_FILTER_IGNORE
	h.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	h.offset_left = 6
	h.offset_right = -4
	if id == "geral":
		var g: Label = UI.label("#", 22, Color("aab6d3"), Px.bold())
		g.mouse_filter = Control.MOUSE_FILTER_IGNORE
		g.custom_minimum_size.x = 28
		g.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		h.add_child(g)
	else:
		var av: Control = UI.avatar(id, 30)
		av.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var cc: CenterContainer = CenterContainer.new()
		cc.mouse_filter = Control.MOUSE_FILTER_IGNORE
		cc.add_child(av)
		h.add_child(cc)
	var nl: Label = UI.label(nm.replace("Dona ", "").replace("Seu ", "").replace("Sr. ", "").substr(0, 6), 13, UI.OS_TEXT, UI.pixelify())
	nl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	nl.clip_text = true
	nl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	nl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	h.add_child(nl)
	var badge: Label = UI.label("", 13, Color.WHITE, Px.bold())
	badge.mouse_filter = Control.MOUSE_FILTER_IGNORE
	badge.add_theme_stylebox_override("normal", UI.px_flat(Color("dc2626"), UI.OS_LINE, 2, 3))
	badge.visible = false
	badge.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	badge.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	h.add_child(badge)
	b.add_child(h)
	list_box.add_child(b)
	var ch: Dictionary = {"box": box, "unread": 0, "btn": b, "badge": badge, "name": nm}
	chans[id] = ch
	order.append(id)
	return ch


func switch_to(id: String) -> void:
	if not chans.has(id):
		_chan(id)
	current = id
	for k in chans:
		var c: Dictionary = chans[k]
		(c["box"] as Control).visible = k == id
		(c["btn"] as Button).set_pressed_no_signal(k == id)
	head_l.text = str(chans[id]["name"]).to_upper()
	mark_read(id)
	_scroll_end()


func mark_read(id: String) -> void:
	if not chans.has(id):
		return
	chans[id]["unread"] = 0
	_update_badges()


func _update_badges() -> void:
	var tot: int = 0
	for k in chans:
		var c: Dictionary = chans[k]
		var n: int = int(c["unread"])
		tot += n
		var bl: Label = c["badge"]
		bl.visible = n > 0
		bl.text = " %d " % n
	unread_total = tot
	unread_changed.emit(tot)


## Em que canal vai a mensagem: a de quem mandou; a minha vai para a pessoa citada no começo.
func channel_for(from_key: String, text: String, is_me: bool) -> String:
	if not is_me:
		if from_key == "" or from_key == "me":
			return "geral"
		return from_key
	for pid in G.comp().get("team", []):
		var nm: String = str(G.person(str(pid)).get("name", ""))
		if nm != "" and text.begins_with(nm):
			return str(pid)
	return current if current != "" else "geral"


func add(from_key: String, text: String, is_me: bool, minute: float, task: Dictionary = {}) -> String:
	var id: String = channel_for(from_key, text, is_me)
	var ch: Dictionary = _chan(id)
	var box: VBoxContainer = ch["box"]
	var row: HBoxContainer = UI.hbox(8)
	if is_me:
		row.add_child(UI.spacer())
	else:
		var av: Control = UI.avatar(from_key, 30)
		var ac: VBoxContainer = UI.vbox(0)
		ac.add_child(av)
		row.add_child(ac)
	var bub: PanelContainer = PanelContainer.new()
	var bg: Color = Color("1e3a6b") if is_me else Color("262d45")
	if not task.is_empty():
		bg = Color("3b2f12")
	bub.add_theme_stylebox_override("panel", UI.px_box(bg, bg.lightened(0.18), bg.darkened(0.4), UI.OS_LINE, 2, 8))
	bub.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var v: VBoxContainer = UI.vbox(4)
	if not is_me:
		v.add_child(UI.px_label("%s  %s" % [G.person(from_key).get("name", "?"), UI.hhmm(minute)], 15, UI.OS_MUTED, true))
	if not task.is_empty():
		v.add_child(UI.px_label("PEDIDO: " + str(task.get("title", "")).to_upper(), 16, Color("fcd34d"), true, true))
	v.add_child(UI.px_wrap(text, 17))
	if not task.is_empty():
		var ob: Button = UI.px_button("Abrir pedido", Color("b45309"), func() -> void: open_task.emit(task), 15)
		ob.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
		v.add_child(ob)
	bub.add_child(v)
	row.add_child(bub)
	if not is_me:
		row.add_child(Control.new())
	box.add_child(row)
	while box.get_child_count() > 60:
		box.get_child(0).free()
	if not is_me and id != current:
		ch["unread"] = int(ch["unread"]) + 1
	_update_badges()
	_scroll_end()
	return id


func _scroll_end() -> void:
	if not is_inside_tree():
		return
	await get_tree().process_frame
	await get_tree().process_frame
	if is_instance_valid(msg_scroll):
		msg_scroll.scroll_vertical = int(msg_scroll.get_v_scroll_bar().max_value)
