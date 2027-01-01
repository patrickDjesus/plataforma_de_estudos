extends DaySystem
## [leva I] Experiência no expediente: salva no meio do dia, anota erros/comandos no diário, metas do dia,
## dicas que aparecem uma vez, teclas M/J, clique numa pessoa para conversar, marca de paciência sobre quem espera.

var mark: VisitMark
var _last_save_h: int = -1
var _chat_seen: Dictionary = {}


func _init() -> void:
	order = 5


func on_start() -> void:
	mark = VisitMark.new()
	mark.day = day
	day.office.fx.add_child(mark)
	day.set_meta("ux_goals", UxGoals.pick(day))


func on_minute(m: int) -> void:
	# grava a cada hora cheia
	if m % 60 == 0 and m / 60 != _last_save_h and m > int(Day.START):
		_last_save_h = m / 60
		DaySave.write(day)
	if m == int(day.end_min()) - 60:
		day._toast("Falta 1 hora para acabar o expediente.", UI.AMBER)
	if m == int(day.end_min()) - 15:
		day._toast("15 minutos para fechar o expediente!", UI.RED)


func on_task_arrived(t: Dictionary) -> void:
	if str(t.get("via", "")) == "chat":
		if UI.tip_once("primeiro_chat"):
			day._toast("Pedido pelo chat: ele fica no seu PC, com prazo. Não precisa ninguém vir.", Color("60a5fa"))
	DaySave.write(day)


func on_deliver(t: Dictionary, res: Dictionary) -> void:
	var ms: Array = G.ensure("ux_mistakes", [])
	if bool(res.get("ok", false)):
		var c: String = str(t.get("concept", ""))
		if c != "":
			var sq: Dictionary = G.ensure("ux_sql", {})
			sq[c] = {"sql": str(t.get("sql", "")), "title": str(t["title"])}
		for m in ms:
			if str(m.get("id", "")) == str(t.get("id", "")) and str(m.get("d", "")) == G.today_iso():
				m["fixed"] = true
		if bool(t.get("late", false)) and UI.tip_once("primeiro_atraso"):
			day._toast("Entrega atrasada paga metade. O próximo prazo fica no canto esquerdo.", UI.AMBER)
	elif res.has("cmp"):
		if int(t.get("tries", 0)) == 1:
			ms.push_front({"id": str(t.get("id", "")), "d": G.today_iso(), "title": str(t["title"]), "concept": str(t.get("concept", "")),
				"sql": str(t.get("sql", "")), "sol": str(t.get("sol", "")), "why": str(res.get("say", "")), "kind": "voltou", "e": G.company})
			if ms.size() > 60:
				ms.resize(60)
		if UI.tip_once("primeira_devolucao"):
			day._toast("Voltou? Leia o motivo e tente de novo. Semana de Auditoria: cada devolução tira 3 de reputação." if day.mods.get("audit", false) else "Voltou? Leia o motivo e tente de novo. Errar não custa nada, só a 1ª vez vale +20%.", UI.AMBER)
	DaySave.write(day)


func on_end(_pre: Dictionary) -> void:
	var ms: Array = G.ensure("ux_mistakes", [])
	for t in day.tasks:
		if str(t["status"]) in ["aberto"] and not bool(t.get("favor", false)):
			ms.push_front({"id": str(t.get("id", "")), "d": G.today_iso(), "title": str(t["title"]), "concept": str(t.get("concept", "")),
				"sql": str(t.get("sql", "")), "sol": str(t.get("sol", "")), "why": "Ficou sem entregar.", "kind": "perdido", "e": G.company})
	if ms.size() > 60:
		ms.resize(60)
	var lines: Array = []
	var n: int = 0
	for gl in UxGoals.status(day):
		if bool(gl["ok"]):
			n += 1
		lines.append(("Feito: " if bool(gl["ok"]) else "Faltou: ") + str(gl["t"]))
	if n > 0:
		day.add_rep(3.0 * n)
		lines.append("+%d de reputação pelas metas" % (3 * n))
	day.report_extra.append({"title": "Metas do dia", "lines": lines})


func on_key(k: InputEventKey) -> bool:
	if k.keycode == KEY_M:
		day.open_pause("Mapa")
		return true
	if k.keycode == KEY_J:
		day.open_pause("Diário")
		return true
	return false


func _process(_dt: float) -> void:
	if day == null or day.over or day.paused:
		return
	# dica do mapa quando ele sai do andar da mesa num prédio alto
	var o: Office = day.office
	if o.player and o.n_floors > 2 and o.player.floor_i != int(o.player_desk["floor"]) and UI.tip_once("mapa"):
		day._toast("Prédio grande: M abre o mapa. Clique num andar para ir até lá.", Color("60a5fa"))
	if day.in_pc and not day.visiting.is_empty() and day.visiting.get("arrived", false) and UI.tip_once("visita_no_pc"):
		day._toast("Tem alguém esperando na sua mesa. Esc volta para atender.", UI.AMBER)


func _input(ev: InputEvent) -> void:
	if day == null or day.over or day.paused or day.in_pc or day.talking or day.chatting:
		return
	if not (ev is InputEventMouseButton):
		return
	var mb: InputEventMouseButton = ev
	if not mb.pressed or not (mb.button_index in [MOUSE_BUTTON_LEFT, MOUSE_BUTTON_RIGHT]):
		return
	var o: Office = day.office
	if o == null or not o.control or o.player == null or o.player.busy:
		return
	# clique em cima de um controle da interface não vale
	var hov: Control = day.get_viewport().gui_get_hovered_control()
	if hov != null and hov != o.view:
		return
	var wp: Vector2 = o.cam.get_screen_center_position() - Vector2(o.vp.size) / 2.0 + mb.position / float(o.px_scale)
	var pid: String = _pawn_at(wp)
	if pid == "":
		return
	day.get_viewport().set_input_as_handled()
	Sfx.play("click")
	if not day.visiting.is_empty() and str(day.visiting["from"]) == pid and bool(day.visiting.get("arrived", false)):
		day.attend_visitor()
		return
	var q: Pawn = o.people[pid]
	if q.floor_i == o.player.floor_i and abs(q.position.x - o.player.position.x) < 30.0:
		day.open_social(pid)
		return
	var side: float = -14.0 if o.player.position.x < q.position.x or q.floor_i != o.player.floor_i else 14.0
	var trip: int = o._go(o.player, q.floor_i, clampf(q.position.x + side, 10.0, o.W - o.LIFT_W - 6.0))
	o._after_trip(o.player, trip, func() -> void:
		if not day.over and not day.in_pc and not day.talking and not day.chatting:
			day.open_social(pid))


func _pawn_at(wp: Vector2) -> String:
	var o: Office = day.office
	var team: Array = G.comp()["team"]
	var best: String = ""
	var bd: float = 9.0
	for id in o.people:
		if id == "player" or not team.has(id):
			continue
		var q: Pawn = o.people[id]
		if o._riding(q):
			continue
		if wp.y > q.position.y + 2.0 or wp.y < q.position.y - 46.0:
			continue
		var dx: float = abs(wp.x - q.position.x)
		if dx < bd:
			bd = dx
			best = id
	return best


func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_CLOSE_REQUEST and day != null and not day.over:
		DaySave.write(day)
		G.write_save()


## Marca sobre quem espera na mesa: "!" pulando e barrinha de paciência em pixel.
class VisitMark:
	extends Node2D
	var day: Day

	func _process(_dt: float) -> void:
		queue_redraw()

	func _draw() -> void:
		if day == null or day.over or day.visiting.is_empty() or day.office.visitor == null:
			return
		if not bool(day.visiting.get("arrived", false)) or day.talking:
			return
		var q: Pawn = day.office.visitor
		var bob: float = round(sin(Time.get_ticks_msec() / 150.0) * 1.5)
		var top: Vector2 = Vector2(round(q.position.x), q.position.y - 62.0 + bob)
		# balão "!"
		draw_rect(Rect2(top.x - 5, top.y - 1, 11, 13), UI.INK)
		draw_rect(Rect2(top.x - 4, top.y, 9, 11), Color("fb923c"))
		draw_rect(Rect2(top.x, top.y + 2, 1, 5), Color.WHITE)
		draw_rect(Rect2(top.x, top.y + 8, 1, 1), Color.WHITE)
		# paciência
		var frac: float = clampf(1.0 - day.visit_wait / UxObjective.WAIT_MAX, 0.0, 1.0)
		var w: float = 18.0
		var by: float = top.y + 14.0
		draw_rect(Rect2(top.x - w / 2.0 - 1, by - 1, w + 2, 4), UI.INK)
		var col: Color = Color("4ade80") if frac > 0.5 else (Color("fbbf24") if frac > 0.25 else Color("f87171"))
		draw_rect(Rect2(top.x - w / 2.0, by, round(w * frac), 2), col)
