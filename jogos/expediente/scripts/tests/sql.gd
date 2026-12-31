extends RefCounted
## Teste da leva A: --test=sql (motor) e --test=sql_telas (prints das telas novas).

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
	if arg == "noop":
		return
	if arg == "telas":
		await telas(main)
		print("SQLTEST telas: %d ok, %d falhas" % [passes, fails])
		return
	engine()
	print("SQLTEST motor: %d ok, %d falhas" % [passes, fails])
	Mutate.clear_cache()
	Concepts._re_cache.clear()


func engine() -> void:
	memory()
	# detector
	ok(Concepts.detect("SELECT c.nome FROM clientes c LEFT JOIN pedidos p ON p.cliente_id = c.id WHERE p.id IS NULL").has("anti_join"), "detect anti_join")
	ok(Concepts.detect("SELECT nome FROM produtos WHERE nome = 'GROUP BY'").has("group_by") == false, "detect ignora texto")
	ok(Concepts.detect("SELECT COUNT(DISTINCT x) FROM t").has("count_distinct"), "detect count distinct")
	ok(Concepts.canon("CTE recursiva") == "recursiva", "canon recursiva")
	ok(Concepts.TRACK.size() == 36, "36 conceitos (%d)" % Concepts.TRACK.size())
	for id in Concepts.TRACK:
		for p in Concepts.prereqs(id):
			ok(Concepts.TRACK.has(p) and Concepts.step_of(p) <= Concepts.step_of(id), "prereq %s -> %s" % [id, p])
	# erros traduzidos
	var box: SqlBox = SqlBox.new()
	box.open("padaria")
	var e1: Dictionary = box.run("SELECT nome FORM produtos")
	print("erro FORM: ", e1["err"])
	ok(str(e1["err"]).find("FROM") >= 0, "FORM -> FROM")
	var e2: Dictionary = box.run("SELECT nome, preço FROM produtos")
	print("erro preço: ", e2["err"])
	ok(str(e2["err"]).find("preco") >= 0, "preço -> preco")
	var e3: Dictionary = box.run("SELECT nome FROM produto")
	ok(str(e3["err"]).find("produtos") >= 0, "produto -> produtos")
	var e4: Dictionary = box.run("SELECT nome, FROM produtos")
	print("erro vírgula: ", e4["err"])
	# lint
	var want: Dictionary = box.run("SELECT nome, preco FROM produtos WHERE categoria = 'Doces'")
	var got: Dictionary = box.run("SELECT nome, preco FROM produtos WHERE categoria = 'doces'")
	var l1: Array = SqlLint.check("SELECT nome, preco FROM produtos WHERE categoria = 'doces'", got, want, box)
	print("lint doces: ", l1)
	ok(l1.size() > 0 and str(l1[0]["msg"]).find("'Doces'") >= 0, "lint doces")
	var l2: Array = SqlLint.check("SELECT id FROM encomendas WHERE telefone = NULL", box.run("SELECT id FROM encomendas WHERE telefone = NULL"), {}, box)
	ok(l2.size() > 0 and l2[0]["id"] == "eq_null", "lint = NULL")
	var l3: Array = SqlLint.check("SELECT v.id, p.nome FROM vendas v JOIN produtos p", {}, {}, box)
	print("lint join: ", l3)
	ok(l3.size() > 0 and l3[0]["id"] == "join_no_on", "lint join sem on")
	var l4: Array = SqlLint.check("SELECT nome FROM produtos LIMIT 3", {}, {}, box)
	ok(l4.size() > 0 and l4[0]["id"] == "limit_no_order", "lint limit")
	var l5: Array = SqlLint.check("SELECT categoria, nome, COUNT(*) FROM produtos GROUP BY categoria", {}, {}, box)
	ok(l5.size() > 0 and l5[0]["id"] == "group_col", "lint group col")
	var l6: Array = SqlLint.check("SELECT p.nome, p.preco FROM produtos p GROUP BY p.id", {}, {}, box)
	ok(l6.is_empty(), "lint group by id ok")
	var l7: Array = SqlLint.check("SELECT nome FROM produtos WHERE nome LIKE '%pao%'", box.run("SELECT nome FROM produtos WHERE nome LIKE '%pao%'"), {}, box)
	print("lint like: ", l7)
	box.close()
	var lb: SqlBox = SqlBox.new()
	lb.open("loja")
	var lsql: String = "SELECT c.nome, COUNT(ch.id) FROM clientes c LEFT JOIN chamados ch ON ch.cliente_id = c.id WHERE ch.resolvido = 0 GROUP BY c.id, c.nome"
	var l8: Array = SqlLint.check(lsql, lb.run(lsql), {}, lb)
	ok(l8.size() > 0 and l8[0]["id"] == "left_undone", "lint left desfeito")
	# mutantes: diagnóstico LEFT -> JOIN
	var sol: String = "SELECT c.nome, COUNT(ch.id) FROM clientes c LEFT JOIN chamados ch ON ch.cliente_id = c.id GROUP BY c.id, c.nome"
	var g2: Dictionary = lb.run("SELECT c.nome, COUNT(ch.id) FROM clientes c JOIN chamados ch ON ch.cliente_id = c.id GROUP BY c.id, c.nome")
	var dg: Dictionary = Mutate.diagnose(lb, sol, false, g2)
	print("diagnóstico: ", dg.get("why", "(nada)"))
	ok(str(dg.get("id", "")) == "left_inner", "diagnóstico left_inner")
	lb.close()
	# todos os pedidos write das empresas: mutantes válidos e formatos
	var total: int = 0
	var with_mut: int = 0
	var fmt_ok: Dictionary = {}
	for c in ["padaria", "loja", "atlas", "banco", "hotel", "stream"]:
		var b: SqlBox = SqlBox.new()
		b.open(c)
		b.today = str(G.COMPANIES[c].get("today", "2026-12-30"))
		for t0 in G.load_tasks(c):
			if str(t0.get("kind", "write")) != "write":
				continue
			var t: Dictionary = G.instantiate_task(t0)
			total += 1
			var ms: Array = Mutate.valid(b, t["sol"], bool(t.get("ordered", false)))
			if ms.size() > 0:
				with_mut += 1
			for k in Formats.KINDS:
				var x: Dictionary = Formats.derive(t.duplicate(true), k, b)
				if x.is_empty():
					continue
				fmt_ok[k] = int(fmt_ok.get(k, 0)) + 1
				var right: String = Formats.right_answer(x)
				var res: Dictionary = Check.run(x, right, b)
				ok(res.get("ok", false), "formato %s %s certo (%s)" % [k, t["id"], res.get("tip", "")])
				if fmt_ok[k] <= 1:
					print("FORMATO ", k, " ", t["id"], " ok=", res.get("ok"), " score=", res.get("score"))
		b.close()
	print("pedidos write: %d, com mutante: %d, formatos: %s" % [total, with_mut, fmt_ok])
	ok(with_mut > total * 0.8, "mutantes na maioria")


func _find_task(day: Day, pred: Callable) -> Dictionary:
	for t in day.tasks:
		if pred.call(t):
			return t
	return {}


func _open(main: Node, day: Day, t: Dictionary, shot: String) -> void:
	day.pc.select(t)
	await main._wait(25)
	await main._shot(shot)


func telas(main: Node) -> void:
	G.company = "padaria"
	G.save["settings"]["all_unlocked"] = true
	G.save["settings"]["no_cards"] = true  # [integração] carta do dia e chamados pausam o dia
	G.save["settings"]["no_social_pop"] = true  # [integração] carta do dia e chamados pausam o dia
	G.save["days"] = 4
	G.save.erase("mastery")
	for id in ["select", "where", "order_by", "agg", "limit", "group_by", "like"]:
		Mastery.record(id, "forte")
	Mastery.record("distinct", "erro")
	# escolha do dia pela memória
	var picked: Array = G.pick_day_tasks("padaria")
	var news: Dictionary = {}
	for t in picked:
		for tag in Concepts.tags_of(t):
			if not Mastery.seen(tag):
				news[tag] = true
		print("DIA ", t["id"], " ", t.get("main", ""), " fmt=", t.get("want_fmt", "-"), " rev=", t.get("review", false))
	ok(news.size() <= 2, "no máximo 1-2 conceitos novos (%s)" % str(news.keys()))
	for i in range(1, picked.size()):
		ok(picked[i]["main"] != picked[i - 1]["main"] or picked.size() < 3, "sem conceito repetido seguido")
	main.start_day()
	await main._wait(40)
	var day: Day = main.day
	day.paused = false
	# um pedido de cada formato, mais o 1º JOIN e um bug do colega
	var base: Dictionary = {}
	for t0 in G.load_tasks("padaria"):
		base[t0["id"]] = t0
	var made: Dictionary = {}
	for pair in [["prever", "pd03"], ["revisar", "pd06"], ["montar", "pd18"], ["lacunas", "pd33"], ["colega", "pd12"]]:
		var x: Dictionary = Formats.derive(G.instantiate_task(base[pair[1]]), pair[0], day.sql)
		ok(not x.is_empty(), "derive " + pair[0])
		if x.is_empty():
			continue
		x["main"] = Concepts.canon(str(x["concept"]), str(x["sol"]))
		var tt: Dictionary = day.add_task(x, day.minute, "chat")
		tt["sql"] = str(x.get("given", ""))
		made[pair[0]] = tt
	var jt: Dictionary = G.instantiate_task(base["pd17"])
	jt["kind"] = "finish"
	jt["main"] = "join"
	jt["given"] = Formats.pretty(Concepts.skeleton_focus(str(jt["sol"]), "join"))
	jt["scaffold"] = 1
	jt["join_scene"] = true
	jt = day.add_task(jt, day.minute, "chat")
	jt["sql"] = jt["given"]
	var wt: Dictionary = day.add_task(G.instantiate_task(base["pd02"]), day.minute, "chat")
	wt["main"] = "where"
	for t in day.tasks:
		if t["status"] == "futuro" and float(t["arrive_at"]) <= day.minute + 1.0:
			day._arrive_chat(t)
	day.enter_pc()
	await main._wait(60)
	var pc: PCScreen = day.pc
	# prever: erra, depois acerta
	var pv: Dictionary = made.get("prever", {})
	if not pv.is_empty():
		await _open(main, day, pv, "A01_prever")
		var fv: FormatView = pc.work_view.get_node("FormatView")
		var wrong: int = (int(pv["answer"]) + 1) % (pv["choices"] as Array).size()
		fv._choose(wrong)
		await main._wait(20)
		await main._shot("A02_prever_errou")
		fv._choose(int(pv["answer"]))
		await main._wait(20)
		ok(pv["status"] == "entregue", "prever entregue")
		await main._shot("A03_prever_certo")
	# revisar
	var rv: Dictionary = made.get("revisar", {})
	if not rv.is_empty():
		await _open(main, day, rv, "A04_revisar")
		var fv2: FormatView = pc.work_view.get_node("FormatView")
		fv2._pick_line(int(rv["bug_line"]))
		fv2._editor.text = str(rv["sol"])
		fv2._run_text(fv2._editor.text)
		await main._wait(20)
		await main._shot("A05_revisar_linha")
		fv2._deliver("L:%d\n%s" % [int(rv["bug_line"]), fv2._editor.text])
		ok(rv["status"] == "entregue", "revisar entregue")
	# montar
	var mt: Dictionary = made.get("montar", {})
	if not mt.is_empty():
		await _open(main, day, mt, "A06_montar")
		var fv3: FormatView = pc.work_view.get_node("FormatView")
		fv3._placed.clear()
		for ln in mt["right_pieces"]:
			fv3._placed.append((mt["pieces"] as Array).find(ln))
		fv3._refresh_montar()
		fv3._run_text(fv3._assembled())
		await main._wait(20)
		await main._shot("A07_montar_pronto")
		fv3._deliver(fv3._assembled())
		ok(mt["status"] == "entregue", "montar entregue")
	# lacunas
	var lc: Dictionary = made.get("lacunas", {})
	if not lc.is_empty():
		await _open(main, day, lc, "A08_lacunas")
		var fv4: FormatView = pc.work_view.get_node("FormatView")
		for i in (lc["fill"]["blanks"] as Array).size():
			fv4._picks[i] = int(lc["fill"]["blanks"][i]["ok"])
		fv4._refresh_lacunas()
		await main._wait(10)
		await main._shot("A09_lacunas_escolhidas")
		fv4._deliver(Formats.fill_text(lc["fill"], fv4._picks))
		ok(lc["status"] == "entregue", "lacunas entregue")
	# bug do colega: entrega o SQL dele como está = devolução que ensina
	var cg: Dictionary = made.get("colega", {})
	if not cg.is_empty():
		await _open(main, day, cg, "A10_colega")
		pc.editor.text = str(cg["given"])
		pc.deliver()
		await main._wait(25)
		print("DEVOLUÇÃO: ", _last_say(pc))
		ok(_last_say(pc).find("quem") >= 0, "devolução nomeia o erro")
		await main._shot("A11_colega_devolvido")
	# 1º JOIN
	await _open(main, day, jt, "A12_join_fichas")
	var js: JoinScene = pc.work_view.get_node_or_null("JoinScene")
	ok(js != null, "cena do 1º JOIN")
	if js != null:
		js.solve()
		await main._wait(30)
		await main._shot("A13_join_ligado")
		js.finish()
		await main._wait(25)
		ok(pc.editor.text.find("ON p.id = v.produto_id") >= 0 or pc.editor.text.find("ON v.produto_id") >= 0, "JOIN escrito no editor")
		await main._shot("A14_join_editor")
	# Travei + erro traduzido + lint ao rodar
	await _open(main, day, wt, "A15_pedido_esperado")
	pc.editor.text = "SELECT nome, preco"
	FormatView._travei(pc)
	await main._wait(10)
	await main._shot("A16_travei")
	pc.editor.text = "SELECT nome FORM produtos"
	pc.run_query()
	await main._wait(10)
	await main._shot("A17_erro_traduzido")
	pc.editor.text = "SELECT nome, preco FROM produtos WHERE categoria = 'doces'"
	pc.run_query()
	pc.deliver()
	await main._wait(20)
	print("DEVOLUÇÃO doces: ", _last_say(pc))
	ok(_last_say(pc).find("'Doces'") >= 0, "devolução com os dados")
	await main._shot("A18_devolucao_dados")
	# apps
	pc.open_app("manual")
	var man: ManualApp = null
	for aid in pc.apps:
		var c: Variant = pc.apps[aid].get("control")
		if c is ManualApp:
			man = c
	ok(man != null, "app Manual")
	if man != null:
		man.show_page("group_by")
		await main._wait(15)
		await main._shot("A19_manual")
		var big: ManualApp = ManualApp.make(day)
		ManualApp.popup(day, "Manual de SQL", big)
		big.show_page("where")
		await main._wait(20)
		await main._shot("A20_manual_grande")
		big.get_parent().get_parent().get_parent().queue_free()
	ManualApp.popup(day, "Mapa dos conceitos", ConceptMap.make(day, true))
	await main._wait(25)
	await main._shot("A21_mapa")
	pc.get_child(pc.get_child_count() - 1).queue_free()
	pc.open_app("laboratorio")
	var lab: LabApp = LabApp.make(day)
	ManualApp.popup(day, "Laboratório", lab)
	lab.ed_a.text = "INSERT INTO clientes VALUES (6, 'Fábio', 'BH', NULL)"
	lab.run_a()
	lab.ed_a.text = "SELECT c.nome, p.valor FROM clientes c LEFT JOIN pedidos p ON p.cliente_id = c.id"
	lab.run_a()
	lab.cmp_box.visible = true
	var cmp_txt: String = lab.compare()
	print("LAB: ", cmp_txt)
	ok(cmp_txt.find("Diferentes") >= 0, "lab compara")
	await main._wait(20)
	await main._shot("A22_laboratorio")
	pc.get_child(pc.get_child_count() - 1).queue_free()
	var xr: XRayApp = XRayApp.make(day, true)
	ManualApp.popup(day, "Raio-X da consulta", xr)
	xr.start("SELECT categoria, COUNT(*) FROM produtos WHERE preco > 5 GROUP BY categoria")
	await main._wait(40)
	await main._shot("A23_raiox_from")
	xr.next_step()
	await main._wait(40)
	await main._shot("A24_raiox_where")
	xr.next_step()
	await main._wait(60)
	await main._shot("A25_raiox_group")
	xr.next_step()
	await main._wait(40)
	await main._shot("A26_raiox_final")
	pc.get_child(pc.get_child_count() - 1).queue_free()
	# prova de promoção
	var car: Dictionary = G.career("padaria")
	car["cargo"] = 1
	car["rep"] = 400
	car["days"] = 10
	ok(G.update_cargo("padaria") == false and car.get("exam_ready", false), "Júnior não sobe sem prova")
	var teacher: DaySystem = null
	for ds in day.systems:
		if ds.has_method("_maybe_exam"):
			teacher = ds
	teacher.call("_maybe_exam")
	var exams: Array = day.tasks.filter(func(x: Dictionary) -> bool: return x.get("exam", false))
	ok(exams.size() == 3, "prova com 3 pedidos")
	for e in exams:
		day._arrive_chat(e)
	day.pc.select(exams[0])
	await main._wait(20)
	await main._shot("A27_prova")
	for e in exams:
		var rr: Dictionary = day.deliver(e, str(e["sol"]))
		ok(rr.get("ok", false), "prova " + str(e["title"]))
	ok(car.get("exam_pass", false), "aprovado na prova")
	# fim do dia: relatório com conceitos e "m" no código
	day.leave_pc()
	await main._wait(30)
	day.end_day()
	await main._wait(90)
	ok(G.cargo_index("padaria") == 2, "subiu para Pleno")
	var code: String = str(G.last_day.get("code", ""))
	var b64: String = code.get_slice("-", 1).replace("-", "+").replace("_", "/")
	while b64.length() % 4 != 0:
		b64 += "="
	var js2: Variant = JSON.parse_string(Marshalls.base64_to_utf8(b64))
	ok(js2 is Dictionary and (js2 as Dictionary).has("m"), "código do site com m")
	var extra_ok: bool = false
	for sec in G.last_day.get("extra", []):
		if str(sec.get("title", "")) == "Conceitos":
			extra_ok = true
			print("RELATÓRIO: ", sec["lines"])
	ok(extra_ok, "relatório com conceitos")
	await main._shot("A28_relatorio")


## Memória: estados, sem castigo, revisão escolhida no dia.
func memory() -> void:
	var keep: Variant = G.save.get("mastery", {}).duplicate(true)
	G.save["mastery"] = {}
	Mastery.today_override = "2026-12-01"
	for id in ["select", "where", "order_by", "agg"]:
		Mastery.record(id, "forte")
	ok(Mastery.state("where") == Mastery.COMECANDO, "1 acerto = Começando")
	Mastery.today_override = "2026-12-03"
	Mastery.record("where", "forte")
	Mastery.today_override = "2026-12-08"
	Mastery.record("where", "forte")
	ok(Mastery.state("where") in [Mastery.FIXANDO, Mastery.FIRME], "voltar em dias diferentes fixa (%s)" % Mastery.state("where"))
	Mastery.today_override = "2027-02-20"
	ok(Mastery.state("where") == Mastery.REVISAR, "esquecido vira Bom para revisar (%s)" % Mastery.state("where"))
	ok(Mastery.COLORS[Mastery.REVISAR] != Color("ef4444"), "revisar não é vermelho")
	Mastery.record("agg", "erro")
	ok(Mastery.seen("agg") and Mastery.state("agg") != Mastery.NOVO, "erro não apaga o conceito")
	var picked: Array = G.pick_day_tasks("padaria")
	var revs: Array = picked.filter(func(x: Dictionary) -> bool: return x.get("review", false))
	ok(revs.size() == 1, "1 revisão no dia (%d)" % revs.size())
	if revs.size() == 1:
		ok(float(revs[0].get("pay_mult", 1.0)) >= 1.15, "revisão paga +15%")
	var news: Dictionary = {}
	for t in picked:
		if not Mastery.seen(str(t["main"])):
			news[t["main"]] = true
	ok(news.size() <= 1, "no máximo 1 conceito novo (%s)" % str(news.keys()))
	for i in range(1, picked.size()):
		ok(picked[i]["main"] != picked[i - 1]["main"], "sem o mesmo conceito seguido")
	ok(Mastery.site_map().has("where"), "mapa do site")
	Mastery.today_override = ""
	G.save["mastery"] = keep


## [integração] No PC novo a devolução vai para o fio do pedido.
func _last_say(pc: PCScreen) -> String:
	var th: Array = pc.cur.get("thread", []) if not pc.cur.is_empty() else []
	return str((th.back() as Dictionary).get("say", "")) if not th.is_empty() else ""

