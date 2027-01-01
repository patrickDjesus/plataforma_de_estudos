extends RefCounted
## [v196] --test=gerados: todo pedido gerado (data/gerados/*.json) roda no SqlBox, a própria solução passa
## na conferência, há erro comum (mutante) na maioria e 10 expedientes seguidos não repetem pedido.

var fails: int = 0
var passes: int = 0


func ok(cond: bool, label: String) -> void:
	if cond:
		passes += 1
	else:
		fails += 1
		print("FAIL ", label)


func run(main: Node, _arg: String) -> void:
	await main._wait(5)
	var total: int = 0
	var muts: int = 0
	var fmts: int = 0
	for c in G.COMPANIES:
		var b: SqlBox = SqlBox.new()
		b.open(c)
		b.today = str(G.COMPANIES[c].get("today", "2026-12-30"))
		var n_c: int = 0
		for t0 in G.load_tasks(c):
			if not bool(t0.get("gen", false)):
				continue
			var t: Dictionary = G.instantiate_task(t0)
			total += 1
			n_c += 1
			var want: Dictionary = b.run(str(t["sol"]))
			ok(want.get("ok", false) and (want.get("rows", []) as Array).size() > 0, "%s %s roda e traz linhas" % [c, t["id"]])
			var res: Dictionary = Check.run(t, str(t["sol"]), b)
			ok(res.get("ok", false), "%s %s a solução passa (%s)" % [c, t["id"], res.get("tip", "")])
			ok(str(G.person(str(t["from"])).get("name", "")) != "", "%s %s tem quem pede (%s)" % [c, t["id"], t["from"]])
			if total % 7 == 0:
				if Mutate.valid(b, t["sol"], bool(t.get("ordered", false))).size() > 0:
					muts += 1
				for k in Formats.KINDS:
					var x: Dictionary = Formats.derive(t.duplicate(true), k, b)
					if x.is_empty():
						continue
					fmts += 1
					var r2: Dictionary = Check.run(x, Formats.right_answer(x), b)
					ok(r2.get("ok", false), "formato %s %s certo" % [k, t["id"]])
		ok(n_c >= 60, "%s tem %d pedidos gerados" % [c, n_c])
		print("GERADOS %s: %d" % [c, n_c])
		b.close()
	print("gerados: %d, mutantes na amostra: %d, formatos: %d" % [total, muts, fmts])
	ok(muts > (total / 7) * 0.6, "mutantes na maioria da amostra")
	# 10 expedientes seguidos sem repetir pedido
	for c in ["padaria", "oficina", "atlas"]:
		var car: Dictionary = G.career(c)
		car["last"] = {}
		var used: Dictionary = {}
		var rep: int = 0
		for d in 10:
			for t in G.pick_day_tasks(c):
				if used.has(t["id"]):
					rep += 1
				used[t["id"]] = true
			car["days"] = int(car.get("days", 0)) + 1
		ok(rep == 0, "%s: 10 dias sem repetir (%d repetidos)" % [c, rep])
		print("SEM REPETIR %s: %d pedidos diferentes em 10 dias, %d repetidos" % [c, used.size(), rep])
	print("GERADOS: %d ok, %d falhas" % [passes, fails])
