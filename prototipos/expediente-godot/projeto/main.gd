extends Node3D

# Expediente: o dia de trabalho, os pedidos e as pessoas.

const World = preload("res://world.gd")
const Person = preload("res://person.gd")
const UI = preload("res://ui.gd")
const Data = preload("res://data.gd")
const Sql = preload("res://sqlb.gd")
const Sfx = preload("res://sfx.gd")

const DAY_END: int = 1080

var min_s: float = 2.0
var world: World
var ui: UI
var sfx: Sfx
var people: Dictionary = {}
var P: Dictionary = {}
var t: int = 540
var acc: float = 0.0
var started: bool = false
var paused: bool = true
var over: bool = false
var money: int = 0
var mood: float = 70.0
var tasks: Array = []
var chat: Array = []
var next_at: int = 542
var lv: int = 1
var used: Array = []
var deliv: int = 0
var on_time: int = 0
var returns: int = 0
var sel: int = -1
var seq: int = 0
var visitor: String = ""
var pend: Dictionary = {}
var unread: int = 0
var passer_busy: bool = false

func _ready() -> void:
	get_window().content_scale_size = Vector2i(720, 720)
	P = Data.people()
	sfx = Sfx.new()
	add_child(sfx)
	world = World.new()
	add_child(world)
	for n in P.keys():
		var p: Person = Person.new()
		p.setup(str(n), P[n])
		world.add_child(p)
		p.cam = world.cam
		p.position = World.P_OUT
		p.visible = false
		people[n] = p
	world.people = people.values()
	ui = UI.new()
	ui.game = self
	add_child(ui)
	ui.cover_start(lv)
	ui.hud_update()

func hhmm(m: int) -> String:
	return "%02d:%02d" % [m / 60, m % 60]

func open_count() -> int:
	var n: int = 0
	for tk in tasks:
		if tk["st"] != "ok":
			n += 1
	return n

func _task(id: int) -> Dictionary:
	for tk in tasks:
		if int(tk["id"]) == id:
			return tk
	return {}

func cur_task() -> Dictionary:
	return _task(sel)

func busy() -> bool:
	return ui.pc_is_open() or ui.phone_is_open() or world.cam_busy() or world.phone_state != "desk"

# ---------- início, pausa, fim ----------

func set_level(l: int) -> void:
	lv = l
	ui.cover_start(lv)

func start_day() -> void:
	if started:
		return
	started = true
	paused = false
	ui.hide_cover()
	sfx.play("start")
	_ask_ai()
	world.set_time(float(t))
	ui.hud_update()

func set_pause(on: bool) -> void:
	if not started or over:
		return
	paused = on
	if on:
		if ui.phone_is_open():
			close_phone()
		ui.cover_pause()
	else:
		ui.hide_cover()
	ui.hud_update()

func new_day() -> void:
	t = 540
	acc = 0.0
	started = false
	paused = true
	over = false
	money = 0
	mood = 70.0
	tasks = []
	chat = []
	next_at = 542
	used = []
	deliv = 0
	on_time = 0
	returns = 0
	sel = -1
	visitor = ""
	pend = {}
	unread = 0
	passer_busy = false
	for p in people.values():
		var pp: Person = p
		pp.reset()
		pp.position = World.P_OUT
	world.set_badge(0)
	world.set_time(540.0)
	world.cam_to("base", Callable())
	ui.reset()
	ui.cover_start(lv)
	ui.hud_update()

func _end_day() -> void:
	over = true
	if ui.pc_is_open():
		ui.hide_pc()
		world.cam_to("base", Callable())
	if ui.phone_is_open():
		close_phone()
	if visitor != "":
		_walk_out(visitor)
	var open: int = open_count()
	var tot: int = deliv + open
	var pct: float = float(on_time) / float(tot) if tot > 0 else 0.0
	var sc: float = pct * 70.0 + mood * 0.3
	var g: String = "D"
	var gc: Color = Color("64748b")
	if deliv > 0:
		if sc >= 85.0:
			g = "S"
			gc = Color("a855f7")
		elif sc >= 68.0:
			g = "A"
			gc = Color("16a34a")
		elif sc >= 48.0:
			g = "B"
			gc = Color("2563eb")
		else:
			g = "C"
			gc = Color("e11d48")
	var note: String = "Nenhum pedido entregue."
	if deliv > 0:
		note = "O chefe adorou seu dia." if mood >= 80.0 else ("Dia ok. Dá pra melhorar." if mood >= 50.0 else "O chefe ficou de cara feia.")
	ui.cover_end({"grade": g, "gcolor": gc, "note": note, "money": money, "deliv": deliv, "on_time": on_time, "returns": returns, "tasks": tasks})
	ui.hud_update()

# ---------- relógio ----------

func _process(dt: float) -> void:
	if started and not paused and not over and not ui.talk_open():
		acc += dt
		while acc >= min_s and not over:
			acc -= min_s
			_minute()
	if started and not paused and not over and not pend.is_empty():
		if bool(pend["here"]) and not bool(pend["talked"]) and not busy():
			_talk_pending()
	_hover()

func _minute() -> void:
	t += 1
	if t >= next_at and open_count() < 3 and visitor == "" and not passer_busy:
		_arrive(_next_raw())
		next_at = t + 15 + randi() % 16
	if t % 47 == 0 and visitor == "" and not passer_busy:
		_pass_by()
	_check_pend()
	_tick_tasks()
	world.set_time(float(t))
	if t >= DAY_END:
		_end_day()
		return
	ui.hud_update()
	if ui.pc_is_open():
		ui.pc.render_tasks()

# ---------- pedidos ----------

func _ask_ai() -> void:
	var recent: Array = used.slice(maxi(0, used.size() - 6))
	Sql.ai_ask(lv, " | ".join(PackedStringArray(recent)))

func _next_raw() -> Dictionary:
	var a: Dictionary = Sql.ai_take()
	if not a.is_empty() and P.has(a.get("de", "")):
		used.append(str(a["fala"]))
		return a
	var pool: Array = []
	for b in Data.bank():
		if int(b["lv"]) == lv and not used.has(b["fala"]) and Sql.good(str(b["sql"])):
			pool.append(b)
	if pool.is_empty():
		used = []
		for b2 in Data.bank():
			if int(b2["lv"]) == lv:
				pool.append(b2)
	var r: Dictionary = pool[randi() % pool.size()]
	used.append(str(r["fala"]))
	return r

func _add_task(raw: Dictionary) -> void:
	var mud: Dictionary = raw.get("mud", {})
	var tk: Dictionary = {"id": seq, "de": raw["de"], "fala": raw["fala"], "sql": raw["sql"], "mud": mud, "st": "novo", "got": t, "due": t + (75 if lv == 1 else 95), "late": false, "notes": [], "mud_at": -1, "draft": "", "res": {}, "verd": "", "vkind": "", "pay": 0}
	seq += 1
	if not mud.is_empty():
		tk["mud_at"] = t + 12 + randi() % 18
	tasks.append(tk)
	if sel < 0 or cur_task().get("st", "ok") == "ok":
		if ui.pc_is_open():
			save_draft(ui.pc.code.text)
			sel = int(tk["id"])
			ui.pc.load_task(tk)
		else:
			sel = int(tk["id"])
	elif ui.pc_is_open():
		ui.pc.render_tasks()
	ui.hud_update()

func _arrive(raw: Dictionary) -> void:
	_ask_ai()
	if raw["canal"] == "pessoa" and visitor == "":
		visitor = raw["de"]
		pend = {"raw": raw, "here": false, "talked": false, "since": 0}
		var p: Person = people[visitor]
		p.reset()
		p.position = World.P_OUT
		p.yaw = PI * 0.5
		sfx.play("knock")
		p.go(world.path_in(), _visitor_at_desk.bind(p))
	else:
		_add_task(raw)
		_push_chat(str(raw["de"]), str(raw["fala"]), false)

func _visitor_at_desk(p: Person) -> void:
	p.look_cam = true
	p.face(0.0, _visitor_wave.bind(p))

func _visitor_wave(p: Person) -> void:
	p.wave(1.3, _visitor_here)

func _visitor_here() -> void:
	if pend.is_empty():
		return
	pend["here"] = true
	pend["since"] = t
	if busy():
		ui.toast(visitor + " está na sua mesa", "Ir pra mesa", _go_desk, 9.0)

func _go_desk() -> void:
	if ui.pc_is_open():
		close_pc()
	if ui.phone_is_open():
		close_phone()

func _talk_pending() -> void:
	if pend.is_empty() or paused:
		return
	pend["talked"] = true
	var raw: Dictionary = pend["raw"]
	var n: String = raw["de"]
	var p: Person = people[n]
	p.talking = true
	var info: Dictionary = P[n]
	ui.say(p, n, str(info["cargo"]), info["shirt"], str(raw["fala"]), _accept_visitor)

func _accept_visitor() -> void:
	if pend.is_empty():
		return
	var raw: Dictionary = pend["raw"]
	_add_task(raw)
	sfx.play("click")
	_walk_out(str(raw["de"]))

func _walk_out(n: String) -> void:
	var p: Person = people[n]
	p.talking = false
	p.look_cam = false
	if ui.talk_open():
		ui.hide_talk()
	p.go(world.path_out(), _hide_person.bind(p))
	visitor = ""
	pend = {}

func _hide_person(p: Person) -> void:
	p.visible = false

func _check_pend() -> void:
	if pend.is_empty() or not bool(pend["here"]) or bool(pend["talked"]):
		return
	if t - int(pend["since"]) >= 10:
		var raw: Dictionary = pend["raw"]
		_walk_out(str(raw["de"]))
		mood = maxf(0.0, mood - 3.0)
		_add_task(raw)
		_push_chat(str(raw["de"]), "Passei aí e você não estava. " + str(raw["fala"]), false)

func _pass_by() -> void:
	var p: Person = people["Marcos"]
	if p.visible:
		return
	passer_busy = true
	p.reset()
	p.position = World.P_OUT
	p.yaw = PI * 0.5
	p.go(world.path_cooler_in(), _passer_at_cooler.bind(p))

func _passer_at_cooler(p: Person) -> void:
	p.face(PI, _passer_drink.bind(p))

func _passer_drink(p: Person) -> void:
	p.drink(3.2, _passer_leave.bind(p))

func _passer_leave(p: Person) -> void:
	p.go(world.path_cooler_out(), _passer_gone.bind(p))

func _passer_gone(p: Person) -> void:
	p.visible = false
	p.cup.visible = false
	passer_busy = false

func _tick_tasks() -> void:
	for tk in tasks:
		if tk["st"] == "ok":
			continue
		if int(tk["mud_at"]) > 0 and t >= int(tk["mud_at"]):
			var m: Dictionary = tk["mud"]
			tk["mud_at"] = -1
			tk["sql"] = m["sql"]
			var notes: Array = tk["notes"]
			notes.append(m["fala"])
			tk["due"] = int(tk["due"]) + 15
			tk["mud"] = {}
			_push_chat(str(tk["de"]), "Mudança no pedido: " + str(m["fala"]), false)
			if ui.pc_is_open():
				ui.pc.render_goal()
		if not bool(tk["late"]) and t > int(tk["due"]):
			tk["late"] = true
			mood = maxf(0.0, mood - 8.0)
			_push_chat(str(tk["de"]), "Cadê aquele pedido? Já passou do horário...", false)

func _push_chat(de: String, text: String, me: bool) -> void:
	chat.append({"de": de, "text": text, "h": hhmm(t), "me": me})
	if ui.phone_is_open():
		ui.phone.render()
		sfx.play("msg")
	elif not me:
		unread += 1
		sfx.play("buzz")
		world.buzz()
		world.set_badge(unread)
		ui.toast(de + " mandou mensagem", "Ver", open_phone, 6.0)
	ui.hud_update()

# ---------- PC e celular ----------

func open_pc() -> void:
	if not started or over or paused:
		return
	if ui.talk_open():
		ui.toast("Responda " + visitor + " primeiro.")
		return
	if world.phone_state == "moving" or world.cam_busy() or ui.pc_is_open():
		return
	if ui.phone_is_open() or world.phone_state == "up":
		ui.hide_phone()
		world.phone_down()
	sfx.play("click")
	world.cam_to("pc", ui.show_pc)

func close_pc() -> void:
	if not ui.pc_is_open():
		return
	ui.hide_pc()
	world.cam_to("base", Callable())

func open_phone() -> void:
	if not started or over or paused:
		return
	if ui.talk_open():
		ui.toast("Responda " + visitor + " primeiro.")
		return
	if world.phone_state != "desk":
		return
	if ui.pc_is_open():
		ui.hide_pc()
		world.cam_to("base", Callable())
	unread = 0
	world.set_badge(0)
	sfx.play("click")
	world.phone_up(ui.show_phone)
	ui.hud_update()

func close_phone() -> void:
	ui.hide_phone()
	world.phone_down()

func save_draft(text: String) -> void:
	var tk: Dictionary = cur_task()
	if not tk.is_empty():
		tk["draft"] = text

func select_task(id: int) -> void:
	if id == sel:
		return
	save_draft(ui.pc.code.text)
	sel = id
	sfx.play("click")
	ui.pc.load_task(cur_task())

func select_next() -> void:
	for tk in tasks:
		if tk["st"] != "ok":
			select_task(int(tk["id"]))
			ui.pc.code.grab_focus()
			return

func peek_table(n: String) -> void:
	var r: Dictionary = Sql.run("SELECT * FROM " + n + " LIMIT 60")
	sfx.play("click")
	ui.pc.show_run(r, "Tabela " + n)

func run_sql(code: String) -> void:
	if paused or over or code.strip_edges() == "":
		return
	var r: Dictionary = Sql.run(code)
	var tk: Dictionary = cur_task()
	if not tk.is_empty():
		tk["draft"] = code
		tk["res"] = r
		tk["verd"] = ""
		tk["vkind"] = ""
	sfx.play("click")
	ui.pc.show_run(r, "")

func deliver_sql(code: String) -> void:
	if paused or over:
		return
	var tk: Dictionary = cur_task()
	if tk.is_empty() or tk["st"] == "ok":
		ui.toast("Escolha um pedido aberto.")
		return
	if code.strip_edges() == "":
		ui.toast("Escreva o SQL antes de entregar.")
		return
	tk["draft"] = code
	var v: Dictionary = Sql.check(code, str(tk["sql"]))
	if not bool(v.get("ok", false)):
		returns += 1
		mood = maxf(0.0, mood - 2.0)
		sfx.play("bad")
		var msg: String = str(tk["de"]) + " devolveu: " + str(v.get("msg", "não bateu."))
		tk["verd"] = msg
		tk["vkind"] = "bad"
		tk["res"] = v
		ui.pc.show_verdict(msg, "bad", v, false)
		ui.pc.shake()
		ui.hud_update()
		return
	tk["st"] = "ok"
	deliv += 1
	var late: bool = tk["late"]
	var pay: int = int(round((120.0 if lv == 1 else 200.0) * (0.5 if late else 1.0)))
	tk["pay"] = pay
	if not late:
		on_time += 1
	money += pay
	mood = minf(100.0, mood + (2.0 if late else 6.0))
	sfx.play("ok")
	var msg2: String = "Aprovado! +R$ " + str(pay)
	if late:
		msg2 += " (atrasado: metade)"
	tk["verd"] = msg2
	tk["vkind"] = "ok"
	tk["res"] = v
	ui.pc.show_verdict(msg2, "ok", v, open_count() > 0)
	ui.pc.render_tasks()
	ui.pc.render_goal()
	ui.celebrate(pay)
	var thanks: Array = ["Perfeito, valeu!", "Show, era isso mesmo.", "Salvou meu dia!"]
	_push_chat(str(tk["de"]), "Recebi. Da próxima vez mais cedo, beleza?" if late else str(thanks[randi() % 3]), false)

# ---------- mouse e teclado ----------

func _hover() -> void:
	var ok: bool = started and not paused and not over and not busy() and not ui.talk_open() and world.view == "base"
	var hp: bool = false
	var hf: bool = false
	if ok:
		var mp: Vector2 = get_viewport().get_mouse_position()
		hp = world.monitor_rect().has_point(mp)
		hf = world.phone_rect().has_point(mp)
	world.set_hover(hp, hf)
	Input.set_default_cursor_shape(Input.CURSOR_POINTING_HAND if (hp or hf) else Input.CURSOR_ARROW)

func _unhandled_input(e: InputEvent) -> void:
	if e is InputEventMouseButton:
		var mb: InputEventMouseButton = e
		if mb.pressed and mb.button_index == MOUSE_BUTTON_LEFT and started and not paused and not over and not busy() and not ui.talk_open():
			if world.monitor_rect().has_point(mb.position):
				open_pc()
			elif world.phone_rect().has_point(mb.position):
				open_phone()
		return
	if not (e is InputEventKey):
		return
	var k: InputEventKey = e
	if not k.pressed or k.echo:
		return
	if k.keycode == KEY_ESCAPE:
		if ui.pc_is_open():
			close_pc()
		elif ui.phone_is_open():
			close_phone()
		elif started and not over:
			set_pause(not paused)
	elif k.keycode == KEY_ENTER or k.keycode == KEY_KP_ENTER:
		if ui.cover_mode == "start":
			start_day()
		elif ui.cover_mode == "pause":
			set_pause(false)
		elif ui.talk_open():
			ui._talk_ok()
	elif OS.has_feature("editor"):
		_debug(k.keycode)

func _debug(code: int) -> void:
	if code == KEY_F2:
		start_day()
		var raw: Dictionary = Data.bank()[1]
		visitor = raw["de"]
		pend = {"raw": raw, "here": true, "talked": false, "since": t}
		var p: Person = people[visitor]
		p.visible = true
		p.position = World.P_DESK
		p.yaw = 0.0
		p.look_cam = true
	elif code == KEY_F3:
		if ui.talk_open():
			ui._talk_ok()
		_add_task(Data.bank()[0])
		_add_task(Data.bank()[2])
		var tk: Dictionary = tasks[1]
		tk["late"] = true
		t = 600
		unread = 0
		open_pc()
		ui.pc.code.text = "SELECT nome, cidade\nFROM clientes\nWHERE uf = 'SP'"
		run_sql(ui.pc.code.text)
	elif code == KEY_F4:
		open_phone()
	elif code == KEY_F5:
		_end_day()
	elif code == KEY_F6:
		min_s = 0.05
