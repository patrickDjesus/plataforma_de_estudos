class_name ManualApp
extends VBoxContainer
## App "Manual" do PC: uma página por conceito, trancada até ele ver o conceito.
## O exemplo é montado com as tabelas da empresa atual e roda ali mesmo.

var day: Day
var tree: Tree
var page: VBoxContainer
var cur_id: String = ""


static func make(d: Day) -> ManualApp:
	var m: ManualApp = ManualApp.new()
	m.day = d
	m._build()
	return m


## Janela grande por cima do PC (os apps do lado ficam estreitos).
static func popup(d: Day, title: String, c: Control) -> void:
	var cover: ColorRect = ColorRect.new()
	cover.color = Color(0.02, 0.03, 0.05, 0.7)
	cover.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var p: PanelContainer = UI.panel(Color("111827"), 14)
	p.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	p.offset_left = 90
	p.offset_right = -90
	p.offset_top = 70
	p.offset_bottom = -50
	var v: VBoxContainer = UI.vbox(10)
	var h: HBoxContainer = UI.hbox(10)
	h.add_child(UI.label(title, 26, Color.WHITE, G.font_title))
	h.add_child(UI.spacer())
	h.add_child(UI.ghost("Fechar", func() -> void: cover.queue_free(), 15))
	v.add_child(h)
	c.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(c)
	p.add_child(v)
	cover.add_child(p)
	d.pc.add_child(cover)
	UI.pop(p)


func _build() -> void:
	name = "Manual"
	size_flags_vertical = Control.SIZE_EXPAND_FILL
	add_theme_constant_override("separation", 8)
	var mk: Dictionary = G.save.get("mistakes", {})
	if not mk.is_empty():
		var ks: Array = mk.keys()
		ks.sort_custom(func(a: Variant, b: Variant) -> bool: return int(mk[a]) > int(mk[b]))
		var names: PackedStringArray = []
		for k in ks.slice(0, 3):
			names.append(str(Check.MISTAKE_NAMES.get(k, k)))
		add_child(UI.wrap_label("Seus erros clássicos: " + ", ".join(names), 13, Color("fcd34d")))
	tree = Tree.new()
	tree.hide_root = true
	tree.custom_minimum_size.y = 170
	tree.size_flags_vertical = Control.SIZE_EXPAND_FILL
	tree.add_theme_font_size_override("font_size", 14)
	var root: TreeItem = tree.create_item()
	for st in Concepts.STEPS.size():
		var cap: TreeItem = tree.create_item(root)
		cap.set_text(0, "%d. %s" % [st + 1, Concepts.STEPS[st]])
		cap.set_custom_color(0, UI.MUTED)
		cap.set_selectable(0, false)
		for id in Concepts.TRACK:
			if Concepts.step_of(id) != st + 1:
				continue
			var it: TreeItem = tree.create_item(cap)
			var open: bool = Mastery.seen(id)
			it.set_text(0, ("  " + Concepts.cname(id)) if open else "  ??? (ainda não viu)")
			it.set_custom_color(0, Mastery.COLORS[Mastery.state(id)] if open else Color(1, 1, 1, 0.25))
			it.set_metadata(0, id)
			it.set_selectable(0, open)
	tree.item_selected.connect(func() -> void: show_page(str(tree.get_selected().get_metadata(0))))
	add_child(tree)
	page = UI.vbox(6)
	add_child(page)
	add_child(UI.ghost("Abrir grande", func() -> void:
		var big: ManualApp = ManualApp.make(day)
		ManualApp.popup(day, "Manual de SQL", big)
		if cur_id != "":
			big.show_page(cur_id), 14))


func show_page(id: String) -> void:
	cur_id = id
	for c in page.get_children():
		c.queue_free()
	if not Concepts.TRACK.has(id) or not Mastery.seen(id):
		return
	var tr: Dictionary = Concepts.TRACK[id]
	var h: HBoxContainer = UI.hbox(8)
	h.add_child(UI.label(Concepts.cname(id), 20, Color.WHITE, G.font_bold))
	h.add_child(UI.chip(Mastery.SHORT[Mastery.state(id)], Mastery.COLORS[Mastery.state(id)], 12))
	page.add_child(h)
	page.add_child(UI.label("Memória: %d%%" % int(round(Mastery.strength(id) * 100.0)), 13, UI.MUTED))
	page.add_child(UI.wrap_label(str(tr["f"]), 15, UI.TEXT))
	var ex: String = example(id, day.sql)
	var cp: PanelContainer = PanelContainer.new()
	var s: StyleBoxFlat = UI._flat(Color("0a0d14"), 8)
	UI._pad(s, 10, 8)
	cp.add_theme_stylebox_override("panel", s)
	cp.add_child(UI.wrap_label(ex, 14, Color("e2e8f0"), G.font_mono))
	page.add_child(cp)
	var info: Label = UI.label("", 13, UI.MUTED)
	page.add_child(UI.action("Rodar aqui", Color("334155"), func() -> void:
		var r: Dictionary = day.sql.run(ex)
		day.pc._show_result(r, "Manual: " + Concepts.cname(id))
		info.text = ("%d linha%s no Resultado" % [(r["rows"] as Array).size(), "" if (r["rows"] as Array).size() == 1 else "s"]) if r.get("ok", false) else str(r.get("err", "")), false, 15))
	page.add_child(info)
	# [v194] caderno: os SQL que ele mesmo aprovou com esse conceito
	var mine: Array = (G.save.get("caderno", {}) as Dictionary).get(id, [])
	if not mine.is_empty():
		page.add_child(UI.label("Seus SQL aprovados (%d)" % mine.size(), 15, Color("86efac"), G.font_bold))
		for e in mine:
			var ep: PanelContainer = PanelContainer.new()
			var es: StyleBoxFlat = UI._flat(Color("0b1a12"), 8)
			UI._pad(es, 10, 6)
			ep.add_theme_stylebox_override("panel", es)
			var ev: VBoxContainer = UI.vbox(2)
			var co: String = str(G.COMPANIES.get(str(e.get("co", "")), {}).get("name", e.get("co", "")))
			ev.add_child(UI.label("%s · %s%s" % [e.get("title", ""), co, "  · de primeira" if bool(e.get("first", false)) else ""], 12, UI.MUTED))
			ev.add_child(UI.wrap_label(str(e.get("sql", "")), 13, Color("d1fae5"), G.font_mono))
			ep.add_child(ev)
			page.add_child(ep)


# ---------------------------------------------------------------- exemplo com as tabelas da empresa

static func _cols(box: SqlBox) -> Dictionary:
	# acha uma tabela com texto e número, uma categoria e um par para JOIN (x_id)
	var out: Dictionary = {"t": "", "txt": "", "num": "", "cat": "", "date": "", "fk_t": "", "fk": "", "pk_t": "", "pk_txt": ""}
	var best: int = -1
	for t in box.tables:
		var txt: String = ""
		var num: String = ""
		var dt: String = ""
		for c in t["cols"]:
			var n: String = str(c["name"])
			var ty: String = str(c["type"]).to_upper()
			if n == "id" or n.ends_with("_id"):
				continue
			if (ty.find("TEXT") >= 0 or ty == "") and txt == "" and not n.contains("data") and not n.ends_with("_em"):
				txt = n
			if (ty.find("REAL") >= 0 or ty.find("INT") >= 0 or ty.find("NUM") >= 0) and num == "":
				num = n
			if n.contains("data") or n.ends_with("_em"):
				dt = n
		var sc: int = (2 if txt != "" else 0) + (2 if num != "" else 0) - int(t["rows"]) / 2000
		if sc > best:
			best = sc
			out["t"] = t["name"]
			out["txt"] = txt
			out["num"] = num
			out["date"] = dt
	for t in box.tables:
		for c in t["cols"]:
			var n2: String = str(c["name"])
			if n2.ends_with("_id") and out["fk"] == "":
				var target: String = n2.trim_suffix("_id")
				for t2 in box.tables:
					var tn: String = str(t2["name"])
					if tn == target or tn == target + "s" or tn == target + "es":
						out["fk_t"] = t["name"]
						out["fk"] = n2
						out["pk_t"] = tn
						for c2 in t2["cols"]:
							if str(c2["type"]).to_upper().find("TEXT") >= 0 and out["pk_txt"] == "":
								out["pk_txt"] = c2["name"]
	if out["txt"] != "":
		var vals: Array = box.select("SELECT %s AS v, COUNT(*) AS n FROM %s GROUP BY %s" % [out["txt"], out["t"], out["txt"]])
		if vals.size() > 1 and vals.size() <= 12:
			out["cat"] = out["txt"]
	if out["cat"] == "":
		for t in box.tables:
			if t["name"] != out["t"]:
				continue
			for c in t["cols"]:
				var ty2: String = str(c["type"]).to_upper()
				if ty2.find("TEXT") < 0:
					continue
				var k: Array = box.select("SELECT COUNT(DISTINCT %s) AS n FROM %s" % [c["name"], t["name"]])
				if k.size() > 0 and int(k[0]["n"]) > 1 and int(k[0]["n"]) <= 12:
					out["cat"] = c["name"]
					break
	if out["cat"] == "":
		out["cat"] = out["txt"]
	return out


static func example(id: String, box: SqlBox) -> String:
	var c: Dictionary = _cols(box)
	var t: String = c["t"]
	var txt: String = c["txt"] if c["txt"] != "" else "*"
	var num: String = c["num"] if c["num"] != "" else "id"
	var cat: String = c["cat"]
	var avg: float = 0.0
	var a: Array = box.select("SELECT AVG(%s) AS m FROM %s" % [num, t])
	if a.size() > 0 and a[0]["m"] != null:
		avg = snappedf(float(a[0]["m"]), 1.0)
	var v1: String = ""
	var v2: String = ""
	var vs: Array = box.select("SELECT DISTINCT %s AS v FROM %s WHERE %s IS NOT NULL LIMIT 2" % [cat, t, cat])
	if vs.size() > 0:
		v1 = str(vs[0]["v"]).replace("'", "''")
	if vs.size() > 1:
		v2 = str(vs[1]["v"]).replace("'", "''")
	var fk_t: String = c["fk_t"]
	var pk_t: String = c["pk_t"]
	var fk: String = c["fk"]
	var pk_txt: String = c["pk_txt"] if c["pk_txt"] != "" else "id"
	var date: String = c["date"]
	var piece: String = v1.substr(0, 3)
	match id:
		"select":
			return "SELECT %s, %s\nFROM %s\nLIMIT 5" % [txt, num, t]
		"distinct":
			return "SELECT DISTINCT %s\nFROM %s" % [cat, t]
		"limit":
			return "SELECT %s\nFROM %s\nLIMIT 3" % [txt, t]
		"where":
			return "SELECT %s, %s\nFROM %s\nWHERE %s > %s" % [txt, num, t, num, str(avg)]
		"and_or":
			return "SELECT %s, %s\nFROM %s\nWHERE %s > %s AND %s = '%s'" % [txt, num, t, num, str(avg), cat, v1]
		"in":
			return "SELECT %s, %s\nFROM %s\nWHERE %s IN ('%s', '%s')" % [txt, cat, t, cat, v1, v2]
		"like":
			return "SELECT %s\nFROM %s\nWHERE %s LIKE '%%%s%%'" % [cat, t, cat, piece]
		"is_null":
			return "SELECT COUNT(*)\nFROM %s\nWHERE %s IS NULL" % [t, txt]
		"order_by":
			return "SELECT %s, %s\nFROM %s\nORDER BY %s DESC\nLIMIT 5" % [txt, num, t, num]
		"calc":
			return "SELECT %s, %s, %s * 2 AS dobro\nFROM %s\nLIMIT 5" % [txt, num, num, t]
		"round":
			return "SELECT ROUND(AVG(%s), 2) AS media\nFROM %s" % [num, t]
		"cast":
			return "SELECT 7 / 2 AS inteiro,\n       CAST(7 AS REAL) / 2 AS com_virgula"
		"case":
			return "SELECT %s,\n  CASE WHEN %s > %s THEN 'alto' ELSE 'baixo' END AS faixa\nFROM %s\nLIMIT 6" % [txt, num, str(avg), t]
		"coalesce":
			return "SELECT COALESCE(NULL, 'vazio') AS troca,\n       COALESCE(%s, 'sem') AS valor\nFROM %s\nLIMIT 5" % [txt, t]
		"datas":
			if date != "":
				var dtab: String = _table_with(box, date)
				return "SELECT %s, strftime('%%m', %s) AS mes\nFROM %s\nLIMIT 5" % [date, date, dtab]
			return "SELECT date('%s', '-7 days') AS semana_passada" % box.today
		"agg":
			return "SELECT COUNT(*), SUM(%s), AVG(%s), MAX(%s)\nFROM %s" % [num, num, num, t]
		"count_distinct":
			return "SELECT COUNT(DISTINCT %s)\nFROM %s" % [cat, t]
		"group_by":
			return "SELECT %s, COUNT(*) AS n\nFROM %s\nGROUP BY %s" % [cat, t, cat]
		"having":
			return "SELECT %s, COUNT(*) AS n\nFROM %s\nGROUP BY %s\nHAVING COUNT(*) > 1" % [cat, t, cat]
	if fk_t != "" and pk_t != "":
		match id:
			"join", "self_join":
				return "SELECT b.%s, a.*\nFROM %s a\nJOIN %s b ON b.id = a.%s\nLIMIT 5" % [pk_txt, fk_t, pk_t, fk]
			"left_join":
				return "SELECT b.%s, COUNT(a.%s) AS n\nFROM %s b\nLEFT JOIN %s a ON a.%s = b.id\nGROUP BY b.id" % [pk_txt, fk, pk_t, fk_t, fk]
			"anti_join":
				return "SELECT b.%s\nFROM %s b\nLEFT JOIN %s a ON a.%s = b.id\nWHERE a.%s IS NULL" % [pk_txt, pk_t, fk_t, fk, fk]
			"sub_in":
				return "SELECT %s\nFROM %s\nWHERE id IN (SELECT %s FROM %s)\nLIMIT 5" % [pk_txt, pk_t, fk, fk_t]
			"exists":
				return "SELECT b.%s\nFROM %s b\nWHERE NOT EXISTS (\n  SELECT 1 FROM %s a WHERE a.%s = b.id)" % [pk_txt, pk_t, fk_t, fk]
	match id:
		"sub_escalar":
			return "SELECT %s, %s\nFROM %s\nWHERE %s > (SELECT AVG(%s) FROM %s)" % [txt, num, t, num, num, t]
		"union":
			return "SELECT '%s' AS grupo, COUNT(*) FROM %s WHERE %s = '%s'\nUNION ALL\nSELECT '%s', COUNT(*) FROM %s WHERE %s = '%s'" % [v1, t, cat, v1, v2, t, cat, v2]
		"cte":
			return "WITH altos AS (\n  SELECT %s, %s FROM %s WHERE %s > %s)\nSELECT COUNT(*) FROM altos" % [txt, num, t, num, str(avg)]
		"recursiva":
			return "WITH RECURSIVE n(x) AS (\n  SELECT 1 UNION ALL SELECT x + 1 FROM n WHERE x < 5)\nSELECT x FROM n"
		"row_number":
			return "SELECT %s, %s,\n  ROW_NUMBER() OVER (ORDER BY %s DESC) AS pos\nFROM %s\nLIMIT 5" % [txt, num, num, t]
		"rank":
			return "SELECT %s, %s,\n  RANK() OVER (ORDER BY %s DESC) AS pos\nFROM %s\nLIMIT 5" % [txt, num, num, t]
		"lag_lead":
			return "SELECT id, %s,\n  LAG(%s) OVER (ORDER BY id) AS anterior\nFROM %s\nLIMIT 5" % [num, num, t]
		"acumulado":
			return "SELECT id, %s,\n  SUM(%s) OVER (ORDER BY id) AS acumulado\nFROM %s\nLIMIT 6" % [num, num, t]
		"top_n_grupo":
			return "WITH r AS (\n  SELECT %s, %s, %s,\n    ROW_NUMBER() OVER (PARTITION BY %s ORDER BY %s DESC) AS p\n  FROM %s)\nSELECT * FROM r WHERE p = 1" % [cat, txt, num, cat, num, t]
		"dedup":
			return "WITH r AS (\n  SELECT %s, id,\n    ROW_NUMBER() OVER (PARTITION BY %s ORDER BY id) AS p\n  FROM %s)\nSELECT * FROM r WHERE p = 1" % [cat, cat, t]
		"gaps_islands":
			return "SELECT id,\n  id - ROW_NUMBER() OVER (ORDER BY id) AS ilha\nFROM %s\nLIMIT 8" % t
	return str(Concepts.TRACK.get(id, {}).get("ex", "SELECT 1"))


static func _table_with(box: SqlBox, col: String) -> String:
	for t in box.tables:
		for c in t["cols"]:
			if str(c["name"]) == col:
				return str(t["name"])
	return str(box.tables[0]["name"])
