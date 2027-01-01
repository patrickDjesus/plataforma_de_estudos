class_name OSWindow
extends Control
## Janela do DadOS: moldura de pixel desenhada em código, barra de título em Silkscreen,
## sombra em degraus, arrastar pela barra, minimizar, maximizar (duplo clique) e fechar. [leva B]

signal focused(w: OSWindow)
signal closed(w: OSWindow)
signal minimized(w: OSWindow)
signal moved(w: OSWindow)

const BAR_H: int = 30
const P: int = 2  # tamanho do pixel

var app_id: String = ""
var title: String = "Janela"
var accent: Color = Color("3b82f6")
var icon: Texture2D
var closable: bool = true
var floating: bool = false  # o jogador arrastou: sai do mosaico
var maximized: bool = false
var active: bool = false
var tile_rect: Rect2 = Rect2()
var body: MarginContainer
var bar: Control
var _restore: Rect2 = Rect2()
var _drag: bool = false
var _drag_off: Vector2 = Vector2.ZERO
var _resizing: bool = false
var _btns: HBoxContainer
var _flash_t: float = 0.0
var _min_b: Button
var _max_b: Button


func setup(id: String, ttl: String, content: Control, col: Color, ic: Texture2D = null, can_close: bool = true) -> OSWindow:
	app_id = id
	title = ttl
	accent = col
	icon = ic
	closable = can_close
	mouse_filter = Control.MOUSE_FILTER_STOP
	clip_contents = false
	custom_minimum_size = Vector2(220, 140)
	bar = Control.new()
	bar.mouse_filter = Control.MOUSE_FILTER_STOP
	bar.set_anchors_preset(Control.PRESET_TOP_WIDE)
	bar.offset_left = P * 2
	bar.offset_right = -P * 2
	bar.offset_top = P * 2
	bar.offset_bottom = P * 2 + BAR_H
	bar.gui_input.connect(_bar_input)
	add_child(bar)
	_btns = UI.hbox(4)
	_btns.set_anchors_and_offsets_preset(Control.PRESET_CENTER_RIGHT)
	_btns.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	_btns.offset_right = -4
	_btns.offset_top = -11
	_btns.offset_bottom = 11
	bar.add_child(_btns)
	_min_b = _title_btn("_", func() -> void: minimize())
	_btns.add_child(_min_b)
	_max_b = _title_btn("□", func() -> void: toggle_max())
	_btns.add_child(_max_b)
	if closable:
		_btns.add_child(_title_btn("x", func() -> void: close(), true))
	body = MarginContainer.new()
	body.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	body.offset_left = P * 3
	body.offset_right = -P * 3
	body.offset_top = P * 2 + BAR_H + P
	body.offset_bottom = -P * 3
	for side in ["left", "right", "top", "bottom"]:
		body.add_theme_constant_override("margin_" + side, 8)
	body.clip_contents = true
	add_child(body)
	# [v198] suporte sem tamanho mínimo: conteúdo largo demais fica cortado na borda em vez de alargar a janela por cima das outras
	var holder: Control = Control.new()
	holder.clip_contents = true
	holder.mouse_filter = Control.MOUSE_FILTER_PASS
	body.add_child(holder)
	holder.add_child(content)
	content.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	content.size_flags_vertical = Control.SIZE_EXPAND_FILL
	content.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	return self


func _title_btn(t: String, cb: Callable, red: bool = false) -> Button:
	var b: Button = UI.os_button(t, Color("b91c1c") if red else Color("3b4562"), cb, 14)
	b.custom_minimum_size = Vector2(24, 22)
	for k in ["normal", "hover", "pressed", "hover_pressed"]:
		var sb: StyleBoxTexture = (b.get_theme_stylebox(k) as StyleBoxTexture).duplicate()
		for side in [SIDE_LEFT, SIDE_TOP, SIDE_RIGHT, SIDE_BOTTOM]:
			sb.set_content_margin(side, 2)
		b.add_theme_stylebox_override(k, sb)
	b.add_theme_font_override("font", Px.bold())
	b.add_theme_font_size_override("font_size", 16)
	return b


func _gui_input(ev: InputEvent) -> void:
	if ev is InputEventMouseButton and ev.pressed:
		focus_window()
		var mb: InputEventMouseButton = ev
		if mb.button_index == MOUSE_BUTTON_LEFT and _grip_rect().has_point(mb.position) and not maximized:
			_resizing = true
			accept_event()
	elif ev is InputEventMouseButton and not ev.pressed:
		_resizing = false
	elif ev is InputEventMouseMotion and _resizing:
		var mm: InputEventMouseMotion = ev
		size = Vector2(max(custom_minimum_size.x, mm.position.x + 4), max(custom_minimum_size.y, mm.position.y + 4))
		floating = true
		moved.emit(self)
		accept_event()


func _grip_rect() -> Rect2:
	return Rect2(size - Vector2(18, 18), Vector2(18, 18))


func _bar_input(ev: InputEvent) -> void:
	if ev is InputEventMouseButton:
		var mb: InputEventMouseButton = ev
		if mb.button_index != MOUSE_BUTTON_LEFT:
			return
		if mb.pressed:
			focus_window()
			if mb.double_click:
				toggle_max()
				return
			_drag = not maximized
			_drag_off = mb.global_position - global_position
		else:
			_drag = false
	elif ev is InputEventMouseMotion and _drag:
		var mm: InputEventMouseMotion = ev
		var par: Control = get_parent() as Control
		var np: Vector2 = mm.global_position - _drag_off - par.global_position
		# ímã de 8 px nas bordas
		var lim: Vector2 = par.size - size
		if abs(np.x) < 8:
			np.x = 0
		if abs(np.y) < 8:
			np.y = 0
		if abs(np.x - lim.x) < 8:
			np.x = lim.x
		if abs(np.y - lim.y) < 8:
			np.y = lim.y
		position = Vector2(clamp(np.x, -size.x + 80, par.size.x - 80), clamp(np.y, 0, par.size.y - BAR_H))
		if not floating:
			floating = true
		moved.emit(self)


func focus_window() -> void:
	if get_parent():
		move_to_front()
	focused.emit(self)


func set_active(on: bool) -> void:
	if active != on:
		active = on
		queue_redraw()


func minimize() -> void:
	Sfx.play("click", 0.8)
	visible = false
	minimized.emit(self)


func close() -> void:
	Sfx.play("click", 0.7)
	visible = false
	closed.emit(self)


func toggle_max() -> void:
	var par: Control = get_parent() as Control
	if par == null:
		return
	Sfx.play("click", 1.1)
	if maximized:
		maximized = false
		position = _restore.position
		size = _restore.size
	else:
		_restore = Rect2(position, size)
		maximized = true
		position = Vector2.ZERO
		size = par.size
	moved.emit(self)


## Põe a janela no retângulo do mosaico (se não foi arrastada).
func place(r: Rect2) -> void:
	tile_rect = r
	if floating or maximized:
		return
	position = r.position
	size = r.size


## Pisca a barra (chegou coisa nova).
func flash() -> void:
	_flash_t = 1.2


func _process(delta: float) -> void:
	if _flash_t > 0.0:
		_flash_t -= delta
		queue_redraw()


func _draw() -> void:
	var w: float = size.x
	var h: float = size.y
	# sombra em degraus (dura, sem borrão)
	draw_rect(Rect2(P * 4, P * 4, w, h), Color(0, 0, 0, 0.22))
	draw_rect(Rect2(P * 2, P * 2, w, h), Color(0, 0, 0, 0.3))
	# contorno com cantos chanfrados
	var line: Color = UI.OS_LINE
	draw_rect(Rect2(P, 0, w - P * 2, h), line)
	draw_rect(Rect2(0, P, w, h - P * 2), line)
	# corpo
	draw_rect(Rect2(P, P, w - P * 2, h - P * 2), UI.OS_BG)
	# relevo
	var lt: Color = UI.OS_LIGHT if active else UI.OS_LIGHT.darkened(0.25)
	draw_rect(Rect2(P, P, w - P * 2, P), lt)
	draw_rect(Rect2(P, P, P, h - P * 2), lt)
	draw_rect(Rect2(P, h - P * 2, w - P * 2, P), UI.OS_DARK)
	draw_rect(Rect2(w - P * 2, P, P, h - P * 2), UI.OS_DARK)
	# barra de título: cor da empresa, listras de pixel e brilho
	var br: Rect2 = Rect2(P * 2, P * 2, w - P * 4, BAR_H)
	var base: Color = accent if active else accent.darkened(0.55).lerp(Color("2a3048"), 0.5)
	if _flash_t > 0.0 and int(_flash_t * 6.0) % 2 == 0:
		base = accent.lightened(0.35)
	draw_rect(br, base)
	draw_rect(Rect2(br.position, Vector2(br.size.x, P)), base.lightened(0.3))
	draw_rect(Rect2(br.position + Vector2(0, br.size.y - P), Vector2(br.size.x, P)), base.darkened(0.35))
	var tx: float = br.position.x + 8.0
	if icon:
		draw_texture_rect(icon, Rect2(tx, br.position.y + 3, 24, 24), false)
		tx += 30.0
	var f: Font = Px.bold()
	var fs: int = 16
	var tcol: Color = Color("161206") if base.get_luminance() > 0.62 else Color.WHITE
	var tw: float = f.get_string_size(title.to_upper(), HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x
	draw_string(f, Vector2(tx + 2, br.position.y + 22), title.to_upper(), HORIZONTAL_ALIGNMENT_LEFT, -1, fs, Color(0, 0, 0, 0.35))
	draw_string(f, Vector2(tx, br.position.y + 20), title.to_upper(), HORIZONTAL_ALIGNMENT_LEFT, -1, fs, tcol)
	# listras de "pegar aqui" entre o título e os botões
	var sx: float = tx + tw + 14.0
	var ex: float = br.position.x + br.size.x - (_btns.size.x if _btns else 80.0) - 14.0
	if ex - sx > 20.0 and active:
		for i in 3:
			var yy: float = br.position.y + 9 + i * 5
			draw_rect(Rect2(sx, yy, ex - sx, P), base.lightened(0.2))
			draw_rect(Rect2(sx, yy + P, ex - sx, P), base.darkened(0.3))
	# alça de redimensionar (só nas soltas)
	if floating and not maximized:
		for i in 3:
			for j in range(i + 1):
				draw_rect(Rect2(w - 8 - (i - j) * 4 - P * 2, h - 8 - j * 4 - P * 2, P, P), UI.OS_MUTED)
