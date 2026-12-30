extends "res://room.gd"

# Móveis e objetos: mesa do jogador, monitor, celular, segunda mesa, planta etc.

var mon_mat: StandardMaterial3D
var mon_quad: MeshInstance3D
var phone: Node3D
var phone_screen: MeshInstance3D
var scr_on: StandardMaterial3D
var scr_off: StandardMaterial3D
var badge: Node3D
var badge_lbl: Label3D
var hand: Node3D
var clock_h: Node3D
var clock_m: Node3D

func _screen_tex() -> ImageTexture:
	var r: Array = [[0, 0, 256, 14, Color(0.12, 0.18, 0.3)], [4, 4, 6, 6, Color(0.38, 0.65, 0.98)], [84, 20, 166, 72, Color(0.02, 0.035, 0.07)], [84, 98, 166, 50, Color(0.06, 0.1, 0.17)]]
	for i in range(4):
		r.append([6, 20 + i * 26, 72, 22, Color(0.08, 0.13, 0.22)])
		r.append([10, 38 + i * 26, 30 + i * 9, 3, Color(0.2, 0.8, 0.5) if i < 2 else Color(0.98, 0.7, 0.2)])
	var cols: Array = [Color(0.38, 0.65, 0.98), Color(0.9, 0.92, 0.96), Color(0.53, 0.94, 0.67), Color(0.98, 0.66, 0.83)]
	for k in range(7):
		r.append([92, 26 + k * 9, 20 + (k * 37) % 90, 4, cols[k % 4]])
	for k in range(5):
		r.append([88, 104 + k * 9, 158, 1, Color(0.2, 0.28, 0.4)])
	return _img(256, 154, Color(0.04, 0.07, 0.13), r)

func _desk() -> void:
	var wood: StandardMaterial3D = _mat(Color(1, 1, 1), 0.55, 0.0, t_wood, 0.8)
	var steel: StandardMaterial3D = _mat(Color(0.14, 0.15, 0.17), 0.4, 0.7)
	var dark: StandardMaterial3D = _mat(Color(0.07, 0.075, 0.085), 0.4, 0.3)
	_box(self, Vector3(1.7, 0.035, 0.8), Vector3(0.1, 0.7325, 1.0), wood)
	for lx in [-0.68, 0.88]:
		var x: float = lx
		_box(self, Vector3(0.05, 0.71, 0.05), Vector3(x, 0.355, 0.66), steel)
		_box(self, Vector3(0.05, 0.71, 0.05), Vector3(x, 0.355, 1.34), steel)
		_box(self, Vector3(0.06, 0.03, 0.74), Vector3(x, 0.015, 1.0), steel)
	_box(self, Vector3(1.5, 0.3, 0.02), Vector3(0.1, 0.52, 0.64), steel)
	var drawer: StandardMaterial3D = _mat(Color(0.78, 0.79, 0.8), 0.5, 0.2)
	_box(self, Vector3(0.4, 0.6, 0.55), Vector3(0.6, 0.3, 1.02), drawer)
	for k in range(3):
		_box(self, Vector3(0.12, 0.015, 0.02), Vector3(0.6, 0.48 - float(k) * 0.18, 1.3), steel)
	_blob(self, Vector3(0.1, 0.006, 1.0), Vector2(2.2, 1.3), 0.45)
	# monitor
	var mon: Node3D = Node3D.new()
	mon.position = Vector3(0.1, 0.75, 0.8)
	add_child(mon)
	_cyl(mon, 0.11, 0.12, 0.015, Vector3(0, 0.008, 0.03), dark)
	_box(mon, Vector3(0.05, 0.3, 0.025), Vector3(0, 0.16, 0.0), dark)
	_box(mon, Vector3(0.64, 0.4, 0.03), Vector3(0, 0.33, 0.02), dark)
	mon_mat = StandardMaterial3D.new()
	mon_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mon_mat.albedo_texture = _screen_tex()
	mon_quad = _quad(mon, Vector2(0.6, 0.36), Vector3(0, 0.33, 0.0355), mon_mat)
	_box(mon, Vector3(0.07, 0.07, 0.004), Vector3(0.27, 0.13, 0.037), _mat(Color(1.0, 0.86, 0.3), 0.9), Vector3(0, 0, 0.12))
	var ml: OmniLight3D = OmniLight3D.new()
	ml.position = Vector3(0.1, 1.05, 1.0)
	ml.light_color = Color(0.55, 0.7, 1.0)
	ml.light_energy = 0.25
	ml.omni_range = 1.2
	add_child(ml)
	# teclado, mouse, caneca, papéis, luminária, plantinha
	_box(self, Vector3(0.82, 0.004, 0.34), Vector3(0.12, 0.752, 1.13), _mat(Color(0.12, 0.14, 0.2), 0.8))
	_box(self, Vector3(0.44, 0.02, 0.14), Vector3(0.05, 0.761, 1.12), dark, Vector3(0.04, 0, 0))
	var keys: ImageTexture = _keys_tex()
	_quad(self, Vector2(0.42, 0.125), Vector3(0.05, 0.7715, 1.12), _mat(Color(1, 1, 1), 0.6, 0.0, keys), Vector3(-PI * 0.5 + 0.04, 0, 0))
	_sph(self, 0.03, Vector3(0.42, 0.765, 1.14), dark, Vector3(1.0, 0.55, 1.6))
	var mug: StandardMaterial3D = _mat(Color(0.15, 0.4, 0.85), 0.35)
	_cyl(self, 0.04, 0.038, 0.1, Vector3(-0.48, 0.8, 0.98), mug)
	_cyl(self, 0.034, 0.034, 0.005, Vector3(-0.48, 0.846, 0.98), _mat(Color(0.2, 0.1, 0.05), 0.2))
	var tor: TorusMesh = TorusMesh.new()
	tor.inner_radius = 0.018
	tor.outer_radius = 0.03
	_mi(self, tor, Vector3(-0.44, 0.8, 0.98), mug, Vector3(PI * 0.5, 0, 0), true)
	var paper: StandardMaterial3D = _mat(Color(0.96, 0.96, 0.94), 0.9)
	for k in range(3):
		_box(self, Vector3(0.21, 0.003, 0.297), Vector3(-0.32 + float(k) * 0.01, 0.752 + float(k) * 0.003, 1.15), paper, Vector3(0, 0.3 + float(k) * 0.12, 0))
	_cyl(self, 0.09, 0.1, 0.02, Vector3(-0.62, 0.76, 0.74), dark)
	_cyl(self, 0.012, 0.012, 0.42, Vector3(-0.62, 0.95, 0.74), steel, Vector3(0.0, 0, 0.35))
	_cyl(self, 0.012, 0.012, 0.34, Vector3(-0.52, 1.24, 0.8), steel, Vector3(0.0, 0, -1.0))
	_cyl(self, 0.03, 0.08, 0.13, Vector3(-0.38, 1.27, 0.84), dark, Vector3(0, 0, -0.5))
	_sph(self, 0.025, Vector3(-0.35, 1.21, 0.84), _glow(Color(1.0, 0.9, 0.7), 2.0))
	_plant_small(Vector3(0.78, 0.75, 0.74))

func _keys_tex() -> ImageTexture:
	var r: Array = []
	for row in range(5):
		for col in range(15):
			r.append([2 + col * 8, 2 + row * 8, 6, 6, Color(0.22, 0.23, 0.26)])
	return _img(124, 42, Color(0.08, 0.08, 0.09), r)

func _plant_small(p: Vector3) -> void:
	_cyl(self, 0.06, 0.045, 0.1, p + Vector3(0, 0.05, 0), _mat(Color(0.9, 0.86, 0.8), 0.6))
	var g: StandardMaterial3D = _mat(Color(0.25, 0.55, 0.3), 0.6)
	for i in range(7):
		var a: float = float(i) * 2.4
		_sph(self, 0.045, p + Vector3(cos(a) * 0.03, 0.14 + float(i % 3) * 0.02, sin(a) * 0.03), g, Vector3(0.6, 1.4, 0.6))

func _plant_big(p: Vector3) -> void:
	_cyl(self, 0.24, 0.18, 0.5, p + Vector3(0, 0.25, 0), _mat(Color(0.9, 0.88, 0.84), 0.45))
	_cyl(self, 0.22, 0.22, 0.02, p + Vector3(0, 0.49, 0), _mat(Color(0.2, 0.14, 0.1), 1.0))
	_blob(self, p + Vector3(0, 0.006, 0), Vector2(1.1, 1.1), 0.5)
	var g1: StandardMaterial3D = _mat(Color(0.18, 0.45, 0.24), 0.55)
	var g2: StandardMaterial3D = _mat(Color(0.28, 0.58, 0.3), 0.55)
	var stem: StandardMaterial3D = _mat(Color(0.3, 0.45, 0.22), 0.7)
	for i in range(18):
		var piv: Node3D = Node3D.new()
		piv.position = p + Vector3(0, 0.48, 0)
		piv.rotation = Vector3(rng.randf_range(0.15, 0.85), float(i) * 2.399, 0)
		add_child(piv)
		var ln: float = rng.randf_range(0.45, 1.0)
		_cyl(piv, 0.007, 0.01, ln, Vector3(0, ln * 0.5, 0), stem, Vector3.ZERO, 6)
		var lf: Node3D = Node3D.new()
		lf.position = Vector3(0, ln, 0)
		lf.rotation = Vector3(rng.randf_range(0.6, 1.3), 0, 0)
		piv.add_child(lf)
		_sph(lf, 0.5, Vector3(0, 0.17, 0), g1 if i % 2 == 0 else g2, Vector3(0.3, 0.38, 0.03))

func _cooler(p: Vector3) -> void:
	var white: StandardMaterial3D = _mat(Color(0.92, 0.93, 0.94), 0.4)
	_box(self, Vector3(0.34, 1.0, 0.34), p + Vector3(0, 0.5, 0), white)
	_box(self, Vector3(0.26, 0.3, 0.01), p + Vector3(0, 0.82, 0.171), _mat(Color(0.2, 0.22, 0.25), 0.4))
	_box(self, Vector3(0.04, 0.05, 0.05), p + Vector3(-0.06, 0.82, 0.19), _mat(Color(0.2, 0.45, 0.9), 0.4))
	_box(self, Vector3(0.04, 0.05, 0.05), p + Vector3(0.06, 0.82, 0.19), _mat(Color(0.85, 0.2, 0.2), 0.4))
	_box(self, Vector3(0.22, 0.02, 0.1), p + Vector3(0, 0.67, 0.2), _mat(Color(0.3, 0.3, 0.32), 0.5))
	_cyl(self, 0.13, 0.13, 0.4, p + Vector3(0, 1.24, 0), _glass(Color(0.45, 0.7, 1.0, 0.45)))
	_cyl(self, 0.05, 0.08, 0.06, p + Vector3(0, 1.03, 0), _glass(Color(0.45, 0.7, 1.0, 0.5)))
	_cyl(self, 0.04, 0.04, 0.26, p + Vector3(0.21, 0.78, 0), _glass(Color(0.95, 0.95, 0.95, 0.6)))
	_blob(self, p + Vector3(0, 0.006, 0), Vector2(0.8, 0.8), 0.5)

func _coat_rack(p: Vector3) -> void:
	var w: StandardMaterial3D = _mat(Color(1, 1, 1), 0.5, 0.0, t_wood2, 2.0)
	for i in range(4):
		_box(self, Vector3(0.36, 0.03, 0.04), p + Vector3(0, 0.02, 0), w, Vector3(0, float(i) * PI * 0.25, 0))
	_cyl(self, 0.02, 0.025, 1.78, p + Vector3(0, 0.89, 0), w)
	_sph(self, 0.035, p + Vector3(0, 1.8, 0), w)
	for i in range(4):
		var a: float = float(i) * PI * 0.5 + 0.4
		_cyl(self, 0.01, 0.01, 0.14, p + Vector3(cos(a) * 0.05, 1.7, sin(a) * 0.05), w, Vector3(sin(a) * 0.9, 0, -cos(a) * 0.9))
	var coat: StandardMaterial3D = _mat(Color(0.55, 0.42, 0.3), 0.9)
	var c: MeshInstance3D = _cyl(self, 0.09, 0.2, 0.9, p + Vector3(0.12, 1.22, 0.04), coat)
	c.scale = Vector3(1, 1, 0.5)
	_box(self, Vector3(0.06, 0.5, 0.05), p + Vector3(0.12, 1.25, 0.1), _mat(Color(0.75, 0.15, 0.15), 0.9))
	_blob(self, p + Vector3(0, 0.006, 0), Vector2(0.7, 0.7), 0.4)

func _bin(p: Vector3) -> void:
	_cyl(self, 0.15, 0.12, 0.32, p + Vector3(0, 0.16, 0), _mat(Color(0.25, 0.27, 0.3), 0.5, 0.5))
	var paper: StandardMaterial3D = _mat(Color(0.95, 0.95, 0.93), 1.0)
	for i in range(4):
		_sph(self, 0.045, p + Vector3(cos(float(i) * 1.7) * 0.06, 0.31, sin(float(i) * 1.7) * 0.06), paper, Vector3(1, 0.85, 0.9))

func _desk2() -> void:
	var wood: StandardMaterial3D = _mat(Color(1, 1, 1), 0.55, 0.0, t_wood, 0.8)
	var steel: StandardMaterial3D = _mat(Color(0.14, 0.15, 0.17), 0.4, 0.7)
	var dark: StandardMaterial3D = _mat(Color(0.07, 0.075, 0.085), 0.4, 0.3)
	_box(self, Vector3(0.75, 0.035, 1.45), Vector3(2.35, 0.7325, -1.6), wood)
	for lz in [-2.25, -0.95]:
		var z: float = lz
		_box(self, Vector3(0.7, 0.71, 0.05), Vector3(2.35, 0.355, z), steel)
	_blob(self, Vector3(2.35, 0.006, -1.6), Vector2(1.4, 2.0), 0.45)
	var mon: Node3D = Node3D.new()
	mon.position = Vector3(2.55, 0.75, -1.65)
	mon.rotation = Vector3(0, -PI * 0.5, 0)
	add_child(mon)
	_cyl(mon, 0.1, 0.11, 0.015, Vector3(0, 0.008, 0), dark)
	_box(mon, Vector3(0.05, 0.3, 0.025), Vector3(0, 0.16, -0.02), dark)
	_box(mon, Vector3(0.6, 0.37, 0.03), Vector3(0, 0.33, 0.0), dark)
	var sheet: Array = [[0, 0, 128, 10, Color(0.1, 0.5, 0.3)]]
	for k in range(8):
		sheet.append([4, 14 + k * 9, 120, 1, Color(0.75, 0.78, 0.82)])
	sheet.append([40, 12, 1, 70, Color(0.75, 0.78, 0.82)])
	sheet.append([80, 12, 1, 70, Color(0.75, 0.78, 0.82)])
	var sm: StandardMaterial3D = _glow(Color(1, 1, 1), 0.7)
	sm.emission_texture = _img(128, 80, Color(0.97, 0.98, 0.99), sheet)
	_quad(mon, Vector2(0.56, 0.33), Vector3(0, 0.33, 0.016), sm)
	_box(self, Vector3(0.14, 0.02, 0.42), Vector3(2.25, 0.76, -1.65), dark)
	var paper: StandardMaterial3D = _mat(Color(0.96, 0.96, 0.94), 0.9)
	_box(self, Vector3(0.3, 0.02, 0.22), Vector3(2.3, 0.76, -1.05), paper, Vector3(0, 0.2, 0))
	_cyl(self, 0.04, 0.038, 0.1, Vector3(2.45, 0.8, -2.1), _mat(Color(0.95, 0.95, 0.95), 0.35))
	_chair(Vector3(1.6, 0, -1.6), PI * 0.5 + 0.25)

func _chair(p: Vector3, yaw: float) -> void:
	var ch: Node3D = Node3D.new()
	ch.position = p
	ch.rotation = Vector3(0, yaw, 0)
	add_child(ch)
	var dark: StandardMaterial3D = _mat(Color(0.12, 0.12, 0.14), 0.5, 0.4)
	var fab: StandardMaterial3D = _mat(Color(0.18, 0.2, 0.26), 0.95)
	for i in range(5):
		var a: float = float(i) * TAU / 5.0
		_box(ch, Vector3(0.04, 0.03, 0.3), Vector3(sin(a) * 0.15, 0.05, cos(a) * 0.15), dark, Vector3(0, a, 0))
		_sph(ch, 0.025, Vector3(sin(a) * 0.29, 0.025, cos(a) * 0.29), dark)
	_cyl(ch, 0.025, 0.03, 0.4, Vector3(0, 0.26, 0), dark)
	_box(ch, Vector3(0.48, 0.08, 0.46), Vector3(0, 0.48, 0), fab)
	_box(ch, Vector3(0.44, 0.55, 0.06), Vector3(0, 0.84, -0.24), fab, Vector3(-0.12, 0, 0))
	_box(ch, Vector3(0.05, 0.3, 0.04), Vector3(0, 0.62, -0.24), dark)
	for sx in [-0.25, 0.25]:
		var x: float = sx
		_box(ch, Vector3(0.04, 0.03, 0.28), Vector3(x, 0.68, 0.0), dark)
		_box(ch, Vector3(0.03, 0.18, 0.03), Vector3(x, 0.58, -0.05), dark)
	_blob(ch, Vector3(0, 0.006, 0), Vector2(0.8, 0.8), 0.4)

func _shelf(p: Vector3) -> void:
	var w: StandardMaterial3D = _mat(Color(1, 1, 1), 0.6, 0.0, t_wood, 1.0)
	_box(self, Vector3(0.36, 1.8, 0.03), p + Vector3(0, 0.9, -0.6), w)
	_box(self, Vector3(0.36, 1.8, 0.03), p + Vector3(0, 0.9, 0.6), w)
	_box(self, Vector3(0.02, 1.8, 1.2), p + Vector3(0.17, 0.9, 0), w)
	var cols: Array = [Color(0.15, 0.35, 0.7), Color(0.75, 0.2, 0.2), Color(0.95, 0.75, 0.2), Color(0.2, 0.55, 0.35), Color(0.3, 0.3, 0.35), Color(0.9, 0.9, 0.9)]
	for s in range(5):
		var y: float = 0.02 + float(s) * 0.44
		_box(self, Vector3(0.36, 0.025, 1.2), p + Vector3(0, y, 0), w)
		if s < 4:
			var z: float = -0.55
			while z < 0.5:
				var bw: float = rng.randf_range(0.04, 0.08)
				var bh: float = rng.randf_range(0.26, 0.34)
				var bm: StandardMaterial3D = _mat(cols[rng.randi() % cols.size()], 0.7)
				_box(self, Vector3(0.26, bh, bw), p + Vector3(0.02, y + 0.0125 + bh * 0.5, z + bw * 0.5), bm)
				z += bw + 0.005
				if rng.randf() < 0.12:
					z += 0.12
	_blob(self, p + Vector3(0, 0.006, 0), Vector2(0.9, 1.6), 0.45)

func _wall_things() -> void:
	# quadro branco
	var wb: Array = [[20, 20, 60, 30, Color(0.2, 0.4, 0.9)], [22, 22, 56, 26, Color(1, 1, 1)], [140, 30, 70, 30, Color(0.85, 0.2, 0.2)], [142, 32, 66, 26, Color(1, 1, 1)], [80, 34, 60, 2, Color(0.2, 0.2, 0.2)], [30, 80, 90, 3, Color(0.1, 0.6, 0.3)], [30, 92, 120, 3, Color(0.2, 0.2, 0.25)], [30, 104, 70, 3, Color(0.2, 0.2, 0.25)], [160, 85, 60, 25, Color(0.95, 0.85, 0.3)]]
	var wbm: StandardMaterial3D = _mat(Color(1, 1, 1), 0.25, 0.0, _img(256, 128, Color(0.97, 0.97, 0.96), wb))
	_box(self, Vector3(1.6, 1.0, 0.03), Vector3(-2.8, 1.5, -3.985), _mat(Color(0.75, 0.76, 0.78), 0.3, 0.8))
	_quad(self, Vector2(1.54, 0.94), Vector3(-2.8, 1.5, -3.968), wbm)
	_box(self, Vector3(1.5, 0.03, 0.06), Vector3(-2.8, 0.99, -3.96), _mat(Color(0.75, 0.76, 0.78), 0.3, 0.8))
	# relógio
	var cp: Vector3 = Vector3(-2.8, 2.42, -3.97)
	_cyl(self, 0.19, 0.19, 0.04, cp, _mat(Color(0.12, 0.12, 0.13), 0.4), Vector3(PI * 0.5, 0, 0))
	_cyl(self, 0.17, 0.17, 0.045, cp + Vector3(0, 0, 0.004), _mat(Color(0.97, 0.97, 0.95), 0.5), Vector3(PI * 0.5, 0, 0))
	var ink: StandardMaterial3D = _mat(Color(0.1, 0.1, 0.12), 0.5)
	for i in range(12):
		var a: float = float(i) * TAU / 12.0
		_box(self, Vector3(0.012, 0.03, 0.004), cp + Vector3(sin(a) * 0.145, cos(a) * 0.145, 0.03), ink, Vector3(0, 0, -a))
	clock_h = Node3D.new()
	clock_h.position = cp + Vector3(0, 0, 0.032)
	add_child(clock_h)
	_box(clock_h, Vector3(0.016, 0.09, 0.004), Vector3(0, 0.04, 0), ink)
	clock_m = Node3D.new()
	clock_m.position = cp + Vector3(0, 0, 0.036)
	add_child(clock_m)
	_box(clock_m, Vector3(0.01, 0.13, 0.004), Vector3(0, 0.06, 0), ink)
	# logo da loja
	_cyl(self, 0.2, 0.2, 0.02, Vector3(-3.99, 2.2, 0.45), _glow(Color(0.25, 0.55, 1.0), 0.6), Vector3(0, 0, PI * 0.5))
	_cyl(self, 0.07, 0.07, 0.025, Vector3(-3.985, 2.2, 0.45), _mat(Color(1, 1, 1), 0.5), Vector3(0, 0, PI * 0.5))
	var lb: Label3D = Label3D.new()
	lb.text = "Ponto Azul"
	lb.font_size = 96
	lb.pixel_size = 0.0035
	lb.outline_size = 0
	lb.modulate = Color(0.95, 0.97, 1.0)
	lb.position = Vector3(-3.98, 2.2, -0.25)
	lb.rotation = Vector3(0, PI * 0.5, 0)
	add_child(lb)
	# ar-condicionado
	_box(self, Vector3(1.0, 0.3, 0.22), Vector3(0.4, 2.72, -3.88), _mat(Color(0.94, 0.94, 0.95), 0.45))
	_box(self, Vector3(0.9, 0.025, 0.02), Vector3(0.4, 2.6, -3.77), _mat(Color(0.3, 0.3, 0.32), 0.5))
	_sph(self, 0.008, Vector3(0.82, 2.66, -3.77), _glow(Color(0.2, 1.0, 0.4), 3.0))

func _phone_build() -> void:
	phone = Node3D.new()
	add_child(phone)
	phone.position = Vector3(0.62, 0.755, 1.17)
	phone.rotation = Vector3(0, -0.25, 0)
	_box(phone, Vector3(0.075, 0.009, 0.155), Vector3(0, 0.0045, 0), _mat(Color(0.1, 0.11, 0.13), 0.3, 0.6))
	_box(phone, Vector3(0.025, 0.004, 0.025), Vector3(-0.02, -0.001, -0.055), _mat(Color(0.05, 0.05, 0.05), 0.2, 0.6))
	scr_off = _mat(Color(0.02, 0.025, 0.035), 0.08, 0.3)
	scr_on = StandardMaterial3D.new()
	scr_on.albedo_color = Color(0, 0, 0)
	scr_on.emission_enabled = true
	scr_on.emission = Color(1, 1, 1)
	scr_on.emission_energy_multiplier = 1.1
	scr_on.emission_texture = _img(48, 104, Color(0.03, 0.06, 0.1), [[4, 10, 40, 14, Color(0.95, 0.96, 0.98)], [4, 28, 30, 10, Color(0.95, 0.96, 0.98)], [14, 44, 30, 12, Color(0.1, 0.55, 0.5)], [18, 4, 12, 2, Color(0.8, 0.8, 0.8)]])
	phone_screen = _quad(phone, Vector2(0.067, 0.145), Vector3(0, 0.0092, 0), scr_off, Vector3(-PI * 0.5, 0, 0))
	badge = Node3D.new()
	badge.position = Vector3(0.034, 0.03, -0.07)
	phone.add_child(badge)
	_sph(badge, 0.017, Vector3.ZERO, _glow(Color(0.95, 0.15, 0.2), 1.5), Vector3.ONE, false)
	badge_lbl = Label3D.new()
	badge_lbl.text = "1"
	badge_lbl.font_size = 40
	badge_lbl.pixel_size = 0.0007
	badge_lbl.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	badge_lbl.no_depth_test = true
	badge_lbl.outline_size = 0
	badge_lbl.position = Vector3(0, 0, 0.018)
	badge.add_child(badge_lbl)
	badge.visible = false
	# mão que segura o celular (aparece quando ele sobe)
	hand = Node3D.new()
	phone.add_child(hand)
	var sk: StandardMaterial3D = _mat(Color(0.86, 0.66, 0.52), 0.55)
	_box(hand, Vector3(0.07, 0.025, 0.09), Vector3(0.0, -0.022, 0.035), sk)
	for i in range(3):
		_cap(hand, 0.0085, 0.045, Vector3(0.041, -0.002, -0.012 + float(i) * 0.021), sk, Vector3(PI * 0.5, 0, 0))
	_cap(hand, 0.0105, 0.06, Vector3(-0.04, 0.004, 0.045), sk, Vector3(PI * 0.5, 0.3, 0))
	_cyl(hand, 0.026, 0.03, 0.22, Vector3(0.0, -0.07, 0.16), sk, Vector3(1.15, 0, 0))
	_cyl(hand, 0.038, 0.04, 0.2, Vector3(0.0, -0.15, 0.3), _mat(Color(0.12, 0.16, 0.26), 0.9), Vector3(1.15, 0, 0))
	hand.visible = false

func _furniture() -> void:
	_desk()
	_desk2()
	_plant_big(Vector3(-3.4, 0, -3.45))
	_cooler(Vector3(3.1, 0, -3.66))
	_coat_rack(Vector3(-3.6, 0, -0.75))
	_bin(Vector3(-0.98, 0, 1.3))
	_shelf(Vector3(3.78, 0, -0.6))
	_wall_things()
	_phone_build()
