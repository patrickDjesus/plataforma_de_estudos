extends "res://wkit.gd"

# Pessoa montada em código, com animação feita à mão: andar, girar parada,
# acenar, falar gesticulando, beber água e olhar para o jogador.

static var fab_tex: ImageTexture = null

var who: String = ""
var info: Dictionary = {}
var hips: Node3D
var spine: Node3D
var neck: Node3D
var head: Node3D
var sh_l: Node3D
var sh_r: Node3D
var el_l: Node3D
var el_r: Node3D
var wr_l: Node3D
var wr_r: Node3D
var hip_l: Node3D
var hip_r: Node3D
var kn_l: Node3D
var kn_r: Node3D
var ft_l: Node3D
var ft_r: Node3D
var mouth: Node3D
var eyes: Array = []
var cup: Node3D
var path: Array = []
var on_done: Callable = Callable()
var state: String = "idle"
var st_t: float = 0.0
var st_len: float = 0.0
var yaw: float = 0.0
var target_yaw: float = 0.0
var speed: float = 1.15
var phase: float = 0.0
var walk_amt: float = 0.0
var turn_amt: float = 0.0
var wave_amt: float = 0.0
var talk_amt: float = 0.0
var drink_amt: float = 0.0
var look_amt: float = 0.0
var talking: bool = false
var look_cam: bool = false
var cam: Camera3D = null
var tt: float = 0.0
var blink_t: float = 2.0
var hip_base: float = 0.95
var seed_off: float = 0.0

static func _fabric() -> ImageTexture:
	if fab_tex != null:
		return fab_tex
	var img: Image = Image.create(64, 64, false, Image.FORMAT_RGB8)
	var n: FastNoiseLite = FastNoiseLite.new()
	n.seed = 3
	n.frequency = 0.3
	for y in range(64):
		for x in range(64):
			var w: float = 0.92 + 0.05 * float((x + y) % 2) + n.get_noise_2d(float(x), float(y)) * 0.05
			img.set_pixel(x, y, Color(w, w, w))
	img.generate_mipmaps()
	fab_tex = ImageTexture.create_from_image(img)
	return fab_tex

func _fab(c: Color) -> StandardMaterial3D:
	var m: StandardMaterial3D = _mat(c, 0.92, 0.0, _fabric())
	m.uv1_scale = Vector3(5, 5, 1)
	return m

func _node(p: Node3D, pos: Vector3) -> Node3D:
	var n: Node3D = Node3D.new()
	n.position = pos
	p.add_child(n)
	return n

func setup(n: String, d: Dictionary) -> void:
	who = n
	info = d
	seed_off = float(n.length()) * 1.7 + float(n.unicode_at(0)) * 0.1
	_build()

func _build() -> void:
	var tall: float = info["tall"]
	scale = Vector3(tall, tall, tall)
	var girl: bool = info["girl"]
	var suit: bool = info["style"] == "social"
	var skin: StandardMaterial3D = _mat(info["skin"], 0.55)
	var shirt: StandardMaterial3D = _fab(info["shirt"])
	var pants: StandardMaterial3D = _fab(info["pants"])
	var hair: StandardMaterial3D = _mat(info["hair"], 0.7)
	var shoe: StandardMaterial3D = _mat(Color(0.09, 0.08, 0.08), 0.35)
	var fore: StandardMaterial3D = skin if bool(info["short"]) else shirt
	var grad: GradientTexture2D = GradientTexture2D.new()
	var g: Gradient = Gradient.new()
	g.set_color(0, Color(0, 0, 0, 1))
	g.set_color(1, Color(0, 0, 0, 0))
	grad.gradient = g
	grad.fill = GradientTexture2D.FILL_RADIAL
	grad.fill_from = Vector2(0.5, 0.5)
	grad.fill_to = Vector2(1.0, 0.5)
	_quad(self, Vector2(0.75, 0.75), Vector3(0, 0.008, 0), _shade_mat(grad, 0.5), Vector3(-PI * 0.5, 0, 0))
	hips = _node(self, Vector3(0, hip_base, 0))
	_cap(hips, 0.12 if girl else 0.115, 0.34 if girl else 0.32, Vector3(0, 0.0, 0), pants, Vector3(0, 0, PI * 0.5)).scale = Vector3(1, 1, 0.8)
	for side in [1, -1]:
		var sx: float = 0.092 * float(side)
		var hp: Node3D = _node(hips, Vector3(sx, -0.02, 0))
		_cap(hp, 0.07, 0.5, Vector3(0, -0.22, 0), pants)
		var kn: Node3D = _node(hp, Vector3(0, -0.45, 0))
		_cap(kn, 0.056, 0.48, Vector3(0, -0.2, 0), pants)
		var ft: Node3D = _node(kn, Vector3(0, -0.44, 0))
		_box(ft, Vector3(0.09, 0.065, 0.22), Vector3(0, -0.035, 0.04), shoe)
		_sph(ft, 0.046, Vector3(0, -0.04, 0.14), shoe, Vector3(1.0, 0.72, 1.0))
		if side == 1:
			hip_l = hp
			kn_l = kn
			ft_l = ft
		else:
			hip_r = hp
			kn_r = kn
			ft_r = ft
	spine = _node(hips, Vector3(0, 0.06, 0))
	var tor: MeshInstance3D = _cyl(spine, 0.18 if girl else 0.2, 0.15 if girl else 0.165, 0.46, Vector3(0, 0.22, 0), shirt)
	tor.scale = Vector3(1, 1, 0.62)
	_cap(spine, 0.08, 0.38 if girl else 0.42, Vector3(0, 0.41, 0), shirt, Vector3(0, 0, PI * 0.5)).scale = Vector3(1, 1, 0.78)
	if girl:
		_sph(spine, 0.06, Vector3(0.055, 0.3, 0.08), shirt, Vector3(1, 0.9, 0.8))
		_sph(spine, 0.06, Vector3(-0.055, 0.3, 0.08), shirt, Vector3(1, 0.9, 0.8))
	if suit:
		var white: StandardMaterial3D = _mat(Color(0.95, 0.95, 0.96), 0.8)
		_box(spine, Vector3(0.09, 0.2, 0.02), Vector3(0, 0.36, 0.105), white, Vector3(-0.15, 0, 0))
		_box(spine, Vector3(0.035, 0.26, 0.012), Vector3(0, 0.3, 0.12), _mat(Color(0.55, 0.12, 0.15), 0.6), Vector3(-0.1, 0, 0))
	else:
		_cyl(spine, 0.06, 0.075, 0.05, Vector3(0, 0.46, 0), shirt)
	neck = _node(spine, Vector3(0, 0.47, 0))
	_cyl(neck, 0.046, 0.05, 0.12, Vector3(0, 0.04, 0), skin)
	head = _node(neck, Vector3(0, 0.08, 0.005))
	_sph(head, 0.105, Vector3(0, 0.105, 0), skin, Vector3(0.92, 1.08, 1.0))
	_sph(head, 0.08, Vector3(0, 0.05, 0.025), skin, Vector3(1.0, 0.9, 1.0))
	var eye_m: StandardMaterial3D = _mat(Color(0.1, 0.07, 0.06), 0.15)
	for ex in [-0.036, 0.036]:
		var e: MeshInstance3D = _sph(head, 0.0125, Vector3(float(ex), 0.112, 0.092), eye_m, Vector3(1, 1, 0.6))
		eyes.append(e)
		_box(head, Vector3(0.036, 0.008, 0.012), Vector3(float(ex), 0.142, 0.094), hair, Vector3(0, 0, 0.1 * signf(float(ex))))
		_sph(head, 0.022, Vector3(float(ex) * 2.75, 0.1, 0.0), skin, Vector3(0.5, 1.0, 0.8))
	_sph(head, 0.016, Vector3(0, 0.088, 0.104), skin, Vector3(0.8, 1.15, 1.0))
	mouth = _node(head, Vector3(0, 0.052, 0.098))
	_box(mouth, Vector3(0.034, 0.006, 0.008), Vector3.ZERO, _mat(Color(0.55, 0.25, 0.25), 0.6))
	var style: String = info["style"]
	_sph(head, 0.113, Vector3(0, 0.132, -0.018), hair, Vector3(0.97, 0.86 if style != "longo" else 0.9, 1.02))
	if style == "coque":
		_sph(head, 0.05, Vector3(0, 0.2, -0.09), hair)
	elif style == "longo":
		_sph(head, 0.11, Vector3(0, 0.02, -0.06), hair, Vector3(0.95, 1.55, 0.55))
		_cap(head, 0.03, 0.2, Vector3(0.092, 0.06, 0.0), hair)
		_cap(head, 0.03, 0.2, Vector3(-0.092, 0.06, 0.0), hair)
	elif style == "bone":
		var capm: StandardMaterial3D = _fab(Color(0.12, 0.16, 0.3))
		_sph(head, 0.118, Vector3(0, 0.15, -0.01), capm, Vector3(1.0, 0.72, 1.04))
		_box(head, Vector3(0.15, 0.012, 0.1), Vector3(0, 0.162, 0.115), capm, Vector3(-0.15, 0, 0))
	var sw: float = 0.18 if girl else 0.2
	for side in [1, -1]:
		var s: Node3D = _node(spine, Vector3(sw * float(side), 0.41, 0))
		_sph(s, 0.068, Vector3.ZERO, shirt)
		_cap(s, 0.048, 0.32, Vector3(0, -0.13, 0), shirt)
		var e2: Node3D = _node(s, Vector3(0, -0.28, 0))
		_cap(e2, 0.04, 0.29, Vector3(0, -0.12, 0), fore)
		var w: Node3D = _node(e2, Vector3(0, -0.255, 0))
		_box(w, Vector3(0.026, 0.07, 0.06), Vector3(0, -0.04, 0), skin)
		_cap(w, 0.012, 0.05, Vector3(0, -0.03, 0.035), skin, Vector3(-0.5, 0, 0))
		if side == 1:
			sh_l = s
			el_l = e2
			wr_l = w
		else:
			sh_r = s
			el_r = e2
			wr_r = w
	cup = _node(wr_r, Vector3(0, -0.07, 0.035))
	_cyl(cup, 0.032, 0.026, 0.09, Vector3.ZERO, _mat(Color(0.95, 0.96, 0.98), 0.6))
	cup.visible = false

func reset() -> void:
	visible = false
	state = "idle"
	path = []
	on_done = Callable()
	talking = false
	look_cam = false
	cup.visible = false
	walk_amt = 0.0
	wave_amt = 0.0
	talk_amt = 0.0
	drink_amt = 0.0

func go(pts: Array, cb: Callable) -> void:
	path = pts.duplicate()
	on_done = cb
	visible = true
	_leg()

func face(y: float, cb: Callable) -> void:
	target_yaw = y
	on_done = cb
	state = "face"

func wave(sec: float, cb: Callable) -> void:
	state = "wave"
	st_t = 0.0
	st_len = sec
	on_done = cb

func drink(sec: float, cb: Callable) -> void:
	cup.visible = true
	state = "drink"
	st_t = 0.0
	st_len = sec
	on_done = cb

func _finish() -> void:
	state = "idle"
	var c: Callable = on_done
	on_done = Callable()
	if c.is_valid():
		c.call()

func _leg() -> void:
	if path.is_empty():
		_finish()
		return
	var p: Vector3 = path[0]
	var d: Vector3 = p - position
	d.y = 0.0
	if d.length() < 0.03:
		path.pop_front()
		_leg()
		return
	target_yaw = atan2(d.x, d.z)
	if absf(wrapf(target_yaw - yaw, -PI, PI)) > 0.7:
		state = "turn"
	else:
		state = "walk"

func _approach(a: float, b: float, step: float) -> float:
	var d: float = wrapf(b - a, -PI, PI)
	if absf(d) <= step:
		return b
	return a + signf(d) * step

func _process(dt: float) -> void:
	if not visible:
		return
	tt += dt
	st_t += dt
	if state == "walk":
		var p: Vector3 = path[0]
		var d: Vector3 = p - position
		d.y = 0.0
		var dist: float = d.length()
		target_yaw = atan2(d.x, d.z)
		yaw = _approach(yaw, target_yaw, dt * 4.0)
		var step: float = speed * dt * (0.35 + 0.65 * walk_amt)
		phase += dt * TAU * 0.9 * (0.4 + 0.6 * walk_amt)
		if dist <= step:
			position = Vector3(p.x, 0.0, p.z)
			path.pop_front()
			if path.is_empty():
				_finish()
			else:
				_leg()
		else:
			position += d / dist * step
	elif state == "turn" or state == "face":
		yaw = _approach(yaw, target_yaw, dt * 3.0)
		phase += dt * 5.0
		if absf(wrapf(target_yaw - yaw, -PI, PI)) < 0.02:
			if state == "turn":
				state = "walk"
			else:
				_finish()
	elif state == "wave" or state == "drink":
		if st_t >= st_len:
			_finish()
	walk_amt = move_toward(walk_amt, 1.0 if state == "walk" else 0.0, dt * 4.0)
	turn_amt = move_toward(turn_amt, 1.0 if (state == "turn" or state == "face") else 0.0, dt * 6.0)
	wave_amt = move_toward(wave_amt, 1.0 if state == "wave" else 0.0, dt * 4.0)
	talk_amt = move_toward(talk_amt, 1.0 if talking else 0.0, dt * 3.0)
	var dk: bool = state == "drink" and st_t > 0.35 and st_t < st_len - 0.45
	drink_amt = move_toward(drink_amt, 1.0 if dk else 0.0, dt * 2.5)
	look_amt = move_toward(look_amt, 1.0 if look_cam else 0.0, dt * 2.0)
	rotation.y = yaw
	_pose(dt)

func _pose(dt: float) -> void:
	var w: float = walk_amt
	var s: float = sin(phase)
	var c: float = cos(phase)
	var mv: float = w + 0.35 * turn_amt
	var amp: float = 0.42 * w + 0.12 * turn_amt
	hip_l.rotation.x = -s * amp
	hip_r.rotation.x = s * amp
	kn_l.rotation.x = (0.06 + 0.62 * maxf(0.0, c)) * mv + 0.04
	kn_r.rotation.x = (0.06 + 0.62 * maxf(0.0, -c)) * mv + 0.04
	ft_l.rotation.x = -(hip_l.rotation.x + kn_l.rotation.x) * 0.75
	ft_r.rotation.x = -(hip_r.rotation.x + kn_r.rotation.x) * 0.75
	hips.position.y = hip_base + (absf(c) * 0.026 - 0.016) * w
	hips.rotation.z = s * 0.035 * w
	hips.rotation.y = s * 0.07 * w
	var idle: float = 1.0 - w
	hips.position.x = sin(tt * 0.45 + seed_off) * 0.012 * idle
	spine.rotation.y = -s * 0.1 * w
	spine.rotation.x = 0.04 * w + sin(tt * 1.7 + seed_off) * 0.012
	var lx: float = s * 0.36 * w + 0.03
	var rx: float = -s * 0.36 * w + 0.03
	var lz: float = 0.09
	var rz: float = -0.09
	var lex: float = -0.16 - 0.14 * w
	var rex: float = -0.16 - 0.14 * w
	var rez: float = 0.0
	var lwy: float = 0.0
	var rwy: float = 0.0
	if talk_amt > 0.001:
		var k: float = talk_amt
		lx = lerpf(lx, -0.32 + 0.12 * sin(tt * 2.1 + seed_off), k)
		rx = lerpf(rx, -0.38 + 0.14 * sin(tt * 1.6 + 1.3), k)
		lz = lerpf(lz, 0.2, k)
		rz = lerpf(rz, -0.2, k)
		lex = lerpf(lex, -1.15 + 0.3 * sin(tt * 3.0 + seed_off), k)
		rex = lerpf(rex, -1.25 + 0.32 * sin(tt * 2.6 + 2.0), k)
		lwy = lerpf(lwy, -1.2, k)
		rwy = lerpf(rwy, 1.2, k)
	if wave_amt > 0.001:
		var k2: float = wave_amt
		rz = lerpf(rz, -1.9, k2)
		rx = lerpf(rx, -0.2, k2)
		rex = lerpf(rex, 0.0, k2)
		rez = lerpf(rez, -1.1 + 0.4 * sin(tt * 10.0), k2)
		rwy = lerpf(rwy, 1.5, k2)
	if cup.visible:
		rex = lerpf(-1.35, -2.15, drink_amt)
		rx = lerpf(-0.12 - s * 0.06 * w, -0.6, drink_amt)
		rz = lerpf(-0.12, -0.15, drink_amt)
		cup.global_basis = Basis(Vector3.RIGHT, -0.5 * drink_amt).rotated(Vector3.UP, yaw)
	sh_l.rotation = Vector3(lx, 0, lz)
	sh_r.rotation = Vector3(rx, 0, rz)
	el_l.rotation = Vector3(lex, 0, 0)
	el_r.rotation = Vector3(rex, 0, rez)
	wr_l.rotation = Vector3(0, lwy, 0)
	wr_r.rotation = Vector3(0, rwy, 0)
	var hy: float = 0.0
	var hx: float = 0.0
	if look_amt > 0.001 and cam != null:
		var lp: Vector3 = to_local(cam.global_position) - Vector3(0, 1.62, 0)
		hy = clampf(atan2(lp.x, lp.z), -1.0, 1.0)
		hx = clampf(-atan2(lp.y, Vector2(lp.x, lp.z).length()), -0.4, 0.3)
	var nod: float = sin(tt * 4.2) * 0.05 * talk_amt
	head.rotation = Vector3(hx * look_amt + nod - drink_amt * 0.35, hy * look_amt + sin(tt * 0.3 + seed_off) * 0.06 * (1.0 - look_amt), 0.0)
	mouth.scale = Vector3(1.0, 1.0 + (absf(sin(tt * 12.0)) * 2.2 + absf(sin(tt * 7.3))) * talk_amt, 1.0)
	blink_t -= dt
	var ey: float = 1.0
	if blink_t < 0.0:
		ey = 0.15
		if blink_t < -0.12:
			blink_t = 2.5 + randf() * 3.0
	for e in eyes:
		var en: Node3D = e
		en.scale = Vector3(1.0, ey, 0.6)
