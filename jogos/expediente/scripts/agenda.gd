class_name Agenda
extends RefCounted
## Rotina de um colega no dia: chegar, mesa, café, banheiro, reunião, almoço, conversa, sair.
## Sorteada pela semente pid + dia (o mesmo dia sempre dá a mesma rotina) e pelo jeito da pessoa.
## Passo: {at: minuto, act, dur, with: pid ou "", item: ""}. Entre atividades a pessoa volta para a "mesa".

const ACTS: Array = ["fora", "chegar", "mesa", "cafe", "banheiro", "reuniao", "almoco", "conversa", "sair"]

## chegada [cedo, tarde] e saída [cedo, tarde] por jeito (minutos; 540 = 09:00)
const ARRIVE: Dictionary = {
	"ansioso": [512, 534], "focado": [522, 545], "perfeccionista": [525, 544], "mentor": [528, 552],
	"cafeinado": [533, 560], "fofoqueiro": [536, 562], "piadista": [542, 572], "festeiro": [552, 580],
}
const LEAVE: Dictionary = {
	"ansioso": [1075, 1110], "focado": [1060, 1082], "perfeccionista": [1078, 1110], "mentor": [1065, 1095],
	"cafeinado": [1055, 1085], "fofoqueiro": [1058, 1088], "piadista": [1050, 1075], "festeiro": [1050, 1068],
}
const COFFEES: Dictionary = {"cafeinado": 3, "festeiro": 2, "fofoqueiro": 2, "piadista": 2}
const CHATS: Dictionary = {"festeiro": 2, "fofoqueiro": 2, "piadista": 2, "mentor": 1, "cafeinado": 1}
const COPA_ITEMS: Array = ["café", "café", "café", "água", "chá", "biscoito", "suco"]


static func rng_for(pid: String, day_n: int, salt: String = "") -> RandomNumberGenerator:
	var r: RandomNumberGenerator = RandomNumberGenerator.new()
	r.seed = hash("%s|%s|%d|%s" % [G.company, pid, day_n, salt])
	return r


## Só a chegada e a saída (para o ponto dos dias passados, sem montar a rotina inteira).
static func times(pid: String, pd: Dictionary, day_n: int, boss: bool) -> Array:
	var r: RandomNumberGenerator = rng_for(pid, day_n, "ponto")
	var tr: String = str(pd.get("trait", "piadista"))
	var a: Array = ARRIVE.get(tr, [535, 560])
	var l: Array = LEAVE.get(tr, [1060, 1090])
	var arr: float = float(r.randi_range(int(a[0]), int(a[1])))
	if boss:
		arr = float(r.randi_range(512, 536))
	# um dia ou outro alguém atrasa (trânsito); o chefe chega sempre antes das 09:00
	if r.randf() < 0.12 and not boss:
		arr += float(r.randi_range(10, 35))
	var dep: float = float(r.randi_range(int(l[0]), int(l[1])))
	return [arr, dep]


## Monta a rotina. ctx: {boss, shift (atraso extra), lunch: {at, dur, out, with:[]}, meetings: [{at, dur, with:[]}],
## partners: [pid], extra: [{at, dur, act, item, with}]}
static func build(pid: String, pd: Dictionary, day_n: int, _weekday: int, ctx: Dictionary) -> Array:
	var r: RandomNumberGenerator = rng_for(pid, day_n, "agenda")
	var tr: String = str(pd.get("trait", "piadista"))
	var tm: Array = times(pid, pd, day_n, bool(ctx.get("boss", false)))
	var arr: float = float(tm[0]) + float(ctx.get("shift", 0.0))
	var dep: float = float(tm[1])
	# blocos fixos (almoço, reuniões, eventos) primeiro
	var fixed: Array = []
	var lunch: Dictionary = ctx.get("lunch", {})
	if not lunch.is_empty():
		fixed.append({"at": float(lunch["at"]), "dur": float(lunch["dur"]), "act": "almoco", "place": "rua" if bool(lunch.get("out", false)) else "copa",
			"with": lunch.get("with", []), "item": ""})
	for mt in ctx.get("meetings", []):
		fixed.append({"at": float(mt["at"]), "dur": float(mt["dur"]), "act": "reuniao", "place": "", "with": mt.get("with", []), "item": ""})
	for ex in ctx.get("extra", []):
		var e2: Dictionary = (ex as Dictionary).duplicate()
		if not e2.has("item"):
			e2["item"] = ""
		if not e2.has("with"):
			e2["with"] = []
		if not e2.has("place"):
			e2["place"] = ""
		fixed.append(e2)
	# atividades soltas: café, banheiro, conversa
	var loose: Array = []
	for i in int(COFFEES.get(tr, 1)) + (1 if r.randf() < 0.4 else 0):
		loose.append({"act": "cafe", "dur": float(r.randi_range(7, 12)), "item": COPA_ITEMS[r.randi() % COPA_ITEMS.size()]})
	for i in 1 + (1 if r.randf() < 0.5 else 0):
		loose.append({"act": "banheiro", "dur": float(r.randi_range(4, 6)), "item": ""})
	var partners: Array = ctx.get("partners", [])
	if not partners.is_empty():
		for i in int(CHATS.get(tr, 0)) + (1 if r.randf() < 0.3 else 0):
			loose.append({"act": "conversa", "dur": float(r.randi_range(8, 12)), "item": "", "with": [partners[r.randi() % partners.size()]]})
	var placed: Array = fixed.duplicate()
	for l in loose:
		for attempt in 8:
			var at: float = float(r.randi_range(int(arr) + 20, int(dep) - 25))
			var ok: bool = true
			for f in placed:
				if at < float(f["at"]) + float(f["dur"]) + 6.0 and at + float(l["dur"]) + 6.0 > float(f["at"]):
					ok = false
					break
			if ok:
				var s: Dictionary = {"at": at, "dur": l["dur"], "act": l["act"], "item": l["item"], "with": l.get("with", []), "place": ""}
				placed.append(s)
				break
	placed.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return float(a["at"]) < float(b["at"]))
	var steps: Array = [{"at": 0.0, "act": "fora", "dur": 0.0, "with": [], "item": "", "place": ""}]
	steps.append({"at": arr, "act": "chegar", "dur": 0.0, "with": [], "item": "", "place": ""})
	for s in placed:
		var st: float = float(s["at"])
		if st + float(s["dur"]) <= arr + 2.0 or st >= dep:
			continue
		st = max(st, arr + 4.0)
		var s2: Dictionary = s.duplicate()
		s2["at"] = st
		steps.append(s2)
		steps.append({"at": st + float(s["dur"]), "act": "mesa", "dur": 0.0, "with": [], "item": "", "place": ""})
	steps.append({"at": dep, "act": "sair", "dur": 0.0, "with": [], "item": "", "place": ""})
	steps.append({"at": dep + 9.0, "act": "fora", "dur": 0.0, "with": [], "item": "", "place": ""})
	steps.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return float(a["at"]) < float(b["at"]))
	# tira "mesa" que cai antes do próximo passo começar (atividades coladas)
	var out: Array = []
	for i in steps.size():
		var s3: Dictionary = steps[i]
		if s3["act"] == "mesa" and i + 1 < steps.size() and float(steps[i + 1]["at"]) - float(s3["at"]) < 1.0:
			continue
		if s3["act"] == "mesa" and float(s3["at"]) >= dep:
			continue
		out.append(s3)
	return out


## Índice do passo em vigor no minuto m.
static func index_at(steps: Array, m: float) -> int:
	var i: int = 0
	for k in steps.size():
		if float(steps[k]["at"]) <= m:
			i = k
		else:
			break
	return i


## Insere uma atividade por cima da rotina (evento do dia): corta o que estava no meio.
static func override(steps: Array, at: float, dur: float, act: String, place: String = "", item: String = "") -> Array:
	var before: Array = steps.filter(func(s: Dictionary) -> bool: return float(s["at"]) < at)
	var after: Array = steps.filter(func(s: Dictionary) -> bool: return float(s["at"]) >= at + dur)
	if before.is_empty():
		return steps
	var last: Dictionary = before[before.size() - 1]
	var out: Array = before.duplicate()
	var gone: bool = str(last["act"]) in ["fora", "sair"]
	if gone:
		# não está no prédio: só vira evento se ainda vai chegar depois (aí não muda nada)
		return steps
	out.append({"at": at, "act": act, "dur": dur, "with": [], "item": item, "place": place})
	# volta para o que estaria fazendo no fim
	if after.is_empty() or float(after[0]["at"]) > at + dur + 0.5:
		var resume: Dictionary = (steps[index_at(steps, at + dur)] as Dictionary).duplicate()
		var a: String = str(resume["act"])
		if a == "fora" or a == "sair":
			resume["act"] = "sair"
		elif a == "chegar":
			resume["act"] = "mesa"
		resume["at"] = at + dur
		out.append(resume)
	out += after
	return out
