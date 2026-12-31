extends DaySystem
## Leva J: roda os modos (Desafio do dia, Contra o relógio, Plantão noturno) dentro do Day normal.
## Troca os pedidos, mexe no relógio, mostra vidas/combo/cronômetro e no fim devolve a carreira como estava.

const PURPLE: Color = Color("a78bfa")

var mode: String = ""
var lives: int = 3
var combo: int = 0
var best_combo: int = 0
var points: int = 0
var resolved: int = 0
var total: int = 0
var penalty_s: float = 0.0
var clock_s: float = 0.0
var elapsed: float = 0.0
var started: bool = false
var ending: bool = false
var queue: Array = []
var snap: Dictionary = {}
var hud_layer: CanvasLayer
var hud_big: Label
var hud_sub: Label
var hearts: Hearts
var night: NightFx


func _init() -> void:
	order = 10


func on_start() -> void:
	mode = Modes.active_id()
	if mode == "":
		set_process(false)
		return
	var c: String = G.company
	snap = {"car": G.career(c).duplicate(true), "money": G.save.get("money", 0), "days": G.save.get("days", 0), "life": Life.day_index()}
	day.tasks.clear()
	Bus.day_ended.connect(_restore, CONNECT_ONE_SHOT)
	_clear_toasts.call_deferred()
	match mode:
		"desafio":
			var t: Dictionary = Modes.desafio_task()
			day.mods["deadline"] = 3.0
			day.mods["end_min"] = Day.START + 240.0
			if not t.is_empty():
				day.add_task(t, Day.START + 2.0, "chat")
			total = 1
		"relogio":
			queue = Modes.relogio_tasks(c)
			total = queue.size()
			day.mods["deadline"] = 10.0
			day.mods["end_min"] = Day.START + 500.0
			_next_relogio()
		"plantao":
			queue = Modes.plantao_tasks(c)
			total = queue.size()
			day.minute = Modes.PLANTAO_START
			day.mods["end_min"] = Modes.PLANTAO_END
			day.mods["deadline"] = 0.45
			var at: float = Modes.PLANTAO_START + 2.0
			for t2 in queue:
				day.add_task(t2, at, "chat")
				at += 10.0
			queue.clear()
			_night_on()
	_build_hud()


func _clear_toasts() -> void:
	if day.toast_box:
		for ch in day.toast_box.get_children():
			ch.queue_free()
	var msg: String = {"desafio": "Desafio do dia: o pedido chega pelo chat. Sem pressa, mas o tempo conta.",
		"relogio": "Contra o relógio: 5 pedidos, um atrás do outro. O cronômetro começa no primeiro.",
		"plantao": "Plantão noturno: incidentes chegam pelo chat. Prazo perdido = 1 vida."}.get(mode, "")
	day._toast(msg, Modes.INFO[mode]["color"])


func _next_relogio() -> void:
	if queue.is_empty():
		return
	day.add_task(queue.pop_front(), day.minute + 1.0, "chat")


func _process(delta: float) -> void:
	if mode == "" or day == null or day.over:
		return
	var running: bool = not day.paused and not day.talking and not day.chatting
	if mode == "plantao":
		if running:
			elapsed += delta
		day.minute = Modes.PLANTAO_START + (Modes.PLANTAO_END - Modes.PLANTAO_START) * clampf(elapsed / Modes.PLANTAO_REAL_S, 0.0, 1.0)
	if started and running and not ending:
		clock_s += delta
	_update_hud()


func on_task_arrived(_t: Dictionary) -> void:
	started = true
	if mode == "plantao":
		Sfx.play("buzz")
		Juice.flash(Color(1, 0.1, 0.1, 0.18), 0.2)


func on_minute(m: int) -> void:
	if mode != "plantao" or ending:
		return
	for t in day.tasks:
		if str(t["status"]) == "aberto" and float(m) > float(t["deadline"]):
			t["status"] = "perdido"
			lives -= 1
			combo = 0
			Sfx.play("error")
			Juice.shake(0.5)
			day._toast("Incidente perdido: %s. Vidas: %d" % [str(t["title"]).trim_prefix("Incidente: "), max(lives, 0)], UI.RED)
			if day.pc:
				if not day.pc.cur.is_empty() and day.pc.cur.get("uid", -1) == t["uid"]:
					day.pc.cur = {}
				day.pc.refresh()
			if lives <= 0:
				_finish()
				return
	_maybe_all_done()


func on_deliver(t: Dictionary, res: Dictionary) -> void:
	if mode == "":
		return
	if not bool(res.get("ok", false)):
		if mode == "plantao":
			combo = 0
		return
	var tries: int = int(t.get("tries", 1))
	resolved += 1
	match mode:
		"plantao":
			combo = combo + 1 if tries == 1 else 1
			best_combo = max(best_combo, combo)
			var mult: float = minf(3.0, 1.0 + 0.25 * float(combo - 1))
			var pts: int = int(round(100.0 * max(1, int(t.get("lvl", 1))) * mult))
			points += pts
			res["say"] = "Incidente resolvido! +%d pontos%s" % [pts, ("  Combo x%.2f" % mult) if combo > 1 else ""]
			Juice.pop_text("+%d" % pts, Vector2(200, 160), Color("c4b5fd"))
			# sem nada aberto: o próximo incidente chega logo
			if not day.has_open():
				for x in day.tasks:
					if str(x["status"]) == "futuro":
						x["arrive_at"] = min(float(x["arrive_at"]), day.minute + 2.0)
						break
		"relogio":
			penalty_s += 20.0 * float(tries - 1) + 30.0 * float(t.get("hints", 0))
			res["say"] = "Certo! %d/%d  ·  %s" % [resolved, total, Stats.fmt_secs(int(clock_s + penalty_s))]
			_next_relogio()
		"desafio":
			res["say"] = "Desafio do dia feito em %s!" % Stats.fmt_secs(int(clock_s))
	_maybe_all_done()


func _maybe_all_done() -> void:
	if ending:
		return
	for t in day.tasks:
		if str(t["status"]) in ["aberto", "futuro", "delegado"]:
			return
	if mode == "relogio" and not queue.is_empty():
		return
	_finish()


func _finish() -> void:
	if ending:
		return
	ending = true
	get_tree().create_timer(1.8).timeout.connect(func() -> void:
		if day and not day.over:
			if day.in_pc:
				day.leave_pc()
			day.end_day())


func on_end(_pre: Dictionary) -> void:
	if mode == "":
		return
	var c: String = G.company
	var r: Dictionary = {"id": mode, "company": c, "title": Modes.title_of(mode), "resolved": resolved, "total": total,
		"lives": lives, "combo": best_combo, "points": points, "secs": int(clock_s + penalty_s), "record": false, "lines": []}
	var d: Dictionary = Modes.data(mode)
	d["runs"] = int(d["runs"]) + 1
	d["last"] = G.today_iso()
	match mode:
		"plantao":
			r["ok"] = lives > 0
			r["record"] = points > 0 and Modes.set_best("plantao", c, points, false)
			r["best"] = Modes.best("plantao", c)
			Achievements.set_max("max:plantao_combo", best_combo)
			if lives > 0:
				Achievements.event("plantao")
				if lives == 3 and resolved >= 3:
					Achievements.bump("plantao_limpo")
		"relogio":
			r["ok"] = resolved >= total and total > 0
			if r["ok"]:
				r["record"] = Modes.set_best("relogio", c, int(r["secs"]), true)
				Achievements.event("relogio")
				if int(r["secs"]) < 300:
					Achievements.bump("relogio_rapido")
				if int(r["secs"]) < 180:
					Achievements.bump("relogio_voador")
			r["best"] = Modes.best("relogio", c)
		"desafio":
			var t: Dictionary = day.tasks[0] if not day.tasks.is_empty() else {}
			r["ok"] = not t.is_empty() and str(t["status"]) == "entregue"
			r["tries"] = int(t.get("tries", 0))
			r["hints"] = int(t.get("hints", 0))
			r["first_today"] = Daily.record(bool(r["ok"]), int(clock_s), int(r["tries"]), int(r["hints"]))
			if r["first_today"]:
				Achievements.event("desafio")
			r["streak"] = Daily.challenge_streak_now()
			r["concept"] = str(t.get("concept", ""))
	Achievements.check()
	Modes.last_result = r


## Depois do fim do dia: a carreira, o dinheiro e o calendário voltam como estavam; o código do site ganha o modo.
func _restore(rr: Dictionary) -> void:
	var c: String = G.company
	G.save["companies"][c] = snap["car"]
	G.save["money"] = snap["money"]
	G.save["days"] = snap["days"]
	Life.data()["day"] = int(snap["life"])
	var r: Dictionary = Modes.last_result
	# prêmio pequeno do desafio do dia (só a 1ª vez no dia)
	if mode == "desafio" and bool(r.get("first_today", false)):
		var bonus: int = 5 + (5 if int(r.get("tries", 0)) == 1 else 0)
		G.career(c)["rep"] = int(G.career(c)["rep"]) + bonus
		r["rep"] = bonus
		G.update_cargo(c)
	var concepts: Array = []
	for t in day.tasks:
		if str(t["status"]) == "entregue" and not concepts.has(str(t.get("concept", ""))):
			concepts.append(str(t.get("concept", "")))
	var payload: Dictionary = {
		"v": 1, "id": "%d%03d" % [int(Time.get_unix_time_from_system()), randi() % 1000],
		"d": G.today_iso(), "e": c, "en": "%s · %s" % [Modes.title_of(mode), G.COMPANIES[c]["name"]], "mo": mode,
		"min": int(rr.get("mins", 0)), "ok": resolved, "tot": total, "late": 0,
		"nota": str(rr.get("grade", "C")), "r": 0, "cargo": G.cargo_name(c), "c": concepts,
	}
	var code: String = G.make_site_code(payload)
	rr["code"] = code
	r["code"] = code
	r["mins"] = int(rr.get("mins", 0))
	var hist: Array = G.save["history"]
	if not hist.is_empty():
		hist[0]["code"] = code
		hist[0]["r"] = 0
		hist[0]["mo"] = mode
	G.write_save()


# ---------------------------------------------------------------- tela

func _build_hud() -> void:
	hud_layer = CanvasLayer.new()
	hud_layer.layer = 8
	add_child(hud_layer)
	var p: PanelContainer = PanelContainer.new()
	var sb: StyleBoxFlat = StyleBoxFlat.new()
	var col: Color = Modes.INFO[mode]["color"]
	sb.bg_color = Color(0.03, 0.04, 0.07, 0.9)
	sb.border_color = col
	sb.set_border_width_all(3)
	sb.content_margin_left = 14
	sb.content_margin_right = 16
	sb.content_margin_top = 8
	sb.content_margin_bottom = 10
	p.add_theme_stylebox_override("panel", sb)
	p.position = Vector2(18, 110)
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var v: VBoxContainer = UI.vbox(2)
	v.add_child(UI.label(Modes.title_of(mode).to_upper(), 16, col, Px.bold()))
	hud_big = UI.label("", 34, Color.WHITE, G.font_mono_bold)
	v.add_child(hud_big)
	hud_sub = UI.label("", 14, Color("cbd5e1"))
	v.add_child(hud_sub)
	if mode == "plantao":
		hearts = Hearts.new()
		hearts.custom_minimum_size = Vector2(130, 30)
		v.add_child(hearts)
	p.add_child(v)
	hud_layer.add_child(p)


func _update_hud() -> void:
	if hud_big == null:
		return
	match mode:
		"plantao":
			hud_big.text = "%d pts" % points
			var left: int = int(max(0.0, Modes.PLANTAO_REAL_S - elapsed))
			hud_sub.text = "%d/%d incidentes · combo %d · %d:%02d" % [resolved, total, combo, left / 60, left % 60]
			hearts.lives = lives
		"relogio":
			var s: float = clock_s + penalty_s
			hud_big.text = "%d:%02d.%d" % [int(s) / 60, int(s) % 60, int(fmod(s, 1.0) * 10.0)]
			var b: int = Modes.best("relogio", G.company)
			hud_sub.text = "%d/%d entregues%s" % [resolved, total, ("  ·  recorde %s" % Stats.fmt_secs(b)) if b > 0 else ""]
		"desafio":
			hud_big.text = "%d:%02d" % [int(clock_s) / 60, int(clock_s) % 60]
			hud_sub.text = "sequência: %d dia%s" % [Daily.challenge_streak_now(), "" if Daily.challenge_streak_now() == 1 else "s"]


func _night_on() -> void:
	if day.office == null:
		return
	for id in day.office.people:
		var pw: Pawn = day.office.people[id]
		if pw != day.office.player:
			pw.visible = false
	day.office.set_power(false)
	if day.office.fx:
		night = NightFx.new()
		night.office = day.office
		day.office.fx.add_child(night)


## Corações em pixel (vidas do plantão).
class Hearts:
	extends Control
	var lives: int = 3:
		set(v):
			if v != lives:
				lives = v
				queue_redraw()
	const SHAPE: Array = [".oo.oo.", "oaaobbo", "oaaabbo", "oabbbbo", ".obbbo.", "..obo..", "...o..."]

	func _draw() -> void:
		var px: float = 4.0
		for i in 3:
			var on: bool = i < lives
			for y in SHAPE.size():
				var row: String = SHAPE[y]
				for x in row.length():
					var ch: String = row[x]
					if ch == ".":
						continue
					var c: Color = Color("1f0a0a")
					if ch == "a":
						c = Color("fca5a5") if on else Color(0.3, 0.3, 0.35)
					elif ch == "b":
						c = Color("ef4444") if on else Color(0.2, 0.2, 0.25)
					draw_rect(Rect2(Vector2(i * 36 + x * px, y * px), Vector2(px, px)), c)


## Escuridão do plantão: blocos escuros, mais claros perto da sua mesa e de você (luz em degraus).
class NightFx:
	extends Node2D
	var office: Office
	var _t: float = 0.0

	var _acc: float = 0.0

	func _process(delta: float) -> void:
		_t += delta
		_acc += delta
		if _acc >= 0.08:
			_acc = 0.0
			queue_redraw()

	func _draw() -> void:
		if office == null or office.player_desk.is_empty():
			return
		var blk: float = 8.0
		var top: float = office.fy(office.n_floors - 1) - Office.FH
		var w: float = office.W
		var desk: Vector2 = Vector2(float(office.player_desk["x"]), office.fy(int(office.player_desk["floor"])) - 40.0)
		var me: Vector2 = office.player.position + Vector2(0, -30) if office.player else desk
		var flick: float = 1.0 + 0.04 * sin(_t * 7.0) + (0.08 if fmod(_t, 4.7) < 0.08 else 0.0)
		# noite lá fora (céu e rua)
		var night_c: Color = Color(0.03, 0.03, 0.12, 0.62)
		draw_rect(Rect2(-3000, top - 3000, w + 6000, 3000), night_c)
		draw_rect(Rect2(-3000, top, 2940, 3000), night_c)
		draw_rect(Rect2(w + 60.0, top, 2940, 3000), night_c)
		draw_rect(Rect2(-60, 40, w + 120, 3000), night_c)
		var y: float = top
		while y < 40.0:
			var x: float = -60.0
			while x < w + 60.0:
				var cpos: Vector2 = Vector2(x + blk / 2.0, y + blk / 2.0)
				var d1: float = cpos.distance_to(desk) / (90.0 * flick)
				var d2: float = cpos.distance_to(me) / 55.0
				var lit: float = clampf(1.0 - min(d1, d2), 0.0, 1.0)
				var a: float = 0.8 * (1.0 - floor(lit * 4.0) / 4.0)
				if a > 0.01:
					draw_rect(Rect2(x, y, blk, blk), Color(0.02, 0.02, 0.07, a))
				x += blk
			y += blk
		# brilho azul do monitor
		draw_rect(Rect2(desk + Vector2(-10, -6), Vector2(20, 10)), Color(0.4, 0.6, 1.0, 0.12 + 0.05 * sin(_t * 3.0)))
