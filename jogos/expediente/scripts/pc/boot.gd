class_name PcBoot
extends Control
## Abertura do DadOS (~1,2 s, uma vez por dia). Qualquer tecla ou clique pula. [leva B]

signal done

const SECS: float = 1.25
var t: float = 0.0
var greet: String = ""
var accent: Color = Color("3b82f6")
var finished: bool = false


func setup(name: String, col: Color) -> void:
	greet = "Bom dia%s!" % ("" if name == "" else ", " + name)
	accent = col
	mouse_filter = Control.MOUSE_FILTER_STOP
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)


func _process(delta: float) -> void:
	if finished:
		return
	t += delta
	queue_redraw()
	if t >= SECS:
		skip()


func _gui_input(ev: InputEvent) -> void:
	if ev is InputEventMouseButton and ev.pressed:
		skip()


func skip() -> void:
	if finished:
		return
	finished = true
	var tw: Tween = create_tween()
	tw.tween_property(self, "modulate:a", 0.0, 0.15)
	tw.tween_callback(func() -> void:
		done.emit()
		queue_free())


func _draw() -> void:
	var w: float = size.x
	var h: float = size.y
	draw_rect(Rect2(0, 0, w, h), Color("05070c"))
	var c: Vector2 = Vector2(w / 2.0, h / 2.0 - 40)
	# logo: 4 blocos que acendem um por um
	var cols: Array = [Color("60a5fa"), Color("4ade80"), Color("facc15"), Color("f87171")]
	var s: float = 36.0
	for i in 4:
		var on: bool = t > 0.12 + i * 0.12
		var pos: Vector2 = c + Vector2((i % 2) * (s + 8) - s - 4, (i / 2) * (s + 8) - s - 4)
		draw_rect(Rect2(pos - Vector2(4, 4), Vector2(s + 8, s + 8)), Color("0a0c14"))
		draw_rect(Rect2(pos, Vector2(s, s)), cols[i] if on else Color(cols[i], 0.12))
		if on:
			draw_rect(Rect2(pos, Vector2(s, 4)), Color(1, 1, 1, 0.35))
	var f: Font = Px.bold()
	var title: String = "DADOS"
	var tw: float = f.get_string_size(title, HORIZONTAL_ALIGNMENT_LEFT, -1, 48).x
	draw_string(f, Vector2(c.x - tw / 2.0, c.y + s + 80), title, HORIZONTAL_ALIGNMENT_LEFT, -1, 48, Color.WHITE)
	# barra de carregar em blocos
	var bw: float = 260.0
	var bx: float = c.x - bw / 2.0
	var by: float = c.y + s + 110
	draw_rect(Rect2(bx - 4, by - 4, bw + 8, 24), Color("1c2133"))
	var n: int = 13
	var lit: int = int(clamp(t / (SECS * 0.85), 0.0, 1.0) * n)
	for i in n:
		if i < lit:
			draw_rect(Rect2(bx + i * (bw / n), by, bw / n - 4, 16), accent)
	if t > 0.5:
		var g: Font = UI.pixelify()
		var gw: float = g.get_string_size(greet, HORIZONTAL_ALIGNMENT_LEFT, -1, 22).x
		draw_string(g, Vector2(c.x - gw / 2.0, by + 56), greet, HORIZONTAL_ALIGNMENT_LEFT, -1, 22, Color("cbd5e1"))
	var hint: String = "qualquer tecla pula"
	var hw: float = f.get_string_size(hint, HORIZONTAL_ALIGNMENT_LEFT, -1, 16).x
	draw_string(Px.font(), Vector2(c.x - hw / 2.0, h - 40), hint, HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Color(1, 1, 1, 0.3))
