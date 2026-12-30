class_name Person
extends Node3D
## Personagem: anda por pontos, fica em pé, senta, digita, fala e acena.

signal arrived

static var _lib: AnimationLibrary = null
static var _skins: Dictionary = {}

var key: String = ""
var model: Node3D
var skel: Skeleton3D
var anim: AnimationPlayer
var path: Array = []
var speed: float = 1.15
var state: String = "idle"  # idle | walk | sit | talk
var talking: bool = false
var waving: float = 0.0
var running: bool = false  # pose de corrida (só para renderizar os sprites)
var look_target: Vector3 = Vector3.INF
var t: float = 0.0
var seat_typing: bool = true
var _bones: Dictionary = {}
var _turn_to: float = INF


static func _library() -> AnimationLibrary:
	if _lib != null:
		return _lib
	_lib = AnimationLibrary.new()
	for pair in [["res://art/anim-idle.glb", "Idle"], ["res://art/anim-walk.glb", "Walk"]]:
		var inst: Node = (load(pair[0]) as PackedScene).instantiate()
		var ap: AnimationPlayer = inst.get_node("AnimationPlayer")
		var a: Animation = ap.get_animation(pair[1]).duplicate()
		a.loop_mode = Animation.LOOP_LINEAR
		# tira controles de IK e o deslocamento da raiz (o andar é feito por código)
		for i in range(a.get_track_count() - 1, -1, -1):
			var p: String = str(a.track_get_path(i))
			if p.ends_with("Ctrl") or p.ends_with("IK") or p.ends_with("Roll"):
				a.remove_track(i)
		_lib.add_animation(pair[1], a)
		inst.free()
	return _lib


static func _skin(name: String) -> StandardMaterial3D:
	if _skins.has(name):
		return _skins[name]
	var m: StandardMaterial3D = StandardMaterial3D.new()
	m.albedo_texture = load("res://art/%s.png" % name)
	m.roughness = 0.75
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	m.rim_enabled = true
	m.rim = 0.15
	m.rim_tint = 0.6
	_skins[name] = m
	return m


func setup(person_key: String, info: Dictionary) -> void:
	key = person_key
	var src: String = "res://art/kenney-feminine.glb" if info.get("model", "large") == "feminine" else "res://art/kenney-large.glb"
	model = (load(src) as PackedScene).instantiate()
	model.scale = Vector3.ONE * 0.56
	add_child(model)
	skel = model.get_node("Root/Skeleton3D")
	for c in skel.get_children():
		if c is MeshInstance3D:
			(c as MeshInstance3D).material_override = _skin(str(info.get("skin", "skin-m")))
	anim = AnimationPlayer.new()
	model.add_child(anim)
	anim.add_animation_library("", _library())
	anim.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	anim.play("Idle")
	anim.seek(randf() * 2.0, true)
	for b in ["Hips", "Spine", "Chest", "Neck", "Head", "LeftUpLeg", "RightUpLeg", "LeftLeg", "RightLeg", "LeftFoot", "RightFoot",
			"LeftArm", "RightArm", "LeftForeArm", "RightForeArm", "LeftHand", "RightHand", "LeftShoulder", "RightShoulder"]:
		_bones[b] = skel.find_bone(b)


func walk_path(points: Array) -> void:
	path = points.duplicate()
	if path.is_empty():
		return
	state = "walk"
	anim.play("Walk", 0.25)


func sit(typing: bool = true) -> void:
	state = "sit"
	seat_typing = typing
	anim.stop()


func stand() -> void:
	state = "idle"
	anim.play("Idle", 0.3)


func face(dir_y: float) -> void:
	_turn_to = dir_y


func _process(delta: float) -> void:
	t += delta
	if state == "walk":
		_walk(delta)
	elif _turn_to != INF:
		rotation.y = lerp_angle(rotation.y, _turn_to, min(1.0, delta * 6.0))
		if abs(wrapf(rotation.y - _turn_to, -PI, PI)) < 0.02:
			_turn_to = INF
	if state != "sit":
		anim.advance(delta)
	_pose(delta)


func _walk(delta: float) -> void:
	if path.is_empty():
		state = "idle"
		anim.play("Idle", 0.3)
		arrived.emit()
		return
	var target: Vector3 = path[0]
	var to: Vector3 = target - position
	to.y = 0.0
	var d: float = to.length()
	var want: float = atan2(to.x, to.z)
	var diff: float = wrapf(want - rotation.y, -PI, PI)
	# gira parado antes de curvas fechadas
	if abs(diff) > 1.0:
		rotation.y = lerp_angle(rotation.y, want, min(1.0, delta * 7.0))
		anim.speed_scale = 0.5
		return
	anim.speed_scale = 1.0
	rotation.y = lerp_angle(rotation.y, want, min(1.0, delta * 8.0))
	var step: float = speed * delta
	if d <= step:
		position = Vector3(target.x, position.y, target.z)
		path.pop_front()
	else:
		position += to.normalized() * step


func _gq(i: int) -> Quaternion:
	return skel.get_bone_global_pose(i).basis.get_rotation_quaternion()


## Gira o osso (com tudo que vem depois) por uma rotação no espaço do modelo.
func _rot_model(i: int, rb: Quaternion, weight: float = 1.0) -> void:
	if i < 0:
		return
	var par: int = skel.get_bone_parent(i)
	var pn: Quaternion = _gq(par) if par >= 0 else Quaternion.IDENTITY
	var local: Quaternion = skel.get_bone_pose_rotation(i)
	var target: Quaternion = (pn.inverse() * rb * pn) * local
	skel.set_bone_pose_rotation(i, local.slerp(target, weight))


## Aponta o osso (do osso até o filho) para uma direção do modelo.
func _aim(bone: String, child: String, dir: Vector3, weight: float = 1.0) -> void:
	var i: int = _bones.get(bone, -1)
	var c: int = _bones.get(child, -1)
	if i < 0 or c < 0:
		return
	var a: Vector3 = skel.get_bone_global_pose(i).origin
	var b: Vector3 = skel.get_bone_global_pose(c).origin
	var d: Vector3 = (b - a).normalized()
	var want: Vector3 = dir.normalized()
	if d.is_equal_approx(want):
		return
	var axis: Vector3 = d.cross(want)
	if axis.length() < 0.0001:
		return
	var ang: float = d.angle_to(want)
	_rot_model(i, Quaternion(axis.normalized(), ang), weight)


func _turn(bone: String, axis: Vector3, ang: float, weight: float = 1.0) -> void:
	_rot_model(_bones.get(bone, -1), Quaternion(axis.normalized(), ang), weight)


func _reset_rest() -> void:
	for b in _bones:
		var i: int = _bones[b]
		if i >= 0:
			skel.set_bone_pose_rotation(i, skel.get_bone_rest(i).basis.get_rotation_quaternion())
			skel.set_bone_pose_position(i, skel.get_bone_rest(i).origin)


func _run_pose() -> void:
	## corrida: tronco inclinado, joelho alto, braço dobrado balançando ao contrário da perna
	_reset_rest()
	var ph: float = t
	var hp: int = _bones["Hips"]
	var par: int = skel.get_bone_parent(hp)
	var pb: Basis = skel.get_bone_global_pose(par).basis if par >= 0 else Basis()
	var bob: float = abs(cos(ph)) * 0.09 - 0.07
	skel.set_bone_pose_position(hp, skel.get_bone_rest(hp).origin + pb.inverse() * Vector3(0, bob, 0))
	_turn("Spine", Vector3.RIGHT, 0.22)
	_turn("Chest", Vector3.RIGHT, 0.08)
	_turn("Head", Vector3.RIGHT, -0.18)
	for side in [1.0, -1.0]:
		var s: float = sin(ph) * side
		var c: float = cos(ph) * side
		var L: String = "Left" if side > 0 else "Right"
		# coxa: à frente até 0,95 rad, atrás até -0,55
		var a: float = 0.2 + 0.75 * s
		_aim(L + "UpLeg", L + "Leg", Vector3(0.0, -cos(a), sin(a)))
		# joelho: dobra muito quando a perna volta (recuperação) e pouco no apoio
		var k: float = 0.35 + 1.25 * clamp(0.5 - 0.5 * c + 0.3 * s, 0.0, 1.0)
		var b: float = a - k
		_aim(L + "Leg", L + "Foot", Vector3(0.0, -cos(b), sin(b)))
		_aim(L + "Foot", L + "Toes", Vector3(0, -0.25, 1))
		# braço contrário: ombro balança, cotovelo dobrado ~90°
		var ar: float = -0.85 * s
		var ox: float = 0.18 * side
		_aim(L + "Arm", L + "ForeArm", Vector3(ox, -cos(ar), sin(ar)))
		var fa: float = ar + 1.55
		_aim(L + "ForeArm", L + "Hand", Vector3(ox * 0.5, -cos(fa), sin(fa)))


func _pose(delta: float) -> void:
	if running:
		_run_pose()
		return
	if state == "sit":
		_reset_rest()
		var hp: int = _bones["Hips"]
		var par: int = skel.get_bone_parent(hp)
		var pb: Basis = skel.get_bone_global_pose(par).basis if par >= 0 else Basis()
		skel.set_bone_pose_position(hp, skel.get_bone_rest(hp).origin + pb.inverse() * Vector3(0, -0.52, -0.12))
		_turn("Spine", Vector3.RIGHT, 0.12)
		_aim("LeftUpLeg", "LeftLeg", Vector3(0.12, -0.12, 1.0))
		_aim("RightUpLeg", "RightLeg", Vector3(-0.12, -0.12, 1.0))
		_aim("LeftLeg", "LeftFoot", Vector3(0.05, -1.0, 0.12))
		_aim("RightLeg", "RightFoot", Vector3(-0.05, -1.0, 0.12))
		_aim("LeftFoot", "LeftToes", Vector3(0, -0.2, 1))
		_aim("RightFoot", "RightToes", Vector3(0, -0.2, 1))
		var ty: float = sin(t * 9.0) * 0.08 if seat_typing else 0.0
		var ty2: float = sin(t * 8.0 + 1.3) * 0.08 if seat_typing else 0.0
		_aim("LeftArm", "LeftForeArm", Vector3(0.28, -0.85, 0.42))
		_aim("RightArm", "RightForeArm", Vector3(-0.28, -0.85, 0.42))
		_aim("LeftForeArm", "LeftHand", Vector3(-0.2, 0.05 + ty, 1.0))
		_aim("RightForeArm", "RightHand", Vector3(0.2, 0.05 + ty2, 1.0))
		_turn("Head", Vector3.UP, sin(t * 0.23) * 0.15)
		_turn("Head", Vector3.RIGHT, 0.15 + sin(t * 0.4) * 0.04)
		return
	# em pé: braços mais junto do corpo que no Idle da Kenney
	_aim("LeftArm", "LeftForeArm", Vector3(0.22, -1.0, 0.02), 0.55)
	_aim("RightArm", "RightForeArm", Vector3(-0.22, -1.0, 0.02), 0.55)
	if talking:
		var s: float = sin(t * 3.2)
		_aim("RightArm", "RightForeArm", Vector3(-0.35, -0.9, 0.35), 0.9)
		_aim("RightForeArm", "RightHand", Vector3(-0.15, 0.35 + s * 0.2, 1.0), 0.9)
		_turn("Head", Vector3.RIGHT, sin(t * 2.1) * 0.06)
		_turn("Head", Vector3.UP, sin(t * 0.9) * 0.08)
	if waving > 0.0:
		waving -= delta
		var w: float = clamp(waving, 0.0, 1.0)
		_aim("LeftArm", "LeftForeArm", Vector3(0.55, 0.75, 0.15), w)
		_aim("LeftForeArm", "LeftHand", Vector3(0.1 + sin(t * 12.0) * 0.45, 1.0, 0.25), w)
	if look_target != Vector3.INF and state != "walk":
		var local: Vector3 = to_local(look_target)
		var yaw: float = clamp(atan2(local.x, local.z), -0.8, 0.8)
		var pitch: float = clamp(-atan2(local.y - 1.6, Vector2(local.x, local.z).length()) * 0.6, -0.4, 0.4)
		_turn("Neck", Vector3.UP, yaw * 0.4)
		_turn("Head", Vector3.UP, yaw * 0.6)
		_turn("Head", Vector3.RIGHT, pitch)
