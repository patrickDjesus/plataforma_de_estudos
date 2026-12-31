class_name PcNotifier
extends Control
## Notificações do DadOS: uma fila só, os cartões sobem da barra de tarefas (no máximo 2 na tela);
## tudo vai também para a lista do sino. [leva B]

signal open_requested(app_id: String, data: Variant)

const MAX_VISIBLE: int = 2
const W: float = 380.0
var history: Array = []  # [{text, color, app, m}]
var unseen: int = 0
var _stack: VBoxContainer


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_stack = UI.vbox(8)
	_stack.alignment = BoxContainer.ALIGNMENT_END
	_stack.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_stack.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(_stack)


## Mostra uma notificação. `app` = id do app que o botão "Abrir" abre ("" = sem botão).
func push(text: String, color: Color, app: String = "", data: Variant = null, minute: float = -1.0) -> void:
	history.push_front({"text": text, "color": color, "app": app, "data": data, "m": minute})
	if history.size() > 30:
		history.resize(30)
	unseen += 1
	var panel: PanelContainer = _card(text, color, app, data, minute)
	var card: Control = Control.new()
	card.mouse_filter = Control.MOUSE_FILTER_IGNORE
	card.custom_minimum_size = Vector2(W, 10)
	card.add_child(panel)
	_stack.add_child(card)
	while _stack.get_child_count() > MAX_VISIBLE:
		var old: Node = _stack.get_child(0)
		_stack.remove_child(old)
		old.queue_free()
	# sobe da barra de tarefas
	panel.modulate.a = 0.0
	panel.size = Vector2(W, 10)
	await get_tree().process_frame
	if not is_instance_valid(panel):
		return
	panel.size = Vector2(W, 10)
	await get_tree().process_frame
	if not is_instance_valid(panel):
		return
	var ms: Vector2 = panel.get_combined_minimum_size()
	card.custom_minimum_size = Vector2(W, ms.y)
	panel.size = Vector2(W, ms.y)
	panel.position = Vector2(0, 60)
	var tw: Tween = panel.create_tween().set_parallel()
	tw.tween_property(panel, "modulate:a", 1.0, 0.18)
	tw.tween_property(panel, "position:y", 0.0, 0.28).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.chain().tween_interval(5.5)
	tw.chain().tween_property(panel, "modulate:a", 0.0, 0.35)
	tw.chain().tween_callback(card.queue_free)


func _card(text: String, color: Color, app: String, data: Variant, minute: float) -> PanelContainer:
	var p: PanelContainer = PanelContainer.new()
	p.custom_minimum_size.x = W
	p.mouse_filter = Control.MOUSE_FILTER_STOP
	p.add_theme_stylebox_override("panel", UI.px_box(Color("161a2a"), UI.OS_LIGHT, UI.OS_DARK, UI.OS_LINE, 2, 10))
	var h: HBoxContainer = UI.hbox(10)
	# faixa da cor (reta, sem raio: não entorta)
	var stripe: ColorRect = ColorRect.new()
	stripe.color = color
	stripe.custom_minimum_size = Vector2(6, 0)
	stripe.mouse_filter = Control.MOUSE_FILTER_IGNORE
	h.add_child(stripe)
	var ic: TextureRect = TextureRect.new()
	ic.texture = PcIcons.for_app(app if app != "" else "sino")
	ic.stretch_mode = TextureRect.STRETCH_KEEP_CENTERED
	ic.custom_minimum_size = Vector2(26, 26)
	ic.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	h.add_child(ic)
	var v: VBoxContainer = UI.vbox(2)
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var head: String = _app_name(app)
	if minute >= 0.0:
		head += "  " + UI.hhmm(minute)
	v.add_child(UI.os_label(head, 16, UI.OS_MUTED, false, true))
	v.add_child(UI.px_wrap(text, 18))
	h.add_child(v)
	if app != "":
		var b: Button = UI.os_button("Abrir", Color("33405e"), func() -> void:
			open_requested.emit(app, data)
			p.get_parent().queue_free(), 15)
		b.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		h.add_child(b)
	p.add_child(h)
	p.gui_input.connect(func(ev: InputEvent) -> void:
		if ev is InputEventMouseButton and ev.pressed and app == "":
			p.get_parent().queue_free())
	return p


static func _app_name(app: String) -> String:
	match app:
		"chat":
			return "CHAT"
		"pedidos":
			return "PEDIDOS"
		"email":
			return "E-MAIL"
		"grupo":
			return "GRUPO DA FIRMA"
		"banco":
			return "BANCO"
		"overflow":
			return "DADOOVERFLOW"
		"":
			return "AVISO"
	return app.to_upper()


func clear_visible() -> void:
	for c in _stack.get_children():
		c.queue_free()
