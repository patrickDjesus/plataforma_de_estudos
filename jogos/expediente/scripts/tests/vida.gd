extends RefCounted
## Teste da leva E (vida fora do trabalho): fim do dia → rua → lugares → casa → holerite →
## freela → carteira → dormir → manhã → trabalho → efeitos no expediente seguinte.
## Rodar: Godot --path jogos/expediente -- --test=vida --shots=<pasta> --save=vida_teste
## Variante: --test=vida_cenas só tira as fotos da rua e das casas.

var main: Node


func run(m: Node, arg: String) -> void:
	main = m
	if arg == "cenas":
		await _scenes()
		return
	G.save["days"] = 3
	G.save["money"] = 1500.0
	G.company = "padaria"
	Life.data()["home"] = "quitinete"
	Life.data()["pets"] = []
	Life.data()["buffs"] = {"cafe": 0, "hints": 0}
	# fim de um expediente de sexta (sem jogar o dia inteiro)
	Life.data()["eve"] = {"wd": 4, "di": Life.day_index(), "label": Life.label(), "company": "padaria"}
	Life._on_day_ended({"earned": 180.0, "grade": "A", "mins": 40})
	print("VIDA fim do dia: fase=", Life.phase, " holerite=", not Life.pending_payslip.is_empty(), " saldo=", Life.money())
	main.go_out()
	await main._wait(50)
	print("VIDA rua: cena=", main.scene is Street, " hora=", UI.hhmm(main.scene.clock))
	await main._shot("v01_rua_1810")
	# ---- café
	main._on_place("cafe")
	await main._wait(10)
	await main._shot("v02_cafe")
	var sp: SqlPanel = _panel()
	sp.editor.text = "SELECT nada FROM lugar_nenhum"
	sp.deliver()
	sp.editor.text = sp.sol
	sp.deliver()
	await main._wait(5)
	print("VIDA café: resolvido=", sp.done, " buff=", Life.data()["buffs"])
	await main._shot("v03_cafe_ok")
	main.place.close()
	await main._wait(10)
	# ---- loja: compra roupa e o segundo monitor
	main._on_place("loja")
	await main._wait(10)
	_press("Comprar")
	await main._wait(5)
	print("VIDA loja roupa: look=", G.save.get("player_look", {}), " saldo=", Life.money())
	await main._shot("v04_loja")
	_press("Aparelhos")
	await main._wait(3)
	_press("Comprar")
	await main._wait(5)
	print("VIDA loja monitor: tem=", Life.has_item("monitor"), " saldo=", Life.money())
	main.place.close()
	await main._wait(20)
	await main._shot("v05_rua_roupa_nova")
	# ---- biblioteca
	main.scene.clock = 1110.0
	main._on_place("biblioteca")
	await main._wait(5)
	_press("Ler")
	await main._wait(5)
	sp = _panel()
	sp.editor.text = sp.sol
	sp.deliver()
	await main._wait(5)
	print("VIDA biblioteca: livros=", Life.data()["books"], " buff=", Life.data()["buffs"])
	await main._shot("v06_biblioteca")
	main.place.close()
	await main._wait(5)
	# ---- bar (3 rodadas)
	main._on_place("bar")
	await main._wait(5)
	await main._shot("v07_bar")
	for i in 3:
		_press("Essa (A)")
		await main._wait(3)
		_press("Próxima" if i < 2 else "Ver resultado")
		await main._wait(3)
	print("VIDA bar: ", Life.data()["bar"])
	main.place.close()
	await main._wait(5)
	# ---- banca
	main._on_place("banca")
	await main._wait(5)
	var heads: int = 0
	for l in main.place.body.find_children("*", "Label", true, false):
		if (l as Label).get_theme_font_size("font_size") >= 19:
			heads += 1
	print("VIDA banca: manchetes=", heads, " exemplo=", RuaPlaces.headline({"company": "padaria", "sql": "SELECT COUNT(*) AS n FROM produtos", "fmt": "{n} produtos"}))
	await main._shot("v08_banca")
	main.place.close()
	await main._wait(5)
	# ---- casa (holerite de sexta aparece)
	main._on_place("casa")
	await main._wait(40)
	var slip: PlaceWindow = _window()
	print("VIDA casa: cena=", main.scene is Home, " holerite_na_tela=", slip != null)
	await main._shot("v09_holerite")
	if slip:
		slip.close()
	await main._wait(10)
	await main._shot("v10_casa")
	# ---- freela no PC de casa
	main._on_place("pc")
	await main._wait(5)
	var mins0: int = int(G.save.get("minutes", 0))
	_press("Pegar")
	await main._wait(5)
	sp = _panel()
	sp.editor.text = sp.sol
	sp.run_query()
	sp.deliver()
	await main._wait(5)
	print("VIDA freela: feitos=", Life.data()["freela"]["total"], " ganho=", Life.data()["freela"]["earned"], " minutos+", int(G.save.get("minutes", 0)) - mins0)
	await main._shot("v11_freela")
	main.place.close()
	await main._wait(5)
	# ---- carteira: minha vida em SQL e desafio do bolso
	main._on_go("carteira")
	await main._wait(5)
	await main._shot("v12_carteira")
	_press("Minha vida em SQL")
	await main._wait(5)
	sp = _panel()
	sp.editor.text = "SELECT categoria, SUM(valor) AS total FROM extrato GROUP BY categoria"
	sp.run_query()
	await main._wait(5)
	print("VIDA minha vida: ", sp.feedback.text, " arquivo=", FileAccess.file_exists(Wallet.db_path() + ".db"))
	await main._shot("v13_minha_vida")
	_press("Desafios do bolso")
	await main._wait(5)
	sp = _panel()
	sp.editor.text = sp.sol
	sp.deliver()
	print("VIDA bolso: ", Life.data()["bolso"])
	main.place.close()
	await main._wait(5)
	# ---- dormir → manhã
	main._sleep()
	var f: int = 0
	while Life.phase == "eve" and f < 900:
		await main._wait(1)
		f += 1
	await main._wait(40)
	print("VIDA manhã: fase=", Life.phase, " data=", Life.label(), " hora=", UI.hhmm(Life.clock))
	await main._shot("v14_manha")
	# ---- trabalho: briefing e efeitos do dia
	main._on_go("trabalho")
	await main._wait(30)
	print("VIDA trabalho: briefing=", main.screen != null, " cena_fechada=", main.scene == null)
	await main._shot("v15_briefing")
	main.start_day()
	await main._wait(60)
	var ds: Variant = null
	for c in main.day.get_children():
		if c is DaySystem and (c as Node).get_script().resource_path.ends_with("sys/vida.gd"):
			ds = c
	print("VIDA expediente: humor=", main.day.mood, " efeitos=", ds.used if ds else [], " buffs_restantes=", Life.data()["buffs"])
	await main._shot("v16_dia_com_monitor")
	print("VIDA ok")


func _scenes() -> void:
	if main.office:
		main.office.queue_free()
		main.office = null
	var st: Street = Street.new()
	main.add_child(st)
	st.setup_scene(1090.0, 300.0)
	await main._wait(60)
	await main._shot("r1_rua_1810")
	st.player.position.x = 900.0
	st.clock = 1260.0
	await main._wait(60)
	await main._shot("r2_rua_noite")
	st.queue_free()
	for hk in ["ape", "varanda"]:
		Life.data()["home"] = hk
		Life.data()["pets"] = [{"kind": "cachorro", "name": "Query"}]
		var h: Home = Home.new()
		main.add_child(h)
		h.setup_scene(1200.0, 60.0)
		await main._wait(50)
		await main._shot("c_" + hk)
		h.queue_free()


func _window() -> PlaceWindow:
	for c in main.ui_layer.get_children():
		if c is PlaceWindow and not (c as PlaceWindow)._done:
			return c
	return null


func _panel() -> SqlPanel:
	var w: PlaceWindow = _window()
	if w == null:
		return null
	var ps: Array = w.find_children("*", "", true, false).filter(func(n: Node) -> bool: return n is SqlPanel)
	for p in ps:
		if not (p as SqlPanel).done and not (p as Node).is_queued_for_deletion():
			return p
	return ps[0] if ps.size() > 0 else null


func _press(txt: String) -> void:
	var w: PlaceWindow = _window()
	if w == null:
		print("VIDA sem janela para ", txt)
		return
	for b in w.find_children("*", "Button", true, false):
		var bt: Button = b
		if bt.text.begins_with(txt) and not bt.disabled and not bt.is_queued_for_deletion():
			bt.pressed.emit()
			return
	print("VIDA botão não achado: ", txt)
