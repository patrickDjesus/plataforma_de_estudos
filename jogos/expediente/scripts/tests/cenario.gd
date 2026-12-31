extends RefCounted
## Teste da leva K: fotografa empresas em vários horários e com chuva, apagão e decoração.
## --test=cenario (4 empresas) ou --test=cenario_<empresa> (só uma).

const COMPANIES: Array = ["padaria", "oficina", "academia", "hotel"]
const TIMES: Array = [[540.0, "09h"], [780.0, "13h"], [1060.0, "17h40"], [1140.0, "19h"]]


func run(main: Node, arg: String) -> void:
	var list: Array = COMPANIES if arg == "" else [arg]
	for co in list:
		G.company = co
		main.start_day()
		await main._wait(30)
		var day: Day = main.day
		var o: Office = main.office
		day.paused = true
		var hud: Variant = day.get("hud")
		if hud is CanvasItem:
			(hud as CanvasItem).visible = false
		o.set_decor("")
		o.set_weather("sol")
		for tm in TIMES:
			await _at(main, o, float(tm[0]))
			await _view(main, o, "%s_%s" % [co, tm[1]], o.player_floor)
		# visão do prédio todo à tarde
		await _at(main, o, 1000.0)
		await _whole(main, o, "%s_predio" % co)
		await _at(main, o, 1140.0)
		await _whole(main, o, "%s_predio_noite" % co)
		# clima, apagão e datas
		o.set_weather("chuva")
		await _at(main, o, 900.0)
		await _view(main, o, "%s_chuva" % co, 0)
		o.set_weather("tempestade")
		o.strike()
		await main._wait(3)
		await _view(main, o, "%s_relampago" % co, 0)
		o.set_weather("sol")
		o.set_power(false)
		await _at(main, o, 1120.0)
		await _view(main, o, "%s_apagao" % co, o.player_floor)
		o.set_power(true)
		await main._wait(30)
		var decs: Array = ["natal", "reveillon", "junina", "halloween"] if co == "padaria" else (["aniversario", "blackfriday"] if co == "oficina" else ["reveillon"])
		for dk in decs:
			o.set_decor(dk)
			await _at(main, o, 1130.0)
			await _view(main, o, "%s_decor_%s" % [co, dk], 0, 0.0)
		o.set_decor("")
		# entrega certa: quadro cresce e o monitor fica verde
		for k in 3:
			Bus.delivered.emit({}, {"ok": true, "cmp": {"score": 0.6 + k * 0.2}})
		await _at(main, o, 700.0)
		await _view(main, o, "%s_entrega" % co, o.player_floor)
		# 18h: luzes apagando
		o.lights_off()
		await _at(main, o, 1085.0)
		await main._wait(40)
		await _whole(main, o, "%s_apagando" % co)
		day.paused = false
		day.queue_free()
		main.day = null
	print("CENARIO OK")


func _at(main: Node, o: Office, m: float) -> void:
	o.set_time(m)
	await main._wait(6)


## Câmera parada num andar (zoom normal).
func _view(main: Node, o: Office, name: String, floor_i: int, dx: float = 0.0) -> void:
	o.set_cam_mode("shot")
	o.cam.zoom = Vector2(1, 1)
	o.cam_target = Vector2(o.W / 2.0 + dx, o.fy(floor_i) - 40.0)
	o.cam.position = o.cam_target
	await main._wait(4)
	await main._shot(name)


## O prédio inteiro (zoom menor).
func _whole(main: Node, o: Office, name: String) -> void:
	o.set_cam_mode("shot")
	var top: float = o.fy(o.n_floors - 1) - o.FH - 60.0
	var h: float = 90.0 - top
	var z: float = clamp(float(o.vp.size.y) / h, 0.3, 1.0)
	o.cam.zoom = Vector2(z, z)
	o.cam_target = Vector2(o.W / 2.0, (top + 90.0) / 2.0)
	o.cam.position = o.cam_target
	await main._wait(6)
	await main._shot(name)
	o.cam.zoom = Vector2(1, 1)
