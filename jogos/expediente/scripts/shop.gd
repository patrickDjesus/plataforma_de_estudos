class_name Shop
extends RefCounted
## Loja do bairro: roupas (G.save["player_look"]), coisas para a mesa, aparelhos que ajudam no
## trabalho, bichos e mudança de casa. Dinheiro nunca compra nota nem cargo.

const CLOTHES: Array = [
	{"id": "moletom_azul", "n": "Moletom azul", "top": "moletom", "topc": "3b82f6", "p": 0},
	{"id": "camiseta_verde", "n": "Camiseta verde", "top": "camiseta", "topc": "6abf69", "p": 90},
	{"id": "polo_vinho", "n": "Polo vinho", "top": "polo", "topc": "7b2d3b", "p": 160},
	{"id": "camisa_branca", "n": "Camisa social", "top": "camisa", "topc": "f2f2ee", "p": 220},
	{"id": "sueter_mostarda", "n": "Suéter mostarda", "top": "suéter", "topc": "f2c94c", "p": 260},
	{"id": "moletom_roxo", "n": "Moletom roxo", "top": "moletom", "topc": "8b5cf6", "p": 240},
	{"id": "blazer_marinho", "n": "Blazer marinho", "top": "blazer", "topc": "1f4e79", "p": 520},
	{"id": "blazer_grafite", "n": "Blazer grafite", "top": "blazer", "topc": "3a3f4b", "p": 640},
]
const GADGETS: Array = [
	{"id": "monitor", "n": "Segundo monitor", "d": "O esquema do banco fica sempre aberto no trabalho.", "p": 900},
	{"id": "cadeira", "n": "Cadeira boa", "d": "Prazos 10% mais longos (cansa menos).", "p": 700},
	{"id": "livro_sql", "n": "Livro de SQL de bolso", "d": "1 dica Ideia grátis por dia.", "p": 350},
]
const DESK: Array = [
	{"id": "mesa_caneca", "n": "Caneca do Expediente", "d": "Fica na mesa de casa.", "p": 40},
	{"id": "mesa_cacto", "n": "Cacto de mesa", "d": "Fica na mesa de casa.", "p": 55},
	{"id": "mesa_luminaria", "n": "Luminária de mesa", "d": "Luz quente no PC de casa.", "p": 120},
	{"id": "mesa_quadro", "n": "Quadro da cidade", "d": "Vai na parede de casa.", "p": 180},
]
const PETS: Array = [
	{"id": "peixe", "n": "Peixinho (aquário)", "d": "Ração: R$ 35 por semana.", "p": 120, "name": "Bolha"},
	{"id": "gato", "n": "Gato", "d": "Ração: R$ 140 por semana.", "p": 600, "name": "Bit"},
	{"id": "cachorro", "n": "Cachorro", "d": "Ração: R$ 210 por semana.", "p": 900, "name": "Query"},
]


static func open(on_change: Callable = Callable()) -> PlaceWindow:
	var pw: PlaceWindow = PlaceWindow.make("Loja Tem de Tudo", "Roupas, mesa, aparelhos, bichos e imóveis", Color("db2777"), 1100)
	_tab(pw, "roupas", on_change)
	return pw


static func _tab(pw: PlaceWindow, tab: String, on_change: Callable) -> void:
	pw.clear()
	var tabs: HBoxContainer = UI.hbox(8)
	for t in [["roupas", "Roupas"], ["mesa", "Mesa"], ["aparelhos", "Aparelhos"], ["bichos", "Bichos"], ["casas", "Imobiliária"]]:
		var id: String = str(t[0])
		var b: Button = UI.action(str(t[1]), Color("db2777") if id == tab else Color("334155"), func() -> void: _tab(pw, id, on_change), false, 15)
		tabs.add_child(b)
	pw.body.add_child(tabs)
	var grid: GridContainer = GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 12)
	grid.add_theme_constant_override("v_separation", 12)
	pw.body.add_child(grid)
	var redo: Callable = func() -> void:
		pw.head_sub.text = "Roupas, mesa, aparelhos, bichos e imóveis"
		_tab(pw, tab, on_change)
		if on_change.is_valid():
			on_change.call()
	match tab:
		"roupas":
			var cur: Dictionary = G.save.get("player_look", {}) if G.save.get("player_look") is Dictionary else {}
			for c in CLOTHES:
				var own: bool = int(c["p"]) == 0 or Life.has_item("roupa_" + str(c["id"]))
				var wearing: bool = str(cur.get("topc", "3b82f6")) == str(c["topc"]) and str(cur.get("top", "moletom")) == str(c["top"])
				var cd: Dictionary = c
				var label: String = "Vestindo" if wearing else ("Vestir" if own else "Comprar")
				grid.add_child(_item(str(c["n"]), str(c["top"]).capitalize(), int(c["p"]), own, label, Color(str(c["topc"])), func() -> void:
					if not own and not Life.spend(float(cd["p"]), "compras", "Roupa: " + str(cd["n"])):
						_no_money(pw)
						return
					if not own:
						Life.add_item("roupa_" + str(cd["id"]))
					wear(str(cd["top"]), str(cd["topc"]))
					Sfx.play("cash" if not own else "click")
					redo.call(), wearing))
		"mesa":
			for c in DESK:
				grid.add_child(_buy_card(pw, c, "compras", redo))
		"aparelhos":
			for c in GADGETS:
				grid.add_child(_buy_card(pw, c, "aparelhos", redo))
		"bichos":
			for c in PETS:
				var has: bool = (Life.data()["pets"] as Array).any(func(p: Dictionary) -> bool: return str(p.get("kind", "")) == str(c["id"]))
				var cd: Dictionary = c
				grid.add_child(_item(str(c["n"]), str(c["d"]), int(c["p"]), has, "Em casa" if has else "Adotar", Color("f59e0b"), func() -> void:
					if Life.spend(float(cd["p"]), "pet", "Adoção: " + str(cd["n"])):
						(Life.data()["pets"] as Array).push_front({"kind": str(cd["id"]), "name": str(cd["name"])})
						G.write_save()
						Sfx.play("cash")
						redo.call()
					else:
						_no_money(pw), has))
		"casas":
			for hk in Life.HOME_ORDER:
				var h: Dictionary = Life.HOMES[hk]
				var here: bool = Life.home() == hk
				var up: bool = Life.HOME_ORDER.find(hk) > Life.HOME_ORDER.find(Life.home())
				var key: String = hk
				var desc: String = "Aluguel %s/semana  ·  poupança rende %s%%" % [G.money_str(float(h["rent"])), str(float(h["rate"]) * 100.0)]
				var price: int = int(h["move"]) if up else 0
				grid.add_child(_item(str(h["name"]), desc, price, false, "Você mora aqui" if here else ("Mudar" if up else "Mudar (de graça)"), Color("0ea5e9"), func() -> void:
					if Life.move_to(key):
						Sfx.play("cash")
						redo.call()
					else:
						_no_money(pw), here))


static func _buy_card(pw: PlaceWindow, c: Dictionary, cat: String, redo: Callable) -> Control:
	var own: bool = Life.has_item(str(c["id"]))
	return _item(str(c["n"]), str(c["d"]), int(c["p"]), own, "Seu" if own else "Comprar", Color("a855f7"), func() -> void:
		if Life.spend(float(c["p"]), cat, str(c["n"])):
			Life.add_item(str(c["id"]))
			G.write_save()
			Sfx.play("cash")
			redo.call()
		else:
			_no_money(pw), own)


static func _item(title: String, desc: String, price: int, owned: bool, btn: String, col: Color, cb: Callable, locked: bool) -> Control:
	var cv: Array = PlaceWindow.card(Color(col, 0.12))
	(cv[0] as Control).size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var v: VBoxContainer = cv[1]
	var top: HBoxContainer = UI.hbox(10)
	var sw: ColorRect = ColorRect.new()
	sw.color = col
	sw.custom_minimum_size = Vector2(22, 22)
	top.add_child(sw)
	var t: Label = UI.label(title, 19, Color.WHITE, G.font_bold)
	t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	top.add_child(t)
	top.add_child(UI.label("" if owned or price == 0 else G.money_str(float(price)), 17, Color("86efac"), G.font_mono_bold))
	v.add_child(top)
	v.add_child(UI.wrap_label(desc, 15, Color("cbd5e1")))
	var b: Button = UI.action(btn, col.darkened(0.55 if col.get_luminance() > 0.7 else 0.25), cb, false, 15)
	b.disabled = locked
	v.add_child(b)
	return cv[0]


static func _no_money(pw: PlaceWindow) -> void:
	Sfx.play("error")
	pw.head_sub.text = "Saldo não dá. Trabalhe mais uns dias ou use a poupança."


## Troca a roupa do jogador e refaz o boneco.
static func wear(top: String, topc: String) -> void:
	var lk: Dictionary = G.save.get("player_look", {}) if G.save.get("player_look") is Dictionary else {}
	lk["top"] = top
	lk["topc"] = topc
	G.save["player_look"] = lk
	G.write_save()
	BodyGen._cache.erase("player")
	BodyGen._looks.erase("player")
