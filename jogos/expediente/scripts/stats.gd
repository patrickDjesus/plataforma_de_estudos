class_name Stats
extends RefCounted
## Ficha do dev (leva J): registro de entregas em G.save["log"] (teto 600) e as contas para a tela.
## Entrada: {d: data real, h: hora real, gd: dias trabalhados, e: empresa, id, c: conceito (do álbum), cr: conceito do pedido,
##   k: formato, lvl, tries, hints, secs (reais, da chegada à entrega), len (tamanho do SQL), ok, first, late, mo: modo ("" = dia normal)}

const CAP: int = 600
const WEEK_SHORT: Array = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"]


static func entries() -> Array:
	return G.ensure("log", [])


static func add(e: Dictionary) -> void:
	var lg: Array = entries()
	var full: Dictionary = {"d": G.today_iso(), "h": int(Time.get_time_dict_from_system()["hour"]), "gd": int(G.save.get("days", 0)),
		"e": "", "id": "", "c": "", "cr": "", "k": "write", "lvl": 1, "tries": 1, "hints": 0, "secs": 0, "len": 0,
		"ok": true, "first": false, "late": false, "mo": ""}
	for k in e:
		full[k] = e[k]
	lg.append(full)
	while lg.size() > CAP:
		lg.pop_front()


## Data real ISO de `offset` dias a partir de hoje (negativo = passado).
static func iso_offset(offset: int) -> String:
	var u: int = int(Time.get_unix_time_from_system()) + offset * 86400
	var d: Dictionary = Time.get_date_dict_from_unix_time(u)
	return "%04d-%02d-%02d" % [int(d["year"]), int(d["month"]), int(d["day"])]


static func iso_to_unix(iso: String) -> int:
	return int(Time.get_unix_time_from_datetime_string(iso + "T12:00:00"))


static func days_between(a: String, b: String) -> int:
	return int(round(float(iso_to_unix(b) - iso_to_unix(a)) / 86400.0))


## 0 = segunda ... 6 = domingo
static func weekday_of(iso: String) -> int:
	var wd: int = int(Time.get_date_dict_from_unix_time(iso_to_unix(iso))["weekday"])  # 0 = domingo
	return (wd + 6) % 7


## Entregas certas por dia real, dos últimos `n` dias: [{d, n, first}]
static func per_day(n: int = 14) -> Array:
	var by: Dictionary = {}
	for e in entries():
		if not bool(e.get("ok", true)):
			continue
		var d: String = str(e.get("d", ""))
		if not by.has(d):
			by[d] = [0, 0]
		by[d][0] += 1
		if bool(e.get("first", false)):
			by[d][1] += 1
	var out: Array = []
	for i in range(n - 1, -1, -1):
		var d2: String = iso_offset(-i)
		var v: Array = by.get(d2, [0, 0])
		out.append({"d": d2, "n": int(v[0]), "first": int(v[1])})
	return out


## Por conceito: [{c, n, first, rate}] (mais feitos primeiro)
static func by_concept() -> Array:
	var by: Dictionary = {}
	for e in entries():
		var c: String = str(e.get("c", ""))
		if c == "":
			c = str(e.get("cr", ""))
		if c == "":
			continue
		if not by.has(c):
			by[c] = {"c": c, "n": 0, "first": 0, "miss": 0}
		if bool(e.get("ok", true)):
			by[c]["n"] += 1
			if bool(e.get("first", false)):
				by[c]["first"] += 1
		else:
			by[c]["miss"] += 1
	var out: Array = by.values()
	for o in out:
		o["rate"] = float(o["first"]) / max(1.0, float(int(o["n"]) + int(o["miss"])))
	out.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return int(a["n"]) > int(b["n"]))
	return out


static func totals() -> Dictionary:
	var n: int = 0
	var first: int = 0
	var hints: int = 0
	var secs: int = 0
	var miss: int = 0
	var longest: int = 0
	var hours: Dictionary = {}
	var days: Dictionary = {}
	var fast: int = 0
	for e in entries():
		if not bool(e.get("ok", true)):
			miss += 1
			continue
		n += 1
		if bool(e.get("first", false)):
			first += 1
		hints += int(e.get("hints", 0))
		secs += int(e.get("secs", 0))
		longest = max(longest, int(e.get("len", 0)))
		var h: int = int(e.get("h", 0))
		hours[h] = int(hours.get(h, 0)) + (1 if bool(e.get("first", false)) else 0)
		days[str(e.get("d", ""))] = true
		var s: int = int(e.get("secs", 0))
		if s > 0 and (fast == 0 or s < fast):
			fast = s
	var best_h: int = -1
	var bv: int = 0
	for h2 in hours:
		if int(hours[h2]) > bv:
			bv = int(hours[h2])
			best_h = int(h2)
	var bc: Array = by_concept()
	var fav: String = str(bc[0]["c"]) if not bc.is_empty() else ""
	return {"n": n, "first": first, "rate": float(first) / max(1.0, float(n + miss)), "hints": hints,
		"avg_secs": secs / max(1, n), "fast": fast, "longest": longest, "best_hour": best_h, "days": days.size(), "miss": miss,
		"fav": fav, "weak": weakest()}


## Conceito mais fraco (menor taxa de primeira, com prior). `among` restringe a uma lista; vazio = todos já feitos.
static func weakest(among: Array = []) -> String:
	var bc: Array = by_concept()
	var score: Dictionary = {}
	for o in bc:
		var tries: int = int(o["n"]) + int(o["miss"])
		score[str(o["c"])] = (float(o["first"]) + 1.0) / (float(tries) + 2.0)
	var pool: Array = among if not among.is_empty() else score.keys()
	var best: String = ""
	var bs: float = 9.0
	for c in pool:
		var s: float = float(score.get(str(c), 0.62))  # nunca feito: no meio
		if s < bs:
			bs = s
			best = str(c)
	return best


static func fmt_secs(s: int) -> String:
	if s <= 0:
		return "—"
	if s < 60:
		return "%d s" % s
	return "%d min %02d s" % [s / 60, s % 60]


# ---------------------------------------------------------------- gráficos em pixel

## Barras verticais em blocos (entregas por dia).
class Bars:
	extends Control
	var data: Array = []  # [{label, v, v2?}]
	var color: Color = Color("34d399")
	var color2: Color = Color("fbbf24")  # parte "de primeira"
	var blk: float = 6.0
	var _grow: float = 0.0

	func _ready() -> void:
		var tw: Tween = create_tween()
		tw.tween_method(func(x: float) -> void:
			_grow = x
			queue_redraw(), 0.0, 1.0, 0.7)

	func _draw() -> void:
		if data.is_empty():
			return
		var top_pad: float = 22.0
		var bottom_pad: float = 24.0
		var h: float = size.y - top_pad - bottom_pad
		var mx: float = 1.0
		for d in data:
			mx = max(mx, float(d["v"]))
		var n: int = data.size()
		var slot: float = floor(size.x / n)
		var bw: float = max(blk, floor(slot * 0.62 / blk) * blk)
		var base_y: float = top_pad + h
		draw_rect(Rect2(0, base_y + 2, size.x, 2), Color(1, 1, 1, 0.18))
		var rows: int = int(h / blk)
		for i in n:
			var d: Dictionary = data[i]
			var x: float = floor(i * slot + (slot - bw) / 2.0)
			var v: float = float(d["v"])
			var v2: float = float(d.get("v2", 0))
			var blocks: int = int(round(v / mx * rows * _grow))
			var blocks2: int = int(round(v2 / mx * rows * _grow))
			if v > 0 and blocks == 0:
				blocks = 1
			for b in blocks:
				var c: Color = color2 if b < blocks2 else color
				var y: float = base_y - (b + 1) * blk
				draw_rect(Rect2(x, y + 1, bw, blk - 1), c)
				draw_rect(Rect2(x, y + 1, bw, 1), c.lightened(0.3))
			if v > 0:
				var vs: String = str(int(v))
				draw_string(Px.bold(), Vector2(x + bw / 2.0 - Px.text_w(vs, 16, true) / 2.0, base_y - blocks * blk - 6), vs, HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Color.WHITE)
			var lb: String = str(d.get("label", ""))
			draw_string(Px.font(), Vector2(x + bw / 2.0 - Px.text_w(lb, 8) / 2.0, size.y - 6), lb, HORIZONTAL_ALIGNMENT_LEFT, -1, 8, Color(1, 1, 1, 0.55))


## Barras horizontais (conceitos mais feitos / taxa por conceito).
class HBars:
	extends Control
	var data: Array = []  # [{label, v, txt}]
	var color: Color = Color("60a5fa")
	var max_v: float = 0.0  # 0 = automático
	var row_h: float = 26.0
	var _grow: float = 0.0

	func _ready() -> void:
		custom_minimum_size.y = row_h * data.size()
		var tw: Tween = create_tween()
		tw.tween_method(func(x: float) -> void:
			_grow = x
			queue_redraw(), 0.0, 1.0, 0.7)

	func _draw() -> void:
		var mx: float = max_v
		if mx <= 0.0:
			for d in data:
				mx = max(mx, float(d["v"]))
		mx = max(mx, 0.0001)
		var lw: float = 150.0
		var tw: float = 70.0
		var bw: float = size.x - lw - tw
		var blk: float = 6.0
		for i in data.size():
			var d: Dictionary = data[i]
			var y: float = i * row_h
			draw_string(G.font_mono_bold, Vector2(0, y + 17), str(d["label"]), HORIZONTAL_ALIGNMENT_LEFT, lw - 8, 14, Color("e2e8f0"))
			var cells: int = int(bw / blk)
			var on: int = int(round(float(d["v"]) / mx * cells * _grow))
			for c in cells:
				var cc: Color = Color(d.get("color", color)) if c < on else Color(1, 1, 1, 0.06)
				draw_rect(Rect2(lw + c * blk, y + 6, blk - 1, 14), cc)
			draw_string(Px.bold(), Vector2(lw + bw + 8, y + 19), str(d.get("txt", str(d["v"]))), HORIZONTAL_ALIGNMENT_LEFT, tw, 16, Color.WHITE)


## Medidor grande em 20 blocos (taxa de primeira).
class Meter:
	extends Control
	var value: float = 0.0
	var color: Color = Color("fbbf24")
	var _grow: float = 0.0

	func _ready() -> void:
		var tw: Tween = create_tween()
		tw.tween_method(func(x: float) -> void:
			_grow = x
			queue_redraw(), 0.0, 1.0, 0.9)

	func _draw() -> void:
		var n: int = 20
		var gap: float = 3.0
		var w: float = floor((size.x - gap * (n - 1)) / n)
		var on: int = int(round(value * n * _grow))
		for i in n:
			var c: Color = color if i < on else Color(1, 1, 1, 0.07)
			var hh: float = size.y * (0.55 + 0.45 * float(i) / n)
			var r: Rect2 = Rect2(i * (w + gap), size.y - hh, w, hh)
			draw_rect(r, c)
			if i < on:
				draw_rect(Rect2(r.position, Vector2(w, 2)), c.lightened(0.35))
