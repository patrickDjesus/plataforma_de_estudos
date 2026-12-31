class_name SqlPanel
extends VBoxContainer
## Editor de SQL simples para a vida fora do trabalho (café, biblioteca, freela, bolso).
## Mostra o pedido, "esperado: N linhas, M colunas", editor, Rodar (Ctrl+Enter), Entregar
## (Ctrl+Shift+Enter), dica em degraus e o banco ao lado. Erro de escrita não gasta tentativa.

signal solved(info: Dictionary)

var box: SqlBox
var sol: String = ""
var ordered: bool = false
var want: Dictionary = {}
var editor: CodeEdit
var feedback: Label
var out_box: VBoxContainer
var tries: int = 0
var hints: int = 0
var t0: int = 0
var done: bool = false
var hint_btn: Button


## Monta o editor para uma pergunta. `free_mode` = sem resposta (só consultar à vontade).
static func make(b: SqlBox, msg: String, solution: String, is_ordered: bool, free_mode: bool = false) -> SqlPanel:
	var sp: SqlPanel = SqlPanel.new()
	sp.box = b
	sp.sol = solution
	sp.ordered = is_ordered
	sp.t0 = Time.get_ticks_msec()
	sp.add_theme_constant_override("separation", 10)
	sp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	if not free_mode:
		sp.want = b.run(solution)
	sp._build(msg, free_mode)
	return sp


func _build(msg: String, free_mode: bool) -> void:
	var row: HBoxContainer = UI.hbox(16)
	row.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	add_child(row)
	var left: VBoxContainer = UI.vbox(8)
	left.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(left)
	if msg != "":
		left.add_child(UI.wrap_label(msg, 19, Color.WHITE))
	if not free_mode and want.get("ok", false):
		var n: int = (want["rows"] as Array).size()
		var m: int = (want["cols"] as Array).size()
		left.add_child(UI.label("Esperado: %d linha%s, %d coluna%s" % [n, "" if n == 1 else "s", m, "" if m == 1 else "s"], 14, Color("93c5fd"), G.font_bold))
	editor = CodeEdit.new()
	editor.custom_minimum_size = Vector2(0, 130)
	editor.add_theme_font_override("font", G.font_mono)
	editor.add_theme_font_size_override("font_size", 17)
	editor.placeholder_text = "SELECT ..."
	editor.wrap_mode = TextEdit.LINE_WRAPPING_BOUNDARY
	editor.gui_input.connect(_on_key)
	left.add_child(editor)
	var btns: HBoxContainer = UI.hbox(10)
	btns.add_child(UI.action("Rodar  (Ctrl+Enter)", Color("2563eb"), run_query, false, 16))
	if not free_mode:
		btns.add_child(UI.action("Entregar  (Ctrl+Shift+Enter)", Color("16a34a"), deliver, false, 16))
		hint_btn = UI.ghost("Dica", _hint, 15)
		btns.add_child(hint_btn)
	left.add_child(btns)
	feedback = UI.wrap_label("", 16, Color("cbd5e1"))
	left.add_child(feedback)
	out_box = UI.vbox(4)
	left.add_child(out_box)
	# banco ao lado
	var right: VBoxContainer = UI.vbox(4)
	right.custom_minimum_size.x = 250
	right.add_child(UI.label("BANCO", 12, UI.MUTED, G.font_bold))
	for t in box.tables:
		right.add_child(UI.label("%s (%d)" % [t["name"], int(t["rows"])], 15, Color("34d399"), G.font_mono_bold))
		var cols: PackedStringArray = []
		for c in t["cols"]:
			cols.append(str(c["name"]))
		right.add_child(UI.wrap_label(", ".join(cols), 13, Color("cbd5e1"), G.font_mono))
	row.add_child(right)
	editor.call_deferred("grab_focus")


func _on_key(ev: InputEvent) -> void:
	if not (ev is InputEventKey):
		return
	var k: InputEventKey = ev
	if not k.pressed or k.keycode != KEY_ENTER and k.keycode != KEY_KP_ENTER:
		return
	if k.ctrl_pressed and k.shift_pressed and sol != "":
		editor.accept_event()
		deliver()
	elif k.ctrl_pressed or k.shift_pressed:
		editor.accept_event()
		run_query()


func _show(res: Dictionary) -> void:
	for c in out_box.get_children():
		c.queue_free()
	if not res.get("ok", false):
		return
	out_box.add_child(PlaceWindow.grid(res["cols"], res["rows"], 10))


func run_query() -> void:
	var res: Dictionary = box.run(editor.text)
	if not res.get("ok", false):
		feedback.text = str(res.get("err", ""))
		feedback.add_theme_color_override("font_color", Color("fca5a5"))
		Sfx.play("error")
	else:
		feedback.text = "%d linha%s." % [(res["rows"] as Array).size(), "" if (res["rows"] as Array).size() == 1 else "s"]
		feedback.add_theme_color_override("font_color", Color("cbd5e1"))
		Sfx.play("key")
	_show(res)


func deliver() -> void:
	if done:
		return
	var got: Dictionary = box.run(editor.text)
	_show(got)
	var cmp: Dictionary = SqlBox.compare(got, want, ordered)
	if cmp.get("ok", false):
		done = true
		feedback.text = "Certo!" + (" De primeira." if tries == 0 else "")
		feedback.add_theme_color_override("font_color", Color("86efac"))
		Sfx.play("ok")
		editor.editable = false
		solved.emit({"tries": tries + 1, "hints": hints, "secs": (Time.get_ticks_msec() - t0) / 1000.0})
		return
	if str(cmp.get("why", "")) != "erro":
		tries += 1
	feedback.text = str(cmp.get("tip", "Ainda não."))
	if str(cmp.get("extra", "")) != "":
		feedback.text += "  Linha que não era para vir: " + str(cmp["extra"])
	feedback.add_theme_color_override("font_color", Color("fca5a5"))
	Sfx.play("error")
	if tries >= 2 and hint_btn:
		hint_btn.text = "Dica (%d/3)" % hints if hints < 3 else "Ver resposta"


func _hint() -> void:
	hints += 1
	var txt: String = ""
	match hints:
		1:
			txt = "Esqueleto: " + Concepts.skeleton(sol, box.tables)
		2:
			var words: PackedStringArray = sol.split(" ")
			txt = "Começo: " + " ".join(words.slice(0, mini(4, words.size()))) + " ..."
		_:
			txt = "Uma resposta: " + sol
			hints = 3
	feedback.text = txt
	feedback.add_theme_color_override("font_color", Color("fde68a"))
	hint_btn.text = "Dica (%d/3)" % hints if hints < 3 else "Dica (3/3)"


## Abre um banco a partir de um arquivo .sql (bancos da rua: res://data/cidade/*.sql).
static func open_file(path: String) -> SqlBox:
	var b: SqlBox = SqlBox.new()
	b.db = ClassDB.instantiate("SQLite")
	if b.db == null:
		return b
	b.db.set("path", ":memory:")
	b.db.set("verbosity_level", 0)
	b.db.call("open_db")
	var f: FileAccess = FileAccess.open(path, FileAccess.READ)
	if f:
		b.db.call("query", f.get_as_text())
	b.reload_schema()
	b.db.call("query", "PRAGMA query_only = ON")
	return b
