extends RefCounted


func run(main: Node, _arg: String) -> void:
	if main.office:
		main.office.queue_free()
		main.office = null
	if main.screen:
		main.screen.queue_free()
	var st: Street = Street.new()
	main.add_child(st)
	st.setup_scene(1090.0, 300.0)
	await main._wait(60)
	await main._shot("r1_rua_1810")
	st.player.position.x = 900.0
	st.clock = 1260.0
	await main._wait(60)
	await main._shot("r2_rua_noite")
	st.weather = "chuva"
	st.player.position.x = 500.0
	await main._wait(40)
	await main._shot("r3_rua_chuva")
