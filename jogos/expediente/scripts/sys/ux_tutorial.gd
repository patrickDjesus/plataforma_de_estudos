extends DaySystem
## [leva I] Dia 1 jogável: 6 passos curtos com destaque na tela (andar, atender, abrir o PC, ler, rodar, entregar).
## Só liga quando ele bate o ponto no 1º dia numa empresa pequena (UxPrefs.want_tutorial). Dá para pular.

const STEPS: Array = [
	["Ande até a sua mesa", "A / D ou clique no chão"],
	["Espere na mesa: vem pedido", "Espaço aceita quando ela falar"],
	["Abra o computador", "Espaço ou clique no monitor"],
	["Leia o pedido", "clique em Entendi"],
	["Rode a consulta", "Ctrl+Enter ou botão Rodar"],
	["Ajuste e entregue", "Ctrl+Shift+Enter ou Entregar · Dica grátis hoje"],
]

var active: bool = false
var step: int = -1
var task: Dictionary = {}
var overlay: CanvasLayer
var spot: Spot
var coach: PanelContainer
var coach_l: Label
var coach_ok: Button
var skip_b: Button
var marker: WorldMarker
var _runs0: int = 0


func _init() -> void:
	order = 1


func on_start() -> void:
	if not UxPrefs.want_tutorial or not UxPrefs.tutorial_due(G.company) or not day.restored.is_empty():
		UxPrefs.want_tutorial = false
		return
	UxPrefs.want_tutorial = false
	_activate(0)


func _activate(from_step: int) -> void:
	active = true
	day.set_meta("tutorial", true)
	day.clock_hold = true
	# pedido do tutorial: o mais fácil, trazido pelo chefe; os outros esperam
	var best: Dictionary = {}
	for t in day.tasks:
		if str(t["status"]) == "futuro" and str(t.get("kind", "write")) == "write" and (best.is_empty() or int(t["lvl"]) < int(best["lvl"])):
			best = t
	if best.is_empty() and not day.tasks.is_empty():
		best = day.tasks[0]
	task = best
	for t in day.tasks:
		if t != task and str(t["status"]) == "futuro":
			t["arrive_at"] = 99999.0
	if not task.is_empty():
		task["free"] = 3  # dicas grátis no tutorial
		if str(task["status"]) == "futuro":
			task["from"] = G.comp()["boss"]
			task["via"] = "pessoa"
			task["arrive_at"] = 99999.0
	_build_overlay()
	marker = WorldMarker.new()
	marker.tut = self
	day.office.fx.add_child(marker)
	if from_step == 0:
		var o: Office = day.office
		o.player.stand_up()
		var dx: float = float(o.player_desk["x"])
		var x: float = dx - 80.0 if dx - 80.0 > 16.0 else dx + 80.0
		o.player.position.x = x
		o.player.face(1 if dx > x else -1)
	_go(from_step)


func _build_overlay() -> void:
	overlay = CanvasLayer.new()
	overlay.layer = 20
	add_child(overlay)
	var root: Control = Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.theme = UI.make_theme()
	root.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	overlay.add_child(root)
	spot = Spot.new()
	spot.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	spot.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(spot)
	coach = UI.px_panel(Color("fef3c7"), Vector2(14, 10))
	coach.custom_minimum_size.x = 380
	coach.visible = false
	var cv: VBoxContainer = UI.vbox(8)
	coach_l = UI.wrap_label("", 18, Color("1c1917"), G.font_bold)
	cv.add_child(coach_l)
	coach_ok = UI.px_button("Entendi", Color("16a34a"), func() -> void:
		if step == 3:
			_go(4), 18)
	coach_ok.size_flags_horizontal = Control.SIZE_SHRINK_END
	cv.add_child(coach_ok)
	coach.add_child(cv)
	root.add_child(coach)
	skip_b = UI.px_button("Pular tutorial", Color("44403c"), func() -> void: finish(true), 15)
	skip_b.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_LEFT)
	skip_b.grow_vertical = Control.GROW_DIRECTION_BEGIN
	skip_b.offset_left = 16
	skip_b.offset_bottom = -16
	root.add_child(skip_b)


func _go(i: int) -> void:
	step = i
	if step >= STEPS.size():
		finish(false)
		return
	day.set_meta("goal_override", {"text": "%d/6  %s" % [step + 1, STEPS[step][0]], "sub": STEPS[step][1], "color": UI.GOLD, "pid": "", "act": "tut"})
	Sfx.play("notify", 1.2)
	if step == 1 and not task.is_empty() and str(task["status"]) == "futuro":
		task["arrive_at"] = day.minute
	if step == 3 and not task.is_empty():
		task["deadline"] = day.end_min()
		day.pc.select(task)
	if step == 4 and not task.is_empty():
		_runs0 = int(task.get("runs", 0))
		var ed: CodeEdit = day.pc.editor
		if ed and ed.text.strip_edges() == "":
			var tb: String = _main_table()
			if tb != "":
				ed.text = "SELECT * FROM " + tb
				task["sql"] = ed.text


func _main_table() -> String:
	var sol: String = str(task.get("sol", "")).to_lower()
	for t in day.sql.tables:
		if sol.find(str(t["name"]).to_lower()) >= 0:
			return str(t["name"])
	return str(day.sql.tables[0]["name"]) if not day.sql.tables.is_empty() else ""


func finish(skipped: bool) -> void:
	if not active:
		return
	active = false
	G.save["tutorial_done"] = true
	G.write_save()
	day.remove_meta("goal_override")
	day.remove_meta("tutorial")
	day.clock_hold = false
	if overlay:
		overlay.queue_free()
	if marker:
		marker.queue_free()
	# o resto do dia: pedidos distribuídos até perto do fim
	var fut: Array = day.tasks.filter(func(t: Dictionary) -> bool: return str(t["status"]) == "futuro")
	var span: float = max(60.0, day.end_min() - 90.0 - day.minute)
	for i in fut.size():
		fut[i]["arrive_at"] = day.minute + 8.0 + span * float(i) / max(1, fut.size())
	if skipped:
		day._toast("Tutorial pulado. O que fazer agora fica no alto da tela.", UI.MUTED)
	else:
		day._toast("Pronto! Você já sabe o básico. O resto do dia é seu.", UI.GREEN)
		Sfx.play("promo")


var _pc_t: float = 0.0


func _process(_dt: float) -> void:
	if not active or day.over:
		return
	var o: Office = day.office
	match step:
		0:
			if o.player_near_desk() and not o._riding(o.player):
				_go(1)
		1:
			if not task.is_empty() and str(task["status"]) == "aberto":
				_go(2)
			elif day.talking:
				day.set_meta("goal_override", {"text": "2/6  %s trouxe um pedido" % G.person(task["from"])["name"], "sub": "Espaço aceita", "color": UI.GOLD, "pid": str(task["from"]), "act": "accept"})
		2:
			if day.in_pc:
				_pc_t += _dt
				if _pc_t > 0.5:  # espera a tela do PC abrir
					_go(3)
		4:
			if int(task.get("runs", 0)) > _runs0:
				_go(5)
		5:
			if str(task.get("status", "")) == "entregue":
				_go(6)
	if step >= 3 and step <= 5 and not day.in_pc and str(task.get("status", "")) == "aberto":
		day.set_meta("goal_override", {"text": "Volte ao computador", "sub": "Espaço", "color": UI.GOLD, "pid": "", "act": "open", "task": task})
	elif step >= 3 and step <= 5:
		day.set_meta("goal_override", {"text": "%d/6  %s" % [step + 1, STEPS[step][0]], "sub": STEPS[step][1], "color": UI.GOLD, "pid": "", "act": "none"})
	_update_spot()


func _update_spot() -> void:
	var pc: PCScreen = day.pc
	if not day.in_pc or step < 3 or step > 5 or day.paused:
		spot.rects = []
		coach.visible = false
		spot.queue_redraw()
		return
	var targets: Array = []
	var text: String = ""
	match step:
		3:
			if pc.pedidos and pc.pedidos.read_scroll and pc.pedidos.read_scroll.is_visible_in_tree():  # [integração] PC novo (leva B)
				targets.append(pc.pedidos.read_scroll.get_global_rect())
			text = "Este é o pedido de %s. Leia o que ela quer: quais colunas, qual filtro." % G.person(task["from"])["name"]
			spot.dim = 0.6
		4:
			if pc.editor:
				targets.append(pc.editor.get_global_rect())
			if pc.run_b:
				targets.append(pc.run_b.get_global_rect())
			text = "Já escrevi um começo. Rode para ver a tabela: Ctrl+Enter ou Rodar."
			spot.dim = 0.55
		5:
			if pc.editor:
				targets.append(pc.editor.get_global_rect())
			if pc.deliver_b:
				targets.append(pc.deliver_b.get_global_rect())
			if pc.pedidos and pc.pedidos.help_b and pc.pedidos.help_b.is_visible_in_tree():
				targets.append(pc.pedidos.help_b.get_global_rect())
			text = "Agora peça só o que ela quer e entregue. Travou? A Dica é grátis hoje."
			spot.dim = 0.0
	spot.rects = targets
	spot.queue_redraw()
	coach.visible = not targets.is_empty()
	coach_l.text = text
	coach_ok.visible = step == 3
	if coach.visible:
		var r0: Rect2 = targets[0]
		var vs: Vector2 = spot.size
		var pos: Vector2 = Vector2(r0.end.x - coach.size.x, r0.end.y + 14.0)
		if pos.y + 150.0 > vs.y:
			pos.y = r0.position.y - coach.size.y - 14.0
		if step == 4 or step == 5:
			pos = Vector2(r0.end.x - coach.size.x - 10.0, r0.position.y + 10.0)
		pos.x = clampf(pos.x, 10.0, vs.x - coach.size.x - 10.0)
		pos.y = clampf(pos.y, 10.0, vs.y - coach.size.y - 10.0)
		coach.position = pos


func snapshot() -> Dictionary:
	return {"active": active, "step": step, "task": int(task.get("uid", -1)) if not task.is_empty() else -1}


func restore(d: Dictionary) -> void:
	if not bool(d.get("active", false)):
		return
	var st: int = int(d.get("step", 0))
	_activate(clampi(st, 1, 5))
	for t in day.tasks:
		if int(t.get("uid", -2)) == int(d.get("task", -1)):
			task = t
	if st >= 2 and str(task.get("status", "")) == "aberto":
		_go(st)


## Escurece tudo menos os retângulos e pisca uma moldura dourada em volta deles.
class Spot:
	extends Control
	var rects: Array = []
	var dim: float = 0.55

	func _process(_dt: float) -> void:
		if not rects.is_empty():
			queue_redraw()

	func _draw() -> void:
		if rects.is_empty():
			return
		var full: Rect2 = Rect2(Vector2.ZERO, size)
		if dim > 0.0:
			var u: Rect2 = rects[0]
			for r in rects:
				u = u.merge(r)
			u = u.grow(8)
			var c: Color = Color(0.01, 0.02, 0.04, dim)
			draw_rect(Rect2(0, 0, full.size.x, u.position.y), c)
			draw_rect(Rect2(0, u.end.y, full.size.x, full.size.y - u.end.y), c)
			draw_rect(Rect2(0, u.position.y, u.position.x, u.size.y), c)
			draw_rect(Rect2(u.end.x, u.position.y, full.size.x - u.end.x, u.size.y), c)
		var k: float = 0.5 + 0.5 * sin(Time.get_ticks_msec() / 180.0)
		for r in rects:
			var g: Rect2 = (r as Rect2).grow(6.0 + 2.0 * k)
			draw_rect(g, UI.INK, false, 6.0)
			draw_rect(g, Color(UI.GOLD, 0.6 + 0.4 * k), false, 3.0)


## No prédio: seta pulando sobre a mesa e teclas A / D perto do jogador.
class WorldMarker:
	extends Node2D
	var tut: Node

	func _process(_dt: float) -> void:
		queue_redraw()

	func _draw() -> void:
		if not is_instance_valid(tut):
			return
		var d: Day = tut.get("day")
		if d == null or not is_instance_valid(d) or d.in_pc or int(tut.get("step")) > 2:
			return
		var o: Office = d.office
		var st: int = int(tut.get("step"))
		var bob: float = round(sin(Time.get_ticks_msec() / 160.0) * 2.0)
		var dx: float = float(o.player_desk["x"])
		var dy: float = o.fy(int(o.player_desk["floor"]))
		var ax: float = round(dx + 8.0)
		var ay: float = dy - 66.0 + bob
		draw_colored_polygon(PackedVector2Array([Vector2(ax - 7, ay - 1), Vector2(ax + 7, ay - 1), Vector2(ax, ay + 8)]), UI.INK)
		draw_colored_polygon(PackedVector2Array([Vector2(ax - 5, ay), Vector2(ax + 5, ay), Vector2(ax, ay + 5)]), UI.GOLD)
		draw_rect(Rect2(ax - 2, ay - 8, 4, 8), UI.INK)
		draw_rect(Rect2(ax - 1, ay - 7, 2, 7), UI.GOLD)
		if st == 0 and o.player and not o.player.sitting:
			var p: Vector2 = o.player.position
			_key(Vector2(p.x - 16, p.y - 40), "A")
			_key(Vector2(p.x + 7, p.y - 40), "D")

	func _key(at: Vector2, k: String) -> void:
		var r: Rect2 = Rect2(round(at.x), round(at.y), 10, 10)
		draw_rect(r.grow(1), UI.INK)
		draw_rect(r, Color("f8fafc"))
		draw_rect(Rect2(r.position.x, r.end.y - 2, r.size.x, 2), Color("94a3b8"))
		draw_string(Px.bold(), Vector2(r.position.x + 2, r.position.y + 8), k, HORIZONTAL_ALIGNMENT_LEFT, -1, Px.FS, Color("111827"))
