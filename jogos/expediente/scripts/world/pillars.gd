class_name PillarDraw
extends Node2D
## Pilares da estrutura na frente do corte (z 20): dão profundidade e ficam transparentes quando o
## jogador passa atrás. Mesma cor de ambiente do andar (a sombra não pega aqui em cima).

var office: Office
var shade: ShadeDraw
var fade: Dictionary = {}  # "andar:x" -> alfa atual


func _process(delta: float) -> void:
	var o: Office = office
	var p: Pawn = o.player
	for i in o.n_floors:
		for x in o.pillar_xs:
			var key: String = "%d:%d" % [i, int(x)]
			var want: float = 1.0
			if p != null and p.floor_i == i and abs(p.position.x - float(x)) < 14.0 and abs(p.position.y - o.fy(i)) < 4.0:
				want = 0.3
			fade[key] = move_toward(float(fade.get(key, 1.0)), want, delta * 4.0)
	queue_redraw()


func _draw() -> void:
	var o: Office = office
	var view: Rect2 = WorldLight.view_rect(o)
	for i in o.n_floors:
		if not WorldLight.floor_visible(o, i, view):
			continue
		var y: float = o.fy(i)
		var top: float = y - o.FH + 12.0
		var tint: Color = shade.tints[i] if shade and i < shade.tints.size() else Color(1, 1, 1)
		var base: Color = Color("c9ccd2").lerp(Scenery.brand(o), 0.05)
		if o.size_id == "pequena":
			base = Color("d8c7ad")
		elif o.size_id == "grande":
			base = Color("aeb6c2")
		for x in o.pillar_xs:
			var a: float = float(fade.get("%d:%d" % [i, int(x)], 1.0))
			var px: float = round(float(x))
			var c: Color = base * tint
			ci_pillar(px, top, y, c, a)


func ci_pillar(px: float, top: float, y: float, c: Color, a: float) -> void:
	var h: float = y + 5.0 - top
	draw_rect(Rect2(px - 3, top, 6, h), Color(c, a))
	draw_rect(Rect2(px - 3, top, 1, h), Color(c.lightened(0.22), a))
	draw_rect(Rect2(px + 2, top, 1, h), Color(c.darkened(0.25), a))
	# capitel e base
	draw_rect(Rect2(px - 4, top, 8, 3), Color(c.darkened(0.08), a))
	draw_rect(Rect2(px - 4, y - 2, 8, 7), Color(c.darkened(0.12), a))
	draw_rect(Rect2(px - 4, y - 2, 8, 1), Color(c.lightened(0.15), a))
