class_name UxObjective
extends RefCounted
## [leva I] "O que fazer agora": um objetivo por vez, calculado do estado do dia. Clicar executa (anda, atende, abre o pedido).
## Resultado: {text, sub, color, pid, act, task, patience (0..1 ou -1), key}

const WAIT_MAX: float = 12.0  # minutos de paciência de quem espera na mesa (igual ao Day)


static func floor_name(i: int) -> String:
	return "térreo" if i <= 0 else "%dº andar" % i


## Pedido aberto com o prazo mais perto (ou {}).
static func most_urgent(day: Day) -> Dictionary:
	var best: Dictionary = {}
	for t in day.tasks:
		if str(t["status"]) != "aberto":
			continue
		if best.is_empty() or float(t["deadline"]) < float(best["deadline"]):
			best = t
	return best


## Texto curto do tempo que falta: "38 min", "1h10", "atrasado 5 min"
static func left_text(day: Day, t: Dictionary) -> String:
	var left: float = float(t["deadline"]) - day.minute
	if left < 0.0:
		return "atrasado %d min" % int(-left)
	var m: int = int(left)
	return ("%dh%02d" % [m / 60, m % 60]) if m >= 60 else "%d min" % m


## folga / apertado / atrasado (forma além da cor)
static func urgency(day: Day, t: Dictionary) -> String:
	var left: float = float(t["deadline"]) - day.minute
	if left < 0.0:
		return "atrasado"
	var span: float = max(1.0, float(t["deadline"]) - float(t.get("arrived", day.minute)))
	if left < 15.0 or left / span < 0.25:
		return "apertado"
	return "folga"


static func urgency_color(u: String) -> Color:
	match u:
		"atrasado":
			return Color("f87171")
		"apertado":
			return Color("fbbf24")
	return Color("4ade80")


static func compute(day: Day) -> Dictionary:
	var o: Office = day.office
	var out: Dictionary = {"text": "", "sub": "", "color": Color("fde047"), "pid": "", "act": "", "task": {}, "patience": -1.0, "key": ""}
	if day.over:
		return out
	# 1. tutorial (ou outra leva) manda no objetivo
	var ov: Dictionary = day.get_meta("goal_override", {})
	if not ov.is_empty():
		for k in ov:
			out[k] = ov[k]
		return out
	var v: Dictionary = day.visiting
	# 2. alguém falando com você
	if day.talking and not v.is_empty():
		out["text"] = "Responda %s" % G.person(v["from"])["name"]
		out["sub"] = "Espaço aceita · Tab = já vou"
		out["pid"] = str(v["from"])
		out["act"] = "accept"
		return out
	# 3. alguém esperando na sua mesa
	if not v.is_empty() and bool(v.get("arrived", false)):
		var nm: String = str(G.person(v["from"])["name"])
		out["text"] = "%s está te esperando" % nm
		out["pid"] = str(v["from"])
		out["patience"] = clampf(1.0 - day.visit_wait / WAIT_MAX, 0.0, 1.0)
		out["color"] = Color("fb923c")
		out["act"] = "attend"
		if day.in_pc:
			out["sub"] = "na sua mesa · Esc volta"
		elif o and o.player and o.player.floor_i != int(o.player_desk["floor"]):
			out["sub"] = "na sua mesa, %s" % floor_name(int(o.player_desk["floor"]))
		else:
			out["sub"] = "na sua mesa · Tab atende"
		return out
	var urgent: Dictionary = most_urgent(day)
	# 4. pedido aberto
	if not urgent.is_empty():
		var u: String = urgency(day, urgent)
		out["task"] = urgent
		out["color"] = urgency_color(u)
		var nopen: int = day.open_tasks().size()
		var more: String = ("  (+%d)" % (nopen - 1)) if nopen > 1 else ""
		if day.in_pc and not day.pc.cur.is_empty() and day.pc.cur.get("uid") == urgent.get("uid"):
			out["text"] = "Entregue \"%s\" até %s" % [urgent["title"], UI.hhmm(float(urgent["deadline"]))]
			out["sub"] = "%s · %s%s" % [left_text(day, urgent), u, more]
			out["act"] = "none"
		elif o and o.player and not day.in_pc and not o.player_near_desk():
			out["text"] = "Volte para a sua mesa"
			out["sub"] = "\"%s\" vence %s · %s" % [urgent["title"], UI.hhmm(float(urgent["deadline"])), left_text(day, urgent)]
			out["act"] = "desk"
		else:
			out["text"] = "Abra o pedido \"%s\"" % urgent["title"]
			out["sub"] = "vence %s · %s%s%s" % [UI.hhmm(float(urgent["deadline"])), left_text(day, urgent), "" if u == "atrasado" else " · " + u, more]
			out["act"] = "open"
			out["key"] = "Espaço" if not day.in_pc else ""
		out["pid"] = str(urgent["from"])
		return out
	# 5. alguém vindo
	if not v.is_empty():
		out["text"] = "%s está vindo até você" % G.person(v["from"])["name"]
		out["sub"] = "espere na sua mesa"
		out["pid"] = str(v["from"])
		out["act"] = "desk"
		return out
	var future: int = 0
	for t in day.tasks:
		if str(t["status"]) == "futuro":
			future += 1
	if future > 0:
		out["text"] = "Livre por enquanto"
		out["sub"] = "converse com alguém (E) ou explore o banco no PC"
		out["color"] = Color("93c5fd")
		out["act"] = "map"
		return out
	out["text"] = "Tudo entregue!"
	out["sub"] = "pode encerrar o expediente"
	out["color"] = Color("4ade80")
	out["act"] = "end"
	return out


## Clique na faixa.
static func act(day: Day, ob: Dictionary) -> void:
	if day.over or day.paused:
		return
	var o: Office = day.office
	match str(ob.get("act", "")):
		"accept":
			day._accept_talk()
		"attend":
			day.attend_visitor()
		"desk":
			if day.in_pc:
				return
			o.sit_player(func() -> void: pass)
		"open":
			var t: Dictionary = ob.get("task", {})
			if day.in_pc:
				if not t.is_empty():
					day.pc.select(t)
			else:
				day.enter_pc()
				if not t.is_empty():
					day.get_tree().create_timer(0.5).timeout.connect(func() -> void:
						if day.in_pc and str(t.get("status", "")) == "aberto":
							day.pc.select(t))
		"map":
			if not day.in_pc:
				day.open_pause("Mapa")
		"end":
			day.end_day()
