class_name Home
extends SideScene
## Casa do jogador em corte, no mesmo estilo do prédio: quitinete, apê, apê com varanda, cobertura.
## Cama (dormir), PC de casa (freelas, bolso), espelho, estante (troféus), planta da sequência e pet.

var tier: String = "quitinete"
var Wr: float = 300.0  # largura do cômodo
var pos: Dictionary = {}  # id -> x
var pet: Dictionary = {}  # {kind, name, x, dir, t, mode}
var sleeping: bool = false
var lamp_on: bool = true


func build_world() -> void:
	tier = Life.home()
	Wr = float(Life.HOMES[tier]["w"])
	cam_y_off = -48.0
	max_walkers = 0
	left_x = 2.0
	right_x = Wr - 4.0
	match tier:
		"quitinete":
			pos = {"porta": 16.0, "espelho": 44.0, "estante": 84.0, "pc": 150.0, "planta": 196.0, "cama": 250.0}
		"ape":
			pos = {"porta": 16.0, "espelho": 44.0, "sofa": 104.0, "estante": 172.0, "pc": 236.0, "planta": 284.0, "parede": 312.0, "cama": 372.0}
		"varanda":
			pos = {"porta": 16.0, "espelho": 44.0, "sofa": 104.0, "estante": 172.0, "pc": 236.0, "planta": 284.0, "parede": 312.0, "cama": 380.0}
			right_x = Wr + 70.0
		_:
			pos = {"porta": 16.0, "espelho": 44.0, "sofa": 110.0, "estante": 186.0, "pc": 256.0, "planta": 306.0, "cama": 440.0}
			right_x = Wr + 120.0
	add_spot("porta", pos["porta"], 22.0, "Sair para a rua" if Unlocks.has("rua") else "Porta")
	add_spot("espelho", pos["espelho"], 20.0, "Espelho")
	add_spot("estante", pos["estante"], 34.0, "Estante")
	add_spot("pc", pos["pc"], 30.0, "PC de casa")
	add_spot("planta", pos["planta"], 18.0, "Planta")
	add_spot("cama", pos["cama"], 44.0, "Dormir")
	if pos.has("sofa"):
		add_spot("sofa", pos["sofa"], 40.0, "Sofá")
	var pets: Array = Life.data()["pets"]
	if not pets.is_empty():
		var p0: Dictionary = pets[0]
		pet = {"kind": str(p0.get("kind", "gato")), "name": str(p0.get("name", "Bichinho")), "x": float(pos["planta"]) + 30.0, "dir": -1, "t": 2.0, "mode": "idle"}
		if pet["kind"] == "peixe":
			pet["x"] = float(pos["estante"])
		add_spot("pet", float(pet["x"]), 18.0, str(pet["name"]))
	_sprite("prop_desk1", float(pos["pc"]) - SEAT_DX, 0.0, 3)
	_sprite("prop_chair", float(pos["pc"]) - SEAT_DX, 0.0, 4)
	_sprite("prop_shelf", float(pos["estante"]), 0.0, 3)
	if pos.has("sofa"):
		_sprite("prop_sofa", float(pos["sofa"]), 0.0, 3)


func scene_step(delta: float) -> void:
	if pet.is_empty() or pet["kind"] == "peixe":
		return
	pet["t"] = float(pet["t"]) - delta
	if str(pet["mode"]) == "walk":
		var tx: float = float(pet["tx"])
		var x: float = float(pet["x"])
		var step: float = 22.0 * delta
		if absf(tx - x) <= step:
			pet["x"] = tx
			pet["mode"] = "idle"
			pet["t"] = randf_range(2.0, 6.0)
		else:
			pet["dir"] = 1 if tx > x else -1
			pet["x"] = x + step * float(pet["dir"])
	elif float(pet["t"]) <= 0.0:
		if randf() < 0.3:
			pet["mode"] = "sleep"
			pet["t"] = randf_range(5.0, 9.0)
		else:
			pet["mode"] = "walk"
			pet["tx"] = randf_range(40.0, Wr - 30.0)
	var sp: Dictionary = place_spot("pet")
	if not sp.is_empty():
		sp["x"] = pet["x"]


func ambient() -> Color:
	var d: float = daylight()
	var c: Color = Color(1, 1, 1).lerp(Color(0.5, 0.5, 0.7), 1.0 - d)
	if lamp_on and d < 0.9:
		c = c.lerp(Color(0.92, 0.86, 0.78), 0.55)
	if sleeping:
		c = c.lerp(Color(0.25, 0.27, 0.42), 0.7)
	return c


# ---------------------------------------------------------------- desenho

func _wall_col() -> Color:
	return {"quitinete": Color("e9dcc5"), "ape": Color("dce8e4"), "varanda": Color("e6e0f0"), "cobertura": Color("f1ece2")}.get(tier, Color("e9dcc5"))


func _floor_col() -> Color:
	return {"quitinete": Color("a8724a"), "ape": Color("9a6a48"), "varanda": Color("b78a5e"), "cobertura": Color("8b6a52")}.get(tier, Color("a8724a"))


func paint(c: CanvasItem, front: bool) -> void:
	if front:
		_paint_front(c)
		return
	var facade: Color = Color("b9906a") if tier in ["quitinete", "ape"] else Color("8ea0b5")
	var bx0: float = -10.0
	var bx1: float = Wr + 10.0
	var roof_top: float = -FH * 2.0 - 12.0 if tier != "cobertura" else -FH - 4.0
	# prédio: fachada em volta do apartamento (vizinhos em cima e embaixo)
	box(c, bx0, roof_top, bx1 - bx0, 420.0 - roof_top, facade)
	for y in range(int(roof_top), 420, 6):
		box(c, bx0, y, bx1 - bx0, 1, facade.darkened(0.08))
	box(c, bx0, roof_top, 2, 420.0 - roof_top, facade.lightened(0.15))
	box(c, bx1 - 2, roof_top, 2, 420.0 - roof_top, facade.darkened(0.25))
	if tier != "cobertura":
		_neighbor(c, -FH, 7)
		box(c, bx0 - 3, roof_top - 4, bx1 - bx0 + 6, 4, facade.darkened(0.35))
	else:
		box(c, bx0 - 3, roof_top - 4, bx1 - bx0 + 6, 4, Color("6b7280"))
	_neighbor(c, FH + 12.0, 3)
	_neighbor(c, FH * 2.0 + 12.0, 11)
	# o cômodo
	var ceil_y: float = -FH + 12.0
	var wall: Color = _wall_col()
	box(c, 0, ceil_y, Wr, -4.0 - ceil_y, wall)
	for x in range(6, int(Wr), 12):
		box(c, x, ceil_y + 5, 1, -34.0 - ceil_y, wall.darkened(0.03))
	box(c, 0, -28, Wr, 24, wall.darkened(0.06))
	box(c, 0, -29, Wr, 2, wall.darkened(0.2))
	box(c, 0, -7, Wr, 3, wall.darkened(0.35))
	box(c, 0, ceil_y, Wr, 3, wall.darkened(0.3))
	box(c, 0, ceil_y + 3, Wr, 2, wall.darkened(0.14))
	_room_window(c)
	if pos.has("parede"):
		var px: float = float(pos["parede"])
		box(c, px - 3, ceil_y, 6, 40, wall.darkened(0.25))
		box(c, px - 3, ceil_y + 40, 6, 2, wall.darkened(0.4))
	# chão
	var f: Color = _floor_col()
	box(c, 0, -4, Wr, 9, f)
	for x in range(0, int(Wr), 22):
		box(c, x + 5, -4, 1, 4, f.darkened(0.2))
		box(c, x + 16, 0, 1, 5, f.darkened(0.2))
	box(c, 0, -4, Wr, 1, f.lightened(0.22))
	box(c, -10, 5, Wr + 20, 7, Color("8f939c"))
	box(c, -10, 5, Wr + 20, 1, Color("b8bcc4"))
	# tapete
	box(c, float(pos["pc"]) - 60, -3, 50, 3, Color("7c3aed").lerp(wall, 0.4))
	_door(c)
	_mirror(c, float(pos["espelho"]))
	_poster(c, float(pos["pc"]) - 44, ceil_y + 16)
	if pos.has("sofa"):
		_tv(c, float(pos["sofa"]), ceil_y + 16)
	_trophies(c, float(pos["estante"]))
	_bed(c, float(pos["cama"]))
	_plant(c, float(pos["planta"]), Life.plant_stage())
	_ceiling_lamp(c, Wr * 0.35, ceil_y)
	_ceiling_lamp(c, Wr * 0.8, ceil_y)
	if tier == "varanda":
		_balcony(c)
	elif tier == "cobertura":
		_terrace(c)
	if not pet.is_empty():
		_pet(c)


func _paint_front(c: CanvasItem) -> void:
	# paredes de fora (corte) por cima do que passa atrás
	box(c, -10, -FH + 2.0, 10, FH + 3.0, Color("8d7360"))
	box(c, -10, -FH + 2.0, 2, FH + 3.0, Color("a88d78"))
	if tier in ["quitinete", "ape"]:
		box(c, Wr, -FH + 2.0, 10, FH + 3.0, Color("8d7360"))
		box(c, Wr + 8, -FH + 2.0, 2, FH + 3.0, Color("6e5848"))
	else:
		# porta de vidro da varanda
		box(c, Wr, -FH + 2.0, 10, 30, Color("8d7360"))
		box(c, Wr, -70, 10, 66, Color(0.62, 0.78, 0.88, 0.45))
		box(c, Wr, -71, 10, 2, Color("374151"))


func _neighbor(c: CanvasItem, y: float, seed_n: int) -> void:
	# andar do vizinho visto de fora: janelas
	for k in int(Wr / 70.0) + 1:
		var x: float = 20.0 + k * 70.0
		if x > Wr - 30.0:
			break
		var lit: bool = (seed_n * 7 + k * 13) % 10 < 6
		box(c, x - 2, y - 74, 40, 40, Color("4b3a30"))
		var cs: Array = sky_colors()
		var g: Color = (cs[1] as Color).lerp(cs[0], 0.5)
		if lit and night_k() > 0.2:
			g = Color("ffd98a")
		box(c, x, y - 72, 36, 36, g)
		box(c, x + 17, y - 72, 2, 36, Color("4b3a30"))
		box(c, x - 4, y - 34, 44, 2, Color("e5e7eb"))


func _room_window(c: CanvasItem) -> void:
	var x: float = float(pos["planta"]) - 6.0 if tier == "quitinete" else float(pos["pc"]) + 46.0
	var w: float = 56.0 if tier != "cobertura" else 90.0
	if tier == "cobertura":
		x = float(pos["cama"]) - 60.0
	var r: Rect2 = Rect2(round(x - w / 2.0), -80, w, 42)
	box(c, r.position.x - 3, r.position.y - 3, r.size.x + 6, r.size.y + 6, Color("3a3f48"))
	var cs: Array = sky_colors()
	for k in 7:
		box(c, r.position.x, r.position.y + floor(k * r.size.y / 7.0), r.size.x, ceil(r.size.y / 7.0) + 1, (cs[0] as Color).lerp(cs[1], k / 6.0))
	if night_k() > 0.5 and weather != "chuva":
		for k in 6:
			box(c, r.position.x + 4 + (k * 17) % int(w - 6), r.position.y + 3 + (k * 7) % 14, 1, 1, Color(1, 1, 0.9, 0.8))
	var bc: Color = (cs[1] as Color).lerp(Color("55648a"), 0.6).darkened(night_k() * 0.5)
	var bx: float = r.position.x
	var n: int = 91
	while bx < r.end.x:
		n = (n * 1103515245 + 12345) & 0x7fffffff
		var bw: float = 5 + n % 9
		var bh: float = 8 + (n / 13) % 18
		box(c, bx, r.end.y - bh, minf(bw, r.end.x - bx), bh, bc)
		if night_k() > 0.3:
			for wy in range(int(r.end.y - bh + 2), int(r.end.y - 1), 4):
				if (n + wy) % 3 == 0:
					box(c, bx + 2, wy, 1, 1, Color("ffd98a"))
		bx += bw + 1
	if weather == "chuva":
		var t: float = Time.get_ticks_msec() / 90.0
		for k in 10:
			var dx: float = fmod(k * 11.0 + t * 0.7, w)
			var dy: float = fmod(k * 7.0 + t * 3.0, r.size.y - 4)
			box(c, r.position.x + dx, r.position.y + dy, 1, 3, Color(0.8, 0.88, 1.0, 0.6))
	box(c, r.position.x + floor(w / 2.0) - 1, r.position.y, 2, r.size.y, Color("3a3f48"))
	box(c, r.position.x, r.position.y + 14, r.size.x, 1, Color("3a3f48"))
	box(c, r.position.x - 5, r.end.y + 2, r.size.x + 10, 3, Color("e5e7eb"))
	# cortina
	box(c, r.position.x - 6, r.position.y - 6, 7, r.size.y + 8, Color("c2410c").lerp(_wall_col(), 0.35))
	box(c, r.end.x - 1, r.position.y - 6, 7, r.size.y + 8, Color("c2410c").lerp(_wall_col(), 0.35))
	box(c, r.position.x - 8, r.position.y - 7, r.size.x + 16, 2, Color("6b4a32"))


func _door(c: CanvasItem) -> void:
	var x: float = float(pos["porta"])
	box(c, x - 10, -50, 20, 46, Color("3a2a20"))
	box(c, x - 8, -48, 16, 44, Color("8a5a35"))
	box(c, x - 6, -45, 12, 18, Color("9a6a40"))
	box(c, x - 6, -24, 12, 16, Color("9a6a40"))
	box(c, x + 5, -28, 2, 3, Color("fbbf24"))
	# capacho e chaves
	box(c, x - 9, -4, 18, 2, Color("78350f"))
	box(c, x + 12, -40, 6, 1, Color("6b7280"))
	box(c, x + 13, -39, 1, 3, Color("fbbf24"))


func _mirror(c: CanvasItem, x: float) -> void:
	box(c, x - 8, -66, 16, 58, Color("6b4a32"))
	box(c, x - 6, -64, 12, 54, Color("c7dbe8"))
	for k in 6:
		box(c, x - 6, -64 + k * 9, 12, 9, Color("c7dbe8").lerp(Color("eef6fb"), float(k % 2) * 0.4))
	c.draw_line(Vector2(x - 4, -20), Vector2(x + 3, -60), Color(1, 1, 1, 0.55))
	c.draw_line(Vector2(x - 1, -18), Vector2(x + 5, -42), Color(1, 1, 1, 0.3))
	box(c, x - 9, -8, 18, 3, Color("4b3a2a"))


func _poster(c: CanvasItem, x: float, y: float) -> void:
	box(c, x - 1, y - 1, 26, 20, Color("2b2f36"))
	box(c, x, y, 24, 18, Color("1e293b"))
	SideScene.text(c, x + 2, y + 8, "SELECT", Color("34d399"))
	box(c, x + 3, y + 11, 14, 1, Color("60a5fa"))
	box(c, x + 3, y + 14, 9, 1, Color("f472b6"))


func _tv(c: CanvasItem, x: float, y: float) -> void:
	box(c, x - 22, y, 44, 26, Color("111827"))
	var on: bool = night_k() > 0.3
	var t: float = Time.get_ticks_msec() / 700.0
	box(c, x - 20, y + 2, 40, 22, Color("1e3a8a").lerp(Color("60a5fa"), 0.5 + 0.3 * sin(t)) if on else Color("1f2937"))
	if on:
		box(c, x - 14, y + 14, 10, 6, Color("fbbf24"))
		box(c, x + 2, y + 8, 12, 12, Color("ef4444"))
	box(c, x - 2, y + 26, 4, 3, Color("374151"))


func _trophies(c: CanvasItem, x: float) -> void:
	# troféus em cima da estante: 1 por empresa com cargo acima de estagiário, + livros terminados
	var n: int = 0
	for co in G.COMPANIES:
		if G.cargo_index(co) >= 1:
			n += 1
	var books: int = 0
	for b in Life.data()["books"]:
		if int(Life.data()["books"][b]) >= 3:
			books += 1
	var y: float = -70.0
	for k in mini(n, 4):
		var tx: float = x - 26 + k * 12
		box(c, tx, y - 8, 7, 5, Color("facc15"))
		box(c, tx + 2, y - 3, 3, 2, Color("ca8a04"))
		box(c, tx + 1, y - 1, 5, 2, Color("78350f"))
		box(c, tx + 1, y - 7, 1, 2, Color("fef08a"))
	for k in mini(books, 5):
		box(c, x + 8 + k * 4, y - 10, 3, 10, [Color("3b82f6"), Color("10b981"), Color("ef4444"), Color("f59e0b"), Color("8b5cf6")][k])
	if n == 0 and books == 0:
		box(c, x - 6, y - 4, 12, 4, Color("9ca3af"))


func _bed(c: CanvasItem, x: float) -> void:
	var w: float = 64.0 if tier == "quitinete" else 72.0
	var x0: float = x - w / 2.0
	var blanket: Color = Color("2563eb") if not Life.has_item("edredom") else Color("be185d")
	box(c, x0, -24, w, 20, Color("6b4a32"))
	box(c, x0 + w - 4, -40, 6, 36, Color("5b3a22"))
	box(c, x0 + 2, -28, w - 6, 8, Color("f8fafc"))
	box(c, x0 + w - 18, -34, 14, 7, Color("e5e7eb"))
	box(c, x0 + w - 18, -34, 14, 1, Color("ffffff"))
	box(c, x0 + 2, -27, w - 22, 10, blanket)
	box(c, x0 + 2, -27, w - 22, 2, blanket.lightened(0.25))
	for k in 4:
		box(c, x0 + 6 + k * 10, -22, 4, 1, blanket.darkened(0.2))
	box(c, x0 + 2, -6, 4, 2, Color("3b2414"))
	box(c, x0 + w - 6, -6, 4, 2, Color("3b2414"))
	# criado-mudo com abajur
	box(c, x0 - 16, -18, 12, 14, Color("8a5a35"))
	box(c, x0 - 14, -16, 8, 1, Color("6b4a32"))
	box(c, x0 - 11, -26, 2, 8, Color("4b5563"))
	box(c, x0 - 15, -32, 10, 6, Color("fde68a") if lamp_on and night_k() > 0.2 else Color("e5e7eb"))
	if sleeping:
		# a pessoa deitada (cabeça no travesseiro) e o zzz
		disc(c, Vector2(x0 + w - 12, -31), 4, Color("e3ab80"))
		box(c, x0 + w - 16, -35, 8, 3, Color("4a2f22"))
		var t: float = Time.get_ticks_msec() / 600.0
		for k in 3:
			var zy: float = -44.0 - k * 7 - fmod(t, 1.0) * 4
			SideScene.text(c, x0 + w - 10 + k * 4, zy, "z", Color(1, 1, 1, 0.8 - k * 0.2))


func _plant(c: CanvasItem, x: float, stage: int) -> void:
	box(c, x - 7, -14, 14, 10, Color("b45309"))
	box(c, x - 8, -15, 16, 3, Color("c2410c"))
	box(c, x - 6, -14, 12, 1, Color("5a4636"))
	var g: Color = Color("3f8f4a")
	var g2: Color = Color("2a5e33")
	var sway: float = round(sin(Time.get_ticks_msec() / 900.0) * 1.0)
	if stage >= 1:
		box(c, x, -20, 1, 6, g2)
		box(c, x - 2, -21, 2, 2, g)
		box(c, x + 1, -22, 2, 2, g)
	if stage >= 2:
		box(c, x, -30, 1, 10, g2)
		disc(c, Vector2(x - 4 + sway, -25), 2, g)
		disc(c, Vector2(x + 4 + sway, -27), 2, g)
	if stage >= 3:
		box(c, x, -40, 1, 10, g2)
		disc(c, Vector2(x - 5 + sway, -33), 3, g)
		disc(c, Vector2(x + 5 + sway, -36), 3, g)
		disc(c, Vector2(x + sway, -41), 3, g.lightened(0.1))
	if stage >= 4:
		disc(c, Vector2(x - 6 + sway, -42), 3, g)
		disc(c, Vector2(x + 6 + sway, -45), 3, g)
		box(c, x + sway, -48, 1, 6, g2)
	if stage >= 5:
		for q in [Vector2(-6, -46), Vector2(6, -49), Vector2(0, -51)]:
			disc(c, Vector2(x + q.x + sway, q.y), 2, Color("f472b6"))
			box(c, x + q.x + sway, q.y, 1, 1, Color("fde047"))


func _ceiling_lamp(c: CanvasItem, x: float, ceil_y: float) -> void:
	box(c, x, ceil_y + 5, 1, 6, Color("4b5563"))
	box(c, x - 6, ceil_y + 11, 13, 4, Color("f8fafc") if lamp_on else Color("d1d5db"))
	box(c, x - 4, ceil_y + 15, 9, 1, Color("fde68a") if lamp_on and night_k() > 0.2 else Color("e5e7eb"))


func _balcony(c: CanvasItem) -> void:
	var x0: float = Wr + 10.0
	box(c, x0, -4, 70, 9, Color("9ca3af"))
	box(c, x0, -4, 70, 1, Color("d1d5db"))
	box(c, x0, 5, 70, 4, Color("6b7280"))
	box(c, x0 + 2, -26, 66, 2, Color("374151"))
	for k in 9:
		box(c, x0 + 3 + k * 8, -24, 1, 20, Color("374151"))
	box(c, x0 + 66, -26, 2, 22, Color("374151"))
	# vasos e cadeira
	box(c, x0 + 10, -12, 10, 8, Color("b45309"))
	disc(c, Vector2(x0 + 15, -17), 6, Color("3f8f4a"))
	box(c, x0 + 40, -14, 14, 2, Color("e5e7eb"))
	box(c, x0 + 52, -26, 2, 22, Color("e5e7eb"))
	box(c, x0 + 41, -12, 1, 8, Color("9ca3af"))


func _terrace(c: CanvasItem) -> void:
	var x0: float = Wr + 10.0
	box(c, x0, -4, 120, 9, Color("d6d3d1"))
	box(c, x0, -4, 120, 1, Color("f5f5f4"))
	box(c, x0, 5, 120, 4, Color("78716c"))
	# piscininha
	box(c, x0 + 20, -10, 60, 8, Color("0ea5e9"))
	var t: float = Time.get_ticks_msec() / 400.0
	for k in 6:
		box(c, x0 + 24 + k * 9, -9 + int(t + k) % 2, 4, 1, Color("bae6fd"))
	box(c, x0 + 18, -11, 64, 2, Color("e7e5e4"))
	# guarda-sol
	box(c, x0 + 98, -46, 2, 42, Color("78716c"))
	var um: PackedVector2Array = PackedVector2Array([Vector2(x0 + 80, -44), Vector2(x0 + 118, -44), Vector2(x0 + 99, -56)])
	c.draw_colored_polygon(um, Color("f97316"))
	box(c, x0 + 116, -30, 2, 26, Color("374151"))
	box(c, x0 + 2, -30, 2, 26, Color("374151"))
	box(c, x0 + 2, -31, 116, 2, Color(0.6, 0.75, 0.85, 0.6))


func _pet(c: CanvasItem) -> void:
	var x: float = round(float(pet["x"]))
	var dir: int = int(pet["dir"])
	var t: float = Time.get_ticks_msec() / 160.0
	var step: int = int(t) % 2 if str(pet["mode"]) == "walk" else 0
	match str(pet["kind"]):
		"peixe":
			# aquário em cima da estante
			var ax: float = float(pos["estante"]) - 14
			box(c, ax - 1, -95, 30, 20, Color("94a3b8"))
			box(c, ax, -94, 28, 18, Color(0.45, 0.75, 0.95, 0.85))
			var fx2: float = ax + 6 + fmod(t * 1.5, 16.0)
			box(c, fx2, -86, 5, 3, Color("f97316"))
			box(c, fx2 - 2, -86, 2, 3, Color("fb923c"))
			box(c, ax + 4, -78, 20, 2, Color("d6d3d1"))
		"cachorro":
			var col: Color = Color("c08a5a")
			if str(pet["mode"]) == "sleep":
				box(c, x - 8, -9, 16, 5, col)
				box(c, x + 6 * dir - 3, -10, 6, 5, col.darkened(0.1))
				SideScene.text(c, x + 6, -16, "z", Color(1, 1, 1, 0.7))
				return
			box(c, x - 7, -14, 14, 7, col)
			box(c, x + 6 * dir - 3, -19, 7, 7, col)
			box(c, x + 9 * dir - 1, -15, 3, 2, Color("3b2414"))
			box(c, x + 6 * dir - 3, -20, 2, 4, col.darkened(0.3))
			box(c, x - 6, -7, 2, 3 - step, col.darkened(0.2))
			box(c, x + 4, -7, 2, 2 + step, col.darkened(0.2))
			var wag: int = int(t * 2.0) % 2
			box(c, x - 9 * dir - (1 if dir > 0 else 0), -17 + wag, 2, 4, col)
			box(c, x + 7 * dir, -17, 1, 1, Color("111827"))
		_:
			var col2: Color = Color("f59e0b")
			if str(pet["mode"]) == "sleep":
				disc(c, Vector2(x, -7), 5, col2)
				box(c, x - 2, -11, 5, 2, col2.darkened(0.2))
				SideScene.text(c, x + 5, -15, "z", Color(1, 1, 1, 0.7))
				return
			box(c, x - 6, -12, 11, 6, col2)
			box(c, x + 4 * dir - 2, -17, 6, 6, col2)
			box(c, x + 4 * dir - 2, -19, 2, 2, col2.darkened(0.25))
			box(c, x + 4 * dir + 2, -19, 2, 2, col2.darkened(0.25))
			box(c, x + 6 * dir, -15, 1, 1, Color("111827"))
			box(c, x - 5, -6, 2, 2 - step, col2.darkened(0.2))
			box(c, x + 3, -6, 2, 1 + step, col2.darkened(0.2))
			box(c, x - 8 * dir - (1 if dir > 0 else 0), -16 + int(t) % 2, 1, 6, col2)
			for k in 3:
				box(c, x - 4 + k * 3, -12, 1, 3, col2.darkened(0.15))


func paint_lights(c: CanvasItem, k: float) -> void:
	if k <= 0.02:
		return
	var ceil_y: float = -FH + 12.0
	if lamp_on and not sleeping:
		for lx in [Wr * 0.35, Wr * 0.8]:
			halo(c, Vector2(lx, ceil_y + 16), 14, Color("fff1c4"), k * 1.2)
			cone(c, lx, ceil_y + 16, -4.0, 12.0, 80.0, Color("ffe7b0"), k * 0.8)
	var bx: float = float(pos["cama"]) - (64.0 if tier == "quitinete" else 72.0) / 2.0 - 10.0
	if lamp_on:
		halo(c, Vector2(bx, -29), 18, Color("ffd98a"), k * 1.3)
	# monitor de casa
	halo(c, Vector2(float(pos["pc"]) + 4, -40), 16, Color("60a5fa"), k)
	if pos.has("sofa") and not sleeping:
		halo(c, Vector2(float(pos["sofa"]), ceil_y + 28), 20, Color("60a5fa"), k * 0.8)
	_neighbor_lights(c, -FH, 7, k)
	_neighbor_lights(c, FH + 12.0, 3, k)
	_neighbor_lights(c, FH * 2.0 + 12.0, 11, k)


func _neighbor_lights(c: CanvasItem, y: float, seed_n: int, k: float) -> void:
	if tier == "cobertura" and y < 0:
		return
	for j in int(Wr / 70.0) + 1:
		var x: float = 20.0 + j * 70.0
		if x > Wr - 30.0:
			break
		if (seed_n * 7 + j * 13) % 10 < 6:
			box(c, x, y - 72, 36, 36, Color(1, 0.8, 0.45, 0.4 * k))
			halo(c, Vector2(x + 18, y - 54), 16, Color("ffcf7a"), k * 0.7)


## Dormir: deita, escurece e chama cb.
func go_sleep(cb: Callable) -> void:
	control = false
	await walk_to_spot("cama")
	player.visible = false
	sleeping = true
	lamp_on = false
	Sfx.play("whoosh")
	var t: float = 0.0
	while t < 1.4:
		await get_tree().process_frame
		t += get_process_delta_time()
		clock = minf(clock + 4.0, 1439.0)
	cb.call()
