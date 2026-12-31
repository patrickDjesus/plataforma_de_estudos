class_name PcWallpaper
extends Control
## Papel de parede do DadOS: degradê em degraus com a cor da empresa e um desenho por empresa. [leva B]

const PX: int = 4
var c1: Color = Color("3b82f6")
var c2: Color = Color("1d4ed8")
var style: int = 0
var label: String = ""
var _t: float = 0.0
var _stars: Array = []


func setup(comp: Dictionary) -> void:
	c1 = comp.get("color", c1)
	c2 = comp.get("color2", c2)
	label = str(comp.get("name", ""))
	style = abs(hash(str(comp.get("id", label)))) % 4
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash(label)
	for i in 70:
		_stars.append(Vector3(rng.randf(), rng.randf() * 0.6, rng.randf()))


func _process(delta: float) -> void:
	_t += delta
	if Engine.get_process_frames() % 6 == 0:
		queue_redraw()


func _draw() -> void:
	var w: float = size.x
	var h: float = size.y
	var top: Color = Color("0b1020").lerp(c2, 0.25)
	var bot: Color = Color("0b1020").lerp(c1, 0.45)
	var bands: int = 14
	for i in bands:
		var y0: float = floor(h * i / bands / PX) * PX
		var y1: float = floor(h * (i + 1) / bands / PX) * PX
		draw_rect(Rect2(0, y0, w, y1 - y0 + 1), top.lerp(bot, float(i) / (bands - 1)))
	# pontilhado entre faixas (dither)
	for i in range(1, bands):
		var y: float = floor(h * i / bands / PX) * PX
		var cc: Color = top.lerp(bot, float(i) / (bands - 1)).lightened(0.06)
		var x: float = float((i % 2) * PX)
		while x < w:
			draw_rect(Rect2(x, y - PX, PX, PX), cc)
			x += PX * 2
	match style:
		0:
			_skyline(w, h)
		1:
			_waves(w, h)
		2:
			_grid(w, h)
		_:
			_stars_draw(w, h)
	# marca d'água: nome da empresa e o DadOS
	var f: Font = Px.bold()
	var name_u: String = label.to_upper()
	var sz: int = 32
	var tw: float = f.get_string_size(name_u, HORIZONTAL_ALIGNMENT_LEFT, -1, sz).x
	draw_string(f, Vector2(w - tw - 28, h - 30), name_u, HORIZONTAL_ALIGNMENT_LEFT, -1, sz, Color(1, 1, 1, 0.12))
	draw_string(f, Vector2(w - 150, h - 72), "DADOS 5.0", HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Color(1, 1, 1, 0.1))


func _skyline(w: float, h: float) -> void:
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash(label + "sky")
	var x: float = 0.0
	var dark: Color = Color("0b1020").lerp(c2, 0.15)
	while x < w:
		var bw: float = float(rng.randi_range(6, 16) * PX)
		var bh: float = float(rng.randi_range(12, 50) * PX)
		draw_rect(Rect2(x, h - bh, bw - PX, bh), dark)
		var wy: float = h - bh + PX * 3
		while wy < h - PX * 3:
			var wx: float = x + PX * 2
			while wx < x + bw - PX * 3:
				var on: bool = (int(wx * 7 + wy * 3 + floor(_t * 0.3)) % 11) < 3
				if on:
					draw_rect(Rect2(wx, wy, PX, PX), Color(c1.lightened(0.4), 0.55))
				wx += PX * 3
			wy += PX * 4
		x += bw


func _waves(w: float, h: float) -> void:
	for k in 4:
		var y0: float = h * (0.55 + k * 0.1)
		var col: Color = Color(c1.lightened(0.2), 0.1 + k * 0.04)
		var x: float = 0.0
		while x < w:
			var yy: float = floor((y0 + sin(x * 0.012 + _t * 0.5 + k) * 18.0) / PX) * PX
			draw_rect(Rect2(x, yy, PX * 2, h - yy), col)
			x += PX * 2


func _grid(w: float, h: float) -> void:
	var col: Color = Color(c1.lightened(0.3), 0.08)
	var step: float = PX * 16
	var off: float = fmod(_t * 6.0, step)
	var x: float = -step + off
	while x < w:
		draw_rect(Rect2(floor(x / PX) * PX, 0, PX, h), col)
		x += step
	var y: float = 0.0
	while y < h:
		draw_rect(Rect2(0, y, w, PX), col)
		y += step
	# blocos de dados que piscam
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash(label + "grid") + int(_t * 0.5)
	for i in 10:
		var cx: float = floor(rng.randf() * w / step) * step + off - step
		var cy: float = floor(rng.randf() * h / step) * step
		draw_rect(Rect2(cx + PX, cy + PX, step - PX, step - PX), Color(c1, 0.12))


func _stars_draw(w: float, h: float) -> void:
	for s in _stars:
		var v: Vector3 = s
		var blink: float = 0.4 + 0.6 * abs(sin(_t * (0.6 + v.z) + v.z * 9.0))
		var pp: Vector2 = Vector2(floor(v.x * w / PX) * PX, floor(v.y * h / PX) * PX)
		draw_rect(Rect2(pp, Vector2(PX, PX)), Color(1, 1, 1, 0.25 * blink))
	# lua de pixel
	var cx: float = w * 0.82
	var cy: float = h * 0.22
	for yy in range(-6, 7):
		for xx in range(-6, 7):
			if xx * xx + yy * yy <= 36 and (xx + 2) * (xx + 2) + (yy - 1) * (yy - 1) > 22:
				draw_rect(Rect2(cx + xx * PX, cy + yy * PX, PX, PX), Color(c1.lightened(0.6), 0.5))
	# morros
	var x: float = 0.0
	while x < w:
		var yy2: float = floor((h * 0.8 + sin(x * 0.004) * 40.0 + sin(x * 0.011) * 14.0) / PX) * PX
		draw_rect(Rect2(x, yy2, PX * 2, h - yy2), Color("0b1020").lerp(c2, 0.2))
		x += PX * 2
