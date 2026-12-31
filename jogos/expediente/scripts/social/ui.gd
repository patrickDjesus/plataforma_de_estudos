class_name SocialUI
extends RefCounted
## Visual da conversa: retrato em pixel com expressão, corações de pixel que enchem (com brilho
## e som quando sobe de nível) e opções com a tecla desenhada. Usado pela janela de conversa do Day
## (engates "# [leva F]") e pela SocialModal.

static var _heads: Dictionary = {}  # chave da folha -> Rect2 da cabeça no quadro "idle" 0
static var last_aff: Dictionary = {}  # pid -> afinidade da última vez que os corações apareceram
static var next_expr: Dictionary = {}  # pid -> expressão pedida para a próxima fala

const PAPER: Color = Color("161b29")
const INK: Color = Color("0b0e16")
const HEART: Color = Color("f43f5e")
const HEART_HI: Color = Color("fda4af")
const HEART_EMPTY: Color = Color("3a3f52")
const GOLD: Color = Color("fbbf24")

const HEART_PX: Array = [
	".##.##.",
	"#######",
	"#######",
	".#####.",
	"..###..",
	"...#...",
]

## ícones de expressão (9x9)
const ICONS: Dictionary = {
	"feliz": [
		".##...##.",
		"####.####",
		"#########",
		"#########",
		".#######.",
		"..#####..",
		"...###...",
		"....#....",
		".........",
	],
	"surpreso": [
		"...###...",
		"...###...",
		"...###...",
		"...###...",
		"...###...",
		"....#....",
		".........",
		"...###...",
		"...###...",
	],
	"duvida": [
		"..#####..",
		".##...##.",
		".....##..",
		"....##...",
		"...##....",
		"...##....",
		".........",
		"...##....",
		"...##....",
	],
	"bravo": [
		"#.#...#.#",
		".##...##.",
		"###...###",
		".........",
		".........",
		"###...###",
		".##...##.",
		"#.#...#.#",
		".........",
	],
	"triste": [
		"....#....",
		"...###...",
		"..#####..",
		".#######.",
		".#######.",
		".#######.",
		"..#####..",
		"...###...",
		".........",
	],
	"ideia": [
		"...###...",
		"..#####..",
		".#######.",
		".#######.",
		"..#####..",
		"...###...",
		"...###...",
		"...###...",
		"....#....",
	],
}
const ICON_COL: Dictionary = {"feliz": Color("f43f5e"), "surpreso": Color("fbbf24"), "duvida": Color("60a5fa"),
	"bravo": Color("ef4444"), "triste": Color("7dd3fc"), "ideia": Color("fde047")}


# ---------------------------------------------------------------- retrato

class Portrait extends Control:
	var pid: String = ""
	var expr: String = ""
	var talk_left: float = 0.0
	var t: float = 0.0
	var tex: Texture2D
	var meta: Dictionary = {}
	var col: Color = Color.GRAY
	var bob: float = 0.0
	var shake_t: float = 0.0
	var head: Rect2 = Rect2()

	func setup(p: String, e: String, talk_secs: float) -> void:
		pid = p
		expr = e
		talk_left = talk_secs
		var sh: Dictionary = BodyGen.for_person("player" if p == "me" else p)
		tex = sh["tex"]
		meta = sh["meta"]
		col = Color(G.person(p).get("color", Color.GRAY)) if p != "me" else Color("60a5fa")
		if e == "bravo":
			shake_t = 0.5
		head = SocialUI.head_rect(p, tex, meta)
		mouse_filter = Control.MOUSE_FILTER_IGNORE

	func _process(delta: float) -> void:
		t += delta
		talk_left = max(0.0, talk_left - delta)
		shake_t = max(0.0, shake_t - delta)
		queue_redraw()

	func _draw() -> void:
		var s: Vector2 = size
		var px: float = 4.0
		# moldura em degraus (canto cortado de pixel)
		draw_rect(Rect2(px, 0, s.x - px * 2, s.y), INK)
		draw_rect(Rect2(0, px, s.x, s.y - px * 2), INK)
		var inner: Rect2 = Rect2(px, px, s.x - px * 2, s.y - px * 2)
		draw_rect(inner, col.darkened(0.15))
		var bg: Rect2 = inner.grow(-px)
		# fundo em faixas (luz de cima)
		var bands: int = 5
		for i in bands:
			var c: Color = col.darkened(0.55 + 0.07 * i)
			draw_rect(Rect2(bg.position.x, bg.position.y + bg.size.y * i / bands, bg.size.x, bg.size.y / bands + 1), c)
		draw_rect(Rect2(bg.position.x, bg.position.y, bg.size.x, px), col.lightened(0.1).darkened(0.3))
		# cabeça do boneco (quadros de "talk" enquanto fala)
		if tex != null and not meta.is_empty():
			var anim: String = "talk" if talk_left > 0.0 else "idle"
			var a: Dictionary = meta["anims"].get(anim, meta["anims"]["idle"])
			var fr: int = int(t * (9.0 if anim == "talk" else 3.0)) % int(a["n"])
			var src: Rect2 = Rect2(fr * float(meta["cw"]) + head.position.x, float(a["row"]) * float(meta["ch"]) + head.position.y, head.size.x, head.size.y)
			var off: Vector2 = Vector2.ZERO
			if expr == "feliz":
				off.y = -abs(sin(t * 7.0)) * 3.0 if t < 1.2 else 0.0
			if shake_t > 0.0:
				off.x = sin(t * 60.0) * 3.0
			if expr == "triste":
				off.y = 3.0
			var dst: Rect2 = Rect2(bg.position + off + Vector2(0, bg.size.y * 0.08), bg.size)
			draw_texture_rect_region(tex, dst, src)
		# brilho de vidro no canto
		draw_rect(Rect2(bg.position.x + px, bg.position.y + px, px * 2, px), Color(1, 1, 1, 0.25))
		# ícone de expressão no canto de cima
		if expr != "" and SocialUI.ICONS.has(expr):
			var k: float = 3.0
			var base: Vector2 = Vector2(s.x - 9.0 * k - 2.0, -2.0 + sin(t * 4.0) * 2.0)
			SocialUI.draw_px(self, SocialUI.ICONS[expr], base, k, SocialUI.ICON_COL[expr], true)


## Quadrado da cabeça e ombros no quadro (relativo ao canto do quadro), achado pelos pixels do "idle".
static func head_rect(key: String, tex: Texture2D, meta: Dictionary) -> Rect2:
	var ck: String = G.company + ":" + key
	if _heads.has(ck):
		return _heads[ck]
	var a: Dictionary = meta["anims"]["idle"]
	var w: int = int(a["w"])
	var h: int = int(a["h"])
	var fallback: Rect2 = Rect2(w * 0.18, 2.0, w * 0.64, w * 0.64)
	var img: Image = tex.get_image()
	if img == null:
		return fallback
	var oy: int = int(a["row"]) * int(meta["ch"])
	var top: int = -1
	var x0: int = w
	var x1: int = -1
	for y in range(0, h):
		for x in range(0, w):
			if img.get_pixel(x, oy + y).a > 0.5:
				if top < 0:
					top = y
				if y - top < 14:
					x0 = min(x0, x)
					x1 = max(x1, x)
		if top >= 0 and y - top >= 14:
			break
	if top < 0:
		return fallback
	var side: float = max(22.0, float(x1 - x0 + 1) + 8.0)
	var cx: float = (x0 + x1 + 1) / 2.0
	var r: Rect2 = Rect2(cx - side / 2.0, max(0.0, top - 3.0), side, side)
	_heads[ck] = r
	return r


static func draw_px(ci: CanvasItem, pat: Array, at: Vector2, k: float, c: Color, outline: bool = false) -> void:
	if outline:
		for y in pat.size():
			var row: String = pat[y]
			for x in row.length():
				if row[x] == "#":
					ci.draw_rect(Rect2(at.x + (x - 1) * k, at.y + (y - 1) * k, k * 3, k * 3), INK)
	for y in pat.size():
		var row2: String = pat[y]
		for x in row2.length():
			if row2[x] == "#":
				var cc: Color = c.lightened(0.35) if y <= 1 else c
				ci.draw_rect(Rect2(at.x + x * k, at.y + y * k, k, k), cc)


static func portrait(pid: String, size: int = 96, expr: String = "", talk_secs: float = 1.5) -> Control:
	var p: Portrait = Portrait.new()
	p.custom_minimum_size = Vector2(size, size)
	p.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	p.setup(pid, expr, talk_secs)
	return p


# ---------------------------------------------------------------- corações

class Hearts extends Control:
	var pid: String = ""
	var shown: float = 0.0
	var target: float = 0.0
	var t: float = 0.0
	var glow: float = 0.0
	var sparks: Array = []
	var lvl_up: bool = false
	var down: bool = false

	func setup(p: String, from: float, to: float) -> void:
		pid = p
		shown = from
		target = to
		lvl_up = Talk.level(to) > Talk.level(from)
		down = to < from - 0.01
		custom_minimum_size = Vector2(5 * 24 + 8, 24)
		mouse_filter = Control.MOUSE_FILTER_IGNORE
		if lvl_up:
			glow = 1.6
			for i in 14:
				sparks.append({"p": Vector2(randf_range(0, 5 * 24), randf_range(4, 18)), "v": Vector2(randf_range(-60, 60), randf_range(-90, -30)), "l": randf_range(0.6, 1.2)})

	func _process(delta: float) -> void:
		t += delta
		var sp: float = 30.0 * delta
		if abs(target - shown) <= sp:
			shown = target
		else:
			shown += sign(target - shown) * sp
		glow = max(0.0, glow - delta)
		for s in sparks:
			s["p"] += s["v"] * delta
			s["v"].y += 140.0 * delta
			s["l"] -= delta
		sparks = sparks.filter(func(s: Dictionary) -> bool: return float(s["l"]) > 0.0)
		queue_redraw()

	func _draw() -> void:
		var k: float = 3.0
		if glow > 0.0:
			var a: float = clamp(glow, 0.0, 1.0) * (0.5 + 0.5 * sin(t * 18.0))
			draw_rect(Rect2(-6, -6, 5 * 24 + 12, 24 + 12), Color(1.0, 0.85, 0.3, 0.35 * a))
		for i in 5:
			var fill: float = clamp((shown - i * 20.0) / 20.0, 0.0, 1.0)
			var at: Vector2 = Vector2(4 + i * 24, 3)
			if down and t < 0.5:
				at.x += sin(t * 70.0 + i) * 2.0
			_heart(at, k, fill)
		for s in sparks:
			var c: Color = SocialUI.GOLD if int(s["p"].x) % 2 == 0 else Color.WHITE
			c.a = clamp(float(s["l"]), 0.0, 1.0)
			draw_rect(Rect2(s["p"], Vector2(3, 3)), c)

	func _heart(at: Vector2, k: float, fill: float) -> void:
		var pat: Array = SocialUI.HEART_PX
		for y in pat.size():
			var row: String = pat[y]
			for x in row.length():
				if row[x] == "#":
					draw_rect(Rect2(at.x + (x - 1) * k, at.y + (y - 1) * k, k * 3, k * 3), SocialUI.INK)
		var cut: float = fill * 7.0
		for y in pat.size():
			var row2: String = pat[y]
			for x in row2.length():
				if row2[x] != "#":
					continue
				var c: Color = SocialUI.HEART if x < cut else SocialUI.HEART_EMPTY
				if x < cut and (y == 1 and x in [1, 2]):
					c = SocialUI.HEART_HI
				draw_rect(Rect2(at.x + x * k, at.y + y * k, k, k), c)


## Corações da pessoa. Anima do valor visto da última vez até o atual; subida de nível brilha e toca som.
static func hearts(pid: String) -> Control:
	var now: float = G.aff(pid)
	var from: float = float(last_aff.get(G.company + ":" + pid, now))
	last_aff[G.company + ":" + pid] = now
	var h: Hearts = Hearts.new()
	h.setup(pid, from, now)
	if h.lvl_up:
		Sfx.play("promo", 1.15)
	return h


static func level_chip(pid: String, up: bool) -> Control:
	var lv: int = Talk.level(G.aff(pid))
	var c: Color = [Color("94a3b8"), Color("60a5fa"), Color("34d399"), Color("f472b6"), GOLD][lv]
	var p: PanelContainer = UI.chip(Talk.LEVELS[lv].to_upper(), c, 13)
	if up:
		p.pivot_offset = Vector2(40, 10)
		p.scale = Vector2(1.6, 1.6)
		p.create_tween().tween_property(p, "scale", Vector2.ONE, 0.5).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	return p


# ---------------------------------------------------------------- caixas e botões

static func box_style(accent: Color) -> StyleBoxFlat:
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.bg_color = PAPER
	s.border_color = accent.darkened(0.2)
	s.set_border_width_all(4)
	s.border_width_bottom = 7
	s.set_corner_radius_all(0)
	s.shadow_color = Color(0, 0, 0, 0.55)
	s.shadow_size = 0
	s.shadow_offset = Vector2(8, 8)
	s.content_margin_left = 22
	s.content_margin_right = 22
	s.content_margin_top = 18
	s.content_margin_bottom = 18
	return s


static func _btn_style(bg: Color, border: Color) -> StyleBoxFlat:
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.bg_color = bg
	s.border_color = border
	s.set_border_width_all(2)
	s.border_width_bottom = 4
	s.set_corner_radius_all(0)
	s.content_margin_left = 50
	s.content_margin_right = 14
	s.content_margin_top = 7
	s.content_margin_bottom = 7
	return s


## Botão de opção com a tecla desenhada à esquerda.
static func option(n: int, text: String, cb: Callable, off: bool = false, accent: Color = Color("60a5fa")) -> Button:
	var b: Button = Button.new()
	b.text = text
	b.alignment = HORIZONTAL_ALIGNMENT_LEFT
	b.focus_mode = Control.FOCUS_NONE
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	b.add_theme_font_override("font", G.font_ui)
	b.add_theme_font_size_override("font_size", 17)
	b.add_theme_color_override("font_color", Color("e2e8f0"))
	b.add_theme_color_override("font_hover_color", Color.WHITE)
	b.add_theme_color_override("font_disabled_color", Color(1, 1, 1, 0.32))
	b.add_theme_stylebox_override("normal", _btn_style(Color(1, 1, 1, 0.045), Color(1, 1, 1, 0.1)))
	b.add_theme_stylebox_override("hover", _btn_style(Color(accent, 0.22), accent))
	b.add_theme_stylebox_override("pressed", _btn_style(Color(accent, 0.35), accent.lightened(0.2)))
	b.add_theme_stylebox_override("disabled", _btn_style(Color(1, 1, 1, 0.02), Color(1, 1, 1, 0.05)))
	b.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
	var key: Label = Label.new()
	key.text = str(n) if n > 0 else "Esc"
	key.add_theme_font_override("font", G.font_title)
	key.add_theme_font_size_override("font_size", 16 if n > 0 else 11)
	key.add_theme_color_override("font_color", INK)
	key.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	key.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	var ks: StyleBoxFlat = StyleBoxFlat.new()
	ks.bg_color = Color("e2e8f0") if not off else Color("64748b")
	ks.border_color = Color("94a3b8")
	ks.border_width_bottom = 3
	ks.set_corner_radius_all(0)
	key.add_theme_stylebox_override("normal", ks)
	key.position = Vector2(10, 6)
	key.size = Vector2(28, 26)
	key.mouse_filter = Control.MOUSE_FILTER_IGNORE
	b.add_child(key)
	b.disabled = off
	if cb.is_valid():
		b.pressed.connect(func() -> void:
			Sfx.play("click")
			cb.call())
	return b


# ---------------------------------------------------------------- engates no Day

## Janela de conversa do Day com cara nova (chamado uma vez no _build_ui).
static func style_dialog(day: Day) -> void:
	if day.dialog == null:
		return
	day.dialog.add_theme_stylebox_override("panel", box_style(Color(G.comp()["color"])))
	var ns: StyleBoxFlat = StyleBoxFlat.new()
	ns.bg_color = Color(0, 0, 0, 0)
	day.dialog_name.add_theme_stylebox_override("normal", ns)
	day.dialog_name.add_theme_font_override("font", G.font_title)
	day.dialog_name.add_theme_font_size_override("font_size", 22)
	day.dialog_name.add_theme_color_override("font_color", Color.WHITE)
	day.dialog_text.add_theme_font_size_override("font_size", 21)
	day.dialog_text.add_theme_constant_override("line_spacing", 4)


## Retrato, nome, corações e opções desenhadas (chamado depois de montar a fala).
static func decorate(day: Day, pid: String, visit: bool = false) -> void:
	if day.dialog_av == null:
		return
	var pd: Dictionary = G.person(pid)
	var before: float = float(last_aff.get(G.company + ":" + pid, G.aff(pid)))
	var now: float = G.aff(pid)
	var expr: String = str(next_expr.get(pid, ""))
	next_expr.erase(pid)
	if expr == "":
		if now > before + 0.4:
			expr = "feliz"
		elif now < before - 0.4:
			expr = "bravo" if now < before - 3.0 else "triste"
	for c in day.dialog_av.get_children():
		c.queue_free()
	day.dialog_av.add_child(portrait(pid, 108, expr, clamp(float(day._typing_full.length()) / 55.0, 0.6, 4.0)))
	# linha do nome: nome · cargo   ♥♥♥  NÍVEL  · jeito
	var lv: int = Talk.level(now)
	var known: Array = day._know(pid) if not visit else []
	var extra: String = (" · %d anos" % int(pd["age"])) if known.has("idade") else ""
	day.dialog_name.text = "%s%s" % [pd["name"], extra]
	var row: HBoxContainer = day.dialog_name.get_parent() as HBoxContainer
	if row == null or row.name != "SocNameRow":
		var dv: Node = day.dialog_name.get_parent()
		var idx: int = day.dialog_name.get_index()
		row = HBoxContainer.new()
		row.name = "SocNameRow"
		row.add_theme_constant_override("separation", 14)
		dv.add_child(row)
		dv.move_child(row, idx)
		dv.remove_child(day.dialog_name)
		row.add_child(day.dialog_name)
	for c in row.get_children():
		if c != day.dialog_name:
			c.queue_free()
	var role: Label = UI.label(str(pd.get("role", "")), 15, UI.MUTED, G.font_bold)
	row.add_child(role)
	row.add_child(UI.spacer())
	var up: bool = Talk.level(now) > Talk.level(before)
	row.add_child(hearts(pid))
	row.add_child(level_chip(pid, up))
	if lv >= 1 and not visit:
		row.add_child(UI.label(str(Talk.TRAITS.get(str(pd.get("trait", "")), "")), 14, Color("c4b5fd"), G.font_bold))
	if up:
		Juice.flash(Color(1.0, 0.85, 0.4, 0.25), 0.2)
	style_opts(day)


## Troca os botões "N   texto" da conversa por opções com tecla desenhada.
static func style_opts(day: Day) -> void:
	var accent: Color = Color(G.comp()["color"]).lightened(0.15)
	var list: Array = day.dialog_opts.get_children()
	for c in list:
		if not (c is Button) or c.has_meta("soc"):
			continue
		var b: Button = c
		var txt: String = b.text.strip_edges()
		var n: int = 0
		var sp: int = txt.find(" ")
		if sp > 0 and txt.substr(0, sp).is_valid_int():
			n = int(txt.substr(0, sp))
			txt = txt.substr(sp).strip_edges()
		var nb: Button = option(n, txt, Callable(), b.disabled, accent)
		nb.set_meta("soc", true)
		# reaproveita o que o botão antigo fazia
		for con in b.pressed.get_connections():
			nb.pressed.connect(con["callable"])
		var idx: int = b.get_index()
		day.dialog_opts.add_child(nb)
		day.dialog_opts.move_child(nb, idx)
		day.dialog_opts.remove_child(b)
		b.queue_free()
