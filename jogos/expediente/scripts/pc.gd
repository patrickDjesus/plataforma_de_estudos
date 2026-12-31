class_name PCScreen
extends Control
## O computador do jogo: pedidos, editor SQL, resultado, banco e chat.

var day: Day
var cur: Dictionary = {}
var task_list: VBoxContainer
var title_l: Label
var from_l: Label
var msg_l: Label
var chips: HBoxContainer
var avatar_box: HBoxContainer
var editor: CodeEdit
var result_tree: Tree
var result_info: Label
var result_err: PanelContainer
var result_err_l: Label
var run_b: Button
var deliver_b: Button
var hint_b: Button
var help_b: Button
var deleg_b: Button
var clock_l: Label
var money_l: Label
var mood_bar: ProgressBar
var right_tabs: TabContainer
var chat_box: VBoxContainer
var chat_scroll: ScrollContainer
var schema_tree: Tree
var empty_view: Control
var work_view: Control
var center_panel: PanelContainer
var feedback: PanelContainer
var feedback_l: Label
var next_b: Button
var concept_p: PanelContainer
var concept_l: Label
var draft_sql: String = ""
var _keywords: Array = ["SELECT", "FROM", "WHERE", "AND", "OR", "NOT", "IN", "IS", "NULL", "LIKE", "BETWEEN", "ORDER", "BY", "ASC", "DESC",
	"GROUP", "HAVING", "LIMIT", "OFFSET", "JOIN", "LEFT", "INNER", "ON", "AS", "DISTINCT", "COUNT", "SUM", "AVG", "MIN", "MAX",
	"ROUND", "CASE", "WHEN", "THEN", "ELSE", "END", "WITH", "OVER", "PARTITION", "ROW_NUMBER", "RANK", "DENSE_RANK", "LAG", "LEAD",
	"EXISTS", "UNION", "ALL", "COALESCE", "UPPER", "LOWER", "LENGTH", "SUBSTR", "CAST", "INTEGER", "REAL", "TEXT", "strftime", "date", "julianday"]


func build(d: Day) -> void:
	day = d
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	theme = UI.make_theme()
	# moldura do monitor
	var bezel: Panel = Panel.new()
	bezel.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var bs: StyleBoxFlat = UI._flat(Color("0b0c0f"), 0)
	bezel.add_theme_stylebox_override("panel", bs)
	add_child(bezel)
	var desk: Panel = Panel.new()
	desk.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	desk.offset_left = 14
	desk.offset_top = 14
	desk.offset_right = -14
	desk.offset_bottom = -14
	var ds: StyleBoxFlat = UI._flat(Color("101521"), 10)
	ds.bg_color = Color("0f1420")
	desk.add_theme_stylebox_override("panel", ds)
	add_child(desk)
	var root: VBoxContainer = UI.vbox(0)
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.offset_left = 14
	root.offset_top = 14
	root.offset_right = -14
	root.offset_bottom = -14
	add_child(root)
	root.add_child(_top_bar())
	var body: HBoxContainer = UI.hbox(12)
	body.size_flags_vertical = Control.SIZE_EXPAND_FILL
	var m: MarginContainer = MarginContainer.new()
	m.size_flags_vertical = Control.SIZE_EXPAND_FILL
	for side in ["left", "right", "bottom", "top"]:
		m.add_theme_constant_override("margin_" + side, 12)
	m.add_child(body)
	root.add_child(m)
	body.add_child(_left())
	body.add_child(_center())
	body.add_child(_right())
	refresh()


func _top_bar() -> Control:
	var bar: PanelContainer = PanelContainer.new()
	var s: StyleBoxFlat = UI._flat(Color("0a0e17"), 0)
	s.corner_radius_top_left = 10
	s.corner_radius_top_right = 10
	UI._pad(s, 18, 8)
	bar.add_theme_stylebox_override("panel", s)
	var h: HBoxContainer = UI.hbox(14)
	bar.add_child(h)
	var dot: Panel = Panel.new()
	dot.custom_minimum_size = Vector2(14, 14)
	dot.add_theme_stylebox_override("panel", UI._flat(G.comp()["color"], 7))
	var dc: CenterContainer = CenterContainer.new()
	dc.add_child(dot)
	h.add_child(dc)
	h.add_child(UI.label(G.comp()["name"], 17, UI.TEXT, G.font_bold))
	h.add_child(UI.label("· " + G.cargo_name(G.company) + " de dados", 16, UI.MUTED))
	h.add_child(UI.spacer())
	clock_l = UI.label("09:00", 22, Color.WHITE, G.font_mono_bold)
	h.add_child(clock_l)
	h.add_child(UI.spacer())
	var mood_v: VBoxContainer = UI.vbox(2)
	mood_v.add_child(UI.label("Humor do chefe", 12, UI.MUTED))
	mood_bar = UI.bar(0.7, UI.GREEN, 8)
	mood_bar.custom_minimum_size.x = 120
	mood_v.add_child(mood_bar)
	h.add_child(mood_v)
	money_l = UI.label("R$ 0", 20, Color("86efac"), G.font_bold)
	h.add_child(money_l)
	h.add_child(UI.ghost("Pausar", func() -> void: day.toggle_pause()))
	h.add_child(UI.ghost("Voltar à mesa  (Esc)", func() -> void: day.leave_pc()))
	return bar


func _left() -> Control:
	var p: PanelContainer = UI.panel(Color(1, 1, 1, 0.035), 14)
	(p.get_theme_stylebox("panel") as StyleBoxFlat).shadow_size = 0
	p.custom_minimum_size.x = 300
	var v: VBoxContainer = UI.vbox(10)
	p.add_child(v)
	v.add_child(UI.label("PEDIDOS", 13, UI.MUTED, G.font_bold))
	var sc: ScrollContainer = ScrollContainer.new()
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	task_list = UI.vbox(8)
	task_list.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sc.add_child(task_list)
	v.add_child(sc)
	return p


func _center() -> Control:
	center_panel = UI.panel(Color(1, 1, 1, 0.035), 14)
	(center_panel.get_theme_stylebox("panel") as StyleBoxFlat).shadow_size = 0
	center_panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var stack: Control = Control.new()
	center_panel.add_child(stack)
	# vazio
	empty_view = CenterContainer.new()
	empty_view.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var ev: VBoxContainer = UI.vbox(10)
	var big: Label = UI.label("Nenhum pedido aberto", 30, UI.TEXT, G.font_title)
	big.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	ev.add_child(big)
	var sub: Label = UI.label("Quando alguém pedir algo, aparece aqui. Enquanto isso, explore o banco ao lado.", 17, UI.MUTED)
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	ev.add_child(sub)
	empty_view.add_child(ev)
	stack.add_child(empty_view)
	# trabalho
	var v: VBoxContainer = UI.vbox(10)
	v.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	work_view = v
	stack.add_child(v)
	# cabeçalho
	var head: HBoxContainer = UI.hbox(14)
	avatar_box = UI.hbox(0)
	head.add_child(avatar_box)
	var hv: VBoxContainer = UI.vbox(2)
	hv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	title_l = UI.label("", 24, Color.WHITE, G.font_bold)
	from_l = UI.label("", 15, UI.MUTED)
	hv.add_child(title_l)
	hv.add_child(from_l)
	head.add_child(hv)
	chips = UI.hbox(6)
	head.add_child(chips)
	v.add_child(head)
	var msgp: PanelContainer = PanelContainer.new()
	var ms: StyleBoxFlat = UI._flat(Color(1, 1, 1, 0.05), 12)
	ms.border_color = Color(1, 1, 1, 0.07)
	ms.border_width_left = 4
	UI._pad(ms, 16, 12)
	msgp.add_theme_stylebox_override("panel", ms)
	msg_l = UI.wrap_label("", 18, Color("dbe4f0"))
	msgp.add_child(msg_l)
	v.add_child(msgp)
	# ações do pedido
	var acts: HBoxContainer = UI.hbox(8)
	hint_b = UI.ghost("Dica", func() -> void: day.use_hint(cur), 15)
	acts.add_child(hint_b)
	help_b = UI.ghost("Perguntar", func() -> void: day.ask_help(cur), 15)
	acts.add_child(help_b)
	deleg_b = UI.ghost("Passar para alguém do time", func() -> void: day.delegate(cur), 15)
	acts.add_child(deleg_b)
	acts.add_child(UI.spacer())
	acts.add_child(UI.label("Ctrl+Enter roda · Ctrl+Shift+Enter entrega", 13, UI.MUTED))
	v.add_child(acts)
	concept_p = PanelContainer.new()
	var cs: StyleBoxFlat = UI._flat(Color("a78bfa", 0.14), 12)
	cs.border_color = Color("a78bfa", 0.6)
	cs.border_width_left = 4
	UI._pad(cs, 14, 10)
	concept_p.add_theme_stylebox_override("panel", cs)
	concept_l = UI.wrap_label("", 15, Color("ede9fe"))
	concept_p.add_child(concept_l)
	concept_p.visible = false
	v.add_child(concept_p)
	# editor + resultados em divisória
	var split: VSplitContainer = VSplitContainer.new()
	split.size_flags_vertical = Control.SIZE_EXPAND_FILL
	split.split_offset = -40
	v.add_child(split)
	var ed_box: VBoxContainer = UI.vbox(8)
	ed_box.size_flags_vertical = Control.SIZE_EXPAND_FILL
	editor = _make_editor()
	ed_box.add_child(editor)
	var row: HBoxContainer = UI.hbox(10)
	run_b = UI.action("Rodar", Color("334155"), func() -> void: run_query(), false, 17)
	row.add_child(run_b)
	row.add_child(UI.spacer())
	feedback = PanelContainer.new()
	feedback.visible = false
	feedback.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	feedback_l = UI.wrap_label("", 16)
	feedback.add_child(feedback_l)
	row.add_child(feedback)
	next_b = UI.action("Próximo pedido", UI.BLUE, func() -> void: _goto_next(), false, 17)
	next_b.visible = false
	row.add_child(next_b)
	deliver_b = UI.action("Entregar", Color("16a34a"), func() -> void: deliver(), false, 17)
	row.add_child(deliver_b)
	ed_box.add_child(row)
	split.add_child(ed_box)
	var res: VBoxContainer = UI.vbox(6)
	res.custom_minimum_size.y = 230
	var rh: HBoxContainer = UI.hbox(10)
	rh.add_child(UI.label("RESULTADO", 13, UI.MUTED, G.font_bold))
	result_info = UI.label("", 13, UI.MUTED)
	rh.add_child(result_info)
	res.add_child(rh)
	result_err = PanelContainer.new()
	var es: StyleBoxFlat = UI._flat(Color(UI.RED, 0.14), 10)
	es.border_color = Color(UI.RED, 0.5)
	es.set_border_width_all(1)
	UI._pad(es, 14, 10)
	result_err.add_theme_stylebox_override("panel", es)
	result_err_l = UI.wrap_label("", 16, Color("fecaca"))
	result_err.add_child(result_err_l)
	result_err.visible = false
	res.add_child(result_err)
	result_tree = Tree.new()
	result_tree.size_flags_vertical = Control.SIZE_EXPAND_FILL
	result_tree.hide_root = true
	result_tree.column_titles_visible = true
	result_tree.select_mode = Tree.SELECT_ROW
	var tp: StyleBoxFlat = UI._flat(Color(0, 0, 0, 0.3), 10)
	result_tree.add_theme_stylebox_override("panel", tp)
	res.add_child(result_tree)
	split.add_child(res)
	return center_panel


func _make_editor() -> CodeEdit:
	var e: CodeEdit = CodeEdit.new()
	e.size_flags_vertical = Control.SIZE_EXPAND_FILL
	e.custom_minimum_size.y = 160
	e.add_theme_font_override("font", G.font_mono)
	e.add_theme_font_size_override("font_size", 19)
	e.gutters_draw_line_numbers = true
	e.highlight_current_line = true
	e.auto_brace_completion_enabled = true
	e.code_completion_enabled = true
	e.indent_automatic = true
	e.indent_size = 2
	e.scroll_smooth = true
	e.caret_blink = true
	e.placeholder_text = "Escreva seu SQL aqui..."
	var bg: StyleBoxFlat = UI._flat(Color("0a0d14"), 12)
	bg.border_color = Color(1, 1, 1, 0.08)
	bg.set_border_width_all(1)
	UI._pad(bg, 10, 10)
	e.add_theme_stylebox_override("normal", bg)
	e.add_theme_stylebox_override("focus", bg)
	e.add_theme_color_override("background_color", Color("0a0d14"))
	e.add_theme_color_override("current_line_color", Color(1, 1, 1, 0.04))
	e.add_theme_color_override("font_color", Color("e2e8f0"))
	e.add_theme_color_override("line_number_color", Color(1, 1, 1, 0.25))
	e.add_theme_color_override("caret_color", Color("60a5fa"))
	e.add_theme_color_override("selection_color", Color(0.23, 0.51, 0.96, 0.35))
	var hl: CodeHighlighter = CodeHighlighter.new()
	hl.number_color = Color("fbbf24")
	hl.symbol_color = Color("94a3b8")
	hl.function_color = Color("f0abfc")
	hl.member_variable_color = Color("e2e8f0")
	for k in _keywords:
		hl.add_keyword_color(k, Color("60a5fa"))
		hl.add_keyword_color(k.to_lower(), Color("60a5fa"))
	for t in day.sql.tables:
		hl.add_keyword_color(t["name"], Color("34d399"))
	hl.add_color_region("'", "'", Color("fca5a5"), false)
	hl.add_color_region("--", "", Color("64748b"), true)
	e.syntax_highlighter = hl
	e.code_completion_requested.connect(_on_completion)
	e.text_changed.connect(func() -> void:
		if not cur.is_empty():
			cur["sql"] = editor.text
		var line: String = e.get_line(e.get_caret_line()).substr(0, e.get_caret_column())
		var w: RegExMatch = _word_re().search(line)
		if w and w.get_string().length() >= 2:
			e.request_code_completion())
	return e


static var _wre: RegEx
func _word_re() -> RegEx:
	if _wre == null:
		_wre = RegEx.new()
		_wre.compile("[A-Za-z_]+$")
	return _wre


func _on_completion() -> void:
	for k in _keywords:
		editor.add_code_completion_option(CodeEdit.KIND_PLAIN_TEXT, k, k + " ", Color("60a5fa"))
	for t in day.sql.tables:
		editor.add_code_completion_option(CodeEdit.KIND_CLASS, t["name"], t["name"], Color("34d399"))
		for c in t["cols"]:
			editor.add_code_completion_option(CodeEdit.KIND_MEMBER, c["name"], c["name"], Color("e2e8f0"))
	editor.update_code_completion_options(false)


func _right() -> Control:
	var p: PanelContainer = UI.panel(Color(1, 1, 1, 0.035), 14)
	(p.get_theme_stylebox("panel") as StyleBoxFlat).shadow_size = 0
	p.custom_minimum_size.x = 300
	right_tabs = TabContainer.new()
	right_tabs.add_theme_font_override("font", G.font_bold)
	right_tabs.add_theme_font_size_override("font_size", 15)
	right_tabs.add_theme_stylebox_override("panel", StyleBoxEmpty.new())
	var tsel: StyleBoxFlat = UI._flat(Color(1, 1, 1, 0.1), 8)
	UI._pad(tsel, 14, 6)
	var tun: StyleBoxFlat = UI._flat(Color(0, 0, 0, 0), 8)
	UI._pad(tun, 14, 6)
	right_tabs.add_theme_stylebox_override("tab_selected", tsel)
	right_tabs.add_theme_stylebox_override("tab_unselected", tun)
	right_tabs.add_theme_stylebox_override("tab_hovered", tun)
	right_tabs.add_theme_stylebox_override("tabbar_background", StyleBoxEmpty.new())
	p.add_child(right_tabs)
	# banco
	var bv: VBoxContainer = UI.vbox(8)
	bv.name = "Banco"
	bv.add_child(UI.wrap_label("Clique numa tabela para ver os dados. Duplo clique numa coluna escreve o nome no editor.", 13, UI.MUTED))
	schema_tree = Tree.new()
	schema_tree.size_flags_vertical = Control.SIZE_EXPAND_FILL
	schema_tree.hide_root = true
	schema_tree.add_theme_font_override("font", G.font_mono)
	schema_tree.add_theme_font_size_override("font_size", 15)
	var root: TreeItem = schema_tree.create_item()
	for t in day.sql.tables:
		var it: TreeItem = schema_tree.create_item(root)
		it.set_text(0, "%s  (%d)" % [t["name"], t["rows"]])
		it.set_custom_color(0, Color("34d399"))
		it.set_metadata(0, {"table": t["name"]})
		it.collapsed = true
		for c in t["cols"]:
			var ci: TreeItem = schema_tree.create_item(it)
			ci.set_text(0, "%s  %s" % [c["name"], str(c["type"]).to_lower()])
			ci.set_custom_color(0, Color("cbd5e1"))
			ci.set_metadata(0, {"col": c["name"]})
	schema_tree.item_selected.connect(func() -> void:
		var it2: TreeItem = schema_tree.get_selected()
		var md: Dictionary = it2.get_metadata(0)
		if md.has("table"):
			it2.collapsed = false
			_show_result(day.sql.run("SELECT * FROM %s LIMIT 200" % md["table"]), "Prévia de " + str(md["table"])))
	schema_tree.item_activated.connect(func() -> void:
		var md: Dictionary = schema_tree.get_selected().get_metadata(0)
		var word: String = str(md.get("col", md.get("table", "")))
		editor.insert_text_at_caret(word)
		editor.grab_focus())
	bv.add_child(schema_tree)
	right_tabs.add_child(bv)
	# chat
	var cv: VBoxContainer = UI.vbox(8)
	cv.name = "Chat da equipe"
	chat_scroll = ScrollContainer.new()
	chat_scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	chat_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	chat_box = UI.vbox(10)
	chat_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	chat_scroll.add_child(chat_box)
	cv.add_child(chat_scroll)
	right_tabs.add_child(cv)
	return p


## [leva G] Remonta a lista de tabelas (o banco do dia mudou: patch de história/evento).
func refresh_schema() -> void:
	if schema_tree == null:
		return
	schema_tree.clear()
	var root: TreeItem = schema_tree.create_item()
	for t in day.sql.tables:
		var it: TreeItem = schema_tree.create_item(root)
		it.set_text(0, "%s  (%d)" % [t["name"], t["rows"]])
		it.set_custom_color(0, Color("34d399"))
		it.set_metadata(0, {"table": t["name"]})
		it.collapsed = true
		for c in t["cols"]:
			var ci: TreeItem = schema_tree.create_item(it)
			ci.set_text(0, "%s  %s" % [c["name"], str(c["type"]).to_lower()])
			ci.set_custom_color(0, Color("cbd5e1"))
			ci.set_metadata(0, {"col": c["name"]})


## App novo no computador (por enquanto vira uma aba à direita).
func add_app(id: String, title: String, c: Control) -> void:
	c.name = title
	c.set_meta("app_id", id)
	right_tabs.add_child(c)


## Abre um app pelo id (se existir).
func open_app(id: String) -> void:
	for i in right_tabs.get_tab_count():
		var c: Control = right_tabs.get_tab_control(i)
		if str(c.get_meta("app_id", "")) == id:
			right_tabs.current_tab = i
			return


# ---------------------------------------------------------------- dados na tela

func refresh() -> void:
	if not is_instance_valid(task_list):
		return
	for c in task_list.get_children():
		c.queue_free()
	var open_any: bool = false
	for t in day.tasks:
		if t["status"] == "futuro":
			continue
		task_list.add_child(_task_card(t))
		if t["status"] == "aberto":
			open_any = true
	if cur.is_empty() or cur["status"] == "futuro":
		for t in day.tasks:
			if t["status"] == "aberto":
				select(t)
				return
	_update_view()


func _task_card(t: Dictionary) -> Control:
	var b: Button = Button.new()
	b.focus_mode = Control.FOCUS_NONE
	b.custom_minimum_size.y = 76
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	var sel: bool = not cur.is_empty() and cur["uid"] == t["uid"]
	var st: StyleBoxFlat = UI._flat(Color(1, 1, 1, 0.1 if sel else 0.04), 12)
	st.border_color = Color(G.comp()["color"], 0.9) if sel else Color(1, 1, 1, 0.06)
	st.set_border_width_all(2 if sel else 1)
	b.add_theme_stylebox_override("normal", st)
	var sh: StyleBoxFlat = st.duplicate()
	sh.bg_color = Color(1, 1, 1, 0.12)
	b.add_theme_stylebox_override("hover", sh)
	b.add_theme_stylebox_override("pressed", st)
	b.pressed.connect(func() -> void:
		Sfx.play("click")
		select(t))
	var h: HBoxContainer = UI.hbox(10)
	h.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	h.offset_left = 10
	h.offset_right = -10
	h.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var av: Control = UI.avatar(t["from"], 38)
	av.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var ac: CenterContainer = CenterContainer.new()
	ac.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ac.add_child(av)
	h.add_child(ac)
	var v: VBoxContainer = UI.vbox(3)
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var tl: Label = UI.label(t["title"], 16, Color.WHITE, G.font_bold)
	tl.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	tl.custom_minimum_size.x = 120
	v.add_child(tl)
	var sub: Label
	match t["status"]:
		"entregue":
			sub = UI.label("Entregue  +%s" % G.money_str(t["paid"]), 13, Color("86efac"), G.font_bold)
		"delegado":
			sub = UI.label("Com %s" % G.person(t["deleg_to"])["name"], 13, Color("93c5fd"))
		_:
			var left: float = t["deadline"] - day.minute
			if t.get("favor", false):
				sub = UI.label("Favor pessoal · até o fim do dia", 13, Color("f9a8d4"))
			elif left < 0:
				sub = UI.label("Atrasado há %s" % _dur(-left), 13, Color("fca5a5"), G.font_bold)
			else:
				sub = UI.label("Entregar até %s · %s" % [UI.hhmm(t["deadline"]), _dur(left)], 13, UI.MUTED)
	v.add_child(sub)
	if t["status"] == "aberto":
		var frac: float = clamp((t["deadline"] - day.minute) / max(1.0, t["deadline"] - t["arrived"]), 0.0, 1.0)
		var bc: Color = UI.GREEN if frac > 0.5 else (UI.AMBER if frac > 0.2 else UI.RED)
		var pb: ProgressBar = UI.bar(frac, bc, 5)
		pb.mouse_filter = Control.MOUSE_FILTER_IGNORE
		v.add_child(pb)
	h.add_child(v)
	b.add_child(h)
	if t["status"] == "entregue":
		b.modulate = Color(1, 1, 1, 0.75)
	return b


func _dur(m: float) -> String:
	var mm: int = int(m)
	if mm >= 60:
		return "%dh%02d" % [mm / 60, mm % 60]
	return "%d min" % mm


func select(t: Dictionary) -> void:
	if cur.is_empty() and editor:
		draft_sql = editor.text
	cur = t
	if editor:
		var txt: String = str(t.get("sql", ""))
		if editor.text != txt:
			editor.text = txt
			editor.clear_undo_history()
	feedback.visible = false
	next_b.visible = false
	result_err.visible = false
	result_tree.clear()
	result_info.text = ""
	if t.has("last_result"):
		_show_result(t["last_result"], "")
	refresh_cards_only()
	_update_view()
	if t["status"] == "aberto":
		editor.grab_focus()


func refresh_cards_only() -> void:
	for c in task_list.get_children():
		c.queue_free()
	for t in day.tasks:
		if t["status"] != "futuro":
			task_list.add_child(_task_card(t))


func _update_view() -> void:
	var has: bool = not cur.is_empty() and cur["status"] != "futuro"
	empty_view.visible = false
	work_view.visible = true
	if not has:
		# rascunho livre: dá para testar consultas sem pedido
		for c in avatar_box.get_children():
			c.queue_free()
		title_l.text = "Rascunho livre"
		from_l.text = "Sem pedido aberto agora. Teste consultas à vontade (Ctrl+Enter)."
		msg_l.text = "Dica: clique numa tabela no painel Banco para ver os dados."
		for c in chips.get_children():
			c.queue_free()
		editor.editable = true
		if editor.text == "" and draft_sql != "":
			editor.text = draft_sql
		deliver_b.visible = false
		hint_b.visible = false
		help_b.visible = false
		deleg_b.visible = false
		concept_p.visible = false
		return
	for c in avatar_box.get_children():
		c.queue_free()
	avatar_box.add_child(UI.avatar(cur["from"], 52))
	title_l.text = cur["title"]
	var who: Dictionary = G.person(cur["from"])
	from_l.text = "%s · %s · chegou %s %s" % [who["name"], who["role"], UI.hhmm(cur["arrived"]), "pelo chat" if cur["via"] == "chat" else "na sua mesa"]
	msg_l.text = cur["msg"]
	for c in chips.get_children():
		c.queue_free()
	if cur["kind"] == "fix":
		chips.add_child(UI.chip("CONSERTAR SQL", UI.AMBER))
	elif cur["kind"] == "finish":
		chips.add_child(UI.chip("TERMINAR SQL", Color("a78bfa")))
	elif cur["kind"] == "clue":  # [leva G] pedido de investigação da história
		chips.add_child(UI.chip("INVESTIGAÇÃO · até %d linha%s" % [int(cur.get("max_rows", 5)), "" if int(cur.get("max_rows", 5)) == 1 else "s"], Color("f472b6")))
	if cur.get("story", false) and cur["kind"] != "clue":  # [leva G]
		chips.add_child(UI.chip("HISTÓRIA", Color("f472b6")))
	chips.add_child(UI.chip("Nível %d" % int(cur["lvl"]), G.comp()["color"]))
	if cur["status"] == "entregue":
		chips.add_child(UI.chip("ENTREGUE", UI.GREEN))
	var open: bool = cur["status"] == "aberto"
	editor.editable = open
	run_b.disabled = false
	deliver_b.disabled = not open
	deliver_b.visible = open
	var hn: int = int(cur["hints"])
	hint_b.visible = open
	hint_b.disabled = hn >= 3
	var free_left: int = int(cur.get("free", 0)) - hn
	var costs: Array = ["Ideia", "Esqueleto", "Caminho"]
	var pens: Array = ["−5%", "−12%", "−25%"]
	hint_b.text = "Sem mais dicas" if hn >= 3 else ("Dica %d/3: %s  (%s)" % [hn + 1, costs[hn], "grátis" if free_left > 0 else pens[hn]])
	var cd: Dictionary = G.comp()
	help_b.visible = open and str(cd["help"]) != ""
	if help_b.visible:
		var hname: String = str(G.person(cd["help"])["name"])
		help_b.text = ("Perguntar a %s  (%d grátis)" % [hname, max(0, 2 - day.help_used)]) if day.help_used < 2 else ("Perguntar a %s" % hname)
	help_b.disabled = hn >= 3
	var cap: int = day.deleg_cap()
	deleg_b.visible = open and cap > 0 and not cur.get("favor", false)
	var bd: String = day.best_delegate(cur) if deleg_b.visible else ""
	deleg_b.disabled = day.delegated >= cap or bd == ""
	deleg_b.text = ("Passar para %s  (%d/%d hoje)" % [G.person(bd)["name"], day.delegated, cap]) if bd != "" else "Passar pedido  (%d/%d)" % [day.delegated, cap]
	# cartão "Comando novo" nas 2 primeiras vezes do conceito
	var cpt: String = str(cur.get("concept", ""))
	var inf: Array = Concepts.info(cpt)
	concept_p.visible = open and not inf.is_empty() and int(G.save["concepts"].get(cpt, 0)) < 2
	if concept_p.visible:
		concept_l.text = "COMANDO NOVO: %s\n%s\nExemplo:  %s" % [cpt, inf[0], inf[1]]


func update_hud() -> void:
	if clock_l == null:
		return
	clock_l.text = UI.hhmm(day.minute) + ("  ·  PAUSADO" if day.paused else "")
	money_l.text = G.money_str(day.earned)
	mood_bar.value = day.mood / 100.0
	var c: Color = UI.GREEN if day.mood >= 60 else (UI.AMBER if day.mood >= 35 else UI.RED)
	(mood_bar.get_theme_stylebox("fill") as StyleBoxFlat).bg_color = c


func add_chat(from_key: String, text: String, is_me: bool = false) -> void:
	var row: HBoxContainer = UI.hbox(8)
	var av: Control = UI.avatar(from_key, 30) if not is_me else Control.new()
	if not is_me:
		var ac: VBoxContainer = UI.vbox(0)
		ac.add_child(av)
		row.add_child(ac)
	var bub: PanelContainer = PanelContainer.new()
	var s: StyleBoxFlat = UI._flat(Color(0.23, 0.51, 0.96, 0.3) if is_me else Color(1, 1, 1, 0.07), 12)
	UI._pad(s, 12, 8)
	bub.add_theme_stylebox_override("panel", s)
	bub.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var v: VBoxContainer = UI.vbox(2)
	if not is_me:
		v.add_child(UI.label(G.person(from_key)["name"] + "  " + UI.hhmm(day.minute), 12, UI.MUTED, G.font_bold))
	v.add_child(UI.wrap_label(text, 15))
	bub.add_child(v)
	row.add_child(bub)
	chat_box.add_child(row)
	await get_tree().process_frame
	chat_scroll.scroll_vertical = int(chat_scroll.get_v_scroll_bar().max_value)


# ---------------------------------------------------------------- rodar e entregar

func run_query() -> void:
	Sfx.play("key", 0.8)
	var r: Dictionary = day.sql.run(editor.text)
	if not cur.is_empty():
		cur["last_result"] = r
		cur["runs"] = int(cur.get("runs", 0)) + 1
		if cur["status"] == "aberto":
			cur["sql"] = editor.text
	_show_result(r, "")


func _show_result(r: Dictionary, title: String) -> void:
	result_tree.clear()
	if not r["ok"]:
		result_err.visible = true
		result_err_l.text = r["err"]
		result_tree.visible = false
		result_info.text = ""
		Sfx.play("error", 1.3)
		return
	result_err.visible = false
	result_tree.visible = true
	var cols: Array = r["cols"]
	var rows: Array = r["rows"]
	result_tree.columns = max(1, cols.size())
	for i in cols.size():
		result_tree.set_column_title(i, str(cols[i]))
		result_tree.set_column_title_alignment(i, HORIZONTAL_ALIGNMENT_LEFT)
		result_tree.set_column_expand(i, true)
		result_tree.set_column_clip_content(i, true)
	var root: TreeItem = result_tree.create_item()
	var n: int = min(rows.size(), 300)
	for ri in n:
		var it: TreeItem = result_tree.create_item(root)
		var row: Array = rows[ri]
		for ci in row.size():
			var v: Variant = row[ci]
			if v == null:
				it.set_text(ci, "NULL")
				it.set_custom_color(ci, Color(1, 1, 1, 0.3))
			elif v is float:
				var f: float = v
				it.set_text(ci, str(snappedf(f, 0.01)) if abs(f - round(f)) > 0.0001 else str(int(f)))
				it.set_custom_color(ci, Color("fcd34d"))
			elif v is int:
				it.set_text(ci, str(v))
				it.set_custom_color(ci, Color("fcd34d"))
			else:
				it.set_text(ci, str(v))
	var info: String = "%d linha%s" % [rows.size(), "" if rows.size() == 1 else "s"]
	if r.get("more", false):
		info = "mais de %d linhas (cortei)" % rows.size()
	if rows.size() > n:
		info += " (mostrando %d)" % n
	if r.has("ms"):
		info += " · %.1f ms" % float(r["ms"])
	result_info.text = (title + " · " if title != "" else "") + info


func deliver() -> void:
	if cur.is_empty() or cur["status"] != "aberto":
		return
	var res: Dictionary = day.deliver(cur, editor.text)
	if res.has("result"):
		_show_result(res["result"], "")
	feedback.visible = true
	var s: StyleBoxFlat
	if res["ok"]:
		s = UI._flat(Color(UI.GREEN, 0.16), 10)
		s.border_color = Color(UI.GREEN, 0.6)
		feedback_l.text = res["say"]
		feedback_l.add_theme_color_override("font_color", Color("bbf7d0"))
		next_b.visible = day.has_open()
		if float(res["paid"]) > 0:
			_fly_money(res["paid"])
		flash_rep(float(res.get("rep", 0)), "")
	else:
		s = UI._flat(Color(UI.RED, 0.14), 10)
		s.border_color = Color(UI.RED, 0.5)
		feedback_l.text = res["say"]
		feedback_l.add_theme_color_override("font_color", Color("fecaca"))
		UI.shake(center_panel)
	s.set_border_width_all(1)
	UI._pad(s, 14, 8)
	feedback.add_theme_stylebox_override("panel", s)
	UI.pop(feedback)
	refresh_cards_only()
	_update_view()


func _goto_next() -> void:
	for t in day.tasks:
		if t["status"] == "aberto":
			select(t)
			return


func _fly_money(v: float) -> void:
	var l: Label = UI.label("+" + G.money_str(v), 32, Color("86efac"), G.font_mono_bold)
	l.add_theme_color_override("font_outline_color", Color("052e16"))
	l.add_theme_constant_override("outline_size", 8)
	add_child(l)
	var start: Vector2 = deliver_b.global_position + Vector2(-20, -10)
	l.global_position = start
	var tw: Tween = l.create_tween().set_parallel()
	tw.tween_property(l, "global_position", money_l.global_position + Vector2(-10, 0), 0.9).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN)
	tw.tween_property(l, "scale", Vector2(0.6, 0.6), 0.9)
	tw.chain().tween_callback(func() -> void:
		l.queue_free()
		Sfx.play("cash")
		UI.pop(money_l))


func _unhandled_key_input(event: InputEvent) -> void:
	pass


func handle_key(ev: InputEventKey) -> bool:
	if not visible or not ev.pressed:
		return false
	if ev.keycode == KEY_ENTER or ev.keycode == KEY_KP_ENTER:
		if (ev.ctrl_pressed or ev.meta_pressed) and ev.shift_pressed:
			deliver()
			return true
		if ev.ctrl_pressed or ev.meta_pressed or ev.shift_pressed:
			run_query()
			return true
	if ev.keycode == KEY_F5:
		run_query()
		return true
	return false


func flash_rep(v: float, why: String) -> void:
	var l: Label = UI.label("%+d rep  %s" % [int(v), why], 20, Color("c4b5fd"), G.font_mono_bold)
	add_child(l)
	l.global_position = deliver_b.global_position + Vector2(-120, -40)
	var tw: Tween = l.create_tween().set_parallel()
	tw.tween_property(l, "global_position:y", l.global_position.y - 40, 1.2)
	tw.tween_property(l, "modulate:a", 0.0, 1.2).set_delay(0.6)
	tw.chain().tween_callback(l.queue_free)
