class_name Props
extends RefCounted
## Peças 3D e materiais feitos em código.

static var _cache: Dictionary = {}


static func mat(c: Color, rough: float = 0.8, metal: float = 0.0) -> StandardMaterial3D:
	var key: String = "m%s_%.2f_%.2f" % [c.to_html(), rough, metal]
	if _cache.has(key):
		return _cache[key]
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.albedo_color = c
	m.roughness = rough
	m.metallic = metal
	_cache[key] = m
	return m


static func glow(c: Color, energy: float = 2.0) -> StandardMaterial3D:
	var key: String = "g%s_%.2f" % [c.to_html(), energy]
	if _cache.has(key):
		return _cache[key]
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.albedo_color = c
	m.emission_enabled = true
	m.emission = c
	m.emission_energy_multiplier = energy
	_cache[key] = m
	return m


static func glass() -> StandardMaterial3D:
	if _cache.has("glass"):
		return _cache["glass"]
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = Color(0.75, 0.88, 0.95, 0.16)
	m.roughness = 0.05
	m.metallic = 0.2
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	_cache["glass"] = m
	return m


static func _noise_tex(freq: float, grad: Gradient, w: int = 512, h: int = 512, seed: int = 1, cellular: bool = false, normal: bool = false, bump: float = 2.0) -> NoiseTexture2D:
	var n: FastNoiseLite = FastNoiseLite.new()
	n.seed = seed
	n.frequency = freq
	if cellular:
		n.noise_type = FastNoiseLite.TYPE_CELLULAR
	else:
		n.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
		n.fractal_octaves = 4
	var t: NoiseTexture2D = NoiseTexture2D.new()
	t.width = w
	t.height = h
	t.seamless = true
	t.noise = n
	if grad:
		t.color_ramp = grad
	if normal:
		t.as_normal_map = true
		t.bump_strength = bump
	return t


static func _grad(a: Color, b: Color) -> Gradient:
	var g: Gradient = Gradient.new()
	g.set_color(0, a)
	g.set_color(1, b)
	return g


## Madeira com veio esticado
static func wood(c: Color, scale: Vector3 = Vector3(1, 1, 1)) -> StandardMaterial3D:
	var key: String = "w" + c.to_html() + str(scale)
	if _cache.has(key):
		return _cache[key]
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.albedo_texture = _noise_tex(0.02, _grad(c.darkened(0.22), c.lightened(0.08)), 256, 512, 7)
	m.normal_enabled = true
	m.normal_texture = _noise_tex(0.03, null, 256, 512, 9, false, true, 1.2)
	m.normal_scale = 0.35
	m.roughness = 0.55
	m.uv1_scale = Vector3(1.0 * scale.x, 0.15 * scale.y, 1)
	m.uv1_triplanar = true
	m.uv1_world_triplanar = false
	_cache[key] = m
	return m


## Tecido / carpete / parede com textura fina
static func rough_surface(c: Color, grain: float = 0.12, freq: float = 0.25, uv: float = 2.0, rough: float = 0.95) -> StandardMaterial3D:
	var key: String = "r%s_%.2f_%.2f_%.2f" % [c.to_html(), grain, freq, uv]
	if _cache.has(key):
		return _cache[key]
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.albedo_texture = _noise_tex(freq, _grad(c.darkened(grain), c.lightened(grain * 0.6)), 256, 256, 3)
	m.normal_enabled = true
	m.normal_texture = _noise_tex(freq * 1.6, null, 256, 256, 5, false, true, 1.5)
	m.normal_scale = 0.5
	m.roughness = rough
	m.uv1_triplanar = true
	m.uv1_world_triplanar = true
	m.uv1_scale = Vector3(uv, uv, uv)
	_cache[key] = m
	return m


static func shader_mat(path: String, params: Dictionary = {}) -> ShaderMaterial:
	var m: ShaderMaterial = ShaderMaterial.new()
	m.shader = load(path)
	for k in params:
		m.set_shader_parameter(k, params[k])
	return m


# ---------------------------------------------------------------- malhas

static func box(parent: Node3D, size: Vector3, pos: Vector3, m: Material, rot_y: float = 0.0, shadows: bool = true) -> MeshInstance3D:
	var mi: MeshInstance3D = MeshInstance3D.new()
	var bm: BoxMesh = BoxMesh.new()
	bm.size = size
	mi.mesh = bm
	mi.material_override = m
	mi.position = pos
	mi.rotation.y = rot_y
	if not shadows:
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(mi)
	return mi


static func cyl(parent: Node3D, r_top: float, r_bot: float, h: float, pos: Vector3, m: Material, seg: int = 24) -> MeshInstance3D:
	var mi: MeshInstance3D = MeshInstance3D.new()
	var cm: CylinderMesh = CylinderMesh.new()
	cm.top_radius = r_top
	cm.bottom_radius = r_bot
	cm.height = h
	cm.radial_segments = seg
	cm.rings = 1
	mi.mesh = cm
	mi.material_override = m
	mi.position = pos
	parent.add_child(mi)
	return mi


static func sphere(parent: Node3D, r: float, pos: Vector3, m: Material, scale: Vector3 = Vector3.ONE) -> MeshInstance3D:
	var mi: MeshInstance3D = MeshInstance3D.new()
	var sm: SphereMesh = SphereMesh.new()
	sm.radius = r
	sm.height = r * 2.0
	sm.radial_segments = 20
	sm.rings = 10
	mi.mesh = sm
	mi.material_override = m
	mi.position = pos
	mi.scale = scale
	parent.add_child(mi)
	return mi


static func capsule(parent: Node3D, r: float, h: float, pos: Vector3, m: Material) -> MeshInstance3D:
	var mi: MeshInstance3D = MeshInstance3D.new()
	var cm: CapsuleMesh = CapsuleMesh.new()
	cm.radius = r
	cm.height = h
	mi.mesh = cm
	mi.material_override = m
	mi.position = pos
	parent.add_child(mi)
	return mi


static func torus(parent: Node3D, inner: float, outer: float, pos: Vector3, m: Material) -> MeshInstance3D:
	var mi: MeshInstance3D = MeshInstance3D.new()
	var tm: TorusMesh = TorusMesh.new()
	tm.inner_radius = inner
	tm.outer_radius = outer
	mi.mesh = tm
	mi.material_override = m
	mi.position = pos
	parent.add_child(mi)
	return mi


static func quad(parent: Node3D, size: Vector2, pos: Vector3, m: Material, rot: Vector3 = Vector3.ZERO) -> MeshInstance3D:
	var mi: MeshInstance3D = MeshInstance3D.new()
	var qm: QuadMesh = QuadMesh.new()
	qm.size = size
	mi.mesh = qm
	mi.material_override = m
	mi.position = pos
	mi.rotation = rot
	parent.add_child(mi)
	return mi


static func label(parent: Node3D, text: String, pos: Vector3, size: int, c: Color, font: Font, rot: Vector3 = Vector3.ZERO, width: float = 0.0) -> Label3D:
	var l: Label3D = Label3D.new()
	l.text = text
	l.font = font
	l.font_size = size
	l.pixel_size = 0.001
	l.modulate = c
	l.outline_size = 0
	l.position = pos
	l.rotation = rot
	l.shaded = true
	l.double_sided = false
	if width > 0.0:
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.width = width
	parent.add_child(l)
	return l


static func node(parent: Node3D, pos: Vector3 = Vector3.ZERO, rot_y: float = 0.0) -> Node3D:
	var n: Node3D = Node3D.new()
	n.position = pos
	n.rotation.y = rot_y
	parent.add_child(n)
	return n


# ---------------------------------------------------------------- móveis

static func desk(parent: Node3D, pos: Vector3, rot_y: float, w: float = 1.5, d: float = 0.75, top: Material = null, legs_c: Color = Color("2b2f36")) -> Node3D:
	var n: Node3D = node(parent, pos, rot_y)
	var tm: Material = top if top else wood(Color("a77a52"))
	box(n, Vector3(w, 0.035, d), Vector3(0, 0.74, 0), tm)
	var lm: Material = mat(legs_c, 0.4, 0.6)
	for sx in [-1, 1]:
		box(n, Vector3(0.05, 0.72, d - 0.08), Vector3(sx * (w / 2 - 0.06), 0.36, 0), lm)
		box(n, Vector3(0.05, 0.05, d - 0.08), Vector3(sx * (w / 2 - 0.06), 0.03, 0), lm)
	box(n, Vector3(w - 0.14, 0.32, 0.018), Vector3(0, 0.55, -d / 2 + 0.05), mat(legs_c.lightened(0.15), 0.7))
	return n


static func chair(parent: Node3D, pos: Vector3, rot_y: float, c: Color = Color("2d3340")) -> Node3D:
	var n: Node3D = node(parent, pos, rot_y)
	var fab: Material = rough_surface(c, 0.15, 0.6, 6.0)
	var met: Material = mat(Color("1f2328"), 0.35, 0.8)
	box(n, Vector3(0.48, 0.08, 0.46), Vector3(0, 0.47, 0), fab)
	box(n, Vector3(0.46, 0.55, 0.07), Vector3(0, 0.82, 0.22), fab).rotation.x = -0.12
	cyl(n, 0.025, 0.025, 0.36, Vector3(0, 0.27, 0), met, 10)
	for i in 5:
		var a: float = TAU * i / 5.0
		var leg: MeshInstance3D = box(n, Vector3(0.04, 0.03, 0.3), Vector3(sin(a) * 0.15, 0.07, cos(a) * 0.15), met)
		leg.rotation.y = a
		sphere(n, 0.028, Vector3(sin(a) * 0.29, 0.03, cos(a) * 0.29), mat(Color("111"), 0.5))
	for sx in [-1, 1]:
		box(n, Vector3(0.05, 0.03, 0.28), Vector3(sx * 0.27, 0.66, 0.02), met)
		box(n, Vector3(0.025, 0.18, 0.025), Vector3(sx * 0.27, 0.57, 0.1), met)
	return n


static func monitor(parent: Node3D, pos: Vector3, rot_y: float, screen: Material, w: float = 0.62, h: float = 0.36) -> Node3D:
	var n: Node3D = node(parent, pos, rot_y)
	var body: Material = mat(Color("17191d"), 0.35, 0.2)
	box(n, Vector3(w, h, 0.03), Vector3(0, 0.2 + h / 2, 0), body)
	var s: MeshInstance3D = quad(n, Vector2(w - 0.03, h - 0.03), Vector3(0, 0.2 + h / 2, 0.0155), screen)
	s.name = "Screen"
	box(n, Vector3(0.05, 0.2, 0.04), Vector3(0, 0.12, -0.04), body)
	box(n, Vector3(0.24, 0.015, 0.17), Vector3(0, 0.0075, -0.02), body)
	return n


static func keyboard(parent: Node3D, pos: Vector3, rot_y: float = 0.0) -> Node3D:
	var n: Node3D = node(parent, pos, rot_y)
	box(n, Vector3(0.44, 0.018, 0.15), Vector3(0, 0.009, 0), mat(Color("23262c"), 0.5, 0.3))
	var mm: MultiMesh = MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	var km: BoxMesh = BoxMesh.new()
	km.size = Vector3(0.024, 0.01, 0.024)
	mm.mesh = km
	mm.instance_count = 15 * 5
	var i: int = 0
	for row in 5:
		for col in 15:
			mm.set_instance_transform(i, Transform3D(Basis(), Vector3(-0.196 + col * 0.028, 0.022, -0.056 + row * 0.028)))
			i += 1
	var mmi: MultiMeshInstance3D = MultiMeshInstance3D.new()
	mmi.multimesh = mm
	mmi.material_override = mat(Color("3a3f48"), 0.6)
	n.add_child(mmi)
	# mouse
	var mo: MeshInstance3D = sphere(n, 0.035, Vector3(0.32, 0.015, 0.02), mat(Color("2a2d33"), 0.35), Vector3(0.9, 0.45, 1.4))
	mo.name = "Mouse"
	box(n, Vector3(0.22, 0.003, 0.2), Vector3(0.32, 0.0015, 0.02), mat(Color("30343c"), 0.9))
	return n


static func mug(parent: Node3D, pos: Vector3, c: Color) -> Node3D:
	var n: Node3D = node(parent, pos)
	var m: Material = mat(c, 0.25)
	cyl(n, 0.04, 0.036, 0.1, Vector3(0, 0.05, 0), m, 20)
	cyl(n, 0.034, 0.034, 0.005, Vector3(0, 0.092, 0), mat(Color("3b2416"), 0.2), 16)
	var t: MeshInstance3D = torus(n, 0.018, 0.028, Vector3(0.045, 0.055, 0), m)
	t.rotation.x = PI / 2
	return n


static func plant(parent: Node3D, pos: Vector3, scale: float = 1.0, pot_c: Color = Color("c7c2b8"), seed: int = 0) -> Node3D:
	var n: Node3D = node(parent, pos)
	n.scale = Vector3.ONE * scale
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = seed + 17
	cyl(n, 0.17, 0.13, 0.34, Vector3(0, 0.17, 0), rough_surface(pot_c, 0.08, 0.5, 4.0, 0.7), 28)
	cyl(n, 0.155, 0.155, 0.02, Vector3(0, 0.33, 0), mat(Color("3b2a1e"), 1.0), 20)
	var leaf_mats: Array = [mat(Color("2f6b3a"), 0.6), mat(Color("3d8448"), 0.6), mat(Color("275a31"), 0.6), mat(Color("4a9a55"), 0.55)]
	for i in 26:
		var a: float = rng.randf() * TAU
		var tilt: float = rng.randf_range(0.25, 1.1)
		var len: float = rng.randf_range(0.28, 0.5)
		var stem: Node3D = node(n, Vector3(0, 0.33, 0), a)
		var leaf: MeshInstance3D = sphere(stem, 0.5, Vector3(0, len * 0.5, 0), leaf_mats[i % 4], Vector3(0.09, len, 0.025))
		stem.rotation.x = tilt
		leaf.rotation.y = rng.randf_range(-0.4, 0.4)
	return n


static func shelf(parent: Node3D, pos: Vector3, rot_y: float, w: float, h: float, levels: int, wm: Material) -> Node3D:
	var n: Node3D = node(parent, pos, rot_y)
	for sx in [-1, 1]:
		box(n, Vector3(0.03, h, 0.34), Vector3(sx * w / 2, h / 2, 0), wm)
	box(n, Vector3(w, h, 0.015), Vector3(0, h / 2, -0.165), wm)
	for i in levels + 1:
		box(n, Vector3(w, 0.03, 0.34), Vector3(0, 0.05 + i * (h - 0.08) / levels, 0), wm)
	return n


static func books(parent: Node3D, pos: Vector3, w: float, rng: RandomNumberGenerator) -> void:
	var x: float = -w / 2
	var cols: Array = [Color("8c2f39"), Color("2f4f7f"), Color("e0c36b"), Color("3b6e57"), Color("d9d4c7"), Color("5b3a66"), Color("c46b2e"), Color("22313f")]
	while x < w / 2 - 0.04:
		var bw: float = rng.randf_range(0.025, 0.05)
		var bh: float = rng.randf_range(0.2, 0.29)
		var b: MeshInstance3D = box(parent, Vector3(bw, bh, rng.randf_range(0.17, 0.23)), pos + Vector3(x + bw / 2, bh / 2, 0), rough_surface(cols[rng.randi() % cols.size()], 0.1, 0.9, 8.0, 0.7))
		if rng.randf() < 0.08:
			b.rotation.z = 0.25
			x += 0.05
		x += bw + 0.002
		if rng.randf() < 0.1:
			x += rng.randf_range(0.05, 0.15)


static func cardboard(parent: Node3D, pos: Vector3, size: Vector3, rot_y: float = 0.0) -> MeshInstance3D:
	var b: MeshInstance3D = box(parent, size, pos + Vector3(0, size.y / 2, 0), rough_surface(Color("b88b5a"), 0.12, 0.9, 6.0, 0.9), rot_y)
	box(b, Vector3(size.x + 0.002, 0.003, 0.06), Vector3(0, size.y / 2, 0), mat(Color("c9b28a"), 0.4))
	return b


static func ceiling_panel(parent: Node3D, pos: Vector3, size: Vector2) -> void:
	box(parent, Vector3(size.x + 0.04, 0.03, size.y + 0.04), pos + Vector3(0, 0.01, 0), mat(Color("d9dade"), 0.5, 0.3), 0.0, false)
	box(parent, Vector3(size.x, 0.012, size.y), pos - Vector3(0, 0.008, 0), glow(Color("fff6e8"), 3.0), 0.0, false)


static func wall_clock(parent: Node3D, pos: Vector3, rot_y: float) -> Node3D:
	var n: Node3D = node(parent, pos, rot_y)
	var face: MeshInstance3D = cyl(n, 0.16, 0.16, 0.03, Vector3.ZERO, mat(Color("f4f1ea"), 0.6), 32)
	face.rotation.x = PI / 2
	var rim: MeshInstance3D = torus(n, 0.155, 0.175, Vector3(0, 0, 0.0), mat(Color("23262c"), 0.4, 0.4))
	rim.rotation.x = PI / 2
	for i in 12:
		var a: float = TAU * i / 12.0
		var tick: MeshInstance3D = box(n, Vector3(0.008, 0.025 if i % 3 == 0 else 0.014, 0.004), Vector3(sin(a) * 0.13, cos(a) * 0.13, 0.017), mat(Color("23262c")))
		tick.rotation.z = -a
	var hh: Node3D = node(n, Vector3(0, 0, 0.02))
	hh.name = "H"
	box(hh, Vector3(0.012, 0.08, 0.004), Vector3(0, 0.035, 0), mat(Color("111")))
	var mh: Node3D = node(n, Vector3(0, 0, 0.024))
	mh.name = "M"
	box(mh, Vector3(0.008, 0.115, 0.004), Vector3(0, 0.05, 0), mat(Color("111")))
	return n


static func water_cooler(parent: Node3D, pos: Vector3, rot_y: float) -> Node3D:
	var n: Node3D = node(parent, pos, rot_y)
	box(n, Vector3(0.32, 0.95, 0.32), Vector3(0, 0.475, 0), mat(Color("e9ecef"), 0.4))
	box(n, Vector3(0.2, 0.12, 0.02), Vector3(0, 0.72, 0.165), mat(Color("4b5563"), 0.4))
	var bottle: MeshInstance3D = cyl(n, 0.14, 0.14, 0.42, Vector3(0, 1.17, 0), _water(), 28)
	bottle.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	sphere(n, 0.14, Vector3(0, 1.38, 0), _water(), Vector3(1, 0.3, 1))
	return n


static func _water() -> StandardMaterial3D:
	if _cache.has("water"):
		return _cache["water"]
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = Color(0.55, 0.78, 0.95, 0.45)
	m.roughness = 0.05
	m.metallic = 0.1
	_cache["water"] = m
	return m


static func window_frame(parent: Node3D, pos: Vector3, rot_y: float, w: float, h: float, frame_c: Color = Color("2a2e35"), mullions: int = 2) -> Node3D:
	var n: Node3D = node(parent, pos, rot_y)
	var fm: Material = mat(frame_c, 0.4, 0.6)
	box(n, Vector3(w, 0.05, 0.08), Vector3(0, -h / 2, 0), fm)
	box(n, Vector3(w, 0.05, 0.08), Vector3(0, h / 2, 0), fm)
	for i in mullions + 1:
		var x: float = -w / 2 + w * i / float(mullions)
		box(n, Vector3(0.05, h, 0.08), Vector3(x, 0, 0), fm)
	quad(n, Vector2(w, h), Vector3(0, 0, 0), glass())
	return n


static func door(parent: Node3D, pos: Vector3, rot_y: float, c: Color) -> Node3D:
	# devolve o nó da folha (gira em Y)
	var n: Node3D = node(parent, pos, rot_y)
	var fm: Material = mat(Color("e4e0d8"), 0.6)
	box(n, Vector3(0.08, 2.12, 0.14), Vector3(-0.5, 1.06, 0), fm)
	box(n, Vector3(0.08, 2.12, 0.14), Vector3(0.5, 1.06, 0), fm)
	box(n, Vector3(1.08, 0.08, 0.14), Vector3(0, 2.14, 0), fm)
	var hinge: Node3D = node(n, Vector3(-0.46, 0, 0))
	hinge.name = "Hinge"
	box(hinge, Vector3(0.9, 2.08, 0.045), Vector3(0.45, 1.04, 0), wood(c))
	sphere(hinge, 0.03, Vector3(0.82, 1.02, 0.05), mat(Color("c9a227"), 0.25, 0.9))
	sphere(hinge, 0.03, Vector3(0.82, 1.02, -0.05), mat(Color("c9a227"), 0.25, 0.9))
	return n


static func sticky(parent: Node3D, pos: Vector3, rot: Vector3, c: Color, text: String, font: Font) -> Node3D:
	var n: Node3D = Node3D.new()
	n.position = pos
	n.rotation = rot
	parent.add_child(n)
	box(n, Vector3(0.075, 0.075, 0.002), Vector3.ZERO, mat(c, 0.9), 0.0, false)
	var l: Label3D = label(n, text, Vector3(0, 0, 0.0016), 22, Color("333"), font, Vector3.ZERO, 64.0)
	l.pixel_size = 0.001
	return n
