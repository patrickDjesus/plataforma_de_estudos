extends RefCounted
## [leva I] Teste da experiência: título, vagas, ritual, tutorial passo a passo, faixa do objetivo, visita com "Já vou",
## pausa (todas as abas), salvar no meio do dia + Continuar, desistir com confirmação, fim do dia em etapas.
## --test=ux (padaria, save limpo)  |  --test=ux_atlas (prédio alto: mapa e setas na borda)


func run(main: Node, arg: String) -> void:
	if arg == "atlas":
		await _atlas(main)
		return
	await _full(main)


func _say(t: String) -> void:
	print("UX ", t)


func _btn(root: Node, name: String) -> Button:
	return root.find_child(name, true, false) as Button


func _full(main: Node) -> void:
	DaySave.clear()
	G.save["tutorial_done"] = false
	await main._wait(30)
	await main._shot("u01_titulo")
	main.show_pick()
	await main._wait(25)
	await main._shot("u02_vagas")
	main.show_briefing("padaria")
	await main._wait(25)
	await main._shot("u03_ritual")
	var punch: Button = _btn(main.screen, "PunchBtn")
	_say("bater o ponto=%s" % (punch != null))
	punch.pressed.emit()
	await main._wait(1)
	await main._shot("u04_carregando")
	var g: int = 0
	while main.day == null and g < 600:
		await main._wait(1)
		g += 1
	var day: Day = main.day
	await main._wait(30)
	var tut: Node = null
	for s in day.systems:
		if (s.get_script() as Script).resource_path.ends_with("ux_tutorial.gd"):
			tut = s
	_say("tutorial ativo=%s passo=%s" % [tut.get("active"), tut.get("step")])
	await main._shot("u05_tut1_andar")
	# passo 1: anda até a mesa
	var o: Office = day.office
	o.player.position.x = float(o.player_desk["x"]) - 10.0
	await main._wait(10)
	_say("passo=%s" % tut.get("step"))
	await main._shot("u06_tut2_espera")
	g = 0
	while not day.talking and g < 2400:
		await main._wait(1)
		g += 1
	await main._wait(40)
	_say("falando=%s frames=%d" % [day.talking, g])
	await main._shot("u07_tut2_visita")
	day._accept_talk()
	await main._wait(15)
	_say("passo=%s" % tut.get("step"))
	await main._shot("u08_tut3_abrir_pc")
	day.enter_pc()
	await main._wait(70)
	_say("passo=%s no_pc=%s" % [tut.get("step"), day.in_pc])
	await main._shot("u09_tut4_ler")
	(tut.get("coach_ok") as Button).pressed.emit()
	await main._wait(10)
	await main._shot("u10_tut5_rodar")
	day.pc.run_query()
	await main._wait(10)
	_say("passo=%s" % tut.get("step"))
	await main._shot("u11_tut6_entregar")
	var t: Dictionary = tut.get("task")
	day.pc.editor.text = str(t["sol"])
	day.pc.deliver()
	await main._wait(20)
	_say("tutorial ativo=%s feito=%s status=%s" % [tut.get("active"), G.save.get("tutorial_done"), t["status"]])
	await main._shot("u12_tut_fim_pc")
	day.leave_pc()
	await main._wait(40)
	await main._shot("u13_faixa_livre")
	# um pedido aberto: faixa mostra o prazo
	var nxt: Dictionary = {}
	for x in day.tasks:
		if str(x["status"]) == "futuro":
			nxt = x
			break
	nxt["via"] = "chat"
	nxt["arrive_at"] = day.minute
	await main._wait(20)
	await main._shot("u14_faixa_prazo")
	# visita com Já vou
	var vis: Dictionary = {}
	for x in day.tasks:
		if str(x["status"]) == "futuro":
			vis = x
			break
	if not vis.is_empty():
		vis["via"] = "pessoa"
		vis["arrive_at"] = day.minute
		g = 0
		while not day.talking and g < 2400:
			await main._wait(1)
			g += 1
		await main._wait(30)
		await main._shot("u15_visita")
		day.snooze_visitor()
		day.visit_wait = 5.0
		await main._wait(20)
		_say("ja vou: falando=%s esperando=%s" % [day.talking, day.visiting.get("arrived", false)])
		await main._shot("u16_ja_vou_anel")
		day.enter_pc()
		await main._wait(60)
		_say("PC com visita esperando: no_pc=%s" % day.in_pc)
		await main._shot("u17_pc_com_visita")
		day.leave_pc()
		await main._wait(60)
		if day.talking:
			day._accept_talk()
		await main._wait(10)
	# pausa: cada aba
	for tab in ["Agora", "Mapa", "Diário", "Controles", "Ajustes"]:
		day.open_pause(tab)
		await main._wait(12)
		await main._shot("u18_pausa_" + tab.to_lower().replace("á", "a"))
	var diary: UxDiary = day.pause_tabs.find_child("Diário", false, false) as UxDiary
	for pg in ["Comandos", "Erros", "Pessoas"]:
		diary.page = pg
		day.open_pause("Diário")
		await main._wait(10)
		await main._shot("u19_diario_" + pg.to_lower())
	# desistir pede confirmação
	day.open_pause("Agora")
	var quit: Button = _btn(day.pause_cover, "QuitBtn")
	quit.pressed.emit()
	await main._wait(8)
	_say("desistir 1 clique: ainda no dia=%s texto=%s" % [main.day != null, quit.text])
	await main._shot("u20_desistir_confirma")
	day.toggle_pause()
	# salvar no meio do dia e continuar
	var m_before: int = int(day.minute)
	var earned_before: float = day.earned
	var st_before: Array = day.tasks.map(func(x: Dictionary) -> String: return str(x["status"]))
	day.open_pause("Agora")
	await main._wait(5)
	DaySave.write(day)
	G.write_save()
	day.paused = false
	day.quit_to_menu.emit()
	await main._wait(30)
	_say("arquivo do dia existe=%s" % DaySave.exists())
	await main._shot("u21_titulo_continuar")
	var cb: Button = _btn(main.screen, "ContinueBtn")
	_say("botao continuar=%s" % (cb != null))
	cb.pressed.emit()
	g = 0
	while (main.day == null or main.day == day) and g < 600:
		await main._wait(1)
		g += 1
	day = main.day
	await main._wait(40)
	var st_after: Array = day.tasks.map(func(x: Dictionary) -> String: return str(x["status"]))
	_say("continuou: minuto %d -> %d, ganho %.0f -> %.0f, pedidos iguais=%s" % [m_before, int(day.minute), earned_before, day.earned, str(st_before) == str(st_after)])
	await main._shot("u22_continuou")
	# fim do dia em etapas
	day.active_s = 1200.0
	day.end_day()
	await main._wait(60)
	await main._shot("u23_relatorio_etapa")
	await main._wait(240)
	await main._shot("u24_relatorio_completo")
	_say("dia salvo apagado no fim=%s" % (not DaySave.exists()))


func _atlas(main: Node) -> void:
	G.company = "atlas"
	G.save["tutorial_done"] = true
	main.start_day()
	await main._wait(40)
	var day: Day = main.day
	var o: Office = day.office
	# jogador sobe dois andares; visita chega na mesa dele
	o.player.stand_up()
	o.player.floor_i = mini(o.n_floors - 1, int(o.player_desk["floor"]) + 3)
	o.player.position = Vector2(120.0, o.fy(o.player.floor_i))
	var t: Dictionary = day.tasks[0]
	t["via"] = "pessoa"
	t["arrive_at"] = day.minute
	var g: int = 0
	while (day.visiting.is_empty() or not day.visiting.get("arrived", false)) and g < 3000:
		await main._wait(1)
		g += 1
	await main._wait(30)
	_say("visita chegou=%s frames=%d" % [day.visiting.get("arrived", false), g])
	await main._shot("ua1_seta_borda")
	day.open_pause("Mapa")
	await main._wait(15)
	await main._shot("ua2_mapa_atlas")
	day.toggle_pause()
	day.attend_visitor()
	g = 0
	while not day.talking and g < 3000:
		await main._wait(1)
		g += 1
	_say("atendeu pelo Tab: falando=%s frames=%d" % [day.talking, g])
	await main._shot("ua3_atendeu")
