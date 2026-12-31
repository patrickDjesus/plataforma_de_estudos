extends RefCounted
## Teste da leva H (som e sensação).
##   --test=som          mede todos os efeitos + 2 climas e tira prints do juice num dia de verdade
##   --test=som_niveis   só mede (todos os efeitos, todos os climas e vinhetas) e grava WAVs
##   --test=som_tela     só os prints do juice


func run(main: Node, arg: String) -> void:
	var dir: String = main.shot_dir
	if arg != "tela":
		_levels(dir, arg == "niveis")
	if arg != "niveis":
		await _screens(main)


static func _db(x: float) -> String:
	return "%6.1f" % linear_to_db(maxf(x, 0.000001))


static func _clips(b: SynthBuf) -> int:
	var c: int = 0
	for i in b.n:
		if absf(b.L[i]) >= 0.999 or (b.stereo and absf(b.R[i]) >= 0.999):
			c += 1
	return c


func _levels(dir: String, all: bool) -> void:
	print("== EFEITOS (pico dB, RMS dB, duração, estouros, emenda do loop)")
	var bad: int = 0
	for nm in SfxLib.LIST:
		var spec: Array = SfxLib.LIST[nm]
		for v in int(spec[0]):
			var b: SynthBuf = SfxLib.render(nm, v)
			if b == null:
				print("FALTOU ", nm)
				bad += 1
				continue
			var seam: float = absf(b.L[0] - b.L[b.n - 1]) if bool(spec[1]) else 0.0
			var cl: int = _clips(b)
			if cl > 0 or b.peak() > 0.95 or seam > 0.08:
				bad += 1
			if v == 0:
				print("%-15s pk %s rms %s %5.2fs clip %d %s" % [nm, _db(b.peak()), _db(b.rms()), b.secs(), cl, ("emenda %.3f" % seam) if bool(spec[1]) else ""])
	var p: Dictionary = SfxLib.voice_params("teste", {"fem": true, "age": 26, "trait": "festeiro"})
	for i in 6:
		var s: SynthBuf = SfxLib.syllable(p, i, i)
		if _clips(s) > 0:
			bad += 1
	print("voz: 6 sílabas ok, f0 %.0f Hz" % float(p["f0"]))
	var moods: Array = ["manha", "almoco", "tarde", "fim", "noite", "rua", "titulo"] if all else ["manha", "almoco"]
	print("== MÚSICA (pico/RMS por faixa; MIX = tudo junto com a tensão no máximo)")
	for md in moods:
		var t0: int = Time.get_ticks_msec()
		var r: Dictionary = MusicGen.render(md, 777)
		var mix: SynthBuf = SynthBuf.make(float(r["secs"]), true, true)
		var line: String = "%-7s %4d BPM %5.1fs %5d ms |" % [md, int(r["bpm"]), float(r["secs"]), Time.get_ticks_msec() - t0]
		for nm in MusicGen.STEMS:
			var st: SynthBuf = r["stems"][nm]
			line += " %s %s/%s" % [nm.substr(0, 4), _db(st.peak()), _db(st.rms())]
			mix.add(st)
		# energia por compasso: a música não pode ter buracos nem picos estranhos
		var bars: int = 8
		var per: int = mix.n / bars
		var lo: float = 1.0
		var hi: float = 0.0
		for bi in bars:
			var acc: float = 0.0
			for i in range(bi * per, (bi + 1) * per):
				acc += mix.L[i] * mix.L[i]
			var rr: float = sqrt(acc / per)
			lo = minf(lo, rr)
			hi = maxf(hi, rr)
		var cl2: int = _clips(mix)
		if cl2 > 0:
			bad += 1
		line += " | MIX pk %s rms %s clip %d compassos %s..%s dB" % [_db(mix.peak()), _db(mix.rms()), cl2, _db(lo), _db(hi)]
		print(line)
		if dir != "":
			SynthBuf.wav(mix.pack(false)).save_to_wav(dir.path_join("musica_%s.wav" % md))
	print("== VINHETAS")
	for sn in ["vitoria", "neutro", "promocao", "fanfarra", "wahwah", "misterio", "erro", "fim"]:
		var sb: SynthBuf = MusicGen.sting(sn)
		var cl3: int = _clips(sb)
		if cl3 > 0:
			bad += 1
		print("%-9s pk %s rms %s %4.2fs clip %d" % [sn, _db(sb.peak()), _db(sb.rms()), sb.secs(), cl3])
		if dir != "" and all:
			SynthBuf.wav(sb.pack(false)).save_to_wav(dir.path_join("vinheta_%s.wav" % sn))
	print("SOM PROBLEMAS=", bad)


func _screens(main: Node) -> void:
	# espera os efeitos ficarem prontos (gerados em segundo plano)
	var f: int = 0
	while not Sfx.has("stamp") and f < 1200:
		await main.get_tree().process_frame
		f += 1
	print("sfx prontos em ", f, " quadros; ", Sfx.streams.size(), " sons")
	await main._wait(30)
	await main._shot("h01_titulo")
	print("música no título: ", Music.cur_mood, " cache=", Music.cache.keys())
	G.company = "padaria"
	main.start_day()
	var day: Day = main.day
	await main._wait(40)
	# afinidade subindo: corações e fita
	var pid: String = str(G.comp()["team"][0])
	G.add_aff(pid, 100.0 - G.aff(pid))
	await main._wait(18)
	await main._shot("h02_afinidade")
	# entra no PC: monitor CRT
	day.enter_pc()
	var g: int = 0
	while not day.in_pc and g < 600:
		await main.get_tree().process_frame
		g += 1
	await main._wait(28)
	await main._shot("h03_crt")
	await main._wait(30)
	var t: Dictionary = day.tasks[0]
	t["via"] = "chat"
	day._arrive_chat(t)
	day.pc.select(t)
	await main._wait(5)
	day.pc.editor.text = "SELECT * FROM " + str(day.sql.tables[0]["name"])
	day.pc.deliver()
	await main._wait(4)
	await main._shot("h04_glitch")
	await main._wait(30)
	# segundo pedido entregue de primeira: carimbo, confete, moedas
	var t2: Dictionary = day.tasks[1] if day.tasks.size() > 1 else t
	if t2 != t:
		t2["via"] = "chat"
		day._arrive_chat(t2)
		day.pc.select(t2)
		day.pc.editor.text = t2["sol"]
		day.pc.deliver()
		await main._wait(12)
		await main._shot("h05_de_primeira")
		print("combo=", (day.get_node_or_null("JuiceDay") as Object) != null)
	await main._wait(40)
	# tensão do prazo: pedido aberto quase vencendo
	day.pc.editor.text = t["sol"]
	t["deadline"] = day.minute + 4.0
	t["arrived"] = day.minute - 60.0
	day.minute = day.minute + 0.01
	for ds in day.systems:
		ds.on_minute(int(day.minute))
	f = 0
	while Music._t_smooth < 0.8 and f < 600:
		await main.get_tree().process_frame
		f += 1
	await main._shot("h06_tensao")
	print("tensão=", snappedf(Music._t_smooth, 0.01), " clima=", Music.cur_mood)
	day.pc.deliver()
	day.leave_pc()
	await main._wait(40)
	Juice.shake(0.8)
	await main._wait(3)
	await main._shot("h07_tremida")
	await main._wait(40)
	day.active_s = 900.0
	day.end_day()
	f = 0
	while main.current == "" or G.last_day.is_empty():
		await main.get_tree().process_frame
		f += 1
		if f > 900:
			break
	await main._wait(70)
	await main._shot("h08_relatorio")
	Juice.spotlight("JÚNIOR")
	await main._wait(75)
	await main._shot("h09_promocao")
	print("nota=", G.last_day.get("grade", "?"), " vinhetas prontas=", Music.stings.keys().size())
	print("vozes geradas=", Sfx.voices.size(), " loops=", Sfx.loops.keys())
