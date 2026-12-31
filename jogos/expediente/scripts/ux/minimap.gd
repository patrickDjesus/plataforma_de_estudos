class_name UxMinimap
extends VBoxContainer
## [leva I] Mapa do prédio (tecla M): andares com nome, onde está cada um, sua mesa (estrela) e quem espera (piscando).
## Clicar num andar fecha a pausa e leva você até lá.

var day: Day
var map_draw: MapDraw
var legend: Label


func setup(d: Day) -> UxMinimap:
	day = d
	add_theme_constant_override("separation", 8)
	var h: HBoxContainer = UI.hbox(14)
	h.add_child(UI.px_label(str(G.comp()["name"]), 22, Color.WHITE))
	legend = UI.px_label("", 15, UI.MUTED)
	legend.size_flags_vertical = Control.SIZE_SHRINK_END
	h.add_child(legend)
	add_child(h)
	map_draw = MapDraw.new()
	map_draw.day = d
	map_draw.size_flags_vertical = Control.SIZE_EXPAND_FILL
	map_draw.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	map_draw.custom_minimum_size = Vector2(600, 360)
	map_draw.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	add_child(map_draw)
	add_child(UI.px_label("Clique num andar para ir até lá.  Estrela = sua mesa.", 15, UI.MUTED))
	return self


func refresh() -> void:
	legend.text = "%d andar%s · você está no %s" % [day.office.n_floors, "" if day.office.n_floors == 1 else "es", UxObjective.floor_name(day.office.player.floor_i)]
	map_draw.queue_redraw()


class MapDraw:
	extends Control
	var day: Day
	var hover: int = -1

	func _process(_dt: float) -> void:
		if is_visible_in_tree():
			queue_redraw()

	func _rows() -> Array:
		var o: Office = day.office
		var n: int = o.n_floors
		var fh: float = clampf((size.y - 10.0) / float(n), 24.0, 64.0)
		var top: float = (size.y - fh * n) / 2.0
		var out: Array = []
		for i in n:
			out.append(Rect2(0, top + fh * (n - 1 - i), size.x, fh))
		return out

	func _gui_input(ev: InputEvent) -> void:
		if ev is InputEventMouseMotion:
			hover = -1
			var rows: Array = _rows()
			for i in rows.size():
				if (rows[i] as Rect2).has_point((ev as InputEventMouseMotion).position):
					hover = i
		elif ev is InputEventMouseButton and (ev as InputEventMouseButton).pressed and (ev as InputEventMouseButton).button_index == MOUSE_BUTTON_LEFT:
			var rows2: Array = _rows()
			for i in rows2.size():
				if (rows2[i] as Rect2).has_point((ev as InputEventMouseButton).position):
					accept_event()
					go_floor(i)
					return

	func go_floor(i: int) -> void:
		var o: Office = day.office
		Sfx.play("click")
		if day.paused:
			day.toggle_pause()
		if day.in_pc:
			return
		if day.chatting:
			day.close_social()
		var x: float = float(o.player_desk["x"]) - 4.0 if i == int(o.player_desk["floor"]) else o.W * 0.45
		o._go(o.player, i, x)

	func _draw() -> void:
		var o: Office = day.office
		if o == null:
			return
		var rows: Array = _rows()
		var name_w: float = 210.0
		var bw: float = size.x - name_w - 10.0
		var f: Font = G.font_bold
		var blink: bool = int(Time.get_ticks_msec() / 300) % 2 == 0
		for i in rows.size():
			var r: Rect2 = rows[i]
			var fl: Dictionary = o.floors[i]
			var wall: Color = Color(fl.get("wall", Color("475569")))
			var br: Rect2 = Rect2(name_w, r.position.y + 2, bw, r.size.y - 4)
			draw_rect(br.grow(3), UI.INK)
			draw_rect(br, wall.darkened(0.25) if i != hover else wall.darkened(0.05))
			draw_rect(Rect2(br.position.x, br.end.y - 5, br.size.x, 5), Color(fl.get("floor", Color("78716c"))).darkened(0.2))
			# elevador
			var lx: float = br.position.x + br.size.x * ((o.W - o.LIFT_W) / o.W)
			draw_rect(Rect2(lx, br.position.y, br.end.x - lx, br.size.y), Color("1f2937"))
			var nm: String = ("%s  %s" % ["T" if i == 0 else str(i), str(fl.get("name", ""))]).to_upper()
			var fsz: int = UI.fs(16)
			draw_string(f, Vector2(8, r.get_center().y + 6), nm, HORIZONTAL_ALIGNMENT_LEFT, name_w - 14.0, fsz, Color.WHITE if i == hover else Color("cbd5e1"))
			if i == int(o.player_desk["floor"]):
				_star(Vector2(br.position.x + br.size.x * float(o.player_desk["x"]) / o.W, br.position.y + 9), UI.GOLD)
		# pessoas
		var team: Array = G.comp()["team"]
		var vis_id: String = str(day.visiting.get("from", "")) if not day.visiting.is_empty() else ""
		for id in o.people:
			var q: Pawn = o.people[id]
			if not is_instance_valid(q) or q.floor_i < 0 or q.floor_i >= rows.size():
				continue
			var r2: Rect2 = rows[q.floor_i]
			var br2: Rect2 = Rect2(name_w, r2.position.y + 2, bw, r2.size.y - 4)
			var px: float = br2.position.x + br2.size.x * clampf(q.position.x / o.W, 0.0, 1.0)
			var py: float = br2.end.y - 14.0
			if id == "player":
				draw_rect(Rect2(px - 7, py - 7, 14, 14), UI.INK)
				draw_rect(Rect2(px - 5, py - 5, 10, 10), UI.GOLD)
				draw_string(f, Vector2(px - 14, py - 12), "VOCÊ", HORIZONTAL_ALIGNMENT_LEFT, -1, UI.fs(13), UI.GOLD)
				continue
			var pd: Dictionary = G.person(str(id))
			var col: Color = Color(pd.get("color", Color.GRAY))
			var is_team: bool = team.has(id)
			var rr: float = 5.0 if is_team else 3.0
			if str(id) == vis_id and not blink:
				draw_rect(Rect2(px - rr - 4, py - rr - 4, rr * 2 + 8, rr * 2 + 8), Color("fb923c"))
			draw_rect(Rect2(px - rr - 2, py - rr - 2, rr * 2 + 4, rr * 2 + 4), UI.INK)
			draw_rect(Rect2(px - rr, py - rr, rr * 2, rr * 2), col if is_team else Color(col, 0.6))
			if is_team:
				var nm2: String = str(pd.get("name", "")).replace("Dona ", "").replace("Seu ", "").replace("Sr. ", "")
				if G.aff(str(id)) >= 60.0:
					nm2 += " *"
				draw_string(f, Vector2(px - 10, py - 10), nm2, HORIZONTAL_ALIGNMENT_LEFT, -1, UI.fs(13), Color.WHITE)

	func _star(c: Vector2, col: Color) -> void:
		var pts: PackedVector2Array = PackedVector2Array()
		for k in 10:
			var ang: float = -PI / 2.0 + k * PI / 5.0
			var rad: float = 8.0 if k % 2 == 0 else 3.5
			pts.append(c + Vector2(cos(ang), sin(ang)) * rad)
		draw_colored_polygon(pts, col)
