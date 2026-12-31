extends RefCounted
## Teste da leva C (mundo vivo + eventos): --test=mundo_<empresa> --shots=<pasta>
## Força rotina, banco "mundo", pedidos do prédio, mistério, cartas e eventos, e imprime o que achou.

var main: Node
var fails: Array = []


func _ok(cond: bool, what: String) -> void:
	print(("OK   " if cond else "FALHA ") + what)
	if not cond:
		fails.append(what)


func _sys(cls: String) -> Node:
	for s in main.day.systems:
		if s.get_script().get_global_name() == cls:
			return s
	return null


func _jump(m: float, frames: int = 20) -> void:
	main.day.minute = m
	await main._wait(frames)


func run(m: Node, arg: String) -> void:
	main = m
	var co: String = arg if arg != "" else "padaria"
	G.save["settings"]["all_unlocked"] = true
	G.save["settings"]["no_cards"] = true
	G.save["settings"]["no_social_pop"] = true
	G.save["settings"]["speed"] = 2
	G.company = co
	var car: Dictionary = G.career(co)
	car["days"] = 6
	main.start_day()
	await main._wait(40)
	var day: Day = main.day
	var w: WorldSim = _sys("WorldSim")
	var d: EventsDirector = _sys("EventsDirector")
	_ok(w != null and d != null, "sistemas WorldSim e EventsDirector carregados")
	_ok(w.db_on, "banco mundo anexado")
	var tabs: Array = []
	for t in day.sql.tables:
		if bool(t.get("world", false)):
			tabs.append(t["name"])
	print("tabelas do mundo: ", tabs)
	_ok(tabs.size() >= 8, "8 tabelas do mundo no esquema")
	# rotina
	for pid in w.team:
		var st: Array = w.steps[pid]
		var acts: PackedStringArray = []
		for s in st:
			acts.append("%s %s" % [World.hhmm(float(s["at"])), s["act"]])
		print("rotina ", pid, ": ", ", ".join(acts))
	_ok(not w.team.is_empty(), "time com rotina")
	await main._shot("c01_manha")
	# cartas
	d._show_cards()
	await main._wait(20)
	await main._shot("c02_cartas")
	d._pick_card("detetive")
	await main._wait(5)
	_ok(not w.mystery.is_empty(), "carta detetive garantiu mistério")
	if not w.mystery.is_empty():
		print("mistério: ", w.mystery["id"], " vítima=", w.mystery["victim"], " culpado=", w.mystery["culprit"], " suspeitos=", w.mystery["suspects"])
	# o dia anda: copa, elevador, vendas
	for k in 6:
		await _jump(560.0 + k * 40.0, 25)
	await main._shot("c03_meio_da_manha")
	for t in ["ponto", "eventos", "copa", "elevador", "vendas_hoje", "pessoas", "relacoes"]:
		print("mundo.", t, " = ", World.count(day.sql, t))
	_ok(World.count(day.sql, "ponto") >= 10 * w.team.size() - w.team.size(), "ponto com 10 dias")
	_ok(World.count(day.sql, "eventos") > 0, "eventos registrados")
	# pedidos do prédio: quantos modelos valem agora
	await _jump(800.0, 30)
	var okn: int = 0
	var tpl: Array = w._load_templates()
	for tp in tpl:
		var falta: bool = false
		for nd in tp.get("needs", []):
			if not str(nd) in ["andares", "vendas"] and not World.has_table(day.sql, str(nd)):
				falta = true
		if falta:
			continue  # a empresa não tem a tabela: o jogo nunca sorteia esse modelo aqui
		var vals: Dictionary = w.values()
		var t2: Dictionary = w.make_task(tp, vals)
		var r: Dictionary = day.sql.run(w.fill(str(tp["sol"]), vals))
		if not bool(r.get("ok", false)):
			print("ERRO no modelo ", tp["id"], ": ", r.get("err", ""))
			fails.append("modelo " + str(tp["id"]))
		if not t2.is_empty():
			okn += 1
	print("modelos do prédio com resposta agora: ", okn, " de ", tpl.size())
	_ok(okn >= 15, "15+ pedidos do prédio valem às 13:20")
	var before: int = day.tasks.size()
	w._send_world_task(800)
	_ok(day.tasks.size() == before + 1, "pedido do prédio entrou")
	if day.tasks.size() > before:
		var nt: Dictionary = day.tasks[day.tasks.size() - 1]
		print("pedido do prédio: ", nt["title"], " | ", nt["msg"], " | ", nt["from"])
	# mistério: anuncia, investiga e acusa
	if not w.mystery.is_empty():
		await _jump(float(w.mystery["announce"]) + 1.0, 30)
		_ok(w.announced and not w.mystery.is_empty(), "mistério anunciado (pistas conferidas)")
		if not w.mystery.is_empty():
			var rows: Array = day.sql.select(str(w.mystery["sol"]))
			print("pista: ", w.mystery["sol"], " -> ", rows)
			day.enter_pc()
			await main._wait(40)
			day.pc.open_app("predio")
			await main._wait(20)
			await main._shot("c04_app_predio")
			day.leave_pc()
			await main._wait(30)
			var v: String = str(w.mystery["victim"])
			print("antes de falar: talking=", day.talking, " chatting=", day.chatting, " visiting=", day.visiting.get("from", ""), " in_pc=", day.in_pc)
			if day.talking or not day.visiting.is_empty():
				# termina a visita em andamento para poder puxar conversa
				for t in day.tasks:
					if t.get("queued", false) and str(t["status"]) == "futuro":
						t["queued"] = false
						t["arrive_at"] = 2000.0
				day.visit_queue.clear()
				if day.talking:
					day._accept_talk()
				day.visiting = {}
				day.office.leave()
				await main._wait(10)
			day.open_social(v)
			await main._wait(20)
			if day.chatting:
				day._social_show("teste", null)
				await main._wait(10)
			var key: String = ""
			for k in day._sys_opts:
				if str(day._sys_opts[k][1]) == "acusar":
					key = k
			_ok(key != "", "opção de acusar na conversa com a vítima")
			if key != "":
				day._social_pick({"id": key})
				await main._wait(20)
				await main._shot("c05_acusar")
				var ck: String = ""
				for k in day._sys_opts:
					if str(day._sys_opts[k][1]) == "acusa:" + str(w.mystery["culprit"]):
						ck = k
				day._social_pick({"id": ck})
				await main._wait(30)
				await main._shot("c06_resolvido")
				_ok(bool(w.mystery["solved"]), "mistério resolvido")
			day.close_social()
	# eventos forçados
	var evs: Array = ["chuva", "pizza", "aniversario", "sujos", "futuro", "apagou", "auditoria", "servidor", "cobrado2x", "ceo", "incendio", "apagao", "fechamento"]
	var mm: float = 860.0
	for id in evs:
		var p: Dictionary = {"id": id, "at": mm, "fired": false}
		if id == "aniversario":
			p["pid"] = w.team[0]
		d.planned.append(p)
		await _jump(mm, 12)
		var e: Dictionary = Events.by_id(id)
		var tk: Dictionary = e.get("task", {})
		if not tk.is_empty():
			await _jump(mm + maxf(0.0, float(tk.get("delay", 0))) + 1.0, 12)
		print("evento ", id, " disparou=", p["fired"])
		if id in ["pizza", "aniversario", "apagao", "ceo"]:
			await main._wait(60)
			await main._shot("c07_ev_" + id)
		if id == "apagao":
			day.enter_pc()
			await main._wait(5)
			_ok(not day.in_pc, "PC desligado na falta de luz")
		mm += 4.0 if id != "ceo" else 10.0
		if mm >= 1040.0:
			break
	await main._wait(20)
	var evt: Array = day.tasks.filter(func(t: Dictionary) -> bool: return t.has("event"))
	for t in evt:
		var r2: Dictionary = day.sql.run(str(t["sol"]))
		print("tarefa do evento ", t["event"], ": ", t["title"], " | linhas=", (r2.get("rows", []) as Array).size(), " | ", t["sol"])
		_ok(bool(r2.get("ok", false)) and not (r2["rows"] as Array).is_empty(), "solução do evento " + str(t["event"]) + " devolve linhas")
	_ok(evt.size() >= 6, "6+ tarefas de evento criadas")
	# entrega uma tarefa de evento para ver a conferência
	if not evt.is_empty():
		var t3: Dictionary = evt[0]
		day.minute = maxf(day.minute, float(t3["arrive_at"]) + 1.0)
		await main._wait(20)
		if str(t3["status"]) != "aberto":
			t3["status"] = "aberto"
			t3["arrived"] = day.minute
			t3["deadline"] = day.minute + 60.0
		var res: Dictionary = day.deliver(t3, str(t3["sol"]))
		_ok(bool(res.get("ok", false)), "entrega da solução do evento confere")
	await main._shot("c08_fim_tarde")
	day.active_s = 1500.0
	day.end_day()
	await main._wait(90)
	await main._shot("c09_relatorio")
	for sec in G.last_day.get("extra", []):
		print("RELATÓRIO ", sec["title"], ":")
		for l in sec["lines"]:
			print("   ", l)
	var ev: Dictionary = G.career(co).get("ev", {})
	print("save ev.pending=", ev.get("pending", []), " rel=", (G.career(co).get("rel", {}) as Dictionary).size(), " ponto_hist=", (G.career(co).get("ponto_hist", {}) as Dictionary).keys())
	print("RESULTADO mundo: ", "tudo certo" if fails.is_empty() else "falhas: " + str(fails))
