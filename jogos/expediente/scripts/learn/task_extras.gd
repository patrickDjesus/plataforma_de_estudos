class_name TaskExtras
extends RefCounted
## [v194] Pedaços extras no painel do pedido: cliente difícil (perguntar), pedido em inglês (traduzir) e selos.
## Tudo estático e guardado no próprio pedido (nada de Callable preso a sistema do dia).

const ASK_COST: float = 8.0  # cada pergunta come minutos do prazo


static func chips(t: Dictionary) -> Array:
	var out: Array = []
	if str(t.get("theme", "")) != "":
		out.append(["Tema: " + str(t["theme"]), Color("a78bfa")])
	if t.get("vague", false):
		out.append(["Cliente difícil", Color("fb923c")])
	if str(t.get("msg_en", "")) != "":
		out.append(["Em inglês", Color("38bdf8")])
	if t.get("season_fx", false):
		out.append([str(t.get("season_name", "Temporada")), Color("f43f5e")])
	return out


static func panel(t: Dictionary, pc: PCScreen) -> Control:
	var open: bool = str(t.get("status", "")) == "aberto"
	var v: VBoxContainer = UI.vbox(6)
	if t.get("vague", false):
		var asked: int = int(t.get("asked", 0))
		if asked >= 1:
			v.add_child(UI.px_wrap("Você perguntou: quais colunas? Resposta: " + str(t.get("vague_cols", "")), 16, Color("fed7aa")))
		if asked >= 2:
			v.add_child(UI.px_wrap("Você perguntou de novo. Ele explicou direito: " + str(t.get("orig_msg", "")), 16, Color("fed7aa")))
		elif t.get("revealed", false):
			v.add_child(UI.px_wrap("Depois da devolução ele explicou: " + str(t.get("orig_msg", "")), 16, Color("fed7aa")))
		if open and asked < 2 and not t.get("revealed", false):
			var row: HBoxContainer = UI.hbox(8)
			row.add_child(UI.os_button("Perguntar ao cliente", Color("9a3412"), func() -> void: ask(t, pc), 15))
			v.add_child(row)
			v.add_child(UI.px_wrap("-%d min do prazo%s" % [int(ASK_COST), "" if asked > 0 else " · sem perguntar paga +30%"], 14, UI.OS_MUTED))
	if str(t.get("msg_en", "")) != "":
		if t.get("translated", false):
			v.add_child(UI.px_wrap("Tradução: " + str(t.get("msg_pt", "")), 16, Color("bae6fd")))
		elif open:
			var row2: HBoxContainer = UI.hbox(8)
			row2.add_child(UI.os_button("Traduzir", Color("075985"), func() -> void:
				t["translated"] = true
				t["pay_mult"] = float(t.get("pay_mult", 1.0)) / 1.15
				pc.pedidos.show_task(t, true), 15))
			v.add_child(row2)
			v.add_child(UI.px_wrap("sem traduzir paga +15%", 14, UI.OS_MUTED))
	if v.get_child_count() == 0:
		v.free()
		return null
	return v


static func ask(t: Dictionary, pc: PCScreen) -> void:
	var asked: int = int(t.get("asked", 0)) + 1
	t["asked"] = asked
	if asked == 1:
		t["pay_mult"] = float(t.get("pay_mult", 1.0)) / 1.3
	t["deadline"] = maxf(pc.day.minute + 5.0, float(t["deadline"]) - ASK_COST)
	pc.add_chat("me", "Só pra confirmar: o que exatamente você precisa?" if asked == 1 else "Desculpa, ainda não entendi. Pode explicar melhor?", true)
	pc.add_chat(str(t["from"]), ("Ah, quero ver " + str(t.get("vague_cols", ""))) if asked == 1 else str(t.get("orig_msg", "")))
	Sfx.play("notify")
	pc.pedidos._want_cache.erase(int(t["uid"]))
	pc.pedidos.show_task(t, true)


## Pedido comum vira pedido vago: mesma resposta, mensagem sem detalhe.
static func make_vague(t: Dictionary, box: SqlBox, r: RandomNumberGenerator) -> bool:
	var want: Dictionary = box.run(str(t.get("sol", "")))
	if not want.get("ok", false) or (want["cols"] as Array).is_empty():
		return false
	var tables: Array = []
	for tb in box.tables:
		if str(t["sol"]).to_lower().find(str(tb["name"]).to_lower()) >= 0:
			tables.append(str(tb["name"]).replace("_", " "))
	if tables.is_empty():
		return false
	var what: String = tables[0] if tables.size() == 1 else "%s com %s" % [tables[0], tables[1]]
	var lines: Array = [
		"Me vê aquele negócio de %s que a gente sempre olha? Rapidinho, tá?",
		"Preciso daquele relatório de %s. Você sabe qual, né?",
		"Me manda os números de %s aí. O de sempre.",
		"Aquela lista de %s, lembra? Preciso pra agora.",
	]
	t["orig_msg"] = str(t["msg"])
	t["msg"] = str(lines[r.randi() % lines.size()]) % what
	t["vague"] = true
	var cn: PackedStringArray = []
	for c in want["cols"]:
		cn.append(str(c))
	t["vague_cols"] = "%s (%d linha%s)" % [", ".join(cn), (want["rows"] as Array).size(), "" if (want["rows"] as Array).size() == 1 else "s"]
	t["pay_mult"] = float(t.get("pay_mult", 1.0)) * 1.3
	return true


## Pedido que ganhou andaime (conceito novo) não fica vago: volta ao normal, sem o bônus.
static func unvague(t: Dictionary) -> void:
	if not t.get("vague", false):
		return
	t["msg"] = str(t.get("orig_msg", t["msg"]))
	t["vague"] = false
	t["pay_mult"] = float(t.get("pay_mult", 1.0)) / 1.3
