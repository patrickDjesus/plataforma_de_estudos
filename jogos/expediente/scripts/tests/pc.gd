extends RefCounted
## Teste do DadOS (leva B): --test=pc ou --test=pc_<empresa>. Tira prints de cada app.


func run(main: Node, arg: String) -> void:
	G.company = arg if arg != "" and G.COMPANIES.has(arg) else "padaria"
	G.save["settings"]["all_unlocked"] = true
	G.save["settings"]["no_cards"] = true  # [integração] carta do dia e chamados pausam o dia
	G.save["settings"]["no_social_pop"] = true  # [integração] carta do dia e chamados pausam o dia
	# coisas para os apps não nascerem vazios
	Inbox.mail(G.comp()["boss"], "Bem-vindo ao time", "Qualquer dúvida, me chama no chat. Segue uma consulta que o pessoal usa.", {"sql": "SELECT * FROM " + "produtos LIMIT 10", "tag": "RH", "key": "teste_bv"})
	Inbox.mail(G.comp()["boss"], "Escolha a reunião", "Prefere a reunião de manhã ou de tarde?", {"choices": [{"id": "manha", "label": "De manhã"}, {"id": "tarde", "label": "De tarde"}], "key": "teste_ch"})
	main.start_day()
	await main._wait(30)
	var day: Day = main.day
	var pc: PCScreen = day.pc
	var picks: Array = []
	Bus.world_log.connect(func(k: String, d: Dictionary) -> void:
		if k == "mail_pick":
			picks.append(d))
	# primeiro pedido pelo chat
	day.tasks[0]["via"] = "chat"
	day.minute = day.tasks[0]["arrive_at"]
	await main._wait(10)
	print("pedido chegou=", day.tasks[0]["status"])
	day.enter_pc()
	await main._wait(2)
	await main._shot("pc_00_boot")
	await main._wait(110)
	await main._shot("pc_01_area_de_trabalho")
	print("chat canal=", pc.chat.current, " badge=", pc.badges.get("chat", 0))
	var t: Dictionary = day.tasks[0]
	pc.select(t)
	# erro de escrita marca a linha
	pc.editor.text = "SELECT nome\nFORM produtos"
	pc.run_query()
	await main._wait(8)
	await main._shot("pc_02_erro_na_linha")
	print("erro=", pc._err)
	# consulta longa + Arrumar
	pc.editor.text = "select nome, preco from produtos where preco > 5 and categoria = 'Doces' or categoria = 'Pães' order by preco desc limit 5"
	pc.format_sql()
	pc.run_query()
	await main._wait(8)
	await main._shot("pc_03_arrumar")
	print("arrumado=\n", pc.editor.text)
	# entrega errada: carimbo DEVOLVIDO e fio no Pedidos
	pc.editor.text = "SELECT * FROM " + str(day.sql.tables[0]["name"])
	pc.run_query()
	pc.deliver()
	await main._wait(3)
	print("carimbos=", pc.stamp_layer.get_child_count())
	await main._shot("pc_04_devolvido")
	await main._wait(90)
	await main._shot("pc_05_fio_devolucao")
	# entrega certa: carimbo APROVADO
	pc.editor.text = t["sol"]
	pc.run_query()
	pc.deliver()
	await main._wait(3)
	await main._shot("pc_06_aprovado")
	print("status=", t["status"], " thread=", (t.get("thread", []) as Array).size())
	# gráfico do resultado
	pc.editor.text = "SELECT categoria, COUNT(*) AS n FROM produtos GROUP BY categoria"
	pc.run_query()
	pc.result.show_tab("grafico")
	await main._wait(40)
	await main._shot("pc_07_grafico")
	pc.result.chart.set_mode("pizza")
	pc.result._sync_chart_btns()
	await main._wait(40)
	await main._shot("pc_08_pizza")
	# comparar
	pc.result.pin_current()
	pc.editor.text = "SELECT categoria, COUNT(*) AS n FROM produtos WHERE preco > 5 GROUP BY categoria"
	pc.run_query()
	await main._wait(10)
	await main._shot("pc_09_comparar")
	pc.result.show_tab("tabela")
	# mapa do banco e JOIN arrastado
	pc.open_map()
	await main._wait(20)
	await main._shot("pc_10_mapa")
	if not pc.db_map.links.is_empty():
		var l: Dictionary = pc.db_map.links[0]
		pc.db_map.join_made.emit(l["a"], l["ac"], l["b"], l["bc"])
	print("links=", pc.db_map.links.size(), " join=\n", pc.editor.text)
	(pc.windows["banco"] as OSWindow).toggle_max()
	await main._wait(10)
	await main._shot("pc_11_join_escrito")
	# e-mail com escolha
	pc.open_app("email")
	await main._wait(15)
	var ms: Array = Inbox.mails()
	for m in ms:
		if str(m.get("key", "")) == "teste_ch":
			pc.mail._open(m, true)
			pc.mail._pick(m, "manha")
	await main._wait(10)
	await main._shot("pc_12_email")
	print("mail_pick=", picks.size())
	(pc.windows["email"] as OSWindow).close()
	# grupo da firma com figurinhas
	Inbox.group(G.comp()["team"][1], "Alguém quer café?")
	Inbox.group(G.comp()["team"][2], "fig:cafe")
	pc.open_app("grupo")
	await main._wait(25)
	await main._shot("pc_13_grupo")
	(pc.windows["grupo"] as OSWindow).close()
	# DadoOverflow
	pc.open_app("overflow")
	pc.overflow.show_concept("GROUP BY")
	await main._wait(10)
	var first: Node = pc.overflow.list.get_child(1)
	for b in first.find_children("*", "Button", true, false):
		if (b as Button).text == "Ver resposta":
			(b as Button).pressed.emit()
			break
	await main._wait(10)
	await main._shot("pc_14_overflow")
	(pc.windows["overflow"] as OSWindow).close()
	# notificações e sino
	pc.notify("Teste de aviso no PC.", Color("f59e0b"), "chat")
	day._toast("Aviso do dia virou notificação.", Color("22c55e"))
	await main._wait(30)
	await main._shot("pc_15_notificacoes")
	pc._toggle_bell()
	await main._wait(15)
	await main._shot("pc_16_sino")
	pc._toggle_bell()
	# segundo pedido pelo chat (abre o chat e conta)
	if day.tasks.size() > 1:
		day.tasks[1]["via"] = "chat"
		day.minute = day.tasks[1]["arrive_at"]
		await main._wait(30)
		await main._shot("pc_17_pedido_no_chat")
		print("chat canal=", pc.chat.current, " badge=", pc.badges.get("chat", 0))
	# arrastar uma janela e minimizar
	var cw: OSWindow = pc.windows["chat"]
	cw.minimize()
	await main._wait(10)
	await main._shot("pc_18_chat_minimizado")
	pc.arrange()
	day.leave_pc()
	await main._wait(30)
	await main._shot("pc_19_mesa")
	print("PC OK")
