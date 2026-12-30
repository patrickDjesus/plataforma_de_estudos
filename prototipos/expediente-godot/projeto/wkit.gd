extends Node3D

# Ferramentas para montar o escritório em código: materiais, peças e texturas.

var rng: RandomNumberGenerator = RandomNumberGenerator.new()
var noise: FastNoiseLite
var t_carpet: ImageTexture
var t_plaster: ImageTexture
var t_ceil: ImageTexture
var t_wood: ImageTexture
var t_wood2: ImageTexture
var t_face: ImageTexture
var t_face_em: ImageTexture
var t_shadow: GradientTexture2D
var t_blob: GradientTexture2D

func _mat(c: Color, rough: float = 0.8, metal: float = 0.0, tex: Texture2D = null, tri: float = 0.0) -> StandardMaterial3D:
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.albedo_color = c
	m.roughness = rough
	m.metallic = metal
	if tex != null:
		m.albedo_texture = tex
		if tri > 0.0:
			m.uv1_triplanar = true
			m.uv1_world_triplanar = true
			m.uv1_scale = Vector3(tri, tri, tri)
	return m

func _glow(c: Color, e: float) -> StandardMaterial3D:
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.albedo_color = c
	m.emission_enabled = true
	m.emission = c
	m.emission_energy_multiplier = e
	return m

func _glass(c: Color) -> StandardMaterial3D:
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = c
	m.roughness = 0.05
	m.metallic = 0.2
	return m

func _mi(p: Node3D, mesh: Mesh, pos: Vector3, m: Material, rot: Vector3, shadow: bool) -> MeshInstance3D:
	var mi: MeshInstance3D = MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = m
	mi.position = pos
	mi.rotation = rot
	if not shadow:
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	p.add_child(mi)
	return mi

func _box(p: Node3D, size: Vector3, pos: Vector3, m: Material, rot: Vector3 = Vector3.ZERO, shadow: bool = true) -> MeshInstance3D:
	var b: BoxMesh = BoxMesh.new()
	b.size = size
	return _mi(p, b, pos, m, rot, shadow)

func _bx(a: Vector3, b: Vector3, m: Material, shadow: bool = true) -> MeshInstance3D:
	return _box(self, (b - a).abs(), (a + b) * 0.5, m, Vector3.ZERO, shadow)

func _cyl(p: Node3D, rt: float, rb: float, h: float, pos: Vector3, m: Material, rot: Vector3 = Vector3.ZERO, sides: int = 24, shadow: bool = true) -> MeshInstance3D:
	var c: CylinderMesh = CylinderMesh.new()
	c.top_radius = rt
	c.bottom_radius = rb
	c.height = h
	c.radial_segments = sides
	c.rings = 1
	return _mi(p, c, pos, m, rot, shadow)

func _sph(p: Node3D, r: float, pos: Vector3, m: Material, sc: Vector3 = Vector3.ONE, shadow: bool = true) -> MeshInstance3D:
	var s: SphereMesh = SphereMesh.new()
	s.radius = r
	s.height = r * 2.0
	s.radial_segments = 24
	s.rings = 12
	var mi: MeshInstance3D = _mi(p, s, pos, m, Vector3.ZERO, shadow)
	mi.scale = sc
	return mi

func _cap(p: Node3D, r: float, h: float, pos: Vector3, m: Material, rot: Vector3 = Vector3.ZERO) -> MeshInstance3D:
	var c: CapsuleMesh = CapsuleMesh.new()
	c.radius = r
	c.height = maxf(h, r * 2.0 + 0.001)
	c.radial_segments = 16
	c.rings = 6
	return _mi(p, c, pos, m, rot, true)

func _quad(p: Node3D, size: Vector2, pos: Vector3, m: Material, rot: Vector3 = Vector3.ZERO) -> MeshInstance3D:
	var q: QuadMesh = QuadMesh.new()
	q.size = size
	return _mi(p, q, pos, m, rot, false)

func _tex(img: Image) -> ImageTexture:
	img.generate_mipmaps()
	return ImageTexture.create_from_image(img)

func _shade_mat(tex: Texture2D, alpha: float) -> StandardMaterial3D:
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_texture = tex
	m.albedo_color = Color(1, 1, 1, alpha)
	return m

# Sombra macia redonda no chão (embaixo de móveis e pessoas).
func _blob(p: Node3D, pos: Vector3, size: Vector2, alpha: float = 0.5) -> MeshInstance3D:
	return _quad(p, size, pos, _shade_mat(t_blob, alpha), Vector3(-PI * 0.5, 0, 0))

func _textures() -> void:
	rng.seed = 20261230
	noise = FastNoiseLite.new()
	noise.seed = 11
	noise.frequency = 0.05
	var img: Image = Image.create(128, 128, false, Image.FORMAT_RGB8)
	for y in range(128):
		for x in range(128):
			var sp: float = noise.get_noise_2d(float(x) * 9.0, float(y) * 9.0)
			var lo: float = noise.get_noise_2d(float(x) * 0.6, float(y) * 0.6)
			var tile: int = (x / 64 + y / 64) % 2
			var v: float = 0.86 + sp * 0.12 + lo * 0.05 + (0.04 if tile == 0 else -0.02)
			if x % 64 == 0 or y % 64 == 0:
				v *= 0.78
			img.set_pixel(x, y, Color(v, v, v))
	t_carpet = _tex(img)
	var pl: Image = Image.create(64, 64, false, Image.FORMAT_RGB8)
	for y in range(64):
		for x in range(64):
			var v2: float = 0.95 + noise.get_noise_2d(float(x) * 3.0, float(y) * 3.0) * 0.035
			pl.set_pixel(x, y, Color(v2, v2, v2))
	t_plaster = _tex(pl)
	var ce: Image = Image.create(128, 128, false, Image.FORMAT_RGB8)
	for y in range(128):
		for x in range(128):
			var v3: float = 0.95 + noise.get_noise_2d(float(x) * 6.0, float(y) * 6.0) * 0.03
			if x % 64 < 2 or y % 64 < 2:
				v3 = 0.72
			ce.set_pixel(x, y, Color(v3, v3, v3))
	t_ceil = _tex(ce)
	t_wood = _wood(Color(0.78, 0.6, 0.42), Color(0.5, 0.33, 0.2), 5)
	t_wood2 = _wood(Color(0.42, 0.3, 0.22), Color(0.22, 0.15, 0.1), 9)
	var fa: Image = Image.create(64, 96, false, Image.FORMAT_RGB8)
	var fe: Image = Image.create(64, 96, false, Image.FORMAT_RGB8)
	fa.fill(Color(0.8, 0.8, 0.82))
	fe.fill(Color(0, 0, 0))
	for fy in range(8):
		for fx in range(8):
			var rx: int = fx * 8 + 1
			var ry: int = fy * 12 + 3
			fa.fill_rect(Rect2i(rx, ry, 6, 7), Color(0.18, 0.22, 0.29))
			if rng.randf() < 0.45:
				var wc: Color = Color(1.0, 0.8, 0.48) if rng.randf() < 0.8 else Color(0.78, 0.9, 1.0)
				fe.fill_rect(Rect2i(rx, ry, 6, 7), wc)
	t_face = _tex(fa)
	t_face_em = _tex(fe)
	t_shadow = GradientTexture2D.new()
	var g: Gradient = Gradient.new()
	g.set_color(0, Color(0, 0, 0, 1))
	g.set_color(1, Color(0, 0, 0, 0))
	t_shadow.gradient = g
	t_shadow.fill_from = Vector2(0.5, 0.0)
	t_shadow.fill_to = Vector2(0.5, 1.0)
	t_shadow.width = 8
	t_shadow.height = 64
	t_blob = GradientTexture2D.new()
	var g2: Gradient = Gradient.new()
	g2.set_color(0, Color(0, 0, 0, 1))
	g2.set_color(1, Color(0, 0, 0, 0))
	t_blob.gradient = g2
	t_blob.fill = GradientTexture2D.FILL_RADIAL
	t_blob.fill_from = Vector2(0.5, 0.5)
	t_blob.fill_to = Vector2(1.0, 0.5)
	t_blob.width = 64
	t_blob.height = 64

func _wood(a: Color, b: Color, sd: int) -> ImageTexture:
	var n: FastNoiseLite = FastNoiseLite.new()
	n.seed = sd
	n.frequency = 0.02
	var img: Image = Image.create(128, 128, false, Image.FORMAT_RGB8)
	for y in range(128):
		for x in range(128):
			var g: float = n.get_noise_2d(float(x) * 0.4, float(y) * 5.0) * 0.5 + 0.5
			var r: float = sin((float(y) + n.get_noise_2d(float(x) * 0.8, float(y) * 0.8) * 22.0) * 0.45) * 0.5 + 0.5
			img.set_pixel(x, y, a.lerp(b, clampf(g * 0.55 + r * 0.45, 0.0, 1.0)))
	return _tex(img)

# Imagem pequena desenhada com retângulos (tela do PC, quadro branco etc.).
func _img(w: int, h: int, bg: Color, rects: Array) -> ImageTexture:
	var img: Image = Image.create(w, h, false, Image.FORMAT_RGB8)
	img.fill(bg)
	for r in rects:
		var a: Array = r
		img.fill_rect(Rect2i(int(a[0]), int(a[1]), int(a[2]), int(a[3])), a[4])
	return _tex(img)

# Escurecido no pé da parede (sombra de canto).
func _edge_shadow(center: Vector3, length: float, yaw: float, alpha: float) -> void:
	_quad(self, Vector2(length, 0.55), center, _shade_mat(t_shadow, alpha), Vector3(-PI * 0.5, yaw, 0))
