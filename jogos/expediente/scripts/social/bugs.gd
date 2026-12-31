class_name SocialBugs
extends RefCounted
## SQL quebrado "de verdade" para o social (Me salva?, aprendiz, arbitragem).
## Pega a `sol` de um pedido e faz UMA mudança que um colega faria (troca LEFT/INNER, tira condição,
## > por >=, COUNT(*) no lugar de COUNT(DISTINCT)...). Só vale se roda e dá resultado diferente.

## preferência de erro por jeito (o ansioso esquece o WHERE, o perfeccionista erra a ordem...)
const PREF: Dictionary = {
	"ansioso": ["cond", "where", "cmp", "texto"],
	"perfeccionista": ["desc", "cmp", "limit", "cond"],
	"piadista": ["distinct", "count", "agg", "cond"],
	"fofoqueiro": ["texto", "cond", "join", "cmp"],
	"focado": ["cmp", "limit", "join", "cond"],
	"cafeinado": ["join", "cond", "cmp", "agg"],
	"mentor": ["andor", "cmp", "join", "cond"],
	"festeiro": ["agg", "count", "distinct", "cond"],
}


static func _re(p: String) -> RegEx:
	return RegEx.create_from_string(p)


## Todas as mudanças possíveis: [{sql, why, kind}]
static func variants(sol: String) -> Array:
	var out: Array = []
	var s: String = sol
	# comparação: >= vira >, > vira >=, <= vira <, < vira <=
	var m: RegExMatch = _re("(>=|<=|(?<![<>!])>(?!=)|<(?![>=]))").search(s)
	var k: int = 0
	while m != null and k < 4:
		var op: String = m.get_string(1)
		var to: String = {">=": ">", "<=": "<", ">": ">=", "<": "<="}[op]
		out.append({"sql": s.substr(0, m.get_start(1)) + to + s.substr(m.get_end(1)), "why": "Trocou %s por %s na comparação." % [op, to], "kind": "cmp"})
		m = _re("(>=|<=|(?<![<>!])>(?!=)|<(?![>=]))").search(s, m.get_end(1))
		k += 1
	# JOIN: LEFT vira INNER e INNER vira LEFT
	m = _re("(?i)\\bLEFT\\s+(OUTER\\s+)?JOIN\\b").search(s)
	if m:
		out.append({"sql": s.substr(0, m.get_start()) + "JOIN" + s.substr(m.get_end()), "why": "Usou JOIN no lugar de LEFT JOIN: quem não tem par sumiu.", "kind": "join"})
	m = _re("(?i)(?<!LEFT )(?<!LEFT OUTER )(?<!INNER )\\bJOIN\\b").search(s)
	if m and not _re("(?i)LEFT\\s+(OUTER\\s+)?$").search(s.substr(0, m.get_start())):
		out.append({"sql": s.substr(0, m.get_start()) + "LEFT JOIN" + s.substr(m.get_end()), "why": "Usou LEFT JOIN no lugar de JOIN: veio linha sem par.", "kind": "join"})
	# condição a menos: tira um lado do AND
	m = _re("(?i)\\s+AND\\s+[^()]*?(?=\\s+(AND|OR|GROUP|ORDER|LIMIT|HAVING)\\b|\\)|$)").search(s)
	if m and not _re("(?i)BETWEEN\\s+\\S+$").search(s.substr(0, m.get_start())):
		out.append({"sql": s.substr(0, m.get_start()) + s.substr(m.get_end()), "why": "Esqueceu a condição \"%s\"." % m.get_string().strip_edges().substr(4), "kind": "cond"})
	# tira o WHERE inteiro (só quando não tem subconsulta no meio)
	m = _re("(?i)\\s+WHERE\\s+[^()]*?(?=\\s+(GROUP|ORDER|LIMIT|HAVING)\\b|$)").search(s)
	if m:
		out.append({"sql": s.substr(0, m.get_start()) + s.substr(m.get_end()), "why": "Esqueceu o WHERE inteiro: vieram todas as linhas.", "kind": "where"})
	# AND vira OR
	m = _re("(?i)\\s+AND\\s+").search(s)
	if m and not _re("(?i)BETWEEN\\s+\\S+$").search(s.substr(0, m.get_start())):
		out.append({"sql": s.substr(0, m.get_start()) + " OR " + s.substr(m.get_end()), "why": "Usou OR no lugar de AND: bastava uma condição.", "kind": "andor"})
	# COUNT(DISTINCT x) vira COUNT(x); COUNT(x) vira COUNT(*)
	m = _re("(?i)COUNT\\(\\s*DISTINCT\\s+").search(s)
	if m:
		out.append({"sql": s.substr(0, m.get_start()) + "COUNT(" + s.substr(m.get_end()), "why": "Tirou o DISTINCT do COUNT: contou repetido.", "kind": "distinct"})
	m = _re("(?i)COUNT\\(\\s*([a-z_][a-z_0-9.]*)\\s*\\)").search(s)
	if m:
		out.append({"sql": s.substr(0, m.get_start()) + "COUNT(*)" + s.substr(m.get_end()), "why": "Usou COUNT(*) no lugar de COUNT(%s): contou os vazios." % m.get_string(1), "kind": "count"})
	m = _re("(?i)SELECT\\s+DISTINCT\\s+").search(s)
	if m:
		out.append({"sql": s.substr(0, m.get_start()) + "SELECT " + s.substr(m.get_end()), "why": "Esqueceu o DISTINCT: veio repetido.", "kind": "distinct"})
	# SUM vira COUNT, AVG vira SUM
	m = _re("(?i)\\bSUM\\(").search(s)
	if m:
		out.append({"sql": s.substr(0, m.get_start()) + "COUNT(" + s.substr(m.get_end()), "why": "Usou COUNT no lugar de SUM: contou em vez de somar.", "kind": "agg"})
	m = _re("(?i)\\bAVG\\(").search(s)
	if m:
		out.append({"sql": s.substr(0, m.get_start()) + "SUM(" + s.substr(m.get_end()), "why": "Usou SUM no lugar de AVG: somou em vez da média.", "kind": "agg"})
	m = _re("(?i)\\bMAX\\(").search(s)
	if m:
		out.append({"sql": s.substr(0, m.get_start()) + "MIN(" + s.substr(m.get_end()), "why": "Usou MIN no lugar de MAX.", "kind": "agg"})
	# DESC some (muda o LIMIT)
	m = _re("(?i)\\s+DESC\\b").search(s)
	if m and _re("(?i)\\bLIMIT\\b").search(s):
		out.append({"sql": s.substr(0, m.get_start()) + s.substr(m.get_end()), "why": "Esqueceu o DESC: pegou os menores em vez dos maiores.", "kind": "desc"})
	# LIMIT n vira n+2
	m = _re("(?i)\\bLIMIT\\s+(\\d+)").search(s)
	if m:
		out.append({"sql": s.substr(0, m.get_start()) + "LIMIT %d" % (int(m.get_string(1)) + 2) + s.substr(m.get_end()), "why": "LIMIT errado: pegou linha a mais.", "kind": "limit"})
	# texto com maiúscula vira minúsculo ('Bolos' -> 'bolos')
	m = _re("'([A-ZÁÉÍÓÚÂÊÔÃÕÇ][^'%]*)'").search(s)
	if m:
		out.append({"sql": s.substr(0, m.get_start()) + "'" + m.get_string(1).to_lower() + "'" + s.substr(m.get_end()), "why": "Escreveu '%s' minúsculo; no banco está '%s'." % [m.get_string(1).to_lower(), m.get_string(1)], "kind": "texto"})
	return out


## Uma versão quebrada que roda e dá diferente. {sql, why, kind, bad, good} ou {} se não deu.
static func break_sql(sol: String, box: SqlBox, trait_id: String = "", ordered: bool = false) -> Dictionary:
	if box == null or box.db == null:
		return {}
	var good: Dictionary = box.run(sol)
	if not good.get("ok", false):
		return {}
	var vs: Array = variants(sol)
	vs.shuffle()
	var pref: Array = PREF.get(trait_id, [])
	vs.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return _rank(pref, str(a["kind"])) < _rank(pref, str(b["kind"])))
	for v in vs:
		var bad: Dictionary = box.run(str(v["sql"]))
		if not bad.get("ok", false):
			continue
		var cmp: Dictionary = SqlBox.compare(bad, good, ordered)
		if cmp.get("ok", false):
			continue
		var out: Dictionary = (v as Dictionary).duplicate()
		out["bad"] = bad
		out["good"] = good
		return out
	return {}


static func _rank(pref: Array, k: String) -> int:
	var i: int = pref.find(k)
	return i if i >= 0 else 10


## Consulta que dá um número só (1 linha, 1 coluna)? Devolve o número ou NAN.
static func single_number(r: Dictionary) -> float:
	if not r.get("ok", false):
		return NAN
	var rows: Array = r["rows"]
	if rows.size() != 1 or (rows[0] as Array).size() != 1:
		return NAN
	var v: Variant = rows[0][0]
	if v is int or v is float:
		return float(v)
	if v is String and (v as String).is_valid_float():
		return (v as String).to_float()
	return NAN


static func num_str(v: float) -> String:
	if abs(v - round(v)) < 0.005:
		return str(int(round(v)))
	return str(snappedf(v, 0.01)).replace(".", ",")
