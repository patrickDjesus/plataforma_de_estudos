class_name BodyGen
extends RefCounted
## Gerador de bonecos por peças, dentro do jogo: cada pessoa (pelo id) vira uma combinação fixa de
## pele, corpo, cabelo (corte e cor), barba, óculos, roupa, calça/saia, sapato e acessório, desenhada
## pixel a pixel nas 7 animações (walk idle talk wave type sit run). Mesmo formato de folha do pawn.gd.

const VERSION: int = 1
const CW: int = 100
const CH: int = 72
const ANIMS: Array = [["walk", 8, 56], ["idle", 8, 56], ["talk", 8, 56], ["wave", 6, 56], ["type", 6, 100], ["sit", 1, 100], ["run", 8, 56]]
const INK: Color = Color8(24, 18, 34)

const SKINS: Array = ["ffe0bd", "f3c69d", "e3ab80", "c98a5c", "a8693f", "80492c", "5e3424"]
const HAIRC: Dictionary = {"preto": "2a2430", "castanho_esc": "4a2f22", "castanho": "7a4a2a", "ruivo": "b4502a",
	"loiro": "e0b65a", "mel": "b98a4a", "grisalho": "9a98a2", "branco": "dcdce2", "rosa": "e46fa8", "azul": "4a78d8",
	"verde": "2fa597", "roxo": "8a5ad0"}
const CLOTH: Array = ["e05a4f", "f08c38", "f2c94c", "6abf69", "2e9e8f", "3b82f6", "5a67d8", "8b5cf6", "d6589b", "f2f2ee",
	"3a3f4b", "8a8f98", "b07a4a", "1f4e79", "7b2d3b", "4d7c3a", "e7d3b0", "21252e"]
const PANTS: Array = ["3b5b8c", "2b3c5e", "2a2c33", "4a4d55", "b59a6a", "6b4a33", "5a6b3e", "7a2e3a", "8a8f98"]
const SHOES: Array = [["f4f4f0", "e05a4f"], ["f4f4f0", "3b82f6"], ["2a2630", "2a2630"], ["6b4024", "6b4024"],
	["f4f4f0", "2a2630"], ["e05a4f", "f4f4f0"], ["3a5ec8", "f4f4f0"], ["8a5a32", "2a2630"]]
const M_HAIR: Array = ["curto", "raspado", "lateral", "espetado", "topete", "black", "cacheado", "careca", "coque_m", "rabo_m"]
const F_HAIR: Array = ["longo", "chanel", "rabo", "coque", "pixie", "trancas", "cacheado_l", "puff", "longo", "chanel"]
const TOPS_M: Array = ["camiseta", "camisa", "moletom", "blazer", "suéter", "polo", "camisa", "moletom"]
const TOPS_F: Array = ["camiseta", "blusa", "moletom", "blazer", "suéter", "vestido", "cardigã", "blusa"]
const ACCS: Array = ["", "", "crachá", "fone", "boné", "cachecol", "gravata", "crachá", "", "relógio"]

## personagens com nome: ajustes para combinar com o papel
const OVERRIDE: Dictionary = {
	"player": {"skin": 2, "hair": "lateral", "hairc": "castanho_esc", "top": "moletom", "topc": "3b82f6", "pants": "2b3c5e",
		"shoes": ["f4f4f0", "f2c94c"], "acc": "crachá", "beard": "", "glasses": "", "build": 1, "fem": false, "old": false},
	"lucia": {"skin": 1, "hair": "coque", "hairc": "grisalho", "top": "blusa", "topc": "d6589b", "bottom": "saia", "pants": "4a4d55",
		"acc": "avental", "glasses": "redondo", "old": true, "build": 2, "shoes": ["2a2630", "2a2630"], "fem": true},
	"jorge": {"skin": 4, "hair": "careca", "hairc": "grisalho", "beard": "bigode", "top": "camiseta", "topc": "f2f2ee",
		"pants": "4a4d55", "acc": "touca", "old": true, "build": 2, "glasses": "", "fem": false},
	"carla": {"skin": 3, "hair": "rabo", "hairc": "ruivo", "top": "polo", "topc": "2e9e8f", "acc": "viseira", "bottom": "calça", "pants": "2a2c33"},
	"bia": {"skin": 1, "hair": "chanel", "hairc": "preto", "top": "blazer", "topc": "7b2d3b", "acc": "", "glasses": "quadrado"},
	"caio": {"skin": 2, "hair": "topete", "hairc": "loiro", "top": "camisa", "topc": "f2f2ee", "acc": "gravata", "beard": ""},
	"duda": {"skin": 5, "hair": "cacheado_l", "hairc": "castanho_esc", "top": "cardigã", "topc": "f2c94c", "glasses": "redondo"},
	"rafa": {"skin": 3, "hair": "espetado", "hairc": "verde", "top": "camiseta", "topc": "3a3f4b", "acc": "fone", "beard": "barbicha"},
	"leo": {"skin": 1, "hair": "cacheado", "hairc": "castanho", "top": "moletom", "topc": "6abf69", "acc": "fone", "glasses": "quadrado"},
	"helena": {"skin": 4, "hair": "trancas", "hairc": "preto", "top": "blazer", "topc": "1f4e79", "acc": "crachá"},
	"marcos": {"skin": 2, "hair": "curto", "hairc": "preto", "beard": "cheia", "top": "moletom", "topc": "21252e", "acc": "fone", "build": 2},
	"julia": {"skin": 0, "hair": "longo", "hairc": "loiro", "top": "blusa", "topc": "2e9e8f", "acc": "crachá"},
	"pedro": {"skin": 3, "hair": "black", "hairc": "preto", "top": "camiseta", "topc": "f2c94c", "acc": "crachá", "build": 0},
	"kenji": {"skin": 1, "hair": "lateral", "hairc": "grisalho", "top": "blazer", "topc": "3a3f4b", "acc": "gravata", "glasses": "quadrado",
		"old": true, "pants": "2a2c33", "shoes": ["2a2630", "2a2630"]},
	"priya": {"skin": 4, "hair": "longo", "hairc": "preto", "top": "vestido", "topc": "8b5cf6", "acc": "brinco"},
}
const FEM_NAMED: Array = ["lucia", "carla", "bia", "duda", "helena", "julia", "priya"]

static var _cache: Dictionary = {}  # chave -> {"tex": ImageTexture, "meta": Dictionary}
static var _looks: Dictionary = {}
static var _ready_imgs: Dictionary = {}  # chave -> Image feita em segundo plano
static var _mx: Mutex = Mutex.new()


## Pessoa do jogo pelo id (G.person dá mulher, idade e cargo). Clientes da rua: id "cliente_N".
static func for_person(key: String) -> Dictionary:
	if key == "player" or key == "me" or key == "":
		return sheet("player", {})
	if key.begins_with("cliente"):
		return sheet(key, {})
	return sheet(key, G.person(key))


## Monta folhas em segundo plano (clientes que ainda vão aparecer).
static func warm(keys: Array) -> void:
	for k in keys:
		if _cache.has(k):
			continue
		var lk: Dictionary = look_for(k, {} if str(k).begins_with("cliente") else G.person(k))
		WorkerThreadPool.add_task(func() -> void:
			var img: Image = build_image(lk)
			_mx.lock()
			_ready_imgs[k] = img
			_mx.unlock())


static func is_ready(key: String) -> bool:
	_mx.lock()
	var r: bool = _cache.has(key) or _ready_imgs.has(key)
	_mx.unlock()
	return r


# ------------------------------------------------------------------ entrada

## Folha pronta (textura + meta) da pessoa. A chave é o id da pessoa (único por empresa).
static func sheet(key: String, info: Dictionary = {}) -> Dictionary:
	if _cache.has(key):
		return _cache[key]
	var lk: Dictionary = look_for(key, info)
	var img: Image = null
	_mx.lock()
	if _ready_imgs.has(key):
		img = _ready_imgs[key]
		_ready_imgs.erase(key)
	_mx.unlock()
	var path: String = "user://corpos/v%d_%s.png" % [VERSION, _safe(key) + "_" + str(abs(hash(JSON.stringify(lk))) % 100000)]
	if img == null and FileAccess.file_exists(path):
		img = Image.load_from_file(path)
	if img == null:
		img = build_image(lk)
	if not key.begins_with("cliente") and not FileAccess.file_exists(path):
		DirAccess.make_dir_recursive_absolute("user://corpos")
		img.save_png(path)
	var out: Dictionary = {"tex": ImageTexture.create_from_image(img), "meta": sheet_meta()}
	_cache[key] = out
	return out


static func sheet_meta() -> Dictionary:
	var anims: Dictionary = {}
	for row in ANIMS.size():
		var a: Array = ANIMS[row]
		anims[a[0]] = {"row": row, "n": a[1], "w": a[2], "h": CH}
	return {"cw": CW, "ch": CH, "anims": anims}


static func _safe(s: String) -> String:
	var o: String = ""
	for ch in s:
		o += ch if (ch >= "a" and ch <= "z") or (ch >= "0" and ch <= "9") or ch == "_" else "_"
	return o


static func seed_of(s: String) -> int:
	return int(("0x" + s.md5_text().substr(0, 12)).hex_to_int())


## Monta as peças da pessoa: sorteio fixo pelo id + o que se sabe dela (mulher, idade, cargo).
static func look_for(key: String, info: Dictionary = {}) -> Dictionary:
	if _looks.has(key):
		return _looks[key]
	var named: String = ""
	var base: String = key.get_slice(":", key.get_slice_count(":") - 1)
	if OVERRIDE.has(base):
		named = base
	elif OVERRIDE.has(str(info.get("look", ""))) and not str(info.get("look", "")).begins_with("x"):
		named = str(info.get("look", ""))
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = seed_of(key)
	var fem: bool = bool(info["fem"]) if info.has("fem") else (named in FEM_NAMED if named != "" else rng.randf() < 0.5)
	var role: String = str(info.get("role", "")).to_lower()
	var name: String = str(info.get("name", ""))
	var age: int = int(info.get("age", 0))
	var old: bool = age >= 55 or name.begins_with("Dona ") or name.begins_with("Seu ") or name.begins_with("Sr.")
	var lk: Dictionary = {
		"id": key, "fem": fem, "old": old,
		"skin": rng.randi_range(0, SKINS.size() - 1),
		"build": [0, 1, 1, 2][rng.randi_range(0, 3)],
		"hair": _pick(rng, F_HAIR if fem else M_HAIR),
		"hairc": _pick(rng, ["preto", "castanho_esc", "castanho", "castanho_esc", "ruivo", "loiro", "mel", "preto",
			_pick(rng, ["rosa", "azul", "verde", "roxo", "grisalho"])]),
		"beard": "" if fem else _pick(rng, ["", "", "", "cheia", "bigode", "rala", "barbicha"]),
		"glasses": _pick(rng, ["", "", "", "redondo", "quadrado", "escuro"]),
		"top": _pick(rng, TOPS_F if fem else TOPS_M),
		"topc": _pick(rng, CLOTH),
		"top2": _pick(rng, ["f2f2ee", "dfe8f5", "f6e3c9", "3a3f4b"]),
		"bottom": "saia" if fem and rng.randf() < 0.4 else "calça",
		"pants": _pick(rng, PANTS),
		"legs": _pick(rng, ["pele", "pele", "meia"]),
		"shoes": _pick(rng, SHOES),
		"acc": _pick(rng, ACCS),
		"blush": fem and rng.randf() < 0.6,
	}
	if fem and lk["acc"] == "gravata":
		lk["acc"] = "brinco"
	# o cargo puxa a roupa
	if role.contains("padeir") or role.contains("confeit") or role.contains("cozinh") or role.contains("chape"):
		lk["acc"] = "touca" if rng.randf() < 0.6 else "avental"
		lk["top"] = "camiseta"
		lk["topc"] = "f2f2ee"
	elif role.contains("diretor") or role.contains("gerente") or role.contains("dono") or role.contains("dona") or role.contains("chefe") or role.contains("advog"):
		lk["top"] = "blazer"
		if not fem and rng.randf() < 0.6:
			lk["acc"] = "gravata"
	elif role.contains("entreg") or role.contains("motoboy") or role.contains("estoqu") or role.contains("mecân") or role.contains("mecan"):
		lk["acc"] = _pick(rng, ["boné", "boné", "avental"])
	elif role.contains("caixa") or role.contains("atend") or role.contains("vended"):
		lk["acc"] = _pick(rng, ["crachá", "viseira", "crachá"])
	elif role.contains("dados") or role.contains("program") or role.contains("dev") or role.contains("analist") or role.contains("ti"):
		if rng.randf() < 0.5:
			lk["acc"] = "fone"
	if old:
		lk["hairc"] = _pick(rng, ["grisalho", "branco"])
		if lk["hair"] in ["espetado", "topete", "rabo_m", "coque_m", "puff", "trancas"]:
			lk["hair"] = _pick(rng, ["careca", "curto", "lateral"] if not fem else ["coque", "chanel", "curto"])
		if lk["hair"] == "curto" and fem:
			lk["hair"] = "chanel"
	if named != "":
		for k in OVERRIDE[named]:
			lk[k] = OVERRIDE[named][k]
	if named == "player" and G.save.get("player_look") is Dictionary:  # [leva E] roupa da loja
		for k in G.save["player_look"]:
			lk[k] = G.save["player_look"][k]
	_looks[key] = lk
	return lk


static func _pick(rng: RandomNumberGenerator, arr: Array) -> Variant:
	return arr[rng.randi_range(0, arr.size() - 1)]


# ------------------------------------------------------------------ cor

static func hexc(s: String) -> Color:
	return Color("#" + s)


static func ramp(c: Variant) -> Array:
	var col: Color = hexc(c) if c is String else c
	var h: float = col.h
	var s: float = col.s
	var v: float = col.v
	return [_hsv(_shift_h(h, 0.13, 0.025), s * 0.82, v * 1.12 + 0.06), col,
		_hsv(_shift_h(h, 0.70, 0.04), s * 1.08 + 0.06, v * 0.74),
		_hsv(_shift_h(h, 0.72, 0.06), s * 1.05 + 0.1, v * 0.45)]


static func _hsv(h: float, s: float, v: float) -> Color:
	var c: Color = Color.from_hsv(fposmod(h, 1.0), clampf(s, 0.0, 1.0), clampf(v, 0.0, 1.0))
	return Color8(int(c.r * 255.0), int(c.g * 255.0), int(c.b * 255.0))


static func _shift_h(h: float, target: float, amt: float) -> float:
	var d: float = fposmod(target - h + 0.5, 1.0) - 0.5
	return fposmod(h + clampf(d, -amt, amt), 1.0)


static func mix(a: Color, b: Color, t: float) -> Color:
	return Color8(roundi(a.r8 + (b.r8 - a.r8) * t), roundi(a.g8 + (b.g8 - a.g8) * t), roundi(a.b8 + (b.b8 - a.b8) * t))


# ------------------------------------------------------------------ máscaras (Dictionary Vector2i -> true)

static func m_or(a: Dictionary, b: Dictionary) -> Dictionary:
	var o: Dictionary = a.duplicate()
	o.merge(b)
	return o


static func m_sub(a: Dictionary, b: Dictionary) -> Dictionary:
	var o: Dictionary = {}
	for p in a:
		if not b.has(p):
			o[p] = true
	return o


static func m_add(a: Dictionary, b: Dictionary) -> void:
	a.merge(b)


static func m_where(a: Dictionary, fn: Callable) -> Dictionary:
	var o: Dictionary = {}
	for p in a:
		if fn.call(p.x, p.y):
			o[p] = true
	return o


static func m_shift(a: Dictionary, dx: int, dy: int) -> Dictionary:
	var o: Dictionary = {}
	var d: Vector2i = Vector2i(dx, dy)
	for p in a:
		o[p + d] = true
	return o


const N4: Array = [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]
const N8: Array = [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1), Vector2i(1, 1), Vector2i(1, -1), Vector2i(-1, 1), Vector2i(-1, -1)]


static func m_dilate(a: Dictionary, diag: bool = false) -> Dictionary:
	var o: Dictionary = a.duplicate()
	var nb: Array = N8 if diag else N4
	for p in a:
		for d in nb:
			o[p + d] = true
	return o


static func pts(arr: Array) -> Dictionary:
	var o: Dictionary = {}
	for p in arr:
		o[Vector2i(p[0], p[1])] = true
	return o


static func rect(x0: float, y0: float, x1: float, y1: float) -> Dictionary:
	var o: Dictionary = {}
	for x in range(int(x0), int(x1) + 1):
		for y in range(int(y0), int(y1) + 1):
			o[Vector2i(x, y)] = true
	return o


static func ellipse(x0: float, y0: float, x1: float, y1: float) -> Dictionary:
	var cx: float = (x0 + x1) / 2.0
	var cy: float = (y0 + y1) / 2.0
	var rx: float = (x1 - x0 + 1.0) / 2.0
	var ry: float = (y1 - y0 + 1.0) / 2.0
	var o: Dictionary = {}
	for y in range(floori(y0), ceili(y1) + 1):
		for x in range(floori(x0), ceili(x1) + 1):
			if pow((x - cx) / rx, 2) + pow((y - cy) / ry, 2) <= 1.08:
				o[Vector2i(x, y)] = true
	return o


static func disk(cx: float, cy: float, r: float) -> Dictionary:
	var o: Dictionary = {}
	for y in range(floori(cy - r) - 1, ceili(cy + r) + 2):
		for x in range(floori(cx - r) - 1, ceili(cx + r) + 2):
			if (x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r + 0.3:
				o[Vector2i(x, y)] = true
	return o


static func capsule(p0: Vector2, p1: Vector2, r: float) -> Dictionary:
	var o: Dictionary = {}
	var n: int = maxi(1, int(p0.distance_to(p1) * 2.0))
	for i in n + 1:
		var t: float = float(i) / n
		o.merge(disk(p0.x + (p1.x - p0.x) * t, p0.y + (p1.y - p0.y) * t, r))
	return o


static func line(p0: Vector2, p1: Vector2) -> Dictionary:
	var x0: int = roundi(p0.x)
	var y0: int = roundi(p0.y)
	var x1: int = roundi(p1.x)
	var y1: int = roundi(p1.y)
	var o: Dictionary = {}
	var dx: int = absi(x1 - x0)
	var dy: int = -absi(y1 - y0)
	var sx: int = 1 if x0 < x1 else -1
	var sy: int = 1 if y0 < y1 else -1
	var err: int = dx + dy
	while true:
		o[Vector2i(x0, y0)] = true
		if x0 == x1 and y0 == y1:
			break
		var e2: int = 2 * err
		if e2 >= dy:
			err += dy
			x0 += sx
		if e2 <= dx:
			err += dx
			y0 += sy
	return o


static func poly(p: Array) -> Dictionary:
	var v: PackedVector2Array = PackedVector2Array()
	var mn: Vector2 = Vector2(INF, INF)
	var mx: Vector2 = Vector2(-INF, -INF)
	for q in p:
		var w: Vector2 = Vector2(q[0], q[1])
		v.append(w)
		mn = mn.min(w)
		mx = mx.max(w)
	var o: Dictionary = {}
	for y in range(floori(mn.y), ceili(mx.y) + 1):
		for x in range(floori(mn.x), ceili(mx.x) + 1):
			if Geometry2D.is_point_in_polygon(Vector2(x, y), v) or Geometry2D.is_point_in_polygon(Vector2(x + 0.5, y + 0.5), v):
				o[Vector2i(x, y)] = true
	for i in v.size():
		o.merge(line(v[i], v[(i + 1) % v.size()]))
	return o


# ------------------------------------------------------------------ pintura

class Canvas:
	var w: int
	var h: int
	var c: Dictionary = {}

	func _init(w_: int, h_: int) -> void:
		w = w_
		h = h_

	func inside(p: Vector2i) -> bool:
		return p.x >= 0 and p.x < w and p.y >= 0 and p.y < h

	func put(m: Dictionary, col: Color) -> void:
		for p in m:
			if inside(p):
				c[p] = col

	func part(m: Dictionary, rp: Array, mode: String = "std", sep: bool = false, hi: bool = true) -> void:
		var px: Dictionary = {}
		for p in m:
			if inside(p):
				px[p] = true
		if px.is_empty():
			return
		if sep:
			var sepc: Color = BodyGen.mix(rp[3], BodyGen.INK, 0.35)
			for p in px:
				for d in BodyGen.N4:
					var q: Vector2i = p + d
					if not px.has(q) and c.has(q):
						c[q] = sepc
		for p in px:
			var col: Color
			var x: int = p.x
			var y: int = p.y
			if mode == "flat":
				col = rp[1]
			elif mode == "back":
				col = rp[2]
				if not px.has(Vector2i(x, y - 1)) and px.has(Vector2i(x + 1, y)) and px.has(Vector2i(x - 1, y)):
					col = rp[1] if hi else rp[2]
			elif mode == "dark":
				col = rp[3]
			else:
				col = rp[1]
				if not px.has(Vector2i(x - 1, y)) or not px.has(Vector2i(x, y + 1)):
					col = rp[2]
				elif hi and (not px.has(Vector2i(x, y - 1)) or not px.has(Vector2i(x + 1, y))) and px.has(Vector2i(x - 1, y)) and px.has(Vector2i(x - 2, y)):
					col = rp[0]
			c[p] = col

	func outline() -> void:
		var add: Dictionary = {}
		for p in c:
			var col: Color = c[p]
			for d in BodyGen.N4:
				var q: Vector2i = p + d
				if not c.has(q) and inside(q):
					var cand: Color = BodyGen.mix(col, BodyGen.INK, 0.72)
					if not add.has(q) or cand.r8 + cand.g8 + cand.b8 < (add[q] as Color).r8 + (add[q] as Color).g8 + (add[q] as Color).b8:
						add[q] = cand
		c.merge(add, true)

	func blit(img: Image, ox: int, oy: int) -> void:
		for p in c:
			img.set_pixel(ox + p.x, oy + p.y, c[p])


# ------------------------------------------------------------------ esqueleto

static func ik(hip: Vector2, foot: Vector2, l1: float, l2: float, forward: int = 1) -> Vector2:
	var dd: Vector2 = foot - hip
	var d: float = minf(dd.length(), l1 + l2 - 0.05)
	d = maxf(d, 0.01)
	var a: float = acos(clampf((l1 * l1 + d * d - l2 * l2) / (2.0 * l1 * d), -1.0, 1.0))
	var ang: float = atan2(dd.y, dd.x) - a * forward
	return hip + Vector2(cos(ang), sin(ang)) * l1


## Um membro: [ombro/quadril, cotovelo/joelho (ou null), mão/pé]
static func pose(anim: String, f: int, n: int) -> Dictionary:
	var P: Dictionary = {"mouth": 0, "blink": false, "seated": false, "lean": 0, "hair_dy": 0}
	if anim == "type" or anim == "sit":
		var hx: float = 60.0
		var hy: float = 53.0
		var bob: int = [0, 0, 1, 1, 0, 0][f] if anim == "type" else 0
		var top: float = 39 + bob
		var sx: float = hx + 1
		P["seated"] = true
		P["hip"] = Vector2(hx, hy)
		P["top"] = top
		P["sx"] = sx
		P["legs"] = [[Vector2(hx - 1, hy + 1), Vector2(hx + 8, hy + 1), Vector2(hx + 9, 65)], [Vector2(hx + 1, hy + 1), Vector2(hx + 10, hy + 1), Vector2(hx + 11, 65)]]
		if anim == "type":
			var tap: Array = [[0, 1], [1, 0], [0, 0], [1, 0], [0, 1], [0, 0]][f]
			P["arms"] = [[Vector2(sx - 1, top + 3), Vector2(sx + 1, top + 10), Vector2(sx + 10, 48 + tap[0])],
				[Vector2(sx + 1, top + 3), Vector2(sx + 3, top + 10), Vector2(sx + 12, 48 + tap[1])]]
			P["blink"] = f == 4
		else:
			P["arms"] = [[Vector2(sx - 1, top + 3), Vector2(sx + 1, top + 10), Vector2(sx + 7, 51)],
				[Vector2(sx + 1, top + 3), Vector2(sx + 2, top + 10), Vector2(sx + 8, 51)]]
		P["head"] = Vector2(sx + 1, top - 15)
		return P
	var cx: float = 28.0
	var ph: float = TAU * f / n
	if anim == "walk":
		var A: float = 5.2
		var bob: int = -1 if absf(cos(ph)) < 0.5 else 0
		var hx: float = cx
		var hy: float = 50 + bob
		var legs: Array = []
		for k in 2:
			var off: float = PI if k == 0 else 0.0
			var s: float = sin(ph + off)
			var lift: float = 2.6 * maxf(0.0, -s)
			legs.append([Vector2(hx + (1 if k else -1), hy + 1), null, Vector2(hx + A * cos(ph + off), 65 - lift)])
		var top: float = 36 + bob
		var sx: float = hx + 1
		var arms: Array = []
		for k in 2:
			var c: float = cos(ph + (0.0 if k == 0 else PI))
			var sh: Vector2 = Vector2(sx + (1 if k else -1), top + 3)
			arms.append([sh, null, Vector2(sh.x + 4.2 * c, top + 13.5 - absf(c) * 1.2)])
		P.merge({"hip": Vector2(hx, hy), "top": top, "sx": sx, "legs": legs, "arms": arms, "head": Vector2(sx + 1, top - 15)}, true)
		P["hair_dy"] = 0 if bob else 1
		return P
	if anim == "run":
		var A: float = 7.0
		var bob: int = -2 if absf(cos(ph)) < 0.5 else 0
		var hx: float = cx - 1
		var hy: float = 50 + bob
		var legs: Array = []
		for k in 2:
			var off: float = PI if k == 0 else 0.0
			var c: float = cos(ph + off)
			var s: float = sin(ph + off)
			var lift: float = 6.0 * maxf(0.0, -s) + (1.5 if c < -0.3 else 0.0)
			legs.append([Vector2(hx + (1 if k else -1), hy + 1), null, Vector2(hx + A * c + 1, 65 - lift)])
		var top: float = 37 + bob
		var sx: float = hx + 3
		var arms: Array = []
		for k in 2:
			var c: float = cos(ph + (0.0 if k == 0 else PI))
			var sh: Vector2 = Vector2(sx + (1 if k else -1), top + 3)
			var elbow: Vector2 = Vector2(sh.x + 4.5 * c - 1.5, sh.y + 5)
			arms.append([sh, elbow, Vector2(elbow.x + 4.5, elbow.y - 2.5 - 2.0 * maxf(0.0, c))])
		P.merge({"hip": Vector2(hx, hy), "top": top, "sx": sx, "legs": legs, "arms": arms, "head": Vector2(sx + 1, top - 15), "lean": 2}, true)
		P["hair_dy"] = 1 if bob else 0
		return P
	# parado / falando / acenando
	var hx2: float = cx
	var hy2: float = 50.0
	var breath: int = [0, 0, 0, 1, 1, 1, 1, 0][f % 8] if anim == "idle" or anim == "talk" else 0
	var top2: float = 36 + breath
	var sx2: float = hx2 + 1
	var legs2: Array = [[Vector2(hx2 - 1, hy2 + 1), null, Vector2(hx2 - 2, 65)], [Vector2(hx2 + 1, hy2 + 1), null, Vector2(hx2 + 3, 65)]]
	var arms2: Array = [[Vector2(sx2 - 1, top2 + 3), null, Vector2(sx2 - 1, top2 + 13)], [Vector2(sx2 + 1, top2 + 3), null, Vector2(sx2 + 1.5, top2 + 13)]]
	var head: Vector2 = Vector2(sx2 + 1, top2 - 15)
	if anim == "idle":
		P["blink"] = f == 5
	if anim == "talk":
		P["mouth"] = [0, 1, 0, 1, 1, 0, 1, 0][f]
		var g: int = [0, 1, 2, 3, 3, 2, 1, 0][f]
		var sh2: Vector2 = Vector2(sx2 + 1, top2 + 3)
		arms2[1] = [sh2, sh2 + Vector2(1, 6), Vector2(sh2.x + 3 + g, sh2.y + 9 - g * 1.2)]
		head = Vector2(head.x, head.y + (1 if f == 2 or f == 5 else 0) - breath)
	if anim == "wave":
		P["mouth"] = 2
		var w: int = [0, 2, 4, 3, 1, -1][f]
		var sh3: Vector2 = Vector2(sx2 + 1, top2 + 3)
		var elbow2: Vector2 = Vector2(sh3.x + 5, sh3.y - 8)
		arms2[1] = [sh3, elbow2, Vector2(elbow2.x + 1 + w * 0.9, elbow2.y - 9 + absi(w - 2) * 0.4)]
	P.merge({"hip": Vector2(hx2, hy2), "top": top2, "sx": sx2, "legs": legs2, "arms": arms2, "head": head}, true)
	return P


# ------------------------------------------------------------------ cabelo

static func head_parts(lk: Dictionary, hc: int, y0: int) -> Array:
	var H: Dictionary = ellipse(hc - 6, y0, hc + 6, y0 + 12)
	var Hd: Dictionary = m_dilate(H, true)
	var U: Callable = func(m: Dictionary, fn: Callable) -> Dictionary:
		var o: Dictionary = {}
		for p in m:
			if fn.call(p.x - hc, p.y - y0):
				o[p] = true
		return o
	var top: Dictionary = U.call(Hd, func(u: int, v: int) -> bool: return v <= 3)
	var back: Dictionary = U.call(Hd, func(u: int, v: int) -> bool: return u <= -3 and v <= 8)
	var tb: Dictionary = m_or(top, back)
	var st: String = lk["hair"]
	var front: Dictionary = {}
	var behind: Dictionary = {}
	var face_cut: Dictionary = U.call(H, func(u: int, v: int) -> bool: return v >= 3 and u >= -2)
	match st:
		"curto":
			front = m_or(tb, U.call(Hd, func(u: int, v: int) -> bool: return v <= 4 and u >= 3 and u <= 5))
		"raspado":
			front = m_or(U.call(H, func(u: int, v: int) -> bool: return v <= 2), U.call(H, func(u: int, v: int) -> bool: return u <= -3 and v <= 7))
		"lateral":
			front = m_or(tb, U.call(Hd, func(u: int, v: int) -> bool: return v <= 4 and u >= 0 and u <= 6))
			m_add(front, U.call(m_shift(Hd, 1, -1), func(u: int, v: int) -> bool: return v <= 1 and u >= -4))
		"espetado":
			front = tb.duplicate()
			for u in [-5, -2, 1, 4]:
				m_add(front, poly([[hc + u - 1, y0 + 1], [hc + u + 3, y0], [hc + u + 2, y0 - 4]]))
		"topete":
			front = m_or(tb, ellipse(hc - 3, y0 - 4, hc + 7, y0 + 2))
		"black":
			front = m_sub(ellipse(hc - 9, y0 - 5, hc + 6, y0 + 8), face_cut)
		"cacheado":
			var m: Dictionary = ellipse(hc - 8, y0 - 3, hc + 6, y0 + 7)
			for a in range(0, 360, 40):
				m_add(m, disk(hc - 1 + 7 * cos(deg_to_rad(a)), y0 + 2 + 5.5 * sin(deg_to_rad(a)), 1.6))
			front = m_sub(m, face_cut)
		"careca":
			front = U.call(Hd, func(u: int, v: int) -> bool: return u <= -3 and v >= 4 and v <= 8)
		"coque_m":
			front = m_or(tb, disk(hc - 4, y0 - 2, 2.2))
		"rabo_m":
			front = tb
			behind = capsule(Vector2(hc - 6, y0 + 5), Vector2(hc - 8, y0 + 11), 1.3)
		"longo":
			front = m_or(tb, U.call(Hd, func(u: int, v: int) -> bool: return v <= 4 and u >= 0))
			m_add(front, U.call(Hd, func(u: int, v: int) -> bool: return u <= -1 and v <= 10))
			behind = poly([[hc - 8, y0 + 3], [hc, y0 + 3], [hc + 1, y0 + 20], [hc - 4, y0 + 22], [hc - 9, y0 + 20]])
		"chanel":
			front = m_or(top, U.call(Hd, func(u: int, v: int) -> bool: return u <= 0 and v <= 11))
			m_add(front, U.call(Hd, func(u: int, v: int) -> bool: return v <= 4 and u >= 0))
			m_add(front, U.call(m_shift(Hd, -1, 1), func(u: int, v: int) -> bool: return u <= -4 and v <= 12))
		"rabo":
			front = m_or(tb, U.call(Hd, func(u: int, v: int) -> bool: return v <= 4 and u >= 2))
			behind = m_or(capsule(Vector2(hc - 6, y0 + 3), Vector2(hc - 10, y0 + 9), 2.0), capsule(Vector2(hc - 10, y0 + 9), Vector2(hc - 9, y0 + 17), 1.7))
		"coque":
			front = m_or(tb, disk(hc - 5, y0, 3.2))
			m_add(front, U.call(Hd, func(u: int, v: int) -> bool: return v <= 4 and u >= 3 and u <= 5))
		"pixie":
			front = m_or(tb, U.call(Hd, func(u: int, v: int) -> bool: return v <= 5 and u >= -1 and u <= 6))
			m_add(front, U.call(m_shift(Hd, 0, -1), func(u: int, v: int) -> bool: return v <= 1))
		"trancas":
			front = m_or(tb, U.call(Hd, func(u: int, v: int) -> bool: return v <= 4 and u >= 1))
			for i in 8:
				m_add(behind, disk(hc - 6 - i * 0.25, y0 + 6 + i * 2.1, 1.7))
		"cacheado_l":
			front = m_sub(ellipse(hc - 9, y0 - 3, hc + 6, y0 + 9), face_cut)
			for i in 6:
				m_add(behind, disk(hc - 6 + (i % 2) * 1.5, y0 + 9 + i * 2.2, 3.0))
		"puff":
			front = m_or(U.call(H, func(u: int, v: int) -> bool: return v <= 2), U.call(H, func(u: int, v: int) -> bool: return u <= -3 and v <= 7))
			m_add(front, disk(hc - 6, y0 - 1, 4.2))
	return [H, front, behind]


# ------------------------------------------------------------------ boneco

static func draw_person(lk: Dictionary, anim: String, f: int, n: int, W: int) -> Canvas:
	var cv: Canvas = Canvas.new(W, CH)
	var P: Dictionary = pose(anim, f, n)
	var skin: Array = ramp(SKINS[lk["skin"]])
	var hairr: Array = ramp(HAIRC[lk["hairc"]])
	var topr: Array = ramp(lk["topc"])
	var top2r: Array = ramp(lk["top2"])
	var pantr: Array = ramp(lk["pants"])
	var shoe: Array = ramp(lk["shoes"][0])
	var shoe2: Array = ramp(lk["shoes"][1])
	var fem: bool = lk["fem"]
	var build: int = lk["build"]
	var hip: Vector2 = P["hip"]
	var hx: int = roundi(hip.x)
	var hy: int = roundi(hip.y)
	var top: int = roundi(P["top"])
	var sx: int = roundi(P["sx"])
	var seated: bool = P["seated"]
	var st: String = lk["top"]
	var dress: bool = st == "vestido"
	var skirt: bool = dress or lk["bottom"] == "saia"
	var long_sleeve: bool = st in ["camisa", "moletom", "blazer", "suéter", "cardigã"]
	var legr: Array = pantr
	if skirt:
		legr = skin if lk["legs"] == "pele" else ramp("2a2630")
	var pantr2: Array = topr if dress else pantr
	var head: Vector2 = P["head"]
	var hc: int = roundi(head.x)
	var y0: int = roundi(head.y)
	var hp: Array = head_parts(lk, hc, y0)
	var Hmask: Dictionary = hp[0]
	var hair_front: Dictionary = hp[1]
	var hair_back: Dictionary = hp[2]
	var sd: int = seed_of(lk["id"])
	var acc: String = lk["acc"]

	if not hair_back.is_empty():
		cv.part(m_shift(hair_back, 0, int(P["hair_dy"])), hairr, "std")

	var leg: Callable = func(spec: Array, is_back: bool) -> void:
		var hj: Vector2 = spec[0]
		var ank: Vector2 = spec[2]
		var knee: Vector2 = ik(hj, ank, 7.8, 7.8, 1) if spec[1] == null else spec[1]
		var mode: String = "back" if is_back else "std"
		var thigh: Dictionary = capsule(hj, knee, 2.0 + (0.3 if build == 2 else 0.0))
		var shin: Dictionary = capsule(knee, ank, 1.6 + (0.2 if build == 2 else 0.0))
		var ax: int = roundi(ank.x)
		var ay: int = roundi(ank.y)
		if skirt and seated:
			cv.part(shin, legr, mode, not is_back)
			cv.part(thigh, legr, mode, not is_back)
		elif skirt:
			cv.part(m_or(thigh, shin), legr, mode, not is_back)
		else:
			cv.part(m_or(thigh, shin), pantr, mode, not is_back)
		var sh: Dictionary = m_or(rect(ax - 2, ay + 1, ax + 3, ay + 3), rect(ax + 4, ay + 2, ax + 4, ay + 3))
		if ay < 64:
			sh = m_or(rect(ax - 2, ay + 1, ax + 2, ay + 3), rect(ax + 3, ay + 2, ax + 3, ay + 4))
		cv.part(sh, shoe, mode, not is_back)
		var sole: Dictionary = {}
		for p in sh:
			if not sh.has(p + Vector2i(0, 1)):
				sole[p] = true
		cv.part(sole, shoe2, "back" if is_back else "flat")

	var arm: Callable = func(spec: Array, is_back: bool) -> void:
		var sh: Vector2 = spec[0]
		var hand: Vector2 = spec[2]
		var elbow: Vector2 = ik(sh, hand, 6.0, 6.2, -1) if spec[1] == null else spec[1]
		var mode: String = "back" if is_back else "std"
		var r: float = 1.5 + (0.3 if build == 2 else 0.0)
		var upper: Dictionary = capsule(sh, elbow, r + 0.2)
		var fore: Dictionary = capsule(elbow, hand, r)
		if long_sleeve:
			cv.part(m_or(upper, fore), topr, mode, not is_back)
		else:
			cv.part(fore, skin, mode, not is_back)
			cv.part(upper, topr, mode, not is_back)
		cv.part(disk(hand.x + 0.3, hand.y + 0.3, 1.5), skin, mode, not is_back)
		if not is_back and acc == "relógio" and not long_sleeve:
			var wpt: Vector2 = hand - (hand - elbow) * 0.3
			cv.put(pts([[roundi(wpt.x), roundi(wpt.y)]]), ramp("f2c94c")[1])

	arm.call(P["arms"][0], true)
	leg.call(P["legs"][0], true)
	leg.call(P["legs"][1], false)

	# quadril / saia
	var hw: int = 5 + (1 if build == 2 else 0) + (0 if build != 0 else -1)
	var hipblk: Dictionary = poly([[hx - hw, hy - 3], [hx + hw, hy - 3], [hx + hw, hy + 2], [hx - hw, hy + 2]])
	if seated:
		m_add(hipblk, rect(hx - hw, hy - 3, hx + 3, hy + 3))
	if skirt:
		var sk: Dictionary
		if seated:
			sk = poly([[hx - hw, hy - 3], [hx + hw, hy - 3], [hx + 11, hy - 1], [hx + 11, hy + 3], [hx - hw, hy + 3]])
		else:
			sk = poly([[hx - hw, hy - 3], [hx + hw, hy - 3], [hx + hw + 2, hy + 9], [hx - hw - 2, hy + 9]])
		cv.part(sk, pantr2, "std", true)
		if not dress:
			var yy: int = hy + 3 if seated else hy + 9
			cv.put(line(Vector2(hx - hw - 1, yy), Vector2(hx + hw + 1, yy)), pantr2[2])
	else:
		cv.part(hipblk, pantr, "std")
		cv.put(rect(hx + hw - 2, hy - 2, hx + hw - 2, hy - 2), pantr[2])

	# tronco
	var sw: int = 5 + (1 if build == 2 else 0) - (1 if build == 0 or fem else 0)
	var ww: int = hw if not fem else hw - 1
	var torso: Dictionary = poly([[sx - sw, top + 2], [sx - sw + 1, top], [sx + sw - 1, top], [sx + sw, top + 2],
		[hx + ww + (1 if build == 2 else 0), hy - 2], [hx + ww, hy], [hx - ww, hy], [hx - ww, hy - 2]])
	if build == 2:
		m_add(torso, ellipse(hx - 1, top + 6, hx + ww + 2, hy - 1))
	if fem:
		m_add(torso, disk(sx + sw - 0.5, top + 5, 2.0))
	if st == "moletom":
		cv.part(ellipse(sx - sw - 2, top - 3, sx - 1, top + 3), topr, "back")
	cv.part(torso, topr, "std", true)
	var T: Dictionary = torso
	if st == "blazer" or st == "cardigã":
		cv.part(m_where(T, func(x: int, y: int) -> bool: return x >= sx + sw - 3 and y >= top and y <= hy - 3), top2r, "flat")
		cv.put(line(Vector2(sx + sw - 4, top + 1), Vector2(sx + sw - 2, top + 6)), topr[3])
		if st == "blazer":
			cv.put(pts([[sx + sw - 3, top + 8], [sx + sw - 3, top + 11]]), topr[3])
	if st in ["camisa", "polo", "blusa"]:
		cv.put(pts([[sx + 1, top], [sx + 2, top], [sx + 3, top], [sx + 3, top + 1], [sx + 2, top + 1]]), topr[0] if st != "polo" else hexc("f2f2ee"))
		if st == "camisa":
			for yy in range(top + 3, hy - 2, 3):
				cv.put(pts([[sx + sw - 1, yy]]), topr[2])
	if st == "moletom":
		cv.put(line(Vector2(sx + sw - 2, top + 1), Vector2(sx + sw - 2, top + 5)), ramp("f2f2ee")[2])
		cv.put(m_where(T, func(x: int, y: int) -> bool: return y == hy - 5 and x >= sx - 2 and x <= sx + sw - 1), topr[2])
		cv.put(m_where(T, func(x: int, y: int) -> bool: return y == hy - 1), topr[2])
	if st == "suéter":
		cv.put(m_where(T, func(x: int, y: int) -> bool: return y >= hy - 1), topr[2])
		cv.put(m_where(T, func(x: int, y: int) -> bool: return y == top + 1 and absi(x - sx) <= 3), topr[2])
	if st == "camiseta" and sd % 3 == 0:
		cv.put(rect(sx, top + 4, sx + 2, top + 6), hexc(CLOTH[sd % CLOTH.size()]))
	if (st == "camisa" or st == "polo") and not dress:
		cv.put(m_where(T, func(x: int, y: int) -> bool: return y == hy - 1), mix(pantr[3], Color.BLACK, 0.3))
		cv.put(pts([[hx + ww - 2, hy - 1]]), hexc("e0b65a"))

	if acc == "avental":
		var ap: Dictionary = m_where(T, func(x: int, y: int) -> bool: return x >= sx - 1 and y >= top + 3)
		if not seated:
			m_add(ap, poly([[hx - 1, hy - 2], [hx + ww + 1, hy - 2], [hx + ww + 2, hy + 8], [hx - 1, hy + 8]]))
		cv.part(ap, ramp("f4f1ea"), "std", true)
		cv.put(line(Vector2(sx + 1, top), Vector2(sx - 1, top + 3)), ramp("f4f1ea")[2])
	if acc == "gravata":
		cv.part(m_or(rect(sx + sw - 2, top + 1, sx + sw - 1, top + 9), rect(sx + sw - 2, top + 10, sx + sw - 2, top + 10)),
			ramp("c0392b" if lk["topc"] != "7b2d3b" else "2b3c5e"), "std")
	if acc == "crachá":
		cv.put(line(Vector2(sx - 1, top + 1), Vector2(sx + 2, top + 6)), ramp("3b82f6")[2])
		cv.part(rect(sx + 2, top + 6, sx + 4, top + 9), ramp("f4f4f0"), "flat", true)
		cv.put(rect(sx + 2, top + 6, sx + 4, top + 6), hexc("3b82f6"))
	if acc == "cachecol":
		cv.part(m_or(rect(sx - 3, top - 1, sx + 3, top + 1), rect(sx + 2, top + 1, sx + 3, top + 7)), ramp(CLOTH[(sd >> 3) % CLOTH.size()]), "std", true)

	arm.call(P["arms"][1], false)

	# pescoço + cabeça
	cv.part(rect(hc - 2, y0 + 12, hc + 1, top + 1), skin, "back")
	cv.part(Hmask, skin, "std", true)
	cv.put(pts([[hc + 7, y0 + 7]]), skin[1])
	cv.put(pts([[hc + 7, y0 + 8]]), skin[2])
	cv.part(rect(hc - 2, y0 + 6, hc - 1, y0 + 8), skin, "std", true)
	cv.put(pts([[hc - 1, y0 + 7]]), skin[2])
	if acc == "brinco":
		cv.put(pts([[hc - 1, y0 + 9]]), ramp("f2c94c")[0])

	var bd: String = lk["beard"]
	if bd == "cheia" or bd == "rala":
		var b: Dictionary = m_or(m_where(Hmask, func(x: int, y: int) -> bool: return y - y0 >= 9 and x - hc >= -1),
			m_where(Hmask, func(x: int, y: int) -> bool: return (x - hc == -2 or x - hc == -1) and y - y0 >= 6))
		b = m_sub(b, pts([[hc + 4, y0 + 10], [hc + 5, y0 + 10]]))
		if bd == "cheia":
			cv.part(b, ramp(hairr[2]) if lk["hairc"] in ["loiro", "mel", "branco", "grisalho"] else hairr, "std")
		else:
			cv.put(b, mix(skin[1], hairr[1], 0.45))
	if bd == "bigode":
		cv.part(m_or(rect(hc + 3, y0 + 9, hc + 6, y0 + 9), rect(hc + 3, y0 + 10, hc + 3, y0 + 10)), hairr, "flat")
	if bd == "barbicha":
		cv.part(rect(hc + 3, y0 + 11, hc + 5, y0 + 13), hairr, "flat")

	if not hair_front.is_empty():
		var hf: Dictionary = hair_front
		var hs: String = lk["hair"]
		if hs == "raspado":
			cv.put(hf, mix(skin[2], hairr[1], 0.65))
		else:
			cv.part(hf, hairr, "std", true)
			cv.put(m_where(hf, func(x: int, y: int) -> bool: return (y - y0 == 0 or y - y0 == 1) and x - hc >= 0 and x - hc <= 2 and hf.has(Vector2i(x, y - 1))), hairr[0])
			if hs in ["black", "cacheado", "cacheado_l", "puff"]:
				cv.put(m_where(hf, func(x: int, y: int) -> bool: return posmod(x * 3 + y * 5, 7) == 0 and hf.has(Vector2i(x - 1, y)) and hf.has(Vector2i(x + 1, y)) and hf.has(Vector2i(x, y + 1)) and hf.has(Vector2i(x, y - 1))), hairr[2])
			elif hs in ["longo", "chanel", "rabo", "lateral", "curto", "pixie", "topete"]:
				cv.put(m_where(hf, func(x: int, y: int) -> bool: return absi(x - hc) == 3 and y - y0 >= 0 and y - y0 <= 2 and hf.has(Vector2i(x, y - 1))), hairr[2])

	# rosto
	var eye_c: Color = Color8(30, 24, 36)
	var ey: int = y0 + 6
	if P["blink"]:
		cv.put(rect(hc + 3, ey + 1, hc + 4, ey + 1), eye_c)
	else:
		cv.put(rect(hc + 3, ey, hc + 3, ey + 1), eye_c)
		cv.put(pts([[hc + 2, ey]]), Color8(250, 250, 250) if int(lk["skin"]) >= 4 else mix(skin[1], Color.WHITE, 0.6))
	for p in rect(hc + 2, ey - 2, hc + 4, ey - 2):
		if cv.c.has(p) and (cv.c[p] as Color) in skin:
			cv.c[p] = hairr[2] if lk["hair"] != "careca" else mix(hairr[1], skin[2], 0.3)
	if lk["old"]:
		cv.put(pts([[hc + 1, ey + 3]]), skin[2])
	var m: int = P["mouth"]
	var mc: Color = mix(skin[3], Color8(120, 30, 40), 0.5)
	if bd != "cheia":
		if m == 0:
			cv.put(rect(hc + 4, y0 + 10, hc + 5, y0 + 10), mc)
		elif m == 1:
			cv.put(rect(hc + 4, y0 + 10, hc + 5, y0 + 11), Color8(70, 20, 30))
			cv.put(pts([[hc + 4, y0 + 11]]), Color8(200, 80, 90))
		else:
			cv.put(rect(hc + 3, y0 + 10, hc + 5, y0 + 10), Color8(70, 20, 30))
			cv.put(pts([[hc + 6, y0 + 9]]), mc)
	elif m != 0:
		cv.put(rect(hc + 4, y0 + 10, hc + 5, y0 + 10 + (1 if m == 1 else 0)), Color8(60, 20, 28))
	if lk.get("blush", false) and int(lk["skin"]) < 5:
		cv.put(pts([[hc + 3, y0 + 9]]), mix(skin[1], Color8(240, 110, 120), 0.45))

	var g: String = lk["glasses"]
	if g != "":
		var fc: Color = Color8(30, 26, 40) if g != "redondo" else ramp("b07a4a")[3]
		if g == "escuro":
			cv.put(rect(hc + 2, ey - 1, hc + 5, ey + 1), Color8(24, 22, 34))
			cv.put(pts([[hc + 4, ey - 1]]), Color8(110, 120, 150))
		else:
			var lens: Dictionary = rect(hc + 2, ey - 1, hc + 5, ey + 1) if g == "quadrado" else m_or(rect(hc + 2, ey - 1, hc + 4, ey + 1), rect(hc + 5, ey, hc + 5, ey))
			var ring: Dictionary = m_sub(m_dilate(lens), lens)
			for p in lens:
				cv.c[p] = mix(cv.c.get(p, skin[1]), Color8(190, 220, 255), 0.35)
			cv.put(rect(hc + 3, ey, hc + 3, ey + 1), eye_c)
			cv.put(m_where(ring, func(x: int, y: int) -> bool: return x >= hc + 1), fc)
		cv.put(line(Vector2(hc + 1, ey), Vector2(hc - 2, ey - 1)), fc)

	if acc == "boné":
		var capc: Array = ramp(CLOTH[(sd >> 5) % CLOTH.size()])
		var cap: Dictionary = m_or(m_where(m_dilate(Hmask, true), func(x: int, y: int) -> bool: return y - y0 <= 3), rect(hc + 4, y0 + 3, hc + 9, y0 + 4))
		cv.part(cap, capc, "std", true)
		cv.put(pts([[hc, y0 - 1]]), capc[2])
	if acc == "viseira":
		cv.part(m_or(rect(hc - 5, y0 + 2, hc + 6, y0 + 3), rect(hc + 5, y0 + 3, hc + 9, y0 + 4)), topr, "std", true)
	if acc == "touca":
		var tq: Dictionary = m_or(ellipse(hc - 7, y0 - 9, hc + 6, y0 - 2), rect(hc - 5, y0 - 4, hc + 5, y0 + 3))
		m_add(tq, disk(hc - 4, y0 - 6, 3.2))
		m_add(tq, disk(hc + 3, y0 - 7, 3.2))
		cv.part(tq, ramp("f4f1ea"), "std", true)
		cv.put(line(Vector2(hc - 6, y0 + 1), Vector2(hc + 6, y0 + 1)), ramp("f4f1ea")[2])
	if acc == "fone":
		var fr: Array = ramp("2a2c33")
		var hdd: Dictionary = m_dilate(Hmask, true)
		var band: Dictionary = m_where(m_dilate(hdd), func(x: int, y: int) -> bool: return y - y0 <= 1 and absi(x - hc + 1) <= 5 and not hdd.has(Vector2i(x, y)))
		cv.part(band, fr, "flat")
		cv.part(ellipse(hc - 3, y0 + 4, hc, y0 + 9), ramp(CLOTH[(sd >> 7) % 9]), "std", true)
		cv.put(line(Vector2(hc - 2, y0 + 1), Vector2(hc - 2, y0 + 4)), fr[1])

	cv.outline()
	return cv


static func build_image(lk: Dictionary) -> Image:
	var img: Image = Image.create(CW * 8, CH * ANIMS.size(), false, Image.FORMAT_RGBA8)
	for row in ANIMS.size():
		var a: Array = ANIMS[row]
		for f in int(a[1]):
			draw_person(lk, a[0], f, a[1], a[2]).blit(img, f * CW, row * CH)
	return img
