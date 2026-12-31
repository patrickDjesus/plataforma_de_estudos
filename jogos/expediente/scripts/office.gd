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
var WALL: float = 8.0  # largura das paredes de fora (cresce com o porte: 8/12/16)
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


# ---- interface visual para os sistemas (leva K: luz, clima, datas)
var weather: String = "sol"  # sol, nublado, chuva, tempestade
var power: bool = true
var decor: String = ""  # natal, junina, aniversario, blackfriday, reveillon, halloween
var weather_auto: bool = true  # clima sorteado do dia (até alguém chamar set_weather)
var size_id: String = "pequena"
var clock_s: float = 0.0  # segundos reais desde a montagem (animações)
var lightning: float = 0.0  # 1 = clarão do relâmpago, cai até 0
var lights: Array = []  # 0..1 por andar (1 = acesas)
var lights_off_t: float = -1.0  # segundos desde que o expediente acabou (apaga andar por andar)
var outside: Color = Color(1, 1, 1)  # cor do ambiente na rua (recalculada a cada quadro)
var screens: Array = []  # monitores: {floor, x, dir, rect, seed, player, who_pawn}
var tvs: Array = []  # TVs de parede: {floor, x, y, title}
var tv_text: String = ""
var tv_value: String = ""
var delivered_scores: Array = []  # notas (0..1) das entregas certas do dia: o quadro branco cresce
var monitor_flash: Dictionary = {"ok": true, "t": -10.0}
var pillar_xs: Array = []
var anim_props: Array = []  # [{s: Sprite2D, n: int, ph: float, fps: float}]
var shade: ShadeDraw
var screen_fx: ScreenFx
var street: StreetDraw
var back_fx: BackFx
var weather_fx: WeatherDraw
var decor_fx: DecorDraw
var pillars: PillarDraw
var _occupied: Dictionary = {}  # andar -> [[x0, x1], ...] ocupado no chão
var _shell_t: float = 0.0
var _shell_min: int = -1
static var _anim_n: Dictionary = {}


func set_weather(kind: String) -> void:
	weather = kind if kind in ["sol", "nublado", "chuva", "tempestade"] else "sol"
	weather_auto = false
	_shell_min = -1


func set_power(on: bool) -> void:
	if power == on:
		return
	power = on
	_shell_min = -1
	Sfx.play("click", 0.6 if not on else 1.2)


func set_decor(kind: String) -> void:
	decor = kind if kind in DecorDraw.KINDS else ""
	_shell_min = -1


## Relâmpago na hora (eventos de tempestade).
func strike() -> void:
	if weather_fx:
		weather_fx.strike()


## Apaga os andares um por um, de cima para baixo (fim do expediente).
func lights_off() -> void:
	if lights_off_t < 0.0:
		lights_off_t = 0.0


## Quantas entregas certas hoje (o quadro branco mostra).
func set_stats(ok_count: int) -> void:
	while delivered_scores.size() < ok_count:
		delivered_scores.append(1.0)
	_shell_min = -1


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
	# [leva K] porte define a parede de fora; clima e data do dia
	size_id = str(G.COMPANIES.get(c, {}).get("size_id", "pequena"))
	WALL = {"pequena": 8.0, "media": 12.0, "grande": 16.0}.get(size_id, 8.0)
	weather = WeatherDraw.roll(c)
	decor = DecorDraw.auto_kind()
	floors = _layout(c)
	n_floors = floors.size()
	lights.clear()
	for i in n_floors:
		lights.append(1.0)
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
	back_fx = BackFx.new()
	back_fx.office = self
	back_fx.z_index = 1
	world.add_child(back_fx)
	street = StreetDraw.new()
	street.office = self
	street.z_index = 1
	world.add_child(street)
	decor_fx = DecorDraw.new()
	decor_fx.office = self
	decor_fx.z_index = 4
	world.add_child(decor_fx)
	shade = ShadeDraw.new()
	shade.office = self
	shade.z_index = 5
	world.add_child(shade)
	screen_fx = ScreenFx.new()
	screen_fx.office = self
	screen_fx.z_index = 5
	world.add_child(screen_fx)
	pillars = PillarDraw.new()
	pillars.office = self
	pillars.shade = shade
	pillars.z_index = 20
	world.add_child(pillars)
	weather_fx = WeatherDraw.new()
	weather_fx.office = self
	weather_fx.z_index = 45
	world.add_child(weather_fx)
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
	_place_pillars()
	shade.tints.resize(n_floors)
	shade.tints.fill(Color(1, 1, 1))
	Bus.delivered.connect(_on_delivered)
	Bus.day_started.connect(_on_day_started)
	Bus.day_ending.connect(func(_d: Day, _r: Dictionary) -> void: lights_off())
	_tv_default()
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
	if pillars:
		pillars.visible = q >= 1


# ---------------------------------------------------------------- plantas dos prédios

func _f(name: String, wall: Color, wall2: Color, flo: Color, items: Array, style: String = "wood") -> Dictionary:
	return {"name": name, "wall": wall, "wall2": wall2, "floor": flo, "style": style, "items": items}


func _layout(c: String) -> Array:
	var cd: Dictionary = G.COMPANIES.get(c, {})
	if not (cd.get("floors", []) as Array).is_empty():
		return _generic(cd)
	var fl: Array = _handmade(c)
	_dress_handmade(fl)
	return fl


## [leva K] tipo de andar e cenografia nas três empresas desenhadas à mão
func _dress_handmade(fl: Array) -> void:
	var by_name: Dictionary = {"Padaria": "frente", "Escritório": "dados", "Recepção": "frente", "Vendas e suporte": "escritorio",
		"Dados": "dados", "Gerência e copa": "copa", "Saguão": "frente", "Servidores": "servidores", "Copa": "copa",
		"Finanças": "escritorio", "Reuniões": "reuniao", "Diretoria": "diretoria"}
	for i in fl.size():
		var f: Dictionary = fl[i]
		var nm: String = str(f["name"])
		f["kind"] = by_name.get(nm, "escritorio")
		var items: Array = f["items"]
		match nm:
			"Padaria":
				pass
			"Gerência e copa":
				items.append({"t": "tv", "x": 135})
				items.append({"t": "mural", "x": 410})
			"Copa":
				items.append({"t": "tv", "x": 145})
				items.append({"t": "mural", "x": 450})
			"Reuniões":
				items.append({"t": "glass", "x": 196})
				items.append({"t": "tv", "x": 205})
			"Diretoria":
				items.append({"t": "frame", "x": 155})
				items.append({"t": "portrait", "x": 215})
				items.append({"t": "prop", "s": "globe", "x": 245})
			"Saguão":
				items.append({"t": "frame", "x": 60})
			"Recepção":
				items.append({"t": "frame", "x": 400})
			"Servidores":
				items.append({"t": "prop", "s": "server", "x": 275})


func _handmade(c: String) -> Array:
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
				var its: Array = []
				match k:
					0:
						its = [{"t": "desk", "who": "x", "x": 50, "dir": 1, "v": 0}, {"t": "desk", "who": "x", "x": 130, "dir": 1, "v": 0},
							{"t": "desk", "who": "x", "x": 210, "dir": 1, "v": 0}, {"t": "desk", "who": "x", "x": 290, "dir": 1, "v": 0},
							{"t": "desk", "who": "x", "x": 370, "dir": 1, "v": 0}, {"t": "prop", "s": "plant_mid", "x": 445},
							{"t": "win", "x": 90, "w": 40}, {"t": "win", "x": 250, "w": 40}, {"t": "board", "x": 410}]
					1:
						# ilhas: mesas frente a frente
						its = [{"t": "desk", "who": "x", "x": 70, "dir": 1, "v": 1}, {"t": "desk", "who": "x", "x": 130, "dir": -1, "v": 1},
							{"t": "desk", "who": "x", "x": 225, "dir": 1, "v": 1}, {"t": "desk", "who": "x", "x": 285, "dir": -1, "v": 1},
							{"t": "prop", "s": "cabinet", "x": 345}, {"t": "prop", "s": "printer", "x": 380}, {"t": "prop", "s": "plant_big", "x": 440},
							{"t": "win", "x": 178, "w": 56}, {"t": "clock", "x": 362}, {"t": "poster", "x": 40, "c": Color("10b981")}]
					_:
						# fila curta e sala de vidro
						its = [{"t": "desk", "who": "x", "x": 55, "dir": 1, "v": 2}, {"t": "desk", "who": "x", "x": 140, "dir": 1, "v": 2},
							{"t": "desk", "who": "x", "x": 225, "dir": 1, "v": 2}, {"t": "glass", "x": 290},
							{"t": "prop", "s": "meeting", "x": 380}, {"t": "board", "x": 380}, {"t": "win", "x": 100, "w": 40},
							{"t": "frame", "x": 185}]
				its += [{"t": "lamp", "x": 90 + k * 12}, {"t": "lamp", "x": 250 - k * 10}, {"t": "lamp", "x": 410}]
				fl.append(_f(nm, wc, wc.darkened(0.08), Color("5b6472"), its, ["carpet", "wood", "carpet"][k]))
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


## [leva K] objetos que só uma empresa tem, por tipo de andar
const SIGNATURE: Dictionary = {
	"oficina": {"frente": ["tires", "toolbox"], "oficina": ["car_lift", "tires", "toolbox"]},
	"petshop": {"frente": ["cat", "shelf"], "oficina": ["bathtub", "cabinet"]},
	"burger": {"cozinha": ["grill", "fridge"], "frente": ["vending"]},
	"academia": {"oficina": ["treadmill", "treadmill", "dumbbells"], "frente": ["cooler"]},
	"idiomas": {"reuniao": ["globe"], "diretoria": ["globe"], "frente": ["shelf"]},
	"moda": {"frente": ["mannequin", "clothes_rack", "mannequin"], "deposito": ["clothes_rack"]},
	"banco": {"frente": ["atm", "atm"], "diretoria": ["safe"]},
	"hotel": {"frente": ["luggage", "plant_big"], "cozinha": ["stove", "fridge"]},
	"stream": {"copa": ["pingpong", "arcade"], "reuniao": ["sofa"]},
}
const SHOP_COUNTER: Array = ["padaria", "burger", "petshop"]  # balcão com vitrine; o resto usa recepção
const TALL: Array = ["shelf", "vending", "server", "fridge", "rack_pallet", "tree", "plant_big", "cooler", "mannequin", "arcade", "luggage", "oven", "car_lift", "clothes_rack"]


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
	var cid: String = str(cd["id"])
	var sig: Dictionary = SIGNATURE.get(cid, {})
	var out: Array = []
	var usable: float = W - LIFT_W - 30.0
	var prev_wall: Array = []
	var kind_seen: Dictionary = {}
	for i in fl.size():
		var rng: RandomNumberGenerator = RandomNumberGenerator.new()
		rng.seed = hash(cid) + i * 977
		var kind: String = str(fl[i].get("kind", "escritorio"))
		var nth: int = int(kind_seen.get(kind, 0))  # andares do mesmo tipo não se repetem
		kind_seen[kind] = nth + 1
		var col: Array = KIND_COLORS.get(kind, KIND_COLORS["escritorio"])
		var items: Array = []
		var walls: Array = []  # objetos de parede pedidos: [tipo, largura, extra]
		var who: Array = (by_floor.get(i, []) as Array).duplicate()
		if i == player_floor:
			who.push_front("player")
		var v: int = (rng.randi() + nth) % 3
		var extra: Array = (sig.get(kind, []) as Array).duplicate()
		match kind:
			"frente", "cozinha", "oficina", "deposito":
				if i == 0:
					items.append({"t": "door"})
				var front: Array = []
				match kind:
					"frente":
						front = ["counter" if SHOP_COUNTER.has(cid) else "bell_counter", "plant_mid"]
						front += extra if not extra.is_empty() else ["shelf", "boxes"]
					"cozinha":
						front = ["stove", "counter" if cid != "hotel" else "kitchenette"]
						front += extra if not extra.is_empty() else ["oven", "fridge"]
					"oficina":
						front = extra if not extra.is_empty() else ["toolbox", "tires", "cabinet"]
						front = front.duplicate()
						front.append("boxes" if cid != "academia" else "plant_big")
					"deposito":
						front = ["rack_pallet", "forklift", "boxes"]
						front += extra
				var x0: float = 110.0 if i == 0 else 40.0
				var n_slots: int = max(5, front.size() + 1)
				var step: float = (usable - x0) / float(n_slots)
				var xs: Array = []
				for k in front.size():
					var px: float = x0 + step * (k + 0.5)
					xs.append(px)
					items.append({"t": "prop", "s": front[k], "x": px})
				var sx: float = x0 + step * 0.5 + 18.0
				for pid in who:
					if pid == "player":
						items.append({"t": "desk", "who": "player", "x": W - LIFT_W - 70.0, "dir": -1, "v": v})
					else:
						items.append({"t": "stand", "who": pid, "x": sx, "dir": 1})
						sx += step * 1.6
				if i == 0:
					items.append({"t": "logo", "x": x0 + step * 2.0})
				match kind:
					"cozinha":
						items.append({"t": "hood", "x": xs[0]})
						walls.append(["pans", 46])
						walls.append(["menu", 46])
					"oficina":
						walls.append(["pegboard", 62])
						walls.append(["poster", 22])
					"deposito":
						walls.append(["rolldoor", 56])
						walls.append(["clock", 14])
					"frente":
						if SHOP_COUNTER.has(cid):
							walls.append(["menu", 46])
						else:
							walls.append(["frame", 34])
				walls.append(["win", 48 if i == 0 else 44])
			"copa":
				var cp: Array = ["coffee", "kitchenette", "fridge"] if nth % 2 == 0 else ["fridge", "kitchenette", "coffee", "cooler"]
				var x: float = 40.0
				for s2 in cp:
					var pw: float = _prop_w(s2)
					items.append({"t": "prop", "s": s2, "x": x + pw / 2.0 - 6.0})
					x += pw - 6.0
				var rest: Array = extra if not extra.is_empty() else ["vending"]
				items.append({"t": "prop", "s": "meeting", "x": usable * 0.6})
				x = max(x + 20.0, usable * 0.6 - 90.0)
				for s3 in rest:
					if x < usable * 0.6 - 60.0 - _prop_w(s3) / 2.0:
						items.append({"t": "prop", "s": s3, "x": x + _prop_w(s3) / 2.0})
						x += _prop_w(s3)
				items.append({"t": "prop", "s": "sofa", "x": usable * 0.9})
				for pid in who:
					items.append({"t": "stand", "who": pid, "x": usable * 0.75, "dir": -1})
				items.append({"t": "tv", "x": usable * 0.6})
				walls.append(["mural", 46])
				walls.append(["win", 56])
			"reuniao":
				# sala de vidro de um lado; o outro muda a cada andar do tipo
				var g1: float = usable * (0.48 if nth % 2 == 0 else 0.52)
				items.append({"t": "prop", "s": "meeting", "x": usable * 0.25})
				items.append({"t": "glass", "x": g1})
				items.append({"t": "prop", "s": "meeting", "x": usable * 0.76})
				items.append({"t": "tv", "x": usable * 0.25})
				items.append({"t": "board", "x": usable * 0.76})
				var rp: Array = extra if not extra.is_empty() else ["plant_big"]
				items.append({"t": "prop", "s": rp[0], "x": g1 - 30.0})
				for pid in who:
					items.append({"t": "stand", "who": pid, "x": usable * 0.5 + 34.0, "dir": -1})
				walls.append(["clock", 14])
			"servidores":
				var ns: int = 5 if nth % 2 == 0 else 4
				var sx2: float = 46.0
				for k in ns:
					items.append({"t": "prop", "s": "server", "x": sx2})
					sx2 += 40.0 + (8.0 if k == 1 and nth % 2 == 1 else 0.0)
				items.append({"t": "prop", "s": "cabinet", "x": usable - 26.0})
				var sxx: float = sx2 + 60.0
				for pid in who:
					items.append({"t": "desk", "who": pid, "x": sxx, "dir": 1, "v": 0})
					sxx += 70.0
				walls.append(["poster", 22])
			_:
				_desk_floor(kind, who, rng, usable, v, nth, extra, items, walls)
		# objetos de parede em lugares livres, sem empilhar com o andar de baixo
		var placed: Array = _wall_slots(items, walls, usable, prev_wall, rng, cd)
		prev_wall = placed
		var lamp_dx: float = rng.randf_range(-10.0, 10.0)
		for lx in [usable * 0.2 + lamp_dx, usable * 0.55 - lamp_dx, usable * 0.85]:
			items.append({"t": "lamp", "x": lx, "c": Color("38bdf8")} if kind == "servidores" else {"t": "lamp", "x": lx})
		var wall: Color = Color(col[0])
		var wall2: Color = Color(col[1])
		if nth % 2 == 1:
			# mesmo tipo, outro tom
			wall = wall.lerp(Color(cd["color"]), 0.06).darkened(0.03)
			wall2 = wall2.lerp(Color(cd["color"]), 0.08)
		var f: Dictionary = _f(str(fl[i].get("name", kind.capitalize())), wall, wall2, Color(col[2]), items, col[3] if nth % 2 == 0 else ["carpet", "wood", "tile"][(hash(cid) + i) % 3])
		f["kind"] = kind
		out.append(f)
	return out


## mesas de escritório/dados/diretoria em 4 moldes: fila, ilhas, ilha + sala de vidro, open space
func _desk_floor(kind: String, who: Array, rng: RandomNumberGenerator, usable: float, v: int, nth: int, extra: Array, items: Array, walls: Array) -> void:
	var n: int = max(4 if kind != "diretoria" else 2, who.size())
	var tpl: int = (rng.randi() + nth) % 4
	if kind == "diretoria":
		tpl = 4
	if tpl == 1 and int(ceil(n / 2.0)) * 130.0 > usable - 30.0:
		tpl = 0
	if tpl == 2 and max(2, who.size()) * 86.0 + 160.0 > usable:
		tpl = 3
	if tpl == 3 and n * 86.0 + 80.0 > usable:
		tpl = 0
	var kw: Array = [0]  # quem já sentou (Array: a lambda não muda variável de fora)
	var take: Callable = func() -> String:
		var w: String = str(who[kw[0]]) if int(kw[0]) < who.size() else "x"
		kw[0] = int(kw[0]) + 1
		return w
	match tpl:
		1:
			var pairs: int = int(ceil(n / 2.0))
			var span: float = (usable - 40.0) / float(pairs)
			for p in pairs:
				var px: float = 40.0 + span * p + span * 0.5 - 30.0
				items.append({"t": "desk", "who": take.call(), "x": px, "dir": 1, "v": v})
				items.append({"t": "desk", "who": take.call(), "x": px + 60.0, "dir": -1, "v": v})
			walls.append(["win", 48])
			walls.append(["board" if kind == "dados" else "poster", 48 if kind == "dados" else 22])
			walls.append(["clock", 14])
		2:
			var nd: int = max(2, who.size())
			for k in nd:
				items.append({"t": "desk", "who": take.call(), "x": 46.0 + k * 86.0, "dir": 1, "v": v})
			var gx: float = 46.0 + nd * 86.0 - 10.0
			items.append({"t": "glass", "x": gx})
			items.append({"t": "prop", "s": "meeting", "x": min(usable - 30.0, gx + 90.0)})
			walls.append(["win", 40])
			walls.append(["board", 48])
		3:
			for k in n:
				items.append({"t": "desk", "who": take.call(), "x": 46.0 + k * 86.0, "dir": 1, "v": v})
			var ox: float = 46.0 + n * 86.0
			items.append({"t": "prop", "s": "sofa", "x": min(usable - 30.0, ox + 26.0)})
			items.append({"t": "prop", "s": "plant_big" if nth % 2 == 0 else "plant_mid", "x": min(usable - 2.0, ox + 76.0)})
			walls.append(["win", 56])
			walls.append(["poster", 22])
			walls.append(["frame", 34])
		4:
			# diretoria: duas mesas largas, estante, sofá, quadros
			items.append({"t": "desk", "who": take.call(), "x": 70.0, "dir": 1, "v": 2})
			items.append({"t": "prop", "s": "shelf", "x": 150.0})
			items.append({"t": "desk", "who": take.call(), "x": 260.0, "dir": 1, "v": 2})
			while int(kw[0]) < who.size():
				items.append({"t": "stand", "who": take.call(), "x": 330.0, "dir": -1})
			var dx: float = usable - 40.0
			items.append({"t": "prop", "s": "sofa", "x": dx})
			if not extra.is_empty():
				items.append({"t": "prop", "s": extra[0], "x": dx - 50.0})
			else:
				items.append({"t": "prop", "s": "plant_big", "x": dx - 50.0})
			walls.append(["frame", 34])
			walls.append(["portrait", 20])
			walls.append(["win", 64])
		_:
			var gap: float = (usable - 40.0) / float(n)
			for k in n:
				items.append({"t": "desk", "who": take.call(), "x": 40.0 + gap * (k + 0.35), "dir": 1, "v": v})
			walls.append(["win", 40])
			walls.append(["board" if kind == "dados" else "poster", 48 if kind == "dados" else 22])
			walls.append(["clock", 14])
	if tpl != 4:
		items.append({"t": "prop", "s": ["plant_big", "printer", "cabinet", "plant_mid"][(rng.randi() + nth) % 4], "x": usable + 8.0})
	while int(kw[0]) < who.size():
		items.append({"t": "stand", "who": take.call(), "x": usable * 0.5, "dir": -1})


func _prop_w(s: String) -> float:
	var tex: Texture2D = load("res://sprites/prop_%s.png" % s)
	if tex == null:
		return 40.0
	return float(tex.get_width()) / float(_frames_of(s))


static func _frames_of(s: String) -> int:
	if _anim_n.is_empty():
		var path: String = "res://sprites/props.json"
		if FileAccess.file_exists(path):
			var d: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
			if d is Dictionary:
				_anim_n = d
		if _anim_n.is_empty():
			_anim_n = {"_": 1}
	return int(_anim_n.get(s, 1))


## Escolhe onde vão os objetos de parede: longe de móveis altos, de outro objeto e do que ficou
## no mesmo x no andar de baixo (relógio nunca empilhado).
func _wall_slots(items: Array, walls: Array, usable: float, prev: Array, rng: RandomNumberGenerator, cd: Dictionary) -> Array:
	var busy: Array = []
	for it in items:
		var t: String = str(it["t"])
		if t == "prop" and TALL.has(str(it["s"])):
			var hw: float = _prop_w(str(it["s"])) / 2.0 - 6.0
			busy.append([float(it["x"]) - hw, float(it["x"]) + hw])
		elif t in ["glass", "tv", "hood", "board", "win", "logo", "menu", "mural"]:
			busy.append([float(it["x"]) - 28.0, float(it["x"]) + 28.0])
	var placed: Array = []
	for w in walls:
		var kind: String = str(w[0])
		var hw2: float = float(w[1]) / 2.0 + 4.0
		var best: float = -1.0
		var best_score: float = -INF
		var x: float = 24.0 + hw2
		while x < usable - hw2:
			var ok: bool = true
			for b in busy:
				if x + hw2 > float(b[0]) and x - hw2 < float(b[1]):
					ok = false
					break
			if ok:
				var score: float = rng.randf() * 30.0
				for px in prev:
					if abs(float(px) - x) < 36.0:
						score -= 100.0
				if score > best_score:
					best_score = score
					best = x
			x += 6.0
		if best < 0.0:
			continue
		busy.append([best - hw2, best + hw2])
		placed.append(best)
		match kind:
			"win":
				items.append({"t": "win", "x": best, "w": float(w[1])})
			"poster":
				items.append({"t": "poster", "x": best, "c": cd.get("color", Color("3b82f6"))})
			_:
				items.append({"t": kind, "x": best})
	return placed


func _place_things() -> void:
	var x_i: int = 0
	screens.clear()
	tvs.clear()
	_occupied.clear()
	for i in n_floors:
		var fl: Dictionary = floors[i]
		var y: float = fy(i)
		var occ: Array = []
		for it in fl["items"]:
			match str(it["t"]):
				"prop":
					var sp: Sprite2D = _sprite("prop_" + str(it["s"]), float(it["x"]), y, 3)
					var pw: float = sp.texture.get_width() / float(max(1, sp.hframes))
					occ.append([float(it["x"]) - pw / 2.0 + 6.0, float(it["x"]) + pw / 2.0 - 6.0])
					if str(it["s"]) in ["coffee", "cooler", "vending", "sofa", "kitchenette", "fridge", "pingpong", "arcade"]:
						hangouts.append({"floor": i, "x": float(it["x"])})
					if str(it["s"]) == "meeting":
						hangouts.append({"floor": i, "x": float(it["x"]) - 30})
						hangouts.append({"floor": i, "x": float(it["x"]) + 30})
				"desk":
					var who: String = str(it["who"])
					var dir: int = int(it["dir"])
					var x: float = float(it["x"])
					var ds: Sprite2D = _sprite("prop_desk%d" % int(it["v"]), x - SEAT_DX * dir, y, 3, dir < 0)
					_sprite("prop_chair", x - SEAT_DX * dir, y, 4, dir < 0)
					occ.append([x - 30.0 if dir > 0 else x - 10.0, x + 30.0 if dir > 0 else x + 30.0])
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
					# [leva K] tela do monitor (para o código rolando e o brilho)
					var sw: float = 15.0 if int(it["v"]) == 2 else 13.0
					var left: float = ds.position.x
					var sx: float = left + 80.0 if dir > 0 else left + 20.0 - sw
					screens.append({"floor": i, "x": x, "dir": dir, "rect": Rect2(sx, ds.position.y + 34.0, sw, 10.0),
						"seed": abs(hash(who)) % 9973, "player": who == "player", "who_pawn": p})
				"stand":
					var who2: String = str(it["who"])
					homes[who2] = {"floor": i, "x": float(it["x"]), "dir": int(it["dir"]), "kind": "stand"}
					var p2: Pawn = _pawn(who2, i, float(it["x"]))
					p2.face(int(it["dir"]))
					occ.append([float(it["x"]) - 8.0, float(it["x"]) + 8.0])
				"tv":
					tvs.append({"floor": i, "x": float(it["x"]), "y": y - 82.0, "title": "PAINEL"})
					occ.append([float(it["x"]) - 4.0, float(it["x"]) + 4.0])
				"glass":
					occ.append([float(it["x"]) - 2.0, float(it["x"]) + 30.0])
		_occupied[i] = occ
	lift_y = fy(player_floor)


## [leva K] pilares na frente: x iguais em todos os andares, longe de quem senta ou fica em pé
func _place_pillars() -> void:
	pillar_xs.clear()
	var iw: float = W - LIFT_W
	if size_id == "pequena":
		return  # prédio pequeno: sem pilar na frente
	for want in ([iw * 0.34, iw * 0.68] if size_id == "grande" else [iw * 0.5]):
		var best: float = want
		var best_d: float = -1.0
		for dx in range(-50, 51, 2):
			var x: float = want + dx
			var near: float = 999.0
			for h in homes.values():
				near = min(near, abs(float(h["x"]) - x))
			for i in n_floors:
				for it in floors[i]["items"]:
					if str(it["t"]) in ["win", "tv", "glass", "board", "logo", "menu", "mural", "frame", "pegboard", "rolldoor", "portrait", "hood", "pans", "poster", "clock"]:
						near = min(near, abs(float(it["x"]) - x) - 18.0)
			var score: float = min(near, 40.0) - abs(dx) * 0.05
			if score > best_d:
				best_d = score
				best = x
		pillar_xs.append(round(best))


## x livre perto de `prefer` no chão do andar (para árvore de Natal, balões, abóbora...)
func free_x(i: int, half: float, prefer: float) -> float:
	var occ: Array = _occupied.get(i, [])
	for d in range(0, 200, 4):
		for sgn in [1, -1]:
			var x: float = prefer + d * sgn
			if x - half < 6.0 or x + half > W - LIFT_W - 30.0:
				continue
			var ok: bool = true
			for b in occ:
				if x + half > float(b[0]) and x - half < float(b[1]):
					ok = false
					break
			if ok:
				return x
	return -1.0


## x livre na parede (faixa de decoração), longe de janela, quadro, logo e móvel alto
func free_wall_x(i: int, half: float, prefer: float) -> float:
	var busy: Array = []
	for it in floors[i]["items"]:
		var t: String = str(it["t"])
		if not it.has("x"):
			continue
		if t == "prop":
			if TALL.has(str(it["s"])):
				var hw: float = _prop_w(str(it["s"])) / 2.0 - 4.0
				busy.append([float(it["x"]) - hw, float(it["x"]) + hw])
		elif t == "logo":
			var lw: float = Px.text_w(str(G.COMPANIES[company]["name"]).to_upper(), Px.FS, true) / 2.0 + 10.0
			busy.append([float(it["x"]) - lw, float(it["x"]) + lw])
		elif t in ["win", "board", "tv", "menu", "mural", "frame", "pegboard", "rolldoor", "portrait", "hood", "pans", "poster", "glass"]:
			var w: float = float(it.get("w", 48.0)) / 2.0 + 6.0
			busy.append([float(it["x"]) - w, float(it["x"]) + w])
	var lim: float = label_left(i) - 4.0
	for d in range(0, 300, 4):
		for sgn in [1, -1]:
			var x: float = prefer + d * sgn
			if x - half < 6.0 or x + half > lim:
				continue
			var ok: bool = true
			for b in busy:
				if x + half > float(b[0]) and x - half < float(b[1]):
					ok = false
					break
			if ok:
				return x
	return -1.0


## x onde começa a placa do andar (decoração no teto para antes dela)
func label_left(i: int) -> float:
	var label: String = ("%d " % i if i > 0 else "T ") + str(floors[i]["name"]).to_upper()
	return round(W - LIFT_W - Px.text_w(label) - 12.0) - 8.0


func copa_floor() -> int:
	for i in n_floors:
		if str(floors[i].get("kind", "")) == "copa":
			return i
	return -1


## x do ar-condicionado no teto: longe das luminárias e da placa do andar
func ac_x(i: int) -> float:
	var iw: float = W - LIFT_W
	var lamps: Array = []
	for it in floors[i]["items"]:
		if str(it["t"]) == "lamp":
			lamps.append(float(it["x"]))
	for c in [iw * 0.38, iw * 0.72, iw * 0.1 + 20.0, iw * 0.5]:
		var ok: bool = true
		for lx in lamps:
			if abs(float(lx) - float(c)) < 30.0:
				ok = false
		if ok:
			return round(float(c))
	return round(iw * 0.1 + 20.0)


func street_lamps() -> Array:
	return [-120.0, -330.0, W + 130.0, W + 340.0]


func _sprite(name: String, x: float, y: float, z: int, flip: bool = false) -> Sprite2D:
	var s: Sprite2D = Sprite2D.new()
	s.texture = load("res://sprites/%s.png" % name)
	s.centered = false
	s.flip_h = flip
	# [leva K] móvel animado: folha em tira com N quadros (sprites/props.json)
	var n: int = _frames_of(name.trim_prefix("prop_"))
	if n > 1:
		s.hframes = n
		s.frame = abs(hash(int(x) * 31 + int(y))) % n
		anim_props.append({"s": s, "n": n, "ph": randf() * n, "fps": 6.0 if not name.ends_with("plant_big") and not name.ends_with("plant_mid") else 2.2})
	var w: float = s.texture.get_width() / float(n)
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
	## 1 = dia claro, 0.12 = noite fechada
	var d: float = clamp(1.0 - (minute - 1010.0) / 110.0, 0.12, 1.0)
	if weather == "chuva" or weather == "tempestade":
		d = min(d, 0.82)
	return d


func sky_colors() -> Array:
	var keys: Array = [
		[480.0, Color("7fb8e8"), Color("f6d7b0")],
		[560.0, Color("5ea8e8"), Color("c4e4f5")],
		[780.0, Color("4a9be6"), Color("d2ecf8")],
		[960.0, Color("5b8fd6"), Color("f0dcb6")],
		[1035.0, Color("50609f"), Color("f6a66e")],
		[1090.0, Color("26285e"), Color("d9705a")],
		[1150.0, Color("181c48"), Color("4a3a6e")],
		[1260.0, Color("121838"), Color("2a2350")],
	]
	var out: Array = [keys[-1][1], keys[-1][2]]
	if minute <= float(keys[0][0]):
		out = [keys[0][1], keys[0][2]]
	else:
		for i in keys.size() - 1:
			var a: Array = keys[i]
			var b: Array = keys[i + 1]
			if minute <= float(b[0]):
				var t: float = (minute - float(a[0])) / (float(b[0]) - float(a[0]))
				out = [(a[1] as Color).lerp(b[1], t), (a[2] as Color).lerp(b[2], t)]
				break
	# [leva K] nublado/chuva: céu acinzentado e mais escuro
	var grey: float = {"nublado": 0.45, "chuva": 0.7, "tempestade": 0.85}.get(weather, 0.0)
	if grey > 0.0:
		var g0: Color = Color("8592a6").darkened(0.15 + 0.25 * (1.0 - daylight()))
		var g1: Color = Color("aab4c2").darkened(0.1 + 0.4 * (1.0 - daylight()))
		if weather == "tempestade":
			g0 = g0.darkened(0.25)
			g1 = g1.darkened(0.2)
		out = [(out[0] as Color).lerp(g0, grey), (out[1] as Color).lerp(g1, grey)]
	if lightning > 0.0:
		out = [(out[0] as Color).lerp(Color("dfe6ff"), lightning * 0.6), (out[1] as Color).lerp(Color("eef2ff"), lightning * 0.5)]
	return out


# ---------------------------------------------------------------- [leva K] luz, telas, quadro e TV

func _world_step(delta: float) -> void:
	clock_s += delta
	outside = WorldLight.outside_tint(self)
	for a in anim_props:
		var sp: Sprite2D = a["s"]
		if not is_instance_valid(sp):
			continue
		var f: int = int(clock_s * float(a["fps"]) + float(a["ph"])) % int(a["n"])
		if not power and sp.texture.resource_path.ends_with("server.png"):
			f = 0
		sp.frame = f
	# 18h: apaga de cima para baixo; a mesa do jogador fica com um resto de luz
	if lights_off_t >= 0.0:
		var prev: float = lights_off_t
		lights_off_t += delta
		for i in n_floors:
			var order: int = n_floors - 1 - i
			var at: float = 0.5 + order * 0.45
			if prev < at and lights_off_t >= at:
				Sfx.play("click", 0.7)
			var k: float = clamp((lights_off_t - at) / 0.25, 0.0, 1.0)
			lights[i] = lerp(1.0, 0.3 if i == player_floor else 0.0, k)
	elif not power:
		for i in n_floors:
			lights[i] = move_toward(float(lights[i]), 0.0, delta * 6.0)
	else:
		for i in n_floors:
			lights[i] = move_toward(float(lights[i]), 1.0, delta * 3.0)
	# quadro do prédio redesenha 4x por segundo ou quando o minuto muda
	_shell_t -= delta
	if _shell_t <= 0.0 or int(minute) != _shell_min:
		_shell_t = 0.25
		_shell_min = int(minute)
		shell.queue_redraw()


func _on_delivered(_t: Dictionary, res: Dictionary) -> void:
	var ok: bool = bool(res.get("ok", false))
	monitor_flash = {"ok": ok, "t": clock_s}
	if ok:
		var sc: float = 1.0
		var cmp: Variant = res.get("cmp", {})
		if cmp is Dictionary and (cmp as Dictionary).has("score"):
			sc = float(cmp["score"])
		delivered_scores.append(clamp(sc, 0.2, 1.0))
		_shell_min = -1


func _tv_default() -> void:
	var nm: String = str(G.COMPANIES.get(company, {}).get("name", "")).to_upper()
	tv_value = Life.label().split(",")[0].to_upper() if Engine.get_main_loop() != null else ""
	tv_text = nm + "  BOM DIA"


## TV da copa: conta tirada do banco do dia (1ª tabela com coluna de número).
func _on_day_started(day: Day) -> void:
	if day == null or day.sql == null:
		return
	for tb in day.sql.tables:
		var tname: String = str(tb["name"])
		if tname.begins_with("sqlite_"):
			continue
		for c in tb["cols"]:
			var cn: String = str(c["name"])
			var ty: String = str(c["type"]).to_upper()
			if cn == "id" or cn.ends_with("_id") or not (ty.contains("INT") or ty.contains("REAL") or ty.contains("NUM") or ty.contains("DEC") or ty.contains("FLOAT")):
				continue
			var rows: Array = day.sql.select("SELECT SUM(%s) AS s FROM %s" % [cn, tname])
			if rows.is_empty() or rows[0].get("s") == null:
				continue
			var v: float = float(rows[0]["s"])
			tv_value = _fmt_num(v)
			tv_text = "SELECT SUM(%s) FROM %s = %s" % [cn, tname, tv_value]
			for tv in tvs:
				tv["title"] = tname.to_upper().substr(0, 9)
			return


static func _fmt_num(v: float) -> String:
	var neg: bool = v < 0.0
	var n: int = int(round(abs(v)))
	var s: String = str(n)
	var out: String = ""
	while s.length() > 3:
		out = "." + s.substr(s.length() - 3) + out
		s = s.substr(0, s.length() - 3)
	out = s + out
	if abs(v - round(v)) > 0.001 and abs(v) < 1000.0:
		out = ("%.2f" % abs(v)).replace(".", ",")
	return ("-" if neg else "") + out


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
	elif player and cam_mode != "shot":  # [leva K] "shot": câmera parada (teste de cenário)
		var spare: float = max(0.0, (W + 120.0 - vs.x) / 2.0)
		cam_target = Vector2(clamp(player.position.x, W / 2.0 - spare, W / 2.0 + spare), player.position.y - 40.0)
	cam.position = cam.position.lerp(cam_target, clamp(delta * 3.5, 0.0, 1.0))
	if cam.position.distance_to(cam_target) < 0.4:
		cam.position = cam_target
	sky.queue_redraw()
	_world_step(delta)  # [leva K]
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
		if on_arrive.is_valid():  # [leva G] o dia pode ter fechado no caminho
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
		_shell_min = -1


func phone_ping(on: bool) -> void:
	if player and on:
		player.say("CHAT!", 2.5)
		if not player.sitting:
			player.act("celular", 1.6)  # [leva D]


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
		Pawn.pair(p, other, 8.0)  # [leva D] conversa em dupla (vez de falar/ouvir, risada)
	elif randf() < 0.5:
		p.act(["cafe", "celular", "telefone", "espreguicar"][randi() % 4], 6.0)  # [leva D]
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
	if randf() < 0.18:
		p.act("caixa" if randf() < 0.6 else "bandeja", 90.0)  # [leva D] cliente carregando sacola/caixa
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
		p.act("apontar", 1.8)  # [leva D] aponta o balcão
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
	# [leva K] trânsito com semáforo, ônibus e motos (scripts/world/street.gd)
	if street:
		street.step(delta)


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
		var horizon: float = round(-cp.y * office.cam.zoom.y + vs.y / 2.0)  # y do chão na tela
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
		var o: Office = office
		var m: float = o.minute
		var t: float = o.clock_s
		var nt: float = WorldLight.night(o)
		var wet: bool = o.weather == "chuva" or o.weather == "tempestade"
		var cover: float = {"nublado": 0.6, "chuva": 1.0, "tempestade": 1.0}.get(o.weather, 0.0)
		# estrelas e lua (noite sem chuva)
		if nt > 0.35 and not wet:
			var sa: float = clamp((nt - 0.35) / 0.4, 0.0, 1.0) * (1.0 - cover * 0.7)
			for k in 48:
				var h: int = abs(hash(k * 7919))
				var stx: float = fposmod(float(h % 2000) - cp.x * 0.05, vs.x)
				var sty: float = sky_top + float((h / 2000) % 520)
				if sty > horizon - 120.0:
					continue
				var tw: float = 0.55 + 0.45 * sin(t * (1.0 + float(h % 5)) + float(k))
				draw_rect(Rect2(round(stx), round(sty), 1, 1), Color(1, 1, 0.92, sa * tw))
				if h % 11 == 0:
					draw_rect(Rect2(round(stx) - 1, round(sty), 3, 1), Color(1, 1, 0.92, sa * tw * 0.4))
			var mx: float = round(vs.x * 0.78 - cp.x * 0.02)
			var my: float = round(horizon - 340.0 + (1.0 - nt) * 60.0)
			_disc(Vector2(mx, my), 13, Color(1, 0.98, 0.85, 0.08 * sa))
			_disc(Vector2(mx, my), 9, Color("f4f1dc"))
			_disc(Vector2(mx + 4, my - 2), 8, top.lerp(Color("1c2150"), 0.3))  # lua crescente
			draw_rect(Rect2(mx - 6, my + 1, 2, 2), Color("d8d2b4"))
		# sol
		var k: float = clamp((m - 480.0) / 640.0, 0.0, 1.0)
		var sx: float = round(vs.x * (0.12 + 0.76 * k))
		var sy: float = round(horizon - 60.0 - 330.0 * sin(k * PI))
		var sun: Color = Color("fff3c4").lerp(Color("ffa35c"), clamp((m - 960.0) / 120.0, 0.0, 1.0))
		var sun_a: float = (1.0 - cover) * clamp((1100.0 - m) / 40.0, 0.0, 1.0)
		if sun_a > 0.01:
			_disc(Vector2(sx, sy), 15, Color(sun, 0.18 * sun_a))
			_disc(Vector2(sx, sy), 12, Color(sun, 0.3 * sun_a))
			_disc(Vector2(sx, sy), 9, Color(sun, sun_a))
		# relâmpago
		if o.weather_fx and o.weather_fx.bolt_show > 0.0:
			_bolt(vs, horizon, o.weather_fx.bolt_seed)
		# fogos de Réveillon
		if o.decor == "reveillon":
			DecorDraw.fireworks(self, o, vs, horizon, cp)
		# avião piscando à noite / passarinhos de dia
		if nt > 0.4 and clouds:
			var ax: float = fposmod(t * 9.0, vs.x + 200.0) - 100.0
			var ay: float = round(sky_top + 180.0)
			draw_rect(Rect2(round(ax), ay, 3, 1), Color(0.6, 0.6, 0.7, 0.6))
			if int(t * 1.5) % 2 == 0:
				draw_rect(Rect2(round(ax) + 3, ay - 1, 1, 1), Color("ef4444"))
			else:
				draw_rect(Rect2(round(ax) - 1, ay, 1, 1), Color(1, 1, 1))
		elif nt < 0.2 and o.weather == "sol" and clouds:
			for b in 3:
				var bx: float = fposmod(t * 16.0 + b * 14.0, vs.x + 300.0) - 150.0
				var by: float = round(horizon - 250.0 + b * 6.0 + sin(t + b) * 3.0)
				var flap: int = int(t * 6.0 + b) % 2
				var bc: Color = Color(0.2, 0.22, 0.3, 0.7)
				draw_rect(Rect2(round(bx), by + flap, 1, 1), bc)
				draw_rect(Rect2(round(bx) + 1, by + 1, 1, 1), bc)
				draw_rect(Rect2(round(bx) + 2, by + flap, 1, 1), bc)
		# nuvens: mais e mais cinzas com o tempo ruim
		if clouds:
			var tt: float = Time.get_ticks_msec() / 1000.0
			var nc: int = 8 + int(cover * 8.0)
			var cc: Color = Color(1, 1, 1, 0.9).lerp(bot, 0.3)
			if cover > 0.0:
				cc = cc.lerp(Color("7d8797").darkened(0.4 * (1.0 - o.daylight())), cover * 0.8)
				cc.a = 0.95
			if nt > 0.5 and cover < 0.5:
				cc = Color(cc.darkened(0.5), 0.5)
			for i in nc:
				var cx: float = fposmod(i * 173.0 + tt * (2.0 + i % 3) * (1.0 + cover) - cp.x * 0.1, vs.x + 180.0) - 90.0
				var cy: float = sky_top + 90.0 + float(i * 89 % 420)
				if i >= 8:
					cy = sky_top + 60.0 + float((i * 53) % 200)
				_cloud(Vector2(round(cx), round(cy)), 1.0 + (i % 3) * 0.35 + cover * 0.5, cc)
		# prédios ao longe (parallax)
		var day: float = o.daylight()
		var far_c: Color = bot.lerp(Color("7d8db5"), 0.55).darkened(0.05 + (1.0 - day) * 0.5)
		var near_c: Color = bot.lerp(Color("55648a"), 0.7).darkened(0.12 + (1.0 - day) * 0.55)
		var lit: float = 0.5 if o.power else 0.15
		_city(_far, 0.25, horizon + 6.0, far_c, cp, vs, day, lit)
		_city(_near, 0.5, horizon + 8.0, near_c, cp, vs, day, lit * 1.6)
		# neblina de manhã cedo e na chuva
		var fog: float = clamp((570.0 - m) / 60.0, 0.0, 1.0) * 0.25 + (0.12 if wet else 0.0)
		if fog > 0.0:
			draw_rect(Rect2(0, horizon - 70.0, vs.x, 70.0), Color(1, 1, 1, fog * 0.6))
			draw_rect(Rect2(0, horizon - 110.0, vs.x, 40.0), Color(1, 1, 1, fog * 0.3))

	func _bolt(vs: Vector2, horizon: float, seed: int) -> void:
		var rng: RandomNumberGenerator = RandomNumberGenerator.new()
		rng.seed = seed
		var x: float = rng.randf_range(vs.x * 0.1, vs.x * 0.9)
		var y: float = horizon - 520.0
		while y < horizon - 40.0:
			var nx: float = x + rng.randf_range(-10.0, 10.0)
			var ny: float = y + rng.randf_range(10.0, 26.0)
			draw_line(Vector2(round(x), round(y)), Vector2(round(nx), round(ny)), Color(1, 1, 1, 0.95), 1.0)
			draw_line(Vector2(round(x) + 1, round(y)), Vector2(round(nx) + 1, round(ny)), Color(0.7, 0.8, 1.0, 0.5), 1.0)
			if rng.randf() < 0.25:
				draw_line(Vector2(round(nx), round(ny)), Vector2(round(nx + rng.randf_range(-20, 20)), round(ny + 18.0)), Color(0.85, 0.9, 1.0, 0.6), 1.0)
			x = nx
			y = ny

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
	## Parte parada do prédio: rua, fachada, paredes, piso, objetos de parede. Redesenha poucas
	## vezes por segundo (o que mexe a cada quadro fica no BackFx, StreetDraw, ScreenFx...).
	var office: Office
	var stickies: int = 0

	func _draw() -> void:
		var o: Office = office
		var W: float = o.W
		var day: float = o.daylight()
		var outside: Color = o.outside
		var top_y: float = o.fy(o.n_floors - 1) - o.FH + 12.0
		var wet: bool = o.weather == "chuva" or o.weather == "tempestade"
		var walk: Color = Color("b9b4aa") if not wet else Color("8f8b84")
		var road: Color = Color("4a4f5c") if not wet else Color("3a3e49")
		# chão de fora: calçada, meio-fio, rua, terra
		draw_rect(Rect2(-900, -4, W + 1800, 9), walk * outside)
		for x in range(-900, int(W) + 900, 16):
			draw_rect(Rect2(x, -4, 1, 9), walk.darkened(0.12) * outside)
		draw_rect(Rect2(-900, -4, W + 1800, 1), walk.lightened(0.15) * outside)
		draw_rect(Rect2(-900, 5, W + 1800, 3), Color("8d887f") * outside)
		draw_rect(Rect2(-900, 8, W + 1800, 34), road * outside)
		for x in range(-900, int(W) + 900, 28):
			draw_rect(Rect2(x, 24, 14, 2), Color("e8d27a") * outside)
		if wet:
			# asfalto molhado brilha
			for x in range(-900, int(W) + 900, 37):
				draw_rect(Rect2(x, 12 + (x / 37) % 3 * 9, 9, 1), Color(0.7, 0.75, 0.85, 0.25))
		draw_rect(Rect2(-900, 42, W + 1800, 4), Color("8d887f") * outside)
		draw_rect(Rect2(-900, 46, W + 1800, 400), Color("5a4636") * outside)
		# fachada por porte (tijolo, concreto, vidro)
		Scenery.facade(self, o, top_y, outside)
		for i in o.n_floors:
			_floor(i)
		_shaft(top_y)
		_roof(top_y, outside)
		_tree(-60.0, outside)
		_tree(W + 70.0, outside)
		for lp in o.street_lamps():
			_lamp_post(float(lp), outside, day)
		_tree(-260.0, outside)
		_tree(W + 250.0, outside)
		_bus_stop(-175.0, outside)

	func _floor(i: int) -> void:
		var o: Office = office
		var fl: Dictionary = o.floors[i]
		var kind: String = str(fl.get("kind", ""))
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
		Scenery.wall_decor(self, o, i, y, kind)
		# forro de placas
		draw_rect(Rect2(0, ceil_y, W, 3), wall.darkened(0.3))
		draw_rect(Rect2(0, ceil_y + 3, W, 2), wall.darkened(0.14))
		for x in range(12, int(W), 24):
			draw_rect(Rect2(x, ceil_y + 3, 1, 2), wall.darkened(0.25))
		Scenery.details(self, o, i, y, kind)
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
					pass  # desenhado por último, por cima de janela e quadro
				"lamp":
					var lc: Color = it.get("c", Color("fff7d6"))
					var on: bool = o.power and float(o.lights[i]) > 0.5
					draw_rect(Rect2(float(it["x"]) - 10, ceil_y + 4, 20, 3), Color("d9dde3"))
					draw_rect(Rect2(float(it["x"]) - 10, ceil_y + 4, 20, 1), Color("eef1f4"))
					draw_rect(Rect2(float(it["x"]) - 9, ceil_y + 7, 18, 1), lc if on else Color("9aa0a8"))
				_:
					Scenery.wall_item(self, o, it, y)
		for it in fl["items"]:
			if str(it["t"]) == "logo":
				_logo(float(it["x"]), y)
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
		Scenery.floor_decor(self, o, i, y, kind)
		# laje (por fora: pega a cor da rua)
		var slab: Color = Color("8f939c") * o.outside
		draw_rect(Rect2(-o.WALL, y + 5, o.W + o.WALL * 2, 7), slab)
		draw_rect(Rect2(-o.WALL, y + 5, o.W + o.WALL * 2, 1), Color("b8bcc4") * o.outside)
		draw_rect(Rect2(-o.WALL, y + 11, o.W + o.WALL * 2, 1), Color("5c6069") * o.outside)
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
				draw_rect(Rect2(dx2, y - 64, o.WALL, 60), Color("9ec5dd") * o.outside)
				draw_rect(Rect2(dx2 + 1, y - 62, 1, 40), Color(1, 1, 1, 0.35))
				draw_rect(Rect2(dx2, y - 66, o.WALL, 2), Color("374151"))
				draw_rect(Rect2(dx2 + floor(o.WALL / 2.0) - 1, y - 40, 2, 6), Color("374151"))

	func _window(x: float, y: float, w: float) -> void:
		var o: Office = office
		var cs: Array = o.sky_colors()
		var r: Rect2 = Rect2(round(x - w / 2), y - 76, w, 36)
		var nt: float = WorldLight.night(o)
		draw_rect(r.grow(2), Color("3a3f48"))
		for k in 6:
			draw_rect(Rect2(r.position.x, r.position.y + floor(k * r.size.y / 6.0), r.size.x, ceil(r.size.y / 6.0) + 1), (cs[0] as Color).lerp(cs[1], k / 5.0))
		# prediozinhos pela janela (de noite, com janelas acesas)
		var bc: Color = (cs[1] as Color).lerp(Color("55648a"), 0.6).darkened(nt * 0.45)
		var bx: float = r.position.x
		var n: int = int(x) * 7
		while bx < r.end.x:
			n = (n * 1103515245 + 12345) & 0x7fffffff
			var bw: float = 5 + n % 9
			var bh: float = 6 + (n / 13) % 16
			var cw: float = min(bw, r.end.x - bx)
			draw_rect(Rect2(bx, r.end.y - bh, cw, bh), bc)
			if nt > 0.3:
				var m2: int = n
				var wy: float = r.end.y - bh + 2.0
				while wy < r.end.y - 2.0:
					var wx: float = bx + 1.0
					while wx < bx + cw - 1.0:
						m2 = (m2 * 1103515245 + 12345) & 0x7fffffff
						if m2 % 100 < int(nt * 55.0) and o.power:
							draw_rect(Rect2(wx, wy, 1, 1), Color("ffd98a"))
						wx += 2.0
					wy += 3.0
			bx += bw + 1
		if o.weather == "chuva" or o.weather == "tempestade":
			draw_rect(r, Color(0.55, 0.62, 0.72, 0.25))
		for k in 2:
			var sx: float = r.position.x + 5 + k * 4
			draw_line(Vector2(sx, r.end.y - 3), Vector2(sx + 12, r.position.y + 2), Color(1, 1, 1, 0.22 - k * 0.08))
		# reflexo da luminária da sala no vidro, de noite
		if nt > 0.4 and o.power:
			draw_rect(Rect2(r.end.x - 9, r.position.y + 4, 3, 2), Color(1, 0.95, 0.77, 0.3 * nt))
			draw_rect(Rect2(r.position.x + 3, r.position.y + 16, 2, 6), Color(1, 0.95, 0.77, 0.12 * nt))
		# fim de tarde: sol baixo bate no vidro
		var gold: float = clamp((o.minute - 990.0) / 50.0, 0.0, 1.0) * clamp((1085.0 - o.minute) / 30.0, 0.0, 1.0) * WorldLight.sun_amount(o)
		if gold > 0.0:
			draw_rect(Rect2(r.position.x, r.position.y, r.size.x, 4), Color(1, 0.62, 0.3, 0.35 * gold))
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

	## Quadro branco: a cada entrega certa do dia aparece uma barra (altura = nota) e um risquinho.
	func _board(x: float, y: float) -> void:
		var o: Office = office
		var r: Rect2 = Rect2(round(x - 24), y - 78, 48, 28)
		draw_rect(r.grow(1), Color("9ca3af"))
		draw_rect(r, Color("f8fafc"))
		draw_string(Px.font(), Vector2(r.position.x + 3, r.position.y + 7), "HOJE", HORIZONTAL_ALIGNMENT_LEFT, -1, Px.FS, Color("2563eb"))
		var sc: Array = o.delivered_scores
		var n: int = sc.size()
		# eixo
		draw_rect(Rect2(r.position.x + 3, r.end.y - 3, 42, 1), Color("94a3b8"))
		draw_rect(Rect2(r.position.x + 3, r.position.y + 9, 1, 16), Color("94a3b8"))
		var cols: Array = [Color("16a34a"), Color("2563eb"), Color("f59e0b"), Color("dc2626")]
		var shown: int = min(n, 10)
		for k in shown:
			var v: float = float(sc[n - shown + k])
			var h: float = round(3.0 + v * 13.0)
			draw_rect(Rect2(r.position.x + 6 + k * 4, r.end.y - 3 - h, 3, h), cols[k % 4])
		if n == 0:
			draw_rect(Rect2(r.position.x + 6, r.end.y - 5, 10, 1), Color("cbd5e1"))
		# risquinhos (de 5 em 5)
		for k in min(n, 15):
			var g: int = k / 5
			var p: int = k % 5
			var tx: float = r.position.x + 24 + g * 8
			if p < 4:
				draw_rect(Rect2(tx + p * 1.5, r.position.y + 2, 1, 5), Color("111827"))
			else:
				draw_line(Vector2(tx - 1, r.position.y + 6), Vector2(tx + 6, r.position.y + 2), Color("dc2626"))
		draw_rect(Rect2(r.position.x + 8, r.end.y + 1, 32, 2), Color("6b7280"))
		draw_rect(Rect2(r.position.x + 30, r.end.y, 4, 1), Color("dc2626"))

	func _clock(x: float, y: float) -> void:
		var c: Vector2 = Vector2(round(x), y - 66)
		_disc2(c, 7, Color("1f2937"))
		_disc2(c, 6, Color("f8fafc"))
		for k in 12:
			var a: float = k / 12.0 * TAU
			var p: Vector2 = c + Vector2(sin(a), -cos(a)) * 5.0
			draw_rect(Rect2(round(p.x), round(p.y), 1, 1), Color("94a3b8") if k % 3 else Color("111827"))

	func _logo(x: float, y: float) -> void:
		var col: Color = G.COMPANIES[office.company]["color"]
		var txt: String = str(G.COMPANIES[office.company]["name"]).to_upper()
		var w: float = Px.text_w(txt, Px.FS, true) + 10
		x = clamp(x, w / 2.0 + 4.0, max(w / 2.0 + 4.0, office.W - office.LIFT_W - 70.0 - w / 2.0))
		var r: Rect2 = Rect2(round(x - w / 2), y - 76, w, 13)
		draw_rect(r.grow(1), col.darkened(0.5))
		draw_rect(r, col.darkened(0.2))
		draw_rect(Rect2(r.position.x, r.position.y, r.size.x, 1), col.lightened(0.3))
		draw_string(Px.bold(), Vector2(r.position.x + 5, r.position.y + 10), txt, HORIZONTAL_ALIGNMENT_LEFT, -1, Px.FS, Color.WHITE)

	func _shaft(top_y: float) -> void:
		var o: Office = office
		var x0: float = o.W - o.LIFT_W
		draw_rect(Rect2(x0, top_y, o.LIFT_W, -top_y + 5), Color("262b35"))
		# trilhos com suportes
		for rx in [x0 + 3, x0 + o.LIFT_W - 5]:
			draw_rect(Rect2(rx, top_y, 2, -top_y + 5), Color("3c4352"))
			for yy in range(int(top_y), 0, 14):
				draw_rect(Rect2(rx - 1, yy, 4, 1), Color("4b5466"))
		# poço com tijolinho escuro
		for yy in range(int(top_y), 0, 6):
			draw_rect(Rect2(x0 + 6, yy, o.LIFT_W - 12, 1), Color("2c323e"))
		for i in o.n_floors:
			var y: float = o.fy(i)
			draw_rect(Rect2(x0 - 3, y - 66, 3, 62), Color("9ca3af"))
			draw_rect(Rect2(x0 - 3, y - 69, o.LIFT_W + 3, 3), Color("9ca3af"))
			draw_rect(Rect2(x0 - 3, y - 69, o.LIFT_W + 3, 1), Color("d1d5db"))
			draw_rect(Rect2(x0 + 8, y - 80, 22, 10), Color("111827"))
			draw_rect(Rect2(x0 + 8, y - 80, 22, 1), Color("374151"))
			draw_rect(Rect2(x0 - 9, y - 42, 4, 8), Color("374151"))

	func _roof(top_y: float, outside: Color) -> void:
		var o: Office = office
		var W: float = o.W
		Scenery.roof_extra(self, o, top_y, outside)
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
		# letreiro (aceso de noite pelo BackFx, com uma letra falhando)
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
		var night_on: bool = WorldLight.night(o) > 0.15 and o.power
		draw_string(Px.bold(), Vector2(sx + 1, sy + 3), txt, HORIZONTAL_ALIGNMENT_LEFT, -1, size, col.darkened(0.55))
		draw_string(Px.bold(), Vector2(sx, sy + 2), txt, HORIZONTAL_ALIGNMENT_LEFT, -1, size, col.darkened(0.35) if night_on else col.lightened(0.15) * outside)
		# antena
		if o.n_floors > 3:
			var ax: float = W - 26
			draw_rect(Rect2(ax, top_y - 75, 2, 62), Color("6b7280") * outside)
			for k in 4:
				draw_rect(Rect2(ax - 4 + k, top_y - 52 + k * 10, 10 - k * 2, 1), Color("6b7280") * outside)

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

	func _bus_stop(x: float, outside: Color) -> void:
		# abrigo do ponto de ônibus com banco e placa
		var c: Color = Color("374151") * outside
		draw_rect(Rect2(x - 22, -62, 44, 3), Scenery.brand(office) * outside)
		draw_rect(Rect2(x - 22, -59, 44, 1), c)
		draw_rect(Rect2(x - 21, -59, 2, 55), c)
		draw_rect(Rect2(x + 19, -59, 2, 55), c)
		draw_rect(Rect2(x - 19, -56, 38, 34), Color(0.75, 0.85, 0.95, 0.22))
		draw_rect(Rect2(x - 15, -18, 30, 3), Color("8a5a35") * outside)
		draw_rect(Rect2(x - 13, -15, 2, 11), c)
		draw_rect(Rect2(x + 11, -15, 2, 11), c)
		# placa
		draw_rect(Rect2(x + 26, -70, 2, 66), c)
		draw_rect(Rect2(x + 22, -78, 10, 9), Color("1d4ed8") * outside)
		draw_rect(Rect2(x + 24, -76, 6, 1), Color("ffffff") * outside)
		draw_rect(Rect2(x + 24, -73, 4, 1), Color("ffffff") * outside)

	func _lamp_post(x: float, outside: Color, _day: float) -> void:
		var o: Office = office
		var on: bool = WorldLight.night(o) > 0.15 and o.power
		draw_rect(Rect2(x - 1, -72, 2, 68), Color("374151") * outside)
		draw_rect(Rect2(x - 1, -72, 11, 2), Color("374151") * outside)
		draw_rect(Rect2(x + 6, -70, 7, 3), Color("fde68a") if on else Color("9ca3af") * outside)
		draw_rect(Rect2(x - 3, -6, 6, 2), Color("374151") * outside)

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
		WorldLight.draw_glow(self, office)
		# letreiro de neon: halo de noite
		var o: Office = office
		var nt: float = WorldLight.night(o)
		if nt > 0.15 and o.power:
			var top_y: float = o.fy(o.n_floors - 1) - o.FH + 12.0
			var col: Color = G.COMPANIES[o.company]["color"]
			var tw: float = Px.text_w(str(G.COMPANIES[o.company]["name"]).to_upper(), 16, true)
			var sx: float = round(o.W / 2.0 - tw / 2.0)
			draw_rect(Rect2(sx - 10, top_y - 54, tw + 20, 26), Color(col, 0.10 * nt))
			draw_rect(Rect2(sx - 4, top_y - 50, tw + 8, 18), Color(col, 0.12 * nt))


class CabinDraw:
	extends Node2D
	var office: Office

	func _draw() -> void:
		var o: Office = office
		var x0: float = o.W - o.LIFT_W + 2
		var y: float = round(o.lift_y)
		var top: float = o.fy(o.n_floors - 1) - o.FH + 12
		var bottom: float = 0.0
		var tint: Color = _tint(y)
		# cabos e contrapeso (desce quando a cabine sobe)
		draw_rect(Rect2(x0 + o.LIFT_W / 2 - 4, top, 1, y - 74 - top), Color("111827"))
		draw_rect(Rect2(x0 + o.LIFT_W / 2 + 1, top, 1, y - 74 - top), Color("111827"))
		var cw_y: float = round(top + (bottom - y) + 20.0)
		cw_y = clamp(cw_y, top + 4.0, -30.0)
		draw_rect(Rect2(x0 + o.LIFT_W - 9, top, 1, cw_y - top), Color("111827"))
		draw_rect(Rect2(x0 + o.LIFT_W - 12, cw_y, 6, 26), Color("4b5563") * tint)
		for k in 4:
			draw_rect(Rect2(x0 + o.LIFT_W - 12, cw_y + 3 + k * 6, 6, 1), Color("374151") * tint)
		# cabine: parede do fundo com painéis, espelho, corrimão, luz no teto
		var wall: Color = Color("c7b28a") * tint
		draw_rect(Rect2(x0, y - 72, o.LIFT_W - 4, 76), wall)
		for k in 3:
			draw_rect(Rect2(x0 + 5 + k * 11, y - 64, 1, 58), Color("b39c72") * tint)
		draw_rect(Rect2(x0 + 8, y - 60, 18, 26), Color("9fb3c4") * tint)
		draw_rect(Rect2(x0 + 9, y - 58, 1, 10), Color(1, 1, 1, 0.45))
		draw_rect(Rect2(x0 + 8, y - 60, 18, 1), Color("d4a537") * tint)
		draw_rect(Rect2(x0 + 2, y - 30, o.LIFT_W - 8, 2), Color("d4a537") * tint)
		var lit: Color = Color("fff7d6") if o.power else Color("4b4a44")
		draw_rect(Rect2(x0 + 3, y - 70, o.LIFT_W - 10, 2), lit)
		draw_rect(Rect2(x0, y - 20, o.LIFT_W - 4, 1), Color("a08a60") * tint)
		draw_rect(Rect2(x0, y - 4, o.LIFT_W - 4, 8), Color("6b7280") * tint)
		# painel de botões
		draw_rect(Rect2(x0 + o.LIFT_W - 10, y - 46, 3, 10), Color("374151") * tint)
		for k in 3:
			draw_rect(Rect2(x0 + o.LIFT_W - 9, y - 45 + k * 3, 1, 1), Color("fbbf24") if o.power else Color("6b7280"))

	func _tint(y: float) -> Color:
		var o: Office = office
		if o.shade == null or o.shade.tints.is_empty():
			return Color(1, 1, 1)
		var i: int = clampi(int(round(-y / o.FH)), 0, o.n_floors - 1)
		return o.shade.tints[i]


class CabinFront:
	extends Node2D
	var office: Office

	func _process(_d: float) -> void:
		queue_redraw()

	func _draw() -> void:
		var o: Office = office
		var x0: float = o.W - o.LIFT_W + 2
		var y: float = round(o.lift_y)
		var tint: Color = Color(1, 1, 1)
		if o.shade and not o.shade.tints.is_empty():
			tint = o.shade.tints[clampi(int(round(-y / o.FH)), 0, o.n_floors - 1)]
		var c: Color = Color("4b5563") * tint
		draw_rect(Rect2(x0 - 1, y - 74, o.LIFT_W - 2, 3), c)
		draw_rect(Rect2(x0 - 1, y + 3, o.LIFT_W - 2, 3), c)
		draw_rect(Rect2(x0 - 1, y - 74, 2, 80), c)
		draw_rect(Rect2(x0 + o.LIFT_W - 5, y - 74, 2, 80), c)
		var closed: float = 1.0 - o.lift_door
		if closed > 0.02:
			var half: float = round((o.LIFT_W - 6) / 2.0 * closed)
			var door: Color = Color("a3abb7") * tint
			draw_rect(Rect2(x0 + 1, y - 71, half, 74), door)
			draw_rect(Rect2(x0 + o.LIFT_W - 5 - half, y - 71, half, 74), door)
			draw_rect(Rect2(x0 + half, y - 71, 1, 74), Color("6b7280") * tint)
			draw_rect(Rect2(x0 + o.LIFT_W - 5 - half, y - 71, 1, 74), Color("d1d5db") * tint)
			draw_rect(Rect2(x0 + 3, y - 50, max(0.0, half - 4), 1), Color(1, 1, 1, 0.25))
		# mostradores de cada andar: número onde a cabine está e seta da direção
		var at: int = clampi(int(round(-o.lift_y / o.FH)), 0, o.n_floors - 1)
		var dir: int = 0
		if o.lift_target >= 0:
			var ty: float = o.fy(o.lift_target)
			if abs(ty - o.lift_y) > 0.5:
				dir = 1 if ty < o.lift_y else -1
		var amber: Color = Color("fbbf24") if o.power else Color("3b3b3b")
		var view: Rect2 = WorldLight.view_rect(o)
		for i in o.n_floors:
			if not WorldLight.floor_visible(o, i, view):
				continue
			var fy2: float = o.fy(i)
			var bx: float = o.W - o.LIFT_W + 8.0
			var txt: String = str(at) if at > 0 else "T"
			draw_string(Px.font(), Vector2(bx + 2, fy2 - 72), txt, HORIZONTAL_ALIGNMENT_LEFT, -1, Px.FS, amber)
			var ax: float = bx + 16.0
			var ay: float = fy2 - 76.0
			if dir == 1:
				draw_rect(Rect2(ax, ay, 1, 1), amber)
				draw_rect(Rect2(ax - 1, ay + 1, 3, 1), amber)
				draw_rect(Rect2(ax - 2, ay + 2, 5, 1), amber)
			elif dir == -1:
				draw_rect(Rect2(ax - 2, ay, 5, 1), amber)
				draw_rect(Rect2(ax - 1, ay + 1, 3, 1), amber)
				draw_rect(Rect2(ax, ay + 2, 1, 1), amber)
			# botão de chamada aceso
			var called: bool = false
			for r in o.lift_reqs:
				if str(r["state"]) == "wait" and int(r["from"]) == i:
					called = true
			draw_rect(Rect2(o.W - o.LIFT_W - 8, fy2 - 41, 2, 2), Color("f87171") if called or o.lift_target == i else Color("6b7280"))
			draw_rect(Rect2(o.W - o.LIFT_W - 8, fy2 - 37, 2, 2), Color("6b7280"))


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
