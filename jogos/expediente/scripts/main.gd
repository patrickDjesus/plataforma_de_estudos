extends Node
## Fluxo do jogo: título → vagas → briefing → expediente → relatório.

var office: Office
var ui_layer: CanvasLayer
var screen: Control
var day: Day
var current: String = ""
var test_mode: String = ""
var shot_dir: String = ""
var scene: SideScene  # rua ou casa (vida fora do trabalho)
var hud: LifeHud
var place: PlaceWindow


func _exit_tree() -> void:  # [leva D] espera os bonecos montados em segundo plano antes de fechar
	BodyGen.drain()


## F11 ou Alt+Enter: tela cheia em qualquer tela.
func _input(ev: InputEvent) -> void:
	var k: InputEventKey = ev as InputEventKey
	if k and k.pressed and not k.echo and (k.keycode == KEY_F11 or (k.keycode == KEY_ENTER and k.alt_pressed)):
		UxSettings.toggle_fullscreen(get_window())
		get_viewport().set_input_as_handled()


func _ready() -> void:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--test="):
			test_mode = a.substr(7)
		if a.begins_with("--shots="):
			shot_dir = a.substr(8)
	Sfx.set_volume(float(G.save["settings"].get("volume", 0.8)))
	UxSettings.apply_display(get_window())
	get_window().title = Screens.GAME_NAME
	ui_layer = CanvasLayer.new()
	ui_layer.layer = 5
	add_child(ui_layer)
	var last: String = "loja"
	if (G.save["history"] as Array).size() > 0:
		last = str(G.save["history"][0]["e"])
	if not G.COMPANIES.has(last):
		last = "loja"
	_set_office(last)
	show_title()
	if test_mode != "":
		_run_test()


func _set_office(c: String) -> void:
	if office and current == c:
		return
	if office:
		office.queue_free()
	current = c
	office = Office.new()
	add_child(office)
	office.build(c)
	office.set_time(600.0)
	office.set_cam_mode("menu")


func _show(c: Control) -> void:
	if screen:
		screen.queue_free()
	screen = c
	ui_layer.add_child(c)
	c.modulate.a = 0.0
	c.create_tween().tween_property(c, "modulate:a", 1.0, 0.35)


func show_title() -> void:
	Bus.screen_changed.emit("title")
	if office:
		office.set_cam_mode("menu")
	_show(Screens.title(show_pick, func() -> void: get_tree().quit(), _apply_quality, continue_day, show_briefing))  # [leva I] Continuar
	ScreensExtra.attach_title(screen, self)  # [leva J] sequência, desafio do dia, modos, carreira


func _apply_quality() -> void:
	if office:
		office.apply_quality()


func show_pick() -> void:
	_clear_scene()
	if office == null:
		_set_office(G.company if G.COMPANIES.has(G.company) else "padaria")
	Bus.screen_changed.emit("pick")
	_show(Screens.pick(_pick_company, show_title, func(_k: String) -> void: pass))


## [v194] vaga em empresa média/grande pela 1ª vez passa por entrevista
func _pick_company(c: String) -> void:
	match Interview.need(c):
		"ok":
			_clear_scene()
			G.company = c
			_set_office(c)
			office.set_cam_mode("menu")
			_show(Interview.make(self, c))
		"espera":
			_clear_scene()
			_show(Interview.waiting(self, c))
		_:
			show_briefing(c)


func show_briefing(c: String) -> void:
	_clear_scene()
	G.company = c
	_set_office(c)
	office.set_cam_mode("menu")
	_show(Screens.briefing(c, begin_day, show_pick))  # [leva I] tela de carregamento antes do dia


## [leva I] Mostra a tela de carregamento (dica de SQL) e só então monta o escritório (que trava alguns quadros).
func begin_day() -> void:
	_show(Screens.loading(G.company))
	screen.modulate.a = 1.0
	await get_tree().process_frame
	await get_tree().process_frame
	await RenderingServer.frame_post_draw
	start_day()


## [leva I] "Continuar o dia" do título: carrega a foto salva no meio do expediente.
func continue_day() -> void:
	var d: Dictionary = DaySave.read()
	if d.is_empty():
		show_pick()
		return
	G.company = str(d["company"])
	DaySave.pending = d
	begin_day()


func start_day() -> void:
	if screen:
		screen.queue_free()
		screen = null
	# escritório novo e limpo a cada dia
	if office:
		office.queue_free()
	office = Office.new()
	add_child(office)
	office.build(G.company)
	current = G.company
	day = Day.new()
	add_child(day)
	day.finished.connect(_on_day_end)
	day.quit_to_menu.connect(func() -> void:
		day.queue_free()
		day = null
		show_title())
	day.start(office)
	Bus.screen_changed.emit("day")


func _on_day_end(r: Dictionary) -> void:
	G.last_day = r
	if day:
		day.queue_free()
		day = null
	office.set_cam_mode("menu")
	if Modes.active_id() != "":  # [leva J] modos têm resultado próprio
		Bus.screen_changed.emit("mode_result")
		_show(ScreensExtra.mode_result(r, self))
		return
	Bus.screen_changed.emit("report")
	var leave: Callable = go_out if Unlocks.has("casa") else Callable()
	_show(Screens.report(r, next_day_here, show_pick, show_title, leave))


# ---------------------------------------------------------------- vida fora do trabalho (rua, casa, manhã)

## "Próximo dia aqui": a noite passa sem cenas; o holerite da sexta aparece antes do briefing.
func next_day_here() -> void:
	Life.skip_evening()
	if Life.is_weekend():
		Life.skip_weekend()
	_after_payslip(func() -> void: show_briefing(G.company))


func _after_payslip(then: Callable) -> void:
	var slip: Dictionary = Life.take_payslip()
	if slip.is_empty():
		then.call()
		return
	var pw: PlaceWindow = Wallet.payslip(slip)
	pw.closed.connect(then)
	ui_layer.add_child(pw)


## "Sair do prédio": desce para a rua às 18:10 (ou direto para casa antes da rua abrir).
func go_out() -> void:
	if screen:
		screen.queue_free()
		screen = null
	if office:
		office.queue_free()
		office = null
		current = ""
	Life.phase = "eve"
	Life.clock = Life.EVE_START
	if Unlocks.has("rua"):
		show_street(Life.EVE_START, 205.0)
	else:
		show_home()


func _clear_scene() -> void:
	if place and is_instance_valid(place):
		place.queue_free()
	place = null
	if scene:
		scene.queue_free()
		scene = null
	if hud:
		hud.queue_free()
		hud = null


func _mount(sc: SideScene, where: String) -> void:
	scene = sc
	sc.interact.connect(_on_place)
	sc.menu_key.connect(func() -> void:
		if hud: hud.toggle_menu())
	hud = LifeHud.make(sc, where)
	hud.go.connect(_on_go)
	ui_layer.add_child(hud)
	var fresh: Array = Unlocks.fresh()
	for n in fresh.slice(0, 2):
		_toast(str(n))
	if fresh.size() > 2:
		_toast("E mais %d novidades. Veja no escritório." % (fresh.size() - 2))
	Bus.screen_changed.emit(where)


func show_street(clock: float = -1.0, x: float = 70.0) -> void:
	var c0: float = Life.clock if clock < 0.0 else clock
	_clear_scene()
	if screen:
		screen.queue_free()
		screen = null
	var st: Street = Street.new()
	add_child(st)
	st.setup_scene(c0, x)
	_mount(st, "rua")


func show_home() -> void:
	var c0: float = Life.clock
	_clear_scene()
	if screen:
		screen.queue_free()
		screen = null
	var h: Home = Home.new()
	add_child(h)
	h.setup_scene(c0, 30.0)
	_mount(h, "casa")
	if Life.phase == "eve":
		_after_payslip(func() -> void: pass)


var _toast_box: VBoxContainer


## Avisos das cenas de fora (rua, casa): em fila no alto, no máximo 3, cada um some sozinho.
func _toast(txt: String) -> void:
	if _toast_box == null or not is_instance_valid(_toast_box):
		_toast_box = UI.vbox(6)
		_toast_box.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
		_toast_box.grow_horizontal = Control.GROW_DIRECTION_BOTH
		_toast_box.offset_top = 78
		_toast_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
		ui_layer.add_child(_toast_box)
	var live: Array = _toast_box.get_children().filter(func(c: Node) -> bool: return not c.is_queued_for_deletion())
	if live.size() >= 3:
		(live[0] as Node).queue_free()
	var p: PanelContainer = UI.px_panel(Color(0.07, 0.09, 0.13, 0.94), Vector2(14, 8))
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	p.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	p.add_child(UI.px_label(txt, 18, Color("fde68a")))
	_toast_box.add_child(p)
	var tw: Tween = p.create_tween()
	tw.tween_interval(4.5 + 0.8 * _toast_box.get_child_count())
	tw.tween_property(p, "modulate:a", 0.0, 0.6)
	tw.tween_callback(p.queue_free)


func open_place(pw: PlaceWindow) -> void:
	if place and is_instance_valid(place):
		place.queue_free()
	place = pw
	if scene:
		scene.control = false
	pw.closed.connect(func() -> void:
		if scene and is_instance_valid(scene):
			scene.control = true
		if place == pw:
			place = null)
	ui_layer.add_child(pw)


## E (ou clique) num lugar da cena.
func _on_place(id: String) -> void:
	var m: float = scene.clock if scene else Life.clock
	match id:
		"casa":
			show_home()
		"porta":
			if Unlocks.has("rua"):
				show_street(-1.0, 70.0)
			else:
				_toast("A rua do bairro abre depois do seu 2º dia.")
		"ponto":
			if Life.phase == "eve":
				_toast("Ônibus para o centro só de manhã. Hora de aproveitar o bairro.")
			else:
				_go_work()
		"cafe", "biblioteca", "bar", "loja", "banca":
			if not Street.is_open(id, m):
				open_place(RuaPlaces.closed(id, {"cafe": "Café", "biblioteca": "Biblioteca", "bar": "Bar", "loja": "Loja", "banca": "Banca"}[id]))
				return
			match id:
				"cafe": open_place(RuaPlaces.cafe())
				"biblioteca": open_place(RuaPlaces.biblioteca())
				"bar": open_place(RuaPlaces.bar())
				"banca": open_place(RuaPlaces.banca())
				"loja": open_place(Shop.open(_refresh_player))
		"feira":
			_toast("Feira de sábado: pastel, caldo de cana e conversa. A semana descansa.")
		"praca":
			_toast("Domingo na praça. Coreto, pipoca e nenhum pedido de SQL.")
		"pc":
			if Unlocks.has("freela"):
				open_place(Freela.open())
			else:
				open_place(Wallet.open())
		"cama":
			_sleep()
		"espelho":
			open_place(HomePlaces.espelho(_refresh_player))
		"estante":
			open_place(HomePlaces.estante())
		"planta":
			open_place(HomePlaces.planta())
		"pet":
			open_place(HomePlaces.pet())
		"sofa":
			Life.pass_time(30.0)
			if scene:
				scene.clock = Life.clock
			_toast("Meia hora de série no sofá.")


## Atalho "Ir direto" (M): vai sem andar.
func _on_go(id: String) -> void:
	match id:
		"trabalho":
			_go_work()
		"dia_aqui":
			Life.skip_evening()
			if Life.is_weekend():
				Life.skip_weekend()
			_go_work()
		"casa":
			show_home()
		"rua":
			show_street(-1.0, 70.0)
		"dormir":
			_sleep()
		"carteira":
			open_place(Wallet.open())
		"pc":
			_on_place("pc")
		_:
			if scene is Street:
				scene.player.position.x = float(scene.place_spot(id).get("x", scene.player.position.x))
				_on_place(id)
			else:
				show_street(-1.0, 70.0)
				var sx: float = float(scene.place_spot(id).get("x", 70.0))
				scene.player.position.x = sx
				scene.cam.position.x = sx
				_on_place(id)


func _refresh_player() -> void:
	if scene and scene.player:
		var at: Vector2 = scene.player.position
		scene.player.queue_free()
		scene.player = scene._pawn("player", 0, at.x)
		scene.player.position = at
		scene.player.z_index = 8


func _sleep() -> void:
	if not (scene is Home):
		show_home()
	var h: Home = scene as Home
	h.go_sleep(func() -> void:
		Life.sleep()
		show_home()
		_toast("Bom dia! %s" % Life.label()))


func _go_work() -> void:
	if Life.is_weekend():
		Life.skip_weekend()
	Life.phase = "morning"
	_clear_scene()
	if not G.COMPANIES.has(G.company):
		G.company = "padaria"
	_after_payslip(func() -> void: show_briefing(G.company))


# ---------------------------------------------------------------- teste automático (só com --test)

func _shot(name: String) -> void:
	if shot_dir == "":
		return
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png("%s/%s.png" % [shot_dir, name])
	print("SHOT ", name)


func _wait(n: int) -> void:
	for i in n:
		await get_tree().process_frame


func _run_test() -> void:
	var co: String = test_mode
	# testes dos sistemas novos: res://scripts/tests/<nome>.gd com func run(main, arg) (pode usar await)
	for sc in Bus.scripts_in("res://scripts/tests"):
		var nm: String = (sc as Script).resource_path.get_file().get_basename()
		if co == nm or co.begins_with(nm + "_"):
			var tst: Object = (sc as Script).new()
			await tst.call("run", self, co.substr(nm.length() + 1) if co.length() > nm.length() else "")
			get_tree().quit()
			return
	if co.begins_with("falar_"):
		await _talk_key_test(co.substr(6).replace("_mais", ""))
		return
	if co.begins_with("elevador_"):
		await _lift_test(co.substr(9))
		return
	await _wait(30)
	await _shot("01_titulo")
	show_pick()
	await _wait(20)
	await _shot("02_vagas")
	show_briefing(co)
	await _wait(25)
	await _shot("03_briefing")
	start_day()
	await _wait(40)
	await _shot("04_mesa")
	var m0: float = day.minute
	day.minute = 1060.0
	await _wait(12)
	await _shot("04b_fim_da_tarde")
	day.minute = m0
	# conversa com um colega do mesmo andar
	var npc: String = ""
	for id in office.people:
		var q: Pawn = office.people[id]
		if id != "player" and q.floor_i == office.player.floor_i and not office._riding(q):
			npc = id
			break
	if npc != "":
		office.player.stand_up()
		office.player.position.x = (office.people[npc] as Pawn).position.x - 14.0
		await _wait(10)
		await _shot("04c_perto_colega")
		day.open_social(npc)
		await _wait(40)
		await _shot("04d_conversa")
		day._social_pick({"id": "papo"})
		await _wait(40)
		await _shot("04e_conversa2")
		day._social_pick({"id": "presentes"})
		await _wait(20)
		await _shot("04f_presentes")
		day.close_social()
		day.minute = m0
		office.sit_player(func() -> void: pass)
		await _wait(30)
	# acelera até a primeira chegada
	G.save["settings"]["speed"] = 2
	for t in day.tasks:
		t["via"] = "pessoa"
	day.minute = day.tasks[0]["arrive_at"]
	var guard: int = 0
	while not day.talking and guard < 2400:
		await get_tree().process_frame
		guard += 1
	print("talking=", day.talking, " frames=", guard)
	await _wait(40)
	await _shot("05_visita")
	day._accept_talk()
	await _wait(30)
	day.enter_pc()
	await _wait(30)
	var t: Dictionary = day.tasks[0]
	day.pc.select(t)
	day.pc.editor.text = "SELECT * FROM " + str(day.sql.tables[0]["name"])
	day.pc.run_query()
	day.pc.deliver()
	await _wait(10)
	await _shot("06_pc_erro")
	day.pc.editor.text = t["sol"]
	day.pc.run_query()
	day.pc.deliver()
	await _wait(20)
	await _shot("07_pc_certo")
	print("earned=", day.earned, " status=", t["status"])
	# segundo pedido pelo chat, depois fim do dia
	if day.tasks.size() > 1:
		day.tasks[1]["via"] = "chat"
		day.minute = day.tasks[1]["arrive_at"]
		await _wait(20)
		await _shot("08_pc_chat")
	day.leave_pc()
	await _wait(30)
	day.active_s = 1500.0
	day.end_day()
	await _wait(90)
	await _shot("09_relatorio")
	print("code=", G.last_day.get("code", ""))
	get_tree().quit()


func _lift_test(co: String) -> void:
	G.company = co
	start_day()
	await _wait(20)
	var boss: String = G.COMPANIES[co]["boss"]
	var arrived: Array = [false]
	office.visit(boss, func() -> void: arrived[0] = true)
	var f: int = 0
	var shot: int = 0
	while not arrived[0] and f < 3000:
		await get_tree().process_frame
		f += 1
		if f % 240 == 0 and shot < 4:
			shot += 1
			await _shot("lift_%d" % shot)
	print("visita chegou=", arrived[0], " frames=", f)
	await _wait(30)
	await _shot("lift_fim")
	office.leave()
	# o jogador anda até o elevador e sobe um andar
	office.player.stand_up()
	office._go(office.player, office.player_floor + 1, 120.0)
	f = 0
	while office.player.floor_i == office.player_floor and f < 2000:
		await get_tree().process_frame
		f += 1
	await _wait(120)
	print("jogador andar=", office.player.floor_i, " frames=", f)
	await _shot("lift_jogador")
	get_tree().quit()


func _key(code: Key, down: bool) -> void:
	var e: InputEventKey = InputEventKey.new()
	e.keycode = code
	e.physical_keycode = code
	e.pressed = down
	Input.parse_input_event(e)


func _talk_key_test(co: String) -> void:
	G.company = co
	start_day()
	await _wait(60)
	print("sentado=", office.player.sitting, " andar=", office.player.floor_i)
	# anda para a direita segurando D até alguém ficar perto
	_key(KEY_D, true)
	var f: int = 0
	while office.nearest_npc() == "" and f < 600:
		await get_tree().process_frame
		f += 1
	_key(KEY_D, false)
	print("perto=", office.nearest_npc(), " frames=", f, " x=", office.player.position.x)
	await _wait(5)
	await _shot("t1_perto")
	_key(KEY_E, true)
	await _wait(2)
	_key(KEY_E, false)
	await _wait(30)
	print("conversando=", day.chatting)
	await _shot("t2_apertou_E")
	if day.chatting and test_mode.ends_with("_mais"):
		var pid: String = day.chat_id
		day._topics_menu(pid)
		await _wait(30)
		await _shot("t3_assuntos")
		day._talk_topic(pid, Persona.TOPICS[1])
		await _wait(40)
		await _shot("t4_hobby")
		day._talk_topic(pid, Persona.TOPICS[0])
		day._social_pick({"id": "ficha"})
		await _wait(40)
		await _shot("t5_ficha")
		day._social_show("teste", null)
		await _wait(30)
		await _shot("t6_lembrar")
	# corrida
	day.close_social()
	await _wait(5)
	_key(KEY_SHIFT, true)
	_key(KEY_A, true)
	await _wait(14)
	await _shot("t7_correndo")
	_key(KEY_A, false)
	_key(KEY_SHIFT, false)
	get_tree().quit()
