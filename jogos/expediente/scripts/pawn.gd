class_name Pawn
extends Node2D
## Boneco em pixel: folha montada na hora pelo BodyGen (peças sorteadas pelo id).
## Folha principal (andar, parado, falar, acenar, digitar, correr) + folha de AÇÕES montada em segundo plano
## quando a pessoa precisa (café, telefone, celular, espreguiçar, cochilo, raiva, comemorar, apontar, caixa,
## sofá, conversa em dupla). Enquanto a de ações não fica pronta, toca a parecida da principal.
## Por cima: emotes em balão, expressão no rosto, objeto na mão, vapor, Zzz, suor, poeira da corrida.

signal arrived
signal anim_done(a: String)

const SEAT_DX: float = 17.0
const FPS: Dictionary = {"run": 15.0, "walk": 12.0, "idle": 5.0, "talk": 9.0, "wave": 11.0, "type": 10.0, "sit": 1.0}
## ação -> [em pé, sentado]
const ACT_ANIM: Dictionary = {
	"cafe": ["sip", "sip_sit"], "telefone": ["phone", "phone_sit"], "celular": ["phone_look", "phone_look_sit"],
	"espreguicar": ["stretch", "stretch_sit"], "cochilo": ["idle", "doze"], "raiva": ["angry", "type_fast"],
	"comemorar": ["cheer", "cheer_sit"], "aplaudir": ["clap", "clap_sit"], "apontar": ["point", "sit_idle"],
	"caixa": ["carry_idle", "sit_idle"], "bandeja": ["carry_idle", "sit_idle"], "sofa": ["sofa", "sofa"],
	"rir": ["laugh", "cheer_sit"], "ouvir": ["listen", "sit_idle"], "pensar": ["cross", "think"],
	"impaciente": ["tap_foot", "sit_idle"], "relogio": ["watch", "sit_idle"], "bracos": ["cross", "sit_idle"],
	"dupla": ["talk", "sit_idle"],
}
## quem espera na mesa: parado -> bate o pé -> olha o relógio -> cruza os braços -> bravo
const WAIT_ANIMS: Array = ["idle", "tap_foot", "watch", "cross", "angry"]

## relógio do jogo (o sistema people_life atualiza) para a mesa viva
static var clock: float = 600.0
static var _desk_busy: int = 0
static var _desk_n: int = 0

var id: String = ""
var spr: Sprite2D
var fx: Node2D  # camada por cima do boneco (emotes, rosto, objeto, vapor)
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
var m_sheet: Dictionary = {}  # meta das folhas (BodyGen)
var _tex_main: Texture2D
var _tex_acts: Texture2D
var _want: String = "idle"  # animação pedida (pode estar tocando a parecida)
var _want_acts: bool = false

# play_once
var _once: String = ""
var _then: Callable = Callable()

# ação
var act_name: String = ""
var act_t: float = 0.0
var hold: String = ""  # objeto da caixa/bandeja (box, tray, paper)

# mesa viva
var desk_live: bool = true
var _desk_cur: String = "type"
var _desk_t: float = 0.0
var _desk_counted: bool = false
var _in_live: bool = false

# espera (impaciência) 0..4
var wait_level: int = 0

# conversa em dupla: {"start": s, "segs": [...], "first": bool, "end": s}
var _duo: Dictionary = {}

# emote / rosto / suor
var expr: String = ""  # "", feliz, bravo, triste, surpreso, cansado, rindo
var _face_t: float = 0.0
var _emo: String = ""
var _emo_t: float = 0.0
var _emo_age: float = 0.0
var sweat: bool = false
var _t: float = 0.0
var _dust: Array = []
var _lk: Dictionary = {}
var force: String = ""  # vitrine/testes: toca sempre esta animação


func setup(pid: String, _look: String = "") -> Pawn:
	who = pid
	id = pid
	add_to_group("pawns")
	spr = Sprite2D.new()
	spr.region_enabled = true
	spr.centered = false
	add_child(spr)
	fx = Node2D.new()
	fx.draw.connect(_draw_fx)
	add_child(fx)
	_load_sheet()
	frame_t = randf() * 2.0
	_desk_t = randf_range(4.0, 14.0)
	_t = randf() * 10.0
	if pid == "player" or pid == "me":
		desk_live = false
		_ask_acts()
	play("idle")
	return self


func _load_sheet() -> void:
	var sh: Dictionary = BodyGen.for_person(who)
	m_sheet = sh["meta"]
	_lk = sh.get("lk", {})
	_tex_main = sh["tex"]
	_tex_acts = null
	_want_acts = false
	spr.texture = _tex_main
	speed = 50.0 * float(m_sheet.get("speed", 1.0))


## Monta o boneco de novo (o jogador trocou o visual no criador).
func reload() -> void:
	BodyGen.forget(who)
	_load_sheet()
	if who == "player":
		_ask_acts()
	_apply()


func _exit_tree() -> void:
	if _desk_counted:
		_desk_busy -= 1
		_desk_counted = false
	if _in_live:
		_desk_n -= 1
		_in_live = false


# ---------------------------------------------------------------- animação

func play(a: String) -> void:
	if a == "walk":
		if act_t > 0.0 and (act_name == "caixa" or act_name == "bandeja"):
			a = "carry"
		elif running and _has("run"):
			a = "run"
	_want = a
	var r: String = _resolve(a)
	if r == anim and spr.region_rect.size.x > 0:
		return
	anim = r
	frame = 0
	_apply()


## Anima uma vez e depois chama `then` (ou volta ao que estava).
func play_once(a: String, then: Callable = Callable()) -> void:
	_once = a
	_then = then
	frame_t = 0.0
	frame = 0
	_want = a
	anim = _resolve(a)
	_apply()


func _resolve(a: String) -> String:
	var anims: Dictionary = m_sheet.get("anims", {})
	if not anims.has(a):
		return "idle"
	if str(anims[a]["sheet"]) == "acts":
		if _tex_acts == null:
			_ask_acts()
			return str(BodyGen.FALLBACK.get(a, "idle"))
	return a


func _ask_acts() -> void:
	if _tex_acts != null:
		return
	_want_acts = true
	_tex_acts = BodyGen.acts_tex(who)
	if _tex_acts != null:
		_want_acts = false


func _has(a: String) -> bool:
	var m: Dictionary = m_sheet
	return not m.is_empty() and (m["anims"] as Dictionary).has(a)


func _info() -> Dictionary:
	return m_sheet["anims"].get(anim, m_sheet["anims"]["idle"])


func face(dir: int) -> void:
	if dir == 0:
		return
	facing = 1 if dir > 0 else -1
	_apply()


func _apply() -> void:
	var m: Dictionary = m_sheet
	var a: Dictionary = _info()
	var n: int = int(a["n"])
	var f: int = frame % n
	var w: float = float(a["w"])
	var h: float = float(a["h"])
	spr.texture = _tex_acts if str(a["sheet"]) == "acts" and _tex_acts != null else _tex_main
	spr.region_rect = Rect2(f * float(m["cw"]), float(a["row"]) * float(m["ch"]), w, h)
	spr.flip_h = facing < 0
	# âncora: centro embaixo (3 px de folga) = pé da pessoa / assento
	spr.position = Vector2(-floor(w / 2.0), -h + 3.0)
	if bool(a["seated"]):
		spr.position.x -= SEAT_DX * facing
	if fx:
		fx.queue_redraw()


## Ponto da folha (quadro atual) -> coordenada local do boneco.
func cell_to_local(v: Vector2) -> Vector2:
	var w: float = float(_info()["w"])
	var x: float = v.x if facing > 0 else (w - 1.0 - v.x)
	return Vector2(spr.position.x + x, spr.position.y + v.y)


func head_local() -> Vector2:
	var a: Dictionary = _info()
	return cell_to_local(a["head"][frame % int(a["n"])])


func hand_local() -> Vector2:
	var a: Dictionary = _info()
	return cell_to_local(a["hand"][frame % int(a["n"])])


func _process(delta: float) -> void:
	_t += delta
	if _want_acts:
		_tex_acts = BodyGen.acts_tex(who)
		if _tex_acts != null:
			_want_acts = false
			if _want != anim:
				anim = _resolve(_want)
				_apply()
	if act_t > 0.0:
		act_t -= delta
		if act_t <= 0.0:
			_end_act()
	if _face_t > 0.0:
		_face_t -= delta
		if _face_t <= 0.0:
			set_face("")
	if not sitting and _in_live:
		_desk_n -= 1
		_in_live = false
	if target_x != INF:
		if _once != "":
			_finish_once()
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
	elif force != "":
		play(force)
	elif _once != "":
		pass
	elif act_t > 0.0:
		play(_act_anim())
	elif waving > 0.0:
		waving -= delta
		play("wave")
		if waving <= 0.0:
			play("idle")
	elif talk_on:
		play("talk")
	elif sitting:
		play(_desk_anim(delta))
	elif _want in ["walk", "run", "carry"]:
		play("walk")
	else:
		play(WAIT_ANIMS[clampi(wait_level, 0, WAIT_ANIMS.size() - 1)] if wait_level > 0 else "idle")
	if anim == "run" and not running:
		play("walk")
	var a: Dictionary = _info()
	var fps: float = float(a.get("fps", FPS.get(anim, 8.0)))
	if anim == "walk" or anim == "carry":
		fps *= float(m_sheet.get("walk_fps", 1.0)) * (1.6 if running and anim == "walk" else 1.0)
	frame_t += delta * fps
	var nf: int = int(frame_t)
	if _once != "" and nf >= int(a["n"]):
		_finish_once()
		return
	if nf != frame:
		frame = nf
		_apply()
		if anim == "run" and frame % 4 == 0:
			_dust.append([position.x - facing * 5.0, position.y, 0.0, -facing])
	if _bubble_t > 0.0:
		_bubble_t -= delta
		if _bubble_t <= 0.0:
			bubble = ""
	if _emo_t > 0.0:
		_emo_t -= delta
		_emo_age += delta
		if _emo_t <= 0.0:
			_emo = ""
	for d in _dust:
		d[2] = float(d[2]) + delta
	_dust = _dust.filter(func(d: Array) -> bool: return float(d[2]) < 0.45)
	queue_redraw()
	fx.queue_redraw()


func _finish_once() -> void:
	var a: String = _once
	_once = ""
	var cb: Callable = _then
	_then = Callable()
	anim_done.emit(a)
	if cb.is_valid():
		cb.call()


# ---------------------------------------------------------------- mesa viva

func _desk_anim(delta: float) -> String:
	if not typing:
		return "sit_idle" if who == "player" else "sit"
	if not desk_live:
		return "type_fast" if sweat else "type"
	if not _in_live:
		_in_live = true
		_desk_n += 1
	_desk_t -= delta
	if _desk_t <= 0.0:
		_desk_pick()
	return _desk_cur


func _desk_pick() -> void:
	if _desk_counted:
		_desk_busy -= 1
		_desk_counted = false
	var hm: float = clock
	var w: Dictionary = {"type": 55.0, "think": 15.0, "sit_idle": 15.0, "sip_sit": 10.0, "stretch_sit": 5.0}
	if hm < 630.0:
		w["sip_sit"] = 22.0
	elif hm >= 780.0 and hm < 900.0:
		w["stretch_sit"] = 11.0
		w["sit_idle"] = 20.0
		w["type"] = 45.0
	elif hm >= 1000.0:
		w["stretch_sit"] = 9.0
		w["think"] = 20.0
	# não deixa todo mundo parar ao mesmo tempo
	var cap: int = maxi(1, int(ceil(_desk_n * 0.4)))
	var pick: String = "type"
	if _desk_cur == "type" and _desk_busy < cap:
		var tot: float = 0.0
		for k in w:
			tot += float(w[k])
		var r: float = randf() * tot
		for k in w:
			r -= float(w[k])
			if r <= 0.0:
				pick = k
				break
	_desk_cur = pick
	if pick == "type":
		_desk_t = randf_range(6.0, 15.0)
		return
	_desk_busy += 1
	_desk_counted = true
	_ask_acts()
	if pick == "stretch_sit":
		_desk_t = 999.0
		play_once("stretch_sit", func() -> void:
			_desk_cur = "type"
			_desk_t = randf_range(6.0, 12.0)
			if _desk_counted:
				_desk_busy -= 1
				_desk_counted = false)
	else:
		_desk_t = randf_range(3.0, 6.5)


# ---------------------------------------------------------------- ações

## Ação animada (cafe, telefone, celular, espreguicar, cochilo, raiva, comemorar, aplaudir, apontar,
## caixa, bandeja, sofa, rir, ouvir, pensar, impaciente, relogio, bracos, dupla). secs <= 0 para.
func act(name: String, secs: float = 3.0) -> void:
	if secs <= 0.0 or name == "":
		_end_act()
		return
	if not ACT_ANIM.has(name):
		return
	if act_name != "":
		_end_act(false)
	act_name = name
	act_t = secs
	_ask_acts()
	if (name == "caixa" or name == "bandeja") and hold == "":
		hold = "tray" if name == "bandeja" else "box"
	match name:
		"cochilo":
			if sitting:
				emote("zzz", secs)
			else:
				emote("zzz", minf(secs, 2.5))
		"raiva":
			emote("raiva", minf(secs, 2.5))
			set_face("bravo", secs)
		"comemorar", "aplaudir", "rir":
			set_face("rindo" if name == "rir" else "feliz", secs)
			if name == "rir":
				emote("nota", minf(secs, 2.0))
		"dupla":
			if _duo.is_empty():
				_duo = _make_duo(secs, randf() < 0.5)
	if _once != "":
		_once = ""
		_then = Callable()


## Dois conversam: vez de falar e de ouvir, se olham; no fim às vezes riem.
static func pair(a: Pawn, b: Pawn, secs: float = 8.0) -> void:
	if a == null or b == null:
		return
	var d: Dictionary = a._make_duo(secs, true)
	a._duo = d
	var d2: Dictionary = d.duplicate()
	d2["first"] = false
	b._duo = d2
	a.act("dupla", secs)
	b.act("dupla", secs)
	if not a.sitting and not b.sitting:
		a.face(1 if b.position.x > a.position.x else -1)
		b.face(1 if a.position.x > b.position.x else -1)


func _make_duo(secs: float, first: bool) -> Dictionary:
	var segs: Array = []
	var tot: float = 0.0
	while tot < secs:
		var s: float = randf_range(1.5, 3.0)
		segs.append(s)
		tot += s
	return {"start": Time.get_ticks_msec() / 1000.0, "segs": segs, "first": first, "laugh": randf() < 0.4}


func _act_anim() -> String:
	var pair2: Array = ACT_ANIM.get(act_name, ["idle", "sit_idle"])
	var a: String = str(pair2[1] if sitting else pair2[0])
	if act_name == "dupla" and not _duo.is_empty():
		var el: float = Time.get_ticks_msec() / 1000.0 - float(_duo["start"])
		var idx: int = 0
		var acc: float = 0.0
		for s in _duo["segs"]:
			acc += float(s)
			if el < acc:
				break
			idx += 1
		var mine: bool = (idx % 2 == 0) == bool(_duo["first"])
		if sitting:
			return "sit_idle"
		return "talk" if mine else "listen"
	return a


func _end_act(follow: bool = true) -> void:
	var was: String = act_name
	act_name = ""
	act_t = 0.0
	if was == "caixa" or was == "bandeja":
		hold = ""
	if was == "dupla" and follow and bool(_duo.get("laugh", false)) and not sitting and target_x == INF:
		_duo = {}
		act("rir", 1.4)
		return
	_duo = {}
	if was == "cochilo" and follow:
		emote("!", 1.0)


func set_face(kind: String, secs: float = 0.0) -> void:
	expr = kind
	_face_t = secs
	if kind == "":
		BodyGen.faces.erase(who)
	else:
		BodyGen.faces[who] = kind


## Emote em balão por cima da cabeça (!, ?, coracao, raiva, suor, ideia, zzz, nota, cafe, ..., dinheiro).
func emote(kind: String, secs: float = 2.2) -> void:
	if not Emotes.ICONS.has(kind) and kind != "suor" and kind != "zzz":
		say(kind, secs)
		return
	if _emo == kind and _emo_t > 0.0:
		_emo_t = maxf(_emo_t, secs)
		return
	_emo = kind
	_emo_t = secs
	_emo_age = 0.0


# ---------------------------------------------------------------- andar / sentar

func walk_to(x: float) -> void:
	sitting = false
	if act_name != "" and act_name != "caixa" and act_name != "bandeja":
		_end_act(false)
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
	_desk_cur = "type"
	if act_name in ["dupla", "ouvir", "apontar", "impaciente", "relogio", "bracos", "rir", "caixa", "bandeja"]:
		_end_act(false)
	wait_level = 0
	play("type" if type_on else "sit")
	_apply()


func stand_up() -> void:
	sitting = false
	if _desk_counted:
		_desk_busy -= 1
		_desk_counted = false
	_desk_cur = "type"
	if _once != "":
		_once = ""
		_then = Callable()
	play("idle")


func say(text: String, secs: float = 2.5) -> void:
	bubble = text
	_bubble_t = secs
	if fx:
		fx.queue_redraw()


# ---------------------------------------------------------------- desenho

func _draw() -> void:
	if shadow and not _info()["seated"]:
		var a: Dictionary = _info()
		var lift: float = float(a["lift"][frame % int(a["n"])]) if a.has("lift") else 0.0
		var sh: float = clampf(lift, 0.0, 4.0)
		draw_rect(Rect2(-8 + sh, 1, 16 - sh * 2, 2), Color(0, 0, 0, 0.18 - sh * 0.02))
		draw_rect(Rect2(-6 + sh, 2, 12 - sh * 2, 1), Color(0, 0, 0, 0.12))


func _draw_fx() -> void:
	if m_sheet.is_empty():
		return
	var a: Dictionary = _info()
	var fi: int = frame % int(a["n"])
	# rosto: expressão por cima do quadro
	if expr != "" and a.has("face") and int(a["face"][fi]) > 0 and not _lk.is_empty():
		var lay: Dictionary = BodyGen.face_layer(_lk, expr)
		var hd: Vector2 = a["head"][fi]
		var parts: Array = ["eyes", "mouth"] if int(a["face"][fi]) == 1 else ["eyes"]
		for part in parts:
			for rel in lay[part]:
				var q: Vector2 = cell_to_local(hd + Vector2(rel))
				fx.draw_rect(Rect2(q, Vector2.ONE), lay[part][rel])
	# objeto na mão
	var obj: String = ""
	if anim in ["sip", "sip_sit"]:
		obj = "cup"
	elif anim in ["phone", "phone_sit"]:
		obj = "phone"
	elif anim in ["phone_look", "phone_look_sit"]:
		obj = "phone_flat"
	elif anim in ["carry", "carry_idle"]:
		obj = hold if hold != "" else "box"
	if obj != "":
		var hand: Vector2 = cell_to_local(a["hand"][fi])
		Emotes.draw_hold(fx, obj, hand, facing, _t)
	var head: Vector2 = cell_to_local(a["head"][fi])
	var behind: Vector2 = Vector2(head.x - (12.0 if facing > 0 else 0.0), head.y - 5.0)
	if sweat:
		Emotes.draw_emote(fx, "suor", behind, _t, 9.0)
	if _emo != "":
		var at: Vector2 = Vector2(head.x, head.y - 4)
		if _emo == "suor":
			at = behind
		elif _emo == "zzz":
			at = Vector2(head.x + (2 if facing > 0 else -12), head.y - 2)
		Emotes.draw_emote(fx, _emo, at, _emo_age, _emo_t)
	if not _dust.is_empty():
		Emotes.dust(fx, _dust, position)
	if bubble != "":
		var f: Font = Px.font()
		var w: float = f.get_string_size(bubble, HORIZONTAL_ALIGNMENT_LEFT, -1, Px.FS).x + 8
		var bt: float = minf(-82.0, head.y - 34.0)
		var r: Rect2 = Rect2(round(-w / 2), bt, round(w), 13)
		fx.draw_rect(r.grow(1), Color("1b1f2a"))
		fx.draw_rect(r, Color("fffdf7"))
		fx.draw_rect(Rect2(-2, bt + 13, 5, 2), Color("1b1f2a"))
		fx.draw_rect(Rect2(-1, bt + 13, 3, 1), Color("fffdf7"))
		fx.draw_string(f, Vector2(r.position.x + 4, bt + 10), bubble, HORIZONTAL_ALIGNMENT_LEFT, -1, Px.FS, Color("1b1f2a"))
