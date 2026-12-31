class_name Freela
extends RefCounted
## Freelas à noite no PC de casa: pedidos de outras empresas da cidade, editor simples,
## pagam pouco (40% de um pedido normal) e contam como minutos de estudo. Até 3 por noite.

const PAY_RATE: float = 0.4
const GAME_MIN: float = 35.0  # minutos do relógio da noite por freela


## Pedidos de hoje (fixos pela noite): 3 de empresas diferentes da atual.
static func offers() -> Array:
	var night: int = Life.night_index()
	var lvl_max: int = G.best_cargo() + 1
	var ids: Array = G.COMPANIES.keys()
	ids.sort()
	var out: Array = []
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = night * 977 + 13
	var tries: int = 0
	while out.size() < Life.FREELA_MAX and tries < 40:
		tries += 1
		var c: String = ids[rng.randi_range(0, ids.size() - 1)]
		if c == G.company and ids.size() > 1:
			continue
		if out.any(func(o: Dictionary) -> bool: return str(o["company"]) == c):
			continue
		var ts: Array = G.load_tasks(c).filter(func(t: Dictionary) -> bool: return str(t.get("kind", "write")) == "write" and int(t.get("lvl", 1)) <= maxi(1, lvl_max))
		if ts.is_empty():
			continue
		var t: Dictionary = G.instantiate_task(ts[rng.randi_range(0, ts.size() - 1)])
		var pay: float = snappedf(float(G.COMPANIES[c]["pay"]) * PAY_RATE * maxf(1.0, float(t.get("lvl", 1)) * 0.8), 1.0)
		out.append({"company": c, "task": t, "pay": pay, "k": out.size()})
	return out


static func open() -> PlaceWindow:
	var pw: PlaceWindow = PlaceWindow.make("PC de casa", "Freelas da noite", Color("0891b2"), 1120)
	_list(pw)
	return pw


static func _state() -> Dictionary:
	var f: Dictionary = Life.data()["freela"]
	if int(f.get("night", -1)) != Life.night_index():
		f["night"] = Life.night_index()
		f["done"] = []
	return f


static func _list(pw: PlaceWindow) -> void:
	pw.clear()
	var f: Dictionary = _state()
	var done: Array = f["done"]
	pw.body.add_child(UI.wrap_label("Clientes de fora pedem consultas pequenas. Pagam pouco, mas é treino que conta.  Feitos na carreira: %d  ·  %s ganhos" % [int(f.get("total", 0)), G.money_str(float(f.get("earned", 0.0)))], 16, UI.MUTED))
	if Life.late():
		pw.body.add_child(UI.wrap_label("Já passou das 23h. Melhor dormir: amanhã tem expediente.", 18, Color("fde68a")))
		return
	for o in offers():
		var c: Dictionary = G.COMPANIES[str(o["company"])]
		var t: Dictionary = o["task"]
		var cv: Array = PlaceWindow.card(Color(Color(c.get("color", Color.GRAY)), 0.12))
		var v: VBoxContainer = cv[1]
		var top: HBoxContainer = UI.hbox(10)
		var tl: Label = UI.label("%s  ·  %s" % [c["name"], t.get("title", "Pedido")], 19, Color.WHITE, G.font_bold)
		tl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		top.add_child(tl)
		top.add_child(UI.label(G.money_str(float(o["pay"])), 18, Color("86efac"), G.font_mono_bold))
		v.add_child(top)
		v.add_child(UI.label("Nível %d  ·  %s" % [int(t.get("lvl", 1)), t.get("concept", "")], 14, UI.MUTED, G.font_bold))
		var k: int = int(o["k"])
		if done.has(k):
			v.add_child(UI.label("Entregue", 16, Color("86efac"), G.font_bold))
		else:
			var oo: Dictionary = o
			v.add_child(UI.action("Pegar", Color("0891b2"), func() -> void: _work(pw, oo), false, 15))
		pw.body.add_child(cv[0])


static func _work(pw: PlaceWindow, o: Dictionary) -> void:
	pw.clear()
	var t: Dictionary = o["task"]
	var c: Dictionary = G.COMPANIES[str(o["company"])]
	pw.body.add_child(UI.ghost("Voltar aos pedidos", func() -> void: _list(pw), 14))
	pw.body.add_child(UI.label(str(c["name"]), 15, Color(c.get("color", Color.GRAY)).lightened(0.3), G.font_bold))
	var box: SqlBox = SqlBox.new()
	box.open(str(o["company"]))
	box.today = str(c.get("today", box.today))
	var sp: SqlPanel = SqlPanel.make(box, str(t["msg"]), str(t["sol"]), bool(t.get("ordered", false)))
	pw.body.add_child(sp)
	sp.solved.connect(func(inf: Dictionary) -> void:
		var f: Dictionary = _state()
		(f["done"] as Array).append(int(o["k"]))
		var pay: float = float(o["pay"]) * (0.5 if int(inf.get("hints", 0)) >= 3 else 1.0)
		var mins: int = clampi(int(ceil(float(inf.get("secs", 60.0)) / 60.0)), 1, 40)
		f["total"] = int(f.get("total", 0)) + 1
		f["earned"] = float(f.get("earned", 0.0)) + pay
		f["mins"] = int(f.get("mins", 0)) + mins
		var lg: Array = f.get("log", [])
		lg.append({"d": Life.night_index(), "c": str(o["company"]), "id": str(t.get("id", "")), "v": pay})
		if lg.size() > 60:
			lg.remove_at(0)
		f["log"] = lg
		G.save["minutes"] = int(G.save.get("minutes", 0)) + mins
		Life.earn(pay, "freela", "Freela: " + str(c["name"]))
		Life.pass_time(GAME_MIN)
		Sfx.play("cash")
		pw.body.add_child(UI.wrap_label("Pago: %s. Contou %d min de estudo." % [G.money_str(pay), mins], 18, Color("86efac")))
		pw.body.add_child(UI.action("Voltar aos pedidos", Color("0891b2"), func() -> void: _list(pw), false, 15)))
