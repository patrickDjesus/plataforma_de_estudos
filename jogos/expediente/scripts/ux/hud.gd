class_name UxHud
extends Control
## [leva I] HUD do escritório em pixel: relógio + prazo mais urgente (esquerda), "o que fazer agora" (centro),
## dinheiro/humor/reputação + Mapa/Diário/Pausa (direita), ações embaixo, avisos no alto à direita, setas de borda.

var day: Day
var clock: Label
var date_l: Label
var streak_l: Label
var dl_box: VBoxContainer
var dl_title: Label
var dl_time: Label
var goal: UxGoalBar
var money: Label
var mood: ProgressBar
var mood_l: Label
var rep: ProgressBar
var rep_l: Label
var tasks_l: Label
var use_b: Button
var attend_b: Button
var end_b: Button
var toast_box: VBoxContainer
var arrows: UxArrows
var top_right: Control


func build(d: Day) -> UxHud:
	day = d
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	theme = UI.make_theme()
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	var cc: Color = G.comp()["color"]
	# esquerda: relógio e prazo
	var left: PanelContainer = UI.px_panel(Color(0.06, 0.08, 0.12, 0.93), Vector2(12, 6))
	left.set_anchors_and_offsets_preset(Control.PRESET_TOP_LEFT)
	left.offset_left = 14
	left.offset_top = 14
	left.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var lv: VBoxContainer = UI.vbox(4)
	left.add_child(lv)
	var ch: HBoxContainer = UI.hbox(12)
	clock = UI.px_num("09:00", 40, Color.WHITE)
	ch.add_child(clock)
	var cv: VBoxContainer = UI.vbox(0)
	cv.alignment = BoxContainer.ALIGNMENT_CENTER
	date_l = UI.px_caps(_date_text(), 12, cc.lightened(0.35))
	cv.add_child(date_l)
	streak_l = UI.px_caps("", 12, UI.MUTED)
	cv.add_child(streak_l)
	ch.add_child(cv)
	lv.add_child(ch)
	dl_box = UI.vbox(0)
	dl_box.add_child(UI.px_caps("Próximo prazo", 12, UI.MUTED))
	dl_title = UI.px_label("", 16, Color.WHITE)
	dl_title.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	dl_title.custom_minimum_size.x = 220
	dl_box.add_child(dl_title)
	dl_time = UI.px_label("", 16, UI.GREEN)
	dl_box.add_child(dl_time)
	lv.add_child(dl_box)
	add_child(left)
	# centro: objetivo
	goal = UxGoalBar.new().setup(day)
	goal.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	goal.grow_horizontal = Control.GROW_DIRECTION_BOTH
	goal.offset_top = 14
	goal.custom_minimum_size.x = 440
	add_child(goal)
	# direita: números + botões
	var rbox: VBoxContainer = UI.vbox(8)
	rbox.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	rbox.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	rbox.offset_right = -14
	rbox.offset_top = 14
	rbox.mouse_filter = Control.MOUSE_FILTER_IGNORE
	top_right = rbox
	var right: PanelContainer = UI.px_panel(Color(0.06, 0.08, 0.12, 0.93), Vector2(12, 6))
	right.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var rh: HBoxContainer = UI.hbox(16)
	right.add_child(rh)
	var mv: VBoxContainer = UI.vbox(2)
	mv.add_child(UI.px_caps("Hoje", 12, UI.MUTED))
	money = UI.px_num("R$ 0", 24, Color("86efac"))
	mv.add_child(money)
	rh.add_child(mv)
	var hv: VBoxContainer = UI.vbox(3)
	hv.add_child(UI.px_caps("Chefe", 12, UI.MUTED))
	mood = UI.px_bar(0.7, UI.GREEN, 96, 12)
	hv.add_child(mood)
	mood_l = UI.px_label("", 14, Color("cbd5e1"))
	hv.add_child(mood_l)
	rh.add_child(hv)
	var rv: VBoxContainer = UI.vbox(3)
	rv.add_child(UI.px_caps(G.cargo_name(G.company), 12, UI.MUTED))
	rep = UI.px_bar(G.rep_progress(G.company), Color("a78bfa"), 110, 12)
	rv.add_child(rep)
	rep_l = UI.px_label("", 14, Color("cbd5e1"))
	rv.add_child(rep_l)
	rh.add_child(rv)
	rbox.add_child(right)
	var brow: HBoxContainer = UI.hbox(8)
	brow.alignment = BoxContainer.ALIGNMENT_END
	brow.add_child(UI.px_button("Mapa", Color("334155"), func() -> void: day.open_pause("Mapa"), 16, "M"))
	brow.add_child(UI.px_button("Diário", Color("334155"), func() -> void: day.open_pause("Diário"), 16, "J"))
	brow.add_child(UI.px_button("Pausa", Color("475569"), func() -> void: day.toggle_pause(), 16, "Esc"))
	rbox.add_child(brow)
	tasks_l = UI.px_label("", 15, Color("cbd5e1"))
	tasks_l.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	tasks_l.visible = false  # o resumo vai na aba Agora da pausa
	rbox.add_child(tasks_l)
	toast_box = UI.vbox(8)
	toast_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	toast_box.custom_minimum_size.x = 360
	rbox.add_child(toast_box)
	add_child(rbox)
	# embaixo: ações
	var bottom: HBoxContainer = UI.hbox(12)
	bottom.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	bottom.grow_horizontal = Control.GROW_DIRECTION_BOTH
	bottom.grow_vertical = Control.GROW_DIRECTION_BEGIN
	bottom.offset_bottom = -18
	use_b = UI.px_button("Usar o computador", cc.darkened(0.15), func() -> void: day.enter_pc(), 20, "Espaço")
	bottom.add_child(use_b)
	attend_b = UI.px_button("Atender", Color("ea580c"), func() -> void: day.attend_visitor(), 20, "Tab")
	attend_b.visible = false
	bottom.add_child(attend_b)
	end_b = UI.px_button("Encerrar o expediente", Color("475569"), func() -> void: day.end_day(), 18)
	end_b.visible = false
	bottom.add_child(end_b)
	add_child(bottom)
	arrows = UxArrows.new()
	arrows.day = day
	arrows.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	arrows.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(arrows)
	move_child(arrows, 0)
	return self


func _date_text() -> String:
	var dn: int = int(G.career(G.company)["days"]) + 1
	return "%s · dia %d" % [str(Life.WEEK[Life.weekday()]).substr(0, 3), dn]


func refresh() -> void:
	var d: Day = day
	clock.text = UI.hhmm(d.minute)
	money.text = G.money_str(d.earned)
	var car: Dictionary = G.career(G.company)
	rep_l.text = "%d rep  %s" % [int(car["rep"]) + int(d.rep_gain), ("+%d" % int(d.rep_gain)) if d.rep_gain >= 0 else ("%d" % int(d.rep_gain))]
	mood.value = d.mood / 100.0
	var mc: Color = UI.GREEN if d.mood >= 60 else (UI.AMBER if d.mood >= 35 else UI.RED)
	(mood.get_theme_stylebox("fill") as StyleBoxFlat).bg_color = mc
	mood_l.text = "contente" if d.mood >= 60 else ("ok" if d.mood >= 35 else "bravo")
	mood_l.add_theme_color_override("font_color", mc.lightened(0.3))
	var st: int = UxPrefs.streak()
	streak_l.text = ("sequência %d dia%s" % [st, "" if st == 1 else "s"]) if st > 1 else ""
	streak_l.visible = streak_l.text != ""
	var open: int = 0
	var done: int = 0
	var future: int = 0
	for t in d.tasks:
		match str(t["status"]):
			"aberto":
				open += 1
			"entregue":
				done += 1
			"futuro":
				future += 1
	tasks_l.text = "%d aberto%s · %d entregue%s" % [open, "" if open == 1 else "s", done, "" if done == 1 else "s"]
	var urgent: Dictionary = UxObjective.most_urgent(d)
	dl_box.visible = not urgent.is_empty()
	if dl_box.visible:
		var u: String = UxObjective.urgency(d, urgent)
		dl_title.text = str(urgent["title"])
		dl_time.text = "%s · %s" % [UI.hhmm(float(urgent["deadline"])), UxObjective.left_text(d, urgent)] if u == "atrasado" else "%s · %s · %s" % [UI.hhmm(float(urgent["deadline"])), UxObjective.left_text(d, urgent), u]
		var uc: Color = UxObjective.urgency_color(u)
		dl_time.add_theme_color_override("font_color", uc)
		if u == "atrasado" or (u == "apertado" and int(Time.get_ticks_msec() / 400) % 2 == 0):
			clock.add_theme_color_override("font_color", uc)
		else:
			clock.add_theme_color_override("font_color", Color.WHITE)
	else:
		clock.add_theme_color_override("font_color", Color.WHITE)
	var waiting: bool = not d.visiting.is_empty() and bool(d.visiting.get("arrived", false)) and not d.talking
	attend_b.visible = waiting and not d.chatting
	if waiting:
		attend_b.text = "Atender %s   Tab" % G.person(d.visiting["from"])["name"]
	use_b.visible = not d.talking and not d.chatting and not d.in_pc
	var near: bool = d.office.player_near_desk()
	var ut: String = ("Usar o computador" if near else "Ir para o computador") + "   Espaço"
	if use_b.text != ut:
		use_b.text = ut
	end_b.visible = open == 0 and future == 0 and d.visiting.is_empty() and d.minute > Day.START + 30 and not d.chatting
	goal.show_goal(UxObjective.compute(d))
	arrows.queue_redraw()


## Aviso no alto à direita (no máximo 2 na tela).
func toast(text: String, c: Color) -> void:
	var p: PanelContainer = UI.px_panel(Color(0.06, 0.08, 0.12, 0.95), Vector2(8, 5))
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var h: HBoxContainer = UI.hbox(10)
	var bar: ColorRect = ColorRect.new()
	bar.color = c
	bar.custom_minimum_size = Vector2(6, 0)
	h.add_child(bar)
	var l: Label = UI.wrap_label(text, 16, Color.WHITE)
	l.custom_minimum_size.x = 320
	l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h.add_child(l)
	p.add_child(h)
	toast_box.add_child(p)
	while toast_box.get_child_count() > 2:
		var old: Node = toast_box.get_child(0)
		toast_box.remove_child(old)
		old.queue_free()
	UI.pop(p)
	var tw: Tween = p.create_tween()
	tw.tween_interval(5.5)
	tw.tween_property(p, "modulate:a", 0.0, 0.4)
	tw.tween_callback(p.queue_free)


## Setas na borda da tela para quem espera fora da vista (visita, ou quem outra leva marcar em day.wants_me).
class UxArrows:
	extends Control
	var day: Day

	func _targets() -> Array:
		var out: Array = []
		var d: Day = day
		if d == null or d.office == null or d.in_pc:
			return out
		if not d.visiting.is_empty() and d.office.visitor != null:
			out.append({"p": d.office.visitor, "pid": str(d.visiting["from"]), "why": "esperando" if bool(d.visiting.get("arrived", false)) else "vindo"})
		for pid in d.wants_me:
			var q: Pawn = d.office.pawn_of(str(pid))
			if q != null:
				out.append({"p": q, "pid": str(pid), "why": str(d.wants_me[pid])})
		return out

	func _process(_dt: float) -> void:
		if is_visible_in_tree():
			queue_redraw()

	func _draw() -> void:
		var d: Day = day
		if d == null or d.paused:
			return
		var o: Office = d.office
		var vsz: Vector2 = size
		var tl: Vector2 = o.cam.get_screen_center_position() - Vector2(o.vp.size) / 2.0
		for tg in _targets():
			var q: Pawn = tg["p"]
			if not is_instance_valid(q):
				continue
			var sp: Vector2 = (q.position + Vector2(0, -30) - tl) * float(o.px_scale)
			var m: float = 40.0
			if sp.x > m and sp.x < vsz.x - m and sp.y > 150.0 and sp.y < vsz.y - m:
				continue
			var cp: Vector2 = Vector2(clamp(sp.x, 70.0, vsz.x - 70.0), clamp(sp.y, 170.0, vsz.y - 70.0))
			var dir: Vector2 = (sp - cp).normalized()
			if dir == Vector2.ZERO:
				dir = Vector2.DOWN
			var bob: float = sin(Time.get_ticks_msec() / 160.0) * 4.0
			var tip: Vector2 = cp + dir * (26.0 + bob)
			var side: Vector2 = Vector2(-dir.y, dir.x) * 14.0
			var base: Vector2 = cp + dir * 4.0
			draw_colored_polygon(PackedVector2Array([tip + dir * 4, base + side * 1.3 - dir * 3, base - side * 1.3 - dir * 3]), UI.INK)
			draw_colored_polygon(PackedVector2Array([tip, base + side, base - side]), Color("fb923c"))
			var pd: Dictionary = G.person(str(tg["pid"]))
			var txt: String = "%s · %s" % [str(pd.get("name", "?")), UxObjective.floor_name(q.floor_i)]
			var f: Font = G.font_bold
			var fsz: int = UI.fs(16)
			var w: float = f.get_string_size(txt, HORIZONTAL_ALIGNMENT_LEFT, -1, fsz).x + 16.0
			var r: Rect2 = Rect2(cp - dir * 34.0 - Vector2(w / 2.0, 12.0), Vector2(w, 24))
			r.position.x = clamp(r.position.x, 6.0, vsz.x - w - 6.0)
			r.position.y = clamp(r.position.y, 150.0, vsz.y - 30.0)
			draw_rect(r.grow(3), UI.INK)
			draw_rect(r, Color("1b2333"))
			draw_string(f, r.position + Vector2(8, 18), txt, HORIZONTAL_ALIGNMENT_LEFT, -1, fsz, Color("fed7aa"))
