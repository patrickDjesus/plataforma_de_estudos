class_name TaskGen
extends RefCounted
## Pedidos montados na hora a partir do banco da empresa (qualquer uma das 12):
## índice (consulta lenta), escrita (UPDATE/DELETE/INSERT numa cópia), modelagem (CREATE TABLE),
## pegadinha de dado (texto sujo, NULL) e incidente (linha estragada no banco do dia).

const NAME_COLS: Array = ["nome", "titulo", "produto", "descricao", "modelo", "servico", "plano", "curso", "prato"]
const NUM_COLS: Array = ["preco", "valor", "mensalidade", "salario", "diaria", "custo", "tarifa", "preco_unit", "preco_venda", "estoque", "saldo", "limite"]
const PEOPLE_HINT: Array = ["cliente", "aluno", "hospede", "assinante", "correntista", "membro", "tutor", "socio", "usuario", "paciente"]
const ORDER_HINT: Array = ["pedido", "venda", "reserva", "matricula", "compra", "ordem", "assinatura", "conta", "servico", "atendimento"]


static func _tables(b: SqlBox) -> Array:
	return b.tables.filter(func(t: Dictionary) -> bool: return not str(t["name"]).begins_with("sqlite_") and not str(t["name"]).begins_with("mundo"))


static func _find_table(b: SqlBox, hints: Array) -> String:
	for h in hints:
		for t in _tables(b):
			if str(t["name"]).to_lower().begins_with(h):
				return str(t["name"])
	return ""


static func _col_named(b: SqlBox, table: String, names: Array) -> String:
	var cols: Array = Sandbox.cols_of(b, table)
	for n in names:
		for c in cols:
			if str(c["name"]).to_lower() == n:
				return str(c["name"])
	return ""


static func _pretty(s: String) -> String:
	return s.replace("_", " ")


## Uma tabela com chave inteira, coluna de nome com valores únicos e (se pedir) uma coluna de número.
static func _named_table(b: SqlBox, r: RandomNumberGenerator, need_num: bool) -> Dictionary:
	var opts: Array = []
	for t in _tables(b):
		var tn: String = str(t["name"])
		var pk: String = Sandbox.int_pk(b, tn)
		if pk == "" or int(t.get("rows", 0)) < 5:
			continue
		var nc: String = _col_named(b, tn, NAME_COLS)
		if nc == "":
			continue
		var numc: String = _col_named(b, tn, NUM_COLS)
		if need_num and numc == "":
			continue
		var uniq: Array = b.select("SELECT COUNT(DISTINCT \"%s\") AS d, COUNT(*) AS n FROM \"%s\"" % [nc, tn])
		if uniq.is_empty() or int(uniq[0]["d"]) != int(uniq[0]["n"]):
			continue
		opts.append({"t": tn, "pk": pk, "name": nc, "num": numc})
	if opts.is_empty():
		return {}
	return opts[r.randi() % opts.size()]


# ================================================================ índice

## Consulta lenta de verdade: filtro (ou ordem) numa coluna sem índice, numa tabela grande.
static func indice(b: SqlBox, r: RandomNumberGenerator, from: String) -> Dictionary:
	var best: Array = []
	for t in _tables(b):
		if int(t.get("rows", 0)) < 120:
			continue
		best.append(t)
	if best.is_empty():
		return {}
	best.sort_custom(func(a: Dictionary, c: Dictionary) -> bool: return int(a["rows"]) > int(c["rows"]))
	var tbl: Dictionary = best[r.randi() % mini(3, best.size())]
	var tn: String = str(tbl["name"])
	var cands: Array = []
	for c in Sandbox.cols_of(b, tn):
		var cn: String = str(c["name"])
		if int(c["pk"]) > 0:
			continue
		var lc: String = cn.to_lower()
		if str(c["type"]).to_upper().find("REAL") >= 0 or ["coment", "texto", "obs", "descr", "hora", "valor", "preco", "total", "peso", "nota", "msg", "mensagem"].any(func(k: String) -> bool: return lc.contains(k)):
			continue
		var d: Array = b.select("SELECT COUNT(DISTINCT \"%s\") AS d FROM \"%s\"" % [cn, tn])
		var nd: int = int(d[0]["d"]) if not d.is_empty() else 0
		if nd >= 4 and nd <= int(tbl["rows"]):
			cands.append({"c": cn, "nd": nd})
	if cands.is_empty():
		return {}
	# prefere coluna que liga (x_id) ou com bastante valor diferente
	cands.sort_custom(func(a: Dictionary, c: Dictionary) -> bool:
		return (1000 if str(a["c"]).ends_with("_id") else 0) + int(a["nd"]) > (1000 if str(c["c"]).ends_with("_id") else 0) + int(c["nd"]))
	var col: String = str(cands[r.randi() % mini(2, cands.size())]["c"])
	# valor que acha poucas linhas (até 5% da tabela): índice só ajuda quando o filtro separa pouco
	var lim: int = maxi(3, int(int(tbl["rows"]) * 0.05))
	var vals: Array = b.select("SELECT \"%s\" AS v FROM \"%s\" WHERE \"%s\" IS NOT NULL GROUP BY 1 HAVING COUNT(*) <= %d ORDER BY COUNT(*) DESC LIMIT 5" % [col, tn, col, lim])
	if vals.is_empty():
		return {}
	var v: Variant = vals[r.randi() % vals.size()]["v"]
	var slow: String = "SELECT *\nFROM %s\nWHERE %s = %s" % [tn, col, Sandbox.q(v)]
	var plan: Array = Sandbox.plan_of(b, slow)
	var secs: float = Sandbox.est_seconds(b, plan)
	var before: String = Sandbox.fmt_secs(secs)
	var msg: String = "A tela que busca %s por %s está lenta: leva %s em produção (o banco de lá é 2.000 vezes maior que a cópia). A consulta da tela é:\n\n%s\n\nCria um índice que resolva? Só o índice (CREATE INDEX), a consulta não muda." % [_pretty(tn), _pretty(col), before, slow]
	return {
		"id": "idx_%s_%s" % [tn, col], "kind": "indice", "own_check": true, "lvl": 3, "title": "Tela lenta: " + _pretty(tn),
		"msg": msg, "slow": slow, "table": tn, "col": col, "before_s": secs,
		"sol": "CREATE INDEX idx_%s_%s ON %s (%s)" % [tn, col, tn, col],
		"hint": "CREATE INDEX nome_do_indice ON %s (%s)  (o índice fica na coluna do WHERE)" % [tn, col],
		"concept": "CREATE INDEX", "chip": "Índice", "pay_mult": 1.2, "from": from,
	}


# ================================================================ escrita

static func escrita(b: SqlBox, r: RandomNumberGenerator, from: String) -> Dictionary:
	var kinds: Array = ["update", "delete", "insert"]
	kinds.shuffle()
	for k in kinds:
		var t: Dictionary = {}
		match k:
			"update":
				t = _w_update(b, r)
			"delete":
				t = _w_delete(b, r)
			"insert":
				t = _w_insert(b, r)
		if not t.is_empty():
			t["kind"] = "escrita"
			t["own_check"] = true
			t["from"] = from
			t["chip"] = "Escrita"
			t["pay_mult"] = 1.15
			t["lvl"] = 2
			t["id"] = "w_%s_%s" % [k, t["table"]]
			return t
	return {}


static func _w_update(b: SqlBox, r: RandomNumberGenerator) -> Dictionary:
	var nt: Dictionary = _named_table(b, r, true)
	if nt.is_empty():
		return {}
	var rows: Array = b.select("SELECT \"%s\" AS n, \"%s\" AS v FROM \"%s\" WHERE \"%s\" > 0 ORDER BY RANDOM() LIMIT 1" % [nt["name"], nt["num"], nt["t"], nt["num"]])
	if rows.is_empty():
		return {}
	var old: float = float(rows[0]["v"])
	var nv: float = round(old * 1.1 * 100.0) / 100.0
	var is_int: bool = str(rows[0]["v"]).find(".") < 0 and (rows[0]["v"] is int)
	if is_int:
		nv = float(int(round(old * 1.1)))
	var nvs: String = str(int(nv)) if is_int else ("%.2f" % nv)
	var who: String = str(rows[0]["n"])
	return {
		"sub": "update", "table": nt["t"], "expect_changed": 1,
		"title": "Atualizar " + _pretty(nt["num"]),
		"msg": "O %s de \"%s\" mudou: agora é %s. Atualiza no sistema? Só dele, tá? Os outros continuam iguais.%s" % [_pretty(nt["num"]), who, nvs.replace(".", ","), "" if is_int else " (No SQL o número usa ponto: %s.)" % nvs],
		"sol": "UPDATE %s SET %s = %s WHERE %s = %s" % [nt["t"], nt["num"], nvs, nt["name"], Sandbox.q(who)],
		"hint": "UPDATE %s SET %s = %s WHERE %s = '...'  (sem WHERE muda TODAS as linhas!)" % [nt["t"], nt["num"], nvs, nt["name"]],
		"concept": "UPDATE",
	}


static func _w_delete(b: SqlBox, r: RandomNumberGenerator) -> Dictionary:
	var nt: Dictionary = _named_table(b, r, false)
	if nt.is_empty():
		return {}
	var rows: Array = b.select("SELECT \"%s\" AS n FROM \"%s\" ORDER BY RANDOM() LIMIT 1" % [nt["name"], nt["t"]])
	if rows.is_empty():
		return {}
	var who: String = str(rows[0]["n"])
	var cols: Array = Sandbox.cols_of(b, nt["t"]).filter(func(c: Dictionary) -> bool: return str(c["name"]) != str(nt["pk"]))
	var names: PackedStringArray = []
	for c in cols:
		names.append("\"%s\"" % c["name"])
	var mx: Array = b.select("SELECT MAX(\"%s\") AS m FROM \"%s\"" % [nt["pk"], nt["t"]])
	var new_id: int = int(mx[0]["m"]) + 1 + r.randi_range(0, 3)
	# a cópia errada: mesmo cadastro, id novo
	var patch: String = "INSERT INTO \"%s\" (\"%s\", %s) SELECT %d, %s FROM \"%s\" WHERE \"%s\" = %s LIMIT 1;" % [
		nt["t"], nt["pk"], ", ".join(names), new_id, ", ".join(names), nt["t"], nt["name"], Sandbox.q(who)]
	return {
		"sub": "delete", "table": nt["t"], "sb_patch": patch, "expect_changed": 1,
		"title": "Cadastro duplicado",
		"msg": "\"%s\" foi cadastrado duas vezes na tabela %s. Apaga a cópia (a que tem o %s maior) e deixa a original. Cuidado pra não apagar as duas!" % [who, nt["t"], nt["pk"]],
		"sol": "DELETE FROM %s WHERE %s = %d" % [nt["t"], nt["pk"], new_id],
		"hint": "Primeiro ache: SELECT * FROM %s WHERE %s = '...'. Depois: DELETE FROM %s WHERE %s = (o id da cópia)" % [nt["t"], nt["name"], nt["t"], nt["pk"]],
		"concept": "DELETE",
	}


static func _w_insert(b: SqlBox, r: RandomNumberGenerator) -> Dictionary:
	var nt: Dictionary = _named_table(b, r, false)
	if nt.is_empty():
		return {}
	var rows: Array = b.select("SELECT * FROM \"%s\" ORDER BY RANDOM() LIMIT 1" % nt["t"])
	if rows.is_empty():
		return {}
	var src: Dictionary = rows[0]
	var cols: Array = []
	var vals: Array = []
	var lines: PackedStringArray = []
	var new_name: String = str(src[nt["name"]]) + " (novo)"
	for k in src.keys():
		if str(k) == str(nt["pk"]):
			continue
		var v: Variant = src[k]
		if str(k) == str(nt["name"]):
			v = new_name
		cols.append(str(k))
		vals.append(Sandbox.q(v))
		lines.append("%s: %s" % [k, "vazio" if v == null else str(v)])
	return {
		"sub": "insert", "table": nt["t"], "skip_col": nt["pk"], "expect_changed": 1,
		"title": "Cadastro novo",
		"msg": "Cadastra na tabela %s, por favor (o %s o banco escolhe sozinho):\n%s" % [nt["t"], nt["pk"], "\n".join(lines)],
		"sol": "INSERT INTO %s (%s) VALUES (%s)" % [nt["t"], ", ".join(PackedStringArray(cols)), ", ".join(PackedStringArray(vals))],
		"hint": "INSERT INTO %s (coluna1, coluna2, ...) VALUES ('valor1', 'valor2', ...)  (vazio = NULL)" % nt["t"],
		"concept": "INSERT",
	}


# ================================================================ modelagem

## Tabela nova para uma necessidade do negócio. "fields": [{k, names, type}], "ref": tabela que precisa ligar.
const MODELS: Array = [
	{"id": "avaliacoes", "title": "Guardar avaliações", "ref": "people",
		"msg": "Queremos que %s deem nota de 1 a 5 e deixem um comentário. Cria a tabela pra guardar: quem avaliou, a nota, o comentário e a data.",
		"fields": [{"k": "nota", "names": ["nota", "estrelas", "avaliacao", "pontuacao", "score"], "type": "num"},
			{"k": "comentario", "names": ["comentario", "texto", "obs", "observacao", "mensagem", "descricao"], "type": "txt"},
			{"k": "data", "names": ["data", "dia", "criado_em", "data_avaliacao", "quando", "em"], "type": "date"}]},
	{"id": "fornecedores", "title": "Cadastro de fornecedores", "ref": "",
		"msg": "A gente anota fornecedor num caderno e perde tudo. Cria uma tabela de fornecedores: nome, telefone, cidade e se ainda está ativo.",
		"fields": [{"k": "nome", "names": ["nome", "razao_social", "fornecedor", "empresa"], "type": "txt"},
			{"k": "telefone", "names": ["telefone", "fone", "celular", "contato", "tel"], "type": "txt"},
			{"k": "cidade", "names": ["cidade", "municipio", "local"], "type": "txt"},
			{"k": "ativo", "names": ["ativo", "situacao", "status", "ativa"], "type": "any"}]},
	{"id": "agendamentos", "title": "Agenda de horários", "ref": "people",
		"msg": "Vamos começar a marcar horário. Cria a tabela de agendamentos: de quem é, o dia e a hora, o que vai ser feito e a situação (marcado, feito ou cancelado).",
		"fields": [{"k": "quando", "names": ["data_hora", "quando", "data", "dia", "horario", "inicio", "hora"], "type": "date"},
			{"k": "servico", "names": ["servico", "descricao", "tipo", "atividade", "motivo", "o_que"], "type": "txt"},
			{"k": "situacao", "names": ["situacao", "status", "estado"], "type": "txt"}]},
	{"id": "cupons", "title": "Cupons de desconto", "ref": "", "unique": "codigo",
		"msg": "O marketing quer cupom de desconto. Cria a tabela: o código do cupom (não pode repetir!), o desconto em porcentagem e até quando vale.",
		"fields": [{"k": "codigo", "names": ["codigo", "cupom", "code"], "type": "txt"},
			{"k": "desconto", "names": ["desconto", "percentual", "porcentagem", "pct", "desconto_pct"], "type": "num"},
			{"k": "validade", "names": ["validade", "valido_ate", "vence_em", "expira_em", "data_fim", "ate"], "type": "date"}]},
	{"id": "entregas", "title": "Controle de entregas", "ref": "order",
		"msg": "Precisamos controlar as entregas. Cria a tabela: de qual %s é, o endereço, a data prevista e se já foi entregue.",
		"fields": [{"k": "endereco", "names": ["endereco", "rua", "logradouro", "destino", "local"], "type": "txt"},
			{"k": "previsao", "names": ["data_prevista", "previsao", "prevista", "data", "prazo", "data_entrega"], "type": "date"},
			{"k": "entregue", "names": ["entregue", "status", "situacao", "feita", "concluida"], "type": "any"}]},
]


static func modelo(b: SqlBox, r: RandomNumberGenerator, from: String, done: Array) -> Dictionary:
	var people: String = _find_table(b, PEOPLE_HINT)
	var orders: String = _find_table(b, ORDER_HINT)
	var existing: Array = []
	for tb in b.tables:
		existing.append(str(tb["name"]).to_lower())
	var fresh: Array = MODELS.filter(func(m: Dictionary) -> bool: return not existing.has(str(m["id"])))
	var opts: Array = fresh.filter(func(m: Dictionary) -> bool:
		if done.has(str(m["id"])):
			return false
		if str(m["ref"]) == "people" and people == "":
			return false
		if str(m["ref"]) == "order" and orders == "":
			return false
		return true)
	if opts.is_empty():
		opts = fresh.filter(func(m: Dictionary) -> bool: return str(m["ref"]) == "")
	if opts.is_empty():
		return {}
	var m: Dictionary = opts[r.randi() % opts.size()]
	var ref: String = people if str(m["ref"]) == "people" else (orders if str(m["ref"]) == "order" else "")
	var msg: String = str(m["msg"])
	if msg.find("%s") >= 0:
		msg = msg % _pretty(ref)
	var parts: PackedStringArray = ["  id INTEGER PRIMARY KEY"]
	if ref != "":
		var rpk: String = Sandbox.int_pk(b, ref)
		parts.append("  %s_id INTEGER REFERENCES %s(%s)" % [ref.trim_suffix("s"), ref, rpk if rpk != "" else "id"])
	for f in m["fields"]:
		var ty: String = {"num": "INTEGER", "txt": "TEXT", "date": "TEXT", "any": "TEXT"}[str(f["type"])]
		var extra: String = " UNIQUE" if str(m.get("unique", "")) == str(f["k"]) else ""
		parts.append("  %s %s%s" % [(f["names"] as Array)[0], ty, extra])
	var sol: String = "CREATE TABLE %s (\n%s\n)" % [m["id"], ",\n".join(parts)]
	return {
		"id": "model_" + str(m["id"]), "kind": "modelo", "own_check": true, "lvl": 3, "title": str(m["title"]),
		"msg": msg, "model": m["id"], "ref": ref, "sol": sol,
		"hint": "CREATE TABLE nome (id INTEGER PRIMARY KEY, coluna TIPO, ...)" + (", outra_id INTEGER REFERENCES %s(id)" % ref if ref != "" else ""),
		"concept": "CREATE TABLE", "chip": "Modelagem", "pay_mult": 1.3, "from": from,
	}


static func model_spec(id: String) -> Dictionary:
	for m in MODELS:
		if str(m["id"]) == id:
			return m
	return {}


# ================================================================ pegadinha de dado

## Texto sujo (espaço e maiúscula) ou NULL numa coluna de categoria. Devolve o pedido com "patch" para o banco do dia.
static func pegadinha(b: SqlBox, r: RandomNumberGenerator, from: String) -> Dictionary:
	var opts: Array = []
	for t in _tables(b):
		var tn: String = str(t["name"])
		var pk: String = Sandbox.int_pk(b, tn)
		if pk == "" or int(t.get("rows", 0)) < 12:
			continue
		for c in Sandbox.cols_of(b, tn):
			var cn: String = str(c["name"])
			var ty: String = str(c["type"])
			if int(c["pk"]) > 0 or cn.ends_with("_id") or cn.contains("data") or not (ty.find("TEXT") >= 0 or ty == ""):
				continue
			var d: Array = b.select("SELECT COUNT(DISTINCT \"%s\") AS d, SUM(\"%s\" IS NULL) AS nn FROM \"%s\"" % [cn, cn, tn])
			if d.is_empty():
				continue
			var nd: int = int(d[0]["d"])
			if nd >= 2 and nd <= 12 and int(d[0].get("nn", 0)) == 0:
				opts.append({"t": tn, "pk": pk, "c": cn})
	if opts.is_empty():
		return {}
	var o: Dictionary = opts[r.randi() % opts.size()]
	var tn2: String = str(o["t"])
	var cn2: String = str(o["c"])
	var pk2: String = str(o["pk"])
	var vals: Array = b.select("SELECT \"%s\" AS v, COUNT(*) AS n FROM \"%s\" GROUP BY 1 HAVING COUNT(*) >= 4 ORDER BY RANDOM() LIMIT 1" % [cn2, tn2])
	if vals.is_empty():
		return {}
	var v: String = str(vals[0]["v"])
	var ids: Array = b.select("SELECT \"%s\" AS id FROM \"%s\" WHERE \"%s\" = %s ORDER BY RANDOM() LIMIT 2" % [pk2, tn2, cn2, Sandbox.q(v)])
	if ids.size() < 2:
		return {}
	var a: int = int(ids[0]["id"])
	var c2: int = int(ids[1]["id"])
	var trap: String = "sujo" if r.randf() < 0.55 else "null"
	var t: Dictionary = {"kind": "write", "lvl": 2, "from": from, "chip": "Dados sujos", "trap": trap, "table": tn2, "col": cn2, "val": v, "concept": "WHERE"}
	if trap == "sujo":
		var v1: String = " " + _ascii_case(v, true)
		var v2: String = _ascii_case(v, false) + " "
		t["patch"] = "UPDATE \"%s\" SET \"%s\" = %s WHERE \"%s\" = %d; UPDATE \"%s\" SET \"%s\" = %s WHERE \"%s\" = %d;" % [
			tn2, cn2, Sandbox.q(v1), pk2, a, tn2, cn2, Sandbox.q(v2), pk2, c2]
		t["unpatch"] = "UPDATE \"%s\" SET \"%s\" = %s WHERE \"%s\" IN (%d, %d);" % [tn2, cn2, Sandbox.q(v), pk2, a, c2]
		t["id"] = "trap_sujo_%s_%s" % [tn2, cn2]
		t["title"] = "Quantos são \"%s\"?" % v
		t["msg"] = "Quantos registros de %s são \"%s\" em %s? Só o número. (Esse cadastro foi digitado à mão por muita gente diferente...)" % [_pretty(tn2), v, _pretty(cn2)]
		t["sol"] = "SELECT COUNT(*) AS total FROM %s WHERE LOWER(TRIM(%s)) = LOWER('%s')" % [tn2, cn2, v.replace("'", "''")]
		t["naive"] = "SELECT COUNT(*) AS total FROM %s WHERE %s = '%s'" % [tn2, cn2, v.replace("'", "''")]
		t["hint"] = "Veja como está escrito de verdade: SELECT DISTINCT %s FROM %s. Depois use LOWER(TRIM(%s)) no WHERE." % [cn2, tn2, cn2]
		t["explain"] = "Pegadinha: tinha \"%s\" escrito com espaço e com maiúscula diferente. TRIM tira os espaços das pontas e LOWER deixa tudo minúsculo, aí as variações contam juntas." % v
		t["concept"] = "WHERE"
	else:
		t["patch"] = "UPDATE \"%s\" SET \"%s\" = NULL WHERE \"%s\" IN (%d, %d);" % [tn2, cn2, pk2, a, c2]
		t["unpatch"] = "UPDATE \"%s\" SET \"%s\" = %s WHERE \"%s\" IN (%d, %d);" % [tn2, cn2, Sandbox.q(v), pk2, a, c2]
		t["id"] = "trap_null_%s_%s" % [tn2, cn2]
		t["title"] = "Quantos não são \"%s\"?" % v
		t["msg"] = "Quantos registros de %s NÃO são \"%s\" em %s? Conta todo mundo que não é \"%s\", inclusive quem ficou com %s em branco no cadastro." % [_pretty(tn2), v, _pretty(cn2), v, _pretty(cn2)]
		t["sol"] = "SELECT COUNT(*) AS total FROM %s WHERE %s <> '%s' OR %s IS NULL" % [tn2, cn2, v.replace("'", "''"), cn2]
		t["naive"] = "SELECT COUNT(*) AS total FROM %s WHERE %s <> '%s'" % [tn2, cn2, v.replace("'", "''")]
		t["hint"] = "Campo em branco é NULL, e NULL <> 'x' não é verdadeiro nem falso: a linha some. Some com OR %s IS NULL." % cn2
		t["explain"] = "Pegadinha: 2 linhas estavam com %s vazio (NULL). NULL <> '%s' dá \"não sei\", e o WHERE joga fora. Por isso precisa do OR %s IS NULL." % [cn2, v, cn2]
		t["concept"] = "IS NULL"
	t["hint"] = str(t["hint"])
	return t


## Troca a caixa só das letras sem acento (o LOWER do SQLite não mexe em acento: 'Ã' continuaria 'Ã').
static func _ascii_case(v: String, up: bool) -> String:
	var out: String = ""
	for ch in v:
		var code: int = ch.unicode_at(0)
		if code < 128:
			out += ch.to_upper() if up else ch.to_lower()
		else:
			out += ch
	return out


# ================================================================ incidente ao vivo

## Estraga uma linha do banco do dia (valor negativo, data no futuro ou cadastro em dobro).
## Ele precisa achar a linha com SELECT: o resultado dele tem que trazer a chave dela, com até 5 linhas.
static func incidente(b: SqlBox, r: RandomNumberGenerator, from: String, today: String) -> Dictionary:
	var opts: Array = []
	for t in _tables(b):
		var tn: String = str(t["name"])
		var pk: String = Sandbox.int_pk(b, tn)
		if pk == "" or int(t.get("rows", 0)) < 15:
			continue
		for c in Sandbox.cols_of(b, tn):
			var cn: String = str(c["name"])
			var ty: String = str(c["type"])
			if int(c["pk"]) > 0 or cn.ends_with("_id"):
				continue
			if (ty.find("REAL") >= 0 or ty.find("INT") >= 0 or ty.find("NUM") >= 0) and NUM_COLS.has(cn.to_lower()) or cn.to_lower() in ["quantidade", "qtd", "total", "preco_unit"]:
				var neg: Array = b.select("SELECT COUNT(*) AS n FROM \"%s\" WHERE \"%s\" < 0" % [tn, cn])
				if not neg.is_empty() and int(neg[0]["n"]) == 0:
					opts.append({"t": tn, "pk": pk, "c": cn, "how": "negativo"})
			elif cn.contains("data") or cn.ends_with("_em"):
				var fut: Array = b.select("SELECT COUNT(*) AS n FROM \"%s\" WHERE \"%s\" > '2030'" % [tn, cn])
				if not fut.is_empty() and int(fut[0]["n"]) == 0:
					opts.append({"t": tn, "pk": pk, "c": cn, "how": "futuro"})
	if opts.is_empty():
		return {}
	var o: Dictionary = opts[r.randi() % opts.size()]
	var tn2: String = str(o["t"])
	var ids: Array = b.select("SELECT \"%s\" AS id FROM \"%s\" ORDER BY RANDOM() LIMIT 1" % [o["pk"], tn2])
	if ids.is_empty():
		return {}
	var id: int = int(ids[0]["id"])
	var orig: Array = b.select("SELECT \"%s\" AS v FROM \"%s\" WHERE \"%s\" = %d" % [o["c"], tn2, o["pk"], id])
	var ov: Variant = orig[0]["v"] if not orig.is_empty() else null
	var t: Dictionary = {"kind": "incidente", "own_check": true, "lvl": 2, "from": from, "chip": "INCIDENTE", "table": tn2,
		"pk": o["pk"], "bad_id": id, "col": o["c"], "how": o["how"], "pay_mult": 1.4, "concept": "WHERE", "incident": true}
	if str(o["how"]) == "negativo":
		t["patch"] = "UPDATE \"%s\" SET \"%s\" = -ABS(COALESCE(\"%s\", 0)) - 137 WHERE \"%s\" = %d;" % [tn2, o["c"], o["c"], o["pk"], id]
		t["title"] = "ALERTA: %s negativo" % _pretty(str(o["c"]))
		t["msg"] = "URGENTE! O painel de %s está mostrando %s NEGATIVO. Isso não existe! Acha a linha estragada pra gente consertar. Me manda uma consulta que traga ela (no máximo 5 linhas no resultado)." % [_pretty(tn2), _pretty(str(o["c"]))]
		t["sol"] = "SELECT * FROM %s WHERE %s < 0" % [tn2, o["c"]]
		t["hint"] = "Valor negativo: WHERE %s < 0" % o["c"]
	else:
		t["patch"] = "UPDATE \"%s\" SET \"%s\" = '2099-' || substr(COALESCE(\"%s\", '%s'), 6) WHERE \"%s\" = %d;" % [tn2, o["c"], o["c"], today, o["pk"], id]
		t["title"] = "ALERTA: data do futuro"
		t["msg"] = "URGENTE! O relatório de %s quebrou: tem registro com %s no FUTURO, tipo ano 2099. Acha a linha pra gente consertar. Me manda uma consulta que traga ela (no máximo 5 linhas)." % [_pretty(tn2), _pretty(str(o["c"]))]
		t["sol"] = "SELECT * FROM %s WHERE %s > '2030-01-01'" % [tn2, o["c"]]
		t["hint"] = "Datas são texto AAAA-MM-DD: WHERE %s > '2030-01-01' pega as datas absurdas." % o["c"]
	t["unpatch"] = "UPDATE \"%s\" SET \"%s\" = %s WHERE \"%s\" = %d;" % [tn2, o["c"], Sandbox.q(ov), o["pk"], id]
	t["id"] = "inc_%s_%s" % [tn2, o["c"]]
	return t
