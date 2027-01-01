class_name Portfolio
extends RefCounted
## [v194] Portfólio: o melhor SQL de cada empresa (de primeira, nível mais alto) e exportar em Markdown.
## G.save["portfolio"][empresa] = [{sql, title, msg, lvl, concept, date, first, hints}] (até 6 por empresa)

const PER_CO: int = 6


static func data() -> Dictionary:
	if not G.save.get("portfolio") is Dictionary:
		G.save["portfolio"] = {}
	return G.save["portfolio"]


static func score(e: Dictionary) -> float:
	return float(e.get("lvl", 1)) * 10.0 + (5.0 if bool(e.get("first", false)) else 0.0) - 2.0 * float(e.get("hints", 0)) + minf(3.0, float(str(e.get("sql", "")).length()) / 200.0)


## Chamado a cada entrega aprovada. Guarda se entrar entre os melhores (um por pedido).
static func offer(t: Dictionary) -> bool:
	var sqltxt: String = str(t.get("sql", "")).strip_edges()
	if sqltxt == "" or t.get("favor", false) or int(t.get("hints", 0)) >= 3:
		return false
	var e: Dictionary = {"id": str(t.get("id", "")), "sql": sqltxt, "title": str(t.get("title", "")), "msg": str(t.get("orig_msg", t.get("msg_pt", t.get("msg", "")))),
		"lvl": int(t.get("lvl", 1)), "concept": str(t.get("concept", "")), "date": Life.iso(), "first": int(t.get("tries", 1)) == 1,
		"hints": int(t.get("hints", 0)), "kind": str(t.get("kind", "write"))}
	var d: Dictionary = data()
	var list: Array = d.get(G.company, [])
	for i in list.size():
		if str(list[i].get("id", "")) == e["id"]:
			if score(e) > score(list[i]):
				list[i] = e
				d[G.company] = list
				return true
			return false
	list.append(e)
	list.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return score(a) > score(b))
	var kept: bool = list.find(e) < PER_CO
	d[G.company] = list.slice(0, PER_CO)
	return kept


static func markdown() -> String:
	var out: PackedStringArray = ["# Portfólio de SQL", "", "Consultas reais que escrevi no Trampo, separadas por empresa.", ""]
	var d: Dictionary = data()
	for co in d:
		var cname: String = str(G.COMPANIES.get(co, {}).get("name", co))
		out.append("## " + cname)
		out.append("")
		for e in d[co]:
			out.append("### %s (nível %d)" % [e.get("title", ""), int(e.get("lvl", 1))])
			out.append("")
			out.append("> " + str(e.get("msg", "")).replace("\n", " "))
			out.append("")
			var tags: PackedStringArray = []
			if str(e.get("concept", "")) != "":
				tags.append(str(e["concept"]))
			if bool(e.get("first", false)):
				tags.append("de primeira")
			if int(e.get("hints", 0)) == 0:
				tags.append("sem dica")
			out.append("_" + " · ".join(tags) + " · " + str(e.get("date", "")) + "_")
			out.append("")
			out.append("```sql")
			out.append(str(e.get("sql", "")))
			out.append("```")
			out.append("")
	return "\n".join(out)


static func export() -> String:
	var dir: String = OS.get_system_dir(OS.SYSTEM_DIR_DOCUMENTS)
	if dir == "":
		dir = OS.get_user_data_dir()
	var path: String = dir.path_join("Trampo - Portfolio SQL.md")
	var f: FileAccess = FileAccess.open(path, FileAccess.WRITE)
	if f == null:
		path = OS.get_user_data_dir().path_join("Portfolio SQL.md")
		f = FileAccess.open(path, FileAccess.WRITE)
		if f == null:
			return ""
	f.store_string(markdown())
	f.close()
	return path


static func tab() -> Control:
	var v: VBoxContainer = UI.vbox(12)
	var d: Dictionary = data()
	var n: int = 0
	for co in d:
		n += (d[co] as Array).size()
	var head: HBoxContainer = UI.hbox(12)
	var hl: Label = UI.wrap_label("Seus melhores SQL de cada empresa: de primeira, nível mais alto, sem dica. Serve para mostrar numa entrevista de verdade.", 17, UI.MUTED)
	hl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	head.add_child(hl)
	var info: Label = UI.label("", 15, Color("86efac"))
	if n > 0:
		head.add_child(UI.action("Exportar (.md)", Color("15803d"), func() -> void:
			var p: String = export()
			if p == "":
				info.text = "Não consegui salvar o arquivo."
			else:
				info.text = "Salvo em " + p
				OS.shell_open(p.get_base_dir())
				Sfx.play("ok"), false, 16))
	v.add_child(head)
	v.add_child(info)
	if n == 0:
		v.add_child(UI.wrap_label("Ainda vazio. Entregue pedidos de primeira e eles aparecem aqui.", 18, UI.TEXT))
		return v
	for co in d:
		var c: Dictionary = G.COMPANIES.get(co, {})
		v.add_child(UI.label(str(c.get("name", co)), 22, c.get("color", Color.WHITE), G.font_bold))
		for e in d[co]:
			var p2: PanelContainer = PanelContainer.new()
			var st: StyleBoxFlat = UI._flat(Color(1, 1, 1, 0.05), 8)
			UI._pad(st, 12, 8)
			p2.add_theme_stylebox_override("panel", st)
			var ev: VBoxContainer = UI.vbox(4)
			var hh: HBoxContainer = UI.hbox(8)
			hh.add_child(UI.label(str(e.get("title", "")), 17, Color.WHITE, G.font_bold))
			hh.add_child(UI.chip("Nível %d" % int(e.get("lvl", 1)), c.get("color", UI.BLUE), 12))
			if bool(e.get("first", false)):
				hh.add_child(UI.chip("de primeira", UI.GREEN, 12))
			ev.add_child(hh)
			ev.add_child(UI.wrap_label(str(e.get("msg", "")), 14, UI.MUTED))
			ev.add_child(UI.wrap_label(str(e.get("sql", "")), 14, Color("d1fae5"), G.font_mono))
			p2.add_child(ev)
			v.add_child(p2)
	return v
