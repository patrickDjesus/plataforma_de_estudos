class_name Daily
extends RefCounted
## Sequência pela data real e Desafio do dia (leva J).
## G.save["streak"] = {last: data real, n, best, days: {data: entregas}}   (domingo é folga: não quebra)
## G.save["modes"]["desafio"] = {today: {d, e, id, c}, days: {data: {ok, secs, tries, hints}}, streak, best_streak, last}


static func streak() -> Dictionary:
	var s: Dictionary = G.ensure("streak", {})
	for k in ["last", "n", "best", "days"]:
		if not s.has(k):
			s[k] = {"last": "", "n": 0, "best": 0, "days": {}}[k]
	return s


## Dias entre duas datas sem contar domingos no meio (domingo é folga).
static func gap(a: String, b: String) -> int:
	var d: int = Stats.days_between(a, b)
	if d <= 1:
		return d
	var g: int = 0
	for i in range(1, d + 1):
		var u: int = Stats.iso_to_unix(a) + i * 86400
		var dd: Dictionary = Time.get_date_dict_from_unix_time(u)
		if int(dd["weekday"]) != 0 or i == d:
			g += 1
	return g


## Marca que hoje teve estudo (uma entrega certa). Devolve true se a sequência subiu hoje.
static func mark_today() -> bool:
	var s: Dictionary = streak()
	var today: String = G.today_iso()
	var days: Dictionary = s["days"]
	days[today] = int(days.get(today, 0)) + 1
	if days.size() > 60:
		var ks: Array = days.keys()
		ks.sort()
		for k in ks.slice(0, ks.size() - 60):
			days.erase(k)
	if str(s["last"]) == today:
		return false
	if str(s["last"]) != "" and gap(str(s["last"]), today) == 1:
		s["n"] = int(s["n"]) + 1
	else:
		s["n"] = 1
	s["last"] = today
	s["best"] = max(int(s["best"]), int(s["n"]))
	return true


## Sequência que ainda vale hoje (0 se quebrou).
static func streak_now() -> int:
	var s: Dictionary = streak()
	if str(s["last"]) == "":
		return 0
	if gap(str(s["last"]), G.today_iso()) <= 1:
		return int(s["n"])
	return 0


static func played_today() -> bool:
	return str(streak()["last"]) == G.today_iso()


# ---------------------------------------------------------------- desafio do dia

static func challenge_state() -> Dictionary:
	var m: Dictionary = G.ensure("modes", {})
	if not m.has("desafio") or not m["desafio"] is Dictionary:
		m["desafio"] = {}
	var d: Dictionary = m["desafio"]
	for k in ["today", "days", "streak", "best_streak", "last"]:
		if not d.has(k):
			d[k] = {"today": {}, "days": {}, "streak": 0, "best_streak": 0, "last": ""}[k]
	return d


## Empresas já liberadas (onde já trabalhou); sem nenhuma, a padaria.
static func open_companies() -> Array:
	var out: Array = []
	for c in G.COMPANIES:
		if int(G.career(c).get("days", 0)) > 0:
			out.append(c)
	if out.is_empty():
		out.append("padaria" if G.COMPANIES.has("padaria") else str(G.COMPANIES.keys()[0]))
	out.sort()
	return out


## Pedido de hoje (fixo para o dia todo): semente = data; empresa liberada; conceito mais fraco.
static func today_challenge() -> Dictionary:
	var st: Dictionary = challenge_state()
	var today: String = G.today_iso()
	var cur: Dictionary = st["today"]
	if str(cur.get("d", "")) == today and G.COMPANIES.has(str(cur.get("e", ""))):
		return cur
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash("desafio-" + today)
	var comps: Array = open_companies()
	var c: String = comps[rng.randi() % comps.size()]
	var all: Array = G.load_tasks(c)
	var cd: Dictionary = G.COMPANIES[c]
	var max_lvl: int = mini(int(cd.get("base_lvl", 1)) + G.cargo_index(c), int(cd.get("max_lvl", 5)))
	var pool: Array = all.filter(func(t: Dictionary) -> bool: return int(t["lvl"]) <= max_lvl and str(t.get("kind", "write")) == "write")
	if pool.is_empty():
		pool = all
	var cands: Array = []
	for t in pool:
		var cn: String = Album.canon(str(t.get("concept", "")))
		if cn != "" and not cands.has(cn):
			cands.append(cn)
	cands.sort()
	var weak: String = Stats.weakest(cands)
	var fit: Array = pool.filter(func(t: Dictionary) -> bool: return Album.canon(str(t.get("concept", ""))) == weak)
	if fit.is_empty():
		fit = pool
	fit.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return str(a["id"]) < str(b["id"]))
	var t: Dictionary = fit[rng.randi() % fit.size()]
	cur = {"d": today, "e": c, "id": str(t["id"]), "c": str(t.get("concept", "")), "title": str(t.get("title", "")), "lvl": int(t.get("lvl", 1))}
	st["today"] = cur
	return cur


static func done_today() -> bool:
	return challenge_state()["days"].has(G.today_iso())


## Grava o desafio de hoje. Devolve true se foi a primeira vez hoje (conta sequência e bônus).
static func record(ok: bool, secs: int, tries: int, hints: int) -> bool:
	var st: Dictionary = challenge_state()
	var today: String = G.today_iso()
	var days: Dictionary = st["days"]
	var first: bool = not days.has(today)
	if not ok:
		return false
	if first:
		days[today] = {"ok": true, "secs": secs, "tries": tries, "hints": hints}
		if str(st["last"]) != "" and gap(str(st["last"]), today) == 1:
			st["streak"] = int(st["streak"]) + 1
		else:
			st["streak"] = 1
		st["last"] = today
		st["best_streak"] = max(int(st["best_streak"]), int(st["streak"]))
		if days.size() > 120:
			var ks: Array = days.keys()
			ks.sort()
			days.erase(ks[0])
	else:
		var old: Dictionary = days[today]
		if secs < int(old.get("secs", 99999)):
			old["best"] = secs
	return first


static func challenge_streak_now() -> int:
	var st: Dictionary = challenge_state()
	if str(st["last"]) == "":
		return 0
	return int(st["streak"]) if gap(str(st["last"]), G.today_iso()) <= 1 else 0
