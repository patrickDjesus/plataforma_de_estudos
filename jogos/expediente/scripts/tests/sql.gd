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
	engine()
	print("SQLTEST motor: %d ok, %d falhas" % [passes, fails])
	Mutate.clear_cache()
	Concepts._re_cache.clear()


func engine() -> void:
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
