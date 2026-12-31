class_name RuaPlaces
extends RefCounted
## Lugares da rua do bairro: Café, Biblioteca, Bar e Banca. Cada função devolve a janela pronta
## (PlaceWindow) para o main pôr na tela. Os bancos vêm de res://data/cidade/*.sql.

const CAFE_PRICE: float = 8.0


static func _json(path: String) -> Variant:
	var f: FileAccess = FileAccess.open(path, FileAccess.READ)
	return JSON.parse_string(f.get_as_text()) if f else null


static func _grow(c: Control) -> Control:
	c.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	return c


static func closed(id: String, name: String) -> PlaceWindow:
	var o: Dictionary = {"cafe": "06:00 às 22:00", "banca": "06:00 às 20:30", "biblioteca": "08:00 às 21:30", "loja": "09:00 às 22:00", "bar": "17:00 à meia-noite"}
	var pw: PlaceWindow = PlaceWindow.make(name, "Fechado agora", Color("64748b"), 620)
	pw.body.add_child(UI.wrap_label("Abre das %s." % str(o.get(id, "")), 20, Color.WHITE))
	return pw


# ---------------------------------------------------------------- café

## Consulta do dia: a atendente pede uma consulta no banco do café. Acertou = café de graça e humor
## melhor amanhã. Também dá para só comprar o café.
static func cafe() -> PlaceWindow:
	var d: Dictionary = Life.data()
	var cf: Dictionary = d["cafe"]
	var night: int = Life.night_index()
	var pw: PlaceWindow = PlaceWindow.make("Café Grão Fino", "Consulta do dia  ·  sequência %d" % int(cf.get("streak", 0)), Color("b45309"), 1080)
	var qs: Array = _json("res://data/cidade/cafe.json")
	var lvl: int = G.best_cargo() + 2
	var pool: Array = qs.filter(func(q: Dictionary) -> bool: return int(q["lvl"]) <= lvl)
	if pool.is_empty():
		pool = qs
	var q: Dictionary = pool[(night * 7 + 3) % pool.size()]
	if int(cf.get("last", -1)) == night:
		pw.body.add_child(UI.wrap_label("Já passou aqui hoje. O café de amanhã está garantido: o chefe começa de bom humor.", 20, Color.WHITE))
		return pw
	var head: HBoxContainer = UI.hbox(12)
	head.add_child(UI.avatar("cliente_cafe_atendente", 52))
	head.add_child(_grow(UI.wrap_label("Bia, do balcão: \"Ajuda rapidinho? Acerta a consulta e o café é por minha conta.\"", 18, Color("fde68a"))))
	pw.body.add_child(head)
	var box: SqlBox = SqlPanel.open_file("res://data/cidade/cafe.sql")
	var sp: SqlPanel = SqlPanel.make(box, str(q["msg"]), str(q["sol"]), bool(q.get("ordered", false)))
	pw.body.add_child(sp)
	var buy: Button = UI.ghost("Só o café (%s)" % G.money_str(CAFE_PRICE), Callable(), 15)
	pw.body.add_child(buy)
	var finish: Callable = func(ok: bool) -> void:
		cf["last"] = night
		Life.add_buff("cafe")
		if ok:
			cf["done"] = int(cf.get("done", 0)) + 1
			cf["streak"] = int(cf.get("streak", 0)) + 1 if int(cf.get("lastok", -9)) == night - 1 else 1
			cf["lastok"] = night
		G.write_save()
		buy.disabled = true
	sp.solved.connect(func(_i: Dictionary) -> void:
		finish.call(true)
		pw.body.add_child(UI.wrap_label("Café por conta da casa. Amanhã o chefe começa de bom humor.", 18, Color("86efac"))))
	buy.pressed.connect(func() -> void:
		if Life.spend(CAFE_PRICE, "cafe", "Café do bairro"):
			finish.call(false)
			Sfx.play("cash")
			pw.body.add_child(UI.wrap_label("Café pago. Amanhã o chefe começa de bom humor.", 18, Color("86efac")))
		else:
			pw.body.add_child(UI.wrap_label("Sem dinheiro para o café.", 18, Color("fca5a5"))))
	return pw


# ---------------------------------------------------------------- biblioteca

## Livros = trilhas de 3 exercícios de um conceito. Ler (resolver 1) dá 1 dica grátis amanhã.
static func biblioteca() -> PlaceWindow:
	var pw: PlaceWindow = PlaceWindow.make("Biblioteca do Bairro", "Cada livro: 1 ideia, 3 exercícios", Color("7c3aed"), 1120)
	_library_list(pw)
	return pw


static func _library_list(pw: PlaceWindow) -> void:
	pw.clear()
	var books: Array = _json("res://data/cidade/livros.json")
	var done: Dictionary = Life.data()["books"]
	if int(Life.data().get("read_day", -1)) == Life.night_index():
		pw.body.add_child(UI.wrap_label("Você já leu hoje: amanhã tem 1 dica grátis.", 17, Color("86efac")))
	var grid: GridContainer = GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 12)
	grid.add_theme_constant_override("v_separation", 12)
	pw.body.add_child(grid)
	for b in books:
		var n: int = int(done.get(str(b["id"]), 0))
		var cv: Array = PlaceWindow.card(Color(Color(str(b["color"])), 0.16))
		(cv[0] as Control).size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var v: VBoxContainer = cv[1]
		v.add_child(UI.label(str(b["title"]), 20, Color.WHITE, G.font_bold))
		v.add_child(UI.label("%s  ·  %d/3" % [b["concept"], n], 14, Color(str(b["color"])).lightened(0.4), G.font_bold))
		v.add_child(UI.bar(n / 3.0, Color(str(b["color"]))))
		var bk: Dictionary = b
		v.add_child(UI.action("Reler" if n >= 3 else ("Continuar" if n > 0 else "Ler"), Color(str(b["color"])).darkened(0.2), func() -> void: _book(pw, bk), false, 15))
		grid.add_child(cv[0])


static func _book(pw: PlaceWindow, b: Dictionary) -> void:
	pw.clear()
	Sfx.play("paper")
	var done: Dictionary = Life.data()["books"]
	var n: int = int(done.get(str(b["id"]), 0))
	var i: int = n % 3
	pw.body.add_child(UI.ghost("Voltar às estantes", func() -> void: _library_list(pw), 14))
	pw.body.add_child(UI.label(str(b["title"]), 28, Color.WHITE, G.font_title))
	pw.body.add_child(UI.wrap_label(str(b["card"]), 19, Color("e2e8f0")))
	var ex: Label = UI.wrap_label(str(b["example"]), 17, Color("a7f3d0"), G.font_mono)
	pw.body.add_child(ex)
	pw.body.add_child(UI.label("Exercício %d de 3" % (i + 1), 15, UI.MUTED, G.font_bold))
	var e: Dictionary = b["ex"][i]
	var box: SqlBox = SqlPanel.open_file("res://data/cidade/biblioteca.sql")
	var sp: SqlPanel = SqlPanel.make(box, str(e["msg"]), str(e["sol"]), bool(e.get("ordered", false)))
	pw.body.add_child(sp)
	sp.solved.connect(func(_inf: Dictionary) -> void:
		var d: Dictionary = Life.data()
		d["books"][str(b["id"])] = n + 1
		var first_today: bool = int(d.get("read_day", -1)) != Life.night_index()
		if first_today:
			d["read_day"] = Life.night_index()
			Life.add_buff("hints")
		G.write_save()
		var msg: String = "Amanhã: 1 dica grátis no trabalho." if first_today else "Mais um capítulo."
		if n + 1 == 3:
			msg = "Livro terminado! Ele vai para a sua estante. " + msg
			Sfx.play("promo")
		pw.body.add_child(UI.wrap_label(msg, 18, Color("86efac")))
		pw.body.add_child(UI.action("Próximo exercício" if n + 1 < 3 else "Voltar às estantes", Color("7c3aed"), func() -> void:
			var bb: Dictionary = b
			if n + 1 < 3: _book(pw, bb)
			else: _library_list(pw), false, 16)))


# ---------------------------------------------------------------- bar

## Quiz "o que retorna?": 3 consultas, 4 resultados possíveis. Com um colega Amigo+ ele vem junto.
static func bar() -> PlaceWindow:
	var pw: PlaceWindow = PlaceWindow.make("Bar do Zé", "Quiz: o que essa consulta devolve?", Color("dc2626"), 1080)
	var qs: Array = _json("res://data/cidade/bar.json")
	var night: int = Life.night_index()
	var picks: Array = []
	for k in 3:
		picks.append(qs[(night * 5 + k * 4) % qs.size()])
	var friend: Dictionary = friend_tonight()
	var who: String = ""
	if friend.is_empty():
		pw.body.add_child(UI.wrap_label("Zé, do balcão: \"Três rodadas. Acertou, a porção sai pela metade.\" Um amigo do trabalho deixaria isso mais divertido.", 18, Color("fde68a")))
	else:
		who = str(friend["name"])
		var hb: HBoxContainer = UI.hbox(12)
		hb.add_child(UI.avatar(str(friend["pid"]), 52))
		hb.add_child(_grow(UI.wrap_label("%s topou vir: \"Quem acertar mais escolhe a porção!\"" % who, 18, Color("fde68a"))))
		pw.body.add_child(hb)
	var st: Dictionary = {"i": 0, "ok": 0}
	var area: VBoxContainer = UI.vbox(10)
	pw.body.add_child(area)
	_bar_round(area, picks, st, friend)
	return pw


## Colega com Amigo ou mais (afinidade 60+) em qualquer empresa.
static func friend_tonight() -> Dictionary:
	var best: Dictionary = {}
	for c in G.COMPANIES:
		var car: Dictionary = G.save["companies"].get(c, {})
		var aff: Dictionary = car.get("aff", {})
		for pid in aff:
			if float(aff[pid]) >= 60.0 and (best.is_empty() or float(aff[pid]) > float(best["aff"])):
				var c0: String = G.company
				G.company = c
				var nm: String = str(G.person(str(pid)).get("name", str(pid).capitalize()))
				G.company = c0
				best = {"pid": str(pid), "company": c, "aff": float(aff[pid]), "name": nm}
	return best


static func _bar_round(area: VBoxContainer, picks: Array, st: Dictionary, friend: Dictionary) -> void:
	for c in area.get_children():
		c.queue_free()
	var i: int = int(st["i"])
	if i >= picks.size():
		var ok: int = int(st["ok"])
		var b: Dictionary = Life.data()["bar"]
		b["games"] = int(b.get("games", 0)) + 1
		b["best"] = maxi(int(b.get("best", 0)), ok)
		b["last"] = Life.night_index()
		area.add_child(UI.label("%d de 3" % ok, 40, Color.WHITE, G.font_title))
		var price: float = 30.0 if ok >= 2 else 60.0
		var txt: String = "A porção saiu pela metade." if ok >= 2 else "Porção a preço cheio. Fica para a próxima."
		if Life.spend(price, "bar", "Porção no Bar do Zé"):
			txt += "  (-%s)" % G.money_str(price)
		else:
			txt = "Sem dinheiro para a porção: só a conversa mesmo."
		if not friend.is_empty():
			var c0: String = G.company
			G.company = str(friend["company"])
			G.add_aff(str(friend["pid"]), 3.0 if ok >= 2 else 1.5)
			G.company = c0
			txt += " %s se divertiu (+afinidade)." % str(friend["name"])
		Life.pass_time(40.0)
		G.write_save()
		area.add_child(UI.wrap_label(txt, 18, Color("86efac")))
		return
	var q: Dictionary = picks[i]
	area.add_child(UI.label("Rodada %d de 3" % (i + 1), 15, UI.MUTED, G.font_bold))
	area.add_child(UI.wrap_label(str(q["sql"]), 20, Color("a7f3d0"), G.font_mono))
	var order: Array = [0, 1, 2, 3]
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash(str(q["id"]) + str(Life.night_index()))
	for k in range(3, 0, -1):
		var j: int = rng.randi_range(0, k)
		var tmp: int = order[k]
		order[k] = order[j]
		order[j] = tmp
	var grid: GridContainer = GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 12)
	grid.add_theme_constant_override("v_separation", 12)
	area.add_child(grid)
	var letters: Array = ["A", "B", "C", "D"]
	for k in 4:
		var oi: int = order[k]
		var o: Dictionary = q["opts"][oi]
		var cv: Array = PlaceWindow.card()
		(cv[0] as Control).size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var v: VBoxContainer = cv[1]
		v.add_child(PlaceWindow.grid(o["cols"], o["rows"], 6))
		var btn: Button = UI.action("Essa (%s)" % letters[k], Color("475569"), Callable(), false, 15)
		btn.pressed.connect(func() -> void:
			if oi == 0:
				st["ok"] = int(st["ok"]) + 1
				Sfx.play("ok")
				btn.text = "Certo!"
				btn.modulate = Color("86efac")
			else:
				Sfx.play("error")
				btn.text = "Não era"
				btn.modulate = Color("fca5a5")
			st["i"] = int(st["i"]) + 1
			for b2 in grid.get_children():
				for bt in (b2 as Node).find_children("*", "Button", true, false):
					(bt as Button).disabled = true
			area.add_child(UI.action("Próxima" if int(st["i"]) < 3 else "Ver resultado", Color("dc2626"), func() -> void: _bar_round(area, picks, st, friend), false, 16)))
		v.add_child(btn)
		grid.add_child(cv[0])


# ---------------------------------------------------------------- banca

## Manchetes feitas com SQL de verdade nos bancos das empresas. "Como saiu?" mostra a consulta.
static func banca() -> PlaceWindow:
	var pw: PlaceWindow = PlaceWindow.make("Banca do Seu Nonato", "Jornal do Bairro  ·  " + Life.label(), Color("0e7490"), 1000)
	pw.body.add_child(UI.wrap_label("Toda manchete daqui saiu de uma consulta SQL nos bancos das empresas da cidade.", 16, UI.MUTED))
	var hs: Array = _json("res://data/cidade/manchetes.json")
	var night: int = Life.night_index()
	for k in 3:
		var h: Dictionary = hs[(night * 3 + k * 5) % hs.size()]
		var txt: String = headline(h)
		if txt == "":
			continue
		var cv: Array = PlaceWindow.card(Color(1, 1, 1, 0.06))
		var v: VBoxContainer = cv[1]
		v.add_child(UI.wrap_label(txt, 24 if k == 0 else 19, Color.WHITE, G.font_bold))
		var sq: Label = UI.wrap_label(str(h["sql"]), 14, Color("a7f3d0"), G.font_mono)
		sq.visible = false
		v.add_child(UI.ghost("Como saiu essa manchete?", func() -> void: sq.visible = not sq.visible, 13))
		v.add_child(sq)
		pw.body.add_child(cv[0])
	return pw


static func headline(h: Dictionary) -> String:
	var b: SqlBox = SqlBox.new()
	if not b.open(str(h["company"])):
		return ""
	var r: Dictionary = b.run(str(h["sql"]))
	if not r.get("ok", false) or (r["rows"] as Array).is_empty():
		return ""
	var cols: Array = r["cols"]
	var row: Array = r["rows"][0]
	var out: String = str(h["fmt"])
	for i in cols.size():
		var v: Variant = row[i]
		var s: String = str(snappedf(float(v), 0.1)) if v is float else str(v)
		out = out.replace("{" + str(cols[i]) + "}", s)
	return out
