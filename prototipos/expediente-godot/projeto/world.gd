extends "res://props.gd"

# Câmera, porta, celular na mão e hora do dia.

const P_OUT: Vector3 = Vector3(-6.8, 0.0, -2.0)
const P_DOOR: Vector3 = Vector3(-4.05, 0.0, -2.0)
const P_IN: Vector3 = Vector3(-3.0, 0.0, -2.0)
const P_MID: Vector3 = Vector3(-1.5, 0.0, -0.95)
const P_DESK: Vector3 = Vector3(-0.55, 0.0, -0.1)
const P_BACK: Vector3 = Vector3(1.1, 0.0, -3.0)
const P_COOLER: Vector3 = Vector3(3.1, 0.0, -3.1)

var cam: Camera3D
var view: String = "base"
var cam_a: Array = []
var cam_b: Array = []
var cam_k: float = 1.0
var cam_cb: Callable = Callable()
var cur_pos: Vector3 = Vector3.ZERO
var cur_tgt: Vector3 = Vector3.ZERO
var portrait: bool = false
var tt: float = 0.0
var door_k: float = 0.0
var people: Array = []
var phone_home: Transform3D
var phone_state: String = "desk"
var ph_k: float = 0.0
var ph_dir: int = 0
var ph_cb: Callable = Callable()
var buzz_t: float = 0.0
var hover_pc: bool = false
var hover_ph: bool = false

func _ready() -> void:
	_textures()
	_environment()
	_room()
	_window()
	_city()
	_lights()
	_furniture()
	phone_home = phone.global_transform
	cam = Camera3D.new()
	cam.near = 0.03
	cam.far = 500.0
	add_child(cam)
	cam.current = true
	_apply_aspect(true)
	var p: Array = _pose("base")
	cam_a = p
	cam_b = p
	_place_cam(p[0], p[1])
	set_time(540.0)

func path_in() -> Array:
	return [P_DOOR, P_IN, P_MID, P_DESK]

func path_out() -> Array:
	return [P_MID, P_IN, P_DOOR, P_OUT]

func path_cooler_in() -> Array:
	return [P_DOOR, P_IN, P_BACK, P_COOLER]

func path_cooler_out() -> Array:
	return [P_BACK, P_IN, P_DOOR, P_OUT]

func set_time(m: float) -> void:
	set_daylight(m)
	clock_h.rotation.z = -(fmod(m / 60.0, 12.0) / 12.0) * TAU
	clock_m.rotation.z = -(fmod(m, 60.0) / 60.0) * TAU

func _apply_aspect(force: bool) -> void:
	var vs: Vector2 = get_viewport().get_visible_rect().size
	var p: bool = vs.x < vs.y * 0.9
	if p == portrait and not force:
		return
	portrait = p
	cam.keep_aspect = Camera3D.KEEP_HEIGHT
	cam.fov = 80.0 if p else 58.0

func _pose(v: String) -> Array:
	if v == "pc":
		if portrait:
			return [Vector3(0.1, 1.08, 1.75), Vector3(0.1, 1.08, 0.8)]
		return [Vector3(0.1, 1.09, 1.42), Vector3(0.1, 1.08, 0.8)]
	if portrait:
		return [Vector3(0.2, 1.66, 3.1), Vector3(-0.3, 0.98, -0.7)]
	return [Vector3(0.25, 1.62, 2.55), Vector3(-0.35, 0.95, -1.0)]

func _place_cam(p: Vector3, t: Vector3) -> void:
	cur_pos = p
	cur_tgt = t
	cam.look_at_from_position(p, t, Vector3.UP)

func cam_to(v: String, cb: Callable) -> void:
	cam_a = [cur_pos, cur_tgt]
	view = v
	cam_b = _pose(v)
	cam_k = 0.0
	cam_cb = cb

func cam_busy() -> bool:
	return cam_k < 1.0

func buzz() -> void:
	buzz_t = 0.9

func set_badge(n: int) -> void:
	badge.visible = n > 0
	badge_lbl.text = str(n)
	phone_screen.material_override = scr_on if n > 0 else scr_off

func set_hover(a: bool, b: bool) -> void:
	hover_pc = a
	hover_ph = b

func phone_up(cb: Callable) -> void:
	if phone_state != "desk":
		return
	phone_state = "moving"
	ph_dir = 1
	ph_cb = cb
	hand.visible = true
	phone_screen.material_override = scr_on

func phone_down() -> void:
	if phone_state == "desk":
		return
	phone_state = "moving"
	ph_dir = -1
	ph_cb = Callable()

func _held_xf() -> Transform3D:
	var off: Vector3 = Vector3(0.05, -0.012, -0.165)
	if portrait:
		off = Vector3(0.0, -0.03, -0.12)
	var b: Basis = Basis(Vector3(1, 0, 0), Vector3(0, 0, 1), Vector3(0, -1, 0))
	b = Basis(Vector3(0, 1, 0), -0.08) * Basis(Vector3(1, 0, 0), 0.1) * b
	return cam.global_transform * Transform3D(b, off)

func _rect_of(xf: Transform3D, pts: Array) -> Rect2:
	var r: Rect2 = Rect2()
	var first: bool = true
	for p in pts:
		var w: Vector3 = xf * (p as Vector3)
		if cam.is_position_behind(w):
			continue
		var s: Vector2 = cam.unproject_position(w)
		if first:
			r = Rect2(s, Vector2.ZERO)
			first = false
		else:
			r = r.expand(s)
	return r

func monitor_rect() -> Rect2:
	return _rect_of(mon_quad.global_transform, [Vector3(-0.3, -0.18, 0), Vector3(0.3, -0.18, 0), Vector3(-0.3, 0.18, 0), Vector3(0.3, 0.18, 0)])

func phone_rect() -> Rect2:
	return _rect_of(phone.global_transform, [Vector3(-0.04, 0, -0.08), Vector3(0.04, 0, -0.08), Vector3(-0.04, 0.01, 0.08), Vector3(0.04, 0.01, 0.08)]).grow(22.0)

func phone_screen_rect() -> Rect2:
	return _rect_of(phone_screen.global_transform, [Vector3(-0.0335, -0.0725, 0), Vector3(0.0335, -0.0725, 0), Vector3(-0.0335, 0.0725, 0), Vector3(0.0335, 0.0725, 0)])

func head_screen(p: Node3D) -> Vector2:
	var hn: Node3D = p.get("head")
	var w: Vector3 = hn.global_position + Vector3(0, 0.16, 0)
	return cam.unproject_position(w)

func _process(dt: float) -> void:
	tt += dt
	_apply_aspect(false)
	if cam_k < 1.0:
		cam_k = minf(1.0, cam_k + dt / 0.6)
		var e: float = cam_k * cam_k * (3.0 - 2.0 * cam_k)
		var pa: Vector3 = cam_a[0]
		var pb: Vector3 = cam_b[0]
		var ta: Vector3 = cam_a[1]
		var tb: Vector3 = cam_b[1]
		_place_cam(pa.lerp(pb, e), ta.lerp(tb, e))
		if cam_k >= 1.0 and cam_cb.is_valid():
			var c: Callable = cam_cb
			cam_cb = Callable()
			c.call()
	else:
		var p: Array = _pose(view)
		var sway: Vector3 = Vector3.ZERO
		if view == "base":
			sway = Vector3(sin(tt * 0.5) * 0.006, sin(tt * 0.83) * 0.005, 0.0)
		var p0: Vector3 = p[0]
		_place_cam(p0 + sway, p[1])
	var want: float = 0.0
	for pp in people:
		var n: Node3D = pp
		if n.visible:
			var d: Vector2 = Vector2(n.position.x - P_DOOR.x, n.position.z - P_DOOR.z)
			if d.length() < 2.0:
				want = 1.0
	door_k = move_toward(door_k, want, dt * (2.4 if want > 0.5 else 1.3))
	door_pivot.rotation.y = door_k * door_k * (3.0 - 2.0 * door_k) * 1.45
	if phone_state == "moving":
		ph_k = clampf(ph_k + dt * 2.6 * float(ph_dir), 0.0, 1.0)
		var e2: float = ph_k * ph_k * (3.0 - 2.0 * ph_k)
		phone.global_transform = phone_home.interpolate_with(_held_xf(), e2)
		if (ph_dir > 0 and ph_k >= 1.0) or (ph_dir < 0 and ph_k <= 0.0):
			phone_state = "up" if ph_dir > 0 else "desk"
			if phone_state == "desk":
				hand.visible = false
				phone.global_transform = phone_home
				phone_screen.material_override = scr_on if badge.visible else scr_off
			var c2: Callable = ph_cb
			ph_cb = Callable()
			if c2.is_valid():
				c2.call()
	elif phone_state == "up":
		phone.global_transform = _held_xf()
	elif buzz_t > 0.0:
		buzz_t -= dt
		var j: float = sin(tt * 95.0) * 0.004 * clampf(buzz_t * 2.0, 0.0, 1.0)
		phone.global_transform = phone_home.translated(Vector3(j, 0.0, 0.0)) * Transform3D(Basis(Vector3.UP, j * 6.0), Vector3.ZERO)
		if buzz_t <= 0.0:
			phone.global_transform = phone_home
	if badge.visible:
		badge.scale = Vector3.ONE * (1.0 + sin(tt * 6.0) * 0.12)
	mon_mat.albedo_color = Color(1.5, 1.5, 1.6) if hover_pc else Color(1, 1, 1)
