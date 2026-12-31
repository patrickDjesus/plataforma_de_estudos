class_name WorldLight
extends RefCounted
## Luz do prédio (leva K): cor do ambiente por hora e clima (camada que multiplica) e as luzes
## somadas por cima (luminárias em degraus de pixel, sol pela janela, monitores, placa de saída,
## luz de emergência, poste, farol, relâmpago). Tudo desenhado em código.

# ambiente dentro do prédio com o dia claro (minuto do relógio, cor)
const IN_DAY: Array = [
	[480.0, Color("f3e6d8")], [570.0, Color("fff3e3")], [690.0, Color("ffffff")], [900.0, Color("fffaf2")],
	[975.0, Color("ffe4c2")], [1030.0, Color("f0c9a8")], [1070.0, Color("a9a6d0")], [1110.0, Color("7f82b8")],
	[1260.0, Color("5d6198")],
]
# ambiente fora do prédio (rua, árvores, fachada)
const OUT_DAY: Array = [
	[480.0, Color("e8dccd")], [570.0, Color("fbf4ea")], [690.0, Color("ffffff")], [930.0, Color("fff6e8")],
	[1000.0, Color("ffd9b0")], [1045.0, Color("d7a59a")], [1080.0, Color("8d88b8")], [1110.0, Color("5f6396")],
	[1180.0, Color("454a7c")], [1260.0, Color("373c68")],
]
const NIGHT_ON: Color = Color(0.74, 0.72, 0.80)  # andar com as luzes acesas, de noite
const NIGHT_OFF: Color = Color(0.25, 0.26, 0.42)  # andar apagado, de noite
const DARK_DAY: Color = Color(0.70, 0.70, 0.78)  # apagão de dia (só a luz da janela)
const LAMP: Color = Color("fff1c4")


static func keyed(keys: Array, m: float) -> Color:
	if m <= float(keys[0][0]):
		return keys[0][1]
	for i in keys.size() - 1:
		var a: Array = keys[i]
		var b: Array = keys[i + 1]
		if m <= float(b[0]):
			var t: float = (m - float(a[0])) / (float(b[0]) - float(a[0]))
			return (a[1] as Color).lerp(b[1], t)
	return keys[-1][1]


## 1 = luz do dia manda, 0 = noite (lâmpadas mandam)
static func day_k(m: float) -> float:
	return clamp(1.0 - (m - 1005.0) / 95.0, 0.0, 1.0)


## 0 de dia, 1 de noite fechada
static func night(o: Office) -> float:
	return clamp((o.minute - 1015.0) / 110.0, 0.0, 1.0)


static func weather_mul(w: String) -> Color:
	match w:
		"nublado":
			return Color(0.92, 0.93, 0.97)
		"chuva":
			return Color(0.80, 0.83, 0.91)
		"tempestade":
			return Color(0.68, 0.71, 0.83)
	return Color(1, 1, 1)


static func outside_tint(o: Office) -> Color:
	var c: Color = keyed(OUT_DAY, o.minute) * weather_mul(o.weather)
	if o.lightning > 0.0:
		c = c.lerp(Color(1, 1, 1), o.lightning * 0.6)
	return Color(c.r, c.g, c.b, 1.0)


## Cor que multiplica o andar i (camada MUL do ShadeDraw)
static func interior_tint(o: Office, i: int) -> Color:
	var dk: float = day_k(o.minute)
	var day_c: Color = keyed(IN_DAY, o.minute) * weather_mul(o.weather)
	var lit: float = float(o.lights[i]) if i < o.lights.size() else 1.0
	if not o.power:
		lit = 0.0
		day_c = day_c * DARK_DAY
	var night_c: Color = NIGHT_OFF.lerp(NIGHT_ON, lit)
	# de dia, andar apagado (fim do expediente) fica um pouco mais escuro
	if lit < 1.0:
		day_c = day_c.lerp(day_c * Color(0.82, 0.82, 0.9), 1.0 - lit)
	var c: Color = night_c.lerp(day_c, dk)
	if dk > 0.0 and dk < 1.0 and lit > 0.5:
		# fim de tarde: as lâmpadas seguram a sala, sem deixar de ficar azul
		c = c.lerp(c.lerp(NIGHT_ON, 0.5), (1.0 - dk) * 0.35)
	if o.lightning > 0.0:
		c = c.lerp(Color(1, 1, 1), o.lightning * 0.35)
	return Color(c.r, c.g, c.b, 1.0)


# ---------------------------------------------------------------- luzes somadas (ADD)

## Área do mundo visível pela câmera (com folga), para não desenhar o que está fora da tela.
static func view_rect(o: Office, pad: float = 40.0) -> Rect2:
	var vs: Vector2 = Vector2(o.vp.size) / o.cam.zoom
	var c: Vector2 = o.cam.get_screen_center_position()
	return Rect2(c - vs / 2.0, vs).grow(pad)


static func floor_visible(o: Office, i: int, view: Rect2) -> bool:
	var y: float = o.fy(i)
	return y + 12.0 >= view.position.y and y - o.FH <= view.end.y


static func draw_glow(ci: CanvasItem, o: Office) -> void:
	var view: Rect2 = view_rect(o)
	var nt: float = night(o)
	var dk: float = day_k(o.minute)
	var t: float = o.clock_s
	var q: int = G.quality()
	for i in o.n_floors:
		if not floor_visible(o, i, view):
			continue
		var y: float = o.fy(i)
		var ceil_y: float = y - o.FH + 12.0
		var lit: float = float(o.lights[i]) if o.power else 0.0
		# sol pela janela (some com chuva e de noite)
		var sun: float = sun_amount(o)
		if sun > 0.01 and lit >= 0.0:
			for it in o.floors[i]["items"]:
				if str(it["t"]) == "win":
					_sun_shaft(ci, o, float(it["x"]), float(it["w"]), y, sun, q)
		# luminárias: cone em degraus + poça no chão
		if lit > 0.02:
			for it in o.floors[i]["items"]:
				if str(it["t"]) != "lamp":
					continue
				var lx: float = float(it["x"])
				if lx < view.position.x - 60.0 or lx > view.end.x + 60.0:
					continue
				var c: Color = it.get("c", LAMP)
				var flick: float = 1.0
				if lit < 0.99:
					# apagando: pisca antes de apagar
					flick = lit * (0.6 + 0.4 * float(int(t * 23.0 + lx) % 2))
				var a: float = (0.035 + 0.11 * (1.0 - dk)) * flick
				_cone(ci, lx, ceil_y + 8.0, y - 4.0, c, a, q)
				if nt > 0.3:
					ci.draw_rect(Rect2(lx - 9, ceil_y + 7, 18, 1), Color(c, 0.5 * nt * flick))
		# monitores e brilho no rosto
		_screens_glow(ci, o, i, nt, lit)
		# placa de saída verde (sempre acesa: tem bateria) e luz de emergência
		var ex: float = o.W - o.LIFT_W - 22.0
		var ea: float = 0.08 + 0.25 * max(nt, 0.0 if o.power else 1.0)
		ci.draw_rect(Rect2(ex - 9, ceil_y + 16, 18, 8), Color(0.2, 1.0, 0.45, ea * 0.5))
		ci.draw_rect(Rect2(ex - 7, ceil_y + 24, 14, 6), Color(0.2, 1.0, 0.45, ea * 0.25))
		if not o.power:
			var blink: float = 0.75 + 0.25 * sin(t * 3.0 + i)
			for ex2 in [26.0, (o.W - o.LIFT_W) * 0.5]:
				_cone(ci, ex2, ceil_y + 14.0, y - 4.0, Color("ffe9c9"), 0.10 * blink, q, 0.7)
				ci.draw_rect(Rect2(ex2 - 4, ceil_y + 10, 8, 3), Color(1, 0.95, 0.8, 0.6))
		# decoração que acende (pisca-pisca, abóbora...)
		DecorDraw.glow(ci, o, i, y, nt)
	# elevador: luz da cabine vaza pela porta aberta
	var ly: float = round(o.lift_y)
	if o.power and o.lift_door > 0.05:
		var lx0: float = o.W - o.LIFT_W + 2.0
		var la: float = (0.05 + 0.12 * nt) * o.lift_door
		for k in 4:
			var w2: float = 6.0 + k * 7.0
			ci.draw_rect(Rect2(lx0 - w2, ly - 6, w2, 4), Color(1, 0.93, 0.75, la * (1.0 - k * 0.22)))
		ci.draw_rect(Rect2(lx0 + 3, ly - 68, o.LIFT_W - 10, 64), Color(1, 0.93, 0.75, la * 0.5))
	# rua: postes e faróis
	if nt > 0.15:
		var on: float = nt if o.power else 0.0
		for px in o.street_lamps():
			if px < view.position.x - 60.0 or px > view.end.x + 60.0:
				continue
			_cone(ci, px + 9.0, -66.0, -4.0, Color(1, 0.88, 0.58), 0.12 * on, q, 0.85)
			ci.draw_rect(Rect2(px + 5, -71, 9, 5), Color(1, 0.9, 0.6, 0.35 * on))
		for car in o.cars:
			var cx: float = round(float(car["x"]))
			var right: bool = float(car["v"]) > 0
			var cy: float = 22.0 if int(car["lane"]) == 1 else 37.0
			var w: float = StreetDraw.car_w(car)
			var hx: float = cx + (w / 2.0 if right else -w / 2.0)
			var d: float = 1.0 if right else -1.0
			for k in 3:
				var ln: float = 14.0 + k * 10.0
				var hh: float = 2.0 + k * 2.0
				ci.draw_rect(Rect2(hx if right else hx - ln, cy - 9 - hh / 2.0, ln, hh), Color(1, 0.95, 0.7, 0.07 * nt))
			ci.draw_rect(Rect2(hx - (2.0 if right else 0.0), cy - 10, 2, 2), Color(1, 0.95, 0.7, 0.6 * nt))
			var bx: float = cx - d * w / 2.0
			ci.draw_rect(Rect2(bx - 2, cy - 11, 4, 4), Color(1, 0.2, 0.15, 0.25 * nt))
	# relâmpago: tudo clareia por um instante
	if o.lightning > 0.0:
		ci.draw_rect(view, Color(0.75, 0.8, 1.0, 0.35 * o.lightning))


## Força do sol entrando (0..1): só de dia, sem chuva.
static func sun_amount(o: Office) -> float:
	var m: float = o.minute
	var a: float = clamp((m - 500.0) / 60.0, 0.0, 1.0) * clamp((1065.0 - m) / 60.0, 0.0, 1.0)
	match o.weather:
		"nublado":
			a *= 0.25
		"chuva", "tempestade":
			a = 0.0
	return a


## Faixa de sol: paralelogramo do pé da janela até o chão, inclinado pela hora, em fileiras de 2 px.
static func _sun_shaft(ci: CanvasItem, o: Office, x: float, w: float, y: float, sun: float, q: int) -> void:
	var m: float = o.minute
	var k: float = clamp((m - 480.0) / 640.0, 0.0, 1.0)
	var dx: float = lerp(46.0, -46.0, k)  # sol da esquerda de manhã joga a luz para a direita
	var gold: float = clamp((m - 930.0) / 110.0, 0.0, 1.0)
	var c: Color = Color("fff3c4").lerp(Color("ffa95e"), gold)
	var a: float = (0.07 + 0.07 * gold) * sun
	var top: float = y - 40.0
	var bot: float = y - 4.0
	var x0: float = round(x - w / 2.0)
	var rows: int = int((bot - top) / 2.0)
	for r in rows:
		var t: float = float(r) / float(rows)
		var off: float = round(dx * t)
		var yy: float = top + r * 2.0
		ci.draw_rect(Rect2(x0 + off, yy, w, 2), Color(c, a * (1.0 - t * 0.35)))
	# mancha no chão
	ci.draw_rect(Rect2(x0 + round(dx), bot - 1, w, 2), Color(c, a * 1.6))
	# poeira na luz (qualidade alta)
	if q >= 2:
		var tt: float = o.clock_s
		for n in 6:
			var ph: float = fposmod(tt * 0.12 + n * 0.37 + x * 0.01, 1.0)
			var py: float = top + 2.0 + ph * (bot - top - 4.0)
			var px: float = x0 + round(dx * ph) + fposmod(n * 13.0 + sin(tt * 0.7 + n) * 3.0, w)
			ci.draw_rect(Rect2(round(px), round(py), 1, 1), Color(1, 1, 0.9, 0.35 * sun))


## Cone de luz em 3 degraus de alfa com borda pontilhada (dither), linha de 2 px.
static func _cone(ci: CanvasItem, x: float, top: float, bot: float, c: Color, a: float, q: int, spread: float = 1.0) -> void:
	if a <= 0.003:
		return
	var h: float = bot - top
	var rows: int = int(h / 2.0)
	for r in rows:
		var t: float = float(r) / float(rows)
		var yy: float = top + r * 2.0
		var w1: float = round((8.0 + 12.0 * t) * spread)
		var w2: float = round((9.0 + 22.0 * t) * spread)
		var w3: float = round((10.0 + 30.0 * t) * spread)
		var j: float = float(r % 2)  # borda pontilhada
		ci.draw_rect(Rect2(x - w1, yy, w1 * 2.0, 2), Color(c, a * 1.0))
		ci.draw_rect(Rect2(x - w2 - j, yy, w2 - w1 + j, 2), Color(c, a * 0.6))
		ci.draw_rect(Rect2(x + w1, yy, w2 - w1 + j, 2), Color(c, a * 0.6))
		if q >= 1:
			ci.draw_rect(Rect2(x - w3 + j, yy, w3 - w2 - j, 2), Color(c, a * 0.3))
			ci.draw_rect(Rect2(x + w2, yy, w3 - w2 - j, 2), Color(c, a * 0.3))
	# poça de luz no chão
	var pw: float = round(30.0 * spread)
	ci.draw_rect(Rect2(x - pw, bot - 1, pw * 2.0, 2), Color(c, a * 1.3))
	ci.draw_rect(Rect2(x - pw + 6, bot + 1, pw * 2.0 - 12, 2), Color(c, a * 0.9))


static func _screens_glow(ci: CanvasItem, o: Office, i: int, nt: float, lit: float) -> void:
	if not o.power:
		return
	for s in o.screens:
		if int(s["floor"]) != i:
			continue
		var r: Rect2 = s["rect"]
		var c: Color = Color("5fb8f5")
		if s.get("player", false) and o.clock_s - float(o.monitor_flash["t"]) < 2.0:
			c = Color("4ade80") if o.monitor_flash["ok"] else Color("f87171")
			ci.draw_rect(r.grow(3), Color(c, 0.25))
		ci.draw_rect(r.grow(2), Color(c, 0.03 + 0.10 * nt))
		ci.draw_rect(r.grow(5), Color(c, 0.02 + 0.05 * nt))
		# rosto azul de quem está trabalhando
		var p: Pawn = s.get("who_pawn", null)
		if p != null and is_instance_valid(p) and p.sitting and nt > 0.05:
			var dir: float = float(s["dir"])
			var fx: float = p.position.x - 9.0 * dir
			var fy2: float = p.position.y - 50.0
			ci.draw_rect(Rect2(fx - 5, fy2 - 4, 10, 10), Color(c, 0.22 * nt))
			ci.draw_rect(Rect2(fx - 3 + dir * 2.0, fy2 - 2, 6, 6), Color(c, 0.18 * nt))
