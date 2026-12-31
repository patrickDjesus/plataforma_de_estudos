class_name PlaceWindow
extends Control
## Janela de um lugar da vida (Café, Biblioteca, PC de casa...). Véu escuro, painel central,
## título em pixel, botão Fechar e Esc fecha. Conteúdo vai em `body`.

signal closed

var body: VBoxContainer
var panel: PanelContainer
var head_sub: Label
var money_lb: Label
var _done: bool = false


static func make(title: String, sub: String, color: Color, w: float = 1000.0) -> PlaceWindow:
	var pw: PlaceWindow = PlaceWindow.new()
	pw.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	pw.theme = UI.make_theme()
	pw.mouse_filter = Control.MOUSE_FILTER_STOP
	var veil: ColorRect = ColorRect.new()
	veil.color = Color(0.02, 0.03, 0.05, 0.55)
	veil.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	pw.add_child(veil)
	var cc: CenterContainer = CenterContainer.new()
	cc.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	pw.add_child(cc)
	var p: PanelContainer = PanelContainer.new()
	var st: StyleBoxFlat = UI.panel_style(Color(0.055, 0.065, 0.09, 0.98), 6)
	st.border_color = color
	st.set_border_width_all(3)
	st.border_width_top = 8
	UI._pad(st, 26, 20)
	p.add_theme_stylebox_override("panel", st)
	p.custom_minimum_size = Vector2(w, 0)
	cc.add_child(p)
	pw.panel = p
	var v: VBoxContainer = UI.vbox(14)
	p.add_child(v)
	var head: HBoxContainer = UI.hbox(14)
	var hv: VBoxContainer = UI.vbox(0)
	hv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hv.add_child(UI.label(title, 38, Color.WHITE, G.font_title))
	pw.head_sub = UI.label(sub, 15, color.lightened(0.35), G.font_bold)
	hv.add_child(pw.head_sub)
	head.add_child(hv)
	pw.money_lb = UI.label(G.money_str(float(G.save["money"])), 20, Color("86efac"), G.font_mono_bold)
	head.add_child(pw.money_lb)
	head.add_child(UI.ghost("Fechar (Esc)", pw.close, 15))
	v.add_child(head)
	var sc: ScrollContainer = ScrollContainer.new()
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	sc.custom_minimum_size = Vector2(w - 52, 0)
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(sc)
	pw.body = UI.vbox(12)
	pw.body.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sc.add_child(pw.body)
	pw.resized.connect(func() -> void: sc.custom_minimum_size.y = clampf(pw.size.y - 220.0, 240.0, 720.0))
	pw.ready.connect(func() -> void: sc.custom_minimum_size.y = clampf(pw.get_viewport_rect().size.y - 220.0, 240.0, 720.0))
	Sfx.play("door")
	return pw


func _process(_d: float) -> void:
	money_lb.text = G.money_str(float(G.save["money"]))


func clear() -> void:
	for c in body.get_children():
		c.queue_free()


func close() -> void:
	if _done:
		return
	_done = true
	closed.emit()
	var tw: Tween = create_tween()
	tw.tween_property(self, "modulate:a", 0.0, 0.15)
	tw.tween_callback(queue_free)


func _unhandled_input(ev: InputEvent) -> void:
	if ev is InputEventKey and (ev as InputEventKey).pressed and (ev as InputEventKey).keycode == KEY_ESCAPE:
		get_viewport().set_input_as_handled()
		close()


## Cartão simples (fundo leve) com um VBox dentro.
static func card(c: Color = Color(1, 1, 1, 0.05)) -> Array:
	var p: PanelContainer = PanelContainer.new()
	var st: StyleBoxFlat = UI.panel_style(c, 8, false, false)
	UI._pad(st, 16, 12)
	p.add_theme_stylebox_override("panel", st)
	var v: VBoxContainer = UI.vbox(8)
	p.add_child(v)
	return [p, v]


## Tabela pequena (resultado) em texto monoespaçado.
static func grid(cols: Array, rows: Array, max_rows: int = 8) -> Control:
	var g: GridContainer = GridContainer.new()
	g.columns = maxi(1, cols.size())
	g.add_theme_constant_override("h_separation", 18)
	g.add_theme_constant_override("v_separation", 3)
	for c in cols:
		g.add_child(UI.label(str(c), 14, UI.MUTED, G.font_mono_bold))
	for r in rows.slice(0, max_rows):
		for v in r:
			var s: String = "NULL" if v == null else str(v)
			if v is float:
				s = str(snappedf(float(v), 0.01))
			g.add_child(UI.label(s, 15, Color.WHITE, G.font_mono))
	if rows.size() > max_rows:
		g.add_child(UI.label("+%d linhas" % (rows.size() - max_rows), 13, UI.MUTED))
	if rows.is_empty():
		g.add_child(UI.label("(nenhuma linha)", 14, UI.MUTED))
	return g
