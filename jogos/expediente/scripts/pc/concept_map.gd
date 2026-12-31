class_name ConceptMap
extends Control
## Mapa dos conceitos em linha de metrô (desenhado em _draw). Cores pelo estado; quem está
## "bom para revisar" brilha em dourado (nunca vermelho). Clicar abre a página do Manual.

var day: Day
var big: bool = false
var _hot: String = ""
var _pos: Dictionary = {}  # id -> Vector2
var _t: float = 0.0


static func make(d: Day, is_big: bool = false) -> Control:
	var m: ConceptMap = ConceptMap.new()
	m.day = d
	m.big = is_big
	m.custom_minimum_size = Vector2(260, 420 if not is_big else 560)
	m.size_flags_vertical = Control.SIZE_EXPAND_FILL
	m.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	m.mouse_filter = Control.MOUSE_FILTER_STOP
	if is_big:
		return m
	var v: VBoxContainer = UI.vbox(6)
	v.name = "Mapa"
	v.add_child(m)
	v.add_child(UI.ghost("Abrir grande", func() -> void: ManualApp.popup(d, "Mapa dos conceitos", ConceptMap.make(d, true)), 14))
	return v


func _process(delta: float) -> void:
	_t += delta
	if is_visible_in_tree():
		queue_redraw()


func _layout() -> void:
	_pos.clear()
	var rows: int = Concepts.STEPS.size()
	var top: float = 14.0
	var rh: float = (size.y - top - (34.0 if big else 10.0)) / rows
	var left: float = 26.0 if not big else 170.0
	for st in rows:
		var ids: Array = []
		for id in Concepts.TRACK:
			if Concepts.step_of(id) == st + 1:
				ids.append(id)
		var w: float = size.x - left - 18.0
		for i in ids.size():
			var slot: int = i if st % 2 == 0 else ids.size() - 1 - i  # linha em serpentina
			var x: float = left + (w * (float(slot) + 0.5) / max(1, ids.size()))
			_pos[ids[i]] = Vector2(x, top + rh * (st + 0.5))


func _draw() -> void:
	_layout()
	var font: Font = G.font_title if big else G.font_ui
	var fs: int = 15 if big else 11
	var rows: int = Concepts.STEPS.size()
	var reached: int = 0
	for id in Concepts.TRACK:
		if Mastery.seen(id):
			reached = maxi(reached, Concepts.step_of(id))
	# trilhos (um por degrau), ligados em zigue-zague
	var prev_end: Vector2 = Vector2.ZERO
	for st in rows:
		var ids: Array = []
		for id in Concepts.TRACK:
			if Concepts.step_of(id) == st + 1:
				ids.append(id)
		var p0: Vector2 = _pos[ids[0]]
		var p1: Vector2 = _pos[ids[ids.size() - 1]]
		var a: Vector2 = p0 if p0.x <= p1.x else p1
		var b: Vector2 = p1 if p0.x <= p1.x else p0
		var lit: bool = st + 1 <= reached
		var col: Color = Color("475569") if not lit else Color("60a5fa")
		var lw: float = 6.0 if big else 4.0
		draw_line(Vector2(a.x - 14, a.y), Vector2(b.x + 14, b.y), Color(0, 0, 0, 0.4), lw + 4)
		draw_line(Vector2(a.x - 14, a.y), Vector2(b.x + 14, b.y), col, lw)
		var start: Vector2 = Vector2(p0.x - 14 if p0.x <= p1.x else p0.x + 14, p0.y)
		if st > 0:
			var mid_x: float = maxf(prev_end.x, start.x) + 10.0 if st % 2 == 1 else minf(prev_end.x, start.x) - 10.0
			draw_polyline(PackedVector2Array([prev_end, Vector2(mid_x, prev_end.y), Vector2(mid_x, start.y), start]), Color(col, 0.7), 3.0 if big else 2.0)
		prev_end = Vector2(p1.x + 14 if p0.x <= p1.x else p1.x - 14, p1.y)
		if big:
			draw_string(G.font_bold, Vector2(12, a.y + 5), "%d %s" % [st + 1, Concepts.STEPS[st]], HORIZONTAL_ALIGNMENT_LEFT, 150, 15, Color("cbd5e1"))
		else:
			draw_string(G.font_bold, Vector2(4, a.y + 4), str(st + 1), HORIZONTAL_ALIGNMENT_LEFT, 20, 11, UI.MUTED)
	# estações (quadradas, pixel)
	for id in _pos:
		var p: Vector2 = _pos[id]
		var st2: String = Mastery.state(id)
		var c: Color = Mastery.COLORS[st2]
		var r: float = 8.0 if big else 6.0
		if st2 == Mastery.REVISAR:
			var glow: float = 0.5 + 0.5 * sin(_t * 4.0)
			draw_rect(Rect2(p - Vector2(r + 5, r + 5), Vector2(2 * r + 10, 2 * r + 10)), Color(c, 0.25 * glow))
		draw_rect(Rect2(p - Vector2(r + 2, r + 2), Vector2(2 * r + 4, 2 * r + 4)), Color("0b1220"))
		if st2 == Mastery.NOVO:
			draw_rect(Rect2(p - Vector2(r, r), Vector2(2 * r, 2 * r)), Color(c, 0.9), false, 2.0)
		else:
			draw_rect(Rect2(p - Vector2(r, r), Vector2(2 * r, 2 * r)), c)
			draw_rect(Rect2(p - Vector2(r, r), Vector2(2 * r, 3)), Color(1, 1, 1, 0.35))
		if id == _hot:
			draw_rect(Rect2(p - Vector2(r + 3, r + 3), Vector2(2 * r + 6, 2 * r + 6)), Color.WHITE, false, 2.0)
		if big or id == _hot:
			var nm: String = Concepts.cname(id) if Mastery.seen(id) else "?"
			var tw: float = font.get_string_size(nm, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x
			draw_string(font, Vector2(p.x - tw / 2.0, p.y + r + fs + 3), nm, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, Color("e2e8f0") if Mastery.seen(id) else UI.MUTED)
	# legenda
	if big:
		var x: float = 12.0
		var y: float = size.y - 6.0
		for k in ["novo", "comecando", "fixando", "firme", "revisar"]:
			draw_rect(Rect2(Vector2(x, y - 11), Vector2(10, 10)), Mastery.COLORS[k])
			draw_string(G.font_ui, Vector2(x + 14, y), Mastery.SHORT[k], HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color("cbd5e1"))
			x += 130.0


func _gui_input(ev: InputEvent) -> void:
	if ev is InputEventMouseMotion:
		var best: String = ""
		for id in _pos:
			if (_pos[id] as Vector2).distance_to(ev.position) < 14.0:
				best = id
		if best != _hot:
			_hot = best
			tooltip_text = ("%s · %s · memória %d%%" % [Concepts.cname(best), Mastery.state_name(best), int(round(Mastery.strength(best) * 100))]) if best != "" and Mastery.seen(best) else ""
	elif ev is InputEventMouseButton and ev.pressed and ev.button_index == MOUSE_BUTTON_LEFT and _hot != "" and Mastery.seen(_hot):
		var man: ManualApp = ManualApp.make(day)
		ManualApp.popup(day, "Manual de SQL", man)
		man.show_page(_hot)
