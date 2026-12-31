class_name SocialMem
extends RefCounted
## O que os colegas lembram de você (career.mem por pessoa) e contadores sociais (career.soc).
## mem[pid] = [{d (dia de casa), k (tipo), x (o que foi), c (conceito)}], no máximo 8 por pessoa.
## Tipos: presente, vazou, atraso, favor, revisao, salvou, dedurou, parabens, mentor, arbitro, entrega, duelo, cena.

const MAX_PER: int = 8


static func car() -> Dictionary:
	return G.career(G.company)


static func today() -> int:
	return int(car().get("days", 0))


static func all() -> Dictionary:
	return G.ensure_car(G.company, "mem", {})


static func of(pid: String) -> Array:
	var m: Dictionary = all()
	if not m.has(pid) or typeof(m[pid]) != TYPE_ARRAY:
		m[pid] = []
	return m[pid]


## Contadores do jogador nesta empresa (salvou, dedurou, vazou, parabens, presentes, arbitro...).
static func soc() -> Dictionary:
	return G.ensure_car(G.company, "soc", {})


static func count(k: String, n: int = 1) -> void:
	var s: Dictionary = soc()
	s[k] = int(s.get(k, 0)) + n


## Grava uma lembrança.
static func note(pid: String, kind: String, x: String = "", concept: String = "") -> void:
	if pid == "" or pid == "me" or pid == "player":
		return
	var arr: Array = of(pid)
	# a mesma coisa no mesmo dia não vira duas lembranças
	for e in arr:
		if int(e.get("d", -1)) == today() and str(e.get("k", "")) == kind and str(e.get("x", "")) == x:
			return
	arr.push_front({"d": today(), "k": kind, "x": x, "c": concept, "said": -1})
	if arr.size() > MAX_PER:
		arr.resize(MAX_PER)
	match kind:
		"presente":
			count("presentes")
		"salvou", "dedurou", "vazou", "parabens", "arbitro":
			count(kind)


## Lembrança mais recente que ainda não foi comentada hoje (até `max_age` dias).
static func fresh(pid: String, max_age: int = 5) -> Dictionary:
	for e in of(pid):
		var ago: int = today() - int(e.get("d", 0))
		if ago > max_age:
			continue
		if int(e.get("said", -1)) == today():
			continue
		# lembrança de hoje só conta se já passou um tempo (não repete o que acabou de acontecer)
		if ago == 0 and str(e.get("k", "")) in ["presente", "entrega", "atraso", "revisao", "mentor"]:
			continue
		return e
	return {}


static func has_kind(pid: String, kind: String, max_age: int = 999) -> bool:
	for e in of(pid):
		if str(e.get("k", "")) == kind and today() - int(e.get("d", 0)) <= max_age:
			return true
	return false


## Fala de lembrança (ou "") e marca como dita.
static func line(pid: String, max_age: int = 5) -> String:
	var e: Dictionary = fresh(pid, max_age)
	if e.is_empty():
		return ""
	e["said"] = today()
	var tr: String = str(G.person(pid).get("trait", "piadista"))
	return Talk.memory_line(tr, str(e["k"]), str(e.get("x", "")), str(e.get("c", "")), today() - int(e.get("d", 0)))


## Engate do Day.open_social: cumprimento com lembrança ou boato (às vezes).
static func greet(day: Day, pid: String, first: String) -> String:
	if day == null:
		return first
	if day.used.has("memo:" + pid):
		return first
	var heard: String = SocialRumors.heard_line(pid)
	if heard != "":
		day.used["memo:" + pid] = true
		SocialUI.next_expr[pid] = "surpreso"
		return heard
	var e: Dictionary = fresh(pid)
	var force: bool = not e.is_empty() and str(e.get("k", "")) in ["dedurou", "vazou", "salvou", "parabens", "cena"]
	if e.is_empty() or (not force and randf() > 0.6):
		return first
	var l: String = line(pid)
	if l == "":
		return first
	day.used["memo:" + pid] = true
	var k: String = str(e.get("k", ""))
	SocialUI.next_expr[pid] = "triste" if k in ["vazou", "dedurou", "atraso"] else "feliz"
	return l


## Engate do Day._social_pick: guarda o que você fez na conversa.
static func on_pick(_day: Day, pid: String, o: Dictionary) -> void:
	match str(o.get("id", "")):
		"revisa":
			note(pid, "revisao")
		"ajuda":
			var t: Dictionary = o.get("task", {})
			note(pid, "revisao", str(t.get("title", "")))


## Engate da fofoca que vazou: `alvo_nome` é o nome de quem foi o assunto.
static func leak(day: Day, alvo_nome: String, teller: String) -> void:
	for other in G.comp()["team"]:
		if str(G.person(other)["name"]) == alvo_nome:
			note(other, "vazou", G.person(teller)["name"])
			SocialRumors.spawn("me", -4.0, "você fofocou sobre %s" % alvo_nome, [teller, str(other)], "vazou:" + str(other))
			if day:
				day.used.erase("memo:" + str(other))
			return
