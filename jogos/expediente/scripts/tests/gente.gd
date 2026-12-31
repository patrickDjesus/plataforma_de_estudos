extends RefCounted
## Vitrine da leva D: todas as ações, emotes, rostos, jeitos de andar, roupas da estação e o criador.
## --test=gente  (fotos em --shots)

var layer: CanvasLayer
var world: Node2D
var main: Node


func run(m: Node, _arg: String) -> void:
	main = m
	BodyGen.sync_build = _arg == "sync"
	await main._wait(20)
	layer = CanvasLayer.new()
	layer.layer = 20
	main.add_child(layer)
	var bg: ColorRect = ColorRect.new()
	bg.color = Color("2b3140")
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	layer.add_child(bg)
	world = Node2D.new()
	world.scale = Vector2(3, 3)
	world.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	layer.add_child(world)
	await _page_acts()
	await _page_emotes()
	await _page_faces()
	await _page_seasons()
	await _page_creator()
	print("GENTE OK")


func _clear() -> void:
	for c in world.get_children():
		c.queue_free()
	await main._wait(2)


func _label(text: String, x: float, y: float) -> void:
	var l: Label = Label.new()
	l.text = text
	l.add_theme_font_override("font", Px.font())
	l.add_theme_font_size_override("font_size", 8)
	l.add_theme_color_override("font_color", Color("cbd5e1"))
	l.position = Vector2(x, y)
	world.add_child(l)


func _floor(y: float) -> void:
	var r: ColorRect = ColorRect.new()
	r.color = Color("4a4f5e")
	r.position = Vector2(0, y + 1)
	r.size = Vector2(540, 3)
	world.add_child(r)


func _prop(name: String, x: float, y: float, flip: bool = false) -> void:
	var s: Sprite2D = Sprite2D.new()
	s.texture = load("res://sprites/%s.png" % name)
	s.centered = false
	s.flip_h = flip
	s.position = Vector2(round(x - s.texture.get_width() / 2.0), round(y - s.texture.get_height() + 3.0))
	world.add_child(s)


func _pawn(pid: String, x: float, y: float, anim: String) -> Pawn:
	var p: Pawn = Pawn.new()
	p.setup(pid)
	p.position = Vector2(x, y)
	world.add_child(p)
	if anim != "":
		p.force = anim
	return p


func _wait_acts(ps: Array) -> void:
	for i in 400:
		var ok: bool = true
		for p in ps:
			if (p as Pawn)._tex_acts == null:
				ok = false
		if ok:
			return
		await main._wait(3)


const PEOPLE: Array = ["lucia", "jorge", "carla", "player", "x01", "x02", "x03", "x04", "x05", "x06", "x07", "x08", "x09"]


func _page_acts() -> void:
	await _clear()
	var stand: Array = ["sip", "phone", "phone_look", "stretch", "cheer", "clap", "point", "carry", "carry_idle", "angry",
		"listen", "laugh", "tap_foot", "watch", "cross"]
	var seat: Array = ["sit_idle", "think", "type_fast", "sip_sit", "stretch_sit", "doze", "cheer_sit", "clap_sit", "phone_sit", "phone_look_sit", "sofa"]
	var ps: Array = []
	var i: int = 0
	for a in stand:
		var col: int = i % 8
		var row: int = i / 8
		var x: float = 34 + col * 64
		var y: float = 78 + row * 92
		_floor(y)
		var p: Pawn = _pawn(PEOPLE[i % PEOPLE.size()], x, y, a)
		if a == "carry_idle":
			p.hold = "tray"
		ps.append(p)
		_label(a, x - 26, y + 6)
		i += 1
	i = 0
	for a in seat:
		var col2: int = i % 6
		var x2: float = 40 + col2 * 88
		var y2: float = 258 if i < 6 else 258
		if i >= 6:
			x2 = 40 + (i - 6) * 88 + 44
			y2 = 258 + 0
		ps.append(null)
		i += 1
	# sentados: duas fileiras
	i = 0
	for a in seat:
		var x3: float = 30 + (i % 6) * 88
		var y3: float = 200 + (i / 6) * 0
		if i >= 6:
			continue
		_floor(y3 + 80)
		i += 1
	ps = ps.filter(func(q: Variant) -> bool: return q != null)
	await _wait_acts(ps)
	await main._wait(10)
	await main._shot("gente_acoes_em_pe")
	await main._wait(7)
	await main._shot("gente_acoes_em_pe_b")
	await _clear()
	ps = []
	i = 0
	for a in seat:
		var x4: float = 40 + (i % 6) * 88
		var y4: float = 90 + (i / 6) * 120
		_floor(y4)
		if a != "sofa":
			_prop("prop_desk%d" % (i % 3), x4 - 17, y4)
			_prop("prop_chair", x4 - 17, y4)
		else:
			_prop("prop_sofa", x4 - 10, y4)
		var p2: Pawn = _pawn(PEOPLE[(i + 3) % PEOPLE.size()], x4, y4, a)
		p2.sitting = true
		ps.append(p2)
		_label(a, x4 - 30, y4 + 6)
		i += 1
	await _wait_acts(ps)
	await main._wait(10)
	await main._shot("gente_acoes_sentado")
	await main._wait(9)
	await main._shot("gente_acoes_sentado_b")


func _page_emotes() -> void:
	await _clear()
	var kinds: Array = ["!", "?", "coracao", "raiva", "suor", "ideia", "zzz", "nota", "cafe", "...", "dinheiro"]
	var i: int = 0
	for k in kinds:
		var x: float = 30 + (i % 8) * 64
		var y: float = 80 + (i / 8) * 90
		_floor(y)
		var p: Pawn = _pawn(PEOPLE[i % PEOPLE.size()], x, y, "idle")
		p.emote(k, 999.0)
		_label(k, x - 26, y + 6)
		i += 1
	var faces: Array = ["", "feliz", "bravo", "triste", "surpreso", "cansado", "rindo"]
	for j in faces.size():
		var x2: float = 30 + j * 64
		var y2: float = 260
		_floor(y2)
		var q: Pawn = _pawn(["x03", "carla", "x05", "lucia", "x08", "x02", "player"][j], x2, y2, "idle")
		q.set_face(str(faces[j]))
		_label(str(faces[j]) if faces[j] != "" else "normal", x2 - 26, y2 + 6)
	await main._wait(30)
	await main._shot("gente_emotes_rostos")
	await main._wait(40)
	await main._shot("gente_emotes_rostos_b")


func _page_faces() -> void:
	await _clear()
	world.scale = Vector2(6, 6)
	var faces: Array = ["", "feliz", "bravo", "triste", "surpreso", "cansado", "rindo"]
	var who: Array = ["player", "x05", "julia"]
	for r in who.size():
		for j in faces.size():
			var x: float = 22 + j * 36
			var y: float = 52 + r * 50
			var q: Pawn = _pawn(str(who[r]), x, y, "idle")
			q.set_face(str(faces[j]))
	await main._wait(20)
	await main._shot("gente_rostos_zoom")
	# retrato da conversa com expressão
	await _clear()
	world.scale = Vector2(3, 3)
	var row: HBoxContainer = HBoxContainer.new()
	row.position = Vector2(40, 40)
	row.add_theme_constant_override("separation", 16)
	layer.add_child(row)
	for who2 in ["lucia", "player", "x05"]:
		for f in faces:
			BodyGen.faces[who2] = str(f)
			var av: Control = UI.avatar(who2, 64)
			for tm in av.find_children("*", "Timer", true, false):
				(tm as Node).free()
			row.add_child(av)
		BodyGen.faces.erase(who2)
	await main._wait(10)
	await main._shot("gente_retratos")
	row.queue_free()


func _page_seasons() -> void:
	await _clear()
	var tags: Array = ["", "verao", "inverno", "natal", "sexta", "inverno+natal"]
	var i: int = 0
	for t in tags:
		BodyGen.season_override = str(t)
		for j in 8:
			var x: float = 14 + j * 21 + (i % 3) * 180
			var y: float = 80 + (i / 3) * 120
			_floor(y)
			_pawn(["x01", "x02", "x03", "x04", "x06", "x07", "x09", "x11"][j], x, y, "idle")
		_label(str(t) if t != "" else "normal", 14 + (i % 3) * 180, 80 + (i / 3) * 120 + 6)
		i += 1
	BodyGen.season_override = ""
	# jeitos de andar
	await main._wait(20)
	await main._shot("gente_estacoes")
	await _clear()
	var gaits: Array = ["", "velho", "apressado", "relaxado", "ansioso", "solto"]
	for g in gaits.size():
		var key: String = "gait_demo_%d" % g
		var lk: Dictionary = BodyGen.look_for(key, {})
		lk["gait"] = gaits[g]
		var x2: float = 40 + g * 84
		_floor(120)
		var p: Pawn = _pawn(key, x2, 120, "walk")
		_label(str(gaits[g]) if gaits[g] != "" else "normal", x2 - 26, 126)
		var r: Pawn = _pawn(key, x2, 240, "")
		r.running = true
		r.force = "run"
		_floor(240)
	await main._wait(20)
	await main._shot("gente_andar")
	await main._wait(5)
	await main._shot("gente_andar_b")


func _page_creator() -> void:
	await _clear()
	var done: Array = [false]
	var c: Control = CharacterCreator.make(func() -> void: done[0] = true)
	layer.add_child(c)
	await main._wait(20)
	await main._shot("gente_criador")
	# troca algumas peças pelos botões e salva
	var btns: Array = c.find_children("*", "Button", true, false)
	for b in btns:
		if (b as Button).text == ">":
			(b as Button).pressed.emit()
			await main._wait(1)
	await main._wait(25)
	await main._shot("gente_criador_b")
	for b in btns:
		if (b as Button).text == "PRONTO":
			(b as Button).pressed.emit()
	await main._wait(5)
	print("PLAYER_LOOK ", G.save.get("player_look", {}))
	print("CRIADOR FECHOU ", done[0])
