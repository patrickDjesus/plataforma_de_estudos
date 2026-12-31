class_name UxGoalBar
extends PanelContainer
## [leva I] Faixa "o que fazer agora": avatar (com anel de paciência) + objetivo + detalhe. Clicável.

var day: Day
var av_box: Control
var ring: UxRing
var head_l: Label
var text_l: Label
var sub_l: Label
var key_box: HBoxContainer
var _cur: Dictionary = {}
var _last_text: String = ""
var _last_pid: String = "-"
var compact: bool = false


func setup(d: Day, small: bool = false) -> UxGoalBar:
	day = d
	compact = small
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	mouse_filter = Control.MOUSE_FILTER_STOP
	mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	add_theme_stylebox_override("panel", UI.px_frame(Color("151c2b"), 3, Vector2(8, 3) if small else Vector2(10, 5)))
	var h: HBoxContainer = UI.hbox(10)
	h.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(h)
	var sz: int = 34 if small else 46
	av_box = Control.new()
	av_box.custom_minimum_size = Vector2(sz + 8, sz + 8)
	av_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	h.add_child(av_box)
	ring = UxRing.new()
	ring.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	ring.mouse_filter = Control.MOUSE_FILTER_IGNORE
	av_box.add_child(ring)
	var v: VBoxContainer = UI.vbox(0)
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	head_l = UI.px_caps("Agora", 12 if small else 14, UI.GOLD)
	head_l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if not small:
		v.add_child(head_l)
	text_l = UI.px_label("", 18 if small else 22, Color.WHITE)
	text_l.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	text_l.custom_minimum_size.x = 220
	text_l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.add_child(text_l)
	sub_l = UI.px_label("", 14 if small else 16, Color("cbd5e1"))
	sub_l.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	sub_l.custom_minimum_size.x = 220
	sub_l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.add_child(sub_l)
	h.add_child(v)
	key_box = UI.hbox(0)
	key_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	h.add_child(key_box)
	gui_input.connect(func(ev: InputEvent) -> void:
		if ev is InputEventMouseButton and (ev as InputEventMouseButton).pressed and (ev as InputEventMouseButton).button_index == MOUSE_BUTTON_LEFT:
			Sfx.play("click")
			accept_event()
			UxObjective.act(day, _cur))
	tooltip_text = "Clique para ir"
	return self


func show_goal(ob: Dictionary) -> void:
	_cur = ob
	visible = str(ob.get("text", "")) != ""
	if not visible:
		return
	var t: String = str(ob["text"])
	text_l.text = t
	sub_l.text = str(ob.get("sub", ""))
	sub_l.visible = sub_l.text != ""
	var c: Color = ob.get("color", UI.GOLD)
	head_l.add_theme_color_override("font_color", c)
	ring.value = float(ob.get("patience", -1.0))
	ring.color = c
	var pid: String = str(ob.get("pid", ""))
	if pid != _last_pid:
		_last_pid = pid
		for ch in av_box.get_children():
			if ch != ring:
				ch.queue_free()
		if pid != "":
			var a: Control = UI.avatar(pid, int(av_box.custom_minimum_size.x) - 8)
			a.position = Vector2(4, 4)
			a.mouse_filter = Control.MOUSE_FILTER_IGNORE
			av_box.add_child(a)
			av_box.move_child(ring, -1)
		else:
			var star: UxStar = UxStar.new()
			star.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
			star.mouse_filter = Control.MOUSE_FILTER_IGNORE
			av_box.add_child(star)
	for ch in key_box.get_children():
		ch.queue_free()
	if str(ob.get("key", "")) != "":
		var kc: CenterContainer = CenterContainer.new()
		kc.add_child(UI.keycap(str(ob["key"]), 12))
		key_box.add_child(kc)
	if t != _last_text:
		_last_text = t
		if is_inside_tree() and is_visible_in_tree():
			UI.pop(self)
			Sfx.play("notify", 1.6)


## Anel de paciência em volta do avatar (some quando value < 0).
class UxRing:
	extends Control
	var value: float = -1.0:
		set(v):
			if not is_equal_approx(v, value):
				value = v
				queue_redraw()
	var color: Color = Color("fb923c")

	func _draw() -> void:
		if value < 0.0:
			return
		var c: Vector2 = size / 2.0
		var r: float = min(size.x, size.y) / 2.0 - 2.0
		draw_arc(c, r, 0.0, TAU, 40, Color(UI.INK, 0.9), 5.0, false)
		var col: Color = Color("4ade80") if value > 0.5 else (Color("fbbf24") if value > 0.25 else Color("f87171"))
		if value > 0.0:
			draw_arc(c, r, -PI / 2.0, -PI / 2.0 + TAU * value, 40, col, 3.0, false)


## Estrela em pixel (objetivo sem pessoa).
class UxStar:
	extends Control

	func _draw() -> void:
		var c: Vector2 = (size / 2.0).round()
		var p: float = 3.0
		var rows: Array = ["...#...", "...#...", "..###..", "#######", ".#####.", "..###..", ".##.##.", "##...##"]
		var o: Vector2 = c - Vector2(3.5, 4.0) * p
		for y in rows.size():
			var row: String = rows[y]
			for x in row.length():
				if row[x] == "#":
					draw_rect(Rect2(o + Vector2(x, y) * p + Vector2(2, 2), Vector2(p, p)), UI.INK)
		for y in rows.size():
			var row2: String = rows[y]
			for x in row2.length():
				if row2[x] == "#":
					draw_rect(Rect2(o + Vector2(x, y) * p, Vector2(p, p)), UI.GOLD if y < 4 else Color("facc15"))
