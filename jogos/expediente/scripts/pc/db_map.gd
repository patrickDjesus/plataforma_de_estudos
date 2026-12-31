class_name PcDbMap
extends Control
## Mapa do banco: tabelas como cartões ligados por linhas (regra de nome x_id -> x/xs/xes/plural).
## Clicar no nome mostra a prévia; arrastar uma coluna até outra escreve o JOIN no editor. [leva B]

signal preview(table: String)
signal join_made(a_table: String, a_col: String, b_table: String, b_col: String)

const CARD_W: float = 190.0
const ROW_H: float = 22.0
const HEAD_H: float = 30.0
const GAP: Vector2 = Vector2(70, 34)
var tables: Array = []
var links: Array = []  # [{a, ac, b, bc}]
var cards: Dictionary = {}  # nome -> PanelContainer
var rows: Dictionary = {}  # "tabela.coluna" -> Control
var accent: Color = Color("3b82f6")
var hot: String = ""  # "tabela.coluna" sob o mouse
var _drag_from: String = ""


static func plural_forms(base: String) -> Array:
	var out: Array = [base, base + "s", base + "es"]
	if base.ends_with("ao"):
		out.append(base.substr(0, base.length() - 2) + "oes")
		out.append(base.substr(0, base.length() - 2) + "aes")
	if base.ends_with("al") or base.ends_with("el") or base.ends_with("ol"):
		out.append(base.substr(0, base.length() - 1) + "is")
	if base.ends_with("il"):
		out.append(base.substr(0, base.length() - 1) + "s")
		out.append(base.substr(0, base.length() - 2) + "eis")
	if base.ends_with("m"):
		out.append(base.substr(0, base.length() - 1) + "ns")
	return out


## Ligações pelo nome das colunas: cliente_id -> clientes.id, destino_pais_id -> paises.id,
## gerente_id -> funcionarios.id (chefe na mesma tabela), item_id -> tabela que tem "item" no nome.
static func find_links(tbls: Array) -> Array:
	var names: Dictionary = {}
	for t in tbls:
		names[str(t["name"]).to_lower()] = t
	var out: Array = []
	for t in tbls:
		var tn: String = str(t["name"])
		for c in t["cols"]:
			var cn: String = str(c["name"]).to_lower()
			if not cn.ends_with("_id") or cn == "_id":
				continue
			var base: String = cn.substr(0, cn.length() - 3)
			var target: String = ""
			var tries: Array = [base]
			var parts: PackedStringArray = base.split("_")
			if parts.size() > 1:
				tries.append(parts[parts.size() - 1])
			for b in tries:
				for f in plural_forms(str(b)):
					if names.has(f) and target == "":
						target = f
			if target == "" and base in ["gerente", "chefe", "supervisor", "lider", "mentor"]:
				for f in ["funcionarios", "colaboradores", "pessoas", "usuarios"]:
					if names.has(f):
						target = f
						break
			if target == "":
				continue
			var tt: Dictionary = names[target]
			var tc: String = ""
			for c2 in tt["cols"]:
				if str(c2["name"]).to_lower() == "id":
					tc = str(c2["name"])
			if tc == "":
				continue
			out.append({"a": tn, "ac": str(c["name"]), "b": str(tt["name"]), "bc": tc})
	return out


func setup(tbls: Array, col: Color) -> void:
	tables = tbls
	accent = col
	links = find_links(tbls)
	mouse_filter = Control.MOUSE_FILTER_PASS
	for c in get_children():
		c.queue_free()
	cards.clear()
	rows.clear()
	_layout()


func _layout() -> void:
	# quem tem mais ligações fica no meio; colunas de cartões
	var n: int = tables.size()
	var per_col: int = max(1, int(ceil(sqrt(float(n)) * 0.9)))
	var ncols: int = int(ceil(float(n) / per_col))
	var x: float = 16.0
	var maxh: float = 0.0
	var order: Array = tables.duplicate()
	var col_heights: Array = []
	for ci in ncols:
		var y: float = 16.0
		for ri in per_col:
			var i: int = ci * per_col + ri
			if i >= order.size():
				break
			var card: PanelContainer = _card(order[i])
			card.position = Vector2(x, y)
			add_child(card)
			var h: float = HEAD_H + ROW_H * (order[i]["cols"] as Array).size() + 16.0
			y += h + GAP.y
		col_heights.append(y)
		maxh = max(maxh, y)
		x += CARD_W + GAP.x
	custom_minimum_size = Vector2(x, maxh)


func _card(t: Dictionary) -> PanelContainer:
	var tn: String = str(t["name"])
	var p: PanelContainer = PanelContainer.new()
	p.custom_minimum_size.x = CARD_W
	p.add_theme_stylebox_override("panel", UI.px_box(Color("161b2c"), UI.OS_LIGHT, UI.OS_DARK, UI.OS_LINE, 2, 4))
	var v: VBoxContainer = UI.vbox(0)
	var head: Button = Button.new()
	head.text = "%s  (%d)" % [tn, int(t["rows"])]
	head.alignment = HORIZONTAL_ALIGNMENT_LEFT
	head.focus_mode = Control.FOCUS_NONE
	head.custom_minimum_size.y = HEAD_H
	head.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	head.tooltip_text = "Ver as primeiras linhas"
	UI.px_style_button(head, accent.darkened(0.25), 15)
	head.add_theme_font_override("font", G.font_mono_bold)
	head.pressed.connect(func() -> void:
		Sfx.play("click")
		preview.emit(tn))
	v.add_child(head)
	for c in t["cols"]:
		var cn: String = str(c["name"])
		var key: String = tn + "." + cn
		var row: Label = UI.label(" %s  %s" % [cn, str(c["type"]).to_lower()], 15, Color("cbd5e1"), G.font_mono)
		row.custom_minimum_size = Vector2(CARD_W - 8, ROW_H)
		row.mouse_filter = Control.MOUSE_FILTER_STOP
		row.mouse_default_cursor_shape = Control.CURSOR_DRAG
		row.tooltip_text = "Arraste até a coluna de outra tabela para escrever o JOIN."
		if cn.to_lower() == "id" or cn.to_lower().ends_with("_id"):
			row.add_theme_color_override("font_color", Color("fcd34d"))
		row.mouse_entered.connect(func() -> void:
			hot = key
			queue_redraw())
		row.mouse_exited.connect(func() -> void:
			if hot == key:
				hot = ""
				queue_redraw())
		row.set_drag_forwarding(func(_at: Vector2) -> Variant: return _start_drag(tn, cn),
			func(_at: Vector2, data: Variant) -> bool: return data is Dictionary and data.has("map_col") and str(data["table"]) != tn,
			func(_at: Vector2, data: Variant) -> void: _drop(data, tn, cn))
		rows[key] = row
		v.add_child(row)
	p.add_child(v)
	cards[tn] = p
	return p


func _start_drag(tn: String, cn: String) -> Variant:
	_drag_from = tn + "." + cn
	var l: Label = UI.label(" %s.%s " % [tn, cn], 16, Color.WHITE, G.font_mono_bold)
	var pv: PanelContainer = PanelContainer.new()
	pv.add_theme_stylebox_override("panel", UI.px_box(accent.darkened(0.2), accent.lightened(0.2), accent.darkened(0.5), UI.OS_LINE, 2, 6))
	pv.add_child(l)
	set_drag_preview(pv)
	return {"map_col": true, "table": tn, "col": cn}


func _drop(data: Dictionary, tn: String, cn: String) -> void:
	_drag_from = ""
	join_made.emit(str(data["table"]), str(data["col"]), tn, cn)


func _notification(what: int) -> void:
	if what == NOTIFICATION_DRAG_END:
		_drag_from = ""
		queue_redraw()


func _process(_d: float) -> void:
	if Engine.get_process_frames() % 10 == 0 and is_visible_in_tree():
		queue_redraw()


func _anchor(key: String, right: bool) -> Vector2:
	var r: Control = rows.get(key)
	if r == null:
		return Vector2.ZERO
	var gp: Vector2 = r.global_position - global_position
	return gp + Vector2(r.size.x + 4.0 if right else -4.0, ROW_H / 2.0)


func _draw() -> void:
	for l in links:
		var ka: String = str(l["a"]) + "." + str(l["ac"])
		var kb: String = str(l["b"]) + "." + str(l["bc"])
		if not rows.has(ka) or not rows.has(kb):
			continue
		var ra: Control = rows[ka]
		var rb: Control = rows[kb]
		var a_left: bool = ra.global_position.x > rb.global_position.x
		var p1: Vector2 = _anchor(ka, not a_left)
		var p2: Vector2 = _anchor(kb, a_left)
		var is_hot: bool = hot == ka or hot == kb
		var col: Color = accent.lightened(0.35) if is_hot else Color(accent, 0.55)
		var wdt: float = 4.0 if is_hot else 2.0
		if str(l["a"]) == str(l["b"]):
			# chefe na mesma tabela: laço do lado
			var xx: float = p1.x + 18.0
			_seg(p1, Vector2(xx, p1.y), col, wdt)
			_seg(Vector2(xx, p1.y), Vector2(xx, p2.y), col, wdt)
			_seg(Vector2(xx, p2.y), Vector2(p1.x, p2.y), col, wdt)
			continue
		# linha em degrau (horizontal, vertical, horizontal): cara de pixel
		var mx: float = floor((p1.x + p2.x) / 2.0 / 2.0) * 2.0
		_seg(p1, Vector2(mx, p1.y), col, wdt)
		_seg(Vector2(mx, p1.y), Vector2(mx, p2.y), col, wdt)
		_seg(Vector2(mx, p2.y), p2, col, wdt)
		draw_rect(Rect2(p2 - Vector2(4, 4), Vector2(8, 8)), col)
		draw_rect(Rect2(p1 - Vector2(3, 3), Vector2(6, 6)), UI.OS_LINE)
	if _drag_from != "" and rows.has(_drag_from):
		var r: Control = rows[_drag_from]
		draw_rect(Rect2(r.global_position - global_position, r.size), Color(accent, 0.25))


func _seg(a: Vector2, b: Vector2, c: Color, w: float) -> void:
	var r: Rect2 = Rect2(Vector2(min(a.x, b.x), min(a.y, b.y)), Vector2(abs(a.x - b.x), abs(a.y - b.y)))
	r = r.grow(w / 2.0)
	draw_rect(Rect2(floor(r.position.x), floor(r.position.y), ceil(r.size.x), ceil(r.size.y)), c)


## Monta o texto do JOIN a partir do SQL que já está no editor.
static func join_sql(current: String, a: String, ac: String, b: String, bc: String) -> String:
	var txt: String = current.strip_edges()
	while txt.ends_with(";"):
		txt = txt.substr(0, txt.length() - 1).strip_edges()
	var al_a: String = _alias_in(txt, a)
	var al_b: String = _alias_in(txt, b)
	if txt == "" or (al_a == "" and al_b == ""):
		var x: String = _mk_alias(a, "")
		var y: String = _mk_alias(b, x)
		return "SELECT *\nFROM %s %s\nJOIN %s %s ON %s.%s = %s.%s" % [a, x, b, y, y, bc, x, ac]
	if al_a != "" and al_b != "":
		return txt  # as duas já estão
	if al_a == "":
		# a tabela que falta é a; inverte
		var t1: String = a
		var c1: String = ac
		a = b
		ac = bc
		b = t1
		bc = c1
		al_a = al_b
	var nb: String = _mk_alias(b, al_a)
	var line: String = "JOIN %s %s ON %s.%s = %s.%s" % [b, nb, nb, bc, al_a, ac]
	# entra antes do WHERE/GROUP/ORDER/LIMIT, se houver
	var re: RegEx = RegEx.create_from_string("(?i)\\n?\\s*\\b(where|group\\s+by|order\\s+by|having|limit)\\b")
	var m: RegExMatch = re.search(txt)
	if m:
		return txt.substr(0, m.get_start()).strip_edges() + "\n" + line + "\n" + txt.substr(m.get_start()).strip_edges()
	return txt + "\n" + line


static func _alias_in(txt: String, table: String) -> String:
	var re: RegEx = RegEx.create_from_string("(?i)\\b(?:from|join)\\s+" + table + "\\b(?:\\s+(?:as\\s+)?([a-z_][a-z0-9_]*))?")
	var m: RegExMatch = re.search(txt)
	if m == null:
		return ""
	var al: String = m.get_string(1)
	if al == "" or al.to_upper() in ["WHERE", "JOIN", "LEFT", "INNER", "ON", "GROUP", "ORDER", "LIMIT", "CROSS", "HAVING", "UNION"]:
		return table
	return al


static func _mk_alias(table: String, avoid: String) -> String:
	var parts: PackedStringArray = table.split("_")
	var a: String = ""
	for p in parts:
		if p != "":
			a += p.substr(0, 1)
	if a == avoid or a.length() == 0:
		a = table.substr(0, 2)
	if a == avoid:
		a = table.substr(0, 3)
	return a
