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

static var theme: Theme


static func make_theme() -> Theme:
	if theme:
		return theme
	theme = Theme.new()
	theme.default_font = G.font_ui
	theme.default_font_size = 18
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
	theme.set_font_size("font_size", "Button", 17)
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
	var s: StyleBoxFlat = _flat(c, r)
	if border:
		s.border_color = Color(1, 1, 1, 0.09)
		s.set_border_width_all(1)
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
	b.add_theme_font_size_override("font_size", size)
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
	b.add_theme_font_size_override("font_size", size)
	if cb.is_valid():
		b.pressed.connect(func() -> void:
			Sfx.play("click")
			cb.call())
	return b


static func label(text: String, size: int = 18, c: Color = TEXT, font: Font = null) -> Label:
	var l: Label = Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", size)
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
