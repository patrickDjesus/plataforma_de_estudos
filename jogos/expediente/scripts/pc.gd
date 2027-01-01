class_name PCScreen
extends Control
## O computador do jogo: o DadOS, um sistema de mentira em pixel. Área de trabalho com janelas
## (Pedidos, Editor SQL, Banco, Chat e os apps liberados), barra de tarefas com relógio, humor do chefe,
## dinheiro, reputação e sino, e uma fila só de notificações. [leva B]
##
## Engate de formatos (leva A): PCScreen.register_format(kind, func(t: Dictionary, pc: PCScreen) -> Control).
## O Control substitui o editor naquele pedido. Pode ter `answer() -> String` (vai para day.deliver)
## e `on_result(res: Dictionary)` (chamado depois da conferência). Também vale uma classe global
## `FormatView` com `static func has_view(kind) -> bool` e `static func build(t, pc) -> Control`.


## Compatibilidade: o Day ainda faz `pc.right_tabs.current_tab = 1` para mostrar o chat.
class TabsCompat:
	extends RefCounted
	var pc: Object
	var current_tab: int = 0:
		set(v):
			current_tab = v
			if pc != null:
				pc.call("open_app", "chat" if v == 1 else "banco")


static var format_views: Dictionary = {}
## [v194] tipo de pedido -> Callable(t, texto) -> resultado. Rodar usa isso no lugar do SELECT do dia (cópia do banco).
static var run_hooks: Dictionary = {}
var _tool_btns: Array = []

const TASKBAR_H: float = 58.0
const GAP: float = 10.0
const CORE: Array = ["pedidos", "editor", "banco", "chat"]

var day: Day
var cur: Dictionary = {}
var editor: CodeEdit
var right_tabs: TabsCompat
var draft_sql: String = ""
var draft_hist: Array = []
var _keywords: Array = ["SELECT", "FROM", "WHERE", "AND", "OR", "NOT", "IN", "IS", "NULL", "LIKE", "BETWEEN", "ORDER", "BY", "ASC", "DESC",
	"GROUP", "HAVING", "LIMIT", "OFFSET", "JOIN", "LEFT", "INNER", "ON", "AS", "DISTINCT", "COUNT", "SUM", "AVG", "MIN", "MAX",
	"ROUND", "CASE", "WHEN", "THEN", "ELSE", "END", "WITH", "OVER", "PARTITION", "ROW_NUMBER", "RANK", "DENSE_RANK", "LAG", "LEAD",
	"EXISTS", "UNION", "ALL", "COALESCE", "UPPER", "LOWER", "LENGTH", "SUBSTR", "CAST", "INTEGER", "REAL", "TEXT", "strftime", "date", "julianday"]

# área de trabalho
var wallpaper: PcWallpaper
var win_layer: Control
var windows: Dictionary = {}  # id -> OSWindow
var apps: Dictionary = {}  # id -> {title, short, build: Callable, control}
var app_order: Array = []
var active_win: OSWindow
var taskbar: PanelContainer
var task_btns: HBoxContainer
var tb_buttons: Dictionary = {}
var badges: Dictionary = {}  # id -> int
var clock_l: Label
var money_l: Label
var rep_l: Label
var rep_bar: Control
var face_tr: TextureRect
var bell_b: Button
var start_b: MenuButton
var notifier: PcNotifier
var bell_panel: PanelContainer
var stamp_layer: Control
var booted: bool = false
var boot: PcBoot
var _last_mood: float = -1.0
var _rep_frac: float = 0.0
var _cascade: int = 0

# apps
var pedidos: PcPedidos
var chat: PcChat
var mail: PcMail
var group: PcGroup
var overflow: PcOverflow
var db_map: PcDbMap
var schema_tree: Tree
var bank_tabs: TabContainer

# editor
var ed_root: VBoxContainer
var ed_stack: Control
var ed_split: VSplitContainer
var work_view: Control:  # [leva A] compatibilidade: onde a tela dos formatos entra (área do editor)
	get:
		return ed_stack
var result_tree: Tree:  # [leva A/H] tabela do resultado
	get:
		return result.tree if result != null else null
var result: PcResult
var run_b: Button
var deliver_b: Button
var next_b: Button
var fmt_b: Button
var hist_b: MenuButton
var status_l: Label
var tool_note: Label
var format_view: Control
var _err: Dictionary = {}
var _hist_i: int = -1


static func register_format(kind: String, build_fn: Callable) -> void:
	format_views[kind] = build_fn


static func dur(m: float) -> String:
	var mm: int = int(m)
	if mm >= 60:
		return "%dh%02d" % [mm / 60, mm % 60]
	return "%d min" % mm


# ---------------------------------------------------------------- montagem

func build(d: Day) -> void:
	day = d
	right_tabs = TabsCompat.new()
	right_tabs.pc = self
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	theme = UI.os_theme()
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	wallpaper = PcWallpaper.new()
	wallpaper.setup(G.comp())
	wallpaper.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(wallpaper)
	win_layer = Control.new()
	win_layer.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	win_layer.offset_bottom = -TASKBAR_H
	win_layer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(win_layer)
	stamp_layer = Control.new()
	stamp_layer.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	stamp_layer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(stamp_layer)
	notifier = PcNotifier.new()
	notifier.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_RIGHT)
	notifier.offset_left = -PcNotifier.W - 14
	notifier.offset_top = -TASKBAR_H - 320
	notifier.offset_right = -14
	notifier.offset_bottom = -TASKBAR_H - 10
	notifier.open_requested.connect(func(app: String, data: Variant) -> void: open_app(app, data))
	add_child(notifier)
	_build_taskbar()
	# apps de base (Dia 1: Pedidos, Banco, Chat + o editor)
	_register("pedidos", "Pedidos", "Pedidos", _make_pedidos)
	_register("editor", "Editor SQL", "SQL", _make_editor_win)
	_register("banco", "Banco", "Banco", _make_bank)
	_register("chat", "Chat", "Chat", _make_chat)
	if Unlocks.has("email"):
		_register("email", "E-mail", "E-mail", _make_mail)
	if Unlocks.has("grupo"):
		PcGroup.seed_morning()
		_register("grupo", "Grupo da firma", "Grupo", _make_group)
	if Unlocks.has("overflow"):
		_register("overflow", "DadoOverflow", "Fórum", _make_overflow)
	for id in CORE:
		_ensure_window(id)
	win_layer.resized.connect(_tile)
	_tile()
	_focus_win(windows["editor"])
	if is_instance_valid(day.toast_box):
		day.toast_box.child_entered_tree.connect(_on_toast_node)
	visibility_changed.connect(_on_visible)
	refresh()


func _register(id: String, title: String, short: String, builder: Callable, ctrl: Control = null) -> void:
	apps[id] = {"title": title, "short": short, "build": builder, "control": ctrl}
	if not app_order.has(id):
		app_order.append(id)
	_rebuild_taskbar_apps()


func has_app(id: String) -> bool:
	return apps.has(id)


## App novo no computador (sistemas e outras levas): vira janela solta com ícone na barra.
func add_app(id: String, title: String, c: Control) -> void:
	c.name = title
	c.set_meta("app_id", id)
	_register(id, title, title, Callable(), c)


## Abre (ou traz para frente) um app pelo id. `data` = canal do chat, pedido, etc.
func open_app(id: String, data: Variant = null) -> void:
	if id == "mapa":
		open_map()
		return
	if not apps.has(id):
		return
	var w: OSWindow = _ensure_window(id)
	if w == null:
		return
	if not w.visible:
		w.visible = true
		Sfx.play("click", 1.2)
		_tile()
	_focus_win(w)
	match id:
		"chat":
			if data is String and str(data) != "":
				chat.switch_to(str(data))
			elif data == null and not chat.order.is_empty():
				pass
			badges["chat"] = 0
		"overflow":
			overflow.open_for_current()
		"pedidos":
			if data is Dictionary and not (data as Dictionary).is_empty():
				select(data)
		"email":
			mail.refresh()
			badges["email"] = 0
		"grupo":
			badges["grupo"] = 0
	_update_badges()


func open_map() -> void:
	open_app("banco")
	bank_tabs.current_tab = 1
	var w: OSWindow = windows["banco"]
	if not w.maximized:
		w.toggle_max()
	_focus_win(w)


func _ensure_window(id: String) -> OSWindow:
	if windows.has(id):
		return windows[id]
	var a: Dictionary = apps[id]
	var c: Control = a["control"]
	if c == null and (a["build"] as Callable).is_valid():
		c = (a["build"] as Callable).call()
		a["control"] = c
	if c == null:
		return null
	var w: OSWindow = OSWindow.new()
	w.setup(id, str(a["title"]), c, G.comp()["color"], PcIcons.for_app(id, 2), not CORE.has(id))
	win_layer.add_child(w)
	windows[id] = w
	w.focused.connect(_focus_win)
	w.minimized.connect(func(_w: OSWindow) -> void:
		_tile()
		_update_badges())
	w.closed.connect(func(_w: OSWindow) -> void:
		_tile()
		_update_badges())
	w.moved.connect(func(_w: OSWindow) -> void: _tile())
	if not CORE.has(id):
		# janela solta, em cascata sobre o editor
		w.floating = true
		var ws: Vector2 = win_layer.size
		var sz: Vector2 = Vector2(min(820.0, ws.x - 120.0), min(620.0, ws.y - 60.0))
		w.size = sz
		w.position = Vector2(max(20.0, ws.x * 0.5 - sz.x * 0.5 + _cascade * 26.0), 20.0 + _cascade * 22.0)
		_cascade = (_cascade + 1) % 5
	return w


func _focus_win(w: OSWindow) -> void:
	active_win = w
	if w:
		w.move_to_front()
	for k in windows:
		(windows[k] as OSWindow).set_active(windows[k] == w)
	if w and w.app_id == "chat":
		badges["chat"] = 0
	_update_badges()


## Mosaico fixo: Pedidos à esquerda, Editor no meio, Banco e Chat à direita.
func _tile() -> void:
	if win_layer == null:
		return
	var ws: Vector2 = win_layer.size
	if ws.x < 10:
		return
	var L: float = clamp(ws.x * 0.23, 270.0, 380.0)
	var R: float = clamp(ws.x * 0.22, 260.0, 360.0)
	var h: float = ws.y - GAP * 2
	var tiled_vis: Callable = func(id: String) -> bool: return windows.has(id) and (windows[id] as OSWindow).visible and not (windows[id] as OSWindow).floating and not (windows[id] as OSWindow).maximized
	var left_on: bool = tiled_vis.call("pedidos")
	var bank_on: bool = tiled_vis.call("banco")
	var chat_on: bool = tiled_vis.call("chat")
	var x0: float = GAP + (L + GAP if left_on else 0.0)
	var x1: float = ws.x - GAP - (R + GAP if bank_on or chat_on else 0.0)
	if windows.has("pedidos"):
		(windows["pedidos"] as OSWindow).place(Rect2(GAP, GAP, L, h))
	if windows.has("editor"):
		(windows["editor"] as OSWindow).place(Rect2(x0, GAP, x1 - x0, h))
	var rx: float = ws.x - GAP - R
	var bh: float = floor((h - GAP) * 0.56)
	if bank_on and chat_on:
		(windows["banco"] as OSWindow).place(Rect2(rx, GAP, R, bh))
		(windows["chat"] as OSWindow).place(Rect2(rx, GAP * 2 + bh, R, h - bh - GAP))
	else:
		if windows.has("banco"):
			(windows["banco"] as OSWindow).place(Rect2(rx, GAP, R, h))
		if windows.has("chat"):
			(windows["chat"] as OSWindow).place(Rect2(rx, GAP, R, h))
	for k in windows:
		var w: OSWindow = windows[k]
		if w.maximized:
			w.position = Vector2.ZERO
			w.size = ws


## Volta tudo ao mosaico.
func arrange() -> void:
	for k in windows:
		var w: OSWindow = windows[k]
		w.floating = not CORE.has(k)
		if w.maximized:
			w.toggle_max()
		if CORE.has(k):
			w.visible = true
	_tile()


# ---------------------------------------------------------------- barra de tarefas

func _build_taskbar() -> void:
	taskbar = PanelContainer.new()
	taskbar.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	taskbar.offset_top = -TASKBAR_H
	taskbar.grow_vertical = Control.GROW_DIRECTION_BEGIN  # se crescer, cresce para cima, nunca para fora da tela
	taskbar.clip_contents = true
	taskbar.add_theme_stylebox_override("panel", UI.px_box(Color("161a28"), Color("3b4562"), Color("0b0d16"), UI.OS_LINE, 2, 4, false, false))
	var h: HBoxContainer = UI.hbox(6)
	taskbar.add_child(h)
	start_b = MenuButton.new()
	start_b.text = "DadOS"
	start_b.flat = false
	start_b.icon = PcIcons.get_icon("logo", 2)
	start_b.focus_mode = Control.FOCUS_NONE
	start_b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	UI.px_style_button(start_b, G.comp()["color"].darkened(0.2), 16)
	start_b.add_theme_font_override("font", Px.bold())
	start_b.about_to_popup.connect(_fill_start)
	start_b.get_popup().id_pressed.connect(_start_pick)
	h.add_child(start_b)
	task_btns = UI.hbox(4)
	h.add_child(task_btns)
	# o objetivo ocupa só o espaço que sobra e corta o texto (antes empurrava a barra para fora da tela)
	var mid: Control = Control.new()
	mid.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	mid.clip_contents = true
	mid.mouse_filter = Control.MOUSE_FILTER_PASS
	h.add_child(mid)
	if day != null and day.has_method("objective_widget"):  # [leva I] faixa "o que fazer agora" também no PC
		var goal: Control = day.call("objective_widget")
		goal.custom_minimum_size.x = 0
		goal.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		goal.offset_left = 8
		goal.offset_right = -8
		mid.add_child(goal)
	# bandeja
	var tray: PanelContainer = PanelContainer.new()
	tray.add_theme_stylebox_override("panel", UI.px_box(Color("0f121d"), Color("0b0d16"), Color("2a3048"), UI.OS_LINE, 2, 6, true))
	var th: HBoxContainer = UI.hbox(12)
	face_tr = TextureRect.new()
	face_tr.texture = UI.mood_face(70.0, 2)
	face_tr.stretch_mode = TextureRect.STRETCH_KEEP_CENTERED
	face_tr.custom_minimum_size = Vector2(32, 32)
	face_tr.tooltip_text = "Humor do chefe"
	face_tr.mouse_filter = Control.MOUSE_FILTER_STOP
	th.add_child(face_tr)
	money_l = UI.label("R$ 0", 20, Color("86efac"), G.font_mono_bold)
	money_l.tooltip_text = "Ganho hoje"
	money_l.mouse_filter = Control.MOUSE_FILTER_STOP
	th.add_child(money_l)
	var rv: VBoxContainer = UI.vbox(2)
	rv.alignment = BoxContainer.ALIGNMENT_CENTER
	rep_l = UI.label("0 rep", 14, Color("c4b5fd"), G.font_mono_bold)
	rv.add_child(rep_l)
	rep_bar = Control.new()
	rep_bar.custom_minimum_size = Vector2(84, 6)
	rep_bar.draw.connect(func() -> void:
		var n: int = 12
		var w: float = rep_bar.size.x / n
		for i in n:
			rep_bar.draw_rect(Rect2(i * w, 0, w - 2, 6), Color("a78bfa") if float(i) / n < _rep_frac else Color(1, 1, 1, 0.1)))
	rv.add_child(rep_bar)
	rv.tooltip_text = "Reputação (cargo)"
	th.add_child(rv)
	clock_l = UI.label("09:00", 24, Color.WHITE, Px.bold())
	th.add_child(clock_l)
	bell_b = UI.os_button("", Color("232a40"), _toggle_bell, 14, PcIcons.get_icon("sino", 2))
	bell_b.tooltip_text = "Notificações"
	th.add_child(bell_b)
	tray.add_child(th)
	h.add_child(tray)
	h.add_child(UI.os_button("Pausar", Color("2a3350"), func() -> void: day.toggle_pause(), 15))
	h.add_child(UI.os_button("Mesa  [Esc]", Color("2a3350"), func() -> void: day.leave_pc(), 15))
	add_child(taskbar)


func _rebuild_taskbar_apps() -> void:
	if task_btns == null:
		return
	for c in task_btns.get_children():
		c.queue_free()
	tb_buttons.clear()
	var i: int = 0
	for id in app_order:
		i += 1
		var aid: String = id
		# [integração] com muitos apps só os 4 principais levam nome; o resto vira ícone com dica
		var named: bool = app_order.size() <= 7 or id in ["pedidos", "editor", "banco", "chat"]
		var b: Button = UI.os_button(str(apps[id]["short"]) if named else "", Color("232a40"), func() -> void: _task_click(aid), 15, PcIcons.for_app(id, 2))
		b.tooltip_text = "%s  (Ctrl+%d)" % [apps[id]["title"], i] if i <= 9 else str(apps[id]["title"])
		b.toggle_mode = true
		var badge: Label = UI.label("", 13, Color.WHITE, Px.bold())
		badge.add_theme_stylebox_override("normal", UI.px_flat(Color("dc2626"), UI.OS_LINE, 2, 3))
		badge.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
		badge.offset_left = -18
		badge.offset_top = -8
		badge.visible = false
		badge.name = "Badge"
		b.add_child(badge)
		task_btns.add_child(b)
		tb_buttons[id] = b
	_update_badges()


func _task_click(id: String) -> void:
	var w: OSWindow = windows.get(id)
	if w != null and w.visible and active_win == w:
		w.minimize()
		return
	open_app(id)


func _update_badges() -> void:
	for id in tb_buttons:
		var b: Button = tb_buttons[id]
		if not is_instance_valid(b):
			continue
		var w: OSWindow = windows.get(id)
		b.set_pressed_no_signal(w != null and w.visible)
		var n: int = int(badges.get(id, 0))
		if id == "email":
			n = Inbox.unread()
		var bl: Label = b.get_node_or_null("Badge")
		if bl:
			bl.visible = n > 0
			bl.text = " %d " % n
	if bell_b:
		bell_b.text = (" %d" % notifier.unseen) if notifier.unseen > 0 else ""


func _fill_start() -> void:
	var pm: PopupMenu = start_b.get_popup()
	pm.clear()
	var i: int = 0
	for id in app_order:
		pm.add_icon_item(PcIcons.for_app(id, 2), str(apps[id]["title"]), i)
		pm.set_item_metadata(pm.get_item_index(i), id)
		i += 1
	pm.add_separator()
	pm.add_item("Mapa do banco", 900)
	pm.add_item("Arrumar janelas", 901)
	pm.add_item("Pausar", 902)
	pm.add_item("Voltar à mesa (Esc)", 903)


func _start_pick(id: int) -> void:
	Sfx.play("click")
	match id:
		900:
			open_map()
		901:
			arrange()
		902:
			day.toggle_pause()
		903:
			day.leave_pc()
		_:
			var pm: PopupMenu = start_b.get_popup()
			open_app(str(pm.get_item_metadata(pm.get_item_index(id))))


func _toggle_bell() -> void:
	if bell_panel and is_instance_valid(bell_panel):
		bell_panel.queue_free()
		bell_panel = null
		return
	notifier.unseen = 0
	_update_badges()
	bell_panel = PanelContainer.new()
	bell_panel.add_theme_stylebox_override("panel", UI.px_box(Color("161a2a"), UI.OS_LIGHT, UI.OS_DARK, UI.OS_LINE, 2, 10))
	bell_panel.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_RIGHT)
	bell_panel.offset_left = -440
	bell_panel.offset_right = -14
	bell_panel.offset_top = -TASKBAR_H - 420
	bell_panel.offset_bottom = -TASKBAR_H - 8
	var v: VBoxContainer = UI.vbox(6)
	v.add_child(UI.os_label("NOTIFICAÇÕES", 16, Color("aab6d3"), true, true))
	var sc: ScrollContainer = ScrollContainer.new()
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	var lv: VBoxContainer = UI.vbox(6)
	lv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	if notifier.history.is_empty():
		lv.add_child(UI.px_wrap("Nada por aqui ainda.", 17, UI.OS_MUTED))
	for n in notifier.history:
		var row: HBoxContainer = UI.hbox(8)
		var st: ColorRect = ColorRect.new()
		st.color = n["color"]
		st.custom_minimum_size = Vector2(4, 0)
		row.add_child(st)
		var tl: Label = UI.px_wrap(("%s  " % UI.hhmm(float(n["m"])) if float(n["m"]) >= 0 else "") + str(n["text"]), 16)
		tl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		row.add_child(tl)
		if str(n["app"]) != "":
			var app: String = n["app"]
			var dt: Variant = n["data"]
			row.add_child(UI.os_button("Abrir", Color("33405e"), func() -> void:
				open_app(app, dt)
				_toggle_bell(), 14))
		lv.add_child(row)
	sc.add_child(lv)
	v.add_child(sc)
	bell_panel.add_child(v)
	add_child(bell_panel)
	UI.pop(bell_panel)


## Aviso no PC (uma fila só). `app` abre ao clicar.
func notify(text: String, color: Color, app: String = "", data: Variant = null) -> void:
	notifier.push(text, color, app, data, day.minute if day else -1.0)
	Sfx.play("notify", 1.1)
	_update_badges()


## Os avisos do Day (toast) viram notificação quando o PC está aberto.
func _on_toast_node(n: Node) -> void:
	if not visible or not (n is Control):
		return
	var txt: String = ""
	for l in n.find_children("*", "Label", true, false):
		txt = (l as Label).text
		break
	if txt == "":
		return
	(n as Control).visible = false
	n.queue_free()
	var col: Color = G.comp()["color"]
	var sb: StyleBox = (n as Control).get_theme_stylebox("panel") if n is PanelContainer else null
	if sb is StyleBoxFlat:
		col = (sb as StyleBoxFlat).border_color
	var app: String = ""
	var data: Variant = null
	var low: String = txt.to_lower()
	if low.find("chat") >= 0:
		app = "chat"
	elif low.find("novo pedido") >= 0 or low.find("devolveu") >= 0 or low.find("entregou") >= 0:
		app = "pedidos"
	elif low.find("e-mail") >= 0:
		app = "email" if has_app("email") else ""
	notifier.push(txt, col, app, data, day.minute)
	_update_badges()


# ---------------------------------------------------------------- apps

func _make_pedidos() -> Control:
	pedidos = PcPedidos.new()
	pedidos.setup(self)
	return pedidos


func _make_chat() -> Control:
	chat = PcChat.new()
	chat.setup(self)
	chat.open_task.connect(func(t: Dictionary) -> void:
		select(t)
		open_app("editor"))
	return chat


func _make_mail() -> Control:
	mail = PcMail.new()
	mail.setup(self)
	mail.unread_changed.connect(func(_n: int) -> void: _update_badges())
	return mail


func _make_group() -> Control:
	group = PcGroup.new()
	group.setup(self)
	group.unread_changed.connect(func(n: int) -> void:
		var w: OSWindow = windows.get("grupo")
		if w == null or not w.visible:
			badges["grupo"] = int(badges.get("grupo", 0)) + n
			_update_badges())
	return group


func _make_overflow() -> Control:
	overflow = PcOverflow.new()
	overflow.setup(self)
	return overflow


func _make_bank() -> Control:
	bank_tabs = TabContainer.new()
	var bv: VBoxContainer = UI.vbox(6)
	bv.name = "Tabelas"
	bv.add_child(UI.px_wrap("Clique numa tabela: prévia. Duplo clique: escreve o nome no editor.", 15, UI.OS_MUTED))
	schema_tree = Tree.new()
	schema_tree.size_flags_vertical = Control.SIZE_EXPAND_FILL
	schema_tree.hide_root = true
	schema_tree.add_theme_font_override("font", G.font_mono)
	schema_tree.add_theme_font_size_override("font_size", 15)
	_fill_schema()
	schema_tree.item_selected.connect(func() -> void:
		var it2: TreeItem = schema_tree.get_selected()
		var md: Dictionary = it2.get_metadata(0)
		if md.has("table"):
			it2.collapsed = false
			preview_table(str(md["table"])))
	schema_tree.item_activated.connect(func() -> void:
		var md: Dictionary = schema_tree.get_selected().get_metadata(0)
		var word: String = str(md.get("col", md.get("table", "")))
		if editor.editable:
			editor.insert_text_at_caret(word)
			editor.grab_focus())
	bv.add_child(schema_tree)
	bank_tabs.add_child(bv)
	var mv: VBoxContainer = UI.vbox(6)
	mv.name = "Mapa"
	var mh: HBoxContainer = UI.hbox(6)
	var ml: Label = UI.px_wrap("Arraste uma coluna até outra: o JOIN aparece no editor.", 15, UI.OS_MUTED)
	ml.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	mh.add_child(ml)
	mh.add_child(UI.os_button("Ampliar", Color("2a3350"), func() -> void: (windows["banco"] as OSWindow).toggle_max(), 14))
	mv.add_child(mh)
	var sc: ScrollContainer = ScrollContainer.new()
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	db_map = PcDbMap.new()
	db_map.setup(day.sql.tables, G.comp()["color"])
	db_map.preview.connect(preview_table)
	db_map.join_made.connect(_on_join)
	sc.add_child(db_map)
	mv.add_child(sc)
	bank_tabs.add_child(mv)
	return bank_tabs


## [leva G] Remonta a lista de tabelas e o mapa (o banco do dia mudou: patch de história/evento).
func refresh_schema() -> void:
	if schema_tree == null:
		return
	_fill_schema()
	if db_map != null:
		db_map.setup(day.sql.tables, G.comp()["color"])


func _fill_schema() -> void:
	schema_tree.clear()
	var root: TreeItem = schema_tree.create_item()
	for t in day.sql.tables:
		var it: TreeItem = schema_tree.create_item(root)
		it.set_text(0, "%s  (%d)" % [t["name"], t["rows"]])
		it.set_custom_color(0, Color("34d399"))
		it.set_metadata(0, {"table": t["name"]})
		it.collapsed = true
		for c in t["cols"]:
			var ci: TreeItem = schema_tree.create_item(it)
			ci.set_text(0, "%s  %s" % [c["name"], str(c["type"]).to_lower()])
			ci.set_custom_color(0, Color("fcd34d") if str(c["name"]).ends_with("_id") or str(c["name"]) == "id" else Color("cbd5e1"))
			ci.set_metadata(0, {"col": c["name"]})


func preview_table(tname: String) -> void:
	_show_result(day.sql.run("SELECT * FROM %s LIMIT 200" % tname), "Prévia de " + tname)


func _on_join(a: String, ac: String, b: String, bc: String) -> void:
	var sql: String = PcDbMap.join_sql(editor.text if editor.editable else "", a, ac, b, bc)
	set_editor_text(sql)
	Sfx.play("paper")
	notify("JOIN de %s com %s escrito no editor." % [a, b], G.comp()["color"], "editor")


# ---------------------------------------------------------------- editor

func _make_editor_win() -> Control:
	ed_root = UI.vbox(8)
	var bar: HBoxContainer = UI.hbox(6)
	run_b = UI.os_button("Rodar", Color("334155"), func() -> void: run_query(), 16)
	run_b.tooltip_text = "Ctrl+Enter. Com texto selecionado, roda só a seleção."
	bar.add_child(run_b)
	fmt_b = UI.os_button("Arrumar", Color("2a3350"), func() -> void: format_sql(), 15)
	fmt_b.tooltip_text = "Ctrl+Shift+F: maiúsculas e uma cláusula por linha."
	bar.add_child(fmt_b)
	hist_b = MenuButton.new()
	hist_b.text = "Histórico"
	hist_b.flat = false
	hist_b.focus_mode = Control.FOCUS_NONE
	hist_b.tooltip_text = "Consultas que você rodou (Ctrl+Seta pra cima/baixo)."
	UI.px_style_button(hist_b, Color("2a3350"), 15)
	hist_b.about_to_popup.connect(_fill_hist)
	hist_b.get_popup().id_pressed.connect(func(i: int) -> void:
		var hs: Array = _hist()
		if i >= 0 and i < hs.size():
			_load_hist(i))
	bar.add_child(hist_b)
	tool_note = UI.os_label("", 15, UI.OS_MUTED)
	tool_note.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	tool_note.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	tool_note.custom_minimum_size.x = 40
	bar.add_child(tool_note)
	for bt in SqlTools.bar_tools():
		var b2: Button = UI.os_button(str(bt["text"]), bt["color"], func() -> void: (bt["cb"] as Callable).call(self), 15)
		b2.tooltip_text = str(bt.get("tip", ""))
		b2.set_meta("show", bt["show"])
		_tool_btns.append(b2)
		bar.add_child(b2)
	next_b = UI.os_button("Próximo pedido", UI.BLUE, func() -> void: _goto_next(), 16)
	next_b.visible = false
	bar.add_child(next_b)
	deliver_b = UI.os_button("Entregar", Color("16a34a"), func() -> void: deliver(), 17)
	deliver_b.tooltip_text = "Ctrl+Shift+Enter"
	bar.add_child(deliver_b)
	ed_root.add_child(bar)
	ed_stack = Control.new()
	ed_stack.size_flags_vertical = Control.SIZE_EXPAND_FILL
	ed_root.add_child(ed_stack)
	ed_split = VSplitContainer.new()
	ed_split.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	ed_split.split_offset = 0
	ed_stack.add_child(ed_split)
	var eb: VBoxContainer = UI.vbox(2)
	eb.custom_minimum_size.y = 150
	eb.size_flags_vertical = Control.SIZE_EXPAND_FILL
	eb.size_flags_stretch_ratio = 1.0
	editor = _make_editor()
	eb.add_child(editor)
	status_l = UI.label("Ln 1, Col 1 · SQLite", 14, UI.OS_MUTED, G.font_mono)
	eb.add_child(status_l)
	ed_split.add_child(eb)
	result = PcResult.new()
	result.custom_minimum_size.y = 200
	result.size_flags_vertical = Control.SIZE_EXPAND_FILL
	result.size_flags_stretch_ratio = 1.15
	ed_split.add_child(result)
	return ed_root


func _make_editor() -> CodeEdit:
	var e: CodeEdit = CodeEdit.new()
	e.size_flags_vertical = Control.SIZE_EXPAND_FILL
	e.custom_minimum_size.y = 120
	e.add_theme_font_override("font", G.font_mono)
	e.add_theme_font_size_override("font_size", 18)
	e.gutters_draw_line_numbers = true
	e.highlight_current_line = true
	e.auto_brace_completion_enabled = true
	e.code_completion_enabled = true
	e.indent_automatic = true
	e.indent_size = 2
	e.scroll_smooth = true
	e.caret_blink = true
	e.wrap_mode = TextEdit.LINE_WRAPPING_BOUNDARY
	e.placeholder_text = "Escreva seu SQL aqui..."
	var bg: StyleBoxTexture = UI.px_box(Color("0a0d14"), UI.OS_DARK, UI.OS_LIGHT, UI.OS_LINE, 2, 10, true)
	e.add_theme_stylebox_override("normal", bg)
	e.add_theme_stylebox_override("focus", bg)
	e.add_theme_stylebox_override("read_only", bg)
	e.add_theme_color_override("background_color", Color("0a0d14"))
	e.add_theme_color_override("current_line_color", Color(1, 1, 1, 0.04))
	e.add_theme_color_override("font_color", Color("e2e8f0"))
	e.add_theme_color_override("font_readonly_color", Color("94a3b8"))
	e.add_theme_color_override("line_number_color", Color(1, 1, 1, 0.25))
	e.add_theme_color_override("caret_color", Color("60a5fa"))
	e.add_theme_color_override("selection_color", Color(0.23, 0.51, 0.96, 0.35))
	var hl: CodeHighlighter = CodeHighlighter.new()
	hl.number_color = Color("fbbf24")
	hl.symbol_color = Color("94a3b8")
	hl.function_color = Color("f0abfc")
	hl.member_variable_color = Color("e2e8f0")
	for k in _keywords:
		hl.add_keyword_color(k, Color("60a5fa"))
		hl.add_keyword_color(k.to_lower(), Color("60a5fa"))
	for t in day.sql.tables:
		hl.add_keyword_color(t["name"], Color("34d399"))
	hl.add_color_region("'", "'", Color("fca5a5"), false)
	hl.add_color_region("--", "", Color("64748b"), true)
	e.syntax_highlighter = hl
	e.code_completion_requested.connect(_on_completion)
	# Enter sempre desce a linha (a sugestão fecha); quem completa a palavra é o Tab [v197]
	e.gui_input.connect(func(ev: InputEvent) -> void:
		var k: InputEventKey = ev as InputEventKey
		if k and k.pressed and (k.keycode == KEY_ENTER or k.keycode == KEY_KP_ENTER) \
				and not (k.ctrl_pressed or k.shift_pressed or k.alt_pressed or k.meta_pressed):
			e.cancel_code_completion())
	e.text_changed.connect(func() -> void:
		if not cur.is_empty() and cur.get("status", "") == "aberto":
			cur["sql"] = editor.text
		_clear_error()
		_hist_i = -1
		var line: String = e.get_line(e.get_caret_line()).substr(0, e.get_caret_column())
		var w: RegExMatch = _word_re().search(line)
		if w and w.get_string().length() >= 2:
			e.request_code_completion())
	e.caret_changed.connect(_update_status)
	e.draw.connect(_draw_error)
	return e


static var _wre: RegEx
func _word_re() -> RegEx:
	if _wre == null:
		_wre = RegEx.new()
		_wre.compile("([A-Za-z_][A-Za-z_0-9]*\\.)?[A-Za-z_]*$")
	return _wre


## Autocompletar: depois de "apelido." só as colunas daquela tabela; senão tabelas, colunas e comandos.
func _on_completion() -> void:
	var line: String = editor.get_line(editor.get_caret_line()).substr(0, editor.get_caret_column())
	var m: RegExMatch = RegEx.create_from_string("([A-Za-z_][A-Za-z_0-9]*)\\.[A-Za-z_]*$").search(line)
	if m:
		var al: String = m.get_string(1).to_lower()
		var tn: String = _alias_table(al)
		for t in day.sql.tables:
			if str(t["name"]).to_lower() == tn:
				for c in t["cols"]:
					editor.add_code_completion_option(CodeEdit.KIND_MEMBER, c["name"], c["name"], Color("e2e8f0"))
		editor.update_code_completion_options(false)
		return
	for t in day.sql.tables:
		editor.add_code_completion_option(CodeEdit.KIND_CLASS, t["name"], t["name"], Color("34d399"))
	# depois de FROM/JOIN/INTO/UPDATE só cabe tabela [v197]
	if RegEx.create_from_string("(?i)\\b(FROM|JOIN|INTO|UPDATE|TABLE)\\s+[A-Za-z_]*$").search(line):
		editor.update_code_completion_options(false)
		return
	var seen: Dictionary = {}
	for t in day.sql.tables:
		for c in t["cols"]:
			if not seen.has(c["name"]):
				seen[c["name"]] = true
				editor.add_code_completion_option(CodeEdit.KIND_MEMBER, c["name"], c["name"], Color("e2e8f0"))
	for k in _keywords:
		editor.add_code_completion_option(CodeEdit.KIND_PLAIN_TEXT, k, k + " ", Color("60a5fa"))
	editor.update_code_completion_options(false)


## Que tabela um apelido representa no texto do editor ("FROM vendas v" -> v = vendas).
func _alias_table(al: String) -> String:
	for t in day.sql.tables:
		if str(t["name"]).to_lower() == al:
			return al
	var re: RegEx = RegEx.create_from_string("(?i)\\b(?:from|join)\\s+([a-z_][a-z0-9_]*)\\s+(?:as\\s+)?([a-z_][a-z0-9_]*)")
	for mm in re.search_all(editor.text):
		if mm.get_string(2).to_lower() == al:
			return mm.get_string(1).to_lower()
	return ""


func _update_status() -> void:
	if status_l == null:
		return
	var s: String = "Ln %d, Col %d · SQLite · Tab completa a palavra" % [editor.get_caret_line() + 1, editor.get_caret_column() + 1]
	var r: Dictionary = result.last if result else {}
	if r.get("ok", false):
		s += " · %d linha%s" % [(r["rows"] as Array).size(), "" if (r["rows"] as Array).size() == 1 else "s"]
		if r.has("ms"):
			s += " · %.1f ms" % float(r["ms"])
	elif not r.is_empty() and _err.is_empty():
		s += " · erro"
	if not _err.is_empty():
		s += " · erro na linha %d" % (int(_err["line"]) + 1)
	status_l.text = s
	if run_b:
		run_b.text = "Rodar seleção" if editor.has_selection() else "Rodar"


func format_sql() -> void:
	if not editor.editable or editor.text.strip_edges() == "":
		return
	var f: String = SqlFormat.format(editor.text)
	if f != editor.text:
		editor.text = f
		editor.set_caret_line(editor.get_line_count() - 1)
		editor.set_caret_column(editor.get_line(editor.get_line_count() - 1).length())
		Sfx.play("paper", 1.2)


# ---------------------------------------------------------------- erro na linha

func _clear_error() -> void:
	if _err.is_empty():
		return
	var ln: int = int(_err["line"])
	if ln < editor.get_line_count():
		editor.set_line_background_color(ln, Color(0, 0, 0, 0))
	_err = {}
	editor.queue_redraw()
	_update_status()


## Acha o pedaço que o erro cita e pinta a linha (com sublinhado ondulado).
func _mark_error(err: String, ran: String, offset: int) -> void:
	_clear_error()
	var tok: String = ""
	var pats: Array = ["perto de \"([^\"]+)\"", "coluna ([A-Za-z_0-9\\.]+) não existe", "tabela ([A-Za-z_0-9]+) não existe", "coluna ([A-Za-z_0-9]+) existe em mais", "\"([^\"]+)\""]
	for p in pats:
		var m: RegExMatch = RegEx.create_from_string(p).search(err)
		if m:
			tok = m.get_string(1)
			break
	var pos: int = -1
	if tok != "":
		var tl: String = tok.to_lower()
		var low: String = ran.to_lower()
		var re: RegEx = RegEx.create_from_string("(?<![A-Za-z0-9_])" + _re_escape(tl) + "(?![A-Za-z0-9_])")
		var mm: RegExMatch = re.search(low)
		pos = mm.get_start() if mm else low.find(tl)
		if pos < 0 and tl.find(".") >= 0:
			tl = tl.get_slice(".", 1)
			pos = low.find(tl)
			tok = tl
	if pos < 0:
		if err.find("parêntese") >= 0 or err.find("terminou no meio") >= 0:
			var ln2: int = max(0, editor.get_line_count() - 1)
			_err = {"line": ln2, "col": 0, "len": editor.get_line(ln2).length()}
			editor.set_line_background_color(ln2, Color(0.94, 0.27, 0.27, 0.18))
			editor.queue_redraw()
		return
	pos += offset
	var before: String = editor.text.substr(0, pos)
	var line: int = before.count("\n")
	var col: int = pos - (before.rfind("\n") + 1)
	_err = {"line": line, "col": col, "len": max(1, tok.length())}
	editor.set_line_background_color(line, Color(0.94, 0.27, 0.27, 0.18))
	editor.queue_redraw()
	_update_status()


static func _re_escape(s: String) -> String:
	var out: String = ""
	for ch in s:
		if ch in [".", "*", "+", "?", "(", ")", "[", "]", "{", "}", "|", "^", "$", "\\"]:
			out += "\\" + ch
		else:
			out += ch
	return out


func _draw_error() -> void:
	if _err.is_empty():
		return
	var ln: int = int(_err["line"])
	if ln >= editor.get_line_count():
		return
	var c0: int = int(_err["col"])
	var c1: int = min(c0 + int(_err["len"]), editor.get_line(ln).length())
	var r0: Rect2i = editor.get_rect_at_line_column(ln, c0)
	var r1: Rect2i = editor.get_rect_at_line_column(ln, max(c0, c1))
	if r0.position.x < 0 or r0.size.y <= 0:
		return
	var y: float = float(r0.position.y + r0.size.y - 2)
	var x0: float = float(r0.position.x)
	var x1: float = max(x0 + 8.0, float(r1.position.x))
	var x: float = x0
	var up: bool = true
	while x < x1:
		editor.draw_rect(Rect2(x, y - (2.0 if up else 0.0), 2, 2), Color("ef4444"))
		x += 2.0
		up = not up


# ---------------------------------------------------------------- histórico

func _hist() -> Array:
	if cur.is_empty():
		return draft_hist
	if not cur.has("hist"):
		cur["hist"] = []
	return cur["hist"]


func _push_hist(sql: String) -> void:
	var s: String = sql.strip_edges()
	if s == "":
		return
	var hs: Array = _hist()
	if not hs.is_empty() and str(hs[0]) == s:
		return
	hs.push_front(s)
	if hs.size() > 30:
		hs.resize(30)


func _fill_hist() -> void:
	var pm: PopupMenu = hist_b.get_popup()
	pm.clear()
	var hs: Array = _hist()
	if hs.is_empty():
		pm.add_item("Nada rodado ainda", -1)
		pm.set_item_disabled(0, true)
		return
	for i in min(hs.size(), 12):
		var one: String = str(hs[i]).replace("\n", " ")
		if one.length() > 60:
			one = one.substr(0, 57) + "..."
		pm.add_item(one, i)


func _load_hist(i: int) -> void:
	var hs: Array = _hist()
	if hs.is_empty() or not editor.editable:
		return
	i = clampi(i, 0, hs.size() - 1)
	editor.text = str(hs[i])
	_hist_i = i
	editor.set_caret_line(editor.get_line_count() - 1)
	tool_note.text = "Histórico %d/%d" % [i + 1, hs.size()]


# ---------------------------------------------------------------- dados na tela

func refresh() -> void:
	if pedidos == null:
		return
	pedidos.refresh_list()
	if cur.is_empty() or cur.get("status", "") == "futuro":
		for t in day.tasks:
			if t["status"] == "aberto":
				select(t)
				return
	_update_view()


func refresh_cards_only() -> void:
	if pedidos:
		pedidos.refresh_list()


func select(t: Dictionary) -> void:
	if cur.is_empty() and editor:
		draft_sql = editor.text
	var changed: bool = cur.is_empty() or t.is_empty() or cur.get("uid", -1) != t.get("uid", -2)
	cur = t
	if editor:
		var txt: String = str(t.get("sql", "")) if not t.is_empty() else draft_sql
		if editor.text != txt:
			editor.text = txt
			editor.clear_undo_history()
	_clear_error()
	next_b.visible = false
	if changed:
		result.clear()
		if t.has("last_result"):
			_show_result(t["last_result"], "")
	_mount_format(t)
	pedidos.refresh_list()
	pedidos.show_task(t)
	_update_view()
	if not t.is_empty() and t.get("status", "") == "aberto" and format_view == null:
		editor.grab_focus()


func _update_view() -> void:
	var has: bool = not cur.is_empty() and cur.get("status", "") != "futuro"
	for b in _tool_btns:
		if is_instance_valid(b):
			(b as Button).visible = bool(((b as Button).get_meta("show") as Callable).call(self, cur if has else {}))
	var w: OSWindow = windows.get("editor")
	if not has:
		editor.editable = true
		if editor.text == "" and draft_sql != "":
			editor.text = draft_sql
		deliver_b.visible = false
		if w:
			w.title = "Editor SQL · rascunho.sql"
			w.queue_redraw()
		tool_note.text = "Rascunho livre"
		if pedidos:
			pedidos.show_task({})
		FormatView.sync(self)  # [leva A]
		return
	var open: bool = cur["status"] == "aberto"
	editor.editable = open
	deliver_b.visible = open
	deliver_b.disabled = not open
	if w:
		w.title = "Editor SQL · %s.sql" % _slug(str(cur["title"]))
		w.queue_redraw()
	if tool_note.text == "Rascunho livre" or tool_note.text.begins_with("Histórico"):
		tool_note.text = ""
	if cur["status"] == "entregue":
		tool_note.text = "Entregue."
		next_b.visible = day.has_open()
	if pedidos:
		pedidos.show_task(cur, true)
	FormatView.sync(self)  # [leva A] tela dos formatos, cena do JOIN e faixa do pedido


static func _slug(s: String) -> String:
	var t: String = s.to_lower()
	var from: String = "áàâãéêíóôõúüç"
	var to: String = "aaaaeeiooouuc"
	for i in from.length():
		t = t.replace(from[i], to[i])
	var out: String = ""
	for ch in t:
		out += ch if (ch >= "a" and ch <= "z") or (ch >= "0" and ch <= "9") else "_"
	while out.find("__") >= 0:
		out = out.replace("__", "_")
	return out.strip_edges().trim_prefix("_").trim_suffix("_").substr(0, 28)


func set_editor_text(sql: String) -> void:
	if not cur.is_empty() and cur.get("status", "") != "aberto":
		select({})
	editor.text = sql
	if not cur.is_empty():
		cur["sql"] = sql
	open_app("editor")
	editor.grab_focus()


## Abre um SQL (anexo de e-mail etc.) no rascunho livre.
func open_in_draft(sql: String) -> void:
	select({})
	editor.text = sql
	open_app("editor")
	editor.grab_focus()


func update_hud() -> void:
	if clock_l == null or day == null:
		return
	clock_l.text = UI.hhmm(day.minute) + (" II" if day.paused else "")
	money_l.text = G.money_str(day.earned)
	var m: float = day.mood
	face_tr.texture = UI.mood_face(m, 2)
	if _last_mood >= 0.0 and m < _last_mood - 1.5:
		_blink(face_tr)
	_last_mood = m
	var car: Dictionary = G.career(G.company)
	rep_l.text = "%d rep" % (int(car["rep"]) + int(day.rep_gain))
	_rep_frac = G.rep_progress(G.company)
	rep_bar.queue_redraw()
	_update_badges()


func _blink(c: Control) -> void:
	var tw: Tween = c.create_tween()
	for i in 3:
		tw.tween_property(c, "modulate", Color(1, 0.4, 0.4), 0.12)
		tw.tween_property(c, "modulate", Color.WHITE, 0.12)


func add_chat(from_key: String, text: String, is_me: bool = false) -> void:
	if chat == null:
		return
	var task: Dictionary = {}
	if not is_me:
		for t in day.tasks:
			if str(t.get("from", "")) == from_key and str(t.get("msg", "")) == text and t.get("status", "") == "aberto":
				task = t
				break
	var id: String = chat.add(from_key, text, is_me, day.minute, task)
	if not is_me:
		chat.switch_to(id)
		var w: OSWindow = windows.get("chat")
		if w:
			w.flash()
		if active_win == null or active_win.app_id != "chat":
			badges["chat"] = int(badges.get("chat", 0)) + 1
		_update_badges()


# ---------------------------------------------------------------- formatos (engate da leva A)

func _format_builder(kind: String) -> Callable:
	if kind == "" or kind == "write" or kind == "fix" or kind == "finish":
		return Callable()
	if format_views.has(kind):
		return format_views[kind]
	for c in ProjectSettings.get_global_class_list():
		if str(c["class"]) == "FormatView":
			var s: Script = load(str(c["path"]))
			if s == null:
				break
			var names: Array = []
			for mt in s.get_script_method_list():
				names.append(str(mt["name"]))
			if names.has("build") and (not names.has("has_view") or bool(s.call("has_view", kind))):
				return func(t: Dictionary, p: PCScreen) -> Control: return s.call("build", t, p)
			break
	return Callable()


func _mount_format(t: Dictionary) -> void:
	if format_view and is_instance_valid(format_view):
		format_view.queue_free()
	format_view = null
	ed_split.visible = true
	run_b.visible = true
	fmt_b.visible = true
	hist_b.visible = true
	if t.is_empty():
		return
	var fb: Callable = _format_builder(str(t.get("kind", "write")))
	if not fb.is_valid():
		return
	var v: Variant = fb.call(t, self)
	if not v is Control:
		return
	format_view = v
	format_view.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	ed_stack.add_child(format_view)
	ed_split.visible = false
	run_b.visible = false
	fmt_b.visible = false
	hist_b.visible = false


func _answer_text() -> String:
	if format_view and is_instance_valid(format_view) and format_view.has_method("answer"):
		return str(format_view.call("answer"))
	return editor.text


# ---------------------------------------------------------------- rodar e entregar

func run_query() -> void:
	if format_view != null:
		return
	Sfx.play("key", 0.8)
	var sel: bool = editor.has_selection()
	var text: String = editor.get_selected_text() if sel else editor.text
	var offset: int = 0
	if sel:
		var fl: int = editor.get_selection_from_line()
		var fc: int = editor.get_selection_from_column()
		for i in fl:
			offset += editor.get_line(i).length() + 1
		offset += fc
	_clear_error()
	var hk: String = str(cur.get("kind", "")) if not cur.is_empty() else ""
	var r: Dictionary = (run_hooks[hk] as Callable).call(cur, text) if run_hooks.has(hk) else day.sql.run(text)
	if not cur.is_empty():
		cur["last_result"] = r
		cur["runs"] = int(cur.get("runs", 0)) + 1
		if cur.get("status", "") == "aberto":
			cur["sql"] = editor.text
	_push_hist(text)
	_show_result(r, "Seleção" if sel else "")
	if r.has("note"):
		tool_note.text = str(r["note"])
	if not r.get("ok", false):
		_mark_error(str(r.get("err", "")), text, offset)
	FormatView.after_run(self, r)  # [leva A] avisos do lint


func _show_result(r: Dictionary, title: String) -> void:
	result.show_result(r, title)
	_update_status()


func deliver() -> void:
	if cur.is_empty() or cur.get("status", "") != "aberto":
		return
	var text: String = _answer_text()
	var t: Dictionary = cur
	var res: Dictionary = day.deliver(t, text)
	if format_view and is_instance_valid(format_view) and format_view.has_method("on_result"):
		format_view.call("on_result", res)
	if res.has("result") and format_view == null and not (res["result"] as Dictionary).is_empty():
		_show_result(res["result"], "")
	var counted: bool = res.get("ok", false) or res.has("cmp")
	if not counted:
		# nem rodou: não é tentativa, só mostra o erro
		if res.has("result") and not (res["result"] as Dictionary).get("ok", true):
			_mark_error(str((res["result"] as Dictionary).get("err", "")), text, 0)
		tool_note.text = str(res.get("say", ""))
		return
	if not t.has("thread"):
		t["thread"] = []
	var entry: Dictionary = {"ok": res["ok"], "say": str(res.get("say", "")), "sql": text, "m": day.minute, "shape": ""}
	if res["ok"]:
		result.show_shape("")
		_stamp(true)
		tool_note.text = "Aprovado!"
		next_b.visible = day.has_open()
		if float(res.get("paid", 0)) > 0:
			_fly_money(float(res["paid"]))
		flash_rep(float(res.get("rep", 0)), "")
	else:
		_stamp(false)
		var shp: String = _shape_text(t, res)
		entry["shape"] = shp
		result.show_shape(shp)
		tool_note.text = "Devolvido: a resposta está em Pedidos."
		var pw: OSWindow = windows.get("pedidos")
		if pw:
			pw.flash()
	(t["thread"] as Array).append(entry)
	pedidos.refresh_list()
	pedidos.show_task(t, true)
	_scroll_pedidos_end()
	_update_view()
	FormatView.after_deliver(self, res)  # [leva A] linhas a mais pintadas, coluna por coluna


## Só a forma: colunas e linhas dele contra as do pedido. Nunca os valores da resposta.
func _shape_text(t: Dictionary, res: Dictionary) -> String:
	var want: Dictionary = pedidos.want_shape(t)
	var got: Dictionary = res.get("result", {})
	if want.is_empty() or not got.get("ok", false):
		return ""
	var gc: int = (got["cols"] as Array).size()
	var gr: int = (got["rows"] as Array).size()
	var wc: int = (want["cols"] as Array).size()
	var wr: int = int(want["rows"])
	var s: String = "Você: %d coluna%s, %d linha%s.  Pedido: %d coluna%s, %d linha%s." % [gc, "" if gc == 1 else "s", gr, "" if gr == 1 else "s", wc, "" if wc == 1 else "s", wr, "" if wr == 1 else "s"]
	if gc == wc and gr == wr:
		s += "  A forma bate: confira os valores (filtro, conta, arredondamento)."
	return s


func _scroll_pedidos_end() -> void:
	await get_tree().process_frame
	await get_tree().process_frame
	if pedidos and is_instance_valid(pedidos.read_scroll):
		pedidos.read_scroll.scroll_vertical = int(pedidos.read_scroll.get_v_scroll_bar().max_value)


## Carimbo APROVADO / DEVOLVIDO que cai torto sobre o editor (estilo Papers, Please).
func _stamp(ok: bool) -> void:
	var col: Color = Color("22c55e") if ok else Color("ef4444")
	var p: PanelContainer = PanelContainer.new()
	p.add_theme_stylebox_override("panel", UI.px_box(Color(col.darkened(0.75), 0.82), col, col.darkened(0.3), col.darkened(0.6), 4, 14))
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var l: Label = UI.label("APROVADO" if ok else "DEVOLVIDO", 56, col.lightened(0.25), Px.bold())
	l.add_theme_color_override("font_outline_color", col.darkened(0.7))
	l.add_theme_constant_override("outline_size", 6)
	p.add_child(l)
	stamp_layer.add_child(p)
	var ew: OSWindow = windows.get("editor")
	var center: Vector2 = (ew.global_position + ew.size * Vector2(0.5, 0.32)) if ew else size / 2.0
	p.reset_size()
	var ps: Vector2 = p.get_combined_minimum_size()
	p.size = ps
	p.pivot_offset = ps / 2.0
	p.global_position = center - ps / 2.0
	p.rotation = -0.12 if ok else 0.1
	p.scale = Vector2(2.2, 2.2)
	p.modulate.a = 0.0
	var tw: Tween = p.create_tween()
	tw.tween_property(p, "modulate:a", 1.0, 0.06)
	tw.parallel().tween_property(p, "scale", Vector2.ONE, 0.18).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.tween_callback(func() -> void:
		Sfx.play("stamp")
		if ew:
			UI.shake(ew))
	tw.tween_interval(1.1)
	tw.tween_property(p, "modulate:a", 0.0, 0.4)
	tw.tween_callback(p.queue_free)


func _goto_next() -> void:
	for t in day.tasks:
		if t["status"] == "aberto":
			select(t)
			return


func _fly_money(v: float) -> void:
	var l: Label = UI.label("+" + G.money_str(v), 32, Color("86efac"), G.font_mono_bold)
	l.add_theme_color_override("font_outline_color", Color("052e16"))
	l.add_theme_constant_override("outline_size", 8)
	add_child(l)
	l.global_position = deliver_b.global_position + Vector2(-20, -10)
	var tw: Tween = l.create_tween().set_parallel()
	tw.tween_property(l, "global_position", money_l.global_position + Vector2(-10, -10), 0.9).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN)
	tw.tween_property(l, "scale", Vector2(0.6, 0.6), 0.9)
	tw.chain().tween_callback(func() -> void:
		l.queue_free()
		Sfx.play("cash")
		UI.pop(money_l))


## "+N rep" sobe da reputação na barra de tarefas (não mais do meio do editor).
func flash_rep(v: float, why: String) -> void:
	if rep_l == null:
		return
	var l: Label = UI.label("%+d rep%s" % [int(v), ("  " + why) if why != "" else ""], 20, Color("c4b5fd"), G.font_mono_bold)
	l.add_theme_color_override("font_outline_color", Color("1e1038"))
	l.add_theme_constant_override("outline_size", 6)
	add_child(l)
	l.global_position = rep_l.global_position + Vector2(-10, -30)
	var tw: Tween = l.create_tween().set_parallel()
	tw.tween_property(l, "global_position:y", l.global_position.y - 60, 1.3).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	tw.tween_property(l, "modulate:a", 0.0, 0.5).set_delay(0.9)
	tw.chain().tween_callback(l.queue_free)
	UI.pop(rep_l)


# ---------------------------------------------------------------- teclas e abertura

func handle_key(ev: InputEventKey) -> bool:
	if not visible or not ev.pressed:
		return false
	if boot and is_instance_valid(boot) and not boot.finished:
		boot.skip()
		return true
	if FormatView.key(self, ev):  # [leva A] prever: teclas 1 a 4
		return true
	var ctrl: bool = ev.ctrl_pressed or ev.meta_pressed
	if ev.keycode == KEY_ENTER or ev.keycode == KEY_KP_ENTER:
		if ctrl and ev.shift_pressed:
			deliver()
			return true
		if ctrl or ev.shift_pressed:
			run_query()
			return true
	if ev.keycode == KEY_F5:
		run_query()
		return true
	if ctrl and ev.shift_pressed and ev.keycode == KEY_F:
		format_sql()
		return true
	if ctrl and (ev.keycode == KEY_UP or ev.keycode == KEY_DOWN) and editor.has_focus():
		var hs: Array = _hist()
		if hs.is_empty():
			return true
		_hist_i = clampi(_hist_i + (1 if ev.keycode == KEY_UP else -1), 0, hs.size() - 1)
		_load_hist(_hist_i)
		return true
	if ctrl and ev.keycode >= KEY_1 and ev.keycode <= KEY_9:
		var i: int = int(ev.keycode - KEY_1)
		if i < app_order.size():
			open_app(str(app_order[i]))
			return true
	if ev.keycode == KEY_ESCAPE and bell_panel and is_instance_valid(bell_panel):
		_toggle_bell()
		return true
	return false


func _on_visible() -> void:
	if not visible:
		if bell_panel and is_instance_valid(bell_panel):
			bell_panel.queue_free()
			bell_panel = null
		return
	Sfx.play("click", 0.6)
	if not booted and _boot_enabled():
		booted = true
		boot = PcBoot.new()
		boot.setup(_first_name(), G.comp()["color"])
		add_child(boot)
		Sfx.play("notify", 0.7)
	booted = true


func _boot_enabled() -> bool:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--test=") and not a.begins_with("--test=pc"):
			return false
	return true


func _first_name() -> String:
	var n: String = str(G.save.get("player_name", ""))
	return n.get_slice(" ", 0)
