extends RefCounted
## Teste da leva F (social): lembrança, Me salva?, cena com projeto pessoal, fofoca, mentor,
## aniversário, rival, briga por número e aprendiz. --test=social (padaria) ou --test=social_<empresa>


func _sys(main: Node, file: String) -> DaySystem:
	for s in main.day.systems:
		if (s as Node).get_script().resource_path.ends_with(file):
			return s
	return null


func _close(main: Node) -> void:
	if SocialModal.current != null and is_instance_valid(SocialModal.current):
		SocialModal.current.close()
	await main._wait(4)


func run(main: Node, arg: String) -> void:
	var co: String = arg if arg != "" else "padaria"
	G.company = co
	G.save["settings"]["all_unlocked"] = true
	G.save["settings"]["no_cards"] = true  # [integração] carta do dia e chamados pausam o dia
	var team: Array = (G.comp()["team"] as Array).filter(func(x: String) -> bool: return not bool(G.person(x).get("remote", false)))
	var boss: String = str(G.comp()["boss"])
	var buddy: String = ""
	for p in team:
		if p != boss:
			buddy = p
			break
	G.save["settings"]["force_bday"] = buddy
	G.career(co)["cargo"] = 2
	main.start_day()
	await main._wait(60)
	var day: Day = main.day
	print("SOCIAL sistemas=", day.systems.size(), " buddy=", buddy)
	# coloca o jogador do lado do colega
	var o: Office = main.office
	var q: Pawn = o.people[buddy]
	o.player.stand_up()
	o.player.floor_i = q.floor_i
	o.player.position = Vector2(q.position.x - 14.0, q.position.y)
	await main._wait(10)

	# 1) lembrança no cumprimento
	SocialMem.note(buddy, "presente", "Brigadeiro")
	(SocialMem.of(buddy)[0] as Dictionary)["d"] = int(G.career(co)["days"]) - 1
	day.used.erase("memo:" + buddy)
	var g: String = SocialMem.greet(day, buddy, "Oi")
	print("SOCIAL lembranca=", g)
	SocialMem.of(buddy)[0]["said"] = -1
	day.used.erase("memo:" + buddy)
	G.add_aff(buddy, 25.0)
	day.open_social(buddy)
	await main._wait(70)
	await main._shot("s01_lembranca")
	day._social_pick({"id": "elogio"})
	await main._wait(50)
	await main._shot("s02_coracoes")
	day.close_social()
	await main._wait(10)

	# 2) Me salva?
	var help: DaySystem = _sys(main, "social_help.gd")
	var t: Dictionary = help.call("spawn_salva", buddy)
	print("SOCIAL salva titulo=", t.get("title", ""), " why=", t.get("bug_why", ""))
	print("SOCIAL salva given=", t.get("given", ""), " sol=", t.get("sol", ""))
	o.sit_player(func() -> void: pass)
	await main._wait(40)
	var guard: int = 0
	while not day.talking and guard < 3000:
		day.minute = max(day.minute, float(t["arrive_at"]))
		await main.get_tree().process_frame
		guard += 1
	await main._wait(40)
	await main._shot("s03_salva_visita")
	day._accept_talk()
	await main._wait(20)
	day.enter_pc()
	await main._wait(40)
	day.pc.select(t)
	await main._wait(10)
	await main._shot("s04_salva_pc")
	day.pc.editor.text = str(t["sol"])
	day.pc.deliver()
	await main._wait(30)
	await main._shot("s05_salva_escolha")
	print("SOCIAL salva status=", t["status"], " modal=", SocialModal.current != null)
	if SocialModal.current:
		SocialModal.current.opts_box.get_child(0).pressed.emit()
		await main._wait(30)
		await main._shot("s06_salva_calado")
	await _close(main)
	print("SOCIAL salva mem=", SocialMem.has_kind(buddy, "salvou"))

	# 3) mentor: duas devoluções no mesmo pedido
	var wt: Dictionary = {}
	for x in day.tasks:
		if str(x["status"]) == "futuro" and str(x.get("kind", "write")) == "write":
			wt = x
			break
	if not wt.is_empty():
		wt["status"] = "aberto"
		wt["arrived"] = day.minute
		wt["deadline"] = day.minute + 60.0
		day.pc.refresh()
		day.pc.select(wt)
		day.pc.editor.text = "SELECT * FROM " + SocialKit.main_table(str(wt["sol"]))
		day.pc.deliver()
		day.pc.deliver()
		await main._wait(30)
		await main._shot("s07_mentor")
		print("SOCIAL mentor modal=", SocialModal.current != null, " mentor=", SocialModal.current.pid if SocialModal.current else "")
		if SocialModal.current:
			SocialModal.current.opts_box.get_child(0).pressed.emit()
			await main._wait(30)
			await main._shot("s08_mentor_pergunta")
		await _close(main)
	day.leave_pc()
	await main._wait(30)

	# 4) cenas: Colega e Amigo (projeto pessoal com SQL)
	var sc: DaySystem = _sys(main, "social_scenes.gd")
	var m: SocialModal = sc.call("play", buddy, 1)
	await main._wait(50)
	await main._shot("s09_cena_colega")
	m.opts_box.get_child(0).pressed.emit()
	await main._wait(20)
	await _close(main)
	G.career(co)["aff"][buddy] = 65.0
	m = sc.call("play", buddy, 3)
	await main._wait(40)
	m.opts_box.get_child(0).pressed.emit()
	await main._wait(30)
	var pad: SqlPad = null
	for c in m.body_box.get_children():
		if c is SqlPad:
			pad = c
	print("SOCIAL cena pad=", pad != null)
	if pad:
		pad.editor.text = pad.sol
		pad.run()
		await main._wait(20)
		await main._shot("s10_cena_projeto")
		pad.submit()
		await main._wait(60)
		await main._shot("s11_cena_obrigado")
	print("SOCIAL cenas=", G.career(co)["scenes"].get(buddy, []))
	await _close(main)

	# 5) fofoca que anda
	var r: Dictionary = SocialRumors.spawn("me", 3.0, "você salvou o SQL de %s" % G.person(buddy)["name"], [buddy], "teste")
	for i in 6:
		SocialRumors.spread(o)
	print("SOCIAL fofoca sabem=", (r["knows"] as Array).size(), " fama=", SocialRumors.fame(o), " ", SocialRumors.fame_kind(o))
	var other: String = ""
	for p in (r["knows"] as Array):
		if p != buddy and team.has(p):
			other = p
	if other == "":
		for p in team:
			if p != buddy:
				other = p
				(r["knows"] as Array).append(p)
				break
	print("SOCIAL fofoca volta=", SocialRumors.heard_line(other))
	(r["told"] as Array).clear()
	day.used.erase("memo:" + other)
	var qo: Pawn = o.people[other]
	o.player.stand_up()
	o.player.floor_i = qo.floor_i
	o.player.position = Vector2(qo.position.x - 14.0, qo.position.y)
	await main._wait(10)
	day.open_social(other)
	await main._wait(60)
	await main._shot("s12_fofoca_volta")
	day.close_social()

	# 6) aniversário: Parabéns e bolo
	o.player.floor_i = q.floor_i
	o.player.position = Vector2(q.position.x - 14.0, q.position.y)
	day.open_social(buddy)
	await main._wait(20)
	var core: DaySystem = _sys(main, "social_core.gd")
	print("SOCIAL bday=", core.get("bdays"))
	day._social_pick({"id": "sys0"})
	for k in day._sys_opts:
		if str(day._sys_opts[k][1]) == "parabens":
			day._social_pick({"id": k})
	await main._wait(50)
	await main._shot("s13_parabens")
	day.close_social()
	core.call("_cake")
	await main._wait(240)
	await main._shot("s14_bolo")
	print("SOCIAL grupo=", Inbox.group_msgs().size(), " ", Inbox.group_msgs().map(func(x: Dictionary) -> String: return str(x["text"])).slice(0, 3))

	# 7) rival e briga por número
	var rv: DaySystem = _sys(main, "social_rival.gd")
	var dt: Dictionary = rv.call("spawn_dispute")
	print("SOCIAL briga=", dt.get("msg", "(nenhuma)"))
	var dl: Dictionary = rv.call("start_duel", str(G.career(co)["rival"].get("pid", buddy)))
	print("SOCIAL duelo=", dl.get("title", ""), " rival_at=", dl.get("rival_at", 0))

	# 8) aprendiz
	var pu: DaySystem = _sys(main, "social_pupil.gd")
	var lm: SocialModal = pu.call("lesson")
	await main._wait(50)
	await main._shot("s15_aprendiz")
	if lm:
		lm.opts_box.get_child(0).pressed.emit()
		await main._wait(30)
		await main._shot("s16_aprendiz_resposta")
	await _close(main)
	print("SOCIAL aprendiz=", G.career(co).get("pupil", {}))

	# 9) aba Equipe e relatório
	day.toggle_pause()
	await main._wait(10)
	for i in day.pause_tabs.get_tab_count():
		if day.pause_tabs.get_tab_title(i) == "Equipe":
			day.pause_tabs.current_tab = i
	await main._wait(20)
	await main._shot("s17_equipe")
	day.toggle_pause()
	day.active_s = 600.0
	day.end_day()
	await main._wait(90)
	await main._shot("s18_relatorio")
	print("SOCIAL extra=", G.last_day.get("extra", []))
	G.save["settings"].erase("force_bday")
	G.save["settings"].erase("all_unlocked")
	G.write_save()
	print("SOCIAL fim")
