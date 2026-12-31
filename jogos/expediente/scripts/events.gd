class_name Events
extends RefCounted
## Diretor de eventos: sorteia o que acontece no dia (semente fixa por empresa e dia de casa),
## com peso, tempo para repetir, condições, no máximo 1 crise e 20% dos dias tranquilos.
## Os efeitos e as tarefas ficam no EventsDirector (scripts/sys/events_director.gd).
## Também monta as tarefas SQL "geradas" a partir do esquema da empresa (patch no banco do dia).

static var _all: Array = []

const CARDS: Array = [
	{"id": "cafe_duplo", "name": "Café duplo", "text": "Prazos +15%, mas o humor do chefe cai mais rápido.", "cargo": 0},
	{"id": "foco", "name": "Modo foco", "text": "Ninguém vem na sua mesa até 12:00 (tudo pelo chat). Pagamento +10%.", "cargo": 0},
	{"id": "bom_humor", "name": "Chefe de bom humor", "text": "O humor do chefe começa em 85.", "cargo": 0},
	{"id": "rascunho", "name": "Rascunho limpo", "text": "Entregar sem ter rodado antes paga +30%.", "cargo": 0},
	{"id": "detetive", "name": "Faro de detetive", "text": "Mistério garantido hoje. Resolver vale +8 de reputação.", "cargo": 0},
	{"id": "vizinhanca", "name": "Boa vizinhança", "text": "Todo o time começa o dia gostando um pouco mais de você.", "cargo": 0},
	{"id": "extra", "name": "Pedido extra", "text": "Chega mais um pedido do prédio. Pagamento +10%.", "cargo": 0},
	{"id": "aposta", "name": "Aposta do chefe", "text": "Nota S ou A dobra o bônus. C ou pior: -10 de reputação.", "cargo": 2},
	{"id": "sem_atraso", "name": "Sem atraso", "text": "Entregue no prazo paga +25%. Atrasado não paga nada.", "cargo": 2},
]


static func all() -> Array:
	if _all.is_empty():
		var v: Variant = JSON.parse_string(FileAccess.get_file_as_string("res://data/eventos.json"))
		if v is Array:
			_all = v
	return _all


static func by_id(id: String) -> Dictionary:
	for e in all():
		if str(e["id"]) == id:
			return e
	return {}


static func save_data() -> Dictionary:
	var ev: Dictionary = G.ensure_car(G.company, "ev", {})
	for k in ["last", "flags"]:
		if not ev.has(k) or typeof(ev[k]) != TYPE_DICTIONARY:
			ev[k] = {}
	for k in ["pending", "log"]:
		if not ev.has(k) or typeof(ev[k]) != TYPE_ARRAY:
			ev[k] = []
	return ev


## ctx: {day_n, cargo, size, kinds (tipos de andar), props (Callable(kinds)->bool), customers, birthday (pid ou ""),
##       weekday, month_end, blackfriday, eventos (Unlocks), crises (Unlocks)}
## Devolve [{id, at}] em ordem de hora.
static func plan(ctx: Dictionary) -> Array:
	var r: RandomNumberGenerator = RandomNumberGenerator.new()
	var day_n: int = int(ctx["day_n"])
	r.seed = hash(G.company + ":eventos:" + str(day_n))
	var sv: Dictionary = save_data()
	var out: Array = []
	var used: Dictionary = {}
	# cadeias pendentes primeiro
	var keep: Array = []
	for p in sv["pending"]:
		if int(p["day"]) <= day_n:
			if int(p["day"]) == day_n and not by_id(str(p["id"])).is_empty():
				out.append(_at(r, by_id(str(p["id"]))))
				used[str(p["id"])] = true
		else:
			keep.append(p)
	sv["pending"] = keep
	# calendário
	if int(ctx.get("weekday", 0)) == 4:
		out.append(_at(r, by_id("sexta")))
	if str(ctx.get("birthday", "")) != "":
		var b: Dictionary = _at(r, by_id("aniversario"))
		b["pid"] = str(ctx["birthday"])
		out.append(b)
	if bool(ctx.get("month_end", false)):
		out.append(_at(r, by_id("fechamento")))
	if not bool(ctx.get("eventos", false)):
		return _sorted(out)
	if bool(ctx.get("blackfriday", false)) and bool(ctx.get("customers", false)):
		out.append(_at(r, by_id("blackfriday")))
	# 20% dos dias: só o calendário
	if r.randf() < 0.2:
		return _sorted(out)
	var budget: int = 1 + (1 if int(ctx.get("cargo", 0)) >= 2 and r.randf() < 0.45 else 0)
	var crises: bool = bool(ctx.get("crises", false)) and int(ctx.get("home_days", 0)) >= 2
	var weather_done: bool = false
	var crisis_done: bool = false
	for k in budget:
		var pool: Array = []
		var wsum: float = 0.0
		for e in all():
			var id: String = str(e["id"])
			var fam: String = str(e["fam"])
			if used.has(id) or fam == "calendario" or fam == "cadeia":
				continue
			if fam == "crise" and (not crises or crisis_done):
				continue
			if id in ["chuva", "tempestade"] and weather_done:
				continue
			if not _ok(e, ctx):
				continue
			var since: int = day_n - int(sv["last"].get(id, -999))
			var cd: int = max(1, int(e.get("cd", 3)))
			if since < cd:
				continue
			var w: float = float(e.get("w", 1)) * minf(1.0, float(since) / float(cd * 2))
			if w <= 0.0:
				continue
			pool.append([e, w])
			wsum += w
		if pool.is_empty():
			break
		var x: float = r.randf() * wsum
		for pw in pool:
			x -= float(pw[1])
			if x <= 0.0:
				var e2: Dictionary = pw[0]
				out.append(_at(r, e2))
				used[str(e2["id"])] = true
				if str(e2["fam"]) == "crise":
					crisis_done = true
				if str(e2["id"]) in ["chuva", "tempestade"]:
					weather_done = true
				break
	return _sorted(out)


static func _sorted(a: Array) -> Array:
	a.sort_custom(func(x: Dictionary, y: Dictionary) -> bool: return float(x["at"]) < float(y["at"]))
	return a


static func _at(r: RandomNumberGenerator, e: Dictionary) -> Dictionary:
	var w: Array = e.get("at", [600, 700])
	return {"id": str(e["id"]), "at": float(r.randi_range(int(w[0]), int(w[1]))), "fired": false}


static func _ok(e: Dictionary, ctx: Dictionary) -> bool:
	var wh: Dictionary = e.get("when", {})
	if wh.has("size") and not (wh["size"] as Array).has(str(ctx.get("size", ""))):
		return false
	if int(wh.get("cargo_min", 0)) > int(ctx.get("cargo", 0)):
		return false
	if bool(wh.get("customers", false)) and not bool(ctx.get("customers", false)):
		return false
	if wh.has("prop") and not bool((ctx["props"] as Callable).call(wh["prop"])):
		return false
	if wh.has("floors"):
		var hit: bool = false
		for k in wh["floors"]:
			if (ctx.get("kinds", []) as Array).has(k):
				hit = true
		if not hit:
			return false
	# no começo numa empresa, só eventos leves
	if str(e["fam"]) == "crise" and int(ctx.get("home_days", 0)) < 2:
		return false
	return true


## 3 cartas do dia (fixas pela data), só as do cargo.
static func cards(cargo: int, day_n: int) -> Array:
	var r: RandomNumberGenerator = RandomNumberGenerator.new()
	r.seed = hash(G.company + ":cartas:" + str(day_n))
	var pool: Array = CARDS.filter(func(c: Dictionary) -> bool: return int(c["cargo"]) <= cargo)
	var out: Array = []
	while out.size() < 3 and not pool.is_empty():
		var i: int = r.randi() % pool.size()
		out.append(pool[i])
		pool.remove_at(i)
	return out


# ---------------------------------------------------------------- tarefas geradas pelo esquema

const TEXT_COLS: Array = ["nome", "categoria", "cidade", "bairro", "modelo", "segmento", "empresa", "tipo", "genero", "item", "assunto", "motivo", "cargo", "especie"]
const DATE_HINTS: Array = ["data", "_em", "inicio", "checkin", "checkout", "nascimento", "aberta", "admitido", "lancado", "entrega", "vence"]


static func _company_tables(sql: SqlBox) -> Array:
	return sql.tables.filter(func(t: Dictionary) -> bool: return not bool(t.get("world", false)) and not str(t["name"]).ends_with("_backup"))


static func _cols(t: Dictionary) -> Array:
	var out: Array = []
	for c in t["cols"]:
		out.append(str(c["name"]))
	return out


static func _pick(r: RandomNumberGenerator, a: Array) -> Variant:
	return a[r.randi() % a.size()]


## {patch, title, msg, sol, hint, concept} ou {} se a empresa não tem onde aplicar
static func gen(kind: String, sql: SqlBox, r: RandomNumberGenerator) -> Dictionary:
	match kind:
		"apagou":
			var cand: Array = _company_tables(sql).filter(func(t: Dictionary) -> bool: return _cols(t).has("id") and int(t["rows"]) >= 20)
			if cand.is_empty():
				return {}
			var t: Dictionary = _pick(r, cand)
			var n: String = str(t["name"])
			return {"patch": "CREATE TABLE %s_backup AS SELECT * FROM %s; DELETE FROM %s WHERE id IN (SELECT id FROM %s ORDER BY random() LIMIT %d)" % [n, n, n, n, r.randi_range(4, 7)],
				"title": "O que sumiu de %s?" % n,
				"msg": "Apaguei linhas de %s sem querer. Tem cópia em %s_backup. Me lista as linhas que sumiram?" % [n, n],
				"sol": "SELECT * FROM %s_backup EXCEPT SELECT * FROM %s" % [n, n],
				"hint": "SELECT * FROM %s_backup EXCEPT SELECT * FROM %s (ou LEFT JOIN pelo id e fica com quem veio NULL)." % [n, n],
				"concept": "NOT EXISTS"}
		"sujo":
			var opts: Array = []
			for t in _company_tables(sql):
				var cs: Array = _cols(t)
				if not cs.has("id"):
					continue
				for c in cs:
					if TEXT_COLS.has(c):
						opts.append([str(t["name"]), c])
			if opts.is_empty():
				return {}
			var o: Array = _pick(r, opts)
			return {"patch": "UPDATE %s SET %s = ' ' || %s || '  ' WHERE id IN (SELECT id FROM %s WHERE %s IS NOT NULL ORDER BY random() LIMIT %d)" % [o[0], o[1], o[1], o[0], o[1], r.randi_range(4, 7)],
				"title": "Espaço sobrando em %s" % o[0],
				"msg": "A planilha nova deixou espaço sobrando no %s de alguns %s. Me lista id e %s dessas linhas?" % [o[1], o[0], o[1]],
				"sol": "SELECT id, %s FROM %s WHERE %s <> TRIM(%s)" % [o[1], o[0], o[1], o[1]],
				"hint": "TRIM(%s) tira os espaços das pontas. Compare: WHERE %s <> TRIM(%s)." % [o[1], o[1], o[1]],
				"concept": "WHERE"}
		"futuro":
			var opts2: Array = []
			for t in _company_tables(sql):
				var cs2: Array = _cols(t)
				if not cs2.has("id"):
					continue
				for c in cs2:
					var is_date: bool = false
					for h in DATE_HINTS:
						if str(c).find(h) >= 0:
							is_date = true
					if not is_date:
						continue
					var smp: Array = sql.select("SELECT %s AS v FROM %s WHERE %s IS NOT NULL LIMIT 1" % [c, t["name"], c])
					if smp.is_empty() or not RegEx.create_from_string("^\\d{4}-\\d{2}-\\d{2}").search(str(smp[0]["v"])):
						continue
					opts2.append([str(t["name"]), c])
			if opts2.is_empty():
				return {}
			var o2: Array = _pick(r, opts2)
			var td: String = sql.today
			return {"patch": "UPDATE %s SET %s = date('%s', '+' || (abs(random()) %% 200 + 20) || ' days') || substr(%s, 11) WHERE id IN (SELECT id FROM %s WHERE %s IS NOT NULL ORDER BY random() LIMIT %d)" % [o2[0], o2[1], td, o2[1], o2[0], o2[1], r.randi_range(3, 6)],
				"title": "Datas do futuro em %s" % o2[0],
				"msg": "Tem %s com %s depois de hoje (%s). Me lista id e %s dessas linhas?" % [o2[0], o2[1], td, o2[1]],
				"sol": "SELECT id, %s FROM %s WHERE date(%s) > '%s'" % [o2[1], o2[0], o2[1], td],
				"hint": "date(%s) > '%s' pega o que está no futuro." % [o2[1], td],
				"concept": "datas"}
		"orfaos":
			var opts3: Array = []
			for t in _company_tables(sql):
				var cs3: Array = _cols(t)
				for c in cs3:
					if not str(c).ends_with("_id"):
						continue
					var ref: String = ref_table(sql, str(c).trim_suffix("_id"))
					if ref == "" or ref == str(t["name"]):
						continue
					opts3.append([str(t["name"]), c, ref, cs3])
			if opts3.is_empty():
				return {}
			var o3: Array = _pick(r, opts3)
			var sel: PackedStringArray = []
			for c in o3[3]:
				if c == o3[1]:
					sel.append("90000 + rowid")
				elif c == "id":
					sel.append("(SELECT MAX(id) FROM %s) + rowid" % o3[0])
				else:
					sel.append(str(c))
			var cols3: PackedStringArray = PackedStringArray(o3[3])
			return {"patch": "INSERT INTO %s (%s) SELECT %s FROM %s WHERE rowid IN (SELECT rowid FROM %s ORDER BY random() LIMIT 3)" % [o3[0], ", ".join(cols3), ", ".join(sel), o3[0], o3[0]],
				"title": "%s sem %s" % [o3[0], o3[2]],
				"msg": "A auditoria achou %s com %s que não existe em %s. Me lista essas linhas de %s (as com %s preenchido)." % [o3[0], o3[1], o3[2], o3[0], o3[1]],
				"sol": "SELECT x.* FROM %s x LEFT JOIN %s r ON r.id = x.%s WHERE r.id IS NULL AND x.%s IS NOT NULL" % [o3[0], o3[2], o3[1], o3[1]],
				"hint": "LEFT JOIN %s r ON r.id = x.%s e fica com quem veio r.id IS NULL." % [o3[2], o3[1]],
				"concept": "LEFT JOIN"}
	return {}


## cliente_id -> clientes, pais_id -> paises, filial -> filiais, item -> cardapio...
static func ref_table(sql: SqlBox, base: String) -> String:
	var b: String = base.get_slice("_", base.get_slice_count("_") - 1)
	var cands: Array = [b + "s", b + "es", b.trim_suffix("l") + "is", b.trim_suffix("ao") + "oes", b.trim_suffix("m") + "ns", b]
	if b == "item":
		cands.append("cardapio")
	for c in cands:
		for t in sql.tables:
			if str(t["name"]) == c and _cols(t).has("id"):
				return c
	return ""
