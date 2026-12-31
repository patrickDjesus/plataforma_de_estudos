extends DaySystem
## Leva F · "Me salva?" (colega traz o SQL DELE quebrado de verdade) e o mentor socrático
## (depois de 2 devoluções no mesmo pedido, ou 3 min parado no mesmo pedido, um colega paciente
## vem até a mesa e faz perguntas curtas em vez de dar a resposta).

const IDLE_SECS: float = 180.0

var salva_today: int = 0
var pending_choice: Dictionary = {}
var pending_mentor: Dictionary = {}
var _idle_key: String = ""
var _idle_t: float = 0.0
var _busy: bool = false


func _init() -> void:
	order = 45


func on_minute(m: int) -> void:
	if salva_today >= 1 or m < 600 or m > 1000 or m % 10 != 0:
		return
	if not Unlocks.has("me_salva"):
		return
	if day.open_tasks().size() > 1 or not day.visiting.is_empty() or not day.visit_queue.is_empty():
		return
	var team: Array = SocialKit.team_here(day, [str(G.comp()["boss"])])
	if team.is_empty():
		return
	var p: float = 0.07
	for pid in team:
		if G.aff(pid) >= 20.0:
			p += 0.03
	if randf() < p:
		spawn_salva(team[randi() % team.size()])


## Um colega pede socorro com o SQL dele (um pedido já visto, quebrado por uma mudança real).
func spawn_salva(pid: String) -> Dictionary:
	var tr: String = str(G.person(pid).get("trait", "piadista"))
	var cands: Array = SocialKit.pool(["write"], SocialKit.today_ids(day)).slice(0, 14)
	for c in cands:
		var b: Dictionary = SocialBugs.break_sql(str(c["sol"]), day.sql, tr, bool(c.get("ordered", false)))
		if b.is_empty():
			continue
		var t: Dictionary = c.duplicate(true)
		var n: int = (b["bad"]["rows"] as Array).size()
		t["kind"] = "fix"
		t["given"] = str(b["sql"])
		t["title"] = "Me salva: " + str(c["title"])
		t["msg"] = Talk.salva_msg(tr, n, str(c["msg"]))
		t["from"] = pid
		t["favor"] = true
		t["social"] = "salva"
		t["bug_why"] = str(b["why"])
		salva_today += 1
		day.add_task(t, day.minute + 1.0, "pessoa")
		return t
	return {}


func on_deliver(t: Dictionary, res: Dictionary) -> void:
	if res.get("ok", false):
		if str(t.get("social", "")) == "salva":
			res["say"] = "Era isso! %s  Valeu demais." % str(t.get("bug_why", ""))
			pending_choice = t
		return
	if int(t.get("tries", 0)) >= 2 and not t.get("mentor_done", false):
		t["mentor_done"] = true
		pending_mentor = {"t": t, "cmp": res.get("cmp", {}), "got": res.get("result", {})}


func _process(delta: float) -> void:
	if day == null or day.over:
		return
	_watch_idle(delta)
	if _busy or not SocialModal.can_open(day):
		return
	if not pending_choice.is_empty():
		var t: Dictionary = pending_choice
		pending_choice = {}
		_choice(t)
	elif not pending_mentor.is_empty():
		var pm: Dictionary = pending_mentor
		pending_mentor = {}
		run_mentor(pm)


func _watch_idle(delta: float) -> void:
	if not day.in_pc or day.paused or day.pc == null:
		_idle_t = 0.0
		return
	var t: Dictionary = day.pc.cur
	if t.is_empty() or str(t.get("status", "")) != "aberto" or t.get("mentor_done", false):
		_idle_t = 0.0
		return
	var key: String = "%s|%d|%d" % [str(t.get("uid", "")), day.pc.editor.text.hash(), int(t.get("runs", 0))]
	if key != _idle_key:
		_idle_key = key
		_idle_t = 0.0
		return
	_idle_t += delta
	if _idle_t >= IDLE_SECS:
		_idle_t = 0.0
		t["mentor_done"] = true
		pending_mentor = {"t": t, "cmp": {"why": "parado"}, "got": t.get("last_result", {})}


# ---------------------------------------------------------------- conserto calado ou aviso o chefe

func _choice(t: Dictionary) -> void:
	var pid: String = str(t["from"])
	var boss: String = str(G.comp()["boss"])
	var m: SocialModal = SocialModal.open(day, pid)
	_busy = true
	m.closed.connect(func() -> void: _busy = false)
	m.show_line("Funcionou! Ufa. %s  E agora... você vai contar pro chefe?" % str(t.get("bug_why", "")), [
		{"t": "Conserto calado: fica entre nós (afinidade)", "cb": _calado.bind(m, t)},
		{"t": "Aviso o chefe do erro (reputação, mas %s não vai gostar)" % G.person(pid)["name"], "cb": _dedura.bind(m, t)},
	], "feliz")


func _calado(m: SocialModal, t: Dictionary) -> void:
	var pid: String = str(t["from"])
	var nm: String = str(G.person(pid)["name"])
	G.add_aff(pid, 6.0)
	SocialMem.note(pid, "salvou", str(t["title"]))
	SocialRumors.spawn("me", 3.0, "você salvou o SQL de %s" % nm, [pid], "salvou:" + pid)
	m.show_line("Te devo uma. Das grandes. E ninguém precisa saber, né?", [], "feliz")


func _dedura(m: SocialModal, t: Dictionary) -> void:
	var pid: String = str(t["from"])
	var boss: String = str(G.comp()["boss"])
	var nm: String = str(G.person(pid)["name"])
	day.add_rep(5.0, "transparência")
	G.add_aff(boss, 4.0)
	G.add_aff(pid, -10.0)
	SocialMem.note(pid, "dedurou", str(t["title"]))
	(G.ensure_car(G.company, "bonds", {}) as Dictionary)[pid] = "rixa"
	SocialRumors.spawn("me", -3.0, "você contou pro chefe do erro de %s" % nm, [pid, boss], "dedurou:" + pid)
	m.show_line("...tá. Era o certo, eu acho. Mas podia ter falado comigo antes.", [], "bravo")


# ---------------------------------------------------------------- mentor socrático

## Colega mais paciente do time (não quem pediu).
func mentor_for(t: Dictionary) -> String:
	var team: Array = SocialKit.team_here(day, [str(t.get("from", ""))])
	if team.is_empty():
		team = SocialKit.team_here(day)
	if team.is_empty():
		return ""
	team.sort_custom(func(a: String, b: String) -> bool:
		var ia: int = Talk.PATIENCE.find(str(G.person(a).get("trait", "")))
		var ib: int = Talk.PATIENCE.find(str(G.person(b).get("trait", "")))
		if ia == ib:
			return G.aff(a) > G.aff(b)
		return ia < ib)
	return team[0]


## Perguntas curtas para o caso: [{q, opts:[...], right, ok, bad}]
func questions(t: Dictionary, cmp: Dictionary, got: Dictionary) -> Array:
	var sol: String = str(t["sol"])
	var want: Dictionary = day.sql.run(sol)
	var why: String = str(cmp.get("why", "parado"))
	var main: String = SocialKit.main_table(sol)
	var out: Array = []
	if not got.get("ok", false) and why != "parado":
		why = "erro"
	var wn: int = (want.get("rows", []) as Array).size()
	var gn: int = (got.get("rows", []) as Array).size()
	match why:
		"linhas":
			var o: Array = SocialKit.options3(str(gn), [str(wn), str(gn * 2 + 1), str(max(0, gn - 3)), str(gn + 7)])
			out.append({"q": "Quantas linhas vieram no seu resultado?", "opts": o[0], "right": o[1], "ok": "Isso. Conta sempre antes de entregar.", "bad": "Olha de novo embaixo do resultado: vieram %d." % gn})
			var more: bool = gn > wn
			out.append({"q": "O pedido pede %d. Tá sobrando ou faltando linha?" % wn, "opts": ["Sobrando", "Faltando"], "right": 0 if more else 1, "ok": "Exato.", "bad": "Hm. %d contra %d: está %s." % [gn, wn, "sobrando" if more else "faltando"]})
			if more:
				out.append({"q": "E o que corta linhas numa consulta?", "opts": ["Uma condição no WHERE", "O ORDER BY", "O nome das colunas"], "right": 0, "ok": "Então: que condição o pedido fala que você não pôs?", "bad": "ORDER BY só muda a ordem. Quem corta linha é o WHERE (ou o JOIN)."})
			else:
				out.append({"q": "O que pode estar sumindo com linha?", "opts": ["Um filtro a mais (ou um JOIN sem par)", "O ORDER BY", "O apelido da coluna"], "right": 0, "ok": "Isso. Relê cada condição e pergunta: o pedido falou disso?", "bad": "Ordem e apelido não somem com linha. Filtro e JOIN sim."})
		"colunas":
			var wc: int = (want.get("cols", []) as Array).size()
			var gc: int = (got.get("cols", []) as Array).size()
			var o2: Array = SocialKit.options3(str(wc), [str(gc), str(wc + 1), str(max(1, wc - 1))])
			out.append({"q": "Relê o pedido. Quantas informações ele quer em cada linha?", "opts": o2[0], "right": o2[1], "ok": "Isso. Cada informação é uma coluna no SELECT.", "bad": "São %d. Cada coisa que ele pede vira uma coluna." % wc})
			out.append({"q": "E no seu SELECT tem quantas?", "opts": SocialKit.options3(str(gc), [str(wc), str(gc + 2)])[0], "right": -1, "ok": "Então é só acertar a lista do SELECT.", "bad": ""})
		"valores":
			var extra: String = str(cmp.get("extra", ""))
			if extra != "":
				out.append({"q": "Olha esta linha sua: %s. Ela devia estar no resultado?" % extra, "opts": ["Acho que não", "Sim, está certa"], "right": 0, "ok": "Isso. Então o que ela tem de diferente das certas?", "bad": "Ela é justamente a que não era pra vir."})
			out.append({"q": "Quando a quantidade bate mas os números não, o que olhar primeiro?", "opts": ["A conta (SUM, COUNT, AVG) e os filtros", "A ordem das linhas", "O tamanho da fonte"], "right": 0, "ok": "Isso. Confere se a função é a que o pedido fala.", "bad": "A ordem não muda valor. Olha a conta e os filtros."})
		"ordem", "ordem_col":
			out.append({"q": "Os dados estão certos. O que falta?", "opts": ["A ordem que o pedido falou", "Mais linhas", "Um JOIN"], "right": 0, "ok": "Isso. Relê o pedido: ordenar por quê? Crescente ou DESC?", "bad": "Os dados batem, só a ordem não."})
		"erro":
			out.append({"q": "Nem rodou. O que o banco disse é...", "opts": ["Uma pista de onde está o erro", "Coisa do computador", "Melhor ignorar"], "right": 0, "ok": "Isso. Lê a palavra perto do erro: vírgula, aspas ou nome errado.", "bad": "A mensagem de erro é sua melhor amiga. Lê com calma."})
		_:
			var tables: Array = []
			for tb in day.sql.tables:
				if str(tb["name"]) != main:
					tables.append(str(tb["name"]))
			tables.shuffle()
			if main != "":
				var o3: Array = SocialKit.options3(main, tables)
				out.append({"q": "Qual tabela tem o que o pedido quer?", "opts": o3[0], "right": o3[1], "ok": "Isso. Começa pelo FROM %s." % main, "bad": "Eu começaria pela %s." % main})
				var n: int = SocialKit.count_rows(day.sql, main)
				var o4: Array = SocialKit.options3(str(n), [str(n * 2), str(max(1, n / 2)), str(n + 10)])
				out.append({"q": "E quantas linhas tem a %s? Roda um SELECT COUNT(*) se não souber." % main, "opts": o4[0], "right": o4[1], "ok": "Isso. Agora pensa quantas o pedido quer.", "bad": "São %d. Saber o tamanho ajuda a conferir." % n})
			var cpt: String = str(t.get("concept", ""))
			if cpt != "":
				var others: Array = ["WHERE", "GROUP BY", "ORDER BY", "JOIN", "COUNT", "SUM", "DISTINCT", "LIMIT"].filter(func(x: String) -> bool: return x != cpt)
				others.shuffle()
				var o5: Array = SocialKit.options3(cpt, others)
				out.append({"q": "Que comando você acha que resolve esse pedido?", "opts": o5[0], "right": o5[1], "ok": "Isso. Procura %s no Manual ou na dica Ideia." % cpt, "bad": "Eu tentaria %s." % cpt})
	return out


func run_mentor(pm: Dictionary) -> void:
	var t: Dictionary = pm["t"]
	if str(t.get("status", "")) != "aberto":
		return
	var pid: String = mentor_for(t)
	if pid == "":
		return
	var qs: Array = questions(t, pm.get("cmp", {}), pm.get("got", {}))
	if qs.is_empty():
		return
	SocialKit.walk_to_desk(day, pid, 28.0)
	var m: SocialModal = SocialModal.open(day, pid)
	_busy = true
	m.closed.connect(func() -> void:
		_busy = false
		SocialKit.send_home(day, pid))
	var parado: bool = str(pm.get("cmp", {}).get("why", "")) == "parado"
	var hello: String = ("Te vi travado(a) no \"%s\". Quer uma mão? Não vou dar a resposta, vou perguntar." if parado else "Voltou duas vezes o \"%s\", né? Deixa eu te fazer umas perguntas.") % t["title"]
	m.show_line(hello, [
		{"t": "Quero, pergunta", "cb": _ask.bind(m, pid, qs, 0, 0)},
		{"t": "Tô de boa, valeu", "cb": m.show_line.bind("Tranquilo. Se precisar, me chama.", [], "")},
	], "duvida")


func _ask(m: SocialModal, pid: String, qs: Array, i: int, okn: int) -> void:
	if i >= qs.size():
		G.add_aff(pid, 3.0)
		SocialMem.note(pid, "mentor")
		m.show_line("Viu? Você sabia mais do que achava. Agora volta lá e testa com Rodar.", [], "feliz")
		return
	var q: Dictionary = qs[i]
	var opts: Array = []
	for j in (q["opts"] as Array).size():
		opts.append({"t": str(q["opts"][j]), "cb": _answer.bind(m, pid, qs, i, okn, j)})
	m.show_line(str(q["q"]), opts, "duvida")


func _answer(m: SocialModal, pid: String, qs: Array, i: int, okn: int, j: int) -> void:
	var q: Dictionary = qs[i]
	var right: int = int(q["right"])
	var good: bool = right < 0 or j == right
	var reply: String = str(q["ok"]) if good else str(q["bad"])
	if reply == "":
		_ask(m, pid, qs, i + 1, okn + int(good))
		return
	m.show_line(reply, [{"t": "Entendi", "cb": _ask.bind(m, pid, qs, i + 1, okn + int(good))}], "feliz" if good else "duvida")
