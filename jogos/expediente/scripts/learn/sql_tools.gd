class_name SqlTools
extends RefCounted
## Ferramentas da barra do editor: "Plano" (como o banco rodou) e "Por quê?" (seu resultado x o pedido).

const OWN_KINDS: Array = ["indice", "escrita", "modelo"]
const PLAIN_KINDS: Array = ["write", "finish", "fix", "clue", "colega", "incidente"]
static var reset_cb: Callable = Callable()


static func bar_tools() -> Array:
	return [
		{"text": "Plano", "color": Color("1e3a5f"), "tip": "Como o banco rodou sua consulta (EXPLAIN QUERY PLAN).",
			"cb": func(pc: PCScreen) -> void: open_plan(pc),
			"show": func(pc: PCScreen, t: Dictionary) -> bool:
				return Unlocks.has("plano") and pc.format_view == null and not OWN_KINDS.has(str(t.get("kind", "")))},
		{"text": "Por quê?", "color": Color("7c2d12"), "tip": "Compara o que você entregou com o que pediram.",
			"cb": func(pc: PCScreen) -> void: open_why(pc),
			"show": func(pc: PCScreen, t: Dictionary) -> bool: return can_why(t)},
		{"text": "Cópia nova", "color": Color("334155"), "tip": "Joga fora o que você mexeu e pega o banco como estava de manhã.",
			"cb": func(pc: PCScreen) -> void:
				if reset_cb.is_valid():
					reset_cb.call(pc.cur),
			"show": func(pc: PCScreen, t: Dictionary) -> bool: return str(t.get("kind", "")) == "escrita" and str(t.get("status", "")) == "aberto"},
	]


static func can_why(t: Dictionary) -> bool:
	if t.is_empty() or str(t.get("status", "")) != "aberto":
		return false
	if not PLAIN_KINDS.has(str(t.get("kind", "write"))) or str(t.get("kind", "")) == "incidente":
		return false
	var th: Array = t.get("thread", [])
	return not th.is_empty() and not bool((th[-1] as Dictionary).get("ok", true))


static func _card(fill: Color, edge: Color) -> PanelContainer:
	var p: PanelContainer = PanelContainer.new()
	p.add_theme_stylebox_override("panel", UI.px_box(fill, edge, fill.darkened(0.4), UI.OS_LINE, 2, 10))
	return p


# ================================================================ plano

static func open_plan(pc: PCScreen) -> void:
	var text: String = pc.editor.get_selected_text() if pc.editor.has_selection() else pc.editor.text
	ManualApp.popup(pc.day, "Como o banco fez isso?", plan_view(pc.day.sql, text))


static func plan_view(box: SqlBox, text: String) -> Control:
	var v: VBoxContainer = UI.vbox(8)
	var sc: ScrollContainer = ScrollContainer.new()
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sc.add_child(v)
	var plan: Array = Sandbox.plan_of(box, text)
	if plan.is_empty():
		var chk: Dictionary = box.run(text, 1)
		v.add_child(UI.px_wrap("Não deu para ver o plano: " + (str(chk.get("err", "")) if not chk.get("ok", true) else "escreva uma consulta SELECT."), 18, Color("fecaca")))
		return sc
	var secs: float = Sandbox.est_seconds(box, plan)
	var head: HBoxContainer = UI.hbox(12)
	head.add_child(UI.os_label("EM PRODUÇÃO (2.000× MAIOR):", 16, UI.OS_MUTED, true, true))
	var tl: Label = UI.os_label(Sandbox.fmt_secs(secs), 24, UI.GREEN if secs < 1.0 else (UI.AMBER if secs < 10.0 else UI.RED), true)
	tl.add_theme_font_override("font", G.font_mono)
	head.add_child(tl)
	v.add_child(head)
	v.add_child(UI.px_wrap("O banco lê o plano de cima para baixo. Vermelho = leu tudo; verde = foi direto; amarelo = trabalho extra.", 16, UI.OS_MUTED))
	var has_scan_big: bool = false
	var rows_of: Dictionary = {}
	for t in box.tables:
		rows_of[str(t["name"]).to_lower()] = int(t.get("rows", 0))
	for st in plan:
		var e: Dictionary = Sandbox.explain_step(str(st["detail"]))
		var col: Color = {"scan": Color("7f1d1d"), "search": Color("14532d"), "temp": Color("713f12"), "sub": Color("1e3a8a")}.get(str(e["kind"]), Color("334155"))
		var card: PanelContainer = _card(col.darkened(0.35), col)
		var cv: VBoxContainer = UI.vbox(2)
		var tag: String = {"scan": "VARREU", "search": "FOI DIRETO", "temp": "EXTRA", "sub": "SUBCONSULTA"}.get(str(e["kind"]), "PASSO")
		var hh: HBoxContainer = UI.hbox(8)
		hh.add_child(UI.px_chip(tag, col.lightened(0.3), 14))
		var tx: Label = UI.px_wrap(str(e["text"]), 18, UI.OS_TEXT)
		tx.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		hh.add_child(tx)
		cv.add_child(hh)
		var raw: Label = UI.label("  " + str(st["detail"]), 13, UI.OS_MUTED, G.font_mono)
		cv.add_child(raw)
		if str(e["kind"]) == "scan":
			var n: int = int(rows_of.get(str(e["table"]).to_lower(), 0))
			if n > 0:
				cv.add_child(UI.label("  %d linhas aqui = %s em produção" % [n, _fmt_n(n * 2000)], 14, Color("fca5a5")))
			if n >= 120:
				has_scan_big = true
		card.add_child(cv)
		v.add_child(card)
	var tip: String = ""
	var low: String = text.to_lower()
	if has_scan_big and low.find("where") >= 0:
		tip = "Dica: a tabela grande foi lida inteira, linha por linha. Um índice na coluna do WHERE (CREATE INDEX) faz o banco ir direto. No trabalho você só consulta, mas é isso que um DBA faria."
	elif low.find("select *") >= 0:
		tip = "Dica: SELECT * traz todas as colunas. Em produção, pedir só as colunas que precisa deixa tudo mais leve."
	elif plan.any(func(s: Dictionary) -> bool: return str(s["detail"]).to_upper().begins_with("CORRELATED")):
		tip = "Dica: subconsulta correlacionada roda uma vez para CADA linha. Muitas vezes um JOIN ou uma CTE faz o mesmo bem mais rápido."
	else:
		tip = "Tudo certo: plano simples. SCAN em tabela pequena não é problema."
	var tp: PanelContainer = _card(Color("1f2937"), Color("475569"))
	tp.add_child(UI.px_wrap(tip, 17, Color("fde68a")))
	v.add_child(tp)
	return sc


static func _nl(n: int) -> String:
	return "%d linha%s" % [n, "" if n == 1 else "s"]


static func _fmt_n(n: int) -> String:
	if n >= 1000000:
		return ("%.1f milhões de linhas" % (n / 1000000.0)).replace(".", ",")
	if n >= 1000:
		return "%d mil linhas" % int(n / 1000.0)
	return "%d linhas" % n


# ================================================================ por que deu diferente

static func open_why(pc: PCScreen) -> void:
	var t: Dictionary = pc.cur
	var th: Array = t.get("thread", [])
	if th.is_empty():
		return
	var mine: String = str((th[-1] as Dictionary).get("sql", ""))
	ManualApp.popup(pc.day, "Por que deu diferente?", why_view(pc.day.sql, t, mine))


## Diagnóstico em palavras simples a partir das duas listas de linhas.
static func diagnose(got: Dictionary, want: Dictionary, mine: String, sol: String) -> Array:
	var out: Array = []
	var gr: Array = got.get("rows", [])
	var wr: Array = want.get("rows", [])
	var gc: int = (got.get("cols", []) as Array).size()
	var wc: int = (want.get("cols", []) as Array).size()
	if gc != wc:
		out.append("Colunas: você trouxe %d, o pedido quer %d. Confira o SELECT." % [gc, wc])
		return out
	var gk: Array = SqlBox._norm(gr, false, 2)
	var wk: Array = SqlBox._norm(wr, false, 2)
	var gset: Dictionary = {}
	for k in gk:
		gset[k] = int(gset.get(k, 0)) + 1
	var wset: Dictionary = {}
	for k in wk:
		wset[k] = int(wset.get(k, 0)) + 1
	var dup: bool = gset.values().any(func(n: int) -> bool: return n > 1) and not wset.values().any(func(n: int) -> bool: return n > 1)
	var all_in: bool = wset.keys().all(func(k: String) -> bool: return gset.has(k))
	var mine_in: bool = gset.keys().all(func(k: String) -> bool: return wset.has(k))
	var ml: String = mine.to_lower()
	var sl: String = sol.to_lower()
	if dup:
		out.append("Tem linha repetida no seu resultado. Um JOIN pode multiplicar as linhas (um cliente com 3 pedidos vira 3 linhas). DISTINCT ou GROUP BY resolvem, mas veja se o JOIN era mesmo necessário.")
	if gr.size() > wr.size() and all_in:
		out.append("Você trouxe TUDO que devia e mais um pouco: falta um filtro (WHERE) ou ele está largo demais.")
	elif gr.size() < wr.size() and mine_in:
		out.append("Tudo que você trouxe está certo, mas faltaram linhas: o filtro está apertado demais.")
		if ml.find(" join ") >= 0 and ml.find("left join") < 0 and sl.find("left join") >= 0:
			out.append("JOIN comum some com quem não tem par. LEFT JOIN mantém todo mundo da tabela da esquerda.")
		if ml.find("<>") >= 0 or ml.find("!=") >= 0 or ml.find("not in") >= 0:
			out.append("Cuidado com NULL: 'coluna <> x' não pega linha com a coluna vazia. Use OR coluna IS NULL.")
		if ml.find(" = '") >= 0 and sl.find("lower(") >= 0:
			out.append("Texto tem que ser igualzinho: maiúscula e espaço contam. LOWER(TRIM(coluna)) ajuda.")
	elif gr.size() == wr.size() and gk != wk:
		# mesma quantidade: compara coluna por coluna
		var cd: Dictionary = SqlBox.compare_detail(got, want)
		var bad: PackedStringArray = []
		var names: Array = got.get("cols", [])
		for i in (cd["col_ok"] as Array).size():
			if not bool(cd["col_ok"][i]):
				bad.append(str(names[i]) if i < names.size() else str(i + 1))
		if bad.is_empty():
			out.append("Os valores são os mesmos, mas as linhas estão combinadas de outro jeito. Confira o agrupamento (GROUP BY) e o ON do JOIN.")
		else:
			out.append("As linhas são as mesmas, mas a(s) coluna(s) %s têm valores diferentes. Confira a conta, o arredondamento e o agrupamento." % ", ".join(bad))
			if sl.find("round(") >= 0 and ml.find("round(") < 0:
				out.append("O pedido arredonda (ROUND). O seu não.")
			if sl.find("count(distinct") >= 0 and ml.find("count(distinct") < 0:
				out.append("Contar pessoas diferentes pede COUNT(DISTINCT ...). COUNT(*) conta linhas.")
	elif gk == wk:
		out.append("As linhas estão todas certas! Só a ORDEM não bate. Releia como pediram para ordenar (ORDER BY, ASC/DESC).")
	else:
		out.append("Umas linhas sobram e outras faltam: o filtro está pegando o grupo errado. Teste o WHERE sozinho com SELECT * e veja o que aparece.")
	return out


static func why_view(box: SqlBox, t: Dictionary, mine: String) -> Control:
	var v: VBoxContainer = UI.vbox(8)
	var got: Dictionary = box.run(mine)
	var want: Dictionary = box.run(str(t["sol"]))
	if not got.get("ok", false) or not want.get("ok", false):
		v.add_child(UI.px_wrap("Sua última entrega nem rodou: " + str(got.get("err", "")), 18, Color("fecaca")))
		return v
	var second: bool = int(t.get("tries", 0)) >= 2
	var diag: Array = diagnose(got, want, mine, str(t["sol"]))
	var tnote: String = LearnCheck.trap_note(t, box, got)
	if tnote != "":
		diag = [tnote]
	var dp: PanelContainer = _card(Color("1e293b"), Color("475569"))
	var dv: VBoxContainer = UI.vbox(4)
	dv.add_child(UI.os_label("O QUE PARECE TER ACONTECIDO", 15, UI.OS_MUTED, true, true))
	for d in diag:
		dv.add_child(UI.px_wrap("- " + str(d), 18, UI.OS_TEXT))
	dp.add_child(dv)
	v.add_child(dp)
	# perguntas que fazem pensar
	var qs: Array = ["Quantas linhas você esperava antes de rodar?", "Rode só o FROM e o WHERE com SELECT *: cada linha que aparece devia estar ali?",
		"Alguma tabela do JOIN tem mais de uma linha para o mesmo id?"]
	var ask_box: VBoxContainer = UI.vbox(4)
	var ask_b: Button = UI.os_button("Me ajuda a pensar", Color("4338ca"), func() -> void:
		for c in ask_box.get_children():
			c.queue_free()
		for q in qs:
			ask_box.add_child(UI.px_wrap("? " + str(q), 17, Color("c7d2fe"))), 15)
	var hb: HBoxContainer = UI.hbox(8)
	hb.add_child(ask_b)
	v.add_child(hb)
	v.add_child(ask_box)
	# as linhas, lado a lado
	var cd: Dictionary = SqlBox.compare_detail(got, want)
	var extra: Array = cd.get("extra_rows", [])
	var cols_row: HBoxContainer = UI.hbox(10)
	cols_row.size_flags_vertical = Control.SIZE_EXPAND_FILL
	var left: VBoxContainer = UI.vbox(4)
	left.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	left.add_child(UI.os_label("VOCÊ (%s) · vermelho = não era pra vir" % _nl((got["rows"] as Array).size()), 15, Color("fca5a5"), true))
	left.add_child(_rows_list(got, extra, Color("7f1d1d")))
	cols_row.add_child(left)
	var right: VBoxContainer = UI.vbox(4)
	right.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	if second:
		var miss: Array = _missing_rows(got, want)
		right.add_child(UI.os_label("PEDIDO (%s) · verde = faltou no seu" % _nl((want["rows"] as Array).size()), 15, Color("86efac"), true))
		right.add_child(_rows_list(want, miss, Color("14532d")))
	else:
		right.add_child(UI.os_label("PEDIDO: %d linha%s, %d coluna%s" % [(want["rows"] as Array).size(), "" if (want["rows"] as Array).size() == 1 else "s", (want["cols"] as Array).size(), "" if (want["cols"] as Array).size() == 1 else "s"], 15, Color("86efac"), true))
		right.add_child(UI.px_wrap("As linhas certas aparecem aqui a partir da 2ª tentativa. Primeiro tente achar pelo diagnóstico.", 16, UI.OS_MUTED))
	cols_row.add_child(right)
	v.add_child(cols_row)
	return v


static func _missing_rows(got: Dictionary, want: Dictionary) -> Array:
	var pool: Dictionary = {}
	for r in got["rows"]:
		var k: String = SqlBox._norm([r], false, 2)[0]
		pool[k] = int(pool.get(k, 0)) + 1
	var out: Array = []
	var wr: Array = want["rows"]
	for i in wr.size():
		var k2: String = SqlBox._norm([wr[i]], false, 2)[0]
		if int(pool.get(k2, 0)) > 0:
			pool[k2] = int(pool[k2]) - 1
		else:
			out.append(i)
	return out


static func _rows_list(r: Dictionary, marked: Array, mark_col: Color) -> Control:
	var tree: Tree = Tree.new()
	tree.size_flags_vertical = Control.SIZE_EXPAND_FILL
	tree.custom_minimum_size.y = 220
	tree.hide_root = true
	tree.column_titles_visible = true
	tree.add_theme_font_override("font", G.font_mono)
	tree.add_theme_font_size_override("font_size", 14)
	var cols: Array = r["cols"]
	tree.columns = maxi(1, cols.size())
	for i in cols.size():
		tree.set_column_title(i, str(cols[i]))
	var root: TreeItem = tree.create_item()
	var rows: Array = r["rows"]
	# marcadas primeiro, para ele ver logo
	var order: Array = []
	for i in rows.size():
		if marked.has(i):
			order.append(i)
	for i in rows.size():
		if not marked.has(i):
			order.append(i)
	for i in order.slice(0, 200):
		var it: TreeItem = tree.create_item(root)
		var row: Array = rows[i]
		for c in row.size():
			it.set_text(c, "NULL" if row[c] == null else str(row[c]))
			if marked.has(i):
				it.set_custom_bg_color(c, mark_col)
	return tree
