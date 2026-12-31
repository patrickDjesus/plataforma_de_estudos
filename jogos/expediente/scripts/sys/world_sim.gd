class_name WorldSim
extends DaySystem
## Mundo vivo no escritório: rotina dos colegas (Agenda), banco "mundo" consultável, pedidos do prédio,
## mistério do dia, relações entre colegas e conversas que ele escuta ao passar perto.

var team: Array = []  # pids com rotina (time nomeado, no prédio)
var steps: Dictionary = {}  # pid -> passos (com lugar resolvido)
var last_floor: Dictionary = {}  # pid -> andar (para o elevador)
var together: Array = []  # duplas que almoçaram/conversaram hoje
var catalog: Array = []
var mystery: Dictionary = {}
var announced: bool = false
var lines: Array = []  # "Acontecimentos" do relatório
var heard: int = 0
var banter_cd: Dictionary = {}  # "a|b" -> minuto em que pode de novo
var banter_busy: bool = false
var world_slots: Array = []  # [{at, done}]
var templates: Array = []
var world_sent: Array = []  # ids dos pedidos do prédio de hoje
var case_box: VBoxContainer
var app_tree: Tree
var app_info: Label
var day_n: int = 0
var db_on: bool = false
var gathered: Dictionary = {}  # pid -> true (evento juntou)


func _init() -> void:
	order = 20


func director() -> Node:
	for s in day.systems:
		if s.has_method("is_director"):
			return s
	return null


# ---------------------------------------------------------------- começo do dia

func on_start() -> void:
	day_n = int(G.career(G.company).get("days", 0))
	# o banco do prédio só aparece quando libera (o novato começa só com as tabelas da empresa)
	db_on = Unlocks.has("predio") and World.attach(day.sql)
	var o: Office = day.office
	for pid in G.comp()["team"]:
		if o.people.has(pid) and not bool(G.person(pid).get("remote", false)):
			team.append(pid)
	catalog = World.catalog(day.sql)
	_fill_people()
	_fill_ponto_past()
	_fill_relations()
	var r: RandomNumberGenerator = Agenda.rng_for("mundo", day_n, "dia")
	_plan_mystery(r)
	_build_agendas(r)
	# o que já aconteceu antes das 09:00
	for m in range(0, int(day.minute) + 1):
		_log_minute(m)
	o.customer_bought.connect(_on_sale)
	o.lift_used.connect(func(pid: String, a: int, b: int) -> void:
		if pid == "player":
			_ins("elevador", ["hora", "pessoa_id", "de_andar", "para_andar"], [World.hhmm(day.minute), "voce", a, b]))
	o.wandered.connect(func(pid: String, f: int) -> void:
		if not team.has(pid):
			var it: String = ["café", "água", "café", "biscoito"][randi() % 4]
			_ins("copa", ["hora", "pessoa_id", "item"], [World.hhmm(day.minute), pid, it])
			_ins("eventos", ["hora", "pessoa_id", "andar", "lugar", "acao", "detalhe"], [World.hhmm(day.minute), pid, f, "copa", "cafe", it]))
	Bus.world_log.connect(_on_world_log)
	_hud_date()
	if db_on:
		templates = _load_templates()
		var n: int = 1 + (1 if r.randf() < 0.5 else 0)
		var d: Node = director()
		if d != null and str(d.get("card")) == "extra":
			n += 1
		for i in n:
			world_slots.append({"at": float(r.randi_range(600 + i * 120, 700 + i * 140)), "done": false})
	if db_on:
		day.sql.reload_schema()


func _hud_date() -> void:
	if day.hud_clock == null:
		return
	var l: Label = UI.label(Life.label().to_upper(), 12, UI.MUTED, G.font_bold)
	l.name = "Data"
	day.hud_clock.get_parent().add_child(l)


func _fill_people() -> void:
	var o: Office = day.office
	var idx: int = 0
	for pid in team:
		var pd: Dictionary = G.person(pid)
		var h: int = abs(hash(pid))
		var adm: String = "%04d-%02d-%02d" % [2014 + h % 12, 1 + (h / 13) % 12, 1 + (h / 7) % 28]
		var time_s: String = str(pd.get("team", ""))
		if time_s.begins_with("nenhum"):
			time_s = ""
		_ins("pessoas", ["id", "nome", "cargo", "andar", "jeito", "admissao", "aniversario", "time", "hobby", "cidade"],
			[pid, str(pd["name"]), str(pd.get("role", "")), int(o.homes.get(pid, {}).get("floor", 0)), Talk.TRAITS.get(str(pd.get("trait", "")), ""),
			adm, World.birthday(pid, idx), time_s, str(pd.get("hobby", [""])[0]), str(pd.get("city", ""))])
		idx += 1
	for xid in o.extras:
		var px: Dictionary = G.person(xid)
		var hx: int = abs(hash(G.company + xid))
		_ins("pessoas", ["id", "nome", "cargo", "andar", "jeito", "admissao", "aniversario", "time", "hobby", "cidade"],
			[xid, str(px.get("name", xid)), str(px.get("role", "")), int(o.homes.get(xid, {}).get("floor", 0)), "",
			"%04d-%02d-%02d" % [2016 + hx % 10, 1 + (hx / 5) % 12, 1 + (hx / 11) % 28], World.birthday(xid, -1), "", "", ""])
	_ins("pessoas", ["id", "nome", "cargo", "andar", "jeito", "admissao", "aniversario", "time", "hobby", "cidade"],
		["voce", "Você", G.cargo_name(G.company), o.player_floor, "", Life.iso(-int(G.career(G.company).get("days", 0))), "", "", "", ""])


## Ponto dos 9 dias úteis anteriores: o que foi gravado (career.ponto_hist) ou a rotina sorteada daquele dia.
func _fill_ponto_past() -> void:
	var hist: Dictionary = G.ensure_car(G.company, "ponto_hist", {})
	var boss: String = str(G.comp()["boss"])
	var all_ids: Array = team + day.office.extras
	for k in range(9, 0, -1):
		var iso: String = World.past_workday(k)
		var dn: int = day_n - k
		var rec: Dictionary = hist.get(iso, {})
		for pid in all_ids:
			var ent: String
			var sai: String
			if rec.has(pid):
				ent = str(rec[pid][0])
				sai = str(rec[pid][1])
			else:
				var tm: Array = Agenda.times(pid, G.person(pid), dn, pid == boss)
				if not team.has(pid):
					tm[0] = clampf(float(tm[0]), 505.0, 538.0)
				ent = World.hhmm(tm[0])
				sai = World.hhmm(tm[1])
			_ins("ponto", ["pessoa_id", "dia", "entrada", "saida"], [pid, iso, ent, sai])
	# extras: hoje também (chegam antes das 9 e ficam até o fim)
	for xid in day.office.extras:
		var tx: Array = Agenda.times(xid, G.person(xid), day_n, false)
		_ins("ponto", ["pessoa_id", "dia", "entrada", "saida"], [xid, Life.iso(), World.hhmm(clampf(float(tx[0]), 505.0, 538.0)), null])


func _fill_relations() -> void:
	for pr in Relations.all_pairs(team):
		_ins("relacoes", ["a_id", "b_id", "tipo", "nivel"], pr)


# ---------------------------------------------------------------- rotina

func _plan_mystery(r: RandomNumberGenerator) -> void:
	if not Unlocks.has("misterio"):
		return
	var d: Node = director()
	var forced: bool = d != null and str(d.get("card")) == "detetive"
	var last: int = int(G.career(G.company).get("mist_last", -9))
	if not forced and (day_n - last < 2 or r.randf() > 0.55):
		return
	var o: Office = day.office
	mystery = Mystery.plan(r, team, o.homes, func(k: Array) -> bool: return not o.spot(k).is_empty(), o.n_floors, G.cargo_index(G.company))
	if not mystery.is_empty():
		G.career(G.company)["mist_last"] = day_n


func _build_agendas(r: RandomNumberGenerator) -> void:
	var o: Office = day.office
	var boss: String = str(G.comp()["boss"])
	var d: Node = director()
	var busy: Dictionary = {}  # pid -> [[a, b]] janelas do mistério
	if not mystery.is_empty():
		for pid in mystery["steps"]:
			for s in mystery["steps"][pid]:
				if not busy.has(pid):
					busy[pid] = []
				busy[pid].append([float(s["at"]) - 10.0, float(s["at"]) + float(s["dur"]) + 10.0])
	# almoço em grupos (quem gosta de quem senta junto)
	var lunch: Dictionary = {}
	var left: Array = team.duplicate()
	var has_copa: bool = not o.spot(["meeting", "sofa", "coffee", "cooler", "vending"]).is_empty()
	while not left.is_empty():
		var a: String = left.pop_front()
		var grp: Array = [a]
		for p in Relations.partners(a, left):
			if grp.size() >= 3:
				break
			var fine: bool = true
			for g in grp:
				if Relations.get_v(g, p) < 0.0:
					fine = false
			if fine:
				grp.append(p)
		for g in grp:
			left.erase(g)
		var at: float = float(r.randi_range(690, 750))
		var dur: float = float(r.randi_range(38, 50))
		var out: bool = (not has_copa) or r.randf() < 0.45
		for g in grp:
			if _clash(busy, g, at, at + dur):
				continue
			lunch[g] = {"at": at, "dur": dur, "out": out, "with": grp.filter(func(x: String) -> bool: return x != g)}
		if grp.size() > 1:
			for i in grp.size():
				for j in range(i + 1, grp.size()):
					together.append([grp[i], grp[j]])
	# reuniões: chefe + 1 ou 2
	var meetings: Dictionary = {}
	var n_meet: int = 1 + (1 if str(G.comp().get("size_id", "")) != "pequena" and r.randf() < 0.6 else 0)
	if not o.spot(["meeting"]).is_empty() and team.size() >= 2:
		for k in n_meet:
			var mat: float = float(r.randi_range(600, 990))
			if mat > 680.0 and mat < 800.0:
				mat += 120.0
			var members: Array = [boss] if team.has(boss) else []
			var pool: Array = team.filter(func(x: String) -> bool: return x != boss)
			for i in 1 + (r.randi() % 2):
				if pool.is_empty():
					break
				members.append(pool.pop_at(r.randi() % pool.size()))
			for pid in members:
				if _clash(busy, pid, mat, mat + 30.0):
					continue
				if not meetings.has(pid):
					meetings[pid] = []
				meetings[pid].append({"at": mat, "dur": 30.0, "with": members.filter(func(x: String) -> bool: return x != pid)})
	for pid in team:
		var pd: Dictionary = G.person(pid)
		var ctx: Dictionary = {"boss": pid == boss, "lunch": lunch.get(pid, {}), "meetings": meetings.get(pid, []),
			"partners": Relations.partners(pid, team).slice(0, 3), "extra": [], "shift": 0.0}
		if d != null:
			ctx["shift"] = float(d.call("arrive_shift", pid))
		if not mystery.is_empty() and mystery["steps"].has(pid):
			ctx["extra"] = mystery["steps"][pid]
		var st: Array = Agenda.build(pid, pd, day_n, Life.weekday(), ctx)
		# quem tem pedido para você logo cedo chega antes dele
		var first: float = INF
		for t in day.tasks:
			if str(t["from"]) == pid and str(t["status"]) == "futuro":
				first = minf(first, float(t["arrive_at"]))
		for s in st:
			if str(s["act"]) == "chegar" and float(s["at"]) > first - 6.0:
				s["at"] = maxf(505.0, first - 8.0)
		steps[pid] = _resolve(pid, st)
		for s in steps[pid]:
			if str(s["act"]) == "conversa" and not (s["with"] as Array).is_empty():
				together.append([pid, str(s["with"][0])])
	for pid in team:
		o.set_agenda(pid, steps[pid])
		last_floor[pid] = -1


func _clash(busy: Dictionary, pid: String, a: float, b: float) -> bool:
	for w in busy.get(pid, []):
		if a < float(w[1]) and b > float(w[0]):
			return true
	return false


## Põe andar e x em cada passo (copa, sala de reunião, mesa do colega, impressora...).
func _resolve(pid: String, st: Array) -> Array:
	var o: Office = day.office
	var home: Dictionary = o.homes.get(pid, {"floor": 0, "x": 100.0, "dir": 1})
	var hf: int = int(home["floor"])
	var r: RandomNumberGenerator = Agenda.rng_for(pid, day_n, "lugar")
	var out: Array = []
	for s0 in st:
		var s: Dictionary = (s0 as Dictionary).duplicate()
		var act: String = str(s["act"])
		var sp: Dictionary = {}
		match act:
			"cafe", "geladeira", "cafeteira", "picole", "pizza", "bolo":
				sp = o.spot(["coffee", "cooler", "vending"], hf, 16.0)
				s["talk"] = act in ["pizza", "bolo", "picole"]
			"almoco":
				if str(s.get("place", "")) != "rua":
					sp = o.spot(["meeting", "sofa", "coffee", "cooler", "vending"], -1, 26.0)
					s["talk"] = true
			"reuniao", "reuniao_v":
				sp = o.spot(["meeting"], -1, 30.0)
				s["talk"] = true
			"imprimiu":
				sp = o.spot(["printer"], hf, 6.0)
			"conversa", "passou":
				var tg: String = str(s.get("target", ""))
				if tg == "" and not (s.get("with", []) as Array).is_empty():
					tg = str(s["with"][0])
				var th: Dictionary = o.homes.get(tg, {})
				if not th.is_empty():
					var dd: int = int(th["dir"])
					sp = {"floor": int(th["floor"]), "x": clampf(float(th["x"]) - 24.0 * dd, 14.0, o.W - o.LIFT_W - 14.0)}
					s["dir"] = dd
					s["talk"] = act == "conversa"
					s["target"] = tg
			"visita":
				var ff: int = int(s.get("floor_to", hf))
				sp = {"floor": ff, "x": r.randf_range(60.0, o.W - o.LIFT_W - 60.0)}
			"servidor":
				sp = o.spot(["server"], -1, 30.0)
				s["talk"] = true
			"janela":
				sp = {"floor": hf, "x": _window_x(hf, r)}
				s["dir"] = 1
		if not sp.is_empty():
			s["floor"] = int(sp["floor"])
			s["x"] = float(sp["x"])
		elif act in ["chegar", "mesa", "fora", "sair", "banheiro"] or str(s.get("place", "")) == "rua":
			s["floor"] = hf if act in ["chegar", "mesa", "banheiro"] else 0
		else:
			# sem lugar para isso aqui: fica perto da mesa
			s["floor"] = hf
			s["x"] = clampf(float(home["x"]) + r.randf_range(-30.0, 30.0), 14.0, o.W - o.LIFT_W - 14.0)
		out.append(s)
	return out


func _window_x(f: int, r: RandomNumberGenerator) -> float:
	var xs: Array = []
	for it in day.office.floors[f]["items"]:
		if str(it["t"]) == "win":
			xs.append(float(it["x"]))
	if xs.is_empty():
		return r.randf_range(60.0, 200.0)
	return float(xs[r.randi() % xs.size()]) + r.randf_range(-8.0, 8.0)


## Evento do dia junta gente num lugar (pizza, simulado, servidor...). who: "team", "tech" ou lista.
func gather(at: float, dur: float, act: String, place: String, who: Variant, item: String = "", stagger: bool = false) -> Array:
	var o: Office = day.office
	var list: Array = []
	if who is Array:
		list = who
	elif str(who) == "tech":
		for pid in team:
			if Talk.skill_of(str(G.person(pid).get("role", ""))) >= 3 or pid == G.comp()["boss"]:
				list.append(pid)
		if list.is_empty():
			list = team.slice(0, 2)
	else:
		list = team.duplicate()
	var moved: Array = []
	var r: RandomNumberGenerator = Agenda.rng_for(act, day_n, "junta")
	var sp0: Dictionary = {}
	match place:
		"copa":
			sp0 = o.spot(["coffee", "cooler", "vending", "meeting", "sofa"])
		"servidores":
			sp0 = o.spot(["server"])
	for pid in list:
		if not steps.has(pid):
			continue
		var at2: float = at + (float(int(o.homes.get(pid, {}).get("floor", 0))) * 0.7 + r.randf_range(0.0, 2.0) if stagger else r.randf_range(0.0, 3.0))
		var st: Array = Agenda.override(steps[pid], at2, dur, act, "rua" if place == "rua" else "", item)
		if st == steps[pid]:
			continue
		var res: Array = _resolve(pid, st)
		for s in res:
			if float(s["at"]) == at2 and str(s["act"]) == act:
				s["lugar"] = place if place != "janela" else "janela"
				s["acao"] = act if act != "evacuar" else "evacuou"
				if not sp0.is_empty() and place != "janela":
					s["floor"] = int(sp0["floor"])
					s["x"] = clampf(float(sp0["x"]) + r.randf_range(-40.0, 40.0), 14.0, o.W - o.LIFT_W - 14.0)
		steps[pid] = res
		o.set_agenda(pid, res)
		o.agenda_cur[pid] = -1
		moved.append(pid)
		gathered[pid] = true
	return moved


# ---------------------------------------------------------------- relógio

func on_minute(m: int) -> void:
	_log_minute(m)
	_check_remote_requests(m)
	if not mystery.is_empty() and not announced and m >= int(mystery["announce"]):
		_announce()
	for sl in world_slots:
		if not bool(sl["done"]) and m >= int(sl["at"]):
			sl["done"] = true
			_send_world_task(m)
	if m % 2 == 0 and not banter_busy:
		_try_banter(m)
	if m % 20 == 0 and db_on:
		day.sql.reload_schema()
		_refresh_app()


func _log_minute(m: int) -> void:
	var o: Office = day.office
	for pid in team:
		for s in steps.get(pid, []):
			if int(float(s["at"])) != m:
				continue
			_log_step(pid, s, o)


func _log_step(pid: String, s: Dictionary, o: Office) -> void:
	var hora: String = World.hhmm(float(s["at"]))
	var act: String = str(s["act"])
	var f: int = int(s.get("floor", 0))
	var lugar: String = str(s.get("lugar", ""))
	var acao: String = str(s.get("acao", ""))
	var det: String = str(s.get("detalhe", ""))
	match act:
		"fora":
			return
		"chegar":
			lugar = "entrada"
			acao = "chegou"
			_ins("ponto", ["pessoa_id", "dia", "entrada", "saida"], [pid, Life.iso(), hora, null])
			last_floor[pid] = 0
		"sair":
			lugar = "entrada"
			acao = "saiu"
			f = 0
			if db_on:
				day.sql.exec_write("UPDATE mundo.ponto SET saida = '%s' WHERE pessoa_id = %s AND dia = '%s'" % [hora, World.q(pid), Life.iso()])
		"mesa":
			lugar = "mesa"
			acao = "mesa"
		"cafe":
			if lugar == "":
				lugar = "copa"
				acao = "cafe"
			det = str(s.get("item", "café"))
		"banheiro":
			lugar = "banheiro"
			acao = "banheiro"
		"reuniao", "reuniao_v":
			lugar = "sala de reunião"
			acao = "reuniao"
		"almoco":
			lugar = "rua" if str(s.get("place", "")) == "rua" else "copa"
			acao = "almoco"
			var ws: PackedStringArray = []
			for w in s.get("with", []):
				ws.append(str(G.person(str(w)).get("name", w)))
			det = ", ".join(ws)
		"conversa":
			var tg: String = str(s.get("target", ""))
			lugar = "mesa de " + str(G.person(tg).get("name", tg)) if tg != "" else "corredor"
			acao = "conversa"
			det = str(G.person(tg).get("name", "")) if tg != "" else ""
	if lugar == "":
		lugar = act
	if acao == "":
		acao = act
	if str(s.get("place", "")) == "rua":
		f = 0
	# elevador: mudou de andar
	var lf: int = int(last_floor.get(pid, -1))
	if lf >= 0 and lf != f and o.n_floors > 1:
		_ins("elevador", ["hora", "pessoa_id", "de_andar", "para_andar"], [hora, pid, lf, f])
	last_floor[pid] = f
	_ins("eventos", ["hora", "pessoa_id", "andar", "lugar", "acao", "detalhe"], [hora, pid, f, lugar, acao, det])
	var item: String = str(s.get("item", ""))
	if act == "cafe" or item != "":
		_ins("copa", ["hora", "pessoa_id", "item"], [hora, pid, item if item != "" else "café"])


## Quem pediu e não está no prédio manda pelo chat.
func _check_remote_requests(m: int) -> void:
	for t in day.tasks:
		if str(t["status"]) != "futuro" or t.get("queued", false) or str(t.get("via", "")) != "pessoa":
			continue
		if float(t["arrive_at"]) > float(m) + 1.0:
			continue
		var who: String = str(t["from"])
		if not steps.has(who) or not day.office.away(who):
			continue
		t["via"] = "chat"
		var st: Dictionary = day.office.agenda_now(who)
		var act: String = str(st.get("act", ""))
		var pre: String = "Tô na rua, mas já adianto: "
		if act == "fora" and float(st.get("at", 0.0)) <= 0.0:
			pre = "Ainda tô chegando, mas já adianto: "
		elif act in ["fora", "sair"]:
			pre = "Já saí, mas pelo chat: "
		t["msg"] = pre + str(t["msg"])


func _ins(table: String, cols: Array, vals: Array) -> void:
	if db_on:
		World.ins(day.sql, table, cols, vals)


## Cliente cobrado duas vezes: repete uma venda (ou cria duas). Devolve o nome do cliente.
func dup_sale() -> String:
	var rows: Array = day.sql.select("SELECT cliente, produto_id, produto, qtd, valor FROM mundo.vendas_hoje ORDER BY id DESC LIMIT 1") if db_on else []
	if rows.is_empty():
		_on_sale("")
		rows = day.sql.select("SELECT cliente, produto_id, produto, qtd, valor FROM mundo.vendas_hoje ORDER BY id DESC LIMIT 1") if db_on else []
	if rows.is_empty():
		return "Ana"
	var rw: Dictionary = rows[0]
	_ins("vendas_hoje", ["hora", "cliente", "produto_id", "produto", "qtd", "valor"], [World.hhmm(day.minute), rw["cliente"], rw["produto_id"], rw["produto"], rw["qtd"], rw["valor"]])
	return str(rw["cliente"])


## Carta "Faro de detetive": garante o mistério (refaz as rotinas do dia com o culpado plantado).
func force_mystery() -> void:
	if not mystery.is_empty() or not db_on:
		return
	var r: RandomNumberGenerator = Agenda.rng_for("mundo", day_n, "detetive")
	var o: Office = day.office
	mystery = Mystery.plan(r, team, o.homes, func(k: Array) -> bool: return not o.spot(k).is_empty(), o.n_floors, G.cargo_index(G.company))
	if mystery.is_empty():
		return
	if float(mystery["a"]) - 60.0 < float(day.minute):
		mystery = {}
		return
	G.career(G.company)["mist_last"] = day_n
	together.clear()
	var lf: Dictionary = last_floor.duplicate()
	_build_agendas(r)
	last_floor = lf


func _on_sale(_id: String) -> void:
	if catalog.is_empty() or not db_on:
		return
	var d: Node = director()
	if d != null and bool(d.get("server_down")):
		return
	var p: Dictionary = catalog[randi() % catalog.size()]
	var q: int = 1 + (randi() % 4 if randf() < 0.5 else 0)
	var val: float = snappedf(float(p.get("preco", 10.0)) * q, 0.01)
	_ins("vendas_hoje", ["hora", "cliente", "produto_id", "produto", "qtd", "valor"],
		[World.hhmm(day.minute), World.CLIENT_NAMES[randi() % World.CLIENT_NAMES.size()], p.get("id"), str(p.get("nome", "")), q, val])


func _on_world_log(kind: String, data: Dictionary) -> void:
	if kind == "group":
		_ins("mensagens", ["hora", "de_id", "para_id", "texto"], [World.hhmm(day.minute), str(data.get("from", "")), "grupo", str(data.get("text", ""))])


# ---------------------------------------------------------------- pedidos do prédio

func _load_templates() -> Array:
	var v: Variant = JSON.parse_string(FileAccess.get_file_as_string("res://data/mundo_pedidos.json"))
	return v if v is Array else []


func fill(text: String, vals: Dictionary) -> String:
	var s: String = text
	for k in vals:
		s = s.replace("{" + str(k) + "}", str(vals[k]))
	return s


func values() -> Dictionary:
	var o: Office = day.office
	var dd: Dictionary = Life.date_dict()
	var names: Array = []
	for pid in team:
		names.append(str(G.person(pid)["name"]))
	var floors_people: Array = []
	for pid in team:
		var f: int = int(o.homes.get(pid, {}).get("floor", 0))
		if not floors_people.has(f):
			floors_people.append(f)
	return {"hoje": Life.iso(), "ontem": World.past_workday(1), "mes": "%02d" % int(dd["month"]),
		"pessoa": names[randi() % names.size()].replace("'", "''") if not names.is_empty() else "",
		"andar": floors_people[randi() % floors_people.size()] if not floors_people.is_empty() else 0}


func who_of(tag: String) -> String:
	var boss: String = str(G.comp()["boss"])
	if not tag.begins_with("$"):
		return tag if team.has(tag) else boss
	var t: String = tag.substr(1)
	var cands: Array = []
	for pid in team:
		var pd: Dictionary = G.person(pid)
		match t:
			"boss":
				pass
			"any":
				cands.append(pid)
			"rh":
				if str(pd.get("role", "")).to_lower().find("rh") >= 0 or str(pd.get("role", "")).to_lower().find("recep") >= 0 or str(pd.get("role", "")).to_lower().find("secret") >= 0:
					cands.append(pid)
			"estagiario":
				if str(pd.get("role", "")).to_lower().find("estag") >= 0:
					cands.append(pid)
			_:
				if str(pd.get("trait", "")) == t:
					cands.append(pid)
	if t == "estagiario" and cands.is_empty():
		# o mais novo do time
		var best: String = ""
		var age: int = 999
		for pid in team:
			if pid != boss and int(G.person(pid).get("age", 99)) < age:
				age = int(G.person(pid).get("age", 99))
				best = pid
		return best if best != "" else boss
	if cands.is_empty():
		return boss
	return cands[randi() % cands.size()]


func _template_ok(tp: Dictionary, m: int) -> bool:
	if m < int(tp.get("min_at", 600)):
		return false
	var cd: Dictionary = G.comp()
	var max_lvl: int = mini(int(cd.get("base_lvl", 1)) + G.cargo_index(G.company), 4)
	if int(tp["lvl"]) > max_lvl:
		return false
	if world_sent.has(str(tp["id"])):
		return false
	for nd in tp.get("needs", []):
		match str(nd):
			"andares":
				if day.office.n_floors < 2:
					return false
			"vendas":
				if World.count(day.sql, "vendas_hoje") < 3:
					return false
			_:
				if not World.has_table(day.sql, str(nd)):
					return false
	return true


func _send_world_task(m: int) -> void:
	if templates.is_empty():
		return
	var seen: Dictionary = G.career(G.company).get("seen", {})
	var pool: Array = templates.filter(func(tp: Dictionary) -> bool: return _template_ok(tp, m))
	pool.shuffle()
	pool.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return int(seen.get(a["id"], 0)) < int(seen.get(b["id"], 0)))
	for tp in pool.slice(0, 6):
		var t: Dictionary = make_task(tp, values())
		if t.is_empty():
			continue
		world_sent.append(str(tp["id"]))
		day.add_task(t, float(m) + 0.5)
		return


## Monta o pedido a partir do modelo; só vale se a solução devolve linhas agora.
func make_task(tp: Dictionary, vals: Dictionary) -> Dictionary:
	var t: Dictionary = tp.duplicate(true)
	for k in ["msg", "sol", "hint", "title"]:
		t[k] = fill(str(t.get(k, "")), vals)
	var res: Dictionary = day.sql.run(str(t["sol"]))
	if not bool(res.get("ok", false)) or (res["rows"] as Array).is_empty():
		return {}
	t["from"] = who_of(str(tp.get("from", "$boss")))
	t.erase("min_at")
	t.erase("needs")
	return t


# ---------------------------------------------------------------- mistério

func _announce() -> void:
	announced = true
	# confere se as pistas apontam só para o culpado entre os suspeitos
	var rows: Array = day.sql.select(str(mystery["sol"]))
	var found: Array = []
	for rw in rows:
		var p: String = str(rw.get("pessoa_id", ""))
		if (mystery["suspects"] as Array).has(p) and not found.has(p):
			found.append(p)
	var top: String = ""
	if str(mystery["id"]) in ["impressora", "cafeteira"] and not rows.is_empty():
		top = str(rows[0].get("pessoa_id", ""))
		found = [top] if (mystery["suspects"] as Array).has(top) else []
	if found != [str(mystery["culprit"])]:
		mystery = {}
		return
	var v: String = str(mystery["victim"])
	day.office.emote(v, "!")
	day.office.say(v, "Cadê meu %s?!" % mystery["obj"] if mystery["id"] != "cafeteira" else "Quem queimou o café?!", 4.0)
	Inbox.group(v, str(mystery["say"]))
	if day.pc:
		day.pc.add_chat(v, str(mystery["say"]) + " Quem descobrir, me fala.")
	day._toast("Mistério: %s. Investigue no app Prédio e fale com %s." % [mystery["title"], G.person(v)["name"]], Color("a78bfa"))
	Music.sting("misterio")
	_fill_case()


func _suspect_names() -> String:
	var ns: PackedStringArray = []
	for p in mystery.get("suspects", []):
		ns.append("%s (%s)" % [G.person(str(p))["name"], p])
	return ", ".join(ns)


func social_options(pid: String) -> Array:
	var out: Array = []
	if not mystery.is_empty() and announced and not bool(mystery["solved"]) and pid == str(mystery["victim"]) and int(mystery["tries"]) < 2:
		out.append({"id": "acusar", "t": "Sobre o %s: já sei quem foi" % mystery["obj"]})
	elif not mystery.is_empty() and bool(mystery["solved"]) and pid != str(mystery["victim"]) and not day._used("mist:" + pid):
		out.append({"id": "fofoca_caso", "t": "Soube do caso do %s?" % mystery["obj"]})
	return out


func on_social_pick(pid: String, id: String) -> void:
	if id == "acusar":
		var opts: Array = []
		var k: int = 0
		for s in mystery["suspects"]:
			var key: String = "mist%d" % k
			day._sys_opts[key] = [self, "acusa:" + str(s)]
			opts.append({"t": "Foi %s" % G.person(str(s))["name"], "id": key})
			k += 1
		day._sys_opts["mistx"] = [self, "volta"]
		opts.append({"t": "Ainda não tenho certeza", "id": "mistx"})
		day._social_show("Fala! Quem foi?", opts)
	elif id == "volta":
		day._social_show("Tá bom. Me avisa quando souber.")
	elif id.begins_with("acusa:"):
		var acc: String = id.substr(6)
		mystery["tries"] = int(mystery["tries"]) + 1
		var v: String = str(mystery["victim"])
		if acc == str(mystery["culprit"]):
			mystery["solved"] = true
			day._gain(v, 10.0)
			var bonus: float = 3.0
			var d: Node = director()
			if d != null and str(d.get("card")) == "detetive":
				bonus = 8.0
			day.add_rep(bonus, "mistério")
			G.add_aff(acc, -2.0)
			day.office.emote(acc, "suor")
			Relations.add(v, acc, -6.0)
			var hist: Array = G.ensure_car(G.company, "misterios", [])
			hist.append({"d": day_n, "id": mystery["id"], "v": v, "c": acc, "ok": true})
			Inbox.group(v, "Caso do %s resolvido! Foi %s. Valeu, detetive." % [mystery["obj"], G.person(acc)["name"]])
			lines.append("Você resolveu \"%s\": foi %s (+%d rep)." % [mystery["title"], G.person(acc)["name"], int(bonus)])
			Music.sting("vitoria")
			day._social_show("Eu sabia! %s, hein? Valeu por descobrir. Te devo uma." % G.person(acc)["name"])
			_fill_case()
		else:
			G.add_aff(acc, -6.0)
			day._gain(v, -1.0)
			day.office.emote(acc, "raiva")
			lines.append("Você acusou %s no caso \"%s\" e errou." % [G.person(acc)["name"], mystery["title"]])
			if int(mystery["tries"]) >= 2:
				var hist2: Array = G.ensure_car(G.company, "misterios", [])
				hist2.append({"d": day_n, "id": mystery["id"], "v": v, "c": str(mystery["culprit"]), "ok": false})
				day._social_show("Não foi. E agora %s ficou chateado(a)... Deixa pra lá." % G.person(acc)["name"])
			else:
				day._social_show("Hmm, %s jura que não foi. Tem certeza? Olha os horários de novo." % G.person(acc)["name"])
			_fill_case()
	elif id == "fofoca_caso":
		day.used["mist:" + pid] = true
		day._spend_time(3.0)
		day._gain(pid, 3.0)
		day._social_show(["Soube! Quem diria. Você virou o detetive do andar.", "Todo mundo tá comentando. Respeito.", "Eu desconfiava! Mas você que provou."][randi() % 3])


# ---------------------------------------------------------------- conversas que ele escuta

func _try_banter(m: int) -> void:
	var o: Office = day.office
	for i in team.size():
		for j in range(i + 1, team.size()):
			var a: String = team[i]
			var b: String = team[j]
			var pa: Pawn = o.people.get(a)
			var pb: Pawn = o.people.get(b)
			if pa == null or pb == null or not pa.visible or not pb.visible or pa.floor_i != pb.floor_i:
				continue
			if pa.sitting and pb.sitting:
				continue
			if pa == o.visitor or pb == o.visitor or pa == o.talking_to or pb == o.talking_to or o._riding(pa) or o._riding(pb):
				continue
			if abs(pa.position.x - pb.position.x) > 34.0 or pa.target_x != INF or pb.target_x != INF:
				continue
			var k: String = Relations.key(a, b)
			if int(banter_cd.get(k, -1)) > m:
				continue
			banter_cd[k] = m + 45
			_banter(a, b)
			return


var _bq: Array = []  # falas na fila: [falante, texto, (pid, fato)], com "para" no fim
var _bt: float = 0.0


func _banter(a: String, b: String) -> void:
	var lst: Array = banter_lines(a, b)
	if lst.is_empty():
		return
	banter_busy = true
	for ln in lst:
		var l2: Array = (ln as Array).duplicate()
		_bq.append({"sp": str(l2[0]), "to": a if str(l2[0]) == b else b, "text": str(l2[1]), "pid": str(l2[2]) if l2.size() > 3 else "", "fact": str(l2[3]) if l2.size() > 3 else ""})
	_bt = 0.0


func _process(delta: float) -> void:
	if _bq.is_empty() or day == null or day.paused:
		return
	_bt -= delta
	if _bt > 0.0:
		return
	_bt = 2.8
	var ln: Dictionary = _bq.pop_front()
	day.office.say(str(ln["sp"]), str(ln["text"]), 2.6)
	_ins("mensagens", ["hora", "de_id", "para_id", "texto"], [World.hhmm(day.minute), ln["sp"], ln["to"], ln["text"]])
	if str(ln["fact"]) != "" and _player_near(str(ln["sp"])):
		_reveal(str(ln["pid"]), str(ln["fact"]))
	if _bq.is_empty():
		banter_busy = false


func _player_near(pid: String) -> bool:
	var o: Office = day.office
	var p: Pawn = o.people.get(pid)
	if p == null or o.player == null or day.in_pc:
		return false
	return o.player.floor_i == p.floor_i and abs(o.player.position.x - p.position.x) < 80.0 and not o._riding(o.player)


func _reveal(pid: String, fact: String) -> void:
	var know: Dictionary = G.career(G.company)["know"]
	if not know.has(pid):
		know[pid] = []
	if (know[pid] as Array).has(fact):
		return
	var fx: Dictionary = Persona.facts(G.person(pid))
	if not fx.has(fact):
		return
	know[pid].append(fact)
	heard += 1
	day._toast("Você ouviu: %s (%s)" % [fx[fact][0], G.person(pid)["name"]], Color("a78bfa"))


## [falante, texto, (pid revelado, fato)]
func banter_lines(a: String, b: String) -> Array:
	var pa: Dictionary = G.person(a)
	var pb: Dictionary = G.person(b)
	var tipo: String = Relations.tipo(a, b)
	var r: int = randi()
	if not mystery.is_empty() and bool(mystery.get("solved", false)) and r % 3 == 0:
		return [[a, "Soube do %s?" % mystery["obj"]], [b, "Soube! Foi %s, né?" % G.person(str(mystery["culprit"]))["name"]], [a, "Pegaram no SQL. Ninguém escapa."]]
	if tipo in ["rixa", "frio"]:
		var rx: Array = [
			[[a, "Deixaram a caneca na pia de novo."], [b, "Não olha pra mim."], [a, "Tô só comentando..."]],
			[[a, "Sua música tá alta."], [b, "É %s. Cultura." % pb["music"], b, "musica"], [a, "Hm."]],
			[[a, "Reunião podia ser e-mail."], [b, "Você que marcou."]],
		]
		return rx[r % rx.size()]
	var opts: Array = []
	if not str(pb["team"]).begins_with("nenhum"):
		opts.append([[a, "Viu o jogo do %s?" % pb["team"]], [b, ["Nem me fala.", "Ganhamos! Tô rouco.", "Empate sofrido."][r % 3], b, "time"]])
	opts.append([[a, "E o %s, como tá?" % pb["hobby"][0]], [b, "Firme! Sábado tem mais.", b, "hobby"]])
	opts.append([[a, "Ainda quer %s?" % pb["dream"]], [b, "Todo dia. Um dia eu vou.", b, "sonho"]])
	opts.append([[a, "Bora de %s no almoço?" % pa["food"], a, "comida"], [b, "Só se não tiver %s." % pb["hate"], b, "odeia"]])
	opts.append([[a, "Que tá ouvindo aí?"], [b, "%s, como sempre." % str(pb["music"]).capitalize(), b, "musica"]])
	opts.append([[a, "Saudade de %s?" % pb["city"]], [b, "Demais. Lá o café é melhor.", b, "cidade"]])
	if not (pb["pet"] as Array).is_empty():
		opts.append([[a, "E o %s?" % pb["pet"][1]], [b, "Roeu meu chinelo de novo.", b, "pet"]])
	var pick: Array = opts[r % opts.size()]
	if tipo in ["amigos", "melhores amigos"]:
		pick = pick + [[a, ["Haha, clássico.", "Depois me conta mais!", "Por isso que eu gosto de você."][r % 3]]]
	return pick


# ---------------------------------------------------------------- app Prédio no PC

func pc_apps() -> Array:
	if not Unlocks.has("predio"):
		return []
	return [{"id": "predio", "title": "Prédio", "build": _build_app}]


func _build_app() -> Control:
	var v: VBoxContainer = UI.vbox(8)
	v.add_child(UI.wrap_label("O prédio também é um banco. Use mundo.tabela no FROM. Clique para ver os dados.", 13, UI.MUTED))
	app_tree = Tree.new()
	app_tree.size_flags_vertical = Control.SIZE_EXPAND_FILL
	app_tree.hide_root = true
	app_tree.add_theme_font_override("font", G.font_mono)
	app_tree.add_theme_font_size_override("font_size", 14)
	app_tree.custom_minimum_size.y = 220
	app_tree.item_selected.connect(func() -> void:
		var it: TreeItem = app_tree.get_selected()
		if it == null:
			return
		var md: Dictionary = it.get_metadata(0)
		if md.has("table"):
			day.pc._show_result(day.sql.run("SELECT * FROM %s ORDER BY 1 DESC LIMIT 200" % md["table"]), "Prévia de " + str(md["table"])))
	app_tree.item_activated.connect(func() -> void:
		var md: Dictionary = app_tree.get_selected().get_metadata(0)
		day.pc.editor.insert_text_at_caret(str(md.get("col", md.get("table", ""))))
		day.pc.editor.grab_focus())
	v.add_child(app_tree)
	case_box = UI.vbox(6)
	v.add_child(case_box)
	_refresh_app()
	_fill_case()
	return v


func _refresh_app() -> void:
	if app_tree == null or not is_instance_valid(app_tree):
		return
	app_tree.clear()
	var root: TreeItem = app_tree.create_item()
	for t in day.sql.tables:
		if not bool(t.get("world", false)):
			continue
		var it: TreeItem = app_tree.create_item(root)
		var short: String = str(t["name"]).substr(6)
		it.set_text(0, "%s  (%d)" % [t["name"], int(t["rows"])])
		it.set_custom_color(0, Color("c4b5fd"))
		it.set_tooltip_text(0, str(World.ABOUT.get(short, "")))
		it.set_metadata(0, {"table": t["name"]})
		it.collapsed = true
		for c in t["cols"]:
			var ci: TreeItem = app_tree.create_item(it)
			ci.set_text(0, "%s  %s" % [c["name"], str(c["type"]).to_lower()])
			ci.set_custom_color(0, Color("cbd5e1"))
			ci.set_metadata(0, {"col": c["name"]})


func _fill_case() -> void:
	if case_box == null or not is_instance_valid(case_box):
		return
	for c in case_box.get_children():
		c.queue_free()
	if mystery.is_empty() or not announced:
		return
	var p: PanelContainer = UI.panel(Color(0.55, 0.36, 0.96, 0.14), 10)
	var v: VBoxContainer = UI.vbox(4)
	v.add_child(UI.label("CASO: " + str(mystery["title"]).to_upper(), 13, Color("c4b5fd"), G.font_bold))
	v.add_child(UI.wrap_label(str(mystery["say"]), 13))
	v.add_child(UI.wrap_label("Pista: " + str(mystery["clue"]), 13, UI.MUTED))
	v.add_child(UI.wrap_label("Suspeitos: " + _suspect_names(), 13, UI.MUTED))
	var st: String = "Resolvido!" if bool(mystery["solved"]) else "Acuse conversando com %s (E perto dela/dele)." % G.person(str(mystery["victim"]))["name"]
	v.add_child(UI.wrap_label(st, 13, UI.GREEN if bool(mystery["solved"]) else UI.AMBER))
	p.add_child(v)
	case_box.add_child(p)


# ---------------------------------------------------------------- fim do dia

func on_end(_r: Dictionary) -> void:
	var car: Dictionary = G.career(G.company)
	# ponto de hoje vai para o histórico (10 dias)
	var hist: Dictionary = G.ensure_car(G.company, "ponto_hist", {})
	var rec: Dictionary = {}
	for row in day.sql.select("SELECT pessoa_id, entrada, saida FROM mundo.ponto WHERE dia = '%s'" % Life.iso()):
		var sai: String = str(row["saida"]) if row["saida"] != null else "18:05"
		rec[str(row["pessoa_id"])] = [str(row["entrada"]), sai]
	hist[Life.iso()] = rec
	var ks: Array = hist.keys()
	ks.sort()
	while ks.size() > 10:
		hist.erase(ks.pop_front())
	var news: Array = Relations.tick(together, team)
	for n in news:
		var t: String = str(n[2])
		var a: String = str(G.person(str(n[0]))["name"])
		var b: String = str(G.person(str(n[1]))["name"])
		if t in ["amigos", "melhores amigos"]:
			lines.append("%s e %s viraram %s." % [a, b, t])
		elif t in ["rixa", "frio"]:
			lines.append("Clima esquisito entre %s e %s." % [a, b])
	if not mystery.is_empty() and announced and not bool(mystery["solved"]):
		lines.append("O caso \"%s\" ficou sem solução. Era %s." % [mystery["title"], G.person(str(mystery["culprit"]))["name"]])
	if heard > 0:
		lines.append("Você ouviu %d coisa%s dos colegas pelos corredores." % [heard, "" if heard == 1 else "s"])
	var vendas: int = World.count(day.sql, "vendas_hoje")
	var cafes: int = World.count(day.sql, "copa")
	if vendas > 0 or cafes > 0:
		lines.append("No prédio hoje: %d vendas na rua, %d idas à copa, %d viagens de elevador." % [vendas, cafes, World.count(day.sql, "elevador")])
	car["rel"] = Relations.table()
	var d: Node = director()
	var ev_lines: Array = d.call("report_lines") if d != null else []
	var all_lines: Array = ev_lines + lines
	if not all_lines.is_empty():
		day.report_extra.append({"title": "Acontecimentos", "lines": all_lines})
