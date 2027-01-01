class_name Check
extends RefCounted
## Conferência dos formatos com tela própria (day.checkers[kind]) e a devolução que ensina.
## run(t, text, box) -> {ok, tip, score 0..1, result, no_try}

const MISTAKE_NAMES: Dictionary = {
	"left_inner": "JOIN no lugar de LEFT JOIN", "inner_left": "LEFT JOIN no lugar de JOIN", "drop_where": "esqueceu o WHERE",
	"drop_cond": "esqueceu uma condição", "cmp": "> no lugar de >=", "and_or": "AND × OR", "count_star": "COUNT(*) × COUNT(coluna)",
	"count_nodistinct": "COUNT sem DISTINCT", "agg_swap": "função de grupo trocada", "drop_distinct": "esqueceu o DISTINCT",
	"add_distinct": "DISTINCT sobrando", "asc_desc": "ordem invertida", "drop_order": "esqueceu o ORDER BY", "drop_group": "esqueceu o GROUP BY",
	"drop_group_col": "coluna fora do GROUP BY", "drop_having": "esqueceu o HAVING", "drop_limit": "esqueceu o LIMIT", "int_div": "divisão inteira",
	"drop_partition": "esqueceu o PARTITION BY", "eq_null": "= NULL", "drop_coalesce": "esqueceu o COALESCE", "like_eq": "= no lugar de LIKE",
	"drop_round": "esqueceu o ROUND",
}


static func run(t: Dictionary, text: String, box: SqlBox) -> Dictionary:
	var kind: String = str(t.get("kind", "write"))
	var tries: int = int(t.get("tries", 0))
	var want: Dictionary = box.run(str(t["sol"]))
	match kind:
		"prever":
			if not text.strip_edges().is_valid_int():
				return {"ok": false, "no_try": true, "tip": "Escolha uma das tabelas (teclas 1 a %d)." % (t["choices"] as Array).size(), "result": want}
			var idx: int = int(text)
			if idx == int(t["answer"]):
				return {"ok": true, "tip": "", "score": 1.0 if tries == 0 else 0.6, "result": want}
			var outs: Array = t.get("out", [])
			if not outs.has(idx):
				outs.append(idx)
			t["out"] = outs
			var why: String = str(t["choices"][idx].get("why", "")) if idx >= 0 and idx < (t["choices"] as Array).size() else ""
			return {"ok": false, "tip": ("Não é essa. Essa seria a saída de quem " + why) if why != "" else "Não é essa.", "result": want}
		"revisar":
			var lines: PackedStringArray = text.split("\n", true, 1)
			var sql_text: String = lines[1] if lines.size() > 1 and lines[0].begins_with("L:") else text
			var res: Dictionary = _sql_check(t, sql_text, box, want)
			if res.get("ok", false):
				res["score"] = (1.0 if bool(t.get("line_first", true)) else 0.7) * (1.0 if tries == 0 else 0.8)
			return res
		_:
			var res2: Dictionary = _sql_check(t, text, box, want)
			if res2.get("ok", false):
				res2["score"] = 1.0 if tries == 0 else 0.8
			return res2


static func _sql_check(t: Dictionary, text: String, box: SqlBox, want: Dictionary) -> Dictionary:
	var got: Dictionary = box.run(text)
	t["last_result"] = got
	if not got.get("ok", false):
		return {"ok": false, "no_try": true, "tip": "Nem rodou: " + str(got.get("err", "")), "result": got}
	var cmp: Dictionary = SqlBox.compare(got, want, bool(t.get("ordered", false)), float(t.get("tol", 0.0)), t.get("order_keys"))
	if cmp.get("ok", false):
		return {"ok": true, "tip": "", "result": got}
	var tip: String = explain(t, text, got, want, box, cmp)
	return {"ok": false, "tip": tip, "result": got, "extra": cmp.get("extra", "")}


## Devolução que ensina: mutante > lint com os dados > conferência por coluna > motivo do compare.
## Grava o erro no conceito certo (t["diag_concept"]).
static func explain(t: Dictionary, text: String, got: Dictionary, want: Dictionary, box: SqlBox, cmp: Dictionary) -> String:
	var tn: String = LearnCheck.trap_note(t, box, got)
	if tn != "":
		t["diag_concept"] = "is_null" if str(t.get("trap", "")) == "null" else "where"
		return tn
	var parts: Array = []
	var m: Dictionary = Mutate.diagnose(box, str(t["sol"]), bool(t.get("ordered", false)), got)
	if not m.is_empty():
		parts.append("Seu resultado é igual ao de quem " + str(m["why"]))
		t["diag_concept"] = str(m["concept"])
		t["diag_id"] = str(m["id"])
		Mastery.add_mistake(str(m["id"]))
	var lint: Array = SqlLint.check(text, got, want, box)
	for l in lint:
		if parts.size() >= 2:
			break
		parts.append(str(l["msg"]))
		if not t.has("diag_concept"):
			t["diag_concept"] = str(l["concept"])
		Mastery.add_mistake(str(l["id"]))
	if parts.is_empty():
		parts.append(str(cmp.get("tip", "")))
	var det: Dictionary = SqlBox.compare_detail(got, want, float(t.get("tol", 0.0)))
	t["detail"] = det
	return "  ".join(PackedStringArray(parts))


## Linha "Esperado: 6 linhas, 2 colunas (nome, preco)".
static func expected_line(t: Dictionary, box: SqlBox) -> String:
	if not t.has("shape"):
		t["shape"] = box.shape(str(t["sol"]))
	var sh: Dictionary = t["shape"]
	if not sh.get("ok", false):
		return ""
	var n: int = int(sh["rows"])
	var c: int = int(sh["cols"])
	var names: PackedStringArray = []
	for x in sh["names"]:
		names.append(str(x))
	var cols_txt: String = ", ".join(names)
	if cols_txt.length() > 60:
		cols_txt = cols_txt.substr(0, 57) + "..."
	return "Esperado: %d linha%s, %d coluna%s (%s)" % [n, "" if n == 1 else "s", c, "" if c == 1 else "s", cols_txt]


## Coluna por coluna, numa linha: "nome ok · total errado".
static func columns_line(det: Dictionary, got: Dictionary) -> String:
	var col_ok: Array = det.get("col_ok", [])
	if col_ok.is_empty() or not got.get("ok", false):
		return ""
	if (got["rows"] as Array).is_empty():
		return "Sua consulta não trouxe nenhuma linha (esperado: %d)." % int(det.get("want_rows", 0))
	var names: Array = got["cols"]
	var bits: PackedStringArray = []
	for i in col_ok.size():
		bits.append("%s %s" % [str(names[i]) if i < names.size() else "?", "ok" if col_ok[i] else "não bate"])
	var s: String = "Colunas: " + " · ".join(bits)
	var ex: int = (det.get("extra_rows", []) as Array).size()
	var mi: int = int(det.get("missing", 0))
	if ex > 0 or mi > 0:
		s += "   |   %d linha%s a mais, %d faltando" % [ex, "" if ex == 1 else "s", mi]
	return s


## Próximo passo (botão "Travei"): a 1ª cláusula da solução que ainda não está no SQL dele.
static func next_step(sol: String, text: String) -> String:
	var want: Array = Array(Formats.pretty(sol).split("\n"))
	var have: String = _norm(Formats.pretty(text) if text.strip_edges() != "" else "")
	for i in want.size():
		var ln: String = str(want[i])
		if have.find(_norm(ln)) < 0:
			if i == 0:
				return "Comece pelo que vai aparecer: %s" % ln
			return "Próximo passo: %s" % ln
	return "Está tudo aí. Rode (Ctrl+Enter) e compare com o esperado."


static func _norm(s: String) -> String:
	return RegEx.create_from_string("\\s+").sub(SqlBox.fold(s), " ", true).strip_edges()
