class_name CharacterCreator
## Criador de personagem do jogador: peças do BodyGen, prévia grande animada (anda, para, acena, vira),
## salva em G.save["player_look"]. Uso: add_child(CharacterCreator.make(func() -> void: ...)).

const INK: Color = Color("1b1f2a")
const PANEL: Color = Color("262b38")
const LINE: Color = Color("4a5266")
const GOLD: Color = Color("f2c94c")
const TEXT: Color = Color("e8ecf4")
const MUTED: Color = Color("98a2b8")

const BODIES: Array = [[false, 0, "Reto fino"], [false, 1, "Reto médio"], [false, 2, "Reto forte"],
	[true, 0, "Curvas fino"], [true, 1, "Curvas médio"], [true, 2, "Curvas forte"]]
const HAIRS: Array = ["curto", "raspado", "lateral", "espetado", "topete", "black", "cacheado", "careca", "coque_m", "rabo_m",
	"longo", "chanel", "rabo", "coque", "pixie", "trancas", "cacheado_l", "puff"]
const HAIR_NAMES: Dictionary = {"curto": "Curto", "raspado": "Raspado", "lateral": "Lateral", "espetado": "Espetado",
	"topete": "Topete", "black": "Black", "cacheado": "Cacheado", "careca": "Careca", "coque_m": "Coque baixo",
	"rabo_m": "Rabinho", "longo": "Longo", "chanel": "Chanel", "rabo": "Rabo de cavalo", "coque": "Coque",
	"pixie": "Pixie", "trancas": "Tranças", "cacheado_l": "Cacheado longo", "puff": "Puff"}
const HAIRC_NAMES: Dictionary = {"preto": "Preto", "castanho_esc": "Castanho escuro", "castanho": "Castanho", "ruivo": "Ruivo",
	"loiro": "Loiro", "mel": "Mel", "grisalho": "Grisalho", "branco": "Branco", "rosa": "Rosa", "azul": "Azul",
	"verde": "Verde", "roxo": "Roxo"}
const BEARDS: Array = [["", "Sem barba"], ["rala", "Rala"], ["cheia", "Cheia"], ["bigode", "Bigode"], ["barbicha", "Barbicha"]]
const GLASSES: Array = [["", "Sem óculos"], ["redondo", "Redondo"], ["quadrado", "Quadrado"], ["escuro", "Escuro"]]
const TOPS: Array = [["camiseta", "Camiseta"], ["camisa", "Camisa"], ["polo", "Polo"], ["moletom", "Moletom"], ["suéter", "Suéter"],
	["blazer", "Blazer"], ["blusa", "Blusa"], ["cardigã", "Cardigã"], ["vestido", "Vestido"], ["casaco", "Casaco"]]
const BOTTOMS: Array = [["calça", "Calça"], ["saia", "Saia"]]
const ACCS: Array = [["", "Nenhum"], ["crachá", "Crachá"], ["fone", "Fone"], ["boné", "Boné"], ["cachecol", "Cachecol"],
	["gravata", "Gravata"], ["relógio", "Relógio"], ["brinco", "Brinco"], ["viseira", "Viseira"]]
const PREVIEW: Array = [["walk", 8, 56, 12.0, false], ["idle", 8, 56, 5.0, false], ["wave", 6, 56, 11.0, false]]
const SCALE: int = 7


## Monta a tela. on_done é chamado ao salvar ou ao voltar.
static func make(on_done: Callable) -> Control:
	var root: Control = Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_STOP
	var st: Dictionary = {"lk": _start_look(), "img": null, "tex": null, "t": 0.0, "row": 0, "flip": false, "rows": {}}
	var veil: ColorRect = ColorRect.new()
	veil.color = Color(0.04, 0.05, 0.08, 0.86)
	veil.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.add_child(veil)

	var center: CenterContainer = CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.add_child(center)
	var panel: PanelContainer = PanelContainer.new()
	panel.add_theme_stylebox_override("panel", _box(PANEL, GOLD, 4))
	panel.custom_minimum_size = Vector2(1180, 740)
	center.add_child(panel)
	var pad: MarginContainer = MarginContainer.new()
	for side in ["left", "right", "top", "bottom"]:
		pad.add_theme_constant_override("margin_" + side, 24)
	panel.add_child(pad)
	var col: VBoxContainer = VBoxContainer.new()
	col.add_theme_constant_override("separation", 14)
	pad.add_child(col)
	col.add_child(_lbl("SEU VISUAL", 32, GOLD, true))

	var body: HBoxContainer = HBoxContainer.new()
	body.add_theme_constant_override("separation", 28)
	body.size_flags_vertical = Control.SIZE_EXPAND_FILL
	col.add_child(body)

	# prévia
	var stage: PanelContainer = PanelContainer.new()
	stage.add_theme_stylebox_override("panel", _box(Color("1d2230"), LINE, 4))
	stage.custom_minimum_size = Vector2(440, 580)
	body.add_child(stage)
	var stage_in: Control = Control.new()
	stage_in.custom_minimum_size = Vector2(432, 572)
	stage.add_child(stage_in)
	var wall: ColorRect = ColorRect.new()
	wall.color = Color("2f3547")
	wall.position = Vector2(0, 0)
	wall.size = Vector2(432, 470)
	stage_in.add_child(wall)
	for i in 6:
		var stripe: ColorRect = ColorRect.new()
		stripe.color = Color("343b4f")
		stripe.position = Vector2(i * 76 + 20, 0)
		stripe.size = Vector2(36, 470)
		stage_in.add_child(stripe)
	var floor_r: ColorRect = ColorRect.new()
	floor_r.color = Color("4a4f5e")
	floor_r.position = Vector2(0, 470)
	floor_r.size = Vector2(432, 8)
	stage_in.add_child(floor_r)
	var floor2: ColorRect = ColorRect.new()
	floor2.color = Color("3a3f4d")
	floor2.position = Vector2(0, 478)
	floor2.size = Vector2(432, 94)
	stage_in.add_child(floor2)
	var shadow: ColorRect = ColorRect.new()
	shadow.color = Color(0, 0, 0, 0.22)
	shadow.size = Vector2(16 * SCALE, 2 * SCALE)
	shadow.position = Vector2(216 - 8 * SCALE, 470 - SCALE)
	stage_in.add_child(shadow)
	var tr: TextureRect = TextureRect.new()
	tr.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	tr.stretch_mode = TextureRect.STRETCH_SCALE
	tr.size = Vector2(56 * SCALE, 72 * SCALE)
	tr.position = Vector2(216 - 28 * SCALE, 470 - 69 * SCALE)
	tr.mouse_filter = Control.MOUSE_FILTER_IGNORE
	stage_in.add_child(tr)
	var hint: Label = _lbl("ANDANDO", 16, MUTED, false)
	hint.position = Vector2(16, 500)
	stage_in.add_child(hint)

	# peças
	var right: VBoxContainer = VBoxContainer.new()
	right.add_theme_constant_override("separation", 6)
	right.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	body.add_child(right)

	var rebuild: Callable = func() -> void:
		var img: Image = BodyGen.build_image(st["lk"], PREVIEW)
		st["img"] = img
		st["tex"] = ImageTexture.create_from_image(img)
		for k in st["rows"]:
			(st["rows"][k] as Callable).call()

	var add_row: Callable = func(title: String, get_v: Callable, step: Callable, swatch: Callable) -> void:
		var h: HBoxContainer = HBoxContainer.new()
		h.add_theme_constant_override("separation", 10)
		right.add_child(h)
		var t: Label = _lbl(title, 16, MUTED, false)
		t.custom_minimum_size = Vector2(170, 0)
		h.add_child(t)
		var prev: Button = _btn("<", INK, 16)
		prev.custom_minimum_size = Vector2(42, 38)
		h.add_child(prev)
		var sw: ColorRect = ColorRect.new()
		sw.custom_minimum_size = Vector2(24, 24)
		sw.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		sw.color = Color(0, 0, 0, 0)
		h.add_child(sw)
		var v: Label = _lbl("", 16, TEXT, true)
		v.custom_minimum_size = Vector2(250, 0)
		v.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		h.add_child(v)
		var nxt: Button = _btn(">", INK, 16)
		nxt.custom_minimum_size = Vector2(42, 38)
		h.add_child(nxt)
		st["rows"][title] = func() -> void:
			v.text = str(get_v.call())
			if swatch.is_valid():
				sw.color = swatch.call()
		prev.pressed.connect(func() -> void:
			step.call(-1)
			_click()
			rebuild.call())
		nxt.pressed.connect(func() -> void:
			step.call(1)
			_click()
			rebuild.call())

	var lk: Dictionary = st["lk"]
	add_row.call("Corpo", func() -> String: return str(BODIES[_body_i(lk)][2]), func(d: int) -> void: _step_body(lk, d), Callable())
	add_row.call("Pele", func() -> String: return "Tom %d" % (int(lk["skin"]) + 1), func(d: int) -> void: lk["skin"] = posmod(int(lk["skin"]) + d, BodyGen.SKINS.size()), func() -> Color: return BodyGen.hexc(BodyGen.SKINS[int(lk["skin"])]))
	add_row.call("Cabelo", func() -> String: return str(HAIR_NAMES.get(lk["hair"], lk["hair"])), func(d: int) -> void: lk["hair"] = _cycle(HAIRS, lk["hair"], d), Callable())
	add_row.call("Cor do cabelo", func() -> String: return str(HAIRC_NAMES.get(lk["hairc"], lk["hairc"])), func(d: int) -> void: lk["hairc"] = _cycle(BodyGen.HAIRC.keys(), lk["hairc"], d), func() -> Color: return BodyGen.hexc(BodyGen.HAIRC[lk["hairc"]]))
	add_row.call("Barba", func() -> String: return _name_of(BEARDS, lk["beard"]), func(d: int) -> void: lk["beard"] = _cycle_pairs(BEARDS, lk["beard"], d), Callable())
	add_row.call("Óculos", func() -> String: return _name_of(GLASSES, lk["glasses"]), func(d: int) -> void: lk["glasses"] = _cycle_pairs(GLASSES, lk["glasses"], d), Callable())
	add_row.call("Roupa de cima", func() -> String: return _name_of(TOPS, lk["top"]), func(d: int) -> void: lk["top"] = _cycle_pairs(TOPS, lk["top"], d), Callable())
	add_row.call("Cor de cima", func() -> String: return "Cor %d" % (BodyGen.CLOTH.find(lk["topc"]) + 1), func(d: int) -> void: lk["topc"] = _cycle(BodyGen.CLOTH, lk["topc"], d), func() -> Color: return BodyGen.hexc(lk["topc"]))
	add_row.call("Roupa de baixo", func() -> String: return _name_of(BOTTOMS, lk["bottom"]), func(d: int) -> void: lk["bottom"] = _cycle_pairs(BOTTOMS, lk["bottom"], d), Callable())
	add_row.call("Cor de baixo", func() -> String: return "Cor %d" % (BodyGen.PANTS.find(lk["pants"]) + 1), func(d: int) -> void: lk["pants"] = _cycle(BodyGen.PANTS, lk["pants"], d), func() -> Color: return BodyGen.hexc(lk["pants"]))
	add_row.call("Sapato", func() -> String: return "Par %d" % (_shoe_i(lk) + 1), func(d: int) -> void: lk["shoes"] = (BodyGen.SHOES[posmod(_shoe_i(lk) + d, BodyGen.SHOES.size())] as Array).duplicate(), func() -> Color: return BodyGen.hexc(lk["shoes"][0]))
	add_row.call("Acessório", func() -> String: return _name_of(ACCS, lk["acc"]), func(d: int) -> void: lk["acc"] = _cycle_pairs(ACCS, lk["acc"], d), Callable())

	var sp: Control = Control.new()
	sp.size_flags_vertical = Control.SIZE_EXPAND_FILL
	right.add_child(sp)
	var bar: HBoxContainer = HBoxContainer.new()
	bar.add_theme_constant_override("separation", 14)
	right.add_child(bar)
	var rnd: Button = _btn("SORTEAR", Color("5a67d8"), 16)
	rnd.custom_minimum_size = Vector2(170, 48)
	bar.add_child(rnd)
	var back: Button = _btn("VOLTAR", Color("3a3f4b"), 16)
	back.custom_minimum_size = Vector2(150, 48)
	bar.add_child(back)
	var ok: Button = _btn("PRONTO", Color("10b981"), 16)
	ok.custom_minimum_size = Vector2(190, 48)
	bar.add_child(ok)
	rnd.pressed.connect(func() -> void:
		_randomize(lk)
		_click()
		rebuild.call())
	back.pressed.connect(func() -> void:
		_click()
		root.queue_free()
		if on_done.is_valid():
			on_done.call())
	ok.pressed.connect(func() -> void:
		save_look(lk)
		Sfx.play("ok")
		root.queue_free()
		if on_done.is_valid():
			on_done.call())

	# animação da prévia: anda (vira de lado a cada volta), para, acena
	var timer: Timer = Timer.new()
	timer.wait_time = 1.0 / 30.0
	timer.autostart = true
	root.add_child(timer)
	var plan: Array = [[0, 2.6, false], [1, 1.6, false], [0, 2.6, true], [2, 1.3, true], [1, 1.2, true]]
	timer.timeout.connect(func() -> void:
		if st["tex"] == null:
			return
		st["t"] = float(st["t"]) + timer.wait_time
		var tot: float = 0.0
		for p in plan:
			tot += float(p[1])
		var tt: float = fmod(float(st["t"]), tot)
		var step: Array = plan[0]
		var acc: float = 0.0
		for p in plan:
			acc += float(p[1])
			if tt < acc:
				step = p
				break
		var row: int = int(step[0])
		var a: Array = PREVIEW[row]
		var f: int = int(float(st["t"]) * float(a[3])) % int(a[1])
		var at: AtlasTexture = AtlasTexture.new()
		at.atlas = st["tex"]
		at.region = Rect2(f * BodyGen.CW, row * BodyGen.CH, 56, 72)
		tr.texture = at
		tr.flip_h = bool(step[2])
		hint.text = ["ANDANDO", "PARADO", "ACENANDO"][row])
	rebuild.call()
	return root


## Visual salvo (ou o padrão do jogador).
static func _start_look() -> Dictionary:
	var lk: Dictionary = BodyGen.look_for("player", {}).duplicate(true)
	lk["id"] = "player"
	for k in ["gait", "hat"]:
		if not lk.has(k):
			lk[k] = ""
	lk["team"] = false
	lk["blush"] = bool(lk.get("blush", false))
	return lk


static func save_look(lk: Dictionary) -> void:
	var out: Dictionary = {}
	for k in ["fem", "skin", "build", "hair", "hairc", "beard", "glasses", "top", "topc", "top2", "bottom", "pants", "legs", "shoes", "acc", "blush"]:
		if lk.has(k):
			out[k] = lk[k]
	G.save["player_look"] = out
	G.write_save()
	BodyGen.forget("player")
	var tree: SceneTree = Engine.get_main_loop() as SceneTree
	if tree:
		for p in tree.get_nodes_in_group("pawns"):
			if (p as Pawn).who == "player":
				(p as Pawn).reload()


static func _randomize(lk: Dictionary) -> void:
	var b: Array = BODIES[randi() % BODIES.size()]
	lk["fem"] = b[0]
	lk["build"] = b[1]
	lk["skin"] = randi() % BodyGen.SKINS.size()
	lk["hair"] = HAIRS[randi() % HAIRS.size()]
	lk["hairc"] = BodyGen.HAIRC.keys()[randi() % BodyGen.HAIRC.size()]
	lk["beard"] = "" if b[0] else BEARDS[randi() % BEARDS.size()][0]
	lk["glasses"] = GLASSES[randi() % GLASSES.size()][0] if randf() < 0.5 else ""
	lk["top"] = TOPS[randi() % TOPS.size()][0]
	lk["topc"] = BodyGen.CLOTH[randi() % BodyGen.CLOTH.size()]
	lk["bottom"] = "saia" if b[0] and randf() < 0.4 else "calça"
	lk["pants"] = BodyGen.PANTS[randi() % BodyGen.PANTS.size()]
	lk["shoes"] = (BodyGen.SHOES[randi() % BodyGen.SHOES.size()] as Array).duplicate()
	lk["acc"] = ACCS[randi() % ACCS.size()][0]


static func _step_body(lk: Dictionary, d: int) -> void:
	var b: Array = BODIES[posmod(_body_i(lk) + d, BODIES.size())]
	lk["fem"] = b[0]
	lk["build"] = b[1]


static func _body_i(lk: Dictionary) -> int:
	for i in BODIES.size():
		if bool(BODIES[i][0]) == bool(lk["fem"]) and int(BODIES[i][1]) == int(lk["build"]):
			return i
	return 1


static func _shoe_i(lk: Dictionary) -> int:
	for i in BodyGen.SHOES.size():
		if BodyGen.SHOES[i][0] == lk["shoes"][0] and BodyGen.SHOES[i][1] == lk["shoes"][1]:
			return i
	return 0


static func _cycle(arr: Array, cur: Variant, d: int) -> Variant:
	var i: int = arr.find(cur)
	return arr[posmod(i + d, arr.size())]


static func _cycle_pairs(arr: Array, cur: Variant, d: int) -> Variant:
	var i: int = 0
	for k in arr.size():
		if arr[k][0] == cur:
			i = k
	return arr[posmod(i + d, arr.size())][0]


static func _name_of(arr: Array, cur: Variant) -> String:
	for p in arr:
		if p[0] == cur:
			return str(p[1])
	return str(cur)


static func _click() -> void:
	Sfx.play("click")


static func _box(bg: Color, border: Color, w: int) -> StyleBoxFlat:
	var s: StyleBoxFlat = StyleBoxFlat.new()
	s.bg_color = bg
	s.border_color = border
	s.set_border_width_all(w)
	s.set_corner_radius_all(0)
	s.shadow_color = Color(0, 0, 0, 0.35)
	s.shadow_size = 0
	s.shadow_offset = Vector2(6, 6)
	return s


static func _lbl(text: String, size: int, c: Color, bold: bool) -> Label:
	var l: Label = Label.new()
	l.text = text
	l.add_theme_font_override("font", Px.bold() if bold else Px.font())
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", c)
	l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	return l


static func _btn(text: String, c: Color, size: int) -> Button:
	var b: Button = Button.new()
	b.text = text
	b.focus_mode = Control.FOCUS_NONE
	b.add_theme_font_override("font", Px.bold())
	b.add_theme_font_size_override("font_size", size)
	b.add_theme_color_override("font_color", Color.WHITE)
	b.add_theme_color_override("font_hover_color", Color.WHITE)
	b.add_theme_color_override("font_pressed_color", Color.WHITE)
	var n: StyleBoxFlat = _box(c, INK, 3)
	n.border_width_bottom = 6
	var h: StyleBoxFlat = _box(c.lightened(0.15), INK, 3)
	h.border_width_bottom = 6
	var p: StyleBoxFlat = _box(c.darkened(0.15), INK, 3)
	p.border_width_top = 6
	p.border_width_bottom = 3
	b.add_theme_stylebox_override("normal", n)
	b.add_theme_stylebox_override("hover", h)
	b.add_theme_stylebox_override("pressed", p)
	return b
