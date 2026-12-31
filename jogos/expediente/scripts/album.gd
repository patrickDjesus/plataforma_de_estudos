class_name Album
extends RefCounted
## Álbum de comandos (leva J): uma carta por conceito. Moldura pelo número de entregas:
## Bronze 1, Prata 5, Ouro 12, Holo 25. G.save["album"][conceito] = {n, f (de primeira), nh (sem dica), cos: [empresas]}.
## Usa Concepts.TRACK (leva A) se existir; senão a lista do Concepts.INFO.

const TIERS: Array = ["", "Bronze", "Prata", "Ouro", "Holo"]
const TIER_N: Array = [0, 1, 5, 12, 25]
const TIER_COL: Array = [Color("334155"), Color("c98545"), Color("c3ccd6"), Color("f5b50b"), Color("a78bfa")]

## conceitos dos pedidos que não têm carta própria
const ALIAS: Dictionary = {
	"CTE recursiva": "recursiva", "julianday": "datas", "AVG OVER": "janela", "gaps and islands": "janela",
	"média móvel": "janela", "deduplicação": "ROW_NUMBER", "COUNT DISTINCT": "DISTINCT", "NTILE": "janela",
	"mediana": "subconsulta", "coorte": "CTE", "SUBSTR": "cálculo", "LEAD": "LAG", "MAX": "MIN", "INNER JOIN": "JOIN",
}

const FAMILY: Dictionary = {
	"SELECT": "base", "WHERE": "filtro", "ORDER BY": "base", "LIMIT": "base", "DISTINCT": "base",
	"AND": "filtro", "OR": "filtro", "IN": "filtro", "LIKE": "filtro", "BETWEEN": "filtro", "IS NULL": "filtro",
	"COUNT": "conta", "SUM": "conta", "AVG": "conta", "MIN": "conta", "GROUP BY": "conta", "HAVING": "conta", "ROUND": "conta",
	"JOIN": "junta", "LEFT JOIN": "junta", "self join": "junta", "subconsulta": "junta", "NOT EXISTS": "junta", "UNION": "junta",
	"CASE": "funcao", "COALESCE": "funcao", "datas": "funcao", "strftime": "funcao", "cálculo": "funcao", "tipos": "funcao",
	"CTE": "janela", "recursiva": "janela", "ROW_NUMBER": "janela", "RANK": "janela", "DENSE_RANK": "janela", "janela": "janela", "LAG": "janela",
}
const FAM: Dictionary = {
	"base": ["Básico", Color("38bdf8")],
	"filtro": ["Filtro", Color("60a5fa")],
	"conta": ["Contas", Color("34d399")],
	"junta": ["Junções", Color("fb923c")],
	"funcao": ["Funções", Color("2dd4bf")],
	"janela": ["Avançado", Color("c084fc")],
}

static var _list: Array = []


static func concepts() -> Array:
	if not _list.is_empty():
		return _list
	var sc: Script = load("res://scripts/concepts.gd")
	var cm: Dictionary = sc.get_script_constant_map() if sc else {}
	if cm.has("TRACK"):
		var tr: Variant = cm["TRACK"]
		var items: Array = []
		if tr is Dictionary:
			items = (tr as Dictionary).keys()
		elif tr is Array:
			items = tr
		for x in items:
			if x is String:
				_list.append(x)
			elif x is Dictionary:
				var nm: String = str((x as Dictionary).get("id", (x as Dictionary).get("name", "")))
				if nm != "":
					_list.append(nm)
	if _list.is_empty():
		_list = Concepts.INFO.keys()
	return _list


## Nome da carta de um conceito de pedido ("" = sem carta).
static func canon(c: String) -> String:
	if c == "":
		return ""
	var list: Array = concepts()
	if list.has(c):
		return c
	if ALIAS.has(c) and list.has(ALIAS[c]):
		return str(ALIAS[c])
	var lc: String = c.to_lower()
	for k in list:
		if str(k).to_lower() == lc:
			return str(k)
	return ""


static func data() -> Dictionary:
	var a: Dictionary = G.ensure("album", {})
	if not bool(G.save.get("album_seeded", false)):
		# save antigo: o contador de conceitos vira as primeiras cartas
		G.save["album_seeded"] = true
		var old: Dictionary = G.save.get("concepts", {})
		for k in old:
			var cn: String = canon(str(k))
			if cn == "":
				continue
			var e: Dictionary = a.get(cn, {"n": 0, "f": 0, "nh": 0, "cos": []})
			e["n"] = int(e["n"]) + int(old[k])
			a[cn] = e
	return a


## Registra uma entrega. Devolve [tier antes, tier depois].
static func add(concept: String, company: String, first: bool, no_hint: bool) -> Array:
	var cn: String = canon(concept)
	if cn == "":
		return [0, 0]
	var a: Dictionary = data()
	var e: Dictionary = a.get(cn, {"n": 0, "f": 0, "nh": 0, "cos": []})
	var before: int = tier_of(int(e["n"]))
	e["n"] = int(e["n"]) + 1
	if first:
		e["f"] = int(e.get("f", 0)) + 1
	if no_hint:
		e["nh"] = int(e.get("nh", 0)) + 1
	var cos: Array = e.get("cos", [])
	if not cos.has(company):
		cos.append(company)
	e["cos"] = cos
	a[cn] = e
	return [before, tier_of(int(e["n"]))]


static func tier_of(n: int) -> int:
	var t: int = 0
	for i in TIER_N.size():
		if n >= int(TIER_N[i]) and i > 0:
			t = i
	return t


static func entry(c: String) -> Dictionary:
	return data().get(c, {"n": 0, "f": 0, "nh": 0, "cos": []})


static func tier(c: String) -> int:
	return tier_of(int(entry(c)["n"]))


static func count_tier(t: int) -> int:
	var n: int = 0
	for c in concepts():
		if tier(str(c)) >= t:
			n += 1
	return n


static func family(c: String) -> Array:
	return FAM.get(FAMILY.get(c, "base"), FAM["base"])


static func next_text(c: String) -> String:
	var n: int = int(entry(c)["n"])
	var t: int = tier_of(n)
	if t >= 4:
		return "Moldura máxima"
	return "%d/%d para %s" % [n, int(TIER_N[t + 1]), TIERS[t + 1]]


# ---------------------------------------------------------------- carta em pixel

## Carta 150x210 (escala livre): moldura por tier, faixa da família, nome, exemplo do comando.
class CardArt:
	extends Control
	var concept: String = ""
	var big: bool = false
	var _t: float = 0.0
	var _hover: bool = false

	func _ready() -> void:
		mouse_entered.connect(func() -> void:
			_hover = true
			queue_redraw())
		mouse_exited.connect(func() -> void:
			_hover = false
			queue_redraw())

	func _process(delta: float) -> void:
		if Album.tier(concept) >= 3 or _hover:
			_t += delta
			queue_redraw()

	func _draw() -> void:
		var tr: int = Album.tier(concept)
		var fam: Array = Album.family(concept)
		var fc: Color = fam[1]
		var s: Vector2 = size
		var u: float = floor(max(2.0, s.x / 50.0))  # tamanho do "pixel" da moldura
		var lift: float = -3.0 if _hover else 0.0
		var o: Vector2 = Vector2(0, lift)
		# sombra
		draw_rect(Rect2(o + Vector2(u, u * 2), s - Vector2(u, u * 2)), Color(0, 0, 0, 0.35))
		var frame: Color = Album.TIER_COL[tr]
		if tr == 4:
			frame = Color.from_hsv(fmod(_t * 0.2, 1.0), 0.5, 1.0)
		# moldura com cantos em degrau
		_step_rect(Rect2(o, s - Vector2(u, u)), u, frame.darkened(0.45))
		_step_rect(Rect2(o + Vector2(u, u), s - Vector2(u * 3, u * 3)), u, frame)
		var inner: Rect2 = Rect2(o + Vector2(u * 3, u * 3), s - Vector2(u * 7, u * 7))
		var bg: Color = Color(0.07, 0.08, 0.12) if tr > 0 else Color(0.1, 0.11, 0.14)
		draw_rect(inner, bg)
		# faixa da família
		var band: Rect2 = Rect2(inner.position, Vector2(inner.size.x, u * 7))
		draw_rect(band, fc.darkened(0.2) if tr > 0 else Color(0.2, 0.22, 0.27))
		draw_rect(Rect2(band.position, Vector2(band.size.x, u)), (fc.lightened(0.3) if tr > 0 else Color(0.28, 0.3, 0.35)))
		var fs: int = 16 if big else 8
		draw_string(Px.bold(), band.position + Vector2(u * 2, band.size.y * 0.5 + fs * 0.4), str(fam[0]).to_upper(), HORIZONTAL_ALIGNMENT_LEFT, -1, fs, Color(1, 1, 1, 0.85))
		# rivetes
		for p in [inner.position + Vector2(u, inner.size.y - u * 2), inner.end - Vector2(u * 2, u * 2)]:
			draw_rect(Rect2(p, Vector2(u, u)), frame.lightened(0.2))
		# nome
		var ny: float = band.end.y + (40.0 if big else 22.0)
		var nfs: int = 32 if big else 16
		var name: String = concept.to_upper()
		var nw: float = Px.text_w(name, nfs, true)
		if nw > inner.size.x - u * 2:
			nfs = 24 if big else 8
			nw = Px.text_w(name, nfs, true)
		draw_string(Px.bold(), Vector2(inner.position.x + (inner.size.x - nw) / 2.0, ny), name, HORIZONTAL_ALIGNMENT_LEFT, -1, nfs, Color.WHITE if tr > 0 else Color(1, 1, 1, 0.35))
		# exemplo do comando (mono, quebrado em linhas)
		var inf: Array = Concepts.info(concept)
		var ex: String = str(inf[1]) if inf.size() > 1 else ""
		var mfs: int = 15 if big else 10
		var ey: float = ny + (24.0 if big else 14.0)
		var box: Rect2 = Rect2(inner.position.x + u * 2, ey, inner.size.x - u * 4, inner.end.y - ey - u * 9)
		draw_rect(box, Color(0, 0, 0, 0.35))
		if tr > 0:
			var lines: Array = _wrap(ex, G.font_mono, mfs, box.size.x - 8)
			var ly: float = box.position.y + mfs + 4
			for ln in lines:
				if ly > box.end.y - 2:
					break
				draw_string(G.font_mono, Vector2(box.position.x + 4, ly), str(ln), HORIZONTAL_ALIGNMENT_LEFT, -1, mfs, Color("a7f3d0"))
				ly += mfs + 3
		else:
			var q: String = "?"
			var qs: int = 48 if big else 24
			draw_string(Px.bold(), box.get_center() + Vector2(-Px.text_w(q, qs, true) / 2.0, qs * 0.4), q, HORIZONTAL_ALIGNMENT_LEFT, -1, qs, Color(1, 1, 1, 0.18))
		# rodapé: moldura e contagem
		var ft: String = (Album.TIERS[tr] if tr > 0 else "NUNCA USADO").to_upper()
		var n: int = int(Album.entry(concept)["n"])
		var fy: float = inner.end.y - u * 2.5
		draw_string(Px.bold(), Vector2(inner.position.x + u * 2, fy), ft, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, frame.lightened(0.2) if tr > 0 else Color(1, 1, 1, 0.3))
		if n > 0:
			var nt: String = "x%d" % n
			draw_string(Px.bold(), Vector2(inner.end.x - u * 2 - Px.text_w(nt, fs, true), fy), nt, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, Color.WHITE)
		# brilho que passa (ouro e holo)
		if tr >= 3:
			var k: float = fmod(_t * 0.5, 1.6) - 0.3
			var x0: float = inner.position.x + inner.size.x * k
			for i in 4:
				var a: float = 0.12 - i * 0.025
				draw_rect(Rect2(x0 + i * u * 2, inner.position.y, u * 2, inner.size.y), Color(1, 1, 1, max(a, 0.0)))

	func _step_rect(r: Rect2, u: float, c: Color) -> void:
		draw_rect(Rect2(r.position + Vector2(u, 0), Vector2(r.size.x - u * 2, r.size.y)), c)
		draw_rect(Rect2(r.position + Vector2(0, u), Vector2(r.size.x, r.size.y - u * 2)), c)

	func _wrap(text: String, f: Font, fsize: int, w: float) -> Array:
		var out: Array = []
		var cur: String = ""
		for word in text.split(" "):
			var t: String = word if cur == "" else cur + " " + word
			if f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, fsize).x > w and cur != "":
				out.append(cur)
				cur = word
			else:
				cur = t
		if cur != "":
			out.append(cur)
		return out
