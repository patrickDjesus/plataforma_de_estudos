extends Control

const K = preload("res://uikit.gd")

var value: float = 1.0
var c1: Color = Color("4ade80")
var c2: Color = Color("16a34a")
var bgc: Color = Color(1, 1, 1, 0.14)

func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE

func set_value(v: float, a: Color, b: Color) -> void:
	value = clampf(v, 0.0, 1.0)
	c1 = a
	c2 = b
	queue_redraw()

func _draw() -> void:
	var r: Rect2 = Rect2(Vector2.ZERO, size)
	draw_style_box(K.flat(bgc, int(size.y * 0.5)), r)
	if value > 0.01:
		var w: float = maxf(size.y + 2.0, size.x * value)
		K.grad_poly(self, Rect2(Vector2.ZERO, Vector2(w, size.y)), size.y * 0.5, c1, c2)
