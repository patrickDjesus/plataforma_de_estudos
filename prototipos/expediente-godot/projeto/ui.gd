extends CanvasLayer

# HUD, balão de fala, avisos, telas de início, pausa e fim, dinheiro voando.

const K = preload("res://uikit.gd")
const GBtn = preload("res://gbtn.gd")
const Ic = preload("res://ic.gd")
const Bar = preload("res://bar.gd")
const PC = preload("res://pc.gd")
const Phone = preload("res://phone.gd")
const Stamp = preload("res://stamp.gd")

var game = null
var root: Control
var hud_pill: PanelContainer
var lb_clock: Label
var lb_money: Label
var lb_open: Label
var ic_face: Ic
var mood_bar: Bar
var btn_pause: GBtn
var bottom: HBoxContainer
var btn_pc: GBtn
var btn_phone: GBtn
var toasts: VBoxContainer
var talk: PanelContainer
var talk_name: Label
var talk_text: Label
var talk_btn: GBtn
var talk_tail: Polygon2D
var talk_cb: Callable = Callable()
var talk_who: Node3D = null
var talk_chars: float = 0.0
var pc: PC
var phone: Phone
var cover: Control
var cover_box: VBoxContainer
var cover_card: PanelContainer
var cover_mode: String = ""
var counting: Array = []
var count_t: float = 0.0
var portrait: bool = false
var confetti: CPUParticles2D

func _ready() -> void:
	root = Control.new()
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(root)
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	pc = PC.new()
	pc.game = game
	root.add_child(pc)
	pc.visible = false
	phone = Phone.new()
	phone.game = game
	root.add_child(phone)
	phone.visible = false
	_build_hud()
	talk_tail = Polygon2D.new()
	talk_tail.color = Color(0.99, 0.99, 1.0)
	talk_tail.visible = false
	root.add_child(talk_tail)
	_build_talk()
	toasts = VBoxContainer.new()
	toasts.add_theme_constant_override("separation", 8)
	toasts.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(toasts)
	toasts.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	toasts.grow_horizontal = Control.GROW_DIRECTION_BOTH
	toasts.offset_top = 84.0
	confetti = CPUParticles2D.new()
	confetti.emitting = false
	confetti.one_shot = true
	confetti.amount = 70
	confetti.lifetime = 1.4
	confetti.explosiveness = 1.0
	confetti.direction = Vector2(0, -1)
	confetti.spread = 75.0
	confetti.initial_velocity_min = 380.0
	confetti.initial_velocity_max = 700.0
	confetti.gravity = Vector2(0, 1000)
	confetti.scale_amount_min = 7.0
	confetti.scale_amount_max = 12.0
	confetti.angular_velocity_min = -360.0
	confetti.angular_velocity_max = 360.0
	var cg: Gradient = Gradient.new()
	cg.set_color(0, Color("fde047"))
	cg.set_color(1, Color("60a5fa"))
	cg.add_point(0.25, Color("f472b6"))
	cg.add_point(0.5, Color("4ade80"))
	cg.add_point(0.75, Color("a78bfa"))
	confetti.color_initial_ramp = cg
	root.add_child(confetti)
	_build_cover()

func _sep() -> Control:
	var c: ColorRect = ColorRect.new()
	c.color = Color(1, 1, 1, 0.15)
	c.custom_minimum_size = Vector2(2, 26)
	c.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	return c

func _build_hud() -> void:
	hud_pill = PanelContainer.new()
	var st: StyleBoxFlat = K.flat(Color(0.05, 0.08, 0.15, 0.84), 18, Color(1, 1, 1, 0.1), 1, 10)
	K.pad(st, 14, 8, 16, 8)
	hud_pill.add_theme_stylebox_override("panel", st)
	hud_pill.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(hud_pill)
	hud_pill.position = Vector2(12, 12)
	var h: HBoxContainer = HBoxContainer.new()
	h.add_theme_constant_override("separation", 10)
	hud_pill.add_child(h)
	var ic1: Ic = Ic.new()
	ic1.make("clock", Color("fbbf24"), 26.0)
	h.add_child(ic1)
	lb_clock = K.label("09:00", 28, Color.WHITE, true)
	h.add_child(lb_clock)
	h.add_child(_sep())
	var ic2: Ic = Ic.new()
	ic2.make("coin", Color("fbbf24"), 26.0)
	h.add_child(ic2)
	lb_money = K.label("R$ 0", 28, Color("fde68a"), true)
	h.add_child(lb_money)
	h.add_child(_sep())
	ic_face = Ic.new()
	ic_face.make("face", Color("a7f3d0"), 26.0)
	h.add_child(ic_face)
	mood_bar = Bar.new()
	mood_bar.custom_minimum_size = Vector2(90, 14)
	mood_bar.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	h.add_child(mood_bar)
	h.add_child(_sep())
	var ic3: Ic = Ic.new()
	ic3.make("table", Color("93c5fd"), 24.0)
	h.add_child(ic3)
	lb_open = K.label("0", 28, Color.WHITE, true)
	h.add_child(lb_open)
	btn_pause = GBtn.new()
	btn_pause.setup("", Color("64748b"), Color("1e293b"), false, "pause", 26)
	btn_pause.pressed.connect(_on_pause)
	root.add_child(btn_pause)
	btn_pause.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	btn_pause.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	btn_pause.offset_right = -12.0
	btn_pause.offset_left = -12.0
	btn_pause.offset_top = 12.0
	bottom = HBoxContainer.new()
	bottom.add_theme_constant_override("separation", 16)
	root.add_child(bottom)
	bottom.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	bottom.grow_horizontal = Control.GROW_DIRECTION_BOTH
	bottom.grow_vertical = Control.GROW_DIRECTION_BEGIN
	bottom.offset_bottom = -18.0
	bottom.offset_top = -18.0
	btn_pc = GBtn.new()
	btn_pc.setup("Computador", Color("60a5fa"), Color("1d4ed8"), false, "pc", 26)
	btn_pc.pressed.connect(_on_pc)
	bottom.add_child(btn_pc)
	btn_phone = GBtn.new()
	btn_phone.setup("Celular", Color("2dd4bf"), Color("0f766e"), false, "phone", 26)
	btn_phone.pressed.connect(_on_phone)
	bottom.add_child(btn_phone)

func _on_pause() -> void:
	game.set_pause(not game.paused)

func _on_pc() -> void:
	game.open_pc()

func _on_phone() -> void:
	game.open_phone()

func _build_talk() -> void:
	talk = PanelContainer.new()
	var st: StyleBoxFlat = K.flat(Color(0.99, 0.99, 1.0), 22, Color(0, 0, 0, 0), 0, 18)
	K.pad(st, 22, 16, 22, 16)
	talk.add_theme_stylebox_override("panel", st)
	talk.mouse_filter = Control.MOUSE_FILTER_STOP
	talk.gui_input.connect(_on_talk_input)
	root.add_child(talk)
	var v: VBoxContainer = VBoxContainer.new()
	v.add_theme_constant_override("separation", 8)
	talk.add_child(v)
	talk_name = K.label("", 24, Color.BLACK, true)
	v.add_child(talk_name)
	talk_text = K.wrap(K.label("", 26, Color(0.1, 0.12, 0.17)), 440.0)
	talk_text.visible_characters_behavior = TextServer.VC_CHARS_AFTER_SHAPING
	v.add_child(talk_text)
	var r: HBoxContainer = HBoxContainer.new()
	r.alignment = BoxContainer.ALIGNMENT_END
	v.add_child(r)
	talk_btn = GBtn.new()
	talk_btn.setup("Pode deixar!", Color("4ade80"), Color("15803d"), false, "check", 24)
	talk_btn.pressed.connect(_talk_ok)
	r.add_child(talk_btn)
	talk.visible = false

func _on_talk_input(e: InputEvent) -> void:
	if e is InputEventMouseButton:
		var mb: InputEventMouseButton = e
		if mb.pressed:
			talk_chars = 9999.0

func _talk_ok() -> void:
	var c: Callable = talk_cb
	hide_talk()
	if c.is_valid():
		c.call()

func say(who: Node3D, nm: String, role: String, col: Color, text: String, cb: Callable) -> void:
	talk_who = who
	talk_cb = cb
	talk_name.text = nm + "  " + role
	talk_name.add_theme_color_override("font_color", col.darkened(0.1))
	talk_text.text = text
	talk_text.visible_characters = 0
	talk_chars = 0.0
	talk.visible = true
	talk.modulate.a = 0.0
	var tw: Tween = talk.create_tween()
	tw.tween_property(talk, "modulate:a", 1.0, 0.2)
	game.sfx.play("pop")

func hide_talk() -> void:
	talk.visible = false
	talk_tail.visible = false
	talk_who = null
	talk_cb = Callable()

func talk_open() -> bool:
	return talk.visible

func _place_talk(dt: float) -> void:
	talk_chars += dt * 80.0
	if talk_chars < float(talk_text.text.length()):
		talk_text.visible_characters = int(talk_chars)
	else:
		talk_text.visible_characters = -1
	var vs: Vector2 = root.size
	talk_text.custom_minimum_size = Vector2(minf(440.0, vs.x - 100.0) if not portrait else vs.x - 90.0, 0)
	var sz: Vector2 = talk.get_combined_minimum_size()
	talk.size = sz
	if portrait or talk_who == null:
		talk.position = Vector2((vs.x - sz.x) * 0.5, vs.y - sz.y - 24.0)
		talk_tail.visible = false
		return
	var hp: Vector2 = game.world.head_screen(talk_who)
	var pos: Vector2 = hp + Vector2(70.0, -sz.y * 0.7)
	pos.x = clampf(pos.x, 12.0, vs.x - sz.x - 12.0)
	pos.y = clampf(pos.y, 84.0, vs.y - sz.y - 12.0)
	talk.position = pos
	var a: Vector2 = pos + Vector2(4.0, sz.y * 0.45)
	var b: Vector2 = pos + Vector2(4.0, sz.y * 0.72)
	talk_tail.polygon = PackedVector2Array([a, b, hp + Vector2(22.0, 8.0)])
	talk_tail.visible = hp.x < pos.x

func toast(text: String, btn: String = "", cb: Callable = Callable(), secs: float = 5.0) -> void:
	var p: PanelContainer = PanelContainer.new()
	p.add_theme_stylebox_override("panel", K.pad(K.flat(Color(0.06, 0.09, 0.16, 0.95), 16, Color(1, 1, 1, 0.14), 1, 12), 18, 10, 12, 10))
	var h: HBoxContainer = HBoxContainer.new()
	h.add_theme_constant_override("separation", 14)
	p.add_child(h)
	var l: Label = K.wrap(K.label(text, 22, Color.WHITE), minf(420.0, root.size.x - 240.0))
	l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	l.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	h.add_child(l)
	if btn != "":
		var b: GBtn = GBtn.new()
		b.setup(btn, Color("2dd4bf"), Color("0f766e"), false, "", 20)
		b.pressed.connect(_toast_btn.bind(cb, p))
		h.add_child(b)
	toasts.add_child(p)
	while toasts.get_child_count() > 3:
		var old: Node = toasts.get_child(0)
		toasts.remove_child(old)
		old.queue_free()
	p.modulate.a = 0.0
	var tw: Tween = p.create_tween()
	tw.tween_property(p, "modulate:a", 1.0, 0.2)
	tw.tween_interval(secs)
	tw.tween_property(p, "modulate:a", 0.0, 0.3)
	tw.tween_callback(p.queue_free)

func _toast_btn(cb: Callable, p: Control) -> void:
	if is_instance_valid(p):
		p.queue_free()
	if cb.is_valid():
		cb.call()

func hud_update() -> void:
	lb_clock.text = game.hhmm(game.t)
	lb_money.text = "R$ " + money_txt(int(game.money))
	var m: float = float(game.mood) / 100.0
	if m >= 0.6:
		mood_bar.set_value(m, Color("86efac"), Color("16a34a"))
	elif m >= 0.35:
		mood_bar.set_value(m, Color("fde047"), Color("f59e0b"))
	else:
		mood_bar.set_value(m, Color("fda4af"), Color("e11d48"))
	ic_face.set_value(m)
	lb_open.text = str(game.open_count())
	btn_phone.set_badge(int(game.unread))
	btn_pause.icon = "play" if game.paused else "pause"
	btn_pause.queue_redraw()
	_vis()

func _vis() -> void:
	bottom.visible = game.started and not game.over and not pc.visible and not phone.visible and not cover.visible
	btn_pause.visible = game.started and not game.over

func money_txt(n: int) -> String:
	var s: String = str(absi(n))
	var out: String = ""
	while s.length() > 3:
		out = "." + s.substr(s.length() - 3) + out
		s = s.substr(0, s.length() - 3)
	return s + out

func show_pc() -> void:
	pc.visible = true
	pc.modulate.a = 0.0
	var tw: Tween = pc.create_tween()
	tw.tween_property(pc, "modulate:a", 1.0, 0.22)
	pc.load_task(game.cur_task())
	if not portrait:
		pc.code.grab_focus()
	_vis()

func hide_pc() -> void:
	if pc.visible:
		game.save_draft(pc.code.text)
		pc.visible = false
		pc.code.release_focus()
	_vis()

func pc_is_open() -> bool:
	return pc.visible

func show_phone() -> void:
	phone.visible = true
	phone.modulate.a = 0.0
	phone.render()
	var tw: Tween = phone.create_tween()
	tw.tween_property(phone, "modulate:a", 1.0, 0.18)
	_vis()

func hide_phone() -> void:
	phone.visible = false
	_vis()

func phone_is_open() -> bool:
	return phone.visible

func celebrate(pay: int) -> void:
	var from: Vector2 = pc.btn_send.global_position + pc.btn_send.size * 0.5
	confetti.position = from
	confetti.restart()
	var l: Label = K.label("+R$ " + str(pay), 40, Color("fde047"), true)
	l.add_theme_color_override("font_outline_color", Color(0.35, 0.18, 0.0))
	l.add_theme_constant_override("outline_size", 10)
	root.add_child(l)
	l.position = from - Vector2(60, 30)
	var to: Vector2 = lb_money.global_position
	var tw: Tween = l.create_tween()
	tw.tween_property(l, "position", from - Vector2(60, 110), 0.35).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.tween_property(l, "position", to, 0.55).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	tw.parallel().tween_property(l, "scale", Vector2(0.55, 0.55), 0.55)
	tw.tween_callback(_money_pop)
	tw.tween_callback(l.queue_free)

func _money_pop() -> void:
	game.sfx.play("cash")
	hud_pill.pivot_offset = hud_pill.size * 0.5
	hud_pill.scale = Vector2(1.14, 1.14)
	var tw: Tween = hud_pill.create_tween()
	tw.tween_property(hud_pill, "scale", Vector2.ONE, 0.35).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	hud_update()

func _build_cover() -> void:
	cover = Control.new()
	cover.mouse_filter = Control.MOUSE_FILTER_STOP
	root.add_child(cover)
	cover.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var dim: ColorRect = ColorRect.new()
	dim.color = Color(0.02, 0.05, 0.12, 0.3)
	dim.mouse_filter = Control.MOUSE_FILTER_IGNORE
	cover.add_child(dim)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var cc: CenterContainer = CenterContainer.new()
	cover.add_child(cc)
	cc.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	cover_card = PanelContainer.new()
	cover_card.add_theme_stylebox_override("panel", K.pad(K.flat(Color(0.98, 0.98, 1.0, 0.95), 28, Color(1, 1, 1, 0.6), 2, 30), 36, 28, 36, 28))
	cc.add_child(cover_card)
	cover_box = VBoxContainer.new()
	cover_box.add_theme_constant_override("separation", 16)
	cover_card.add_child(cover_box)

func _cw() -> float:
	return minf(600.0, root.size.x - 120.0)

func _clear_cover() -> void:
	for c in cover_box.get_children():
		cover_box.remove_child(c)
		c.queue_free()
	counting = []
	cover.visible = true
	cover.modulate.a = 0.0
	var tw: Tween = cover.create_tween()
	tw.tween_property(cover, "modulate:a", 1.0, 0.25)
	_vis()

func _center(c: Control) -> Control:
	c.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	cover_box.add_child(c)
	return c

func _ctext(t: String, s: int, col: Color, b: bool = false) -> Label:
	var l: Label = K.wrap(K.label(t, s, col, b), _cw())
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	cover_box.add_child(l)
	return l

func hide_cover() -> void:
	cover.visible = false
	cover_mode = ""
	_vis()

func cover_start(lv: int) -> void:
	_clear_cover()
	cover_mode = "start"
	_ctext("Expediente", 78, Color("1e3a8a"), true)
	_ctext("Você é dev de dados da Loja Ponto Azul. Entregue os pedidos no prazo.", 24, Color("334155"))
	var row: HBoxContainer = HBoxContainer.new()
	row.add_theme_constant_override("separation", 22 if not portrait else 10)
	_center(row)
	var items: Array = [["person", "c084fc", "7c3aed", "Pessoas chegam"], ["phone", "2dd4bf", "0f766e", "Mensagens no celular"], ["pc", "60a5fa", "2563eb", "SQL no computador"]]
	for it in items:
		var a: Array = it
		var vb: VBoxContainer = VBoxContainer.new()
		vb.add_theme_constant_override("separation", 8)
		var ic: Ic = Ic.new()
		ic.make(str(a[0]), Color.WHITE, 42.0)
		ic.with_bg(Color(str(a[1])), Color(str(a[2])), 88.0)
		ic.radius = 24.0
		ic.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
		vb.add_child(ic)
		var l: Label = K.wrap(K.label(str(a[3]), 21, Color("1e293b"), true), 150.0 if not portrait else 130.0)
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		vb.add_child(l)
		row.add_child(vb)
	var lvr: HBoxContainer = HBoxContainer.new()
	lvr.add_theme_constant_override("separation", 12)
	_center(lvr)
	var b1: GBtn = GBtn.new()
	var b2: GBtn = GBtn.new()
	b1.setup("Iniciante", Color("60a5fa"), Color("1d4ed8"), false, "", 24)
	b2.setup("Intermediário", Color("60a5fa"), Color("1d4ed8"), false, "", 24)
	if lv == 1:
		b2.set_colors(Color("f1f5f9"), Color("cbd5e1"), true)
	else:
		b1.set_colors(Color("f1f5f9"), Color("cbd5e1"), true)
	b1.pressed.connect(_set_lv.bind(1))
	b2.pressed.connect(_set_lv.bind(2))
	lvr.add_child(b1)
	lvr.add_child(b2)
	var go: GBtn = GBtn.new()
	go.setup("Começar o expediente", Color("fde047"), Color("f59e0b"), true, "play", 30)
	go.radius = 20.0
	go.pressed.connect(_go)
	_center(go)
	_ctext("Shift+Enter roda o SQL, Ctrl+Enter entrega", 19, Color("64748b"))

func _set_lv(l: int) -> void:
	game.sfx.play("click")
	game.set_level(l)

func _go() -> void:
	game.start_day()

func cover_pause() -> void:
	_clear_cover()
	cover_mode = "pause"
	_ctext("Pausado", 64, Color("1e3a8a"), true)
	_ctext("O relógio parou.", 24, Color("334155"))
	var b: GBtn = GBtn.new()
	b.setup("Continuar", Color("fde047"), Color("f59e0b"), true, "play", 28)
	b.pressed.connect(_resume)
	_center(b)

func _resume() -> void:
	game.set_pause(false)

func cover_end(d: Dictionary) -> void:
	_clear_cover()
	cover_mode = "end"
	_ctext("Fim do expediente", 52, Color("1e3a8a"), true)
	var st: Stamp = Stamp.new()
	st.grade = d["grade"]
	st.col = d["gcolor"]
	st.game = game
	_center(st)
	_ctext(str(d["note"]), 24, Color("334155"))
	var money: Label = _ctext("R$ 0", 56, Color("15803d"), true)
	counting.append([money, int(d["money"]), "R$ "])
	var sr: HBoxContainer = HBoxContainer.new()
	sr.add_theme_constant_override("separation", 40)
	_center(sr)
	for it in [["entregues", int(d["deliv"])], ["no prazo", int(d["on_time"])], ["devoluções", int(d["returns"])]]:
		var a: Array = it
		var vb: VBoxContainer = VBoxContainer.new()
		var n: Label = K.label("0", 40, Color("1e293b"), true)
		n.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		vb.add_child(n)
		var l: Label = K.label(str(a[0]), 20, Color("64748b"))
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		vb.add_child(l)
		sr.add_child(vb)
		counting.append([n, int(a[1]), ""])
	var sc: ScrollContainer = ScrollContainer.new()
	sc.custom_minimum_size = Vector2(_cw(), minf(170.0, root.size.y * 0.22))
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	_center(sc)
	var lst: VBoxContainer = VBoxContainer.new()
	lst.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sc.add_child(lst)
	var tasks: Array = d["tasks"]
	if tasks.is_empty():
		lst.add_child(K.label("Nenhum pedido hoje.", 20, Color("64748b")))
	for tk in tasks:
		var t: Dictionary = tk
		var ok: bool = t["st"] == "ok"
		var r: HBoxContainer = HBoxContainer.new()
		r.add_theme_constant_override("separation", 12)
		r.add_child(K.label("Entregue" if ok else "Faltou", 20, Color("16a34a") if ok else Color("e11d48"), true))
		var f: String = str(t["de"]) + ": " + str(t["fala"])
		if f.length() > 46:
			f = f.substr(0, 44) + "..."
		var fl: Label = K.label(f, 20, Color("334155"))
		fl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		fl.clip_text = true
		r.add_child(fl)
		r.add_child(K.label("R$ " + str(t["pay"]) if ok else "-", 20, Color("1e293b"), true))
		lst.add_child(r)
	var b: GBtn = GBtn.new()
	b.setup("Novo dia", Color("fde047"), Color("f59e0b"), true, "play", 28)
	b.pressed.connect(_new_day)
	_center(b)
	count_t = 0.0
	game.sfx.play("end")

func _new_day() -> void:
	game.new_day()

func reset() -> void:
	hide_talk()
	pc.visible = false
	phone.visible = false
	for c in toasts.get_children():
		c.queue_free()

func _process(dt: float) -> void:
	var vs: Vector2 = root.size
	var p: bool = vs.x < vs.y * 0.9
	if p != portrait:
		portrait = p
		pc.set_portrait(p)
		if cover_mode == "start":
			cover_start(int(game.lv))
	if phone.visible:
		phone.place(game.world.phone_screen_rect())
	if talk.visible:
		_place_talk(dt)
	if not counting.is_empty() and count_t < 1.0:
		count_t = minf(1.0, count_t + dt / 1.1)
		var e: float = 1.0 - pow(1.0 - count_t, 3.0)
		for it in counting:
			var a: Array = it
			var l: Label = a[0]
			l.text = str(a[2]) + money_txt(int(round(float(a[1]) * e)))
