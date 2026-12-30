extends RefCounted

static var _bold: FontVariation = null

static func bold() -> Font:
	if _bold == null:
		_bold = FontVariation.new()
		_bold.base_font = ThemeDB.fallback_font
		_bold.variation_embolden = 0.75
	return _bold

static func rrect(r: Rect2, rad: float, seg: int = 6) -> PackedVector2Array:
	var pts: PackedVector2Array = PackedVector2Array()
	var rr: float = maxf(1.0, minf(rad, minf(r.size.x, r.size.y) * 0.5 - 0.5))
	var cs: Array = [Vector2(r.end.x - rr, r.position.y + rr), Vector2(r.end.x - rr, r.end.y - rr), Vector2(r.position.x + rr, r.end.y - rr), Vector2(r.position.x + rr, r.position.y + rr)]
	for k in range(4):
		var c: Vector2 = cs[k]
		var a0: float = -PI * 0.5 + float(k) * PI * 0.5
		for i in range(seg + 1):
			var a: float = a0 + (PI * 0.5) * float(i) / float(seg)
			pts.append(c + Vector2(cos(a), sin(a)) * rr)
	return pts

static func grad_poly(ci: CanvasItem, r: Rect2, rad: float, c1: Color, c2: Color) -> void:
	if r.size.x < 4.0 or r.size.y < 4.0:
		return
	var pts: PackedVector2Array = rrect(r, rad)
	var cols: PackedColorArray = PackedColorArray()
	for p in pts:
		var t: float = clampf(((p.x - r.position.x) / r.size.x) * 0.35 + ((p.y - r.position.y) / r.size.y) * 0.65, 0.0, 1.0)
		cols.append(c1.lerp(c2, t))
	ci.draw_polygon(pts, cols)

static func flat(c: Color, rad: int = 16, border: Color = Color(0, 0, 0, 0), bw: int = 0, shadow: int = 0) -> StyleBoxFlat:
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.bg_color = c
	s.set_corner_radius_all(rad)
	if bw > 0:
		s.border_color = border
		s.set_border_width_all(bw)
	if shadow > 0:
		s.shadow_color = Color(0, 0, 0, 0.35)
		s.shadow_size = shadow
		s.shadow_offset = Vector2(0, float(shadow) * 0.4)
	s.anti_aliasing = true
	return s

static func pad(s: StyleBox, l: float, t: float, r: float, b: float) -> StyleBox:
	s.content_margin_left = l
	s.content_margin_top = t
	s.content_margin_right = r
	s.content_margin_bottom = b
	return s

static func label(text: String, size: int, col: Color, is_bold: bool = false) -> Label:
	var l: Label = Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", col)
	if is_bold:
		l.add_theme_font_override("font", bold())
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l

static func wrap(l: Label, w: float) -> Label:
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.custom_minimum_size = Vector2(w, 0)
	return l

static func icon(ci: CanvasItem, n: String, c: Vector2, s: float, col: Color, w: float, val: float = 1.0) -> void:
	var h: float = s * 0.5
	match n:
		"pc":
			ci.draw_rect(Rect2(c + Vector2(-h * 0.9, -h * 0.75), Vector2(h * 1.8, h * 1.15)), col, false, w)
			ci.draw_line(c + Vector2(0, h * 0.42), c + Vector2(0, h * 0.75), col, w)
			ci.draw_line(c + Vector2(-h * 0.45, h * 0.8), c + Vector2(h * 0.45, h * 0.8), col, w, true)
		"phone":
			ci.draw_rect(Rect2(c + Vector2(-h * 0.5, -h * 0.9), Vector2(h, h * 1.8)), col, false, w)
			ci.draw_line(c + Vector2(-h * 0.15, h * 0.6), c + Vector2(h * 0.15, h * 0.6), col, w)
		"person":
			ci.draw_arc(c + Vector2(0, -h * 0.35), h * 0.36, 0.0, TAU, 24, col, w, true)
			ci.draw_arc(c + Vector2(0, h * 0.95), h * 0.78, PI * 1.12, PI * 1.88, 20, col, w, true)
		"pause":
			ci.draw_rect(Rect2(c + Vector2(-h * 0.55, -h * 0.65), Vector2(h * 0.38, h * 1.3)), col)
			ci.draw_rect(Rect2(c + Vector2(h * 0.17, -h * 0.65), Vector2(h * 0.38, h * 1.3)), col)
		"play":
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-h * 0.45, -h * 0.65), c + Vector2(h * 0.65, 0), c + Vector2(-h * 0.45, h * 0.65)]), col)
		"check":
			ci.draw_polyline(PackedVector2Array([c + Vector2(-h * 0.6, 0), c + Vector2(-h * 0.15, h * 0.45), c + Vector2(h * 0.65, -h * 0.5)]), col, w * 1.3, true)
		"clock":
			ci.draw_arc(c, h * 0.8, 0.0, TAU, 28, col, w, true)
			ci.draw_line(c, c + Vector2(0, -h * 0.5), col, w, true)
			ci.draw_line(c, c + Vector2(h * 0.38, 0), col, w, true)
		"coin":
			ci.draw_circle(c, h * 0.82, col)
			ci.draw_arc(c, h * 0.55, 0.0, TAU, 24, Color(0, 0, 0, 0.25), w * 0.8, true)
		"face":
			ci.draw_arc(c, h * 0.8, 0.0, TAU, 28, col, w, true)
			ci.draw_circle(c + Vector2(-h * 0.28, -h * 0.18), h * 0.1, col)
			ci.draw_circle(c + Vector2(h * 0.28, -h * 0.18), h * 0.1, col)
			if val >= 0.5:
				ci.draw_arc(c + Vector2(0, h * 0.05), h * 0.38, PI * 0.2, PI * 0.8, 12, col, w, true)
			else:
				ci.draw_arc(c + Vector2(0, h * 0.6), h * 0.38, PI * 1.2, PI * 1.8, 12, col, w, true)
		"send":
			var a: Vector2 = c + Vector2(-h * 0.8, -h * 0.05)
			var b: Vector2 = c + Vector2(h * 0.8, -h * 0.7)
			var d: Vector2 = c + Vector2(h * 0.25, h * 0.75)
			var e: Vector2 = c + Vector2(-h * 0.08, h * 0.12)
			ci.draw_polyline(PackedVector2Array([a, b, d, e, a]), col, w, true)
			ci.draw_line(e, b, col, w, true)
		"back":
			ci.draw_polyline(PackedVector2Array([c + Vector2(h * 0.3, -h * 0.6), c + Vector2(-h * 0.3, 0), c + Vector2(h * 0.3, h * 0.6)]), col, w * 1.2, true)
		"table":
			ci.draw_rect(Rect2(c + Vector2(-h * 0.8, -h * 0.65), Vector2(h * 1.6, h * 1.3)), col, false, w)
			ci.draw_line(c + Vector2(-h * 0.8, -h * 0.2), c + Vector2(h * 0.8, -h * 0.2), col, w)
			ci.draw_line(c + Vector2(-h * 0.15, -h * 0.65), c + Vector2(-h * 0.15, h * 0.65), col, w)
		"x":
			ci.draw_line(c + Vector2(-h * 0.55, -h * 0.55), c + Vector2(h * 0.55, h * 0.55), col, w, true)
			ci.draw_line(c + Vector2(h * 0.55, -h * 0.55), c + Vector2(-h * 0.55, h * 0.55), col, w, true)
		"chat":
			ci.draw_rect(Rect2(c + Vector2(-h * 0.8, -h * 0.65), Vector2(h * 1.6, h * 1.05)), col, false, w)
			ci.draw_polyline(PackedVector2Array([c + Vector2(-h * 0.4, h * 0.4), c + Vector2(-h * 0.5, h * 0.8), c + Vector2(0, h * 0.4)]), col, w, true)
		"sun":
			ci.draw_circle(c, h * 0.4, col)
			for i in range(8):
				var an: float = float(i) * TAU / 8.0
				var dv: Vector2 = Vector2(cos(an), sin(an))
				ci.draw_line(c + dv * h * 0.58, c + dv * h * 0.85, col, w, true)
