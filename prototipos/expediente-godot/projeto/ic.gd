extends Control

# Ícone desenhado, com fundo em degradê opcional.

const K = preload("res://uikit.gd")

var icon: String = ""
var col: Color = Color.WHITE
var bg1: Color = Color(0, 0, 0, 0)
var bg2: Color = Color(0, 0, 0, 0)
var isz: float = 24.0
var radius: float = 18.0
var value: float = 1.0

func make(ic: String, c: Color, s: float) -> void:
	icon = ic
	col = c
	isz = s
	custom_minimum_size = Vector2(s, s)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	size_flags_vertical = Control.SIZE_SHRINK_CENTER
	queue_redraw()

func with_bg(a: Color, b: Color, box: float) -> void:
	bg1 = a
	bg2 = b
	custom_minimum_size = Vector2(box, box)
	queue_redraw()

func set_value(v: float) -> void:
	value = v
	queue_redraw()

func _draw() -> void:
	var r: Rect2 = Rect2(Vector2.ZERO, size)
	if bg1.a > 0.0:
		var sh: StyleBoxFlat = K.flat(Color(bg2.r, bg2.g, bg2.b, 0.0), int(radius))
		sh.shadow_color = Color(bg2.r * 0.5, bg2.g * 0.5, bg2.b * 0.5, 0.5)
		sh.shadow_size = 12
		sh.shadow_offset = Vector2(0, 6)
		draw_style_box(sh, r)
		K.grad_poly(self, r, radius, bg1, bg2)
	K.icon(self, icon, size * 0.5, isz, col, maxf(2.0, isz * 0.1), value)
