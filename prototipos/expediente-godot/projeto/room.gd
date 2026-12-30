extends "res://wkit.gd"

# Sala, porta, corredor, janela, cidade lá fora, céu e luzes.

var env: Environment
var sky_mat: ProceduralSkyMaterial
var sun: DirectionalLight3D
var ceil_lights: Array = []
var city_mats: Array = []
var door_pivot: Node3D
var panel_mat: StandardMaterial3D

func _environment() -> void:
	var we: WorldEnvironment = WorldEnvironment.new()
	env = Environment.new()
	env.background_mode = Environment.BG_SKY
	var sky: Sky = Sky.new()
	sky_mat = ProceduralSkyMaterial.new()
	sky.sky_material = sky_mat
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.62, 0.62, 0.64)
	env.ambient_light_energy = 0.5
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.tonemap_white = 6.0
	env.glow_enabled = true
	env.glow_intensity = 0.45
	env.glow_bloom = 0.03
	env.glow_hdr_threshold = 1.2
	env.fog_enabled = true
	env.fog_light_color = Color(0.75, 0.82, 0.9)
	env.fog_density = 0.0045
	env.fog_sky_affect = 0.0
	env.adjustment_enabled = true
	env.adjustment_saturation = 1.08
	env.adjustment_contrast = 1.06
	we.environment = env
	add_child(we)
	sun = DirectionalLight3D.new()
	sun.shadow_enabled = true
	sun.directional_shadow_max_distance = 22.0
	sun.shadow_blur = 1.5
	add_child(sun)

func _room() -> void:
	var floor_m: StandardMaterial3D = _mat(Color(0.36, 0.4, 0.46), 0.95, 0.0, t_carpet, 0.5)
	_bx(Vector3(-4.14, -0.1, -4.14), Vector3(4.14, 0.0, 3.64), floor_m)
	var ceil_m: StandardMaterial3D = _mat(Color(0.95, 0.95, 0.94), 0.9, 0.0, t_ceil, 0.833)
	_bx(Vector3(-4.14, 3.0, -4.14), Vector3(4.14, 3.1, 3.64), ceil_m)
	var wall: StandardMaterial3D = _mat(Color(0.93, 0.91, 0.87), 0.92, 0.0, t_plaster, 0.7)
	var accent: StandardMaterial3D = _mat(Color(0.2, 0.32, 0.46), 0.9, 0.0, t_plaster, 0.7)
	# parede do fundo, com a janela x[-1.4, 2.2] y[0.85, 2.45]
	_bx(Vector3(-4.14, 0, -4.14), Vector3(-1.4, 3.0, -4.0), wall)
	_bx(Vector3(2.2, 0, -4.14), Vector3(4.14, 3.0, -4.0), wall)
	_bx(Vector3(-1.4, 0, -4.14), Vector3(2.2, 0.85, -4.0), wall)
	_bx(Vector3(-1.4, 2.45, -4.14), Vector3(2.2, 3.0, -4.0), wall)
	# parede da porta (esquerda), porta z[-2.5, -1.5]
	_bx(Vector3(-4.14, 0, -4.14), Vector3(-4.0, 3.0, -2.5), accent)
	_bx(Vector3(-4.14, 0, -1.5), Vector3(-4.0, 3.0, 3.64), accent)
	_bx(Vector3(-4.14, 2.15, -2.5), Vector3(-4.0, 3.0, -1.5), accent)
	_bx(Vector3(4.0, 0, -4.14), Vector3(4.14, 3.0, 3.64), wall)
	_bx(Vector3(-4.14, 0, 3.5), Vector3(4.14, 3.0, 3.64), wall)
	var base: StandardMaterial3D = _mat(Color(0.2, 0.19, 0.18), 0.6)
	_bx(Vector3(-4.0, 0, -4.0), Vector3(4.0, 0.09, -3.985), base)
	_bx(Vector3(-4.0, 0, -4.0), Vector3(-3.985, 0.09, -2.55), base)
	_bx(Vector3(-4.0, 0, -1.45), Vector3(-3.985, 0.09, 3.5), base)
	_bx(Vector3(3.985, 0, -4.0), Vector3(4.0, 0.09, 3.5), base)
	# sombra nos cantos do chão e do teto
	_edge_shadow(Vector3(0, 0.004, -3.73), 8.0, 0.0, 0.32)
	_edge_shadow(Vector3(-3.73, 0.004, -0.25), 7.5, PI * 0.5, 0.32)
	_edge_shadow(Vector3(3.73, 0.004, -0.25), 7.5, -PI * 0.5, 0.32)
	_edge_shadow(Vector3(0, 0.004, 3.23), 8.0, PI, 0.32)
	for i in range(4):
		var yaw: float = float(i) * PI * 0.5
		var off: Vector3 = Vector3(sin(yaw), 0, -cos(yaw))
		var ctr: Vector3 = Vector3(-off.x * -3.75, 2.996, off.z * 3.75 - 0.25)
		var q: MeshInstance3D = _quad(self, Vector2(8.0, 0.55), ctr, _shade_mat(t_shadow, 0.18), Vector3(PI * 0.5, yaw, 0))
		q.position = Vector3(off.x * 3.73, 2.996, -0.25 + off.z * 3.48)
	# porta
	var trim: StandardMaterial3D = _mat(Color(1, 1, 1), 0.5, 0.0, t_wood2, 1.0)
	_bx(Vector3(-4.0, 0, -2.58), Vector3(-3.95, 2.22, -2.5), trim)
	_bx(Vector3(-4.0, 0, -1.5), Vector3(-3.95, 2.22, -1.42), trim)
	_bx(Vector3(-4.0, 2.15, -2.58), Vector3(-3.95, 2.22, -1.42), trim)
	door_pivot = Node3D.new()
	door_pivot.position = Vector3(-4.07, 0.0, -1.52)
	add_child(door_pivot)
	var leaf: StandardMaterial3D = _mat(Color(1, 1, 1), 0.55, 0.0, t_wood, 1.3)
	_box(door_pivot, Vector3(0.045, 2.12, 0.96), Vector3(0, 1.06, -0.48), leaf)
	var metal: StandardMaterial3D = _mat(Color(0.75, 0.76, 0.78), 0.25, 0.9)
	for sx in [-1.0, 1.0]:
		_box(door_pivot, Vector3(0.05, 0.022, 0.13), Vector3(0.045 * float(sx), 1.02, -0.84), metal)
		_box(door_pivot, Vector3(0.012, 0.16, 0.045), Vector3(0.026 * float(sx), 1.02, -0.88), metal)
	# corredor
	var cf: StandardMaterial3D = _mat(Color(0.72, 0.7, 0.66), 0.5, 0.0, t_plaster, 1.0)
	_bx(Vector3(-8.6, -0.1, -3.4), Vector3(-4.14, 0.0, -0.6), cf)
	_bx(Vector3(-8.6, 3.0, -3.4), Vector3(-4.14, 3.1, -0.6), ceil_m)
	var cw: StandardMaterial3D = _mat(Color(0.86, 0.84, 0.8), 0.9, 0.0, t_plaster, 0.7)
	_bx(Vector3(-8.6, 0, -3.54), Vector3(-4.14, 3.0, -3.4), cw)
	_bx(Vector3(-8.6, 0, -0.6), Vector3(-4.14, 3.0, -0.46), cw)
	_bx(Vector3(-8.74, 0, -3.54), Vector3(-8.6, 3.0, -0.46), cw)
	var art: ImageTexture = _img(64, 48, Color(0.95, 0.6, 0.3), [[0, 24, 64, 24, Color(0.2, 0.5, 0.7)], [8, 10, 18, 18, Color(1.0, 0.85, 0.4)], [34, 18, 26, 30, Color(0.12, 0.3, 0.45)]])
	var am: StandardMaterial3D = _mat(Color(1, 1, 1), 0.6, 0.0, art)
	_box(self, Vector3(1.0, 0.75, 0.03), Vector3(-5.6, 1.6, -3.38), _mat(Color(0.12, 0.12, 0.13), 0.5))
	_quad(self, Vector2(0.9, 0.65), Vector3(-5.6, 1.6, -3.36), am)
	var cl: OmniLight3D = OmniLight3D.new()
	cl.position = Vector3(-6.0, 2.6, -2.0)
	cl.light_energy = 0.7
	cl.omni_range = 4.5
	cl.light_color = Color(1.0, 0.92, 0.8)
	add_child(cl)
	_box(self, Vector3(0.5, 0.03, 0.5), Vector3(-6.0, 2.985, -2.0), _glow(Color(1.0, 0.95, 0.85), 2.0), Vector3.ZERO, false)

func _window() -> void:
	var al: StandardMaterial3D = _mat(Color(0.16, 0.18, 0.21), 0.4, 0.6)
	_bx(Vector3(-1.48, 0.8, -4.16), Vector3(2.28, 0.88, -3.84), al)
	_bx(Vector3(-1.48, 2.42, -4.12), Vector3(2.28, 2.5, -3.98), al)
	_bx(Vector3(-1.48, 0.85, -4.12), Vector3(-1.4, 2.45, -3.98), al)
	_bx(Vector3(2.2, 0.85, -4.12), Vector3(2.28, 2.45, -3.98), al)
	for mx in [-0.2, 1.0]:
		var x: float = mx
		_bx(Vector3(x - 0.03, 0.88, -4.1), Vector3(x + 0.03, 2.42, -4.02), al)
	_bx(Vector3(-1.4, 2.0, -4.1), Vector3(2.2, 2.05, -4.02), al)
	_bx(Vector3(-1.4, 0.88, -4.075), Vector3(2.2, 2.42, -4.065), _glass(Color(0.7, 0.82, 0.92, 0.08)), false)
	var bm: StandardMaterial3D = _mat(Color(0.88, 0.88, 0.86), 0.6)
	for i in range(6):
		_box(self, Vector3(3.56, 0.006, 0.05), Vector3(0.4, 2.36 - float(i) * 0.055, -3.95), bm, Vector3(0.7, 0, 0))
	_bx(Vector3(-1.42, 2.39, -3.99), Vector3(2.22, 2.44, -3.91), bm)

func _city() -> void:
	var tints: Array = [Color(0.88, 0.88, 0.9), Color(0.72, 0.77, 0.84), Color(0.92, 0.85, 0.76), Color(0.62, 0.66, 0.72)]
	for i in range(4):
		var m: StandardMaterial3D = StandardMaterial3D.new()
		m.albedo_color = tints[i]
		m.albedo_texture = t_face
		m.roughness = 0.8
		m.uv1_triplanar = true
		m.uv1_world_triplanar = true
		m.uv1_scale = Vector3(0.045, 0.045, 0.045)
		m.emission_enabled = true
		m.emission_texture = t_face_em
		m.emission = Color(1, 1, 1)
		m.emission_energy_multiplier = 0.05
		city_mats.append(m)
	var roof: StandardMaterial3D = _mat(Color(0.42, 0.43, 0.45), 0.9)
	_box(self, Vector3(500, 1, 400), Vector3(0, -46, -200), _mat(Color(0.33, 0.35, 0.38), 0.95), Vector3.ZERO, false)
	for i in range(110):
		var d: float = rng.randf_range(14.0, 170.0)
		var z: float = -4.0 - d
		var x: float = rng.randf_range(-0.42 * d - 5.0, 0.5 * d + 5.0)
		var w: float = rng.randf_range(8.0, 18.0)
		var dp: float = rng.randf_range(8.0, 18.0)
		var top: float = rng.randf_range(-24.0, 14.0 + d * 0.18)
		var h: float = top + 46.0
		var m2: StandardMaterial3D = city_mats[rng.randi() % 4]
		_box(self, Vector3(w, h, dp), Vector3(x, top - h * 0.5, z), m2, Vector3.ZERO, false)
		_box(self, Vector3(w + 0.5, 0.7, dp + 0.5), Vector3(x, top + 0.35, z), roof, Vector3.ZERO, false)
		if rng.randf() < 0.4:
			_box(self, Vector3(w * 0.3, 2.4, dp * 0.3), Vector3(x + w * 0.2, top + 1.9, z), roof, Vector3.ZERO, false)

func _lights() -> void:
	panel_mat = _glow(Color(1.0, 0.97, 0.92), 2.2)
	var frame: StandardMaterial3D = _mat(Color(0.8, 0.8, 0.8), 0.5, 0.3)
	for p in [Vector3(-2.0, 0, -1.6), Vector3(1.6, 0, -1.6), Vector3(-2.0, 0, 1.3), Vector3(1.6, 0, 1.3)]:
		var v: Vector3 = p
		_box(self, Vector3(1.26, 0.03, 0.66), Vector3(v.x, 2.99, v.z), frame, Vector3.ZERO, false)
		_box(self, Vector3(1.2, 0.03, 0.6), Vector3(v.x, 2.98, v.z), panel_mat, Vector3.ZERO, false)
	for p2 in [Vector3(-1.8, 2.6, -1.2), Vector3(1.6, 2.6, 0.9)]:
		var o: OmniLight3D = OmniLight3D.new()
		o.position = p2
		o.light_energy = 0.55
		o.omni_range = 7.0
		o.omni_attenuation = 1.2
		o.light_color = Color(1.0, 0.95, 0.88)
		add_child(o)
		ceil_lights.append(o)

func set_daylight(m: float) -> void:
	var k: float = clampf((m - 540.0) / 540.0, 0.0, 1.0)
	var eve: float = clampf((m - 960.0) / 120.0, 0.0, 1.0)
	sun.rotation_degrees = Vector3(lerpf(-32.0, -8.0, k), lerpf(196.0, 214.0, k), 0.0)
	sun.light_color = Color(1.0, 0.95, 0.86).lerp(Color(1.0, 0.56, 0.3), eve)
	sun.light_energy = lerpf(1.9, 1.5, eve)
	sky_mat.sky_top_color = Color(0.3, 0.5, 0.82).lerp(Color(0.25, 0.25, 0.48), eve)
	sky_mat.sky_horizon_color = Color(0.74, 0.83, 0.93).lerp(Color(1.0, 0.62, 0.4), eve)
	sky_mat.ground_horizon_color = sky_mat.sky_horizon_color
	sky_mat.ground_bottom_color = Color(0.3, 0.32, 0.35)
	env.fog_light_color = Color(0.76, 0.83, 0.92).lerp(Color(0.95, 0.62, 0.45), eve)
	env.ambient_light_color = Color(0.62, 0.63, 0.66).lerp(Color(0.66, 0.52, 0.48), eve)
	for cm in city_mats:
		var sm: StandardMaterial3D = cm
		sm.emission_energy_multiplier = lerpf(0.05, 2.4, eve)
	for o in ceil_lights:
		var ol: OmniLight3D = o
		ol.light_energy = lerpf(0.55, 0.8, eve)
