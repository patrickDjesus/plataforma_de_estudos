extends DaySystem
## Leva D: gente com reação. Relógio da mesa viva, impaciência de quem espera na mesa, "!" de quem chega,
## quem traz o pedido aponta para a tela, comemoração (vizinhos aplaudem) na entrega de primeira, suor do
## jogador com prazo apertando, cara do chefe pelo humor, cochilo depois do almoço, cara pela afinidade.

var _wait_pawn: Pawn = null
var _last_level: int = -1
var _arrived_seen: bool = false
var _talk_seen: bool = false
var _naps: int = 0


func _init() -> void:
	order = 150


func on_start() -> void:
	Pawn.clock = day.minute
	Bus.delivered.connect(_on_delivered)
	Bus.talk_opened.connect(_on_talk_opened)


func _exit_tree() -> void:
	if Bus.delivered.is_connected(_on_delivered):
		Bus.delivered.disconnect(_on_delivered)
	if Bus.talk_opened.is_connected(_on_talk_opened):
		Bus.talk_opened.disconnect(_on_talk_opened)


func _office() -> Office:
	return day.office if day else null


func _process(_delta: float) -> void:
	var o: Office = _office()
	if o == null or day == null:
		return
	Pawn.clock = day.minute
	_visitor_step(o)


## escada de impaciência: parado -> bate o pé -> olha o relógio -> braços cruzados -> bravo
func _visitor_step(o: Office) -> void:
	var v: Pawn = o.visitor
	if _wait_pawn != null and is_instance_valid(_wait_pawn) and _wait_pawn != v:
		_wait_pawn.wait_level = 0
		_wait_pawn.set_face("")
		_wait_pawn = null
		_last_level = -1
	if v == null or day.visiting.is_empty():
		_arrived_seen = false
		_talk_seen = false
		return
	if not bool(day.visiting.get("arrived", false)):
		return
	if not _arrived_seen:
		_arrived_seen = true
		v.emote("!", 1.8)
	_wait_pawn = v
	if day.talking:
		v.wait_level = 0
		if not _talk_seen:
			_talk_seen = true
			v.act("apontar", 2.6)
		return
	var w: float = float(day.visit_wait)
	var lv: int = 0
	if w >= 10.0:
		lv = 4
	elif w >= 7.5:
		lv = 3
	elif w >= 5.0:
		lv = 2
	elif w >= 2.5:
		lv = 1
	v.wait_level = lv
	if lv != _last_level:
		_last_level = lv
		match lv:
			1:
				v.emote("...", 2.0)
			2:
				v.emote("?", 2.0)
			3:
				v.emote("suor", 3.0)
				v.set_face("cansado")
			4:
				v.emote("raiva", 3.0)
				v.set_face("bravo")


func on_minute(m: int) -> void:
	var o: Office = _office()
	if o == null:
		return
	_player_sweat(o)
	_boss_face(o)
	# depois do almoço alguém cochila na mesa (um ou dois por dia)
	if m >= 810 and m <= 870 and _naps < 2 and randf() < 0.04:
		var seated: Array = []
		for pid in o.people:
			var p: Pawn = o.people[pid]
			if p != o.player and p.sitting and p.typing and p.act_name == "" and p != o.visitor:
				seated.append(p)
		if not seated.is_empty():
			_naps += 1
			(seated[randi() % seated.size()] as Pawn).act("cochilo", randf_range(18.0, 30.0))


func _player_sweat(o: Office) -> void:
	if o.player == null:
		return
	var tight: bool = false
	for t in day.tasks:
		if str(t.get("status", "")) != "aberto" or not t.has("deadline") or not (t.get("arrived") is float or t.get("arrived") is int):
			continue
		var span: float = maxf(1.0, float(t["deadline"]) - float(t["arrived"]))
		if (float(t["deadline"]) - day.minute) < span * 0.2:
			tight = true
	o.player.sweat = tight


func _boss_face(o: Office) -> void:
	var boss: String = str(G.comp().get("boss", ""))
	var p: Pawn = o.pawn_of(boss)
	if p == null or p == _wait_pawn:
		return
	var want: String = "bravo" if day.mood < 35.0 else ("feliz" if day.mood > 75.0 else "")
	if p.expr != want and p._face_t <= 0.0:
		p.set_face(want)


func _on_delivered(t: Dictionary, res: Dictionary) -> void:
	var o: Office = _office()
	if o == null or o.player == null:
		return
	var from: Pawn = o.pawn_of(str(t.get("from", "")))
	if bool(res.get("ok", false)):
		if from:
			from.emote("coracao", 2.5)
			from.set_face("feliz", 5.0)
		if int(t.get("tries", 0)) == 1:
			o.player.act("comemorar", 1.8)
			o.player.set_face("rindo", 2.5)
			# quem está perto aplaude
			var n: int = 0
			for pid in o.people:
				var q: Pawn = o.people[pid]
				if q == o.player or q.floor_i != o.player.floor_i or q.target_x != INF:
					continue
				if absf(q.position.x - o.player.position.x) < 150.0 and n < 4:
					n += 1
					_clap_later(q, 0.15 * n)
	else:
		if from:
			from.emote("?", 2.2)
			from.set_face("triste", 3.0)
		o.player.emote("suor", 2.0)


func _clap_later(q: Pawn, delay: float) -> void:
	await get_tree().create_timer(delay).timeout
	if is_instance_valid(q):
		q.act("aplaudir", 1.6)


func _on_talk_opened(pid: String) -> void:
	var o: Office = _office()
	if o == null:
		return
	var p: Pawn = o.pawn_of(pid)
	if p == null:
		return
	var lv: int = Talk.level(G.aff(pid))
	if lv >= 3:
		p.set_face("feliz", 6.0)
		p.emote("coracao", 1.5)
	elif lv >= 2:
		p.set_face("feliz", 4.0)
	elif G.aff(pid) < 8.0:
		p.set_face("cansado", 4.0)
