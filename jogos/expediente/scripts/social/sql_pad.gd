class_name SqlPad
extends VBoxContainer
## Editorzinho de SQL dentro de uma cena (o notebook do colega): esquema, editor, Rodar, Entregar,
## Dica e resultado. Roda num SqlBox próprio (mini-banco do hobby) ou no do dia.
## Ctrl+Enter roda, Ctrl+Shift+Enter entrega.

signal solved(tries: int, hints: int)

var box: SqlBox
var sol: String = ""
var ordered: bool = false
var hint: String = ""
var editor: CodeEdit
var res_tree: Tree
var info: Label
var fb: Label
var tries: int = 0
var hints: int = 0
var done: bool = false


static func make(b: SqlBox, schema: String, solution: String, hint_text: String = "", is_ordered: bool = false) -> SqlPad:
	var p: SqlPad = SqlPad.new()
	p.box = b
	p.sol = solution
	p.hint = hint_text
	p.ordered = is_ordered
	p._build(schema)
	return p


func _build(schema: String) -> void:
	add_theme_constant_override("separation", 6)
	var sc: PanelContainer = PanelContainer.new()
	var ss: StyleBoxFlat = UI._flat(Color("0f172a"), 0)
	ss.border_color = Color("334155")
	ss.border_width_left = 4
	UI._pad(ss, 12, 6)
	sc.add_theme_stylebox_override("panel", ss)
	var sl: Label = UI.wrap_label(schema, 14, Color("a7f3d0"), G.font_mono)
	sc.add_child(sl)
	add_child(sc)
	editor = CodeEdit.new()
	editor.custom_minimum_size = Vector2(620, 92)
	editor.add_theme_font_override("font", G.font_mono)
	editor.add_theme_font_size_override("font_size", 17)
	editor.placeholder_text = "SELECT ..."
	editor.auto_brace_completion_enabled = true
	var bg: StyleBoxFlat = UI._flat(Color("0a0d14"), 0)
	bg.border_color = Color(1, 1, 1, 0.12)
	bg.set_border_width_all(2)
	UI._pad(bg, 10, 8)
	editor.add_theme_stylebox_override("normal", bg)
	editor.add_theme_stylebox_override("focus", bg)
	editor.add_theme_color_override("font_color", Color("e2e8f0"))
	editor.add_theme_color_override("caret_color", Color("60a5fa"))
	var hl: CodeHighlighter = CodeHighlighter.new()
	for k in ["SELECT", "FROM", "WHERE", "AND", "OR", "ORDER", "BY", "GROUP", "LIMIT", "COUNT", "SUM", "AVG", "DESC", "ASC", "HAVING", "AS", "MAX", "MIN", "DISTINCT"]:
		hl.add_keyword_color(k, Color("60a5fa"))
		hl.add_keyword_color(k.to_lower(), Color("60a5fa"))
	hl.number_color = Color("fbbf24")
	hl.add_color_region("'", "'", Color("fca5a5"), false)
	editor.syntax_highlighter = hl
	add_child(editor)
	var row: HBoxContainer = UI.hbox(8)
	row.add_child(UI.action("Rodar", Color("334155"), func() -> void: run(), false, 15))
	row.add_child(UI.action("Entregar", Color("16a34a"), func() -> void: submit(), false, 15))
	if hint != "":
		row.add_child(UI.ghost("Dica", func() -> void: show_hint(), 14))
	row.add_child(UI.spacer())
	row.add_child(UI.label("Ctrl+Enter roda · Ctrl+Shift+Enter entrega", 12, UI.MUTED))
	add_child(row)
	fb = UI.wrap_label("", 15, Color("fde68a"))
	fb.visible = false
	add_child(fb)
	info = UI.label("", 12, UI.MUTED)
	add_child(info)
	res_tree = Tree.new()
	res_tree.custom_minimum_size = Vector2(620, 110)
	res_tree.hide_root = true
	res_tree.column_titles_visible = true
	res_tree.add_theme_stylebox_override("panel", UI._flat(Color(0, 0, 0, 0.3), 0))
	add_child(res_tree)
	editor.call_deferred("grab_focus")


func _input(event: InputEvent) -> void:
	if not (event is InputEventKey) or not event.pressed or event.echo:
		return
	var k: InputEventKey = event
	if not editor.has_focus():
		return
	if k.keycode == KEY_ENTER or k.keycode == KEY_KP_ENTER:
		if k.ctrl_pressed and k.shift_pressed:
			submit()
			get_viewport().set_input_as_handled()
		elif k.ctrl_pressed or k.shift_pressed:
			run()
			get_viewport().set_input_as_handled()


func run() -> Dictionary:
	var r: Dictionary = box.run(editor.text)
	_show(r)
	return r


func _show(r: Dictionary) -> void:
	res_tree.clear()
	if not r.get("ok", false):
		info.text = str(r.get("err", ""))
		info.add_theme_color_override("font_color", Color("fca5a5"))
		return
	info.add_theme_color_override("font_color", UI.MUTED)
	var cols: Array = r["cols"]
	var rows: Array = r["rows"]
	res_tree.columns = max(1, cols.size())
	for i in cols.size():
		res_tree.set_column_title(i, str(cols[i]))
		res_tree.set_column_expand(i, true)
	var root: TreeItem = res_tree.create_item()
	for ri in min(rows.size(), 40):
		var it: TreeItem = res_tree.create_item(root)
		var row: Array = rows[ri]
		for ci in row.size():
			var v: Variant = row[ci]
			it.set_text(ci, "NULL" if v == null else (SocialBugs.num_str(float(v)) if v is float else str(v)))
	info.text = "%d linha%s" % [rows.size(), "" if rows.size() == 1 else "s"]


func show_hint() -> void:
	hints += 1
	fb.visible = true
	fb.text = "Dica: " + hint


func submit() -> void:
	if done:
		return
	var got: Dictionary = run()
	if not got.get("ok", false):
		fb.visible = true
		fb.text = "Nem rodou: " + str(got.get("err", ""))
		return
	tries += 1
	var cmp: Dictionary = SqlBox.compare(got, box.run(sol), ordered)
	fb.visible = true
	if cmp.get("ok", false):
		done = true
		fb.text = "É isso!"
		fb.add_theme_color_override("font_color", Color("86efac"))
		Sfx.play("ok")
		solved.emit(tries, hints)
	else:
		fb.text = str(cmp.get("tip", "Ainda não."))
		Sfx.play("error", 1.2)


## SqlBox novo, em memória, com um script próprio (mini-banco de hobby).
static func box_from_script(script: String) -> SqlBox:
	var b: SqlBox = SqlBox.new()
	b.db = ClassDB.instantiate("SQLite")
	if b.db == null:
		return null
	b.db.set("path", ":memory:")
	b.db.set("verbosity_level", 0)
	if not b.db.call("open_db"):
		return null
	b.db.call("query", script)
	b.reload_schema()
	b.db.call("query", "PRAGMA query_only = ON")
	return b
