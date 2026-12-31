class_name BodyGen
extends RefCounted
## Gerador de bonecos por peças, dentro do jogo: cada pessoa (pelo id) vira uma combinação fixa de
## pele, corpo, cabelo (corte e cor), barba, óculos, roupa, calça/saia, sapato e acessório, desenhada
## pixel a pixel nas 7 animações (walk idle talk wave type sit run). Mesmo formato de folha do pawn.gd.

const VERSION: int = 2
const CW: int = 100
const CH: int = 72
## [nome, quadros, largura, fps, sentado]
const ANIMS: Array = [["walk", 8, 56, 12.0, false], ["idle", 8, 56, 5.0, false], ["talk", 8, 56, 9.0, false], ["wave", 6, 56, 11.0, false],
	["type", 6, 100, 10.0, true], ["sit", 1, 100, 1.0, true], ["run", 8, 56, 15.0, false]]
## folha de AÇÕES (montada em segundo plano só quando a pessoa precisa)
const ACTS: Array = [["sip", 8, 56, 6.0, false], ["phone", 8, 56, 7.0, false], ["phone_look", 6, 56, 5.0, false],
	["stretch", 8, 56, 6.0, false], ["cheer", 6, 56, 10.0, false], ["clap", 4, 56, 9.0, false], ["point", 4, 56, 6.0, false],
	["carry", 8, 56, 11.0, false], ["carry_idle", 4, 56, 4.0, false], ["angry", 6, 56, 10.0, false], ["listen", 8, 56, 5.0, false],
	["laugh", 6, 56, 9.0, false], ["tap_foot", 4, 56, 7.0, false], ["watch", 6, 56, 4.0, false], ["cross", 8, 56, 4.0, false],
	["sit_idle", 8, 100, 4.0, true], ["think", 6, 100, 4.0, true], ["type_fast", 6, 100, 16.0, true], ["sip_sit", 8, 100, 6.0, true],
	["stretch_sit", 8, 100, 6.0, true], ["doze", 4, 100, 2.0, true], ["cheer_sit", 4, 100, 9.0, true], ["clap_sit", 4, 100, 9.0, true],
	["phone_sit", 8, 100, 7.0, true], ["phone_look_sit", 6, 100, 5.0, true], ["sofa", 6, 100, 3.0, true]]
## enquanto a folha de ações não fica pronta, a animação parecida da folha principal
const FALLBACK: Dictionary = {"sip": "idle", "phone": "talk", "phone_look": "idle", "stretch": "idle", "cheer": "wave", "clap": "idle",
	"point": "talk", "carry": "walk", "carry_idle": "idle", "angry": "idle", "listen": "idle", "laugh": "talk", "tap_foot": "idle",
	"watch": "idle", "cross": "idle", "sit_idle": "sit", "think": "sit", "type_fast": "type", "sip_sit": "sit", "stretch_sit": "sit",
	"doze": "sit", "cheer_sit": "type", "clap_sit": "type", "phone_sit": "sit", "phone_look_sit": "sit", "sofa": "sit"}
## jeito de andar: passada, balanço, braço, velocidade e ritmo (sem linha nova na folha)
const GAITS: Dictionary = {
	"": {"A": 5.2, "bob": 1, "arm": 4.2, "speed": 1.0, "fps": 1.0, "lean": 0},
	"velho": {"A": 3.6, "bob": 0, "arm": 2.4, "speed": 0.72, "fps": 0.8, "lean": 1},
	"apressado": {"A": 6.2, "bob": 1, "arm": 5.0, "speed": 1.25, "fps": 1.2, "lean": 1},
	"relaxado": {"A": 4.6, "bob": 1, "arm": 0.0, "speed": 0.85, "fps": 0.9, "lean": 0},
	"ansioso": {"A": 5.0, "bob": 2, "arm": 3.0, "speed": 1.1, "fps": 1.15, "lean": 0},
	"solto": {"A": 5.6, "bob": 2, "arm": 5.6, "speed": 1.0, "fps": 1.0, "lean": -1},
}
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

static var _cache: Dictionary = {}  # chave -> {"tex": ImageTexture, "meta": Dictionary, "img": Image, "lk": Dictionary}
static var _looks: Dictionary = {}
static var _ready_imgs: Dictionary = {}  # chave -> Image feita em segundo plano
static var _mx: Mutex = Mutex.new()
static var _acts: Dictionary = {}  # chave -> ImageTexture da folha de ações
static var _acts_img: Dictionary = {}  # chave -> Image pronta (segundo plano), vira textura no fio principal
static var _acts_asked: Dictionary = {}  # chave -> true (já pediu)
static var _metas: Dictionary = {}  # jeito de andar -> meta
static var _face_cache: Dictionary = {}
## expressão atual de cada pessoa (o Pawn grava; o retrato da conversa lê)
static var faces: Dictionary = {}
## para a vitrine/testes: força a estação ("", "verao", "inverno", "natal", "sexta")
static var season_override: String = ""
## testes: monta a folha de ações no fio principal (sem segundo plano)
static var sync_build: bool = false
## tarefas de segundo plano ainda não esperadas (só o fio principal mexe)
static var _tasks: Array = []


## Pessoa do jogo pelo id (G.person dá mulher, idade e cargo). Clientes da rua: id "cliente_N".
static func for_person(key: String) -> Dictionary:
	if key == "player" or key == "me" or key == "":
		return sheet("player", {})
	if key.begins_with("cliente"):
		return sheet(key, {})
	return sheet(key, G.person(key))


static func _info(key: String) -> Dictionary:
	if key == "player" or key == "me" or key == "" or key.begins_with("cliente"):
		return {}
	return G.person(key)


## Monta folhas em segundo plano (clientes que ainda vão aparecer).
static func warm(keys: Array) -> void:
	_prune()
	for k in keys:
		if _cache.has(_ck(k)):
			continue
		var lk: Dictionary = look_for(k, _info(k))
		var ck: String = _ck(k)
		_tasks.append(WorkerThreadPool.add_task(func() -> void:
			var img: Image = build_image(lk)
			_mx.lock()
			_ready_imgs[ck] = img
			_mx.unlock()))


static func is_ready(key: String) -> bool:
	_mx.lock()
	var r: bool = _cache.has(_ck(key)) or _ready_imgs.has(_ck(key))
	_mx.unlock()
	return r


## chave do cache: pessoa + estação (a roupa muda com a data)
static func _ck(key: String) -> String:
	if key == "me" or key == "":
		key = "player"
	return key + "|" + season_tag()


## Esquece o visual guardado (o criador de personagem chama para "player").
static func forget(key: String) -> void:
	for d in [_cache, _looks, _acts, _acts_asked]:
		for k in (d as Dictionary).keys():
			if str(k).get_slice("|", 0) == key:
				(d as Dictionary).erase(k)
	_face_cache.clear()


# ------------------------------------------------------------------ entrada

## Folha pronta (textura + meta) da pessoa. A chave é o id da pessoa (único por empresa).
static func sheet(key: String, info: Dictionary = {}) -> Dictionary:
	var ck: String = _ck(key)
	if _cache.has(ck):
		return _cache[ck]
	var lk: Dictionary = look_for(key, info)
	var img: Image = null
	_mx.lock()
	if _ready_imgs.has(ck):
		img = _ready_imgs[ck]
		_ready_imgs.erase(ck)
	_mx.unlock()
	var path: String = _path(key, lk, "")
	if img == null and FileAccess.file_exists(path):
		img = Image.load_from_file(path)
	if img == null:
		img = build_image(lk)
	if not key.begins_with("cliente") and not FileAccess.file_exists(path):
		DirAccess.make_dir_recursive_absolute("user://corpos")
		img.save_png(path)
	var out: Dictionary = {"tex": ImageTexture.create_from_image(img), "meta": sheet_meta(lk), "img": img, "lk": lk, "key": key}
	_cache[ck] = out
	return out


static func _path(key: String, lk: Dictionary, kind: String) -> String:
	return "user://corpos/v%d_%s%s_%d.png" % [VERSION, kind, _safe(key), abs(hash(JSON.stringify(lk))) % 100000]


## Pede a folha de AÇÕES da pessoa (segundo plano; disco primeiro). Devolve a textura se já estiver pronta.
static func acts_tex(key: String) -> Texture2D:
	var ck: String = _ck(key)
	if _acts.has(ck):
		return _acts[ck]
	_mx.lock()
	var img: Image = _acts_img.get(ck, null)
	if img != null:
		_acts_img.erase(ck)
	_mx.unlock()
	if img != null:
		var tex: ImageTexture = ImageTexture.create_from_image(img)
		_acts[ck] = tex
		return tex
	if not _acts_asked.has(ck):
		_acts_asked[ck] = true
		var lk: Dictionary = look_for(key, _info(key))
		var path: String = _path(key, lk, "acts_")
		var keep: bool = not key.begins_with("cliente")
		if sync_build:
			var ims: Image = build_image(lk, ACTS)
			var tx: ImageTexture = ImageTexture.create_from_image(ims)
			_acts[ck] = tx
			return tx
		_prune()
		_tasks.append(WorkerThreadPool.add_task(func() -> void:
			var im: Image = null
			if FileAccess.file_exists(path):
				im = Image.load_from_file(path)
			if im == null:
				im = build_image(lk, ACTS)
				if keep:
					DirAccess.make_dir_recursive_absolute("user://corpos")
					im.save_png(path)
			_mx.lock()
			_acts_img[ck] = im
			_mx.unlock(), false, "corpo " + key))
	return null


## Libera as tarefas que já acabaram (o Godot pede que toda tarefa seja esperada).
static func _prune() -> void:
	var left: Array = []
	for i in _tasks.size():
		var id: int = int(_tasks[i])
		if WorkerThreadPool.is_task_completed(id):
			WorkerThreadPool.wait_for_task_completion(id)
		else:
			left.append(id)
	_tasks = left


## Espera todas as tarefas de segundo plano (chamar antes de fechar o jogo).
static func drain() -> void:
	for i in _tasks.size():
		WorkerThreadPool.wait_for_task_completion(int(_tasks[i]))
	_tasks.clear()


## Meta das duas folhas: linha, quadros, largura, fps, sentado, folha e âncoras por quadro
## (cabeça = canto de cima/centro do rosto: hc, y0; mão = mão da frente; lift = pulo; face = dá para pôr expressão).
static func sheet_meta(lk: Dictionary = {}) -> Dictionary:
	var gait: String = str(lk.get("gait", ""))
	if _metas.has(gait):
		return _metas[gait]
	var anims: Dictionary = {}
	for pair in [[ANIMS, "main"], [ACTS, "acts"]]:
		var list: Array = pair[0]
		for row in list.size():
			var a: Array = list[row]
			var heads: Array = []
			var hands: Array = []
			var lifts: Array = []
			var facef: Array = []
			for f in int(a[1]):
				var P: Dictionary = pose(a[0], f, int(a[1]), gait)
				heads.append(Vector2(roundi((P["head"] as Vector2).x), roundi((P["head"] as Vector2).y)))
				var hand: Vector2 = P["arms"][1][2]
				hands.append(Vector2(roundi(hand.x), roundi(hand.y)))
				lifts.append(maxf(0.0, 50.0 - float(P["hip"].y)) if not bool(P["seated"]) else 0.0)
				# 0 = sem expressão, 1 = olhos e boca, 2 = só olhos (boca ocupada)
				var fc: int = 1
				if str(P.get("eyes", "")) != "" or bool(P["blink"]) or int(P["mouth"]) >= 3:
					fc = 0
				elif int(P["mouth"]) != 0:
					fc = 2
				if bool(P.get("arm_late", false)) and fc == 1:
					fc = 2
				facef.append(fc)
			anims[a[0]] = {"row": row, "n": a[1], "w": a[2], "h": CH, "fps": a[3], "seated": a[4], "sheet": pair[1],
				"head": heads, "hand": hands, "lift": lifts, "face": facef}
	var g: Dictionary = GAITS.get(gait, GAITS[""])
	var out: Dictionary = {"cw": CW, "ch": CH, "anims": anims, "speed": float(g["speed"]), "walk_fps": float(g["fps"])}
	_metas[gait] = out
	return out


static func _safe(s: String) -> String:
	var o: String = ""
	for ch in s:
		o += ch if (ch >= "a" and ch <= "z") or (ch >= "0" and ch <= "9") or ch == "_" else "_"
	return o


static func seed_of(s: String) -> int:
	return int(("0x" + s.md5_text().substr(0, 12)).hex_to_int())


## Estação pela data do jogo (Life): verao (dez/jan), inverno (jun/jul), natal (1 a 25/12), sexta (casual).
static func season_tag() -> String:
	if season_override != "":
		return season_override
	var life: Node = Engine.get_main_loop().root.get_node_or_null("Life") if Engine.get_main_loop() is SceneTree else null
	if life == null:
		return ""
	var dd: Dictionary = life.call("date_dict")
	var m: int = int(dd.get("month", 1))
	var d: int = int(dd.get("day", 1))
	var parts: Array = []
	if m == 12 or m == 1 or m == 2:
		parts.append("verao")
	elif m == 6 or m == 7 or m == 8:
		parts.append("inverno")
	if m == 12 and d <= 25:
		parts.append("natal")
	if int(life.call("weekday")) == 4:
		parts.append("sexta")
	return "+".join(parts)


## Monta as peças da pessoa: sorteio fixo pelo id + o que se sabe dela (mulher, idade, cargo).
static func look_for(key: String, info: Dictionary = {}) -> Dictionary:
	if key == "me" or key == "":
		key = "player"
	var ck: String = _ck(key)
	if _looks.has(ck):
		return _looks[ck]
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
		"gait": "",
		"hat": "",
	}
	if fem and lk["acc"] == "gravata":
		lk["acc"] = "brinco"
	# o cargo puxa a roupa
	var boss: bool = false
	if role.contains("padeir") or role.contains("confeit") or role.contains("cozinh") or role.contains("chape"):
		lk["acc"] = "touca" if rng.randf() < 0.6 else "avental"
		lk["top"] = "camiseta"
		lk["topc"] = "f2f2ee"
	elif role.contains("diretor") or role.contains("gerente") or role.contains("dono") or role.contains("dona") or role.contains("chefe") or role.contains("advog"):
		lk["top"] = "blazer"
		boss = true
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
	# jeito de andar: idade e jeito da pessoa
	var tr: String = str(info.get("trait", ""))
	if old:
		lk["gait"] = "velho"
	elif tr == "ansioso" or tr == "cafeinado":
		lk["gait"] = "apressado" if tr == "cafeinado" else "ansioso"
	elif tr == "festeiro" or tr == "piadista":
		lk["gait"] = "solto"
	elif tr == "mentor" or tr == "fofoqueiro":
		lk["gait"] = "relaxado"
	elif tr == "" and not key.begins_with("player"):
		lk["gait"] = _pick(rng, ["", "", "relaxado", "apressado", "solto"])
	if named != "":
		for k in OVERRIDE[named]:
			lk[k] = OVERRIDE[named][k]
	if key == "player":
		var saved: Variant = G.save.get("player_look", null) if G.save is Dictionary else null
		if saved is Dictionary:
			for k in (saved as Dictionary):
				if lk.has(k):
					lk[k] = saved[k]
	else:
		_dress_for_date(lk, rng, boss)
	_looks[ck] = lk
	return lk


## Roupa pela data do Life: calor = camiseta, frio = casaco/cachecol, Natal = gorro (1 em 4), sexta = casual.
static func _dress_for_date(lk: Dictionary, rng: RandomNumberGenerator, boss: bool) -> void:
	var tag: String = season_tag()
	var r1: float = rng.randf()
	var r2: float = rng.randf()
	var r3: float = rng.randf()
	var work_hat: bool = lk["acc"] in ["touca", "boné", "viseira"]
	if tag.contains("verao") and not boss:
		if lk["top"] in ["moletom", "suéter", "cardigã", "casaco"]:
			lk["top"] = "blusa" if lk["fem"] else ("camiseta" if r1 < 0.6 else "polo")
		if lk["acc"] == "cachecol":
			lk["acc"] = ""
	if tag.contains("inverno"):
		if lk["top"] in ["camiseta", "polo", "blusa"] and r1 < 0.6:
			lk["top"] = "casaco"
		if lk["acc"] == "" and r2 < 0.35:
			lk["acc"] = "cachecol"
	if tag.contains("natal") and r3 < 0.25 and not work_hat:
		lk["hat"] = "natal"
	if tag.contains("sexta") and not boss and r2 >= 0.35:
		if lk["top"] == "blazer":
			lk["top"] = "polo"
		if lk["acc"] == "gravata":
			lk["acc"] = ""
		if lk["top"] in ["camisa", "camiseta"] and r1 < 0.5:
			lk["top"] = "camiseta"
			lk["team"] = true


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
## Campos extras do P: arm_late (braço da frente por cima da cabeça), eyes (closed/down/up/happy/wide),
## brow (bravo/triste/alto), point (dedo), wrist (relógio no pulso), mouth 3 = bocejo, 4 = cara feia, 5 = sorriso fechado.
static func pose(anim: String, f: int, n: int, gait: String = "") -> Dictionary:
	if _is_act(anim):
		return pose_act(anim, f, n, gait)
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
		return _walk_pose(f, n, gait)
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
		var g2: int = [0, 1, 2, 3, 3, 2, 1, 0][f]
		var sh2: Vector2 = Vector2(sx2 + 1, top2 + 3)
		arms2[1] = [sh2, sh2 + Vector2(1, 6), Vector2(sh2.x + 3 + g2, sh2.y + 9 - g2 * 1.2)]
		head = Vector2(head.x, head.y + (1 if f == 2 or f == 5 else 0) - breath)
	if anim == "wave":
		P["mouth"] = 2
		var w: int = [0, 2, 4, 3, 1, -1][f]
		var sh3: Vector2 = Vector2(sx2 + 1, top2 + 3)
		var elbow2: Vector2 = Vector2(sh3.x + 5, sh3.y - 8)
		arms2[1] = [sh3, elbow2, Vector2(elbow2.x + 1 + w * 0.9, elbow2.y - 9 + absi(w - 2) * 0.4)]
	P.merge({"hip": Vector2(hx2, hy2), "top": top2, "sx": sx2, "legs": legs2, "arms": arms2, "head": head}, true)
	return P


static func _walk_pose(f: int, n: int, gait: String) -> Dictionary:
	var P: Dictionary = {"mouth": 0, "blink": false, "seated": false, "lean": 0, "hair_dy": 0}
	var cx: float = 28.0
	var ph: float = TAU * f / n
	var g: Dictionary = GAITS.get(gait, GAITS[""])
	var A: float = float(g["A"])
	var bob: int = -int(g["bob"]) if absf(cos(ph)) < 0.5 else 0
	if int(g["bob"]) >= 2 and absf(cos(ph)) >= 0.5 and absf(cos(ph)) < 0.8:
		bob = -1
	var hx: float = cx
	var hy: float = 50 + bob
	var legs: Array = []
	for k in 2:
		var off: float = PI if k == 0 else 0.0
		var s: float = sin(ph + off)
		var lift: float = (2.6 if gait != "velho" else 1.6) * maxf(0.0, -s)
		legs.append([Vector2(hx + (1 if k else -1), hy + 1), null, Vector2(hx + A * cos(ph + off), 65 - lift)])
	var top: float = 36 + bob
	var sx: float = hx + 1 + int(g["lean"])
	var arms: Array = []
	for k in 2:
		var c: float = cos(ph + (0.0 if k == 0 else PI))
		var sh: Vector2 = Vector2(sx + (1 if k else -1), top + 3)
		if gait == "relaxado":
			# mãos no bolso: braço colado, mão no quadril
			arms.append([sh, null, Vector2(sh.x + (0.5 if k else -0.5), top + 11.5)])
		else:
			var aw: float = float(g["arm"])
			arms.append([sh, null, Vector2(sh.x + aw * c, top + 13.5 - absf(c) * 1.2)])
	P.merge({"hip": Vector2(hx, hy), "top": top, "sx": sx, "legs": legs, "arms": arms, "head": Vector2(sx + 1 + (1 if gait == "velho" else 0), top - 15 + (1 if gait == "velho" else 0))}, true)
	P["hair_dy"] = 0 if bob else 1
	return P


## (sem `for` em constante: este código roda em segundo plano, e iterar constante em várias threads quebra)
static func _is_act(anim: String) -> bool:
	match anim:
		"sip", "phone", "phone_look", "stretch", "cheer", "clap", "point", "carry", "carry_idle", "angry", "listen", "laugh", \
		"tap_foot", "watch", "cross", "sit_idle", "think", "type_fast", "sip_sit", "stretch_sit", "doze", "cheer_sit", "clap_sit", \
		"phone_sit", "phone_look_sit", "sofa":
			return true
	return false


# ------------------------------------------------------------------ poses das ações

## Em pé, respirando: base das ações.
static func _stand(breath: int) -> Dictionary:
	var hx: float = 28.0
	var hy: float = 50.0
	var top: float = 36 + breath
	var sx: float = hx + 1
	return {"mouth": 0, "blink": false, "seated": false, "lean": 0, "hair_dy": 0, "hip": Vector2(hx, hy), "top": top, "sx": sx,
		"legs": [[Vector2(hx - 1, hy + 1), null, Vector2(hx - 2, 65)], [Vector2(hx + 1, hy + 1), null, Vector2(hx + 3, 65)]],
		"arms": [[Vector2(sx - 1, top + 3), null, Vector2(sx - 1, top + 13)], [Vector2(sx + 1, top + 3), null, Vector2(sx + 1.5, top + 13)]],
		"head": Vector2(sx + 1, top - 15)}


## Sentado na cadeira: base das ações sentadas (braços apoiados na mesa).
static func _seat(bob: int) -> Dictionary:
	var hx: float = 60.0
	var hy: float = 53.0
	var top: float = 39 + bob
	var sx: float = hx + 1
	return {"mouth": 0, "blink": false, "seated": true, "lean": 0, "hair_dy": 0, "hip": Vector2(hx, hy), "top": top, "sx": sx,
		"legs": [[Vector2(hx - 1, hy + 1), Vector2(hx + 8, hy + 1), Vector2(hx + 9, 65)], [Vector2(hx + 1, hy + 1), Vector2(hx + 10, hy + 1), Vector2(hx + 11, 65)]],
		"arms": [[Vector2(sx - 1, top + 3), Vector2(sx + 1, top + 10), Vector2(sx + 7, 51)], [Vector2(sx + 1, top + 3), Vector2(sx + 2, top + 10), Vector2(sx + 8, 51)]],
		"head": Vector2(sx + 1, top - 15)}


static func _shf(P: Dictionary, i: int) -> Vector2:
	## ombro: 0 = de trás, 1 = da frente
	return Vector2(float(P["sx"]) + (1.0 if i == 1 else -1.0), float(P["top"]) + 3.0)


static func _set_arm(P: Dictionary, i: int, hand: Vector2, elbow: Variant = null) -> void:
	P["arms"][i] = [_shf(P, i), elbow, hand]


static func _breath8(f: int) -> int:
	return [0, 0, 0, 1, 1, 1, 1, 0][f % 8]


static func pose_act(anim: String, f: int, n: int, gait: String = "") -> Dictionary:
	var seat: bool = anim.ends_with("_sit") or anim in ["sit_idle", "think", "type_fast", "doze", "sofa"]
	var base: String = anim.trim_suffix("_sit")
	var P: Dictionary = _seat(_breath8(f) if n == 8 else 0) if seat else _stand(_breath8(f) if n == 8 else 0)
	var head: Vector2 = P["head"]
	var sx: float = P["sx"]
	var top: float = P["top"]
	var hc: float = head.x
	var y0: float = head.y
	match base:
		"sip":
			# leva a xícara à boca e volta (gole nos quadros 3-4)
			var rest: Vector2 = Vector2(sx + (6.0 if seat else 5.0), top + 9.0)
			var mouth_at: Vector2 = Vector2(hc + 4.0, y0 + 13.0)
			var k: float = [0.0, 0.3, 0.75, 1.0, 1.0, 0.65, 0.25, 0.0][f]
			var hand: Vector2 = rest.lerp(mouth_at, k).round()
			_set_arm(P, 1, hand, null)
			P["arm_late"] = k > 0.5
			if f == 3 or f == 4:
				P["eyes"] = "closed"
				P["head"] = head + Vector2(-1, 0)
		"phone":
			var hand2: Vector2 = Vector2(hc - 1.0, y0 + 11.0)
			_set_arm(P, 1, hand2, Vector2(sx + 6.0, top + 6.0))
			P["arm_late"] = true
			P["mouth"] = [0, 1, 0, 1, 1, 0, 0, 1][f]
			P["head"] = head + Vector2(0, 1 if f == 2 or f == 6 else 0)
			P["blink"] = f == 5
		"phone_look":
			var th: int = [0, 0, 1, 0, 1, 0][f]
			_set_arm(P, 1, Vector2(sx + 7.0, top + 7.0 + th))
			_set_arm(P, 0, Vector2(sx + 5.0, top + 8.0))
			P["eyes"] = "down"
			P["head"] = head + Vector2(1, 1)
			P["blink"] = false
		"stretch":
			var k2: float = [0.0, 0.45, 1.0, 1.0, 1.0, 1.0, 0.45, 0.0][f]
			var up: int = 1 if k2 >= 1.0 else 0
			P["top"] = top - up
			P["head"] = head + Vector2(0, -up)
			var sway: float = [0.0, 0.0, 0.0, 1.0, 1.0, 0.0, 0.0, 0.0][f]
			var hb: Vector2 = Vector2(sx - 1.0, top + 13.0)
			var hf: Vector2 = Vector2(sx + 1.5, top + 13.0)
			if k2 > 0.0 and k2 < 1.0:
				hb = Vector2(sx - 6.0, top + 1.0)
				hf = Vector2(sx + 8.0, top + 0.0)
			elif k2 >= 1.0:
				hb = Vector2(sx - 8.0 - sway, top - 9.0)
				hf = Vector2(sx + 9.0 + sway, top - 11.0)
			_set_arm(P, 0, hb, Vector2(sx - 6.0, top - 2.0) if k2 >= 1.0 else null)
			_set_arm(P, 1, hf, Vector2(sx + 6.0, top - 3.0) if k2 >= 1.0 else null)
			if k2 >= 1.0:
				P["mouth"] = 3 if f == 3 or f == 4 else 0
				P["eyes"] = "closed" if f >= 3 and f <= 4 else ""
		"cheer":
			if seat:
				var b: int = [0, -1, 0, -1][f]
				P["top"] = top + b
				P["head"] = head + Vector2(0, b)
				top += b
				var up2: float = 1.0 if f % 2 == 1 else 0.0
				_set_arm(P, 0, Vector2(sx - 8.0, top - 8.0 - up2), Vector2(sx - 5.0, top - 1.0))
				_set_arm(P, 1, Vector2(sx + 9.0, top - 10.0 - up2), Vector2(sx + 6.0, top - 2.0))
				P["mouth"] = 2
				P["eyes"] = "happy"
			else:
				# agacha, pula, no ar, cai e assenta
				var dy: int = [2, -2, -4, -5, -1, 1][f]
				var feet: int = [65, 63, 61, 60, 65, 65][f]
				var hx: float = 28.0
				var hy: float = 50.0 + dy
				P["hip"] = Vector2(hx, hy)
				P["top"] = 36.0 + dy + (1 if f == 5 else 0)
				top = P["top"]
				var fx: Array = [[-2, 3], [-2, 3], [-3, 2], [-3, 1], [-2, 3], [-2, 3]][f]
				P["legs"] = [[Vector2(hx - 1, hy + 1), null, Vector2(hx + fx[0], feet)], [Vector2(hx + 1, hy + 1), null, Vector2(hx + fx[1], feet)]]
				P["head"] = Vector2(sx + 1, top - 15)
				var armk: float = [0.0, 0.6, 1.0, 1.0, 1.0, 0.85][f]
				if armk <= 0.0:
					_set_arm(P, 0, Vector2(sx - 3.0, top + 11.0))
					_set_arm(P, 1, Vector2(sx + 1.0, top + 12.0))
				elif armk < 0.8:
					_set_arm(P, 0, Vector2(sx - 6.0, top + 1.0))
					_set_arm(P, 1, Vector2(sx + 8.0, top + 0.0))
				else:
					_set_arm(P, 0, Vector2(sx - 8.0, top - 8.0), Vector2(sx - 5.0, top - 1.0))
					_set_arm(P, 1, Vector2(sx + 9.0, top - 10.0), Vector2(sx + 6.0, top - 2.0))
				P["mouth"] = 2 if f >= 1 else 0
				P["eyes"] = "happy" if f >= 2 and f <= 4 else ""
		"clap":
			var together: bool = f % 2 == 1
			var yy: float = top + (7.0 if seat else 7.0) - (1.0 if f == 3 else 0.0)
			_set_arm(P, 0, Vector2(sx + (6.0 if together else 4.0), yy + 1.0))
			_set_arm(P, 1, Vector2(sx + (7.0 if together else 9.0), yy))
			P["mouth"] = 2
			P["eyes"] = "happy" if together else ""
		"point":
			var bob2: float = [0.0, 1.0, 0.0, 1.0][f]
			_set_arm(P, 1, Vector2(sx + 12.0 + bob2, top + 5.0), Vector2(sx + 6.0, top + 5.0))
			_set_arm(P, 0, Vector2(sx - 2.0, top + 12.0), Vector2(sx - 5.0, top + 8.0))
			P["point"] = true
			P["mouth"] = [1, 0, 1, 0][f]
		"carry", "carry_idle":
			if base == "carry":
				var W: Dictionary = _walk_pose(f, n, gait)
				P["hip"] = W["hip"]
				P["legs"] = W["legs"]
				P["top"] = W["top"]
				P["hair_dy"] = W["hair_dy"]
				top = P["top"]
			else:
				var br: int = [0, 0, 1, 1][f]
				P["top"] = 36.0 + br
				top = P["top"]
			P["sx"] = 29.0
			sx = 29.0
			P["head"] = Vector2(sx, top - 15)
			_set_arm(P, 0, Vector2(sx + 4.0, top + 10.0))
			_set_arm(P, 1, Vector2(sx + 8.0, top + 10.0), Vector2(sx + 3.0, top + 9.0))
		"angry":
			var sh: int = [0, 1, 0, -1, 0, 1][f]
			P["sx"] = sx + sh
			sx += sh
			P["top"] = top - 1
			top -= 1
			P["head"] = Vector2(sx + 1, top - 15)
			_set_arm(P, 0, Vector2(sx - 3.0, top + 12.0))
			_set_arm(P, 1, Vector2(sx + 3.0, top + 12.0))
			if f == 2:
				P["legs"][1] = [Vector2(29, 51), null, Vector2(32, 62)]
			P["mouth"] = 4
			P["brow"] = "bravo"
		"listen":
			P["hip"] = Vector2(29, 50)
			P["legs"] = [[Vector2(28, 51), null, Vector2(27, 65)], [Vector2(30, 51), null, Vector2(33, 65)]]
			var nod: int = 1 if f == 2 or f == 6 else 0
			P["head"] = head + Vector2(0, nod)
			_set_arm(P, 1, Vector2(sx + 2.5, top + 12.0))
			P["blink"] = f == 4
		"laugh":
			var bounce: int = [0, -1, 0, -1, 0, 0][f]
			P["top"] = top + bounce
			top += bounce
			P["head"] = Vector2(sx, top - 16) if f >= 1 and f <= 4 else Vector2(sx + 1, top - 15)
			_set_arm(P, 1, Vector2(sx + 4.0, top + 10.0))
			P["mouth"] = 2 if f % 2 == 1 else 1
			P["eyes"] = "happy"
		"tap_foot":
			var lift: int = [0, 2, 1, 0][f]
			P["legs"][1] = [Vector2(29, 51), null, Vector2(31 + (1 if lift > 0 else 0), 65 - lift)]
			_set_arm(P, 1, Vector2(sx + 2.0, top + 11.0), Vector2(sx + 5.0, top + 7.0))
			P["eyes"] = "up" if f >= 2 else ""
		"watch":
			var k3: float = [0.4, 1.0, 1.0, 1.0, 1.0, 0.4][f]
			var hw2: Vector2 = Vector2(sx + 1.5, top + 13.0).lerp(Vector2(sx + 7.0, top + 6.0), k3).round()
			_set_arm(P, 1, hw2, Vector2(sx + 3.0, top + 9.0) if k3 >= 1.0 else null)
			P["wrist"] = hw2 + Vector2(-2, 0)
			if k3 >= 1.0:
				P["eyes"] = "down"
				P["head"] = head + Vector2(1, 1)
			P["blink"] = false
		"cross":
			_set_arm(P, 1, Vector2(sx - 2.0, top + 8.0), Vector2(sx + 4.0, top + 9.0))
			_set_arm(P, 0, Vector2(sx + 5.0, top + 7.0), Vector2(sx + 1.0, top + 9.0))
			P["blink"] = f == 6
		"sit_idle":
			P["blink"] = f == 2
			if f == 5 or f == 6:
				P["eyes"] = "back"
			if f == 7:
				P["top"] = top - 1
				P["head"] = head + Vector2(0, -1)
		"think":
			var tap2: int = 1 if f == 2 or f == 4 else 0
			_set_arm(P, 1, Vector2(hc + 4.0, y0 + 14.0 - tap2), Vector2(sx + 6.0, top + 11.0))
			P["arm_late"] = true
			P["eyes"] = "up"
			P["head"] = head + Vector2(0, -0.0)
		"type_fast":
			var tap3: Array = [[0, 2], [2, 0], [0, 1], [2, 0], [0, 2], [1, 0]][f]
			var b3: int = [0, 1, 0, 1, 0, 1][f]
			P["top"] = top + 1 + b3
			top = P["top"]
			P["head"] = Vector2(sx + 2, top - 15)
			P["arms"] = [[_shf(P, 0), Vector2(sx + 1, top + 9), Vector2(sx + 10, 47 + tap3[0])],
				[_shf(P, 1), Vector2(sx + 3, top + 9), Vector2(sx + 12, 47 + tap3[1])]]
			P["brow"] = "bravo"
			P["mouth"] = 4 if f % 3 == 0 else 0
		"doze":
			# cabeça nos braços em cima da mesa, costas sobem e descem
			var br2: int = [0, 0, 1, 1][f]
			P["sx"] = 67.0
			sx = 67.0
			P["top"] = 43.0 + br2
			top = P["top"]
			P["arms"] = [[_shf(P, 0), Vector2(sx + 1, top + 6), Vector2(sx + 8, 48)],
				[_shf(P, 1), Vector2(sx + 3, top + 6), Vector2(sx + 10, 48)]]
			P["head"] = Vector2(sx + 4, top - 9 + br2 * 0)
			P["eyes"] = "closed"
		"sofa":
			# afundado no sofá, perna cruzada, braço no encosto
			P["sx"] = 58.0
			sx = 58.0
			P["top"] = 40.0 + [0, 0, 1, 1, 1, 0][f]
			top = P["top"]
			P["head"] = Vector2(sx + 1, top - 15)
			P["legs"] = [[Vector2(59, 54), Vector2(68, 54), Vector2(69, 65)], [Vector2(61, 54), Vector2(69, 52), Vector2(74, 57)]]
			_set_arm(P, 0, Vector2(sx - 8.0, top + 1.0), Vector2(sx - 5.0, top + 6.0))
			_set_arm(P, 1, Vector2(sx + 7.0, top + 13.0))
			P["blink"] = f == 4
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
			for i in 4:
				var u: int = -5 + i * 3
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
	var P: Dictionary = pose(anim, f, n, str(lk.get("gait", "")))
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
	var long_sleeve: bool = st in ["camisa", "moletom", "blazer", "suéter", "cardigã", "casaco"]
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
		if not is_back and P.has("wrist"):
			var wp: Vector2 = P["wrist"]
			cv.put(pts([[roundi(wp.x), roundi(wp.y)], [roundi(wp.x), roundi(wp.y) + 1]]), Color8(40, 36, 50))
			cv.put(pts([[roundi(wp.x), roundi(wp.y) - 1]]), ramp("f2c94c")[1])
		if not is_back and P.get("point", false):
			cv.part(rect(hand.x + 2, hand.y, hand.x + 3, hand.y), skin, "flat")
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
	if st == "casaco":
		cv.put(line(Vector2(sx + sw - 2, top + 2), Vector2(sx + sw - 2, hy - 1)), topr[3])
		cv.put(pts([[sx + sw - 3, top], [sx + sw - 2, top], [sx + sw - 1, top + 1]]), topr[0])
		cv.put(pts([[sx + sw - 3, hy - 4], [sx + sw - 4, hy - 4]]), topr[2])
		cv.put(m_where(T, func(x: int, y: int) -> bool: return y == hy - 1), topr[2])
	if st == "camiseta" and lk.get("team", false):
		var tc: Array = ramp(CLOTH[(sd >> 9) % CLOTH.size()])
		cv.put(m_where(T, func(x: int, y: int) -> bool: return y >= top + 5 and y <= top + 6), tc[1])
		cv.put(pts([[sx + 1, top + 2], [sx + 2, top + 2]]), tc[2])
	elif st == "camiseta" and sd % 3 == 0:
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

	var late: bool = P.get("arm_late", false)
	if not late:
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
	var ey: int = y0 + 6
	var eye_c: Color = Color8(30, 24, 36)
	draw_face(cv, lk, hc, y0, str(P.get("eyes", "")), str(P.get("brow", "")), int(P["mouth"]), bool(P["blink"]), skin, hairr)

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

	if late:
		arm.call(P["arms"][1], false)
	if str(lk.get("hat", "")) == "natal":
		var red: Array = ramp("d23a3a")
		var cone: Dictionary = poly([[hc - 6, y0 + 1], [hc + 6, y0 + 1], [hc + 2, y0 - 6], [hc - 6, y0 - 7], [hc - 9, y0 - 3]])
		cv.part(cone, red, "std", true)
		cv.part(m_or(rect(hc - 7, y0 + 1, hc + 6, y0 + 2), rect(hc - 6, y0, hc + 5, y0)), ramp("f4f1ea"), "std")
		cv.part(disk(hc - 9, y0 - 3, 1.6), ramp("f4f1ea"), "std")
	cv.outline()
	return cv


static func build_image(lk: Dictionary, list: Array = ANIMS) -> Image:
	var img: Image = Image.create(CW * 8, CH * list.size(), false, Image.FORMAT_RGBA8)
	for row in list.size():
		var a: Array = list[row]
		for f in int(a[1]):
			draw_person(lk, a[0], f, a[1], a[2]).blit(img, f * CW, row * CH)
	return img


## Olhos, sobrancelha e boca. eyes: "" normal, closed, down, up, back, happy, wide, tired.
## brow: "" normal, bravo, triste, alto. mouth: 0 fechada, 1 aberta, 2 sorriso aberto, 3 bocejo, 4 cara feia,
## 5 sorriso fechado, 6 triste, 7 "o".
static func draw_face(cv: Canvas, lk: Dictionary, hc: int, y0: int, eyes: String, brow: String, m: int, blink: bool, skin: Array, hairr: Array) -> void:
	var eye_c: Color = Color8(30, 24, 36)
	var white: Color = Color8(250, 250, 250) if int(lk["skin"]) >= 4 else mix(skin[1], Color.WHITE, 0.6)
	var ey: int = y0 + 6
	if blink or eyes == "closed":
		cv.put(rect(hc + 3, ey + 1, hc + 4, ey + 1), eye_c)
	elif eyes == "happy":
		cv.put(pts([[hc + 2, ey + 1], [hc + 3, ey], [hc + 4, ey + 1]]), eye_c)
	elif eyes == "tired":
		cv.put(rect(hc + 3, ey + 1, hc + 4, ey + 1), eye_c)
		cv.put(rect(hc + 3, ey, hc + 4, ey), skin[2])
		cv.put(rect(hc + 2, ey + 2, hc + 3, ey + 2), mix(skin[2], Color8(110, 80, 140), 0.35))
	elif eyes == "wide":
		cv.put(rect(hc + 3, ey - 1, hc + 3, ey + 1), eye_c)
		cv.put(rect(hc + 2, ey - 1, hc + 2, ey), white)
		cv.put(pts([[hc + 4, ey - 1]]), white)
	else:
		var dy: int = 1 if eyes == "down" else (-1 if eyes == "up" else 0)
		var dx: int = -1 if eyes == "back" else 0
		cv.put(rect(hc + 3 + dx, ey + dy, hc + 3 + dx, ey + 1 + dy), eye_c)
		cv.put(pts([[hc + 2 + dx + (2 if eyes == "back" else 0), ey + dy]]), white)
	var bc: Color = hairr[2] if lk["hair"] != "careca" else mix(hairr[1], skin[2], 0.3)
	for i in 3:
		var by: int = ey - 2
		match brow:
			"bravo":
				by = ey - 3 + i
			"triste":
				by = ey - 1 - i
			"alto":
				by = ey - 3
		var p: Vector2i = Vector2i(hc + 2 + i, by)
		if cv.c.has(p) and _is_skin(cv.c[p], skin):
			cv.c[p] = bc
	if lk["old"]:
		cv.put(pts([[hc + 1, ey + 3]]), skin[2])
	var mc: Color = mix(skin[3], Color8(120, 30, 40), 0.5)
	var dark: Color = Color8(70, 20, 30)
	var red: Color = Color8(200, 80, 90)
	var bd: String = lk["beard"]
	if bd != "cheia":
		match m:
			0:
				cv.put(rect(hc + 4, y0 + 10, hc + 5, y0 + 10), mc)
			1:
				cv.put(rect(hc + 4, y0 + 10, hc + 5, y0 + 11), dark)
				cv.put(pts([[hc + 4, y0 + 11]]), red)
			2:
				cv.put(rect(hc + 3, y0 + 10, hc + 5, y0 + 10), dark)
				cv.put(pts([[hc + 6, y0 + 9]]), mc)
			3:
				cv.put(rect(hc + 3, y0 + 9, hc + 5, y0 + 11), dark)
				cv.put(pts([[hc + 4, y0 + 10], [hc + 4, y0 + 11]]), red)
			4:
				cv.put(rect(hc + 3, y0 + 10, hc + 5, y0 + 10), dark)
				cv.put(pts([[hc + 3, y0 + 11]]), mc)
			5:
				cv.put(pts([[hc + 3, y0 + 9], [hc + 4, y0 + 10], [hc + 5, y0 + 10]]), dark)
				cv.put(pts([[hc + 6, y0 + 9]]), mc)
			6:
				cv.put(rect(hc + 4, y0 + 10, hc + 5, y0 + 10), dark)
				cv.put(pts([[hc + 3, y0 + 11]]), dark)
			7:
				cv.put(rect(hc + 4, y0 + 9, hc + 5, y0 + 11), dark)
				cv.put(pts([[hc + 4, y0 + 10]]), red)
	elif m != 0:
		cv.put(rect(hc + 4, y0 + 10, hc + 5, y0 + 10 + (1 if m in [1, 3, 7] else 0)), Color8(60, 20, 28))
	if lk.get("blush", false) and int(lk["skin"]) < 5:
		cv.put(pts([[hc + 3, y0 + 9]]), mix(skin[1], Color8(240, 110, 120), 0.45 if m != 5 else 0.7))


static func _is_skin(c: Color, skin: Array) -> bool:
	return c == skin[0] or c == skin[1] or c == skin[2] or c == skin[3]


## Expressão de rosto -> [olhos, sobrancelha, boca]
const EXPR: Dictionary = {"feliz": ["", "", 5], "bravo": ["", "bravo", 4], "triste": ["", "triste", 6],
	"surpreso": ["wide", "alto", 7], "cansado": ["tired", "", 0], "rindo": ["happy", "", 2]}


## Camada de expressão (pixels relativos a hc, y0): {"eyes": {Vector2i: Color}, "mouth": {...}}.
## Desenhada por cima do quadro (overlay do Pawn) e no retrato. Respeita cabelo, óculos e barba.
static func face_layer(lk: Dictionary, kind: String) -> Dictionary:
	var fk: String = str(lk["id"]) + "|" + str(hash(JSON.stringify(lk))) + "|" + kind
	if _face_cache.has(fk):
		return _face_cache[fk]
	var out: Dictionary = {"eyes": {}, "mouth": {}}
	if not EXPR.has(kind):
		_face_cache[fk] = out
		return out
	var hc: int = 20
	var y0: int = 20
	var skin: Array = ramp(SKINS[lk["skin"]])
	var hairr: Array = ramp(HAIRC[lk["hairc"]])
	var hp: Array = head_parts(lk, hc, y0)
	var H: Dictionary = hp[0]
	var hf: Dictionary = hp[1]
	var cv: Canvas = Canvas.new(60, 60)
	cv.part(H, skin, "std", true)
	cv.put(pts([[hc + 7, y0 + 7]]), skin[1])
	var e: Array = EXPR[kind]
	draw_face(cv, lk, hc, y0, str(e[0]), str(e[1]), int(e[2]), false, skin, hairr)
	var glasses: bool = str(lk["glasses"]) != ""
	var beard: bool = str(lk["beard"]) != ""
	for p in cv.c:
		if not H.has(p) or hf.has(p):
			continue
		var rel: Vector2i = p - Vector2i(hc, y0)
		if rel.x < 1 or rel.x > 6:
			continue
		if rel.y >= 3 and rel.y <= 8:
			if glasses and rel.y >= 5:
				continue
			out["eyes"][rel] = cv.c[p]
		elif rel.y >= 9 and rel.y <= 11 and not beard:
			out["mouth"][rel] = cv.c[p]
	_face_cache[fk] = out
	return out


## Retrato (quadro parado) com a expressão pintada; `region` é a parte do rosto no atlas.
static func portrait(key: String, kind: String) -> Texture2D:
	var sh: Dictionary = for_person(key)
	var m: Dictionary = sh["meta"]
	var a: Dictionary = m["anims"]["idle"]
	var img: Image = (sh["img"] as Image).get_region(Rect2i(0, int(a["row"]) * CH, CW, CH))
	var lay: Dictionary = face_layer(sh["lk"], kind)
	var hd: Vector2 = a["head"][0]
	for part in ["eyes", "mouth"]:
		for rel in lay[part]:
			var q: Vector2i = Vector2i(roundi(hd.x), roundi(hd.y)) + rel
			img.set_pixelv(q, lay[part][rel])
	return ImageTexture.create_from_image(img)


## Usado pelo UI.avatar: enquadra a cabeça e troca o atlas pelo retrato com a expressão atual (se houver).
static func face_atlas(key: String, at: AtlasTexture) -> AtlasTexture:
	var k: String = "player" if key == "me" else key
	var kind: String = str(faces.get(k, ""))
	var sh: Dictionary = for_person(k)
	var a: Dictionary = sh["meta"]["anims"]["idle"]
	var hd: Vector2 = a["head"][0]
	var box: Rect2 = Rect2(hd.x - 13.0, hd.y - 8.0, 28.0, 28.0)
	if kind == "":
		at.atlas = sh["tex"]
		at.region = Rect2(box.position + Vector2(0, float(a["row"]) * CH), box.size)
		return at
	at.atlas = portrait(k, kind)
	at.region = box
	return at
