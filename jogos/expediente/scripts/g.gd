extends Node
## Estado global: empresas, pessoas, carreira salva, código para o site.

var SAVE_PATH: String = "user://carreira.json"  # --save=<nome> troca (testes em paralelo)
const CARGOS: Array = ["Estagiário", "Júnior", "Pleno", "Sênior", "Coordenador"]
const CARGO_REP: Array = [0, 120, 350, 700, 1100]  # reputação mínima
const CARGO_DAYS: Array = [0, 3, 7, 14, 22]  # dias de casa mínimos
const CARGO_PAY: Array = [1.0, 1.3, 1.7, 2.2, 2.8]  # salário × pagamento da empresa
const CARGO_DELEG: Array = [0, 0, 1, 2, 3]  # pedidos que pode passar para colegas por dia
const CARGO_PERKS: Array = [
	"Pedidos básicos. Converse com o time e ganhe reputação.",
	"Negociar prazo (+30 min, 1×/dia) e ver o humor do chefe com detalhe.",
	"Passar 1 pedido por dia para um colega (comandar).",
	"Passar 2 pedidos por dia, 1ª dica de graça em todo pedido.",
	"Passar 3 pedidos por dia e reunião de equipe (todo o time +afinidade).",
]
const SIZE_NAMES: Dictionary = {"pequena": "Pequena", "media": "Média", "grande": "Grande"}

var COMPANIES: Dictionary = {
	"padaria": {
		"name": "Padaria Pão de Ouro", "size": "Pequena", "people": "8 pessoas",
		"pitch": "A padaria do bairro quer sair do caderninho. Você é a única pessoa que mexe com dados.",
		"learn": "SELECT, WHERE, ORDER BY, COUNT, SUM, GROUP BY",
		"pay": 90, "per_day": 5, "base_lvl": 1, "boss": "lucia",
		"team": ["lucia", "jorge", "carla"],
		"color": Color("f59e0b"), "color2": Color("b45309"),
		"help": "", "delegate": 0,
	},
	"loja": {
		"name": "Ponto Azul", "size": "Média", "people": "45 pessoas",
		"pitch": "Loja online que cresce todo mês. Vendas, financeiro e suporte vivem te pedindo números.",
		"learn": "JOIN, LEFT JOIN, GROUP BY, HAVING, datas, CASE, subconsulta",
		"pay": 160, "per_day": 6, "base_lvl": 1, "boss": "bia",
		"team": ["bia", "caio", "duda", "rafa", "leo"],
		"color": Color("3b82f6"), "color2": Color("1d4ed8"),
		"help": "", "delegate": 0,
	},
	"atlas": {
		"name": "Grupo Atlas", "size": "Multinacional", "people": "3.200 pessoas, 14 países",
		"pitch": "Logística no mundo todo. Você entra num time de dados: tem gente para ajudar, revisar e para quem passar trabalho.",
		"learn": "Funções de janela, CTE, self join, NOT EXISTS, datas",
		"pay": 280, "per_day": 7, "base_lvl": 2, "boss": "helena",
		"team": ["helena", "marcos", "julia", "pedro", "kenji", "priya"],
		"color": Color("10b981"), "color2": Color("047857"),
		"help": "marcos", "delegate": 2,
	},
}

## model: large|feminine; skin: textura; tint: leve cor por cima
var PEOPLE: Dictionary = {
	"lucia": {"name": "Dona Lúcia", "role": "Dona da padaria", "model": "feminine", "skin": "skin-f", "color": Color("f59e0b")},
	"jorge": {"name": "Seu Jorge", "role": "Padeiro", "model": "large", "skin": "skin-m", "color": Color("ef4444")},
	"carla": {"name": "Carla", "role": "Caixa", "model": "feminine", "skin": "skin-a", "color": Color("ec4899")},
	"bia": {"name": "Bia", "role": "Gerente", "model": "feminine", "skin": "skin-f", "color": Color("8b5cf6")},
	"caio": {"name": "Caio", "role": "Vendas", "model": "large", "skin": "skin-m", "color": Color("3b82f6")},
	"duda": {"name": "Duda", "role": "Financeiro", "model": "feminine", "skin": "skin-a", "color": Color("10b981")},
	"rafa": {"name": "Rafa", "role": "Suporte", "model": "large", "skin": "skin-a", "color": Color("0ea5e9")},
	"leo": {"name": "Léo", "role": "Dev júnior", "model": "large", "skin": "skin-c", "color": Color("f97316")},
	"helena": {"name": "Helena", "role": "Tech lead", "model": "feminine", "skin": "skin-f", "color": Color("10b981")},
	"marcos": {"name": "Marcos", "role": "Dev sênior", "model": "large", "skin": "skin-m", "color": Color("6366f1")},
	"julia": {"name": "Júlia", "role": "Analista", "model": "feminine", "skin": "skin-a", "color": Color("ec4899")},
	"pedro": {"name": "Pedro", "role": "Estagiário", "model": "large", "skin": "skin-c", "color": Color("f97316")},
	"kenji": {"name": "Sr. Kenji", "role": "Diretor geral", "model": "large", "skin": "skin-c", "color": Color("64748b")},
	"priya": {"name": "Priya", "role": "Escritório de Londres", "model": "feminine", "skin": "skin-a", "color": Color("0ea5e9"), "remote": true},
}

var ALIAS: Dictionary = {}  # empresa -> {id original -> id único}

var save: Dictionary = {}
var company: String = "padaria"
var last_day: Dictionary = {}  # resultado do último dia (para a tela final)

var font_ui: FontFile
var font_bold: FontFile
var font_title: Font
var font_mono: FontFile
var font_mono_bold: FontFile


func _ready() -> void:
	font_ui = load("res://fonts/Inter-Regular.ttf")
	font_bold = load("res://fonts/Inter-ExtraBold.ttf")
	var px: FontVariation = FontVariation.new()
	px.base_font = load("res://fonts/PixelifySans.ttf")
	px.variation_opentype = {TextServerManager.get_primary_interface().name_to_tag("wght"): 700}
	font_title = px
	font_mono = load("res://fonts/JetBrainsMono-Regular.ttf")
	font_mono_bold = load("res://fonts/JetBrainsMono-Bold.ttf")
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--save="):
			SAVE_PATH = "user://%s.json" % a.substr(7)
	_load_companies()
	load_save()
	get_window().min_size = Vector2i(1100, 640)


func _load_companies() -> void:
	for c in COMPANIES:
		COMPANIES[c]["id"] = c
		COMPANIES[c]["size_id"] = {"padaria": "pequena", "loja": "media", "atlas": "grande"}[c]
		COMPANIES[c]["today"] = "2026-12-30"
		COMPANIES[c]["floors"] = []
		COMPANIES[c]["max_lvl"] = 4
	var tk: Array = Talk.TRAITS.keys()
	var lk: Array = ["cafe", "doce", "salgado", "cha", "livro", "planta"]
	for pid in PEOPLE:
		var h: int = abs(hash(pid))
		if not PEOPLE[pid].has("trait"):
			PEOPLE[pid]["trait"] = tk[h % tk.size()]
		if not PEOPLE[pid].has("likes"):
			PEOPLE[pid]["likes"] = lk[(h / 7) % lk.size()]
	var path: String = "res://data/empresas.json"
	if not FileAccess.file_exists(path):
		return
	var arr: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
	if not arr is Array:
		return
	for e in arr:
		var id: String = str(e["id"])
		var old: Dictionary = COMPANIES.get(id, {})
		var alias: Dictionary = {}
		var team: Array = []
		for pe in e.get("people", []):
			var pid: String = str(pe["id"])
			var key: String = pid
			if PEOPLE.has(pid) and not old.get("team", []).has(pid):
				key = id + "_" + pid
			alias[pid] = key
			var col: Color = Color.from_hsv(float(hash(key) % 360) / 360.0, 0.55, 0.9)
			var pd: Dictionary = PEOPLE.get(key, {"color": col})
			pd["name"] = str(pe.get("name", pid))
			pd["role"] = str(pe.get("role", ""))
			pd["look"] = str(pe.get("look", pid))
			pd["trait"] = str(pe.get("trait", "piadista"))
			pd["likes"] = str(pe.get("likes", "cafe"))
			pd["floor"] = int(pe.get("floor", -1))
			pd["company"] = id
			PEOPLE[key] = pd
			if not pd.get("remote", false) or old.has("team"):
				team.append(key)
		ALIAS[id] = alias
		var cd: Dictionary = old.duplicate()
		cd["id"] = id
		cd["name"] = str(e.get("name", id))
		cd["size_id"] = str(e.get("size", "pequena"))
		cd["size"] = SIZE_NAMES.get(cd["size_id"], "Pequena")
		cd["ramo"] = str(e.get("ramo", ""))
		cd["pitch"] = str(e.get("pitch", cd.get("pitch", "")))
		cd["learn"] = str(e.get("learn", cd.get("learn", "")))
		cd["pay"] = int(e.get("pay", cd.get("pay", 100)))
		cd["per_day"] = int(e.get("per_day", cd.get("per_day", 5)))
		cd["base_lvl"] = int(e.get("base_lvl", cd.get("base_lvl", 1)))
		cd["max_lvl"] = int(e.get("max_lvl", 4))
		cd["today"] = str(e.get("today", "2026-12-30"))
		cd["color"] = Color(str(e.get("color", "#3b82f6")))
		cd["color2"] = Color(str(e.get("color2", "#1d4ed8")))
		cd["boss"] = alias.get(str(e.get("boss", "")), str(e.get("boss", "")))
		var hp: String = str(e.get("help", ""))
		cd["help"] = alias.get(hp, hp)
		cd["delegate"] = int(cd.get("delegate", 0))
		cd["team"] = team
		cd["floors"] = e.get("floors", [])
		cd["player_floor"] = int(e.get("player_floor", 1))
		if not cd.has("people"):
			cd["people"] = "%d pessoas" % (team.size() * 6 + 4)
		COMPANIES[id] = cd


func load_save() -> void:
	save = {"money": 0, "days": 0, "minutes": 0, "companies": {}, "history": [], "concepts": {}, "settings": {"speed": 1, "volume": 0.8, "quality": 1}}
	if FileAccess.file_exists(SAVE_PATH):
		var f: FileAccess = FileAccess.open(SAVE_PATH, FileAccess.READ)
		var data: Variant = JSON.parse_string(f.get_as_text())
		if data is Dictionary:
			for k in data:
				save[k] = data[k]
	for c in COMPANIES:
		if not save["companies"].has(c):
			save["companies"][c] = {"done": 0, "days": 0, "seen": {}, "best": ""}
		var car: Dictionary = save["companies"][c]
		if not car.has("rep"):
			car["rep"] = int(car.get("done", 0)) * 15  # saves antigos: entregas viram reputação
			car["cargo"] = 0
			car["aff"] = {}
			car["talk"] = {}
			car["gift"] = {}
		if not car.has("know"):
			car["know"] = {}
		car["cargo"] = max(int(car.get("cargo", 0)), mini(_cargo_by(int(car["rep"]), int(car["days"])), max(1, int(car.get("cargo", 0)))))  # [leva A] do Júnior para cima só com prova
	if not save.has("concepts"):
		save["concepts"] = {}


## Garante uma chave no save com valor padrão (para sistemas novos). Devolve o valor guardado.
func ensure(key: String, default: Variant) -> Variant:
	if not save.has(key) or typeof(save[key]) != typeof(default):
		save[key] = default
	return save[key]


## Mesma coisa dentro da carreira de uma empresa.
func ensure_car(c: String, key: String, default: Variant) -> Variant:
	var car: Dictionary = career(c)
	if not car.has(key) or typeof(car[key]) != typeof(default):
		car[key] = default
	return car[key]


func write_save() -> void:
	var f: FileAccess = FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	f.store_string(JSON.stringify(save, "\t"))


func comp() -> Dictionary:
	return COMPANIES[company]


func career(c: String) -> Dictionary:
	return save["companies"][c]


func _cargo_by(rep: int, days: int) -> int:
	var idx: int = 0
	for i in CARGOS.size():
		if rep >= CARGO_REP[i] and days >= CARGO_DAYS[i]:
			idx = i
	return idx


func cargo_index(c: String) -> int:
	return int(career(c).get("cargo", 0))


func cargo_name(c: String) -> String:
	return CARGOS[cargo_index(c)]


## sobe o cargo se a reputação e os dias deixarem (nunca desce). Devolve true se subiu.
func update_cargo(c: String) -> bool:
	var car: Dictionary = career(c)
	var by: int = _cargo_by(int(car["rep"]), int(car["days"]))
	# [leva A] prova de promoção: do Júnior para cima o cargo só sobe passando na prova
	if car.get("exam_pass", false):
		car.erase("exam_pass")
		car.erase("exam_ready")
		car["cargo"] = mini(int(car["cargo"]) + 1, CARGOS.size() - 1)
		return true
	if int(car["cargo"]) >= 1:
		car["exam_ready"] = by > int(car["cargo"])
		return false
	by = mini(by, 1)
	if by > int(car["cargo"]):
		car["cargo"] = by
		return true
	return false


func salary_mult(c: String) -> float:
	return CARGO_PAY[cargo_index(c)]


func next_cargo_info(c: String) -> String:
	var i: int = cargo_index(c)
	if i >= CARGOS.size() - 1:
		return "Cargo máximo"
	var car: Dictionary = career(c)
	return "%s: %d/%d rep · %d/%d dias" % [CARGOS[i + 1], int(car["rep"]), CARGO_REP[i + 1], int(car["days"]), CARGO_DAYS[i + 1]]


func rep_progress(c: String) -> float:
	var i: int = cargo_index(c)
	if i >= CARGOS.size() - 1:
		return 1.0
	var r: float = float(career(c)["rep"])
	return clamp((r - CARGO_REP[i]) / float(CARGO_REP[i + 1] - CARGO_REP[i]), 0.0, 1.0)


## maior cargo do jogador em qualquer empresa (libera vagas maiores)
func best_cargo() -> int:
	var b: int = 0
	for c in COMPANIES:
		b = max(b, cargo_index(c))
	return b


func companies_of(size_id: String) -> Array:
	var out: Array = []
	for c in COMPANIES:
		if str(COMPANIES[c].get("size_id", "")) == size_id:
			out.append(c)
	return out


## sorteia uma vaga do porte: a menos jogada tem mais chance, evita a anterior
func roll_company(size_id: String, avoid: String = "") -> String:
	var list: Array = companies_of(size_id)
	if list.is_empty():
		return company
	var pool: Array = []
	for c in list:
		if c == avoid and list.size() > 1:
			continue
		var w: int = max(1, 4 - int(career(c)["days"]))
		for i in w:
			pool.append(c)
	return pool[randi() % pool.size()]


# ---------------------------------------------------------------- afinidade

func aff(pid: String) -> float:
	var car: Dictionary = career(company)
	if car["aff"].has(pid):
		return float(car["aff"][pid])
	return 25.0 if pid == comp()["boss"] else 30.0


func aff_in(c: String, pid: String) -> float:
	var car: Dictionary = career(c)
	if car["aff"].has(pid):
		return float(car["aff"][pid])
	return 25.0 if pid == COMPANIES[c]["boss"] else 30.0


func add_aff(pid: String, v: float) -> int:
	var before: int = Talk.level(aff(pid))
	career(company)["aff"][pid] = clamp(aff(pid) + v, 0.0, 100.0)
	return Talk.level(aff(pid)) - before


func person(pid: String) -> Dictionary:
	var pd: Dictionary
	if PEOPLE.has(pid):
		pd = PEOPLE[pid]
	else:
		var ck: String = company + ":" + pid
		if PEOPLE.has(ck):
			return PEOPLE[ck]
		# colega sem nome (mesa extra): o gerador monta nome e jeito fixos
		var h: int = abs(hash(company + pid))
		var fem: bool = pid.right(2).is_valid_int() and int(pid.right(2)) % 2 == 1
		var traits: Array = Talk.TRAITS.keys()
		pd = {"role": Talk.EXTRA_ROLES[(h / 7) % Talk.EXTRA_ROLES.size()], "look": pid, "fem": fem,
			"trait": traits[(h / 13) % traits.size()], "color": Color.from_hsv(float(h % 360) / 360.0, 0.5, 0.9), "extra": true}
		PEOPLE[ck] = pd
		pid = company + ":" + pid
	if not pd.has("hobby"):
		var lk: String = str(pd.get("look", pid))
		if not pd.has("fem"):
			pd["fem"] = lk.right(2).is_valid_int() and int(lk.right(2)) % 2 == 1
		var gen: Dictionary = Persona.make(pid, pd)
		for k in gen:
			if k == "likes" and pd.has("likes") and not pd.get("extra", false):
				continue
			pd[k] = gen[k]
		if not pd.has("likes"):
			pd["likes"] = "cafe"
	return pd


static var _task_cache: Dictionary = {}

## Pedidos escritos à mão (data/<c>.json) + os gerados pelo banco da empresa (data/gerados/<c>.json,
## tools/gerar_pedidos.py) [v196]. Devolve uma cópia: quem chama pode mexer.
func load_tasks(c: String) -> Array:
	if not _task_cache.has(c):
		var arr: Array = []
		for path in ["res://data/%s.json" % c, "res://data/gerados/%s.json" % c]:
			if not FileAccess.file_exists(path):
				continue
			var f: FileAccess = FileAccess.open(path, FileAccess.READ)
			var got: Variant = JSON.parse_string(f.get_as_text())
			if got is Array:
				arr.append_array(got)
		var al: Dictionary = ALIAS.get(c, {})
		for t in arr:
			t["from"] = al.get(str(t["from"]), str(t["from"]))
		_task_cache[c] = arr
	return (_task_cache[c] as Array).duplicate(true)


## Quantos expedientes faz desde que o pedido apareceu (999 = nunca).
func task_age(c: String, id: String) -> int:
	var car: Dictionary = career(c)
	var last: Dictionary = car.get("last", {})
	if not last.has(id):
		return 999
	return int(car.get("days", 0)) - int(last[id])


## Marca que o pedido apareceu hoje (não volta nos próximos RECENT_DAYS expedientes).
func mark_task_shown(c: String, id: String) -> void:
	var car: Dictionary = career(c)
	if not car.has("last"):
		car["last"] = {}
	car["last"][id] = int(car.get("days", 0))


const RECENT_DAYS: int = 12


## Escolhe os pedidos do dia pela memória dos conceitos [leva A]:
## dentro do nível do cargo; 1 revisão (+15%, selo "Revisão"); no máximo 1 conceito novo (com os
## pré-requisitos vistos); nunca 2 seguidos do mesmo conceito; formatos rápidos misturados (nunca 3 iguais seguidos).
func pick_day_tasks(c: String) -> Array:
	var all: Array = load_tasks(c)
	var cd: Dictionary = COMPANIES[c]
	var max_lvl: int = mini(int(cd["base_lvl"]) + cargo_index(c), int(cd.get("max_lvl", 5)))
	var seen: Dictionary = career(c)["seen"]
	var pool: Array = all.filter(func(t: Dictionary) -> bool: return int(t["lvl"]) <= max_lvl)
	var n: int = int(cd["per_day"])
	# não repetir [v196]: o que apareceu nos últimos RECENT_DAYS expedientes fica de fora se sobra bastante
	var fresh: Array = pool.filter(func(t: Dictionary) -> bool: return task_age(c, str(t["id"])) >= RECENT_DAYS)
	if fresh.size() >= n * 3:
		pool = fresh
	pool.shuffle()
	var info: Array = []
	for t in pool:
		var main: String = Concepts.canon(str(t.get("concept", "")), str(t.get("sol", "")))
		var tags: Array = Concepts.tags_of(t)
		var news: Array = tags.filter(func(x: String) -> bool: return not Mastery.seen(x))
		var score: float = -2.0 * float(seen.get(t["id"], 0)) + randf() * 0.5
		# não repetir: o que apareceu nos últimos dias vai para o fim da fila [v196]
		var age: int = task_age(c, str(t["id"]))
		if age < RECENT_DAYS:
			score -= 8.0 + float(RECENT_DAYS - age)
		if not bool(t.get("gen", false)) and not seen.has(t["id"]):
			score += 0.6  # escrito à mão e nunca visto: vem um pouco antes
		var due: bool = Mastery.state(main) == Mastery.REVISAR or Mastery.due(main)
		if due:
			score += 3.0
		if Mastery.frontier(main):
			score += 2.0
		if not Mastery.prereqs_ok(main):
			score -= 4.0
		score -= 0.4 * float(int(t["lvl"]) - 1) * (1.0 if news.size() > 0 else 0.0)
		info.append({"t": t, "main": main, "news": news, "due": due, "score": score})
	info.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return float(a["score"]) > float(b["score"]))
	var day: Array = []
	var new_used: Array = []
	var review_done: bool = false
	# 1 revisão
	for it in info:
		if it["due"] and it["news"].is_empty():
			it["review"] = true
			day.append(it)
			review_done = true
			break
	# o resto: no máximo 1 conceito novo
	for pass_i in 3:
		for it in info:
			if day.size() >= n:
				break
			if day.has(it):
				continue
			# variedade [v196]: 1ª passada só comandos que ainda não estão no dia, 2ª no máximo 2 de cada
			var same: int = day.filter(func(d0: Dictionary) -> bool: return d0["main"] == it["main"]).size()
			if (pass_i == 0 and same > 0) or (pass_i == 1 and same > 1):
				continue
			var nw: Array = it["news"]
			var extra_new: Array = nw.filter(func(x: String) -> bool: return not new_used.has(x))
			if pass_i == 0 and extra_new.size() > 0 and new_used.size() + extra_new.size() > 1:
				continue
			if pass_i == 1 and extra_new.size() > 0 and new_used.size() + extra_new.size() > 2:
				continue
			for x in extra_new:
				new_used.append(x)
			day.append(it)
	day.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return int(a["t"]["lvl"]) < int(b["t"]["lvl"]))
	# nunca 2 seguidos do mesmo conceito (vai pegando o próximo que não repete)
	var rest: Array = day.duplicate()
	day.clear()
	while not rest.is_empty():
		var k: int = 0
		if not day.is_empty():
			for j in rest.size():
				if rest[j]["main"] != day[day.size() - 1]["main"]:
					k = j
					break
		day.append(rest[k])
		rest.remove_at(k)
	# formatos rápidos (a conversão de verdade acontece no começo do dia, com o banco aberto)
	var fmts: Array = []
	if Unlocks.has("formatos_rapidos"):
		var opts: Array = Formats.KINDS.duplicate()
		opts.shuffle()
		var want_n: int = 2 if day.size() >= 5 else 1
		for it in day:
			if fmts.size() >= want_n:
				break
			if it.get("review", false) or not it["news"].is_empty() or str(it["t"].get("kind", "write")) != "write":
				continue
			it["fmt"] = opts[fmts.size() % opts.size()]
			fmts.append(it)
	var out: Array = []
	for it in day:
		mark_task_shown(c, str(it["t"]["id"]))
		var x: Dictionary = instantiate_task(it["t"])
		x["main"] = it["main"]
		if it.get("review", false):
			x["review"] = true
			x["pay_mult"] = float(x.get("pay_mult", 1.0)) * Mastery.REVIEW_BONUS
		if it.has("fmt"):
			x["want_fmt"] = it["fmt"]
		out.append(x)
	# nunca 3 formatos iguais seguidos
	for i in range(2, out.size()):
		var k0: String = str(out[i].get("want_fmt", out[i].get("kind", "write")))
		if k0 == str(out[i - 1].get("want_fmt", out[i - 1].get("kind", "write"))) and k0 == str(out[i - 2].get("want_fmt", out[i - 2].get("kind", "write"))):
			for j in range(i + 1, out.size()):
				if str(out[j].get("want_fmt", out[j].get("kind", "write"))) != k0:
					var tmp2: Dictionary = out[i]
					out[i] = out[j]
					out[j] = tmp2
					break
	return out


## um pedido que não está no dia (para favor pessoal de um colega)
func pick_favor(c: String, exclude: Array) -> Dictionary:
	var all: Array = load_tasks(c)
	var max_lvl: int = int(COMPANIES[c]["base_lvl"]) + cargo_index(c)
	var pool: Array = all.filter(func(t: Dictionary) -> bool: return int(t["lvl"]) <= max_lvl and not exclude.has(t["id"]) and str(t.get("kind", "write")) == "write")
	if pool.is_empty():
		return {}
	return instantiate_task(pool[randi() % pool.size()])


func instantiate_task(t: Dictionary) -> Dictionary:
	var x: Dictionary = t.duplicate(true)
	var params: Variant = t.get("params")
	var msg: String = t["msg"]
	var sol: String = t["sol"]
	var given: String = str(t.get("given", ""))
	if params is Dictionary:
		for k in params:
			var vals: Array = params[k]
			var v: String = str(vals[randi() % vals.size()])
			msg = msg.replace("{" + k + "}", v)
			sol = sol.replace("{" + k + "}", v)
			given = given.replace("{" + k + "}", v)
	x["msg"] = msg
	x["sol"] = sol
	x["given"] = given
	return x


# ---------------------------------------------------------------- código para o site

static func checksum(s: String) -> String:
	var h: int = 7
	var buf: PackedByteArray = s.to_utf8_buffer()
	for i in buf.size():
		h = (h * 31 + int(buf[i]) + i) % 2147483647
	return String.num_int64(h % 1679616, 36).lpad(4, "0").to_upper()


func make_site_code(r: Dictionary) -> String:
	var json: String = JSON.stringify(r)
	var b64: String = Marshalls.utf8_to_base64(json).replace("+", "-").replace("/", "_").replace("=", "")
	return "EXP1-" + b64 + "-" + checksum(json)


func today_iso() -> String:
	var d: Dictionary = Time.get_date_dict_from_system()
	return "%04d-%02d-%02d" % [d["year"], d["month"], d["day"]]


func money_str(v: float) -> String:
	var n: int = int(round(v))
	var s: String = str(abs(n))
	var out: String = ""
	while s.length() > 3:
		out = "." + s.substr(s.length() - 3) + out
		s = s.substr(0, s.length() - 3)
	return ("-" if n < 0 else "") + "R$ " + s + out


const QUALITY_NAMES: Array = ["Leve", "Médio", "Alto"]


func quality() -> int:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--qualidade="):
			return clamp(int(a.substr(12)), 0, 2)
	return clamp(int(save["settings"].get("quality", 1)), 0, 2)
