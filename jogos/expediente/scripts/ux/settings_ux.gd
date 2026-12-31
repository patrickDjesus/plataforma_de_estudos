class_name UxSettings
extends RefCounted
## Ajustes (na pausa e no título). Abas à esquerda (Som, Jogo, Tela, Acessibilidade) e cartões com
## uma opção por linha: nome à esquerda, controle à direita. Som com volume por barramento
## (Geral, Música, Ambiente, Efeitos, Vozes) e botão de testar.

const TABS: Array = [["som", "Som"], ["jogo", "Jogo"], ["tela", "Tela"], ["acess", "Acessibilidade"]]
const ON: Color = Color("16a34a")
const OFF: Color = Color("334155")
const PICK: Color = Color("2563eb")
const CARD: Color = Color("111827")
const FPS: Array = [30, 60, 120, 0]

static var last_tab: String = "som"


static func s() -> Dictionary:
	return G.save["settings"]


static func is_fullscreen(w: Window) -> bool:
	return w != null and (w.mode == Window.MODE_EXCLUSIVE_FULLSCREEN or w.mode == Window.MODE_FULLSCREEN)


## Tela cheia de verdade (a "não exclusiva" do Windows deixa a barra de tarefas por cima e corta o pé
## do jogo). Em janela, cabe na área livre da tela (sem a barra de tarefas) e fica no meio.
static func set_fullscreen(w: Window, on: bool) -> void:
	if w == null or DisplayServer.get_name().begins_with("headless"):
		return
	if on:
		w.mode = Window.MODE_EXCLUSIVE_FULLSCREEN
		return
	if w.mode != Window.MODE_WINDOWED:
		w.mode = Window.MODE_WINDOWED
	var scr: int = w.current_screen
	var area: Rect2i = DisplayServer.screen_get_usable_rect(scr)
	var want: Vector2i = Vector2i(1600, 900)
	var k: float = minf(1.0, minf(float(area.size.x) * 0.94 / want.x, float(area.size.y - 40) * 0.94 / want.y))
	var sz: Vector2i = Vector2i(int(want.x * k), int(want.y * k))
	w.size = sz
	w.position = area.position + (area.size - sz) / 2 + Vector2i(0, 12)


static func toggle_fullscreen(w: Window) -> void:
	var on: bool = not is_fullscreen(w)
	s()["fullscreen"] = on
	G.write_save()
	set_fullscreen(w, on)


## Aplica tela cheia, vsync e limite de quadros guardados.
static func apply_display(w: Window) -> void:
	var st: Dictionary = s()
	if w != null and not DisplayServer.get_name().begins_with("headless"):
		set_fullscreen(w, bool(st.get("fullscreen", false)))
	if not DisplayServer.get_name().begins_with("headless"):
		DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_ENABLED if bool(st.get("vsync", true)) else DisplayServer.VSYNC_DISABLED)
	Engine.max_fps = int(st.get("fps", 0))
	if st.has("audio_out") and Array(AudioServer.get_output_device_list()).has(str(st["audio_out"])):
		AudioServer.output_device = str(st["audio_out"])


static func build(day: Day) -> Control:
	var root: HBoxContainer = UI.hbox(14)
	root.size_flags_vertical = Control.SIZE_EXPAND_FILL
	root.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	# abas
	var side: VBoxContainer = UI.vbox(6)
	side.custom_minimum_size.x = 190
	root.add_child(side)
	var sc: ScrollContainer = ScrollContainer.new()
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	sc.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.custom_minimum_size = Vector2(560, 380)
	root.add_child(sc)
	var pages: Dictionary = {}
	var btns: Dictionary = {}
	var holder: VBoxContainer = UI.vbox(0)
	holder.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sc.add_child(holder)
	for t in TABS:
		var id: String = t[0]
		var pg: VBoxContainer = UI.vbox(12)
		pg.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		pg.name = "Pg_" + id
		holder.add_child(pg)
		pages[id] = pg
	_page_som(pages["som"])
	_page_jogo(pages["jogo"], day)
	_page_tela(pages["tela"], day, root)
	_page_acess(pages["acess"])
	var show: Callable = func(id: String) -> void:
		last_tab = id
		for k in pages:
			(pages[k] as Control).visible = k == id
			_paint(btns[k], PICK if k == id else Color("1e293b"))
		sc.scroll_vertical = 0
	for t in TABS:
		var id2: String = t[0]
		var b: Button = UI.px_button(str(t[1]), Color("1e293b"), Callable(), 17)
		b.name = "Tab_" + id2
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.pressed.connect(func() -> void:
			Sfx.play("click")
			show.call(id2))
		side.add_child(b)
		btns[id2] = b
	side.add_child(UI.spacer())
	side.add_child(UI.wrap_label("Tudo salva na hora.", 13, UI.MUTED))
	show.call(last_tab if pages.has(last_tab) else "som")
	return root


# ---------------------------------------------------------------- páginas

static func _page_som(v: VBoxContainer) -> void:
	var c: VBoxContainer = _card(v, "Volume")
	_slider(c, "Geral", float(s().get("volume", 0.8)), func(x: float) -> void:
		s()["volume"] = x
		Sfx.set_volume(x), func() -> void: Sfx.play("ok"))
	_slider(c, "Música", Sfx.bus_volume("Musica"), func(x: float) -> void: Sfx.set_bus_volume("Musica", x),
		func() -> void: Music.sting("feliz"))
	_slider(c, "Ambiente", Sfx.bus_volume("Ambiente"), func(x: float) -> void: Sfx.set_bus_volume("Ambiente", x),
		func() -> void: Sfx.play("door_bell", 1.0, 0.0, "Ambiente"))
	_slider(c, "Efeitos", Sfx.bus_volume("Efeitos"), func(x: float) -> void: Sfx.set_bus_volume("Efeitos", x),
		func() -> void: Sfx.play("coin"))
	_slider(c, "Vozes dos colegas", Sfx.bus_volume("Vozes"), func(x: float) -> void: Sfx.set_bus_volume("Vozes", x),
		func() -> void:
			var team: Array = G.comp().get("team", [])
			var pid: String = str(team[randi() % team.size()]) if not team.is_empty() else "lucia"
			for i in 4:
				Sfx.voice(pid, "abcdefg"[randi() % 7]))
	var c2: VBoxContainer = _card(v, "Detalhes do som")
	_toggle(c2, "Som das teclas", "Clique de teclado mecânico ao digitar SQL", "snd_keys", true)
	_toggle(c2, "Abaixar a música quando falam", "A música fica mais baixa durante falas e avisos", "snd_duck", true)
	_toggle(c2, "Silenciar em segundo plano", "Sem som quando você troca de janela", "snd_bg_mute", false)
	var devs: PackedStringArray = AudioServer.get_output_device_list()
	if devs.size() > 1:
		var c3: VBoxContainer = _card(v, "Saída")
		var ob: OptionButton = OptionButton.new()
		ob.focus_mode = Control.FOCUS_NONE
		ob.add_theme_font_size_override("font_size", UI.fs(15))
		var cur: String = AudioServer.output_device
		for i in devs.size():
			ob.add_item("Padrão do Windows" if devs[i] == "Default" else devs[i])
			if devs[i] == cur:
				ob.select(i)
		ob.custom_minimum_size.x = 300
		ob.item_selected.connect(func(i: int) -> void:
			AudioServer.output_device = devs[i]
			s()["audio_out"] = devs[i]
			G.write_save())
		_line(c3, "Tocar em", "", ob)


static func _page_jogo(v: VBoxContainer, day: Day) -> void:
	var c: VBoxContainer = _card(v, "Expediente")
	_choice(c, "Ritmo do relógio", "Quanto dura o dia de 9h às 18h", ["Tranquilo", "Normal", "Corrido"], int(s().get("speed", 1)),
		func(i: int) -> void: UxPrefs.set_speed(i))
	_toggle(c, "Relógio para no computador", "O tempo não anda enquanto o PC está aberto", "pc_stop", false)
	_toggle(c, "Abrir todas as vagas", "Sem esperar liberar as empresas maiores", "all_jobs", false)
	var c2: VBoxContainer = _card(v, "Ajuda")
	_line(c2, "Dicas da tela", "Mostra de novo as dicas que você já fechou",
		_small_btn("Mostrar de novo", func() -> void:
			G.save["seen_tips"] = {}
			G.write_save()))


static func _page_tela(v: VBoxContainer, day: Day, anchor: Control) -> void:
	var c: VBoxContainer = _card(v, "Janela")
	_switch(c, "Tela cheia", "F11 ou Alt+Enter também trocam", func() -> bool:
		var w: Window = anchor.get_window()
		return is_fullscreen(w), func(on: bool) -> void:
		s()["fullscreen"] = on
		var w: Window = anchor.get_window()
		set_fullscreen(w, on))
	_toggle(c, "Sincronia vertical", "Tira os rasgos da imagem; desligue se sentir atraso", "vsync", true, func() -> void: apply_display(null))
	_choice(c, "Limite de quadros", "Menos quadros = PC mais frio", ["30", "60", "120", "Livre"], maxi(0, FPS.find(int(s().get("fps", 0)))),
		func(i: int) -> void:
			s()["fps"] = FPS[i]
			Engine.max_fps = FPS[i])
	var c2: VBoxContainer = _card(v, "Cenário")
	_choice(c2, "Gráficos", "Leve tira chuva, luzes e gente na rua", G.QUALITY_NAMES, G.quality(), func(i: int) -> void:
		s()["quality"] = i
		if day and day.office:
			day.office.apply_quality())


static func _page_acess(v: VBoxContainer) -> void:
	var c: VBoxContainer = _card(v, "Leitura")
	_choice(c, "Tamanho do texto", "Vale nas próximas telas", ["90%", "100%", "115%", "130%"],
		maxi(0, [0.9, 1.0, 1.15, 1.3].find(snappedf(float(s().get("text_scale", 1.0)), 0.01))), func(i: int) -> void:
			s()["text_scale"] = [0.9, 1.0, 1.15, 1.3][i]
			UI.theme = null)
	_toggle(c, "Alto contraste", "Cinzas mais claros e painéis opacos", "contrast", false, func() -> void:
		UI._frames.clear()
		UI.theme = null)
	var c2: VBoxContainer = _card(v, "Movimento")
	_toggle(c2, "Tremer a tela", "Nas entregas, erros e sustos", "shake", true)
	_toggle(c2, "Clarões", "Piscada de cor na tela inteira", "flash", true)


# ---------------------------------------------------------------- peças

static func _card(v: VBoxContainer, title: String) -> VBoxContainer:
	var p: PanelContainer = UI.px_panel(CARD, Vector2(14, 10))
	p.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var b: VBoxContainer = UI.vbox(4)
	b.add_child(UI.px_caps(title, 14, UI.GOLD))
	p.add_child(b)
	v.add_child(p)
	return b


## Uma linha: nome (e explicação curta embaixo) à esquerda, controle à direita.
static func _line(card: VBoxContainer, title: String, hint: String, ctrl: Control) -> void:
	if card.get_child_count() > 1:
		var sep: ColorRect = ColorRect.new()
		sep.color = Color(1, 1, 1, 0.06)
		sep.custom_minimum_size.y = 2
		card.add_child(sep)
	var h: HBoxContainer = UI.hbox(14)
	h.custom_minimum_size.y = 46
	var l: VBoxContainer = UI.vbox(0)
	l.alignment = BoxContainer.ALIGNMENT_CENTER
	l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	l.add_child(UI.label(title, 17, Color.WHITE, G.font_bold))
	if hint != "":
		l.add_child(UI.label(hint, 13, UI.MUTED))
	h.add_child(l)
	ctrl.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	h.add_child(ctrl)
	card.add_child(h)


static func _slider(card: VBoxContainer, title: String, val: float, cb: Callable, test: Callable) -> void:
	var h: HBoxContainer = UI.hbox(10)
	var sl: HSlider = HSlider.new()
	sl.min_value = 0
	sl.max_value = 1
	sl.step = 0.05
	sl.value = val
	sl.custom_minimum_size = Vector2(230, 26)
	sl.focus_mode = Control.FOCUS_NONE
	_style_slider(sl)
	var pct: Label = UI.px_num("%d%%" % int(round(val * 100)), 16, Color.WHITE)
	pct.custom_minimum_size.x = 54
	pct.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	var mute: Button = _small_btn("", Callable())
	var last: Array = [val if val > 0.01 else 0.7]
	var paint: Callable = func() -> void:
		var off: bool = sl.value <= 0.01
		mute.text = "Ligar" if off else "Mudo"
		_paint(mute, Color("7f1d1d") if off else OFF)
	sl.value_changed.connect(func(x: float) -> void:
		pct.text = "%d%%" % int(round(x * 100))
		if x > 0.01:
			last[0] = x
		cb.call(x)
		paint.call())
	sl.drag_ended.connect(func(_c: bool) -> void:
		G.write_save()
		if test.is_valid():
			test.call())
	mute.pressed.connect(func() -> void:
		Sfx.play("click")
		sl.value = float(last[0]) if sl.value <= 0.01 else 0.0
		G.write_save())
	paint.call()
	h.add_child(sl)
	h.add_child(pct)
	h.add_child(mute)
	if test.is_valid():
		h.add_child(_small_btn("Testar", test))
	_line(card, title, "", h)


static func _style_slider(sl: HSlider) -> void:
	var track: StyleBoxFlat = StyleBoxFlat.new()
	track.bg_color = Color("0b0f17")
	track.border_color = Color("475569")
	track.set_border_width_all(2)
	track.content_margin_top = 4
	track.content_margin_bottom = 4
	sl.add_theme_stylebox_override("slider", track)
	var fill: StyleBoxFlat = StyleBoxFlat.new()
	fill.bg_color = Color("38bdf8")
	fill.content_margin_top = 4
	fill.content_margin_bottom = 4
	sl.add_theme_stylebox_override("grabber_area", fill)
	var fill2: StyleBoxFlat = fill.duplicate()
	fill2.bg_color = Color("7dd3fc")
	sl.add_theme_stylebox_override("grabber_area_highlight", fill2)
	var tex: Texture2D = _grabber(false)
	sl.add_theme_icon_override("grabber", tex)
	sl.add_theme_icon_override("grabber_highlight", _grabber(true))
	sl.add_theme_icon_override("grabber_disabled", tex)


static var _grab_cache: Dictionary = {}


## Puxador quadrado em pixel: branco com contorno escuro.
static func _grabber(hot: bool) -> Texture2D:
	if _grab_cache.has(hot):
		return _grab_cache[hot]
	var n: int = 9
	var img: Image = Image.create(n, n, false, Image.FORMAT_RGBA8)
	img.fill(Color(0, 0, 0, 0))
	var body: Color = Color("fde047") if hot else Color("f1f5f9")
	for y in n:
		for x in n:
			var edge: bool = x == 0 or y == 0 or x == n - 1 or y == n - 1
			var corner: bool = (x == 0 or x == n - 1) and (y == 0 or y == n - 1)
			if corner:
				continue
			if edge:
				img.set_pixel(x, y, UI.INK)
			elif y >= n - 3:
				img.set_pixel(x, y, body.darkened(0.25))
			else:
				img.set_pixel(x, y, body)
	img.resize(n * 2, n * 2, Image.INTERPOLATE_NEAREST)
	var t: ImageTexture = ImageTexture.create_from_image(img)
	_grab_cache[hot] = t
	return t


static func _choice(card: VBoxContainer, title: String, hint: String, names: Array, cur: int, cb: Callable) -> void:
	var h: HBoxContainer = UI.hbox(4)
	var btns: Array = []
	for i in names.size():
		var b: Button = _small_btn(str(names[i]), Callable())
		_paint(b, PICK if i == cur else OFF)
		btns.append(b)
		h.add_child(b)
	for i in btns.size():
		var idx: int = i
		(btns[i] as Button).pressed.connect(func() -> void:
			Sfx.play("click")
			cb.call(idx)
			G.write_save()
			for j in btns.size():
				_paint(btns[j], PICK if j == idx else OFF))
	_line(card, title, hint, h)


static func _toggle(card: VBoxContainer, title: String, hint: String, key: String, def: bool, after: Callable = Callable()) -> void:
	_switch(card, title, hint, func() -> bool: return bool(s().get(key, def)), func(on: bool) -> void:
		s()[key] = on
		if after.is_valid():
			after.call())


## Interruptor LIGADO/DESLIGADO.
static func _switch(card: VBoxContainer, title: String, hint: String, getter: Callable, setter: Callable) -> void:
	var b: Button = _small_btn("", Callable())
	b.custom_minimum_size.x = 132
	var paint: Callable = func() -> void:
		var on: bool = bool(getter.call())
		b.text = "Ligado" if on else "Desligado"
		_paint(b, ON if on else OFF)
	paint.call()
	b.pressed.connect(func() -> void:
		Sfx.play("click")
		setter.call(not bool(getter.call()))
		G.write_save()
		paint.call())
	_line(card, title, hint, b)


static func _small_btn(text: String, cb: Callable) -> Button:
	var b: Button = UI.px_button(text, OFF, cb, 15)
	b.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	return b


static func _paint(b: Button, c: Color) -> void:
	b.add_theme_stylebox_override("normal", UI.px_frame(c, 3, Vector2(12, 5)))
	b.add_theme_stylebox_override("hover", UI.px_frame(c.lightened(0.14), 3, Vector2(12, 5)))
	var pr: StyleBoxTexture = UI.px_frame(c.darkened(0.12), 3, Vector2(12, 5)).duplicate()
	pr.content_margin_top += 2
	pr.content_margin_bottom -= 2
	b.add_theme_stylebox_override("pressed", pr)
