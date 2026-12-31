class_name ScreenFx
extends Node2D
## Telas acesas por cima da camada de sombra (z 5): monitores com código rolando, descanso de tela
## na mesa vazia, o monitor do jogador piscando verde/vermelho na entrega, e a TV da copa passando
## uma conta tirada do banco do dia.

const CODE_COLS: Array = [Color("f2c94c"), Color("e46fa8"), Color("eef0ee"), Color("8be08b"), Color("7cc7ff")]

var office: Office


func _process(_d: float) -> void:
	queue_redraw()


func _draw() -> void:
	var o: Office = office
	var view: Rect2 = WorldLight.view_rect(o)
	var t: float = o.clock_s
	for s in o.screens:
		var r: Rect2 = s["rect"]
		if not view.intersects(r):
			continue
		if not o.power:
			draw_rect(r, Color("0b0d12"))
			continue
		var p: Pawn = s.get("who_pawn", null)
		var here: bool = p != null and is_instance_valid(p) and p.sitting and abs(p.position.x - float(s["x"])) < 3.0
		if s.get("player", false):
			_player_screen(r, here, t)
		elif here:
			_code(r, t, int(s["seed"]), 2.6 if p.typing else 0.6)
		else:
			_saver(r, t, int(s["seed"]))
	for tv in o.tvs:
		_tv(tv, t)


func _code(r: Rect2, t: float, seed: int, speed: float) -> void:
	draw_rect(r, Color("13233d"))
	var scroll: int = int(t * speed + seed % 7)
	for k in 5:
		var n: int = abs(hash(seed * 31 + scroll + k))
		var ind: float = float((n / 7) % 3) * 2.0
		var ln: float = 2.0 + float(n % int(max(3.0, r.size.x - 5.0 - ind)))
		var yy: float = r.position.y + 1.0 + k * 2.0
		if yy > r.end.y - 1.0:
			break
		draw_rect(Rect2(r.position.x + 1.0 + ind, yy, ln, 1), Color(CODE_COLS[(n / 3) % CODE_COLS.size()], 0.9))
	# cursor piscando na última linha
	if int(t * 2.5) % 2 == 0:
		draw_rect(Rect2(r.position.x + 2.0 + float(abs(hash(seed + scroll)) % 6), r.end.y - 2.0, 1, 1), Color(1, 1, 1))
	draw_rect(Rect2(r.position.x, r.position.y, r.size.x, 1), Color("2a3d6b"))


func _saver(r: Rect2, t: float, seed: int) -> void:
	draw_rect(r, Color("0d1526"))
	var col: Color = G.COMPANIES.get(office.company, {}).get("color", Color("3b82f6"))
	var w: float = r.size.x - 4.0
	var h: float = r.size.y - 3.0
	var bx: float = abs(fposmod(t * 3.0 + seed, w * 2.0) - w)
	var by: float = abs(fposmod(t * 2.0 + seed * 0.5, h * 2.0) - h)
	draw_rect(Rect2(r.position.x + round(bx), r.position.y + round(by), 4, 3), col)
	draw_rect(Rect2(r.position.x + round(bx), r.position.y + round(by), 4, 1), col.lightened(0.4))


func _player_screen(r: Rect2, here: bool, t: float) -> void:
	var o: Office = office
	var since: float = o.clock_s - float(o.monitor_flash["t"])
	if since < 2.0:
		var ok: bool = o.monitor_flash["ok"]
		var on: bool = int(since * 6.0) % 2 == 0 or ok
		var c: Color = Color("16a34a") if ok else Color("dc2626")
		draw_rect(r, c if on else c.darkened(0.5))
		var cx: float = r.position.x + floor(r.size.x / 2.0)
		var cy: float = r.position.y + 5.0
		var w: Color = Color(1, 1, 1)
		if ok:
			for k in 3:
				draw_rect(Rect2(cx - 4 + k, cy + k - 1, 1, 1), w)
			for k in 4:
				draw_rect(Rect2(cx - 1 + k, cy + 1 - k, 1, 1), w)
		else:
			for k in 5:
				draw_rect(Rect2(cx - 2 + k, cy - 2 + k, 1, 1), w)
				draw_rect(Rect2(cx + 2 - k, cy - 2 + k, 1, 1), w)
		return
	if not here:
		_saver(r, t, 3)
		return
	# o SQL do jogador: SELECT em verde e texto claro
	draw_rect(r, Color("0f1f17"))
	var cols: Array = [Color("4ade80"), Color("e5e7eb"), Color("facc15"), Color("e5e7eb"), Color("7cc7ff")]
	var lens: Array = [6, 9, 5, 7, 4]
	for k in 5:
		var yy: float = r.position.y + 1.0 + k * 2.0
		if yy > r.end.y - 1.0:
			break
		draw_rect(Rect2(r.position.x + 1.0 + (2.0 if k % 2 == 1 else 0.0), yy, min(float(lens[k]), r.size.x - 3.0), 1), cols[k])
	if int(t * 2.5) % 2 == 0:
		draw_rect(Rect2(r.position.x + 9.0, r.end.y - 2.0, 1, 1), Color(1, 1, 1))


## TV da parede: título e uma conta do banco passando em letreiro.
func _tv(tv: Dictionary, t: float) -> void:
	var o: Office = office
	var r: Rect2 = Rect2(float(tv["x"]) - 26.0, float(tv["y"]), 52.0, 28.0)
	draw_rect(r.grow(2), Color("111318"))
	draw_rect(Rect2(r.position.x + 22, r.end.y + 2, 8, 2), Color("2a2d33"))
	if not o.power:
		draw_rect(r, Color("07080b"))
		draw_rect(Rect2(r.position.x + 3, r.position.y + 2, 6, 1), Color(1, 1, 1, 0.08))
		return
	var col: Color = G.COMPANIES.get(o.company, {}).get("color", Color("3b82f6"))
	draw_rect(r, Color("0e1a2e"))
	draw_rect(Rect2(r.position.x, r.position.y, r.size.x, 9), col.darkened(0.35))
	var f: Font = Px.font()
	draw_string(f, Vector2(r.position.x + 3, r.position.y + 7), str(tv.get("title", "PAINEL")), HORIZONTAL_ALIGNMENT_LEFT, -1, Px.FS, Color(1, 1, 1))
	# número grande do dia
	var big: String = str(o.tv_value)
	var bw: float = Px.text_w(big, Px.FS, true)
	draw_string(Px.bold(), Vector2(round(r.position.x + r.size.x / 2.0 - bw / 2.0), r.position.y + 18), big, HORIZONTAL_ALIGNMENT_LEFT, -1, Px.FS, Color("fde68a"))
	# letreiro com a consulta, letra a letra (só o que cabe na tela)
	var txt: String = o.tv_text + "     "
	var total: float = Px.text_w(txt)
	var off: float = fposmod(t * 14.0, total)
	var x: float = r.position.x + 2.0 - off
	var lim0: float = r.position.x + 1.0
	var lim1: float = r.end.x - 5.0
	for rep in 2:
		for ch in txt:
			var cw: float = f.get_string_size(ch, HORIZONTAL_ALIGNMENT_LEFT, -1, Px.FS).x
			if x >= lim0 and x + cw <= lim1 + 4.0:
				draw_string(f, Vector2(round(x), r.end.y - 2.0), ch, HORIZONTAL_ALIGNMENT_LEFT, -1, Px.FS, Color("93c5fd"))
			x += cw
			if x > lim1:
				break
	# brilho do vidro
	draw_rect(Rect2(r.position.x + 1, r.position.y + 10, 1, 6), Color(1, 1, 1, 0.12))
