class_name XRayApp
extends VBoxContainer
## Raio-X da consulta: mostra a ordem em que o banco pensa (FROM/JOIN, WHERE, GROUP BY, resultado),
## com as linhas se mexendo (Tween). Até 12 linhas.

const ROW_H: float = 24.0
const MAX_ROWS: int = 12
const GROUP_COLORS: Array = [Color("60a5fa"), Color("f472b6"), Color("34d399"), Color("fbbf24"), Color("a78bfa"), Color("fb923c"), Color("22d3ee"), Color("f87171")]

var day: Day
var big: bool = false
var stage: Control
var step_l: Label
var parts: Dictionary = {}
var _rows: Array = []  # [{node, data}]
var _step: int = 0
var _steps: Array = []


static func make(d: Day, is_big: bool = false) -> XRayApp:
	var x: XRayApp = XRayApp.new()
	x.day = d
	x.big = is_big
	x.name = "Raio-X"
	x._build()
	return x


func _build() -> void:
	size_flags_vertical = Control.SIZE_EXPAND_FILL
	add_theme_constant_override("separation", 6)
	var row: HBoxContainer = UI.hbox(6)
	row.add_child(UI.action("Raio-X do editor", Color("0e7490"), func() -> void: start(_editor_sql()), false, 14))
	row.add_child(UI.ghost("Próximo passo", func() -> void: next_step(), 13))
	if not big:
		row.add_child(UI.ghost("Grande", func() -> void:
			var x: XRayApp = XRayApp.make(day, true)
			ManualApp.popup(day, "Raio-X da consulta", x)
			x.start(_editor_sql()), 13))
	add_child(row)
	step_l = UI.wrap_label("Escreva uma consulta no editor e aperte Raio-X para ver a ordem em que o banco trabalha.", 14, Color("a5f3fc"))
	add_child(step_l)
	var sc: ScrollContainer = ScrollContainer.new()
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.custom_minimum_size.y = 220
	stage = Control.new()
	stage.custom_minimum_size = Vector2(260, ROW_H * (MAX_ROWS + 2))
	stage.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	stage.clip_contents = true
	sc.add_child(stage)
	add_child(sc)


func _editor_sql() -> String:
	var t: String = day.pc.editor.text
	var fv: FormatView = day.pc.work_view.get_node_or_null("FormatView") as FormatView
	if fv != null and fv._editor != null:
		t = fv._editor.text
	return t


## Separa as cláusulas de topo. Devolve {} se a consulta não é simples.
static func split(sql: String) -> Dictionary:
	var toks: Array = Mutate.tokens(SqlBox.clean(str(SqlBox.scan(sql)["code"])))
	var marks: Dictionary = {}
	for i in toks.size():
		var t: Dictionary = toks[i]
		if int(t["d"]) != 0 or t["k"] != "w":
			continue
		var u: String = t["u"]
		if u in ["WITH", "UNION", "EXCEPT", "INTERSECT"]:
			return {}
		if u in ["SELECT", "FROM", "WHERE", "HAVING", "LIMIT"] and not marks.has(u):
			marks[u] = i
		if u in ["GROUP", "ORDER"] and Mutate._u(toks, Mutate._nx(toks, i)) == "BY" and not marks.has(u):
			marks[u] = i
	if not marks.has("SELECT") or not marks.has("FROM"):
		return {}
	var order: Array = ["SELECT", "FROM", "WHERE", "GROUP", "HAVING", "ORDER", "LIMIT"]
	var out: Dictionary = {}
	for k in order:
		if not marks.has(k):
			continue
		var st: int = int(marks[k]) + 1
		if k in ["GROUP", "ORDER"]:
			st = Mutate._nx(toks, int(marks[k])) + 1
		var en: int = toks.size()
		for k2 in order:
			if marks.has(k2) and int(marks[k2]) > int(marks[k]) and int(marks[k2]) < en:
				en = int(marks[k2])
		out[k] = Mutate._text(toks, st, en)
	return out


func start(sql: String) -> void:
	parts = split(sql)
	_clear()
	_step = 0
	_steps.clear()
	if parts.is_empty():
		step_l.text = "Raio-X só de consulta simples (sem WITH ou UNION). Rode as partes separadas."
		return
	_steps.append("from")
	if parts.has("WHERE"):
		_steps.append("where")
	if parts.has("GROUP"):
		_steps.append("group")
	_steps.append("final")
	next_step()


func _clear() -> void:
	for r in _rows:
		(r["node"] as Node).queue_free()
	_rows.clear()
	for h in _heads:
		(h as Node).queue_free()
	_heads.clear()


func next_step() -> void:
	if _step >= _steps.size():
		return
	var s: String = _steps[_step]
	_step += 1
	var from: String = str(parts["FROM"])
	match s:
		"from":
			var r: Dictionary = day.sql.run("SELECT * FROM %s LIMIT %d" % [from, MAX_ROWS])
			if not r.get("ok", false):
				step_l.text = "Não deu: " + str(r.get("err", ""))
				return
			var total: Array = day.sql.select("SELECT COUNT(*) AS n FROM %s" % from)
			var n: int = int(total[0]["n"]) if total.size() > 0 else 0
			step_l.text = "1. FROM%s: o banco começa juntando as linhas (%d no total%s)." % [" + JOIN" if from.to_upper().find("JOIN") >= 0 else "", n, ", mostrando %d" % MAX_ROWS if n > MAX_ROWS else ""]
			_show_rows(r, [])
		"where":
			var r2: Dictionary = day.sql.run("SELECT *, CASE WHEN (%s) THEN 1 ELSE 0 END AS _k FROM %s LIMIT %d" % [parts["WHERE"], from, MAX_ROWS])
			if not r2.get("ok", false):
				step_l.text = "Não deu: " + str(r2.get("err", ""))
				return
			step_l.text = "2. WHERE %s: risca as linhas que não passam." % parts["WHERE"]
			var keep: Array = []
			for row in r2["rows"]:
				keep.append(int(row[(row as Array).size() - 1]) == 1)
			for i in _rows.size():
				if i < keep.size() and not keep[i]:
					var nd: Control = _rows[i]["node"]
					var tw: Tween = nd.create_tween()
					tw.tween_interval(0.08 * i)
					tw.tween_property(nd, "modulate", Color(1, 0.35, 0.35, 0.25), 0.35)
					_rows[i]["gone"] = true
		"group":
			var w: String = (" WHERE " + str(parts["WHERE"])) if parts.has("WHERE") else ""
			var r3: Dictionary = day.sql.run("SELECT *, (%s) AS _g FROM %s%s LIMIT %d" % [str(parts["GROUP"]).replace(",", " || '·' || "), from, w, MAX_ROWS])
			if not r3.get("ok", false):
				step_l.text = "Não deu: " + str(r3.get("err", ""))
				return
			step_l.text = "3. GROUP BY %s: as linhas vão para baldes; cada balde vira 1 linha com a conta." % parts["GROUP"]
			_clear()
			_show_rows(r3, [])
			var keys: Array = []
			for row in r3["rows"]:
				var g: String = str(row[(row as Array).size() - 1])
				if not keys.has(g):
					keys.append(g)
			# junta os do mesmo grupo (as linhas voam para o balde)
			var order: Array = []
			for k in keys:
				for i in _rows.size():
					if str(_rows[i]["g"]) == k:
						order.append(i)
			for pos in order.size():
				var idx: int = order[pos]
				var nd2: Control = _rows[idx]["node"]
				var gi: int = keys.find(_rows[idx]["g"])
				var col: Color = GROUP_COLORS[gi % GROUP_COLORS.size()]
				var tw2: Tween = nd2.create_tween().set_parallel()
				tw2.tween_property(nd2, "position:y", ROW_H * (pos + 1) + gi * 4.0, 0.6).set_delay(0.3).set_trans(Tween.TRANS_BACK)
				tw2.tween_property(nd2, "self_modulate", col.lightened(0.3), 0.4).set_delay(0.3)
		"final":
			var full: String = "SELECT %s FROM %s" % [parts["SELECT"], from]
			for k in ["WHERE", "GROUP", "HAVING", "ORDER", "LIMIT"]:
				if parts.has(k):
					full += {"WHERE": " WHERE ", "GROUP": " GROUP BY ", "HAVING": " HAVING ", "ORDER": " ORDER BY ", "LIMIT": " LIMIT "}[k] + str(parts[k])
			var r4: Dictionary = day.sql.run(full, MAX_ROWS)
			if not r4.get("ok", false):
				step_l.text = "Não deu: " + str(r4.get("err", ""))
				return
			var bits: PackedStringArray = []
			if parts.has("HAVING"):
				bits.append("HAVING apaga baldes")
			bits.append("SELECT escolhe as colunas")
			if parts.has("ORDER"):
				bits.append("ORDER BY ordena")
			if parts.has("LIMIT"):
				bits.append("LIMIT corta")
			step_l.text = "%d. %s. Pronto!" % [_steps.size(), ", ".join(bits)]
			_clear()
			_show_rows(r4, [])


func _show_rows(r: Dictionary, _hl: Array) -> void:
	var cols: Array = r["cols"]
	var show: Array = []
	for i in cols.size():
		if str(cols[i]) != "_k" and str(cols[i]) != "_g" and show.size() < (6 if big else 4):
			show.append(i)
	var head: Label = UI.label("  ".join(PackedStringArray(show.map(func(i: int) -> String: return str(cols[i]).left(10).rpad(10)))), 13, UI.MUTED, G.font_mono_bold)
	head.position = Vector2(4, 0)
	stage.add_child(head)
	_rows.append({"node": head, "g": "", "head": true})
	var rows: Array = r["rows"]
	for ri in mini(rows.size(), MAX_ROWS):
		var row: Array = rows[ri]
		var p: PanelContainer = PanelContainer.new()
		var s: StyleBoxFlat = UI._flat(Color("1e293b"), 4)
		UI._pad(s, 4, 1)
		p.add_theme_stylebox_override("panel", s)
		var txt: PackedStringArray = []
		for i in show:
			txt.append(FormatView.cell_txt(row[i]).left(10).rpad(10))
		p.add_child(UI.label("  ".join(txt), 13, Color("e2e8f0"), G.font_mono))
		p.position = Vector2(-300, ROW_H * (ri + 1))
		stage.add_child(p)
		var tw: Tween = p.create_tween()
		tw.tween_interval(0.05 * ri)
		tw.tween_property(p, "position:x", 4.0, 0.35).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
		var g: String = ""
		if cols.has("_g"):
			g = str(row[cols.find("_g")])
		_rows.append({"node": p, "g": g})
	# o cabeçalho não entra nas animações por índice
	var hd: Dictionary = _rows.pop_front() if _rows.size() > 0 and _rows[0].get("head", false) else {}
	if not hd.is_empty():
		_heads.append(hd["node"])


var _heads: Array = []
