extends RefCounted
## Teste da leva J: --test=progresso  (prints em --shots)
## Dia normal com revisão + pedido dourado, conquistas, telas da Carreira, Desafio do dia, Contra o relógio e Plantão.

var main: Node
var fails: int = 0


func _ok(cond: bool, what: String) -> void:
	print(("OK    " if cond else "FALHA ") + what)
	if not cond:
		fails += 1


func _sys(name: String) -> DaySystem:
	for s in main.day.systems:
		if (s as DaySystem).get_script().resource_path.ends_with(name):
			return s
	return null


## Faz chegar e entrega todos os pedidos abertos com a solução (até `n` entregas).
func _deliver_all(n: int = 99, frames: int = 2400) -> int:
	var done: int = 0
	var f: int = 0
	while f < frames and done < n and main.day and not main.day.over:
		for t in main.day.tasks:
			if str(t["status"]) == "futuro" and float(t["arrive_at"]) > main.day.minute + 1.0:
				t["arrive_at"] = main.day.minute + 0.5
			if str(t["status"]) == "aberto" and done < n:
				var r: Dictionary = main.day.deliver(t, str(t["sol"]))
				if r.get("ok", false):
					done += 1
		var left: int = 0
		for t2 in main.day.tasks:
			if str(t2["status"]) in ["futuro", "aberto"]:
				left += 1
		if left == 0:
			break
		await main.get_tree().process_frame
		f += 1
	return done


func _wait_screen(frames: int = 400) -> void:
	var f: int = 0
	while main.day != null and f < frames:
		await main.get_tree().process_frame
		f += 1
	await main._wait(40)


func run(m: Node, _arg: String) -> void:
	main = m
	G.save["settings"]["all_unlocked"] = true
	G.save["settings"]["no_cards"] = true  # [integração] carta do dia e chamados pausam o dia
	G.save["settings"]["no_social_pop"] = true  # [integração] carta do dia e chamados pausam o dia
	G.save["settings"]["speed"] = 2
	G.company = "padaria"
	# ------------------------------------------------ título
	main.show_title()
	await main._wait(40)
	await main._shot("j01_titulo")
	# ------------------------------------------------ dia normal: revisão da pilha + pedido dourado
	var first: Dictionary = G.load_tasks("padaria").filter(func(t: Dictionary) -> bool: return int(t["lvl"]) >= 3)[0]
	Modes.redo_push("padaria", first, "erros")
	Modes.redo()["padaria:" + str(first["id"])]["due"] = G.today_iso()
	Modes.force_golden = 1
	var days_before: int = int(G.save["days"])
	main.start_day()
	await main._wait(30)
	var has_redo: bool = false
	var has_gold: bool = false
	for t in main.day.tasks:
		has_redo = has_redo or t.has("redo")
		has_gold = has_gold or t.get("golden", false)
	_ok(has_redo, "revisão da pilha entrou no dia")
	_ok(has_gold, "pedido dourado entrou no dia")
	await main._shot("j02_mesa_pilha")
	for t in main.day.tasks:
		t["via"] = "chat"
		if t.get("golden", false):
			t["arrive_at"] = main.day.minute + 1.0
	await main._wait(20)
	main.day.enter_pc()
	await main._wait(40)
	await main._shot("j03_pc_dourado")
	var got: int = await _deliver_all(99, 3000)
	print("entregues=", got)
	await main._wait(30)
	await main._shot("j04_popup")
	main.day.leave_pc()
	await main._wait(20)
	main.day.active_s = 1200.0
	main.day.end_day()
	await _wait_screen()
	await main._shot("j05_relatorio")
	_ok(int(G.save["days"]) == days_before + 1, "dia normal conta na carreira")
	_ok((G.save.get("log", []) as Array).size() >= got, "ficha registrou as entregas (%d)" % (G.save.get("log", []) as Array).size())
	_ok(Album.count_tier(1) >= 1, "álbum ganhou cartas (%d)" % Album.count_tier(1))
	_ok(Achievements.has("primeira_entrega"), "conquista Primeiro dia útil")
	_ok(Achievements.has("dourado_1"), "conquista do pedido dourado")
	_ok(Modes.items().size() >= 1, "prêmio raro na coleção")
	_ok(not Modes.redo().has("padaria:" + str(first["id"])) or int(Modes.redo()["padaria:" + str(first["id"])]["step"]) >= 1, "revisão subiu de degrau")
	_ok(Daily.streak_now() >= 1, "sequência pela data real")
	Modes.force_golden = -1
	# ------------------------------------------------ dados de mentira para os gráficos
	var cs: Array = ["JOIN", "WHERE", "GROUP BY", "COUNT", "LEFT JOIN", "HAVING", "ORDER BY", "CTE"]
	for i in 60:
		var c: String = cs[i % cs.size()]
		Stats.add({"d": Stats.iso_offset(-(i % 13)), "e": "padaria", "id": "x%d" % i, "c": c, "cr": c, "lvl": 1 + i % 4,
			"tries": 1 + (i % 3) / 2, "first": i % 3 != 2, "secs": 30 + i * 7, "len": 40 + i * 3, "h": 9 + i % 9})
		Album.add(c, ["padaria", "loja", "atlas"][i % 3], i % 3 != 2, true)
	for i in 30:
		Album.add("JOIN", "loja", true, true)
	Achievements.quiet = true
	Achievements.check()
	Achievements.quiet = false
	# ------------------------------------------------ telas da carreira
	for tab in ["resumo", "conquistas", "ficha", "album", "colecao"]:
		main._show(ScreensExtra.career(main, tab))
		await main._wait(60)
		await main._shot("j06_carreira_" + tab)
	var car: Control = ScreensExtra.career(main, "album")
	main._show(car)
	await main._wait(20)
	# abre o detalhe de uma carta
	ScreensExtra._card_detail(_find_detail(car), "JOIN")
	await main._wait(40)
	await main._shot("j06_carreira_album_carta")
	main._show(ScreensExtra.board(main))
	await main._wait(40)
	await main._shot("j07_modos")
	main._show(ScreensExtra.daily(main))
	await main._wait(40)
	await main._shot("j08_desafio_tela")
	# ------------------------------------------------ desafio do dia
	var days0: int = int(G.save["days"])
	var rep0: int = int(G.career(str(Daily.today_challenge()["e"]))["rep"])
	var life0: int = Life.day_index()
	var money0: float = float(G.save["money"])
	ScreensExtra._play(main, "desafio", str(Daily.today_challenge()["e"]))
	await main._wait(30)
	_ok(main.day.tasks.size() == 1, "desafio tem 1 pedido")
	await main._shot("j09_desafio_dia")
	await _deliver_all(1, 2000)
	await _wait_screen(600)
	await main._shot("j10_desafio_resultado")
	_ok(int(G.save["days"]) == days0, "desafio não conta dia de carreira")
	_ok(Life.day_index() == life0, "desafio não anda o calendário")
	_ok(is_equal_approx(float(G.save["money"]), money0), "desafio não mexe no dinheiro")
	_ok(Daily.done_today(), "desafio feito hoje")
	_ok(int(G.career(str(Daily.today_challenge()["e"]))["rep"]) > rep0, "bônus de reputação do desafio")
	_ok(str((G.save["history"] as Array)[0].get("mo", "")) == "desafio", "histórico/código marca o modo")
	# ------------------------------------------------ contra o relógio
	ScreensExtra._play(main, "relogio", "padaria")
	await main._wait(30)
	await main._shot("j11_relogio")
	var n: int = await _deliver_all(5, 3000)
	_ok(n == 5, "relógio: 5 entregues")
	await _wait_screen(600)
	await main._shot("j12_relogio_resultado")
	_ok(Modes.best("relogio", "padaria") > 0, "recorde do relógio gravado")
	# ------------------------------------------------ plantão noturno
	ScreensExtra._play(main, "plantao", "padaria")
	await main._wait(60)
	_ok(main.day.minute >= Modes.PLANTAO_START, "plantão começa às 22:00")
	await main._shot("j13_plantao")
	main.day.enter_pc()
	await main._wait(80)
	await main._shot("j14_plantao_pc")
	await _deliver_all(2, 600)
	await main._wait(20)
	await main._shot("j15_plantao_combo")
	main.day.leave_pc()
	await main._wait(20)
	var pm: DaySystem = _sys("progress_modes.gd")
	# pula o tempo: os incidentes abertos estouram o prazo
	pm.set("elapsed", 260.0)
	await main._wait(3)
	print("vidas=", pm.get("lives"), " pontos=", pm.get("points"))
	_ok(int(pm.get("points")) > 0, "plantão deu pontos")
	_ok(int(pm.get("lives")) < 3, "prazo estourado tira vida")
	await main._shot("j16_plantao_vida")
	await _wait_screen(600)
	await main._shot("j17_plantao_resultado")
	_ok(Modes.best("plantao", "padaria") > 0, "recorde do plantão gravado")
	# ------------------------------------------------ evento de outra leva
	Achievements.event("misterio_resolvido")
	_ok(Achievements.has("misterio"), "Achievements.event de outra leva libera conquista")
	await main._wait(30)
	await main._shot("j18_popup_misterio")
	main.show_title()
	await main._wait(40)
	await main._shot("j19_titulo_fim")
	print("conquistas=", Achievements.unlocked_count(), "/", Achievements.list().size(), " cartas=", Album.count_tier(1), " log=", Stats.entries().size())
	print("PROGRESSO ", "PASSOU" if fails == 0 else "FALHOU (%d)" % fails)


func _find_detail(n: Node) -> VBoxContainer:
	# o painel de detalhe é o 1º VBox vazio da aba do álbum
	for ch in n.get_children():
		if ch is VBoxContainer and ch.get_child_count() == 0 and ch.get_parent() is VBoxContainer:
			return ch
		var r: VBoxContainer = _find_detail(ch)
		if r != null:
			return r
	return null
