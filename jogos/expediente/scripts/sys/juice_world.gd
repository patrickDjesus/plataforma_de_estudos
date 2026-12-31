extends DaySystem
## Leva H: o prédio soa. Ambiente por andar (copa, servidores, padaria, escritório, depósito, rua),
## chuva quando o tempo fecha, passos pelo piso, elevador (motor, porta, "ding"), carros na rua,
## sino da porta quando um cliente compra e música abafada dentro do elevador.

var kinds: Array = []  # tipo de som de cada andar
var _floor: int = -99
var _riding: bool = false
var _step_frame: Dictionary = {}  # pawn id -> último quadro tocado
var _lift_y: float = 0.0
var _lift_moving: bool = false
var _lift_door: float = 1.0
var _event_t: float = 4.0
var _thunder_t: float = 12.0
var _rain: bool = false


func _init() -> void:
	order = 910


func on_start() -> void:
	var o: Office = day.office
	if o == null:
		return
	for i in o.floors.size():
		kinds.append(_kind_of(o.floors[i], i))
	_lift_y = o.lift_y
	_lift_door = o.lift_door
	if o.has_signal("customer_bought"):
		o.customer_bought.connect(func(_it: String) -> void:
			if o.player and o.player.floor_i <= 1:
				Sfx.play("door_bell", 1.0, -8.0 if o.player.floor_i == 0 else -16.0))


static func _kind_of(fl: Dictionary, i: int) -> String:
	var props: Array = []
	var desks: int = 0
	for it in fl.get("items", []):
		if str(it.get("t", "")) == "prop":
			props.append(str(it.get("s", "")))
		elif str(it.get("t", "")) == "desk":
			desks += 1
	if props.has("server"):
		return "servidores"
	if props.has("oven") or props.has("bread"):
		return "padaria"
	if props.has("coffee") and desks <= 1:
		return "copa"
	if i == 0:
		return "rua"
	if desks == 0 and (props.has("boxes") or props.has("shelf")):
		return "deposito"
	return "escritorio"


func on_end(_r: Dictionary) -> void:
	Sfx.room("")
	Sfx.loop("amb_chuva", false)
	Sfx.loop("lift_motor", false)
	Music.muffle("elevador", false)


func _exit_tree() -> void:
	Sfx.room("")
	Sfx.loop("amb_chuva", false)
	Sfx.loop("lift_motor", false)
	Music.muffle("elevador", false)


func _process(delta: float) -> void:
	if day == null or day.over or day.office == null:
		return
	var o: Office = day.office
	var pl: Pawn = o.player
	if pl == null:
		return
	# andar e elevador
	var riding: bool = o._riding(pl)
	if riding != _riding:
		_riding = riding
		Music.muffle("elevador", riding, 800.0)
	var fl: int = clampi(pl.floor_i, 0, maxi(0, kinds.size() - 1))
	if fl != _floor or kinds.is_empty():
		_floor = fl
		if not kinds.is_empty():
			var k: String = kinds[fl]
			Sfx.room("amb_" + k, -4.0 if day.in_pc else 0.0)
	if not kinds.is_empty():
		Sfx.room("amb_" + str(kinds[fl]), -7.0 if day.in_pc else 0.0)
	# chuva
	var wet: bool = str(o.weather) in ["chuva", "tempestade"]
	if wet != _rain:
		_rain = wet
		Sfx.loop("amb_chuva", wet, -2.0 if fl == 0 or fl == o.n_floors - 1 else -8.0)
	if str(o.weather) == "tempestade":
		_thunder_t -= delta
		if _thunder_t <= 0.0:
			_thunder_t = randf_range(14.0, 40.0)
			Sfx.play("thunder", randf_range(0.8, 1.1), -6.0, "Ambiente")
	if o.frozen:
		return
	_steps(o, pl)
	_lift(o, pl, delta)
	_cars(o, pl)
	_events(fl, delta)


func _step_name(o: Office, fl: int) -> String:
	var st: String = str((o.floors[clampi(fl, 0, o.floors.size() - 1)] as Dictionary).get("style", "wood"))
	return "step_" + ({"carpet": "carpet", "tile": "tile"}.get(st, "wood") as String)


func _steps(o: Office, pl: Pawn) -> void:
	var list: Array = [pl]
	for id in o.people:
		var q: Pawn = o.people[id]
		if q != pl and q.floor_i == pl.floor_i and absf(q.position.x - pl.position.x) < 110.0:
			list.append(q)
	for q2 in list:
		var p: Pawn = q2
		if not (p.anim in ["walk", "run"]) or o._riding(p):
			continue
		var key: int = p.get_instance_id()
		if int(_step_frame.get(key, -1)) == p.frame:
			continue
		_step_frame[key] = p.frame
		if p.frame % 4 != 0:
			continue
		var db: float = (-6.0 if p.anim == "walk" else -3.0) if p == pl else -16.0
		Sfx.play(_step_name(o, p.floor_i), 1.12 if p.anim == "run" else 1.0, db)


func _lift(o: Office, pl: Pawn, _delta: float) -> void:
	var dy: float = absf(o.lift_y - _lift_y)
	var moving: bool = dy > 0.01
	var dist_f: float = absf(o.lift_y - o.fy(pl.floor_i)) / Office.FH
	var dist_x: float = absf(pl.position.x - o.lift_x()) / 60.0
	var db: float = clampf(-4.0 * dist_f - 1.5 * dist_x, -30.0, 0.0)
	if _riding:
		db = 0.0
	if moving:
		Sfx.loop("lift_motor", true, db - 4.0, 0.9 + 0.25 * clampf(dy / maxf(get_process_delta_time(), 0.001) / 230.0, 0.0, 1.0), "Efeitos")
	elif _lift_moving:
		Sfx.loop("lift_motor", false)
		Sfx.play("lift_ding", 1.0, db - 2.0)
	if _lift_door >= 0.99 and o.lift_door < 0.99:
		Sfx.play("lift_door", 1.0, db - 4.0)
	_lift_moving = moving
	_lift_y = o.lift_y
	_lift_door = o.lift_door


func _cars(o: Office, pl: Pawn) -> void:
	if pl.floor_i > 1:
		return
	var mid: float = o.W / 2.0
	for c in o.cars:
		var x: float = float(c.get("x", 0.0))
		if c.has("_hx"):
			var px: float = float(c["_hx"])
			if (px - mid) * (x - mid) <= 0.0 and px != x:
				Sfx.play("car_pass", clampf(absf(float(c.get("v", 70.0))) / 70.0, 0.8, 1.2), -8.0 if pl.floor_i == 0 else -16.0, "Ambiente")
		c["_hx"] = x


func _events(fl: int, delta: float) -> void:
	_event_t -= delta
	if _event_t > 0.0 or kinds.is_empty():
		return
	_event_t = randf_range(5.0, 14.0)
	var db: float = -12.0 if day.in_pc else -8.0
	match str(kinds[fl]):
		"escritorio":
			Sfx.play(["printer", "phone_far", "paper"][randi() % 3], 1.0, db - 2.0, "Ambiente")
		"copa":
			Sfx.play("cup", 1.0, db, "Ambiente")
		"padaria":
			Sfx.play(["oven", "cup", "door_bell"][randi() % 3], 1.0, db, "Ambiente")
		"deposito":
			Sfx.play("forklift", 1.0, db - 4.0, "Ambiente")
		"servidores":
			Sfx.play("printer", 0.6, db - 6.0, "Ambiente")
		"rua":
			if day.office.minute < 1050.0:
				Sfx.play("chirp", 1.0, db - 4.0, "Ambiente")
