class_name Day
extends Node
## Um expediente: relógio, chegada dos pedidos, visitas, conferência, humor e fim do dia.

signal finished(result: Dictionary)
signal quit_to_menu

const START: float = 540.0  # 09:00
const END: float = 1080.0  # 18:00
const SPEEDS: Array = [3.0, 2.0, 1.2]  # segundos reais por minuto do jogo
const LVL_MULT: Array = [1.0, 1.0, 1.25, 1.55, 1.9, 2.3]
const DEADLINE: Array = [60, 60, 80, 100, 120, 140]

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
var rep_gain: float = 0.0
var spent: float = 0.0
var chatting: bool = false
var chat_id: String = ""
var used: Dictionary = {}  # ações sociais usadas hoje ("cafe:id" etc.)
var favors: int = 0
var deadline_deals: int = 0
var meeting_done: bool = false
var dialog_opts: VBoxContainer
# ---- engates para os sistemas novos (scripts/sys/*.gd, ver DaySystem)
var systems: Array = []  # DaySystem criados no começo do dia
var mods: Dictionary = {"pay": 1.0, "deadline": 1.0, "mood_rate": 1.0, "runs_cap": 0, "end_min": 1080.0}
var checkers: Dictionary = {}  # kind -> Callable(t, text) -> {ok, tip, score?, extra?}
var report_extra: Array = []  # [{title, lines}] seções a mais no relatório
var _last_min: int = -1
var _sys_opts: Dictionary = {}  # id da opção de conversa -> [sistema, id]
const HINT_PAY: Array = [1.0, 0.95, 0.88, 0.75]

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
var hud_rep: ProgressBar
var hud_rep_l: Label
var pause_cover: Control
var pause_tabs: TabContainer
var end_btn: Button
var fade: ColorRect
var _typing_full: String = ""
var _typing_t: float = 0.0
# ---- [leva I] experiência: HUD em pixel, objetivo, visita que não trava, salvar no meio do dia
var ux_hud: UxHud
var pc_toasts: VBoxContainer
var pc_goal: UxGoalBar
var wants_me: Dictionary = {}  # pid -> motivo: quem quer falar com você (setas na borda da tela)
var clock_hold: bool = false  # tutorial segura o relógio
var snoozed: bool = false  # "Já vou": a visita espera na mesa sem abrir a conversa sozinha
var restored: Dictionary = {}  # dia carregado do "Continuar"
var _quit_armed: int = 0


func start(o: Office) -> void:
	office = o
	sql = SqlBox.new()
	sql.open(G.company)
	sql.today = str(G.comp().get("today", "2026-12-30"))
	# [leva I] "Continuar" traz o dia salvo; "Meio expediente" encurta o dia
	restored = DaySave.pending
	DaySave.pending = {}
	if restored.is_empty() or str(restored.get("company", "")) != G.company:
		restored = {}
		var picked: Array = G.pick_day_tasks(G.company)
		var half: bool = UxPrefs.half_day()
		set_meta("half_day", half)
		if half:
			picked = picked.slice(0, UxPrefs.HALF_TASKS)
			mods["end_min"] = UxPrefs.HALF_END
		var n: int = picked.size()
		var span: float = (200.0 if half else 420.0)  # chegadas até ~16:00 (meio dia: ~12:20)
		var t: float = START + 4.0
		for i in n:
			add_task(picked[i], t)
			t += span / n * randf_range(0.7, 1.25)
	else:
		DaySave.restore_tasks(self, restored)
	G.save["settings"]["speed"] = int(G.save["settings"].get("speed", 1))
	UxPrefs.apply_default_speed()
	_build_ui()
	office.set_cam_mode("desk")
	office.monitor_clicked.connect(func() -> void:
		if not in_pc and not talking and not paused and not chatting:
			enter_pc())
	office.talk_requested.connect(open_social)
	_decay_affinity()
	last_input_ms = Time.get_ticks_msec()
	Sfx.ambience(true)
	Bus.toast.connect(_toast)
	_load_systems()
	if not restored.is_empty():
		DaySave.restore_state(self, restored)
		_last_min = int(minute)
	Bus.day_started.emit(self)
	if restored.is_empty() and not bool(get_meta("tutorial", false)):
		_toast("Bom dia! O que fazer agora aparece no alto da tela.", G.comp()["color"])


## Acrescenta um pedido ao dia. `at` = minuto em que chega; `via` = "pessoa", "chat" ou "" (sorteia).
func add_task(task: Dictionary, at: float, via: String = "") -> Dictionary:
	uid += 1
	task["uid"] = uid
	task["status"] = "futuro"
	task["arrive_at"] = at
	task["hints"] = 0
	task["free"] = 1 if G.cargo_index(G.company) >= 3 else 0
	task["tries"] = 0
	task["sql"] = task.get("given", "")
	task["paid"] = 0.0
	if not task.has("from") or not (G.comp()["team"] as Array).has(task["from"]):
		task["from"] = G.comp()["boss"]
	if via == "":
		var remote: bool = bool(G.person(task["from"]).get("remote", false))
		via = "chat" if remote or randf() < 0.35 else "pessoa"
	task["via"] = via
	tasks.append(task)
	return task


## [integração] Nos modos (Plantão, Contra o relógio, Desafio) o dia é só os pedidos do modo:
## nada de evento, história, prédio, colega pedindo ajuda, rival, prova, vida de fora ou tutorial.
const MODE_SKIP: Array = ["events_director", "story_day", "world_sim", "social_help", "social_rival",
	"social_pupil", "social_scenes", "vida", "ux_tutorial"]


func _load_systems() -> void:
	var in_mode: bool = Modes.active_id() != ""
	for s in Bus.scripts_in("res://scripts/sys"):
		if in_mode and str((s as Script).resource_path.get_file().get_basename()) in MODE_SKIP:
			continue
		var o: Variant = (s as Script).new()
		if o is DaySystem:
			var ds: DaySystem = o
			ds.day = self
			systems.append(ds)
		elif o is Node:
			(o as Node).queue_free()
	systems.sort_custom(func(a: DaySystem, b: DaySystem) -> bool: return a.order < b.order)
	for ds in systems:
		add_child(ds)
	for ds in systems:
		ds.on_start()
		for app in ds.pc_apps():
			pc.add_app(str(app["id"]), str(app["title"]), (app["build"] as Callable).call())
		for tab in ds.pause_tabs():
			_add_pause_tab(str(tab["title"]), (tab["build"] as Callable).call())


func end_min() -> float:
	return float(mods.get("end_min", END))


func secs_per_min() -> float:
	return SPEEDS[clamp(int(G.save["settings"].get("speed", 1)), 0, 2)]


# ---------------------------------------------------------------- interface do escritório

func _build_ui() -> void:
	# [leva I] HUD em pixel (scripts/ux/hud.gd); as variáveis hud_* continuam valendo para as outras levas
	layer = CanvasLayer.new()
	add_child(layer)
	ux_hud = UxHud.new().build(self)
	hud = ux_hud
	layer.add_child(hud)
	hud_clock = ux_hud.clock
	hud_money = ux_hud.money
	hud_tasks = ux_hud.tasks_l
	hud_use = ux_hud.use_b
	hud_mood = ux_hud.mood
	hud_rep = ux_hud.rep
	hud_rep_l = ux_hud.rep_l
	end_btn = ux_hud.end_b
	toast_box = ux_hud.toast_box
	# diálogo de visita e conversa (moldura de pixel)
	dialog = PanelContainer.new()
	dialog.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	dialog.add_theme_stylebox_override("panel", UI.px_frame(Color(0.06, 0.08, 0.12, 0.97), 3, Vector2(16, 12)))
	dialog.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	dialog.grow_horizontal = Control.GROW_DIRECTION_BOTH
	dialog.grow_vertical = Control.GROW_DIRECTION_BEGIN
	dialog.offset_bottom = -84
	dialog.custom_minimum_size = Vector2(760, 0)
	dialog.offset_left = -380
	dialog.offset_right = 380
	var dh: HBoxContainer = UI.hbox(18)
	dialog_av = UI.hbox(0)
	dh.add_child(dialog_av)
	var dv: VBoxContainer = UI.vbox(8)
	dv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	dialog_name = UI.px_label("", 16, Color("cbd5e1"))
	dv.add_child(dialog_name)
	dialog_text = UI.wrap_label("", 21, Color.WHITE)
	dialog_text.custom_minimum_size.x = 560
	dv.add_child(dialog_text)
	dialog_btns = UI.hbox(10)
	dialog_btns.alignment = BoxContainer.ALIGNMENT_END
	dv.add_child(dialog_btns)
	dialog_opts = UI.vbox(6)
	dv.add_child(dialog_opts)
	dh.add_child(dv)
	dialog.add_child(dh)
	dialog.visible = false
	hud.add_child(dialog)
	SocialUI.style_dialog(self)  # [leva F] visual da conversa
	# PC
	pc = PCScreen.new()
	pc.visible = false
	layer.add_child(pc)
	pc.build(self)
	# avisos de dentro do PC (embaixo à direita, como antes)
	pc_toasts = UI.vbox(10)
	pc_toasts.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_RIGHT)
	pc_toasts.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	pc_toasts.grow_vertical = Control.GROW_DIRECTION_BEGIN
	pc_toasts.offset_bottom = -96
	pc_toasts.offset_right = -20
	pc_toasts.custom_minimum_size.x = 380
	pc_toasts.mouse_filter = Control.MOUSE_FILTER_IGNORE
	pc_toasts.theme = UI.make_theme()
	layer.add_child(pc_toasts)
	# pausa
	pause_cover = _pause_menu()
	pause_cover.visible = false
	layer.add_child(pause_cover)
	fade = ColorRect.new()
	fade.color = Color(0.03, 0.04, 0.06, 0.0)
	fade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	fade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(fade)


## Faixa "o que fazer agora" para pôr dentro do PC (o PC chama na barra de cima).
func objective_widget() -> Control:
	if pc_goal == null:
		pc_goal = UxGoalBar.new().setup(self, true)
		pc_goal.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	return pc_goal


func _pause_menu() -> Control:
	# [leva I] pausa com abas: Agora, Mapa, Diário, Controles, Ajustes (+ abas dos sistemas)
	return UxPause.build(self)


func _add_pause_tab(title: String, c: Control) -> void:
	c.name = title
	pause_tabs.add_child(c)
	pause_tabs.tabs_visible = true
	(pause_tabs.get_parent() as Control).custom_minimum_size.x = 760


func toggle_pause() -> void:
	if over:
		return
	paused = not paused
	office.frozen = paused
	pause_cover.visible = paused
	_quit_armed = 0
	if paused:
		UI.pop(pause_cover.get_child(0).get_child(0))
		for c in pause_tabs.get_children():
			if c.has_method("refresh"):
				c.call("refresh")
		UxPause.on_open(self)
	pc.update_hud()


## [leva I] Abre a pausa direto numa aba (M = Mapa, J = Diário).
func open_pause(tab: String = "") -> void:
	if over:
		return
	if not paused:
		toggle_pause()
	for i in pause_tabs.get_tab_count():
		if pause_tabs.get_tab_control(i).name == tab:
			pause_tabs.current_tab = i
			var c: Control = pause_tabs.get_tab_control(i)
			if c.has_method("refresh"):
				c.call("refresh")


## [leva I] Atender quem está esperando na mesa (Tab, botão ou clique na faixa).
func attend_visitor() -> void:
	if over or paused or talking or visiting.is_empty() or not visiting.get("arrived", false):
		return
	snoozed = false
	if in_pc:
		leave_pc()
		return
	if chatting:
		close_social()
	if office.player_near_desk():
		_start_talk()
	else:
		office.sit_player(func() -> void:
			if not in_pc and not talking and not over:
				_start_talk())


## [leva I] "Já vou": fecha a conversa; a pessoa espera na mesa (anel de paciência) e o relógio volta a andar.
func snooze_visitor() -> void:
	if not talking:
		return
	talking = false
	snoozed = true
	dialog.visible = false
	office.talk(false)
	Sfx.play("click")
	if UI.tip_once("ja_vou"):
		_toast("Ela espera na sua mesa. Paciência no anel do objetivo; Tab atende.", UI.AMBER)


# ---------------------------------------------------------------- PC

func enter_pc() -> void:
	if talking:
		snooze_visitor()  # [leva I] dá para entrar no PC com alguém esperando
	if in_pc or over or talking or chatting:
		return
	if float(mods.get("pc_off_until", 0.0)) > minute:  # [leva C] falta de luz / simulado
		_toast("O computador está desligado agora. Volta às %s." % UI.hhmm(float(mods["pc_off_until"])), Color("f59e0b"))
		return
	if not visiting.is_empty() and visiting.get("arrived", false):
		snoozed = true
		_toast("%s continua te esperando na mesa." % G.person(visiting["from"])["name"], UI.AMBER)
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
		snoozed = false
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
		if n > dialog_text.text.length() and n > 0:  # [leva H] voz de "bichinho" de quem fala
			Sfx.voice(chat_id if chatting else str(visiting.get("from", "")), _typing_full[n - 1])
		dialog_text.text = _typing_full.substr(0, n)
		if n >= _typing_full.length():
			_typing_full = ""
	if paused:
		return
	if not talking and not chatting and not clock_hold and not (in_pc and UxPrefs.pc_stop()):  # [leva I]
		minute += delta / secs_per_min()
	office.set_time(minute)
	var mi: int = int(minute)
	if mi != _last_min:
		var from_m: int = mi if _last_min < 0 else _last_min + 1
		_last_min = mi
		for m in range(from_m, mi + 1):
			for ds in systems:
				ds.on_minute(m)
			Bus.minute.emit(m)
			if m % 60 == 0:
				Bus.hour.emit(m / 60)
		if over:
			return
	# chegadas
	var open_n: int = 0
	for t in tasks:
		if t["status"] == "aberto":
			open_n += 1
	for t in tasks:
		if t["status"] == "futuro" and minute >= t["arrive_at"] and not t.get("queued", false):
			if open_n >= 3 and not t.get("urgent", false):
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
	if not visiting.is_empty() and visiting.get("arrived", false) and not talking and not chatting and not in_pc and not snoozed and office.player_near_desk():
		_start_talk()
	if not visiting.is_empty() and visiting.get("arrived", false) and not talking and not chatting:
		visit_wait += delta / secs_per_min()
		if visit_wait > 12.0:
			_visitor_gives_up()
	_update_hud()
	if minute >= end_min():
		end_day()


func _update_hud() -> void:
	# [leva I] HUD em pixel e faixa do objetivo (scripts/ux/hud.gd)
	var fr: int = Engine.get_process_frames()
	if fr % 6 == 0 or hud_clock.text == "":
		ux_hud.refresh()
		if in_pc and pc_goal != null:
			pc_goal.show_goal(UxObjective.compute(self))
	if fr % 30 == 0:
		var titles: Array = []
		var open: int = 0
		for t in tasks:
			if t["status"] == "aberto":
				open += 1
				titles.append(t["title"])
		office.set_stickies(titles)
		_update_screen(open)
	if in_pc and fr % 15 == 0:
		pc.update_hud()
		if fr % 120 == 0:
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
		if chatting:
			_social_key(k)
			get_viewport().set_input_as_handled()
			return
		if not in_pc and not paused and not talking:
			for ds in systems:
				if ds.on_key(k):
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
		elif k.keycode == KEY_TAB and not paused and not (in_pc and is_instance_valid(pc) and pc.editor and pc.editor.has_focus()):  # [leva I] Já vou / atender (no editor o Tab completa a palavra)
			if talking:
				snooze_visitor()
			else:
				attend_visitor()
			get_viewport().set_input_as_handled()


func _task_opened(t: Dictionary) -> void:
	for ds in systems:
		ds.on_task_arrived(t)
	Bus.task_arrived.emit(t)


func _arrive_chat(t: Dictionary) -> void:
	t["status"] = "aberto"
	t["arrived"] = minute
	t["deadline"] = _deadline(t)
	_task_opened(t)
	pc.add_chat(t["from"], t["msg"])
	Sfx.play("notify")
	office.phone_ping(true)
	get_tree().create_timer(3.0).timeout.connect(func() -> void: office.phone_ping(false))
	_toast("%s mandou um pedido no chat: %s" % [G.person(t["from"])["name"], t["title"]], G.person(t["from"])["color"])
	pc.refresh()


func _start_visit(t: Dictionary) -> void:
	visiting = t
	visit_wait = 0.0
	office.visit(t["from"], func() -> void:
		visiting["arrived"] = true
		Sfx.play("notify", 0.8)
		if in_pc:
			_toast("%s chegou na sua mesa. Volte (Esc) para atender." % G.person(t["from"])["name"], G.person(t["from"])["color"])
		elif office.player_near_desk():
			_start_talk()
		else:
			_toast("%s está te esperando na sua mesa." % G.person(t["from"])["name"], G.person(t["from"])["color"]))


func _start_talk() -> void:
	if visiting.is_empty() or talking or in_pc or not office.player_near_desk():
		return
	talking = true
	var t: Dictionary = visiting
	var who: Dictionary = G.person(t["from"])
	for c in dialog_av.get_children():
		c.queue_free()
	dialog_av.add_child(UI.avatar(t["from"], 64))
	dialog_name.text = "%s · %s" % [who["name"], who["role"]]
	_typing_full = _greeting() + t["msg"]
	_typing_t = 0.0
	dialog_text.text = ""
	for c in dialog_btns.get_children():
		c.queue_free()
	for c in dialog_opts.get_children():
		c.queue_free()
	if t["kind"] != "write" and t.get("given", "") != "":
		dialog_btns.add_child(UI.label("O SQL dele já vai estar no editor.", 14, UI.MUTED))
	dialog_btns.add_child(UI.px_button("Já vou", Color("475569"), func() -> void: snooze_visitor(), 18, "Tab"))  # [leva I]
	dialog_btns.add_child(UI.px_button("Pode deixar!", G.comp()["color"].darkened(0.1), func() -> void: _accept_talk(), 18, "Espaço"))
	SocialUI.decorate(self, t["from"], true)  # [leva F]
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
	snoozed = false
	dialog.visible = false
	hud_use.visible = true
	var t: Dictionary = visiting
	visiting = {}
	t["status"] = "aberto"
	t["arrived"] = minute
	t["deadline"] = _deadline(t)
	office.talk(false)
	office.leave()
	Sfx.play("paper")
	_toast("Novo pedido: " + t["title"], G.person(t["from"])["color"])
	_task_opened(t)
	pc.refresh()


func _deadline(t: Dictionary) -> float:
	var lv: int = clampi(int(t["lvl"]), 0, DEADLINE.size() - 1)
	var d: float = minute + DEADLINE[lv] * (1.3 if not G.save["concepts"].has(str(t.get("concept", ""))) else 1.0)
	d = minute + (d - minute) * float(mods.get("deadline", 1.0))
	return min(d, end_min())


func _visitor_gives_up() -> void:
	var t: Dictionary = visiting
	visiting = {}
	snoozed = false
	if talking:
		talking = false
		dialog.visible = false
	office.leave()
	mood = max(0.0, mood - 4.0)
	G.add_aff(t["from"], -5.0)
	t["via"] = "chat"
	t["msg"] = "Passei aí e você estava ocupado. " + t["msg"]
	_arrive_chat(t)


# ---------------------------------------------------------------- ações do pedido

func has_open() -> bool:
	for t in tasks:
		if t["status"] == "aberto":
			return true
	return false


func open_tasks() -> Array:
	return tasks.filter(func(t: Dictionary) -> bool: return t["status"] == "aberto")


func task_pay(t: Dictionary) -> float:
	return float(G.comp()["pay"]) * LVL_MULT[clampi(int(t["lvl"]), 0, LVL_MULT.size() - 1)] * G.salary_mult(G.company) * float(mods.get("pay", 1.0)) * float(t.get("pay_mult", 1.0))


func add_rep(v: float, why: String = "") -> void:
	rep_gain += v
	if why != "" and in_pc:
		pc.flash_rep(v, why)


func deliver(t: Dictionary, text: String) -> Dictionary:
	if paused or t["status"] != "aberto":
		return {"ok": false, "say": "Agora não dá."}
	var kind: String = str(t.get("kind", "write"))
	var got: Dictionary = {}
	var cmp: Dictionary
	if checkers.has(kind):
		# formato com conferência própria (prever, revisar, montar...)
		cmp = (checkers[kind] as Callable).call(t, text)
		got = cmp.get("result", {})
		t["sql"] = text
		if cmp.get("no_try", false):
			return {"ok": false, "say": str(cmp.get("tip", "")), "result": got}
	else:
		got = sql.run(text)
		t["sql"] = text
		t["last_result"] = got
		if not got.get("ok", false):
			# erro de escrita não conta como tentativa
			return {"ok": false, "say": "Nem rodou: " + str(got.get("err", "")), "result": got}
		var want: Dictionary = sql.run(t["sol"])
		cmp = SqlBox.compare(got, want, bool(t.get("ordered", false)), float(t.get("tol", 0.0)), t.get("order_keys"))
	t["tries"] = int(t["tries"]) + 1
	var who: String = G.person(t["from"])["name"]
	if not cmp["ok"]:
		rejections += 1
		mood = max(0.0, mood - 2.0)
		Sfx.play("error")
		var say: String = "%s devolveu: %s" % [who, cmp["tip"]]
		if int(t["tries"]) >= 2 and str(cmp.get("extra", "")) != "":
			say += "  Essa linha sua não era pra vir: " + str(cmp["extra"])
		if cmp.has("penalty_rep"):
			add_rep(-float(cmp["penalty_rep"]), "Estrago")
		var bad: Dictionary = {"ok": false, "say": say, "result": got, "cmp": cmp}
		_after_deliver(t, bad)
		return bad
	var pay: float = task_pay(t)
	if t.get("favor", false):
		pay = 0.0
	var paid_hints: int = max(0, int(t["hints"]) - int(t.get("free", 0)))
	pay *= HINT_PAY[clampi(paid_hints, 0, 3)]
	var late: bool = minute > float(t["deadline"])
	if late:
		pay *= 0.5
	if int(t["tries"]) == 1:
		pay *= 1.2
		first_try += 1
	pay *= clampf(float(cmp.get("score", 1.0)), 0.0, 1.0)
	pay = round(pay)
	t["status"] = "entregue"
	t["paid"] = pay
	t["late"] = late
	t["done_at"] = minute
	earned += pay
	# reputação: nível, de primeira, rapidez, atraso
	var r: float = 4.0 * max(1, int(t["lvl"]))
	if int(t["tries"]) == 1:
		r += 3.0
	var span: float = max(1.0, float(t["deadline"]) - float(t["arrived"]))
	if not late and (minute - float(t["arrived"])) < span * 0.4:
		r += 2.0
	if late:
		r -= 6.0
	if t.get("favor", false):
		r = 3.0
		G.add_aff(t["from"], 12.0)
	else:
		G.add_aff(t["from"], 3.0 if int(t["tries"]) == 1 and not late else (1.0 if not late else -2.0))
	add_rep(r)
	mood = clamp(mood + (-3.0 if late else (8.0 if int(t["tries"]) == 1 else 5.0)), 0.0, 100.0)
	Sfx.play("ok")
	var lines: Array = ["Perfeito, era isso!", "Valeu, salvou meu dia!", "Show, já vou usar.", "Isso mesmo, obrigado!", "Certinho!"]
	var say2: String = lines[randi() % lines.size()]
	if t.get("favor", false):
		say2 = "Você é demais! Fico te devendo uma."
	elif late:
		say2 = "Chegou atrasado, mas tá certo."
	elif int(t["tries"]) == 1:
		say2 += "  De primeira! +20%"
	say2 += str(cmp.get("say_more", ""))
	say2 += "  (+%d rep)" % int(r)
	var good: Dictionary = {"ok": true, "say": say2, "paid": pay, "result": got, "rep": r, "cmp": cmp}
	_after_deliver(t, good)
	return good


func _after_deliver(t: Dictionary, res: Dictionary) -> void:
	for ds in systems:
		ds.on_deliver(t, res)
	Bus.delivered.emit(t, res)


## dica em degraus: 1 = a ideia, 2 = o esqueleto, 3 = o caminho completo
func hint_text(t: Dictionary, level: int) -> String:
	match level:
		1:
			var inf: Array = Concepts.info(str(t.get("concept", "")))
			if inf.is_empty():
				return "Ideia: releia o pedido e veja quais tabelas têm essas informações. Comece pelo FROM."
			return "Ideia (%s): %s Ex.: %s" % [t.get("concept", ""), inf[0], inf[1]]
		2:
			return "Esqueleto: " + Concepts.skeleton(str(t["sol"]), sql.tables)
		_:
			return "Caminho: " + str(t["hint"])


func use_hint(t: Dictionary, free: bool = false, from_key: String = "") -> void:
	if t.is_empty() or int(t["hints"]) >= 3:
		return
	t["hints"] = int(t["hints"]) + 1
	if free:
		t["free"] = int(t.get("free", 0)) + 1
	pc.add_chat(from_key if from_key != "" else t["from"], hint_text(t, int(t["hints"])))
	pc.right_tabs.current_tab = 1
	pc._update_view()


func ask_help(t: Dictionary) -> void:
	if t.is_empty() or int(t["hints"]) >= 3:
		return
	var helper: String = G.comp()["help"]
	help_used += 1
	pc.add_chat("me", "%s, me ajuda no \"%s\"?" % [G.person(helper)["name"], t["title"]], true)
	var free: bool = help_used <= 2
	get_tree().create_timer(1.0).timeout.connect(func() -> void:
		use_hint(t, free, helper)
		Sfx.play("notify"))


## quantos pedidos dá para passar hoje (cargo + empresa)
func deleg_cap() -> int:
	return G.CARGO_DELEG[G.cargo_index(G.company)] + int(G.comp().get("delegate", 0))


func deleg_chance(pid: String, t: Dictionary) -> float:
	var sk: int = Talk.skill_of(str(G.person(pid).get("role", "")))
	if pid == G.comp()["help"]:
		sk = 5
	var c: float = 0.35 + 0.12 * (sk - int(t["lvl"])) + 0.004 * (G.aff(pid) - 50.0) + 0.05 * (G.cargo_index(G.company) - 2)
	c += SocialRumors.deleg_bonus(pid)  # [leva F] fama: quem ouviu bem de você aceita mais
	return clamp(c, 0.1, 0.95)


func best_delegate(t: Dictionary) -> String:
	var best: String = ""
	var bc: float = -1.0
	for pid in G.comp()["team"]:
		if pid == t["from"] or bool(G.person(pid).get("remote", false)):
			continue
		if int(used.get("deleg:" + pid, 0)) >= 2:
			continue
		var c: float = deleg_chance(pid, t)
		if c > bc:
			bc = c
			best = pid
	return best


func delegate(t: Dictionary, who: String = "", free: bool = false) -> void:
	if t.is_empty() or t["status"] != "aberto":
		return
	if not free and delegated >= deleg_cap():
		return
	if who == "":
		who = best_delegate(t)
	if who == "":
		return
	if not free:
		delegated += 1
	used["deleg:" + who] = int(used.get("deleg:" + who, 0)) + 1
	if int(used["deleg:" + who]) >= 2:
		G.add_aff(who, -4.0)
	t["status"] = "delegado"
	t["deleg_to"] = who
	t["deleg_ok"] = randf() < deleg_chance(who, t)
	t["deleg_done"] = minute + randf_range(25.0, 45.0) * max(1, int(t["lvl"])) * (1.4 if G.aff(who) < 40 else 1.0)
	pc.add_chat("me", "%s, consegue pegar o \"%s\" pra mim?" % [G.person(who)["name"], t["title"]], true)
	var sk: int = Talk.skill_of(str(G.person(who).get("role", "")))
	var reply: String = "Deixa comigo! Te aviso quando entregar."
	if int(t["lvl"]) - sk >= 2:
		reply = "Hm... isso é puxado pra mim, mas vou tentar."
	get_tree().create_timer(1.0).timeout.connect(func() -> void: pc.add_chat(who, reply))
	pc.cur = {}
	pc.refresh()


func _delegate_done(t: Dictionary) -> void:
	var who: String = t["deleg_to"]
	if not t.get("deleg_ok", true):
		t["status"] = "aberto"
		t["deadline"] = min(end_min(), max(float(t["deadline"]), minute + 30.0))
		add_rep(-2.0)
		pc.add_chat(who, "Foi mal... travei nesse. Devolvi pra você com mais meia hora de prazo.")
		_toast("%s devolveu \"%s\" pra você." % [G.person(who)["name"], t["title"]], UI.AMBER)
		pc.refresh()
		return
	var pay: float = round(task_pay(t) * 0.4)
	t["status"] = "entregue"
	t["paid"] = pay
	t["done_at"] = minute
	t["delegated"] = true
	earned += pay
	add_rep(1.0)
	G.add_aff(who, 2.0)
	mood = clamp(mood + 2.0, 0.0, 100.0)
	pc.add_chat(who, "Entreguei o \"%s\"! A parte do crédito é sua também." % t["title"])
	_toast("%s entregou \"%s\" (+%s)" % [G.person(who)["name"], t["title"], G.money_str(pay)], UI.GREEN)
	pc.refresh()


# ---------------------------------------------------------------- avisos

func _toast(text: String, c: Color) -> void:
	# [leva I] no escritório: alto à direita (moldura de pixel); no PC: embaixo à direita
	if not in_pc and ux_hud != null:
		ux_hud.toast(text, c)
		return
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
	pc_toasts.add_child(p)
	while pc_toasts.get_child_count() > 2:
		var old: Node = pc_toasts.get_child(0)
		pc_toasts.remove_child(old)
		old.queue_free()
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
	DaySave.clear()  # [leva I] o dia fechou: não tem mais o que continuar
	Sfx.ambience(false)
	if talking or chatting:
		dialog.visible = false
		talking = false
		chatting = false
	var delivered: int = 0
	var late: int = 0
	var missed: int = 0
	var arrived: int = 0
	var concepts: Array = []
	var list: Array = []
	for t in tasks:
		if t.get("favor", false):
			continue
		if t["status"] == "futuro":
			continue  # nem chegou: não conta
		arrived += 1
		if t["status"] == "entregue":
			delivered += 1
			if t.get("late", false):
				late += 1
			if not t.get("delegated", false) and not concepts.has(t.get("concept", "")):
				concepts.append(t.get("concept", ""))
		else:
			missed += 1
			mood = max(0.0, mood - 8.0)
			add_rep(-6.0)
		list.append({"title": t["title"], "from": t["from"], "status": t["status"], "paid": t["paid"], "late": t.get("late", false),
			"tries": t["tries"], "delegated": t.get("delegated", false), "sol": t["sol"] if t["status"] != "entregue" or int(t["tries"]) > 1 else ""})
	var total: int = arrived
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
	add_rep({"S": 8.0, "A": 5.0, "B": 2.0, "C": 0.0, "D": -4.0}[grade] + 2.0)
	var pre: Dictionary = {"grade": grade, "delivered": delivered, "total": total, "late": late, "missed": missed}
	for ds in systems:
		ds.on_end(pre)
	Bus.day_ending.emit(self, pre)
	grade = str(pre.get("grade", grade))
	var mins: int = int(round(active_s / 60.0))
	var car: Dictionary = G.career(G.company)
	var cargo_before: int = G.cargo_index(G.company)
	car["done"] = int(car["done"]) + delivered - _count_delegated()
	car["days"] = int(car["days"]) + 1
	car["rep"] = max(0, int(car["rep"]) + int(round(rep_gain)))
	for t in tasks:
		if t["status"] == "entregue" and not t.get("delegated", false):
			car["seen"][t["id"]] = int(car["seen"].get(t["id"], 0)) + 1
			G.save["concepts"][str(t.get("concept", ""))] = int(G.save["concepts"].get(str(t.get("concept", "")), 0)) + 1
	var order: String = "SABCD"
	if car["best"] == "" or order.find(grade) < order.find(str(car["best"])):
		car["best"] = grade
	G.update_cargo(G.company)
	promoted = G.cargo_index(G.company) > cargo_before
	G.save["money"] = float(G.save["money"]) + earned - spent
	G.save["days"] = int(G.save["days"]) + 1
	Life.next_workday()
	G.save["minutes"] = int(G.save["minutes"]) + mins
	var payload: Dictionary = {
		"v": 1, "id": "%d%03d" % [int(Time.get_unix_time_from_system()), randi() % 1000],
		"d": G.today_iso(), "e": G.company, "en": G.comp()["name"],
		"min": mins, "ok": delivered - _count_delegated(), "tot": total, "late": late,
		"nota": grade, "r": int(earned), "cargo": G.cargo_name(G.company), "c": concepts,
	}
	for k in pre.get("payload", {}):  # [leva A] sistemas acrescentam chaves ao código do site ("m" = conceitos)
		payload[k] = pre["payload"][k]
	var code: String = G.make_site_code(payload)
	var hist: Array = G.save["history"]
	hist.push_front({"d": payload["d"], "e": G.company, "nota": grade, "r": int(earned), "min": mins, "code": code})
	if hist.size() > 40:
		hist.resize(40)
	G.write_save()
	var friends: Array = []
	for pid in G.comp()["team"]:
		friends.append({"id": pid, "aff": G.aff(pid)})
	friends.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return float(a["aff"]) > float(b["aff"]))
	var result: Dictionary = {"grade": grade, "delivered": delivered, "total": total, "late": late, "missed": missed,
		"earned": earned, "bonus": bonus, "spent": spent, "mood": mood, "mins": mins, "rejections": rejections, "first_try": first_try,
		"list": list, "code": code, "promoted": promoted, "cargo": G.cargo_name(G.company), "rep_gain": int(round(rep_gain)),
		"rep": int(car["rep"]), "next": G.next_cargo_info(G.company), "rep_prog": G.rep_progress(G.company),
		"perk": G.CARGO_PERKS[G.cargo_index(G.company)], "friends": friends.slice(0, 3), "favors": favors,
		"extra": report_extra, "pre": pre}
	var tw: Tween = create_tween()
	tw.tween_property(fade, "color:a", 1.0, 0.6)
	tw.tween_callback(func() -> void:
		sql.close()
		Bus.day_ended.emit(result)
		finished.emit(result))


func _count_delegated() -> int:
	var n: int = 0
	for t in tasks:
		if t["status"] == "entregue" and t.get("delegated", false):
			n += 1
	return n


# ---------------------------------------------------------------- conversa com os colegas

func _decay_affinity() -> void:
	var car: Dictionary = G.career(G.company)
	var today: int = int(car["days"])
	for pid in G.comp()["team"]:
		var last: int = int(car["talk"].get(pid, today))
		if today - last >= 3 and G.aff(pid) > 30.0:
			G.add_aff(pid, -2.0)


func _used(key: String) -> bool:
	return used.has(key)


func _wallet() -> float:
	return float(G.save["money"]) + earned - spent


func open_social(pid: String) -> void:
	if over or in_pc or talking or chatting or paused:
		return
	if not visiting.is_empty() and visiting["from"] == pid and visiting.get("arrived", false):
		_start_talk()
		return
	if not visiting.is_empty() and visiting["from"] == pid:
		return
	chatting = true
	chat_id = pid
	Bus.talk_opened.emit(pid)
	office.talk_with(pid)
	office.control = false
	var pd: Dictionary = G.person(pid)
	var colega: String = _other_name(pid)
	var first: String
	if bool(pd.get("remote", false)):
		first = "Oi! Tô em chamada de vídeo do escritório de fora, mas fala."
	elif mood < 30.0 and pid == G.comp()["boss"]:
		first = "Agora não tô no meu melhor dia. Seja rápido."
	elif Talk.slot(minute) == "tarde" and str(pd.get("trait", "")) in ["focado", "ansioso"] and randf() < 0.3 and not _used("talk:" + pid):
		first = "Agora não dá, tô no meio de um JOIN... mas fala rapidinho."
	else:
		first = Talk.line(str(pd.get("trait", "piadista")), minute, colega)
		first = SocialMem.greet(self, pid, first)  # [leva F] lembra do que você fez / boato
		# às vezes o colega puxa o assunto: pergunta algo para você
		if not _used("ask:" + pid) and randf() < 0.35:
			used["ask:" + pid] = true
			_their_question(pid, first)
			return
		if randf() < 0.3:
			first += "  " + str(pd.get("phrase", ""))
	_social_show(first)


# ---------------------------------------------------------------- conversa por assuntos

func _know(pid: String) -> Array:
	var car: Dictionary = G.career(G.company)
	if not car["know"].has(pid):
		car["know"][pid] = []
	return car["know"][pid]


func _their_question(pid: String, hello: String) -> void:
	var q: Array = Persona.ASKS[randi() % Persona.ASKS.size()]
	var tr: String = str(G.person(pid).get("trait", ""))
	var opts: Array = []
	for a in q[1]:
		opts.append({"t": str(a[0]), "id": "resp", "match": str(a[1]) == tr})
	_social_show(hello + "  " + str(q[0]), opts)


func _topics_menu(pid: String) -> void:
	var lv: int = Talk.level(G.aff(pid))
	var known: Array = _know(pid)
	var opts: Array = []
	for tp in Persona.TOPICS:
		var left: int = 0
		for f in tp[2]:
			if not known.has(f):
				left += 1
		if lv < int(tp[3]):
			opts.append({"t": "%s  (precisa %s)" % [tp[1], Talk.LEVELS[int(tp[3])]], "id": "x", "off": true})
		else:
			if left > 0:
				opts.append({"t": tp[1] + "  · novo", "id": "topico", "tp": tp})
			else:
				opts.append({"t": tp[1] + "  · já sabe", "id": "x", "off": true})
	opts.append({"t": "Voltar", "id": "voltar"})
	_social_show("Sobre o que você quer conversar?", opts)


func _talk_topic(pid: String, tp: Array) -> void:
	var pd: Dictionary = G.person(pid)
	var known: Array = _know(pid)
	var fx: Dictionary = Persona.facts(pd)
	_spend_time(6.0)
	G.career(G.company)["talk"][pid] = int(G.career(G.company)["days"])
	for f in tp[2]:
		if not known.has(f):
			known.append(f)
			var pts: float = 3.0 + float(Talk.react(str(pd.get("trait", "")), "papo")) * 0.5
			if _used("topico:" + pid):
				pts *= 0.6
			used["topico:" + pid] = true
			_gain(pid, pts)
			_toast("Ficha de %s: %s" % [pd["name"], fx[f][0]], Color("a78bfa"))
			_social_show(str(fx[f][1]))
			return
	# já sabe tudo desse assunto: não rende nada (o menu já tranca esses assuntos)
	_social_show(["Já te contei isso, lembra? Mas tudo bem, adoro falar disso.", "Você já sabe, né. Repete que eu gosto.", "Hmm, a gente já falou disso. Me pergunta outra coisa!"][randi() % 3])


## lembrar algo que a pessoa contou (vale muito)
func _recall_opts(pid: String) -> Array:
	var pd: Dictionary = G.person(pid)
	var known: Array = _know(pid)
	var out: Array = []
	if _used("lembra:" + pid):
		return out
	if known.has("hobby"):
		out.append({"t": str(pd["hobby"][2]), "id": "lembra", "reply": "Você lembrou! " + ["Tá indo bem, obrigado(a) por perguntar.", "Melhorando a cada semana. Que bom que você lembrou.", "Ninguém aqui pergunta isso. Gostei."][randi() % 3]})
	if known.has("familia"):
		out.append({"t": str(pd["family"][2]), "id": "lembra", "reply": "Tão bem! Você é atencioso(a), hein."})
	if known.has("pet") and not (pd["pet"] as Array).is_empty():
		out.append({"t": "E o %s, como tá?" % pd["pet"][1], "id": "lembra", "reply": "O %s tá ótimo! Ontem ele destruiu uma almofada, mas tá ótimo." % pd["pet"][1]})
	if known.has("sonho"):
		out.append({"t": "E o plano de %s?" % pd["dream"], "id": "lembra", "reply": "Você lembrou do meu sonho! Tá andando, devagar e sempre."})
	if known.has("time") and not str(pd["team"]).begins_with("nenhum"):
		out.append({"t": "Viu o jogo do %s?" % pd["team"], "id": "lembra", "reply": ["Nem me fala, perdemos no fim.", "Vi! Ganhamos! Tô rouco(a) até agora.", "Empate sofrido. Meu coração não aguenta."][randi() % 3]})
	if out.size() > 1:
		out.shuffle()
	return out.slice(0, 1)


func _debate(pid: String) -> void:
	var i: int = abs(hash(G.today_iso() + pid)) % Persona.DEBATES.size()
	var d: Array = Persona.DEBATES[i]
	_social_show("Pergunta séria: " + str(d[0]), [
		{"t": str(d[1]), "id": "debate_r", "i": i, "side": 0},
		{"t": str(d[2]), "id": "debate_r", "i": i, "side": 1},
		{"t": "Sei lá, tanto faz", "id": "debate_r", "i": i, "side": -1}])


## Ficha do colega: quadro com um cartão por assunto; o que você ainda não sabe aparece trancado
## com a pergunta que revela. Cresce no lugar, não vira uma frase cada vez maior.
func _show_ficha(pid: String) -> void:
	var pd: Dictionary = G.person(pid)
	var known: Array = _know(pid)
	var fx: Dictionary = Persona.facts(pd)
	var total: int = 0
	var got: int = 0
	for tp in Persona.TOPICS:
		for f in tp[2]:
			total += 1
			if known.has(f):
				got += 1
	var head: String = "Você ainda não sabe nada de %s. Puxe assunto!" % pd["name"] if got == 0 else \
		"Ficha de %s %s: você sabe %d de %d coisas." % [pd["name"], pd.get("surname", ""), got, total]
	_social_show(head, [{"t": "Conversar sobre...", "id": "topicos"}, {"t": "Voltar", "id": "voltar"}])
	var grid: GridContainer = GridContainer.new()
	grid.name = "Ficha"
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 8)
	grid.add_theme_constant_override("v_separation", 8)
	var lv: int = Talk.level(G.aff(pid))
	for tp in Persona.TOPICS:
		var card: PanelContainer = UI.px_panel(Color("111827"), Vector2(10, 6))
		card.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var v: VBoxContainer = UI.vbox(2)
		card.add_child(v)
		var n_ok: int = 0
		for f in tp[2]:
			if known.has(f):
				n_ok += 1
		var hr: HBoxContainer = UI.hbox(6)
		hr.add_child(UI.px_caps(str({"origem": "Origem", "hobby": "Fora daqui", "comida": "Comida", "musica": "Música", "futebol": "Futebol", "familia": "Família", "manias": "Manias", "sonho": "Sonho"}.get(tp[0], tp[0])), 12, UI.GOLD if n_ok == (tp[2] as Array).size() else UI.MUTED))
		hr.add_child(UI.spacer())
		hr.add_child(UI.px_num("%d/%d" % [n_ok, (tp[2] as Array).size()], 12, UI.MUTED))
		v.add_child(hr)
		for f in tp[2]:
			if known.has(f) and fx.has(f):
				v.add_child(UI.label(str(fx[f][0]), 15, Color.WHITE))
		var miss: int = (tp[2] as Array).size() - n_ok
		if miss > 0:
			var locked: bool = lv < int(tp[3])
			var hint: String = ("Precisa de mais afinidade" if locked else "Pergunte \"%s\"" % str(tp[1]))
			v.add_child(UI.label(("???  " if n_ok == 0 else "+%d  " % miss) + hint, 13, Color("64748b")))
		grid.add_child(card)
	# debates respondidos
	var deb: Array = []
	for f in known:
		if str(f).begins_with("deb:"):
			var parts: PackedStringArray = str(f).split(":")
			var d: Array = Persona.DEBATES[int(parts[1])]
			deb.append("%s %s" % [d[0], d[1 + int(parts[2])]])
	if not deb.is_empty():
		var card2: PanelContainer = UI.px_panel(Color("111827"), Vector2(10, 6))
		card2.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var v2: VBoxContainer = UI.vbox(2)
		card2.add_child(v2)
		v2.add_child(UI.px_caps("Opiniões", 12, UI.GOLD))
		for t in deb.slice(-3):
			v2.add_child(UI.label(str(t), 14, Color.WHITE))
		grid.add_child(card2)
	dialog_opts.add_child(grid)


func _ficha_text(pid: String) -> String:
	var pd: Dictionary = G.person(pid)
	var known: Array = _know(pid)
	var fx: Dictionary = Persona.facts(pd)
	var lines: Array = []
	for f in known:
		if fx.has(f):
			lines.append(str(fx[f][0]))
		elif str(f).begins_with("deb:"):
			var parts: PackedStringArray = str(f).split(":")
			var d: Array = Persona.DEBATES[int(parts[1])]
			lines.append("%s %s" % [d[0], d[1 + int(parts[2])]])
	if lines.is_empty():
		return "Você ainda não sabe nada de %s. Puxe assunto!" % pd["name"]
	var total: int = 0
	for tp in Persona.TOPICS:
		total += (tp[2] as Array).size()
	return "O que você sabe de %s %s (%d de %d):  " % [pd["name"], pd.get("surname", ""), min(known.size(), total), total] + "  ·  ".join(lines)


func _other_name(pid: String) -> String:
	var team: Array = (G.comp()["team"] as Array).filter(func(x: String) -> bool: return x != pid)
	if team.is_empty():
		return "o chefe"
	return str(G.person(team[randi() % team.size()])["name"])


func _social_show(text: String, custom: Variant = null) -> void:
	var pid: String = chat_id
	var pd: Dictionary = G.person(pid)
	for c in dialog_av.get_children():
		c.queue_free()
	dialog_av.add_child(UI.avatar(pid, 64))
	var lv: int = Talk.level(G.aff(pid))
	var tr: String = Talk.TRAITS.get(str(pd.get("trait", "")), "") if lv >= 1 else "???"
	var known: Array = _know(pid)
	var extra: String = (" · %d anos" % int(pd["age"])) if known.has("idade") else ""
	dialog_name.text = "%s%s · %s    %s %s · %s" % [pd["name"], extra, pd.get("role", ""), Talk.hearts(G.aff(pid)), Talk.LEVELS[lv], tr]
	_typing_full = text
	_typing_t = 0.0
	dialog_text.text = ""
	for c in dialog_btns.get_children():
		c.queue_free()
	for c in dialog_opts.get_children():
		c.queue_free()
	var opts: Array = custom if custom != null else _social_options(pid)
	for i in opts.size():
		var o: Dictionary = opts[i]
		var b: Button = UI.ghost("%d   %s" % [i + 1, o["t"]], func() -> void: _social_pick(o), 16)
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.disabled = bool(o.get("off", false))
		dialog_opts.add_child(b)
	SocialUI.decorate(self, pid)  # [leva F] retrato, corações e opções desenhadas
	dialog.visible = true
	hud_use.visible = false
	UI.pop(dialog)


func _social_key(k: InputEventKey) -> void:
	if k.keycode == KEY_ESCAPE or k.keycode == KEY_E and dialog_opts.get_child_count() == 0:
		close_social()
		return
	var n: int = -1
	if k.keycode >= KEY_1 and k.keycode <= KEY_9:
		n = k.keycode - KEY_1
	elif k.keycode >= KEY_KP_1 and k.keycode <= KEY_KP_9:
		n = k.keycode - KEY_KP_1
	if n >= 0 and n < dialog_opts.get_child_count() and dialog_opts.get_child(n) is Button:
		var b: Button = dialog_opts.get_child(n)
		if not b.disabled:
			b.pressed.emit()


func close_social() -> void:
	if not chatting:
		return
	chatting = false
	dialog.visible = false
	hud_use.visible = true
	office.end_talk(false)
	office.control = true
	chat_id = ""
	for c in dialog_opts.get_children():
		c.queue_free()


func _spend_time(m: float) -> void:
	minute = min(minute + m, end_min() - 1.0)


func _gain(pid: String, v: float) -> void:
	var up: int = G.add_aff(pid, v)
	if v > 0:
		Sfx.play("ok", 1.6)
	if up > 0:
		var lv: int = Talk.level(G.aff(pid))
		var unlock: Array = ["", "conversa solta e você descobre o jeito dele(a)", "dica de graça no seu pedido (1×/dia)",
			"revisar seu SQL antes de entregar", "pegar um pedido seu e chamar pro happy hour"]
		_toast("%s agora é seu/sua %s! Libera: %s." % [G.person(pid)["name"], Talk.LEVELS[lv], unlock[lv]], Color("f43f5e"))
	elif v < 0:
		Sfx.play("error", 1.4)


func _social_options(pid: String) -> Array:
	var pd: Dictionary = G.person(pid)
	var lv: int = Talk.level(G.aff(pid))
	var tr: String = str(pd.get("trait", "piadista"))
	var sl: String = Talk.slot(minute)
	var opts: Array = []
	var cur_t: Dictionary = pc.cur if not pc.cur.is_empty() and pc.cur["status"] == "aberto" else ({} if open_tasks().is_empty() else open_tasks()[0])
	opts.append({"t": "Conversar sobre...", "id": "topicos"})
	opts.append({"t": "O que eu sei dele(a)", "id": "ficha"})
	opts += _recall_opts(pid)
	if not _used("debate:" + pid):
		opts.append({"t": "Pergunta do dia", "id": "debate"})
	if sl == "manha" and not _used("cafe:" + pid):
		opts.append({"t": "Bora tomar um café?  (15 min)", "id": "cafe"})
	if sl == "almoco" and not _used("almoco:" + pid):
		opts.append({"t": "Bora almoçar junto?  (40 min)", "id": "almoco"})
	if sl == "fim" and lv >= 4 and not _used("happy"):
		opts.append({"t": "Happy hour depois do expediente?", "id": "happy"})
	if not _used("elogio:" + pid):
		opts.append({"t": "Elogiar o trabalho  (2 min)", "id": "elogio"})
	if not _used("gift:" + pid):
		opts.append({"t": "Dar um presente...", "id": "presentes"})
	opts.append({"t": "E aí, novidades?  (5 min)", "id": "fofoca"})
	if not cur_t.is_empty():
		var ttl: String = str(cur_t["title"])
		if lv >= 2 and not _used("ajuda:" + pid) and int(cur_t["hints"]) < 3:
			opts.append({"t": "Me dá uma luz no \"%s\"?  (5 min)" % ttl, "id": "ajuda", "task": cur_t})
		elif lv < 2:
			opts.append({"t": "Me dá uma luz?  (precisa ♥♥ Parceiro)", "id": "x", "off": true})
		if lv >= 3 and int(used.get("revisao", 0)) < 3 and str(cur_t.get("sql", "")).strip_edges() != "":
			opts.append({"t": "Revisa meu SQL antes de eu entregar?  (5 min)", "id": "revisa", "task": cur_t})
		var can_cmd: bool = delegated < deleg_cap() and pid != cur_t["from"]
		var can_friend: bool = lv >= 4 and not _used("favorzao") and pid != cur_t["from"]
		if (can_cmd or can_friend) and not bool(pd.get("remote", false)):
			var ch: int = int(round(deleg_chance(pid, cur_t) * 100.0))
			opts.append({"t": "%s \"%s\"  (%d%% de dar certo)" % ["Passa pra você:" if can_cmd else "Pega esse pra mim?", ttl, ch], "id": "delegar", "task": cur_t, "free": not can_cmd})
	if lv >= 1 and not _used("favor:" + pid) and favors < 2:
		opts.append({"t": "Precisa de alguma ajuda minha?", "id": "favor"})
	if pid == G.comp()["boss"]:
		if G.cargo_index(G.company) >= 1 and deadline_deals < 1 and not open_tasks().is_empty():
			opts.append({"t": "Dá pra esticar o prazo de um pedido?  (+30 min)", "id": "prazo"})
		if G.cargo_index(G.company) >= 4 and not meeting_done:
			opts.append({"t": "Reunião de equipe  (30 min, todo o time)", "id": "reuniao"})
		opts.append({"t": "Como tá minha avaliação?", "id": "avaliacao"})
	_sys_opts.clear()
	for ds in systems:
		for so in ds.social_options(pid):
			var key: String = "sys%d" % _sys_opts.size()
			_sys_opts[key] = [ds, str(so["id"])]
			var o2: Dictionary = so.duplicate()
			o2["id"] = key
			if not o2.has("t"):
				o2["t"] = str(so.get("label", "..."))
			opts.insert(min(3, opts.size()), o2)
	opts.append({"t": "Tchau!  (Esc)", "id": "tchau"})
	if opts.size() > 9:
		# mantém conversar, lembrar e tchau; corta o do meio
		var keep: Array = opts.slice(0, 8)
		keep.append(opts[opts.size() - 1])
		return keep
	return opts


func _social_pick(o: Dictionary) -> void:
	var pid: String = chat_id
	var pd: Dictionary = G.person(pid)
	var tr: String = str(pd.get("trait", "piadista"))
	var car: Dictionary = G.career(G.company)
	SocialMem.on_pick(self, pid, o)  # [leva F]
	if _sys_opts.has(str(o["id"])):
		var so: Array = _sys_opts[str(o["id"])]
		(so[0] as DaySystem).on_social_pick(pid, str(so[1]))
		return
	match str(o["id"]):
		"tchau":
			close_social()
		"topicos":
			_topics_menu(pid)
		"voltar":
			_social_show(str(pd.get("phrase", "Então tá.")))
		"topico":
			_talk_topic(pid, o["tp"])
		"lembra":
			used["lembra:" + pid] = true
			_spend_time(3.0)
			_gain(pid, 7.0)
			_social_show(str(o["reply"]))
		"debate":
			used["debate:" + pid] = true
			_debate(pid)
		"debate_r":
			_spend_time(3.0)
			var i: int = int(o["i"])
			var mine: int = int(pd["stances"].get(i, 0))
			var key: String = "deb:%d:%d" % [i, mine]
			if not _know(pid).has(key):
				_know(pid).append(key)
			var d: Array = Persona.DEBATES[i]
			if int(o["side"]) == mine:
				_gain(pid, 5.0)
				_social_show("Isso! %s, sempre. Finalmente alguém com bom senso." % d[1 + mine])
			elif int(o["side"]) == -1:
				_gain(pid, 0.0)
				_social_show("Em cima do muro, hein? Eu sou %s e pronto." % str(d[1 + mine]).to_lower())
			else:
				_gain(pid, -2.0 if tr in ["perfeccionista", "ansioso"] else 1.0)
				_social_show(["Discordo totalmente! Mas respeito... mais ou menos.", "Como assim?! Vamos ter que conversar sobre isso no almoço.", "Hmm. Vou fingir que não ouvi."][randi() % 3])
		"resp":
			_spend_time(2.0)
			if bool(o.get("match", false)):
				_gain(pid, 5.0)
				_social_show("Sabia que a gente ia se dar bem! " + str(pd.get("phrase", "")))
			else:
				_gain(pid, 1.0)
				_social_show(["Hm, interessante. Cada um com seu jeito.", "Justo! Eu sou bem diferente, mas justo.", "Ha! Não esperava essa resposta."][randi() % 3])
		"ficha":
			_show_ficha(pid)
		"papo":
			_spend_time(10.0)
			if _used("talk:" + pid):
				_social_show("Já gastei minha cota social de hoje com você. Bora trabalhar!")
				_gain(pid, 0.5)
			else:
				used["talk:" + pid] = true
				car["talk"][pid] = int(car["days"])
				_gain(pid, float(Talk.react(tr, "papo")))
				_social_show(Talk.line(tr, minute, _other_name(pid)))
		"cafe":
			used["cafe:" + pid] = true
			car["talk"][pid] = int(car["days"])
			_spend_time(15.0)
			_gain(pid, float(Talk.react(tr, "cafe")))
			var f: int = office.floor_of_kind(["coffee"])
			close_social()
			office.walk_together(pid, f, office.prop_x(f, ["coffee"]) + 20.0)
			_toast("Café com %s. %s" % [pd["name"], "Ele(a) adorou." if tr == "cafeinado" else ""], Color("b45309"))
		"almoco":
			used["almoco:" + pid] = true
			car["talk"][pid] = int(car["days"])
			_spend_time(40.0)
			_gain(pid, float(Talk.react(tr, "almoco")))
			mood = min(100.0, mood + 2.0)
			_social_show(["Que delícia! Esse lugar do prato feito nunca erra.", "Valeu pela companhia. Almoço sozinho é triste.", "Comi demais. Agora preciso de um café... ou de um sofá."][randi() % 3])
		"happy":
			used["happy"] = true
			_gain(pid, 8.0)
			for other in G.comp()["team"]:
				if other != pid:
					G.add_aff(other, 2.0)
			_social_show("Fechado! Seis horas no bar da esquina. Vou avisar o pessoal.")
		"elogio":
			used["elogio:" + pid] = true
			_spend_time(2.0)
			_gain(pid, float(Talk.react(tr, "elogio")))
			_social_show({"perfeccionista": "Hm. Obrigado. Eu sei que ficou bom, mas é bom ouvir.", "ansioso": "Sério?! Ufa. Achei que ninguém tinha reparado.",
				"focado": "Valeu. Agora deixa eu terminar aqui.", "fofoqueiro": "Aaah, você reparou! Vou contar pra todo mundo que você disse isso."}.get(tr, "Valeu! Isso faz o dia valer a pena."))
		"presentes":
			_gift_menu(pid)
		"fofoca":
			_spend_time(5.0)
			var pts: float = float(Talk.react(tr, "fofoca"))
			if _used("fofoca:" + pid):
				pts = 0.0
			used["fofoca:" + pid] = true
			_gain(pid, pts)
			var tip: String = ""
			if Talk.level(G.aff(pid)) >= 2:
				for t in tasks:
					if t["status"] == "futuro":
						tip = " Ah, e ouvi que %s vai te pedir uma coisa com %s daqui a pouco." % [G.person(t["from"])["name"], t.get("concept", "SQL")]
						break
			if tr == "fofoqueiro" and randf() < 0.25:
				var alvo: String = _other_name(pid)
				for other in G.comp()["team"]:
					if str(G.person(other)["name"]) == alvo:
						G.add_aff(other, -6.0)
				SocialMem.leak(self, alvo, pid)  # [leva F]
				_toast("%s soube que vocês estavam falando dele(a)..." % alvo, UI.AMBER)
			_social_show(Talk.line("fofoqueiro" if tr == "fofoqueiro" else tr, minute, _other_name(pid)) + tip)
		"ajuda":
			used["ajuda:" + pid] = true
			_spend_time(5.0)
			var t: Dictionary = o["task"]
			use_hint(t, true, pid)
			_social_show("Olha só: " + hint_text(t, int(t["hints"])) + "  (De graça, entre amigos.)")
		"revisa":
			used["revisao"] = int(used.get("revisao", 0)) + 1
			_spend_time(5.0)
			var t2: Dictionary = o["task"]
			var k2: String = str(t2.get("kind", "write"))
			if checkers.has(k2) and k2 in ["indice", "escrita", "modelo", "incidente"]:
				# [v194] pedido especial: o colega usa a mesma conferência, sem mexer no pagamento
				var keep: float = float(t2.get("pay_mult", 1.0))
				var cr: Dictionary = (checkers[k2] as Callable).call(t2, str(t2.get("sql", "")))
				t2["pay_mult"] = keep
				t2.erase("estrago")
				if cr.get("ok", false):
					_social_show("Tá redondo. Pode mandar sem medo.")
				elif cr.get("no_try", false):
					_social_show("Ainda não: " + str(cr.get("tip", "")))
				else:
					_social_show("Não vai passar. " + str(cr.get("tip", "")))
				return
			var got: Dictionary = sql.run(str(t2.get("sql", "")))
			var want: Dictionary = sql.run(t2["sol"])
			var cmp: Dictionary = SqlBox.compare(got, want, bool(t2.get("ordered", false)), float(t2.get("tol", 0.0)), t2.get("order_keys"))
			if cmp["ok"]:
				_social_show("Tá redondo. Pode mandar sem medo.")
			elif cmp["why"] == "erro":
				_social_show("Isso aí nem roda: " + str(cmp["tip"]))
			else:
				_social_show("Roda, mas não vai passar. " + str(cmp["tip"]))
		"delegar":
			var t3: Dictionary = o["task"]
			if bool(o.get("free", false)):
				used["favorzao"] = true
			delegate(t3, pid, bool(o.get("free", false)))
			_gain(pid, 1.0)
			_social_show("Pode deixar comigo. Te aviso quando entregar.")
		"favor":
			used["favor:" + pid] = true
			if randf() < 0.55:
				var ids: Array = tasks.map(func(x: Dictionary) -> String: return str(x["id"]))
				var fv: Dictionary = G.pick_favor(G.company, ids)
				if fv.is_empty():
					_social_show("Agora não, mas valeu por perguntar!")
				else:
					favors += 1
					uid += 1
					fv["uid"] = uid
					fv["from"] = pid
					fv["favor"] = true
					fv["title"] = "Favor: " + str(fv["title"])
					fv["msg"] = "É coisa minha, não é pedido oficial... " + str(fv["msg"])
					fv["hints"] = 0
					fv["free"] = 0
					fv["tries"] = 0
					fv["sql"] = fv.get("given", "")
					fv["paid"] = 0.0
					fv["via"] = "pessoa"
					fv["status"] = "aberto"
					fv["arrived"] = minute
					fv["deadline"] = end_min()
					tasks.append(fv)
					pc.refresh()
					_social_show("Sério? Então... " + str(fv["msg"]).replace("É coisa minha, não é pedido oficial... ", "") + "  (Ficou no seu PC. Não paga, mas eu não esqueço!)")
			else:
				_gain(pid, 1.0)
				_social_show("Agora não, mas valeu por perguntar! Você é gente boa.")
		"prazo":
			deadline_deals += 1
			var ot: Array = open_tasks()
			ot.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return float(a["deadline"]) < float(b["deadline"]))
			var tt: Dictionary = ot[0]
			tt["deadline"] = min(end_min(), float(tt["deadline"]) + 30.0)
			mood = max(0.0, mood - 2.0)
			pc.refresh()
			_social_show("Tá bom, mais meia hora no \"%s\". Mas só dessa vez." % tt["title"])
		"reuniao":
			meeting_done = true
			_spend_time(30.0)
			for other in G.comp()["team"]:
				G.add_aff(other, 4.0)
			mood = min(100.0, mood + 5.0)
			_social_show("Boa reunião. Todo mundo saiu sabendo o que fazer. É disso que eu gosto num coordenador.")
		"avaliacao":
			var msg: String = "Você está como %s. %s. " % [G.cargo_name(G.company), G.next_cargo_info(G.company)]
			msg += "Hoje: %+d de reputação até agora. " % int(rep_gain)
			msg += "Entregue rápido e de primeira que sobe mais. Pedido perdido pesa muito."
			_social_show(msg)


func _gift_menu(pid: String) -> void:
	var pd: Dictionary = G.person(pid)
	for c in dialog_opts.get_children():
		c.queue_free()
	_typing_full = "O que você vai dar pra %s? (Saldo: %s)" % [pd["name"], G.money_str(_wallet())]
	_typing_t = 0.0
	var i: int = 0
	for g in Talk.GIFTS:
		i += 1
		var price: float = float(g["price"])
		var b: Button = UI.ghost("%d   %s  ·  %s" % [i, g["name"], G.money_str(price)], func() -> void: _give(pid, g), 16)
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.disabled = _wallet() < price
		dialog_opts.add_child(b)
	var back: Button = UI.ghost("%d   Deixa pra lá" % (i + 1), func() -> void: _social_show("Tudo bem!"), 16)
	back.alignment = HORIZONTAL_ALIGNMENT_LEFT
	dialog_opts.add_child(back)
	SocialUI.style_opts(self)  # [leva F]


func _give(pid: String, g: Dictionary) -> void:
	var pd: Dictionary = G.person(pid)
	used["gift:" + pid] = true
	spent += float(g["price"])
	var liked: bool = str(pd.get("likes", "")) == str(g["id"])
	SocialMem.note(pid, "presente", str(g["name"]))  # [leva F]
	var v: float = 12.0 if liked else 5.0
	if str(g["id"]) == "cafe" and Talk.slot(minute) == "manha":
		v *= 1.5
	if str(g["id"]) == "livro":
		v += 4.0
	_gain(pid, v)
	Sfx.play("cash", 0.8)
	_social_show(("%s?! Como você sabia que eu amo isso?" % g["name"]) if liked else ("Pra mim? Obrigado(a), que gentileza!"))
