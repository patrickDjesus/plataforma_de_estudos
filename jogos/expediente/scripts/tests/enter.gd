extends RefCounted
## [v197] --test=enter: com a sugestão aberta, Enter desce a linha; Tab completa a palavra.


func _key(ed: CodeEdit, code: Key) -> void:
	var k: InputEventKey = InputEventKey.new()
	k.keycode = code
	k.physical_keycode = code
	k.pressed = true
	ed.grab_focus()
	Input.parse_input_event(k)
	var up: InputEventKey = k.duplicate()
	up.pressed = false
	Input.parse_input_event(up)


func run(main: Node, _arg: String) -> void:
	G.company = "padaria"
	G.save["settings"]["all_unlocked"] = true
	G.save["settings"]["no_cards"] = true
	G.save["settings"]["no_social_pop"] = true
	main.start_day()
	await main._wait(30)
	var day: Day = main.day
	day.enter_pc()
	await main._wait(130)
	var ed: CodeEdit = day.pc.editor
	ed.grab_focus()
	ed.text = "SELECT * FROM prod"
	ed.set_caret_line(0)
	ed.set_caret_column(18)
	ed.request_code_completion()
	await main._wait(5)
	await main._shot("01_sugestao")
	_key(ed, KEY_ENTER)
	await main._wait(5)
	await main._shot("02_depois_do_enter")
	var ok1: bool = ed.get_line_count() == 2 and ed.get_line(0) == "SELECT * FROM prod"
	print("ENTER linhas=", ed.get_line_count(), " texto=", ed.text.c_escape(), " ok=", ok1)
	ed.text = "SELECT * FROM prod"
	ed.set_caret_column(18)
	ed.request_code_completion()
	await main._wait(5)
	_key(ed, KEY_TAB)
	await main._wait(5)
	var ok2: bool = ed.text.begins_with("SELECT * FROM produtos")
	print("TAB texto=", ed.text.c_escape(), " ok=", ok2)
	print("ENTER: %d ok, %d falhas" % [int(ok1) + int(ok2), int(not ok1) + int(not ok2)])
