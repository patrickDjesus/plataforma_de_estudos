class_name ShadeDraw
extends Node2D
## Camada que MULTIPLICA o interior de cada andar pela cor do ambiente (hora, clima, luz acesa
## ou apagada). Fica acima dos móveis (z 3-4) e abaixo das telas (z 5) e das pessoas (z 6),
## que recebem a mesma cor no próprio sprite (self_modulate), para o balão de fala não escurecer.
## As janelas ficam de fora (lá é o céu).

var office: Office
var tints: Array = []  # cor por andar, recalculada a cada quadro


func _ready() -> void:
	var m: CanvasItemMaterial = CanvasItemMaterial.new()
	m.blend_mode = CanvasItemMaterial.BLEND_MODE_MUL
	material = m


func _process(_d: float) -> void:
	var o: Office = office
	tints.resize(o.n_floors)
	for i in o.n_floors:
		tints[i] = WorldLight.interior_tint(o, i)
	_tint_people()
	queue_redraw()


func tint_at(x: float, y: float) -> Color:
	var o: Office = office
	if x < -2.0 or x > o.W + 2.0 or y > 8.0:
		return o.outside
	var i: int = clampi(int(round(-y / o.FH)), 0, o.n_floors - 1)
	return tints[i] if i < tints.size() else Color(1, 1, 1)


func _tint_people() -> void:
	for c in office.world.get_children():
		if c is Pawn:
			var p: Pawn = c
			if p.spr:
				p.spr.self_modulate = tint_at(p.position.x, p.position.y - 1.0)


func _draw() -> void:
	var o: Office = office
	var view: Rect2 = WorldLight.view_rect(o)
	for i in o.n_floors:
		if not WorldLight.floor_visible(o, i, view):
			continue
		var c: Color = tints[i]
		if c.is_equal_approx(Color(1, 1, 1)):
			continue
		var y: float = o.fy(i)
		var top: float = y - o.FH + 12.0
		var bot: float = y + 5.0
		# janelas: buracos na camada
		var holes: Array = []
		for it in o.floors[i]["items"]:
			if str(it["t"]) == "win":
				var w: float = float(it["w"])
				var x0: float = round(float(it["x"]) - w / 2.0)
				holes.append([x0, x0 + w])
		holes.sort_custom(func(a: Array, b: Array) -> bool: return float(a[0]) < float(b[0]))
		var wy0: float = y - 76.0
		var wy1: float = y - 40.0
		if holes.is_empty():
			draw_rect(Rect2(0, top, o.W, bot - top), c)
			continue
		draw_rect(Rect2(0, top, o.W, wy0 - top), c)
		draw_rect(Rect2(0, wy1, o.W, bot - wy1), c)
		var x: float = 0.0
		for h in holes:
			if float(h[0]) > x:
				draw_rect(Rect2(x, wy0, float(h[0]) - x, wy1 - wy0), c)
			x = max(x, float(h[1]))
		if x < o.W:
			draw_rect(Rect2(x, wy0, o.W - x, wy1 - wy0), c)
