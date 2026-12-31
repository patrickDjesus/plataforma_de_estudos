class_name Scenery
extends RefCounted
## Cenografia desenhada em código para o BuildingDraw (leva K): fachada por porte (tijolo com toldo,
## concreto com marquise e placa vertical, vidro espelhado com pórtico), parede e piso por tipo de
## andar (cozinha, oficina, depósito, servidores, diretoria, copa, reunião, frente, dados) e detalhes
## de uso (tomada, extintor, placa de saída, ar-condicionado, marcas no rodapé).


static func _disc(ci: CanvasItem, c: Vector2, r: float, col: Color) -> void:
	for dy in range(-int(r), int(r) + 1):
		var hw: float = floor(sqrt(max(0.0, r * r - dy * dy)))
		ci.draw_rect(Rect2(c.x - hw, c.y + dy, hw * 2 + 1, 1), col)


static func brand(o: Office) -> Color:
	return G.COMPANIES.get(o.company, {}).get("color", Color("3b82f6"))


static func brand2(o: Office) -> Color:
	return G.COMPANIES.get(o.company, {}).get("color2", Color("1d4ed8"))


# ---------------------------------------------------------------- fachada

static func facade(ci: CanvasItem, o: Office, top_y: float, out: Color) -> void:
	var h: float = -top_y + 14.0
	var y0: float = top_y - 10.0
	for side in [-1, 1]:
		var x0: float = -o.WALL if side < 0 else o.W
		match o.size_id:
			"pequena":
				_brick(ci, o, x0, y0, o.WALL, h, out)
			"media":
				_concrete(ci, o, x0, y0, o.WALL, h, out, side)
			_:
				_glass(ci, o, x0, y0, o.WALL, h, out, side)
	# entrada no térreo
	match o.size_id:
		"pequena":
			_awning(ci, o, -o.WALL, -1.0, out)
			_awning(ci, o, o.W + o.WALL, 1.0, out)
		"media":
			_marquee(ci, o, -o.WALL, -1.0, out)
			_marquee(ci, o, o.W + o.WALL, 1.0, out)
			_vsign(ci, o, top_y, out)
		_:
			_portico(ci, o, -o.WALL, -1.0, out)
			_portico(ci, o, o.W + o.WALL, 1.0, out)


static func _brick(ci: CanvasItem, o: Office, x0: float, y0: float, w: float, h: float, out: Color) -> void:
	var base: Color = Color("a8573c").lerp(brand(o), 0.12)
	ci.draw_rect(Rect2(x0, y0, w, h), base.darkened(0.25) * out)  # argamassa
	var row: int = 0
	var y: float = y0
	while y < y0 + h:
		var off: float = 0.0 if row % 2 == 0 else -3.0
		var x: float = x0 + off
		var k: int = row
		while x < x0 + w:
			var bx0: float = max(x, x0)
			var bx1: float = min(x + 5.0, x0 + w)
			if bx1 > bx0:
				var c: Color = base.lerp(base.darkened(0.15), float((k * 7 + row * 3) % 5) / 5.0)
				ci.draw_rect(Rect2(bx0, y, bx1 - bx0, 2), c * out)
				ci.draw_rect(Rect2(bx0, y, bx1 - bx0, 1), c.lightened(0.08) * out)
			x += 6.0
			k += 1
		y += 3.0
		row += 1
	ci.draw_rect(Rect2(x0, y0, 1, h), base.lightened(0.15) * out)


static func _concrete(ci: CanvasItem, o: Office, x0: float, y0: float, w: float, h: float, out: Color, side: int) -> void:
	var base: Color = Color("b9bcc0").lerp(brand(o), 0.06)
	ci.draw_rect(Rect2(x0, y0, w, h), base * out)
	for i in o.n_floors:
		var y: float = o.fy(i)
		ci.draw_rect(Rect2(x0, y - 50, w, 1), base.darkened(0.12) * out)
		ci.draw_rect(Rect2(x0, y + 5, w, 7), base.darkened(0.08) * out)
		ci.draw_rect(Rect2(x0, y + 5, w, 1), base.lightened(0.15) * out)
		# furinhos de forma do concreto
		for k in 2:
			ci.draw_rect(Rect2(x0 + 3 + k * 6, y - 74, 1, 1), base.darkened(0.2) * out)
			ci.draw_rect(Rect2(x0 + 3 + k * 6, y - 26, 1, 1), base.darkened(0.2) * out)
	# faixa da marca
	var sx: float = x0 + (w - 4.0 if side < 0 else 1.0)
	ci.draw_rect(Rect2(sx, y0, 3, h), brand(o).darkened(0.1) * out)
	ci.draw_rect(Rect2(x0 if side < 0 else x0 + w - 1, y0, 1, h), base.lightened(0.2) * out)


static func _glass(ci: CanvasItem, o: Office, x0: float, y0: float, w: float, h: float, out: Color, side: int) -> void:
	var cs: Array = o.sky_colors()
	var top: Color = (cs[0] as Color).darkened(0.25).lerp(brand(o), 0.12)
	var bot: Color = (cs[1] as Color).darkened(0.35).lerp(brand(o), 0.12)
	var bands: int = 24
	for b in bands:
		var t: float = float(b) / float(bands - 1)
		var yy: float = y0 + floor(h * b / bands)
		ci.draw_rect(Rect2(x0, yy, w, ceil(h / bands) + 1), top.lerp(bot, t))
	# reflexo diagonal
	var gl: float = fposmod(o.minute * 1.5, h + 60.0) - 30.0
	for k in int(w):
		ci.draw_rect(Rect2(x0 + k, y0 + gl + k * 1.5, 1, 10), Color(1, 1, 1, 0.12))
	# caixilhos
	var mull: Color = Color("2b3342")
	for mx in [0.0, round(w / 2.0), w - 1.0]:
		ci.draw_rect(Rect2(x0 + mx, y0, 1, h), mull)
	for i in o.n_floors:
		var y: float = o.fy(i)
		ci.draw_rect(Rect2(x0, y + 5, w, 2), mull)
		ci.draw_rect(Rect2(x0, y - 46, w, 1), mull.lightened(0.15))
		# sala acesa por trás do vidro, de noite
		var nt: float = WorldLight.night(o)
		if nt > 0.2 and o.power and float(o.lights[i]) > 0.5:
			ci.draw_rect(Rect2(x0 + 2, y - 40, w - 4, 30), Color(1, 0.86, 0.55, 0.18 * nt))


static func _awning(ci: CanvasItem, o: Office, wx: float, d: float, out: Color) -> void:
	var c: Color = brand(o)
	var w: float = 30.0
	var ytop: float = -78.0
	for k in int(w / 4.0):
		var col: Color = (c if k % 2 == 0 else Color("f8f4ec")) * out
		var x: float = wx + d * (k * 4.0) + (0.0 if d > 0 else -4.0)
		var drop: float = round(k * 1.2)
		ci.draw_rect(Rect2(x, ytop + drop, 4, 6), col)
		# barra recortada
		ci.draw_rect(Rect2(x, ytop + drop + 6, 4, 3), col.darkened(0.08))
		ci.draw_rect(Rect2(x + 1, ytop + drop + 9, 2, 1), col.darkened(0.08))
	var tipx: float = wx + d * w
	ci.draw_rect(Rect2(min(wx, tipx), ytop - 1, w, 1), c.darkened(0.4) * out)
	ci.draw_rect(Rect2(tipx - (1.0 if d > 0 else 0.0), ytop + 7, 1, 2), Color("4b5563") * out)
	# braço de ferro
	for k in 8:
		ci.draw_rect(Rect2(wx + d * (k * 3.0) - (1.0 if d < 0 else 0.0), ytop + 14 - k, 1, 1), Color("374151") * out)


static func _marquee(ci: CanvasItem, o: Office, wx: float, d: float, out: Color) -> void:
	var w: float = 36.0
	var x: float = wx if d > 0 else wx - w
	var y: float = -80.0
	ci.draw_rect(Rect2(x, y, w, 5), Color("9ca3af") * out)
	ci.draw_rect(Rect2(x, y, w, 1), Color("d1d5db") * out)
	ci.draw_rect(Rect2(x, y + 5, w, 1), Color("4b5563") * out)
	ci.draw_rect(Rect2(x, y + 2, w, 1), brand(o) * out)
	# luzinhas embaixo da marquise
	for k in 4:
		ci.draw_rect(Rect2(x + 4 + k * 9, y + 6, 2, 1), Color("fff1c4") if WorldLight.night(o) > 0.2 else Color("e5e7eb") * out)


static func _vsign(ci: CanvasItem, o: Office, top_y: float, out: Color) -> void:
	# placa vertical na parede esquerda, com as letras do nome
	var name: String = str(G.COMPANIES.get(o.company, {}).get("name", "")).to_upper().split(" ")[0]
	name = name.substr(0, 7)
	var n: int = name.length()
	var h: float = n * 9.0 + 6.0
	var x: float = -o.WALL - 13.0
	var y: float = max(top_y + 20.0, -h - 120.0)
	var lit: float = WorldLight.night(o)
	ci.draw_rect(Rect2(x, y, 12, h), brand2(o).darkened(0.2) * out)
	ci.draw_rect(Rect2(x, y, 12, 1), brand(o).lightened(0.3) * out)
	ci.draw_rect(Rect2(x + 12, y + 4, 1, 2), Color("4b5563") * out)
	ci.draw_rect(Rect2(x + 12, y + h - 6, 1, 2), Color("4b5563") * out)
	for k in n:
		var ch: String = name[k]
		var cw: float = Px.text_w(ch, Px.FS, true)
		var col: Color = Color(1, 1, 1).lerp(Color("fff7c2"), lit) if lit > 0.2 else Color(1, 1, 1) * out
		ci.draw_string(Px.bold(), Vector2(x + round(6 - cw / 2.0), y + 10 + k * 9), ch, HORIZONTAL_ALIGNMENT_LEFT, -1, Px.FS, col)


static func _portico(ci: CanvasItem, o: Office, wx: float, d: float, out: Color) -> void:
	var w: float = 22.0
	var x: float = wx if d > 0 else wx - w
	var c: Color = Color("4b5563")
	ci.draw_rect(Rect2(x, -92, w, 6), brand2(o) * out)
	ci.draw_rect(Rect2(x, -92, w, 1), brand(o).lightened(0.3) * out)
	var px: float = wx + d * (w - 3.0) - (0.0 if d > 0 else 3.0)
	ci.draw_rect(Rect2(px, -86, 3, 82), c * out)
	ci.draw_rect(Rect2(px, -86, 1, 82), c.lightened(0.3) * out)
	ci.draw_rect(Rect2(px - 2, -6, 7, 2), c.darkened(0.2) * out)
	# vidro do pórtico
	ci.draw_rect(Rect2(min(wx, px) + (3.0 if d < 0 else 0.0), -86, w - 3.0, 4), Color(0.75, 0.85, 0.95, 0.35))


static func roof_extra(ci: CanvasItem, o: Office, top_y: float, out: Color) -> void:
	match o.size_id:
		"pequena":
			# platibanda de tijolo com cornija
			var base: Color = Color("a8573c").lerp(brand(o), 0.12)
			ci.draw_rect(Rect2(-o.WALL - 2, top_y - 19, o.W + o.WALL * 2 + 4, 6), base * out)
			for x in range(int(-o.WALL - 2), int(o.W + o.WALL + 2), 6):
				ci.draw_rect(Rect2(x, top_y - 16, 1, 3), base.darkened(0.25) * out)
			ci.draw_rect(Rect2(-o.WALL - 3, top_y - 20, o.W + o.WALL * 2 + 6, 2), Color("e8dcc8") * out)
		"grande":
			# coroa de vidro e heliponto
			ci.draw_rect(Rect2(o.W * 0.25, top_y - 22, o.W * 0.5, 9), Color("6b8fb3") * out)
			for x in range(int(o.W * 0.25), int(o.W * 0.75), 8):
				ci.draw_rect(Rect2(x, top_y - 22, 1, 9), Color("2b3342"))
			ci.draw_rect(Rect2(o.W * 0.25, top_y - 23, o.W * 0.5, 1), Color("c7d6e6") * out)


# ---------------------------------------------------------------- parede por tipo de andar

static func wall_decor(ci: CanvasItem, o: Office, i: int, y: float, kind: String) -> void:
	var iw: float = o.W - o.LIFT_W
	var ceil_y: float = y - o.FH + 12.0
	var fl: Dictionary = o.floors[i]
	var wall: Color = fl["wall"]
	match kind:
		"cozinha":
			# azulejo branco até em cima, faixa colorida
			var tile: Color = Color("eef2f0")
			ci.draw_rect(Rect2(0, y - 64, iw, 60), tile)
			for x in range(0, int(iw), 6):
				ci.draw_rect(Rect2(x, y - 64, 1, 60), tile.darkened(0.07))
			for yy in range(int(y - 64), int(y - 4), 6):
				ci.draw_rect(Rect2(0, yy, iw, 1), tile.darkened(0.07))
			ci.draw_rect(Rect2(0, y - 46, iw, 3), brand(o).lightened(0.2))
		"oficina":
			# meia parede cinza com faixa zebrada
			ci.draw_rect(Rect2(0, y - 12, iw, 3), Color("1f2937"))
			for x in range(0, int(iw), 8):
				ci.draw_rect(Rect2(x, y - 12, 4, 3), Color("facc15"))
		"deposito":
			# blocos de concreto aparentes
			for yy in range(int(ceil_y + 6), int(y - 28), 8):
				var off: int = 0 if (int(yy) / 8) % 2 == 0 else 8
				for x in range(-off, int(iw), 16):
					ci.draw_rect(Rect2(max(0, x), yy, 1, 8), wall.darkened(0.08))
				ci.draw_rect(Rect2(0, yy, iw, 1), wall.darkened(0.08))
		"servidores":
			# painéis azulados e calha de cabos no teto
			for x in range(0, int(iw), 24):
				ci.draw_rect(Rect2(x, ceil_y + 5, 1, y - ceil_y - 34), wall.lightened(0.08))
			ci.draw_rect(Rect2(0, ceil_y + 9, iw, 3), Color("4b5563"))
			ci.draw_rect(Rect2(0, ceil_y + 12, iw, 1), Color("1f2937"))
			var cab: Array = [Color("3b82f6"), Color("f59e0b"), Color("22c55e"), Color("ef4444")]
			for x in range(10, int(iw) - 10, 46):
				for k in 3:
					var c: Color = cab[(x / 46 + k) % 4]
					for s in 8:
						ci.draw_rect(Rect2(x + k * 3 + (s / 3), ceil_y + 13 + s, 1, 1), c)
			ci.draw_rect(Rect2(0, y - 28, iw, 1), Color("38bdf8").darkened(0.3))
		"diretoria":
			# lambri de madeira e friso de papel de parede
			ci.draw_rect(Rect2(0, y - 30, iw, 26), Color("7b4a2c"))
			for x in range(0, int(iw), 20):
				ci.draw_rect(Rect2(x + 2, y - 27, 16, 20), Color("8a5634"))
				ci.draw_rect(Rect2(x + 2, y - 27, 16, 1), Color("a06a42"))
			ci.draw_rect(Rect2(0, y - 31, iw, 2), Color("d4a537"))
			for x in range(0, int(iw), 8):
				ci.draw_rect(Rect2(x + 2, ceil_y + 12, 3, 3), wall.darkened(0.12))
				ci.draw_rect(Rect2(x + 3, ceil_y + 13, 1, 1), Color("d4a537"))
			ci.draw_rect(Rect2(0, ceil_y + 17, iw, 1), Color("d4a537"))
		"copa":
			# meia parede de azulejo colorido
			for x in range(0, int(iw), 8):
				var c2: Color = brand(o).lightened(0.55) if (x / 8) % 2 == 0 else Color("fbf7ef")
				ci.draw_rect(Rect2(x, y - 28, 8, 8), c2)
				ci.draw_rect(Rect2(x, y - 20, 8, 8), Color("fbf7ef") if (x / 8) % 2 == 0 else brand(o).lightened(0.55))
		"reuniao":
			ci.draw_rect(Rect2(0, y - 31, iw, 1), wall.darkened(0.2))
		"frente":
			ci.draw_rect(Rect2(0, y - 31, iw, 2), brand(o).lightened(0.1))
		"dados":
			# cabos subindo pela parede
			ci.draw_rect(Rect2(iw - 70, ceil_y + 5, 2, y - ceil_y - 34), Color("6b7280").darkened(0.2))
			ci.draw_rect(Rect2(iw - 67, ceil_y + 5, 1, y - ceil_y - 34), Color("3b82f6").darkened(0.2))


## Piso por tipo (desenhado depois do piso normal).
static func floor_decor(ci: CanvasItem, o: Office, i: int, y: float, kind: String) -> void:
	var iw: float = o.W - o.LIFT_W
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash(o.company) + i * 31
	match kind:
		"servidores":
			# piso elevado gradeado
			for x in range(0, int(iw), 12):
				for k in 3:
					ci.draw_rect(Rect2(x + 3 + k * 3, y - 2, 1, 1), Color("1f2430"))
		"oficina":
			for k in 3:
				var ox: float = rng.randf_range(30.0, iw - 40.0)
				ci.draw_rect(Rect2(ox, y - 3, 12, 2), Color(0.08, 0.08, 0.1, 0.55))
				ci.draw_rect(Rect2(ox + 2, y - 1, 7, 1), Color(0.08, 0.08, 0.1, 0.45))
		"deposito":
			ci.draw_rect(Rect2(0, y - 4, iw, 1), Color("facc15"))
			for x in range(0, int(iw), 40):
				ci.draw_rect(Rect2(x, y - 3, 1, 8), Color("facc15").darkened(0.2))
		"diretoria":
			# tapete persa
			var rx: float = iw * 0.35
			var rw: float = iw * 0.4
			ci.draw_rect(Rect2(rx, y - 4, rw, 3), Color("8b1e2d"))
			ci.draw_rect(Rect2(rx, y - 4, rw, 1), Color("d4a537"))
			for x in range(int(rx) + 3, int(rx + rw) - 3, 6):
				ci.draw_rect(Rect2(x, y - 2, 2, 1), Color("1e3a5f"))
		"cozinha":
			# piso xadrez
			for x in range(0, int(iw), 6):
				if (x / 6) % 2 == 0:
					ci.draw_rect(Rect2(x, y - 4, 6, 4), Color("e7e2d6"))
					ci.draw_rect(Rect2(x + 6, y, 6, 5), Color("e7e2d6"))
		"frente":
			if o.company == "padaria" or o.company == "burger":
				for k in 6:
					ci.draw_rect(Rect2(rng.randf_range(10.0, iw - 20.0), y - 3, 1, 1), Color(1, 1, 1, 0.7))


# ---------------------------------------------------------------- objetos de parede (itens do layout)

static func wall_item(ci: CanvasItem, o: Office, it: Dictionary, y: float) -> void:
	if not it.has("x"):
		return
	var x: float = round(float(it["x"]))
	match str(it["t"]):
		"hood":
			# coifa sobre o fogão
			ci.draw_rect(Rect2(x - 24, y - 70, 48, 8), Color("b8c0c8"))
			ci.draw_rect(Rect2(x - 20, y - 76, 40, 6), Color("c9d0d6"))
			ci.draw_rect(Rect2(x - 7, y - 92, 14, 16), Color("aeb6bf"))
			ci.draw_rect(Rect2(x - 24, y - 62, 48, 1), Color("6b7280"))
			ci.draw_rect(Rect2(x - 20, y - 76, 40, 1), Color("eef2f5"))
			for k in 6:
				ci.draw_rect(Rect2(x - 18 + k * 7, y - 66, 4, 1), Color("6b7280"))
		"pans":
			# barra de panelas penduradas
			ci.draw_rect(Rect2(x - 22, y - 78, 44, 1), Color("6b7280"))
			var cs: Array = [Color("9ca3af"), Color("b45309"), Color("374151"), Color("9ca3af")]
			for k in 4:
				var px: float = x - 18 + k * 12
				ci.draw_rect(Rect2(px + 3, y - 77, 1, 4), Color("4b5563"))
				ci.draw_rect(Rect2(px, y - 73, 8, 7), cs[k])
				ci.draw_rect(Rect2(px, y - 73, 8, 1), (cs[k] as Color).lightened(0.3))
		"menu":
			# lousa de preços
			ci.draw_rect(Rect2(x - 22, y - 80, 44, 28), Color("7b4a2c"))
			ci.draw_rect(Rect2(x - 20, y - 78, 40, 24), Color("26322b"))
			ci.draw_string(Px.font(), Vector2(x - 17, y - 71), "MENU", HORIZONTAL_ALIGNMENT_LEFT, -1, Px.FS, Color("f8fafc"))
			for k in 3:
				ci.draw_rect(Rect2(x - 17, y - 66 + k * 4, 18 - k * 3, 1), Color(1, 1, 1, 0.7))
				ci.draw_rect(Rect2(x + 9, y - 66 + k * 4, 7, 1), Color("fde68a"))
		"pegboard":
			ci.draw_rect(Rect2(x - 30, y - 80, 60, 30), Color("b98a52"))
			ci.draw_rect(Rect2(x - 30, y - 80, 60, 1), Color("d9a86a"))
			for yy in range(int(y - 77), int(y - 51), 4):
				for xx in range(int(x - 27), int(x + 28), 4):
					ci.draw_rect(Rect2(xx, yy, 1, 1), Color("7a5530"))
			# chave, martelo, alicate, serrote
			ci.draw_rect(Rect2(x - 24, y - 76, 2, 16), Color("9ca3af"))
			ci.draw_rect(Rect2(x - 26, y - 77, 6, 3), Color("9ca3af"))
			ci.draw_rect(Rect2(x - 14, y - 74, 2, 18), Color("8a5634"))
			ci.draw_rect(Rect2(x - 18, y - 76, 10, 4), Color("4b5563"))
			ci.draw_rect(Rect2(x - 2, y - 76, 2, 14), Color("ef4444"))
			ci.draw_rect(Rect2(x + 2, y - 76, 2, 14), Color("ef4444"))
			ci.draw_rect(Rect2(x + 10, y - 76, 14, 7), Color("cbd5e1"))
			ci.draw_rect(Rect2(x + 10, y - 69, 14, 1), Color("64748b"))
			ci.draw_rect(Rect2(x + 22, y - 76, 4, 10), Color("8a5634"))
		"frame":
			# quadro emoldurado (paisagem)
			ci.draw_rect(Rect2(x - 16, y - 80, 32, 24), Color("b8862b"))
			ci.draw_rect(Rect2(x - 14, y - 78, 28, 20), Color("9cc9e8"))
			ci.draw_rect(Rect2(x - 14, y - 66, 28, 8), Color("4c8a4f"))
			ci.draw_rect(Rect2(x - 8, y - 72, 10, 6), Color("6c9e70"))
			_disc(ci, Vector2(x + 7, y - 73), 2, Color("fde68a"))
			ci.draw_rect(Rect2(x - 16, y - 80, 32, 1), Color("e8c45a"))
		"portrait":
			ci.draw_rect(Rect2(x - 9, y - 82, 18, 24), Color("4a2e1d"))
			ci.draw_rect(Rect2(x - 7, y - 80, 14, 20), Color("2f3d4f"))
			_disc(ci, Vector2(x, y - 73), 3, Color("e0b48a"))
			ci.draw_rect(Rect2(x - 5, y - 68, 10, 8), Color("111827"))
			ci.draw_rect(Rect2(x - 1, y - 68, 2, 4), Color("e5e7eb"))
		"mural":
			# quadro de cortiça com recados
			ci.draw_rect(Rect2(x - 22, y - 80, 44, 28), Color("8a5634"))
			ci.draw_rect(Rect2(x - 20, y - 78, 40, 24), Color("c79a62"))
			var notes: Array = [Color("fde047"), Color("f9a8d4"), Color("86efac"), Color("93c5fd"), Color("ffffff")]
			for k in 6:
				var nx: float = x - 18 + (k % 3) * 13 + (k * 5) % 3
				var ny: float = y - 76 + (k / 3) * 11 + (k * 3) % 2
				ci.draw_rect(Rect2(nx, ny, 9, 8), notes[k % 5])
				ci.draw_rect(Rect2(nx + 1, ny + 3, 6, 1), Color(0, 0, 0, 0.25))
				ci.draw_rect(Rect2(nx + 4, ny, 1, 1), Color("ef4444"))
		"glass":
			# divisória de vidro da sala de reunião
			ci.draw_rect(Rect2(x - 1, y - 86, 3, 82), Color("6b7280"))
			ci.draw_rect(Rect2(x + 2, y - 86, 26, 82), Color(0.72, 0.86, 0.95, 0.25))
			ci.draw_rect(Rect2(x + 2, y - 86, 26, 2), Color("6b7280"))
			ci.draw_rect(Rect2(x + 6, y - 80, 1, 30), Color(1, 1, 1, 0.4))
			ci.draw_rect(Rect2(x + 9, y - 76, 1, 18), Color(1, 1, 1, 0.3))
			ci.draw_rect(Rect2(x + 2, y - 46, 26, 2), Color(1, 1, 1, 0.35))
		"rolldoor":
			# porta de enrolar do depósito
			ci.draw_rect(Rect2(x - 26, y - 76, 52, 72), Color("8f969e"))
			for yy in range(int(y - 76), int(y - 4), 3):
				ci.draw_rect(Rect2(x - 26, yy, 52, 1), Color("6b7178"))
			ci.draw_rect(Rect2(x - 28, y - 80, 56, 5), Color("4b5563"))
			ci.draw_rect(Rect2(x - 4, y - 10, 8, 2), Color("374151"))
		"wallscreen":
			# painel grande de dados na parede (a tela é pintada pelo ScreenFx)
			pass


# ---------------------------------------------------------------- detalhes de uso

static func details(ci: CanvasItem, o: Office, i: int, y: float, kind: String) -> void:
	var iw: float = o.W - o.LIFT_W
	var ceil_y: float = y - o.FH + 12.0
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash(o.company) * 13 + i * 977
	var wall2: Color = o.floors[i]["wall2"]
	# placa SAÍDA perto do elevador (a luz verde é somada pelo GlowDraw)
	var ex: float = iw - 22.0
	ci.draw_rect(Rect2(ex - 8, ceil_y + 16, 16, 7), Color("166534"))
	ci.draw_rect(Rect2(ex - 7, ceil_y + 17, 14, 5), Color("22c55e"))
	ci.draw_rect(Rect2(ex - 5, ceil_y + 19, 4, 1), Color("ecfdf5"))
	ci.draw_rect(Rect2(ex + 1, ceil_y + 18, 1, 3), Color("ecfdf5"))
	ci.draw_rect(Rect2(ex + 2, ceil_y + 19, 2, 1), Color("ecfdf5"))
	# extintor
	var fx: float = iw - 10.0
	ci.draw_rect(Rect2(fx - 2, y - 34, 5, 10), Color("dc2626"))
	ci.draw_rect(Rect2(fx - 2, y - 34, 1, 10), Color("f87171"))
	ci.draw_rect(Rect2(fx - 1, y - 37, 3, 3), Color("1f2937"))
	ci.draw_rect(Rect2(fx + 2, y - 36, 2, 1), Color("1f2937"))
	ci.draw_rect(Rect2(fx - 3, y - 40, 7, 2), Color("dc2626").darkened(0.2))
	# tomadas e interruptor
	for k in 2:
		var tx: float = rng.randf_range(20.0, iw - 60.0)
		ci.draw_rect(Rect2(tx, y - 14, 4, 5), Color("f3f4f6"))
		ci.draw_rect(Rect2(tx + 1, y - 12, 1, 1), Color("4b5563"))
		ci.draw_rect(Rect2(tx + 2, y - 12, 1, 1), Color("4b5563"))
	ci.draw_rect(Rect2(iw - 46, y - 44, 3, 5), Color("f3f4f6"))
	ci.draw_rect(Rect2(iw - 45, y - 43, 1, 2), Color("9ca3af"))
	# marcas no rodapé
	for k in 5:
		var mx: float = rng.randf_range(4.0, iw - 20.0)
		ci.draw_rect(Rect2(mx, y - 6 - rng.randi() % 2, rng.randf_range(2.0, 6.0), 1), wall2.darkened(0.3))
	# ar-condicionado (a aleta mexe no BackFx)
	if kind != "frente" and kind != "deposito":
		var ax: float = o.ac_x(i)
		ci.draw_rect(Rect2(ax - 14, ceil_y + 8, 28, 9), Color("f1f5f9"))
		ci.draw_rect(Rect2(ax - 14, ceil_y + 8, 28, 1), Color("ffffff"))
		ci.draw_rect(Rect2(ax - 14, ceil_y + 16, 28, 1), Color("94a3b8"))
		ci.draw_rect(Rect2(ax + 9, ceil_y + 10, 2, 1), Color("22c55e"))
	# farinha na padaria / óleo na cozinha
	if kind == "cozinha" or (o.company == "padaria" and i == 0):
		for k in 8:
			ci.draw_rect(Rect2(rng.randf_range(10.0, iw - 40.0), y - 3 + rng.randi() % 2, 2, 1), Color(1, 1, 1, 0.6))
