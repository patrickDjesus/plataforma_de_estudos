class_name PcChart
extends Control
## Gráfico em pixel do resultado: barras, linha ou pizza (1 coluna de texto + 1 de número). [leva B]

const COLORS: Array = [Color("60a5fa"), Color("f59e0b"), Color("34d399"), Color("f472b6"), Color("a78bfa"), Color("f87171"),
	Color("2dd4bf"), Color("facc15"), Color("fb923c"), Color("94a3b8")]
const MAX_ITEMS: int = 24
var mode: String = "barras"
var labels: Array = []
var values: Array = []
var why: String = ""
var title_txt: String = ""
var _pie_tex: ImageTexture
var _grow: float = 1.0


## Lê o resultado e escolhe as colunas. Devolve true se dá para desenhar.
func set_result(r: Dictionary) -> bool:
	labels.clear()
	values.clear()
	_pie_tex = null
	why = ""
	if r.is_empty() or not r.get("ok", false):
		why = "Rode uma consulta para ver o gráfico."
		queue_redraw()
		return false
	var cols: Array = r["cols"]
	var rows: Array = r["rows"]
	if rows.is_empty():
		why = "Sem linhas para desenhar."
		queue_redraw()
		return false
	var num_i: int = -1
	var txt_i: int = -1
	for ci in cols.size():
		var all_num: bool = true
		for ri in min(rows.size(), 30):
			var v: Variant = (rows[ri] as Array)[ci]
			if v != null and not (v is int or v is float):
				all_num = false
				break
		if all_num and num_i < 0 and ci != txt_i:
			num_i = ci
		elif not all_num and txt_i < 0:
			txt_i = ci
	if num_i < 0:
		why = "Para o gráfico: uma coluna de número (ex.: COUNT, SUM)."
		queue_redraw()
		return false
	if txt_i < 0:
		# duas colunas de número: a primeira vira o rótulo
		if cols.size() >= 2:
			txt_i = 0
			num_i = 1
		else:
			for ri in min(rows.size(), MAX_ITEMS):
				labels.append(str(ri + 1))
				values.append(float(_num((rows[ri] as Array)[num_i])))
			title_txt = str(cols[num_i])
			_animate()
			return true
	for ri in min(rows.size(), MAX_ITEMS):
		var row: Array = rows[ri]
		labels.append("NULL" if row[txt_i] == null else str(row[txt_i]))
		values.append(float(_num(row[num_i])))
	title_txt = "%s por %s" % [cols[num_i], cols[txt_i]]
	if rows.size() > MAX_ITEMS:
		title_txt += "  (primeiras %d de %d)" % [MAX_ITEMS, rows.size()]
	# datas (AAAA-MM) pedem linha
	if labels.size() > 2 and RegEx.create_from_string("^\\d{4}-\\d{2}").search(str(labels[0])) != null and mode == "barras":
		mode = "linha"
	_animate()
	return true


func _num(v: Variant) -> float:
	if v == null:
		return 0.0
	return float(v)


func _animate() -> void:
	_grow = 0.0
	var tw: Tween = create_tween()
	tw.tween_property(self, "_grow", 1.0, 0.45).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	tw.parallel().tween_method(func(_x: float) -> void: queue_redraw(), 0.0, 1.0, 0.45)
	queue_redraw()


func set_mode(m: String) -> void:
	mode = m
	_animate()


func _draw() -> void:
	var w: float = size.x
	var h: float = size.y
	draw_rect(Rect2(0, 0, w, h), UI.OS_BG2)
	var f: Font = UI.pixelify()
	if labels.is_empty():
		draw_string(f, Vector2(16, h / 2), why, HORIZONTAL_ALIGNMENT_LEFT, w - 32, 18, UI.OS_MUTED)
		return
	draw_string(Px.bold(), Vector2(12, 22), title_txt.to_upper(), HORIZONTAL_ALIGNMENT_LEFT, w - 24, 16, Color("aab6d3"))
	match mode:
		"pizza":
			_draw_pie(Rect2(12, 34, w - 24, h - 44))
		"linha":
			_draw_line(Rect2(56, 40, w - 72, h - 84))
		_:
			_draw_bars(Rect2(56, 40, w - 72, h - 84))


func _range() -> Vector2:
	var mx: float = 0.0
	var mn: float = 0.0
	for v in values:
		mx = max(mx, float(v))
		mn = min(mn, float(v))
	if mx == mn:
		mx = mn + 1.0
	return Vector2(mn, mx)


func _axis(r: Rect2, rg: Vector2) -> void:
	var f: Font = UI.pixelify()
	for i in 5:
		var y: float = floor(r.position.y + r.size.y * (1.0 - i / 4.0))
		draw_rect(Rect2(r.position.x, y, r.size.x, 2), Color(1, 1, 1, 0.06))
		var v: float = lerp(rg.x, rg.y, i / 4.0)
		draw_string(f, Vector2(4, y + 5), _short(v), HORIZONTAL_ALIGNMENT_LEFT, 50, 16, UI.OS_MUTED)
	draw_rect(Rect2(r.position.x, r.position.y, 2, r.size.y), Color(1, 1, 1, 0.25))
	draw_rect(Rect2(r.position.x, r.position.y + r.size.y, r.size.x, 2), Color(1, 1, 1, 0.25))


func _short(v: float) -> String:
	if abs(v) >= 1000000:
		return "%.1fM" % (v / 1000000.0)
	if abs(v) >= 1000:
		return "%.1fk" % (v / 1000.0)
	if abs(v - round(v)) < 0.001:
		return str(int(v))
	return "%.1f" % v


func _draw_bars(r: Rect2) -> void:
	var rg: Vector2 = _range()
	_axis(r, rg)
	var n: int = labels.size()
	var slot: float = r.size.x / n
	var bw: float = max(4.0, floor(slot * 0.7 / 2.0) * 2.0)
	var f: Font = UI.pixelify()
	var zero_y: float = r.position.y + r.size.y * (1.0 - (0.0 - rg.x) / (rg.y - rg.x))
	for i in n:
		var v: float = float(values[i]) * _grow
		var x: float = floor(r.position.x + slot * i + (slot - bw) / 2.0)
		var y: float = r.position.y + r.size.y * (1.0 - (v - rg.x) / (rg.y - rg.x))
		var top: float = floor(min(y, zero_y) / 2.0) * 2.0
		var hh: float = max(2.0, floor(abs(zero_y - y) / 2.0) * 2.0)
		var c: Color = COLORS[i % COLORS.size()]
		draw_rect(Rect2(x, top, bw, hh), c)
		draw_rect(Rect2(x, top, bw, 2), c.lightened(0.35))
		draw_rect(Rect2(x + bw - 2, top, 2, hh), c.darkened(0.3))
		if slot > 34:
			draw_string(f, Vector2(x - 6, top - 4), _short(float(values[i])), HORIZONTAL_ALIGNMENT_CENTER, bw + 12, 16, Color.WHITE)
		var lb: String = str(labels[i])
		if slot > 26:
			draw_string(f, Vector2(x - (slot - bw) / 2.0, r.position.y + r.size.y + 18), lb, HORIZONTAL_ALIGNMENT_CENTER, slot, 16, UI.OS_MUTED)


func _draw_line(r: Rect2) -> void:
	var rg: Vector2 = _range()
	_axis(r, rg)
	var n: int = labels.size()
	var pts: PackedVector2Array = PackedVector2Array()
	var f: Font = UI.pixelify()
	for i in n:
		var x: float = r.position.x + (r.size.x * (i + 0.5) / n)
		var v: float = lerp(rg.x, float(values[i]), _grow)
		var y: float = r.position.y + r.size.y * (1.0 - (v - rg.x) / (rg.y - rg.x))
		pts.append(Vector2(floor(x / 2.0) * 2.0, floor(y / 2.0) * 2.0))
	for i in range(1, pts.size()):
		draw_line(pts[i - 1], pts[i], COLORS[0], 3.0, false)
	var step: int = max(1, int(ceil(n / max(1.0, r.size.x / 70.0))))
	for i in pts.size():
		draw_rect(Rect2(pts[i] - Vector2(4, 4), Vector2(8, 8)), UI.OS_LINE)
		draw_rect(Rect2(pts[i] - Vector2(2, 2), Vector2(4, 4)), COLORS[1])
		if i % step == 0:
			draw_string(f, Vector2(pts[i].x - 40, r.position.y + r.size.y + 18), str(labels[i]), HORIZONTAL_ALIGNMENT_CENTER, 80, 16, UI.OS_MUTED)


func _draw_pie(r: Rect2) -> void:
	var total: float = 0.0
	for v in values:
		total += max(0.0, float(v))
	if total <= 0.0:
		draw_string(UI.pixelify(), r.position + Vector2(8, 30), "Pizza só com números positivos.", HORIZONTAL_ALIGNMENT_LEFT, -1, 18, UI.OS_MUTED)
		return
	var px: int = 64
	if _pie_tex == null or _grow < 1.0:
		var img: Image = Image.create(px, px, false, Image.FORMAT_RGBA8)
		var c: float = (px - 1) / 2.0
		for y in px:
			for x in px:
				var dx: float = x - c
				var dy: float = y - c
				var d: float = sqrt(dx * dx + dy * dy)
				if d > c:
					continue
				var ang: float = fposmod(atan2(dy, dx) + PI / 2.0, TAU) / TAU
				if ang > _grow:
					continue
				var acc: float = 0.0
				var idx: int = 0
				for i in values.size():
					acc += max(0.0, float(values[i])) / total
					if ang <= acc:
						idx = i
						break
				var col: Color = COLORS[idx % COLORS.size()]
				if d > c - 1.5:
					col = UI.OS_LINE
				img.set_pixel(x, y, col)
		_pie_tex = ImageTexture.create_from_image(img)
	var side: float = floor(min(r.size.y, r.size.x * 0.5) / px) * px
	side = max(side, float(px))
	draw_texture_rect(_pie_tex, Rect2(r.position + Vector2(8, 4), Vector2(side, side)), false)
	var f: Font = UI.pixelify()
	var lx: float = r.position.x + side + 32
	var ly: float = r.position.y + 18
	for i in values.size():
		if ly > r.position.y + r.size.y:
			break
		draw_rect(Rect2(lx, ly - 12, 12, 12), COLORS[i % COLORS.size()])
		var pct: float = 100.0 * max(0.0, float(values[i])) / total
		draw_string(f, Vector2(lx + 20, ly), "%s  %.0f%%" % [labels[i], pct], HORIZONTAL_ALIGNMENT_LEFT, r.size.x - side - 60, 16, UI.OS_TEXT)
		ly += 22
