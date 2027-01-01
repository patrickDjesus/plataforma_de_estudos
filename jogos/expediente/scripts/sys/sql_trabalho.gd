extends DaySystem
## [v194] Aprender SQL de verdade: pedidos de índice, escrita (cópia + transação), modelagem,
## pegadinhas de dado e incidentes ao vivo. Também guarda o "caderno" dos SQL aprovados por conceito.

const SPECIAL_KINDS: Array = ["indice", "escrita", "modelo"]
var boxes: Dictionary = {}  # uid -> Sandbox (cópia em que Rodar mexe)
var rng: RandomNumberGenerator = RandomNumberGenerator.new()
var incident_at: float = -1.0
var estragos: int = 0
var learned: Array = []


func _init() -> void:
	order = 25


func _exit_tree() -> void:
	for k in ["indice", "escrita", "modelo"]:
		PCScreen.run_hooks.erase(k)
	SqlTools.reset_cb = Callable()
	for k in boxes:
		(boxes[k] as Sandbox).close()
	boxes.clear()


func on_start() -> void:
	rng.seed = hash("%s_%d_v194" % [G.company, int(G.save.get("days", 0))])
	day.checkers["indice"] = func(t: Dictionary, text: String) -> Dictionary: return LearnCheck.indice(t, text)
	day.checkers["escrita"] = func(t: Dictionary, text: String) -> Dictionary: return _check_escrita(t, text)
	day.checkers["modelo"] = func(t: Dictionary, text: String) -> Dictionary: return LearnCheck.modelo(t, text)
	day.checkers["incidente"] = func(t: Dictionary, text: String) -> Dictionary: return LearnCheck.incidente(t, text, day.sql)
	PCScreen.run_hooks["indice"] = func(t: Dictionary, text: String) -> Dictionary: return _run_indice(t, text)
	PCScreen.run_hooks["escrita"] = func(t: Dictionary, text: String) -> Dictionary: return _run_escrita(t, text)
	PCScreen.run_hooks["modelo"] = func(t: Dictionary, text: String) -> Dictionary: return _run_modelo(t, text)
	SqlTools.reset_cb = func(t: Dictionary) -> void: _reset_box(t)
	if not day.restored.is_empty():
		# dia continuado: o banco do dia voltou limpo, reaplica o que estava estragado
		for t in day.tasks:
			if bool(t.get("patched", false)) and not bool(t.get("unpatched", false)):
				day.sql.exec_write(str(t["patch"]))
		# incidente ainda por vir continua marcado
		var inc: Dictionary = G.career(G.company).get("inc_at", {})
		if int(inc.get("day", -1)) == int(G.save.get("days", 0)) and not day.tasks.any(func(x: Dictionary) -> bool: return x.get("incident", false)):
			incident_at = float(inc.get("at", -1.0))
		return
	if Modes.active_id() != "" or bool(day.get_meta("tutorial", false)):
		return
	_plan_specials()
	if Unlocks.has("incidente") and rng.randf() < 0.55:
		incident_at = Day.START + rng.randf_range(90.0, 400.0)
		G.career(G.company)["inc_at"] = {"day": int(G.save.get("days", 0)), "at": incident_at}


## Troca 1 (às vezes 2) pedidos comuns do dia por um dos novos.
func _plan_specials() -> void:
	var pool: Array = []
	if Unlocks.has("pegadinha"):
		pool.append_array(["pegadinha", "pegadinha"])
	if Unlocks.has("escrita"):
		pool.append_array(["escrita", "escrita"])
	if Unlocks.has("indice") and str(G.comp().get("size_id", "")) != "pequena":
		pool.append("indice")
	if Unlocks.has("modelo"):
		pool.append("modelo")
	if pool.is_empty():
		return
	var n: int = 1 + (1 if rng.randf() < 0.3 else 0)
	var slots: Array = day.tasks.filter(func(t: Dictionary) -> bool:
		return str(t.get("status", "")) == "futuro" and str(t.get("kind", "write")) in ["write", "finish"] \
			and not t.has("story") and not t.get("exam", false) and not t.get("favor", false) and not t.get("review", false))
	if slots.size() < 3:
		return
	var done: Array = G.save.get("modelos_feitos", [])
	for i in n:
		var kind: String = pool[rng.randi() % pool.size()]
		var from: String = _who()
		var nt: Dictionary = {}
		match kind:
			"pegadinha":
				nt = TaskGen.pegadinha(day.sql, rng, from)
			"escrita":
				nt = TaskGen.escrita(day.sql, rng, from)
			"indice":
				nt = TaskGen.indice(day.sql, rng, from)
			"modelo":
				nt = TaskGen.modelo(day.sql, rng, from, done)
		if nt.is_empty():
			continue
		var old: Dictionary = slots[rng.randi_range(1, slots.size() - 1)]
		slots.erase(old)
		day.tasks.erase(old)
		var added: Variant = day.add_task(nt, float(old["arrive_at"]), str(old.get("via", "")))
		if added is Dictionary and old.get("season_fx", false):
			added["season_fx"] = true
			added["season_name"] = old.get("season_name", "")
		if slots.size() < 2:
			break


func _who() -> String:
	var team: Array = (G.comp()["team"] as Array).filter(func(p: String) -> bool: return not bool(G.person(p).get("remote", false)))
	if team.is_empty():
		return str(G.comp()["boss"])
	return team[rng.randi() % team.size()]


func on_minute(m: int) -> void:
	if incident_at > 0.0 and float(m) >= incident_at:
		incident_at = -1.0
		_fire_incident()
	for t in day.tasks:
		if bool(t.get("patched", false)) and not bool(t.get("unpatched", false)) and str(t["status"]) in ["entregue", "perdido", "delegado"]:
			_unpatch(t)
		if bool(t.get("incident", false)) and str(t["status"]) == "aberto" and float(m) > float(t["deadline"]) and not bool(t.get("inc_late", false)):
			t["inc_late"] = true
			day.add_rep(-5.0, "Incidente atrasado")
			day.mood = maxf(0.0, day.mood - 8.0)
			Bus.toast.emit("O incidente estourou o prazo: o chefe teve que explicar para o cliente.", UI.RED)


func _fire_incident() -> void:
	var t: Dictionary = TaskGen.incidente(day.sql, rng, str(G.comp()["boss"]), day.sql.today)
	if t.is_empty():
		return
	t["urgent"] = true
	day.add_task(t, day.minute, "chat")
	Sfx.play("apito")
	Juice.flash(Color(1, 0.1, 0.1, 0.35), 0.5)
	Juice.shake(0.45)
	Bus.toast.emit("ALARME! %s" % t["title"], UI.RED)


func on_task_arrived(t: Dictionary) -> void:
	if str(t.get("patch", "")) != "" and not bool(t.get("patched", false)):
		if day.sql.exec_write(str(t["patch"])):
			t["patched"] = true
	if bool(t.get("incident", false)):
		t["deadline"] = minf(day.end_min(), day.minute + 15.0)
		Sfx.play("buzz")


func _unpatch(t: Dictionary) -> void:
	t["unpatched"] = true
	if str(t.get("unpatch", "")) != "":
		day.sql.exec_write(str(t["unpatch"]))


func on_deliver(t: Dictionary, res: Dictionary) -> void:
	var kind: String = str(t.get("kind", "write"))
	if res.get("ok", false):
		if str(t.get("explain", "")) != "":
			res["say"] = str(res.get("say", "")) + "  " + str(t["explain"])
			learned.append(str(t["explain"]).get_slice(":", 0))
		if kind == "modelo":
			var done: Array = G.save.get("modelos_feitos", [])
			if not done.has(str(t.get("model", ""))):
				done.append(str(t.get("model", "")))
			G.save["modelos_feitos"] = done
		if bool(t.get("incident", false)):
			_unpatch(t)
			Juice.stamp("RESOLVIDO", UI.GREEN)
		_note_caderno(t)
		if boxes.has(int(t["uid"])):
			(boxes[int(t["uid"])] as Sandbox).close()
			boxes.erase(int(t["uid"]))
		return
	# devolvido
	if str(t.get("trap", "")) != "" and int(t["tries"]) == 1:
		var mine: Dictionary = day.sql.run(str(t.get("sql", "")))
		var naive: Dictionary = day.sql.run(str(t.get("naive", "")))
		if mine.get("ok", false) and naive.get("ok", false) and SqlBox.compare(mine, naive, false)["ok"]:
			res["say"] = str(res.get("say", "")) + "  Olha os dados de perto: SELECT DISTINCT %s FROM %s." % [t["col"], t["table"]]


func _check_escrita(t: Dictionary, text: String) -> Dictionary:
	var r: Dictionary = LearnCheck.escrita(t, text)
	if bool(r.get("estrago", false)):
		estragos += 1
		r["penalty_rep"] = 2.0
		Sfx.play("glitch")
		Juice.flash(Color(1, 0, 0, 0.4), 0.6)
		Juice.shake(0.6)
	return r


# ---------------------------------------------------------------- Rodar dos pedidos novos (na cópia)

func _box(t: Dictionary) -> Sandbox:
	var uid: int = int(t.get("uid", 0))
	if not boxes.has(uid) or (boxes[uid] as Sandbox).box == null:
		boxes[uid] = Sandbox.make(G.company, str(t.get("sb_patch", "")))
	return boxes[uid]


func _reset_box(t: Dictionary) -> void:
	var uid: int = int(t.get("uid", 0))
	if boxes.has(uid):
		(boxes[uid] as Sandbox).close()
		boxes.erase(uid)
	Bus.toast.emit("Cópia do banco nova, do jeito que estava de manhã.", UI.BLUE)


static func _msg(lines: Array) -> Dictionary:
	var rows: Array = []
	for l in lines:
		rows.append([str(l)])
	return {"ok": true, "cols": ["Na cópia do banco"], "rows": rows, "err": ""}


func _run_escrita(t: Dictionary, text: String) -> Dictionary:
	var sb: Sandbox = _box(t)
	if sb == null:
		return {"ok": false, "err": "Não consegui abrir a cópia.", "cols": [], "rows": []}
	var rr: Dictionary = sb.run_script(text)
	var steps: Array = rr["steps"]
	if not rr.get("ok", false):
		return {"ok": false, "err": str(rr.get("err", "")), "cols": [], "rows": []}
	if steps.is_empty():
		return {"ok": false, "err": "Escreva um comando primeiro.", "cols": [], "rows": []}
	var last: Dictionary = steps[-1]
	var lines: Array = []
	var total: int = 0
	for st in steps:
		var v: String = str(st.get("verb", ""))
		match v:
			"UPDATE", "DELETE", "INSERT", "REPLACE":
				total += int(st.get("changed", 0))
				lines.append("%s: %d linha%s mexida%s" % [v, int(st["changed"]), "" if int(st["changed"]) == 1 else "s", "" if int(st["changed"]) == 1 else "s"])
			"BEGIN":
				lines.append("BEGIN: transação aberta (nada gravado ainda)")
			"COMMIT":
				lines.append("COMMIT: gravado")
			"ROLLBACK":
				lines.append("ROLLBACK: desfeito, voltou como estava")
	if total > maxi(3, int(t.get("expect_changed", 1)) * 3):
		Sfx.play("glitch")
		Juice.flash(Color(1, 0, 0, 0.3), 0.4)
		lines.append(("CUIDADO: %d linhas! Era isso mesmo? Se não, ROLLBACK desfaz (ou Cópia nova)." if sb.in_tx() else "CUIDADO: %d linhas! Sem BEGIN já ficou gravado: aperte Cópia nova para começar de novo.") % total)
	if sb.in_tx():
		lines.append("Transação ainda aberta: COMMIT grava, ROLLBACK desfaz.")
	if str(last.get("verb", "")) in ["SELECT", "WITH"] and last.get("ok", false):
		var r: Dictionary = last.duplicate()
		if not lines.is_empty():
			r["note"] = " · ".join(PackedStringArray(lines))
		return r
	return _msg(lines if not lines.is_empty() else ["Rodou."])


func _run_indice(t: Dictionary, text: String) -> Dictionary:
	var sb: Sandbox = Sandbox.make(G.company)
	if sb == null:
		return {"ok": false, "err": "Não consegui abrir a cópia.", "cols": [], "rows": []}
	var rr: Dictionary = sb.run_script(text) if text.strip_edges() != "" else {"ok": true}
	if not rr.get("ok", false):
		sb.close()
		return {"ok": false, "err": str(rr.get("err", "")), "cols": [], "rows": []}
	var plan: Array = Sandbox.plan_of(sb.box, str(t["slow"]))
	var secs: float = Sandbox.est_seconds(sb.box, plan)
	sb.close()
	var rows: Array = []
	for st in plan:
		var e: Dictionary = Sandbox.explain_step(str(st["detail"]))
		rows.append([{"scan": "VARREU TUDO", "search": "FOI DIRETO", "temp": "EXTRA", "sub": "SUBCONSULTA"}.get(str(e["kind"]), "PASSO"), str(e["text"])])
	rows.append(["TEMPO", "Em produção: %s (antes: %s)" % [Sandbox.fmt_secs(secs), Sandbox.fmt_secs(float(t.get("before_s", secs)))]])
	return {"ok": true, "cols": ["Passo", "A consulta lenta, com o seu índice"], "rows": rows, "err": ""}


func _run_modelo(t: Dictionary, text: String) -> Dictionary:
	var sb: Sandbox = Sandbox.make(G.company)
	if sb == null:
		return {"ok": false, "err": "Não consegui abrir a cópia.", "cols": [], "rows": []}
	var base: Array = []
	for tb in sb.box.tables:
		base.append(str(tb["name"]))
	var rr: Dictionary = sb.run_script(text)
	if not rr.get("ok", false):
		sb.close()
		return {"ok": false, "err": str(rr.get("err", "")), "cols": [], "rows": []}
	var mc: Dictionary = LearnCheck.model_checks(sb, t, base)
	var steps: Array = rr["steps"]
	if not steps.is_empty() and str((steps[-1] as Dictionary).get("verb", "")) in ["SELECT", "WITH"]:
		sb.close()
		return steps[-1]
	sb.close()
	var rows: Array = []
	for c in mc["checks"]:
		rows.append(["ok" if bool(c["ok"]) else ("falta" if bool(c["req"]) else "extra"), str(c["txt"])])
	return {"ok": true, "cols": ["", "Conferência da tabela"], "rows": rows, "err": ""}


# ---------------------------------------------------------------- caderno dos SQL aprovados

func _note_caderno(t: Dictionary) -> void:
	var sqltxt: String = str(t.get("sql", "")).strip_edges()
	if sqltxt == "" or sqltxt.length() > 1500:
		return
	var key: String = str(t.get("main", ""))
	if key == "" or not Concepts.TRACK.has(key):
		key = Concepts.canon(str(t.get("concept", "")), str(t.get("sol", "")))
	if key == "" or not Concepts.TRACK.has(key):
		key = str(t.get("concept", "outros"))
	var cad: Dictionary = G.save.get("caderno", {})
	var list: Array = cad.get(key, [])
	list.push_front({"sql": sqltxt, "title": str(t.get("title", "")), "co": G.company, "date": Life.iso(),
		"first": int(t.get("tries", 1)) == 1})
	cad[key] = list.slice(0, 5)
	G.save["caderno"] = cad


func on_end(r: Dictionary) -> void:
	var lines: Array = []
	if estragos > 0:
		lines.append("Estragos na cópia: %d (no banco de verdade seria demissão: use BEGIN e WHERE)." % estragos)
	for l in learned:
		lines.append("Aprendeu: " + str(l))
	var inc: Array = day.tasks.filter(func(t: Dictionary) -> bool: return bool(t.get("incident", false)))
	for t in inc:
		lines.append("Incidente %s: %s" % [t["title"], "resolvido" if str(t["status"]) == "entregue" else "não resolvido"])
	if not lines.is_empty():
		day.report_extra.append({"title": "Banco de verdade", "lines": lines})
	# banco do dia volta limpo (o jogo fecha o banco no fim; só por garantia)
	for t in day.tasks:
		if bool(t.get("patched", false)) and not bool(t.get("unpatched", false)):
			_unpatch(t)
