class_name JoinScene
extends VBoxContainer
## Cena do 1º JOIN: duas fichas de tabela; ele arrasta a coluna igual de uma para a outra
## e o jogo escreve o JOIN no editor.

var pc: PCScreen
var t: Dictionary
var info: Dictionary  # {a, al_a, b, al_b, ca, cb}
var msg_l: Label
var preview: Tree
var go_b: Button


class ColChip:
	extends Button
	var scene: JoinScene
	var table: String
	var col: String

	func _get_drag_data(_pos: Vector2) -> Variant:
		var l: Label = Label.new()
		l.text = table + "." + col
		l.add_theme_font_override("font", G.font_mono_bold)
		l.add_theme_color_override("font_color", Color("fde68a"))
		set_drag_preview(l)
		return {"table": table, "col": col}

	func _can_drop_data(_pos: Vector2, data: Variant) -> bool:
		return data is Dictionary and str(data.get("table", "")) != table

	func _drop_data(_pos: Vector2, data: Variant) -> void:
		scene.link(str(data["table"]), str(data["col"]), table, col)


static func parse(sol: String) -> Dictionary:
	var re: RegEx = RegEx.create_from_string("(?is)FROM\\s+(\\w+)(?:\\s+(?:AS\\s+)?(\\w+))?\\s+(?:INNER\\s+)?JOIN\\s+(\\w+)(?:\\s+(?:AS\\s+)?(\\w+))?\\s+ON\\s+(\\w+)\\.(\\w+)\\s*=\\s*(\\w+)\\.(\\w+)")
	var m: RegExMatch = re.search(sol)
	if m == null:
		return {}
	var a: String = m.get_string(1)
	var al_a: String = m.get_string(2) if m.get_string(2) != "" and m.get_string(2).to_upper() != "JOIN" else a
	var b: String = m.get_string(3)
	var al_b: String = m.get_string(4) if m.get_string(4) != "" and m.get_string(4).to_upper() != "ON" else b
	var x: Dictionary = {m.get_string(5): m.get_string(6), m.get_string(7): m.get_string(8)}
	if not x.has(al_a) or not x.has(al_b) or a == b:
		return {}
	return {"a": a, "al_a": al_a, "b": b, "al_b": al_b, "ca": str(x[al_a]), "cb": str(x[al_b]), "cond": m.get_string(5) + "." + m.get_string(6) + " = " + m.get_string(7) + "." + m.get_string(8)}


static func make(p: PCScreen, task: Dictionary) -> JoinScene:
	var inf: Dictionary = parse(str(task["sol"]))
	if inf.is_empty():
		return null
	var s: JoinScene = JoinScene.new()
	s.pc = p
	s.t = task
	s.info = inf
	s.set_meta("uid", task["uid"])
	s._build()
	return s


func _build() -> void:
	size_flags_vertical = Control.SIZE_EXPAND_FILL
	add_theme_constant_override("separation", 12)
	add_child(UI.label("SEU PRIMEIRO JOIN", 13, Color("fbbf24"), G.font_bold))
	msg_l = UI.wrap_label("As duas fichas guardam a mesma informação numa coluna. Arraste essa coluna de uma ficha até a outra.", 17, Color("fde68a"))
	add_child(msg_l)
	var row: HBoxContainer = UI.hbox(30)
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_child(_card(str(info["a"])))
	var mid: Label = UI.label("liga com", 16, UI.MUTED, G.font_bold)
	mid.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	row.add_child(mid)
	row.add_child(_card(str(info["b"])))
	add_child(row)
	preview = Tree.new()
	preview.custom_minimum_size.y = 130
	preview.hide_root = true
	preview.column_titles_visible = true
	preview.visible = false
	preview.add_theme_font_override("font", G.font_mono)
	preview.add_theme_font_size_override("font_size", 14)
	go_b = UI.action("Escrever o JOIN no editor", Color("16a34a"), func() -> void: finish(), false, 17)
	go_b.visible = false
	go_b.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	add_child(go_b)
	add_child(preview)


func _card(table: String) -> PanelContainer:
	var p: PanelContainer = PanelContainer.new()
	var s: StyleBoxFlat = UI._flat(Color("f5ecd7"), 4)
	s.border_color = Color("b08d57")
	s.set_border_width_all(2)
	s.shadow_color = Color(0, 0, 0, 0.35)
	s.shadow_size = 6
	s.shadow_offset = Vector2(3, 4)
	UI._pad(s, 14, 12)
	p.add_theme_stylebox_override("panel", s)
	p.custom_minimum_size.x = 280
	var v: VBoxContainer = UI.vbox(6)
	v.add_child(UI.label("FICHA: " + table.to_upper(), 16, Color("5b3a17"), G.font_title))
	var cols: Array = []
	for tb in pc.day.sql.tables:
		if str(tb["name"]) == table:
			cols = tb["cols"]
	for c in cols.slice(0, 7):
		var chip: ColChip = ColChip.new()
		chip.scene = self
		chip.table = table
		chip.col = str(c["name"])
		chip.text = "  " + str(c["name"])
		chip.alignment = HORIZONTAL_ALIGNMENT_LEFT
		chip.focus_mode = Control.FOCUS_NONE
		chip.mouse_default_cursor_shape = Control.CURSOR_DRAG
		chip.add_theme_font_override("font", G.font_mono_bold)
		chip.add_theme_font_size_override("font_size", 15)
		chip.add_theme_color_override("font_color", Color("3f2a12"))
		chip.add_theme_color_override("font_hover_color", Color("1d4ed8"))
		var cs: StyleBoxFlat = UI._flat(Color("ebdcbc"), 3)
		cs.border_color = Color("c9a96e")
		cs.border_width_bottom = 1
		chip.add_theme_stylebox_override("normal", cs)
		var ch: StyleBoxFlat = cs.duplicate()
		ch.bg_color = Color("fff7e0")
		chip.add_theme_stylebox_override("hover", ch)
		chip.add_theme_stylebox_override("pressed", ch)
		v.add_child(chip)
	p.add_child(v)
	return p


## Ele soltou a coluna (ta.ca) em cima de (tb.cb).
func link(ta: String, ca: String, tb: String, cb: String) -> void:
	var right: bool = (ta == info["a"] and ca == info["ca"] and tb == info["b"] and cb == info["cb"]) or (ta == info["b"] and ca == info["cb"] and tb == info["a"] and cb == info["ca"])
	if not right:
		Sfx.play("error", 1.2)
		UI.shake(self)
		msg_l.text = "%s.%s e %s.%s não guardam a mesma coisa. Procure o número que aponta para a outra ficha (o _id)." % [ta, ca, tb, cb]
		return
	Sfx.play("ok", 1.2)
	msg_l.text = "Isso! %s.%s = %s.%s. Cada linha de %s achou o seu par em %s:" % [info["a"], info["ca"], info["b"], info["cb"], info["a"], info["b"]]
	msg_l.add_theme_color_override("font_color", Color("86efac"))
	var sql_text: String = "SELECT * FROM %s %s JOIN %s %s ON %s LIMIT 5" % [info["a"], info["al_a"], info["b"], info["al_b"], info["cond"]]
	var r: Dictionary = pc.day.sql.run(sql_text)
	FormatView.fill_tree(preview, r, 5)
	preview.visible = true
	go_b.visible = true
	UI.pop(go_b)


func finish() -> void:
	t["join_done"] = true
	var cond: String = str(info["cond"])
	for k in ["sql", "given"]:
		var s: String = str(t.get(k, ""))
		if s.find("ON ___") >= 0:
			t[k] = s.replace("ON ___", "ON " + cond)
		elif s.strip_edges() == "":
			t[k] = "SELECT ___\nFROM %s %s\nJOIN %s %s ON %s" % [info["a"], info["al_a"], info["b"], info["al_b"], cond]
	pc.select(t)


## Teste automático: faz a ligação certa.
func solve() -> void:
	link(str(info["a"]), str(info["ca"]), str(info["b"]), str(info["cb"]))
