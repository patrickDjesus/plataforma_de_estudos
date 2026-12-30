extends SceneTree
## Renderiza os quadros das animações (pessoas e móveis) para virar pixel art.
## Uso: xvfb-run godot --path . -s tools/render_sprites.gd -- --out=<pasta> [--only=player,lucia] [--props]
## Cada quadro sai em 4x; tools/pixelize.py reduz, limita cores e contorna.

const PPM: float = 30.0  # pixels por metro no tamanho final
const SS: int = 4  # super amostragem
const STAND: Vector2i = Vector2i(56, 72)
const DESK: Vector2i = Vector2i(100, 72)
const WALK_YAW: float = 68.0
const FRONT_YAW: float = 22.0
const SEAT_YAW: float = 118.0  # de costas 3/4, olhando a tela

var vp: SubViewport
var cam: Camera3D
var stage: Node3D
var out: String = ""


func _init() -> void:
	var only: Array = []
	var props: bool = false
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--out="):
			out = a.substr(6)
		elif a.begins_with("--only="):
			only = a.substr(7).split(",")
		elif a == "--props":
			props = true
	DirAccess.make_dir_recursive_absolute(out)
	_setup()
	_run.call_deferred(only, props)


func _setup() -> void:
	vp = SubViewport.new()
	vp.transparent_bg = true
	vp.own_world_3d = true
	vp.msaa_3d = Viewport.MSAA_4X
	vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(vp)
	var env: Environment = Environment.new()
	env.background_mode = Environment.BG_CLEAR_COLOR
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("c9d4e6")
	env.ambient_light_energy = 0.75
	env.tonemap_mode = Environment.TONE_MAPPER_LINEAR
	var we: WorldEnvironment = WorldEnvironment.new()
	we.environment = env
	vp.add_child(we)
	var key: DirectionalLight3D = DirectionalLight3D.new()
	key.rotation_degrees = Vector3(-38, -32, 0)
	key.light_energy = 1.05
	key.light_color = Color("fff4e4")
	vp.add_child(key)
	var fill: DirectionalLight3D = DirectionalLight3D.new()
	fill.rotation_degrees = Vector3(-10, 130, 0)
	fill.light_energy = 0.35
	fill.light_color = Color("b9d0ff")
	vp.add_child(fill)
	cam = Camera3D.new()
	cam.projection = Camera3D.PROJECTION_ORTHOGONAL
	vp.add_child(cam)
	stage = Node3D.new()
	vp.add_child(stage)


func _frame(size: Vector2i) -> void:
	vp.size = size * SS
	cam.size = size.y / PPM
	var pitch: float = deg_to_rad(10.0)
	var cy: float = ((size.y / 2.0 - 3.0) / PPM) / cos(pitch)
	var c: Vector3 = Vector3(0, cy, 0)
	cam.look_at_from_position(c + Vector3(0, sin(pitch), cos(pitch)) * 20.0, c)


func _clear() -> void:
	for c in stage.get_children():
		c.free()


func _shot(name: String) -> void:
	await process_frame
	await RenderingServer.frame_post_draw
	await RenderingServer.frame_post_draw
	vp.get_texture().get_image().save_png(out + "/" + name + ".png")


func _skin_mat(id: String) -> StandardMaterial3D:
	var img: Image = Image.load_from_file(ProjectSettings.globalize_path("res://art/people/%s.png" % id))
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.albedo_texture = ImageTexture.create_from_image(img)
	m.roughness = 0.9
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR
	return m


func _person(id: String, model: String) -> Person:
	var p: Person = Person.new()
	p.setup(id, {"model": model, "skin": "skin-c"})
	var m: StandardMaterial3D = _skin_mat(id)
	for c in p.skel.get_children():
		if c is MeshInstance3D:
			(c as MeshInstance3D).material_override = m
	p.process_mode = Node.PROCESS_MODE_DISABLED
	return p


func _anim_len(p: Person, n: String) -> float:
	return p.anim.get_animation(n).length


func _run(only: Array, props: bool) -> void:
	var meta: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://art/people/variants.json"))
	for id in meta:
		if not only.is_empty() and not only.has(id):
			continue
		await _render_person(id, str(meta[id]["model"]))
		print("PESSOA ", id)
	if props:
		await _render_props()
	quit()


func _render_person(id: String, model: String) -> void:
	_clear()
	_frame(STAND)
	var p: Person = _person(id, model)
	stage.add_child(p)
	# andar (de lado, para a direita)
	p.rotation.y = deg_to_rad(WALK_YAW)
	p.anim.play("Walk")
	var wl: float = _anim_len(p, "Walk")
	for i in 8:
		p.anim.seek(wl * i / 8.0, true)
		p.t = i * 0.1
		p._pose(0.0)
		await _shot("%s__walk_%d" % [id, i])
	# correr (de lado, para a direita): pose feita em código
	p.anim.stop()
	p.running = true
	for i in 8:
		p.t = TAU * i / 8.0
		p._pose(0.0)
		await _shot("%s__run_%d" % [id, i])
	p.running = false
	# parado, falando, acenando (de frente, virado um pouco para a direita)
	p.rotation.y = deg_to_rad(FRONT_YAW)
	p.anim.play("Idle")
	p._reset_rest()
	var il: float = _anim_len(p, "Idle")
	for i in 8:
		p.anim.seek(il * i / 8.0, true)
		p.t = 0.0
		p._pose(0.0)
		await _shot("%s__idle_%d" % [id, i])
	p.talking = true
	for i in 8:
		var tt: float = TAU / 3.2 * i / 8.0
		p.anim.seek(il * i / 8.0, true)
		p.t = tt
		p._pose(0.0)
		await _shot("%s__talk_%d" % [id, i])
	p.talking = false
	for i in 6:
		var tt: float = TAU / 12.0 * i / 6.0
		p.anim.seek(il * i / 6.0, true)
		p.t = tt
		p.waving = 5.0
		p._pose(0.0)
		await _shot("%s__wave_%d" % [id, i])
	p.waving = 0.0
	# sentado digitando (na estação de trabalho)
	_clear()
	_frame(DESK)
	var g: Node3D = _station_group()
	var p2: Person = _person(id, model)
	g.add_child(p2)
	p2.position = Vector3(0, 0, 0.63)
	p2.rotation.y = PI
	p2.sit(true)
	for i in 6:
		p2.t = TAU / 9.0 * i / 6.0
		p2._pose(0.0)
		await _shot("%s__type_%d" % [id, i])
	p2.sit(false)
	p2.t = 0.0
	p2._pose(0.0)
	await _shot("%s__sit_0" % id)


## Grupo da estação: a pessoa sentada fica na origem da imagem.
func _station_group() -> Node3D:
	var g: Node3D = Node3D.new()
	stage.add_child(g)
	g.rotation.y = deg_to_rad(SEAT_YAW) - PI
	g.position = -Vector3(0, 0, 0.63).rotated(Vector3.UP, g.rotation.y) + Vector3(0.35, 0, 0)
	return g


func _render_props() -> void:
	# estação: cadeira (atrás) e mesa com monitor (na frente), mesmos eixos da pessoa sentada
	_clear()
	_frame(DESK)
	var g: Node3D = _station_group()
	var top: StandardMaterial3D = Props.mat(Color("d9c2a0"), 0.8)
	var chair: Node3D = Props.chair(g, Vector3(0, 0, 0.63), PI, Color("2d3340"))
	await _shot("prop__chair")
	chair.free()
	for v in 3:
		for c in g.get_children():
			c.free()
		var tops: Array = [Props.mat(Color("d9c2a0"), 0.8), Props.mat(Color("eef0f3"), 0.6), Props.mat(Color("8a6b4f"), 0.7)]
		Props.desk(g, Vector3.ZERO, 0.0, 1.3, 0.72, tops[v], Color("3a3f48") if v != 1 else Color("c8ccd2"))
		var scr: StandardMaterial3D = Props.glow(Color("2563eb"), 0.9)
		Props.monitor(g, Vector3(0, 0.755, -0.16), 0.0, scr, 0.55, 0.32)
		Props.keyboard(g, Vector3(0, 0.757, 0.12), 0.0)
		if v == 0:
			Props.mug(g, Vector3(0.45, 0.757, 0.12), Color("c2410c"))
		elif v == 1:
			Props.plant(g, Vector3(-0.5, 0.757, -0.15), 0.35, Color("e5e0d8"), 3)
		await _shot("prop__desk%d" % v)
	# objetos soltos (de frente)
	_clear()
	_frame(Vector2i(56, 72))
	var items: Array = [
		["plant_big", func(n: Node3D) -> void: Props.plant(n, Vector3.ZERO, 1.3, Color("e5e0d8"), 3)],
		["plant_mid", func(n: Node3D) -> void: Props.plant(n, Vector3.ZERO, 0.9, Color("c46b2e"), 7)],
		["cooler", func(n: Node3D) -> void: Props.water_cooler(n, Vector3.ZERO, 0.4)],
		["boxes", func(n: Node3D) -> void:
			Props.cardboard(n, Vector3(-0.2, 0, 0), Vector3(0.5, 0.4, 0.45), 0.2)
			Props.cardboard(n, Vector3(0.25, 0, 0.1), Vector3(0.45, 0.35, 0.4), -0.15)
			Props.cardboard(n, Vector3(0.0, 0.4, 0.0), Vector3(0.42, 0.3, 0.4), 0.05)],
	]
	for it in items:
		_clear()
		var n: Node3D = Node3D.new()
		stage.add_child(n)
		n.rotation.y = 0.35
		(it[1] as Callable).call(n)
		await _shot("prop__" + str(it[0]))
	# estante de livros (larga)
	_clear()
	_frame(Vector2i(72, 72))
	var sh: Node3D = Props.shelf(stage, Vector3(0, 0, 0), 0.0, 1.8, 2.0, 4, Props.mat(Color("6b4f3a"), 0.7))
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = 4
	for lvl in 4:
		Props.books(sh, Vector3(0, 0.07 + lvl * 0.48, 0), 1.6, rng)
	await _shot("prop__shelf")
	# peças maiores
	var big: Array = [
		["bread", Vector2i(72, 72), _bread_rack],
		["counter", Vector2i(96, 56), _counter],
		["oven", Vector2i(56, 72), _oven],
		["coffee", Vector2i(40, 64), _coffee],
		["sofa", Vector2i(80, 48), _sofa],
		["printer", Vector2i(44, 48), _printer],
		["server", Vector2i(44, 80), _server],
		["meeting", Vector2i(120, 56), _meeting],
		["cabinet", Vector2i(36, 56), _cabinet],
		["vending", Vector2i(48, 80), _vending],
		["tree", Vector2i(56, 88), _tree],
	]
	for it in big:
		_clear()
		_frame(it[1])
		var n: Node3D = Node3D.new()
		stage.add_child(n)
		(it[2] as Callable).call(n)
		await _shot("prop__" + str(it[0]))


func _bread_rack(n: Node3D) -> void:
	var wood: Material = Props.mat(Color("8a5a35"), 0.8)
	var sh: Node3D = Props.shelf(n, Vector3.ZERO, 0.0, 1.8, 1.9, 4, wood)
	var bread: Material = Props.mat(Color("d99a4e"), 0.7)
	var dark: Material = Props.mat(Color("a8622b"), 0.7)
	for lvl in 4:
		for i in 6:
			var x: float = -0.7 + i * 0.28
			var y: float = 0.1 + lvl * 0.45
			if lvl % 2 == 0:
				Props.sphere(sh, 0.11, Vector3(x, y + 0.08, 0.05), bread if i % 2 else dark, Vector3(1.2, 0.75, 0.9))
			else:
				Props.capsule(sh, 0.06, 0.26, Vector3(x, y + 0.07, 0.05), bread).rotation.z = PI / 2


func _counter(n: Node3D) -> void:
	Props.box(n, Vector3(2.6, 0.95, 0.6), Vector3(0, 0.475, 0), Props.mat(Color("e9dcc5"), 0.7))
	Props.box(n, Vector3(2.7, 0.05, 0.7), Vector3(0, 0.97, 0), Props.mat(Color("6b4a32"), 0.5))
	Props.box(n, Vector3(2.4, 0.12, 0.02), Vector3(0, 0.75, 0.31), Props.mat(Color("c0392b"), 0.6))
	var gl: Material = Props.glass()
	Props.box(n, Vector3(1.4, 0.35, 0.5), Vector3(-0.5, 1.17, 0), gl)
	var bread: Material = Props.mat(Color("d99a4e"), 0.7)
	for i in 5:
		Props.sphere(n, 0.08, Vector3(-1.05 + i * 0.27, 1.06, 0.05), bread, Vector3(1.3, 0.7, 1.0))
	Props.box(n, Vector3(0.36, 0.22, 0.3), Vector3(0.85, 1.1, 0), Props.mat(Color("2b2f36"), 0.4))
	Props.box(n, Vector3(0.3, 0.12, 0.02), Vector3(0.85, 1.16, 0.16), Props.glow(Color("34d399"), 0.6))


func _oven(n: Node3D) -> void:
	var steel: Material = Props.mat(Color("9aa3ad"), 0.35, 0.7)
	Props.box(n, Vector3(1.3, 1.9, 0.8), Vector3(0, 0.95, 0), steel)
	for i in 2:
		var y: float = 0.55 + i * 0.75
		Props.box(n, Vector3(1.05, 0.5, 0.02), Vector3(0, y, 0.41), Props.mat(Color("2b2f36"), 0.3))
		Props.box(n, Vector3(0.9, 0.36, 0.02), Vector3(0, y, 0.425), Props.glow(Color("ff8a3d"), 1.1))
		Props.box(n, Vector3(0.8, 0.04, 0.05), Vector3(0, y + 0.3, 0.45), Props.mat(Color("d0d6dc"), 0.3, 0.8))


func _coffee(n: Node3D) -> void:
	Props.box(n, Vector3(0.6, 0.85, 0.5), Vector3(0, 0.425, 0), Props.mat(Color("2b2f36"), 0.5))
	Props.box(n, Vector3(0.55, 0.65, 0.45), Vector3(0, 1.2, 0), Props.mat(Color("b91c1c"), 0.35, 0.3))
	Props.box(n, Vector3(0.4, 0.14, 0.02), Vector3(0, 1.38, 0.23), Props.glow(Color("fbbf24"), 0.8))
	Props.box(n, Vector3(0.3, 0.2, 0.2), Vector3(0, 0.98, 0.18), Props.mat(Color("17191d"), 0.4))
	Props.mug(n, Vector3(0, 0.88, 0.2), Color("f5f5f4"))


func _sofa(n: Node3D) -> void:
	var fab: Material = Props.rough_surface(Color("3f6fa3"), 0.12, 0.6, 5.0)
	Props.box(n, Vector3(2.0, 0.42, 0.85), Vector3(0, 0.3, 0), fab)
	Props.box(n, Vector3(2.0, 0.5, 0.2), Vector3(0, 0.7, -0.33), fab)
	for sx in [-1, 1]:
		Props.box(n, Vector3(0.2, 0.62, 0.85), Vector3(sx * 0.95, 0.36, 0), fab)
	for i in 2:
		Props.box(n, Vector3(0.85, 0.12, 0.6), Vector3(-0.44 + i * 0.88, 0.56, 0.05), Props.rough_surface(Color("4a7db3"), 0.1, 0.6, 5.0))
	Props.box(n, Vector3(0.35, 0.3, 0.12), Vector3(-0.6, 0.78, -0.18), Props.mat(Color("f2c94c"), 0.8))


func _printer(n: Node3D) -> void:
	Props.box(n, Vector3(0.8, 0.7, 0.6), Vector3(0, 0.35, 0), Props.mat(Color("3a3f48"), 0.5))
	Props.box(n, Vector3(0.75, 0.42, 0.58), Vector3(0, 0.91, 0), Props.mat(Color("e5e7eb"), 0.5))
	Props.box(n, Vector3(0.5, 0.02, 0.3), Vector3(0, 1.13, 0.1), Props.mat(Color("ffffff"), 0.9))
	Props.box(n, Vector3(0.14, 0.06, 0.02), Vector3(0.22, 1.0, 0.3), Props.glow(Color("22c55e"), 0.8))


func _server(n: Node3D) -> void:
	Props.box(n, Vector3(0.75, 2.2, 0.9), Vector3(0, 1.1, 0), Props.mat(Color("15181d"), 0.4, 0.4))
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = 9
	for i in 14:
		var y: float = 0.2 + i * 0.14
		Props.box(n, Vector3(0.65, 0.1, 0.02), Vector3(0, y, 0.455), Props.mat(Color("23272e"), 0.5, 0.3))
		for k in 3:
			var c: Color = [Color("22c55e"), Color("38bdf8"), Color("f59e0b")][rng.randi() % 3]
			Props.box(n, Vector3(0.03, 0.03, 0.02), Vector3(-0.25 + k * 0.06, y, 0.47), Props.glow(c, 1.4))


func _meeting(n: Node3D) -> void:
	Props.box(n, Vector3(3.0, 0.05, 1.2), Vector3(0, 0.75, 0), Props.mat(Color("2b2f36"), 0.25, 0.3))
	for sx in [-1, 1]:
		Props.box(n, Vector3(0.08, 0.72, 0.8), Vector3(sx * 1.2, 0.37, 0), Props.mat(Color("9aa3ad"), 0.3, 0.8))
	for i in 3:
		Props.chair(n, Vector3(-0.9 + i * 0.9, 0, -0.85), 0.0, Color("374151"))
	Props.mug(n, Vector3(0.4, 0.775, 0.2), Color("2563eb"))
	Props.box(n, Vector3(0.32, 0.015, 0.22), Vector3(-0.5, 0.78, 0.1), Props.mat(Color("17191d"), 0.4))


func _cabinet(n: Node3D) -> void:
	var m: Material = Props.mat(Color("8b95a3"), 0.45, 0.5)
	Props.box(n, Vector3(0.6, 1.35, 0.6), Vector3(0, 0.675, 0), m)
	for i in 4:
		Props.box(n, Vector3(0.52, 0.28, 0.02), Vector3(0, 0.2 + i * 0.32, 0.305), Props.mat(Color("a3adb9"), 0.45, 0.5))
		Props.box(n, Vector3(0.16, 0.03, 0.03), Vector3(0, 0.27 + i * 0.32, 0.32), Props.mat(Color("2b2f36"), 0.3, 0.8))


func _vending(n: Node3D) -> void:
	Props.box(n, Vector3(1.0, 1.95, 0.8), Vector3(0, 0.975, 0), Props.mat(Color("1d4ed8"), 0.35, 0.3))
	Props.box(n, Vector3(0.62, 1.3, 0.02), Vector3(-0.12, 1.15, 0.41), Props.glass())
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = 3
	for r in 5:
		for c in 4:
			var col: Color = [Color("ef4444"), Color("f59e0b"), Color("22c55e"), Color("e5e7eb"), Color("a855f7")][rng.randi() % 5]
			Props.box(n, Vector3(0.11, 0.17, 0.1), Vector3(-0.35 + c * 0.15, 0.6 + r * 0.25, 0.3), Props.mat(col, 0.5))
	Props.box(n, Vector3(0.2, 0.5, 0.02), Vector3(0.36, 1.2, 0.41), Props.mat(Color("17191d"), 0.4))
	Props.box(n, Vector3(0.12, 0.06, 0.02), Vector3(0.36, 1.38, 0.42), Props.glow(Color("38bdf8"), 1.0))


func _tree(n: Node3D) -> void:
	Props.cyl(n, 0.28, 0.22, 0.5, Vector3(0, 0.25, 0), Props.mat(Color("e5e0d8"), 0.7), 16)
	Props.cyl(n, 0.035, 0.05, 1.3, Vector3(0, 1.1, 0), Props.mat(Color("6b4a32"), 0.8), 8)
	var leaf: Material = Props.mat(Color("3f8f4a"), 0.8)
	var leaf2: Material = Props.mat(Color("2f6e3a"), 0.8)
	for i in 9:
		var a: float = TAU * i / 9.0
		Props.sphere(n, 0.28, Vector3(sin(a) * 0.3, 1.75 + cos(a * 2.0) * 0.15, cos(a) * 0.2), leaf if i % 2 else leaf2)
	Props.sphere(n, 0.34, Vector3(0, 2.0, 0), leaf)
