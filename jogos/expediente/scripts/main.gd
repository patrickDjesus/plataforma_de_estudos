extends Node
## Fluxo do jogo: título → vagas → briefing → expediente → relatório.

var office: Office
var ui_layer: CanvasLayer
var screen: Control
var day: Day
var current: String = ""
var test_mode: String = ""
var shot_dir: String = ""


func _ready() -> void:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--test="):
			test_mode = a.substr(7)
		if a.begins_with("--shots="):
			shot_dir = a.substr(8)
	Sfx.set_volume(float(G.save["settings"].get("volume", 0.8)))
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
	Bus.screen_changed.emit("pick")
	_show(Screens.pick(show_briefing, show_title, func(_k: String) -> void: pass))


func show_briefing(c: String) -> void:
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
	_show(Screens.report(r, func() -> void: show_briefing(G.company), show_pick, show_title))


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
