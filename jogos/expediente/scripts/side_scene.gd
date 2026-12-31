class_name SideScene
extends Office
## Cena lateral em pixel fora do prédio (rua do bairro, casa). Usa o mesmo motor do Office:
## SubViewport com pixel nearest, câmera, céu (SkyLayer) e o jogador (Pawn). A noite escurece o
## mundo (CanvasModulate) e as luzes vêm somadas por cima. As subclasses desenham em `paint`.
## Controles: A/D anda (Shift corre), clique leva até o lugar, E/Espaço usa, M abre o "Ir direto".

signal interact(id: String)
signal menu_key

var clock: float = 1090.0  # hora da cena (minutos)
var clock_rate: float = 0.35  # minutos do jogo por segundo real
var spots: Array = []  # [{id, x, w, label}]
var left_x: float = -40.0
var right_x: float = 600.0
var ground_y: float = 0.0
var cam_y_off: float = -70.0
var art: SceneArt
var art_front: SceneArt
var scene_lights: SceneLights
var night: NightLayer
var tag: HintTag
var tint: CanvasModulate
var rain_fx: RainLayer
var walkers: Array = []
var walk_t: float = 1.5
var walk_keys: Array = []
var near_id: String = ""
var max_walkers: int = 5
var _pending_spot: String = ""


# ---------------------------------------------------------------- montagem

func setup_scene(start_clock: float, start_x: float) -> void:
	clock = start_clock
	minute = _sky_minute()
	W = right_x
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
	view.gui_input.connect(_on_click)
	layer.add_child(view)
	var bg: CanvasLayer = CanvasLayer.new()
	bg.layer = -5
	vp.add_child(bg)
	var ns: NightSky = NightSky.new()
	ns.scene = self
	sky = ns
	sky.office = self
	bg.add_child(sky)
	night = NightLayer.new()
	night.scene = self
	bg.add_child(night)
	world = Node2D.new()
	vp.add_child(world)
	tint = CanvasModulate.new()
	world.add_child(tint)
	cam = Camera2D.new()
	world.add_child(cam)
	art = SceneArt.new()
	art.scene = self
	world.add_child(art)
	art_front = SceneArt.new()
	art_front.scene = self
	art_front.front = true
	art_front.z_index = 20
	world.add_child(art_front)
	fx = Node2D.new()
	fx.z_index = 40
	world.add_child(fx)
	var ll: CanvasLayer = CanvasLayer.new()
	ll.layer = 1
	ll.follow_viewport_enabled = true
	vp.add_child(ll)
	scene_lights = SceneLights.new()
	scene_lights.scene = self
	var gm: CanvasItemMaterial = CanvasItemMaterial.new()
	gm.blend_mode = CanvasItemMaterial.BLEND_MODE_ADD
	scene_lights.material = gm
	ll.add_child(scene_lights)
	var hl: CanvasLayer = CanvasLayer.new()
	hl.layer = 3
	hl.follow_viewport_enabled = true
	vp.add_child(hl)
	tag = HintTag.new()
	tag.scene = self
	hl.add_child(tag)
	var rl: CanvasLayer = CanvasLayer.new()
	rl.layer = 2
	vp.add_child(rl)
	rain_fx = RainLayer.new()
	rain_fx.scene = self
	rl.add_child(rain_fx)
	build_world()
	player = _pawn("player", 0, start_x)
	player.z_index = 8
	control = true
	get_viewport().size_changed.connect(_resize)
	_resize()
	apply_quality()
	cam.position = Vector2(_cam_x(), cam_y_off)
	cam_target = cam.position
	for i in 16:
		walk_keys.append("cliente_rua_%d_%d" % [randi() % 100000, i])
	BodyGen.warm(walk_keys)


## Subclasses: monta os lugares (spots) e sprites fixos.
func build_world() -> void:
	pass


## Subclasses: desenho do cenário (atrás das pessoas e, com front = true, na frente).
func paint(_c: CanvasItem, _front: bool) -> void:
	pass


## Subclasses: luzes somadas (janelas acesas, neon, postes). Só aparecem com pouca luz do dia.
func paint_lights(_c: CanvasItem, _k: float) -> void:
	pass


func add_spot(id: String, x: float, w: float, label: String) -> void:
	spots.append({"id": id, "x": x, "w": w, "label": label})


func place_spot(id: String) -> Dictionary:
	for s in spots:
		if str(s["id"]) == id:
			return s
	return {}


## Leva o jogador andando até o lugar e chama cb ao chegar.
func walk_to_spot(id: String, cb: Callable = Callable()) -> void:
	var s: Dictionary = place_spot(id)
	if s.is_empty():
		if cb.is_valid():
			cb.call()
		return
	player.running = true
	player.walk_to(float(s["x"]))
	await player.arrived
	player.running = false
	if cb.is_valid():
		cb.call()


# ---------------------------------------------------------------- hora e luz

func _sky_minute() -> float:
	return clampf(clock, 0.0, 1110.0)


func daylight() -> float:
	var m: float = clock
	if m < 430.0:
		return clampf(0.2 + (m - 330.0) / 100.0 * 0.8, 0.15, 1.0)
	if m < 1010.0:
		return 1.0 if weather != "chuva" else 0.82
	return clampf(1.0 - (m - 1010.0) / 130.0, 0.12, 1.0) * (1.0 if weather != "chuva" else 0.85)


func sky_colors() -> Array:
	var keys: Array = [
		[300.0, Color("141a3a"), Color("2a2f5a")],
		[390.0, Color("3a4a8a"), Color("f0a878")],
		[450.0, Color("7fb8e8"), Color("f6d7b0")],
		[560.0, Color("5ea8e8"), Color("c4e4f5")],
		[780.0, Color("4a9be6"), Color("d2ecf8")],
		[960.0, Color("5b8fd6"), Color("f0dcb6")],
		[1035.0, Color("50609f"), Color("f6a66e")],
		[1090.0, Color("26285e"), Color("d9705a")],
		[1150.0, Color("141838"), Color("3a3266")],
		[1260.0, Color("0a0d24"), Color("1c1c40")],
	]
	var out: Array = [keys[-1][1], keys[-1][2]]
	if clock <= float(keys[0][0]):
		out = [keys[0][1], keys[0][2]]
	else:
		for i in keys.size() - 1:
			var a: Array = keys[i]
			var b: Array = keys[i + 1]
			if clock <= float(b[0]):
				var t: float = (clock - float(a[0])) / (float(b[0]) - float(a[0]))
				out = [(a[1] as Color).lerp(b[1], t), (a[2] as Color).lerp(b[2], t)]
				break
	if weather == "chuva":
		out = [(out[0] as Color).lerp(Color("5b6270"), 0.45), (out[1] as Color).lerp(Color("8a909c"), 0.45)]
	return out


## Cor que multiplica o mundo (noite azulada).
func ambient() -> Color:
	var d: float = daylight()
	return Color(1, 1, 1).lerp(Color(0.36, 0.4, 0.66), 1.0 - d)


## 0 = dia, 1 = noite fechada (para as luzes).
func night_k() -> float:
	return clampf((1.0 - daylight()) / 0.85, 0.0, 1.0)


# ---------------------------------------------------------------- quadro a quadro

func _cam_x() -> float:
	if player == null:
		return (left_x + right_x) / 2.0
	var half: float = float(vp.size.x) / 2.0
	if right_x - left_x <= half * 2.0:
		return (left_x + right_x) / 2.0
	return clampf(player.position.x, left_x + half, right_x - half)


func _process(delta: float) -> void:
	if not vp:
		return
	if not frozen:
		clock = minf(clock + delta * clock_rate, 1439.0)
	minute = _sky_minute()
	tint.color = ambient()
	_move(delta)
	cam_target = Vector2(_cam_x(), cam_y_off)
	cam.position = cam.position.lerp(cam_target, clampf(delta * 4.0, 0.0, 1.0))
	if cam.position.distance_to(cam_target) < 0.4:
		cam.position = cam_target
	sky.queue_redraw()
	night.queue_redraw()
	art.queue_redraw()
	art_front.queue_redraw()
	scene_lights.queue_redraw()
	tag.queue_redraw()
	rain_fx.visible = weather == "chuva"
	_update_near()
	_walkers_step(delta)
	scene_step(delta)


## Subclasses: animação própria a cada quadro.
func scene_step(_delta: float) -> void:
	pass


func _move(delta: float) -> void:
	if player == null or not control or frozen or player.busy:
		return
	var dir: int = 0
	if Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT):
		dir -= 1
	if Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT):
		dir += 1
	if dir != 0:
		player.target_x = INF
		_pending_spot = ""
		player.face(dir)
		player.running = Input.is_key_pressed(KEY_SHIFT)
		var run: float = 2.3 if player.running else 1.2
		player.position.x = clampf(player.position.x + dir * player.speed * run * delta, left_x + 10.0, right_x - 10.0)
		player.play("walk")
		player.set_meta("manual", true)
	elif player.get_meta("manual", false):
		player.set_meta("manual", false)
		player.running = false
		if player.target_x == INF:
			player.play("idle")


func _update_near() -> void:
	near_id = ""
	if player == null:
		return
	var best: float = 1e9
	for s in spots:
		var d: float = absf(player.position.x - float(s["x"]))
		if d < maxf(14.0, float(s["w"]) / 2.0) and d < best:
			best = d
			near_id = str(s["id"])


func _unhandled_input(ev: InputEvent) -> void:
	if not (ev is InputEventKey) or not control or frozen:
		return
	var k: InputEventKey = ev
	if not k.pressed or k.echo:
		return
	if k.keycode in [KEY_E, KEY_SPACE, KEY_ENTER]:
		if near_id != "":
			get_viewport().set_input_as_handled()
			Sfx.play("click")
			interact.emit(near_id)
	elif k.keycode == KEY_M:
		get_viewport().set_input_as_handled()
		menu_key.emit()


func world_x_of(screen_pos: Vector2) -> float:
	return cam.get_screen_center_position().x - float(vp.size.x) / 2.0 + screen_pos.x / px_scale


func _on_click(ev: InputEvent) -> void:
	if not (ev is InputEventMouseButton) or not control or frozen:
		return
	var mb: InputEventMouseButton = ev
	if not mb.pressed or mb.button_index != MOUSE_BUTTON_LEFT:
		return
	var wx: float = world_x_of(mb.position)
	for s in spots:
		if absf(wx - float(s["x"])) < maxf(14.0, float(s["w"]) / 2.0):
			var id: String = str(s["id"])
			_pending_spot = id
			player.running = absf(player.position.x - float(s["x"])) > 120.0
			player.walk_to(float(s["x"]))
			await player.arrived
			player.running = false
			if _pending_spot == id and control and not frozen:
				_pending_spot = ""
				interact.emit(id)
			return
	_pending_spot = ""
	player.running = absf(player.position.x - wx) > 120.0
	player.walk_to(clampf(wx, left_x + 10.0, right_x - 10.0))


# ---------------------------------------------------------------- gente passando

func walker_count() -> int:
	var n: int = max_walkers
	if night_k() > 0.6:
		n = maxi(1, n / 2)
	if weather == "chuva":
		n = maxi(1, n / 2)
	return n


func _walkers_step(delta: float) -> void:
	walk_t -= delta
	if walk_t > 0.0:
		return
	walk_t = randf_range(2.0, 6.0)
	if walkers.size() >= walker_count():
		return
	var pool: Array = []
	for k in walk_keys:
		if BodyGen.is_ready(k):
			pool.append(k)
	if pool.is_empty():
		return
	_walker(pool[randi() % pool.size()])


func _walker(key: String) -> void:
	var p: Pawn = Pawn.new()
	p.setup(key)
	var from_left: bool = randf() < 0.5
	var vs: float = float(vp.size.x)
	var cx: float = cam.position.x
	p.position = Vector2(cx - vs / 2.0 - 30.0 if from_left else cx + vs / 2.0 + 30.0, ground_y + (2.0 if randf() < 0.5 else 0.0))
	p.z_index = 7
	p.speed = randf_range(36.0, 52.0)
	world.add_child(p)
	walkers.append(p)
	var target: float = cx + vs / 2.0 + 60.0 if from_left else cx - vs / 2.0 - 60.0
	var door: Dictionary = {}
	if randf() < 0.35 and not spots.is_empty():
		door = spots[randi() % spots.size()]
	if not door.is_empty() and walker_enters(str(door["id"])):
		p.walk_to(float(door["x"]) + randf_range(-6.0, 6.0))
		await p.arrived
		if not is_instance_valid(p):
			return
		p.face(1)
		var tw: Tween = p.create_tween()
		tw.tween_interval(0.4)
		tw.tween_property(p, "modulate:a", 0.0, 0.5)
		await tw.finished
	else:
		p.walk_to(target)
		await p.arrived
	walkers.erase(p)
	if is_instance_valid(p):
		p.queue_free()


## Subclasses: se o passante pode entrar por essa porta.
func walker_enters(_id: String) -> bool:
	return false


# ---------------------------------------------------------------- desenho (ajudas)

static func box(c: CanvasItem, x: float, y: float, w: float, h: float, col: Color) -> void:
	c.draw_rect(Rect2(round(x), round(y), round(w), round(h)), col)


static func disc(c: CanvasItem, p: Vector2, r: float, col: Color) -> void:
	for dy in range(-int(r), int(r) + 1):
		var hw: float = floor(sqrt(maxf(0.0, r * r - dy * dy)))
		c.draw_rect(Rect2(round(p.x) - hw, round(p.y) + dy, hw * 2 + 1, 1), col)


static func text(c: CanvasItem, x: float, y: float, s: String, col: Color, size: int = 8, bold: bool = false) -> void:
	c.draw_string(Px.bold() if bold else Px.font(), Vector2(round(x), round(y)), s, HORIZONTAL_ALIGNMENT_LEFT, -1, size, col)


static func text_c(c: CanvasItem, cx: float, y: float, s: String, col: Color, size: int = 8, bold: bool = false) -> void:
	text(c, cx - Px.text_w(s, size, bold) / 2.0, y, s, col, size, bold)


## Placa com texto (letreiro de loja).
static func plate(c: CanvasItem, cx: float, y: float, s: String, bgc: Color, fg: Color, size: int = 8) -> void:
	var w: float = Px.text_w(s, size, true) + 10.0
	var r: Rect2 = Rect2(round(cx - w / 2.0), y, round(w), size + 5)
	c.draw_rect(r.grow(1), bgc.darkened(0.45))
	c.draw_rect(r, bgc)
	c.draw_rect(Rect2(r.position, Vector2(r.size.x, 1)), bgc.lightened(0.25))
	text(c, r.position.x + 5, r.position.y + size + 1, s, fg, size, true)


## Brilho de luz somada em degraus de pixel (centro mais forte).
static func halo(c: CanvasItem, p: Vector2, r: float, col: Color, k: float) -> void:
	if k <= 0.01:
		return
	for i in 4:
		var rr: float = r * (1.0 - i * 0.22)
		disc(c, p, rr, Color(col, 0.09 * k))


static func cone(c: CanvasItem, x: float, top: float, bottom: float, w0: float, w1: float, col: Color, k: float) -> void:
	if k <= 0.01:
		return
	var steps: int = int((bottom - top) / 3.0)
	for i in steps:
		var t: float = float(i) / maxf(1.0, float(steps))
		var w: float = lerpf(w0, w1, t)
		c.draw_rect(Rect2(round(x - w / 2.0), round(top + i * 3.0), round(w), 3), Color(col, 0.12 * k * (1.0 - t * 0.6)))


# ---------------------------------------------------------------- nós de desenho

## O céu do prédio, mas sem o sol depois que ele se põe (a lua aparece no NightLayer).
class NightSky:
	extends Office.SkyLayer
	var scene: SideScene

	func _disc(c: Vector2, r: float, col: Color) -> void:
		if scene != null and scene.clock >= 1105.0 and col.r > 0.9 and col.g < 0.9 and col.b < 0.6:
			return
		super._disc(c, r, col)


class SceneArt:
	extends Node2D
	var scene: SideScene
	var front: bool = false

	func _draw() -> void:
		scene.paint(self, front)


class SceneLights:
	extends Node2D
	var scene: SideScene

	func _draw() -> void:
		scene.paint_lights(self, scene.night_k())


## Estrelas, lua e o sol que já se pôs.
class NightLayer:
	extends Node2D
	var scene: SideScene

	func _draw() -> void:
		var s: SideScene = scene
		var a: float = clampf((s.clock - 1100.0) / 60.0, 0.0, 1.0)
		if s.clock < 420.0:
			a = clampf((420.0 - s.clock) / 60.0, 0.0, 1.0)
		if a <= 0.0 or s.weather == "chuva":
			return
		var vs: Vector2 = Vector2(s.vp.size)
		var cp: Vector2 = s.cam.get_screen_center_position()
		var horizon: float = round(-cp.y + vs.y / 2.0)
		var sky_top: float = horizon - 700.0
		var cs: Array = s.sky_colors()
		# estrelas
		var tt: float = Time.get_ticks_msec() / 1000.0
		var n: int = 1234567
		for i in 70:
			n = (n * 1103515245 + 12345) & 0x7fffffff
			var x: float = float(n % 1000) / 1000.0 * vs.x
			n = (n * 1103515245 + 12345) & 0x7fffffff
			var y: float = float(n % 1000) / 1000.0 * (horizon - 90.0)
			var tw: float = 0.55 + 0.45 * sin(tt * (1.0 + float(i % 5) * 0.4) + float(i))
			var c2: Color = Color(1, 1, 0.92, a * tw * (0.5 + 0.5 * float(i % 3 == 0)))
			draw_rect(Rect2(round(x), round(y), 1, 1), c2)
			if i % 11 == 0:
				draw_rect(Rect2(round(x) - 1, round(y), 3, 1), Color(c2, c2.a * 0.5))
				draw_rect(Rect2(round(x), round(y) - 1, 1, 3), Color(c2, c2.a * 0.5))
		# lua crescente
		var mp: Vector2 = Vector2(round(vs.x * 0.78), round(horizon - 210.0))
		SideScene.disc(self, mp, 14, Color(1, 1, 0.85, 0.06 * a))
		SideScene.disc(self, mp, 9, Color("f6f1d5", a))
		SideScene.disc(self, mp + Vector2(4, -2), 8, Color(cs[0] as Color, a))
		draw_rect(Rect2(mp.x - 5, mp.y + 2, 2, 2), Color("d9d2b0", a))


class HintTag:
	extends Node2D
	var scene: SideScene

	func _draw() -> void:
		var s: SideScene = scene
		if s.near_id == "" or not s.control or s.frozen or s.player == null:
			return
		var sp: Dictionary = s.place_spot(s.near_id)
		if sp.is_empty():
			return
		var txt: String = "E  " + str(sp["label"]).to_upper()
		var w: float = Px.text_w(txt) + 10.0
		var bob: float = round(sin(Time.get_ticks_msec() / 220.0) * 1.0)
		var x: float = round(float(sp["x"]) - w / 2.0)
		var y: float = s.ground_y - 96.0 + bob
		draw_rect(Rect2(x - 1, y - 1, w + 2, 14), Color("1b1f2a"))
		draw_rect(Rect2(x, y, w, 12), Color("fffdf7"))
		draw_rect(Rect2(x + 2, y + 2, 9, 8), Color("f59e0b"))
		SideScene.text(self, x + 4, y + 9, "E", Color("1b1f2a"))
		SideScene.text(self, x + 14, y + 9, txt.substr(3), Color("1b1f2a"))
		draw_rect(Rect2(round(float(sp["x"])) - 2, y + 12, 5, 2), Color("1b1f2a"))


class RainLayer:
	extends Node2D
	var scene: SideScene
	var drops: Array = []

	func _process(delta: float) -> void:
		if not visible:
			return
		var vs: Vector2 = Vector2(scene.vp.size)
		while drops.size() < 230:
			drops.append(Vector2(randf() * (vs.x + 60.0), randf() * vs.y))
		for i in drops.size():
			var d: Vector2 = drops[i]
			d += Vector2(-60.0, 260.0) * delta
			if d.y > vs.y or d.x < -10.0:
				d = Vector2(randf() * (vs.x + 60.0), -6.0)
			drops[i] = d
		queue_redraw()

	func _draw() -> void:
		for d in drops:
			draw_line(Vector2(round(d.x), round(d.y)), Vector2(round(d.x) - 2, round(d.y) + 6), Color(0.78, 0.85, 0.98, 0.6))
