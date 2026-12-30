extends Control

# Conversa do celular, desenhada em cima da tela do celular 3D na mão.

const K = preload("res://uikit.gd")
const GBtn = preload("res://gbtn.gd")
const Ic = preload("res://ic.gd")

var game = null
var list: VBoxContainer
var scroll: ScrollContainer
var lb_time: Label
var wrap_w: float = 200.0
var want_bottom: int = 0

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_STOP
	clip_contents = true
	var m: MarginContainer = MarginContainer.new()
	m.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	for side in ["margin_left", "margin_right"]:
		m.add_theme_constant_override(side, 12)
	m.add_theme_constant_override("margin_top", 8)
	m.add_theme_constant_override("margin_bottom", 12)
	add_child(m)
	var v: VBoxContainer = VBoxContainer.new()
	v.add_theme_constant_override("separation", 8)
	m.add_child(v)
	lb_time = K.label("09:00", 18, Color(1, 1, 1, 0.85), true)
	lb_time.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(lb_time)
	var hd: HBoxContainer = HBoxContainer.new()
	hd.add_theme_constant_override("separation", 10)
	v.add_child(hd)
	var av: Ic = Ic.new()
	av.make("person", Color.WHITE, 22.0)
	av.with_bg(Color("2dd4bf"), Color("0f766e"), 40.0)
	hd.add_child(av)
	var hv: VBoxContainer = VBoxContainer.new()
	hv.add_theme_constant_override("separation", 0)
	hd.add_child(hv)
	hv.add_child(K.label("Equipe Ponto Azul", 20, Color.WHITE, true))
	hv.add_child(K.label("Bia, Caio, Duda, Rafa", 16, Color(0.65, 0.72, 0.82)))
	var ln: ColorRect = ColorRect.new()
	ln.color = Color(1, 1, 1, 0.1)
	ln.custom_minimum_size = Vector2(0, 1)
	v.add_child(ln)
	scroll = ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	v.add_child(scroll)
	list = VBoxContainer.new()
	list.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	list.add_theme_constant_override("separation", 8)
	scroll.add_child(list)
	var btn: GBtn = GBtn.new()
	btn.setup("Guardar celular", Color("2dd4bf"), Color("0f766e"), false, "phone", 21)
	btn.pressed.connect(_on_close)
	v.add_child(btn)

func _on_close() -> void:
	game.close_phone()

func _draw() -> void:
	K.grad_poly(self, Rect2(Vector2.ZERO, size), 22.0, Color(0.07, 0.11, 0.2), Color(0.02, 0.04, 0.08))

func place(r: Rect2) -> void:
	if r.size.x < 40.0:
		return
	position = r.position
	size = r.size
	var w: float = r.size.x * 0.8 - 30.0
	if absf(w - wrap_w) > 6.0:
		wrap_w = w
		render()
	queue_redraw()

func render() -> void:
	for c in list.get_children():
		c.queue_free()
	lb_time.text = game.hhmm(game.t)
	var chat: Array = game.chat
	if chat.is_empty():
		list.add_child(K.wrap(K.label("Nenhuma mensagem ainda.", 19, Color(0.6, 0.68, 0.8)), wrap_w))
	for msg in chat:
		var md: Dictionary = msg
		var me: bool = md["me"]
		var row: HBoxContainer = HBoxContainer.new()
		var b: PanelContainer = PanelContainer.new()
		b.add_theme_stylebox_override("panel", K.pad(K.flat(Color("0f766e") if me else Color(0.95, 0.96, 0.98), 14), 12, 8, 12, 8))
		var vb: VBoxContainer = VBoxContainer.new()
		vb.add_theme_constant_override("separation", 2)
		b.add_child(vb)
		if not me:
			var pc: Dictionary = game.P.get(md["de"], {})
			var col: Color = pc.get("shirt", Color("0f766e"))
			vb.add_child(K.label(str(md["de"]), 18, col.darkened(0.15), true))
		vb.add_child(K.wrap(K.label(str(md["text"]), 20, Color.WHITE if me else Color(0.1, 0.12, 0.16)), wrap_w))
		var h: Label = K.label(str(md["h"]), 15, Color(1, 1, 1, 0.7) if me else Color(0.45, 0.5, 0.58))
		h.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
		vb.add_child(h)
		var sp: Control = Control.new()
		sp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		if me:
			row.add_child(sp)
			row.add_child(b)
		else:
			row.add_child(b)
			row.add_child(sp)
		list.add_child(row)
	want_bottom = 3

func _process(_dt: float) -> void:
	if want_bottom > 0:
		want_bottom -= 1
		scroll.scroll_vertical = int(scroll.get_v_scroll_bar().max_value)
