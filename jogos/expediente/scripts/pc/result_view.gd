class_name PcResult
extends VBoxContainer
## Resultado com abas: Tabela, Gráfico e Comparar (fixa um resultado e compara com o próximo). [leva B]

const SHOW_MAX: int = 300
var info_l: Label
var err_box: PanelContainer
var err_l: Label
var shape_box: PanelContainer
var shape_l: Label
var tree: Tree
var chart: PcChart
var cmp_box: VBoxContainer
var cmp_left: Tree
var cmp_right: Tree
var cmp_info: Label
var pages: Control
var tab_btns: Dictionary = {}
var pin_b: Button
var cur_tab: String = "tabela"
var last: Dictionary = {}
var pinned: Dictionary = {}
var _chart_btns: HBoxContainer


func _ready() -> void:
	add_theme_constant_override("separation", 6)
	var head: HBoxContainer = UI.hbox(6)
	head.add_child(UI.os_label("RESULTADO", 16, Color("aab6d3"), true, true))
	info_l = UI.os_label("", 16, UI.OS_MUTED)
	info_l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	info_l.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	info_l.custom_minimum_size.x = 60
	head.add_child(info_l)
	for id in ["tabela", "grafico", "comparar"]:
		var nm: String = {"tabela": "Tabela", "grafico": "Gráfico", "comparar": "Comparar"}[id]
		var b: Button = UI.os_button(nm, Color("2a3350"), func() -> void: show_tab(id), 15)
		b.toggle_mode = true
		tab_btns[id] = b
		head.add_child(b)
	pin_b = UI.os_button("Fixar", Color("5b4a1a"), func() -> void: pin_current(), 15)
	pin_b.tooltip_text = "Guarda este resultado para comparar com o próximo."
	head.add_child(pin_b)
	add_child(head)
	err_box = PanelContainer.new()
	err_box.add_theme_stylebox_override("panel", UI.px_box(Color("3a1418"), Color("7f1d1d"), Color("1f0a0c"), UI.OS_LINE, 2, 10))
	err_l = UI.px_wrap("", 18, Color("fecaca"))
	err_box.add_child(err_l)
	err_box.visible = false
	add_child(err_box)
	shape_box = PanelContainer.new()
	shape_box.add_theme_stylebox_override("panel", UI.px_box(Color("2d2610"), Color("6b5a1a"), Color("17130a"), UI.OS_LINE, 2, 8))
	shape_l = UI.px_wrap("", 17, Color("fde68a"))
	shape_box.add_child(shape_l)
	shape_box.visible = false
	add_child(shape_box)
	pages = Control.new()
	pages.size_flags_vertical = Control.SIZE_EXPAND_FILL
	pages.clip_contents = true
	add_child(pages)
	var frame: PanelContainer = PanelContainer.new()
	frame.add_theme_stylebox_override("panel", UI.px_box(UI.OS_BG2, UI.OS_DARK, UI.OS_LIGHT, UI.OS_LINE, 2, 4))
	frame.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	pages.add_child(frame)
	var inner: Control = Control.new()
	frame.add_child(inner)
	tree = _make_tree()
	tree.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	inner.add_child(tree)
	var cv: VBoxContainer = UI.vbox(4)
	cv.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_chart_btns = UI.hbox(6)
	for m in [["barras", "Barras"], ["linha", "Linha"], ["pizza", "Pizza"]]:
		var mid: String = m[0]
		var cb: Button = UI.os_button(m[1], Color("2a3350"), func() -> void:
			chart.set_mode(mid)
			_sync_chart_btns(), 14)
		cb.toggle_mode = true
		cb.set_meta("mode", mid)
		_chart_btns.add_child(cb)
	cv.add_child(_chart_btns)
	chart = PcChart.new()
	chart.size_flags_vertical = Control.SIZE_EXPAND_FILL
	cv.add_child(chart)
	inner.add_child(cv)
	cmp_box = UI.vbox(4)
	cmp_box.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	cmp_info = UI.px_wrap("Rode uma consulta, aperte Fixar, mude e rode de novo: aqui aparece o que mudou.", 17, UI.OS_MUTED)
	cmp_box.add_child(cmp_info)
	var ch: HBoxContainer = UI.hbox(6)
	ch.size_flags_vertical = Control.SIZE_EXPAND_FILL
	cmp_left = _make_tree()
	cmp_left.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	cmp_right = _make_tree()
	cmp_right.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	ch.add_child(cmp_left)
	ch.add_child(cmp_right)
	cmp_box.add_child(ch)
	inner.add_child(cmp_box)
	show_tab("tabela")


func _make_tree() -> Tree:
	var t: Tree = Tree.new()
	t.hide_root = true
	t.column_titles_visible = true
	t.select_mode = Tree.SELECT_ROW
	t.add_theme_font_override("font", G.font_mono)
	t.add_theme_font_size_override("font_size", 15)
	t.add_theme_color_override("font_color", UI.OS_TEXT)
	t.add_theme_color_override("guide_color", Color(1, 1, 1, 0.05))
	t.add_theme_constant_override("v_separation", 6)
	t.add_theme_constant_override("draw_guides", 1)
	return t


func show_tab(id: String) -> void:
	cur_tab = id
	for k in tab_btns:
		(tab_btns[k] as Button).set_pressed_no_signal(k == id)
	tree.visible = id == "tabela"
	chart.get_parent().visible = id == "grafico"
	cmp_box.visible = id == "comparar"
	if id == "grafico":
		chart.set_result(last)
		_sync_chart_btns()
	elif id == "comparar":
		_fill_compare()


func _sync_chart_btns() -> void:
	for b in _chart_btns.get_children():
		(b as Button).set_pressed_no_signal(str(b.get_meta("mode")) == chart.mode)


func clear() -> void:
	last = {}
	tree.clear()
	info_l.text = ""
	err_box.visible = false
	shape_box.visible = false
	pinned = {}
	pin_b.text = "Fixar"
	tree.columns = 1
	tree.set_column_title(0, "")
	if cur_tab != "tabela":
		show_tab("tabela")


## Mostra um resultado de SqlBox.run. `title` vai antes da contagem (ex.: "Prévia de vendas").
func show_result(r: Dictionary, title: String = "") -> void:
	last = r
	if not r.get("ok", false):
		err_box.visible = true
		err_l.text = str(r.get("err", "Erro"))
		info_l.text = ""
		tree.clear()
		Sfx.play("error", 1.4)
		return
	err_box.visible = false
	fill_tree(tree, r, {})
	var rows: Array = r["rows"]
	var info: String = "%d linha%s · %d coluna%s" % [rows.size(), "" if rows.size() == 1 else "s", (r["cols"] as Array).size(), "" if (r["cols"] as Array).size() == 1 else "s"]
	if r.get("more", false):
		info = "mais de %d linhas (cortei)" % rows.size()
	if rows.size() > SHOW_MAX:
		info += " (mostrando %d)" % SHOW_MAX
	if r.has("ms"):
		info += " · %.1f ms" % float(r["ms"])
	info_l.text = (title + " · " if title != "" else "") + info
	if cur_tab == "grafico":
		chart.set_result(r)
	elif cur_tab == "comparar":
		_fill_compare()


func show_shape(text: String) -> void:
	shape_box.visible = text != ""
	shape_l.text = text


static func cell_text(v: Variant) -> String:
	if v == null:
		return "NULL"
	if v is float:
		var f: float = v
		return str(snappedf(f, 0.01)) if abs(f - round(f)) > 0.0001 else str(int(f))
	return str(v)


static func row_key(row: Array) -> String:
	var parts: PackedStringArray = PackedStringArray()
	for v in row:
		parts.append(cell_text(v))
	return "\u001f".join(parts)


func fill_tree(t: Tree, r: Dictionary, mark: Dictionary, mark_color: Color = Color(0.98, 0.75, 0.15, 0.22)) -> void:
	t.clear()
	if r.is_empty() or not r.get("ok", false):
		return
	var cols: Array = r["cols"]
	var rows: Array = r["rows"]
	t.columns = max(1, cols.size())
	for i in cols.size():
		t.set_column_title(i, str(cols[i]))
		t.set_column_title_alignment(i, HORIZONTAL_ALIGNMENT_LEFT)
		t.set_column_expand(i, true)
		t.set_column_clip_content(i, true)
		t.set_column_custom_minimum_width(i, 70)
	var root: TreeItem = t.create_item()
	for ri in min(rows.size(), SHOW_MAX):
		var it: TreeItem = t.create_item(root)
		var row: Array = rows[ri]
		var hl: bool = mark.has(row_key(row))
		for ci in row.size():
			var v: Variant = row[ci]
			it.set_text(ci, cell_text(v))
			if v == null:
				it.set_custom_color(ci, Color(1, 1, 1, 0.3))
			elif v is float or v is int:
				it.set_custom_color(ci, Color("fcd34d"))
			if hl:
				it.set_custom_bg_color(ci, mark_color)


func pin_current() -> void:
	if last.is_empty() or not last.get("ok", false):
		return
	pinned = last
	Sfx.play("paper")
	pin_b.text = "Fixado"
	show_tab("comparar")


func _fill_compare() -> void:
	if pinned.is_empty():
		cmp_info.text = "Rode uma consulta e aperte Fixar. Depois mude e rode de novo: aqui aparece o que mudou."
		cmp_left.clear()
		cmp_right.clear()
		return
	var a: Dictionary = {}
	for row in pinned["rows"]:
		a[row_key(row)] = true
	var b: Dictionary = {}
	if last.get("ok", false):
		for row in last["rows"]:
			b[row_key(row)] = true
	var only_b: Dictionary = {}
	for k in b:
		if not a.has(k):
			only_b[k] = true
	var only_a: Dictionary = {}
	for k in a:
		if not b.has(k):
			only_a[k] = true
	fill_tree(cmp_left, pinned, only_a, Color(0.94, 0.27, 0.27, 0.25))
	fill_tree(cmp_right, last, only_b, Color(0.98, 0.75, 0.15, 0.25))
	var same_cols: bool = last.get("ok", false) and str(pinned["cols"]) == str(last.get("cols", []))
	var t: String = "Fixado: %d linhas · Agora: %d linhas.  " % [(pinned["rows"] as Array).size(), (last.get("rows", []) as Array).size()]
	if not last.get("ok", false):
		t += "A consulta de agora deu erro."
	elif only_a.is_empty() and only_b.is_empty():
		t += "Mesmas linhas." + ("" if same_cols else " Colunas diferentes.")
	else:
		t += "%d nova%s (amarelo), %d sumi%s (vermelho)." % [only_b.size(), "" if only_b.size() == 1 else "s", only_a.size(), "u" if only_a.size() == 1 else "ram"]
	cmp_info.text = t
