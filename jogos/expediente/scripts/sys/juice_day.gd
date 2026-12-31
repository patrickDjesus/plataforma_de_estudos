extends DaySystem
## Leva H: sensação do expediente. Entrega com peso (pausa de impacto, confete, carimbo "DE PRIMEIRA!",
## moedas, combo), erro com glitch na grade, clique das teclas no editor, tensão do prazo na música,
## sinos das horas, apito das 18h, afinidade que sobe com corações, monitor CRT e aba "Som" na pausa.

var combo: int = 0
var _levels: Dictionary = {}
var _poll_t: float = 0.0
var _was_pc: bool = false
var _was_paused: bool = false
var _editor_hooked: bool = false
var _last_ten: float = 0.0


func _init() -> void:
	order = 900


func on_start() -> void:
	for pid in G.comp().get("team", []):
		_levels[str(pid)] = Talk.level(G.aff(str(pid)))
		Sfx.warm_voice(str(pid))
	Music.set_deadline_tension(0.0)
	_hook_editor()


func _hook_editor() -> void:
	if _editor_hooked or day.pc == null or not ("editor" in day.pc):
		return
	var ed: Variant = day.pc.get("editor")
	if ed is CodeEdit:
		_editor_hooked = true
		(ed as CodeEdit).gui_input.connect(func(ev: InputEvent) -> void:
			if ev is InputEventKey and (ev as InputEventKey).pressed and not (ev as InputEventKey).echo:
				var k: InputEventKey = ev
				if k.ctrl_pressed or k.meta_pressed:
					return
				Sfx.key(k.keycode))


# ---------------------------------------------------------------- entrega

func _deliver_pos() -> Vector2:
	if day.in_pc and day.pc and ("deliver_b" in day.pc):
		var b: Variant = day.pc.get("deliver_b")
		if b is Control and (b as Control).is_visible_in_tree():
			return (b as Control).get_global_rect().get_center()
	var sc: Vector2 = day.get_viewport().get_visible_rect().size
	return Vector2(sc.x * 0.5, sc.y * 0.55)


func _clock_pos() -> Vector2:
	var c: Variant = null
	if day.in_pc and day.pc and ("clock_l" in day.pc):
		c = day.pc.get("clock_l")
	elif day.hud_clock:
		c = day.hud_clock
	if c is Control and (c as Control).is_visible_in_tree():
		var r: Rect2 = (c as Control).get_global_rect()
		return r.get_center() + Vector2(0, r.size.y + 30.0)
	return Vector2(200, 120)


func on_deliver(t: Dictionary, res: Dictionary) -> void:
	var col: Color = G.comp().get("color", Color("22c55e"))
	if bool(res.get("ok", false)):
		var first: bool = int(t.get("tries", 0)) == 1
		var pos: Vector2 = _deliver_pos()
		Juice.hitstop(0.07)
		Juice.flash(Color(0.3, 1.0, 0.5, 0.18), 0.18)
		Juice.burst(pos, col, 34 if first else 22)
		Juice.shake(0.22)
		var paid: float = float(res.get("paid", 0.0))
		if paid > 0.0:
			Juice.coins(clampi(int(paid / 25.0), 3, 8))
			if not day.in_pc:
				Juice.pop_text("+" + G.money_str(paid), pos + Vector2(0, -40), Color("86efac"))
		if first:
			combo += 1
			Juice.stamp("DE PRIMEIRA!", Color("facc15"))
			if combo >= 2:
				Sfx.play("combo", pow(2.0, minf(combo - 1, 12) / 12.0), -2.0)
				Juice.pop_text("x%d EM SEQUÊNCIA" % combo, _clock_pos(), Color("fb923c"))
				Juice.burst(_clock_pos(), Color("f97316"), 10 + combo * 3)
		else:
			combo = 0
	else:
		if combo >= 2:
			Sfx.play("glass", 1.0, -4.0)
		combo = 0
		Sfx.play("thud", 1.0, -3.0)
		Sfx.voice_hmm(str(t.get("from", "")))
		Juice.shake(0.3)
		if day.in_pc and day.pc and ("result_tree" in day.pc):
			var rt: Variant = day.pc.get("result_tree")
			if rt is Control:
				var parent: Control = (rt as Control).get_parent_control()
				var r: Rect2 = parent.get_global_rect() if parent else (rt as Control).get_global_rect()
				Juice.glitch(r, 0.3)


func on_task_arrived(t: Dictionary) -> void:
	if str(t.get("via", "")) == "chat":
		Sfx.voice_ping(str(t.get("from", "")))


# ---------------------------------------------------------------- relógio

func on_minute(m: int) -> void:
	match m:
		540:
			Sfx.play("bell_open", 1.0, -3.0)
		720:
			Sfx.play("bell_lunch", 1.0, -2.0)
		1020:
			Sfx.play("bell_open", 0.75, -4.0)
		1050:
			Sfx.play("bell_tarde", 1.0, -4.0)
	# tensão: pedido aberto com menos de 25% do prazo
	var ten: float = 0.0
	for t in day.tasks:
		if str(t.get("status", "")) != "aberto" or not t.has("deadline"):
			continue
		var dl: float = float(t["deadline"])
		var span: float = maxf(1.0, dl - float(t.get("arrived", day.minute)))
		var left: float = dl - day.minute
		if left < 0.0:
			if not t.has("_h_late"):
				t["_h_late"] = true
				Sfx.play("broken", 1.0, -6.0)
			continue
		ten = maxf(ten, clampf((0.25 - left / span) / 0.25, 0.0, 1.0))
	_last_ten = ten
	Music.set_deadline_tension(ten)
	if ten > 0.55 and m % 2 == 0:
		var c: Variant = day.pc.get("clock_l") if day.in_pc and day.pc and ("clock_l" in day.pc) else day.hud_clock
		if c is Control:
			UI.pop(c as Control)


func on_end(_r: Dictionary) -> void:
	Sfx.play("apito", 1.0, -2.0)
	Music.set_deadline_tension(0.0)
	Juice.vignette(0.0)


# ---------------------------------------------------------------- a cada quadro

func _process(delta: float) -> void:
	if day == null or day.over:
		return
	if not _editor_hooked:
		_hook_editor()
	# monitor liga/desliga
	if day.in_pc != _was_pc:
		_was_pc = day.in_pc
		if day.in_pc:
			get_tree().create_timer(0.42).timeout.connect(func() -> void:
				if day and day.in_pc:
					Juice.crt(true))
		else:
			Juice.crt(false)
	if day.paused != _was_paused:
		_was_paused = day.paused
		Music.muffle("pausa", day.paused, 1100.0)
	Juice.vignette(Music._t_smooth if not day.paused else 0.0)
	_poll_t -= delta
	if _poll_t <= 0.0:
		_poll_t = 0.25
		_check_affinity()


func _check_affinity() -> void:
	for pid in _levels.keys():
		var lv: int = Talk.level(G.aff(pid))
		if lv > int(_levels[pid]):
			_levels[pid] = lv
			Sfx.play("harp", 1.0, -2.0)
			var pos: Vector2 = _pawn_screen(pid)
			Juice.hearts(pos, Color("f43f5e"), 12)
			Juice.ribbon(Talk.LEVELS[clampi(lv, 0, Talk.LEVELS.size() - 1)].to_upper(), pos + Vector2(0, -50), Color("e11d48"))
		elif lv < int(_levels[pid]):
			_levels[pid] = lv


func _pawn_screen(pid: String) -> Vector2:
	var o: Office = day.office
	var p: Pawn = o.pawn_of(pid) if o else null
	if p == null or o.vp == null or day.in_pc:
		var sc: Vector2 = day.get_viewport().get_visible_rect().size
		return Vector2(sc.x * 0.5, sc.y * 0.4)
	var w: Vector2 = o.vp.get_canvas_transform() * (p.global_position + Vector2(0, -64))
	return o.view.global_position + w * float(o.px_scale)


# ---------------------------------------------------------------- aba "Som" da pausa

func pause_tabs() -> Array:
	return []  # o som agora fica em Ajustes > Som


func _sound_tab() -> Control:
	var v: VBoxContainer = UI.vbox(12)
	v.add_child(UI.label("Som", 40, Color.WHITE, G.font_title))
	var names: Dictionary = {"Musica": "Música", "Ambiente": "Ambiente", "Efeitos": "Efeitos", "Vozes": "Vozes"}
	for bus in Sfx.BUSES:
		var row: HBoxContainer = UI.hbox(12)
		var l: Label = UI.label(str(names[bus]), 17, UI.TEXT, G.font_bold)
		l.custom_minimum_size.x = 120
		row.add_child(l)
		var s: HSlider = HSlider.new()
		s.min_value = 0
		s.max_value = 1
		s.step = 0.05
		s.value = Sfx.bus_volume(bus)
		s.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		s.custom_minimum_size.x = 300
		var pct: Label = UI.label("%d%%" % int(round(s.value * 100.0)), 15, UI.MUTED, G.font_mono)
		pct.custom_minimum_size.x = 56
		var bus_c: String = bus
		s.value_changed.connect(func(x: float) -> void:
			Sfx.set_bus_volume(bus_c, x)
			pct.text = "%d%%" % int(round(x * 100.0))
			if bus_c == "Efeitos":
				Sfx.play("click")
			elif bus_c == "Vozes":
				Sfx.voice_hmm(str(G.comp().get("boss", ""))))
		row.add_child(s)
		row.add_child(pct)
		v.add_child(row)
	v.add_child(UI.label("A música abaixa sozinha quando alguém fala.", 14, UI.MUTED))
	return v
