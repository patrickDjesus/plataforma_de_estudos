class_name Pawn
extends Node2D
## Boneco em pixel: folha montada na hora pelo BodyGen (peças sorteadas pelo id) e anima andar, parado, falar, acenar, digitar.

signal arrived

const SEAT_DX: float = 17.0
const FPS: Dictionary = {"run": 15.0, "walk": 12.0, "idle": 5.0, "talk": 9.0, "wave": 11.0, "type": 10.0, "sit": 1.0}

var id: String = ""
var spr: Sprite2D
var anim: String = "idle"
var frame_t: float = 0.0
var frame: int = 0
var facing: int = 1
var speed: float = 50.0
var target_x: float = INF
var floor_i: int = 0
var busy: bool = false  # num trajeto controlado pelo prédio
var waving: float = 0.0
var talk_on: bool = false
var sitting: bool = false
var typing: bool = true
var bubble: String = ""
var _bubble_t: float = 0.0
var shadow: bool = true


var who: String = ""  # id da pessoa (o sprite pode ser outro: "look")
var running: bool = false
var m_sheet: Dictionary = {}  # folha montada pelo BodyGen


func setup(pid: String, look: String = "") -> Pawn:
	who = pid
	id = pid
	var sh: Dictionary = BodyGen.for_person(pid)
	m_sheet = sh["meta"]
	spr = Sprite2D.new()
	spr.texture = sh["tex"]
	spr.region_enabled = true
	spr.centered = false
	add_child(spr)
	frame_t = randf() * 2.0
	play("idle")
	return self


func play(a: String) -> void:
	if a == "walk" and running and _has("run"):
		a = "run"
	if a == anim and spr.region_rect.size.x > 0:
		return
	anim = a
	frame = 0
	_apply()


func _has(a: String) -> bool:
	var m: Dictionary = m_sheet
	return not m.is_empty() and (m["anims"] as Dictionary).has(a)


func face(dir: int) -> void:
	if dir == 0:
		return
	facing = 1 if dir > 0 else -1
	_apply()


func _apply() -> void:
	var m: Dictionary = m_sheet
	var a: Dictionary = m["anims"].get(anim, m["anims"]["idle"])
	var n: int = int(a["n"])
	var f: int = frame % n
	var w: float = float(a["w"])
	var h: float = float(a["h"])
	spr.region_rect = Rect2(f * float(m["cw"]), float(a["row"]) * float(m["ch"]), w, h)
	spr.flip_h = facing < 0
	# âncora: centro embaixo (3 px de folga) = pé da pessoa / assento
	spr.position = Vector2(-floor(w / 2.0), -h + 3.0)
	if anim == "type" or anim == "sit":
		spr.position.x -= SEAT_DX * facing


func _process(delta: float) -> void:
	if target_x != INF:
		var d: float = target_x - position.x
		var sp: float = speed * (2.3 if running else 1.0)
		if abs(d) <= sp * delta:
			position.x = target_x
			target_x = INF
			play("idle")
			arrived.emit()
		else:
			face(1 if d > 0 else -1)
			position.x += sign(d) * sp * delta
			play("walk")
	elif sitting:
		play("type" if typing else "sit")
	elif waving > 0.0:
		waving -= delta
		play("wave")
		if waving <= 0.0:
			play("idle")
	elif talk_on:
		play("talk")
	elif anim != "walk" and anim != "run":
		play("idle")
	if anim == "run" and not running:
		play("walk")
	var fps: float = FPS.get(anim, 8.0) * (1.6 if running and anim == "walk" else 1.0)
	frame_t += delta * fps
	var nf: int = int(frame_t)
	if nf != frame:
		frame = nf
		_apply()
	if _bubble_t > 0.0:
		_bubble_t -= delta
		if _bubble_t <= 0.0:
			bubble = ""
		queue_redraw()


func walk_to(x: float) -> void:
	sitting = false
	target_x = round(x)
	if abs(target_x - position.x) < 0.5:
		target_x = INF
		arrived.emit.call_deferred()


func stop() -> void:
	target_x = INF
	play("idle")


func sit_down(at_x: float, dir: int, type_on: bool = true) -> void:
	target_x = INF
	position.x = at_x
	facing = dir
	sitting = true
	typing = type_on
	play("type" if type_on else "sit")
	_apply()


func stand_up() -> void:
	sitting = false
	play("idle")


# ---- ações e expressões (esboços; a leva D preenche)
var expr: String = ""  # "", feliz, bravo, triste, surpreso, cansado


## Emote em balão por cima da cabeça.
func emote(kind: String, secs: float = 2.0) -> void:
	say({"!": "!", "?": "?", "coracao": "<3", "raiva": "#@!", "suor": "...", "ideia": "!!", "zzz": "zzz", "nota": "~", "cafe": "café"}.get(kind, kind), secs)


## Ação animada curta (cafe, telefone, celular, espreguicar, cochilo, raiva, comemorar, apontar, caixa, sofa).
func act(_name: String, _secs: float = 3.0) -> void:
	pass


func set_face(kind: String) -> void:
	expr = kind


func say(text: String, secs: float = 2.5) -> void:
	bubble = text
	_bubble_t = secs
	queue_redraw()


func _draw() -> void:
	if shadow and not sitting:
		draw_rect(Rect2(-8, 1, 16, 2), Color(0, 0, 0, 0.18))
		draw_rect(Rect2(-6, 2, 12, 1), Color(0, 0, 0, 0.12))
	if bubble != "":
		var f: Font = Px.font()
		var w: float = f.get_string_size(bubble, HORIZONTAL_ALIGNMENT_LEFT, -1, Px.FS).x + 8
		var top: float = -82.0
		var r: Rect2 = Rect2(round(-w / 2), top, round(w), 13)
		draw_rect(r.grow(1), Color("1b1f2a"))
		draw_rect(r, Color("fffdf7"))
		draw_rect(Rect2(-2, top + 13, 5, 2), Color("1b1f2a"))
		draw_rect(Rect2(-1, top + 13, 3, 1), Color("fffdf7"))
		draw_string(f, Vector2(r.position.x + 4, top + 10), bubble, HORIZONTAL_ALIGNMENT_LEFT, -1, Px.FS, Color("1b1f2a"))
