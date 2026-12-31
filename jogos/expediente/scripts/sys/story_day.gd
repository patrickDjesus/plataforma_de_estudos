extends DaySystem
## História no expediente (leva G): aplica os patches do capítulo no banco do dia, injeta os pedidos
## de história (inclusive os de investigação, kind "clue"), oferece a escolha (e-mail ou conversa),
## mostra "Anteriormente..." de manhã e o gancho das 17:50, e escreve a seção "História" do relatório.

const TEASER_MIN: int = 1070  # 17:50
const PINK: Color = Color("f472b6")

var c: String = ""
var active: bool = false  # empresa tem história liberada
var today_ch: Dictionary = {}  # capítulo que rodou hoje
var solved_ch: Dictionary = {}  # capítulo resolvido hoje (pedidos entregues)
var today_clues: Array = []
var today_pick: String = ""
var today_final: Dictionary = {}
var teaser_done: bool = false
var status: Dictionary = {}


func _init() -> void:
	order = 20  # patches cedo, antes dos eventos


func on_start() -> void:
	c = G.company
	day.checkers["clue"] = _check_clue
	if not Story.has_story(c):
		return
	status = Story.ready(c)
	var kind: String = str(status["kind"])
	if kind == "trancada" or kind == "nada":
		return
	active = true
	var st: Dictionary = Story.state(c)
	var pp: Array = Story.patches(c, bool(status["ok"]) or kind == "escolha")
	if not pp.is_empty():
		day.sql.exec_script("\n".join(pp))
		if day.pc and day.pc.has_method("refresh_schema"):
			day.pc.call("refresh_schema")
	Bus.world_log.connect(_on_world)
	_scan_mail_picks()
	status = Story.ready(c)
	kind = str(status["kind"])
	if str(st["recap"]) != "":
		_card("ANTERIORMENTE NA " + str(G.comp()["name"]).to_upper(), str(st["recap"]), 1.2)
	if bool(status["ok"]):
		_open_chapter(Story.current(c))
	elif kind == "escolha":
		var ch: Dictionary = Story.chapter_by_id(c, str(st["pending"]))
		today_ch = ch
		_send_choice_mail(ch)
		var who: String = Story.pid(c, str(ch["choice"]["who"]))
		_later(4.0, func() -> void: day._toast("História: falta decidir. Fale com %s ou responda o e-mail." % G.person(who)["name"], PINK))
	elif kind == "espera" or kind == "nivel":
		var ch2: Dictionary = Story.current(c)
		if str(status["why"]) != "":
			_later(4.0, func() -> void: day._toast("História: " + str(status["why"]), PINK))
		if str(ch2.get("ambient", "")) == "" and not st["done"].is_empty():
			var prev: Dictionary = Story.chapter_by_id(c, str(st["done"][-1]))
			if str(prev.get("ambient", "")) != "":
				Inbox.group(Story.pid(c, str(prev["open"]["from"])), str(prev["ambient"]))


func _open_chapter(ch: Dictionary) -> void:
	today_ch = ch
	var st: Dictionary = Story.state(c)
	var op: Dictionary = ch["open"]
	var who: String = Story.pid(c, str(op["from"]))
	Inbox.mail(who, str(op["subj"]), str(op["text"]), {"tag": "historia", "key": "story:%s:%s:abre" % [c, ch["id"]]})
	var n: int = 0
	for t in ch["tasks"]:
		if st["got"].has(str(t["id"])):
			continue
		var x: Dictionary = Story.make_task(c, ch, t)
		var remote: bool = bool(G.person(str(x["from"])).get("remote", false))
		day.add_task(x, float(t.get("at", 600)), "chat" if remote else "pessoa")
		n += 1
	var idx: int = (Story.chapters(c) as Array).find(ch) + 1
	_later(6.5, func() -> void:
		day._toast("História · Capítulo %d: %s. %s te mandou um e-mail." % [idx, ch["title"], G.person(who)["name"]], PINK))


# ---------------------------------------------------------------- pedido de investigação

func _check_clue(t: Dictionary, text: String) -> Dictionary:
	var got: Dictionary = day.sql.run(text)
	if not got.get("ok", false):
		return {"ok": false, "no_try": true, "tip": "Nem rodou: " + str(got.get("err", "")), "result": got}
	var mx: int = int(t.get("max_rows", 5))
	var find: Array = t.get("find", [])
	var chk: Dictionary = Story.clue_check(got["rows"], find, mx, int(t.get("need", -1)))
	if bool(chk["too_many"]):
		return {"ok": false, "no_try": true, "result": got,
			"tip": "Veio coisa demais (%d linhas). Me mostra no máximo %d linha%s, só o que importa." % [(got["rows"] as Array).size(), mx, "" if mx == 1 else "s"]}
	if bool(chk["ok"]):
		var sc: float = 1.0
		if int(chk["found"]) < int(chk["total"]):
			sc = 0.5 + 0.5 * float(chk["found"]) / float(chk["total"])
		return {"ok": true, "score": sc, "result": got, "tip": ""}
	var tip: String = "Isso não mostra o que eu procuro. Releia o pedido com calma."
	if int(chk["found"]) > 0:
		tip = "Quase: achei %d de %d coisas que eu procuro aí." % [int(chk["found"]), int(chk["total"])]
	elif (got["rows"] as Array).is_empty():
		tip = "Não veio nenhuma linha. Confere os filtros (texto entre aspas, igualzinho ao banco)."
	return {"ok": false, "tip": tip, "result": got, "why": "valores"}


# ---------------------------------------------------------------- entregas e escolha

func on_deliver(t: Dictionary, res: Dictionary) -> void:
	if not bool(t.get("story", false)) or not bool(res.get("ok", false)) or not active:
		return
	var st: Dictionary = Story.state(c)
	var ch: Dictionary = Story.current(c)
	if ch.is_empty() or str(ch["id"]) != str(t.get("story_ch", "")):
		return
	st["got"][str(t["id"])] = true
	(st["clues"] as Array).append({"ch": str(ch["id"]), "id": str(t["id"]), "title": str(t["title"]),
		"sql": str(t.get("sql", "")), "d": int(G.career(c)["days"])})
	if (st["clues"] as Array).size() > 60:
		(st["clues"] as Array).pop_front()
	today_clues.append(str(t["title"]))
	if str(t.get("ok_say", "")) != "":
		res["say"] = str(t["ok_say"]) + "  " + str(res.get("say", ""))
	Juice.stamp("PISTA", PINK)
	for x in ch["tasks"]:
		if not st["got"].has(str(x["id"])):
			return
	solved_ch = ch
	var closed: Dictionary = Story.solve_chapter(c)
	if str(st["pending"]) != "":
		_send_choice_mail(ch)
		var who: String = Story.pid(c, str(ch["choice"]["who"]))
		_later(2.0, func() -> void:
			day._toast("Caso: %s quer uma decisão sua. Converse (E) ou responda o e-mail." % G.person(who)["name"], PINK)
			day.office.emote(who, "!"))
	elif not closed.is_empty():
		_after_close(closed)
	G.write_save()


func _choice_key(ch: Dictionary) -> String:
	return "story:%s:%s:escolha:%d" % [c, ch["id"], int(Story.state(c)["runs"])]


func _send_choice_mail(ch: Dictionary) -> void:
	if not ch.has("choice"):
		return
	var q: Dictionary = ch["choice"]
	var opts: Array = []
	for o in Story.choice_opts(c):
		var od: Dictionary = o["opt"]
		opts.append({"id": str(od["id"]), "label": str(od["t"]) + ("  (%s)" % o["why"] if bool(o["off"]) else ""), "off": bool(o["off"])})
	Inbox.mail(Story.pid(c, str(q["who"])), "Decisão: " + str(ch["title"]), str(q["ask"]),
		{"tag": "historia", "key": _choice_key(ch), "choices": opts})


## Escolha feita pelo app de e-mail (leva B grava "picked" e avisa no Bus).
func _on_world(kind: String, data: Dictionary) -> void:
	if kind != "mail_pick":
		return
	var m: Dictionary = data.get("mail", data)
	var picked: String = str(data.get("pick", data.get("picked", m.get("picked", ""))))
	_try_mail_pick(str(m.get("key", data.get("key", ""))), picked)


func _scan_mail_picks() -> void:
	for m in Inbox.mails():
		if str(m.get("picked", "")) != "" and not bool(m.get("story_used", false)):
			if _try_mail_pick(str(m.get("key", "")), str(m["picked"])):
				m["story_used"] = true


func _try_mail_pick(key: String, opt_id: String) -> bool:
	var st: Dictionary = Story.state(c)
	if opt_id == "" or str(st["pending"]) == "":
		return false
	var ch: Dictionary = Story.chapter_by_id(c, str(st["pending"]))
	if ch.is_empty() or key != _choice_key(ch):
		return false
	for o in Story.choice_opts(c):
		if str(o["opt"]["id"]) == opt_id and bool(o["off"]):
			return false
	var res: Dictionary = _do_pick(opt_id)
	if not res.is_empty():
		var who: String = Story.pid(c, str(ch["choice"]["who"]))
		if is_instance_valid(day) and day.pc:
			day.pc.add_chat(who, str(res.get("reply", "")))
	return not res.is_empty()


func _do_pick(opt_id: String) -> Dictionary:
	var st: Dictionary = Story.state(c)
	var ch: Dictionary = Story.chapter_by_id(c, str(st["pending"]))
	var res: Dictionary = Story.pick(c, opt_id)
	if res.is_empty():
		return res
	for m in Inbox.mails():
		if str(m.get("key", "")) == _choice_key(ch):
			m["picked"] = opt_id
			m["story_used"] = true
			m["read"] = true
	today_pick = str(res["opt"]["t"])
	if solved_ch.is_empty():
		solved_ch = ch
	Sfx.play("ok", 1.2)
	_after_close(res)
	G.write_save()
	return res


func _after_close(res: Dictionary) -> void:
	var f: Dictionary = res.get("final", {})
	if f.is_empty():
		_later(1.5, func() -> void: day._toast("Capítulo fechado. A história continua amanhã.", PINK))
		return
	today_final = f
	var who: String = Story.pid(c, str(f.get("from", Story.data(c).get("who", G.comp()["boss"]))))
	var body: String = str(f["text"]) + "\n\nArquivo de casos:\n" + "\n".join(Story.archive_lines())
	Inbox.mail(who, "Fim do caso: " + str(f["title"]), body, {"tag": "historia", "key": "story:%s:final:%s:%d" % [c, f["id"], int(Story.state(c)["runs"])]})
	Juice.stamp("CASO ENCERRADO", PINK)
	Music.sting("final")
	Sfx.play("promo")
	_later(1.0, func() -> void:
		day._toast("Caso encerrado: \"%s\". Foi para o seu arquivo de casos." % f["title"], PINK)
		_card("FIM DO CASO · " + str(f["title"]).to_upper(), str(f["text"]), 0.0))


func social_options(p: String) -> Array:
	if not active:
		return []
	var st: Dictionary = Story.state(c)
	if str(st["pending"]) != "":
		var ch: Dictionary = Story.chapter_by_id(c, str(st["pending"]))
		if not ch.is_empty() and Story.pid(c, str(ch["choice"]["who"])) == p:
			return [{"id": "escolha", "t": "Sobre o caso: " + str(ch["title"])}]
	var who: String = Story.pid(c, str(Story.data(c).get("who", "")))
	if bool(st["ended"]) and p == who and (st["finals"] as Array).size() < (Story.data(c).get("finals", []) as Array).size():
		return [{"id": "rejogar", "t": "Recomeçar o caso (outra escolha)"}]
	return []


func on_social_pick(p: String, id: String) -> void:
	if id == "escolha":
		var st: Dictionary = Story.state(c)
		var ch: Dictionary = Story.chapter_by_id(c, str(st["pending"]))
		var opts: Array = []
		var i: int = 0
		for o in Story.choice_opts(c):
			var od: Dictionary = o["opt"]
			var key: String = "storyp%d" % i
			i += 1
			day._sys_opts[key] = [self, "pick:" + str(od["id"])]
			var label: String = str(od["t"]) + ("  (%s)" % o["why"] if bool(o["off"]) else "")
			opts.append({"t": label, "id": key, "off": bool(o["off"])})
		opts.append({"t": "Ainda não sei", "id": "voltar"})
		day._social_show(str(ch["choice"]["ask"]), opts)
	elif id.begins_with("pick:"):
		var res: Dictionary = _do_pick(id.substr(5))
		day._spend_time(3.0)
		day._social_show(str(res.get("reply", "Tá bom.")))
	elif id == "rejogar":
		Story.replay(c)
		G.write_save()
		day._social_show("Vamos ver de novo, com calma. Amanhã a gente recomeça do primeiro dia.")


# ---------------------------------------------------------------- gancho das 17:50 e relatório

func on_minute(m: int) -> void:
	if m == TEASER_MIN and active and not teaser_done:
		_teaser(true)


func _teaser_text() -> Array:
	if not today_final.is_empty():
		return []
	var st: Dictionary = Story.state(c)
	if not solved_ch.is_empty() and str(st["pending"]) == "":
		var tz: Dictionary = solved_ch["teaser"]
		return [Story.pid(c, str(tz["from"])), str(tz["text"])]
	if str(st["pending"]) != "":
		var ch: Dictionary = Story.chapter_by_id(c, str(st["pending"]))
		return [Story.pid(c, str(ch["choice"]["who"])), "Antes de você ir: preciso saber o que a gente faz. Me fala amanhã cedo."]
	if not today_ch.is_empty():
		return [Story.pid(c, str(today_ch["open"]["from"])), "Amanhã a gente continua: " + str(today_ch["title"]) + ". Não esquece."]
	return []


func _teaser(show: bool) -> void:
	teaser_done = true
	var tz: Array = _teaser_text()
	if tz.is_empty() or not show:
		return
	var who: String = tz[0]
	var text: String = tz[1]
	day.office.say(who, text, 5.0)
	day.office.emote(who, "!")
	if day.pc:
		day.pc.add_chat(who, text)
	Sfx.play("notify", 0.7)
	_card("17:50 · " + str(G.person(who)["name"]).to_upper(), text, 0.0)


func on_end(_pre: Dictionary) -> void:
	if not active:
		return
	var st: Dictionary = Story.state(c)
	var d: Dictionary = Story.data(c)
	var lines: Array = []
	var chs: Array = Story.chapters(c)
	if not today_ch.is_empty():
		lines.append("%s · Capítulo %d de %d: %s" % [d.get("title", ""), chs.find(today_ch) + 1, chs.size(), today_ch["title"]])
	if not today_clues.is_empty():
		lines.append("Pistas de hoje: " + ", ".join(today_clues))
	if today_pick != "":
		lines.append("Sua decisão: " + today_pick)
	elif str(st["pending"]) != "":
		var pch: Dictionary = Story.chapter_by_id(c, str(st["pending"]))
		lines.append("Falta decidir: fale com %s ou responda o e-mail." % G.person(Story.pid(c, str(pch["choice"]["who"])))["name"])
	elif not today_ch.is_empty() and solved_ch.is_empty():
		lines.append("Os pedidos de história que ficaram abertos voltam amanhã.")
	if not today_final.is_empty():
		lines.append("FIM DO CASO: %s. %s" % [today_final["title"], today_final["text"]])
	else:
		var tz: Array = _teaser_text()
		if not tz.is_empty():
			lines.append("Amanhã: \"%s\" (%s)" % [tz[1], G.person(tz[0])["name"]])
	if lines.is_empty() and str(status.get("why", "")) != "":
		lines.append(str(status["why"]))
	if not lines.is_empty():
		day.report_extra.append({"title": "História", "lines": lines})
	if not today_final.is_empty() or (bool(st["ended"]) and not today_ch.is_empty()):
		day.report_extra.append({"title": "Arquivo de casos", "lines": Story.archive_lines()})


func pause_tabs() -> Array:
	if not active:
		return []
	return [{"title": "Caso", "build": func() -> Control: return _case_tab()}]


func _case_tab() -> Control:
	var tab: CaseTab = CaseTab.new()
	tab.sys = self
	tab.refresh()
	return tab


class CaseTab extends VBoxContainer:
	var sys: Object

	func refresh() -> void:
		for ch in get_children():
			ch.queue_free()
		add_theme_constant_override("separation", 8)
		var c: String = G.company
		var st: Dictionary = Story.state(c)
		var d: Dictionary = Story.data(c)
		var chs: Array = Story.chapters(c)
		add_child(UI.label(str(d.get("title", "")), 30, Color.WHITE, G.font_title))
		var n_done: int = (st["done"] as Array).size()
		add_child(UI.label("Capítulo %d de %d" % [mini(n_done + 1, chs.size()), chs.size()] if not bool(st["ended"]) else "Temporada encerrada", 15, UI.MUTED, G.font_bold))
		add_child(UI.bar(float(n_done) / max(1, chs.size()), Color("f472b6"), 8))
		if str(st["recap"]) != "":
			add_child(UI.wrap_label("Até agora: " + str(st["recap"]), 16, Color.WHITE))
		add_child(UI.label("PISTAS (o SQL que você escreveu)", 13, UI.MUTED, G.font_bold))
		var any: bool = false
		var clues: Array = st["clues"]
		for i in range(clues.size() - 1, maxi(-1, clues.size() - 6), -1):
			var k: Dictionary = clues[i]
			any = true
			add_child(UI.label(str(k["title"]), 15, Color("f9a8d4"), G.font_bold))
			var s: Label = UI.wrap_label(str(k["sql"]).replace("\n", " "), 12, Color("94a3b8"), G.font_mono)
			add_child(s)
		if not any:
			add_child(UI.label("Nenhuma pista ainda.", 14, UI.MUTED))
		var arc: Array = Story.archive_lines()
		if not arc.is_empty():
			add_child(UI.label("ARQUIVO DE CASOS", 13, UI.MUTED, G.font_bold))
			for ln in arc:
				add_child(UI.wrap_label(str(ln), 14, Color.WHITE))


# ---------------------------------------------------------------- cartões na tela

func _later(secs: float, cb: Callable) -> void:
	# Timer filho: some junto com o sistema no fim do dia (lambda com self solto dá erro)
	var tm: Timer = Timer.new()
	tm.one_shot = true
	tm.wait_time = maxf(0.01, secs)
	add_child(tm)
	tm.timeout.connect(func() -> void:
		tm.queue_free()
		if is_instance_valid(day) and not day.over:
			cb.call())
	tm.start()


## Cartão no canto de cima à esquerda ("Anteriormente...", gancho, fim do caso). Some sozinho.
func _card(title: String, text: String, delay: float) -> void:
	if delay > 0.0:
		_later(delay, func() -> void: _card(title, text, 0.0))
		return
	if day.hud == null:
		return
	var p: PanelContainer = PanelContainer.new()
	var s: StyleBoxFlat = UI._flat(Color(0.07, 0.04, 0.08, 0.95), 4)
	s.border_color = PINK
	s.set_border_width_all(2)
	s.border_width_left = 6
	s.shadow_color = Color(0, 0, 0, 0.5)
	s.shadow_size = 0
	s.shadow_offset = Vector2(4, 4)
	UI._pad(s, 16, 12)
	p.add_theme_stylebox_override("panel", s)
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	p.position = Vector2(20, 150)
	p.custom_minimum_size.x = 400
	var v: VBoxContainer = UI.vbox(4)
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.add_child(UI.label(title, 14, PINK, G.font_title))
	var l: Label = UI.wrap_label(text, 17, Color.WHITE)
	l.custom_minimum_size.x = 368
	v.add_child(l)
	p.add_child(v)
	day.hud.add_child(p)
	p.modulate.a = 0.0
	p.position.x = -420.0
	var tw: Tween = p.create_tween()
	tw.tween_property(p, "position:x", 20.0, 0.35).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.parallel().tween_property(p, "modulate:a", 1.0, 0.2)
	tw.tween_interval(9.0)
	tw.tween_property(p, "modulate:a", 0.0, 0.5)
	tw.tween_callback(p.queue_free)
