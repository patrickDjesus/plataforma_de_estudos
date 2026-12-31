class_name SocialModal
extends Control
## Janela de cena social (Me salva?, cenas de afinidade, mentor, aprendiz, aniversário...).
## Para o relógio enquanto está aberta (day.paused, sem a tela de pausa) e aceita teclas 1-9.
## Uso:  var m := SocialModal.open(day, pid)
##       m.show_line("Fala", [{"t": "Opção", "cb": func(): ...}], "feliz")
##       m.set_body(control)   # opcional: algo embaixo da fala (SqlPad, código)
##       m.close()

signal closed

static var current: SocialModal = null

var day: Day
var pid: String = ""
var _was_paused: bool = false
var _was_control: bool = false
var portrait_box: HBoxContainer
var name_row: HBoxContainer
var text_l: Label
var body_box: VBoxContainer
var opts_box: VBoxContainer
var panel: PanelContainer
var _full: String = ""
var _tt: float = 0.0
var _opts: Array = []


## Dá para abrir agora? (sem conversa/visita aberta, sem pausa, dia rolando)
static func can_open(d: Day) -> bool:
	if bool(G.save.get("settings", {}).get("no_social_pop", false)):  # só nos testes que pulam o relógio
		return false
	return d != null and is_instance_valid(d) and not d.over and not d.talking and not d.chatting and not d.paused and (current == null or not is_instance_valid(current))


static func open(d: Day, who: String) -> SocialModal:
	if current != null and is_instance_valid(current):
		current.close()
	var m: SocialModal = SocialModal.new()
	m.day = d
	m.pid = who
	m._build()
	d.layer.add_child(m)
	current = m
	m._was_paused = d.paused
	d.paused = true
	if d.office:
		m._was_control = d.office.control
		d.office.control = false
		if who != "me" and d.office.people.has(who):
			var p: Pawn = d.office.people[who]
			p.talk_on = true
	d.hud_use.visible = false
	return m


func _build() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	theme = UI.make_theme()
	mouse_filter = Control.MOUSE_FILTER_STOP
	var dim: ColorRect = ColorRect.new()
	dim.color = Color(0.02, 0.03, 0.06, 0.45)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	dim.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(dim)
	panel = PanelContainer.new()
	var accent: Color = Color(G.person(pid).get("color", G.comp()["color"])) if pid != "me" else Color(G.comp()["color"])
	panel.add_theme_stylebox_override("panel", SocialUI.box_style(accent))
	panel.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	panel.grow_horizontal = Control.GROW_DIRECTION_BOTH
	panel.grow_vertical = Control.GROW_DIRECTION_BEGIN
	panel.offset_left = -470
	panel.offset_right = 470
	panel.offset_bottom = -60
	add_child(panel)
	var h: HBoxContainer = UI.hbox(20)
	panel.add_child(h)
	portrait_box = UI.hbox(0)
	h.add_child(portrait_box)
	var v: VBoxContainer = UI.vbox(10)
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h.add_child(v)
	name_row = UI.hbox(14)
	v.add_child(name_row)
	text_l = UI.wrap_label("", 21, Color.WHITE)
	text_l.custom_minimum_size.x = 640
	text_l.add_theme_constant_override("line_spacing", 4)
	v.add_child(text_l)
	body_box = UI.vbox(8)
	v.add_child(body_box)
	opts_box = UI.vbox(6)
	v.add_child(opts_box)
	_fill_name("")


func _fill_name(_expr: String) -> void:
	for c in name_row.get_children():
		c.queue_free()
	if pid == "me":
		name_row.add_child(UI.label("Você", 22, Color.WHITE, G.font_title))
		return
	var pd: Dictionary = G.person(pid)
	name_row.add_child(UI.label(str(pd["name"]), 22, Color.WHITE, G.font_title))
	name_row.add_child(UI.label(str(pd.get("role", "")), 15, UI.MUTED, G.font_bold))
	name_row.add_child(UI.spacer())
	if (G.comp()["team"] as Array).has(pid) or G.career(G.company)["aff"].has(pid):
		var before: float = float(SocialUI.last_aff.get(G.company + ":" + pid, G.aff(pid)))
		name_row.add_child(SocialUI.hearts(pid))
		name_row.add_child(SocialUI.level_chip(pid, Talk.level(G.aff(pid)) > Talk.level(before)))


## Mostra uma fala. opts = [{t, cb: Callable, off?: bool}]. Sem opções aparece "Continuar".
func show_line(text: String, opts: Array = [], expr: String = "") -> void:
	if not is_instance_valid(self):
		return
	for c in portrait_box.get_children():
		c.queue_free()
	portrait_box.add_child(SocialUI.portrait(pid, 120, expr, clamp(float(text.length()) / 55.0, 0.6, 4.0)))
	_fill_name(expr)
	_full = text
	_tt = 0.0
	text_l.text = ""
	_opts = opts if not opts.is_empty() else [{"t": "Continuar", "cb": func() -> void: close()}]
	for c in opts_box.get_children():
		c.queue_free()
	var accent: Color = Color(G.comp()["color"]).lightened(0.15)
	for i in _opts.size():
		var o: Dictionary = _opts[i]
		var cb: Callable = o.get("cb", Callable())
		opts_box.add_child(SocialUI.option(i + 1, str(o["t"]), cb, bool(o.get("off", false)), accent))
	UI.pop(panel)


## Conteúdo embaixo da fala (some na próxima chamada de set_body/clear_body).
func set_body(c: Control) -> void:
	clear_body()
	body_box.add_child(c)


func clear_body() -> void:
	for c in body_box.get_children():
		c.queue_free()


func close() -> void:
	if not is_instance_valid(self) or is_queued_for_deletion():
		return
	if current == self:
		current = null
	if day and is_instance_valid(day):
		day.paused = _was_paused
		if day.office:
			day.office.control = _was_control
			if pid != "me" and day.office.people.has(pid):
				(day.office.people[pid] as Pawn).talk_on = false
		day.hud_use.visible = not day.in_pc
	closed.emit()
	queue_free()


func _process(delta: float) -> void:
	if _full != "" and text_l.text.length() < _full.length():
		_tt += delta * 60.0
		text_l.text = _full.substr(0, min(_full.length(), int(_tt)))


func _typing_focus() -> bool:
	var f: Control = get_viewport().gui_get_focus_owner()
	return f is TextEdit or f is LineEdit


func _input(event: InputEvent) -> void:
	if not (event is InputEventKey) or not event.pressed or event.echo:
		return
	var k: InputEventKey = event
	if _typing_focus():
		if k.keycode == KEY_ESCAPE:
			get_viewport().gui_release_focus()
			get_viewport().set_input_as_handled()
		return
	# texto ainda digitando: qualquer tecla completa
	if text_l.text.length() < _full.length() and k.keycode in [KEY_SPACE, KEY_ENTER]:
		text_l.text = _full
		get_viewport().set_input_as_handled()
		return
	var n: int = -1
	if k.keycode >= KEY_1 and k.keycode <= KEY_9:
		n = k.keycode - KEY_1
	elif k.keycode >= KEY_KP_1 and k.keycode <= KEY_KP_9:
		n = k.keycode - KEY_KP_1
	elif k.keycode in [KEY_SPACE, KEY_ENTER] and _opts.size() == 1:
		n = 0
	elif k.keycode == KEY_ESCAPE:
		n = _opts.size() - 1
	if n >= 0 and n < opts_box.get_child_count():
		var b: Button = opts_box.get_child(n)
		if not b.disabled:
			b.pressed.emit()
	get_viewport().set_input_as_handled()
