extends Control

# Carimbo da nota do dia, que cai girando.

const K = preload("res://uikit.gd")

var grade: String = "A"
var col: Color = Color("16a34a")
var k: float = 0.0
var landed: bool = false
var game = null

func _init() -> void:
	custom_minimum_size = Vector2(150, 150)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	size_flags_horizontal = Control.SIZE_SHRINK_CENTER

func _process(dt: float) -> void:
	if k < 1.0:
		k = minf(1.0, k + dt * 2.2)
		queue_redraw()
		if k >= 1.0 and not landed:
			landed = true
			if game != null:
				game.sfx.play("stamp")

func _draw() -> void:
	var e: float = 1.0 - pow(1.0 - k, 3.0)
	var s: float = lerpf(2.6, 1.0, e)
	var c: Vector2 = size * 0.5
	draw_set_transform(c, lerpf(-0.9, -0.2, e), Vector2(s, s))
	var a: float = clampf(k * 2.0, 0.0, 1.0)
	draw_circle(Vector2(4, 8), 64.0, Color(0, 0, 0, 0.18 * a))
	draw_circle(Vector2.ZERO, 64.0, Color(col.r, col.g, col.b, a))
	draw_arc(Vector2.ZERO, 54.0, 0.0, TAU, 40, Color(1, 1, 1, 0.85 * a), 4.0, true)
	var f: Font = K.bold()
	var w: float = f.get_string_size(grade, HORIZONTAL_ALIGNMENT_LEFT, -1, 84).x
	draw_string(f, Vector2(-w * 0.5, 30.0), grade, HORIZONTAL_ALIGNMENT_LEFT, -1, 84, Color(1, 1, 1, a))
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
