class_name DecorDraw
extends Node2D
## Decoração por data (z 4, dentro do prédio, por baixo da sombra): Natal, Réveillon (com fogos no
## céu), Junina, Aniversário, Black Friday, Halloween. Escolhe pela data de verdade (31/12 = Réveillon)
## e, se não for data especial, pela data do calendário do jogo (Life). Eventos podem trocar com set_decor.

const KINDS: Array = ["natal", "reveillon", "junina", "aniversario", "blackfriday", "halloween"]
const XMAS: Array = [Color("ef4444"), Color("22c55e"), Color("fde047"), Color("3b82f6")]

var office: Office
var _last: String = "-"


static func kind_for(month: int, day: int) -> String:
	var md: int = month * 100 + day
	if md >= 1229 or md <= 101:
		return "reveillon"
	if md >= 1201 or md <= 106:
		return "natal"
	if md >= 1025 and md <= 1101:
		return "halloween"
	if md >= 1120 and md <= 1130:
		return "blackfriday"
	if md >= 601 and md <= 715:
		return "junina"
	return ""


static func auto_kind() -> String:
	var now: Dictionary = Time.get_date_dict_from_system()
	var k: String = kind_for(int(now["month"]), int(now["day"]))
	if k != "":
		return k
	var dd: Dictionary = Life.date_dict()
	return kind_for(int(dd["month"]), int(dd["day"]))


## Ano que entra (para a faixa do Réveillon).
static func new_year() -> int:
	var now: Dictionary = Time.get_date_dict_from_system()
	var y: int = int(now["year"])
	return y + 1 if int(now["month"]) == 12 else y


func _process(_d: float) -> void:
	if office.decor != "" or _last != office.decor:
		_last = office.decor
		queue_redraw()


func _draw() -> void:
	var o: Office = office
	var k: String = o.decor
	if k == "":
		return
	var view: Rect2 = WorldLight.view_rect(o)
	var t: float = o.clock_s
	var iw: float = o.W - o.LIFT_W
	for i in o.n_floors:
		if not WorldLight.floor_visible(o, i, view):
			continue
		var y: float = o.fy(i)
		var ceil_y: float = y - o.FH + 12.0
		var x1: float = o.label_left(i)
		match k:
			"natal":
				_string_lights(4.0, x1, ceil_y + 6.0, 5.0, t, i)
				if i == 0:
					var tx: float = o.free_x(0, 14.0, iw * 0.82)
					if tx > 0.0:
						_xmas_tree(tx, y, t)
			"reveillon":
				_streamers(4.0, x1, ceil_y + 6.0, [Color("fcd34d"), Color("e5e7eb"), Color("f59e0b")], i)
				if i == 0 or i == o.player_floor:
					_balloons(o.free_x(i, 10.0, 26.0), y, [Color("fcd34d"), Color("e5e7eb"), Color("fbbf24")], t)
				if i == 0:
					_banner(o.free_wall_x(i, 40.0, iw * 0.5), ceil_y + 16.0, "FELIZ %d" % new_year(), Color("1f2937"), Color("fcd34d"))
			"junina":
				_flags(4.0, x1, ceil_y + 6.0, i)
				if i == 0:
					_lantern(iw * 0.3, ceil_y + 22.0, t)
					_lantern(iw * 0.7, ceil_y + 26.0, t + 1.3)
			"aniversario":
				if i == o.player_floor or i == o.copa_floor():
					_banner(o.free_wall_x(i, 34.0, iw * 0.45), ceil_y + 16.0, "PARABENS!", Color("db2777"), Color("ffffff"))
					_balloons(o.free_x(i, 10.0, iw * 0.2), y, [Color("f472b6"), Color("60a5fa"), Color("fde047"), Color("34d399")], t)
					_balloons(o.free_x(i, 10.0, iw * 0.75), y, [Color("a78bfa"), Color("fb7185"), Color("38bdf8")], t + 2.0)
				_flags(4.0, x1, ceil_y + 6.0, i, [Color("f472b6"), Color("60a5fa"), Color("fde047"), Color("34d399")])
			"blackfriday":
				_flags(4.0, x1, ceil_y + 6.0, i, [Color("111827"), Color("fde047")])
				if i == 0:
					_banner(o.free_wall_x(i, 50.0, iw * 0.5), ceil_y + 16.0, "BLACK FRIDAY -50%", Color("111827"), Color("fde047"))
			"halloween":
				_flags(4.0, x1, ceil_y + 6.0, i, [Color("f97316"), Color("7c3aed"), Color("111827")])
				_web(2.0, ceil_y + 5.0, 1.0)
				_web(iw - 2.0, ceil_y + 5.0, -1.0)
				if i == 0:
					_pumpkin(o.free_x(0, 14.0, iw * 0.35), y)
					_pumpkin(o.free_x(0, 14.0, iw * 0.65), y)
	# fora: pisca-pisca no telhado e guirlanda na porta
	var top_y: float = o.fy(o.n_floors - 1) - o.FH + 12.0
	if k == "natal":
		_string_lights(-o.WALL, o.W + o.WALL, top_y - 12.0, 3.0, t, 99)
		_wreath(-o.WALL - 1.0, -50.0)
		_wreath(o.W + o.WALL + 1.0, -50.0)
	elif k == "junina" or k == "aniversario" or k == "halloween":
		pass


# ---------------------------------------------------------------- peças

func _sag(x0: float, x1: float, x: float, depth: float, span: float) -> float:
	# varal em catenária: cai no meio de cada vão
	var u: float = fposmod(x - x0, span) / span
	return round(sin(u * PI) * depth)


func _string_lights(x0: float, x1: float, y: float, depth: float, t: float, seed: int) -> void:
	var span: float = 64.0
	var x: float = x0
	while x < x1:
		var yy: float = y + _sag(x0, x1, x, depth, span)
		draw_rect(Rect2(x, yy, 2, 1), Color("2b3a2b"))
		x += 2.0
	var k: int = 0
	x = x0 + 3.0
	while x < x1:
		var yy2: float = y + _sag(x0, x1, x, depth, span) + 1.0
		var c: Color = XMAS[(k + int(t * 2.0) + seed) % 4]
		draw_rect(Rect2(x, yy2, 1, 2), c)
		draw_rect(Rect2(x, yy2, 1, 1), c.lightened(0.45))
		x += 6.0
		k += 1


static func _bulbs(o: Office, x0: float, x1: float, y: float, depth: float, t: float, seed: int) -> Array:
	var out: Array = []
	var span: float = 64.0
	var k: int = 0
	var x: float = x0 + 3.0
	while x < x1:
		var u: float = fposmod(x - x0, span) / span
		out.append([x, y + round(sin(u * PI) * depth) + 1.0, XMAS[(k + int(t * 2.0) + seed) % 4]])
		x += 6.0
		k += 1
	return out


func _streamers(x0: float, x1: float, y: float, cols: Array, i: int) -> void:
	var x: float = x0
	var k: int = i
	while x < x1:
		var c: Color = cols[k % cols.size()]
		for s in 8:
			var yy: float = y + _sag(x0, x1, x + s, 6.0, 48.0)
			draw_rect(Rect2(x + s, yy + (s / 2) % 2, 1, 2), c)
		# fitinha pendurada
		if k % 2 == 0:
			for s in 6:
				draw_rect(Rect2(x + 3 + (s % 2), y + _sag(x0, x1, x + 3, 6.0, 48.0) + 2 + s, 1, 1), c.darkened(0.1))
		x += 8.0
		k += 1


func _flags(x0: float, x1: float, y: float, i: int, cols: Array = []) -> void:
	if cols.is_empty():
		cols = [Color("ef4444"), Color("facc15"), Color("22c55e"), Color("3b82f6"), Color("f97316"), Color("ec4899")]
	var x: float = x0
	while x < x1:
		draw_rect(Rect2(x, y + _sag(x0, x1, x, 5.0, 56.0), 2, 1), Color("6b5a44"))
		x += 2.0
	var k: int = i * 3
	x = x0 + 2.0
	while x < x1 - 5.0:
		var yy: float = y + _sag(x0, x1, x + 2, 5.0, 56.0) + 1.0
		var c: Color = cols[k % cols.size()]
		draw_rect(Rect2(x, yy, 5, 2), c)
		draw_rect(Rect2(x + 1, yy + 2, 3, 2), c)
		draw_rect(Rect2(x + 2, yy + 4, 1, 1), c)
		draw_rect(Rect2(x, yy, 5, 1), c.lightened(0.3))
		x += 8.0
		k += 1


func _banner(cx: float, y: float, txt: String, bg: Color, fg: Color) -> void:
	if cx < 0.0:
		return
	var w: float = Px.text_w(txt, Px.FS, true) + 12.0
	var r: Rect2 = Rect2(round(cx - w / 2.0), y, w, 11)
	draw_rect(Rect2(r.position.x + 2, y - 4, 1, 4), Color("6b5a44"))
	draw_rect(Rect2(r.end.x - 3, y - 4, 1, 4), Color("6b5a44"))
	draw_rect(r.grow(1), bg.darkened(0.4))
	draw_rect(r, bg)
	draw_rect(Rect2(r.position.x, r.end.y, 4, 2), bg)
	draw_rect(Rect2(r.end.x - 4, r.end.y, 4, 2), bg)
	draw_string(Px.bold(), Vector2(r.position.x + 6, y + 9), txt, HORIZONTAL_ALIGNMENT_LEFT, -1, Px.FS, fg)


func _balloons(x: float, y: float, cols: Array, t: float) -> void:
	if x < 0.0:
		return
	for k in cols.size():
		var bx: float = round(x + (k - cols.size() / 2.0) * 6.0 + sin(t * 1.3 + k) * 1.0)
		var by: float = round(y - 52.0 - float(k % 2) * 6.0 + sin(t * 1.7 + k * 2.0) * 1.0)
		var c: Color = cols[k]
		draw_line(Vector2(bx + 2, by + 9), Vector2(x, y - 22), Color(0.4, 0.4, 0.45, 0.8))
		draw_rect(Rect2(bx, by, 5, 8), c)
		draw_rect(Rect2(bx - 1, by + 1, 7, 6), c)
		draw_rect(Rect2(bx + 1, by + 1, 1, 2), c.lightened(0.5))
		draw_rect(Rect2(bx + 2, by + 8, 1, 1), c.darkened(0.3))
	draw_rect(Rect2(x - 1, y - 22, 3, 2), Color("6b7280"))


func _xmas_tree(x: float, y: float, t: float) -> void:
	x = round(x)
	var g: Color = Color("1f7a3f")
	draw_rect(Rect2(x - 3, y - 12, 6, 8), Color("7b4a2c"))
	draw_rect(Rect2(x - 7, y - 8, 14, 4), Color("b91c1c"))
	for k in 5:
		var w: float = 22.0 - k * 4.0
		var yy: float = y - 18.0 - k * 9.0
		draw_rect(Rect2(x - w / 2.0, yy, w, 8), g)
		draw_rect(Rect2(x - w / 2.0 + 2, yy - 2, w - 4, 2), g)
		draw_rect(Rect2(x - w / 2.0, yy + 7, w, 1), g.darkened(0.3))
		draw_rect(Rect2(x - w / 2.0 + 2, yy, 3, 1), g.lightened(0.25))
	for k in 10:
		var bx: float = x - 8.0 + float((k * 7) % 16)
		var by: float = y - 20.0 - float((k * 11) % 40)
		draw_rect(Rect2(bx, by, 2, 2), XMAS[(k + int(t * 2.0)) % 4])
	# estrela
	draw_rect(Rect2(x - 1, y - 66, 3, 3), Color("fde047"))
	draw_rect(Rect2(x, y - 67, 1, 5), Color("fde047"))
	draw_rect(Rect2(x - 2, y - 65, 5, 1), Color("fde047"))
	# presentes
	draw_rect(Rect2(x + 9, y - 10, 8, 6), Color("2563eb"))
	draw_rect(Rect2(x + 12, y - 10, 2, 6), Color("fde047"))
	draw_rect(Rect2(x - 17, y - 9, 7, 5), Color("dc2626"))
	draw_rect(Rect2(x - 14, y - 9, 1, 5), Color("ffffff"))


func _lantern(x: float, y: float, t: float) -> void:
	var sw: float = round(sin(t * 1.5) * 1.0)
	draw_rect(Rect2(x, y - 12, 1, 12), Color("6b5a44"))
	draw_rect(Rect2(x - 4 + sw, y, 9, 10), Color("ef4444"))
	draw_rect(Rect2(x - 3 + sw, y + 2, 7, 1), Color("fde047"))
	draw_rect(Rect2(x - 3 + sw, y + 6, 7, 1), Color("fde047"))
	draw_rect(Rect2(x - 2 + sw, y + 10, 5, 2), Color("7f1d1d"))


func _web(x: float, y: float, d: float) -> void:
	var c: Color = Color(0.92, 0.92, 0.95, 0.7)
	for k in 4:
		var r: float = 3.0 + k * 3.0
		for s in int(r):
			draw_rect(Rect2(x + d * s, y + r - s, 1, 1), c)
	for k in 3:
		draw_line(Vector2(x, y), Vector2(x + d * (14 - k * 5), y + k * 6 + 2), c)


func _pumpkin(x: float, y: float) -> void:
	if x < 0.0:
		return
	x = round(x)
	var o: Color = Color("f97316")
	draw_rect(Rect2(x - 6, y - 11, 13, 8), o)
	draw_rect(Rect2(x - 7, y - 9, 15, 5), o)
	draw_rect(Rect2(x - 2, y - 11, 1, 8), o.darkened(0.25))
	draw_rect(Rect2(x + 2, y - 11, 1, 8), o.darkened(0.25))
	draw_rect(Rect2(x, y - 14, 2, 3), Color("3f6212"))
	draw_rect(Rect2(x - 4, y - 9, 2, 2), Color("fde047"))
	draw_rect(Rect2(x + 3, y - 9, 2, 2), Color("fde047"))
	draw_rect(Rect2(x - 3, y - 6, 7, 1), Color("fde047"))


func _wreath(x: float, y: float) -> void:
	for a in 12:
		var ang: float = a / 12.0 * TAU
		draw_rect(Rect2(round(x + cos(ang) * 5.0) - 1, round(y + sin(ang) * 5.0) - 1, 3, 3), Color("166534"))
	draw_rect(Rect2(x - 2, y + 4, 5, 3), Color("dc2626"))
	draw_rect(Rect2(x - 4, y - 5, 2, 2), Color("dc2626"))
	draw_rect(Rect2(x + 3, y - 1, 2, 2), Color("fde047"))


# ---------------------------------------------------------------- luz da decoração (ADD, chamado pelo GlowDraw)

static func glow(ci: CanvasItem, o: Office, i: int, y: float, nt: float) -> void:
	var t: float = o.clock_s
	var ceil_y: float = y - o.FH + 12.0
	var iw: float = o.W - o.LIFT_W
	match o.decor:
		"natal":
			var a: float = 0.25 + 0.45 * nt
			for b in _bulbs(o, 4.0, o.label_left(i), ceil_y + 6.0, 5.0, t, i):
				ci.draw_rect(Rect2(float(b[0]) - 1, float(b[1]) - 1, 3, 4), Color(b[2], a * 0.5))
				ci.draw_rect(Rect2(float(b[0]), float(b[1]) + 2, 1, 3), Color(b[2], a * 0.25))
		"halloween":
			if i == 0:
				for px in [o.free_x(0, 14.0, iw * 0.35), o.free_x(0, 14.0, iw * 0.65)]:
					if float(px) < 0.0:
						continue
					var fl: float = 0.8 + 0.2 * sin(t * 9.0 + float(px))
					ci.draw_rect(Rect2(round(float(px)) - 8, y - 14, 17, 12), Color(1, 0.6, 0.15, (0.12 + 0.3 * nt) * fl))
		"junina":
			if i == 0:
				for lx in [iw * 0.3, iw * 0.7]:
					ci.draw_rect(Rect2(lx - 6, ceil_y + 20, 13, 14), Color(1, 0.5, 0.2, 0.1 + 0.25 * nt))


# ---------------------------------------------------------------- fogos de artifício (no céu, coordenadas da tela)

static func fireworks(ci: CanvasItem, o: Office, vs: Vector2, horizon: float, cp: Vector2) -> void:
	var nt: float = WorldLight.night(o)
	if nt < 0.12:
		return
	var t: float = o.clock_s
	var amount: int = 3 + int(nt * 4.0)
	var cols: Array = [Color("fde047"), Color("f472b6"), Color("60a5fa"), Color("4ade80"), Color("fb923c"), Color("e5e7eb"), Color("c084fc")]
	var period: float = 3.4
	for k in amount:
		var lt: float = t + k * period / float(amount) * 1.37
		var cyc: int = int(floor(lt / period))
		var u: float = fposmod(lt, period)
		var h: int = abs(hash(k * 7919 + cyc * 104729))
		# posição no mundo acima dos prédios ao longe, com parallax leve
		var wx: float = -260.0 + float(h % 1100)
		var sx: float = round(wx - (cp.x - o.W / 2.0) * 0.3 + vs.x / 2.0 - o.W / 2.0)
		var burst_y: float = horizon - 230.0 - float((h / 13) % 180)
		var c: Color = cols[(h / 7) % cols.size()]
		if u < 0.9:
			# foguete subindo com rastro
			var ry: float = round(lerp(horizon - 40.0, burst_y, u / 0.9))
			ci.draw_rect(Rect2(sx, ry, 1, 2), Color(1, 0.95, 0.8, 0.9))
			for s in 4:
				ci.draw_rect(Rect2(sx, ry + 3 + s * 3, 1, 1), Color(1, 0.8, 0.5, 0.5 - s * 0.1))
			continue
		var b: float = u - 0.9
		if b > 1.9:
			continue
		var r: float = 30.0 * (1.0 - exp(-3.2 * b))
		var fall: float = 9.0 * b * b
		var fade: float = clamp(1.0 - b / 1.9, 0.0, 1.0)
		var n: int = 16
		for s in n:
			var ang: float = float(s) / n * TAU + float(h % 10) * 0.1
			var px: float = round(sx + cos(ang) * r)
			var py: float = round(burst_y + sin(ang) * r * 0.9 + fall)
			var sz: float = 2.0 if b < 0.5 else 1.0
			ci.draw_rect(Rect2(px, py, sz, sz), Color(c, fade))
			# rastro
			var r2: float = r * 0.75
			ci.draw_rect(Rect2(round(sx + cos(ang) * r2), round(burst_y + sin(ang) * r2 * 0.9 + fall * 0.8), 1, 1), Color(c.lightened(0.3), fade * 0.5))
			# brilho que pisca no fim
			if b > 1.2 and (s + int(t * 12.0)) % 3 == 0:
				ci.draw_rect(Rect2(px, py + 2, 1, 1), Color(1, 1, 1, fade))
		if b < 0.15:
			ci.draw_rect(Rect2(sx - 3, burst_y - 3, 7, 7), Color(1, 1, 0.9, 0.6 * (1.0 - b / 0.15)))
