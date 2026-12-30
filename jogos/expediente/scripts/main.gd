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
	if office:
		office.set_cam_mode("menu")
	_show(Screens.title(show_pick, func() -> void: get_tree().quit(), _apply_quality))


func _apply_quality() -> void:
	if office:
		office.apply_quality()


func show_pick() -> void:
	_show(Screens.pick(show_briefing, show_title, func(_k: String) -> void: pass))


func show_briefing(c: String) -> void:
	G.company = c
	_set_office(c)
	office.set_cam_mode("menu")
	_show(Screens.briefing(c, start_day, show_pick))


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


func _on_day_end(r: Dictionary) -> void:
	G.last_day = r
	if day:
		day.queue_free()
		day = null
	office.set_cam_mode("menu")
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
	# acelera até a primeira chegada
	G.save["settings"]["speed"] = 2
	for t in day.tasks:
		t["via"] = "pessoa"
	day.minute = day.tasks[0]["arrive_at"]
	var guard: int = 0
	while not day.talking and guard < 900:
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
