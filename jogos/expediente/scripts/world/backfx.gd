class_name BackFx
extends Node2D
## Coisas da parede que mexem a cada quadro (z 1, por baixo da sombra): ponteiros do relógio
## andando com a hora do jogo, gotas escorrendo nas janelas, aleta do ar-condicionado, ventoinha e
## antena do telhado, letreiro de neon com uma letra falhando à noite.

var office: Office


func _process(_d: float) -> void:
	queue_redraw()


func _draw() -> void:
	var o: Office = office
	var view: Rect2 = WorldLight.view_rect(o)
	var t: float = o.clock_s
	var wet: bool = o.weather in ["chuva", "tempestade"]
	for i in o.n_floors:
		if not WorldLight.floor_visible(o, i, view):
			continue
		var y: float = o.fy(i)
		var ceil_y: float = y - o.FH + 12.0
		for it in o.floors[i]["items"]:
			match str(it["t"]):
				"clock":
					_hands(float(it["x"]), y)
				"win":
					if wet:
						_rain_on_glass(float(it["x"]), float(it["w"]), y, t)
		var kind: String = str(o.floors[i].get("kind", ""))
		if kind != "frente" and kind != "deposito" and o.power:
			var ax: float = o.ac_x(i)
			var fl: float = round(sin(t * 0.8 + i) * 1.0)
			draw_rect(Rect2(ax - 12, ceil_y + 17 + max(0.0, fl), 24, 1), Color("cbd5e1"))
	_roof(t)


func _hands(x: float, y: float) -> void:
	var o: Office = office
	var c: Vector2 = Vector2(round(x), y - 66)
	var m: float = o.minute
	var a_h: float = fmod(m / 60.0, 12.0) / 12.0 * TAU
	var a_m: float = fmod(m, 60.0) / 60.0 * TAU
	var a_s: float = fmod(m, 1.0) * TAU
	draw_line(c, c + Vector2(sin(a_h), -cos(a_h)) * 3.5, Color("111827"), 1.0)
	draw_line(c, c + Vector2(sin(a_m), -cos(a_m)) * 5.5, Color("111827"), 1.0)
	var sp: Vector2 = c + Vector2(sin(a_s), -cos(a_s)) * 6.0
	draw_rect(Rect2(round(sp.x), round(sp.y), 1, 1), Color("dc2626"))
	draw_rect(Rect2(c.x, c.y, 1, 1), Color("dc2626"))


func _rain_on_glass(x: float, w: float, y: float, t: float) -> void:
	var x0: float = round(x - w / 2.0)
	var top: float = y - 76.0
	var hh: float = 36.0
	for k in 5:
		var gx: float = x0 + 2.0 + fposmod(k * 9.0 + x, w - 4.0)
		var sp: float = 9.0 + float(k % 3) * 5.0
		var gy: float = fposmod(t * sp + k * 7.0, hh + 6.0) - 3.0
		if gy < 0.0 or gy > hh - 2.0:
			continue
		draw_rect(Rect2(gx, top + round(gy), 1, 2), Color(0.85, 0.92, 1.0, 0.55))
		draw_rect(Rect2(gx, top + round(gy) - 3, 1, 3), Color(0.85, 0.92, 1.0, 0.2))


func _roof(t: float) -> void:
	var o: Office = office
	var top_y: float = o.fy(o.n_floors - 1) - o.FH + 12.0
	var out: Color = o.outside
	var W: float = o.W
	# ventoinha do ar-condicionado do telhado
	var fan: int = int(t * 11.0) % 2
	draw_rect(Rect2(W - 75 + fan, top_y - 21, 6 - fan * 2, 2), Color("94a3b8") * out)
	# luz da antena
	if o.n_floors > 3:
		var on: bool = int(t / 0.6) % 2 == 0
		draw_rect(Rect2(W - 27, top_y - 78, 4, 3), Color("ef4444") if on else Color("7f1d1d"))
	# letreiro: acende de noite e uma letra falha
	var lit: float = WorldLight.night(o)
	if lit > 0.15 and o.power:
		var col: Color = G.COMPANIES[o.company]["color"]
		var txt: String = str(G.COMPANIES[o.company]["name"]).to_upper()
		var size: int = 16
		var tw: float = Px.text_w(txt, size, true)
		var sx: float = round(W / 2.0 - tw / 2.0)
		var sy: float = top_y - 36
		var bad: int = abs(hash(o.company)) % max(1, txt.length())
		var x: float = sx
		for k in txt.length():
			var ch: String = txt[k]
			var cw: float = Px.bold().get_string_size(ch, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x
			var on2: bool = true
			if k == bad:
				var ph: float = fposmod(t, 4.3)
				on2 = not (ph > 3.2 and int(ph * 14.0) % 2 == 0) and not (ph > 1.0 and ph < 1.15)
			if on2 and ch != " ":
				draw_string(Px.bold(), Vector2(x, sy + 2), ch, HORIZONTAL_ALIGNMENT_LEFT, -1, size, col.lightened(0.45).lerp(Color(1, 1, 1), 0.2))
			x += cw
