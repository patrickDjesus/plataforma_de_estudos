class_name Achievements
extends RefCounted
## Conquistas (leva J). Lista em res://data/conquistas.json; estado em G.save["ach"] = {id: {"d": data real, "gd": dia}}
## e contadores em G.save["ach_c"] = {chave: número}.
##
## Qualquer sistema pode avisar algo que aconteceu, sem conhecer as conquistas:
##     Achievements.event("misterio_resolvido")            -> soma 1 em "ev:misterio_resolvido"
##     Achievements.event("historia_capitulo", {"n": 1})
## Conquista = {id, nome, desc, raridade (bronze|prata|ouro|platina), secreta, icone, conta, meta}.
## `conta` é um contador ("entregas", "ev:misterio_resolvido") ou um valor calculado na hora ("$empresas", "$streak"...).

const RARITY: Array = ["bronze", "prata", "ouro", "platina"]
const RARITY_NAME: Dictionary = {"bronze": "Bronze", "prata": "Prata", "ouro": "Ouro", "platina": "Platina"}
const RAMP: Dictionary = {
	# luz, meio, sombra, contorno
	"bronze": [Color("f2c08a"), Color("c98545"), Color("8a5324"), Color("3d220c")],
	"prata": [Color("ffffff"), Color("c3ccd6"), Color("7c8794"), Color("2c333b")],
	"ouro": [Color("fff1a8"), Color("f5b50b"), Color("a8670a"), Color("4a2a04")],
	"platina": [Color("f0e9ff"), Color("a78bfa"), Color("5b3fc4"), Color("1e1147")],
}

static var _list: Array = []
static var _queue: Array = []
static var _busy: bool = false
static var session_new: Array = []  # ids ganhos desde que o jogo abriu (o relatório mostra os do dia)
static var quiet: bool = false  # testes: sem aviso na tela


static func list() -> Array:
	if _list.is_empty():
		var path: String = "res://data/conquistas.json"
		if FileAccess.file_exists(path):
			var arr: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
			if arr is Array:
				for a in arr:
					if a is Dictionary:
						_list.append(a)
	return _list


static func find(id: String) -> Dictionary:
	for a in list():
		if str(a.get("id", "")) == id:
			return a
	return {}


static func state() -> Dictionary:
	return G.ensure("ach", {})


static func counters() -> Dictionary:
	return G.ensure("ach_c", {})


static func has(id: String) -> bool:
	return state().has(id)


static func unlocked_count() -> int:
	return state().size()


# ---------------------------------------------------------------- entrada de eventos

## Algo aconteceu. Soma `data.n` (padrão 1) no contador "ev:<id>" e confere as conquistas.
static func event(id: String, data: Dictionary = {}) -> void:
	bump("ev:" + id, int(data.get("n", 1)))
	check()


## Soma num contador (não confere; chame check() depois de vários).
static func bump(key: String, n: int = 1) -> void:
	var c: Dictionary = counters()
	c[key] = int(c.get(key, 0)) + n


## Guarda o maior valor já visto.
static func set_max(key: String, v: int) -> void:
	var c: Dictionary = counters()
	if v > int(c.get(key, 0)):
		c[key] = v


static func count(key: String) -> int:
	return int(counters().get(key, 0))


## Valor atual de uma `conta` (contador guardado ou calculado).
static func value(key: String) -> int:
	if not key.begins_with("$"):
		return count(key)
	match key:
		"$empresas":
			var n: int = 0
			for c in G.COMPANIES:
				if int(G.career(c).get("days", 0)) > 0:
					n += 1
			return n
		"$portes":
			var sizes: Dictionary = {}
			for c in G.COMPANIES:
				if int(G.career(c).get("days", 0)) > 0:
					sizes[str(G.COMPANIES[c].get("size_id", ""))] = true
			return sizes.size()
		"$cargo_max":
			return G.best_cargo()
		"$amigos":
			return _aff_count(60.0)
		"$confianca":
			return _aff_count(80.0)
		"$dinheiro":
			return int(float(G.save.get("money", 0)))
		"$dias":
			return int(G.save.get("days", 0))
		"$horas":
			return int(G.save.get("minutes", 0)) / 60
		"$streak":
			return Daily.streak_now()
		"$streak_best":
			return int(Daily.streak().get("best", 0))
		"$streak_desafio":
			return int(Daily.challenge_state().get("streak", 0))
		"$album":
			return Album.count_tier(1)
		"$album_prata":
			return Album.count_tier(2)
		"$album_ouro":
			return Album.count_tier(3)
		"$album_holo":
			return Album.count_tier(4)
		"$itens":
			return (G.ensure("items", []) as Array).size()
		"$conquistas":
			return unlocked_count()
	return 0


static func _aff_count(minv: float) -> int:
	var n: int = 0
	for c in G.COMPANIES:
		var aff: Dictionary = G.career(c).get("aff", {})
		for pid in aff:
			if float(aff[pid]) >= minv:
				n += 1
	return n


## Confere todas e desbloqueia as que bateram a meta. Devolve as novas.
static func check() -> Array:
	var got: Array = []
	var st: Dictionary = state()
	for a in list():
		var id: String = str(a.get("id", ""))
		if id == "" or st.has(id):
			continue
		if value(str(a.get("conta", ""))) >= int(a.get("meta", 1)):
			unlock(id)
			got.append(id)
	# conquistas que contam conquistas
	if not got.is_empty():
		for a in list():
			var id2: String = str(a.get("id", ""))
			if not st.has(id2) and str(a.get("conta", "")) == "$conquistas" and value("$conquistas") >= int(a.get("meta", 1)):
				unlock(id2)
				got.append(id2)
	return got


static func unlock(id: String) -> void:
	var st: Dictionary = state()
	if st.has(id):
		return
	var a: Dictionary = find(id)
	if a.is_empty():
		return
	st[id] = {"d": G.today_iso(), "gd": int(G.save.get("days", 0))}
	session_new.append(id)
	G.write_save()
	if not quiet:
		show_popup({"kind": "ach", "title": "CONQUISTA", "name": str(a.get("nome", id)), "desc": str(a.get("desc", "")),
			"rarity": str(a.get("raridade", "bronze")), "icon": str(a.get("icone", "estrela"))})


## Progresso (0..1) e texto "3/10" de uma conquista.
static func progress(a: Dictionary) -> Array:
	var meta: int = max(1, int(a.get("meta", 1)))
	var v: int = mini(value(str(a.get("conta", ""))), meta)
	return [float(v) / float(meta), "%d/%d" % [v, meta]]


# ---------------------------------------------------------------- aviso animado

## {kind, title, name, desc, rarity, icon}. Fila: um aviso por vez, descendo do topo.
static func show_popup(p: Dictionary) -> void:
	_queue.append(p)
	if not _busy:
		_next_popup()


static func _next_popup() -> void:
	if _queue.is_empty():
		_busy = false
		return
	var tree: SceneTree = Engine.get_main_loop() as SceneTree
	if tree == null or tree.root == null:
		_queue.clear()
		_busy = false
		return
	_busy = true
	var p: Dictionary = _queue.pop_front()
	var rar: String = str(p.get("rarity", "bronze"))
	var ramp: Array = RAMP.get(rar, RAMP["bronze"])
	var layer: CanvasLayer = CanvasLayer.new()
	layer.layer = 60
	tree.root.add_child(layer)
	var box: PanelContainer = PanelContainer.new()
	var sb: StyleBoxFlat = StyleBoxFlat.new()
	sb.bg_color = Color(0.04, 0.05, 0.08, 0.96)
	sb.border_color = ramp[1]
	sb.set_border_width_all(4)
	sb.shadow_color = Color(0, 0, 0, 0.5)
	sb.shadow_size = 0
	sb.shadow_offset = Vector2(6, 6)
	sb.content_margin_left = 16
	sb.content_margin_right = 22
	sb.content_margin_top = 12
	sb.content_margin_bottom = 12
	box.add_theme_stylebox_override("panel", sb)
	box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	box.theme = UI.make_theme()
	var h: HBoxContainer = UI.hbox(16)
	box.add_child(h)
	var art: TrophyArt = TrophyArt.new()
	art.rarity = rar
	art.icon = str(p.get("icon", "estrela"))
	art.unlocked = true
	art.custom_minimum_size = Vector2(80, 80)
	art.shine = true
	h.add_child(art)
	var v: VBoxContainer = UI.vbox(4)
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	var top: Label = UI.label(str(p.get("title", "CONQUISTA")) + "  ·  " + str(RARITY_NAME.get(rar, "")).to_upper(), 16, ramp[0], Px.bold())
	v.add_child(top)
	v.add_child(UI.label(str(p.get("name", "")), 26, Color.WHITE, G.font_title))
	var d: Label = UI.wrap_label(str(p.get("desc", "")), 15, Color("cbd5e1"))
	d.custom_minimum_size.x = 340
	v.add_child(d)
	h.add_child(v)
	var holder: Control = Control.new()
	holder.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	holder.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(holder)
	holder.add_child(box)
	box.reset_size()
	var vw: Vector2 = tree.root.get_visible_rect().size
	var bw: float = max(box.get_combined_minimum_size().x, 480.0)
	box.size.x = bw
	var bx: float = vw.x - bw - 24.0  # [integração] canto de cima à direita: não cobre títulos nem o objetivo
	box.position = Vector2(bx, -160.0)
	var sp: Sparkles = Sparkles.new()
	sp.color = ramp[0]
	sp.mouse_filter = Control.MOUSE_FILTER_IGNORE
	sp.position = Vector2(bx - 30.0, 0.0)
	sp.size = Vector2(bw + 60.0, 150.0)
	holder.add_child(sp)
	if Sfx.streams.has("trophy"):
		Sfx.play("trophy")
	else:
		Sfx.play("promo", 1.15)
	var tw: Tween = holder.create_tween()
	tw.tween_property(box, "position:y", 150.0, 0.42).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.tween_callback(func() -> void: sp.burst())
	tw.tween_interval(3.4 if _queue.size() < 3 else 1.4)
	tw.tween_property(box, "position:y", -170.0, 0.3).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	tw.tween_callback(func() -> void:
		layer.queue_free()
		_next_popup())


# ---------------------------------------------------------------- desenhos em pixel

## Troféu 16x16 desenhado ponto a ponto. Forma pela raridade, ícone no meio, brilho que passa.
class TrophyArt:
	extends Control
	var rarity: String = "bronze"
	var icon: String = "estrela"
	var unlocked: bool = true
	var secret: bool = false
	var shine: bool = false
	var _t: float = 0.0

	const MEDAL: Array = [
		"...oo......oo...",
		"...ovo....ovo...",
		"....ovo..ovo....",
		".....ovoovo.....",
		"......ovvo......",
		".....oooooo.....",
		"....owaaabbo....",
		"...owaaabbbco...",
		"...oaaabbbbco...",
		"...oaabbbbbco...",
		"...oabbbbbcco...",
		"...obbbbbccco...",
		"....obbbccco....",
		".....oooooo.....",
		"................",
		"................",
	]
	const CUP: Array = [
		"................",
		"..oooooooooooo..",
		".oowaaabbbbbcoo.",
		"o.owaaabbbbbco.o",
		"o.oaaabbbbbbco.o",
		".ooaaabbbbbccoo.",
		"...oaabbbbbco...",
		"....oabbbbco....",
		".....oabbco.....",
		"......obco......",
		"......obco......",
		".....oabbco.....",
		"....oooooooo....",
		"...oaabbbbcco...",
		"...oooooooooo...",
		"................",
	]
	const STAR: Array = [
		".......oo.......",
		"......owao......",
		"......oaao......",
		".....oaaabo.....",
		"oooooowaabbooooo",
		"owaaaaaaabbbbbco",
		".oaaaaaabbbbbco.",
		"..oaaaabbbbbco..",
		"...oaabbbbbco...",
		"...oabbbbbbco...",
		"..oabbbbobbbco..",
		"..oabbo..obbco..",
		".oabbo....obcco.",
		".oooo......oooo.",
		"................",
		"................",
	]
	const GLYPH: Dictionary = {
		"sql": ["ooooo", "o.o.o", "ooooo", "o.o.o", "ooooo"],
		"gente": [".o.o.", "ooooo", "ooooo", ".ooo.", "..o.."],
		"tempo": [".ooo.", "o.o.o", "o.oo.", "o...o", ".ooo."],
		"fogo": ["..o..", ".oo..", ".ooo.", "ooooo", ".ooo."],
		"estrela": ["..o..", ".ooo.", "ooooo", ".ooo.", "o...o"],
		"dinheiro": [".ooo.", "o.o..", ".ooo.", "..o.o", ".ooo."],
		"livro": ["oo.oo", "o.o.o", "o.o.o", "o.o.o", "ooooo"],
		"lua": [".ooo.", "oo...", "oo...", "oo...", ".ooo."],
		"segredo": [".ooo.", "o...o", "..oo.", ".....", "..o.."],
		"predio": ["ooooo", "o.o.o", "ooooo", "o.o.o", "oo.oo"],
		"raio": ["...oo", "..oo.", ".ooo.", ".oo..", "oo..."],
		"carta": ["ooooo", "o...o", "o.o.o", "o...o", "ooooo"],
		"lupa": [".oo..", "o..o.", "o..o.", ".oooo", "....o"],
		"cafe": ["o.o..", "ooooo", "oooo.o", "ooooo", ".ooo."],
	}

	func _process(delta: float) -> void:
		if shine or (unlocked and rarity == "platina"):
			_t += delta
			queue_redraw()

	func _shape() -> Array:
		match rarity:
			"ouro":
				return CUP
			"platina":
				return STAR
		return MEDAL

	func _glyph_at() -> Vector2i:
		match rarity:
			"ouro":
				return Vector2i(5, 2)
			"platina":
				return Vector2i(5, 5)
		return Vector2i(5, 7)

	func _draw() -> void:
		var px: float = floor(min(size.x, size.y) / 16.0)
		if px < 1.0:
			px = 1.0
		var off: Vector2 = ((size - Vector2(16, 16) * px) / 2.0).floor()
		var ramp: Array = Achievements.RAMP.get(rarity, Achievements.RAMP["bronze"])
		var la: Color = ramp[0]
		var mi: Color = ramp[1]
		var sh: Color = ramp[2]
		var ol: Color = ramp[3]
		if rarity == "platina" and unlocked:
			var hue: float = fmod(_t * 0.15, 1.0)
			mi = Color.from_hsv(hue, 0.45, 0.98)
			la = Color.from_hsv(fmod(hue + 0.08, 1.0), 0.15, 1.0)
			sh = Color.from_hsv(fmod(hue + 0.15, 1.0), 0.6, 0.7)
		if not unlocked:
			la = Color(0.24, 0.27, 0.32)
			mi = Color(0.18, 0.2, 0.25)
			sh = Color(0.13, 0.15, 0.19)
			ol = Color(0.07, 0.08, 0.1)
		var rib: Color = Color("ef4444") if unlocked else Color(0.2, 0.22, 0.27)
		var shape: Array = _shape()
		# sombra no chão
		draw_rect(Rect2(off + Vector2(4, 14.5) * px, Vector2(8, 1) * px), Color(0, 0, 0, 0.25))
		var sweep: float = fmod(_t * 0.9, 2.2) * 16.0 - 6.0 if shine and unlocked else -99.0
		for y in 16:
			var row: String = shape[y]
			for x in mini(16, row.length()):
				var ch: String = row[x]
				if ch == ".":
					continue
				var c: Color = ol
				match ch:
					"w":
						c = Color.WHITE if unlocked else la
					"a":
						c = la
					"b":
						c = mi
					"c":
						c = sh
					"v":
						c = rib
				if ch != "o" and ch != "v" and abs(float(x + y) - sweep) < 1.5:
					c = c.lerp(Color.WHITE, 0.55)
				draw_rect(Rect2(off + Vector2(x, y) * px, Vector2(px, px)), c)
		var g: Array = GLYPH.get("segredo" if (secret and not unlocked) else icon, GLYPH["estrela"])
		var at: Vector2i = _glyph_at()
		var gc: Color = Color(ol, 0.85) if unlocked else Color(0.45, 0.5, 0.58)
		for gy in 5:
			var gr: String = g[gy]
			for gx in mini(5, gr.length()):
				if gr[gx] == "o":
					draw_rect(Rect2(off + Vector2(at.x + gx, at.y + gy) * px, Vector2(px, px)), gc)
		# brilhinho piscando
		if unlocked and (shine or rarity != "bronze"):
			var k: float = 0.5 + 0.5 * sin(_t * 5.0)
			var sp: Vector2 = off + Vector2(13, 1) * px
			var sc: Color = Color(1, 1, 1, 0.35 + 0.6 * k)
			draw_rect(Rect2(sp, Vector2(px, px)), sc)
			draw_rect(Rect2(sp + Vector2(-px, px), Vector2(px * 3, px)), Color(sc, sc.a * 0.6))
			draw_rect(Rect2(sp + Vector2(0, -px), Vector2(px, px * 3)), Color(sc, sc.a * 0.6))


## Estrelinhas quadradas que estouram em volta do aviso.
class Sparkles:
	extends Control
	var color: Color = Color.WHITE
	var parts: Array = []

	func burst() -> void:
		for i in 26:
			var a: float = randf() * TAU
			parts.append({"p": Vector2(size.x / 2.0 + randf_range(-size.x * 0.4, size.x * 0.4), 70.0),
				"v": Vector2(cos(a), sin(a)) * randf_range(60.0, 220.0), "life": randf_range(0.6, 1.3), "s": float([3, 4, 6][randi() % 3])})

	func _process(delta: float) -> void:
		if parts.is_empty():
			return
		for p in parts:
			p["p"] = (p["p"] as Vector2) + (p["v"] as Vector2) * delta
			p["v"] = (p["v"] as Vector2) * 0.94 + Vector2(0, 160.0) * delta
			p["life"] = float(p["life"]) - delta
		parts = parts.filter(func(p: Dictionary) -> bool: return float(p["life"]) > 0.0)
		queue_redraw()

	func _draw() -> void:
		for p in parts:
			var s: float = float(p["s"])
			var c: Color = Color(color, clampf(float(p["life"]) * 1.5, 0.0, 1.0))
			draw_rect(Rect2((p["p"] as Vector2).floor(), Vector2(s, s)), c)
