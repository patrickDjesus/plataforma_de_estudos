class_name Modes
extends RefCounted
## Modos de jogo (leva J): Desafio do dia, Contra o relógio, Plantão noturno, Pilha de retrabalho e Pedido dourado.
## Um modo roda no mesmo Day: main.start_day() com Modes.current preenchido; o sistema scripts/sys/progress_modes.gd
## troca os pedidos, mexe no relógio e no fim devolve a carreira como estava (modo não mexe em cargo, dinheiro nem calendário).
## Outras levas: para pular coisas de carreira/vida num modo, confira `Modes.active_id() != ""`.
## Save: G.save["modes"][id] = {runs, best: {empresa: valor}, last}; G.save["redo"]; G.save["items"].

const INFO: Dictionary = {
	"desafio": {"name": "Desafio do dia", "short": "1 pedido sorteado pela data, do conceito que você mais erra.", "color": Color("f59e0b")},
	"relogio": {"name": "Contra o relógio", "short": "5 pedidos fáceis. Cronômetro corre, recorde fica.", "color": Color("38bdf8")},
	"plantao": {"name": "Plantão noturno", "short": "22:00, prédio escuro. Incidentes pelo chat, 3 vidas.", "color": Color("a78bfa")},
}
const REDO_STEPS: Array = [1, 3, 7]  # dias reais até voltar
const GOLDEN_CHANCE: float = 0.15
const PLANTAO_REAL_S: float = 600.0  # 10 minutos reais
const PLANTAO_START: float = 1320.0  # 22:00
const PLANTAO_END: float = 1430.0  # 23:50

const PRIZES: Array = [
	{"id": "t_mago_join", "name": "Título: Mago do JOIN", "kind": "titulo", "rarity": "ouro", "icon": "sql"},
	{"id": "t_detetive", "name": "Título: Detetive de Dados", "kind": "titulo", "rarity": "ouro", "icon": "lupa"},
	{"id": "t_rei_group", "name": "Título: Rei do GROUP BY", "kind": "titulo", "rarity": "ouro", "icon": "sql"},
	{"id": "t_coruja", "name": "Título: Coruja do Plantão", "kind": "titulo", "rarity": "platina", "icon": "lua"},
	{"id": "tr_caneca", "name": "Troféu: Caneca de ouro", "kind": "trofeu", "rarity": "ouro", "icon": "cafe"},
	{"id": "tr_disquete", "name": "Troféu: Disquete dourado", "kind": "trofeu", "rarity": "ouro", "icon": "livro"},
	{"id": "tr_pato", "name": "Troféu: Pato de borracha dourado", "kind": "trofeu", "rarity": "platina", "icon": "estrela"},
	{"id": "tr_teclado", "name": "Troféu: Tecla ENTER de ouro", "kind": "trofeu", "rarity": "ouro", "icon": "raio"},
	{"id": "i_planta", "name": "Item: Planta rara da mesa", "kind": "item", "rarity": "prata", "icon": "gente"},
	{"id": "i_lava", "name": "Item: Luminária de lava", "kind": "item", "rarity": "prata", "icon": "fogo"},
	{"id": "i_poster", "name": "Item: Pôster do diagrama ER", "kind": "item", "rarity": "prata", "icon": "predio"},
	{"id": "i_gato", "name": "Item: Gato de pelúcia do monitor", "kind": "item", "rarity": "prata", "icon": "gente"},
	{"id": "i_caneta", "name": "Item: Caneta-tinteiro do chefe", "kind": "item", "rarity": "prata", "icon": "carta"},
	{"id": "i_relogio", "name": "Item: Relógio de bolso", "kind": "item", "rarity": "ouro", "icon": "tempo"},
]

static var current: Dictionary = {}  # {id, company, started_ms}
static var last_result: Dictionary = {}
static var force_golden: int = -1  # testes: -1 sorteio, 0 nunca, 1 sempre


static func active_id() -> String:
	return str(current.get("id", ""))


static func keeps_career() -> bool:
	return active_id() == ""


static func start(id: String, company: String) -> void:
	current = {"id": id, "company": company, "started_ms": Time.get_ticks_msec()}
	G.company = company


static func clear() -> void:
	current = {}


static func title_of(id: String) -> String:
	return str(INFO.get(id, {}).get("name", id))


static func data(id: String) -> Dictionary:
	var m: Dictionary = G.ensure("modes", {})
	if not m.has(id) or not m[id] is Dictionary:
		m[id] = {}
	var d: Dictionary = m[id]
	if not d.has("runs"):
		d["runs"] = 0
	if not d.has("best") or not d["best"] is Dictionary:
		d["best"] = {}
	return d


static func best(id: String, company: String) -> int:
	return int(data(id)["best"].get(company, 0))


## Guarda recorde. lower = menor é melhor (tempo). Devolve true se bateu.
static func set_best(id: String, company: String, v: int, lower: bool) -> bool:
	var b: Dictionary = data(id)["best"]
	var old: int = int(b.get(company, 0))
	if old == 0 or (v < old if lower else v > old):
		b[company] = v
		return true
	return false


static func max_lvl(c: String) -> int:
	var cd: Dictionary = G.COMPANIES[c]
	return mini(int(cd.get("base_lvl", 1)) + G.cargo_index(c), int(cd.get("max_lvl", 5)))


# ---------------------------------------------------------------- pedidos dos modos

static func plantao_tasks(c: String, n: int = 10) -> Array:
	var all: Array = G.load_tasks(c)
	var ml: int = max(2, max_lvl(c))
	var fixes: Array = all.filter(func(t: Dictionary) -> bool: return str(t.get("kind", "write")) != "write" and int(t["lvl"]) <= ml + 1)
	var quick: Array = all.filter(func(t: Dictionary) -> bool: return str(t.get("kind", "write")) == "write" and int(t["lvl"]) <= mini(ml, 3))
	fixes.shuffle()
	quick.shuffle()
	var out: Array = []
	var i: int = 0
	while out.size() < n and (not fixes.is_empty() or not quick.is_empty()):
		var src: Array = fixes if (i % 2 == 0 and not fixes.is_empty()) or quick.is_empty() else quick
		var t: Dictionary = G.instantiate_task(src.pop_front())
		t["title"] = "Incidente: " + str(t["title"])
		t["msg"] = "URGENTE! " + str(t["msg"])
		t["plantao"] = true
		out.append(t)
		i += 1
	return out


static func relogio_tasks(c: String, n: int = 5) -> Array:
	var all: Array = G.load_tasks(c)
	var easy: Array = all.filter(func(t: Dictionary) -> bool: return str(t.get("kind", "write")) == "write" and int(t["lvl"]) <= 2)
	if easy.size() < n:
		easy = all.filter(func(t: Dictionary) -> bool: return int(t["lvl"]) <= 3)
	easy.shuffle()
	var out: Array = []
	for t in easy.slice(0, n):
		out.append(G.instantiate_task(t))
	out.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return int(a["lvl"]) < int(b["lvl"]))
	return out


static func desafio_task() -> Dictionary:
	var ch: Dictionary = Daily.today_challenge()
	var c: String = str(ch["e"])
	for t in G.load_tasks(c):
		if str(t["id"]) == str(ch["id"]):
			var rng: RandomNumberGenerator = RandomNumberGenerator.new()
			rng.seed = hash("desafio-p-" + G.today_iso())
			var x: Dictionary = t.duplicate(true)
			var params: Variant = t.get("params")
			if params is Dictionary:
				# parâmetros fixos pela data (mesmo pedido o dia todo)
				for k in params:
					var vals: Array = params[k]
					var v: String = str(vals[rng.randi() % vals.size()])
					for f in ["msg", "sol", "given"]:
						x[f] = str(x.get(f, "")).replace("{" + k + "}", v)
				x.erase("params")
			x["given"] = str(x.get("given", ""))
			x["title"] = "Desafio: " + str(x["title"])
			x["desafio"] = true
			return x
	return {}


# ---------------------------------------------------------------- pilha de retrabalho

static func redo() -> Dictionary:
	return G.ensure("redo", {})


## Pedido que deu trabalho volta amanhã. why: "erros", "dicas", "perdido"
static func redo_push(c: String, t: Dictionary, why: String) -> void:
	var key: String = c + ":" + str(t.get("id", ""))
	var r: Dictionary = redo()
	var e: Dictionary = r.get(key, {"c": c, "id": str(t.get("id", "")), "title": str(t.get("title", "")).trim_prefix("Revisão: "), "step": 0, "n": 0})
	e["step"] = 0
	e["due"] = Stats.iso_offset(REDO_STEPS[0])
	e["why"] = why
	e["n"] = int(e.get("n", 0)) + 1
	r[key] = e


## Chaves de retrabalho vencidas hoje nesta empresa.
static func redo_due(c: String) -> Array:
	var today: String = G.today_iso()
	var out: Array = []
	var r: Dictionary = redo()
	for k in r:
		var e: Dictionary = r[k]
		if str(e.get("c", "")) == c and str(e.get("due", "")) <= today:
			out.append(k)
	out.sort()
	return out


## Resultado de uma revisão. clean = de primeira e sem dica. Devolve "subiu", "limpo" ou "volta".
static func redo_result(key: String, clean: bool) -> String:
	var r: Dictionary = redo()
	if not r.has(key):
		return ""
	var e: Dictionary = r[key]
	if not clean:
		e["step"] = 0
		e["due"] = Stats.iso_offset(REDO_STEPS[0])
		return "volta"
	var st: int = int(e.get("step", 0)) + 1
	if st >= REDO_STEPS.size():
		r.erase(key)
		return "limpo"
	e["step"] = st
	e["due"] = Stats.iso_offset(int(REDO_STEPS[st]))
	return "subiu"


static func redo_count(c: String = "") -> int:
	var n: int = 0
	for k in redo():
		if c == "" or str(redo()[k].get("c", "")) == c:
			n += 1
	return n


static func redo_task(key: String) -> Dictionary:
	var e: Dictionary = redo().get(key, {})
	if e.is_empty():
		return {}
	for t in G.load_tasks(str(e["c"])):
		if str(t["id"]) == str(e["id"]):
			var x: Dictionary = G.instantiate_task(t)
			x["title"] = "Revisão: " + str(x["title"])
			x["redo"] = key
			return x
	return {}


# ---------------------------------------------------------------- pedido dourado

static func golden_today(c: String) -> bool:
	if force_golden >= 0:
		return force_golden == 1
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash("dourado-%s-%s-%d" % [G.today_iso(), c, int(G.career(c).get("days", 0))])
	return rng.randf() < GOLDEN_CHANCE


## Um pedido um nível acima do normal (ou o mais difícil liberado) que não está no dia.
static func golden_task(c: String, exclude: Array) -> Dictionary:
	var all: Array = G.load_tasks(c)
	var ml: int = max_lvl(c)
	var top: int = mini(ml + 1, int(G.COMPANIES[c].get("max_lvl", 5)))
	var pool: Array = all.filter(func(t: Dictionary) -> bool: return int(t["lvl"]) == top and not exclude.has(t["id"]))
	if pool.is_empty():
		pool = all.filter(func(t: Dictionary) -> bool: return int(t["lvl"]) <= top and not exclude.has(t["id"]))
		pool.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return int(a["lvl"]) > int(b["lvl"]))
		pool = pool.slice(0, 3)
	if pool.is_empty():
		return {}
	var x: Dictionary = G.instantiate_task(pool[randi() % pool.size()])
	x["golden"] = true
	x["pay_mult"] = 1.5
	x["title"] = "Dourado: " + str(x["title"])
	return x


static func items() -> Array:
	return G.ensure("items", [])


## Sorteia um prêmio que ele ainda não tem (se tiver todos, repete com +1 na pilha).
static func give_prize() -> Dictionary:
	var have: Dictionary = {}
	for it in items():
		have[str(it.get("id", ""))] = true
	var pool: Array = PRIZES.filter(func(p: Dictionary) -> bool: return not have.has(str(p["id"])))
	if pool.is_empty():
		pool = PRIZES.duplicate()
	var p: Dictionary = (pool[randi() % pool.size()] as Dictionary).duplicate()
	p["d"] = G.today_iso()
	p["e"] = G.company
	items().append(p)
	return p
