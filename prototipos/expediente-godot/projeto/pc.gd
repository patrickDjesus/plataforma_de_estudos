extends Control

# PontoOS: lista de pedidos, objetivo, tabelas, editor SQL e resultado.

const K = preload("res://uikit.gd")
const GBtn = preload("res://gbtn.gd")
const Bar = preload("res://bar.gd")
const Ic = preload("res://ic.gd")

const KW: Array = ["SELECT", "FROM", "WHERE", "AND", "ORDER BY", "DESC", "LIMIT", "COUNT(*)", "GROUP BY", "JOIN", "ON", "=", "'", ",", "*"]
const SQLK: Array = ["SELECT", "FROM", "WHERE", "AND", "OR", "NOT", "IN", "ORDER", "BY", "GROUP", "HAVING", "LIMIT", "JOIN", "LEFT", "INNER", "ON", "AS", "DESC", "ASC", "DISTINCT", "LIKE", "BETWEEN", "IS", "NULL", "WITH", "CASE", "WHEN", "THEN", "ELSE", "END", "UNION", "ALL", "OFFSET"]
const FN: Array = ["COUNT", "SUM", "AVG", "MIN", "MAX", "ROUND", "LOWER", "UPPER", "LENGTH", "COALESCE", "STRFTIME"]

var game = null
var body: BoxContainer
var side: VBoxContainer
var tasks_scroll: ScrollContainer
var tasks_list: BoxContainer
var goal: RichTextLabel
var kw: HFlowContainer
var sub: Label
var hint: Label
var code: CodeEdit
var code_style: StyleBoxFlat
var btn_run: GBtn
var btn_send: GBtn
var btn_next: GBtn
var verdict: PanelContainer
var verdict_lbl: Label
var verdict_style: StyleBoxFlat
var grid: GridContainer
var out_info: Label
var portrait: bool = false
var shake_t: float = 0.0
var code_x: float = 0.0

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_STOP
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var m: MarginContainer = MarginContainer.new()
	m.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	m.add_theme_constant_override("margin_top", 80)
	m.add_theme_constant_override("margin_left", 12)
	m.add_theme_constant_override("margin_right", 12)
	m.add_theme_constant_override("margin_bottom", 12)
	add_child(m)
	var frame: PanelContainer = PanelContainer.new()
	var fs: StyleBoxFlat = K.flat(Color(0.043, 0.07, 0.13, 0.97), 22, Color(0.3, 0.45, 0.7, 0.35), 2, 18)
	K.pad(fs, 16, 12, 16, 12)
	frame.add_theme_stylebox_override("panel", fs)
	m.add_child(frame)
	var v: VBoxContainer = VBoxContainer.new()
	v.add_theme_constant_override("separation", 10)
	frame.add_child(v)
	var hd: HBoxContainer = HBoxContainer.new()
	hd.add_theme_constant_override("separation", 12)
	v.add_child(hd)
	var logo: Ic = Ic.new()
	logo.make("table", Color.WHITE, 22.0)
	logo.with_bg(Color("60a5fa"), Color("1d4ed8"), 42.0)
	hd.add_child(logo)
	var ttl: Label = K.label("PontoOS", 28, Color.WHITE, true)
	ttl.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	hd.add_child(ttl)
	sub = K.label("Loja Ponto Azul, dados", 20, Color(0.6, 0.68, 0.8))
	sub.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	hd.add_child(sub)
	var sp: Control = Control.new()
	sp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hd.add_child(sp)
	var back: GBtn = GBtn.new()
	back.setup("Voltar pra mesa", Color("64748b"), Color("334155"), false, "back", 22)
	back.pressed.connect(_on_back)
	hd.add_child(back)
	body = BoxContainer.new()
	body.size_flags_vertical = Control.SIZE_EXPAND_FILL
	body.add_theme_constant_override("separation", 14)
	v.add_child(body)
	side = VBoxContainer.new()
	side.add_theme_constant_override("separation", 8)
	body.add_child(side)
	side.add_child(K.label("Pedidos", 22, Color(0.6, 0.72, 0.88), true))
	tasks_scroll = ScrollContainer.new()
	tasks_scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	side.add_child(tasks_scroll)
	tasks_list = BoxContainer.new()
	tasks_list.add_theme_constant_override("separation", 10)
	tasks_scroll.add_child(tasks_list)
	var work: VBoxContainer = VBoxContainer.new()
	work.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	work.size_flags_vertical = Control.SIZE_EXPAND_FILL
	work.add_theme_constant_override("separation", 10)
	body.add_child(work)
	var gp: PanelContainer = PanelContainer.new()
	gp.add_theme_stylebox_override("panel", K.pad(K.flat(Color(0.09, 0.14, 0.24), 14, Color(0.38, 0.65, 0.98, 0.35), 1), 14, 10, 14, 10))
	work.add_child(gp)
	goal = RichTextLabel.new()
	goal.bbcode_enabled = true
	goal.fit_content = true
	goal.scroll_active = false
	goal.add_theme_font_size_override("normal_font_size", 23)
	goal.add_theme_font_size_override("bold_font_size", 23)
	goal.add_theme_font_override("bold_font", K.bold())
	goal.add_theme_color_override("default_color", Color(0.92, 0.94, 0.98))
	gp.add_child(goal)
	var chips: HFlowContainer = HFlowContainer.new()
	chips.add_theme_constant_override("h_separation", 8)
	chips.add_theme_constant_override("v_separation", 8)
	work.add_child(chips)
	var tl: Label = K.label("Tabelas:", 20, Color(0.6, 0.68, 0.8))
	tl.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	chips.add_child(tl)
	var cols: Dictionary = {"clientes": "id, nome, cidade, uf", "produtos": "id, nome, categoria, preco", "pedidos": "id, cliente_id, data, status", "itens": "pedido_id, produto_id, qtd"}
	for tn in cols.keys():
		var cb: GBtn = GBtn.new()
		cb.setup(tn, Color("3b4a63"), Color("1e293b"), false, "table", 20)
		cb.radius = 12.0
		cb.tooltip_text = tn + "(" + str(cols[tn]) + ")"
		cb.pressed.connect(_on_table.bind(str(tn)))
		chips.add_child(cb)
	var schema: Label = K.label("clientes(id, nome, cidade, uf)   produtos(id, nome, categoria, preco)   pedidos(id, cliente_id, data, status)   itens(pedido_id, produto_id, qtd)", 18, Color(0.55, 0.63, 0.75))
	schema.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	schema.custom_minimum_size = Vector2(200, 0)
	work.add_child(schema)
	kw = HFlowContainer.new()
	kw.add_theme_constant_override("h_separation", 6)
	kw.add_theme_constant_override("v_separation", 6)
	work.add_child(kw)
	for k in KW:
		var kb: GBtn = GBtn.new()
		kb.setup(str(k), Color("334155"), Color("0f172a"), false, "", 20)
		kb.radius = 10.0
		kb.pressed.connect(_ins.bind(str(k)))
		kw.add_child(kb)
	code = CodeEdit.new()
	code.size_flags_vertical = Control.SIZE_EXPAND_FILL
	code.size_flags_stretch_ratio = 1.3
	code.custom_minimum_size = Vector2(0, 150)
	code.add_theme_font_size_override("font_size", 24)
	code.placeholder_text = "Escreva o SQL aqui. Ex.: SELECT nome FROM clientes"
	code.gutters_draw_line_numbers = true
	code.wrap_mode = TextEdit.LINE_WRAPPING_BOUNDARY
	code.auto_brace_completion_enabled = true
	code_style = K.flat(Color(0.025, 0.04, 0.075), 14, Color(0.22, 0.32, 0.48), 2)
	K.pad(code_style, 10, 10, 10, 10)
	code.add_theme_stylebox_override("normal", code_style)
	code.add_theme_stylebox_override("focus", code_style)
	code.add_theme_color_override("font_color", Color(0.88, 0.92, 0.98))
	code.add_theme_color_override("font_placeholder_color", Color(0.45, 0.52, 0.64))
	code.add_theme_color_override("current_line_color", Color(1, 1, 1, 0.04))
	code.add_theme_color_override("caret_color", Color("fbbf24"))
	code.add_theme_color_override("line_number_color", Color(0.38, 0.46, 0.58))
	var hl: CodeHighlighter = CodeHighlighter.new()
	hl.number_color = Color("f9a8d4")
	hl.symbol_color = Color("94a3b8")
	hl.function_color = Color("67e8f9")
	hl.member_variable_color = Color(0.88, 0.92, 0.98)
	for w in SQLK:
		hl.add_keyword_color(str(w), Color("60a5fa"))
		hl.add_keyword_color(str(w).to_lower(), Color("60a5fa"))
	for f in FN:
		hl.add_keyword_color(str(f), Color("67e8f9"))
		hl.add_keyword_color(str(f).to_lower(), Color("67e8f9"))
	hl.add_color_region("'", "'", Color("86efac"), false)
	hl.add_color_region("--", "", Color(0.45, 0.52, 0.62), true)
	code.syntax_highlighter = hl
	work.add_child(code)
	var br: HBoxContainer = HBoxContainer.new()
	br.add_theme_constant_override("separation", 12)
	work.add_child(br)
	btn_run = GBtn.new()
	btn_run.setup("Rodar", Color("60a5fa"), Color("1d4ed8"), false, "play", 24)
	btn_run.pressed.connect(_on_run)
	br.add_child(btn_run)
	btn_send = GBtn.new()
	btn_send.setup("Entregar", Color("fde047"), Color("f59e0b"), true, "send", 24)
	btn_send.pressed.connect(_on_send)
	br.add_child(btn_send)
	hint = K.label("Shift+Enter roda, Ctrl+Enter entrega", 18, Color(0.5, 0.58, 0.7))
	hint.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	br.add_child(hint)
	var sp2: Control = Control.new()
	sp2.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	br.add_child(sp2)
	btn_next = GBtn.new()
	btn_next.setup("Próximo pedido", Color("4ade80"), Color("15803d"), false, "play", 22)
	btn_next.pressed.connect(_on_next)
	btn_next.visible = false
	br.add_child(btn_next)
	var op: PanelContainer = PanelContainer.new()
	op.size_flags_vertical = Control.SIZE_EXPAND_FILL
	op.add_theme_stylebox_override("panel", K.pad(K.flat(Color(0.03, 0.05, 0.09), 14, Color(1, 1, 1, 0.06), 1), 12, 10, 12, 10))
	work.add_child(op)
	var ov: VBoxContainer = VBoxContainer.new()
	ov.add_theme_constant_override("separation", 8)
	op.add_child(ov)
	verdict = PanelContainer.new()
	verdict_style = K.flat(Color(0.05, 0.3, 0.18), 12, Color("4ade80"), 2)
	K.pad(verdict_style, 14, 8, 14, 8)
	verdict.add_theme_stylebox_override("panel", verdict_style)
	verdict_lbl = K.label("", 22, Color.WHITE, true)
	verdict_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	verdict_lbl.custom_minimum_size = Vector2(200, 0)
	verdict.add_child(verdict_lbl)
	verdict.visible = false
	ov.add_child(verdict)
	var sc: ScrollContainer = ScrollContainer.new()
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.custom_minimum_size = Vector2(0, 90)
	ov.add_child(sc)
	grid = GridContainer.new()
	grid.add_theme_constant_override("h_separation", 22)
	grid.add_theme_constant_override("v_separation", 4)
	sc.add_child(grid)
	out_info = K.label("Rode o SQL para ver o resultado aqui.", 18, Color(0.5, 0.58, 0.7))
	ov.add_child(out_info)
	set_portrait(false)

func set_portrait(p: bool) -> void:
	portrait = p
	body.vertical = p
	side.custom_minimum_size = Vector2(0, 0) if p else Vector2(330, 0)
	side.size_flags_vertical = Control.SIZE_FILL if p else Control.SIZE_EXPAND_FILL
	tasks_scroll.custom_minimum_size = Vector2(0, 150) if p else Vector2(0, 0)
	tasks_scroll.size_flags_vertical = Control.SIZE_FILL if p else Control.SIZE_EXPAND_FILL
	tasks_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_AUTO if p else ScrollContainer.SCROLL_MODE_DISABLED
	tasks_scroll.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED if p else ScrollContainer.SCROLL_MODE_AUTO
	tasks_list.vertical = not p
	kw.visible = p
	sub.visible = not p
	hint.visible = not p
	code.custom_minimum_size = Vector2(0, 300 if p else 150)
	if game != null:
		render_tasks()

func _on_back() -> void:
	game.close_pc()

func _on_table(tn: String) -> void:
	game.peek_table(tn)

func _on_run() -> void:
	game.run_sql(code.text)

func _on_send() -> void:
	game.deliver_sql(code.text)

func _on_next() -> void:
	game.select_next()

func _ins(t: String) -> void:
	code.insert_text_at_caret(t + " ")
	code.grab_focus()

func _input(e: InputEvent) -> void:
	if not visible:
		return
	if e is InputEventKey:
		var k: InputEventKey = e
		if k.pressed and not k.echo and (k.keycode == KEY_ENTER or k.keycode == KEY_KP_ENTER):
			if k.ctrl_pressed or k.meta_pressed:
				get_viewport().set_input_as_handled()
				game.deliver_sql(code.text)
			elif k.shift_pressed:
				get_viewport().set_input_as_handled()
				game.run_sql(code.text)

func _process(dt: float) -> void:
	if shake_t > 0.0:
		shake_t -= dt
		code.position.x = code_x + sin(shake_t * 70.0) * 12.0 * clampf(shake_t * 2.5, 0.0, 1.0)
		if shake_t <= 0.0:
			code.position.x = code_x
			code_style.border_color = Color(0.22, 0.32, 0.48)

func shake() -> void:
	if shake_t <= 0.0:
		code_x = code.position.x
	shake_t = 0.45
	code_style.border_color = Color("f43f5e")

func _late_text(mins: int) -> String:
	if mins >= 60:
		return "Atrasado há " + str(mins / 60) + " h"
	return "Atrasado há " + str(maxi(1, mins)) + " min"

func render_tasks() -> void:
	for c in tasks_list.get_children():
		c.queue_free()
	var tasks: Array = game.tasks
	if tasks.is_empty():
		tasks_list.add_child(K.wrap(K.label("Nenhum pedido ainda. Volte pra mesa e espere alguém aparecer.", 20, Color(0.55, 0.63, 0.75)), 290.0))
		return
	for tk in tasks:
		tasks_list.add_child(_card(tk))

func _card(tk: Dictionary) -> Control:
	var sel: bool = int(tk["id"]) == int(game.sel)
	var pc: Dictionary = game.P[tk["de"]]
	var col: Color = pc["shirt"]
	var p: PanelContainer = PanelContainer.new()
	var bg: Color = Color(0.13, 0.2, 0.33) if sel else Color(0.07, 0.11, 0.19)
	var st: StyleBoxFlat = K.flat(bg, 14, col.lightened(0.2) if sel else Color(1, 1, 1, 0.08), 2)
	st.border_width_left = 7
	st.border_color = col.lightened(0.2) if sel else col.darkened(0.2)
	K.pad(st, 16, 10, 12, 10)
	p.add_theme_stylebox_override("panel", st)
	p.custom_minimum_size = Vector2(300 if portrait else 290, 0)
	p.mouse_filter = Control.MOUSE_FILTER_STOP
	p.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	var v: VBoxContainer = VBoxContainer.new()
	v.add_theme_constant_override("separation", 4)
	p.add_child(v)
	v.add_child(K.label(str(tk["de"]) + "  " + str(pc["cargo"]), 21, col.lightened(0.45), true))
	var fala: String = tk["fala"]
	if fala.length() > 70:
		fala = fala.substr(0, 68) + "..."
	v.add_child(K.wrap(K.label(fala, 20, Color(0.85, 0.88, 0.94)), 250.0))
	var t: int = game.t
	var line: String = "Até " + game.hhmm(int(tk["due"]))
	var lc: Color = Color(0.6, 0.68, 0.8)
	if tk["st"] == "ok":
		line = "Entregue  +R$ " + str(tk["pay"])
		lc = Color("4ade80")
	elif bool(tk["late"]):
		line = _late_text(t - int(tk["due"]))
		lc = Color("fb7185")
	v.add_child(K.label(line, 19, lc, true))
	if tk["st"] != "ok":
		var b: Bar = Bar.new()
		b.custom_minimum_size = Vector2(0, 8)
		var total: float = maxf(1.0, float(int(tk["due"]) - int(tk["got"])))
		var k: float = clampf(float(int(tk["due"]) - t) / total, 0.0, 1.0)
		if bool(tk["late"]):
			b.set_value(1.0, Color("fb7185"), Color("be123c"))
		elif k < 0.12:
			b.set_value(k, Color("fb7185"), Color("e11d48"))
		elif k < 0.3:
			b.set_value(k, Color("fde047"), Color("f59e0b"))
		else:
			b.set_value(k, Color("5eead4"), Color("0d9488"))
		v.add_child(b)
	p.gui_input.connect(_card_input.bind(int(tk["id"])))
	return p

func _card_input(e: InputEvent, tid: int) -> void:
	if e is InputEventMouseButton:
		var mb: InputEventMouseButton = e
		if mb.pressed and mb.button_index == MOUSE_BUTTON_LEFT:
			game.select_task(tid)

func render_goal() -> void:
	var tk: Dictionary = game.cur_task()
	if tk.is_empty():
		goal.text = "Escolha um pedido."
		btn_send.set_enabled(false)
		return
	var pc: Dictionary = game.P[tk["de"]]
	var col: Color = pc["shirt"]
	var s: String = "[b][color=#" + col.lightened(0.45).to_html(false) + "]" + str(tk["de"]) + ":[/color][/b] " + str(tk["fala"])
	for n in tk["notes"]:
		s += "\n[b][color=#fca5a5]Mudança:[/color][/b] [color=#fecaca]" + str(n) + "[/color]"
	goal.text = s
	btn_send.set_enabled(tk["st"] != "ok")

func load_task(tk: Dictionary) -> void:
	code.text = str(tk.get("draft", ""))
	verdict.visible = false
	btn_next.visible = false
	_clear_grid()
	out_info.text = "Rode o SQL para ver o resultado aqui."
	var r: Dictionary = tk.get("res", {})
	if str(tk.get("vkind", "")) != "":
		show_verdict(str(tk["verd"]), str(tk["vkind"]), r, false)
	elif not r.is_empty():
		show_run(r, "")
	render_goal()
	render_tasks()

func _clear_grid() -> void:
	for c in grid.get_children():
		c.queue_free()

func _fmt(v: Variant) -> String:
	if v == null:
		return "NULL"
	if v is float:
		var f: float = v
		if is_equal_approx(f, roundf(f)):
			return str(int(roundf(f)))
		return String.num(f, 2)
	return str(v)

func show_table(r: Dictionary) -> void:
	_clear_grid()
	var cols: Array = r.get("cols", [])
	var rows: Array = r.get("rows", [])
	if cols.is_empty():
		out_info.text = "Sem resultado."
		return
	grid.columns = cols.size()
	for c in cols:
		grid.add_child(K.label(str(c), 20, Color("5eead4"), true))
	var n: int = mini(rows.size(), 60)
	for i in range(n):
		var row: Array = rows[i]
		for val in row:
			grid.add_child(K.label(_fmt(val), 20, Color(0.88, 0.91, 0.96) if i % 2 == 0 else Color(0.74, 0.79, 0.88)))
	var info: String = str(rows.size()) + " linha(s)"
	if rows.size() > 60:
		info += ", mostrando 60"
	out_info.text = info

func show_run(r: Dictionary, title: String) -> void:
	btn_next.visible = false
	if not bool(r.get("ok", false)):
		_set_verdict("Erro no SQL: " + str(r.get("err", "?")), "bad")
		_clear_grid()
		out_info.text = ""
		return
	if title != "":
		_set_verdict(title, "info")
	else:
		verdict.visible = false
	show_table(r)

func _set_verdict(msg: String, kind: String) -> void:
	verdict.visible = true
	verdict_lbl.text = msg
	if kind == "ok":
		verdict_style.bg_color = Color(0.04, 0.3, 0.17)
		verdict_style.border_color = Color("4ade80")
	elif kind == "bad":
		verdict_style.bg_color = Color(0.36, 0.06, 0.1)
		verdict_style.border_color = Color("fb7185")
	else:
		verdict_style.bg_color = Color(0.09, 0.14, 0.24)
		verdict_style.border_color = Color("60a5fa")

func show_verdict(msg: String, kind: String, r: Dictionary, has_next: bool) -> void:
	_set_verdict(msg, kind)
	btn_next.visible = has_next and kind == "ok"
	if r.has("cols"):
		show_table(r)
	else:
		_clear_grid()
