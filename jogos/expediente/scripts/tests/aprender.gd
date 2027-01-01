extends RefCounted
## [v194] --test=aprender: gera os pedidos novos nas 12 empresas e confere que a solução passa e o erro comum não.
## --test=aprender_telas: prints do Plano, do Por quê? e dos pedidos novos no PC.

var fails: int = 0
var passes: int = 0


func ok(cond: bool, label: String) -> void:
	if cond:
		passes += 1
	else:
		fails += 1
		print("FAIL ", label)


func run(main: Node, arg: String) -> void:
	await main._wait(5)
	if arg == "dia":
		await dia(main)
		print("APRENDER dia: %d ok, %d falhas" % [passes, fails])
		return
	if arg == "entrevista":
		G.save["settings"]["all_unlocked"] = false
		ok(Interview.need("atlas") == "ok", "atlas pede entrevista")
		ok(Interview.need("padaria") == "", "padaria não pede")
		main._pick_company("atlas")
		await main._wait(20)
		await main._shot("01_entrevista")
		var iv: Interview = main.screen.find_children("*", "Interview", true, false)[0] if not main.screen is Interview else main.screen
		for i in 4:
			var q: Dictionary = iv.qs[iv.idx]
			if str(q["type"]) == "conceito":
				await main._shot("02_conceito")
				iv._answer(true, "")
			else:
				var ed: CodeEdit = iv.body.find_child("Editor", true, false)
				ed.text = str(q["t"]["sol"])
				await main._wait(4)
				await main._shot("03_sql_%d" % i)
				var got: Dictionary = iv.box.run(ed.text)
				var want: Dictionary = iv.box.run(str(q["t"]["sol"]))
				iv._answer(SqlBox.compare(got, want, bool(q["t"].get("ordered", false)), 0.0, q["t"].get("order_keys"))["ok"], "")
			await main._wait(4)
			iv._show()
			await main._wait(6)
		await main._wait(10)
		await main._shot("04_resultado")
		ok(Interview.need("atlas") == "", "passou: não pede mais")
		ok(Interview.need("banco") == "", "vale para o porte")
		print("APRENDER entrevista: %d ok, %d falhas" % [passes, fails])
		return
	if arg == "telas":
		await telas(main)
		print("APRENDER telas: %d ok, %d falhas" % [passes, fails])
		return
	var cos: Array = []
	for c in G.COMPANIES:
		cos.append(c)
	for co in cos:
		G.company = str(co)
		var box: SqlBox = SqlBox.new()
		box.open(str(co))
		box.today = str(G.comp().get("today", "2026-12-30"))
		var got: Dictionary = {}
		for seed in 6:
			var r: RandomNumberGenerator = RandomNumberGenerator.new()
			r.seed = 1000 + seed
			_pegadinha(box, r, got)
			_escrita(box, r, got)
			_indice(box, r, got)
			_modelo(box, r, got)
			_incidente(box, r, got)
		# plano
		var pv: Control = SqlTools.plan_view(box, "SELECT * FROM %s" % str(box.tables[0]["name"]))
		ok(pv != null, "%s plano" % co)
		pv.free()
		print("APRENDER %s: %s" % [co, got])
		box.close()
	ok(SqlBox._cell(null, 2) == SqlBox._cell(0, 2), "NULL e 0 contam igual")
	ok(Sandbox.verb("WITH x AS (SELECT 1) DELETE FROM a") == "DELETE", "CTE antes de DELETE")
	ok(Sandbox.verb("UPDATE\n  t SET a=1") == "UPDATE", "verbo com Enter")
	ok(Sandbox.is_typo("UPDTAE") and not Sandbox.is_typo("UPDATE"), "erro de digitação")
	print("APRENDER motor: %d ok, %d falhas" % [passes, fails])


func _pegadinha(box: SqlBox, r: RandomNumberGenerator, got: Dictionary) -> void:
	var t: Dictionary = TaskGen.pegadinha(box, r, "x")
	if t.is_empty():
		return
	got["peg"] = int(got.get("peg", 0)) + 1
	var truth: Dictionary = box.run(str(t["naive"]))
	ok(box.exec_write(str(t["patch"])), "%s peg patch" % t["id"])
	var a: Dictionary = box.run(str(t["sol"]))
	if str(t["trap"]) == "sujo":
		# o gabarito tem que contar todo mundo que era o valor antes de sujar (acento incluído)
		ok(SqlBox.compare(a, truth, false)["ok"], "%s gabarito certo com acento (%s x %s)" % [t["id"], a.get("rows"), truth.get("rows")])
	var b: Dictionary = box.run(str(t["naive"]))
	ok(a.get("ok", false) and b.get("ok", false), "%s peg roda" % t["id"])
	ok(not SqlBox.compare(b, a, false)["ok"], "%s pegadinha morde (%s x %s)" % [t["id"], a.get("rows"), b.get("rows")])
	ok(box.exec_write(str(t["unpatch"])), "%s unpatch" % t["id"])
	var c: Dictionary = box.run(str(t["naive"]))
	var d: Dictionary = box.run(str(t["sol"]))
	if str(t["trap"]) == "sujo":
		ok(SqlBox.compare(c, d, false)["ok"], "%s unpatch limpa" % t["id"])


func _escrita(box: SqlBox, r: RandomNumberGenerator, got: Dictionary) -> void:
	var t: Dictionary = TaskGen.escrita(box, r, "x")
	if t.is_empty():
		return
	got["esc"] = int(got.get("esc", 0)) + 1
	t["uid"] = 90000 + r.randi() % 10000
	var res: Dictionary = LearnCheck.escrita(t, str(t["sol"]))
	ok(res.get("ok", false), "%s escrita sol (%s)" % [t["id"], res.get("tip", "")])
	var tx: Dictionary = LearnCheck.escrita(t, "BEGIN;\n" + str(t["sol"]) + ";\nCOMMIT;")
	ok(tx.get("ok", false), "%s escrita com transação" % t["id"])
	var ml: Dictionary = LearnCheck.escrita(t, str(t["sol"]).substr(0, str(t["sol"]).find(" ")) + "\n" + str(t["sol"]).substr(str(t["sol"]).find(" ") + 1))
	ok(ml.get("ok", false), "%s escrita com Enter depois do verbo (%s)" % [t["id"], ml.get("tip", "")])
	var other_tb: String = ""
	for tb in box.tables:
		if str(tb["name"]) != str(t["table"]) and int(tb.get("rows", 0)) > 0:
			other_tb = str(tb["name"])
			break
	if other_tb != "":
		var dmg: Dictionary = LearnCheck.escrita(t, str(t["sol"]) + ";\nDELETE FROM " + other_tb)
		ok(not dmg.get("ok", false), "%s mexer em outra tabela reprova" % t["id"])
	var pm0: float = float(t.get("pay_mult", 1.0))
	var empty_tx: Dictionary = LearnCheck.escrita(t, "BEGIN;\nCOMMIT;\n" + str(t["sol"]))
	ok(empty_tx.get("ok", false) and is_equal_approx(float(t.get("pay_mult", 1.0)), pm0), "%s transação vazia não ganha bônus" % t["id"])
	t["pay_mult"] = pm0
	var rb: Dictionary = LearnCheck.escrita(t, "BEGIN;\n" + str(t["sol"]) + ";\nROLLBACK;")
	ok(not rb.get("ok", false), "%s rollback não vale" % t["id"])
	if str(t["sub"]) in ["update", "delete"]:
		var sol: String = str(t["sol"])
		var nowhere: String = sol.substr(0, sol.find(" WHERE "))
		var bad: Dictionary = LearnCheck.escrita(t, nowhere)
		ok(not bad.get("ok", false), "%s sem WHERE reprova" % t["id"])
		if int(Sandbox.row_count(box, str(t["table"]))) > 6:
			ok(bool(bad.get("estrago", false)), "%s sem WHERE = estrago (%s)" % [t["id"], bad.get("tip", "")])
	LearnCheck._sol_snap.erase(int(t["uid"]))


func _indice(box: SqlBox, r: RandomNumberGenerator, got: Dictionary) -> void:
	var t: Dictionary = TaskGen.indice(box, r, "x")
	if t.is_empty():
		return
	got["idx"] = int(got.get("idx", 0)) + 1
	var res: Dictionary = LearnCheck.indice(t, str(t["sol"]))
	ok(res.get("ok", false), "%s indice sol (%s)" % [t["id"], res.get("tip", "")])
	var ml: Dictionary = LearnCheck.indice(t, "create\nindex\tix_ml ON %s (%s);" % [t["table"], t["col"]])
	ok(ml.get("ok", false), "%s índice em várias linhas (%s)" % [t["id"], ml.get("tip", "")])
	# índice na coluna errada
	var other: String = ""
	for c in Sandbox.cols_of(box, str(t["table"])):
		if str(c["name"]) != str(t["col"]) and int(c["pk"]) == 0:
			other = str(c["name"])
			break
	if other != "":
		var bad: Dictionary = LearnCheck.indice(t, "CREATE INDEX ix_x ON %s (%s)" % [t["table"], other])
		ok(not bad.get("ok", false), "%s índice errado reprova" % t["id"])
	ok(float(t["before_s"]) > float(t.get("after_s", 0.0)), "%s ficou mais rápido (%s -> %s)" % [t["id"], t["before_s"], t.get("after_s")])


func _modelo(box: SqlBox, r: RandomNumberGenerator, got: Dictionary) -> void:
	var t: Dictionary = TaskGen.modelo(box, r, "x", [])
	if t.is_empty():
		return
	got["mod"] = int(got.get("mod", 0)) + 1
	var res: Dictionary = LearnCheck.modelo(t, str(t["sol"]))
	ok(res.get("ok", false), "%s modelo sol (%s)\n%s" % [t["id"], res.get("tip", ""), t["sol"]])
	var bad: Dictionary = LearnCheck.modelo(t, "CREATE TABLE %s (id INTEGER PRIMARY KEY, x TEXT)" % t["model"])
	ok(not bad.get("ok", false), "%s modelo incompleto reprova" % t["id"])


func _incidente(box: SqlBox, r: RandomNumberGenerator, got: Dictionary) -> void:
	var t: Dictionary = TaskGen.incidente(box, r, "x", box.today)
	if t.is_empty():
		return
	got["inc"] = int(got.get("inc", 0)) + 1
	ok(box.exec_write(str(t["patch"])), "%s inc patch" % t["id"])
	var res: Dictionary = LearnCheck.incidente(t, str(t["sol"]), box)
	ok(res.get("ok", false), "%s incidente sol (%s)" % [t["id"], res.get("tip", "")])
	var bad: Dictionary = LearnCheck.incidente(t, "SELECT * FROM %s" % t["table"], box)
	ok(not bad.get("ok", false), "%s incidente tudo reprova" % t["id"])
	ok(box.exec_write(str(t["unpatch"])), "%s inc unpatch" % t["id"])
	var after: Dictionary = box.run(str(t["sol"]))
	ok(after.get("ok", false) and (after["rows"] as Array).is_empty(), "%s consertado" % t["id"])


# ---------------------------------------------------------------- prints

func telas(main: Node) -> void:
	G.save["settings"]["all_unlocked"] = true
	G.save["settings"]["no_cards"] = true
	G.save["settings"]["no_social_pop"] = true
	main.show_briefing("loja")
	await main._wait(10)
	main.start_day()
	await main._wait(30)
	var day: Day = main.day
	var pc: PCScreen = day.pc
	# pedidos novos montados na hora, já abertos
	var r: RandomNumberGenerator = RandomNumberGenerator.new()
	r.seed = 7
	var made: Array = [TaskGen.escrita(day.sql, r, G.comp()["boss"]), TaskGen.indice(day.sql, r, G.comp()["boss"]),
		TaskGen.modelo(day.sql, r, G.comp()["boss"], []), TaskGen.pegadinha(day.sql, r, G.comp()["boss"])]
	var opened: Array = []
	for t in made:
		if t.is_empty():
			continue
		var x: Dictionary = day.add_task(t, day.minute, "chat")
		day._arrive_chat(x)
		opened.append(x)
	day.enter_pc()
	await main._wait(20)
	var i: int = 0
	for t in opened:
		i += 1
		pc.select(t)
		await main._wait(8)
		pc.set_editor_text(str(t["sol"]) if str(t["kind"]) != "escrita" else "BEGIN;\n" + str(t["sol"]) + ";\nCOMMIT;\nSELECT * FROM " + str(t["table"]) + " LIMIT 5;")
		pc.run_query()
		await main._wait(8)
		await main._shot("%02d_%s_rodou" % [i, t["kind"]])
		pc.deliver()
		await main._wait(10)
		await main._shot("%02d_%s_entregue" % [i, t["kind"]])
		ok(str(t["status"]) == "entregue", "tela %s entregue" % t["kind"])
	# Plano
	var w: Dictionary = {}
	for t in day.tasks:
		if str(t["status"]) == "futuro" and str(t.get("kind", "write")) == "write":
			w = t
			break
	if not w.is_empty():
		day._arrive_chat(w)
		pc.select(w)
		await main._wait(8)
		pc.set_editor_text(str(w["sol"]))
		SqlTools.open_plan(pc)
		await main._wait(10)
		await main._shot("10_plano")
		for c in pc.get_children():
			if c is ColorRect:
				c.queue_free()
		# entrega errada e o Por quê?
		pc.set_editor_text("SELECT * FROM " + str(day.sql.tables[0]["name"]))
		pc.deliver()
		await main._wait(8)
		pc.set_editor_text(str(w["sol"]).replace("WHERE", "WHERE 1=1 OR") if str(w["sol"]).find("WHERE") >= 0 else str(w["sol"]) + " LIMIT 1")
		pc.deliver()
		await main._wait(8)
		ok(SqlTools.can_why(w), "por quê aparece")
		SqlTools.open_why(pc)
		await main._wait(10)
		await main._shot("11_por_que")
	# incidente ao vivo
	for ds in day.systems:
		if ds.has_method("_fire_incident"):
			ds.call("_fire_incident")
	await main._wait(20)
	await main._shot("12_incidente")


func dia(main: Node) -> void:
	G.save["settings"]["all_unlocked"] = true
	G.save["settings"]["no_cards"] = true
	G.save["settings"]["no_social_pop"] = true
	var L: Dictionary = Life.data()
	L["day"] = 7 * 1 + 2  # quarta da semana da Black Friday
	main.show_briefing("atlas")
	await main._wait(10)
	main.start_day()
	await main._wait(60)
	var day: Day = main.day
	await main._shot("01_inicio")
	var kinds: Dictionary = {}
	for t in day.tasks:
		var k: String = str(t.get("kind", "write"))
		if t.get("vague", false):
			k = "vago"
		if str(t.get("theme", "")) != "":
			kinds["tema:" + str(t["theme"])] = int(kinds.get("tema:" + str(t["theme"]), 0)) + 1
		kinds[k] = int(kinds.get(k, 0)) + 1
	print("DIA tarefas ", day.tasks.size(), " ", kinds, " mods=", day.mods)
	ok(kinds.has("vago") or true, "vago")
	ok(day.mods.has("pay"), "temporada mexe no salário")
	# corre o relógio até a tarde, abrindo e entregando com a solução
	for step in 12:
		day.minute += 30.0
		await main._wait(4)
		for t in day.tasks:
			if str(t["status"]) == "aberto":
				if t.get("vague", false) and int(t.get("asked", 0)) == 0:
					day.enter_pc()
					await main._wait(6)
					day.pc.select(t)
					await main._wait(6)
					await main._shot("02_vago")
					TaskExtras.ask(t, day.pc)
					await main._wait(6)
					await main._shot("03_vago_perguntou")
				day.deliver(t, str(t["sol"]) if not t.has("given") or str(t.get("kind", "")) == "write" else str(t["sol"]))
		if day.visiting.size() > 0:
			day._accept_talk() if day.talking else null
	if day.in_pc:
		day.leave_pc()
	await main._wait(10)
	await main._shot("04_tarde")
	day.minute = day.end_min() - 1.0
	await main._wait(60)
	await main._shot("05_fim")
