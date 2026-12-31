class_name LabApp
extends VBoxContainer
## Laboratório: banco de brinquedo em memória onde pode CREATE/INSERT/UPDATE à vontade,
## "Desfazer tudo" e "Comparar duas consultas".

const TOY: String = """
CREATE TABLE clientes (id INTEGER PRIMARY KEY, nome TEXT, cidade TEXT, telefone TEXT);
INSERT INTO clientes VALUES (1, 'Ana', 'BH', '9999-1111'), (2, 'Bruno', 'SP', NULL), (3, 'Carla', 'BH', '9999-3333'), (4, 'Davi', 'RJ', NULL), (5, 'Eva', 'SP', '9999-5555');
CREATE TABLE pedidos (id INTEGER PRIMARY KEY, cliente_id INTEGER, valor REAL, data TEXT);
INSERT INTO pedidos VALUES (10, 1, 50.0, '2026-12-01'), (11, 1, 20.0, '2026-12-03'), (12, 3, 80.0, '2026-12-03'), (13, 5, 15.5, '2026-12-10'), (14, 9, 99.0, '2026-12-11');
"""

var day: Day
var box: SqlBox
var ed_a: CodeEdit
var ed_b: CodeEdit
var tree: Tree
var info: Label
var cmp_box: VBoxContainer


static func make(d: Day) -> LabApp:
	var l: LabApp = LabApp.new()
	l.day = d
	l.name = "Lab"
	l._build()
	return l


func _exit_tree() -> void:
	if box != null:
		box.close()


func _reset() -> void:
	if box != null:
		box.close()
	box = SqlBox.new()
	box.open_script(TOY)
	info.text = "Banco de brinquedo novo: clientes (5) e pedidos (5). Tem NULL e um pedido sem cliente."
	tree.clear()


func _ed(txt: String) -> CodeEdit:
	var e: CodeEdit = CodeEdit.new()
	e.custom_minimum_size.y = 90
	e.add_theme_font_override("font", G.font_mono)
	e.add_theme_font_size_override("font_size", 14)
	e.text = txt
	var bg: StyleBoxFlat = UI._flat(Color("0a0d14"), 8)
	UI._pad(bg, 8, 6)
	e.add_theme_stylebox_override("normal", bg)
	e.add_theme_stylebox_override("focus", bg)
	return e


func _build() -> void:
	size_flags_vertical = Control.SIZE_EXPAND_FILL
	add_theme_constant_override("separation", 6)
	add_child(UI.wrap_label("Aqui pode tudo: CREATE, INSERT, UPDATE, DELETE. Nada vai para o banco da empresa.", 13, UI.MUTED))
	ed_a = _ed("SELECT c.nome, p.valor\nFROM clientes c\nLEFT JOIN pedidos p ON p.cliente_id = c.id")
	add_child(ed_a)
	var row: HBoxContainer = UI.hbox(6)
	row.add_child(UI.action("Rodar", Color("334155"), func() -> void: run_a(), false, 14))
	row.add_child(UI.ghost("Desfazer tudo", func() -> void: _reset(), 13))
	row.add_child(UI.ghost("Comparar", func() -> void:
		cmp_box.visible = not cmp_box.visible, 13))
	add_child(row)
	cmp_box = UI.vbox(6)
	cmp_box.visible = false
	ed_b = _ed("SELECT c.nome, p.valor\nFROM clientes c\nJOIN pedidos p ON p.cliente_id = c.id")
	cmp_box.add_child(UI.label("Consulta B", 12, UI.MUTED, G.font_bold))
	cmp_box.add_child(ed_b)
	cmp_box.add_child(UI.action("Comparar A e B", Color("4338ca"), func() -> void: compare(), false, 14))
	add_child(cmp_box)
	info = UI.wrap_label("", 13, Color("a7f3d0"))
	add_child(info)
	tree = Tree.new()
	tree.custom_minimum_size.y = 150
	tree.size_flags_vertical = Control.SIZE_EXPAND_FILL
	tree.hide_root = true
	tree.column_titles_visible = true
	tree.add_theme_font_override("font", G.font_mono)
	tree.add_theme_font_size_override("font_size", 13)
	add_child(tree)
	_reset()


func run_a() -> Dictionary:
	var r: Dictionary = box.run_any(ed_a.text)
	_show(r)
	return r


func _show(r: Dictionary) -> void:
	if not r.get("ok", false):
		info.text = str(r.get("err", ""))
		info.add_theme_color_override("font_color", Color("fca5a5"))
		return
	info.add_theme_color_override("font_color", Color("a7f3d0"))
	if r.has("msg"):
		info.text = str(r["msg"])
		return
	FormatView.fill_tree(tree, r)
	info.text = "%d linha%s" % [(r["rows"] as Array).size(), "" if (r["rows"] as Array).size() == 1 else "s"]


func compare() -> String:
	var a: Dictionary = box.run(ed_a.text)
	var b: Dictionary = box.run(ed_b.text)
	if not a.get("ok", false) or not b.get("ok", false):
		info.text = "A: " + str(a.get("err", "ok")) + "   B: " + str(b.get("err", "ok"))
		info.add_theme_color_override("font_color", Color("fca5a5"))
		return info.text
	var c: Dictionary = SqlBox.compare(a, b, false)
	_show(b)
	if c.get("ok", false):
		info.text = "Iguais: A e B devolvem as mesmas %d linhas." % (a["rows"] as Array).size()
	else:
		info.text = "Diferentes: A tem %d linhas, B tem %d. (Embaixo: o resultado de B)" % [(a["rows"] as Array).size(), (b["rows"] as Array).size()]
	return info.text
