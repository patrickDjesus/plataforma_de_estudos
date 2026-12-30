extends Control

# Botão em degradê com sombra da cor, que sobe no hover.

const K = preload("res://uikit.gd")

signal pressed

var text: String = ""
var c1: Color = Color("60a5fa")
var c2: Color = Color("2563eb")
var dark_text: bool = false
var fsize: int = 24
var icon: String = ""
var badge: int = 0
var enabled: bool = true
var radius: float = 16.0
var _hover: bool = false
var _down: bool = false
var _lift: float = 0.0
var _pop: float = 0.0

func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_STOP
	focus_mode = Control.FOCUS_NONE
	mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND

func setup(t: String, a: Color, b: Color, dark: bool = false, ic: String = "", fs: int = 24) -> void:
	text = t
	c1 = a
	c2 = b
	dark_text = dark
	icon = ic
	fsize = fs
	update_minimum_size()
	queue_redraw()

func set_text(t: String) -> void:
	text = t
	update_minimum_size()
	queue_redraw()

func set_colors(a: Color, b: Color, dark: bool) -> void:
	c1 = a
	c2 = b
	dark_text = dark
	queue_redraw()

func set_enabled(on: bool) -> void:
	enabled = on
	mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND if on else Control.CURSOR_ARROW
	queue_redraw()

func set_badge(n: int) -> void:
	if n != badge:
		badge = n
		_pop = 1.0
		queue_redraw()

func pop() -> void:
	_pop = 1.0

func _get_minimum_size() -> Vector2:
	var f: Font = K.bold()
	var w: float = 0.0
	if text != "":
		w = f.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, fsize).x
	if icon != "":
		w += float(fsize) * 1.05 + (10.0 if text != "" else 0.0)
	return Vector2(w + 40.0, float(fsize) + 30.0)

func _notification(what: int) -> void:
	if what == NOTIFICATION_MOUSE_ENTER:
		_hover = true
	elif what == NOTIFICATION_MOUSE_EXIT:
		_hover = false
		_down = false

func _gui_input(e: InputEvent) -> void:
	if not enabled:
		return
	if e is InputEventMouseButton:
		var mb: InputEventMouseButton = e
		if mb.button_index == MOUSE_BUTTON_LEFT:
			if mb.pressed:
				_down = true
			else:
				var was: bool = _down
				_down = false
				if was and Rect2(Vector2.ZERO, size).grow(8.0).has_point(mb.position):
					_pop = 1.0
					pressed.emit()
			accept_event()

func _process(dt: float) -> void:
	var tgt: float = 0.0
	if enabled and _hover:
		tgt = -4.0
	if _down:
		tgt = 1.5
	var old: float = _lift
	_lift = move_toward(_lift, tgt, dt * 40.0)
	if _pop > 0.0:
		_pop = maxf(0.0, _pop - dt * 4.0)
		queue_redraw()
	elif absf(old - _lift) > 0.001:
		queue_redraw()

func _draw() -> void:
	var sc: float = 1.0 + sin(_pop * PI) * 0.06
	var sz: Vector2 = size * sc
	var r: Rect2 = Rect2((size - sz) * 0.5 + Vector2(0, _lift), sz)
	var a: Color = c1
	var b: Color = c2
	if not enabled:
		a = a.lerp(Color(0.5, 0.52, 0.56), 0.65)
		b = b.lerp(Color(0.38, 0.4, 0.44), 0.65)
	var sh: StyleBoxFlat = K.flat(Color(b.r, b.g, b.b, 0.0), int(radius))
	sh.shadow_color = Color(b.r * 0.55, b.g * 0.55, b.b * 0.55, 0.55 if enabled else 0.2)
	sh.shadow_size = 16 if _hover else 11
	sh.shadow_offset = Vector2(0, 9.0 - _lift)
	draw_style_box(sh, r)
	K.grad_poly(self, r, radius, a, b)
	K.grad_poly(self, Rect2(r.position + Vector2(3, 2), Vector2(r.size.x - 6.0, r.size.y * 0.46)), radius - 2.0, Color(1, 1, 1, 0.24), Color(1, 1, 1, 0.03))
	var tc: Color = Color(0.11, 0.09, 0.07) if dark_text else Color.WHITE
	if not enabled:
		tc.a = 0.7
	var f: Font = K.bold()
	var tw: float = 0.0
	if text != "":
		tw = f.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, fsize).x
	var iw: float = 0.0
	if icon != "":
		iw = float(fsize) * 1.05 + (10.0 if text != "" else 0.0)
	var x0: float = r.position.x + (r.size.x - tw - iw) * 0.5
	var cy: float = r.position.y + r.size.y * 0.5
	if icon != "":
		K.icon(self, icon, Vector2(x0 + float(fsize) * 0.52, cy), float(fsize) * 0.95, tc, maxf(2.0, float(fsize) * 0.11))
	if text != "":
		var asc: float = f.get_ascent(fsize)
		var desc: float = f.get_descent(fsize)
		var bp: Vector2 = Vector2(x0 + iw, cy + (asc - desc) * 0.5)
		if not dark_text:
			draw_string(f, bp + Vector2(0, 1.5), text, HORIZONTAL_ALIGNMENT_LEFT, -1, fsize, Color(0, 0, 0, 0.25))
		draw_string(f, bp, text, HORIZONTAL_ALIGNMENT_LEFT, -1, fsize, tc)
	if badge > 0:
		var bc: Vector2 = Vector2(r.end.x - 6.0, r.position.y + 6.0)
		draw_circle(bc, 15.0, Color(0.95, 0.15, 0.22))
		draw_arc(bc, 15.0, 0.0, TAU, 24, Color.WHITE, 2.5, true)
		var bt: String = str(badge)
		var bw: float = f.get_string_size(bt, HORIZONTAL_ALIGNMENT_LEFT, -1, 20).x
		draw_string(f, bc + Vector2(-bw * 0.5, 7.0), bt, HORIZONTAL_ALIGNMENT_LEFT, -1, 20, Color.WHITE)
