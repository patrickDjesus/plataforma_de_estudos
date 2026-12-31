class_name Street
extends SideScene
## Rua do bairro: tira lateral com fachadas em pixel. Prédio de casa, ponto de ônibus, Café,
## Banca, Biblioteca, Loja, Bar e a praça (feira no sábado, coreto no domingo). Neon à noite, chuva.

const GF: float = 84.0  # altura do térreo
const UF: float = 44.0  # altura de um andar de cima
## prédios: x0, x1, andares de cima, cor da parede
const BLDG: Array = [
	{"id": "casa", "x0": -10.0, "x1": 150.0, "up": 4, "wall": "c9a27a"},
	{"id": "ponto", "x0": 158.0, "x1": 250.0, "up": 1, "wall": "a8b3a0"},
	{"id": "cafe", "x0": 255.0, "x1": 395.0, "up": 2, "wall": "e7c9a0"},
	{"id": "banca", "x0": 400.0, "x1": 485.0, "up": 3, "wall": "9aa7b8"},
	{"id": "biblioteca", "x0": 492.0, "x1": 668.0, "up": 1, "wall": "d8d2c4"},
	{"id": "loja", "x0": 675.0, "x1": 832.0, "up": 3, "wall": "7f93b8"},
	{"id": "bar", "x0": 840.0, "x1": 992.0, "up": 2, "wall": "8a5a48"},
]
const OPEN: Dictionary = {"cafe": [360, 1320], "banca": [360, 1230], "biblioteca": [480, 1290], "loja": [540, 1320], "bar": [1020, 1439]}
const LAMPS: Array = [156.0, 488.0, 836.0, 1060.0, 1240.0]

var weekday: int = 0
var bus: Dictionary = {}
var _bus_cb: Callable


static func is_open(id: String, m: float) -> bool:
	if not OPEN.has(id):
		return true
	var r: Array = OPEN[id]
	return m >= float(r[0]) and m <= float(r[1])


func build_world() -> void:
	left_x = -40.0
	right_x = 1300.0
	cam_y_off = -84.0
	max_walkers = 6
	weekday = Life.weekday() if Life.phase != "eve" else int(Life.data()["eve"].get("wd", 0))
	add_spot("casa", 70.0, 30.0, "Casa")
	add_spot("ponto", 205.0, 40.0, "Ponto de ônibus")
	add_spot("cafe", 362.0, 28.0, "Café")
	add_spot("banca", 442.0, 44.0, "Banca")
	add_spot("biblioteca", 580.0, 30.0, "Biblioteca")
	add_spot("loja", 800.0, 28.0, "Loja")
	add_spot("bar", 958.0, 28.0, "Bar")
	if weekday == 5:
		add_spot("feira", 1150.0, 120.0, "Feira")
	elif weekday == 6:
		add_spot("praca", 1150.0, 90.0, "Praça")


func walker_enters(id: String) -> bool:
	return id in ["cafe", "loja", "bar", "biblioteca"] and is_open(id, clock)


func scene_step(delta: float) -> void:
	_cars_step(delta)
	if not bus.is_empty():
		var bx: float = float(bus["x"])
		var stop: float = 205.0
		if not bus.get("stopped", false) and bx > stop:
			var v: float = maxf(18.0, minf(90.0, (bx - stop) * 1.2))
			bus["x"] = maxf(stop, bx - v * delta)
			if float(bus["x"]) <= stop + 0.5:
				bus["stopped"] = true
				bus["t"] = 1.4
				if _bus_cb.is_valid():
					_bus_cb.call()
		elif bus.get("stopped", false):
			bus["t"] = float(bus["t"]) - delta
			if float(bus["t"]) <= 0.0:
				bus["x"] = float(bus["x"]) - 90.0 * delta
				if float(bus["x"]) < cam.position.x - 400.0:
					bus = {}


## Ônibus chega no ponto; cb roda quando ele para (o jogador "entra").
func bus_arrive(cb: Callable) -> void:
	_bus_cb = cb
	bus = {"x": cam.position.x + float(vp.size.x) / 2.0 + 60.0, "stopped": false, "t": 0.0}


# ---------------------------------------------------------------- desenho

func paint(c: CanvasItem, front: bool) -> void:
	if front:
		_paint_front(c)
		return
	_ground(c)
	for b in BLDG:
		_building(c, b)
	_home_door(c)
	_bus_stop(c)
	_cafe(c)
	_banca(c)
	_library(c)
	_shop(c)
	_bar(c)
	_square(c)
	for x in LAMPS:
		_lamp(c, x)
	for car in cars:
		_car(c, car)


func _paint_front(c: CanvasItem) -> void:
	# poste da frente do ponto e o ônibus (passa na frente da calçada)
	if not bus.is_empty():
		_bus(c, float(bus["x"]))
	# poças na chuva
	if weather == "chuva":
		for x in [60.0, 300.0, 520.0, 760.0, 1010.0, 1200.0]:
			box(c, x - 14, 1, 28, 2, Color(0.7, 0.8, 0.95, 0.35))
			box(c, x - 9, 3, 18, 1, Color(0.7, 0.8, 0.95, 0.25))


func _ground(c: CanvasItem) -> void:
	var x0: float = left_x - 500.0
	var w: float = right_x - left_x + 1000.0
	box(c, x0, -4, w, 9, Color("b9b4aa"))
	for x in range(int(x0), int(x0 + w), 16):
		box(c, x, -4, 1, 9, Color("a39e94"))
	box(c, x0, -4, w, 1, Color("d6d1c6"))
	box(c, x0, 5, w, 3, Color("8d887f"))
	box(c, x0, 8, w, 34, Color("4a4f5c") if weather != "chuva" else Color("3c4150"))
	for x in range(int(x0), int(x0 + w), 28):
		box(c, x, 24, 14, 2, Color("e8d27a"))
	box(c, x0, 42, w, 4, Color("8d887f"))
	box(c, x0, 46, w, 400, Color("5a4636"))
	# faixa de pedestre na frente da praça
	for k in 6:
		box(c, 1010 + k * 8, 10, 5, 30, Color("e5e7eb"))


func _wall_y(b: Dictionary) -> float:
	return -4.0 - GF - float(b["up"]) * UF


func _building(c: CanvasItem, b: Dictionary) -> void:
	var x0: float = float(b["x0"])
	var x1: float = float(b["x1"])
	var wall: Color = Color(str(b["wall"]))
	var top: float = _wall_y(b)
	box(c, x0, top, x1 - x0, -4.0 - top, wall)
	# tijolinho / textura
	for y in range(int(top) + 3, -4, 6):
		box(c, x0, y, x1 - x0, 1, wall.darkened(0.07))
		var off: int = 0 if (y / 6) % 2 == 0 else 8
		for x in range(int(x0) + off, int(x1), 16):
			box(c, x, y - 5, 1, 5, wall.darkened(0.05))
	box(c, x0, top, 2, -4.0 - top, wall.lightened(0.12))
	box(c, x1 - 2, top, 2, -4.0 - top, wall.darkened(0.2))
	# andares de cima: janelas
	var nup: int = int(b["up"])
	for f in nup:
		var fy0: float = -4.0 - GF - (f + 1) * UF
		box(c, x0, fy0 + UF - 2, x1 - x0, 2, wall.darkened(0.18))
		var nw: int = maxi(1, int((x1 - x0) / 46.0))
		for k in nw:
			var wx: float = x0 + (x1 - x0) * (k + 0.5) / nw - 9.0
			_window(c, wx, fy0 + 10, 18, 22, _lit(b, f, k))
	# telhado
	box(c, x0 - 3, top - 4, x1 - x0 + 6, 4, wall.darkened(0.35))
	box(c, x0 - 3, top - 4, x1 - x0 + 6, 1, wall.lightened(0.1))
	if str(b["id"]) in ["casa", "loja"]:
		box(c, x0 + 14, top - 20, 22, 16, Color("9aa3ad"))
		box(c, x0 + 14, top - 20, 22, 2, Color("c7cdd4"))
		for k in 3:
			box(c, x0 + 17 + k * 7, top - 17, 3, 11, Color("6b7280"))
	if str(b["id"]) == "banca":
		# antena de TV
		box(c, x1 - 20, top - 24, 1, 20, Color("6b7280"))
		box(c, x1 - 26, top - 20, 13, 1, Color("6b7280"))
		box(c, x1 - 24, top - 15, 9, 1, Color("6b7280"))
	# divisa do térreo
	box(c, x0, -4.0 - GF - 2, x1 - x0, 3, wall.darkened(0.3))


func _lit(b: Dictionary, f: int, k: int) -> bool:
	var h: int = abs(hash(str(b["id"]) + str(f) + str(k) + str(weekday)))
	return h % 100 < 62


func _window(c: CanvasItem, x: float, y: float, w: float, h: float, lit: bool) -> void:
	var cs: Array = sky_colors()
	box(c, x - 2, y - 2, w + 4, h + 4, Color("3a3f48"))
	var glass: Color = (cs[1] as Color).lerp(cs[0], 0.4)
	if lit and night_k() > 0.2:
		glass = Color("ffd98a").lerp(glass, 0.25)
	box(c, x, y, w, h, glass)
	box(c, x + floor(w / 2.0) - 1, y, 2, h, Color("3a3f48"))
	box(c, x, y + 8, w, 1, Color("3a3f48"))
	c.draw_line(Vector2(x + 3, y + h - 2), Vector2(x + 8, y + 2), Color(1, 1, 1, 0.22))
	box(c, x - 3, y + h + 2, w + 6, 2, Color("e5e7eb"))
	# cortina
	box(c, x, y, 4, h, Color(0.9, 0.85, 0.75, 0.5))


func _door(c: CanvasItem, x: float, w: float, h: float, col: Color, glass: bool = false) -> void:
	box(c, x - w / 2.0 - 2, -4.0 - h - 2, w + 4, h + 2, Color("2b2f36"))
	box(c, x - w / 2.0, -4.0 - h, w, h, col)
	if glass:
		box(c, x - w / 2.0 + 2, -4.0 - h + 2, w - 4, h - 10, Color("9ec5dd"))
		c.draw_line(Vector2(x - w / 2.0 + 4, -10), Vector2(x - w / 2.0 + 9, -4.0 - h + 5), Color(1, 1, 1, 0.3))
	else:
		box(c, x - w / 2.0 + 3, -4.0 - h + 4, w - 6, h / 2.0 - 6, col.lightened(0.12))
		box(c, x - w / 2.0 + 3, -4.0 - h / 2.0 + 2, w - 6, h / 2.0 - 8, col.lightened(0.12))
	box(c, x + w / 2.0 - 5, -4.0 - h / 2.0, 2, 3, Color("fbbf24"))


func _home_door(c: CanvasItem) -> void:
	_door(c, 70.0, 22.0, 40.0, Color("6b4a32"), true)
	plate(c, 70.0, -66.0, "ED. AURORA", Color("374151"), Color("f5e6c8"))
	box(c, 88, -36, 6, 9, Color("4b5563"))
	box(c, 89, -34, 4, 1, Color("9ca3af"))
	box(c, 89, -31, 4, 1, Color("9ca3af"))
	# vitrines de baixo: caixas de correio e plantas
	box(c, 8, -30, 28, 18, Color("6b7280"))
	for k in 3:
		box(c, 10 + k * 9, -28, 7, 6, Color("9ca3af"))
	disc(c, Vector2(120, -14), 8, Color("2a5e33"))
	disc(c, Vector2(119, -16), 6, Color("3f8f4a"))
	box(c, 113, -10, 14, 6, Color("9a6b4a"))


func _bus_stop(c: CanvasItem) -> void:
	var x: float = 205.0
	box(c, x - 34, -60, 68, 4, Color("1f2937"))
	box(c, x - 34, -60, 68, 1, Color("4b5563"))
	box(c, x - 32, -56, 2, 52, Color("6b7280"))
	box(c, x + 30, -56, 2, 52, Color("6b7280"))
	box(c, x - 30, -54, 58, 30, Color(0.62, 0.77, 0.87, 0.55))
	# mapa de linha no vidro
	box(c, x - 26, -50, 22, 14, Color("f8fafc"))
	box(c, x - 24, -44, 18, 1, Color("ef4444"))
	box(c, x - 24, -40, 12, 1, Color("3b82f6"))
	# banco
	box(c, x - 18, -16, 36, 3, Color("8a5a35"))
	box(c, x - 16, -13, 2, 9, Color("374151"))
	box(c, x + 14, -13, 2, 9, Color("374151"))
	# placa
	box(c, x + 40, -74, 2, 70, Color("4b5563"))
	box(c, x + 34, -82, 14, 12, Color("2563eb"))
	box(c, x + 37, -79, 8, 5, Color("f8fafc"))
	box(c, x + 38, -74, 2, 1, Color("1f2937"))
	box(c, x + 42, -74, 2, 1, Color("1f2937"))


func _cafe(c: CanvasItem) -> void:
	var x0: float = 255.0
	var x1: float = 395.0
	# vitrine com mesinhas
	box(c, x0 + 8, -58, 82, 42, Color("3a2a20"))
	box(c, x0 + 10, -56, 78, 38, Color("f3e3c3").lerp(Color("ffd98a"), night_k() * 0.5))
	for k in 3:
		var tx: float = x0 + 22 + k * 25
		box(c, tx - 7, -30, 14, 2, Color("6b4a32"))
		box(c, tx - 1, -28, 2, 10, Color("6b4a32"))
		box(c, tx - 3, -34, 4, 4, Color("f8fafc"))
	box(c, x0 + 10, -56, 78, 3, Color("b45309"))
	box(c, x0 + 6, -16, 86, 3, Color("6b4a32"))
	_door(c, 362.0, 22.0, 46.0, Color("7c2d12"), true)
	# toldo listrado com babado
	var ax0: float = x0 + 2
	var aw: float = x1 - x0 - 4
	for k in int(aw / 8.0):
		box(c, ax0 + k * 8, -72, 8, 10, Color("dc2626") if k % 2 == 0 else Color("fef3c7"))
		disc(c, Vector2(ax0 + k * 8 + 4, -62), 3, Color("dc2626") if k % 2 == 0 else Color("fef3c7"))
	box(c, ax0, -73, aw, 2, Color("7f1d1d"))
	plate(c, 325.0, -88.0, "CAFÉ DA ESQUINA", Color("3a2a20"), Color("fcd9a8"))
	# lousa na calçada
	box(c, 300, -22, 14, 18, Color("1f2937"))
	box(c, 299, -23, 16, 1, Color("8a5a35"))
	box(c, 302, -19, 9, 1, Color("f8fafc"))
	box(c, 302, -15, 6, 1, Color("fde68a"))
	box(c, 302, -11, 8, 1, Color("f8fafc"))
	if not is_open("cafe", clock):
		_closed(c, 362.0)


func _banca(c: CanvasItem) -> void:
	var x: float = 442.0
	box(c, x - 34, -54, 68, 50, Color("166534"))
	box(c, x - 38, -60, 76, 6, Color("14532d"))
	box(c, x - 38, -60, 76, 1, Color("4ade80"))
	box(c, x - 30, -50, 60, 32, Color("fef9c3").lerp(Color("ffd98a"), night_k() * 0.4))
	var cols: Array = [Color("ef4444"), Color("3b82f6"), Color("f59e0b"), Color("10b981"), Color("8b5cf6"), Color("ec4899")]
	for k in 12:
		var mx: float = x - 28 + (k % 6) * 10
		var my: float = -48 + (k / 6) * 15
		box(c, mx, my, 8, 12, cols[(k + weekday) % cols.size()])
		box(c, mx + 1, my + 2, 6, 2, Color(1, 1, 1, 0.7))
	box(c, x - 34, -16, 68, 12, Color("15803d"))
	plate(c, x, -74.0, "BANCA", Color("14532d"), Color("fef08a"))
	if not is_open("banca", clock):
		_closed(c, x)


func _library(c: CanvasItem) -> void:
	var x0: float = 492.0
	var x1: float = 668.0
	var stone: Color = Color("e7e2d6")
	box(c, x0, -68, x1 - x0, 64, stone)
	for k in 5:
		var cx: float = x0 + 14 + k * 37
		if absf(cx - 580.0) < 20.0:
			continue
		box(c, cx - 5, -62, 10, 54, Color("f5f2ea"))
		box(c, cx - 7, -64, 14, 3, Color("cfc8b6"))
		box(c, cx - 7, -10, 14, 3, Color("cfc8b6"))
		box(c, cx + 3, -60, 1, 50, Color("cfc8b6"))
	# janelas altas
	for wx in [528.0, 632.0]:
		box(c, wx - 9, -56, 18, 36, Color("3a3f48"))
		box(c, wx - 7, -54, 14, 32, Color("bcd5e6").lerp(Color("ffd98a"), night_k() * 0.7))
		disc(c, Vector2(wx, -54), 7, Color("3a3f48"))
		disc(c, Vector2(wx, -54), 5, Color("bcd5e6").lerp(Color("ffd98a"), night_k() * 0.7))
		box(c, wx - 7, -42, 14, 1, Color("3a3f48"))
	# porta em arco
	box(c, 568, -40, 24, 36, Color("5b3a22"))
	disc(c, Vector2(580, -40), 12, Color("5b3a22"))
	box(c, 579, -48, 2, 44, Color("3b2414"))
	box(c, 584, -24, 2, 3, Color("fbbf24"))
	# frontão
	var pts: PackedVector2Array = PackedVector2Array([Vector2(x0 - 4, -68), Vector2(x1 + 4, -68), Vector2(580, -92)])
	c.draw_colored_polygon(pts, Color("d6cfbf"))
	box(c, x0 - 4, -69, x1 - x0 + 8, 2, Color("b8b09c"))
	text_c(c, 580.0, -73.0, "BIBLIOTECA", Color("6b5d45"), 8, true)
	# degraus
	box(c, 560, -8, 40, 4, Color("cfc8b6"))
	box(c, 556, -5, 48, 2, Color("b8b09c"))
	if not is_open("biblioteca", clock):
		_closed(c, 580.0)


func _shop(c: CanvasItem) -> void:
	var x0: float = 675.0
	box(c, x0 + 8, -60, 98, 48, Color("1e293b"))
	box(c, x0 + 10, -58, 94, 44, Color("dbeafe").lerp(Color("bfdbfe"), night_k()))
	# manequim com roupa do dia
	var shirt: Color = [Color("ef4444"), Color("10b981"), Color("8b5cf6"), Color("f59e0b"), Color("3b82f6"), Color("ec4899"), Color("14b8a6")][weekday % 7]
	for k in 2:
		var mx: float = x0 + 30 + k * 34
		disc(c, Vector2(mx, -46), 4, Color("e5e7eb"))
		box(c, mx - 6, -41, 12, 14, shirt if k == 0 else Color("374151"))
		box(c, mx - 4, -27, 3, 10, Color("1f2937"))
		box(c, mx + 1, -27, 3, 10, Color("1f2937"))
		box(c, mx - 6, -17, 12, 2, Color("9ca3af"))
	# monitor e fone na prateleira
	box(c, x0 + 80, -46, 18, 12, Color("111827"))
	box(c, x0 + 82, -44, 14, 8, Color("38bdf8"))
	box(c, x0 + 88, -34, 2, 4, Color("111827"))
	box(c, x0 + 8, -14, 98, 3, Color("334155"))
	_door(c, 800.0, 22.0, 46.0, Color("334155"), true)
	plate(c, 754.0, -80.0, "LOJA DO BAIRRO", Color("1e3a8a"), Color("bfdbfe"))
	box(c, x0 + 108, -66, 40, 6, Color("1e40af"))
	if not is_open("loja", clock):
		_closed(c, 800.0)


func _bar(c: CanvasItem) -> void:
	var x0: float = 840.0
	box(c, x0 + 6, -56, 90, 40, Color("2a1a12"))
	box(c, x0 + 8, -54, 86, 36, Color("7c4a2a").lerp(Color("ffb35c"), night_k() * 0.6))
	# garrafas no balcão
	for k in 9:
		var bx: float = x0 + 14 + k * 9
		box(c, bx, -50, 4, 9, [Color("16a34a"), Color("b45309"), Color("7c3aed")][k % 3])
		box(c, bx + 1, -53, 2, 3, Color("d4d4d4"))
	box(c, x0 + 8, -30, 86, 4, Color("3b2414"))
	_door(c, 958.0, 22.0, 46.0, Color("3b2414"), false)
	plate(c, 900.0, -80.0, "BAR DO ZÉ", Color("450a0a"), Color("fecaca"))
	# mesas na calçada
	for tx in [870.0, 920.0]:
		box(c, tx - 9, -16, 18, 2, Color("b91c1c"))
		box(c, tx - 1, -14, 2, 10, Color("7f1d1d"))
		box(c, tx - 15, -10, 5, 6, Color("dc2626"))
		box(c, tx + 10, -10, 5, 6, Color("dc2626"))
	# varal de lâmpadas
	for k in 18:
		var lx: float = x0 + 4 + k * 8.5
		var sag: float = sin(float(k % 9) / 8.0 * PI) * 5.0
		box(c, lx, -66 + sag, 2, 2, Color("78350f"))
	if not is_open("bar", clock):
		_closed(c, 958.0)


func _closed(c: CanvasItem, x: float) -> void:
	box(c, x - 13, -34, 26, 9, Color("fef2f2"))
	box(c, x - 13, -34, 26, 1, Color("b91c1c"))
	text_c(c, x, -27.0, "FECHADO", Color("b91c1c"))


func _square(c: CanvasItem) -> void:
	# canteiro e árvores da praça
	box(c, 1002, -6, 270, 4, Color("5a8a3c"))
	for tx in [1030.0, 1265.0]:
		_tree(c, tx)
	if weekday == 5:
		# feira: barracas com toldo
		var tops: Array = [Color("dc2626"), Color("16a34a"), Color("f59e0b")]
		var goods: Array = [[Color("ef4444"), Color("f97316")], [Color("22c55e"), Color("84cc16")], [Color("fde047"), Color("a16207")]]
		for k in 3:
			var bx: float = 1085.0 + k * 62.0
			box(c, bx - 26, -52, 52, 6, tops[k])
			for s in 6:
				box(c, bx - 26 + s * 9, -46, 5, 3, (tops[k] as Color).lightened(0.4))
			box(c, bx - 24, -46, 2, 42, Color("78716c"))
			box(c, bx + 22, -46, 2, 42, Color("78716c"))
			box(c, bx - 24, -22, 48, 4, Color("a16207"))
			for g in 8:
				disc(c, Vector2(bx - 20 + g * 6, -25), 2, goods[k][g % 2])
			box(c, bx - 22, -18, 44, 14, Color("e7e5e4"))
		plate(c, 1150.0, -72.0, "FEIRA DE SÁBADO", Color("166534"), Color("fef9c3"))
	elif weekday == 6:
		# coreto e pipoqueiro
		var cx: float = 1130.0
		box(c, cx - 40, -10, 80, 6, Color("e7e5e4"))
		for k in 5:
			box(c, cx - 36 + k * 18, -54, 2, 44, Color("f5f5f4"))
		var roof: PackedVector2Array = PackedVector2Array([Vector2(cx - 46, -54), Vector2(cx + 46, -54), Vector2(cx, -76)])
		c.draw_colored_polygon(roof, Color("b91c1c"))
		box(c, cx - 46, -55, 92, 2, Color("7f1d1d"))
		var px: float = 1210.0
		box(c, px - 12, -30, 24, 22, Color("dc2626"))
		box(c, px - 10, -42, 20, 12, Color(1, 1, 1, 0.75))
		for k in 6:
			disc(c, Vector2(px - 7 + k * 3, -36 - (k % 2) * 2), 2, Color("fef3c7"))
		box(c, px - 13, -44, 26, 2, Color("7f1d1d"))
		disc(c, Vector2(px - 8, -5), 3, Color("111827"))
		disc(c, Vector2(px + 8, -5), 3, Color("111827"))
		plate(c, 1150.0, -92.0, "PRAÇA DO BAIRRO", Color("1e3a8a"), Color("dbeafe"))
	else:
		# fonte e banco
		box(c, 1130, -16, 36, 12, Color("9ca3af"))
		box(c, 1132, -14, 32, 4, Color("60a5fa"))
		box(c, 1146, -30, 4, 16, Color("9ca3af"))
		var t: float = Time.get_ticks_msec() / 300.0
		for k in 3:
			box(c, 1147 + (k - 1) * 4, -34 + int(t + k) % 4, 2, 2, Color("93c5fd"))
		box(c, 1190, -14, 28, 3, Color("8a5a35"))
		box(c, 1190, -20, 28, 2, Color("8a5a35"))
		box(c, 1192, -11, 2, 7, Color("374151"))
		box(c, 1214, -11, 2, 7, Color("374151"))


func _tree(c: CanvasItem, x: float) -> void:
	box(c, x - 2, -30, 4, 26, Color("6b4a32"))
	var leaf: Color = Color("3f8f4a")
	var leaf2: Color = Color("2a5e33")
	var pts: Array = [[0, -44, 14], [-11, -35, 10], [11, -36, 10], [0, -57, 10], [-7, -50, 9], [8, -50, 9]]
	for q in pts:
		disc(c, Vector2(x + q[0], q[1]), float(q[2]), leaf2)
	for q in pts:
		disc(c, Vector2(x + q[0] - 1, q[1] - 1), float(q[2]) - 2, leaf)
	disc(c, Vector2(x - 5, -52), 4, leaf.lightened(0.18))


func _lamp(c: CanvasItem, x: float) -> void:
	box(c, x - 1, -74, 2, 70, Color("374151"))
	box(c, x - 1, -74, 11, 2, Color("374151"))
	box(c, x + 6, -72, 7, 3, Color("fde68a") if night_k() > 0.15 else Color("9ca3af"))
	box(c, x - 3, -6, 6, 2, Color("374151"))


func _car(c: CanvasItem, car: Dictionary) -> void:
	var x: float = round(float(car["x"]))
	var right: bool = float(car["v"]) > 0
	var y: float = 22.0 if int(car["lane"]) == 1 else 37.0
	var col: Color = car["c"]
	var isbus: bool = car["bus"]
	var w: float = 62.0 if isbus else 34.0
	var h: float = 20.0 if isbus else 9.0
	box(c, x - w / 2, y - 1, w, 2, Color(0, 0, 0, 0.25))
	box(c, x - w / 2, y - h - 4, w, h, col)
	if isbus:
		for k in 5:
			box(c, x - w / 2 + 4 + k * 11, y - h - 1, 9, 7, Color("bfdbfe"))
	else:
		box(c, x - 10, y - h - 11, 20, 8, col)
		box(c, x - 8, y - h - 9, 7, 5, Color("bfdbfe"))
		box(c, x + 1, y - h - 9, 7, 5, Color("bfdbfe"))
	box(c, x - w / 2, y - h - 4, w, 1, col.lightened(0.3))
	var fx2: float = x + (w / 2 - 2 if right else -w / 2)
	box(c, fx2, y - h + 1, 2, 2, Color("fef08a"))
	for k in [-1, 1]:
		disc(c, Vector2(x + k * (w / 2 - 7), y - 3), 3, Color("111827"))


func _bus(c: CanvasItem, x: float) -> void:
	var y: float = 20.0
	box(c, x - 44, y - 1, 88, 2, Color(0, 0, 0, 0.3))
	box(c, x - 44, y - 30, 88, 28, Color("f59e0b"))
	box(c, x - 44, y - 30, 88, 2, Color("fcd34d"))
	box(c, x - 44, y - 10, 88, 3, Color("b45309"))
	for k in 6:
		box(c, x - 38 + k * 13, y - 26, 10, 10, Color("bfdbfe"))
	box(c, x - 44, y - 26, 6, 14, Color("1f2937"))
	text(c, x - 36, y - 13, "LINHA 7 · CENTRO", Color("1f2937"))
	for k in [-1, 1]:
		disc(c, Vector2(x + k * 30, y - 3), 4, Color("111827"))
		box(c, x + k * 30 - 1, y - 4, 2, 2, Color("9ca3af"))
	box(c, x - 45, y - 20, 2, 3, Color("fef08a"))


# ---------------------------------------------------------------- luzes da noite

func paint_lights(c: CanvasItem, k: float) -> void:
	if k <= 0.02:
		return
	for b in BLDG:
		var x0: float = float(b["x0"])
		var x1: float = float(b["x1"])
		for f in int(b["up"]):
			var fy0: float = -4.0 - GF - (f + 1) * UF
			var nw: int = maxi(1, int((x1 - x0) / 46.0))
			for j in nw:
				if _lit(b, f, j):
					var wx: float = x0 + (x1 - x0) * (j + 0.5) / nw - 9.0
					box(c, wx, fy0 + 10, 18, 22, Color(1.0, 0.8, 0.45, 0.45 * k))
					halo(c, Vector2(wx + 9, fy0 + 21), 13, Color("ffcf7a"), k * 0.8)
	# postes
	for x in LAMPS:
		halo(c, Vector2(x + 9, -70), 10, Color("fde68a"), k * 1.4)
		cone(c, x + 9, -69.0, -2.0, 6.0, 44.0, Color("ffe7a3"), k)
		box(c, x - 14, -4, 46, 3, Color(1, 0.9, 0.6, 0.12 * k))
	var t: float = Time.get_ticks_msec() / 1000.0
	# vitrines acesas
	if is_open("cafe", clock):
		box(c, 265, -56, 78, 38, Color(1, 0.75, 0.4, 0.22 * k))
		halo(c, Vector2(304, -38), 36, Color("ffb35c"), k)
		# neon da xícara
		var on: float = 1.0 if int(t * 1.3) % 9 != 0 else 0.4
		_neon_cup(c, 380.0, -88.0, Color(1.0, 0.45, 0.7), k * on)
	if is_open("banca", clock):
		halo(c, Vector2(442, -34), 30, Color("fff3c4"), k)
	if is_open("biblioteca", clock):
		for wx in [528.0, 632.0]:
			box(c, wx - 7, -54, 14, 32, Color(1, 0.8, 0.45, 0.4 * k))
			halo(c, Vector2(wx, -40), 22, Color("ffcf7a"), k)
	if is_open("loja", clock):
		box(c, 685, -58, 94, 44, Color(0.6, 0.8, 1.0, 0.18 * k))
		halo(c, Vector2(754, -86), 30, Color("60a5fa"), k * (0.8 + 0.2 * sin(t * 3.0)))
		box(c, 707, -79, 94, 12, Color(0.4, 0.6, 1.0, 0.25 * k))
	if is_open("bar", clock):
		var flick: float = 1.0 if randf() > 0.03 else 0.2
		box(c, 860, -78, 82, 12, Color(1.0, 0.3, 0.3, 0.35 * k * flick))
		halo(c, Vector2(900, -72), 34, Color("ff5a5a"), k * flick)
		halo(c, Vector2(895, -36), 40, Color("ffb35c"), k)
		for j in 18:
			var lx: float = 844.0 + j * 8.5
			var sag: float = sin(float(j % 9) / 8.0 * PI) * 5.0
			var cols: Array = [Color("fde047"), Color("f472b6"), Color("60a5fa"), Color("4ade80")]
			var cc: Color = cols[j % 4]
			var on2: float = 0.6 + 0.4 * sin(t * 2.0 + j)
			box(c, lx, -66 + sag, 2, 2, Color(cc, k * on2))
			disc(c, Vector2(lx + 1, -65 + sag), 3, Color(cc, 0.12 * k * on2))
	# entrada do prédio de casa
	halo(c, Vector2(70, -48), 18, Color("fff3c4"), k)
	if not bus.is_empty():
		var bx: float = float(bus["x"])
		box(c, bx - 38, -6, 78, 10, Color(1, 0.95, 0.7, 0.2 * k))
		cone(c, bx - 60, 6.0, 14.0, 4.0, 30.0, Color("fef08a"), k)
	for car in cars:
		var cx: float = float(car["x"])
		var right: bool = float(car["v"]) > 0
		var y: float = 22.0 if int(car["lane"]) == 1 else 37.0
		halo(c, Vector2(cx + (20.0 if right else -20.0), y - 7), 8, Color("fef08a"), k)


func _neon_cup(c: CanvasItem, x: float, y: float, col: Color, k: float) -> void:
	# xícara com vapor, em tubo de neon
	box(c, x - 6, y, 12, 1, Color(col, k))
	box(c, x - 6, y, 1, 8, Color(col, k))
	box(c, x + 5, y, 1, 8, Color(col, k))
	box(c, x - 5, y + 8, 10, 1, Color(col, k))
	box(c, x + 6, y + 2, 3, 1, Color(col, k))
	box(c, x + 8, y + 2, 1, 4, Color(col, k))
	box(c, x + 6, y + 5, 3, 1, Color(col, k))
	for s in 2:
		box(c, x - 3 + s * 4, y - 6, 1, 4, Color(col, k * 0.8))
	halo(c, Vector2(x, y + 3), 14, col, k)
