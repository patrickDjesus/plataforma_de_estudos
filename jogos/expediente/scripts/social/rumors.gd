class_name SocialRumors
extends RefCounted
## Fofoca que anda pela rede: o que você faz vira boato e passa de pessoa a pessoa a cada hora,
## pelas afinidades entre os colegas (Persona.bond). O fofoqueiro passa em dobro. Quando um colega
## fica sabendo de um boato sobre você, a afinidade dele muda (metade do valor), uma vez.
## career.rumors = [{id, about ("me" | pid | "mundo"), val, txt, knows: [pids], src: [pids], told: [pids], d}]

const MAX: int = 30
const LIFE_DAYS: int = 6


static func list() -> Array:
	return G.ensure_car(G.company, "rumors", [])


static func today() -> int:
	return int(G.career(G.company).get("days", 0))


## Nasce um boato. `key` evita o mesmo boato duas vezes no dia.
static func spawn(about: String, val: float, txt: String, knowers: Array, key: String = "") -> Dictionary:
	var arr: Array = list()
	var k: String = key if key != "" else txt
	for r in arr:
		if str(r.get("key", "")) == k and int(r.get("d", -9)) == today():
			for p in knowers:
				if not (r["knows"] as Array).has(p):
					(r["knows"] as Array).append(p)
			return r
	var kn: Array = []
	for p in knowers:
		if str(p) != "" and not kn.has(p):
			kn.append(str(p))
	var r2: Dictionary = {"id": "%d_%d" % [today(), randi() % 100000], "key": k, "about": about, "val": val, "txt": txt,
		"knows": kn, "src": kn.duplicate(), "told": [], "d": today()}
	arr.push_front(r2)
	if arr.size() > MAX:
		arr.resize(MAX)
	return r2


## Quem está no prédio hoje e pode passar fofoca (time + mesas extras).
static func people(office: Office) -> Array:
	var out: Array = []
	for pid in G.comp()["team"]:
		if not bool(G.person(pid).get("remote", false)):
			out.append(str(pid))
	if office != null:
		for id in office.extras:
			if not out.has(id):
				out.append(str(id))
	return out


static func trait_of(pid: String) -> String:
	return str(G.person(pid).get("trait", ""))


## Uma rodada (a cada hora do jogo). Devolve [[de, para, boato]] para o prédio mostrar.
static func spread(office: Office) -> Array:
	var ppl: Array = people(office)
	var events: Array = []
	for r in list():
		if today() - int(r.get("d", 0)) > LIFE_DAYS:
			continue
		var knows: Array = r["knows"]
		for k in knows.duplicate():
			if not ppl.has(k):
				continue
			var fofo: bool = trait_of(k) == "fofoqueiro"
			for i in (2 if fofo else 1):
				if randf() > (0.6 if fofo else 0.4):
					continue
				var to: String = _neighbor(str(k), ppl, knows)
				if to == "":
					continue
				knows.append(to)
				if str(r["about"]) == "me":
					G.add_aff(to, float(r["val"]) * 0.5)
				events.append([str(k), to, r])
	return events


static func _neighbor(k: String, ppl: Array, knows: Array) -> String:
	var total: float = 0.0
	var cand: Array = []
	for x in ppl:
		if knows.has(x) or x == k:
			continue
		var w: float = Persona.bond(k, str(x)) + 0.15
		cand.append([str(x), w])
		total += w
	if cand.is_empty():
		return ""
	var roll: float = randf() * total
	for c in cand:
		roll -= float(c[1])
		if roll <= 0.0:
			return str(c[0])
	return str(cand[cand.size() - 1][0])


## Boato que um colega ouviu sobre você e conta de volta (uma vez por boato).
static func heard_line(pid: String) -> String:
	var tr: String = trait_of(pid)
	for r in list():
		if today() - int(r.get("d", 0)) > LIFE_DAYS:
			continue
		var knows: Array = r["knows"]
		if not knows.has(pid) or (r["src"] as Array).has(pid) or (r["told"] as Array).has(pid):
			continue
		if str(r["about"]) == "me":
			(r["told"] as Array).append(pid)
			var v: float = float(r["val"])
			var txt: String = str(r["txt"])
			if v > 0:
				return ["Soube que %s. Mandou bem!" % txt, "Tá todo mundo comentando que %s." % txt, "Me contaram que %s. Respeito." % txt][randi() % 3]
			if v < 0:
				return ["Ouvi dizer que %s. É verdade?" % txt, "Andam dizendo que %s... hm." % txt, "Fiquei sabendo que %s. Pegou mal." % txt][randi() % 3]
		elif tr == "fofoqueiro" or randf() < 0.25:
			(r["told"] as Array).append(pid)
			return "Psiu, já sabe? " + str(r["txt"]).capitalize().left(1) + str(r["txt"]).substr(1) + "."
	return ""


## Fama no escritório: soma dos boatos sobre você pesada por quantos já sabem.
static func fame(office: Office = null) -> float:
	var n: float = max(4.0, float(people(office).size()) * 0.5)
	var f: float = 0.0
	for r in list():
		if str(r["about"]) != "me" or today() - int(r.get("d", 0)) > LIFE_DAYS * 2:
			continue
		f += float(r["val"]) * min(1.0, float((r["knows"] as Array).size()) / n)
	return f


## "boa", "ruim" ou "" (neutra)
static func fame_kind(office: Office = null) -> String:
	var f: float = fame(office)
	if f >= 3.0:
		return "boa"
	if f <= -3.0:
		return "ruim"
	return ""


## Títulos que os colegas usam para você (o primeiro aparece no cumprimento e na aba Equipe).
static func titles() -> Array:
	var s: Dictionary = SocialMem.soc()
	var out: Array = []
	if int(s.get("salvou", 0)) >= 2:
		out.append("Salva-vidas")
	if int(s.get("arbitro", 0)) >= 1:
		out.append("Juiz do SELECT")
	if int(s.get("parabens", 0)) + int(s.get("presentes", 0)) >= 4:
		out.append("Alma da festa")
	if int(s.get("dedurou", 0)) >= 1:
		out.append("Dedo-duro")
	if int(s.get("vazou", 0)) >= 2:
		out.append("Língua solta")
	var best: String = ""
	var bn: int = 2
	for c in G.save.get("concepts", {}):
		if int(G.save["concepts"][c]) > bn:
			bn = int(G.save["concepts"][c])
			best = str(c)
	if best != "":
		out.append("Craque do " + best)
	return out


## Ajuste na chance de um colega aceitar "Passa pra você" pelo que ele ouviu de você.
static func deleg_bonus(pid: String) -> float:
	var b: float = 0.0
	for r in list():
		if str(r["about"]) == "me" and (r["knows"] as Array).has(pid):
			b += float(r["val"]) * 0.03
	return clampf(b, -0.3, 0.12)
