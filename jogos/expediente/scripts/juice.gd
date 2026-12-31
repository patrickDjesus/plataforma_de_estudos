extends Node
## Efeitos de sensação na tela (autoload "Juice"). Posições em coordenadas da tela (viewport principal).
## Tremida que soma e decai, confete de pixel, número que sobe, clarão, carimbo, pausa de impacto,
## glitch, transição CRT do monitor, holofote da promoção, corações e a tela de título viva.

const TOP_LAYER: int = 60
const MAX_SHAKE: float = 6.0

var top: CanvasLayer
var trauma: float = 0.0
var _shaken: Array = []  # [CanvasLayer, offset original]
var _t: float = 0.0
var _px: ImageTexture
var _heart: ImageTexture
var _stop_ms: int = 0
var _title_layer: CanvasLayer
var _crt: ColorRect
var _vig: ColorRect
var _vig_v: float = 0.0
var _sh_crt: Shader
var _sh_glitch: Shader
var _sh_spot: Shader
var _sh_vig: Shader


func _ready() -> void:
	top = CanvasLayer.new()
	top.layer = TOP_LAYER
	add_child(top)
	_px = _square(3)
	_heart = _heart_tex()
	_sh_crt = _shader(CRT_CODE)
	_sh_glitch = _shader(GLITCH_CODE)
	_sh_spot = _shader(SPOT_CODE)
	_sh_vig = _shader(VIG_CODE)
	get_tree().node_added.connect(_on_node_added)
	Bus.screen_changed.connect(_on_screen)


static func _shader(code: String) -> Shader:
	var s: Shader = Shader.new()
	s.code = code
	return s


static func _square(sz: int) -> ImageTexture:
	var img: Image = Image.create(sz, sz, false, Image.FORMAT_RGBA8)
	img.fill(Color.WHITE)
	return ImageTexture.create_from_image(img)


static func _heart_tex() -> ImageTexture:
	var rows: Array = [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."]
	var img: Image = Image.create(7, 6, false, Image.FORMAT_RGBA8)
	img.fill(Color(0, 0, 0, 0))
	for y in rows.size():
		for x in 7:
			if str(rows[y])[x] == "X":
				img.set_pixel(x, y, Color.WHITE)
	return ImageTexture.create_from_image(img)


func _screen() -> Vector2:
	return get_viewport().get_visible_rect().size


# ---------------------------------------------------------------- interface fixa

## Tremida por "trauma": soma, decai sozinha, teto de 6 px.
func shake(amount: float = 0.4) -> void:
	if not bool(G.save.get("settings", {}).get("shake", true)):
		return
	trauma = clampf(trauma + amount, 0.0, 1.0)
	if _shaken.is_empty():
		for n in get_tree().root.find_children("*", "CanvasLayer", true, false):
			var cl: CanvasLayer = n
			if cl == top or cl.layer >= TOP_LAYER or cl.get_viewport() != get_viewport():
				continue
			_shaken.append([cl, cl.offset])


## Confete de pixel saindo de `pos`.
func burst(pos: Vector2, color: Color = Color.WHITE, n: int = 24) -> void:
	var p: CPUParticles2D = CPUParticles2D.new()
	p.texture = _px
	p.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	p.position = pos
	p.one_shot = true
	p.emitting = false
	p.amount = maxi(1, n)
	p.lifetime = 1.2
	p.explosiveness = 0.92
	p.direction = Vector2(0, -1)
	p.spread = 75.0
	p.initial_velocity_min = 260.0
	p.initial_velocity_max = 560.0
	p.gravity = Vector2(0, 980)
	p.damping_min = 30.0
	p.damping_max = 60.0
	p.scale_amount_min = 1.6
	p.scale_amount_max = 3.0
	var g: Gradient = Gradient.new()
	g.offsets = PackedFloat32Array([0.0, 0.3, 0.55, 0.8, 1.0])
	g.colors = PackedColorArray([color, color.lightened(0.45), Color("facc15"), color.darkened(0.25), Color.WHITE])
	p.color_initial_ramp = g
	var fade: Gradient = Gradient.new()
	fade.offsets = PackedFloat32Array([0.0, 0.75, 1.0])
	fade.colors = PackedColorArray([Color.WHITE, Color.WHITE, Color(1, 1, 1, 0)])
	p.color_ramp = fade
	top.add_child(p)
	p.emitting = true
	get_tree().create_timer(1.6, true, false, true).timeout.connect(p.queue_free)


## Número/texto que sobe e some.
func pop_text(text: String, pos: Vector2, color: Color = Color.WHITE) -> void:
	var l: Label = _label(text, 30, color)
	top.add_child(l)
	l.reset_size()
	l.pivot_offset = l.size / 2.0
	l.position = pos - l.size / 2.0
	l.scale = Vector2(0.4, 0.4)
	var tw: Tween = l.create_tween()
	tw.tween_property(l, "scale", Vector2(1.18, 1.18), 0.12).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.tween_property(l, "scale", Vector2.ONE, 0.1)
	tw.parallel().tween_property(l, "position:y", l.position.y - 70.0, 1.0).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	tw.tween_property(l, "modulate:a", 0.0, 0.35)
	tw.tween_callback(l.queue_free)


## Clarão de tela inteira.
func flash(color: Color = Color(1, 1, 1, 0.5), secs: float = 0.15) -> void:
	if not bool(G.save.get("settings", {}).get("flash", true)):
		return
	var r: ColorRect = ColorRect.new()
	r.color = color
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	r.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	top.add_child(r)
	var tw: Tween = r.create_tween()
	tw.tween_property(r, "color:a", 0.0, secs)
	tw.tween_callback(r.queue_free)


## Carimbo torto que cai na tela ("DE PRIMEIRA!").
func stamp(text: String, color: Color) -> void:
	var p: PanelContainer = PanelContainer.new()
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.bg_color = Color(color, 0.12)
	s.border_color = color
	s.set_border_width_all(6)
	s.set_corner_radius_all(8)
	s.content_margin_left = 22
	s.content_margin_right = 22
	s.content_margin_top = 6
	s.content_margin_bottom = 6
	p.add_theme_stylebox_override("panel", s)
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var l: Label = _label(text, 58, color, G.font_title)
	l.add_theme_constant_override("outline_size", 10)
	p.add_child(l)
	top.add_child(p)
	p.reset_size()
	var sc: Vector2 = _screen()
	p.position = Vector2(sc.x * 0.62, sc.y * 0.26) - p.size / 2.0
	p.pivot_offset = p.size / 2.0
	p.rotation = -0.32
	p.scale = Vector2(2.3, 2.3)
	p.modulate.a = 0.0
	var tw: Tween = p.create_tween()
	tw.tween_property(p, "modulate:a", 1.0, 0.05)
	tw.parallel().tween_property(p, "scale", Vector2.ONE, 0.22).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.parallel().tween_property(p, "rotation", -0.12, 0.22)
	tw.tween_callback(func() -> void:
		Sfx.play("stamp", 1.1, -2.0)
		shake(0.35))
	tw.tween_interval(0.9)
	tw.tween_property(p, "modulate:a", 0.0, 0.35)
	tw.tween_callback(p.queue_free)


# ---------------------------------------------------------------- extras

## Pausa de impacto: o jogo quase para por um instante.
func hitstop(secs: float = 0.07) -> void:
	Engine.time_scale = 0.05
	_stop_ms = Time.get_ticks_msec() + int(secs * 1000.0)


## Moedas tilintando, cada uma mais aguda (contador subindo).
func coins(n: int = 5) -> void:
	for i in clampi(n, 1, 10):
		get_tree().create_timer(0.05 + i * 0.065, true, false, true).timeout.connect(func() -> void: Sfx.play("coin", 1.0 + i * 0.045, -5.0))


## Glitch (tremida RGB) num retângulo da tela.
func glitch(rect: Rect2, secs: float = 0.28) -> void:
	var r: ColorRect = ColorRect.new()
	r.position = rect.position
	r.size = rect.size
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var m: ShaderMaterial = ShaderMaterial.new()
	m.shader = _sh_glitch
	m.set_shader_parameter("amt", 1.0)
	r.material = m
	top.add_child(r)
	Sfx.play("glitch", 1.0, -4.0)
	var tw: Tween = r.create_tween()
	tw.tween_method(func(x: float) -> void: m.set_shader_parameter("amt", x), 1.0, 0.0, secs)
	tw.tween_callback(r.queue_free)


## Monitor ligando (abre de uma linha) ou desligando (fecha numa linha e num ponto).
func crt(on: bool) -> void:
	if _crt == null:
		_crt = ColorRect.new()
		_crt.mouse_filter = Control.MOUSE_FILTER_IGNORE
		_crt.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		var m: ShaderMaterial = ShaderMaterial.new()
		m.shader = _sh_crt
		_crt.material = m
		top.add_child(_crt)
	var mat: ShaderMaterial = _crt.material
	_crt.visible = true
	var tw: Tween = _crt.create_tween()
	if on:
		Sfx.play("buzz", 2.2, -14.0)
		tw.tween_method(func(x: float) -> void:
			mat.set_shader_parameter("p", x)
			mat.set_shader_parameter("glow", 1.0 - x), 0.0, 1.0, 0.32).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	else:
		tw.tween_method(func(x: float) -> void:
			mat.set_shader_parameter("p", x)
			mat.set_shader_parameter("glow", 1.0 - x), 1.0, 0.0, 0.18).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
		tw.tween_interval(0.12)
	tw.tween_callback(func() -> void: _crt.visible = false)


## Borda vermelha da tensão (0 some).
func vignette(v: float) -> void:
	_vig_v = clampf(v, 0.0, 1.0)
	if _vig == null:
		if _vig_v <= 0.01:
			return
		_vig = ColorRect.new()
		_vig.mouse_filter = Control.MOUSE_FILTER_IGNORE
		_vig.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		var m: ShaderMaterial = ShaderMaterial.new()
		m.shader = _sh_vig
		_vig.material = m
		top.add_child(_vig)
		top.move_child(_vig, 0)
	_vig.visible = _vig_v > 0.01
	(_vig.material as ShaderMaterial).set_shader_parameter("v", _vig_v)


## Corações de pixel saindo de `pos` (afinidade subiu).
func hearts(pos: Vector2, color: Color = Color("f43f5e"), n: int = 10) -> void:
	var p: CPUParticles2D = CPUParticles2D.new()
	p.texture = _heart
	p.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	p.position = pos
	p.one_shot = true
	p.amount = n
	p.lifetime = 1.4
	p.explosiveness = 0.6
	p.direction = Vector2(0, -1)
	p.spread = 35.0
	p.initial_velocity_min = 90.0
	p.initial_velocity_max = 170.0
	p.gravity = Vector2(0, -40)
	p.scale_amount_min = 2.0
	p.scale_amount_max = 3.0
	p.color = color
	var fade: Gradient = Gradient.new()
	fade.offsets = PackedFloat32Array([0.0, 0.7, 1.0])
	fade.colors = PackedColorArray([Color.WHITE, Color.WHITE, Color(1, 1, 1, 0)])
	p.color_ramp = fade
	top.add_child(p)
	p.emitting = true
	get_tree().create_timer(2.0, true, false, true).timeout.connect(p.queue_free)


## Fita com texto (nível de afinidade, combo).
func ribbon(text: String, pos: Vector2, color: Color) -> void:
	var p: PanelContainer = PanelContainer.new()
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.bg_color = color
	s.set_corner_radius_all(4)
	s.content_margin_left = 14
	s.content_margin_right = 14
	s.content_margin_top = 4
	s.content_margin_bottom = 4
	s.shadow_color = Color(0, 0, 0, 0.35)
	s.shadow_size = 6
	p.add_theme_stylebox_override("panel", s)
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	p.add_child(_label(text, 22, Color.WHITE, G.font_bold))
	top.add_child(p)
	p.reset_size()
	p.position = pos - Vector2(p.size.x / 2.0, 0)
	p.pivot_offset = p.size / 2.0
	p.scale = Vector2(0.2, 1.0)
	var tw: Tween = p.create_tween()
	tw.tween_property(p, "scale", Vector2.ONE, 0.25).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.parallel().tween_property(p, "position:y", p.position.y - 26.0, 1.6)
	tw.tween_interval(0.8)
	tw.tween_property(p, "modulate:a", 0.0, 0.4)
	tw.tween_callback(p.queue_free)


## Promoção: a tela escurece, um holofote acende e o cargo novo cai letra por letra; palmas.
func spotlight(title: String, sub: String = "PROMOÇÃO!") -> void:
	var root: Control = Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	top.add_child(root)
	var dark: ColorRect = ColorRect.new()
	dark.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	dark.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var m: ShaderMaterial = ShaderMaterial.new()
	m.shader = _sh_spot
	m.set_shader_parameter("r", 0.0)
	m.set_shader_parameter("dark", 0.0)
	dark.material = m
	root.add_child(dark)
	var sc: Vector2 = _screen()
	var c: Vector2 = Vector2(sc.x * 0.5, sc.y * 0.46)
	m.set_shader_parameter("center", c / sc)
	m.set_shader_parameter("aspect", sc.x / sc.y)
	var subl: Label = _label(sub, 30, Color("facc15"), G.font_bold)
	root.add_child(subl)
	subl.reset_size()
	subl.position = c + Vector2(-subl.size.x / 2.0, -110.0)
	subl.modulate.a = 0.0
	var letters: Array = []
	var font: Font = G.font_title
	var fs: int = 84
	var total_w: float = font.get_string_size(title, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x
	var x: float = c.x - total_w / 2.0
	for i in title.length():
		var ch: String = title[i]
		var l: Label = _label(ch, fs, Color.WHITE, font)
		l.add_theme_constant_override("outline_size", 12)
		root.add_child(l)
		var w: float = font.get_string_size(ch, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x
		l.position = Vector2(x, c.y - 300.0)
		l.modulate.a = 0.0
		letters.append([l, Vector2(x, c.y - 60.0)])
		x += w
	var tw: Tween = root.create_tween()
	tw.tween_method(func(v: float) -> void: m.set_shader_parameter("dark", v), 0.0, 0.82, 0.4)
	tw.tween_callback(func() -> void: Sfx.play("boom", 0.8, -6.0))
	tw.tween_method(func(v: float) -> void: m.set_shader_parameter("r", v), 0.0, 0.26, 0.45).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.tween_property(subl, "modulate:a", 1.0, 0.2)
	for i in letters.size():
		var it: Array = letters[i]
		var l2: Label = it[0]
		tw.tween_callback(func() -> void: l2.modulate.a = 1.0)
		tw.tween_property(l2, "position", it[1], 0.13).set_trans(Tween.TRANS_BOUNCE).set_ease(Tween.EASE_OUT)
		tw.tween_callback(func() -> void:
			Sfx.play("thud", 1.0 + i * 0.03, -6.0)
			shake(0.08))
	tw.tween_callback(func() -> void:
		Sfx.play("claps", 1.0, -2.0)
		burst(c + Vector2(0, -20), Color("facc15"), 60)
		burst(c + Vector2(-220, 40), Color("60a5fa"), 30)
		burst(c + Vector2(220, 40), Color("f472b6"), 30))
	tw.tween_interval(2.6)
	tw.tween_property(root, "modulate:a", 0.0, 0.6)
	tw.tween_callback(root.queue_free)


## Tela de título viva: poeira dourada subindo devagar, atrás do texto.
func title_fx(on: bool) -> void:
	if not on:
		if _title_layer:
			var tl: CanvasLayer = _title_layer
			_title_layer = null
			for c in tl.get_children():
				if c is CPUParticles2D:
					(c as CPUParticles2D).emitting = false
			get_tree().create_timer(4.0).timeout.connect(tl.queue_free)
		return
	if _title_layer:
		return
	_title_layer = CanvasLayer.new()
	_title_layer.layer = 4
	add_child(_title_layer)
	var sc: Vector2 = _screen()
	for k in 2:
		var p: CPUParticles2D = CPUParticles2D.new()
		p.texture = _px
		p.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		p.position = Vector2(sc.x / 2.0, sc.y + 10.0)
		p.emission_shape = CPUParticles2D.EMISSION_SHAPE_RECTANGLE
		p.emission_rect_extents = Vector2(sc.x / 2.0, sc.y / 2.0) if k == 0 else Vector2(sc.x / 2.0, 6.0)
		if k == 0:
			p.position.y = sc.y / 2.0
		p.amount = 70 if k == 0 else 30
		p.lifetime = 9.0
		p.preprocess = 9.0
		p.direction = Vector2(0, -1)
		p.spread = 25.0
		p.gravity = Vector2(0, -6)
		p.initial_velocity_min = 8.0
		p.initial_velocity_max = 30.0
		p.scale_amount_min = 1.0
		p.scale_amount_max = 2.2 if k == 0 else 1.4
		p.orbit_velocity_min = 0.0
		p.orbit_velocity_max = 0.0
		var g: Gradient = Gradient.new()
		g.offsets = PackedFloat32Array([0.0, 0.2, 0.8, 1.0])
		var cc: Color = Color("fde68a") if k == 0 else Color("6ee7b7")
		g.colors = PackedColorArray([Color(cc, 0.0), Color(cc, 0.55), Color(cc, 0.4), Color(cc, 0.0)])
		p.color_ramp = g
		_title_layer.add_child(p)
		p.emitting = true


# ---------------------------------------------------------------- tela que muda

func _on_screen(name: String) -> void:
	title_fx(name in ["title", "pick", "briefing"])
	if name != "day":
		vignette(0.0)
		Engine.time_scale = 1.0
	if name == "report":
		_celebrate()


## Relatório do dia: vinheta pela nota, confete, e holofote se foi promovido.
func _celebrate() -> void:
	var r: Dictionary = G.last_day
	if r.is_empty():
		return
	var grade: String = str(r.get("grade", "C"))
	var sc: Vector2 = _screen()
	var at: Vector2 = Vector2(165.0, sc.y * 0.24)
	get_tree().create_timer(0.75).timeout.connect(func() -> void: _grade_fx(grade, at, sc))
	if bool(r.get("promoted", false)):
		get_tree().create_timer(4.2 if grade == "S" else 3.2).timeout.connect(func() -> void:
			Music.sting("promocao")
			spotlight(str(r.get("cargo", "")).to_upper()))


func _grade_fx(grade: String, at: Vector2, sc: Vector2) -> void:
	match grade:
		"S":
			Music.sting("fanfarra")
			burst(at, Color("facc15"), 70)
			burst(Vector2(sc.x * 0.5, sc.y * 0.2), Color("fde047"), 50)
			shake(0.5)
			flash(Color(1.0, 0.9, 0.4, 0.35), 0.3)
		"A":
			Music.sting("vitoria")
			burst(at, Color("4ade80"), 40)
		"B":
			Music.sting("neutro")
		_:
			Music.sting("wahwah")


func _on_node_added(n: Node) -> void:
	if n is BaseButton and not n.has_meta("hover_snd"):
		n.set_meta("hover_snd", true)
		(n as BaseButton).mouse_entered.connect(func() -> void:
			if not (n as BaseButton).disabled:
				Sfx.play("hover", 1.0, -9.0))


func _label(text: String, size: int, color: Color, font: Font = null) -> Label:
	var l: Label = Label.new()
	l.text = text
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", color)
	l.add_theme_color_override("font_outline_color", Color(0.04, 0.05, 0.08))
	l.add_theme_constant_override("outline_size", 8)
	var f: Font = font if font != null else G.font_mono_bold
	if f:
		l.add_theme_font_override("font", f)
	return l


func _process(delta: float) -> void:
	if _stop_ms > 0 and Time.get_ticks_msec() >= _stop_ms:
		_stop_ms = 0
		Engine.time_scale = 1.0
	_t += delta / maxf(Engine.time_scale, 0.05)
	if trauma > 0.0 or not _shaken.is_empty():
		trauma = maxf(0.0, trauma - delta / maxf(Engine.time_scale, 0.05) * 1.6)
		var k: float = trauma * trauma * MAX_SHAKE
		var off: Vector2 = Vector2(sin(_t * 61.0) + sin(_t * 37.0) * 0.5, cos(_t * 53.0) + sin(_t * 29.0) * 0.5) * k * 0.67
		off = off.round()
		_shaken = _shaken.filter(func(x: Array) -> bool: return is_instance_valid(x[0]))  # camada que sumiu (troca de tela)
		for it in _shaken:
			var cl: CanvasLayer = it[0]
			cl.offset = (it[1] as Vector2) + off
		if trauma <= 0.0:
			for it2 in _shaken:
				if is_instance_valid(it2[0]):
					(it2[0] as CanvasLayer).offset = it2[1]
			_shaken.clear()


# ---------------------------------------------------------------- shaders (canvas_item)

const CRT_CODE: String = """shader_type canvas_item;
uniform sampler2D screen_tex : hint_screen_texture, filter_linear;
uniform float p = 1.0;
uniform float glow = 0.0;
void fragment() {
	vec2 c = SCREEN_UV - 0.5;
	float h = max(p, 0.003);
	float w = clamp(p * 5.0, 0.01, 1.0);
	vec3 col = vec3(0.0);
	if (abs(c.y) <= h * 0.5 && abs(c.x) <= w * 0.5) {
		vec2 src = vec2(c.x / w, c.y / h) + 0.5;
		col = texture(screen_tex, src).rgb;
		col *= 0.9 + 0.1 * sin(src.y * 1400.0);
		col += vec3(glow * 0.9);
	}
	float line = (1.0 - smoothstep(0.0, 0.006, abs(c.y) - h * 0.5)) * step(abs(c.x), w * 0.5) * glow;
	COLOR = vec4(col + vec3(line), 1.0);
}
"""

const GLITCH_CODE: String = """shader_type canvas_item;
uniform sampler2D screen_tex : hint_screen_texture, filter_nearest;
uniform float amt = 1.0;
void fragment() {
	float row = floor(SCREEN_UV.y * 70.0);
	float n = fract(sin(row * 12.9898 + floor(TIME * 24.0) * 78.233) * 43758.5453);
	float off = (n - 0.5) * 0.05 * amt * step(0.5, n);
	vec2 uv = SCREEN_UV + vec2(off, 0.0);
	float s = 0.006 * amt;
	float r = texture(screen_tex, uv + vec2(s, 0.0)).r;
	float g = texture(screen_tex, uv).g;
	float b = texture(screen_tex, uv - vec2(s, 0.0)).b;
	vec3 col = vec3(r, g, b);
	col = mix(col, vec3(1.0, 0.25, 0.3), 0.15 * amt * step(0.75, n));
	COLOR = vec4(col, 1.0);
}
"""

const SPOT_CODE: String = """shader_type canvas_item;
uniform vec2 center = vec2(0.5, 0.46);
uniform float r = 0.25;
uniform float dark = 0.8;
uniform float aspect = 1.77;
void fragment() {
	vec2 d = UV - center;
	d.x *= aspect;
	float spot = 1.0 - smoothstep(r * 0.85, r, length(d));
	float cone = 0.0;
	if (UV.y < center.y) {
		float k = UV.y / max(center.y, 0.001);
		float half_w = mix(0.04, r * 0.9, k);
		cone = (1.0 - smoothstep(half_w * 0.8, half_w, abs(d.x))) * 0.35 * k;
	}
	float a = dark * (1.0 - clamp(spot + cone, 0.0, 1.0));
	COLOR = vec4(0.01, 0.01, 0.03, a) + vec4(1.0, 0.95, 0.7, 0.0) * spot * 0.0;
	COLOR.rgb += vec3(1.0, 0.92, 0.6) * spot * 0.12;
	COLOR.a = max(a, spot * 0.12);
}
"""

const VIG_CODE: String = """shader_type canvas_item;
uniform float v = 0.0;
void fragment() {
	vec2 d = UV - 0.5;
	float e = smoothstep(0.32, 0.75, length(d * vec2(1.25, 1.0)));
	float pulse = 0.85 + 0.15 * sin(TIME * 7.0);
	COLOR = vec4(0.75, 0.05, 0.08, e * v * v * 0.55 * pulse);
}
"""
