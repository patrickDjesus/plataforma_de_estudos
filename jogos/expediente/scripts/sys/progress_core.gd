extends DaySystem
## Leva J: registro de entregas (ficha), álbum, conquistas, sequência, pilha de retrabalho e pedido dourado.

const GOLD: Color = Color("facc15")
const WINDOW: Array = ["ROW_NUMBER", "RANK", "DENSE_RANK", "janela", "LAG"]

var combo: int = 0
var n_today: int = 0
var ach_mark: int = 0
var redo_done: Array = []  # textos para o relatório
var redo_added: int = 0
var prize: Dictionary = {}
var cards_up: Array = []
var streak_up: bool = false
var pile: PaperPile


func _init() -> void:
	order = 50


func on_start() -> void:
	ach_mark = Achievements.session_new.size()
	Bus.talk_opened.connect(_on_talk)
	Bus.world_log.connect(_on_world)
	Bus.day_ended.connect(_on_day_ended, CONNECT_ONE_SHOT)
	Album.data()
	if Modes.active_id() != "":
		return
	_inject_redo()
	_inject_golden()
	_build_pile()


# ---------------------------------------------------------------- injeções do dia normal

func _inject_redo() -> void:
	if not Unlocks.has("retrabalho"):
		return
	var ids: Array = []
	for t in day.tasks:
		ids.append(str(t.get("id", "")))
	var keys: Array = Modes.redo_due(G.company)
	var n: int = 0
	for k in keys:
		if n >= 2:
			break
		var t: Dictionary = Modes.redo_task(k)
		if t.is_empty() or ids.has(str(t["id"])):
			continue
		t["msg"] = "Lembra desse? Volta pra revisão. " + str(t["msg"])
		day.add_task(t, Day.START + 25.0 + n * 110.0)
		n += 1
	redo_added = n


func _inject_golden() -> void:
	if not Unlocks.has("dourado") or not Modes.golden_today(G.company):
		return
	var ids: Array = []
	for t in day.tasks:
		ids.append(t.get("id", ""))
	var t: Dictionary = Modes.golden_task(G.company, ids)
	if t.is_empty():
		return
	day.add_task(t, Day.START + 150.0 + randf() * 90.0)


func _build_pile() -> void:
	var n: int = Modes.redo_count(G.company)
	if n <= 0 or day.office == null or day.office.fx == null or day.office.player_desk.is_empty():
		return
	pile = PaperPile.new()
	pile.n = mini(n, 8)
	var dk: Dictionary = day.office.player_desk
	pile.position = Vector2(float(dk["x"]) + 14.0 * (1.0 if int(dk.get("dir", 1)) >= 0 else -1.0), day.office.fy(int(dk["floor"])) - 30.0)
	day.office.fx.add_child(pile)


# ---------------------------------------------------------------- ganchos

func on_task_arrived(t: Dictionary) -> void:
	t["_j_ms"] = Time.get_ticks_msec()
	if t.get("golden", false):
		day._toast("Pedido dourado chegou: \"%s\". Entregue e ganhe um prêmio raro." % str(t["title"]).trim_prefix("Dourado: "), GOLD)
		Juice.flash(Color(1.0, 0.85, 0.2, 0.25), 0.25)
		Sfx.play("notify", 1.25)
	elif t.has("redo"):
		day._toast("Voltou da pilha de retrabalho: " + str(t["title"]).trim_prefix("Revisão: "), Color("fb923c"))


func on_deliver(t: Dictionary, res: Dictionary) -> void:
	if not bool(res.get("ok", false)):
		combo = 0
		return
	var tries: int = int(t.get("tries", 1))
	var hints: int = int(t.get("hints", 0))
	var first: bool = tries == 1
	var secs: int = int((Time.get_ticks_msec() - int(t.get("_j_ms", Time.get_ticks_msec()))) / 1000)
	var sqltxt: String = str(t.get("sql", ""))
	var cn: String = Album.canon(str(t.get("concept", "")))
	Stats.add({"e": G.company, "id": str(t.get("id", "")), "c": cn, "cr": str(t.get("concept", "")), "k": str(t.get("kind", "write")),
		"lvl": int(t.get("lvl", 1)), "tries": tries, "hints": hints, "secs": secs, "len": sqltxt.length(),
		"ok": true, "first": first, "late": bool(t.get("late", false)), "mo": Modes.active_id()})
	# álbum
	var tiers: Array = Album.add(str(t.get("concept", "")), G.company, first, hints == 0)
	if int(tiers[1]) > int(tiers[0]):
		cards_up.append("%s: %s" % [cn, Album.TIERS[int(tiers[1])]])
		Achievements.show_popup({"title": "CARTA NOVA" if int(tiers[1]) == 1 else "MOLDURA NOVA", "name": "%s · %s" % [cn, Album.TIERS[int(tiers[1])]],
			"desc": "Veja no Álbum de comandos (Carreira).", "rarity": ["bronze", "bronze", "prata", "ouro", "platina"][int(tiers[1])], "icon": "carta"})
	# contadores das conquistas
	n_today += 1
	combo = combo + 1 if first else 0
	Achievements.bump("entregas")
	if first:
		Achievements.bump("de_primeira")
	if hints == 0:
		Achievements.bump("sem_dica")
	if first and hints == 0:
		Achievements.bump("primeira_sem_dica")
	if cn != "":
		Achievements.bump("conc:" + cn)
		if first:
			Achievements.bump("conc1:" + cn)
		if WINDOW.has(cn):
			Achievements.bump("janelas")
	Achievements.bump("lvl%d" % int(t.get("lvl", 1)))
	if int(t.get("lvl", 1)) >= 5:
		Achievements.bump("lvl4")
	if str(t.get("kind", "write")) != "write":
		Achievements.bump("fix" if str(t.get("kind", "")) in ["fix", "finish"] else "formato:" + str(t.get("kind", "")))
	if secs > 0 and secs < 60:
		Achievements.bump("rapida")
	if bool(t.get("late", false)):
		Achievements.bump("atrasadas")
	if tries >= 4:
		Achievements.bump("persistente")
	if sqltxt.length() > 500:
		Achievements.bump("sql_longa")
	if sqltxt.strip_edges().length() > 0 and sqltxt.strip_edges().length() < 40:
		Achievements.bump("sql_curta")
	var now: Dictionary = Time.get_datetime_dict_from_system()
	if int(now["hour"]) < 5:
		Achievements.bump("madrugada")
	if int(now["weekday"]) == 0:
		Achievements.bump("domingo")
	if (int(now["month"]) == 12 and int(now["day"]) == 31) or (int(now["month"]) == 1 and int(now["day"]) == 1):
		Achievements.bump("reveillon")
	Achievements.set_max("max:combo", combo)
	Achievements.set_max("max:entregas_dia", n_today)
	# sequência pela data real
	if Daily.mark_today():
		streak_up = true
		var sn: int = Daily.streak_now()
		if sn >= 2:
			day._toast("Sequência: %d dias seguidos!" % sn, Color("fb923c"))
	# pilha de retrabalho
	if t.has("redo"):
		var out: String = Modes.redo_result(str(t["redo"]), first and hints == 0)
		var nm: String = str(t["title"]).trim_prefix("Revisão: ")
		match out:
			"limpo":
				Achievements.bump("retrabalho_ok")
				Achievements.bump("retrabalho_limpo")
				redo_done.append("%s: saiu da pilha de vez." % nm)
				res["say"] = str(res.get("say", "")) + "  Saiu da pilha de vez!"
			"subiu":
				Achievements.bump("retrabalho_ok")
				redo_done.append("%s: certo, volta mais tarde para fixar." % nm)
			_:
				redo_done.append("%s: ainda pegou, volta amanhã." % nm)
		if pile and out == "limpo":
			pile.n = max(0, pile.n - 1)
			pile.queue_redraw()
	# pedido dourado
	if t.get("golden", false):
		prize = Modes.give_prize()
		Achievements.event("dourado")
		Achievements.show_popup({"title": "PRÊMIO RARO", "name": str(prize["name"]), "desc": "Pedido dourado entregue. Está na sua Coleção.",
			"rarity": str(prize.get("rarity", "ouro")), "icon": str(prize.get("icon", "estrela"))})
	Achievements.check()


func on_end(pre: Dictionary) -> void:
	var mode: String = Modes.active_id()
	var all_first: bool = true
	var no_hint: bool = true
	var got: int = 0
	for t in day.tasks:
		if t.get("favor", false) or str(t["status"]) == "futuro":
			continue
		if str(t["status"]) == "entregue":
			if t.get("delegated", false):
				continue
			got += 1
			if int(t.get("tries", 1)) > 1:
				all_first = false
			if int(t.get("hints", 0)) > 0:
				no_hint = false
			if mode == "" and not t.has("redo") and (int(t.get("tries", 1)) >= 3 or int(t.get("hints", 0)) >= 2):
				Modes.redo_push(G.company, t, "erros" if int(t.get("tries", 1)) >= 3 else "dicas")
		else:
			all_first = false
			Stats.add({"e": G.company, "id": str(t.get("id", "")), "c": Album.canon(str(t.get("concept", ""))), "cr": str(t.get("concept", "")),
				"k": str(t.get("kind", "write")), "lvl": int(t.get("lvl", 1)), "tries": int(t.get("tries", 0)), "hints": int(t.get("hints", 0)),
				"ok": false, "mo": mode})
			if mode == "":
				if t.has("redo"):
					Modes.redo_result(str(t["redo"]), false)
				else:
					Modes.redo_push(G.company, t, "perdido")
	if mode != "":
		return
	Achievements.bump("dias")
	var grade: String = str(pre.get("grade", "D"))
	Achievements.bump("dias_" + grade)
	if grade == "S":
		Achievements.bump("dias_A")
	if got >= 3 and all_first and int(pre.get("missed", 0)) == 0:
		Achievements.bump("dias_perfeitos")
	if got >= 1 and no_hint:
		Achievements.bump("dias_sem_dica")
	for k in day.used:
		var ks: String = str(k)
		for pair in [["gift:", "presentes"], ["cafe:", "cafes"], ["almoco:", "almocos"], ["fofoca:", "fofocas"]]:
			if ks.begins_with(str(pair[0])):
				Achievements.bump(str(pair[1]))
	Achievements.bump("favores", day.favors)
	Achievements.bump("delegados", day.delegated)
	Achievements.check()
	# relatório
	var lines: Array = []
	var sn: int = Daily.streak_now()
	if sn > 0:
		lines.append("Sequência: %d dia%s seguido%s (recorde %d)." % [sn, "" if sn == 1 else "s", "" if sn == 1 else "s", int(Daily.streak()["best"])])
	for s in redo_done:
		lines.append("Retrabalho · " + str(s))
	var pend: int = Modes.redo_count(G.company)
	if pend > 0:
		lines.append("Pilha de retrabalho: %d pedido%s para revisar nos próximos dias." % [pend, "" if pend == 1 else "s"])
	if not prize.is_empty():
		lines.append("Pedido dourado: você ganhou %s." % str(prize["name"]))
	for c in cards_up:
		lines.append("Álbum · " + str(c))
	var news: Array = Achievements.session_new.slice(ach_mark)
	for id in news:
		lines.append("Conquista: " + str(Achievements.find(str(id)).get("nome", id)))
	if not lines.is_empty():
		day.report_extra.append({"title": "Progresso", "lines": lines})


func _on_day_ended(r: Dictionary) -> void:
	if Modes.active_id() != "":
		return
	if bool(r.get("promoted", false)):
		Achievements.bump("promocoes")
	Achievements.check()
	G.write_save()


func _on_talk(_pid: String) -> void:
	Achievements.bump("conversas")
	Achievements.check()


func _on_world(kind: String, _data: Dictionary) -> void:
	Achievements.event(kind)


## Pilha de papel na mesa (pedidos para revisar).
class PaperPile:
	extends Node2D
	var n: int = 1
	var _t: float = 0.0

	func _process(delta: float) -> void:
		_t += delta
		if int(_t * 2.0) != int((_t - delta) * 2.0):
			queue_redraw()

	func _draw() -> void:
		for i in n:
			var y: float = -float(i) * 2.0
			var x: float = float((i * 7) % 3) - 1.0
			draw_rect(Rect2(x - 7, y - 2, 14, 3), Color("3b3b3b"))
			draw_rect(Rect2(x - 6, y - 2, 12, 2), Color("f1f5f9") if i % 2 == 0 else Color("e2e8f0"))
		if n > 0:
			var top: float = -float(n) * 2.0 - 4.0
			var blink: bool = int(_t * 2.0) % 2 == 0
			draw_rect(Rect2(-1, top - 6, 2, 4), Color("fb923c") if blink else Color("fdba74"))
			draw_rect(Rect2(-1, top - 1, 2, 1), Color("fb923c") if blink else Color("fdba74"))
