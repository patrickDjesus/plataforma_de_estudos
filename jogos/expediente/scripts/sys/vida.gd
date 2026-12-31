extends DaySystem
## Leva E: o que a vida fora do trabalho traz para o expediente.
## Café do bairro = chefe de bom humor; livro lido = 1 dica grátis; aparelhos da loja:
## segundo monitor (esquema aberto), cadeira boa (+10% de prazo), livro de bolso (1 dica Ideia grátis).

var free_hints: int = 0
var used: Array = []


func on_start() -> void:
	order = 60
	var b: Dictionary = Life.take_buffs()
	if int(b.get("cafe", 0)) > 0:
		day.mood = clampf(day.mood + 8.0, 0.0, 100.0)
		used.append("Café do bairro: chefe começou de bom humor.")
	free_hints = int(b.get("hints", 0))
	if free_hints > 0:
		used.append("Livro da biblioteca: %d dica grátis." % free_hints)
	if Life.has_item("livro_sql"):
		free_hints += 1
		used.append("Livro de SQL de bolso: 1 dica grátis.")
	if Life.has_item("cadeira"):
		day.mods["deadline"] = float(day.mods.get("deadline", 1.0)) * 1.1
		used.append("Cadeira boa: prazos 10% mais longos.")
	if Life.has_item("monitor"):
		_open_schema()
		used.append("Segundo monitor: esquema sempre aberto.")
	if not used.is_empty() and day.has_method("_toast"):
		day.call("_toast", " ".join(used.slice(0, 2)), Color("0f766e"))


func on_task_arrived(t: Dictionary) -> void:
	if free_hints > 0:
		free_hints -= 1
		t["free"] = int(t.get("free", 0)) + 1
	if Life.has_item("monitor"):
		_open_schema()


func _open_schema() -> void:
	var pc: Variant = day.get("pc")
	if pc == null or not is_instance_valid(pc):
		return
	var tabs: Variant = pc.get("right_tabs")
	if tabs is TabContainer:
		(tabs as TabContainer).current_tab = 0
	var tree: Variant = pc.get("schema_tree")
	if tree is Tree and (tree as Tree).get_root():
		for it in (tree as Tree).get_root().get_children():
			(it as TreeItem).collapsed = false


func on_end(_r: Dictionary) -> void:
	if not used.is_empty():
		day.report_extra.append({"title": "Da sua vida", "lines": used})
