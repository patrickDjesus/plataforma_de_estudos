class_name Relations
extends RefCounted
## Como os colegas se dão entre si (career.rel["a|b"] = {v: -100..100, tipo}). Semente pelo Persona
## (mesmo time, mesma música, mesmos lados nos debates) e muda um pouco a cada dia de convivência.

const TIPOS: Array = ["rixa", "frio", "colegas", "amigos", "melhores amigos"]


static func key(a: String, b: String) -> String:
	return (a + "|" + b) if a < b else (b + "|" + a)


static func tipo_of(v: float) -> String:
	if v <= -25.0:
		return "rixa"
	if v < 0.0:
		return "frio"
	if v < 35.0:
		return "colegas"
	if v < 70.0:
		return "amigos"
	return "melhores amigos"


static func _seed(a: String, b: String) -> float:
	var pa: Dictionary = G.person(a)
	var pb: Dictionary = G.person(b)
	var v: float = 10.0
	if str(pa.get("team", "x")) == str(pb.get("team", "y")) and not str(pa.get("team", "")).begins_with("nenhum"):
		v += 15.0
	if str(pa.get("music", "x")) == str(pb.get("music", "y")):
		v += 10.0
	if str(pa.get("food", "x")) == str(pb.get("food", "y")):
		v += 6.0
	var sa: Dictionary = pa.get("stances", {})
	var sb: Dictionary = pb.get("stances", {})
	for k in sa:
		if sb.has(k):
			v += 2.0 if int(sa[k]) == int(sb[k]) else -2.5
	var ta: String = str(pa.get("trait", ""))
	var tb: String = str(pb.get("trait", ""))
	if (ta == "perfeccionista" and tb == "piadista") or (tb == "perfeccionista" and ta == "piadista"):
		v -= 22.0
	if (ta == "focado" and tb == "fofoqueiro") or (tb == "focado" and ta == "fofoqueiro"):
		v -= 16.0
	if ta == tb:
		v += 8.0
	v += float(abs(hash(key(a, b))) % 21) - 10.0
	return clampf(v, -60.0, 80.0)


static func table() -> Dictionary:
	return G.ensure_car(G.company, "rel", {})


static func get_v(a: String, b: String) -> float:
	var rel: Dictionary = table()
	var k: String = key(a, b)
	if not rel.has(k):
		rel[k] = {"v": _seed(a, b), "tipo": ""}
		rel[k]["tipo"] = tipo_of(float(rel[k]["v"]))
	return float(rel[k]["v"])


static func tipo(a: String, b: String) -> String:
	return tipo_of(get_v(a, b))


static func add(a: String, b: String, d: float) -> void:
	if a == b:
		return
	get_v(a, b)
	var rel: Dictionary = table()
	var k: String = key(a, b)
	rel[k]["v"] = clampf(float(rel[k]["v"]) + d, -100.0, 100.0)
	rel[k]["tipo"] = tipo_of(float(rel[k]["v"]))


## Colegas em ordem de quem a pessoa mais gosta (sem quem ela evita).
static func partners(pid: String, people: Array) -> Array:
	var list: Array = people.filter(func(x: String) -> bool: return x != pid and get_v(pid, x) > -5.0)
	list.sort_custom(func(x: String, y: String) -> bool: return get_v(pid, x) > get_v(pid, y))
	return list


## Fim do dia: quem almoçou/conversou junto se aproxima; rixas esquentam ou esfriam devagar.
static func tick(together: Array, people: Array) -> Array:
	var news: Array = []
	for pair in together:
		var a: String = pair[0]
		var b: String = pair[1]
		var before: String = tipo(a, b)
		add(a, b, 2.0 if before != "rixa" else 1.0)
		var after: String = tipo(a, b)
		if after != before:
			news.append([a, b, after])
	# um pouco de vento todo dia
	var r: RandomNumberGenerator = RandomNumberGenerator.new()
	r.seed = hash(G.company + "rel" + str(G.career(G.company).get("days", 0)))
	for i in people.size():
		for j in range(i + 1, people.size()):
			if r.randf() < 0.15:
				add(people[i], people[j], r.randf_range(-2.0, 2.0))
	return news


## Lista "a|b" de todas as duplas (para mundo.relacoes)
static func all_pairs(people: Array) -> Array:
	var out: Array = []
	for i in people.size():
		for j in range(i + 1, people.size()):
			var a: String = people[i]
			var b: String = people[j]
			out.append([a, b, tipo(a, b), int(round(get_v(a, b)))])
	return out
