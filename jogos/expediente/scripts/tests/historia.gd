extends RefCounted
## Teste da história (leva G): joga a temporada da empresa (padrão: padaria) do capítulo 1 ao final,
## entregando os pedidos de história com a solução, errando uma pista de propósito e escolhendo.
## --test=historia  ou  --test=historia_loja / historia_atlas / historia_<empresa>

var main: Node
## escolha por capítulo (id do capítulo -> id da opção); o resto pega a 1ª liberada
const PICKS: Dictionary = {"pd3": "diego", "pd4": "expor", "pd5": "tudo"}


func run(m: Node, arg: String) -> void:
	main = m
	var co: String = arg if arg != "" else "padaria"
	G.company = co
	G.save["settings"]["no_cards"] = true  # [integração] carta do dia pausa o dia
	G.save["settings"]["no_social_pop"] = true
	G.save["days"] = 6
	var car: Dictionary = G.career(co)
	car["days"] = 1
	car["rep"] = 900
	car["cargo"] = 3
	car.erase("story")
	G.write_save()
	var n: int = Story.chapters(co).size()
	print("HIST empresa=", co, " capitulos=", n, " ready=", Story.ready(co))
	var guard: int = 0
	while not bool(Story.state(co)["ended"]) and guard < n + 3:
		guard += 1
		await _one_day(co, guard)
	var st: Dictionary = Story.state(co)
	print("HIST fim ended=", st["ended"], " finais=", st["finals"], " flags=", st["flags"])
	print("HIST arquivo=", Story.archive_lines())


func _one_day(co: String, n: int) -> void:
	main.start_day()
	await main._wait(40)
	var day: Day = main.day
	var st: Dictionary = Story.state(co)
	var ch: Dictionary = Story.current(co)
	print("HIST dia ", n, " cap=", ch.get("id", "-"), " ready=", Story.ready(co)["kind"], " pending=", st["pending"], " tabelas=", day.sql.tables.size())
	await main._wait(80)
	await main._shot("h%d_a_manha" % n)
	var story_tasks: Array = day.tasks.filter(func(t: Dictionary) -> bool: return bool(t.get("story", false)))
	day.enter_pc()
	await main._wait(40)
	var first: bool = true
	for t in story_tasks:
		t["status"] = "aberto"
		t["arrived"] = day.minute
		t["deadline"] = day.end_min()
		day.pc.refresh()
		day.pc.select(t)
		if first and str(t["kind"]) == "clue":
			# erra de propósito com a pegadinha
			var trap: String = ""
			for raw in ch["tasks"]:
				if str(raw["id"]) == str(t["id"]):
					trap = str(raw["trap"])
			day.pc.editor.text = trap
			day.pc.deliver()
			print("HIST pegadinha ", t["id"], ": ", _last_say(day.pc))
			await main._wait(10)
			await main._shot("h%d_b_pegadinha" % n)
			first = false
		day.pc.editor.text = str(t["sol"])
		day.pc.run_query()
		day.pc.deliver()
		print("HIST entrega ", t["id"], " kind=", t["kind"], " status=", t["status"], " pago=", t["paid"], " | ", _last_say(day.pc))
		await main._wait(15)
		if first:
			await main._shot("h%d_c_entrega" % n)
			first = false
	await main._shot("h%d_c_pc" % n)
	day.leave_pc()
	await main._wait(40)
	if str(st["pending"]) != "":
		var pch: Dictionary = Story.chapter_by_id(co, str(st["pending"]))
		var pick: String = str(PICKS.get(str(pch["id"]), ""))
		if pick == "":
			for o in Story.choice_opts(co):
				if not bool(o["off"]):
					pick = str(o["opt"]["id"])
					break
		if n % 2 == 0 or day.talking:  # com visita falando, a conversa não abre: vai pelo e-mail
			# escolhe pelo e-mail (como o app da leva B faz)
			for mm in Inbox.mails():
				if (mm.get("choices", []) as Array).size() > 0 and str(mm.get("picked", "")) == "":
					mm["picked"] = pick
					Bus.world_log.emit("mail_pick", {"mail": mm, "pick": pick})
					print("HIST escolha por e-mail: ", pick)
					break
		else:
			var who: String = Story.pid(co, str(pch["choice"]["who"]))
			day.open_social(who)
			if not day.chatting:
				day.chatting = true
				day.chat_id = who
				day._social_show("...")
			await main._wait(20)
			var key: String = ""
			for k in day._sys_opts:
				if str(day._sys_opts[k][1]) == "escolha":
					key = k
			day._social_pick({"id": key})
			await main._wait(40)
			await main._shot("h%d_d_escolha" % n)
			var pk: String = ""
			for k in day._sys_opts:
				if str(day._sys_opts[k][1]) == "pick:" + pick:
					pk = k
			day._social_pick({"id": pk})
			print("HIST escolha na conversa: ", pick, " -> ", day._typing_full)
			await main._wait(40)
			day.close_social()
		print("HIST pendente depois=", Story.state(co)["pending"], " cap agora=", Story.state(co)["ch"])
	# gancho das 17:50
	day.minute = 1069.7
	var gw: int = 0
	while int(day.minute) < 1070 and gw < 600:
		await main._wait(1)
		gw += 1
	await main._wait(30)
	await main._shot("h%d_e_gancho" % n)
	day.active_s = 1200.0
	day.end_day()
	await main._wait(100)
	await main._shot("h%d_f_relatorio" % n)
	for sec in G.last_day.get("extra", []):
		print("HIST relatorio [", sec["title"], "] ", sec["lines"])


## [integração] No PC novo a devolução vai para o fio do pedido.
func _last_say(pc: PCScreen) -> String:
	var th: Array = pc.cur.get("thread", []) if not pc.cur.is_empty() else []
	return str((th.back() as Dictionary).get("say", "")) if not th.is_empty() else ""

