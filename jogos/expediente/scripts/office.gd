class_name Office
extends Node3D
## Monta o escritório 3D da empresa, luz do dia, câmera e as pessoas.

signal monitor_clicked
signal person_clicked(key: String)

const P = preload("res://scripts/props.gd")

var company: String = "padaria"
var cam: Camera3D
var sun: DirectionalLight3D
var env: Environment
var world_env: WorldEnvironment
var sky_mat: ProceduralSkyMaterial
var city_mats: Array = []
var clock_node: Node3D
var screen_vp: SubViewport
var screen_ui: Control
var phone_glow: MeshInstance3D
var amb_mul: float = 1.0
var sticky_root: Node3D
var people: Dictionary = {}  # key -> Person
var seats: Dictionary = {}  # key -> {pos, rot, exit:Array}
var door_path: Array = []  # caminho da porta até a mesa
var spot: Vector3 = Vector3(-0.95, 0, -1.0)
var door_hinge: Node3D
var door_open: float = 0.0
var door_hold: float = 0.0
var walkers: Array = []
var cam_base: Transform3D
var cam_pc: Transform3D
var cam_mode: String = "desk"  # desk | pc | menu
var cam_blend: float = 0.0
var look: Vector2 = Vector2.ZERO
var menu_orbit: float = 0.0
var visitor: Person = null
var rng: RandomNumberGenerator = RandomNumberGenerator.new()
var minute: float = 540.0
var room: Dictionary = {}


func build(c: String) -> void:
	company = c
	rng.seed = hash(c)
	_environment()
	match c:
		"padaria":
			_padaria()
		"loja":
			_loja()
		_:
			_atlas()
	_player_desk()
	_camera()
	set_time(540.0)


# ---------------------------------------------------------------- ambiente e luz

func _environment() -> void:
	world_env = WorldEnvironment.new()
	env = Environment.new()
	var sky: Sky = Sky.new()
	sky_mat = ProceduralSkyMaterial.new()
	sky_mat.sky_top_color = Color("4f86c6")
	sky_mat.sky_horizon_color = Color("c9dcef")
	sky_mat.ground_horizon_color = Color("c9dcef")
	sky_mat.ground_bottom_color = Color("6b7280")
	sky_mat.sun_angle_max = 12.0
	sky.sky_material = sky_mat
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_energy = 0.55
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.tonemap_mode = Environment.TONE_MAPPER_AGX
	env.tonemap_exposure = 1.0
	env.glow_enabled = true
	env.glow_intensity = 0.35
	env.glow_bloom = 0.04
	env.glow_hdr_threshold = 1.1
	env.ssao_radius = 0.9
	env.ssao_intensity = 1.6
	env.ssil_intensity = 0.6
	env.sdfgi_use_occlusion = true
	env.sdfgi_energy = 0.9
	env.sdfgi_cascades = 3
	env.sdfgi_min_cell_size = 0.1
	env.volumetric_fog_density = 0.006
	env.volumetric_fog_albedo = Color("fff2de")
	env.volumetric_fog_length = 24.0
	env.adjustment_enabled = true
	env.adjustment_saturation = 1.08
	env.adjustment_contrast = 1.04
	world_env.environment = env
	add_child(world_env)
	sun = DirectionalLight3D.new()
	sun.shadow_enabled = true
	sun.light_energy = 2.2
	sun.light_color = Color("fff1dc")
	sun.directional_shadow_max_distance = 40.0
	sun.light_volumetric_fog_energy = 2.5
	sun.shadow_blur = 1.5
	add_child(sun)
	apply_quality()


## 0 = Leve, 1 = Médio (padrão), 2 = Alto. SDFGI/SSIL/neblina só no Alto: em algumas placas
## esses efeitos deixam a tela preta.
func apply_quality() -> void:
	var q: int = G.quality()
	env.ssao_enabled = q >= 1
	env.ssil_enabled = q >= 2
	env.sdfgi_enabled = q >= 2
	env.volumetric_fog_enabled = q >= 2
	amb_mul = 1.0 if q >= 2 else 1.7
	if RenderingServer.get_current_rendering_method() == "gl_compatibility":
		amb_mul = 0.9
	sun.shadow_enabled = true
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL if q == 0 else DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
	get_viewport().msaa_3d = Viewport.MSAA_DISABLED if q == 0 else Viewport.MSAA_2X
	set_time(minute)


func set_time(m: float) -> void:
	minute = m
	var k: float = clamp((m - 540.0) / 540.0, 0.0, 1.0)  # 0 = 9h, 1 = 18h
	var elev: float = lerp(48.0, 6.0, k * k)
	var az: float = room.get("sun_az", -50.0) + k * 35.0
	sun.rotation_degrees = Vector3(-elev, az, 0)
	var warm: float = smoothstep(0.55, 1.0, k)
	sun.light_color = Color("fff1dc").lerp(Color("ff8c42"), warm)
	sun.light_energy = lerp(2.4, 1.6, warm)
	sky_mat.sky_top_color = Color("4f86c6").lerp(Color("5b5f9e"), warm)
	sky_mat.sky_horizon_color = Color("c9dcef").lerp(Color("ffb27a"), warm)
	sky_mat.ground_horizon_color = sky_mat.sky_horizon_color
	env.ambient_light_energy = lerp(0.55, 0.38, warm) * amb_mul
	env.volumetric_fog_albedo = Color("fff2de").lerp(Color("ffc08a"), warm)
	for cm in city_mats:
		(cm as ShaderMaterial).set_shader_parameter("lit", lerp(0.08, 0.55, warm))
	if clock_node:
		var hh: Node3D = clock_node.get_node("H")
		var mh: Node3D = clock_node.get_node("M")
		hh.rotation.z = -TAU * fmod(m / 60.0, 12.0) / 12.0
		mh.rotation.z = -TAU * fmod(m, 60.0) / 60.0


func _ceiling_light(pos: Vector3, energy: float = 1.2, rng_size: float = 6.0, shadow: bool = false) -> void:
	P.ceiling_panel(self, pos, Vector2(1.2, 0.6))
	var l: OmniLight3D = OmniLight3D.new()
	l.position = pos - Vector3(0, 0.25, 0)
	l.light_color = Color("fff3e2")
	l.light_energy = energy
	l.omni_range = rng_size
	l.omni_attenuation = 1.2
	l.shadow_enabled = shadow
	l.light_volumetric_fog_energy = 0.0
	add_child(l)


func _room(w0: float, w1: float, d0: float, d1: float, h: float, floor_mat: Material, wall: Material, ceil_c: Color, skip: Array = []) -> void:
	room["x0"] = w0
	room["x1"] = w1
	room["z0"] = d0
	room["z1"] = d1
	room["h"] = h
	var w: float = w1 - w0
	var d: float = d1 - d0
	var cx: float = (w0 + w1) / 2.0
	var cz: float = (d0 + d1) / 2.0
	P.box(self, Vector3(w, 0.1, d), Vector3(cx, -0.05, cz), floor_mat)
	P.box(self, Vector3(w, 0.1, d), Vector3(cx, h + 0.05, cz), P.rough_surface(ceil_c, 0.04, 0.4, 1.0), 0.0, false)
	if not skip.has("back"):
		P.box(self, Vector3(w, h, 0.12), Vector3(cx, h / 2, d0 - 0.06), wall)
	if not skip.has("front"):
		P.box(self, Vector3(w, h, 0.12), Vector3(cx, h / 2, d1 + 0.06), wall)
	if not skip.has("left"):
		P.box(self, Vector3(0.12, h, d), Vector3(w0 - 0.06, h / 2, cz), wall)
	if not skip.has("right"):
		P.box(self, Vector3(0.12, h, d), Vector3(w1 + 0.06, h / 2, cz), wall)
	# rodapé
	var base: Material = P.mat(Color("3b3a38"), 0.6)
	for side in ["back", "left", "right"]:
		if skip.has(side):
			continue
		match side:
			"back":
				P.box(self, Vector3(w, 0.08, 0.02), Vector3(cx, 0.04, d0 + 0.01), base, 0.0, false)
			"left":
				P.box(self, Vector3(0.02, 0.08, d), Vector3(w0 + 0.01, 0.04, cz), base, 0.0, false)
			"right":
				P.box(self, Vector3(0.02, 0.08, d), Vector3(w1 - 0.01, 0.04, cz), base, 0.0, false)


## parede com um buraco retangular (para janela/porta). axis "x": parede paralela a X em z=at
func _wall_with_hole(axis: String, at: float, a0: float, a1: float, h: float, hole_a0: float, hole_a1: float, hole_y0: float, hole_y1: float, m: Material) -> void:
	var t: float = 0.12
	if axis == "x":
		P.box(self, Vector3(hole_a0 - a0, h, t), Vector3((a0 + hole_a0) / 2, h / 2, at), m)
		P.box(self, Vector3(a1 - hole_a1, h, t), Vector3((hole_a1 + a1) / 2, h / 2, at), m)
		if hole_y0 > 0.0:
			P.box(self, Vector3(hole_a1 - hole_a0, hole_y0, t), Vector3((hole_a0 + hole_a1) / 2, hole_y0 / 2, at), m)
		P.box(self, Vector3(hole_a1 - hole_a0, h - hole_y1, t), Vector3((hole_a0 + hole_a1) / 2, (hole_y1 + h) / 2, at), m)
	else:
		P.box(self, Vector3(t, h, hole_a0 - a0), Vector3(at, h / 2, (a0 + hole_a0) / 2), m)
		P.box(self, Vector3(t, h, a1 - hole_a1), Vector3(at, h / 2, (hole_a1 + a1) / 2), m)
		if hole_y0 > 0.0:
			P.box(self, Vector3(t, hole_y0, hole_a1 - hole_a0), Vector3(at, hole_y0 / 2, (hole_a0 + hole_a1) / 2), m)
		P.box(self, Vector3(t, h - hole_y1, hole_a1 - hole_a0), Vector3(at, (hole_y1 + h) / 2, (hole_a0 + hole_a1) / 2), m)


func _city(center: Vector3, spread: Vector2, count: int, near: float, far: float, axis: String, low: bool = false) -> void:
	# prédios do lado de fora da janela
	var colors: Array = [Color("9aa3ad"), Color("b9b2a6"), Color("7d8794"), Color("c7c0b5"), Color("8a8f98"), Color("a99f92")]
	for i in count:
		var cm: ShaderMaterial = P.shader_mat("res://shaders/city.gdshader", {"wall": colors[i % colors.size()], "lit": 0.1, "glassiness": rng.randf()})
		city_mats.append(cm)
		var bw: float = rng.randf_range(4.0, 12.0)
		var bh: float = rng.randf_range(6.0, 18.0) if low else rng.randf_range(14.0, 70.0)
		var dist: float = rng.randf_range(near, far)
		var lat: float = rng.randf_range(-spread.x, spread.x)
		var pos: Vector3
		if axis == "-z":
			pos = center + Vector3(lat, bh / 2 - 12.0, -dist)
		else:
			pos = center + Vector3(dist, bh / 2 - 12.0, lat)
		var b: MeshInstance3D = P.box(self, Vector3(bw, bh, rng.randf_range(4.0, 10.0)), pos, cm)
		b.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	# chão lá embaixo
	var g: MeshInstance3D = P.box(self, Vector3(400, 0.2, 400), center + Vector3(0, -12.2, 0), P.rough_surface(Color("6b6e70"), 0.1, 0.02, 0.05))
	g.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF


func _street(center: Vector3) -> void:
	# rua térrea vista da padaria
	P.box(self, Vector3(60, 0.1, 60), center + Vector3(0, -0.1, 0), P.rough_surface(Color("5c5f63"), 0.12, 0.08, 0.3))
	P.box(self, Vector3(3.5, 0.16, 60), center + Vector3(1.6, -0.05, 0), P.rough_surface(Color("a9a49b"), 0.1, 0.3, 1.0))
	var colors: Array = [Color("e8c9a0"), Color("b9d1c8"), Color("d9a9a0"), Color("c8c2e0"), Color("f0e2b6")]
	for i in 9:
		var cm: ShaderMaterial = P.shader_mat("res://shaders/city.gdshader", {"wall": colors[i % colors.size()], "lit": 0.1, "glassiness": 0.3})
		city_mats.append(cm)
		var h: float = rng.randf_range(4.0, 9.0)
		P.box(self, Vector3(6.0, h, rng.randf_range(4.0, 6.0)), center + Vector3(14.0 + rng.randf() * 3.0, h / 2, -20.0 + i * 5.5), cm)
	for i in 4:
		var tr: Node3D = P.node(self, center + Vector3(3.5, 0, -8.0 + i * 6.0))
		P.cyl(tr, 0.12, 0.16, 3.0, Vector3(0, 1.5, 0), P.mat(Color("5b4636"), 0.9), 10)
		for j in 5:
			P.sphere(tr, 1.2 + rng.randf() * 0.5, Vector3(rng.randf_range(-0.8, 0.8), 3.4 + rng.randf() * 1.0, rng.randf_range(-0.8, 0.8)), P.mat(Color("3f7a3a").lerp(Color("6a9a3c"), rng.randf()), 0.8))


# ---------------------------------------------------------------- empresas

func _padaria() -> void:
	room["sun_az"] = -60.0
	var wall: Material = P.rough_surface(Color("efe6d6"), 0.05, 0.3, 1.0)
	var floor_m: ShaderMaterial = P.shader_mat("res://shaders/floor.gdshader", {"kind": 1, "base_color": Color("d8c3a0"), "alt_color": Color("b89c74"), "tile": 0.4})
	_room(-2.4, 2.4, -2.6, 1.8, 2.7, floor_m, wall, Color("f2eee6"), ["back", "right"])
	# parede do fundo com passagem para a loja
	_wall_with_hole("x", -2.66, -2.46, 2.46, 2.7, -2.0, -1.0, 0.0, 2.15, wall)
	# azulejo meia-parede
	var tiles: ShaderMaterial = P.shader_mat("res://shaders/floor.gdshader", {"kind": 1, "base_color": Color("f4f6f3"), "alt_color": Color("dfe7e3"), "tile": 0.15})
	P.box(self, Vector3(0.02, 1.1, 4.4), Vector3(-2.39, 0.55, -0.4), tiles)
	# parede da direita com janela para a rua
	_wall_with_hole("z", 2.46, -2.66, 1.86, 2.7, -1.6, 0.2, 0.95, 2.15, wall)
	P.window_frame(self, Vector3(2.44, 1.55, -0.7), PI / 2, 1.8, 1.2, Color("f2f2f2"), 2)
	P.box(self, Vector3(0.3, 0.04, 1.9), Vector3(2.32, 0.95, -0.7), P.mat(Color("e8e2d6"), 0.5))
	_street(Vector3(9.0, 0, 0))
	# loja da frente (vista pela passagem)
	var front: Node3D = P.node(self, Vector3(0, 0, -5.0))
	P.box(front, Vector3(8, 0.1, 4.6), Vector3(0, -0.05, 0), floor_m)
	P.box(front, Vector3(8, 2.7, 0.12), Vector3(0, 1.35, -2.3), P.rough_surface(Color("f3d9a8"), 0.05, 0.3, 1.0))
	P.box(front, Vector3(0.12, 2.7, 4.6), Vector3(-2.46, 1.35, 0), wall)
	P.box(front, Vector3(8, 0.1, 4.6), Vector3(0, 2.75, 0), P.mat(Color("f2eee6")), 0.0, false)
	# balcão e vitrine
	P.box(front, Vector3(3.2, 1.0, 0.7), Vector3(-0.3, 0.5, -0.4), P.wood(Color("8a5a3a")))
	P.box(front, Vector3(3.2, 0.35, 0.65), Vector3(-0.3, 1.18, -0.4), P.glass())
	for i in 10:
		P.sphere(front, 0.07, Vector3(-1.6 + i * 0.28, 1.08, -0.4 + (i % 2) * 0.12), P.mat(Color("c98a3e").lerp(Color("e0b070"), rng.randf()), 0.6), Vector3(1.6, 0.8, 1))
	var sh: Node3D = P.shelf(front, Vector3(-0.6, 0, -2.05), 0.0, 3.0, 2.0, 4, P.wood(Color("9a6a40")))
	for lvl in 4:
		for j in 9:
			P.sphere(sh, 0.11, Vector3(-1.3 + j * 0.32, 0.17 + lvl * 0.48, 0.0), P.mat(Color("b9773a").lerp(Color("deaa62"), rng.randf()), 0.65), Vector3(1.5, 0.75, 1.0))
	var warm: OmniLight3D = OmniLight3D.new()
	warm.position = Vector3(-0.8, 2.4, -5.0)
	warm.light_color = Color("ffd9a0")
	warm.light_energy = 2.5
	warm.omni_range = 6.0
	add_child(warm)
	P.ceiling_panel(front, Vector3(-0.8, 2.69, 0), Vector2(1.6, 0.3))
	# estante de sacos de farinha à esquerda
	var st: Node3D = P.shelf(self, Vector3(-2.2, 0, -1.6), PI / 2, 1.6, 1.9, 3, P.mat(Color("8f969e"), 0.4, 0.7))
	for lvl in 3:
		for j in 3:
			var s: MeshInstance3D = P.sphere(st, 0.2, Vector3(-0.5 + j * 0.5, 0.25 + lvl * 0.62, 0.0), P.rough_surface(Color("eee6d3"), 0.08, 1.2, 6.0), Vector3(1.0, 0.75, 0.75))
			s.rotation.z = rng.randf_range(-0.1, 0.1)
	for j in 3:
		P.cardboard(self, Vector3(-1.9, 0, 0.3 + j * 0.0) + Vector3(0, j * 0.32, 0), Vector3(0.5, 0.32, 0.4), rng.randf_range(-0.2, 0.2))
	# fundo: quadro de avisos, calendário, relógio
	var board: Node3D = P.node(self, Vector3(0.9, 1.6, -2.59))
	P.box(board, Vector3(1.0, 0.7, 0.03), Vector3.ZERO, P.rough_surface(Color("b58a5a"), 0.15, 1.5, 8.0))
	for i in 6:
		var paper: MeshInstance3D = P.box(board, Vector3(0.18, 0.22, 0.004), Vector3(-0.36 + (i % 3) * 0.33 + rng.randf_range(-0.03, 0.03), 0.15 - (i / 3) * 0.3, 0.018), P.mat(Color("fbfaf6").lerp(Color("fff3a8"), float(i % 2) * 0.6), 0.9))
		paper.rotation.z = rng.randf_range(-0.12, 0.12)
	P.label(board, "ENCOMENDAS", Vector3(0, 0.29, 0.02), 34, Color("3a2a1a"), G.font_bold)
	clock_node = P.wall_clock(self, Vector3(-0.3, 2.15, -2.58), 0.0)
	P.water_cooler(self, Vector3(1.9, 0, 1.2), -PI / 2)
	P.plant(self, Vector3(2.05, 0, -2.2), 1.0, Color("c46b2e"), 2)
	_ceiling_light(Vector3(0, 2.68, -0.6), 1.6, 7.0, true)
	door_path = [Vector3(-1.5, 0, -4.0), Vector3(-1.5, 0, -2.0), Vector3(-1.05, 0, -1.35), spot]
	seats["carla"] = {"stand": Vector3(-0.3, 0, -5.9), "rot": 0.0, "exit": [Vector3(-1.5, 0, -4.0)]}
	seats["jorge"] = {"stand": Vector3(1.8, 0, -6.6), "rot": -0.5, "exit": [Vector3(-1.5, 0, -4.0)]}
	seats["lucia"] = {"stand": Vector3(-1.9, 0, -5.4), "rot": 0.6, "exit": [Vector3(-1.5, 0, -4.0)]}
	for k in ["carla", "jorge", "lucia"]:
		var p: Person = _spawn(k, seats[k]["stand"], seats[k]["rot"])
		p.look_target = Vector3(0, 1.2, 0.7)


func _loja() -> void:
	room["sun_az"] = -120.0
	var wall: Material = P.rough_surface(Color("e7e9ec"), 0.04, 0.3, 1.0)
	var floor_m: ShaderMaterial = P.shader_mat("res://shaders/floor.gdshader", {"kind": 2, "base_color": Color("5d6675"), "alt_color": Color("49505c"), "tile": 0.6})
	_room(-4.6, 4.6, -5.0, 2.6, 3.0, floor_m, wall, Color("f4f4f2"), ["right", "left"])
	# janelas grandes à direita
	_wall_with_hole("z", 4.66, -5.06, 2.66, 3.0, -4.6, 2.2, 0.6, 2.6, wall)
	P.window_frame(self, Vector3(4.64, 1.6, -1.2), PI / 2, 6.8, 2.0, Color("2a2e35"), 4)
	_city(Vector3(0, 0, -1), Vector2(40, 0), 22, 18.0, 70.0, "+x")
	# parede esquerda com porta
	_wall_with_hole("z", -4.66, -5.06, 2.66, 3.0, -3.6, -2.5, 0.0, 2.2, wall)
	door_hinge = P.door(self, Vector3(-4.64, 0, -3.05), PI / 2, Color("8a6a4a")).get_node("Hinge")
	P.box(self, Vector3(6.0, 0.1, 3.0), Vector3(-7.7, -0.05, -3.0), floor_m)
	P.box(self, Vector3(6.0, 3.0, 0.1), Vector3(-7.7, 1.5, -4.5), wall)
	P.box(self, Vector3(6.0, 3.0, 0.1), Vector3(-7.7, 1.5, -1.5), wall)
	# parede de destaque com logo
	P.box(self, Vector3(4.0, 3.0, 0.02), Vector3(-1.0, 1.5, -4.98), P.rough_surface(Color("1e4fa8"), 0.05, 0.3, 1.0))
	P.label(self, "PONTO AZUL", Vector3(-1.0, 2.1, -4.95), 220, Color("ffffff"), G.font_title)
	P.label(self, "loja online desde 2019", Vector3(-1.0, 1.78, -4.95), 70, Color("bcd2ff"), G.font_ui)
	# quadro branco
	var wb: Node3D = P.node(self, Vector3(2.6, 1.55, -4.97))
	P.box(wb, Vector3(1.8, 1.0, 0.03), Vector3.ZERO, P.mat(Color("f8f9fa"), 0.25))
	P.box(wb, Vector3(1.86, 1.06, 0.02), Vector3(0, 0, -0.01), P.mat(Color("9aa0a6"), 0.3, 0.8))
	P.label(wb, "META DEZEMBRO", Vector3(-0.35, 0.36, 0.02), 60, Color("1d4ed8"), G.font_bold)
	P.label(wb, "R$ 480 mil\n- Natal: frete grátis\n- Black: 312 pedidos!\n- SQL do Léo :(", Vector3(-0.3, 0.0, 0.02), 44, Color("333a44"), G.font_ui)
	P.label(wb, "+18%", Vector3(0.55, 0.15, 0.02), 110, Color("16a34a"), G.font_bold)
	# mesas em duas fileiras
	var top: Material = P.mat(Color("f3f1ec"), 0.45)
	for x in [-2.2, 2.2]:
		_coworker_desk(Vector3(x, 0, -0.15), 0.0, top)
	for x in [-2.2, 0.0, 2.2]:
		_coworker_desk(Vector3(x, 0, -2.1), PI, top)
	clock_node = P.wall_clock(self, Vector3(1.0, 2.5, -4.95), 0.0)
	# canto do café
	P.water_cooler(self, Vector3(4.2, 0, 2.0), -PI / 2)
	P.box(self, Vector3(1.2, 0.9, 0.55), Vector3(3.6, 0.45, 2.25), P.wood(Color("6b4f3a")))
	P.box(self, Vector3(0.3, 0.38, 0.3), Vector3(3.4, 1.09, 2.25), P.mat(Color("1f2328"), 0.3, 0.6))
	# caixas e prateleiras
	var st: Node3D = P.shelf(self, Vector3(-4.35, 0, 0.8), PI / 2, 2.0, 2.0, 4, P.mat(Color("5b6470"), 0.4, 0.6))
	for lvl in 4:
		P.books(st, Vector3(0, 0.07 + lvl * 0.48, 0), 1.8, rng)
	for i in 5:
		P.cardboard(self, Vector3(-3.7 + (i % 3) * 0.55, (i / 3) * 0.4, 2.1), Vector3(0.5, 0.4, 0.45), rng.randf_range(-0.15, 0.15))
	for p in [Vector3(4.2, 0, -4.6), Vector3(-4.2, 0, -4.6), Vector3(-0.9, 0, 2.2)]:
		P.plant(self, p, 1.3, Color("e5e0d8"), int(p.x * 10))
	for x in [-2.5, 0.0, 2.5]:
		for z in [-3.6, -1.0, 1.4]:
			_ceiling_light(Vector3(x, 2.98, z), 0.9, 5.0, x == 0.0 and z == -1.0)
	door_path = [Vector3(-7.0, 0, -3.0), Vector3(-4.0, 0, -3.05), Vector3(-1.1, 0, -1.15), spot]
	var seat_list: Dictionary = {"leo": [Vector3(-2.2, 0, 0.4), PI, [Vector3(-1.2, 0, 0.6), Vector3(-1.15, 0, -1.1)]],
		"rafa": [Vector3(2.2, 0, 0.4), PI, [Vector3(1.2, 0, 0.6), Vector3(1.0, 0, -1.15)]],
		"caio": [Vector3(-2.2, 0, -2.65), 0.0, [Vector3(-1.2, 0, -2.9), Vector3(-1.15, 0, -1.15)]],
		"duda": [Vector3(2.2, 0, -2.65), 0.0, [Vector3(1.2, 0, -2.9), Vector3(1.0, 0, -1.15)]]}
	for k in seat_list:
		seats[k] = {"pos": seat_list[k][0], "rot": seat_list[k][1], "exit": seat_list[k][2]}
		_spawn_seated(k)
	seats["bia"] = {"stand": Vector3(-7.5, 0, -3.0), "rot": PI / 2, "exit": [Vector3(-7.0, 0, -3.0), Vector3(-4.0, 0, -3.05)]}
	var bia: Person = _spawn("bia", seats["bia"]["stand"], PI / 2)
	bia.visible = false
	walkers = []


func _atlas() -> void:
	room["sun_az"] = -150.0
	var wall: Material = P.rough_surface(Color("eceae6"), 0.03, 0.3, 1.0)
	var floor_m: ShaderMaterial = P.shader_mat("res://shaders/floor.gdshader", {"kind": 1, "base_color": Color("8d9096"), "alt_color": Color("6f7379"), "tile": 0.9})
	_room(-10.0, 6.0, -13.0, 3.0, 3.3, floor_m, wall, Color("f1f1ef"), ["back", "right"])
	# paredes de vidro (fundo e direita) com a cidade
	for side in [["x", -13.0], ["z", 6.0]]:
		var n: int = 8 if side[0] == "x" else 8
		for i in n:
			if side[0] == "x":
				P.window_frame(self, Vector3(-10.0 + 2.0 * i + 1.0, 1.65, -13.02), 0.0, 2.0, 3.3, Color("30343b"), 1)
			else:
				P.window_frame(self, Vector3(6.02, 1.65, -13.0 + 2.0 * i + 1.0), PI / 2, 2.0, 3.3, Color("30343b"), 1)
	_city(Vector3(0, 0, -14), Vector2(60, 0), 34, 20.0, 110.0, "-z")
	_city(Vector3(7, 0, -5), Vector2(50, 0), 22, 18.0, 90.0, "+x")
	# carpete sob as mesas
	var carpet: ShaderMaterial = P.shader_mat("res://shaders/floor.gdshader", {"kind": 2, "base_color": Color("3f4a5a"), "alt_color": Color("323b48"), "tile": 0.6})
	P.box(self, Vector3(13.0, 0.012, 9.0), Vector3(-1.5, 0.006, -4.5), carpet)
	# parede da marca
	P.box(self, Vector3(0.05, 3.3, 7.0), Vector3(-9.97, 1.65, -3.0), P.wood(Color("5a3f2c")))
	P.label(self, "ATLAS", Vector3(-9.93, 2.05, -3.0), 420, Color("ffffff"), G.font_title, Vector3(0, PI / 2, 0))
	P.label(self, "logística em 14 países", Vector3(-9.93, 1.45, -3.0), 90, Color("9ee6c9"), G.font_ui, Vector3(0, PI / 2, 0))
	# sala de reunião de vidro
	var mr: Node3D = P.node(self, Vector3(-6.5, 0, -10.5))
	for i in 4:
		P.window_frame(mr, Vector3(-1.5 + i * 1.0 + 0.5, 1.5, 2.0), 0.0, 1.0, 3.0, Color("30343b"), 1)
	P.window_frame(mr, Vector3(2.0, 1.5, 0.0), PI / 2, 4.0, 3.0, Color("30343b"), 3)
	P.box(mr, Vector3(2.4, 0.05, 1.1), Vector3(0, 0.74, 0), P.wood(Color("3b2a1e")))
	P.box(mr, Vector3(0.12, 0.72, 0.12), Vector3(0, 0.36, 0), P.mat(Color("222"), 0.3, 0.8))
	var tv: MeshInstance3D = P.box(mr, Vector3(1.6, 0.9, 0.05), Vector3(0, 1.6, -1.9), P.glow(Color("1f7a5a"), 0.8))
	tv.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	P.label(mr, "Q4 · Envios", Vector3(0, 1.85, -1.86), 80, Color("ffffff"), G.font_bold)
	var mr_people: Array = []
	for i in 3:
		var fk: String = "x_mr%d" % i
		G.PEOPLE[fk] = {"name": "", "model": ["feminine", "large"][i % 2], "skin": ["skin-a", "skin-c", "skin-m"][i]}
		P.chair(mr, Vector3(-0.8 + i * 0.8, 0, 0.75), PI, Color("2d3340"))
		var pp: Person = _spawn(fk, mr.position + Vector3(-0.8 + i * 0.8, 0, 0.65), PI)
		pp.sit(false)
		mr_people.append(pp)
	# mesas em ilhas
	var top: Material = P.mat(Color("f1efe9"), 0.4)
	var team_seats: Dictionary = {
		"helena": [Vector3(-2.6, 0, 0.4), PI, [Vector3(-1.4, 0, 0.7), Vector3(-1.2, 0, -1.1)]],
		"marcos": [Vector3(-2.6, 0, -2.65), 0.0, [Vector3(-1.4, 0, -2.9), Vector3(-1.2, 0, -1.2)]],
		"julia": [Vector3(2.4, 0, -2.65), 0.0, [Vector3(1.3, 0, -2.9), Vector3(1.0, 0, -1.2)]],
		"pedro": [Vector3(2.4, 0, 0.4), PI, [Vector3(1.3, 0, 0.7), Vector3(1.0, 0, -1.15)]],
	}
	for x in [-2.6, 2.4]:
		_coworker_desk(Vector3(x, 0, -0.15), 0.0, top)
	for x in [-2.6, 0.0, 2.4]:
		_coworker_desk(Vector3(x, 0, -2.1), PI, top)
	for k in team_seats:
		seats[k] = {"pos": team_seats[k][0], "rot": team_seats[k][1], "exit": team_seats[k][2]}
		_spawn_seated(k)
	# outras ilhas com gente trabalhando
	var skins: Array = ["skin-a", "skin-c", "skin-m", "skin-f"]
	var n: int = 0
	for cx in [-7.0, -2.6, 2.4]:
		for cz in [-6.0, -8.6]:
			if cx == -7.0 and cz == -8.6:
				continue
			for side in [[0.0, 0.0, 0.55], [PI, -1.95, -0.55]]:
				for dx in [-0.8, 0.8]:
					var dpos: Vector3 = Vector3(cx + dx, 0, cz + side[1])
					P.desk(self, dpos, side[0], 1.5, 0.75, top, Color("c8ccd2"))
					var scr: StandardMaterial3D = P.glow(Color("2b6cb0").lerp(Color("10b981"), rng.randf()), 0.9)
					P.monitor(self, dpos + Vector3(0, 0.755, -0.18).rotated(Vector3.UP, side[0]), side[0], scr, 0.55, 0.32)
					if rng.randf() < 0.75:
						var fk: String = "x_%d" % n
						n += 1
						G.PEOPLE[fk] = {"name": "", "model": ["feminine", "large"][rng.randi() % 2], "skin": skins[rng.randi() % 4]}
						var ppos: Vector3 = dpos + Vector3(0, 0, side[2])
						P.chair(self, ppos + Vector3(0, 0, 0.08).rotated(Vector3.UP, side[0]), side[0] + PI, Color("2d3340"))
						var pp: Person = _spawn(fk, ppos, side[0] + PI)
						pp.sit(true)
					else:
						P.chair(self, dpos + Vector3(0, 0, side[2] + 0.1).rotated(Vector3.UP, 0.0), side[0] + PI + rng.randf_range(-0.6, 0.6), Color("2d3340"))
	# pilares e plantas
	for p in [Vector3(-4.8, 0, -4.0), Vector3(0.2, 0, -10.5), Vector3(4.6, 0, -4.0)]:
		P.box(self, Vector3(0.6, 3.3, 0.6), p + Vector3(0, 1.65, 0), P.rough_surface(Color("d9d6cf"), 0.04, 0.3, 1.0))
	for p in [Vector3(5.4, 0, 2.4), Vector3(5.4, 0, -12.4), Vector3(-9.4, 0, 2.4), Vector3(-0.9, 0, 2.3), Vector3(-4.2, 0, -12.4)]:
		P.plant(self, p, 1.6, Color("2b2b2b"), int(p.x * 7 + p.z))
	P.water_cooler(self, Vector3(-9.6, 0, 0.6), PI / 2)
	clock_node = P.wall_clock(self, Vector3(-9.95, 2.75, -0.2), PI / 2)
	for x in [-7.5, -4.0, -0.5, 3.0]:
		for z in [-11.0, -7.5, -4.0, -0.5, 2.2]:
			_ceiling_light(Vector3(x, 3.28, z), 0.7, 5.0, false)
	door_path = [Vector3(-9.0, 0, 1.6), Vector3(-1.3, 0, 1.4), Vector3(-1.15, 0, -1.1), spot]
	seats["kenji"] = {"stand": Vector3(-9.5, 0, 1.6), "rot": PI / 2, "exit": [Vector3(-9.0, 0, 1.6), Vector3(-1.3, 0, 1.4)]}
	var k: Person = _spawn("kenji", seats["kenji"]["stand"], PI / 2)
	k.visible = false
	# duas pessoas andando pelo andar
	for i in 2:
		var fk: String = "x_walk%d" % i
		G.PEOPLE[fk] = {"name": "", "model": ["large", "feminine"][i], "skin": ["skin-c", "skin-a"][i]}
		var route: Array = [Vector3(-5.0, 0, -3.9), Vector3(4.0, 0, -3.9), Vector3(4.0, 0, -11.6), Vector3(-5.0, 0, -11.6)] if i == 0 else [Vector3(3.6, 0, -11.2), Vector3(-4.6, 0, -11.2), Vector3(-4.6, 0, -4.2), Vector3(3.6, 0, -4.2)]
		var w: Person = _spawn(fk, route[0], 0.0)
		w.speed = 1.0
		walkers.append({"p": w, "route": route, "i": 0})
		w.walk_path([route[1]])


func _coworker_desk(pos: Vector3, rot: float, top: Material) -> void:
	P.desk(self, pos, rot, 1.5, 0.75, top, Color("c8ccd2"))
	var scr: StandardMaterial3D = P.glow(Color("1f2937").lerp(Color("2563eb"), rng.randf() * 0.6), 0.9)
	P.monitor(self, pos + Vector3(0, 0.755, -0.18).rotated(Vector3.UP, rot), rot, scr, 0.55, 0.32)
	P.keyboard(self, pos + Vector3(0, 0.757, 0.1).rotated(Vector3.UP, rot), rot)
	if rng.randf() < 0.6:
		P.mug(self, pos + Vector3(0.5, 0.757, 0.1).rotated(Vector3.UP, rot), Color("c2410c").lerp(Color("2563eb"), rng.randf()))
	if rng.randf() < 0.5:
		P.plant(self, pos + Vector3(-0.58, 0.757, -0.18).rotated(Vector3.UP, rot), 0.35, Color("e5e0d8"), int(pos.x * 3))
	P.chair(self, pos + Vector3(0, 0, 0.63).rotated(Vector3.UP, rot), rot + PI + rng.randf_range(-0.15, 0.15), Color("2d3340"))


func _spawn(k: String, pos: Vector3, rot: float) -> Person:
	var p: Person = Person.new()
	p.setup(k, G.PEOPLE[k])
	p.position = pos
	p.rotation.y = rot
	add_child(p)
	people[k] = p
	return p


func _spawn_seated(k: String) -> void:
	var s: Dictionary = seats[k]
	var p: Person = _spawn(k, s["pos"], s["rot"])
	p.sit(true)


# ---------------------------------------------------------------- mesa do jogador

func _player_desk() -> void:
	var top: Material = P.wood(Color("9b7350")) if company == "padaria" else P.mat(Color("f1efe9"), 0.4)
	P.desk(self, Vector3(0, 0, -0.15), 0.0, 1.6, 0.8, top, Color("2b2f36") if company != "padaria" else Color("5a4636"))
	# tela do monitor ao vivo
	screen_vp = SubViewport.new()
	screen_vp.size = Vector2i(640, 360)
	screen_vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	screen_vp.transparent_bg = false
	add_child(screen_vp)
	screen_ui = Control.new()
	screen_ui.size = Vector2(640, 360)
	screen_vp.add_child(screen_ui)
	var sm: StandardMaterial3D = StandardMaterial3D.new()
	sm.albedo_texture = screen_vp.get_texture()
	sm.emission_enabled = true
	sm.emission_texture = screen_vp.get_texture()
	sm.emission_energy_multiplier = 1.1
	sm.roughness = 0.2
	var mon: Node3D = P.monitor(self, Vector3(0, 0.757, -0.38), 0.0, sm, 0.72, 0.41)
	var area: Area3D = Area3D.new()
	var cs: CollisionShape3D = CollisionShape3D.new()
	var bs: BoxShape3D = BoxShape3D.new()
	bs.size = Vector3(0.8, 0.5, 0.2)
	cs.shape = bs
	cs.position = Vector3(0, 0.42, 0)
	area.add_child(cs)
	area.input_ray_pickable = true
	area.input_event.connect(func(_c: Node, ev: InputEvent, _p: Vector3, _n: Vector3, _i: int) -> void:
		if ev is InputEventMouseButton and (ev as InputEventMouseButton).pressed and (ev as InputEventMouseButton).button_index == MOUSE_BUTTON_LEFT:
			monitor_clicked.emit())
	mon.add_child(area)
	sticky_root = P.node(mon, Vector3(0, 0, 0.02))
	P.keyboard(self, Vector3(0, 0.757, 0.08))
	P.mug(self, Vector3(0.55, 0.757, -0.05), Color("1d4ed8") if company == "loja" else (Color("c2410c") if company == "padaria" else Color("047857")))
	# celular
	var ph: Node3D = P.node(self, Vector3(-0.52, 0.757, 0.08), 0.25)
	P.box(ph, Vector3(0.08, 0.01, 0.16), Vector3(0, 0.005, 0), P.mat(Color("111317"), 0.3, 0.5))
	phone_glow = P.box(ph, Vector3(0.072, 0.002, 0.148), Vector3(0, 0.011, 0), P.mat(Color("0b0d10"), 0.15), 0.0, false)
	# luminária
	var lamp: Node3D = P.node(self, Vector3(0.68, 0.757, -0.48), -0.7)
	var lm: Material = P.mat(Color("2b2f36"), 0.4, 0.7)
	P.cyl(lamp, 0.08, 0.09, 0.025, Vector3(0, 0.012, 0), lm)
	var arm: MeshInstance3D = P.cyl(lamp, 0.012, 0.012, 0.45, Vector3(0, 0.22, 0.04), lm, 8)
	arm.rotation.x = 0.2
	var head: MeshInstance3D = P.cyl(lamp, 0.04, 0.09, 0.12, Vector3(0, 0.44, 0.16), lm)
	head.rotation.x = 0.9
	var bulb: OmniLight3D = OmniLight3D.new()
	bulb.position = Vector3(0, 0.36, 0.22)
	bulb.light_color = Color("ffd29a")
	bulb.light_energy = 0.6
	bulb.omni_range = 1.4
	lamp.add_child(bulb)
	# papéis
	for i in 3:
		var pp: MeshInstance3D = P.box(self, Vector3(0.21, 0.002, 0.297), Vector3(0.45 + i * 0.01, 0.758 + i * 0.002, 0.2), P.mat(Color("fbfaf7"), 0.9), rng.randf_range(-0.3, 0.1), false)
		pp.rotation.y = -0.2 + i * 0.12
	P.plant(self, Vector3(-0.7, 0.757, -0.45), 0.4, Color("e9e4dc"), 5)


func set_stickies(titles: Array) -> void:
	for c in sticky_root.get_children():
		c.queue_free()
	var cols: Array = [Color("fde68a"), Color("fbcfe8"), Color("bbf7d0"), Color("bfdbfe")]
	for i in min(titles.size(), 6):
		var side: float = -1.0 if i % 2 == 0 else 1.0
		var row: int = i / 2
		var pos: Vector3 = Vector3(side * 0.395, 0.5 - row * 0.085, 0.0)
		P.sticky(sticky_root, pos, Vector3(0, 0, side * -0.06 + (i % 3) * 0.03), cols[i % 4], str(titles[i]), G.font_bold)


func phone_ping(on: bool) -> void:
	phone_glow.material_override = P.glow(Color("38bdf8"), 1.6) if on else P.mat(Color("0b0d10"), 0.15)


# ---------------------------------------------------------------- câmera

func _camera() -> void:
	cam = Camera3D.new()
	cam.fov = 62.0
	cam.near = 0.03
	cam.far = 400.0
	add_child(cam)
	cam_base = Transform3D(Basis(), Vector3(0, 1.22, 0.78)).looking_at(Vector3(0, 0.98, -0.5), Vector3.UP)
	cam_pc = Transform3D(Basis(), Vector3(0, 1.0, 0.12)).looking_at(Vector3(0, 0.96, -0.38), Vector3.UP)
	cam.transform = cam_base


func set_cam_mode(m: String) -> void:
	cam_mode = m


func _process(delta: float) -> void:
	# porta
	if door_hinge:
		door_hold -= delta
		var want: float = 1.2 if door_hold > 0.0 else 0.0
		door_open = move_toward(door_open, want, delta * 1.6)
		door_hinge.rotation.y = -door_open
	# andarilhos
	for w in walkers:
		var p: Person = w["p"]
		if p.state == "idle":
			w["i"] = (int(w["i"]) + 1) % (w["route"] as Array).size()
			var nxt: int = (int(w["i"]) + 1) % (w["route"] as Array).size()
			p.walk_path([w["route"][nxt]])
	# câmera
	var vp: Vector2 = get_viewport().get_visible_rect().size
	var mp: Vector2 = get_viewport().get_mouse_position()
	var target_look: Vector2 = Vector2.ZERO
	if cam_mode == "desk" and vp.x > 0.0:
		target_look = Vector2((mp.x / vp.x - 0.5) * 2.0, (mp.y / vp.y - 0.5) * 2.0)
	look = look.lerp(target_look, min(1.0, delta * 2.5))
	var to_pc: float = 1.0 if cam_mode == "pc" else 0.0
	cam_blend = move_toward(cam_blend, to_pc, delta * 2.4)
	var e: float = cam_blend * cam_blend * (3.0 - 2.0 * cam_blend)
	if cam_mode == "menu":
		menu_orbit += delta * 0.05
		var c: Vector3 = Vector3(0, 0.9, -0.6)
		var r: float = 3.2 if company != "padaria" else 2.1
		var pos: Vector3 = c + Vector3(sin(menu_orbit) * r * 0.6 + 0.4, 1.0 + sin(menu_orbit * 0.7) * 0.15, r)
		cam.transform = cam.transform.interpolate_with(Transform3D(Basis(), pos).looking_at(c, Vector3.UP), min(1.0, delta * 1.5))
		cam.fov = lerp(cam.fov, 55.0, delta)
		return
	var base: Transform3D = cam_base
	base.basis = base.basis.rotated(Vector3.UP, -look.x * 0.55)
	base.basis = base.basis.rotated(base.basis.x, -look.y * 0.16)
	cam.transform = base.interpolate_with(cam_pc, e)
	cam.fov = lerp(62.0, 40.0, e)


func camera_settled() -> bool:
	return cam_blend >= 1.0


# ---------------------------------------------------------------- visitas

## Faz a pessoa vir até a mesa. Chama on_arrive quando chega.
func visit(k: String, on_arrive: Callable) -> void:
	var p: Person = people.get(k)
	if p == null:
		return
	visitor = p
	var route: Array = []
	if seats.has(k) and seats[k].has("pos"):
		p.stand()
		route = (seats[k]["exit"] as Array).duplicate()
		route.append(spot)
	else:
		p.visible = true
		if seats.has(k) and seats[k].has("stand"):
			p.position = seats[k]["stand"]
		route = (seats.get(k, {}).get("exit", []) as Array).duplicate()
		for pt in door_path:
			if not route.has(pt):
				route.append(pt)
		if door_hinge:
			door_hold = 4.0
			Sfx.play("door")
	p.look_target = Vector3.INF
	p.walk_path(route)
	var cb: Callable = func() -> void:
		p.face(atan2(0.0 - p.position.x, 0.8 - p.position.z))
		p.look_target = cam.global_position
		p.waving = 1.6
		on_arrive.call()
	p.arrived.connect(cb, CONNECT_ONE_SHOT)


func talk(on: bool) -> void:
	if visitor:
		visitor.talking = on


func leave() -> void:
	var p: Person = visitor
	visitor = null
	if p == null:
		return
	p.talking = false
	p.look_target = Vector3.INF
	var k: String = p.key
	var route: Array = []
	if seats.has(k) and seats[k].has("pos"):
		route = (seats[k]["exit"] as Array).duplicate()
		route.reverse()
		route.append(seats[k]["pos"])
		p.walk_path(route)
		p.arrived.connect(func() -> void:
			p.rotation.y = seats[k]["rot"]
			p.sit(true), CONNECT_ONE_SHOT)
	else:
		route = door_path.duplicate()
		route.reverse()
		route.pop_front()
		var extra: Array = (seats.get(k, {}).get("exit", []) as Array).duplicate()
		extra.reverse()
		for pt in extra:
			if not route.has(pt):
				route.append(pt)
		if seats.has(k) and seats[k].has("stand"):
			route.append(seats[k]["stand"])
		if door_hinge:
			door_hold = 5.0
		p.walk_path(route)
		p.arrived.connect(func() -> void:
			if company != "padaria":
				p.visible = false
			else:
				p.rotation.y = seats[k]["rot"]
				p.look_target = Vector3(0, 1.2, 0.7), CONNECT_ONE_SHOT)
