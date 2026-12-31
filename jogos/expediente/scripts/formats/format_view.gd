class_name FormatView
extends VBoxContainer
## Tela dos formatos rápidos (prever, revisar, montar, lacunas) que substitui o editor no PC.
## Também cuida dos extras do pedido (esperado: N linhas, aviso do lint, "Travei", linhas a mais pintadas).
## Engates no pc.gd: FormatView.sync(self) no _update_view, after_run, after_deliver e key.

const INK: Color = Color("e2e8f0")
const CODE_BG: Color = Color("0a0d14")

var pc: PCScreen
var t: Dictionary
var fb: PanelContainer
var fb_l: Label
var next_b: Button
var res_tree: Tree
var res_info: Label
var _picks: Array = []
var _placed: Array = []
var _misses: int = 0
var _line_ok: bool = false
var _editor: CodeEdit
var _cards: Array = []
var _body: VBoxContainer
var _placed_box: VBoxContainer


# ================================================================ engates (static)

static func is_view_kind(task: Dictionary) -> bool:
	return not task.is_empty() and Formats.VIEW_KINDS.has(str(task.get("kind", "")))


static func _split_of(p: PCScreen) -> Control:
	return p.ed_split


## [integração] Encaixe no PC novo (DadOS): a tela do formato e a cena do JOIN cobrem a área do editor (`ed_stack`).
static func sync(p: PCScreen) -> void:
	if p.ed_stack == null:
		return
	var cur: Dictionary = p.cur
	var stack: Control = p.ed_stack
	var fv: FormatView = stack.get_node_or_null("FormatView") as FormatView
	var js: Control = stack.get_node_or_null("JoinScene") as Control
	var open: bool = not cur.is_empty() and str(cur.get("status", "")) != "futuro"
	var show_fmt: bool = open and is_view_kind(cur)
	var show_join: bool = open and str(cur.get("status", "")) == "aberto" and cur.get("join_scene", false) and not cur.get("join_done", false)
	if fv != null and (not show_fmt or int(fv.t.get("uid", -1)) != int(cur.get("uid", -2))):
		stack.remove_child(fv)
		fv.queue_free()
		fv = null
	if js != null and (not show_join or int(js.get_meta("uid", -1)) != int(cur.get("uid", -2))):
		stack.remove_child(js)
		js.queue_free()
		js = null
	if show_fmt and fv == null:
		fv = FormatView.new()
		fv.name = "FormatView"
		fv.setup(p, cur)
		fv.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		stack.add_child(fv)
	if show_join and js == null:
		js = JoinScene.make(p, cur)
		if js != null:
			js.name = "JoinScene"
			js.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
			stack.add_child(js)
		else:
			cur["join_done"] = true
	var covered: bool = show_fmt or (show_join and js != null)
	p.ed_split.visible = not covered and p.format_view == null
	if p.format_view == null:
		p.run_b.visible = not covered
		p.fmt_b.visible = not covered
		p.hist_b.visible = not covered
	if show_fmt:
		p.deliver_b.visible = false
	_extras(p)


## Faixa embaixo da barra do editor: esperado, aviso, "Travei", selos.
static func _extras(p: PCScreen) -> void:
	if p.ed_stack == null:
		return
	var host: Control = p.ed_stack.get_parent() as Control
	var bar: HBoxContainer = host.get_node_or_null("LevaAInfo") as HBoxContainer
	if bar == null:
		bar = UI.hbox(10)
		bar.name = "LevaAInfo"
		var v: VBoxContainer = UI.vbox(2)
		v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var seals: HFlowContainer = HFlowContainer.new()
		seals.name = "Selos"
		seals.add_theme_constant_override("h_separation", 6)
		v.add_child(seals)
		var exp_l: Label = UI.wrap_label("", 15, Color("93c5fd"), G.font_mono)
		exp_l.name = "Exp"
		v.add_child(exp_l)
		var warn: Label = UI.wrap_label("", 15, Color("fcd34d"))
		warn.name = "Warn"
		v.add_child(warn)
		var step: Label = UI.wrap_label("", 16, Color("a7f3d0"))
		step.name = "Step"
		v.add_child(step)
		bar.add_child(v)
		var tb: Button = UI.os_button("Travei", Color("0f766e"), func() -> void: _travei(p), 15)
		tb.name = "Travei"
		tb.tooltip_text = "Mostra o próximo passo. Grátis nos 2 primeiros dias do conceito."
		bar.add_child(tb)
		host.add_child(bar)
		host.move_child(bar, p.ed_stack.get_index())
	var cur: Dictionary = p.cur
	var open: bool = not cur.is_empty() and str(cur.get("status", "")) == "aberto"
	bar.visible = open
	if not open:
		return
	var vb: Control = bar.get_child(0)
	var exp_l2: Label = vb.get_node("Exp")
	var kind: String = str(cur.get("kind", "write"))
	exp_l2.text = "" if kind == "prever" else Check.expected_line(cur, p.day.sql)
	exp_l2.visible = false  # [integração] o painel de Pedidos já mostra o esperado
	var st: Label = vb.get_node("Step")
	st.text = str(cur.get("step_txt", ""))
	st.visible = st.text != ""
	var w: Label = vb.get_node("Warn")
	w.text = str(cur.get("warn_txt", ""))
	w.visible = w.text != ""
	var tb2: Button = bar.get_node("Travei")
	var main: String = str(cur.get("main", Concepts.canon(str(cur.get("concept", "")), str(cur.get("sol", "")))))
	tb2.visible = kind in ["write", "finish", "fix", "revisar"] and Mastery.travei_free(main) and not cur.get("exam", false)
	# selos
	var seals2: HFlowContainer = vb.get_node("Selos")
	for c in seals2.get_children():
		c.queue_free()
	var add: Array = []
	if cur.get("review", false):
		add.append(["Revisão +15%", Color("fbbf24")])
	if cur.get("exam", false):
		add.append(["Prova", Color("f472b6")])
	var fmt: String = str(cur.get("fmt", ""))
	if fmt != "" and Formats.LABEL.has(fmt):
		add.append([Formats.LABEL[fmt], Formats.COLOR[fmt]])
	if int(cur.get("scaffold", 0)) == 1:
		add.append(["1ª vez", Color("a78bfa")])
	for tag in Concepts.tags_of(cur).slice(0, 1 if add.size() > 0 else 2):
		add.append([Concepts.cname(str(tag)), Mastery.COLORS[Mastery.state(str(tag))]])
	for a in add:
		seals2.add_child(UI.px_chip(str(a[0]), a[1], 13))
	seals2.visible = not add.is_empty()


static func _travei(p: PCScreen) -> void:
	var cur: Dictionary = p.cur
	if cur.is_empty():
		return
	var text: String = p.editor.text
	var fv: FormatView = p.ed_stack.get_node_or_null("FormatView") as FormatView
	if fv != null and fv._editor != null:
		text = fv._editor.text
	cur["step_txt"] = Check.next_step(str(cur["sol"]), text) + "  (grátis)"
	cur["travei"] = int(cur.get("travei", 0)) + 1
	Sfx.play("notify")
	_extras(p)


## Depois de Rodar: avisos do lint (âmbar, não bloqueia).
static func after_run(p: PCScreen, r: Dictionary) -> void:
	var cur: Dictionary = p.cur
	if cur.is_empty() or str(cur.get("status", "")) != "aberto":
		return
	var lint: Array = SqlLint.check(p.editor.text, r, {}, p.day.sql) if r.get("ok", false) else []
	var msgs: PackedStringArray = []
	for l in lint:
		msgs.append("Atenção: " + str(l["msg"]))
	cur["warn_txt"] = "\n".join(msgs)
	cur.erase("step_txt")
	_extras(p)


## Depois de entregar (editor normal): pinta as linhas a mais e mostra coluna por coluna.
static func after_deliver(p: PCScreen, res: Dictionary) -> void:
	var cur: Dictionary = p.cur
	if res.get("ok", false) or cur.is_empty():
		cur["warn_txt"] = ""
		_extras(p)
		return
	var det: Dictionary = cur.get("detail", {})
	if p.result != null and p.result.tree != null:
		paint(p.result.tree, det)
	var got: Dictionary = res.get("result", {})
	cur["warn_txt"] = Check.columns_line(det, got)
	_extras(p)


static func paint(tree: Tree, det: Dictionary) -> void:
	var extra: Array = det.get("extra_rows", [])
	if extra.is_empty() or tree.get_root() == null:
		return
	var items: Array = tree.get_root().get_children()
	for i in extra:
		if int(i) < items.size():
			var it: TreeItem = items[int(i)]
			for c in tree.columns:
				it.set_custom_bg_color(c, Color(0.94, 0.27, 0.27, 0.28))


static func key(p: PCScreen, ev: InputEventKey) -> bool:
	if not is_view_kind(p.cur) or str(p.cur.get("kind", "")) != "prever":
		return false
	var fv: FormatView = p.ed_stack.get_node_or_null("FormatView") as FormatView
	if fv == null:
		return false
	var k: int = int(ev.keycode) - int(KEY_1)
	if k >= 0 and k < 4 and not ev.ctrl_pressed:
		fv._choose(k)
		return true
	return false


# ================================================================ tela

func setup(p: PCScreen, task: Dictionary) -> void:
	pc = p
	t = task
	size_flags_vertical = Control.SIZE_EXPAND_FILL
	size_flags_horizontal = Control.SIZE_EXPAND_FILL
	add_theme_constant_override("separation", 10)
	var sc: ScrollContainer = ScrollContainer.new()
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	_body = UI.vbox(10)
	_body.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sc.add_child(_body)
	add_child(sc)
	match str(t["kind"]):
		"prever":
			_build_prever()
		"revisar":
			_build_revisar()
		"montar":
			_build_montar()
		"lacunas":
			_build_lacunas()
	# rodapé: retorno + próximo
	var row: HBoxContainer = UI.hbox(10)
	fb = PanelContainer.new()
	fb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	fb.visible = false
	fb_l = UI.wrap_label("", 16)
	fb.add_child(fb_l)
	row.add_child(fb)
	next_b = UI.action("Próximo pedido", UI.BLUE, func() -> void: pc._goto_next(), false, 16)
	next_b.visible = false
	row.add_child(next_b)
	add_child(row)
	if str(t.get("status", "")) == "entregue":
		_show_fb(true, "Entregue.")


func _code_panel(code: String, size: int = 17) -> PanelContainer:
	var p: PanelContainer = PanelContainer.new()
	var s: StyleBoxFlat = UI._flat(CODE_BG, 10)
	s.border_color = Color(1, 1, 1, 0.08)
	s.set_border_width_all(1)
	UI._pad(s, 14, 10)
	p.add_theme_stylebox_override("panel", s)
	var l: Label = UI.wrap_label(code, size, INK, G.font_mono)
	p.add_child(l)
	return p


func _section(txt: String) -> Label:
	return UI.label(txt, 13, UI.MUTED, G.font_bold)


func _make_tree(h: int) -> Tree:
	var tr: Tree = Tree.new()
	tr.custom_minimum_size.y = h
	tr.size_flags_vertical = Control.SIZE_EXPAND_FILL
	tr.hide_root = true
	tr.column_titles_visible = true
	tr.add_theme_stylebox_override("panel", UI._flat(Color(0, 0, 0, 0.3), 10))
	tr.add_theme_font_override("font", G.font_mono)
	tr.add_theme_font_size_override("font_size", 14)
	return tr


static func fill_tree(tr: Tree, r: Dictionary, max_rows: int = 200) -> void:
	tr.clear()
	if not r.get("ok", false):
		return
	var cols: Array = r["cols"]
	tr.columns = max(1, cols.size())
	for i in cols.size():
		tr.set_column_title(i, str(cols[i]))
		tr.set_column_title_alignment(i, HORIZONTAL_ALIGNMENT_LEFT)
		tr.set_column_expand(i, true)
		tr.set_column_clip_content(i, true)
	var root: TreeItem = tr.create_item()
	for row in (r["rows"] as Array).slice(0, max_rows):
		var it: TreeItem = tr.create_item(root)
		for ci in (row as Array).size():
			it.set_text(ci, cell_txt(row[ci]))


static func cell_txt(v: Variant) -> String:
	if v == null:
		return "NULL"
	if v is float:
		var f: float = v
		return str(snappedf(f, 0.01)) if abs(f - round(f)) > 0.0001 else str(int(f))
	return str(v)


func _result_area() -> void:
	var rh: HBoxContainer = UI.hbox(10)
	rh.add_child(_section("RESULTADO"))
	res_info = UI.label("", 13, UI.MUTED)
	rh.add_child(res_info)
	_body.add_child(rh)
	res_tree = _make_tree(170)
	_body.add_child(res_tree)


func _run_text(sql_text: String) -> void:
	var r: Dictionary = pc.day.sql.run(sql_text)
	if not r.get("ok", false):
		res_tree.clear()
		res_info.text = str(r.get("err", ""))
		res_info.add_theme_color_override("font_color", Color("fca5a5"))
		Sfx.play("error", 1.3)
		return
	res_info.remove_theme_color_override("font_color")
	fill_tree(res_tree, r)
	res_info.text = "%d linha%s" % [(r["rows"] as Array).size(), "" if (r["rows"] as Array).size() == 1 else "s"]
	Sfx.play("key", 0.8)


func _deliver(answer: String) -> void:
	if str(t.get("status", "")) != "aberto":
		return
	var res: Dictionary = pc.day.deliver(t, answer)
	if res.get("ok", false):
		_show_fb(true, str(res.get("say", "")))
		next_b.visible = pc.day.has_open()
		if float(res.get("paid", 0.0)) > 0.0:
			pc._fly_money(float(res["paid"]))
		pc.flash_rep(float(res.get("rep", 0)), "")
	else:
		_show_fb(false, str(res.get("say", "")))
		UI.shake(self)
		if res.has("result") and res_tree != null and (res["result"] as Dictionary).get("ok", false):
			fill_tree(res_tree, res["result"])
			paint(res_tree, t.get("detail", {}))
	pc.refresh_cards_only()
	if str(t["kind"]) == "prever":
		_refresh_cards()


func _show_fb(good: bool, txt: String) -> void:
	fb.visible = true
	var s: StyleBoxFlat = UI._flat(Color(UI.GREEN, 0.16) if good else Color(UI.RED, 0.14), 10)
	s.border_color = Color(UI.GREEN, 0.6) if good else Color(UI.RED, 0.5)
	s.set_border_width_all(1)
	UI._pad(s, 14, 8)
	fb.add_theme_stylebox_override("panel", s)
	fb_l.text = txt
	fb_l.add_theme_color_override("font_color", Color("bbf7d0") if good else Color("fecaca"))
	UI.pop(fb)


# ---------------------------------------------------------------- prever

func _build_prever() -> void:
	_body.add_child(_section("O SQL"))
	_body.add_child(_code_panel(str(t["given"])))
	_body.add_child(_section("QUAL SAI? (clique ou teclas 1 a %d)" % (t["choices"] as Array).size()))
	var grid: GridContainer = GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 12)
	grid.add_theme_constant_override("v_separation", 12)
	grid.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_cards.clear()
	for i in (t["choices"] as Array).size():
		var card: Button = _choice_card(i, t["choices"][i])
		grid.add_child(card)
		_cards.append(card)
	_body.add_child(grid)
	_refresh_cards()


func _choice_card(i: int, ch: Dictionary) -> Button:
	var b: Button = Button.new()
	b.focus_mode = Control.FOCUS_NONE
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	var v: VBoxContainer = UI.vbox(4)
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	v.offset_left = 12
	v.offset_top = 10
	v.offset_right = -12
	v.offset_bottom = -10
	var rows: Array = ch["rows"]
	var cols: Array = ch["cols"]
	v.add_child(UI.label("%d)  %d linha%s" % [i + 1, rows.size(), "" if rows.size() == 1 else "s"], 14, Color("93c5fd"), G.font_bold))
	var g: GridContainer = GridContainer.new()
	var nc: int = mini(cols.size(), 4)
	g.columns = max(1, nc)
	g.add_theme_constant_override("h_separation", 14)
	g.mouse_filter = Control.MOUSE_FILTER_IGNORE
	for c in nc:
		var hl: Label = UI.label(str(cols[c]).left(14), 13, UI.MUTED, G.font_mono_bold)
		hl.mouse_filter = Control.MOUSE_FILTER_IGNORE
		g.add_child(hl)
	for r in rows.slice(0, 5):
		for c in nc:
			var cl: Label = UI.label(cell_txt(r[c]).left(16), 14, INK, G.font_mono)
			cl.mouse_filter = Control.MOUSE_FILTER_IGNORE
			g.add_child(cl)
	v.add_child(g)
	if rows.size() > 5:
		v.add_child(UI.label("e mais %d" % (rows.size() - 5), 12, UI.MUTED))
	if cols.size() > 4:
		v.add_child(UI.label("+%d coluna%s" % [cols.size() - 4, "" if cols.size() == 5 else "s"], 12, UI.MUTED))
	b.add_child(v)
	b.custom_minimum_size = Vector2(0, 40 + 22 * (mini(rows.size(), 5) + 1) + (18 if rows.size() > 5 else 0))
	b.pressed.connect(func() -> void: _choose(i))
	return b


func _refresh_cards() -> void:
	var outs: Array = t.get("out", [])
	for i in _cards.size():
		var b: Button = _cards[i]
		var done: bool = str(t.get("status", "")) == "entregue"
		var right: bool = done and i == int(t["answer"])
		var gone: bool = outs.has(i)
		var s: StyleBoxFlat = UI._flat(Color(1, 1, 1, 0.05), 12)
		s.border_color = Color(UI.GREEN, 0.9) if right else (Color(UI.RED, 0.5) if gone else Color(1, 1, 1, 0.1))
		s.set_border_width_all(2 if right or gone else 1)
		b.add_theme_stylebox_override("normal", s)
		var hv: StyleBoxFlat = s.duplicate()
		hv.bg_color = Color(1, 1, 1, 0.1)
		b.add_theme_stylebox_override("hover", hv)
		b.add_theme_stylebox_override("pressed", hv)
		b.disabled = gone or done
		b.modulate = Color(1, 1, 1, 0.45) if gone else Color.WHITE


func _choose(i: int) -> void:
	if i < 0 or i >= _cards.size() or (t.get("out", []) as Array).has(i):
		return
	Sfx.play("click")
	_deliver(str(i))


# ---------------------------------------------------------------- revisar

func _build_revisar() -> void:
	_body.add_child(_section("1. CLIQUE NA LINHA COM O ERRO"))
	var lines: PackedStringArray = str(t["given"]).split("\n")
	var lv: VBoxContainer = UI.vbox(2)
	lv.name = "Lines"
	for i in lines.size():
		var b: Button = Button.new()
		b.text = "%2d   %s" % [i + 1, lines[i]]
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.focus_mode = Control.FOCUS_NONE
		b.add_theme_font_override("font", G.font_mono)
		b.add_theme_font_size_override("font_size", 16)
		b.add_theme_stylebox_override("normal", UI._flat(CODE_BG, 6))
		b.add_theme_stylebox_override("hover", UI._flat(Color("1e293b"), 6))
		b.add_theme_stylebox_override("pressed", UI._flat(Color("1e293b"), 6))
		var n: int = i + 1
		b.pressed.connect(func() -> void: _pick_line(n))
		lv.add_child(b)
	_body.add_child(lv)
	var hint: Label = UI.wrap_label("", 15, Color("fcd34d"))
	hint.name = "LineHint"
	_body.add_child(hint)
	var fixbox: VBoxContainer = UI.vbox(8)
	fixbox.name = "Fix"
	fixbox.visible = false
	fixbox.add_child(_section("2. CONSERTE E ENTREGUE"))
	_editor = _mini_editor(str(t.get("sql", t["given"])))
	fixbox.add_child(_editor)
	var row: HBoxContainer = UI.hbox(10)
	row.add_child(UI.action("Rodar", Color("334155"), func() -> void: _run_text(_editor.text), false, 16))
	row.add_child(UI.spacer())
	row.add_child(UI.action("Entregar", Color("16a34a"), func() -> void: _deliver("L:%d\n%s" % [int(t["bug_line"]), _editor.text]), false, 16))
	fixbox.add_child(row)
	_body.add_child(fixbox)
	_result_area()
	if t.get("line_done", false):
		_open_fix()


func _mini_editor(txt: String) -> CodeEdit:
	var e: CodeEdit = CodeEdit.new()
	e.custom_minimum_size.y = 150
	e.add_theme_font_override("font", G.font_mono)
	e.add_theme_font_size_override("font_size", 17)
	e.gutters_draw_line_numbers = true
	e.text = txt
	var bg: StyleBoxFlat = UI._flat(CODE_BG, 10)
	UI._pad(bg, 10, 8)
	e.add_theme_stylebox_override("normal", bg)
	e.add_theme_stylebox_override("focus", bg)
	e.add_theme_color_override("font_color", INK)
	e.text_changed.connect(func() -> void: t["sql"] = e.text)
	return e


func _pick_line(n: int) -> void:
	if t.get("line_done", false):
		return
	var lv: VBoxContainer = _body.get_node("Lines")
	var hint: Label = _body.get_node("LineHint")
	var b: Button = lv.get_child(n - 1)
	if n == int(t["bug_line"]):
		Sfx.play("ok", 1.3)
		b.add_theme_stylebox_override("normal", UI._flat(Color(UI.GREEN, 0.3), 6))
		t["line_first"] = _misses == 0
		hint.text = "Achou! O erro: quem escreveu " + str(t.get("bug_why", ""))
		hint.add_theme_color_override("font_color", Color("86efac"))
		_open_fix()
	else:
		_misses += 1
		Sfx.play("error", 1.2)
		UI.shake(b)
		b.add_theme_stylebox_override("normal", UI._flat(Color(UI.RED, 0.2), 6))
		if _misses >= 2:
			t["line_first"] = false
			(lv.get_child(int(t["bug_line"]) - 1) as Button).add_theme_stylebox_override("normal", UI._flat(Color(UI.AMBER, 0.3), 6))
			hint.text = "É a linha %d. Quem escreveu %s" % [int(t["bug_line"]), str(t.get("bug_why", ""))]
			_open_fix()
		else:
			hint.text = "Não é essa. Rode o SQL dele na cabeça: onde o resultado entorta?"


func _open_fix() -> void:
	t["line_done"] = true
	var fx: Control = _body.get_node("Fix")
	fx.visible = true
	UI.pop(fx)


# ---------------------------------------------------------------- montar

func _build_montar() -> void:
	_body.add_child(_section("PEÇAS (clique para pôr na consulta; uma está sobrando)"))
	var flow: HFlowContainer = HFlowContainer.new()
	flow.name = "Pool"
	flow.add_theme_constant_override("h_separation", 8)
	flow.add_theme_constant_override("v_separation", 8)
	_body.add_child(flow)
	_body.add_child(_section("SUA CONSULTA (clique numa peça para tirar)"))
	var placed: VBoxContainer = UI.vbox(4)
	placed.name = "Placed"
	_placed_box = placed
	var pp: PanelContainer = PanelContainer.new()
	var s: StyleBoxFlat = UI._flat(CODE_BG, 10)
	UI._pad(s, 10, 10)
	pp.add_theme_stylebox_override("panel", s)
	pp.custom_minimum_size.y = 120
	pp.add_child(placed)
	_body.add_child(pp)
	var row: HBoxContainer = UI.hbox(10)
	row.add_child(UI.action("Rodar", Color("334155"), func() -> void: _run_text(_assembled()), false, 16))
	row.add_child(UI.ghost("Limpar", func() -> void:
		_placed.clear()
		_refresh_montar(), 15))
	row.add_child(UI.spacer())
	row.add_child(UI.action("Entregar", Color("16a34a"), func() -> void: _deliver(_assembled()), false, 16))
	_body.add_child(row)
	_result_area()
	_refresh_montar()


func _assembled() -> String:
	var parts: PackedStringArray = []
	for i in _placed:
		parts.append(str(t["pieces"][int(i)]))
	return "\n".join(parts)


func _piece_btn(txt: String, cb: Callable, used: bool) -> Button:
	var b: Button = Button.new()
	b.text = txt
	b.focus_mode = Control.FOCUS_NONE
	b.alignment = HORIZONTAL_ALIGNMENT_LEFT
	b.add_theme_font_override("font", G.font_mono)
	b.add_theme_font_size_override("font_size", 15)
	var s: StyleBoxFlat = UI._flat(Color("1e293b") if not used else Color(1, 1, 1, 0.03), 8)
	s.border_color = Color("34d399", 0.5) if not used else Color(1, 1, 1, 0.05)
	s.set_border_width_all(1)
	UI._pad(s, 10, 6)
	b.add_theme_stylebox_override("normal", s)
	var h: StyleBoxFlat = s.duplicate()
	h.bg_color = Color("334155")
	b.add_theme_stylebox_override("hover", h)
	b.add_theme_stylebox_override("pressed", h)
	b.disabled = used
	b.pressed.connect(cb)
	return b


func _refresh_montar() -> void:
	var pool: HFlowContainer = _body.get_node("Pool")
	var placed: VBoxContainer = _placed_box
	for c in pool.get_children():
		c.queue_free()
	for c in placed.get_children():
		c.queue_free()
	for i in (t["pieces"] as Array).size():
		var idx: int = i
		pool.add_child(_piece_btn(str(t["pieces"][i]), func() -> void:
			if not _placed.has(idx):
				_placed.append(idx)
				Sfx.play("click")
				_refresh_montar(), _placed.has(i)))
	for k in _placed.size():
		var pos: int = k
		placed.add_child(_piece_btn(str(t["pieces"][int(_placed[k])]), func() -> void:
			_placed.remove_at(pos)
			_refresh_montar(), false))
	if _placed.is_empty():
		placed.add_child(UI.label("(vazio)", 14, UI.MUTED))


# ---------------------------------------------------------------- lacunas

func _build_lacunas() -> void:
	var fill: Dictionary = t["fill"]
	_picks.clear()
	for b in fill["blanks"]:
		_picks.append(-1)
	_body.add_child(_section("A CONSULTA"))
	var prev: PanelContainer = _code_panel("")
	prev.name = "Preview"
	_body.add_child(prev)
	for i in (fill["blanks"] as Array).size():
		var row: HBoxContainer = UI.hbox(8)
		row.add_child(UI.label("Lacuna %d" % (i + 1), 15, Color("c4b5fd"), G.font_bold))
		var bi: int = i
		for j in (fill["blanks"][i]["opts"] as Array).size():
			var oj: int = j
			var ob: Button = UI.ghost(str(fill["blanks"][i]["opts"][j]), func() -> void:
				_picks[bi] = oj
				Sfx.play("click")
				_refresh_lacunas(), 15)
			ob.add_theme_font_override("font", G.font_mono_bold)
			ob.toggle_mode = true
			ob.name = "o%d_%d" % [i, j]
			row.add_child(ob)
		_body.add_child(row)
	var rr: HBoxContainer = UI.hbox(10)
	rr.add_child(UI.action("Rodar", Color("334155"), func() -> void: _run_text(Formats.fill_text(t["fill"], _picks)), false, 16))
	rr.add_child(UI.spacer())
	rr.add_child(UI.action("Entregar", Color("16a34a"), func() -> void:
		if _picks.has(-1):
			_show_fb(false, "Falta escolher alguma lacuna.")
			return
		_deliver(Formats.fill_text(t["fill"], _picks)), false, 16))
	_body.add_child(rr)
	_result_area()
	_refresh_lacunas()


func _refresh_lacunas() -> void:
	var fill: Dictionary = t["fill"]
	var txt: String = ""
	var parts: Array = fill["parts"]
	for i in parts.size():
		txt += str(parts[i])
		if i < _picks.size():
			txt += ("[%d: %s]" % [i + 1, fill["blanks"][i]["opts"][int(_picks[i])]]) if int(_picks[i]) >= 0 else "[ %d ]" % (i + 1)
	((_body.find_child("Preview", true, false) as PanelContainer).get_child(0) as Label).text = txt
	for i in (fill["blanks"] as Array).size():
		for j in (fill["blanks"][i]["opts"] as Array).size():
			var ob: Button = _find_btn("o%d_%d" % [i, j])
			if ob:
				ob.set_pressed_no_signal(int(_picks[i]) == j)


func _find_btn(n: String) -> Button:
	return _body.find_child(n, true, false) as Button
