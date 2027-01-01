extends RefCounted
## [v198] --test=janela: pedido com título longo devolvido não alarga a janela Pedidos por cima do editor.


func run(main: Node, _arg: String) -> void:
	G.company = "padaria"
	G.save["settings"]["all_unlocked"] = true
	G.save["settings"]["no_cards"] = true
	G.save["settings"]["no_social_pop"] = true
	main.start_day()
	await main._wait(30)
	var day: Day = main.day
	var pc: PCScreen = day.pc
	var t: Dictionary = day.tasks[0]
	t["title"] = "Favor: Começa com \"Bol\" e mais um pedaço bem comprido"
	t["via"] = "chat"
	day.minute = t["arrive_at"]
	await main._wait(10)
	day.enter_pc()
	await main._wait(130)
	var w: OSWindow = pc.windows["pedidos"]
	var ed: OSWindow = pc.windows["editor"]
	var before: Rect2 = w.get_rect()
	pc.select(t)
	await main._wait(10)
	pc.editor.text = "SELECT *\nFROM produtos\nWHERE nome LIKE 'Bol%';"
	pc.deliver()
	await main._wait(40)
	await main._shot("01_devolvido")
	var after: Rect2 = w.get_rect()
	var inner: Rect2 = (w.body.get_child(0).get_child(0) as Control).get_global_rect()
	var ok1: bool = after.end.x <= ed.get_rect().position.x + 1 and inner.end.x <= w.get_global_rect().end.x + 1
	print("conteudo=", inner, " status=", t["status"], " tries=", t.get("tries", 0))
	print("JANELA antes=", before, " depois=", after, " editor=", ed.get_rect(), " ok=", ok1)
	print("JANELA: %d ok, %d falhas" % [int(ok1), int(not ok1)])
