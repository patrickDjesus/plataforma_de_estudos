class_name Mystery
extends RefCounted
## Mistério do escritório: o culpado é plantado na rotina do dia e as pistas são linhas de verdade
## no banco mundo (eventos, copa, elevador). Ele resolve com SELECT e acusa conversando com a vítima.
## plan() devolve o caso: {id, title, obj, victim, culprit, suspects, a, b, announce, say, clue, sol, steps: {pid: [passos]}}

const CASES: Array = [
	{"id": "iogurte", "title": "O iogurte sumido", "obj": "iogurte", "cargo": 0, "prop": ["cooler", "coffee", "vending"]},
	{"id": "impressora", "title": "A impressora travada", "obj": "impressora", "cargo": 0, "prop": ["printer"]},
	{"id": "cafeteira", "title": "A cafeteira ligada", "obj": "café queimado", "cargo": 0, "prop": ["coffee"]},
	{"id": "grampeador", "title": "O grampeador sumido", "obj": "grampeador", "cargo": 1, "prop": []},
	{"id": "carregador", "title": "O carregador sumido", "obj": "carregador", "cargo": 1, "prop": [], "floors": 3},
]


static func _step(at: float, act: String, dur: float, lugar: String, acao: String, detalhe: String = "", extra: Dictionary = {}) -> Dictionary:
	var s: Dictionary = {"at": at, "act": act, "dur": dur, "lugar": lugar, "acao": acao, "detalhe": detalhe, "item": "", "with": [], "place": ""}
	for k in extra:
		s[k] = extra[k]
	return s


## people: pids do time presentes no prédio; homes: office.homes; has_prop: Callable(kinds) -> bool
static func plan(r: RandomNumberGenerator, people: Array, homes: Dictionary, has_prop: Callable, n_floors: int, cargo: int) -> Dictionary:
	if people.size() < 3:
		return {}
	var pool: Array = []
	for c in CASES:
		if int(c["cargo"]) > cargo:
			continue
		if not (c["prop"] as Array).is_empty() and not bool(has_prop.call(c["prop"])):
			continue
		if int(c.get("floors", 0)) > n_floors:
			continue
		pool.append(c)
	if pool.is_empty():
		return {}
	var c: Dictionary = pool[r.randi() % pool.size()]
	var ppl: Array = people.duplicate()
	# embaralha com a semente
	for i in range(ppl.size() - 1, 0, -1):
		var j: int = r.randi() % (i + 1)
		var tmp: Variant = ppl[i]
		ppl[i] = ppl[j]
		ppl[j] = tmp
	var out: Dictionary = {"id": c["id"], "title": c["title"], "obj": c["obj"], "steps": {}, "solved": false, "tries": 0}
	match str(c["id"]):
		"iogurte":
			var victim: String = ppl[0]
			var culprit: String = ppl[1]
			var d1: String = ppl[2]
			var d2: String = ppl[3] if ppl.size() > 3 else ""
			var a: float = float(r.randi_range(615, 645))
			var b: float = a + 30.0
			out["steps"][victim] = [_step(a - 35.0, "geladeira", 5.0, "copa", "geladeira", "guardou iogurte")]
			out["steps"][culprit] = [_step(a + float(r.randi_range(6, 22)), "geladeira", 6.0, "copa", "geladeira")]
			out["steps"][d1] = [_step(a + float(r.randi_range(3, 20)), "cafe", 8.0, "copa", "cafe", "café", {"item": "café"})]
			if d2 != "":
				out["steps"][d2] = [_step(a - 55.0, "geladeira", 5.0, "copa", "geladeira", "pegou água")]
			out["victim"] = victim
			out["culprit"] = culprit
			out["suspects"] = [culprit, d1] + ([d2] if d2 != "" else [])
			out["a"] = a
			out["b"] = b
			out["announce"] = b + float(r.randi_range(60, 100))
			out["say"] = "Sumiu meu iogurte da geladeira! Sumiu entre %s e %s." % [World.hhmm(a), World.hhmm(b)]
			out["clue"] = "Quem abriu a geladeira nesse horário? Veja mundo.eventos (lugar 'copa', acao 'geladeira')."
			out["sol"] = "SELECT pessoa_id, hora FROM mundo.eventos WHERE acao = 'geladeira' AND hora BETWEEN '%s' AND '%s'" % [World.hhmm(a), World.hhmm(b)]
		"impressora":
			var victim2: String = ppl[0]
			var culprit2: String = ppl[1]
			var e1: String = ppl[2]
			var e2: String = ppl[3] if ppl.size() > 3 else ppl[2]
			var t: float = float(r.randi_range(870, 915))
			out["steps"][culprit2] = [_step(t - float(r.randi_range(2, 8)), "imprimiu", 5.0, "impressora", "imprimiu", "%d páginas" % r.randi_range(35, 80))]
			out["steps"][e1] = [_step(t - 32.0, "imprimiu", 4.0, "impressora", "imprimiu", "2 páginas")]
			if e2 != e1:
				out["steps"][e2] = [_step(t - 55.0, "imprimiu", 4.0, "impressora", "imprimiu", "1 página")]
			out["victim"] = victim2
			out["culprit"] = culprit2
			out["suspects"] = [culprit2, e1] + ([e2] if e2 != e1 else [])
			out["a"] = t - 60.0
			out["b"] = t
			out["announce"] = t + 25.0
			out["say"] = "Alguém travou a impressora e saiu de fininho! Travou às %s." % World.hhmm(t)
			out["clue"] = "Quem imprimiu por último antes das %s? mundo.eventos, acao 'imprimiu'." % World.hhmm(t)
			out["sol"] = "SELECT pessoa_id, hora, detalhe FROM mundo.eventos WHERE acao = 'imprimiu' AND hora <= '%s' ORDER BY hora DESC" % World.hhmm(t)
		"cafeteira":
			var victim3: String = ppl[0]
			var culprit3: String = ppl[1]
			var f1: String = ppl[2]
			var f2: String = ppl[3] if ppl.size() > 3 else ppl[2]
			var tc: float = float(r.randi_range(925, 950))
			out["steps"][culprit3] = [_step(tc, "cafeteira", 6.0, "copa", "cafeteira", "passou café", {"item": "café passado"})]
			out["steps"][f1] = [_step(tc - 70.0, "cafeteira", 6.0, "copa", "cafeteira", "passou café", {"item": "café passado"})]
			if f2 != f1:
				out["steps"][f2] = [_step(tc - 38.0, "cafeteira", 6.0, "copa", "cafeteira", "passou café", {"item": "café passado"})]
			out["victim"] = victim3
			out["culprit"] = culprit3
			out["suspects"] = [culprit3, f1] + ([f2] if f2 != f1 else [])
			out["a"] = tc - 80.0
			out["b"] = tc + 20.0
			out["announce"] = tc + 22.0
			out["say"] = "Quem deixou a cafeteira ligada? O café queimou e a copa tá fedendo!"
			out["clue"] = "Quem passou o último café? mundo.copa, item 'café passado'."
			out["sol"] = "SELECT pessoa_id, hora FROM mundo.copa WHERE item = 'café passado' ORDER BY hora DESC"
		"grampeador":
			# a vítima precisa ter mesa
			var vi: String = ""
			for p in ppl:
				if str(homes.get(p, {}).get("kind", "")) == "desk":
					vi = p
					break
			if vi == "":
				return {}
			var rest: Array = ppl.filter(func(x: String) -> bool: return x != vi)
			var culprit4: String = rest[0]
			var g1: String = rest[1]
			var g2: String = rest[2] if rest.size() > 2 else ""
			var a4: float = float(r.randi_range(840, 880))
			var b4: float = a4 + 35.0
			var vn: String = str(G.person(vi)["name"])
			out["steps"][vi] = [_step(a4, "reuniao_v", 35.0, "sala de reunião", "reuniao")]
			out["steps"][culprit4] = [_step(a4 + float(r.randi_range(8, 22)), "passou", 4.0, "mesa de " + vn, "passou", "", {"target": vi})]
			out["steps"][g1] = [_step(b4 + float(r.randi_range(12, 25)), "passou", 4.0, "mesa de " + vn, "passou", "", {"target": vi})]
			if g2 != "":
				out["steps"][g2] = [_step(a4 - float(r.randi_range(15, 30)), "passou", 4.0, "mesa de " + vn, "passou", "", {"target": vi})]
			out["victim"] = vi
			out["culprit"] = culprit4
			out["suspects"] = [culprit4, g1] + ([g2] if g2 != "" else [])
			out["a"] = a4
			out["b"] = b4
			out["announce"] = b4 + 40.0
			out["say"] = "Pegaram meu grampeador da mesa enquanto eu estava em reunião, das %s às %s!" % [World.hhmm(a4), World.hhmm(b4)]
			out["clue"] = "Quem passou na mesa de %s nesse horário? mundo.eventos, lugar 'mesa de %s'." % [vn, vn]
			out["sol"] = "SELECT pessoa_id, hora FROM mundo.eventos WHERE lugar = 'mesa de %s' AND hora BETWEEN '%s' AND '%s'" % [vn.replace("'", "''"), World.hhmm(a4), World.hhmm(b4)]
		"carregador":
			var victim5: String = ""
			var vf: int = -1
			for p in ppl:
				if homes.has(p):
					victim5 = p
					vf = int(homes[p]["floor"])
					break
			if victim5 == "":
				return {}
			var others: Array = ppl.filter(func(x: String) -> bool: return x != victim5 and homes.has(x) and int(homes[x]["floor"]) != vf)
			if others.size() < 2:
				return {}
			var culprit5: String = others[0]
			var h1: String = others[1]
			var a5: float = float(r.randi_range(615, 650))
			var b5: float = a5 + 30.0
			out["steps"][culprit5] = [_step(a5 + float(r.randi_range(6, 18)), "visita", 8.0, "andar %d" % vf, "visita", "", {"floor_to": vf})]
			out["steps"][h1] = [_step(a5 - float(r.randi_range(25, 40)), "visita", 8.0, "andar %d" % vf, "visita", "", {"floor_to": vf})]
			out["victim"] = victim5
			out["culprit"] = culprit5
			out["suspects"] = [culprit5, h1]
			if others.size() > 2:
				out["steps"][others[2]] = [_step(b5 + float(r.randi_range(10, 25)), "visita", 8.0, "andar %d" % vf, "visita", "", {"floor_to": vf})]
				out["suspects"].append(others[2])
			out["a"] = a5
			out["b"] = b5
			out["announce"] = b5 + 70.0
			out["say"] = "Sumiu meu carregador aqui do andar %d! Foi entre %s e %s." % [vf, World.hhmm(a5), World.hhmm(b5)]
			out["clue"] = "Quem subiu ou desceu para o andar %d nesse horário? mundo.elevador (para_andar)." % vf
			out["sol"] = "SELECT pessoa_id, hora FROM mundo.elevador WHERE para_andar = %d AND hora BETWEEN '%s' AND '%s'" % [vf, World.hhmm(a5), World.hhmm(b5)]
	# suspeitos em ordem aleatória
	var sus: Array = out["suspects"]
	for i in range(sus.size() - 1, 0, -1):
		var j2: int = r.randi() % (i + 1)
		var t2: Variant = sus[i]
		sus[i] = sus[j2]
		sus[j2] = t2
	return out
