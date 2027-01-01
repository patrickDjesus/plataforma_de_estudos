class_name LearnCheck
extends RefCounted
## Conferência dos pedidos novos (índice, escrita, modelagem, incidente). Cada uma devolve o que o
## Day.deliver espera de um checker: {ok, tip, result?, no_try?, say_more?}.

static var _sol_snap: Dictionary = {}  # uid -> snapshot da tabela depois da solução


## Mensagem para comando que não cabe no pedido (ou erro de digitação).
static func _bad(bad: String, fallback: String) -> String:
	if Sandbox.is_typo(bad):
		return "Não reconheci \"%s\". Confira a escrita do comando." % bad
	return fallback


static func _only(stmts: Array, verbs: Array) -> String:
	for s in stmts:
		var v: String = Sandbox.verb(str(s))
		if not verbs.has(v):
			return v
	return ""


## Pegadinha de dado: explica pelo que aconteceu (o número dele é o do WHERE ingênuo?).
static func trap_note(t: Dictionary, box: SqlBox, got: Dictionary) -> String:
	var trap: String = str(t.get("trap", ""))
	if not ["sujo", "null"].has(trap) or not t.has("col") or not got.get("ok", false):
		return ""
	var naive: Dictionary = box.run(str(t.get("naive", "")))
	var same: bool = naive.get("ok", false) and bool(SqlBox.compare(got, naive, false, 0.0, null)["ok"])
	if trap == "sujo":
		if same:
			return "Seu número é o de quem procurou o texto exatamente igual. Tem cadastro digitado diferente (espaço na ponta, maiúscula). Veja como está escrito: SELECT DISTINCT %s FROM %s." % [t["col"], t["table"]]
		return "Conte todas as formas de escrever \"%s\" (com espaço, com maiúscula). TRIM tira espaço das pontas, LOWER deixa minúsculo." % t["val"]
	if same:
		return "Seu número é o de quem usou só <>. Quem ficou com %s em branco (NULL) sumiu da conta: NULL <> 'x' não é verdadeiro. Some com OR %s IS NULL." % [t["col"], t["col"]]
	return "Conte também quem tem %s em branco (NULL): use OR %s IS NULL." % [t["col"], t["col"]]


# ---------------------------------------------------------------- índice

static func indice(t: Dictionary, text: String) -> Dictionary:
	var stmts: Array = Sandbox.split(text)
	if stmts.is_empty():
		return {"ok": false, "no_try": true, "tip": "Escreva o CREATE INDEX primeiro."}
	var bad: String = _only(stmts, ["CREATE INDEX"])
	if bad != "":
		return {"ok": false, "no_try": true, "tip": _bad(bad, "Aqui é só criar o índice (CREATE INDEX ... ON tabela (coluna)), a consulta não muda. O %s não entra." % bad)}
	var sb: Sandbox = Sandbox.make(G.company)
	if sb == null:
		return {"ok": false, "no_try": true, "tip": "Não consegui abrir a cópia do banco."}
	var rr: Dictionary = sb.run_script(text)
	if not rr.get("ok", false):
		sb.close()
		return {"ok": false, "no_try": true, "tip": "Nem rodou: " + str(rr.get("err", ""))}
	var plan: Array = Sandbox.plan_of(sb.box, str(t["slow"]))
	var after: float = Sandbox.est_seconds(sb.box, plan)
	var used: bool = false
	for st in plan:
		var e: Dictionary = Sandbox.explain_step(str(st["detail"]))
		if str(e["kind"]) == "search" and str(e["table"]).to_lower() == str(t["table"]).to_lower() and str(st["detail"]).to_upper().find("INDEX") >= 0:
			used = true
	sb.close()
	var nidx: int = stmts.size()
	if not used:
		return {"ok": false, "tip": "Criei o índice na cópia, mas o banco continua varrendo %s inteira. Ele só ajuda se estiver na coluna que o WHERE usa." % t["table"]}
	t["after_s"] = after
	var more: String = "  Antes %s, agora %s." % [Sandbox.fmt_secs(float(t.get("before_s", 1.0))), Sandbox.fmt_secs(after)]
	if nidx > 1:
		more += " (Um índice bastava: cada índice a mais deixa INSERT e UPDATE mais lentos.)"
	return {"ok": true, "tip": "", "say_more": more}


# ---------------------------------------------------------------- escrita

static func _snap(sb: Sandbox, t: Dictionary) -> Array:
	var s: Array = sb.snapshot(str(t["table"]))
	var skip: String = str(t.get("skip_col", ""))
	if skip == "":
		return s
	var out: Array = []
	for line in s:
		var parts: Array = str(line).split("|")
		out.append("|".join(parts.filter(func(p: String) -> bool: return not p.begins_with(skip + "="))))
	out.sort()
	return out


static func escrita(t: Dictionary, text: String) -> Dictionary:
	var stmts: Array = Sandbox.split(text)
	if stmts.is_empty():
		return {"ok": false, "no_try": true, "tip": "Escreva o comando primeiro."}
	var bad: String = _only(stmts, ["UPDATE", "DELETE", "INSERT", "SELECT", "WITH", "BEGIN", "COMMIT", "ROLLBACK", "SAVEPOINT", "RELEASE"])
	if bad != "":
		return {"ok": false, "no_try": true, "tip": _bad(bad, "Nesse pedido não precisa de %s." % bad)}
	if stmts.all(func(x: String) -> bool: return Sandbox.verb(x) in ["SELECT", "WITH"]):
		return {"ok": false, "no_try": true, "tip": "Aqui o pedido é para MUDAR o banco (%s). SELECT só olha: serve para conferir antes." % {"update": "UPDATE", "delete": "DELETE", "insert": "INSERT"}.get(str(t.get("sub", "")), "UPDATE/DELETE/INSERT")}
	var uid: int = int(t.get("uid", 0))
	if not _sol_snap.has(uid):
		var sa: Sandbox = Sandbox.make(G.company, str(t.get("sb_patch", "")))
		if sa == null:
			return {"ok": false, "no_try": true, "tip": "Não consegui abrir a cópia do banco."}
		sa.run_script(str(t["sol"]))
		_sol_snap[uid] = _snap(sa, t)
		_sol_snap[str(uid) + "_o"] = sa.others_print(str(t["table"]))
		sa.close()
	var sb: Sandbox = Sandbox.make(G.company, str(t.get("sb_patch", "")))
	var before: int = Sandbox.row_count(sb.box, str(t["table"]))
	var rr: Dictionary = sb.run_script(text)
	if not rr.get("ok", false):
		sb.close()
		return {"ok": false, "no_try": true, "tip": "Nem rodou: " + str(rr.get("err", ""))}
	if sb.in_tx():
		sb.close()
		return {"ok": false, "no_try": true, "tip": "A transação ficou aberta: você deu BEGIN e não fechou. COMMIT grava, ROLLBACK desfaz."}
	var changed: int = 0
	var began: bool = false
	var committed: bool = false
	var rolled: bool = false
	var wrapped: bool = false  # BEGIN, depois a mudança, depois COMMIT
	var writes_in_tx: int = 0
	for st in rr["steps"]:
		changed += int(st.get("changed", 0))
		match str(st.get("verb", "")):
			"BEGIN":
				began = true
				committed = false
				writes_in_tx = 0
			"COMMIT":
				committed = true
				if began and writes_in_tx > 0:
					wrapped = true
			"ROLLBACK":
				rolled = true
			"UPDATE", "DELETE", "INSERT", "REPLACE":
				if began and not committed:
					writes_in_tx += 1
	var others: Dictionary = sb.others_print(str(t["table"]))
	var snap: Array = _snap(sb, t)
	var after: int = Sandbox.row_count(sb.box, str(t["table"]))
	sb.close()
	var want: Array = _sol_snap[uid]
	var expect: int = int(t.get("expect_changed", 1))
	var want_o: Dictionary = _sol_snap.get(str(uid) + "_o", {})
	var touched: Array = []
	for k in want_o:
		if others.get(k) != want_o[k]:
			touched.append(k)
	for k in others:
		if not want_o.has(k):
			touched.append(k)
	if not touched.is_empty():
		t["estrago"] = 1
		return {"ok": false, "tip": "ESTRAGO! Você mexeu em outra tabela (%s), e o pedido era só em %s. No banco de verdade isso apagava dado de outra área." % [", ".join(PackedStringArray(touched.slice(0, 3))), t["table"]], "estrago": true}
	if snap == want:
		var more: String = ""
		if wrapped:
			t["pay_mult"] = float(t.get("pay_mult", 1.0)) * 1.1
			more = "  Com transação, do jeito certo: +10%."
		return {"ok": true, "tip": "", "say_more": more}
	if rolled and not committed and changed > 0:
		return {"ok": false, "tip": "Você terminou com ROLLBACK, então desfez tudo e a tabela ficou igual. Para gravar, termine com COMMIT."}
	if changed > maxi(3, expect * 3):
		t["estrago"] = changed
		return {"ok": false, "tip": "ESTRAGO! Seu comando mexeu em %d linhas (era %d). Faltou o WHERE? Ainda bem que era a cópia: no banco de verdade isso derrubava a firma. Dica de ouro: BEGIN antes, confere com SELECT, e só então COMMIT." % [changed, expect], "estrago": true}
	if changed == 0:
		return {"ok": false, "tip": "Seu comando rodou mas não mexeu em nenhuma linha. O WHERE achou alguém? Teste com um SELECT usando o mesmo WHERE."}
	var diff: int = 0
	for line in snap:
		if not want.has(line):
			diff += 1
	var say: String = "A tabela ficou diferente do que eu pedi"
	var want_n: int = want.size()
	if str(t.get("sub", "")) == "delete" and after < want_n:
		say = "Apagou %d linha%s a mais: o original também sumiu. Filtre pela chave da cópia, que é única" % [want_n - after, "" if want_n - after == 1 else "s"]
	elif str(t.get("sub", "")) == "delete" and after == want_n:
		say = "Apagou a linha errada: era para sumir a cópia (a do número maior) e ficar a original"
	elif after != before and str(t.get("sub", "")) == "update":
		say += " (o número de linhas mudou: era para só atualizar)"
	elif diff > 0:
		say += " (%d linha%s com valor diferente)" % [diff, "" if diff == 1 else "s"]
	return {"ok": false, "tip": say + ". Confira com um SELECT antes de entregar."}


# ---------------------------------------------------------------- modelagem

static func _type_ok(kind: String, ty: String) -> bool:
	var u: String = ty.to_upper()
	match kind:
		"num":
			return u.find("INT") >= 0 or u.find("REAL") >= 0 or u.find("NUM") >= 0 or u.find("DEC") >= 0 or u.find("FLOAT") >= 0 or u.find("DOUBLE") >= 0
		"txt":
			return u == "" or u.find("TEXT") >= 0 or u.find("CHAR") >= 0 or u.find("CLOB") >= 0
		"date":
			return u == "" or u.find("TEXT") >= 0 or u.find("DATE") >= 0 or u.find("TIME") >= 0 or u.find("CHAR") >= 0 or u.find("INT") >= 0 or u.find("REAL") >= 0
	return true


## Lista de conferência: [{txt, ok, req}] e o nome da tabela criada.
static func model_checks(sb: Sandbox, t: Dictionary, base_tables: Array) -> Dictionary:
	var spec: Dictionary = TaskGen.model_spec(str(t.get("model", "")))
	var out: Array = []
	var news: Array = []
	for tb in sb.box.tables:
		if not base_tables.has(str(tb["name"])):
			news.append(str(tb["name"]))
	if news.is_empty():
		out.append({"txt": "Criar a tabela (CREATE TABLE)", "ok": false, "req": true})
		return {"checks": out, "table": ""}
	# a tabela nova que mais parece com o pedido
	var best: String = news[0]
	var best_n: int = -1
	for nm in news:
		var cols: Array = Sandbox.cols_of(sb.box, nm)
		var n: int = 0
		for f in spec.get("fields", []):
			for c in cols:
				if (f["names"] as Array).has(str(c["name"]).to_lower()):
					n += 1
					break
		if n > best_n:
			best_n = n
			best = nm
	var cols2: Array = Sandbox.cols_of(sb.box, best)
	out.append({"txt": "Tabela criada: " + best, "ok": true, "req": true})
	var pks: Array = cols2.filter(func(c: Dictionary) -> bool: return int(c["pk"]) > 0)
	out.append({"txt": "Chave primária (PRIMARY KEY) para achar cada linha", "ok": not pks.is_empty(), "req": true})
	for f in spec.get("fields", []):
		var hit: Dictionary = {}
		for c in cols2:
			if (f["names"] as Array).has(str(c["name"]).to_lower()):
				hit = c
				break
		var label: String = "Coluna para %s" % _pretty_k(str(f["k"]))
		if hit.is_empty():
			out.append({"txt": label + "  (nomes que servem: %s)" % ", ".join(PackedStringArray((f["names"] as Array).slice(0, 3))), "ok": false, "req": true})
			continue
		var tok: bool = _type_ok(str(f["type"]), str(hit["type"]))
		out.append({"txt": label + ": " + str(hit["name"]) + ("" if tok else "  (tipo %s não combina: use %s)" % [str(hit["type"]) if str(hit["type"]) != "" else "vazio", {"num": "INTEGER ou REAL", "txt": "TEXT", "date": "TEXT (AAAA-MM-DD) ou DATE", "any": "qualquer"}[str(f["type"])]]), "ok": tok, "req": true})
	var ref: String = str(t.get("ref", ""))
	if ref != "":
		var fks: Array = sb.select("PRAGMA foreign_key_list(\"%s\")" % best)
		var linked: bool = false
		var ref_pk: String = ""
		for c in Sandbox.cols_of(sb.box, ref):
			if int(c["pk"]) > 0:
				ref_pk = str(c["name"]).to_lower()
		for fk in fks:
			var to: String = str(fk.get("to", "")).to_lower() if fk.get("to") != null else ""
			if str(fk["table"]).to_lower() == ref.to_lower() and (to == "" or to == ref_pk):
				linked = true
		out.append({"txt": "Ligar com %s (coluna _id com REFERENCES %s)" % [ref, ref], "ok": linked, "req": true})
	var uq: String = str(spec.get("unique", ""))
	if uq != "":
		var col_name: String = ""
		for f in spec.get("fields", []):
			if str(f["k"]) == uq:
				for c in cols2:
					if (f["names"] as Array).has(str(c["name"]).to_lower()):
						col_name = str(c["name"])
		var unique_ok: bool = false
		if col_name != "":
			for il in sb.select("PRAGMA index_list(\"%s\")" % best):
				if int(il["unique"]) == 1 and int(il.get("partial", 0)) == 0:
					var ics: Array = sb.select("PRAGMA index_info(\"%s\")" % il["name"])
					if ics.size() == 1 and str(ics[0]["name"]) == col_name:
						unique_ok = true
		out.append({"txt": "O código não pode repetir (UNIQUE)", "ok": unique_ok, "req": true})
	var nn: bool = cols2.any(func(c: Dictionary) -> bool: return int(c["notnull"]) == 1 and int(c["pk"]) == 0)
	out.append({"txt": "Extra: NOT NULL no que é obrigatório", "ok": nn, "req": false})
	return {"checks": out, "table": best}


static func _pretty_k(k: String) -> String:
	return {"nota": "a nota", "comentario": "o comentário", "data": "a data", "nome": "o nome", "telefone": "o telefone", "cidade": "a cidade",
		"ativo": "se está ativo", "quando": "o dia e a hora", "servico": "o que vai ser feito", "situacao": "a situação", "codigo": "o código",
		"desconto": "o desconto", "validade": "a validade", "endereco": "o endereço", "previsao": "a data prevista", "entregue": "se foi entregue"}.get(k, k)


static func modelo(t: Dictionary, text: String) -> Dictionary:
	var stmts: Array = Sandbox.split(text)
	if stmts.is_empty():
		return {"ok": false, "no_try": true, "tip": "Escreva o CREATE TABLE primeiro."}
	var bad: String = _only(stmts, ["CREATE TABLE", "CREATE INDEX", "SELECT", "INSERT"])
	if bad != "":
		return {"ok": false, "no_try": true, "tip": _bad(bad, "Aqui é para criar a tabela (CREATE TABLE). O %s não entra." % bad)}
	var sb: Sandbox = Sandbox.make(G.company)
	if sb == null:
		return {"ok": false, "no_try": true, "tip": "Não consegui abrir a cópia do banco."}
	var base: Array = []
	for tb in sb.box.tables:
		base.append(str(tb["name"]))
	var rr: Dictionary = sb.run_script(text)
	if not rr.get("ok", false):
		sb.close()
		return {"ok": false, "no_try": true, "tip": "Nem rodou: " + str(rr.get("err", ""))}
	var mc: Dictionary = model_checks(sb, t, base)
	sb.close()
	var miss: Array = (mc["checks"] as Array).filter(func(c: Dictionary) -> bool: return bool(c["req"]) and not bool(c["ok"]))
	if miss.is_empty():
		var extra: Array = (mc["checks"] as Array).filter(func(c: Dictionary) -> bool: return not bool(c["req"]) and not bool(c["ok"]))
		return {"ok": true, "tip": "", "say_more": ("  Dá para melhorar: " + str(extra[0]["txt"]).trim_prefix("Extra: ")) if not extra.is_empty() else "  Modelo caprichado!"}
	var names: PackedStringArray = []
	for m in miss.slice(0, 2):
		names.append(str(m["txt"]))
	return {"ok": false, "tip": "Ainda falta: " + "; ".join(names) + "."}


# ---------------------------------------------------------------- incidente

static func incidente(t: Dictionary, text: String, box: SqlBox) -> Dictionary:
	var got: Dictionary = box.run(text)
	if not got.get("ok", false):
		return {"ok": false, "no_try": true, "tip": "Nem rodou: " + str(got.get("err", "")), "result": got}
	var rows: Array = got["rows"]
	if rows.is_empty():
		return {"ok": false, "tip": "Sua consulta não trouxe nada. O problema está em %s." % t["table"], "result": got}
	if rows.size() > 5:
		return {"ok": false, "tip": "Veio %d linhas! Preciso só da linha estragada (até 5). Filtre pelo problema." % rows.size(), "result": got}
	var cols: Array = got["cols"]
	var pki: int = -1
	for i in cols.size():
		if str(cols[i]).to_lower() == str(t["pk"]).to_lower():
			pki = i
	if pki < 0:
		return {"ok": false, "no_try": true, "tip": "Traz a coluna %s junto, senão eu não sei qual linha é." % t["pk"], "result": got}
	for rw in rows:
		if int(rw[pki]) == int(t["bad_id"]):
			return {"ok": true, "tip": "", "result": got, "say_more": "  Achou! Linha %d de %s. Já estou consertando." % [int(t["bad_id"]), t["table"]]}
	return {"ok": false, "tip": "Essas linhas estão normais. O problema é %s." % ("um valor negativo" if str(t["how"]) == "negativo" else "uma data no futuro"), "result": got}
