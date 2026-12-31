class_name WeatherDraw
extends Node2D
## Clima do dia (z 45): chuva só do lado de fora do prédio e em cima do telhado, respingo na
## calçada, relâmpago na tempestade. Sorteia o clima do dia se ninguém chamou set_weather.

var office: Office
var drops: Array = []  # [x, y, velocidade] em coordenadas da tela (reaproveitadas)
var bolt_t: float = 6.0
var bolt_seed: int = 0
var bolt_show: float = 0.0
var thunder_t: float = -1.0


## Clima sorteado pelo dia do calendário e pela empresa (igual para o mesmo dia).
static func roll(company: String) -> String:
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	var di: int = 0
	if Engine.get_main_loop() != null:
		di = Life.day_index()
	rng.seed = hash(company) * 7 + di * 7919
	var r: float = rng.randf()
	if r < 0.52:
		return "sol"
	if r < 0.77:
		return "nublado"
	if r < 0.94:
		return "chuva"
	return "tempestade"


func _ready() -> void:
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = 99
	for i in 160:
		drops.append([rng.randf_range(0.0, 1.0), rng.randf_range(0.0, 1.0), rng.randf_range(0.8, 1.2)])


func _process(delta: float) -> void:
	var o: Office = office
	var storm: bool = o.weather == "tempestade"
	if storm:
		bolt_t -= delta
		if bolt_t <= 0.0:
			bolt_t = randf_range(6.0, 15.0)
			strike()
	if o.lightning > 0.0:
		o.lightning = max(0.0, o.lightning - delta * 3.2)
		# segundo clarão curto
		if o.lightning < 0.35 and o.lightning > 0.3 and randf() < 0.5:
			o.lightning = 0.7
	bolt_show = max(0.0, bolt_show - delta)
	if thunder_t > 0.0:
		thunder_t -= delta
		if thunder_t <= 0.0:
			Sfx.play("trovao")
			Juice.shake(2.0)
	queue_redraw()


## Relâmpago agora (eventos também podem chamar).
func strike() -> void:
	office.lightning = 1.0
	bolt_show = 0.22
	bolt_seed = randi()
	thunder_t = randf_range(0.4, 1.4)


func _draw() -> void:
	var o: Office = office
	if not (o.weather in ["chuva", "tempestade"]):
		return
	var q: int = G.quality()
	var view: Rect2 = WorldLight.view_rect(o, 0.0)
	var top_y: float = o.fy(o.n_floors - 1) - o.FH - 2.0
	var n: int = drops.size() if q >= 2 else (100 if q == 1 else 40)
	var heavy: bool = o.weather == "tempestade"
	if not heavy:
		n = int(n * 0.65)
	var t: float = o.clock_s
	var fall: float = 260.0 if heavy else 200.0
	var slant: float = 0.35 if heavy else 0.2
	var nt: float = WorldLight.night(o)
	var col: Color = Color("a9c7e8").lerp(Color("6f86b0"), nt)
	for k in n:
		var d: Array = drops[k]
		var x: float = view.position.x + float(d[0]) * view.size.x
		var y: float = view.position.y + fposmod(float(d[1]) * view.size.y + t * fall * float(d[2]), view.size.y + 40.0) - 20.0
		x += fposmod((y - view.position.y) * slant, 30.0) - 15.0
		x = round(x)
		y = round(y)
		# só fora do prédio (laterais) ou acima do telhado
		var inside: bool = x > -o.WALL - 2.0 and x < o.W + o.WALL + 2.0 and y > top_y
		if inside or y > 44.0:
			continue
		draw_rect(Rect2(x, y, 1, 4), Color(col, 0.75))
		if heavy:
			draw_rect(Rect2(x - 1, y + 3, 1, 1), Color(col, 0.35))
	# respingos na calçada e na rua
	for k in 18 if q >= 1 else 6:
		var ph: float = fposmod(t * 2.3 + k * 0.37, 1.0)
		var sx: float = round(view.position.x + fposmod(k * 97.0 + floor(t * 2.3 + k * 0.37) * 53.0, view.size.x))
		if sx > -o.WALL - 2.0 and sx < o.W + o.WALL + 2.0:
			continue
		var sy: float = -5.0 if k % 3 != 0 else 20.0 + float(k % 5) * 4.0
		var a: float = 0.6 * (1.0 - ph)
		draw_rect(Rect2(sx - 1 - round(ph * 2.0), sy - round(ph * 2.0), 1, 1), Color(1, 1, 1, a))
		draw_rect(Rect2(sx + 1 + round(ph * 2.0), sy - round(ph * 2.0), 1, 1), Color(1, 1, 1, a))
		draw_rect(Rect2(sx, sy, 1, 1), Color(1, 1, 1, a * 0.6))
