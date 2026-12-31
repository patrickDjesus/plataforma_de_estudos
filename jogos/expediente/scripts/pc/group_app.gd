class_name PcGroup
extends VBoxContainer
## Grupo da firma: mensagens do dia (Inbox.group_msgs()) com figurinhas desenhadas em pixel.
## Figurinha = texto "fig:<id>" (ex.: Inbox.group("jorge", "fig:cafe")). [leva B]

signal unread_changed(n: int)

const P: Dictionary = {
	"k": Color("1a1206"), "w": Color("fffaf0"), "b": Color("8b5a2b"), "B": Color("5c3a1a"), "y": Color("facc15"),
	"o": Color("f59e0b"), "r": Color("ef4444"), "R": Color("991b1b"), "p": Color("f9a8d4"), "s": Color("fcd5b5"),
	"g": Color("94a3b8"), "l": Color("4ade80"), "c": Color("fb923c"), "t": Color("7dd3fc"),
}
const STICKERS: Dictionary = {
	"cafe": [
		"...g..g.......",
		"....g..g......",
		"...g..g.......",
		"..............",
		".kkkkkkkkkk...",
		".kwwwwwwwwkkk.",
		".kwbbbbbbwk.k.",
		".kwwwwwwwwk.k.",
		".kwwwwwwwwkkk.",
		".kwwwwwwwwk...",
		"..kwwwwwwk....",
		"...kkkkkk.....",
		"kkkkkkkkkkkkk.",
		"..............",
	],
	"joinha": [
		".....kk.......",
		"....kssk......",
		"....kssk......",
		"...kssk.......",
		"..ksssk.......",
		"kkksssskkkk...",
		"kyykssssssk...",
		"kyyksssskkk...",
		"kyykssssssk...",
		"kyyksssskk....",
		"kyykssssssk...",
		"kyykkkkkkk....",
		"kkkk..........",
		"..............",
	],
	"coracao": [
		"..............",
		"..kkk...kkk...",
		".krrrk.krrrk..",
		"krwrrrkrrrrrk.",
		"krwrrrrrrrrrk.",
		"krrrrrrrrrrrk.",
		".krrrrrrrrrk..",
		"..krrrrrrrk...",
		"...krrrrrk....",
		"....krrrk.....",
		".....krk......",
		"......k.......",
		"..............",
		"..............",
	],
	"kkk": [
		"..kkkkkkkkk...",
		".kyyyyyyyyyk..",
		"kyykkyyykkyyk.",
		"kyyyyyyyyyyyk.",
		"kytyyyyyyytyk.",
		"kytkkkkkkktyk.",
		"kyykwwwwwkyyk.",
		"kyyykrrrkyyyk.",
		".kyyykkkyyyk..",
		"..kkkkkkkkk...",
		"..............",
		"..............",
		"..............",
		"..............",
	],
	"bolo": [
		"......y.......",
		"......o.......",
		"......w.......",
		"...kkkkkkk....",
		"..kpppppppk...",
		"..kpwpwpwpk...",
		".kkkkkkkkkkk..",
		".kbbbbbbbbbk..",
		".kwwwwwwwwwk..",
		".kbbbbbbbbbk..",
		".kBBBBBBBBBk..",
		"kkkkkkkkkkkkk.",
		"..............",
		"..............",
	],
	"fogo": [
		"......k.......",
		".....kok......",
		"....koook.....",
		"...koryrok....",
		"..kooryyrok...",
		"..korryyyrk.k.",
		".kkoryyyyrkkok",
		".korryywyyrook",
		".korryywwyrrok",
		".koryyywwyyrok",
		"..koryyyyyrok.",
		"...kooooooook.",
		"....kkkkkkkk..",
		"..............",
	],
	"ok": [
		"..............",
		".kkkkkkkkkkk..",
		"klllllllllllk.",
		"klllllllllwlk.",
		"kllllllllwllk.",
		"klwllllllwllk.",
		"kllwllllwlllk.",
		"klllwllwllllk.",
		"kllllwwlllllk.",
		"klllllllllllk.",
		".kkkkkkkkkkk..",
		"..............",
		"..............",
		"..............",
	],
}
const MORNING: Array = ["Bom dia, pessoal!", "Bom dia! Café tá pronto.", "Alguém viu meu carregador?", "Bom dia! Hoje vai.",
	"Quem vai almoçar fora hoje?", "Bom diaaa", "Sexta chegando...", "Bom dia! Chuva lá fora, hein."]

var pc: PCScreen
var box: VBoxContainer
var scroll: ScrollContainer
var _count: int = -1


static func sticker(id: String, s: int = 5) -> Texture2D:
	return UI.px_image(STICKERS.get(id, STICKERS["joinha"]), P, s)


func setup(p: PCScreen) -> void:
	pc = p
	add_theme_constant_override("separation", 6)
	var head: HBoxContainer = UI.hbox(8)
	head.add_child(UI.os_label("GRUPO DA FIRMA", 16, Color("aab6d3"), true, true))
	head.add_child(UI.spacer())
	# o jogador também manda figurinha
	for id in ["joinha", "cafe", "kkk", "coracao"]:
		var sid: String = id
		var b: Button = UI.os_button("", Color("232a40"), func() -> void: _send(sid), 12, sticker(sid, 2))
		b.tooltip_text = "Mandar figurinha"
		head.add_child(b)
	add_child(head)
	scroll = ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	box = UI.vbox(8)
	box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.add_child(box)
	add_child(scroll)
	Bus.world_log.connect(_on_world)
	refresh()


## Bom dia no grupo (uma vez por dia de casa), para o app nunca nascer vazio.
static func seed_morning() -> void:
	var day_n: int = int(G.career(G.company).get("days", 0))
	for m in Inbox.group_msgs():
		if int(m.get("d", -1)) == day_n:
			return
	var team: Array = G.comp().get("team", []).duplicate()
	if team.is_empty():
		return
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash(G.company + str(day_n))
	var a: String = str(team[rng.randi() % team.size()])
	Inbox.group(a, MORNING[rng.randi() % MORNING.size()])
	var b2: String = str(team[rng.randi() % team.size()])
	Inbox.group(b2, "fig:" + ["cafe", "joinha", "coracao", "ok"][rng.randi() % 4])


func _on_world(kind: String, _d: Dictionary) -> void:
	if kind == "group":
		refresh()


func _send(id: String) -> void:
	Sfx.play("click")
	Inbox.group("me", "fig:" + id)


func refresh() -> void:
	var msgs: Array = Inbox.group_msgs()
	for c in box.get_children():
		c.queue_free()
	var last_d: int = -999
	for m in msgs.slice(max(0, msgs.size() - 40)):
		var d: int = int(m.get("d", 0))
		if d != last_d:
			var sep: Label = UI.os_label("DIA %d" % d, 16, UI.OS_MUTED, false, true)
			sep.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			box.add_child(sep)
			last_d = d
		box.add_child(_msg(m))
	var n: int = msgs.size()
	if _count >= 0 and n > _count:
		unread_changed.emit(n - _count)
	_count = n
	_scroll_end()


func _msg(m: Dictionary) -> Control:
	var pid: String = str(m.get("from", ""))
	var me: bool = pid == "me" or pid == "player"
	var row: HBoxContainer = UI.hbox(8)
	if me:
		row.add_child(UI.spacer())
	else:
		var ac: VBoxContainer = UI.vbox(0)
		ac.add_child(UI.avatar(pid, 30))
		row.add_child(ac)
	var text: String = str(m.get("text", ""))
	var v: VBoxContainer = UI.vbox(2)
	if not me:
		v.add_child(UI.os_label("%s  %s" % [G.person(pid).get("name", pid), UI.hhmm(float(m.get("m", 540)))], 14, UI.OS_MUTED, true))
	if text.begins_with("fig:"):
		var tr: TextureRect = TextureRect.new()
		tr.texture = sticker(text.substr(4).strip_edges(), 5)
		tr.stretch_mode = TextureRect.STRETCH_KEEP
		v.add_child(tr)
		_wiggle(tr)
	else:
		var bub: PanelContainer = PanelContainer.new()
		var bg: Color = Color("1e3a6b") if me else Color("262d45")
		bub.add_theme_stylebox_override("panel", UI.px_box(bg, bg.lightened(0.18), bg.darkened(0.4), UI.OS_LINE, 2, 8))
		bub.add_child(UI.px_wrap(text, 17))
		v.add_child(bub)
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL if not text.begins_with("fig:") else Control.SIZE_SHRINK_BEGIN
	row.add_child(v)
	return row


func _wiggle(c: Control) -> void:
	c.pivot_offset = Vector2(35, 35)
	var tw: Tween = c.create_tween().set_loops(2)
	tw.tween_property(c, "rotation", 0.12, 0.12)
	tw.tween_property(c, "rotation", -0.12, 0.12)
	tw.tween_property(c, "rotation", 0.0, 0.1)


func _scroll_end() -> void:
	if not is_inside_tree():
		return
	await get_tree().process_frame
	await get_tree().process_frame
	if is_instance_valid(scroll):
		scroll.scroll_vertical = int(scroll.get_v_scroll_bar().max_value)
