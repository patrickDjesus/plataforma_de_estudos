class_name Interview
extends Control
## [v194] Entrevista de emprego: antes da primeira vaga em empresa média ou grande.
## 3 consultas no banco da empresa + 1 pergunta de conceito. Passa com 3 de 4. Reprovou: volta depois de 1 expediente.
## G.save["interviews"] = {"media": true, "grande": false, "grande_fail": <dias>}

const CONCEPT_QS: Array = [
	{"q": "Qual a diferença entre WHERE e HAVING?", "a": "WHERE filtra linhas antes de agrupar; HAVING filtra os grupos depois do GROUP BY.",
		"w": ["São iguais, só muda o lugar onde escreve.", "HAVING filtra linhas e WHERE filtra colunas.", "WHERE só funciona com números; HAVING com texto."]},
	{"q": "Por que 'WHERE telefone = NULL' não acha nada?", "a": "Porque NULL não é igual a nada, nem a outro NULL: tem que usar IS NULL.",
		"w": ["Porque precisa escrever null em minúsculo.", "Porque NULL só existe em colunas de texto.", "Acha sim, é o jeito certo."]},
	{"q": "O que um LEFT JOIN faz diferente do JOIN comum?", "a": "Mantém todas as linhas da tabela da esquerda, mesmo sem par (o outro lado vem NULL).",
		"w": ["Junta as tabelas da direita para a esquerda, mas dá o mesmo resultado.", "Tira as linhas repetidas do resultado.", "Só junta a primeira linha de cada tabela."]},
	{"q": "COUNT(*) e COUNT(DISTINCT cliente_id): quando dão números diferentes?", "a": "Quando o mesmo cliente aparece em mais de uma linha (ou tem cliente_id vazio): COUNT(*) conta linhas, o outro conta clientes diferentes.",
		"w": ["Nunca, os dois contam linhas.", "Quando a tabela está vazia.", "Quando cliente_id é texto."]},
	{"q": "Um índice numa coluna serve para quê?", "a": "Para o banco achar as linhas pelo valor dessa coluna sem ler a tabela inteira.",
		"w": ["Para ordenar a tabela de vez no disco.", "Para impedir valor repetido sempre.", "Para deixar o INSERT mais rápido."]},
	{"q": "Antes de um UPDATE no banco de produção, o que é mais seguro fazer?", "a": "Rodar um SELECT com o mesmo WHERE e usar BEGIN, conferir, e só então COMMIT.",
		"w": ["Rodar o UPDATE sem WHERE e depois consertar.", "Apagar a tabela e inserir tudo de novo.", "Nada: o banco desfaz sozinho se der errado."]},
	{"q": "Para que serve uma CTE (WITH)?", "a": "Dá nome a uma consulta intermediária para usar em seguida, deixando a consulta grande legível.",
		"w": ["Cria uma tabela nova no banco para sempre.", "Acelera qualquer consulta automaticamente.", "Substitui o GROUP BY."]},
]

var main: Node
var co: String
var box: SqlBox
var qs: Array = []
var idx: int = 0
var score: int = 0
var misses: Array = []
var body: VBoxContainer
var dots: HBoxContainer


static func size_of(c: String) -> String:
	return str(G.COMPANIES.get(c, {}).get("size_id", "pequena"))


static func state() -> Dictionary:
	if not G.save.get("interviews") is Dictionary:
		G.save["interviews"] = {}
	return G.save["interviews"]


## Precisa de entrevista? "" = não; "ok" = pode fazer; "espera" = reprovou hoje.
static func need(c: String) -> String:
	var sz: String = size_of(c)
	if sz == "pequena" or bool(G.save.get("settings", {}).get("all_unlocked", false)):
		return ""
	var st: Dictionary = state()
	if bool(st.get(sz, false)):
		return ""
	# quem já trabalhou numa empresa desse porte (save antigo) não faz
	for k in G.COMPANIES:
		if size_of(k) == sz and int(G.career(k).get("days", 0)) > 0:
			st[sz] = true
			return ""
	if st.has(sz + "_fail") and int(st[sz + "_fail"]) >= int(G.save.get("days", 0)):
		return "espera"
	return "ok"


static func make(m: Node, c: String) -> Interview:
	var iv: Interview = Interview.new()
	iv.main = m
	iv.co = c
	iv._build()
	return iv


func _exit_tree() -> void:
	if box != null:
		box.close()


func _build() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var pg: Array = ScreensExtra._page("ENTREVISTA DE EMPREGO", str(G.COMPANIES[co]["name"]), main, func() -> void:
		# sair no meio (depois de responder alguma) conta como reprovado: nada de sortear outras perguntas
		if idx > 0 and idx < qs.size():
			state()[size_of(co) + "_fail"] = int(G.save.get("days", 0))
			G.write_save()
		main.show_pick())
	var root: Control = pg[0]
	add_child(root)
	var v: VBoxContainer = pg[1]
	var cdata: Dictionary = G.COMPANIES[co]
	var boss: String = str(cdata["boss"])
	var intro: HBoxContainer = UI.hbox(14)
	intro.add_child(UI.avatar(boss, 64))
	var iv: VBoxContainer = UI.vbox(4)
	iv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	iv.add_child(UI.label(str(G.person(boss)["name"]) + " · " + str(G.person(boss).get("role", "")), 18, Color("fdba74"), G.font_bold))
	iv.add_child(UI.wrap_label("Empresa %s pede experiência. São 4 perguntas: 3 consultas no nosso banco e 1 de conceito. Acertando 3, a vaga é sua. Cada resposta vale uma vez só, e sair no meio conta como reprovado." % str(cdata.get("size", "")).to_lower(), 17, UI.TEXT))
	intro.add_child(iv)
	dots = UI.hbox(8)
	intro.add_child(dots)
	v.add_child(intro)
	body = UI.vbox(10)
	body.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(body)
	box = SqlBox.new()
	box.open(co)
	box.today = str(cdata.get("today", "2026-12-30"))
	# 3 pedidos fáceis da empresa, conceitos diferentes
	var lv: int = int(cdata["base_lvl"]) + 1
	var pool: Array = G.load_tasks(co).filter(func(t: Dictionary) -> bool:
		return int(t["lvl"]) <= lv and str(t.get("kind", "write")) == "write" and str(t.get("sol", "")) != "")
	pool.shuffle()
	var used: Array = []
	for t in pool:
		if qs.size() >= 3:
			break
		var c: String = str(t.get("concept", ""))
		if used.has(c) and pool.size() > 6:
			continue
		used.append(c)
		qs.append({"type": "sql", "t": t})
	var cq: Dictionary = CONCEPT_QS[randi() % CONCEPT_QS.size()]
	qs.insert(mini(2, qs.size()), {"type": "conceito", "c": cq})
	_show()


func _dots() -> void:
	for c in dots.get_children():
		c.queue_free()
	for i in qs.size():
		var col: Color = Color(1, 1, 1, 0.2)
		if i < idx:
			col = UI.GREEN if not misses.has(i) else UI.RED
		elif i == idx:
			col = Color("fbbf24")
		var r: ColorRect = ColorRect.new()
		r.color = col
		r.custom_minimum_size = Vector2(22, 22)
		dots.add_child(r)


func _clear() -> void:
	for c in body.get_children():
		c.queue_free()


func _show() -> void:
	_clear()
	_dots()
	if idx >= qs.size():
		_finish()
		return
	var q: Dictionary = qs[idx]
	body.add_child(UI.label("Pergunta %d de %d" % [idx + 1, qs.size()], 15, UI.MUTED, Px.bold()))
	if str(q["type"]) == "conceito":
		_show_concept(q["c"])
	else:
		_show_sql(q["t"])


func _show_concept(c: Dictionary) -> void:
	body.add_child(UI.wrap_label(str(c["q"]), 26, Color.WHITE, G.font_bold))
	var opts: Array = [str(c["a"])] + (c["w"] as Array)
	opts.shuffle()
	for o in opts:
		var b: Button = UI.action(str(o), Color("334155"), Callable(), false, 18)
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		b.custom_minimum_size.y = 54
		b.pressed.connect(func() -> void: _answer(str(o) == str(c["a"]), str(c["a"])))
		body.add_child(b)


func _show_sql(t: Dictionary) -> void:
	var paper: PanelContainer = PanelContainer.new()
	paper.add_theme_stylebox_override("panel", UI.px_box(Color("f4ecd8"), Color("fffaf0"), Color("cbbf9f"), UI.OS_LINE, 2, 12))
	paper.add_child(UI.px_wrap(str(t["msg"]), 20, Color("2a2217")))
	body.add_child(paper)
	var tables: PackedStringArray = []
	for tb in box.tables:
		tables.append("%s (%s)" % [tb["name"], ", ".join(PackedStringArray((tb["cols"] as Array).map(func(c: Dictionary) -> String: return str(c["name"]))))])
	var tl: Label = UI.wrap_label("Tabelas: " + "   ".join(tables), 13, UI.MUTED, G.font_mono)
	body.add_child(tl)
	var ed: CodeEdit = CodeEdit.new()
	ed.custom_minimum_size.y = 130
	ed.add_theme_font_override("font", G.font_mono)
	ed.add_theme_font_size_override("font_size", 17)
	ed.gutters_draw_line_numbers = true
	var bg: StyleBoxFlat = UI._flat(Color("0a0d14"), 8)
	UI._pad(bg, 8, 6)
	ed.add_theme_stylebox_override("normal", bg)
	ed.add_theme_stylebox_override("focus", bg)
	ed.name = "Editor"
	body.add_child(ed)
	var info: Label = UI.label("", 15, UI.MUTED)
	var tree: Tree = Tree.new()
	tree.custom_minimum_size.y = 160
	tree.size_flags_vertical = Control.SIZE_EXPAND_FILL
	tree.hide_root = true
	tree.column_titles_visible = true
	tree.add_theme_font_override("font", G.font_mono)
	tree.add_theme_font_size_override("font_size", 14)
	var row: HBoxContainer = UI.hbox(8)
	row.add_child(UI.action("Rodar", Color("334155"), func() -> void:
		var r: Dictionary = box.run(ed.text)
		if r.get("ok", false):
			FormatView.fill_tree(tree, r)
			info.text = "%d linha%s" % [(r["rows"] as Array).size(), "" if (r["rows"] as Array).size() == 1 else "s"]
			info.add_theme_color_override("font_color", UI.MUTED)
		else:
			tree.clear()
			info.text = str(r.get("err", ""))
			info.add_theme_color_override("font_color", Color("fca5a5")), false, 16))
	row.add_child(UI.action("Responder", Color("16a34a"), func() -> void:
		var got: Dictionary = box.run(ed.text)
		if not got.get("ok", false):
			info.text = "Nem rodou: " + str(got.get("err", "")) + " (não gastou a resposta)"
			info.add_theme_color_override("font_color", Color("fca5a5"))
			return
		var want: Dictionary = box.run(str(t["sol"]))
		var cmp: Dictionary = SqlBox.compare(got, want, bool(t.get("ordered", false)), float(t.get("tol", 0.0)), t.get("order_keys"))
		_answer(bool(cmp["ok"]), str(cmp.get("tip", ""))), false, 16))
	row.add_child(info)
	body.add_child(row)
	body.add_child(tree)
	ed.grab_focus.call_deferred()


func _answer(right: bool, why: String) -> void:
	if right:
		score += 1
		Sfx.play("ok")
	else:
		misses.append(idx)
		Sfx.play("error")
	_clear()
	body.add_child(UI.label("Certo!" if right else "Não era isso.", 30, UI.GREEN if right else UI.RED, G.font_title))
	if not right and why != "":
		body.add_child(UI.wrap_label(("A resposta: " if str(qs[idx]["type"]) == "conceito" else "O entrevistador anotou: ") + why, 18, UI.TEXT))
	idx += 1
	_dots()
	body.add_child(UI.action("Próxima" if idx < qs.size() else "Ver resultado", G.COMPANIES[co]["color"], func() -> void: _show(), false, 18))


func _finish() -> void:
	var sz: String = size_of(co)
	var st: Dictionary = state()
	var need_ok: int = qs.size() - 1
	var passed: bool = score >= need_ok
	var boss: String = str(G.COMPANIES[co]["boss"])
	body.add_child(UI.label("%d de %d" % [score, qs.size()], 56, Color.WHITE, G.font_title))
	if passed:
		st[sz] = true
		st.erase(sz + "_fail")
		G.write_save()
		Juice.spotlight("CONTRATADO!", str(G.COMPANIES[co]["name"]))
		Sfx.play("promo")
		body.add_child(UI.wrap_label("%s: \"Gostei. Começa amanhã... ou melhor, agora.\" Vale para todas as empresas desse porte." % G.person(boss)["name"], 20, UI.TEXT))
		body.add_child(UI.action("Começar o expediente", UI.GREEN, func() -> void: main.show_briefing(co), false, 20))
	else:
		st[sz + "_fail"] = int(G.save.get("days", 0))
		G.write_save()
		Sfx.play("buzz")
		body.add_child(UI.wrap_label("%s: \"Ainda não. Pega mais experiência e volta.\" Trabalhe mais um expediente (numa empresa menor) e tente de novo." % G.person(boss)["name"], 20, UI.TEXT))
		body.add_child(UI.action("Voltar às vagas", Color("475569"), func() -> void: main.show_pick(), false, 20))


static func waiting(m: Node, c: String) -> Control:
	var pg: Array = ScreensExtra._page("ENTREVISTA", str(G.COMPANIES[c]["name"]), m, func() -> void: m.show_pick())
	var v: VBoxContainer = pg[1]
	v.add_child(UI.wrap_label("Você fez a entrevista de uma empresa %s e não passou. Trabalhe mais um expediente (numa empresa pequena ou onde já trabalha) e tente de novo." % str(G.COMPANIES[c].get("size", "")).to_lower(), 20, UI.TEXT))
	return pg[0]
