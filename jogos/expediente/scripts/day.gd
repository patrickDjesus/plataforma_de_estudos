class_name Day
extends Node
## Um expediente: relógio, chegada dos pedidos, visitas, conferência, humor e fim do dia.

signal finished(result: Dictionary)
signal quit_to_menu

const START: float = 540.0  # 09:00
const END: float = 1080.0  # 18:00
const SPEEDS: Array = [3.0, 2.0, 1.2]  # segundos reais por minuto do jogo
const LVL_MULT: Array = [1.0, 1.0, 1.25, 1.55, 1.9]
const DEADLINE: Array = [60, 60, 80, 100, 120]

var office: Office
var sql: SqlBox
var tasks: Array = []
var minute: float = START
var paused: bool = false
var earned: float = 0.0
var mood: float = 70.0
var help_used: int = 0
var delegated: int = 0
var rejections: int = 0
var first_try: int = 0
var active_s: float = 0.0
var last_input_ms: int = 0
var talking: bool = false
var visit_queue: Array = []
var visiting: Dictionary = {}
var visit_wait: float = 0.0
var in_pc: bool = false
var over: bool = false
var uid: int = 0
var promoted: bool = false

var layer: CanvasLayer
var hud: Control
var pc: PCScreen
var dialog: PanelContainer
var dialog_text: Label
var dialog_name: Label
var dialog_av: HBoxContainer
var dialog_btns: HBoxContainer
var toast_box: VBoxContainer
var hud_clock: Label
var hud_money: Label
var hud_tasks: Label
var hud_use: Button
var hud_mood: ProgressBar
var pause_cover: Control
var end_btn: Button
var fade: ColorRect
var _typing_full: String = ""
var _typing_t: float = 0.0


func start(o: Office) -> void:
	office = o
	sql = SqlBox.new()
	sql.open(G.company)
	var picked: Array = G.pick_day_tasks(G.company)
	var n: int = picked.size()
	var span: float = 420.0  # chegadas até ~16:00
	var t: float = START + 4.0
	var team: Array = G.comp()["team"]
	for i in n:
		var task: Dictionary = picked[i]
		uid += 1
		task["uid"] = uid
		task["status"] = "futuro"
		task["arrive_at"] = t
		task["hints"] = 0
		task["tries"] = 0
		task["sql"] = task.get("given", "")
		task["paid"] = 0.0
		if not team.has(task["from"]):
			task["from"] = G.comp()["boss"]
		var remote: bool = G.PEOPLE[task["from"]].get("remote", false)
		task["via"] = "chat" if remote or randf() < 0.35 else "pessoa"
		tasks.append(task)
		t += span / n * randf_range(0.7, 1.25)
	G.save["settings"]["speed"] = int(G.save["settings"].get("speed", 1))
	_build_ui()
	office.set_cam_mode("desk")
	office.monitor_clicked.connect(func() -> void:
		if not in_pc and not talking and not paused:
			enter_pc())
	last_input_ms = Time.get_ticks_msec()
	Sfx.ambience(true)
	_toast("Bom dia! Ande com A/D, elevador com W/S. Na sua mesa, E ou Espaço abre o computador.", G.comp()["color"])


func secs_per_min() -> float:
	return SPEEDS[clamp(int(G.save["settings"].get("speed", 1)), 0, 2)]


# ---------------------------------------------------------------- interface do escritório

func _build_ui() -> void:
	layer = CanvasLayer.new()
	add_child(layer)
	hud = Control.new()
	hud.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	hud.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.theme = UI.make_theme()
	layer.add_child(hud)
	# topo
	var top: PanelContainer = UI.panel(Color(0.04, 0.05, 0.07, 0.78), 16)
	top.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	top.grow_horizontal = Control.GROW_DIRECTION_BOTH
	top.offset_top = 16
	var th: HBoxContainer = UI.hbox(22)
	top.add_child(th)
	var cv: VBoxContainer = UI.vbox(0)
	cv.add_child(UI.label(G.comp()["name"].to_upper(), 12, UI.MUTED, G.font_bold))
	hud_clock = UI.label("09:00", 34, Color.WHITE, G.font_mono_bold)
	cv.add_child(hud_clock)
	th.add_child(cv)
	var mv: VBoxContainer = UI.vbox(4)
	mv.add_child(UI.label("HUMOR DO CHEFE", 12, UI.MUTED, G.font_bold))
	hud_mood = UI.bar(0.7, UI.GREEN, 10)
	hud_mood.custom_minimum_size.x = 150
	mv.add_child(hud_mood)
	hud_tasks = UI.label("", 14, UI.MUTED)
	mv.add_child(hud_tasks)
	th.add_child(mv)
	var mon: VBoxContainer = UI.vbox(0)
	mon.add_child(UI.label("GANHO HOJE", 12, UI.MUTED, G.font_bold))
	hud_money = UI.label("R$ 0", 30, Color("86efac"), G.font_title)
	mon.add_child(hud_money)
	th.add_child(mon)
	hud.add_child(top)
	# botões de baixo
	var bottom: HBoxContainer = UI.hbox(12)
	bottom.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	bottom.grow_horizontal = Control.GROW_DIRECTION_BOTH
	bottom.grow_vertical = Control.GROW_DIRECTION_BEGIN
	bottom.offset_bottom = -26
	hud_use = UI.action("Usar o computador   [Espaço]", G.comp()["color"].darkened(0.1), func() -> void: enter_pc(), false, 20)
	bottom.add_child(hud_use)
	end_btn = UI.action("Encerrar o expediente", Color("475569"), func() -> void: end_day(), false, 18)
	end_btn.visible = false
	bottom.add_child(end_btn)
	bottom.add_child(UI.ghost("Pausar  (Esc)", func() -> void: toggle_pause(), 16))
	hud.add_child(bottom)
	# avisos
	toast_box = UI.vbox(10)
	toast_box.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	toast_box.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	toast_box.offset_top = 20
	toast_box.offset_right = -20
	toast_box.custom_minimum_size.x = 380
	toast_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	# diálogo de visita
	dialog = UI.panel(Color(0.05, 0.06, 0.09, 0.95), 20)
	dialog.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	dialog.grow_horizontal = Control.GROW_DIRECTION_BOTH
	dialog.grow_vertical = Control.GROW_DIRECTION_BEGIN
	dialog.offset_bottom = -110
	dialog.custom_minimum_size = Vector2(760, 0)
	dialog.offset_left = -380
	dialog.offset_right = 380
	var dh: HBoxContainer = UI.hbox(18)
	dialog_av = UI.hbox(0)
	dh.add_child(dialog_av)
	var dv: VBoxContainer = UI.vbox(8)
	dv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	dialog_name = UI.label("", 16, UI.MUTED, G.font_bold)
	dv.add_child(dialog_name)
	dialog_text = UI.wrap_label("", 21, Color.WHITE)
	dialog_text.custom_minimum_size.x = 560
	dv.add_child(dialog_text)
	dialog_btns = UI.hbox(10)
	dialog_btns.alignment = BoxContainer.ALIGNMENT_END
	dv.add_child(dialog_btns)
	dh.add_child(dv)
	dialog.add_child(dh)
	dialog.visible = false
	hud.add_child(dialog)
	# PC
	pc = PCScreen.new()
	pc.visible = false
	layer.add_child(pc)
	pc.build(self)
	layer.add_child(toast_box)
	# pausa
	pause_cover = _pause_menu()
	pause_cover.visible = false
	layer.add_child(pause_cover)
	fade = ColorRect.new()
	fade.color = Color(0.03, 0.04, 0.06, 0.0)
	fade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	fade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(fade)


func _pause_menu() -> Control:
	var cover: ColorRect = ColorRect.new()
	cover.color = Color(0.02, 0.03, 0.05, 0.72)
	cover.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	cover.theme = UI.make_theme()
	var cc: CenterContainer = CenterContainer.new()
	cc.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	cover.add_child(cc)
	var p: PanelContainer = UI.panel()
	p.custom_minimum_size.x = 460
	var v: VBoxContainer = UI.vbox(14)
	p.add_child(v)
	var t: Label = UI.label("Pausado", 44, Color.WHITE, G.font_title)
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(t)
	var sub: Label = UI.label("O relógio da empresa está parado.", 16, UI.MUTED)
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(sub)
	v.add_child(UI.action("Continuar", G.comp()["color"], func() -> void: toggle_pause(), false, 20))
	v.add_child(UI.label("Ritmo do dia", 14, UI.MUTED, G.font_bold))
	var sp: HBoxContainer = UI.hbox(8)
	var names: Array = ["Tranquilo (27 min)", "Normal (18 min)", "Corrido (11 min)"]
	var group: ButtonGroup = ButtonGroup.new()
	for i in 3:
		var b: Button = UI.ghost(names[i], func() -> void:
			G.save["settings"]["speed"] = i
			G.write_save(), 14)
		b.toggle_mode = true
		b.button_group = group
		b.button_pressed = int(G.save["settings"].get("speed", 1)) == i
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		sp.add_child(b)
	v.add_child(sp)
	v.add_child(UI.label("Gráficos", 14, UI.MUTED, G.font_bold))
	var qrow: HBoxContainer = UI.hbox(8)
	var qgroup: ButtonGroup = ButtonGroup.new()
	for i in 3:
		var qb: Button = UI.ghost(G.QUALITY_NAMES[i], func() -> void:
			G.save["settings"]["quality"] = i
			G.write_save()
			office.apply_quality(), 14)
		qb.toggle_mode = true
		qb.button_group = qgroup
		qb.button_pressed = G.quality() == i
		qb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		qrow.add_child(qb)
	v.add_child(qrow)
	v.add_child(UI.label("Volume", 14, UI.MUTED, G.font_bold))
	var vol: HSlider = HSlider.new()
	vol.min_value = 0
	vol.max_value = 1
	vol.step = 0.05
	vol.value = float(G.save["settings"].get("volume", 0.8))
	vol.value_changed.connect(func(x: float) -> void:
		G.save["settings"]["volume"] = x
		Sfx.set_volume(x))
	v.add_child(vol)
	var row: HBoxContainer = UI.hbox(10)
	var full: Button = UI.ghost("Tela cheia", func() -> void:
		var w: Window = hud.get_window()
		w.mode = Window.MODE_WINDOWED if w.mode == Window.MODE_FULLSCREEN else Window.MODE_FULLSCREEN, 15)
	full.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(full)
	var leave: Button = UI.ghost("Desistir do dia", func() -> void:
		paused = false
		Sfx.ambience(false)
		quit_to_menu.emit(), 15)
	leave.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(leave)
	v.add_child(row)
	cc.add_child(p)
	return cover


func toggle_pause() -> void:
	if over:
		return
	paused = not paused
	office.frozen = paused
	pause_cover.visible = paused
	if paused:
		UI.pop(pause_cover.get_child(0).get_child(0))
	pc.update_hud()


# ---------------------------------------------------------------- PC

func enter_pc() -> void:
	if in_pc or over or talking:
		return
	if not office.player_seated():
		office.sit_player(func() -> void:
			if not in_pc and not talking and not paused and not over:
				enter_pc())
		return
	in_pc = true
	Sfx.play("whoosh")
	office.set_cam_mode("pc")
	hud_use.visible = false
	var tw: Tween = create_tween()
	tw.tween_interval(0.32)
	tw.tween_property(fade, "color:a", 1.0, 0.12)
	tw.tween_callback(func() -> void:
		pc.visible = true
		hud.visible = false
		pc.refresh()
		pc.update_hud())
	tw.tween_property(fade, "color:a", 0.0, 0.18)


func leave_pc() -> void:
	if not in_pc:
		return
	in_pc = false
	Sfx.play("whoosh", 0.8)
	var tw: Tween = create_tween()
	tw.tween_property(fade, "color:a", 1.0, 0.1)
	tw.tween_callback(func() -> void:
		pc.visible = false
		hud.visible = true
		hud_use.visible = true
		office.set_cam_mode("desk"))
	tw.tween_property(fade, "color:a", 0.0, 0.25)
	if not visiting.is_empty() and not talking and visiting.get("arrived", false):
		get_tree().create_timer(0.5).timeout.connect(_start_talk)


# ---------------------------------------------------------------- relógio e chegadas

func _process(delta: float) -> void:
	if over:
		return
	var focused: bool = hud.get_window().has_focus()
	if not paused and focused and Time.get_ticks_msec() - last_input_ms < 60000:
		active_s += delta
	if dialog.visible and _typing_full != "":
		_typing_t += delta * 55.0
		var n: int = min(_typing_full.length(), int(_typing_t))
		dialog_text.text = _typing_full.substr(0, n)
		if n >= _typing_full.length():
			_typing_full = ""
	if paused:
		return
	if not talking:
		minute += delta / secs_per_min()
	office.set_time(minute)
	# chegadas
	var open_n: int = 0
	for t in tasks:
		if t["status"] == "aberto":
			open_n += 1
	for t in tasks:
		if t["status"] == "futuro" and minute >= t["arrive_at"] and not t.get("queued", false):
			if open_n >= 3:
				t["arrive_at"] = minute + 15.0
				continue
			if t["via"] == "chat":
				_arrive_chat(t)
			else:
				t["queued"] = true
				visit_queue.append(t)
		if t["status"] == "delegado" and minute >= float(t["deleg_done"]):
			_delegate_done(t)
	if visiting.is_empty() and not visit_queue.is_empty():
		_start_visit(visit_queue.pop_front())
	if not visiting.is_empty() and visiting.get("arrived", false) and not talking and not in_pc and office.player_near_desk():
		_start_talk()
	if not visiting.is_empty() and visiting.get("arrived", false) and not talking:
		visit_wait += delta / secs_per_min()
		if visit_wait > 12.0:
			_visitor_gives_up()
	_update_hud()
	if minute >= END:
		end_day()


func _update_hud() -> void:
	hud_clock.text = UI.hhmm(minute)
	hud_money.text = G.money_str(earned)
	hud_mood.value = mood / 100.0
	(hud_mood.get_theme_stylebox("fill") as StyleBoxFlat).bg_color = UI.GREEN if mood >= 60 else (UI.AMBER if mood >= 35 else UI.RED)
	var open: int = 0
	var done: int = 0
	var future: int = 0
	var titles: Array = []
	for t in tasks:
		match t["status"]:
			"aberto":
				open += 1
				titles.append(t["title"])
			"entregue":
				done += 1
			"futuro":
				future += 1
	hud_tasks.text = "%d aberto%s · %d entregue%s" % [open, "" if open == 1 else "s", done, "" if done == 1 else "s"]
	end_btn.visible = open == 0 and future == 0 and visiting.is_empty() and minute > START + 30
	if Engine.get_process_frames() % 30 == 0:
		office.set_stickies(titles)
		_update_screen(open)
	if in_pc and Engine.get_process_frames() % 15 == 0:
		pc.update_hud()
		if Engine.get_process_frames() % 120 == 0:
			pc.refresh_cards_only()


func _update_screen(open: int) -> void:
	var ui: Control = office.screen_ui
	if ui.get_child_count() == 0:
		var bg: ColorRect = ColorRect.new()
		bg.color = Color("0f1420")
		bg.size = Vector2(640, 360)
		ui.add_child(bg)
		var bar: ColorRect = ColorRect.new()
		bar.color = Color("0a0e17")
		bar.size = Vector2(640, 34)
		ui.add_child(bar)
		var l: Label = UI.label(G.comp()["name"], 18, Color.WHITE, G.font_bold)
		l.position = Vector2(14, 5)
		ui.add_child(l)
		var big: Label = UI.label("", 40, Color.WHITE, G.font_title)
		big.name = "Big"
		big.position = Vector2(30, 120)
		ui.add_child(big)
		var sub: Label = UI.label("", 22, UI.MUTED)
		sub.name = "Sub"
		sub.position = Vector2(32, 180)
		ui.add_child(sub)
		var ck: Label = UI.label("", 18, Color.WHITE, G.font_mono_bold)
		ck.name = "Clock"
		ck.position = Vector2(560, 6)
		ui.add_child(ck)
		for i in 8:
			var line: ColorRect = ColorRect.new()
			line.color = [Color("60a5fa"), Color("34d399"), Color("fca5a5"), Color("e2e8f0")][i % 4]
			line.color.a = 0.35
			line.size = Vector2(randf_range(80, 380), 8)
			line.position = Vector2(30 + (i % 3) * 18, 240 + i * 13)
			ui.add_child(line)
	(ui.get_node("Big") as Label).text = "%d pedido%s aberto%s" % [open, "" if open == 1 else "s", "" if open == 1 else "s"] if open > 0 else "Tudo em dia"
	(ui.get_node("Sub") as Label).text = "Clique para trabalhar" if open > 0 else "Explore o banco enquanto espera"
	(ui.get_node("Clock") as Label).text = UI.hhmm(minute)


func _input(event: InputEvent) -> void:
	if event is InputEventMouseButton or event is InputEventKey or event is InputEventMouseMotion:
		last_input_ms = Time.get_ticks_msec()
	if over:
		return
	if event is InputEventKey and event.pressed and not event.echo:
		var k: InputEventKey = event
		if in_pc and pc.handle_key(k):
			get_viewport().set_input_as_handled()
			return
		if not in_pc and not paused and not talking and office.handle_key(k):
			get_viewport().set_input_as_handled()
			return
		if k.keycode == KEY_ESCAPE:
			if in_pc:
				leave_pc()
			else:
				toggle_pause()
			get_viewport().set_input_as_handled()
		elif k.keycode == KEY_SPACE and not in_pc and not paused:
			if talking:
				_accept_talk()
			else:
				enter_pc()
			get_viewport().set_input_as_handled()


func _arrive_chat(t: Dictionary) -> void:
	t["status"] = "aberto"
	t["arrived"] = minute
	t["deadline"] = minute + DEADLINE[int(t["lvl"])]
	pc.add_chat(t["from"], t["msg"])
	Sfx.play("notify")
	office.phone_ping(true)
	get_tree().create_timer(3.0).timeout.connect(func() -> void: office.phone_ping(false))
	_toast("%s mandou um pedido no chat: %s" % [G.PEOPLE[t["from"]]["name"], t["title"]], G.PEOPLE[t["from"]]["color"])
	pc.refresh()


func _start_visit(t: Dictionary) -> void:
	visiting = t
	visit_wait = 0.0
	office.visit(t["from"], func() -> void:
		visiting["arrived"] = true
		Sfx.play("notify", 0.8)
		if in_pc:
			_toast("%s chegou na sua mesa. Volte (Esc) para atender." % G.PEOPLE[t["from"]]["name"], G.PEOPLE[t["from"]]["color"])
		elif office.player_near_desk():
			_start_talk()
		else:
			_toast("%s está te esperando na sua mesa." % G.PEOPLE[t["from"]]["name"], G.PEOPLE[t["from"]]["color"]))


func _start_talk() -> void:
	if visiting.is_empty() or talking or in_pc or not office.player_near_desk():
		return
	talking = true
	var t: Dictionary = visiting
	var who: Dictionary = G.PEOPLE[t["from"]]
	for c in dialog_av.get_children():
		c.queue_free()
	dialog_av.add_child(UI.avatar(t["from"], 64))
	dialog_name.text = "%s · %s" % [who["name"], who["role"]]
	_typing_full = _greeting() + t["msg"]
	_typing_t = 0.0
	dialog_text.text = ""
	for c in dialog_btns.get_children():
		c.queue_free()
	if t["kind"] != "write" and t.get("given", "") != "":
		dialog_btns.add_child(UI.label("O SQL dele já vai estar no editor.", 14, UI.MUTED))
	dialog_btns.add_child(UI.action("Pode deixar!   [Espaço]", G.comp()["color"], func() -> void: _accept_talk(), false, 18))
	dialog.visible = true
	hud_use.visible = false
	UI.pop(dialog)
	office.talk(true)


func _greeting() -> String:
	var h: int = int(minute) / 60
	var g: Array = ["Ei! ", "Oi, tudo certo? ", "Com licença... ", "Opa! "]
	if h < 12 and randf() < 0.4:
		return "Bom dia! "
	if h >= 12 and h < 18 and randf() < 0.3:
		return "Boa tarde! "
	return g[randi() % g.size()]


func _accept_talk() -> void:
	if not talking:
		return
	talking = false
	dialog.visible = false
	hud_use.visible = true
	var t: Dictionary = visiting
	visiting = {}
	t["status"] = "aberto"
	t["arrived"] = minute
	t["deadline"] = minute + DEADLINE[int(t["lvl"])]
	office.talk(false)
	office.leave()
	Sfx.play("paper")
	_toast("Novo pedido: " + t["title"], G.PEOPLE[t["from"]]["color"])
	pc.refresh()


func _visitor_gives_up() -> void:
	var t: Dictionary = visiting
	visiting = {}
	office.leave()
	mood = max(0.0, mood - 4.0)
	t["via"] = "chat"
	t["msg"] = "Passei aí e você estava ocupado. " + t["msg"]
	_arrive_chat(t)


# ---------------------------------------------------------------- ações do pedido

func has_open() -> bool:
	for t in tasks:
		if t["status"] == "aberto":
			return true
	return false


func deliver(t: Dictionary, text: String) -> Dictionary:
	if paused or t["status"] != "aberto":
		return {"ok": false, "say": "Agora não dá."}
	var got: Dictionary = sql.run(text)
	var want: Dictionary = sql.run(t["sol"])
	var cmp: Dictionary = SqlBox.compare(got, want, bool(t.get("ordered", false)), float(t.get("tol", 0.0)))
	t["tries"] = int(t["tries"]) + 1
	t["sql"] = text
	t["last_result"] = got
	if not cmp["ok"]:
		if cmp["why"] == "erro":
			return {"ok": false, "say": "Nem rodou: " + str(cmp["tip"]), "result": got}
		rejections += 1
		mood = max(0.0, mood - 2.0)
		Sfx.play("error")
		var who: String = G.PEOPLE[t["from"]]["name"]
		return {"ok": false, "say": "%s devolveu: %s" % [who, cmp["tip"]], "result": got}
	var base: float = float(G.comp()["pay"]) * LVL_MULT[int(t["lvl"])]
	var pay: float = base
	if int(t["hints"]) > 0:
		pay *= 0.75
	var late: bool = minute > float(t["deadline"])
	if late:
		pay *= 0.5
	if int(t["tries"]) == 1:
		pay *= 1.2
		first_try += 1
	pay = round(pay)
	t["status"] = "entregue"
	t["paid"] = pay
	t["late"] = late
	t["done_at"] = minute
	earned += pay
	mood = clamp(mood + (-3.0 if late else (8.0 if int(t["tries"]) == 1 else 5.0)), 0.0, 100.0)
	Sfx.play("ok")
	var lines: Array = ["Perfeito, era isso!", "Valeu, salvou meu dia!", "Show, já vou usar.", "Isso mesmo, obrigado!", "Certinho!"]
	var say: String = lines[randi() % lines.size()]
	if late:
		say = "Chegou atrasado, mas tá certo."
	elif int(t["tries"]) == 1:
		say += "  De primeira! +20%"
	return {"ok": true, "say": say, "paid": pay, "result": got}


func use_hint(t: Dictionary) -> void:
	if t.is_empty() or int(t["hints"]) > 0:
		return
	t["hints"] = 1
	pc.add_chat(t["from"], "Dica: " + str(t["hint"]))
	pc.right_tabs.current_tab = 1
	pc._update_view()


func ask_help(t: Dictionary) -> void:
	if t.is_empty() or int(t["hints"]) > 0:
		return
	var helper: String = G.comp()["help"]
	help_used += 1
	if help_used > 2:
		t["hints"] = 1
	else:
		t["hints"] = 0
		t["helped"] = true
	pc.add_chat("me", "Marcos, me ajuda no \"%s\"?" % t["title"], true)
	pc.right_tabs.current_tab = 1
	var tip: String = str(t["hint"])
	get_tree().create_timer(1.2).timeout.connect(func() -> void:
		pc.add_chat(helper, "Bora. " + tip + (" Vai que dá!" if randf() < 0.5 else ""))
		Sfx.play("notify"))
	pc._update_view()


func delegate(t: Dictionary) -> void:
	if t.is_empty() or delegated >= int(G.comp()["delegate"]):
		return
	delegated += 1
	var who: String = "julia" if int(t["lvl"]) >= 3 else "pedro"
	if t["from"] == who:
		who = "marcos"
	t["status"] = "delegado"
	t["deleg_to"] = who
	t["deleg_done"] = minute + randf_range(35.0, 60.0)
	pc.add_chat("me", "%s, consegue pegar o \"%s\" pra mim?" % [G.PEOPLE[who]["name"], t["title"]], true)
	get_tree().create_timer(1.0).timeout.connect(func() -> void:
		pc.add_chat(who, "Deixa comigo! Te aviso quando entregar."))
	pc.cur = {}
	pc.refresh()


func _delegate_done(t: Dictionary) -> void:
	var who: String = t["deleg_to"]
	if who == "pedro" and randf() < 0.35:
		t["status"] = "aberto"
		t["deadline"] = max(float(t["deadline"]), minute + 30.0)
		pc.add_chat(who, "Foi mal... travei nesse. Devolvi pra você, desculpa!")
		_toast("Pedro devolveu \"%s\" pra você." % t["title"], UI.AMBER)
		pc.refresh()
		return
	var pay: float = round(float(G.comp()["pay"]) * LVL_MULT[int(t["lvl"])] * 0.3)
	t["status"] = "entregue"
	t["paid"] = pay
	t["done_at"] = minute
	t["delegated"] = true
	earned += pay
	mood = clamp(mood + 2.0, 0.0, 100.0)
	pc.add_chat(who, "Entreguei o \"%s\"! A parte do crédito é sua também." % t["title"])
	_toast("%s entregou \"%s\" (+%s)" % [G.PEOPLE[who]["name"], t["title"], G.money_str(pay)], UI.GREEN)
	pc.refresh()


# ---------------------------------------------------------------- avisos

func _toast(text: String, c: Color) -> void:
	var p: PanelContainer = PanelContainer.new()
	var s: StyleBoxFlat = UI._flat(Color(0.05, 0.06, 0.09, 0.94), 14)
	s.border_color = c
	s.border_width_left = 5
	s.shadow_color = Color(0, 0, 0, 0.4)
	s.shadow_size = 12
	UI._pad(s, 16, 12)
	p.add_theme_stylebox_override("panel", s)
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var l: Label = UI.wrap_label(text, 16, Color.WHITE)
	l.custom_minimum_size.x = 340
	p.add_child(l)
	toast_box.add_child(p)
	UI.pop(p)
	var tw: Tween = p.create_tween()
	tw.tween_interval(5.5)
	tw.tween_property(p, "modulate:a", 0.0, 0.4)
	tw.tween_callback(p.queue_free)


# ---------------------------------------------------------------- fim do dia

func end_day() -> void:
	if over:
		return
	over = true
	Sfx.ambience(false)
	if talking:
		dialog.visible = false
		talking = false
	var delivered: int = 0
	var late: int = 0
	var missed: int = 0
	var concepts: Array = []
	var list: Array = []
	for t in tasks:
		if t["status"] == "entregue":
			delivered += 1
			if t.get("late", false):
				late += 1
			if not t.get("delegated", false) and not concepts.has(t.get("concept", "")):
				concepts.append(t.get("concept", ""))
		elif t["status"] != "futuro" or minute >= END:
			missed += 1
			mood = max(0.0, mood - 8.0)
		list.append({"title": t["title"], "from": t["from"], "status": t["status"], "paid": t["paid"], "late": t.get("late", false), "tries": t["tries"], "delegated": t.get("delegated", false)})
	var total: int = tasks.size()
	var grade: String = "D"
	var ratio: float = float(delivered) / max(1, total)
	var score: float = ratio * 60.0 + mood * 0.4 - late * 3.0
	if ratio >= 1.0 and score >= 92.0:
		grade = "S"
	elif score >= 80.0:
		grade = "A"
	elif score >= 66.0:
		grade = "B"
	elif score >= 50.0:
		grade = "C"
	var bonus: float = 0.0
	if grade == "S":
		bonus = float(G.comp()["pay"]) * 1.5
	elif grade == "A":
		bonus = float(G.comp()["pay"]) * 0.7
	earned += bonus
	var mins: int = int(round(active_s / 60.0))
	var cargo_before: int = G.cargo_index(G.company)
	var car: Dictionary = G.career(G.company)
	car["done"] = int(car["done"]) + delivered - _count_delegated()
	car["days"] = int(car["days"]) + 1
	for t in tasks:
		if t["status"] == "entregue" and not t.get("delegated", false):
			car["seen"][t["id"]] = int(car["seen"].get(t["id"], 0)) + 1
	var order: String = "SABCD"
	if car["best"] == "" or order.find(grade) < order.find(str(car["best"])):
		car["best"] = grade
	promoted = G.cargo_index(G.company) > cargo_before
	G.save["money"] = float(G.save["money"]) + earned
	G.save["days"] = int(G.save["days"]) + 1
	G.save["minutes"] = int(G.save["minutes"]) + mins
	var payload: Dictionary = {
		"v": 1, "id": "%d%03d" % [int(Time.get_unix_time_from_system()), randi() % 1000],
		"d": G.today_iso(), "e": G.company, "en": G.comp()["name"],
		"min": mins, "ok": delivered - _count_delegated(), "tot": total, "late": late,
		"nota": grade, "r": int(earned), "cargo": G.cargo_name(G.company), "c": concepts,
	}
	var code: String = G.make_site_code(payload)
	var hist: Array = G.save["history"]
	hist.push_front({"d": payload["d"], "e": G.company, "nota": grade, "r": int(earned), "min": mins, "code": code})
	if hist.size() > 40:
		hist.resize(40)
	G.write_save()
	var result: Dictionary = {"grade": grade, "delivered": delivered, "total": total, "late": late, "missed": missed,
		"earned": earned, "bonus": bonus, "mood": mood, "mins": mins, "rejections": rejections, "first_try": first_try,
		"list": list, "code": code, "promoted": promoted, "cargo": G.cargo_name(G.company)}
	var tw: Tween = create_tween()
	tw.tween_property(fade, "color:a", 1.0, 0.6)
	tw.tween_callback(func() -> void:
		sql.close()
		finished.emit(result))


func _count_delegated() -> int:
	var n: int = 0
	for t in tasks:
		if t["status"] == "entregue" and t.get("delegated", false):
			n += 1
	return n
