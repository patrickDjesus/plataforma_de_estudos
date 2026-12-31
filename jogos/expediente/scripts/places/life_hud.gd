class_name LifeHud
extends Control
## Barra de cima nas cenas da vida (rua e casa): data e hora, saldo, "Ir direto (M)" e
## "Ir para o trabalho". Embaixo, a ajuda curta dos controles.

signal go(id: String)  # casa, rua, cafe, biblioteca, bar, loja, banca, dormir, trabalho, dia_aqui

var scene: SideScene
var where: String = "rua"
var clock_lb: Label
var money_lb: Label
var menu: PanelContainer
var work_btn: Button
var help_lb: Label


static func make(sc: SideScene, place: String) -> LifeHud:
	var h: LifeHud = LifeHud.new()
	h.scene = sc
	h.where = place
	h.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	h.mouse_filter = Control.MOUSE_FILTER_IGNORE
	h.theme = UI.make_theme()
	h._build()
	return h


func _build() -> void:
	var top: PanelContainer = PanelContainer.new()
	var st: StyleBoxFlat = UI.panel_style(Color(0.04, 0.05, 0.08, 0.82), 0, false, false)
	UI._pad(st, 22, 10)
	top.add_theme_stylebox_override("panel", st)
	top.set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	add_child(top)
	var row: HBoxContainer = UI.hbox(16)
	top.add_child(row)
	var hv: VBoxContainer = UI.vbox(0)
	hv.add_child(UI.label("CASA" if where == "casa" else "RUA DO BAIRRO", 12, UI.MUTED, G.font_bold))
	clock_lb = UI.label("", 21, Color.WHITE, G.font_bold)
	hv.add_child(clock_lb)
	row.add_child(hv)
	var sp: Control = UI.spacer()
	row.add_child(sp)
	money_lb = UI.label("", 21, Color("86efac"), G.font_mono_bold)
	row.add_child(money_lb)
	row.add_child(UI.ghost("Ir direto (M)", toggle_menu, 16))
	var morning: bool = Life.phase != "eve"
	if morning:
		work_btn = UI.action("Ir para o trabalho", Color("16a34a"), func() -> void: go.emit("trabalho"), false, 18)
	else:
		work_btn = UI.action("Próximo dia", Color("475569"), func() -> void: go.emit("dia_aqui"), false, 15)
		work_btn.tooltip_text = "Pula a noite e vai direto para o trabalho."
	row.add_child(work_btn)
	help_lb = UI.label("A/D anda  ·  Shift corre  ·  E entra  ·  clique leva até lá  ·  M ir direto", 14, Color(1, 1, 1, 0.75), G.font_bold)
	help_lb.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	help_lb.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	help_lb.position.y -= 34
	help_lb.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.8))
	help_lb.add_theme_constant_override("outline_size", 6)
	add_child(help_lb)
	help_lb.resized.connect(func() -> void: help_lb.position.x = (size.x - help_lb.size.x) / 2.0)
	_build_menu()


func _build_menu() -> void:
	menu = PanelContainer.new()
	var st: StyleBoxFlat = UI.panel_style(Color(0.05, 0.06, 0.09, 0.97), 6)
	UI._pad(st, 18, 14)
	menu.add_theme_stylebox_override("panel", st)
	menu.visible = false
	menu.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	menu.position = Vector2(-330, 78)
	menu.custom_minimum_size.x = 300
	add_child(menu)
	var v: VBoxContainer = UI.vbox(6)
	menu.add_child(v)
	v.add_child(UI.label("IR DIRETO", 13, UI.MUTED, G.font_bold))
	var opts: Array = []
	if where == "rua":
		opts.append(["casa", "Casa"])
	elif Unlocks.has("rua"):
		opts.append(["rua", "Rua do bairro"])
	if where == "casa":
		opts.append(["pc", "PC de casa"])
		opts.append(["dormir", "Dormir"])
	if Unlocks.has("rua"):
		for p in [["cafe", "Café"], ["biblioteca", "Biblioteca"], ["banca", "Banca"], ["loja", "Loja"], ["bar", "Bar"]]:
			var open: bool = Street.is_open(str(p[0]), scene.clock if scene else Life.clock)
			opts.append([p[0], str(p[1]) + ("" if open else "  (fechado)")])
	opts.append(["carteira", "Carteira e extrato"])
	for i in opts.size():
		var o: Array = opts[i]
		var id: String = str(o[0])
		var b: Button = UI.ghost("%d  %s" % [i + 1, o[1]], func() -> void:
			menu.visible = false
			go.emit(id), 16)
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		v.add_child(b)
	var wk: CheckButton = CheckButton.new()
	wk.text = "Jogar sábado e domingo"
	wk.button_pressed = Life.weekends_on()
	wk.toggled.connect(func(on: bool) -> void: Life.set_weekends(on))
	v.add_child(wk)


func toggle_menu() -> void:
	menu.visible = not menu.visible
	Sfx.play("click")


func _process(_d: float) -> void:
	if scene and is_instance_valid(scene):
		Life.clock = scene.clock
	clock_lb.text = Life.now_label()
	money_lb.text = G.money_str(Life.money())


func _unhandled_input(ev: InputEvent) -> void:
	if not menu.visible or not (ev is InputEventKey) or not (ev as InputEventKey).pressed:
		return
	var k: InputEventKey = ev
	if k.keycode == KEY_ESCAPE:
		menu.visible = false
		get_viewport().set_input_as_handled()
	elif k.keycode >= KEY_1 and k.keycode <= KEY_9:
		var idx: int = k.keycode - KEY_1 + 1
		var bs: Array = (menu.get_child(0) as VBoxContainer).get_children()
		if idx < bs.size() and bs[idx] is Button and not (bs[idx] is CheckButton):
			get_viewport().set_input_as_handled()
			(bs[idx] as Button).pressed.emit()
