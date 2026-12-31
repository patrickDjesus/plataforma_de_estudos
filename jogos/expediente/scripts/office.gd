class_name Office
extends Node
## O prédio da empresa em pixel art, visto em corte: andares, elevador, gente trabalhando,
## céu que muda com a hora e a rua lá embaixo. Mantém a interface que o Day usa.

signal monitor_clicked
signal talk_requested(id: String)
signal customer_bought(item: String)  # cliente da rua comprou algo (para o banco vivo)
signal lift_used(pid: String, from_floor: int, to_floor: int)  # [leva C] alguém entrou no elevador
signal wandered(pid: String, floor_i: int)  # [leva C] colega de mesa extra foi até a copa/sofá
var fx: Node2D  # camada livre por cima do prédio para eventos/clima/decoração (z 40)

const FH: float = 104.0  # altura de um andar (px)
const LIFT_W: float = 40.0
const WALL: float = 8.0
const SEAT_DX: float = 17.0  # pessoa sentada fica 17 px do centro do desenho da mesa
const CLIENTS: int = 24  # clientes da rua diferentes por dia (gerados em segundo plano)
var day_tag: int = 0

var company: String = ""
var W: float = 400.0
var floors: Array = []
var n_floors: int = 1
var player_floor: int = 0

var vp: SubViewport
var view: TextureRect
var world: Node2D
var cam: Camera2D
var sky: SkyLayer
var shell: BuildingDraw
var glow: GlowDraw
var cabin: CabinDraw
var hint: HintDraw
var screen_ui: Control
var px_scale: int = 3

var player: Pawn
var people: Dictionary = {}  # id -> Pawn
var homes: Dictionary = {}  # id -> {floor, x, dir, kind}
var player_desk: Dictionary = {}
var extras: Array = []
var hangouts: Array = []  # {floor, x}
var cars: Array = []
var customers: Array = []

var cam_mode: String = "menu"
var control: bool = false
var frozen: bool = false
var minute: float = 600.0
var menu_t: float = 0.0
var wander_t: float = 3.0
var car_t: float = 1.0
var cust_t: float = 4.0
var visitor: Pawn
var visitor_id: String = ""
var _sit_cb: Callable
var cam_target: Vector2 = Vector2.ZERO
var talking_to: Pawn = null

# elevador
var lift_y: float = 0.0
var lift_target: int = -1
var lift_reqs: Array = []
var lift_wait: float = 0.0
var lift_door: float = 1.0  # 1 = aberta


## Pawn de uma pessoa do prédio (ou null).
func pawn_of(pid: String) -> Pawn:
	if pid == "player" or pid == "me":
		return player
	return people.get(pid, null)


# ---- interface visual para os sistemas (esboços; leva K/D preenchem o desenho)
var weather: String = "sol"  # sol, nublado, chuva, tempestade
var power: bool = true
var decor: String = ""  # natal, junina, aniversario, blackfriday, reveillon...


func set_weather(kind: String) -> void:
	weather = kind


func set_power(on: bool) -> void:
	power = on


func set_decor(kind: String) -> void:
	decor = kind


## Balão de fala sobre uma pessoa.
func say(pid: String, text: String, secs: float = 2.5) -> void:
	var p: Pawn = pawn_of(pid)
	if p:
		p.say(text, secs)


## Emote em balão (!, ?, coracao, raiva, suor, ideia, zzz, nota, cafe).
func emote(pid: String, kind: String) -> void:
	var p: Pawn = pawn_of(pid)
	if p:
		p.emote(kind)


func _ready() -> void:
	screen_ui = Control.new()
	screen_ui.visible = false
	add_child(screen_ui)


# ---------------------------------------------------------------- montagem

func build(c: String) -> void:
	company = c
	# clientes do dia: gente nova a cada dia jogado, montada em segundo plano
	day_tag = randi() % 100000
	var cl: Array = []
	for i in CLIENTS:
		cl.append("cliente_%d_%d" % [day_tag, i])
	BodyGen.warm(cl)
	var layer: CanvasLayer = CanvasLayer.new()
	layer.layer = -1
	add_child(layer)
	vp = SubViewport.new()
	vp.snap_2d_transforms_to_pixel = true
	vp.snap_2d_vertices_to_pixel = true
	vp.canvas_item_default_texture_filter = Viewport.DEFAULT_CANVAS_ITEM_TEXTURE_FILTER_NEAREST
	vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	add_child(vp)
	view = TextureRect.new()
	view.texture = vp.get_texture()
	view.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	view.stretch_mode = TextureRect.STRETCH_SCALE
	view.mouse_filter = Control.MOUSE_FILTER_PASS
	view.gui_input.connect(_on_view_input)
	layer.add_child(view)
	sky = SkyLayer.new()
	sky.office = self
	var bg: CanvasLayer = CanvasLayer.new()
	bg.layer = -5
	vp.add_child(bg)
	bg.add_child(sky)
	world = Node2D.new()
	vp.add_child(world)
	cam = Camera2D.new()
	world.add_child(cam)
	floors = _layout(c)
	n_floors = floors.size()
	for i in n_floors:
		# luminária não fica embaixo da placa do andar
		var lw: float = Px.text_w(("%d " % i if i > 0 else "T ") + str(floors[i]["name"]).to_upper())
		var limit: float = W - LIFT_W - lw - 30.0
		for it in floors[i]["items"]:
			if str(it["t"]) == "lamp" and float(it["x"]) > limit:
				it["x"] = limit
	shell = BuildingDraw.new()
	shell.office = self
	world.add_child(shell)
	glow = GlowDraw.new()
	glow.office = self
	glow.z_index = 40
	var gm: CanvasItemMaterial = CanvasItemMaterial.new()
	gm.blend_mode = CanvasItemMaterial.BLEND_MODE_ADD
	glow.material = gm
	world.add_child(glow)
	cabin = CabinDraw.new()
	cabin.office = self
	cabin.z_index = 2
	world.add_child(cabin)
	var front: CabinFront = CabinFront.new()
	front.office = self
	front.z_index = 30
	world.add_child(front)
	hint = HintDraw.new()
	hint.office = self
	hint.z_index = 50
	world.add_child(hint)
	fx = Node2D.new()
	fx.z_index = 40
	world.add_child(fx)
	_place_things()
	get_viewport().size_changed.connect(_resize)
	_resize()
	apply_quality()
	cam.position = Vector2(W / 2.0, fy(player_floor) - 40.0)
	cam_target = cam.position
	set_time(600.0)


func _resize() -> void:
	var s: Vector2 = Vector2(get_viewport().get_visible_rect().size)
	px_scale = clampi(int(round(s.y / 300.0)), 2, 8)
	vp.size = Vector2i(ceili(s.x / px_scale), ceili(s.y / px_scale))
	view.position = Vector2.ZERO
	view.size = Vector2(vp.size) * px_scale


func fy(i: int) -> float:
	return -float(i) * FH


func lift_x() -> float:
	return W - LIFT_W / 2.0


func apply_quality() -> void:
	var q: int = G.quality()
	if glow:
		glow.visible = q >= 1
	if sky:
		sky.clouds = q >= 1


# ---------------------------------------------------------------- plantas dos prédios

func _f(name: String, wall: Color, wall2: Color, flo: Color, items: Array, style: String = "wood") -> Dictionary:
	return {"name": name, "wall": wall, "wall2": wall2, "floor": flo, "style": style, "items": items}


func _layout(c: String) -> Array:
	var cd: Dictionary = G.COMPANIES.get(c, {})
	if not (cd.get("floors", []) as Array).is_empty():
		return _generic(cd)
	match c:
		"padaria":
			W = 400.0
			player_floor = 1
			return [
				_f("Padaria", Color("f3e3c3"), Color("dfe9f2"), Color("b07a4f"), [
					{"t": "door"}, {"t": "win", "x": 60, "w": 44}, {"t": "logo", "x": 150},
					{"t": "prop", "s": "counter", "x": 150}, {"t": "stand", "who": "carla", "x": 168, "dir": -1},
					{"t": "prop", "s": "bread", "x": 245}, {"t": "prop", "s": "oven", "x": 305},
					{"t": "stand", "who": "jorge", "x": 280, "dir": 1}, {"t": "prop", "s": "plant_mid", "x": 100},
					{"t": "clock", "x": 245}, {"t": "lamp", "x": 90}, {"t": "lamp", "x": 200}, {"t": "lamp", "x": 300},
				], "tile"),
				_f("Escritório", Color("cfe3d4"), Color("a9c7b2"), Color("8a6446"), [
					{"t": "win", "x": 45, "w": 40}, {"t": "desk", "who": "player", "x": 85, "dir": 1, "v": 2},
					{"t": "prop", "s": "boxes", "x": 165}, {"t": "poster", "x": 160, "c": Color("f59e0b")},
					{"t": "desk", "who": "lucia", "x": 245, "dir": 1, "v": 2}, {"t": "prop", "s": "shelf", "x": 315},
					{"t": "prop", "s": "plant_big", "x": 22}, {"t": "win", "x": 240, "w": 40},
					{"t": "lamp", "x": 90}, {"t": "lamp", "x": 250}, {"t": "prop", "s": "cooler", "x": 200},
				]),
			]
		"loja":
			W = 500.0
			player_floor = 2
			return [
				_f("Recepção", Color("e6edf7"), Color("c9d6ea"), Color("6c7a91"), [
					{"t": "door"}, {"t": "logo", "x": 230}, {"t": "desk", "who": "x", "x": 230, "dir": 1, "v": 1},
					{"t": "prop", "s": "sofa", "x": 110}, {"t": "prop", "s": "plant_big", "x": 45}, {"t": "prop", "s": "vending", "x": 400},
					{"t": "prop", "s": "tree", "x": 320}, {"t": "win", "x": 110, "w": 56}, {"t": "lamp", "x": 110}, {"t": "lamp", "x": 260}, {"t": "lamp", "x": 380},
				], "tile"),
				_f("Vendas e suporte", Color("f2eadf"), Color("e1d3bf"), Color("566173"), [
					{"t": "desk", "who": "caio", "x": 55, "dir": 1, "v": 1}, {"t": "desk", "who": "x", "x": 140, "dir": 1, "v": 1},
					{"t": "desk", "who": "rafa", "x": 225, "dir": 1, "v": 1}, {"t": "desk", "who": "x", "x": 310, "dir": 1, "v": 1},
					{"t": "prop", "s": "cooler", "x": 400}, {"t": "poster", "x": 100, "c": Color("3b82f6")}, {"t": "board", "x": 270},
					{"t": "win", "x": 185, "w": 40}, {"t": "win", "x": 365, "w": 40}, {"t": "lamp", "x": 100}, {"t": "lamp", "x": 270},
				], "carpet"),
				_f("Dados", Color("dde7f3"), Color("c3d2e6"), Color("7c5a3e"), [
					{"t": "desk", "who": "player", "x": 60, "dir": 1, "v": 1}, {"t": "desk", "who": "leo", "x": 150, "dir": 1, "v": 1},
					{"t": "desk", "who": "duda", "x": 240, "dir": 1, "v": 1}, {"t": "prop", "s": "printer", "x": 315},
					{"t": "prop", "s": "cabinet", "x": 355}, {"t": "prop", "s": "plant_mid", "x": 405},
					{"t": "win", "x": 105, "w": 40}, {"t": "board", "x": 195}, {"t": "win", "x": 290, "w": 40},
					{"t": "lamp", "x": 100}, {"t": "lamp", "x": 260}, {"t": "clock", "x": 380},
				]),
				_f("Gerência e copa", Color("f6e7d3"), Color("e8d2b4"), Color("8a6446"), [
					{"t": "desk", "who": "bia", "x": 60, "dir": 1, "v": 2}, {"t": "prop", "s": "shelf", "x": 135},
					{"t": "prop", "s": "meeting", "x": 240}, {"t": "prop", "s": "coffee", "x": 350}, {"t": "prop", "s": "sofa", "x": 410},
					{"t": "win", "x": 240, "w": 64}, {"t": "poster", "x": 350, "c": Color("ec4899")}, {"t": "lamp", "x": 90}, {"t": "lamp", "x": 240}, {"t": "lamp", "x": 380},
				], "wood"),
			]
		_:
			W = 520.0
			player_floor = 5
			var fl: Array = []
			fl.append(_f("Saguão", Color("e9ecef"), Color("cfd6dd"), Color("7d8794"), [
				{"t": "door"}, {"t": "logo", "x": 245}, {"t": "desk", "who": "x", "x": 245, "dir": 1, "v": 0},
				{"t": "prop", "s": "tree", "x": 60}, {"t": "prop", "s": "sofa", "x": 140}, {"t": "prop", "s": "tree", "x": 330},
				{"t": "prop", "s": "vending", "x": 415}, {"t": "win", "x": 140, "w": 64}, {"t": "lamp", "x": 140}, {"t": "lamp", "x": 300}, {"t": "lamp", "x": 420},
			], "tile"))
			for k in 3:
				var nm: String = ["Operações", "Operações Américas", "Operações Europa"][k]
				var wc: Color = [Color("e3ecf1"), Color("eceae1"), Color("e6e3ee")][k]
				fl.append(_f(nm, wc, wc.darkened(0.08), Color("5b6472"), [
					{"t": "desk", "who": "x", "x": 50, "dir": 1, "v": 0}, {"t": "desk", "who": "x", "x": 130, "dir": 1, "v": 0},
					{"t": "desk", "who": "x", "x": 210, "dir": 1, "v": 0}, {"t": "desk", "who": "x", "x": 290, "dir": 1, "v": 0},
					{"t": "desk", "who": "x", "x": 370, "dir": 1, "v": 0}, {"t": "prop", "s": "plant_mid", "x": 445},
					{"t": "win", "x": 90, "w": 40}, {"t": "win", "x": 250, "w": 40}, {"t": "board", "x": 410},
					{"t": "lamp", "x": 90}, {"t": "lamp", "x": 250}, {"t": "lamp", "x": 410},
				], "carpet"))
			fl.append(_f("Servidores", Color("2c3340"), Color("232934"), Color("3d4552"), [
				{"t": "prop", "s": "server", "x": 50}, {"t": "prop", "s": "server", "x": 95}, {"t": "prop", "s": "server", "x": 140},
				{"t": "prop", "s": "server", "x": 185}, {"t": "prop", "s": "server", "x": 230}, {"t": "desk", "who": "x", "x": 320, "dir": 1, "v": 0},
				{"t": "prop", "s": "cabinet", "x": 400}, {"t": "prop", "s": "boxes", "x": 440},
				{"t": "lamp", "x": 120, "c": Color("38bdf8")}, {"t": "lamp", "x": 330, "c": Color("38bdf8")},
			], "tile"))
			fl.append(_f("Dados", Color("dbe9e3"), Color("bdd6cb"), Color("7c5a3e"), [
				{"t": "desk", "who": "player", "x": 55, "dir": 1, "v": 0}, {"t": "desk", "who": "marcos", "x": 140, "dir": 1, "v": 0},
				{"t": "desk", "who": "julia", "x": 225, "dir": 1, "v": 0}, {"t": "desk", "who": "pedro", "x": 310, "dir": 1, "v": 0},
				{"t": "prop", "s": "printer", "x": 385}, {"t": "prop", "s": "plant_big", "x": 440},
				{"t": "win", "x": 100, "w": 40}, {"t": "board", "x": 270}, {"t": "lamp", "x": 100}, {"t": "lamp", "x": 270}, {"t": "lamp", "x": 420},
			]))
			fl.append(_f("Copa", Color("f7e6cf"), Color("ecd0aa"), Color("8a6446"), [
				{"t": "prop", "s": "coffee", "x": 60}, {"t": "prop", "s": "cooler", "x": 100}, {"t": "prop", "s": "vending", "x": 145},
				{"t": "prop", "s": "meeting", "x": 265}, {"t": "prop", "s": "sofa", "x": 390}, {"t": "prop", "s": "plant_big", "x": 450},
				{"t": "win", "x": 265, "w": 72}, {"t": "poster", "x": 390, "c": Color("10b981")}, {"t": "lamp", "x": 100}, {"t": "lamp", "x": 265}, {"t": "lamp", "x": 400},
			], "wood"))
			fl.append(_f("Finanças", Color("eef0e4"), Color("d9dcc8"), Color("5b6472"), [
				{"t": "desk", "who": "x", "x": 50, "dir": 1, "v": 0}, {"t": "desk", "who": "x", "x": 130, "dir": 1, "v": 0},
				{"t": "desk", "who": "x", "x": 210, "dir": 1, "v": 0}, {"t": "prop", "s": "cabinet", "x": 285}, {"t": "prop", "s": "cabinet", "x": 318},
				{"t": "desk", "who": "x", "x": 390, "dir": 1, "v": 0}, {"t": "win", "x": 170, "w": 40}, {"t": "clock", "x": 300},
				{"t": "lamp", "x": 90}, {"t": "lamp", "x": 250}, {"t": "lamp", "x": 410},
			], "carpet"))
			fl.append(_f("Reuniões", Color("e5e8ef"), Color("cdd3df"), Color("4b5563"), [
				{"t": "prop", "s": "meeting", "x": 100}, {"t": "prop", "s": "meeting", "x": 310}, {"t": "prop", "s": "plant_big", "x": 205},
				{"t": "prop", "s": "plant_big", "x": 420}, {"t": "board", "x": 100}, {"t": "board", "x": 310}, {"t": "lamp", "x": 100}, {"t": "lamp", "x": 310},
			], "carpet"))
			fl.append(_f("Diretoria", Color("e8dcc8"), Color("cdb48f"), Color("6b4a32"), [
				{"t": "desk", "who": "helena", "x": 70, "dir": 1, "v": 2}, {"t": "prop", "s": "shelf", "x": 155},
				{"t": "prop", "s": "plant_big", "x": 215}, {"t": "desk", "who": "kenji", "x": 300, "dir": 1, "v": 2},
				{"t": "prop", "s": "sofa", "x": 410}, {"t": "win", "x": 300, "w": 72}, {"t": "logo", "x": 410},
				{"t": "lamp", "x": 90}, {"t": "lamp", "x": 300}, {"t": "lamp", "x": 420},
			], "wood"))
			return fl


# ---------------------------------------------------------------- planta montada pelos dados (empresas novas)

const KIND_COLORS: Dictionary = {
	"frente": ["f1e6d2", "dcc9a8", "8a6446", "tile"], "escritorio": ["e3ecf1", "c8d6e0", "5b6472", "carpet"],
	"dados": ["dbe9e3", "bdd6cb", "7c5a3e", "wood"], "copa": ["f7e6cf", "ecd0aa", "8a6446", "wood"],
	"reuniao": ["e5e8ef", "cdd3df", "4b5563", "carpet"], "servidores": ["2c3340", "232934", "3d4552", "tile"],
	"diretoria": ["e8dcc8", "cdb48f", "6b4a32", "wood"], "deposito": ["d9d4c7", "bfb8a6", "6b6256", "tile"],
	"cozinha": ["f3e3c3", "e2cfa4", "b07a4f", "tile"], "oficina": ["d6dbe0", "b9c0c8", "55595f", "tile"],
}


func _generic(cd: Dictionary) -> Array:
	var size: String = str(cd.get("size_id", "pequena"))
	W = {"pequena": 420.0, "media": 500.0, "grande": 540.0}.get(size, 460.0)
	var fl: Array = cd["floors"]
	player_floor = clampi(int(cd.get("player_floor", 1)), 0, fl.size() - 1)
	var by_floor: Dictionary = {}
	for pid in cd["team"]:
		var pf: int = int(G.person(pid).get("floor", -1))
		if pf < 0 or pf >= fl.size():
			pf = player_floor
		if not by_floor.has(pf):
			by_floor[pf] = []
		by_floor[pf].append(pid)
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash(str(cd["id"]))
	var out: Array = []
	var usable: float = W - LIFT_W - 30.0
	for i in fl.size():
		var kind: String = str(fl[i].get("kind", "escritorio"))
		var col: Array = KIND_COLORS.get(kind, KIND_COLORS["escritorio"])
		var items: Array = []
		var who: Array = (by_floor.get(i, []) as Array).duplicate()
		if i == player_floor:
			who.push_front("player")
		var v: int = rng.randi() % 3
		match kind:
			"frente", "cozinha", "oficina", "deposito":
				if i == 0:
					items.append({"t": "door"})
				var front: Array = {"frente": ["counter", "shelf", "plant_mid", "boxes"], "cozinha": ["counter", "oven", "bread", "shelf"],
					"oficina": ["boxes", "cabinet", "shelf", "boxes"], "deposito": ["shelf", "boxes", "cabinet", "boxes"]}[kind]
				var x0: float = 110.0 if i == 0 else 40.0
				var step: float = (usable - x0) / 5.0
				for k in front.size():
					items.append({"t": "prop", "s": front[k], "x": x0 + step * (k + 0.5)})
				var sx: float = x0 + step * 0.5 + 18.0
				for pid in who:
					if pid == "player":
						items.append({"t": "desk", "who": "player", "x": W - LIFT_W - 70.0, "dir": -1, "v": v})
					else:
						items.append({"t": "stand", "who": pid, "x": sx, "dir": 1})
						sx += step * 1.6
				if i == 0:
					items.append({"t": "logo", "x": x0 + step * 2.0})
				items.append({"t": "win", "x": 60.0 if i == 0 else x0 + step * 3.5, "w": 44})
			"copa":
				items += [{"t": "prop", "s": "coffee", "x": 50}, {"t": "prop", "s": "cooler", "x": 92}, {"t": "prop", "s": "vending", "x": 135},
					{"t": "prop", "s": "meeting", "x": usable * 0.55}, {"t": "prop", "s": "sofa", "x": usable * 0.86},
					{"t": "win", "x": usable * 0.55, "w": 64}, {"t": "poster", "x": usable * 0.86, "c": cd["color"]}]
				for pid in who:
					items.append({"t": "stand", "who": pid, "x": usable * 0.7, "dir": -1})
			"reuniao":
				items += [{"t": "prop", "s": "meeting", "x": usable * 0.28}, {"t": "prop", "s": "meeting", "x": usable * 0.72},
					{"t": "prop", "s": "plant_big", "x": usable * 0.5}, {"t": "board", "x": usable * 0.28}, {"t": "board", "x": usable * 0.72}]
				for pid in who:
					items.append({"t": "stand", "who": pid, "x": usable * 0.5 + 24.0, "dir": -1})
			"servidores":
				for k in 5:
					items.append({"t": "prop", "s": "server", "x": 50.0 + 45.0 * k})
				items.append({"t": "prop", "s": "cabinet", "x": usable - 30.0})
				var sxx: float = 300.0
				for pid in who:
					items.append({"t": "desk", "who": pid, "x": sxx, "dir": 1, "v": 0})
					sxx += 70.0
			_:
				# escritório, dados, diretoria: mesas em fila
				var n_desk: int = 4 if kind != "diretoria" else 2
				n_desk = max(n_desk, who.size())
				var gap: float = (usable - 40.0) / float(n_desk)
				for k in n_desk:
					var x: float = 40.0 + gap * (k + 0.35)
					var w2: String = str(who[k]) if k < who.size() else "x"
					items.append({"t": "desk", "who": w2, "x": x, "dir": 1, "v": 2 if kind == "diretoria" else v})
				items.append({"t": "prop", "s": ["plant_big", "printer", "cabinet", "plant_mid"][rng.randi() % 4], "x": usable + 8.0})
				items.append({"t": "win", "x": 40.0 + gap * 0.85, "w": 40})
				if n_desk > 2:
					items.append({"t": "board", "x": 40.0 + gap * 1.85})
				if kind == "diretoria":
					items.append({"t": "prop", "s": "sofa", "x": usable - 40.0})
				else:
					items.append({"t": "clock", "x": 40.0 + gap * 2.85})
		for lx in [usable * 0.2, usable * 0.55, usable * 0.85]:
			items.append({"t": "lamp", "x": lx, "c": Color("38bdf8")} if kind == "servidores" else {"t": "lamp", "x": lx})
		var wall: Color = Color(col[0])
		out.append(_f(str(fl[i].get("name", kind.capitalize())), wall, Color(col[1]), Color(col[2]), items, col[3]))
	return out


func _place_things() -> void:
	var x_i: int = 0
	for i in n_floors:
		var fl: Dictionary = floors[i]
		var y: float = fy(i)
		for it in fl["items"]:
			match str(it["t"]):
				"prop":
					_sprite("prop_" + str(it["s"]), float(it["x"]), y, 3)
					if str(it["s"]) in ["coffee", "cooler", "vending", "sofa"]:
						hangouts.append({"floor": i, "x": float(it["x"])})
					if str(it["s"]) == "meeting":
						hangouts.append({"floor": i, "x": float(it["x"]) - 30})
						hangouts.append({"floor": i, "x": float(it["x"]) + 30})
				"desk":
					var who: String = str(it["who"])
					var dir: int = int(it["dir"])
					var x: float = float(it["x"])
					_sprite("prop_desk%d" % int(it["v"]), x - SEAT_DX * dir, y, 3, dir < 0)
					_sprite("prop_chair", x - SEAT_DX * dir, y, 4, dir < 0)
					if who == "x":
						who = "x%02d" % (x_i % 24)
						x_i += 1
						extras.append(who)
					homes[who] = {"floor": i, "x": x, "dir": dir, "kind": "desk"}
					if who == "player":
						player_desk = homes[who]
					var p: Pawn = _pawn(who, i, x)
					p.sit_down(x, dir, who != "player")
					if who == "player":
						player = p
				"stand":
					var who2: String = str(it["who"])
					homes[who2] = {"floor": i, "x": float(it["x"]), "dir": int(it["dir"]), "kind": "stand"}
					var p2: Pawn = _pawn(who2, i, float(it["x"]))
					p2.face(int(it["dir"]))
	lift_y = fy(player_floor)


func _sprite(name: String, x: float, y: float, z: int, flip: bool = false) -> Sprite2D:
	var s: Sprite2D = Sprite2D.new()
	s.texture = load("res://sprites/%s.png" % name)
	s.centered = false
	s.flip_h = flip
	var w: float = s.texture.get_width()
	var h: float = s.texture.get_height()
	s.position = Vector2(round(x - w / 2.0), round(y - h + 3.0))
	s.z_index = z
	world.add_child(s)
	return s


func _pawn(id: String, floor_i: int, x: float) -> Pawn:
	var p: Pawn = Pawn.new()
	p.setup(id)
	p.position = Vector2(round(x), fy(floor_i))
	p.floor_i = floor_i
	p.z_index = 6
	p.set_meta("trip", 0)
	world.add_child(p)
	people[id] = p
	return p


# ---------------------------------------------------------------- hora do dia

func set_time(m: float) -> void:
	minute = m


func daylight() -> float:
	## 1 = dia claro, 0.25 = anoitecendo
	return clamp(1.0 - (minute - 1010.0) / 90.0, 0.25, 1.0)


func sky_colors() -> Array:
	var keys: Array = [
		[480.0, Color("7fb8e8"), Color("f6d7b0")],
		[560.0, Color("5ea8e8"), Color("c4e4f5")],
		[780.0, Color("4a9be6"), Color("d2ecf8")],
		[960.0, Color("5b8fd6"), Color("f0dcb6")],
		[1035.0, Color("50609f"), Color("f6a66e")],
		[1090.0, Color("26285e"), Color("d9705a")],
	]
	if minute <= float(keys[0][0]):
		return [keys[0][1], keys[0][2]]
	for i in keys.size() - 1:
		var a: Array = keys[i]
		var b: Array = keys[i + 1]
		if minute <= float(b[0]):
			var t: float = (minute - float(a[0])) / (float(b[0]) - float(a[0]))
			return [(a[1] as Color).lerp(b[1], t), (a[2] as Color).lerp(b[2], t)]
	return [keys[-1][1], keys[-1][2]]


# ---------------------------------------------------------------- câmera

func set_cam_mode(m: String) -> void:
	cam_mode = m
	control = m == "desk"
	if player and player.sitting:
		player.typing = m == "pc"


func _process(delta: float) -> void:
	if not vp:
		return
	var vs: Vector2 = Vector2(vp.size)
	if cam_mode == "menu":
		menu_t += delta
		var top: float = fy(n_floors - 1) - FH - 50.0
		var bottom: float = 40.0
		var span: float = max(0.0, (bottom - top) - vs.y)
		var k: float = 0.5 - 0.5 * cos(menu_t * TAU / (18.0 + n_floors * 4.0))
		cam_target = Vector2(W / 2.0 + sin(menu_t * 0.21) * 30.0, bottom - vs.y / 2.0 - span * k)
		if span <= 0.0:
			cam_target.y = (top + bottom) / 2.0
	elif player:
		var spare: float = max(0.0, (W + 120.0 - vs.x) / 2.0)
		cam_target = Vector2(clamp(player.position.x, W / 2.0 - spare, W / 2.0 + spare), player.position.y - 40.0)
	cam.position = cam.position.lerp(cam_target, clamp(delta * 3.5, 0.0, 1.0))
	if cam.position.distance_to(cam_target) < 0.4:
		cam.position = cam_target
	sky.queue_redraw()
	shell.queue_redraw()
	cabin.queue_redraw()
	hint.queue_redraw()
	if frozen:
		return
	if player:
		player.running = Input.is_key_pressed(KEY_SHIFT) or (player.target_x != INF and not _riding(player))
	_player_input(delta)
	_lift_step(delta)
	_life(delta)
	_cars_step(delta)


# ---------------------------------------------------------------- jogador

func player_seated() -> bool:
	return player != null and player.sitting


func player_near_desk() -> bool:
	if player == null:
		return false
	if player.sitting:
		return true
	return player.floor_i == int(player_desk["floor"]) and abs(player.position.x - float(player_desk["x"])) < 34.0 and not _riding(player)


func near_lift() -> bool:
	return player != null and not player.sitting and abs(player.position.x - (W - LIFT_W - 10.0)) < 24.0 and not _riding(player)


func _player_input(delta: float) -> void:
	if player == null or not control or _riding(player) or player.busy:
		return
	var dir: int = 0
	if Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT):
		dir -= 1
	if Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT):
		dir += 1
	if dir != 0:
		_cancel(player)
		if player.sitting:
			player.stand_up()
			player.position.x = float(player_desk["x"]) + 6.0 * dir
		player.face(dir)
		var run: float = 2.3 if Input.is_key_pressed(KEY_SHIFT) else 1.2
		player.position.x = clamp(player.position.x + dir * player.speed * run * delta, 10.0, W - LIFT_W - 6.0)
		player.play("walk")
		player.set_meta("manual", true)
	elif player.get_meta("manual", false):
		player.set_meta("manual", false)
		if player.target_x == INF and not player.sitting:
			player.play("idle")


func handle_key(k: InputEventKey) -> bool:
	## teclas do prédio (o Day chama antes das dele)
	if player == null or not control or player.busy or _riding(player):
		return false
	if k.keycode in [KEY_W, KEY_UP, KEY_S, KEY_DOWN]:
		var up: bool = k.keycode in [KEY_W, KEY_UP]
		var to: int = player.floor_i + (1 if up else -1)
		if to < 0 or to >= n_floors or not near_lift():
			return false
		_go(player, to, W - LIFT_W - 16.0)
		return true
	if k.keycode == KEY_E:
		var npc: String = nearest_npc()
		if npc != "" and (not player_near_desk() or _npc_dist(npc) < abs(player.position.x - float(player_desk["x"]))):
			talk_requested.emit(npc)
			return true
		if player_near_desk():
			sit_player(func() -> void: monitor_clicked.emit())
		else:
			_go(player, int(player_desk["floor"]), float(player_desk["x"]) - 4.0)
		return true
	return false


func _npc_dist(id: String) -> float:
	return abs((people[id] as Pawn).position.x - player.position.x)


## colega mais perto do jogador (mesmo andar, até 26 px)
func nearest_npc() -> String:
	if player == null or player.sitting or _riding(player):
		return ""
	var best: String = ""
	var bd: float = 26.0
	for id in people:
		if id == "player":
			continue
		var q: Pawn = people[id]
		if q.floor_i != player.floor_i or _riding(q) or q.busy or not q.visible:  # [leva C] fora do prédio/banheiro
			continue
		if abs(q.position.y - player.position.y) > 2.0:
			continue
		var d: float = abs(q.position.x - player.position.x)
		if d < bd:
			bd = d
			best = id
	return best


## para o colega e vira para o jogador
func talk_with(id: String) -> void:
	var q: Pawn = people.get(id)
	if q == null:
		return
	if not q.sitting:
		_cancel(q)
		q.stop()
	q.face(1 if player.position.x > q.position.x else -1)
	player.face(1 if q.position.x > player.position.x else -1)
	q.talk_on = true
	talking_to = q


func end_talk(send_home: bool = false) -> void:
	if talking_to == null:
		return
	var q: Pawn = talking_to
	talking_to = null
	q.talk_on = false
	if send_home and not q.sitting and q != visitor:
		_send_home(q, q.who)


## colega vai junto até um lugar (café, almoço)
func walk_together(id: String, floor_i: int, x: float) -> void:
	var q: Pawn = people.get(id)
	if q == null:
		return
	q.talk_on = false
	_go(q, floor_i, x + 14.0)
	_go(player, floor_i, x - 4.0)


func floor_of_kind(names: Array) -> int:
	for i in n_floors:
		for it in floors[i]["items"]:
			if str(it["t"]) == "prop" and names.has(str(it.get("s", ""))):
				return i
	return player_floor


func prop_x(floor_i: int, names: Array) -> float:
	for it in floors[floor_i]["items"]:
		if str(it["t"]) == "prop" and names.has(str(it.get("s", ""))):
			return float(it["x"])
	return W / 2.0


func sit_player(cb: Callable) -> void:
	if player == null or player.sitting:
		cb.call()
		return
	_sit_cb = cb
	var my: int = _go(player, int(player_desk["floor"]), float(player_desk["x"]))
	_after_trip(player, my, func() -> void:
		player.sit_down(float(player_desk["x"]), int(player_desk["dir"]), false)
		if _sit_cb.is_valid():
			_sit_cb.call())


func _on_view_input(ev: InputEvent) -> void:
	if not (ev is InputEventMouseButton):
		return
	var mb: InputEventMouseButton = ev
	if not mb.pressed or mb.button_index != MOUSE_BUTTON_LEFT:
		return
	if not control or frozen or player == null or player.busy:
		return
	var wp: Vector2 = cam.get_screen_center_position() - Vector2(vp.size) / 2.0 + mb.position / px_scale
	var fi: int = clampi(int(floor((-wp.y + 12.0) / FH)), 0, n_floors - 1)
	if wp.y > 14.0:
		fi = 0
	var dx: float = float(player_desk["x"])
	if fi == int(player_desk["floor"]) and abs(wp.x - (dx + 10.0)) < 36.0:
		sit_player(func() -> void: monitor_clicked.emit())
		return
	_go(player, fi, clamp(wp.x, 10.0, W - LIFT_W - 6.0))


# ---------------------------------------------------------------- trajetos

func _cancel(p: Pawn) -> void:
	p.set_meta("trip", int(p.get_meta("trip", 0)) + 1)
	p.target_x = INF
	for r in lift_reqs:
		if r["p"] == p and r["state"] == "wait":
			r["state"] = "gone"


func _riding(p: Pawn) -> bool:
	for r in lift_reqs:
		if r["p"] == p and str(r["state"]) in ["board", "in", "out"]:
			return true
	return false


## Leva a pessoa até (andar, x), usando o elevador se precisar. Devolve o número da viagem.
func _go(p: Pawn, floor_i: int, x: float) -> int:
	_cancel(p)
	var my: int = int(p.get_meta("trip"))
	if p.sitting:
		p.stand_up()
		var key: String = "player" if p == player else p.who
		var h: Dictionary = homes.get(key, {})
		if not h.is_empty():
			p.position.x = float(h["x"]) + 6.0 * int(h["dir"])
	_trip(p, my, floor_i, x)
	return my


func _trip(p: Pawn, my: int, floor_i: int, x: float) -> void:
	if p.floor_i != floor_i:
		p.walk_to(W - LIFT_W - 10.0 - randf_range(0, 10))
		await p.arrived
		if not is_instance_valid(p) or int(p.get_meta("trip")) != my:
			return
		var req: Dictionary = {"p": p, "from": p.floor_i, "to": floor_i, "state": "wait"}
		lift_reqs.append(req)
		lift_used.emit("player" if p == player else p.who, p.floor_i, floor_i)  # [leva C]
		while req["state"] == "wait":
			await get_tree().process_frame
			if not is_instance_valid(p) or int(p.get_meta("trip")) != my:
				return
		p.z_index = 3
		p.walk_to(lift_x() - 2.0 + randf_range(-5, 5))
		await p.arrived
		p.face(-1)
		req["state"] = "in"
		while req["state"] != "out":
			await get_tree().process_frame
		p.floor_i = floor_i
		p.position.y = fy(floor_i)
		p.walk_to(W - LIFT_W - 12.0)
		await p.arrived
		p.z_index = 6
		req["state"] = "done"
		lift_reqs.erase(req)
		if int(p.get_meta("trip")) != my:
			return
	p.walk_to(x)
	await p.arrived
	if int(p.get_meta("trip")) == my:
		p.set_meta("done", my)


func _after_trip(p: Pawn, my: int, cb: Callable) -> void:
	while is_instance_valid(p) and int(p.get_meta("trip")) == my and int(p.get_meta("done", -1)) != my:
		await get_tree().process_frame
	if is_instance_valid(p) and int(p.get_meta("trip")) == my:
		cb.call()


func _lift_step(delta: float) -> void:
	var speed: float = 230.0
	if lift_target < 0:
		# quem está dentro vai primeiro
		for r in lift_reqs:
			if r["state"] == "in":
				lift_target = int(r["to"])
				break
		if lift_target < 0:
			for r in lift_reqs:
				if r["state"] == "wait":
					lift_target = int(r["from"])
					break
		lift_wait = 0.0
	if lift_target >= 0:
		var ty: float = fy(lift_target)
		var boarding: bool = false
		for r in lift_reqs:
			if str(r["state"]) in ["board", "out"]:
				boarding = true
		if abs(lift_y - ty) > 0.5 and not boarding:
			lift_door = max(0.0, lift_door - delta * 3.0)
			if lift_door <= 0.0:
				lift_y = move_toward(lift_y, ty, speed * delta)
		else:
			lift_y = ty
			lift_door = min(1.0, lift_door + delta * 3.0)
			if lift_door >= 1.0:
				for r in lift_reqs:
					if r["state"] == "in" and int(r["to"]) == lift_target:
						r["state"] = "out"
					elif r["state"] == "wait" and int(r["from"]) == lift_target:
						r["state"] = "board"
				lift_wait += delta
				if not boarding and lift_wait > 0.5:
					lift_target = -1
	for r in lift_reqs:
		if r["state"] == "in" and is_instance_valid(r["p"]):
			(r["p"] as Pawn).position.y = round(lift_y)
	lift_reqs = lift_reqs.filter(func(r: Dictionary) -> bool: return r["state"] != "gone" and is_instance_valid(r["p"]))


# ---------------------------------------------------------------- visitas (Day)

func visit(key: String, on_arrive: Callable) -> void:
	if not people.has(key):
		on_arrive.call()
		return
	var p: Pawn = people[key]
	_ensure_in(p, key)  # [leva C] estava fora do prédio (chega pela rua) ou no banheiro
	visitor = p
	visitor_id = key
	var tx: float = float(player_desk["x"]) + 46.0
	var my: int = _go(p, int(player_desk["floor"]), tx)
	_after_trip(p, my, func() -> void:
		if not is_instance_valid(p) or visitor != p:
			return
		p.face(-1)
		p.waving = 1.2
		on_arrive.call())


func visitor_waiting() -> bool:
	return visitor != null and not visitor.sitting and visitor.target_x == INF


func talk(on: bool) -> void:
	if visitor:
		visitor.talk_on = on
		if on:
			visitor.face(-1)
	if player and on and not player.sitting:
		player.face(1)


func leave() -> void:
	if visitor == null:
		return
	var p: Pawn = visitor
	p.talk_on = false
	visitor = null
	_send_home(p, visitor_id)
	visitor_id = ""


func _send_home(p: Pawn, id: String) -> void:
	var h: Dictionary = homes.get(id, {})
	if h.is_empty():
		return
	var tx: float = float(h["x"]) + (6.0 * int(h["dir"]) if h["kind"] == "desk" else 0.0)
	var my: int = _go(p, int(h["floor"]), tx)
	_after_trip(p, my, func() -> void:
		if h["kind"] == "desk":
			p.sit_down(float(h["x"]), int(h["dir"]), true)
		else:
			p.face(int(h["dir"])))


func set_stickies(titles: Array) -> void:
	if shell:
		shell.stickies = titles.size()


func phone_ping(on: bool) -> void:
	if player and on:
		player.say("CHAT!", 2.5)


# ---------------------------------------------------------------- vida no prédio

func _life(delta: float) -> void:
	_agenda_t -= delta
	if _agenda_t <= 0.0:
		_agenda_t = 0.25
		_agenda_step()
	wander_t -= delta
	if wander_t <= 0.0:
		wander_t = randf_range(2.0, 5.0)
		var out_n: int = 0
		for id in extras:
			if people.has(id) and not people[id].sitting:
				out_n += 1
		var cap: int = 1 + n_floors / 2
		if out_n < cap and not extras.is_empty() and not hangouts.is_empty():
			var id: String = extras[randi() % extras.size()]
			var p: Pawn = people.get(id)
			if p and p.sitting:
				var spots: Array = hangouts.filter(func(s: Dictionary) -> bool: return int(s["floor"]) == p.floor_i)
				if spots.is_empty() or randf() < 0.35:
					spots = hangouts
				var s: Dictionary = spots[randi() % spots.size()]
				_wander(p, id, int(s["floor"]), float(s["x"]) + randf_range(-10, 10))
	cust_t -= delta
	if cust_t <= 0.0:
		cust_t = randf_range(5.0, 11.0) / max(0.15, crowd)
		if customers.size() < (3 if crowd <= 1.0 else 6):
			_customer()


func _wander(p: Pawn, id: String, floor_i: int, x: float) -> void:
	var my: int = _go(p, floor_i, x)
	while is_instance_valid(p) and int(p.get_meta("trip")) == my and int(p.get_meta("done", -1)) != my:
		await get_tree().process_frame
	if int(p.get_meta("trip")) != my:
		return
	wandered.emit(id, floor_i)  # [leva C]
	var other: Pawn = null
	for q in people.values():
		if q != p and q != player and q.floor_i == floor_i and not q.sitting and abs(q.position.x - p.position.x) < 30.0:
			other = q
	if other:
		p.face(1 if other.position.x > p.position.x else -1)
		p.talk_on = true
	else:
		p.face(1 if randf() < 0.5 else -1)
	await get_tree().create_timer(randf_range(5.0, 11.0)).timeout
	if int(p.get_meta("trip")) != my:
		return
	p.talk_on = false
	if randf() < 0.3:
		p.waving = 0.9
		await get_tree().create_timer(0.9).timeout
		if int(p.get_meta("trip")) != my:
			return
	_send_home(p, id)


# ---------------------------------------------------------------- [leva C] agenda dos colegas
## O WorldSim monta a rotina (Agenda) de cada colega do time e entrega aqui com o lugar já resolvido
## ({at, act, floor, x, dir, place, talk}). O prédio só executa: anda, senta, sai, entra pela rua.
var agenda: Dictionary = {}  # pid -> passos
var agenda_cur: Dictionary = {}  # pid -> índice do passo em execução (-1 = refazer)
var present: Dictionary = {}  # pid -> está dentro do prédio
var crowd: float = 1.0  # multiplica os clientes da rua (chuva < 1, black friday > 1)
var _agenda_t: float = 0.0
var away_draw: Node2D
const STREET_X: float = -175.0


func set_agenda(pid: String, steps: Array) -> void:
	var p: Pawn = people.get(pid)
	if p == null or steps.is_empty():
		return
	agenda[pid] = steps
	if away_draw == null:
		away_draw = AwayDraw.new()
		away_draw.office = self
		away_draw.z_index = 4
		world.add_child(away_draw)
	var i: int = Agenda.index_at(steps, minute)
	var act: String = str(steps[i]["act"])
	if act == "fora" or act == "sair":
		_hide(p, pid)
		agenda_cur[pid] = i
	elif act == "chegar" or act == "mesa":
		present[pid] = true
		agenda_cur[pid] = i
	else:
		present[pid] = true
		agenda_cur[pid] = -1


func is_present(pid: String) -> bool:
	return people.has(pid) and bool(present.get(pid, true))


## Passo da rotina em vigor agora ({} se a pessoa não tem rotina).
func agenda_now(pid: String) -> Dictionary:
	if not agenda.has(pid):
		return {}
	var st: Array = agenda[pid]
	return st[Agenda.index_at(st, minute)]


## true se a pessoa está fora do prédio (ou saindo/almoçando na rua): pedido dela chega pelo chat.
func away(pid: String) -> bool:
	if not people.has(pid):
		return false
	if not is_present(pid):
		return true
	var st: Dictionary = agenda_now(pid)
	if st.is_empty():
		return false
	return str(st["act"]) in ["fora", "sair"] or str(st.get("place", "")) == "rua"


func _agenda_step() -> void:
	for pid in agenda:
		var p: Pawn = people.get(pid)
		if p == null or not is_instance_valid(p):
			continue
		if p == visitor or p == talking_to:
			agenda_cur[pid] = -1
			continue
		var steps: Array = agenda[pid]
		var i: int = Agenda.index_at(steps, minute)
		if i == int(agenda_cur.get(pid, -1)):
			continue
		agenda_cur[pid] = i
		_agenda_do(p, pid, steps[i])


func _agenda_do(p: Pawn, pid: String, st: Dictionary) -> void:
	var act: String = str(st["act"])
	p.talk_on = false
	if act == "fora" or act == "sair" or str(st.get("place", "")) == "rua":
		_leave_building(p, pid)
		return
	_ensure_in(p, pid)
	match act:
		"chegar", "mesa":
			var h: Dictionary = homes.get(pid, {})
			if p.sitting and not h.is_empty() and p.floor_i == int(h["floor"]) and abs(p.position.x - float(h["x"])) < 1.0:
				return
			_send_home(p, pid)
		"banheiro":
			var my: int = _go(p, p.floor_i, W - LIFT_W - 30.0)
			_after_trip(p, my, func() -> void: p.visible = false)
		_:
			var my2: int = _go(p, int(st.get("floor", p.floor_i)), float(st.get("x", p.position.x)))
			var talk_on: bool = bool(st.get("talk", false))
			var dir: int = int(st.get("dir", 0))
			_after_trip(p, my2, func() -> void:
				if dir != 0:
					p.face(dir)
				p.talk_on = talk_on)


## Garante que a pessoa está visível dentro do prédio (volta do banheiro ou chega pela rua).
func _ensure_in(p: Pawn, pid: String) -> void:
	if not is_present(pid):
		_enter(p, pid)
	elif not p.visible:
		p.visible = true


func _enter(p: Pawn, pid: String) -> void:
	_cancel(p)
	present[pid] = true
	p.visible = true
	p.sitting = false
	p.talk_on = false
	p.floor_i = 0
	p.z_index = 6
	p.position = Vector2(STREET_X, fy(0))


func _hide(p: Pawn, pid: String) -> void:
	_cancel(p)
	p.visible = false
	p.sitting = false
	p.talk_on = false
	present[pid] = false
	p.floor_i = 0
	p.position = Vector2(STREET_X, fy(0))


func _leave_building(p: Pawn, pid: String) -> void:
	if not is_present(pid):
		return
	p.visible = true
	var my: int = _go(p, 0, -12.0)
	_walk_out(p, pid, my)


func _walk_out(p: Pawn, pid: String, my: int) -> void:
	while is_instance_valid(p) and int(p.get_meta("trip")) == my and int(p.get_meta("done", -1)) != my:
		await get_tree().process_frame
	if not is_instance_valid(p) or int(p.get_meta("trip")) != my:
		return
	p.walk_to(STREET_X)
	while is_instance_valid(p) and int(p.get_meta("trip")) == my and p.target_x != INF:
		await get_tree().process_frame
	if is_instance_valid(p) and int(p.get_meta("trip")) == my:
		_hide(p, pid)


## Visitante do dia (CEO, auditora): entra pela rua e segue os passos dados (já com andar e x).
func add_guest(key: String, steps: Array) -> Pawn:
	if people.has(key):
		return people[key]
	var p: Pawn = _pawn(key, 0, STREET_X)
	p.visible = false
	present[key] = false
	set_agenda(key, steps)
	return p


## Um lugar livre perto de um móvel (para café, almoço, reunião). Devolve {floor, x}.
func spot(kinds: Array, prefer_floor: int = -1, spread: float = 14.0) -> Dictionary:
	var best: int = -1
	if prefer_floor >= 0:
		for it in floors[prefer_floor]["items"]:
			if str(it["t"]) == "prop" and kinds.has(str(it.get("s", ""))):
				best = prefer_floor
	if best < 0:
		for i in n_floors:
			for it in floors[i]["items"]:
				if str(it["t"]) == "prop" and kinds.has(str(it.get("s", ""))):
					best = i
					break
			if best >= 0:
				break
	if best < 0:
		return {}
	return {"floor": best, "x": clampf(prop_x(best, kinds) + randf_range(-spread, spread), 14.0, W - LIFT_W - 14.0)}



func _customer() -> void:
	# cliente da rua: gente nova montada pelo gerador (só quem já ficou pronto em segundo plano)
	var pool: Array = []
	for i in CLIENTS:
		var ck: String = "cliente_%d_%d" % [day_tag, i]
		if BodyGen.is_ready(ck):
			pool.append(ck)
	if pool.is_empty():
		return
	var id: String = pool[randi() % pool.size()]
	var p: Pawn = Pawn.new()
	p.setup(id)
	var enters: bool = randf() < 0.6
	var from_left: bool = randf() < 0.5 or enters
	p.position = Vector2(-150.0 if from_left else W + 150.0, 0)
	p.z_index = 7
	p.set_meta("trip", 0)
	world.add_child(p)
	customers.append(p)
	if not enters:
		p.walk_to(W + 160.0 if from_left else -160.0)
		await p.arrived
	else:
		p.walk_to(-12.0)
		await p.arrived
		var stop_x: float = randf_range(105.0, 135.0) if company == "padaria" else randf_range(170.0, 205.0)
		p.walk_to(stop_x)
		await p.arrived
		p.face(1)
		p.talk_on = true
		if company == "padaria" and randf() < 0.5:
			p.say(["PÃO!", "5 PÃES", "UM CAFÉ"][randi() % 3], 1.8)
		customer_bought.emit(id)
		await get_tree().create_timer(randf_range(3.0, 6.0)).timeout
		p.talk_on = false
		p.walk_to(-160.0)
		await p.arrived
	customers.erase(p)
	p.queue_free()


func _cars_step(delta: float) -> void:
	car_t -= delta
	if car_t <= 0.0 and G.quality() >= 1:
		car_t = randf_range(2.5, 7.0)
		var right: bool = randf() < 0.5
		var cols: Array = [Color("ef4444"), Color("f59e0b"), Color("3b82f6"), Color("e5e7eb"), Color("10b981"), Color("1f2937"), Color("a855f7")]
		cars.append({"x": -420.0 if right else W + 420.0, "v": randf_range(55, 85) * (1 if right else -1), "c": cols[randi() % cols.size()],
			"lane": 0 if right else 1, "bus": randf() < 0.15})
	for c in cars:
		c["x"] = float(c["x"]) + float(c["v"]) * delta
	cars = cars.filter(func(c: Dictionary) -> bool: return float(c["x"]) > -460.0 and float(c["x"]) < W + 460.0)


# ---------------------------------------------------------------- desenho: céu

class SkyLayer:
	extends Node2D
	var office: Office
	var clouds: bool = true
	var _far: Array = []
	var _near: Array = []

	func _ready() -> void:
		var rng: RandomNumberGenerator = RandomNumberGenerator.new()
		rng.seed = 7
		var x: float = -900.0
		while x < 1700.0:
			var w: float = rng.randf_range(24, 60)
			_far.append([x, w, rng.randf_range(50, 170), rng.randi()])
			x += w + rng.randf_range(-6, 10)
		x = -900.0
		while x < 1700.0:
			var w2: float = rng.randf_range(30, 80)
			_near.append([x, w2, rng.randf_range(30, 120), rng.randi()])
			x += w2 + rng.randf_range(4, 30)

	func _draw() -> void:
		var vs: Vector2 = Vector2(office.vp.size)
		var cp: Vector2 = office.cam.get_screen_center_position()
		var cs: Array = office.sky_colors()
		var top: Color = cs[0]
		var bot: Color = cs[1]
		var horizon: float = round(-cp.y + vs.y / 2.0)  # y do chão na tela
		var sky_top: float = horizon - 700.0
		var bands: int = 28
		if sky_top > 0:
			draw_rect(Rect2(0, 0, vs.x, sky_top + 1), top)
		for i in bands:
			var t: float = float(i) / (bands - 1)
			var y0: float = sky_top + (horizon - sky_top) * float(i) / bands
			var y1: float = sky_top + (horizon - sky_top) * float(i + 1) / bands
			draw_rect(Rect2(0, floor(y0), vs.x, ceil(y1 - y0) + 1), top.lerp(bot, t * t))
		draw_rect(Rect2(0, horizon, vs.x, vs.y), bot)
		# sol
		var m: float = office.minute
		var k: float = clamp((m - 480.0) / 640.0, 0.0, 1.0)
		var sx: float = round(vs.x * (0.12 + 0.76 * k))
		var sy: float = round(horizon - 60.0 - 330.0 * sin(k * PI))
		var sun: Color = Color("fff3c4").lerp(Color("ffa35c"), clamp((m - 960.0) / 120.0, 0.0, 1.0))
		_disc(Vector2(sx, sy), 15, Color(sun, 0.18))
		_disc(Vector2(sx, sy), 12, Color(sun, 0.3))
		_disc(Vector2(sx, sy), 9, sun)
		# nuvens
		if clouds:
			var tt: float = Time.get_ticks_msec() / 1000.0
			for i in 8:
				var cx: float = fposmod(i * 173.0 + tt * (2.0 + i % 3) - cp.x * 0.1, vs.x + 180.0) - 90.0
				var cy: float = sky_top + 90.0 + float(i * 89 % 420)
				_cloud(Vector2(round(cx), round(cy)), 1.0 + (i % 3) * 0.35, Color(1, 1, 1, 0.9).lerp(bot, 0.3))
		# prédios ao longe (parallax)
		var day: float = office.daylight()
		var far_c: Color = bot.lerp(Color("7d8db5"), 0.55).darkened(0.05 + (1.0 - day) * 0.5)
		var near_c: Color = bot.lerp(Color("55648a"), 0.7).darkened(0.12 + (1.0 - day) * 0.55)
		_city(_far, 0.25, horizon + 6.0, far_c, cp, vs, day, 0.5)
		_city(_near, 0.5, horizon + 8.0, near_c, cp, vs, day, 0.8)

	func _city(list: Array, k: float, base: float, c: Color, cp: Vector2, vs: Vector2, day: float, lit: float) -> void:
		var off: float = round(-(cp.x - office.W / 2.0) * k + vs.x / 2.0 - office.W / 2.0)
		for b in list:
			var x: float = float(b[0]) + off
			if x > vs.x or x + float(b[1]) < 0:
				continue
			var h: float = float(b[2])
			var r: Rect2 = Rect2(x, base - h, float(b[1]), h + 4.0)
			draw_rect(r, c)
			draw_rect(Rect2(r.position, Vector2(r.size.x, 1)), c.lightened(0.15))
			draw_rect(Rect2(r.position.x, r.position.y, 1, r.size.y), c.lightened(0.07))
			var rng: int = int(b[3])
			var wy: float = r.position.y + 5.0
			while wy < base - 4.0:
				var wx: float = x + 3.0
				while wx < x + float(b[1]) - 4.0:
					rng = (rng * 1103515245 + 12345) & 0x7fffffff
					var on: bool = rng % 100 < int((1.0 - day) * 80.0 * lit) + 4
					draw_rect(Rect2(wx, wy, 2, 2), Color("ffd98a", 0.85) if on and day < 0.97 else c.lightened(0.08))
					wx += 5.0
				wy += 6.0

	func _disc(c: Vector2, r: float, col: Color) -> void:
		for dy in range(-int(r), int(r) + 1):
			var hw: float = floor(sqrt(max(0.0, r * r - dy * dy)))
			draw_rect(Rect2(c.x - hw, c.y + dy, hw * 2 + 1, 1), col)

	func _cloud(p: Vector2, s: float, c: Color) -> void:
		var parts: Array = [[0, 0, 7], [9, -4, 9], [19, 0, 7], [26, 2, 5], [-6, 3, 4]]
		for q in parts:
			_disc(p + Vector2(q[0], q[1]) * s, round(float(q[2]) * s), c)
		draw_rect(Rect2(round(p.x - 9 * s), round(p.y + 3 * s), round(40 * s), round(5 * s)), c)


# ---------------------------------------------------------------- desenho: prédio

class BuildingDraw:
	extends Node2D
	var office: Office
	var stickies: int = 0

	func _draw() -> void:
		var o: Office = office
		var W: float = o.W
		var day: float = o.daylight()
		var outside: Color = Color(1, 1, 1).lerp(Color("8a8fb8"), 1.0 - day)
		var top_y: float = o.fy(o.n_floors - 1) - o.FH + 12.0
		# chão de fora: calçada, meio-fio, rua, terra
		draw_rect(Rect2(-900, -4, W + 1800, 9), Color("b9b4aa") * outside)
		for x in range(-900, int(W) + 900, 16):
			draw_rect(Rect2(x, -4, 1, 9), Color("a39e94") * outside)
		draw_rect(Rect2(-900, -4, W + 1800, 1), Color("d6d1c6") * outside)
		draw_rect(Rect2(-900, 5, W + 1800, 3), Color("8d887f") * outside)
		draw_rect(Rect2(-900, 8, W + 1800, 34), Color("4a4f5c") * outside)
		for x in range(-900, int(W) + 900, 28):
			draw_rect(Rect2(x, 24, 14, 2), Color("e8d27a") * outside)
		draw_rect(Rect2(-900, 42, W + 1800, 4), Color("8d887f") * outside)
		draw_rect(Rect2(-900, 46, W + 1800, 400), Color("5a4636") * outside)
		# fachada (as laterais do prédio)
		var face: Color = _facade() * outside
		draw_rect(Rect2(-o.WALL, top_y - 10, o.WALL, -top_y + 14), face)
		draw_rect(Rect2(W, top_y - 10, o.WALL, -top_y + 14), face)
		for y in range(int(top_y), 0, 6):
			draw_rect(Rect2(-o.WALL, y, o.WALL, 1), face.darkened(0.12))
			draw_rect(Rect2(W, y, o.WALL, 1), face.darkened(0.12))
		draw_rect(Rect2(-o.WALL, top_y - 10, 1, -top_y + 14), face.lightened(0.2))
		draw_rect(Rect2(W + o.WALL - 1, top_y - 10, 1, -top_y + 14), face.darkened(0.3))
		for i in o.n_floors:
			_floor(i)
		_shaft(top_y)
		_roof(top_y, outside)
		_tree(-60.0, outside)
		_tree(W + 70.0, outside)
		_lamp_post(-120.0, outside, day)
		_lamp_post(W + 130.0, outside, day)
		_tree(-230.0, outside)
		_tree(W + 250.0, outside)
		_bench(-175.0, outside)
		for c in o.cars:
			_car(c, outside)

	func _facade() -> Color:
		match office.company:
			"padaria":
				return Color("c98a5a")
			"loja":
				return Color("8ea4c8")
		return Color("7f8ea3")

	func _floor(i: int) -> void:
		var o: Office = office
		var fl: Dictionary = o.floors[i]
		var y: float = o.fy(i)
		var W: float = o.W - o.LIFT_W
		var ceil_y: float = y - o.FH + 12.0
		var wall: Color = fl["wall"]
		var wall2: Color = fl["wall2"]
		draw_rect(Rect2(0, ceil_y, W, y - 4 - ceil_y), wall)
		for x in range(6, int(W), 12):
			draw_rect(Rect2(x, ceil_y + 5, 1, y - 34 - ceil_y), wall.darkened(0.035))
		draw_rect(Rect2(0, y - 28, W, 24), wall2)
		if str(fl["style"]) == "tile":
			for x in range(0, int(W), 8):
				for yy in range(int(y - 28), int(y - 4), 8):
					draw_rect(Rect2(x, yy, 1, 8), wall2.darkened(0.08))
					draw_rect(Rect2(x, yy, 8, 1), wall2.darkened(0.08))
		draw_rect(Rect2(0, y - 29, W, 2), wall2.darkened(0.18))
		draw_rect(Rect2(0, y - 7, W, 3), wall2.darkened(0.35))
		draw_rect(Rect2(0, ceil_y, W, 3), wall.darkened(0.3))
		draw_rect(Rect2(0, ceil_y + 3, W, 2), wall.darkened(0.14))
		for it in fl["items"]:
			match str(it["t"]):
				"win":
					_window(float(it["x"]), y, float(it["w"]))
				"poster":
					_poster(float(it["x"]), y, it["c"])
				"board":
					_board(float(it["x"]), y)
				"clock":
					_clock(float(it["x"]), y)
				"logo":
					_logo(float(it["x"]), y)
				"lamp":
					draw_rect(Rect2(float(it["x"]) - 10, ceil_y + 4, 20, 3), Color("d9dde3"))
					draw_rect(Rect2(float(it["x"]) - 9, ceil_y + 7, 18, 1), it.get("c", Color("fff7d6")))
		if i == o.player_floor and stickies > 0:
			var dx: float = float(o.player_desk["x"]) + 2.0
			for k in min(stickies, 6):
				var c: Color = [Color("fde047"), Color("f9a8d4"), Color("86efac")][k % 3]
				var r: Rect2 = Rect2(dx + (k % 3) * 8, y - 74 + (k / 3) * 8, 6, 6)
				draw_rect(r, c)
				draw_rect(Rect2(r.position.x, r.position.y, 6, 1), c.darkened(0.25))
				draw_rect(Rect2(r.position.x + 1, r.position.y + 3, 4, 1), c.darkened(0.35))
		# piso
		var f: Color = fl["floor"]
		draw_rect(Rect2(0, y - 4, W, 9), f)
		match str(fl["style"]):
			"wood":
				for x in range(0, int(W), 22):
					draw_rect(Rect2(x + (i * 7) % 11, y - 4, 1, 4), f.darkened(0.2))
					draw_rect(Rect2(x + (i * 7 + 11) % 22, y, 1, 5), f.darkened(0.2))
				draw_rect(Rect2(0, y, W, 1), f.darkened(0.12))
			"tile":
				for x in range(0, int(W), 12):
					draw_rect(Rect2(x, y - 4, 1, 9), f.lightened(0.18))
				draw_rect(Rect2(0, y, W, 1), f.lightened(0.18))
			_:
				for x in range(0, int(W), 3):
					draw_rect(Rect2(x, y - 3 + (x * 7 / 3) % 7, 1, 1), f.darkened(0.12))
		draw_rect(Rect2(0, y - 4, W, 1), f.lightened(0.22))
		# laje
		draw_rect(Rect2(-o.WALL, y + 5, o.W + o.WALL * 2, 7), Color("8f939c"))
		draw_rect(Rect2(-o.WALL, y + 5, o.W + o.WALL * 2, 1), Color("b8bcc4"))
		draw_rect(Rect2(-o.WALL, y + 11, o.W + o.WALL * 2, 1), Color("5c6069"))
		# placa do andar
		var label: String = ("%d " % i if i > 0 else "T ") + str(fl["name"]).to_upper()
		var lw: float = Px.text_w(label)
		var lx: float = round(W - lw - 12)
		draw_rect(Rect2(lx - 4, ceil_y + 5, lw + 8, 10), Color("1f2937"))
		draw_rect(Rect2(lx - 1, ceil_y + 3, 1, 2), Color("4b5563"))
		draw_rect(Rect2(lx + lw, ceil_y + 3, 1, 2), Color("4b5563"))
		draw_string(Px.font(), Vector2(lx, ceil_y + 13), label, HORIZONTAL_ALIGNMENT_LEFT, -1, Px.FS, Color("e5e7eb"))
		if i == 0:
			# portas de vidro dos dois lados
			for dx2 in [-o.WALL, o.W]:
				draw_rect(Rect2(dx2, y - 64, o.WALL, 60), Color("9ec5dd"))
				draw_rect(Rect2(dx2, y - 66, o.WALL, 2), Color("374151"))
				draw_rect(Rect2(dx2 + 3, y - 40, 2, 6), Color("374151"))

	func _window(x: float, y: float, w: float) -> void:
		var cs: Array = office.sky_colors()
		var r: Rect2 = Rect2(round(x - w / 2), y - 76, w, 36)
		draw_rect(r.grow(2), Color("3a3f48"))
		for k in 6:
			draw_rect(Rect2(r.position.x, r.position.y + floor(k * r.size.y / 6.0), r.size.x, ceil(r.size.y / 6.0) + 1), (cs[0] as Color).lerp(cs[1], k / 5.0))
		# prediozinhos pela janela
		var bc: Color = (cs[1] as Color).lerp(Color("55648a"), 0.6)
		var bx: float = r.position.x
		var n: int = int(x) * 7
		while bx < r.end.x:
			n = (n * 1103515245 + 12345) & 0x7fffffff
			var bw: float = 5 + n % 9
			var bh: float = 6 + (n / 13) % 16
			draw_rect(Rect2(bx, r.end.y - bh, min(bw, r.end.x - bx), bh), bc)
			bx += bw + 1
		for k in 2:
			var sx: float = r.position.x + 5 + k * 4
			draw_line(Vector2(sx, r.end.y - 3), Vector2(sx + 12, r.position.y + 2), Color(1, 1, 1, 0.22 - k * 0.08))
		draw_rect(Rect2(r.position.x + floor(r.size.x / 2.0) - 1, r.position.y, 2, r.size.y), Color("3a3f48"))
		draw_rect(Rect2(r.position.x, r.position.y + 12, r.size.x, 1), Color("3a3f48"))
		draw_rect(Rect2(r.position.x - 4, r.end.y + 2, r.size.x + 8, 2), Color("e5e7eb"))
		draw_rect(Rect2(r.position.x - 4, r.end.y + 4, r.size.x + 8, 1), Color("9ca3af"))

	func _poster(x: float, y: float, c: Color) -> void:
		var r: Rect2 = Rect2(round(x - 10), y - 74, 20, 26)
		draw_rect(r.grow(1), Color("2b2f36"))
		draw_rect(r, c)
		draw_rect(Rect2(r.position.x + 3, r.position.y + 4, 14, 10), c.lightened(0.45))
		_disc2(Vector2(r.position.x + 10, r.position.y + 9), 3, c.darkened(0.2))
		draw_rect(Rect2(r.position.x + 3, r.position.y + 17, 14, 2), Color(1, 1, 1, 0.8))
		draw_rect(Rect2(r.position.x + 3, r.position.y + 21, 9, 1), Color(1, 1, 1, 0.6))

	func _board(x: float, y: float) -> void:
		var r: Rect2 = Rect2(round(x - 24), y - 76, 48, 26)
		draw_rect(r.grow(1), Color("9ca3af"))
		draw_rect(r, Color("f8fafc"))
		var cols: Array = [Color("2563eb"), Color("dc2626"), Color("16a34a")]
		for k in 4:
			draw_rect(Rect2(r.position.x + 4, r.position.y + 4 + k * 5, 6 + (k * 13) % 18, 1), cols[k % 3])
		for k in 5:
			var h: float = 3 + (k * 7) % 13
			draw_rect(Rect2(r.position.x + 28 + k * 3, r.end.y - 3 - h, 2, h), cols[(k + 1) % 3])
		draw_rect(Rect2(r.position.x + 8, r.end.y + 1, 32, 2), Color("6b7280"))

	func _clock(x: float, y: float) -> void:
		var c: Vector2 = Vector2(round(x), y - 66)
		_disc2(c, 6, Color("1f2937"))
		_disc2(c, 5, Color("f8fafc"))
		var m: float = office.minute
		var a_h: float = fmod(m / 60.0, 12.0) / 12.0 * TAU
		var a_m: float = fmod(m, 60.0) / 60.0 * TAU
		draw_line(c, c + Vector2(sin(a_h), -cos(a_h)) * 3.0, Color("111827"))
		draw_line(c, c + Vector2(sin(a_m), -cos(a_m)) * 4.5, Color("dc2626"))

	func _logo(x: float, y: float) -> void:
		var col: Color = G.COMPANIES[office.company]["color"]
		var txt: String = str(G.COMPANIES[office.company]["name"]).to_upper()
		var w: float = Px.text_w(txt, Px.FS, true) + 10
		var r: Rect2 = Rect2(round(x - w / 2), y - 76, w, 13)
		draw_rect(r.grow(1), col.darkened(0.5))
		draw_rect(r, col.darkened(0.2))
		draw_rect(Rect2(r.position.x, r.position.y, r.size.x, 1), col.lightened(0.3))
		draw_string(Px.bold(), Vector2(r.position.x + 5, r.position.y + 10), txt, HORIZONTAL_ALIGNMENT_LEFT, -1, Px.FS, Color.WHITE)

	func _shaft(top_y: float) -> void:
		var o: Office = office
		var x0: float = o.W - o.LIFT_W
		draw_rect(Rect2(x0, top_y, o.LIFT_W, -top_y + 5), Color("262b35"))
		draw_rect(Rect2(x0 + 3, top_y, 2, -top_y + 5), Color("3c4352"))
		draw_rect(Rect2(x0 + o.LIFT_W - 5, top_y, 2, -top_y + 5), Color("3c4352"))
		for i in o.n_floors:
			var y: float = o.fy(i)
			draw_rect(Rect2(x0 - 3, y - 66, 3, 62), Color("9ca3af"))
			draw_rect(Rect2(x0 - 3, y - 69, o.LIFT_W + 3, 3), Color("9ca3af"))
			var lit: bool = o.lift_target == i
			draw_rect(Rect2(x0 + 12, y - 79, 14, 9), Color("111827"))
			draw_string(Px.font(), Vector2(x0 + 14, y - 72), str(i) if i > 0 else "T", HORIZONTAL_ALIGNMENT_LEFT, -1, Px.FS, Color("fbbf24") if lit else Color("6b7280"))
			draw_rect(Rect2(x0 - 9, y - 42, 4, 8), Color("374151"))
			draw_rect(Rect2(x0 - 8, y - 41, 2, 2), Color("f87171") if lit else Color("6b7280"))
			draw_rect(Rect2(x0 - 8, y - 37, 2, 2), Color("6b7280"))

	func _roof(top_y: float, outside: Color) -> void:
		var o: Office = office
		var W: float = o.W
		draw_rect(Rect2(-o.WALL - 2, top_y - 13, W + o.WALL * 2 + 4, 4), Color("6b7280") * outside)
		draw_rect(Rect2(-o.WALL, top_y - 9, W + o.WALL * 2, 9), Color("8f939c") * outside)
		draw_rect(Rect2(-o.WALL - 2, top_y - 13, W + o.WALL * 2 + 4, 1), Color("c0c4cb") * outside)
		# caixa d'água e ar-condicionado
		draw_rect(Rect2(30, top_y - 35, 34, 22), Color("9aa3ad") * outside)
		draw_rect(Rect2(30, top_y - 35, 34, 2), Color("c7cdd4") * outside)
		for k in 4:
			draw_rect(Rect2(34 + k * 8, top_y - 31, 4, 16), Color("6b7280") * outside)
		draw_rect(Rect2(W - 80, top_y - 27, 26, 14), Color("cbd5e1") * outside)
		draw_rect(Rect2(W - 76, top_y - 24, 8, 8), Color("475569") * outside)
		var fan: int = int(Time.get_ticks_msec() / 90) % 2
		draw_rect(Rect2(W - 75 + fan, top_y - 21, 6 - fan * 2, 2), Color("94a3b8") * outside)
		# letreiro
		var col: Color = G.COMPANIES[o.company]["color"]
		var txt: String = str(G.COMPANIES[o.company]["name"]).to_upper()
		var size: int = 16
		var tw: float = Px.text_w(txt, size, true)
		var sx: float = round(W / 2.0 - tw / 2.0)
		var sy: float = top_y - 36
		draw_rect(Rect2(sx + 4, sy + 6, 2, 17), Color("4b5563") * outside)
		draw_rect(Rect2(sx + tw - 6, sy + 6, 2, 17), Color("4b5563") * outside)
		draw_rect(Rect2(sx - 8, sy - 16, tw + 16, 22), Color("1f2937"))
		draw_rect(Rect2(sx - 8, sy - 16, tw + 16, 1), Color("4b5563"))
		draw_rect(Rect2(sx - 8, sy + 5, tw + 16, 1), Color("111827"))
		var lit: float = 1.0 - o.daylight()
		draw_string(Px.bold(), Vector2(sx + 1, sy + 3), txt, HORIZONTAL_ALIGNMENT_LEFT, -1, size, col.darkened(0.55))
		draw_string(Px.bold(), Vector2(sx, sy + 2), txt, HORIZONTAL_ALIGNMENT_LEFT, -1, size, col.lightened(0.15 + 0.3 * lit))
		# antena com luz piscando
		if o.n_floors > 3:
			var ax: float = W - 26
			draw_rect(Rect2(ax, top_y - 75, 2, 62), Color("6b7280") * outside)
			for k in 4:
				draw_rect(Rect2(ax - 4 + k, top_y - 52 + k * 10, 10 - k * 2, 1), Color("6b7280") * outside)
			var on: bool = int(Time.get_ticks_msec() / 600) % 2 == 0
			draw_rect(Rect2(ax - 1, top_y - 78, 4, 3), Color("ef4444") if on else Color("7f1d1d"))

	func _tree(x: float, outside: Color) -> void:
		draw_rect(Rect2(x - 2, -28, 4, 24), Color("6b4a32") * outside)
		draw_rect(Rect2(x - 1, -28, 1, 24), Color("8a6446") * outside)
		var leaf: Color = Color("3f8f4a") * outside
		var leaf2: Color = Color("2a5e33") * outside
		var pts: Array = [[0, -42, 14], [-11, -33, 10], [11, -34, 10], [0, -55, 10], [-7, -48, 9], [8, -48, 9]]
		for q in pts:
			_disc2(Vector2(x + q[0], q[1]), float(q[2]), leaf2)
		for q in pts:
			_disc2(Vector2(x + q[0] - 1, q[1] - 1), float(q[2]) - 2, leaf)
		_disc2(Vector2(x - 5, -50), 4, leaf.lightened(0.18))
		_disc2(Vector2(x - 12, -36), 3, leaf.lightened(0.12))
		draw_rect(Rect2(x - 8, -5, 16, 2), Color("5a4636") * outside)

	func _bench(x: float, outside: Color) -> void:
		draw_rect(Rect2(x - 14, -14, 28, 3), Color("8a5a35") * outside)
		draw_rect(Rect2(x - 14, -20, 28, 2), Color("8a5a35") * outside)
		draw_rect(Rect2(x - 12, -11, 2, 7), Color("374151") * outside)
		draw_rect(Rect2(x + 10, -11, 2, 7), Color("374151") * outside)

	func _lamp_post(x: float, outside: Color, day: float) -> void:
		draw_rect(Rect2(x - 1, -72, 2, 68), Color("374151") * outside)
		draw_rect(Rect2(x - 1, -72, 11, 2), Color("374151") * outside)
		draw_rect(Rect2(x + 6, -70, 7, 3), Color("fde68a") if day < 0.85 else Color("9ca3af") * outside)
		draw_rect(Rect2(x - 3, -6, 6, 2), Color("374151") * outside)

	func _car(c: Dictionary, outside: Color) -> void:
		var x: float = round(float(c["x"]))
		var right: bool = float(c["v"]) > 0
		var y: float = 22.0 if int(c["lane"]) == 1 else 37.0
		var col: Color = (c["c"] as Color) * outside
		var bus: bool = c["bus"]
		var w: float = 62.0 if bus else 34.0
		var h: float = 20.0 if bus else 9.0
		draw_rect(Rect2(x - w / 2, y - 1, w, 2), Color(0, 0, 0, 0.25))
		draw_rect(Rect2(x - w / 2, y - h - 4, w, h), col)
		if bus:
			for k in 5:
				draw_rect(Rect2(x - w / 2 + 4 + k * 11, y - h - 1, 9, 7), Color("bfdbfe") * outside)
		else:
			draw_rect(Rect2(x - 10, y - h - 11, 20, 8), col)
			draw_rect(Rect2(x - 8, y - h - 9, 7, 5), Color("bfdbfe") * outside)
			draw_rect(Rect2(x + 1, y - h - 9, 7, 5), Color("bfdbfe") * outside)
		draw_rect(Rect2(x - w / 2, y - h - 4, w, 1), col.lightened(0.3))
		draw_rect(Rect2(x - w / 2, y - 6, w, 1), col.darkened(0.3))
		var fx: float = x + (w / 2 - 2 if right else -w / 2)
		draw_rect(Rect2(fx, y - h + 1, 2, 2), Color("fef08a"))
		var bx: float = x + (-w / 2 if right else w / 2 - 2)
		draw_rect(Rect2(bx, y - h + 1, 2, 2), Color("ef4444"))
		for k in [-1, 1]:
			_disc2(Vector2(x + k * (w / 2 - 7), y - 3), 3, Color("111827"))
			draw_rect(Rect2(x + k * (w / 2 - 7) - 1, y - 4, 2, 2), Color("9ca3af"))

	func _disc2(c: Vector2, r: float, col: Color) -> void:
		for dy in range(-int(r), int(r) + 1):
			var hw: float = floor(sqrt(max(0.0, r * r - dy * dy)))
			draw_rect(Rect2(c.x - hw, c.y + dy, hw * 2 + 1, 1), col)


class GlowDraw:
	extends Node2D
	var office: Office

	func _process(_d: float) -> void:
		queue_redraw()

	func _draw() -> void:
		var o: Office = office
		var night: float = 1.0 - o.daylight()
		for i in o.n_floors:
			var y: float = o.fy(i)
			var ceil_y: float = y - o.FH + 12.0
			for it in o.floors[i]["items"]:
				if str(it["t"]) != "lamp":
					continue
				var x: float = float(it["x"])
				var c: Color = it.get("c", Color("fff1c4"))
				var a: float = 0.06 + night * 0.1
				var pts: PackedVector2Array = PackedVector2Array([Vector2(x - 9, ceil_y + 8), Vector2(x + 9, ceil_y + 8), Vector2(x + 36, y - 4), Vector2(x - 36, y - 4)])
				draw_polygon(pts, PackedColorArray([Color(c, a), Color(c, a), Color(c, 0.0), Color(c, 0.0)]))
		if night > 0.2:
			for x in [-120.0 + 9.0, o.W + 130.0 + 9.0]:
				var pts2: PackedVector2Array = PackedVector2Array([Vector2(x - 3, -66), Vector2(x + 3, -66), Vector2(x + 28, -4), Vector2(x - 28, -4)])
				var a2: float = 0.25 * night
				draw_polygon(pts2, PackedColorArray([Color(1, 0.9, 0.6, a2), Color(1, 0.9, 0.6, a2), Color(1, 0.9, 0.6, 0), Color(1, 0.9, 0.6, 0)]))


class CabinDraw:
	extends Node2D
	var office: Office

	func _draw() -> void:
		var o: Office = office
		var x0: float = o.W - o.LIFT_W + 2
		var y: float = round(o.lift_y)
		var top: float = o.fy(o.n_floors - 1) - o.FH + 12
		draw_rect(Rect2(x0 + o.LIFT_W / 2 - 4, top, 1, y - 74 - top), Color("111827"))
		draw_rect(Rect2(x0 + o.LIFT_W / 2 + 1, top, 1, y - 74 - top), Color("111827"))
		draw_rect(Rect2(x0, y - 72, o.LIFT_W - 4, 76), Color("c7b28a"))
		draw_rect(Rect2(x0 + 3, y - 69, o.LIFT_W - 10, 2), Color("fff7d6"))
		for k in 3:
			draw_rect(Rect2(x0 + 5 + k * 11, y - 60, 1, 54), Color("b39c72"))
		draw_rect(Rect2(x0, y - 20, o.LIFT_W - 4, 1), Color("a08a60"))
		draw_rect(Rect2(x0, y - 4, o.LIFT_W - 4, 8), Color("6b7280"))


class CabinFront:
	extends Node2D
	var office: Office

	func _process(_d: float) -> void:
		queue_redraw()

	func _draw() -> void:
		var o: Office = office
		var x0: float = o.W - o.LIFT_W + 2
		var y: float = round(o.lift_y)
		var c: Color = Color("4b5563")
		draw_rect(Rect2(x0 - 1, y - 74, o.LIFT_W - 2, 3), c)
		draw_rect(Rect2(x0 - 1, y + 3, o.LIFT_W - 2, 3), c)
		draw_rect(Rect2(x0 - 1, y - 74, 2, 80), c)
		draw_rect(Rect2(x0 + o.LIFT_W - 5, y - 74, 2, 80), c)
		var closed: float = 1.0 - o.lift_door
		if closed > 0.02:
			var half: float = round((o.LIFT_W - 6) / 2.0 * closed)
			draw_rect(Rect2(x0 + 1, y - 71, half, 74), Color("a3abb7"))
			draw_rect(Rect2(x0 + o.LIFT_W - 5 - half, y - 71, half, 74), Color("a3abb7"))
			draw_rect(Rect2(x0 + half, y - 71, 1, 74), Color("6b7280"))
			draw_rect(Rect2(x0 + o.LIFT_W - 5 - half, y - 71, 1, 74), Color("d1d5db"))


class HintDraw:
	extends Node2D
	var office: Office

	func _draw() -> void:
		var o: Office = office
		if not o.control or o.player == null or o.player.busy:
			return
		var p: Pawn = o.player
		# seta sobre o jogador
		if not p.sitting:
			var b2: float = round(sin(Time.get_ticks_msec() / 180.0) * 1.5)
			var hy: float = p.position.y - 70.0 + b2
			draw_colored_polygon(PackedVector2Array([Vector2(p.position.x - 5, hy - 1), Vector2(p.position.x + 5, hy - 1), Vector2(p.position.x, hy + 5)]), Color("0b0f17"))
			draw_colored_polygon(PackedVector2Array([Vector2(p.position.x - 3, hy), Vector2(p.position.x + 3, hy), Vector2(p.position.x, hy + 3)]), Color("fde047"))
		var npc: String = o.nearest_npc()
		if npc != "" and o.talking_to == null and (not o.player_near_desk() or o._npc_dist(npc) < abs(p.position.x - float(o.player_desk["x"]))):
			var q: Pawn = o.people[npc]
			var pd: Dictionary = G.person(npc)
			_key(Vector2(q.position.x, q.position.y - 84), "E", "FALAR COM " + str(pd["name"]).to_upper())
			_hearts(Vector2(q.position.x, q.position.y - 74), G.aff(npc))
		elif not p.sitting and o.player_near_desk():
			_key(Vector2(float(o.player_desk["x"]) + 12, o.fy(int(o.player_desk["floor"])) - 76), "E", "COMPUTADOR")
		elif o.near_lift():
			var t: String = ""
			if p.floor_i < o.n_floors - 1:
				t += "W SOBE"
			if p.floor_i > 0:
				t += ("  " if t != "" else "") + "S DESCE"
			_key(Vector2(p.position.x, p.position.y - 76), "", t)

	func _hearts(c: Vector2, a: float) -> void:
		var n: int = clampi(int(a / 20.0), 0, 5)
		var x0: float = round(c.x - 5 * 7 / 2.0)
		for i in 5:
			var hx: float = x0 + i * 7
			var col: Color = Color("f43f5e") if i < n else Color(0.1, 0.1, 0.14, 0.7)
			draw_rect(Rect2(hx, c.y, 2, 2), col)
			draw_rect(Rect2(hx + 3, c.y, 2, 2), col)
			draw_rect(Rect2(hx - 1, c.y + 1, 7, 2), col)
			draw_rect(Rect2(hx, c.y + 3, 5, 1), col)
			draw_rect(Rect2(hx + 1, c.y + 4, 3, 1), col)
			draw_rect(Rect2(hx + 2, c.y + 5, 1, 1), col)

	func _key(c: Vector2, k: String, label: String) -> void:
		var bob: float = round(sin(Time.get_ticks_msec() / 220.0))
		var tw: float = Px.text_w(label)
		var w: float = tw + (13.0 if k != "" else 0.0) + 8.0
		var r: Rect2 = Rect2(round(c.x - w / 2), c.y + bob, w, 12)
		draw_rect(r.grow(1), Color("0b0f17"))
		draw_rect(r, Color("1f2937"))
		var x: float = r.position.x + 4
		if k != "":
			draw_rect(Rect2(x, r.position.y + 2, 9, 8), Color("f8fafc"))
			draw_string(Px.bold(), Vector2(x + 2, r.position.y + 9), k, HORIZONTAL_ALIGNMENT_LEFT, -1, Px.FS, Color("111827"))
			x += 13
		draw_string(Px.font(), Vector2(x, r.position.y + 9), label, HORIZONTAL_ALIGNMENT_LEFT, -1, Px.FS, Color("fde68a"))


## [leva C] mesa de quem não está: cadeira vazia com a caneca em cima da mesa.
class AwayDraw:
	extends Node2D
	var office: Office

	func _process(_d: float) -> void:
		queue_redraw()

	func _draw() -> void:
		var o: Office = office
		for pid in o.agenda:
			var h: Dictionary = o.homes.get(pid, {})
			if h.is_empty() or str(h["kind"]) != "desk":
				continue
			var p: Pawn = o.people.get(pid)
			if p == null or (p.sitting and p.visible):
				continue
			var dir: int = int(h["dir"])
			var x: float = round(float(h["x"]) + (3.0 if dir > 0 else -8.0))
			var y: float = o.fy(int(h["floor"])) - 31.0
			draw_rect(Rect2(x - 1, y - 1, 7, 7), Color("1b1f2a"))
			draw_rect(Rect2(x, y, 5, 5), Color("f8fafc"))
			draw_rect(Rect2(x, y + 1, 5, 1), Color(G.person(pid).get("color", Color("ef4444"))))
			draw_rect(Rect2(x + 5, y + 1, 2, 3), Color("1b1f2a"))
			# vapor quando acabou de sair
			if p.visible:
				var t: float = Time.get_ticks_msec() / 400.0
				draw_rect(Rect2(x + 2 + round(sin(t)), y - 4, 1, 2), Color(1, 1, 1, 0.6))
