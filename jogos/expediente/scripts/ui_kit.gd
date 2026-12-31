class_name UI
extends RefCounted
## Peças de interface: tema, botões com degradê/relevo, painéis, rótulos.

const BG: Color = Color(0.055, 0.07, 0.095, 0.94)
const BG2: Color = Color(0.09, 0.11, 0.145, 1.0)
const LINE: Color = Color(1, 1, 1, 0.08)
const TEXT: Color = Color("e8edf5")
const MUTED: Color = Color("8f9bb0")
const GREEN: Color = Color("22c55e")
const RED: Color = Color("ef4444")
const AMBER: Color = Color("f59e0b")
const BLUE: Color = Color("3b82f6")
const MUTED_HC: Color = Color("cfd7e6")  # [leva I] cinza claro do alto contraste
const INK: Color = Color("0b0f17")  # contorno do pixel
const GOLD: Color = Color("fde047")

static var theme: Theme


static func make_theme() -> Theme:
	if theme:
		return theme
	theme = Theme.new()
	theme.default_font = G.font_ui
	theme.default_font_size = fs(18)
	theme.set_color("font_color", "Label", TEXT)
	theme.set_color("default_color", "RichTextLabel", TEXT)
	theme.set_font("bold_font", "RichTextLabel", G.font_bold)
	theme.set_font("mono_font", "RichTextLabel", G.font_mono)
	# botão padrão = vidro
	var sb: StyleBoxFlat = _flat(Color(1, 1, 1, 0.07), 12)
	sb.border_color = Color(1, 1, 1, 0.12)
	sb.set_border_width_all(1)
	_pad(sb, 16, 10)
	var sbh: StyleBoxFlat = sb.duplicate()
	sbh.bg_color = Color(1, 1, 1, 0.13)
	var sbp: StyleBoxFlat = sb.duplicate()
	sbp.bg_color = Color(1, 1, 1, 0.04)
	theme.set_stylebox("normal", "Button", sb)
	theme.set_stylebox("hover", "Button", sbh)
	theme.set_stylebox("pressed", "Button", sbp)
	theme.set_stylebox("focus", "Button", StyleBoxEmpty.new())
	var sbd: StyleBoxFlat = sb.duplicate()
	sbd.bg_color = Color(1, 1, 1, 0.03)
	theme.set_stylebox("disabled", "Button", sbd)
	theme.set_color("font_color", "Button", TEXT)
	theme.set_color("font_hover_color", "Button", Color.WHITE)
	theme.set_color("font_disabled_color", "Button", Color(1, 1, 1, 0.3))
	theme.set_font("font", "Button", G.font_bold)
	theme.set_font_size("font_size", "Button", fs(17))
	# campos
	var le: StyleBoxFlat = _flat(Color(0, 0, 0, 0.35), 10)
	le.border_color = Color(1, 1, 1, 0.12)
	le.set_border_width_all(1)
	_pad(le, 12, 8)
	theme.set_stylebox("normal", "LineEdit", le)
	theme.set_stylebox("focus", "LineEdit", le)
	theme.set_stylebox("normal", "TextEdit", le)
	theme.set_stylebox("focus", "TextEdit", le)
	# barras de rolagem finas
	var grab: StyleBoxFlat = _flat(Color(1, 1, 1, 0.18), 6)
	grab.content_margin_left = 5
	grab.content_margin_right = 5
	var track: StyleBoxFlat = _flat(Color(0, 0, 0, 0), 6)
	track.content_margin_left = 5
	track.content_margin_right = 5
	for t in ["VScrollBar", "HScrollBar"]:
		theme.set_stylebox("grabber", t, grab)
		theme.set_stylebox("grabber_highlight", t, grab)
		theme.set_stylebox("grabber_pressed", t, grab)
		theme.set_stylebox("scroll", t, track)
	# tree (resultados)
	var tr: StyleBoxFlat = _flat(Color(0, 0, 0, 0.0), 0)
	theme.set_stylebox("panel", "Tree", tr)
	theme.set_stylebox("focus", "Tree", StyleBoxEmpty.new())
	theme.set_color("font_color", "Tree", TEXT)
	theme.set_font("font", "Tree", G.font_mono)
	theme.set_font_size("font_size", "Tree", 15)
	theme.set_font("title_button_font", "Tree", G.font_bold)
	theme.set_font_size("title_button_font_size", "Tree", 14)
	var th: StyleBoxFlat = _flat(Color(1, 1, 1, 0.06), 0)
	_pad(th, 8, 6)
	theme.set_stylebox("title_button_normal", "Tree", th)
	theme.set_stylebox("title_button_hover", "Tree", th)
	theme.set_stylebox("title_button_pressed", "Tree", th)
	theme.set_color("title_button_color", "Tree", MUTED)
	theme.set_color("guide_color", "Tree", Color(1, 1, 1, 0.05))
	theme.set_constant("v_separation", "Tree", 6)
	theme.set_constant("h_separation", "Tree", 10)
	theme.set_constant("draw_guides", "Tree", 1)
	theme.set_stylebox("selected", "Tree", _flat(Color(1, 1, 1, 0.06), 4))
	theme.set_stylebox("selected_focus", "Tree", _flat(Color(1, 1, 1, 0.08), 4))
	theme.set_stylebox("cursor", "Tree", StyleBoxEmpty.new())
	theme.set_stylebox("cursor_unfocused", "Tree", StyleBoxEmpty.new())
	# tooltip
	var tt: StyleBoxFlat = _flat(Color(0.05, 0.06, 0.08, 0.97), 8)
	_pad(tt, 10, 6)
	theme.set_stylebox("panel", "TooltipPanel", tt)
	theme.set_color("font_color", "TooltipLabel", TEXT)
	# slider
	theme.set_stylebox("slider", "HSlider", _flat(Color(1, 1, 1, 0.15), 4))
	var gr: StyleBoxFlat = _flat(BLUE, 4)
	theme.set_stylebox("grabber_area", "HSlider", gr)
	theme.set_stylebox("grabber_area_highlight", "HSlider", gr)
	return theme


static func _flat(c: Color, r: int) -> StyleBoxFlat:
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.bg_color = c
	s.set_corner_radius_all(r)
	s.anti_aliasing = true
	return s


static func _pad(s: StyleBox, h: float, v: float) -> void:
	s.content_margin_left = h
	s.content_margin_right = h
	s.content_margin_top = v
	s.content_margin_bottom = v


static func panel_style(c: Color = BG, r: int = 18, border: bool = true, shadow: bool = true) -> StyleBoxFlat:
	if contrast() and c.a > 0.3:
		c = Color(c.darkened(0.3), 1.0)
	var s: StyleBoxFlat = _flat(c, r)
	if border:
		s.border_color = Color(1, 1, 1, 0.45 if contrast() else 0.09)
		s.set_border_width_all(2 if contrast() else 1)
	if shadow:
		s.shadow_color = Color(0, 0, 0, 0.45)
		s.shadow_size = 18
		s.shadow_offset = Vector2(0, 6)
	_pad(s, 20, 18)
	return s


static func panel(c: Color = BG, r: int = 18) -> PanelContainer:
	var p: PanelContainer = PanelContainer.new()
	p.add_theme_stylebox_override("panel", panel_style(c, r))
	return p


## Botão de ação: degradê vertical simulado (cor + borda de baixo escura), sobe no hover.
static func action(text: String, c: Color, cb: Callable = Callable(), dark_text: bool = false, size: int = 18) -> Button:
	var b: Button = Button.new()
	b.text = text
	b.focus_mode = Control.FOCUS_NONE
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	var n: StyleBoxFlat = _flat(c, 14)
	n.border_color = c.darkened(0.35)
	n.border_width_bottom = 5
	n.shadow_color = Color(c.darkened(0.5), 0.55)
	n.shadow_size = 10
	n.shadow_offset = Vector2(0, 6)
	_pad(n, 22, 12)
	var h: StyleBoxFlat = n.duplicate()
	h.bg_color = c.lightened(0.12)
	h.shadow_size = 16
	h.expand_margin_top = 2
	var p: StyleBoxFlat = n.duplicate()
	p.bg_color = c.darkened(0.08)
	p.border_width_bottom = 1
	p.content_margin_top = 16
	p.shadow_size = 4
	var d: StyleBoxFlat = n.duplicate()
	d.bg_color = Color(c, 0.35)
	d.border_color = Color(c.darkened(0.35), 0.35)
	d.shadow_size = 0
	b.add_theme_stylebox_override("normal", n)
	b.add_theme_stylebox_override("hover", h)
	b.add_theme_stylebox_override("pressed", p)
	b.add_theme_stylebox_override("disabled", d)
	var fc: Color = Color("1a1405") if dark_text else Color.WHITE
	b.add_theme_color_override("font_color", fc)
	b.add_theme_color_override("font_hover_color", fc)
	b.add_theme_color_override("font_pressed_color", fc)
	b.add_theme_color_override("font_disabled_color", Color(fc, 0.5))
	b.add_theme_font_size_override("font_size", fs(size))
	if cb.is_valid():
		b.pressed.connect(func() -> void:
			Sfx.play("click")
			cb.call())
	return b


static func ghost(text: String, cb: Callable = Callable(), size: int = 16) -> Button:
	var b: Button = Button.new()
	b.text = text
	b.focus_mode = Control.FOCUS_NONE
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	b.add_theme_font_size_override("font_size", fs(size))
	if cb.is_valid():
		b.pressed.connect(func() -> void:
			Sfx.play("click")
			cb.call())
	return b


static func label(text: String, size: int = 18, c: Color = TEXT, font: Font = null) -> Label:
	var l: Label = Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", fs(size))
	if contrast() and c == MUTED:
		c = MUTED_HC
	l.add_theme_color_override("font_color", c)
	if font:
		l.add_theme_font_override("font", font)
	return l


static func wrap_label(text: String, size: int = 18, c: Color = TEXT, font: Font = null) -> Label:
	var l: Label = label(text, size, c, font)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.custom_minimum_size.x = 50
	return l


static func vbox(sep: int = 10) -> VBoxContainer:
	var v: VBoxContainer = VBoxContainer.new()
	v.add_theme_constant_override("separation", sep)
	return v


static func hbox(sep: int = 10) -> HBoxContainer:
	var h: HBoxContainer = HBoxContainer.new()
	h.add_theme_constant_override("separation", sep)
	return h


static func spacer() -> Control:
	var c: Control = Control.new()
	c.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	return c


static func avatar(key: String, size: int = 44) -> Control:
	var info: Dictionary = G.person(key) if key != "me" and key != "" else {"name": "?", "color": Color.GRAY, "look": "player"}
	var p: Panel = Panel.new()
	p.custom_minimum_size = Vector2(size, size)
	p.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	p.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	p.clip_contents = true
	var s: StyleBoxFlat = _flat(Color(info.get("color", Color.GRAY)).darkened(0.35), size / 2)
	s.border_color = Color(info.get("color", Color.GRAY)).lightened(0.2)
	s.set_border_width_all(2)
	p.add_theme_stylebox_override("panel", s)
	if key != "":
		# retrato: cabeça do boneco em pixel (o mesmo que anda no prédio)
		var sh: Dictionary = BodyGen.for_person("player" if key == "me" else key)
		var m: Dictionary = sh["meta"]
		var a: Dictionary = m["anims"]["idle"]
		var at: AtlasTexture = AtlasTexture.new()
		at.atlas = sh["tex"]
		var w: float = float(a["w"])
		at.region = Rect2(float(a["row"]) * 0.0 + w * 0.18, float(a["row"]) * float(m["ch"]) + 2.0, w * 0.64, w * 0.64)
		at = BodyGen.face_atlas("player" if key == "me" else key, at)  # [leva D] expressão no retrato
		var tr: TextureRect = TextureRect.new()
		tr.texture = at
		tr.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		tr.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
		tr.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		tr.offset_top = size * 0.06
		tr.mouse_filter = Control.MOUSE_FILTER_IGNORE
		p.add_child(tr)
		Emotes.live_avatar(tr, "player" if key == "me" else key)  # [leva D] retrato acompanha a expressão
		return p
	var l: Label = label(str(info.get("name", "?")).replace("Dona ", "").replace("Seu ", "").replace("Sr. ", "").substr(0, 1), int(size * 0.45), Color.WHITE, G.font_bold)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	l.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	p.add_child(l)
	return p


static func chip(text: String, c: Color, size: int = 13) -> PanelContainer:
	var p: PanelContainer = PanelContainer.new()
	var s: StyleBoxFlat = _flat(Color(c, 0.18), 20)
	s.border_color = Color(c, 0.5)
	s.set_border_width_all(1)
	_pad(s, 10, 3)
	p.add_theme_stylebox_override("panel", s)
	p.add_child(label(text, size, c.lightened(0.3), G.font_bold))
	return p


static func bar(value: float, c: Color, h: int = 8) -> ProgressBar:
	var pb: ProgressBar = ProgressBar.new()
	pb.show_percentage = false
	pb.min_value = 0
	pb.max_value = 1
	pb.value = value
	pb.custom_minimum_size.y = h
	pb.add_theme_stylebox_override("background", _flat(Color(1, 1, 1, 0.08), h / 2))
	pb.add_theme_stylebox_override("fill", _flat(c, h / 2))
	return pb


static func pop(c: Control) -> void:
	c.pivot_offset = c.size / 2
	c.scale = Vector2(0.85, 0.85)
	c.modulate.a = 0.0
	var tw: Tween = c.create_tween().set_parallel()
	tw.tween_property(c, "scale", Vector2.ONE, 0.35).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.tween_property(c, "modulate:a", 1.0, 0.2)


static func shake(c: Control) -> void:
	var x: float = c.position.x
	var tw: Tween = c.create_tween()
	for i in 6:
		tw.tween_property(c, "position:x", x + (8.0 if i % 2 == 0 else -8.0) * (1.0 - i / 6.0), 0.04)
	tw.tween_property(c, "position:x", x, 0.04)


static func hhmm(m: float) -> String:
	var mi: int = int(m)
	return "%02d:%02d" % [mi / 60, mi % 60]


# ---------------------------------------------------------------- [leva I] acessibilidade e peças em pixel

## Tamanho do texto escolhido nos Ajustes (0.9, 1.0, 1.15, 1.3).
static func text_scale() -> float:
	if G.save.is_empty():
		return 1.0
	return clampf(float(G.save.get("settings", {}).get("text_scale", 1.0)), 0.8, 1.5)


static func fs(size: int) -> int:
	var k: float = text_scale()
	if is_equal_approx(k, 1.0):
		return size
	return int(round(size * k))


static func contrast() -> bool:
	if G.save.is_empty():
		return false
	return bool(G.save.get("settings", {}).get("contrast", false))


static var _frames: Dictionary = {}


## Moldura de pixel (9 fatias): contorno escuro com canto cortado, luz em cima/esquerda, sombra embaixo/direita.
## `p` = tamanho do "pixel" na tela. `pad` = espaço interno além da moldura.
static func px_frame(fill: Color, p: int = 3, pad: Vector2 = Vector2(10, 6), edge: Color = INK) -> StyleBoxTexture:
	if contrast() and fill.a < 1.0:
		fill = Color(fill.darkened(0.2), 1.0)
	var key: String = "%s_%d_%s_%d_%d" % [fill.to_html(), p, edge.to_html(), int(pad.x), int(pad.y)]
	if _frames.has(key):
		return _frames[key]
	var n: int = 8
	var img: Image = Image.create(n, n, false, Image.FORMAT_RGBA8)
	img.fill(Color(0, 0, 0, 0))
	var hi: Color = Color(fill.lightened(0.2), max(fill.a, 0.95))
	var lo: Color = Color(fill.darkened(0.3), max(fill.a, 0.95))
	if contrast():
		hi = Color(1, 1, 1, 0.9)
	for y in n:
		for x in n:
			var ex: bool = x == 0 or x == n - 1
			var ey: bool = y == 0 or y == n - 1
			if ex and ey:
				continue
			if ex or ey:
				img.set_pixel(x, y, edge)
				continue
			var c: Color = fill
			if y == 1 or x == 1:
				c = hi
			if y == n - 2 or x == n - 2:
				c = lo
			img.set_pixel(x, y, c)
	img.resize(n * p, n * p, Image.INTERPOLATE_NEAREST)
	var st: StyleBoxTexture = StyleBoxTexture.new()
	st.texture = ImageTexture.create_from_image(img)
	st.texture_margin_left = 3 * p
	st.texture_margin_right = 3 * p
	st.texture_margin_top = 3 * p
	st.texture_margin_bottom = 3 * p
	st.content_margin_left = 2 * p + pad.x
	st.content_margin_right = 2 * p + pad.x
	st.content_margin_top = 2 * p + pad.y
	st.content_margin_bottom = 2 * p + pad.y
	_frames[key] = st
	return st


static func px_panel(fill: Color = Color(0.07, 0.09, 0.13, 0.94), pad: Vector2 = Vector2(12, 8)) -> PanelContainer:
	var p: PanelContainer = PanelContainer.new()
	p.add_theme_stylebox_override("panel", px_frame(fill, 3, pad))
	p.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	return p


## Rótulo do HUD: texto forte com sombra dura de 2 px (o Pixelify confunde C/O e 5/S em tamanho pequeno).
static func px_label(text: String, size: int = 20, c: Color = TEXT, shadow: bool = true, font: Font = null) -> Label:
	var l: Label = Label.new()
	l.text = text
	l.add_theme_font_override("font", font if font != null else G.font_bold)
	l.add_theme_font_size_override("font_size", fs(size))
	if contrast() and c == MUTED:
		c = MUTED_HC
	l.add_theme_color_override("font_color", c)
	if shadow:
		l.add_theme_color_override("font_shadow_color", Color(INK, 0.9))
		l.add_theme_constant_override("shadow_offset_x", 2)
		l.add_theme_constant_override("shadow_offset_y", 2)
	return l


## Números e relógio na fonte de pixel (Silkscreen, nítida em múltiplos de 8).
static func px_num(text: String, size: int = 24, c: Color = TEXT) -> Label:
	var l: Label = px_label(text, size, c, true, Px.bold())
	return l


## Rótulo pequeno em caixa alta (Silkscreen) para títulos de seção do HUD.
static func px_caps(text: String, size: int = 16, c: Color = MUTED) -> Label:
	var l: Label = Label.new()
	l.text = text.to_upper()
	l.add_theme_font_override("font", Px.font())
	l.add_theme_font_size_override("font_size", fs(size))
	if contrast() and c == MUTED:
		c = MUTED_HC
	l.add_theme_color_override("font_color", c)
	l.add_theme_color_override("font_shadow_color", Color(INK, 0.9))
	l.add_theme_constant_override("shadow_offset_x", 2)
	l.add_theme_constant_override("shadow_offset_y", 2)
	return l


## Botão em pixel: moldura com relevo, sobe no hover, afunda no clique. `key` aparece numa tecla desenhada.
static func px_button(text: String, c: Color, cb: Callable = Callable(), size: int = 20, key: String = "", dark_text: bool = false) -> Button:
	var b: Button = Button.new()
	b.focus_mode = Control.FOCUS_NONE
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	b.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	b.text = text
	# Tecla do atalho: tecla clara pequena com borda e texto pretos, presa à direita do botão.
	var kc: PanelContainer = null
	var extra: float = 0.0
	if key != "":
		var ks: int = max(11, int(round(size * 0.62)))
		kc = keycap(key, ks)
		kc.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var kw: float = Px.bold().get_string_size(key, HORIZONTAL_ALIGNMENT_LEFT, -1, fs(ks)).x + 14.0
		extra = kw + 12.0
		kc.set_anchors_and_offsets_preset(Control.PRESET_CENTER_RIGHT)
		kc.grow_horizontal = Control.GROW_DIRECTION_BEGIN
		kc.grow_vertical = Control.GROW_DIRECTION_BOTH
		kc.offset_right = -12
		kc.offset_left = -12 - kw
		b.add_child(kc)
	var sn: StyleBoxTexture = _with_right(px_frame(c, 3, Vector2(12, 5)), extra)
	b.add_theme_stylebox_override("normal", sn)
	b.add_theme_stylebox_override("hover", _with_right(px_frame(c.lightened(0.14), 3, Vector2(12, 5)), extra))
	var pr: StyleBoxTexture = _with_right(px_frame(c.darkened(0.12), 3, Vector2(12, 5)), extra, true)
	pr.content_margin_top += 2
	pr.content_margin_bottom -= 2
	b.add_theme_stylebox_override("pressed", pr)
	b.add_theme_stylebox_override("disabled", _with_right(px_frame(Color(c.darkened(0.45), 0.9), 3, Vector2(12, 5)), extra))
	if kc != null:
		b.button_down.connect(func() -> void: kc.position.y += 2)
		b.button_up.connect(func() -> void: kc.position.y -= 2)
	b.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
	b.add_theme_font_override("font", G.font_bold)
	b.add_theme_font_size_override("font_size", fs(size))
	var fc: Color = Color("1a1405") if dark_text else Color.WHITE
	for k in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color"]:
		b.add_theme_color_override(k, fc)
	b.add_theme_color_override("font_disabled_color", Color(fc, 0.45))
	if not dark_text:
		b.add_theme_color_override("font_shadow_color", Color(INK, 0.8))
		b.add_theme_constant_override("shadow_offset_x", 2)
		b.add_theme_constant_override("shadow_offset_y", 2)
	if cb.is_valid():
		b.pressed.connect(func() -> void:
			Sfx.play("click")
			cb.call())
	return b


static func _with_right(sb: StyleBoxTexture, extra: float, always_copy: bool = false) -> StyleBoxTexture:
	if extra <= 0.0 and not always_copy:
		return sb
	var d: StyleBoxTexture = sb.duplicate()
	d.content_margin_right += extra
	return d


## Tecla desenhada (para mostrar atalhos sem texto de desenvolvedor).
static func keycap(k: String, size: int = 14) -> PanelContainer:
	var p: PanelContainer = PanelContainer.new()
	p.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	p.add_theme_stylebox_override("panel", px_frame(Color("e5e7eb"), 2, Vector2(4, 0)))
	var l: Label = Label.new()
	l.text = k
	l.add_theme_font_override("font", Px.bold())
	l.add_theme_font_size_override("font_size", fs(size))
	l.add_theme_color_override("font_color", Color("111827"))
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	p.add_child(l)
	return p


## Barra em pixel (moldura escura + preenchimento em degraus).
static func px_bar(value: float, c: Color, w: int = 140, h: int = 12) -> ProgressBar:
	var pb: ProgressBar = ProgressBar.new()
	pb.show_percentage = false
	pb.min_value = 0
	pb.max_value = 1
	pb.step = 0.0
	pb.value = value
	pb.custom_minimum_size = Vector2(w, h)
	var bg: StyleBoxFlat = StyleBoxFlat.new()
	bg.bg_color = Color("1e2533")
	bg.border_color = INK
	bg.set_border_width_all(2)
	bg.anti_aliasing = false
	var fl: StyleBoxFlat = StyleBoxFlat.new()
	fl.bg_color = c
	fl.border_color = INK
	fl.set_border_width_all(2)
	fl.border_width_right = 0
	fl.anti_aliasing = false
	pb.add_theme_stylebox_override("background", bg)
	pb.add_theme_stylebox_override("fill", fl)
	return pb


## Um balão curto de "primeira vez" (aparece uma vez só por id; guarda em G.save.seen_tips).
static func tip_once(id: String) -> bool:
	var seen: Dictionary = G.ensure("seen_tips", {})
	if seen.has(id):
		return false
	seen[id] = true
	return true



# ---------------------------------------------------------------- [leva B] pixel do DadOS (PC)
# Molduras de pixel (9-slice gerado em código), botões em relevo, carinhas do humor e o tema do PC.

const OS_BG: Color = Color("1c2133")  # corpo das janelas
const OS_BG2: Color = Color("141827")  # campos e listas
const OS_LINE: Color = Color("0a0c14")  # contorno
const OS_LIGHT: Color = Color("3b4562")  # relevo claro
const OS_DARK: Color = Color("0f1220")  # relevo escuro
const OS_TEXT: Color = Color("e6ebf5")
const OS_MUTED: Color = Color("8e99b3")
static var _pxcache: Dictionary = {}
static var _pixelify: FontVariation
static var _pixelify_b: FontVariation
static var _os_theme: Theme


## Pixelify Sans (texto do PC), sem a ligadura "fi" (que vira um borrão em pixel).
static func pixelify() -> Font:
	if _pixelify == null:
		_pixelify = _pix_var(400)
	return _pixelify


static func pixelify_bold() -> Font:
	if _pixelify_b == null:
		_pixelify_b = _pix_var(700)
	return _pixelify_b


static func _pix_var(w: int) -> FontVariation:
	var fv: FontVariation = FontVariation.new()
	fv.base_font = load("res://fonts/PixelifySans.ttf")
	var ts: TextServer = TextServerManager.get_primary_interface()
	fv.variation_opentype = {ts.name_to_tag("wght"): w}
	fv.opentype_features = {ts.name_to_tag("liga"): 0, ts.name_to_tag("calt"): 0}
	return fv


## Tamanhos do Pixelify que ficam legíveis (abaixo de 18 o C vira O).
static func px_size(s: int) -> int:
	if s <= 16:
		return 18
	if s <= 20:
		return 20
	return s


## Caixa de pixel: contorno de 1 px lógico, relevo (claro em cima/esquerda, escuro embaixo/direita),
## cantos chanfrados. `s` = tamanho do pixel na tela. `inset` = relevo invertido (campo afundado).
static func px_box(fill: Color, light: Color, dark: Color, outline: Color = OS_LINE, s: int = 2, pad: int = 10, inset: bool = false, chamfer: bool = true) -> StyleBoxTexture:
	var key: String = "%s|%s|%s|%s|%d|%d|%s|%s" % [fill.to_html(), light.to_html(), dark.to_html(), outline.to_html(), s, pad, inset, chamfer]
	if _pxcache.has(key):
		return _pxcache[key]
	var n: int = 8
	var img: Image = Image.create(n * s, n * s, false, Image.FORMAT_RGBA8)
	var hi: Color = dark if inset else light
	var lo: Color = light if inset else dark
	for y in n:
		for x in n:
			var c: Color = fill
			if x == 0 or y == 0 or x == n - 1 or y == n - 1:
				c = outline
				if chamfer and (x == 0 or x == n - 1) and (y == 0 or y == n - 1):
					c = Color(0, 0, 0, 0)
			elif y == 1 or x == 1:
				c = hi
				if (x == n - 2 and y == 1) or (x == 1 and y == n - 2):
					c = fill
			elif y == n - 2 or x == n - 2:
				c = lo
			img.fill_rect(Rect2i(x * s, y * s, s, s), c)
	var sb: StyleBoxTexture = StyleBoxTexture.new()
	sb.texture = ImageTexture.create_from_image(img)
	for side in [SIDE_LEFT, SIDE_TOP, SIDE_RIGHT, SIDE_BOTTOM]:
		sb.set_texture_margin(side, 3 * s)
		sb.set_content_margin(side, pad)
	_pxcache[key] = sb
	return sb


## Caixa simples de uma cor com contorno (sem relevo).
static func px_flat(fill: Color, outline: Color = OS_LINE, s: int = 2, pad: int = 8) -> StyleBoxTexture:
	return px_box(fill, fill, fill, outline, s, pad)


## Botão de pixel em relevo. Cor clara = texto escuro.
static func os_button(text: String, c: Color = Color("33405e"), cb: Callable = Callable(), size: int = 16, icon_tex: Texture2D = null) -> Button:
	var b: Button = Button.new()
	b.text = text
	b.focus_mode = Control.FOCUS_NONE
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	px_style_button(b, c, size)
	if icon_tex:
		b.icon = icon_tex
		b.add_theme_constant_override("h_separation", 8)
	if cb.is_valid():
		b.pressed.connect(func() -> void:
			Sfx.play("click")
			cb.call())
	return b


static func px_style_button(b: Button, c: Color, size: int = 16) -> void:
	var dark_text: bool = c.get_luminance() > 0.62
	var n: StyleBoxTexture = px_box(c, c.lightened(0.28), c.darkened(0.38), OS_LINE, 2, 12)
	var h: StyleBoxTexture = px_box(c.lightened(0.1), c.lightened(0.4), c.darkened(0.3), OS_LINE, 2, 12)
	var p: StyleBoxTexture = px_box(c.darkened(0.12), c.lightened(0.28), c.darkened(0.38), OS_LINE, 2, 12, true)
	var d: StyleBoxTexture = px_box(Color(c, 0.45).blend(Color(OS_BG, 0.5)), c.darkened(0.1), c.darkened(0.5), Color(OS_LINE, 0.7), 2, 12)
	b.add_theme_stylebox_override("normal", n)
	b.add_theme_stylebox_override("hover", h)
	b.add_theme_stylebox_override("pressed", p)
	b.add_theme_stylebox_override("hover_pressed", p)
	b.add_theme_stylebox_override("disabled", d)
	b.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
	var fc: Color = Color("161206") if dark_text else Color.WHITE
	for k in ["font_color", "font_hover_color", "font_pressed_color", "font_hover_pressed_color", "font_focus_color"]:
		b.add_theme_color_override(k, fc)
	b.add_theme_color_override("font_disabled_color", Color(fc, 0.45))
	b.add_theme_font_override("font", pixelify_bold())
	b.add_theme_font_size_override("font_size", px_size(size))


## Rótulo em fonte de pixel. `silk` = Silkscreen (maiúsculas de sistema, tamanhos 8/16/24).
static func os_label(text: String, size: int = 18, c: Color = OS_TEXT, bold: bool = false, silk: bool = false) -> Label:
	var f: Font = (Px.bold() if bold else Px.font()) if silk else (pixelify_bold() if bold else pixelify())
	var l: Label = label(text, size if silk else px_size(size), c, f)
	return l


static func px_wrap(text: String, size: int = 18, c: Color = OS_TEXT, bold: bool = false) -> Label:
	var l: Label = os_label(text, size, c, bold)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.custom_minimum_size.x = 40
	return l


## Selo de pixel (chip quadrado).
static func px_chip(text: String, c: Color, size: int = 16) -> PanelContainer:
	var p: PanelContainer = PanelContainer.new()
	p.add_theme_stylebox_override("panel", px_box(Color(c.darkened(0.55), 1.0), c.darkened(0.2), c.darkened(0.7), OS_LINE, 2, 6))
	var l: Label = label(text.to_upper(), size, c.lightened(0.35), Px.bold())
	p.add_child(l)
	return p


## Imagem de pixel a partir de linhas de texto: cada letra vira a cor do dicionário ("." = vazio).
static func px_image(rows: Array, pal: Dictionary, s: int = 2) -> ImageTexture:
	var key: String = "img|" + str(rows) + str(pal) + str(s)
	if _pxcache.has(key):
		return _pxcache[key]
	var h: int = rows.size()
	var w: int = 0
	for r in rows:
		w = max(w, str(r).length())
	var img: Image = Image.create(max(1, w * s), max(1, h * s), false, Image.FORMAT_RGBA8)
	for y in h:
		var r: String = rows[y]
		for x in r.length():
			var ch: String = r[x]
			if ch == "." or ch == " " or not pal.has(ch):
				continue
			img.fill_rect(Rect2i(x * s, y * s, s, s), pal[ch])
	var tex: ImageTexture = ImageTexture.create_from_image(img)
	_pxcache[key] = tex
	return tex


## Carinha de pixel do humor (0..100): 5 estados, de bravo a feliz. 16x16 lógico.
static func mood_face(m: float, s: int = 2) -> ImageTexture:
	var st: int = clampi(int(m / 20.0), 0, 4)
	var key: String = "face|%d|%d" % [st, s]
	if _pxcache.has(key):
		return _pxcache[key]
	var skin: Color = [Color("ef4444"), Color("f97316"), Color("facc15"), Color("a3e635"), Color("4ade80")][st]
	var img: Image = Image.create(16 * s, 16 * s, false, Image.FORMAT_RGBA8)
	var ink: Color = Color("1a1206")
	for y in 16:
		for x in 16:
			var dx: float = x - 7.5
			var dy: float = y - 7.5
			var d: float = sqrt(dx * dx + dy * dy)
			if d <= 7.6:
				var c: Color = skin
				if d > 6.6:
					c = ink
				elif dx + dy < -6.0:
					c = skin.lightened(0.35)
				elif dx + dy > 6.0:
					c = skin.darkened(0.2)
				img.fill_rect(Rect2i(x * s, y * s, s, s), c)
	var px: Callable = func(x: int, y: int) -> void: img.fill_rect(Rect2i(x * s, y * s, s, s), ink)
	# olhos (bravo = sobrancelha caída)
	for e in [[5, 6], [10, 6]]:
		px.call(e[0], e[1])
		px.call(e[0], e[1] + 1)
	if st <= 1:
		px.call(4, 4)
		px.call(5, 5)
		px.call(11, 4)
		px.call(10, 5)
	# boca
	match st:
		0:
			for x in range(5, 11):
				px.call(x, 11 if x in [5, 10] else 10)
		1:
			for x in range(5, 11):
				px.call(x, 11)
			px.call(4, 12)
			px.call(11, 12)
		2:
			for x in range(5, 11):
				px.call(x, 11)
		3:
			for x in range(6, 10):
				px.call(x, 11)
			px.call(5, 10)
			px.call(10, 10)
		_:
			for x in range(5, 11):
				px.call(x, 12)
			px.call(4, 11)
			px.call(11, 11)
			px.call(4, 10)
			px.call(11, 10)
	var tex: ImageTexture = ImageTexture.create_from_image(img)
	_pxcache[key] = tex
	return tex


## Tema do PC: tudo em pixel (texto em Pixelify, código em JetBrains Mono).
static func os_theme() -> Theme:
	if _os_theme:
		return _os_theme
	var t: Theme = make_theme().duplicate()
	t.default_font = pixelify()
	t.default_font_size = 20
	t.set_color("font_color", "Label", OS_TEXT)
	t.set_font("bold_font", "RichTextLabel", pixelify_bold())
	t.set_font("normal_font", "RichTextLabel", pixelify())
	var btn: Color = Color("33405e")
	t.set_stylebox("normal", "Button", px_box(btn, btn.lightened(0.28), btn.darkened(0.38), OS_LINE, 2, 12))
	t.set_stylebox("hover", "Button", px_box(btn.lightened(0.1), btn.lightened(0.4), btn.darkened(0.3), OS_LINE, 2, 12))
	t.set_stylebox("pressed", "Button", px_box(btn.darkened(0.1), btn.lightened(0.28), btn.darkened(0.38), OS_LINE, 2, 12, true))
	t.set_stylebox("disabled", "Button", px_box(OS_BG, OS_LIGHT, OS_DARK, Color(OS_LINE, 0.7), 2, 12))
	t.set_font("font", "Button", pixelify_bold())
	t.set_font_size("font_size", "Button", 18)
	var field: StyleBoxTexture = px_box(OS_BG2, OS_LIGHT, OS_DARK, OS_LINE, 2, 8, true)
	for cls in ["LineEdit", "TextEdit"]:
		t.set_stylebox("normal", cls, field)
		t.set_stylebox("focus", cls, field)
		t.set_stylebox("read_only", cls, field)
	t.set_font("font", "LineEdit", pixelify())
	# rolagem quadrada
	var grab: StyleBoxFlat = _flat(Color("4b5778"), 0)
	grab.border_color = OS_LINE
	grab.set_border_width_all(2)
	grab.anti_aliasing = false
	grab.content_margin_left = 6
	grab.content_margin_right = 6
	grab.content_margin_top = 6
	grab.content_margin_bottom = 6
	var grab_h: StyleBoxFlat = grab.duplicate()
	grab_h.bg_color = Color("66749a")
	var track: StyleBoxFlat = _flat(Color(0, 0, 0, 0.25), 0)
	track.anti_aliasing = false
	track.content_margin_left = 6
	track.content_margin_right = 6
	track.content_margin_top = 6
	track.content_margin_bottom = 6
	for sc in ["VScrollBar", "HScrollBar"]:
		t.set_stylebox("grabber", sc, grab)
		t.set_stylebox("grabber_highlight", sc, grab_h)
		t.set_stylebox("grabber_pressed", sc, grab_h)
		t.set_stylebox("scroll", sc, track)
	# abas
	var tsel: StyleBoxTexture = px_box(OS_BG, OS_LIGHT, OS_BG, OS_LINE, 2, 10)
	var tun: StyleBoxTexture = px_box(OS_BG2, OS_BG2.lightened(0.08), OS_DARK, OS_LINE, 2, 10)
	t.set_stylebox("tab_selected", "TabContainer", tsel)
	t.set_stylebox("tab_unselected", "TabContainer", tun)
	t.set_stylebox("tab_hovered", "TabContainer", tun)
	t.set_stylebox("panel", "TabContainer", px_box(OS_BG, OS_BG, OS_BG, OS_LINE, 2, 6))
	t.set_stylebox("tabbar_background", "TabContainer", StyleBoxEmpty.new())
	t.set_font("font", "TabContainer", pixelify_bold())
	t.set_font_size("font_size", "TabContainer", 18)
	t.set_color("font_selected_color", "TabContainer", Color.WHITE)
	t.set_color("font_unselected_color", "TabContainer", OS_MUTED)
	t.set_color("font_hovered_color", "TabContainer", OS_TEXT)
	# menus
	var pm: StyleBoxTexture = px_box(Color("1f2538"), OS_LIGHT, OS_DARK, OS_LINE, 2, 8)
	t.set_stylebox("panel", "PopupMenu", pm)
	t.set_stylebox("hover", "PopupMenu", px_flat(Color("33405e"), Color("33405e"), 2, 4))
	t.set_font("font", "PopupMenu", pixelify())
	t.set_font_size("font_size", "PopupMenu", 20)
	t.set_color("font_color", "PopupMenu", OS_TEXT)
	t.set_color("font_hover_color", "PopupMenu", Color.WHITE)
	t.set_color("font_disabled_color", "PopupMenu", Color(OS_MUTED, 0.6))
	t.set_constant("v_separation", "PopupMenu", 10)
	t.set_stylebox("panel", "TooltipPanel", px_box(Color("10131f"), OS_LIGHT, OS_DARK, OS_LINE, 2, 8))
	t.set_font("font", "TooltipLabel", pixelify())
	t.set_stylebox("panel", "Tree", StyleBoxEmpty.new())
	t.set_stylebox("selected", "Tree", px_flat(Color("2b3552"), Color("2b3552"), 2, 2))
	t.set_stylebox("selected_focus", "Tree", px_flat(Color("33405e"), Color("33405e"), 2, 2))
	var th: StyleBoxFlat = _flat(Color("252c42"), 0)
	th.anti_aliasing = false
	th.border_color = OS_LINE
	th.border_width_bottom = 2
	_pad(th, 8, 6)
	t.set_stylebox("title_button_normal", "Tree", th)
	t.set_stylebox("title_button_hover", "Tree", th)
	t.set_stylebox("title_button_pressed", "Tree", th)
	t.set_font("title_button_font", "Tree", pixelify_bold())
	t.set_font_size("title_button_font_size", "Tree", 18)
	t.set_color("title_button_color", "Tree", Color("aab6d3"))
	_os_theme = t
	return t
