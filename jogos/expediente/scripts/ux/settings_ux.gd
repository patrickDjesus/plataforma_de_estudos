class_name UxSettings
extends RefCounted
## [leva I] Ajustes (na pausa e no título): ritmo, tamanho do texto, alto contraste, relógio no PC, volumes, gráficos.


static func build(day: Day) -> Control:
	var sc: ScrollContainer = ScrollContainer.new()
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	var v: VBoxContainer = UI.vbox(12)
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sc.add_child(v)
	var s: Dictionary = G.save["settings"]
	_row(v, "Ritmo do relógio", ["Tranquilo (27 min)", "Normal (18 min)", "Corrido (11 min)"], int(s.get("speed", 1)), func(i: int) -> void:
		UxPrefs.set_speed(i))
	_row(v, "Tamanho do texto", ["90%", "100%", "115%", "130%"], [0.9, 1.0, 1.15, 1.3].find(snappedf(float(s.get("text_scale", 1.0)), 0.01)), func(i: int) -> void:
		s["text_scale"] = [0.9, 1.0, 1.15, 1.3][i]
		UI.theme = null)
	_toggle(v, "Alto contraste", "contrast", func() -> void:
		UI._frames.clear()
		UI.theme = null)
	_toggle(v, "Relógio para enquanto estou no computador", "pc_stop", Callable())
	_toggle(v, "Abrir todas as vagas (sem trava)", "all_jobs", Callable())
	v.add_child(UI.px_caps("Volume dos efeitos", 14, UI.MUTED))
	var vol: HSlider = HSlider.new()
	vol.min_value = 0
	vol.max_value = 1
	vol.step = 0.05
	vol.value = float(s.get("volume", 0.8))
	vol.custom_minimum_size.x = 420
	vol.value_changed.connect(func(x: float) -> void:
		s["volume"] = x
		Sfx.set_volume(x))
	v.add_child(vol)
	var bus: int = AudioServer.get_bus_index("Música")
	if bus >= 0:
		v.add_child(UI.px_caps("Volume da música", 14, UI.MUTED))
		var mv: HSlider = HSlider.new()
		mv.min_value = 0
		mv.max_value = 1
		mv.step = 0.05
		mv.value = float(s.get("vol_music", 0.7))
		mv.custom_minimum_size.x = 420
		mv.value_changed.connect(func(x: float) -> void:
			s["vol_music"] = x
			AudioServer.set_bus_volume_db(bus, linear_to_db(max(x, 0.001))))
		v.add_child(mv)
	_row(v, "Gráficos", G.QUALITY_NAMES, G.quality(), func(i: int) -> void:
		s["quality"] = i
		if day and day.office:
			day.office.apply_quality())
	var row: HBoxContainer = UI.hbox(10)
	row.add_child(UI.px_button("Tela cheia", Color("334155"), func() -> void:
		var w: Window = sc.get_window()
		w.mode = Window.MODE_WINDOWED if w.mode == Window.MODE_FULLSCREEN else Window.MODE_FULLSCREEN, 16))
	row.add_child(UI.px_button("Mostrar as dicas de novo", Color("334155"), func() -> void:
		G.save["seen_tips"] = {}
		G.write_save(), 16))
	v.add_child(row)
	v.add_child(UI.label("Tamanho do texto e contraste valem para as próximas telas.", 14, UI.MUTED))
	return sc


static func _row(v: VBoxContainer, title: String, names: Array, cur: int, cb: Callable) -> void:
	v.add_child(UI.px_caps(title, 14, UI.MUTED))
	var h: HBoxContainer = UI.hbox(8)
	var btns: Array = []
	for i in names.size():
		var b: Button = UI.px_button(str(names[i]), Color("2563eb") if i == cur else Color("1e293b"), Callable(), 16)
		btns.append(b)
		h.add_child(b)
	for i in btns.size():
		var idx: int = i
		(btns[i] as Button).pressed.connect(func() -> void:
			Sfx.play("click")
			cb.call(idx)
			G.write_save()
			for j in btns.size():
				var c: Color = Color("2563eb") if j == idx else Color("1e293b")
				(btns[j] as Button).add_theme_stylebox_override("normal", UI.px_frame(c, 3, Vector2(12, 5)))
				(btns[j] as Button).add_theme_stylebox_override("hover", UI.px_frame(c.lightened(0.14), 3, Vector2(12, 5))))
	v.add_child(h)


static func _toggle(v: VBoxContainer, title: String, key: String, after: Callable) -> void:
	var s: Dictionary = G.save["settings"]
	var b: Button = UI.px_button("", Color("1e293b"), Callable(), 16)
	var paint: Callable = func() -> void:
		var on: bool = bool(s.get(key, false))
		b.text = ("[x]  " if on else "[  ]  ") + title
		var c: Color = Color("15803d") if on else Color("1e293b")
		b.add_theme_stylebox_override("normal", UI.px_frame(c, 3, Vector2(12, 5)))
		b.add_theme_stylebox_override("hover", UI.px_frame(c.lightened(0.14), 3, Vector2(12, 5)))
	paint.call()
	b.pressed.connect(func() -> void:
		Sfx.play("click")
		s[key] = not bool(s.get(key, false))
		G.write_save()
		if after.is_valid():
			after.call()
		paint.call())
	b.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	v.add_child(b)
