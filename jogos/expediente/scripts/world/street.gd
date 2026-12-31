class_name StreetDraw
extends Node2D
## A rua na frente do prédio (z 1): carros que respeitam o semáforo e o carro da frente,
## ônibus que para no ponto, motos, poças com reflexo na chuva.

const CYCLE: float = 14.0  # semáforo: verde 7 s, amarelo 2 s, vermelho 5 s
const GREEN: float = 7.0
const YELLOW: float = 2.0
const LANE_Y: Array = [37.0, 22.0]  # faixa 0 (de baixo, vai para a direita) e 1 (perto da calçada, vai para a esquerda)
const CAR_COLS: Array = ["ef4444", "f59e0b", "3b82f6", "e5e7eb", "10b981", "1f2937", "a855f7", "f97316", "64748b"]

var office: Office
var t_light: float = 0.0
var spawn_t: float = 1.0
var bus_t: float = 8.0


func light_x() -> float:
	return office.W + 200.0


func stop_x() -> float:
	return -175.0  # ponto de ônibus (lado esquerdo)


## "verde", "amarelo" ou "vermelho" (para os carros)
func light_state() -> String:
	var c: float = fposmod(t_light, CYCLE)
	if c < GREEN:
		return "verde"
	if c < GREEN + YELLOW:
		return "amarelo"
	return "vermelho"


static func car_w(c: Dictionary) -> float:
	match str(c.get("kind", "car")):
		"bus":
			return 70.0
		"moto":
			return 16.0
	return 34.0


func step(delta: float) -> void:
	var o: Office = office
	t_light += delta
	spawn_t -= delta
	bus_t -= delta
	var q: int = G.quality()
	if spawn_t <= 0.0 and q >= 1:
		spawn_t = randf_range(2.2, 6.0)
		var lane: int = randi() % 2
		var kind: String = "moto" if randf() < 0.18 else "car"
		_spawn(lane, kind)
	if bus_t <= 0.0 and q >= 1:
		bus_t = randf_range(28.0, 45.0)
		_spawn(1, "bus")
	var ls: String = light_state()
	var lx: float = light_x()
	for c in o.cars:
		var d: float = 1.0 if float(c["v"]) > 0 else -1.0
		var w: float = car_w(c)
		var front: float = float(c["x"]) + d * w / 2.0
		var want: float = abs(float(c["v"]))
		# semáforo: para antes da faixa de pedestre
		var line: float = lx - d * 22.0
		var to_line: float = d * (line - front)
		if ls != "verde" and to_line > -2.0 and to_line < 90.0:
			if not (ls == "amarelo" and to_line < 12.0):
				want = min(want, sqrt(max(0.0, 2.0 * 140.0 * max(0.0, to_line - 1.0))))
		# ônibus para no ponto
		if str(c["kind"]) == "bus":
			var bline: float = stop_x() - d * 30.0
			var to_stop: float = d * (bline - front)
			if float(c.get("wait", 0.0)) > 0.0:
				c["wait"] = float(c["wait"]) - delta
				want = 0.0
				if float(c["wait"]) <= 0.0:
					c["served"] = true
			elif not c.get("served", false) and to_stop > -2.0 and to_stop < 120.0:
				want = min(want, sqrt(max(0.0, 2.0 * 90.0 * max(0.0, to_stop - 1.0))))
				if to_stop < 2.0 and float(c["sp"]) < 4.0:
					c["wait"] = 3.5
		# carro da frente na mesma faixa
		for c2 in o.cars:
			if c2 == c or int(c2["lane"]) != int(c["lane"]):
				continue
			var back2: float = float(c2["x"]) - d * car_w(c2) / 2.0
			var gap: float = d * (back2 - front)
			if gap > -4.0 and gap < 70.0:
				want = min(want, max(0.0, (gap - 7.0) * 2.2))
		c["sp"] = move_toward(float(c["sp"]), want, (160.0 if want < float(c["sp"]) else 60.0) * delta)
		c["x"] = float(c["x"]) + d * float(c["sp"]) * delta
	o.cars = o.cars.filter(func(c: Dictionary) -> bool: return float(c["x"]) > -520.0 and float(c["x"]) < office.W + 520.0)


func _spawn(lane: int, kind: String) -> void:
	var o: Office = office
	var right: bool = lane == 0
	var x0: float = -500.0 if right else o.W + 500.0
	# não nasce em cima de outro
	for c in o.cars:
		if int(c["lane"]) == lane and abs(float(c["x"]) - x0) < 90.0:
			return
	var v: float = randf_range(55, 85)
	if kind == "moto":
		v = randf_range(80, 100)
	elif kind == "bus":
		v = 48.0
	o.cars.append({"x": x0, "v": v * (1.0 if right else -1.0), "sp": v, "c": Color(CAR_COLS[randi() % CAR_COLS.size()]),
		"lane": lane, "kind": kind, "bus": kind == "bus", "n": randi() % 900 + 100})


func _process(_d: float) -> void:
	queue_redraw()


func _draw() -> void:
	var o: Office = office
	var out: Color = o.outside
	var view: Rect2 = WorldLight.view_rect(o)
	if view.end.y < -90.0:
		return
	var wet: bool = o.weather in ["chuva", "tempestade"]
	if wet:
		_puddles(out, view)
	_traffic_light(out)
	var order: Array = o.cars.duplicate()
	order.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return int(a["lane"]) > int(b["lane"]))
	for c in order:
		var x: float = float(c["x"])
		if x < view.position.x - 80.0 or x > view.end.x + 80.0:
			continue
		match str(c["kind"]):
			"bus":
				_bus(c, out)
			"moto":
				_moto(c, out)
			_:
				_car(c, out)


func _traffic_light(out: Color) -> void:
	var lx: float = light_x()
	# faixa de pedestre
	for k in 6:
		draw_rect(Rect2(lx - 14 + k * 5, 9, 3, 32), Color("e8e4da") * out)
	# poste do semáforo na calçada
	var px: float = lx + 26.0
	draw_rect(Rect2(px, -60, 2, 56), Color("2f3540") * out)
	draw_rect(Rect2(px - 3, -6, 8, 2), Color("2f3540") * out)
	draw_rect(Rect2(px - 3, -76, 8, 20), Color("1b1f27"))
	draw_rect(Rect2(px - 3, -76, 8, 1), Color("3a404c"))
	var st: String = light_state()
	var cols: Array = [["vermelho", Color("ef4444"), -73.0], ["amarelo", Color("facc15"), -67.0], ["verde", Color("22c55e"), -61.0]]
	for cc in cols:
		var on: bool = st == str(cc[0])
		var col: Color = cc[1]
		draw_rect(Rect2(px - 1, float(cc[2]), 4, 4), col if on else col.darkened(0.75))
		if on:
			draw_rect(Rect2(px, float(cc[2]) + 1, 1, 1), col.lightened(0.5))
	# bonequinho do pedestre (verde quando os carros param)
	draw_rect(Rect2(px + 7, -52, 6, 9), Color("1b1f27"))
	var ped: bool = st == "vermelho"
	draw_rect(Rect2(px + 9, -50, 2, 5), Color("22c55e") if ped else Color("7f1d1d"))


func _puddles(out: Color, view: Rect2) -> void:
	var o: Office = office
	var nt: float = WorldLight.night(o)
	var xs: Array = [-300.0, -140.0, -40.0, o.W + 40.0, o.W + 150.0, o.W + 330.0]
	for k in xs.size():
		var x: float = float(xs[k])
		if x < view.position.x - 40.0 or x > view.end.x + 40.0:
			continue
		var y: float = -1.0 if k % 2 == 0 else 30.0
		var w: float = 22.0 + float(k % 3) * 8.0
		var pc: Color = Color("3a4150") * out
		draw_rect(Rect2(x - w / 2.0 + 2, y, w - 4, 1), pc)
		draw_rect(Rect2(x - w / 2.0, y + 1, w, 2), pc)
		draw_rect(Rect2(x - w / 2.0 + 3, y + 3, w - 6, 1), pc)
		draw_rect(Rect2(x - w / 2.0 + 2, y + 1, w - 6, 1), (Color("8fa3c0") * out).lerp(Color("cfd8e8"), 0.2))
		# reflexo do poste aceso e dos faróis (pontilhado)
		for lp in o.street_lamps():
			if abs(float(lp) + 9.0 - x) < w / 2.0 and nt > 0.2 and o.power:
				for j in 3:
					draw_rect(Rect2(float(lp) + 8.0 + float(j % 2), y + j, 2, 1), Color(1, 0.88, 0.55, 0.8 * nt))
		for c in o.cars:
			if abs(float(c["x"]) - x) < w / 2.0 + 10.0 and nt > 0.2:
				draw_rect(Rect2(float(c["x"]) - 6.0, y + 1, 12, 1), (c["c"] as Color).lightened(0.3))
		# pingos fazendo anel
		var tt: float = o.clock_s * 1.7 + k
		var ph: float = fposmod(tt, 1.0)
		var rx: float = x - w / 3.0 + fposmod(floor(tt) * 7.0, w * 0.6)
		var rr: float = 1.0 + ph * 3.0
		draw_rect(Rect2(rx - rr, y + 1, 1, 1), Color(1, 1, 1, 0.5 * (1.0 - ph)))
		draw_rect(Rect2(rx + rr, y + 1, 1, 1), Color(1, 1, 1, 0.5 * (1.0 - ph)))


func _car(c: Dictionary, out: Color) -> void:
	var x: float = round(float(c["x"]))
	var right: bool = float(c["v"]) > 0
	var y: float = LANE_Y[int(c["lane"])]
	var col: Color = (c["c"] as Color) * out
	var glass: Color = Color("9cc4e4") * out
	var w: float = 34.0
	var d: float = 1.0 if right else -1.0
	draw_rect(Rect2(x - w / 2 + 1, y - 1, w - 2, 2), Color(0, 0, 0, 0.28))
	# carroceria em degraus
	draw_rect(Rect2(x - w / 2, y - 12, w, 8), col)
	draw_rect(Rect2(x - w / 2 + 1, y - 13, w - 2, 1), col.lightened(0.2))
	draw_rect(Rect2(x - 10 - d * 2, y - 19, 20, 7), col)
	draw_rect(Rect2(x - 9 - d * 2, y - 20, 18, 1), col.lightened(0.25))
	draw_rect(Rect2(x - 8 - d * 2, y - 18, 7, 5), glass)
	draw_rect(Rect2(x + 1 - d * 2, y - 18, 7, 5), glass)
	draw_rect(Rect2(x - 7 - d * 2, y - 18, 2, 1), Color(1, 1, 1, 0.5))
	draw_rect(Rect2(x - w / 2, y - 7, w, 1), col.darkened(0.35))
	draw_rect(Rect2(x - 1, y - 11, 3, 1), col.darkened(0.25))
	var fx: float = x + (w / 2 - 2 if right else -w / 2)
	draw_rect(Rect2(fx, y - 11, 2, 2), Color("fef08a"))
	var bx: float = x + (-w / 2 if right else w / 2 - 2)
	draw_rect(Rect2(bx, y - 11, 2, 2), Color("ef4444"))
	_wheels(x, y, w, out)


func _moto(c: Dictionary, out: Color) -> void:
	var x: float = round(float(c["x"]))
	var y: float = LANE_Y[int(c["lane"])]
	var d: float = 1.0 if float(c["v"]) > 0 else -1.0
	var col: Color = (c["c"] as Color) * out
	draw_rect(Rect2(x - 7, y - 1, 14, 1), Color(0, 0, 0, 0.25))
	for k in [-1.0, 1.0]:
		_disc(Vector2(x + k * 6.0, y - 3), 2.5, Color("111827"))
	draw_rect(Rect2(x - 5, y - 8, 10, 4), col)
	draw_rect(Rect2(x + d * 4.0, y - 11, 2, 4), Color("4b5563") * out)
	# piloto com capacete e baú de entrega
	draw_rect(Rect2(x - 2, y - 17, 4, 9), Color("374151") * out)
	draw_rect(Rect2(x - 2, y - 21, 5, 4), col.lightened(0.2))
	draw_rect(Rect2(x - d * 8.0 - 3, y - 15, 6, 6), Color("ef4444") * out)
	draw_rect(Rect2(x + d * 7.0, y - 7, 1, 1), Color("fef08a"))


func _bus(c: Dictionary, out: Color) -> void:
	var x: float = round(float(c["x"]))
	var right: bool = float(c["v"]) > 0
	var y: float = LANE_Y[int(c["lane"])]
	var w: float = 70.0
	var body: Color = Color("f2b632") * out
	var stripe: Color = Color("1d4ed8") * out
	var glass: Color = Color("bcd7ee") * out
	draw_rect(Rect2(x - w / 2 + 2, y - 1, w - 4, 2), Color(0, 0, 0, 0.3))
	draw_rect(Rect2(x - w / 2, y - 28, w, 24), body)
	draw_rect(Rect2(x - w / 2 + 1, y - 29, w - 2, 1), body.lightened(0.25))
	draw_rect(Rect2(x - w / 2, y - 11, w, 3), stripe)
	for k in 6:
		draw_rect(Rect2(x - w / 2 + 4 + k * 10, y - 25, 8, 8), glass)
		draw_rect(Rect2(x - w / 2 + 4 + k * 10, y - 25, 8, 1), Color(1, 1, 1, 0.45))
	# letreiro com a linha
	var fr: float = x + (w / 2 - 14 if right else -w / 2 + 2)
	draw_rect(Rect2(fr, y - 28, 12, 3), Color("111827"))
	draw_rect(Rect2(fr + 1, y - 27, 7, 1), Color("fbbf24"))
	# porta: abre no ponto
	var open: bool = float(c.get("wait", 0.0)) > 0.0
	var dx: float = x + (w / 2 - 22 if not right else -w / 2 + 12)
	draw_rect(Rect2(dx, y - 25, 9, 19), Color("1f2937") * out if open else glass.darkened(0.15))
	draw_rect(Rect2(dx + 4, y - 25, 1, 19), Color("374151") * out)
	var hx: float = x + (w / 2 - 2 if right else -w / 2)
	draw_rect(Rect2(hx, y - 9, 2, 2), Color("fef08a"))
	_wheels(x, y, w - 12, out)


func _wheels(x: float, y: float, w: float, out: Color) -> void:
	for k in [-1.0, 1.0]:
		var wx: float = x + k * (w / 2.0 - 7.0)
		_disc(Vector2(wx, y - 3), 3, Color("111827"))
		draw_rect(Rect2(wx - 1, y - 4, 2, 2), Color("9ca3af") * out)


func _disc(c: Vector2, r: float, col: Color) -> void:
	for dy in range(-int(r), int(r) + 1):
		var hw: float = floor(sqrt(max(0.0, r * r - dy * dy)))
		draw_rect(Rect2(c.x - hw, c.y + dy, hw * 2 + 1, 1), col)
