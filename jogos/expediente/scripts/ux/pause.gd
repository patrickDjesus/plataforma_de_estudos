class_name UxPause
extends RefCounted
## [leva I] Menu de pausa com abas: Agora, Mapa, Diário, Controles, Ajustes (+ abas que os sistemas acrescentam).
## Embaixo: Continuar / Salvar e sair / Desistir do dia (pede confirmação).

const CONTROLS: Array = [
	["A / D  ou  setas", "Andar (Shift corre)"],
	["Clique no chão", "Andar até lá"],
	["Clique numa pessoa", "Ir conversar"],
	["W / S", "Subir / descer no elevador"],
	["E", "Conversar (perto de alguém) ou sentar na mesa"],
	["Espaço", "Usar o computador / aceitar pedido"],
	["Tab", "Já vou / atender quem espera"],
	["1 a 9", "Escolher opção na conversa"],
	["M", "Mapa do prédio"],
	["J", "Diário"],
	["Esc", "Pausa (no PC: voltar à mesa)"],
	["Ctrl+Enter  ou  Shift+Enter", "Rodar a consulta (no PC)"],
	["Ctrl+Shift+Enter", "Entregar (no PC)"],
	["F5", "Rodar a consulta (no PC)"],
]


static func build(day: Day) -> Control:
	var cover: ColorRect = ColorRect.new()
	cover.color = Color(0.02, 0.03, 0.05, 0.78)
	cover.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	cover.theme = UI.make_theme()
	cover.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	var cc: CenterContainer = CenterContainer.new()
	cc.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	cover.add_child(cc)
	var p: PanelContainer = UI.px_panel(Color(0.06, 0.08, 0.12, 0.98), Vector2(18, 14))
	p.custom_minimum_size = Vector2(960, 640)
	cc.add_child(p)
	var v: VBoxContainer = UI.vbox(12)
	p.add_child(v)
	var head: HBoxContainer = UI.hbox(14)
	head.add_child(UI.px_label("Pausado", 36, Color.WHITE, true, G.font_title))
	var sub: Label = UI.px_label("", 16, UI.MUTED)
	sub.name = "PauseSub"
	sub.size_flags_vertical = Control.SIZE_SHRINK_END
	head.add_child(sub)
	head.add_child(UI.spacer())
	v.add_child(head)
	var tabs: TabContainer = TabContainer.new()
	tabs.size_flags_vertical = Control.SIZE_EXPAND_FILL
	tabs.add_theme_font_override("font", G.font_bold)
	tabs.add_theme_font_size_override("font_size", UI.fs(18))
	tabs.add_theme_stylebox_override("panel", UI.px_frame(Color("101622"), 3, Vector2(12, 10)))
	tabs.add_theme_stylebox_override("tab_selected", UI.px_frame(Color("334155"), 3, Vector2(10, 2)))
	tabs.add_theme_stylebox_override("tab_unselected", UI.px_frame(Color("1b2333"), 3, Vector2(10, 2)))
	tabs.add_theme_stylebox_override("tab_hovered", UI.px_frame(Color("263043"), 3, Vector2(10, 2)))
	tabs.add_theme_color_override("font_selected_color", Color.WHITE)
	tabs.add_theme_color_override("font_unselected_color", Color("94a3b8"))
	tabs.add_theme_color_override("font_hovered_color", Color.WHITE)
	day.pause_tabs = tabs
	v.add_child(tabs)
	var now: Control = NowTab.new().setup(day)
	now.name = "Agora"
	tabs.add_child(now)
	var map: UxMinimap = UxMinimap.new().setup(day)
	map.name = "Mapa"
	tabs.add_child(map)
	var diary: UxDiary = UxDiary.new().setup(day)
	diary.name = "Diário"
	tabs.add_child(diary)
	var ctr: Control = _controls()
	ctr.name = "Controles"
	tabs.add_child(ctr)
	var aj: Control = UxSettings.build(day)
	aj.name = "Ajustes"
	tabs.add_child(aj)
	# rodapé
	var row: HBoxContainer = UI.hbox(10)
	var cont: Button = UI.px_button("Continuar", G.comp()["color"].darkened(0.1), func() -> void: day.toggle_pause(), 20, "Esc")
	row.add_child(cont)
	row.add_child(UI.spacer())
	var saved: Button = UI.px_button("Salvar e sair", Color("2563eb"), func() -> void:
		DaySave.write(day)
		G.write_save()
		day.paused = false
		Sfx.ambience(false)
		day.quit_to_menu.emit(), 18)
	row.add_child(saved)
	var quit: Button = UI.px_button("Desistir do dia", Color("7f1d1d"), Callable(), 18)
	quit.name = "QuitBtn"
	quit.pressed.connect(func() -> void:
		Sfx.play("click")
		if day._quit_armed == 0:
			day._quit_armed = 1
			quit.text = "Perde %s e o dia. Confirmar?" % G.money_str(day.earned)
			Sfx.play("error", 1.3)
			return
		DaySave.clear()
		day.paused = false
		Sfx.ambience(false)
		day.quit_to_menu.emit())
	row.add_child(quit)
	v.add_child(row)
	return cover


static func on_open(day: Day) -> void:
	var sub: Label = day.pause_cover.find_child("PauseSub", true, false)
	if sub:
		sub.text = "relógio parado em %s · %s" % [UI.hhmm(day.minute), G.comp()["name"]]
	var q: Button = day.pause_cover.find_child("QuitBtn", true, false)
	if q:
		q.text = "Desistir do dia"


static func _controls() -> Control:
	var sc: ScrollContainer = ScrollContainer.new()
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	var g: GridContainer = GridContainer.new()
	g.columns = 2
	g.add_theme_constant_override("h_separation", 30)
	g.add_theme_constant_override("v_separation", 10)
	for c in CONTROLS:
		var kl: Label = UI.px_label(str(c[0]), 18, UI.GOLD)
		kl.custom_minimum_size.x = 300
		g.add_child(kl)
		g.add_child(UI.label(str(c[1]), 18, Color.WHITE))
	sc.add_child(g)
	return sc


## Aba "Agora": resumo do dia, pedidos abertos com prazo (botão Abrir), quem espera e as metas do dia.
class NowTab:
	extends ScrollContainer
	var day: Day
	var box: VBoxContainer

	func setup(d: Day) -> NowTab:
		day = d
		horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
		box = UI.vbox(12)
		box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		add_child(box)
		return self

	func refresh() -> void:
		for c in box.get_children():
			c.queue_free()
		var d: Day = day
		var done: int = 0
		var open: Array = d.open_tasks()
		var future: int = 0
		for t in d.tasks:
			if str(t["status"]) == "entregue":
				done += 1
			elif str(t["status"]) == "futuro":
				future += 1
		var top: HBoxContainer = UI.hbox(30)
		top.add_child(_stat(G.money_str(d.earned), "ganho hoje"))
		top.add_child(_stat("%d" % done, "entregues"))
		top.add_child(_stat("%d" % open.size(), "abertos"))
		top.add_child(_stat("%d" % future, "ainda vão chegar"))
		top.add_child(_stat("%+d" % int(d.rep_gain), "reputação hoje"))
		top.add_child(_stat("contente" if d.mood >= 60 else ("ok" if d.mood >= 35 else "bravo"), "humor do chefe"))
		box.add_child(top)
		var ob: Dictionary = UxObjective.compute(d)
		if str(ob.get("text", "")) != "":
			box.add_child(UI.px_caps("O que fazer agora", 14, UI.GOLD))
			box.add_child(UI.px_label("%s  ·  %s" % [ob["text"], ob.get("sub", "")], 20, Color.WHITE))
		box.add_child(UI.px_caps("Pedidos abertos", 14, UI.MUTED))
		if open.is_empty():
			box.add_child(UI.label("Nenhum agora.", 17, UI.MUTED))
		open.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return float(a["deadline"]) < float(b["deadline"]))
		for t in open:
			var h: HBoxContainer = UI.hbox(12)
			h.add_child(UI.avatar(str(t["from"]), 36))
			var tv: VBoxContainer = UI.vbox(0)
			tv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			tv.add_child(UI.px_label(str(t["title"]), 19, Color.WHITE))
			var u: String = UxObjective.urgency(d, t)
			tv.add_child(UI.px_label(("de %s · vence %s · %s · %s" % [G.person(t["from"])["name"], UI.hhmm(float(t["deadline"])), UxObjective.left_text(d, t), u]).trim_suffix(" · atrasado"), 15, UxObjective.urgency_color(u)))
			h.add_child(tv)
			var tt: Dictionary = t
			h.add_child(UI.px_button("Abrir", Color("16a34a"), func() -> void:
				d.toggle_pause()
				UxObjective.act(d, {"act": "open", "task": tt}), 16))
			box.add_child(h)
		if not d.visiting.is_empty():
			box.add_child(UI.px_caps("Na sua mesa", 14, UI.MUTED))
			var vv: String = str(G.person(d.visiting["from"])["name"])
			box.add_child(UI.label(("%s está te esperando." if bool(d.visiting.get("arrived", false)) else "%s está vindo.") % vv, 17, Color("fed7aa")))
		var goals: Array = UxGoals.status(d)
		if not goals.is_empty():
			box.add_child(UI.px_caps("Metas do dia  (+3 rep cada)", 14, UI.MUTED))
			for gl in goals:
				var gh: HBoxContainer = UI.hbox(10)
				gh.add_child(UI.px_label("feito" if bool(gl["ok"]) else "a fazer", 15, UI.GREEN if bool(gl["ok"]) else UI.MUTED))
				gh.add_child(UI.label(str(gl["t"]), 17, Color.WHITE))
				box.add_child(gh)

	func _stat(big: String, small: String) -> Control:
		var v: VBoxContainer = UI.vbox(0)
		v.add_child(UI.px_num(big, 24, Color.WHITE))
		v.add_child(UI.px_caps(small, 11, UI.MUTED))
		return v
