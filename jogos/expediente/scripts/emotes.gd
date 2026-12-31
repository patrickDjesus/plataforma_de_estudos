class_name Emotes
## Desenhos em pixel por cima do boneco: emotes em balão (com pulo de entrada), gota de suor, Zzz,
## vapor do café, objetos na mão (xícara, celular, caixa, bandeja), poeira da corrida.
## Tudo em draw_rect de 1 px no mundo em pixel (o prédio é desenhado em escala 1 e ampliado).

const INK: Color = Color("1b1f2a")
const PAPER: Color = Color("fffdf7")
const PAL: Dictionary = {
	"k": Color("1b1f2a"), "r": Color("e0405a"), "R": Color("9e2440"), "w": Color("ffffff"), "y": Color("f6cf45"),
	"Y": Color("c98f1e"), "b": Color("5aa7f0"), "B": Color("2f5fae"), "c": Color("7a4a2a"), "g": Color("b8bec9"),
	"G": Color("7d8594"), "o": Color("f08c38"), "p": Color("e46fa8"),
}
## ícones 7x7 dentro do balão
const ICONS: Dictionary = {
	"!": ["...r...", "..rrr..", "..rrr..", "..rrr..", "...r...", ".......", "...r..."],
	"?": ["..BBB..", ".BB.BB.", "....BB.", "...BB..", "...B...", ".......", "...B..."],
	"coracao": [".rr.rr.", "rwrrrrr", "rrrrrrr", "rrrrrrr", ".rrrrR.", "..rrR..", "...R..."],
	"raiva": [".r...r.", "rr...rr", "..r.r..", ".......", "..r.r..", "rr...rr", ".r...r."],
	"ideia": ["..yyy..", ".ywyyy.", ".yyyyY.", ".yyyyY.", "..yYY..", "..GgG..", "...G..."],
	"nota": ["..BBBBB", "..B...B", "..B...B", "..B...B", "BBB.BBB", "BBB.BBB", "......."],
	"cafe": [".g..g..", "..g..g.", ".......", "kwwwwk.", "kccckkk", "kwwwwkk", ".kkkk.."],
	"...": [".......", ".......", ".......", "k.k.k..", ".......", ".......", "......."],
	"dinheiro": ["...Y...", ".YYYYY.", "Yy.....", ".YYYY..", ".....yY", ".YYYYY.", "...Y..."],
}
const ZZZ: Array = ["kkk", "..k", ".k.", "kkk"]


## Emote no ar: `at` = ponto em cima da cabeça (local), age = tempo desde que apareceu, left = tempo que falta.
static func draw_emote(ci: CanvasItem, kind: String, at: Vector2, age: float, left: float) -> void:
	at = at.round()
	if kind == "suor":
		_drop(ci, at + Vector2(6, 7 + fmod(age * 6.0, 4.0)), age)
		return
	if kind == "zzz":
		_zzz(ci, at + Vector2(4, 2), age)
		return
	var icon: Array = ICONS.get(kind, ICONS["..."])
	var grow: int = 0
	if age < 0.07 or left < 0.07:
		ci.draw_rect(Rect2(at.x - 1, at.y - 3, 3, 3), PAPER)
		ci.draw_rect(Rect2(at.x - 1, at.y - 3, 3, 3), INK, false, 1.0)
		return
	if age < 0.16:
		grow = 1
	var bob: float = 1.0 if fmod(age, 1.0) > 0.5 else 0.0
	var r: Rect2 = Rect2(at.x - 5 - grow, at.y - 11 - grow - bob, 11 + grow * 2, 10 + grow * 2)
	# balão: borda de tinta com cantos cortados + rabinho
	ci.draw_rect(Rect2(r.position.x + 1, r.position.y - 1, r.size.x - 2, r.size.y + 2), INK)
	ci.draw_rect(Rect2(r.position.x - 1, r.position.y + 1, r.size.x + 2, r.size.y - 2), INK)
	ci.draw_rect(Rect2(r.position.x, r.position.y, r.size.x, r.size.y), INK)
	ci.draw_rect(Rect2(r.position.x + 1, r.position.y, r.size.x - 2, r.size.y), PAPER)
	ci.draw_rect(Rect2(r.position.x, r.position.y + 1, r.size.x, r.size.y - 2), PAPER)
	ci.draw_rect(Rect2(r.position.x + 1, r.end.y - 1, r.size.x - 2, 1), Color("e6e0d0"))
	ci.draw_rect(Rect2(at.x - 1, r.end.y + 1, 3, 1), INK)
	ci.draw_rect(Rect2(at.x, r.end.y, 1, 1), PAPER)
	ci.draw_rect(Rect2(at.x, r.end.y + 2, 1, 1), INK)
	var ox: float = r.position.x + 2 + grow
	var oy: float = r.position.y + 1 + grow
	if kind == "cafe":
		# vapor do ícone sobe
		var ph: int = int(age * 5.0) % 2
		icon = icon.duplicate()
		if ph == 1:
			icon[0] = "..g..g."
			icon[1] = ".g..g.."
	_grid(ci, icon, Vector2(ox, oy), 1)


static func _grid(ci: CanvasItem, rows: Array, o: Vector2, dir: int) -> void:
	for y in rows.size():
		var row: String = rows[y]
		for x in row.length():
			var ch: String = row[x]
			if ch == "." or not PAL.has(ch):
				continue
			var px: float = o.x + (x if dir > 0 else -x)
			ci.draw_rect(Rect2(px, o.y + y, 1, 1), PAL[ch])


static func _drop(ci: CanvasItem, p: Vector2, age: float) -> void:
	var a: float = 1.0 - clampf(fmod(age * 1.5, 1.0) - 0.6, 0.0, 0.4) * 2.0
	var c: Color = Color(PAL["b"], a)
	var d: Color = Color(PAL["B"], a)
	ci.draw_rect(Rect2(p.x, p.y, 1, 1), d)
	ci.draw_rect(Rect2(p.x - 1, p.y + 1, 3, 1), c)
	ci.draw_rect(Rect2(p.x - 1, p.y + 2, 3, 1), c)
	ci.draw_rect(Rect2(p.x, p.y + 3, 1, 1), d)
	ci.draw_rect(Rect2(p.x - 1, p.y + 1, 1, 1), Color(1, 1, 1, a))
	ci.draw_rect(Rect2(p.x - 2, p.y + 1, 1, 2), Color(d, a * 0.8))
	ci.draw_rect(Rect2(p.x + 2, p.y + 1, 1, 2), Color(d, a * 0.8))


static func _zzz(ci: CanvasItem, p: Vector2, age: float) -> void:
	for i in 3:
		var t: float = fmod(age * 0.6 + i / 3.0, 1.0)
		var q: Vector2 = (p + Vector2(t * 8.0 + sin(t * 6.0) * 1.5, -t * 14.0)).round()
		var a: float = 1.0 - maxf(0.0, t - 0.6) * 2.5
		var sc: int = 1 if t < 0.45 else 2
		for y in ZZZ.size():
			for x in 3:
				if ZZZ[y][x] == "k":
					ci.draw_rect(Rect2(q.x + x * sc, q.y + y * sc, sc, sc), Color(Color("2f5fae"), a))


## Vapor do café: 2 fiozinhos que sobem e somem.
static func steam(ci: CanvasItem, p: Vector2, t: float) -> void:
	for i in 2:
		var k: float = fmod(t * 0.9 + i * 0.5, 1.0)
		var q: Vector2 = (p + Vector2(i * 2 + roundf(sin(k * 7.0 + i)), -k * 7.0)).round()
		ci.draw_rect(Rect2(q.x, q.y, 1, 1), Color(1, 1, 1, 0.75 * (1.0 - k)))
		ci.draw_rect(Rect2(q.x, q.y - 1, 1, 1), Color(1, 1, 1, 0.45 * (1.0 - k)))


## Objeto na mão. `h` = mão da frente (local), dir = para onde a pessoa olha.
static func draw_hold(ci: CanvasItem, kind: String, h: Vector2, dir: int, t: float) -> void:
	h = h.round()
	match kind:
		"cup":
			# corpo da xícara à frente da mão; alça presa na mão
			_box(ci, h, dir, 1, -3, 3, 4, Color("f4f1ea"), Color("c9c3b4"))
			_px(ci, h, dir, 1, -3, Color("6b4024"))
			_px(ci, h, dir, 2, -3, Color("8a5a32"))
			_px(ci, h, dir, 3, -3, Color("6b4024"))
			steam(ci, h + Vector2(dir * 2 - 1, -6), t)
		"phone":
			# celular no ouvido (em pé, encostado na cabeça)
			_box(ci, h, dir, -1, -6, 2, 5, Color("2a2c33"), Color("16171c"))
			_px(ci, h, dir, 0, -5, Color("7fc1ff"))
		"phone_flat":
			_box(ci, h, dir, -1, -3, 3, 2, Color("2a2c33"), Color("16171c"))
			_px(ci, h, dir, 0, -3, Color("9ad0ff"))
			_px(ci, h, dir, 1, -3, Color("cfe8ff"))
			if int(t * 3.0) % 2 == 0:
				_px(ci, h, dir, 0, -2, Color("4a9be6"))
		"box":
			_box(ci, h, dir, -10, -8, 10, 8, Color("c8955a"), Color("9a6a3a"))
			for x in range(-9, -1):
				_px(ci, h, dir, x, -5, Color("e8c48a"))
			_px(ci, h, dir, -6, -3, Color("9a6a3a"))
			_px(ci, h, dir, -5, -3, Color("9a6a3a"))
		"tray":
			for x in range(-8, 4):
				_px(ci, h, dir, x, -2, Color("c9ced6"))
				_px(ci, h, dir, x, -1, Color("7d8594"))
			_px(ci, h, dir, -9, -2, Color("7d8594"))
			_px(ci, h, dir, 4, -2, Color("7d8594"))
			for bx in [-7, -3, 1]:
				_box(ci, h, dir, bx, -5, 3, 3, Color("e0a458"), Color("a8692e"))
				_px(ci, h, dir, bx + 1, -5, Color("f6d28a"))
		"paper":
			_box(ci, h, dir, 0, -6, 4, 6, Color("fffdf7"), Color("c9c3b4"))
			for y in [-5, -3]:
				_px(ci, h, dir, 1, y, Color("8a8f98"))
				_px(ci, h, dir, 2, y, Color("8a8f98"))


static func _px(ci: CanvasItem, h: Vector2, dir: int, dx: int, dy: int, c: Color) -> void:
	ci.draw_rect(Rect2(h.x + (dx if dir > 0 else -dx), h.y + dy, 1, 1), c)


## caixinha com contorno de tinta (dx, dy = canto de cima/trás; w x h por dentro)
static func _box(ci: CanvasItem, h: Vector2, dir: int, dx: int, dy: int, w: int, hh: int, fill: Color, shade: Color) -> void:
	for y in range(dy - 1, dy + hh + 1):
		for x in range(dx - 1, dx + w + 1):
			var edge: bool = y == dy - 1 or y == dy + hh or x == dx - 1 or x == dx + w
			var corner: bool = (y == dy - 1 or y == dy + hh) and (x == dx - 1 or x == dx + w)
			if corner:
				continue
			var c: Color = INK if edge else (shade if y == dy + hh - 1 or x == dx else fill)
			_px(ci, h, dir, x, y, c)


## Poeira da corrida: [x, y, idade] em coordenadas do mundo.
static func dust(ci: CanvasItem, puffs: Array, origin: Vector2) -> void:
	for d in puffs:
		var k: float = clampf(float(d[2]) / 0.45, 0.0, 1.0)
		var p: Vector2 = (Vector2(float(d[0]), float(d[1])) - origin).round()
		var c: Color = Color(0.86, 0.82, 0.74, 0.8 * (1.0 - k))
		var s: int = 1 if k < 0.3 else 2
		ci.draw_rect(Rect2(p.x, p.y - s - roundf(k * 3.0), s, s), c)
		ci.draw_rect(Rect2(p.x + float(d[3]) * (1.0 + roundf(k * 3.0)), p.y - 1 - roundf(k * 2.0), 1, 1), c)


## Retrato (UI.avatar) que acompanha a expressão da pessoa enquanto está na tela.
static func live_avatar(tr: TextureRect, key: String) -> void:
	var tm: Timer = Timer.new()
	tm.wait_time = 0.25
	tm.autostart = true
	tr.add_child(tm)
	tr.set_meta("face", str(BodyGen.faces.get(key, "")))
	tm.timeout.connect(func() -> void: _avatar_tick(tr, key))


static func _avatar_tick(tr: TextureRect, key: String) -> void:
	var now: String = str(BodyGen.faces.get(key, ""))
	if now == str(tr.get_meta("face", "")):
		return
	tr.set_meta("face", now)
	var sh: Dictionary = BodyGen.for_person(key)
	var a: Dictionary = sh["meta"]["anims"]["idle"]
	var w: float = float(a["w"])
	var nat: AtlasTexture = AtlasTexture.new()
	nat.atlas = sh["tex"]
	nat.region = Rect2(w * 0.18, float(a["row"]) * BodyGen.CH + 2.0, w * 0.64, w * 0.64)
	tr.texture = BodyGen.face_atlas(key, nat)
