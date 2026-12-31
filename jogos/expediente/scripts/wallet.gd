class_name Wallet
extends RefCounted
## Dinheiro fora do trabalho: holerite da sexta, carteira (saldo, poupança, extrato),
## "Minha vida em SQL" (banco SQLite com a própria vida) e "Desafios do bolso".

const BOLSO_CASH: float = 5.0

## Perguntas do bolso: [pergunta, solução]. Valem para qualquer jogador (sempre têm resposta).
const BOLSO: Array = [
	["Quanto você ganhou de salário no total? (uma coluna: total)", "SELECT SUM(valor) AS total FROM extrato WHERE categoria = 'salario'"],
	["Quantos dias você já trabalhou? (uma coluna)", "SELECT COUNT(*) AS dias FROM dias"],
	["Seu maior ganho num dia: empresa e valor, só a linha maior.", "SELECT empresa, ganho FROM dias ORDER BY ganho DESC LIMIT 1"],
	["Quanto entrou e quanto saiu? Duas colunas: entrou, saiu (saiu positivo).", "SELECT SUM(CASE WHEN valor > 0 THEN valor ELSE 0 END) AS entrou, SUM(CASE WHEN valor < 0 THEN -valor ELSE 0 END) AS saiu FROM extrato"],
	["Total por categoria do extrato, do maior para o menor (categoria, total).", "SELECT categoria, SUM(valor) AS total FROM extrato GROUP BY categoria ORDER BY total DESC"],
	["Em quantas empresas diferentes você já trabalhou?", "SELECT COUNT(DISTINCT empresa) AS empresas FROM dias"],
	["Média de minutos por dia de trabalho (uma coluna).", "SELECT AVG(minutos) AS media FROM dias"],
	["Dias com nota S ou A: empresa e nota.", "SELECT empresa, nota FROM dias WHERE nota IN ('S', 'A')"],
]


# ---------------------------------------------------------------- holerite

static func payslip(s: Dictionary) -> PlaceWindow:
	var pw: PlaceWindow = PlaceWindow.make("Holerite", str(s.get("label", "")), Color("16a34a"), 820)
	Sfx.play("paper")
	var v: VBoxContainer = pw.body
	v.add_child(UI.label("SALÁRIOS DA SEMANA", 13, UI.MUTED, G.font_bold))
	for d in s.get("days", []):
		v.add_child(_line("%s · %s (%s)" % [d.get("label", ""), d.get("c", ""), d.get("grade", "")], float(d.get("v", 0.0))))
	if float(s.get("extra", 0.0)) > 0.0:
		v.add_child(_line("Extras (freelas, prêmios)", float(s["extra"])))
	v.add_child(HSeparator.new())
	v.add_child(UI.label("CONTAS (%s)" % s.get("home", ""), 13, UI.MUTED, G.font_bold))
	for b in s.get("bills", []):
		v.add_child(_line(str(b["n"]), -float(b["v"])))
	if float(s.get("forgiven", 0.0)) > 0.5:
		v.add_child(UI.wrap_label("Faltou %s: a conta fica perdoada esta semana. O saldo nunca fica negativo." % G.money_str(float(s["forgiven"])), 15, Color("fde68a")))
	if float(s.get("interest", 0.0)) > 0.0:
		v.add_child(_line("Rendimento da poupança (%s%%)" % str(float(s["rate"]) * 100.0), float(s["interest"])))
	v.add_child(HSeparator.new())
	var tot: HBoxContainer = UI.hbox(10)
	var l: Label = UI.label("Saldo depois das contas", 22, Color.WHITE, G.font_bold)
	l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	tot.add_child(l)
	tot.add_child(UI.label(G.money_str(float(s.get("money", 0.0))), 26, Color("86efac"), G.font_mono_bold))
	v.add_child(tot)
	v.add_child(UI.label("Poupança: " + G.money_str(float(s.get("savings", 0.0))), 16, Color("93c5fd"), G.font_mono))
	return pw


static func _line(n: String, val: float) -> HBoxContainer:
	var h: HBoxContainer = UI.hbox(10)
	var l: Label = UI.label(n, 17, Color("e2e8f0"))
	l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h.add_child(l)
	h.add_child(UI.label(("+" if val >= 0 else "-") + G.money_str(absf(val)), 17, Color("86efac") if val >= 0 else Color("fca5a5"), G.font_mono))
	return h


# ---------------------------------------------------------------- carteira

static func open() -> PlaceWindow:
	var pw: PlaceWindow = PlaceWindow.make("Carteira", "Saldo, poupança e extrato", Color("16a34a"), 1080)
	_page(pw, "carteira")
	return pw


static func _page(pw: PlaceWindow, page: String) -> void:
	pw.clear()
	var tabs: HBoxContainer = UI.hbox(8)
	for t in [["carteira", "Carteira"], ["sql", "Minha vida em SQL"], ["bolso", "Desafios do bolso"]]:
		var id: String = str(t[0])
		tabs.add_child(UI.action(str(t[1]), Color("16a34a") if id == page else Color("334155"), func() -> void: _page(pw, id), false, 15))
	pw.body.add_child(tabs)
	match page:
		"carteira":
			_carteira(pw)
		"sql":
			var box: SqlBox = life_db()
			pw.body.add_child(UI.wrap_label("Sua vida num banco de verdade. Consulte à vontade (só leitura).", 16, UI.MUTED))
			pw.body.add_child(SqlPanel.make(box, "", "", false, true))
		"bolso":
			_bolso(pw)


static func _carteira(pw: PlaceWindow) -> void:
	var d: Dictionary = Life.data()
	var v: VBoxContainer = pw.body
	var row: HBoxContainer = UI.hbox(30)
	var a: VBoxContainer = UI.vbox(2)
	a.add_child(UI.label("SALDO", 13, UI.MUTED, G.font_bold))
	a.add_child(UI.label(G.money_str(Life.money()), 34, Color("86efac"), G.font_mono_bold))
	row.add_child(a)
	var b: VBoxContainer = UI.vbox(2)
	b.add_child(UI.label("POUPANÇA (rende %s%% por semana)" % str(float(Life.home_info()["rate"]) * 100.0), 13, UI.MUTED, G.font_bold))
	b.add_child(UI.label(G.money_str(float(d["savings"])), 34, Color("93c5fd"), G.font_mono_bold))
	row.add_child(b)
	v.add_child(row)
	var btns: HBoxContainer = UI.hbox(8)
	for amt in [100.0, 500.0]:
		var x: float = amt
		btns.add_child(UI.action("Guardar " + G.money_str(x), Color("2563eb"), func() -> void:
			if Life.deposit(x): Sfx.play("cash")
			_page(pw, "carteira"), false, 14))
	btns.add_child(UI.ghost("Sacar tudo", func() -> void:
		if Life.withdraw(float(Life.data()["savings"])): Sfx.play("cash")
		_page(pw, "carteira"), 14))
	v.add_child(btns)
	var bl: Array = Life.bills()
	var tot: float = 0.0
	for x in bl:
		tot += float(x["v"])
	v.add_child(UI.wrap_label("Contas da sexta: %s (%s). Se faltar dinheiro, a conta é perdoada: o saldo nunca fica negativo." % [G.money_str(tot), Life.home_info()["name"]], 15, Color("fde68a")))
	v.add_child(UI.label("EXTRATO", 13, UI.MUTED, G.font_bold))
	var lg: Array = d["ledger"]
	if lg.is_empty():
		v.add_child(UI.label("Nada ainda.", 15, UI.MUTED))
	for i in range(lg.size() - 1, maxi(-1, lg.size() - 13), -1):
		var e: Dictionary = lg[i]
		v.add_child(_line("%s  ·  %s" % [Life.WEEK[(int(e["d"]) % 7 + 7) % 7].substr(0, 3), e["desc"]], float(e["v"])))


# ---------------------------------------------------------------- minha vida em SQL

static func db_path() -> String:
	if G.SAVE_PATH == "user://carreira.json":
		return "user://minha_vida"
	return G.SAVE_PATH.get_basename() + "_minha_vida"


## Monta (de novo) o arquivo user://minha_vida.db com extrato, dias, entregas e compras.
static func life_db() -> SqlBox:
	var b: SqlBox = SqlBox.new()
	b.db = ClassDB.instantiate("SQLite")
	if b.db == null:
		return b
	b.db.set("path", db_path())
	b.db.set("verbosity_level", 0)
	b.db.call("open_db")
	var q: PackedStringArray = [
		"DROP TABLE IF EXISTS extrato", "DROP TABLE IF EXISTS dias", "DROP TABLE IF EXISTS entregas", "DROP TABLE IF EXISTS compras",
		"CREATE TABLE extrato (id INTEGER PRIMARY KEY, dia INTEGER, categoria TEXT, descricao TEXT, valor REAL, empresa TEXT)",
		"CREATE TABLE dias (id INTEGER PRIMARY KEY, data TEXT, empresa TEXT, nota TEXT, ganho REAL, minutos INTEGER)",
		"CREATE TABLE entregas (conceito TEXT, vezes INTEGER)",
		"CREATE TABLE compras (item TEXT, dia INTEGER)",
	]
	var d: Dictionary = Life.data()
	var i: int = 0
	for e in d["ledger"]:
		i += 1
		q.append("INSERT INTO extrato VALUES (%d, %d, %s, %s, %s, %s)" % [i, int(e["d"]), _s(e["cat"]), _s(e["desc"]), str(float(e["v"])), _s(e.get("emp", ""))])
	i = 0
	var hist: Array = G.save.get("history", [])
	for k in range(hist.size() - 1, -1, -1):
		var h: Dictionary = hist[k]
		i += 1
		var nm: String = str(G.COMPANIES.get(str(h.get("e", "")), {}).get("name", h.get("e", "")))
		q.append("INSERT INTO dias VALUES (%d, %s, %s, %s, %s, %d)" % [i, _s(h.get("d", "")), _s(nm), _s(h.get("nota", "")), str(float(h.get("r", 0))), int(h.get("min", 0))])
	var cs: Dictionary = G.save.get("concepts", {})
	for c in cs:
		var n: Variant = cs[c]
		q.append("INSERT INTO entregas VALUES (%s, %d)" % [_s(c), int(n) if (n is int or n is float) else 1])
	var items: Dictionary = d["items"]
	for it in items:
		q.append("INSERT INTO compras VALUES (%s, %d)" % [_s(it), int(items[it])])
	b.db.call("query", "BEGIN")
	for s in q:
		b.db.call("query", s)
	b.db.call("query", "COMMIT")
	b.reload_schema()
	b.db.call("query", "PRAGMA query_only = ON")
	return b


static func _s(v: Variant) -> String:
	return "'" + str(v).replace("'", "''") + "'"


static func _bolso(pw: PlaceWindow) -> void:
	var d: Dictionary = Life.data()
	var bo: Dictionary = d["bolso"]
	var night: int = Life.night_index()
	if int(bo.get("day", -1)) != night:
		bo["day"] = night
		bo["done"] = []
	var done: Array = bo["done"]
	pw.body.add_child(UI.wrap_label("3 perguntas sobre o seu próprio dinheiro. Cada acerto: %s de cashback." % G.money_str(BOLSO_CASH), 16, UI.MUTED))
	var box: SqlBox = life_db()
	for k in 3:
		var qi: int = (night * 3 + k) % BOLSO.size()
		var q: Array = BOLSO[qi]
		if done.has(qi):
			pw.body.add_child(UI.label("%d. Feito: %s" % [k + 1, q[0]], 15, Color("86efac")))
			continue
		pw.body.add_child(UI.label("Pergunta %d de 3" % (k + 1), 14, UI.MUTED, G.font_bold))
		var sp: SqlPanel = SqlPanel.make(box, str(q[0]), str(q[1]), str(q[1]).contains("ORDER BY"))
		var idx: int = qi
		sp.solved.connect(func(_i: Dictionary) -> void:
			done.append(idx)
			Life.earn(BOLSO_CASH, "cashback", "Desafio do bolso")
			Sfx.play("cash")
			pw.body.add_child(UI.action("Continuar", Color("16a34a"), func() -> void: _page(pw, "bolso"), false, 15)))
		pw.body.add_child(sp)
		break
	if done.size() >= 3:
		pw.body.add_child(UI.wrap_label("Desafios de hoje feitos. Amanhã tem mais.", 17, Color("86efac")))
