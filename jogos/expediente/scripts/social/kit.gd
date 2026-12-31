class_name SocialKit
extends RefCounted
## Utilidades dos sistemas sociais: pedidos já vistos, gente presente, andar até a mesa do jogador.


## Pedidos da empresa (instanciados) dentro do nível do cargo. Os já vistos vêm primeiro.
static func pool(kinds: Array = ["write"], exclude: Array = []) -> Array:
	var c: String = G.company
	var cd: Dictionary = G.comp()
	var max_lvl: int = mini(int(cd.get("base_lvl", 1)) + G.cargo_index(c), int(cd.get("max_lvl", 5)))
	var seen: Dictionary = G.career(c).get("seen", {})
	var out: Array = []
	for t in G.load_tasks(c):
		if int(t["lvl"]) > max_lvl or not kinds.has(str(t.get("kind", "write"))) or exclude.has(t["id"]):
			continue
		out.append(t)
	out.shuffle()
	out.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return int(seen.has(a["id"])) > int(seen.has(b["id"])))
	var inst: Array = []
	for t in out:
		inst.append(G.instantiate_task(t))
	return inst


## Colegas do time que estão no prédio (sem os remotos). `but` = ids para deixar de fora.
static func team_here(day: Day, but: Array = []) -> Array:
	var out: Array = []
	for pid in G.comp()["team"]:
		if but.has(pid) or bool(G.person(pid).get("remote", false)):
			continue
		if day != null and day.office != null and not day.office.people.has(pid):
			continue
		out.append(str(pid))
	return out


static func today_ids(day: Day) -> Array:
	var ids: Array = []
	for t in day.tasks:
		ids.append(str(t.get("id", "")))
	return ids


## Leva o colega até o lado da mesa do jogador (não mexe na visita do Day).
static func walk_to_desk(day: Day, pid: String, dx: float = 30.0, cb: Callable = Callable()) -> void:
	var o: Office = day.office
	if o == null or not o.people.has(pid) or o.visitor_id == pid:
		if cb.is_valid():
			cb.call()
		return
	var p: Pawn = o.people[pid]
	var my: int = o._go(p, int(o.player_desk["floor"]), float(o.player_desk["x"]) + dx)
	o._after_trip(p, my, func() -> void:
		p.face(-1)
		if cb.is_valid():
			cb.call())


static func send_home(day: Day, pid: String) -> void:
	var o: Office = day.office
	if o == null or not o.people.has(pid) or o.visitor_id == pid:
		return
	o._send_home(o.people[pid], pid)


## Bloco de código para mostrar dentro de uma cena.
static func code_block(sql: String) -> PanelContainer:
	var p: PanelContainer = PanelContainer.new()
	var s: StyleBoxFlat = UI._flat(Color("0a0d14"), 0)
	s.border_color = Color("334155")
	s.border_width_left = 4
	UI._pad(s, 14, 10)
	p.add_theme_stylebox_override("panel", s)
	var l: Label = UI.wrap_label(sql, 17, Color("e2e8f0"), G.font_mono)
	l.custom_minimum_size.x = 600
	p.add_child(l)
	return p


## Primeira tabela do FROM de uma consulta.
static func main_table(sql: String) -> String:
	var m: RegExMatch = RegEx.create_from_string("(?i)\\bFROM\\s+([a-z_][a-z_0-9]*)").search(sql)
	return m.get_string(1) if m else ""


static func count_rows(box: SqlBox, table: String) -> int:
	var r: Array = box.select("SELECT COUNT(*) AS n FROM " + table)
	return int(r[0]["n"]) if not r.is_empty() else 0


## 3 opções com a certa em posição sorteada. Devolve [opções, índice certo].
static func options3(right: String, wrongs: Array) -> Array:
	var opts: Array = [right]
	for w in wrongs:
		if opts.size() >= 3:
			break
		if not opts.has(str(w)):
			opts.append(str(w))
	opts.shuffle()
	return [opts, opts.find(right)]
