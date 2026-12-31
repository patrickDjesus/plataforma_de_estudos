class_name HomePlaces
extends RefCounted
## Coisas da casa: espelho (roupa), estante (troféus e álbum), planta, pet e sofá.


## Espelho: usa o criador de personagem (leva D) se existir; senão troca entre as roupas que tem.
static func espelho(on_change: Callable) -> PlaceWindow:
	var pw: PlaceWindow = PlaceWindow.make("Espelho", "Que roupa amanhã?", Color("f472b6"), 820)
	if ClassDB.class_exists("CharacterCreator") or _global_class("CharacterCreator") != null:
		var cc: Variant = _global_class("CharacterCreator")
		if cc != null and (cc as Script).has_method("make"):
			var node: Variant = (cc as Script).call("make", on_change)
			if node is Control:
				pw.body.add_child(node)
				return pw
	var cur: Dictionary = G.save.get("player_look", {}) if G.save.get("player_look") is Dictionary else {}
	var grid: GridContainer = GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 10)
	grid.add_theme_constant_override("v_separation", 10)
	pw.body.add_child(grid)
	for c in Shop.CLOTHES:
		if int(c["p"]) > 0 and not Life.has_item("roupa_" + str(c["id"])):
			continue
		var cd: Dictionary = c
		var on: bool = str(cur.get("topc", "3b82f6")) == str(c["topc"]) and str(cur.get("top", "moletom")) == str(c["top"])
		var b: Button = UI.action(("Vestindo: " if on else "") + str(c["n"]), Color(str(c["topc"])).darkened(0.35), func() -> void:
			Shop.wear(str(cd["top"]), str(cd["topc"]))
			Sfx.play("click")
			if on_change.is_valid(): on_change.call()
			pw.close(), false, 16)
		grid.add_child(b)
	pw.body.add_child(UI.wrap_label("Mais roupas na Loja da rua.", 15, UI.MUTED))
	return pw


static func _global_class(n: String) -> Variant:
	for c in ProjectSettings.get_global_class_list():
		if str(c["class"]) == n:
			return load(str(c["path"]))
	return null


static func estante() -> PlaceWindow:
	var pw: PlaceWindow = PlaceWindow.make("Estante", "Troféus, livros e álbum", Color("a16207"), 900)
	var v: VBoxContainer = pw.body
	v.add_child(UI.label("TROFÉUS", 13, UI.MUTED, G.font_bold))
	var any: bool = false
	for c in G.COMPANIES:
		var car: Dictionary = G.save["companies"].get(c, {})
		if int(car.get("days", 0)) <= 0:
			continue
		any = true
		v.add_child(UI.label("%s  ·  %s  ·  %d dias" % [G.COMPANIES[c]["name"], G.cargo_name(c), int(car["days"])], 17, Color.WHITE, G.font_bold))
	if not any:
		v.add_child(UI.label("Nenhum ainda. O primeiro vem com o primeiro dia de trabalho.", 15, UI.MUTED))
	v.add_child(UI.label("LIVROS TERMINADOS", 13, UI.MUTED, G.font_bold))
	var books: Dictionary = Life.data()["books"]
	var nb: int = 0
	for id in books:
		if int(books[id]) >= 3:
			nb += 1
			v.add_child(UI.label(str(id).capitalize(), 16, Color("c4b5fd")))
	if nb == 0:
		v.add_child(UI.label("Nenhum. A Biblioteca da rua empresta.", 15, UI.MUTED))
	v.add_child(UI.label("ÁLBUM DOS ÚLTIMOS DIAS", 13, UI.MUTED, G.font_bold))
	for h in (G.save.get("history", []) as Array).slice(0, 8):
		v.add_child(UI.label("%s  ·  %s  ·  nota %s  ·  %s" % [h.get("d", ""), G.COMPANIES.get(str(h.get("e", "")), {}).get("name", h.get("e", "")), h.get("nota", ""), G.money_str(float(h.get("r", 0)))], 15, Color("e2e8f0"), G.font_mono))
	return pw


static func planta() -> PlaceWindow:
	var n: int = Life.streak()
	var pw: PlaceWindow = PlaceWindow.make("Planta", "%d dia%s seguido%s jogando" % [n, "" if n == 1 else "s", "" if n == 1 else "s"], Color("16a34a"), 620)
	var txt: Array = ["Só terra por enquanto. Volte amanhã.", "Brotou!", "Duas folhas novas.", "Está crescendo bem.", "Quase do seu tamanho.", "Floriu! Recorde: %d dias." % int(Life.data()["streak"]["best"])]
	pw.body.add_child(UI.wrap_label(str(txt[Life.plant_stage()]) + " Ela cresce 1 por dia seguido e nunca morre.", 18, Color.WHITE))
	return pw


static func pet() -> PlaceWindow:
	var p: Dictionary = (Life.data()["pets"] as Array)[0]
	var pw: PlaceWindow = PlaceWindow.make(str(p.get("name", "Bichinho")), "Fez carinho", Color("f59e0b"), 560)
	var msgs: Array = ["Ronronou. O dia ficou melhor.", "Abanou o rabo como se você tivesse acertado de primeira.", "Olhou para você e voltou a dormir.", "Quer comida. Já tem."]
	pw.body.add_child(UI.wrap_label(str(msgs[(Life.night_index() + int(Life.clock)) % msgs.size()]), 18, Color.WHITE))
	pw.body.add_child(UI.label("Ração: %s por semana (sai no holerite)." % G.money_str(float(Life.PET_FOOD.get(str(p.get("kind", "")), 0))), 15, UI.MUTED))
	return pw
