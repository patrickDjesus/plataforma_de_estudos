class_name SfxLib
extends RefCounted
## Receitas dos efeitos sonoros, ambientes e vozes de "bichinho". Tudo síntese (SynthBuf), roda em thread.
## LIST: nome -> [variações, loop?, alvo, tipo do alvo ("peak" ou "rms")]. Ordem = prioridade da geração.

const LIST: Dictionary = {
	# interface e trabalho (primeiro: o jogador ouve logo)
	"click": [3, false, 0.42, "peak"], "hover": [3, false, 0.2, "peak"], "key": [4, false, 0.32, "peak"],
	"key_space": [2, false, 0.3, "peak"], "key_enter": [2, false, 0.38, "peak"],
	"ok": [1, false, 0.6, "peak"], "error": [2, false, 0.45, "peak"], "notify": [2, false, 0.5, "peak"],
	"cash": [2, false, 0.5, "peak"], "coin": [3, false, 0.38, "peak"], "whoosh": [3, false, 0.4, "peak"],
	"paper": [3, false, 0.35, "peak"], "stamp": [2, false, 0.7, "peak"], "promo": [1, false, 0.55, "peak"],
	"door": [2, false, 0.45, "peak"], "buzz": [1, false, 0.35, "peak"], "plim": [1, false, 0.42, "peak"],
	"thud": [2, false, 0.6, "peak"], "glitch": [2, false, 0.35, "peak"], "glass": [1, false, 0.42, "peak"],
	"combo": [1, false, 0.5, "peak"], "pop": [3, false, 0.38, "peak"], "harp": [1, false, 0.55, "peak"],
	"heart": [2, false, 0.32, "peak"], "broken": [1, false, 0.4, "peak"], "tick": [2, false, 0.3, "peak"],
	"claps": [1, false, 0.6, "peak"], "drum_roll": [1, false, 0.45, "peak"], "boom": [1, false, 0.7, "peak"],
	# o prédio
	"step_wood": [4, false, 0.34, "peak"], "step_carpet": [4, false, 0.22, "peak"], "step_tile": [4, false, 0.32, "peak"],
	"lift_ding": [1, false, 0.45, "peak"], "lift_door": [1, false, 0.28, "peak"],
	"bell_open": [1, false, 0.5, "peak"], "bell_lunch": [1, false, 0.55, "peak"], "bell_tarde": [1, false, 0.4, "peak"],
	"apito": [1, false, 0.5, "peak"], "printer": [2, false, 0.28, "peak"], "phone_far": [1, false, 0.2, "peak"],
	"cup": [3, false, 0.28, "peak"], "oven": [1, false, 0.38, "peak"], "forklift": [1, false, 0.22, "peak"],
	"thunder": [2, false, 0.6, "peak"], "car_pass": [2, false, 0.32, "peak"], "door_bell": [1, false, 0.38, "peak"],
	"chirp": [3, false, 0.18, "peak"],
	# loops de ambiente (normalizados pelo RMS)
	"amb_base": [1, true, 0.07, "rms"], "amb_escritorio": [1, true, 0.07, "rms"], "amb_copa": [1, true, 0.07, "rms"],
	"amb_servidores": [1, true, 0.08, "rms"], "amb_padaria": [1, true, 0.07, "rms"], "amb_rua": [1, true, 0.07, "rms"],
	"amb_deposito": [1, true, 0.06, "rms"], "amb_chuva": [1, true, 0.08, "rms"], "amb_casa": [1, true, 0.05, "rms"],
	"lift_motor": [1, true, 0.08, "rms"],
}


static func render(name: String, v: int) -> SynthBuf:
	var b: SynthBuf = _recipe(name, v)
	if b == null:
		return null
	var spec: Array = LIST.get(name, [1, false, 0.5, "peak"])
	b.remove_dc()
	if str(spec[3]) == "rms":
		var r: float = b.rms()
		if r > 0.000001:
			b.gain(float(spec[2]) / r)
		b.soft_limit(0.7, 0.9)
	else:
		if not b.wrap:
			b.trim()
			b.fade(0.0, 0.01)
		b.normalize(float(spec[2]))
	return b


static func _recipe(name: String, v: int) -> SynthBuf:
	var seed: int = hash(name) + v * 7919
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = seed
	var b: SynthBuf
	match name:
		"click":
			b = SynthBuf.make(0.06, false, false, seed)
			b.tone(0.0, 0.012, 1700.0 + v * 140.0, 0.5, {"w": SynthBuf.SQ, "a": 0.0005, "d": 0.01, "s": 0.0, "r": 0.02, "lp": 5000.0})
			b.noise(0.0, 0.01, 0.4, {"bp": 3500.0, "q": 2.0})
		"hover":
			b = SynthBuf.make(0.06, false, false, seed)
			b.tone(0.0, 0.02, 1250.0 + v * 110.0, 0.5, {"a": 0.002, "d": 0.02, "s": 0.0, "r": 0.03})
		"key":
			b = SynthBuf.make(0.06, false, false, seed)
			b.noise(0.0, 0.03, 0.8, {"bp": rng.randf_range(2200.0, 3400.0), "q": 2.5, "dk": 90.0})
			b.tone(0.0, 0.01, rng.randf_range(150.0, 210.0), 0.5, {"a": 0.0005, "d": 0.01, "s": 0.0, "r": 0.02})
			b.noise(0.022, 0.015, 0.3, {"bp": 4000.0, "q": 3.0, "dk": 120.0})
		"key_space":
			b = SynthBuf.make(0.09, false, false, seed)
			b.noise(0.0, 0.05, 0.8, {"bp": 1300.0 + v * 150.0, "q": 1.5, "dk": 55.0})
			b.tone(0.0, 0.02, 115.0, 0.7, {"a": 0.0005, "d": 0.02, "s": 0.0, "r": 0.03})
		"key_enter":
			b = SynthBuf.make(0.12, false, false, seed)
			b.noise(0.0, 0.06, 0.8, {"bp": 950.0 + v * 120.0, "q": 1.3, "dk": 45.0})
			b.tone(0.0, 0.03, 90.0, 0.9, {"a": 0.0005, "d": 0.03, "s": 0.0, "r": 0.04, "slide": -4.0})
			b.noise(0.035, 0.02, 0.4, {"bp": 3000.0, "q": 3.0, "dk": 100.0})
		"ok":
			b = SynthBuf.make(0.9, false, false, seed)
			var ns: Array = [72, 76, 79, 84]
			for i in ns.size():
				b.tone(i * 0.075, 0.12, SynthBuf.mtof(ns[i]), 0.5, {"w": SynthBuf.FM, "fmi": 1.6, "fmd": 9.0, "a": 0.002, "d": 0.15, "s": 0.3, "r": 0.35, "bell": 0.15})
			b.tone(0.3, 0.3, SynthBuf.mtof(84), 0.25, {"w": SynthBuf.TRI, "a": 0.01, "d": 0.2, "s": 0.4, "r": 0.3})
		"error":
			b = SynthBuf.make(0.4, false, false, seed)
			b.tone(0.0, 0.22, 140.0, 0.5, {"w": SynthBuf.SQ, "lp": 1100.0, "a": 0.004, "d": 0.2, "s": 0.4, "r": 0.08, "det": 30.0 + v * 15.0})
			b.tone(0.0, 0.22, 104.0, 0.3, {"w": SynthBuf.SAW, "lp": 600.0, "a": 0.004, "d": 0.2, "s": 0.3, "r": 0.08})
		"notify":
			b = SynthBuf.make(0.6, false, false, seed)
			var a1: float = 880.0 if v == 0 else 988.0
			b.tone(0.0, 0.08, a1, 0.5, {"w": SynthBuf.FM, "fmr": 2.0, "fmi": 1.0, "fmd": 8.0, "d": 0.1, "s": 0.2, "r": 0.25})
			b.tone(0.11, 0.1, a1 * 1.5, 0.5, {"w": SynthBuf.FM, "fmr": 2.0, "fmi": 1.0, "fmd": 8.0, "d": 0.1, "s": 0.2, "r": 0.3})
		"plim":
			b = SynthBuf.make(0.6, false, false, seed)
			b.tone(0.0, 0.05, 1046.5, 0.6, {"w": SynthBuf.FM, "fmr": 3.0, "fmi": 1.5, "fmd": 10.0, "d": 0.05, "s": 0.3, "r": 0.45})
		"cash":
			b = SynthBuf.make(0.8, false, false, seed)
			b.noise(0.0, 0.12, 0.25, {"bp": 1800.0, "q": 1.2, "dk": 25.0})
			b.tone(0.05, 0.05, 2093.0, 0.5, {"w": SynthBuf.FM, "fmr": 2.4, "fmi": 1.2, "fmd": 5.0, "d": 0.1, "s": 0.4, "r": 0.5})
			b.tone(0.16, 0.05, 2637.0 + v * 60.0, 0.45, {"w": SynthBuf.FM, "fmr": 2.4, "fmi": 1.2, "fmd": 5.0, "d": 0.1, "s": 0.4, "r": 0.5})
		"coin":
			b = SynthBuf.make(0.35, false, false, seed)
			var cf: float = [1975.5, 2093.0, 2217.5][v % 3]
			b.tone(0.0, 0.04, cf, 0.5, {"a": 0.001, "d": 0.04, "s": 0.0, "r": 0.02})
			b.tone(0.045, 0.06, cf * 1.335, 0.5, {"a": 0.001, "d": 0.08, "s": 0.3, "r": 0.2})
		"whoosh":
			b = SynthBuf.make(0.4, false, false, seed)
			for k in 4:
				b.noise(k * 0.04, 0.24, 0.35, {"bp": 500.0 + k * 400.0 + v * 120.0, "q": 0.9, "a": 0.1})
		"door":
			b = SynthBuf.make(0.7, false, false, seed)
			b.tone(0.0, 0.4, 95.0 + v * 12.0, 0.6, {"slide": 5.0, "a": 0.01, "d": 0.3, "s": 0.3, "r": 0.15, "lp": 500.0, "w": SynthBuf.SAW})
			b.noise(0.0, 0.25, 0.35, {"lp": 900.0, "dk": 12.0})
			b.noise(0.42, 0.08, 0.6, {"lp": 700.0, "dk": 40.0})
			b.tone(0.42, 0.06, 70.0, 0.7, {"a": 0.001, "d": 0.06, "s": 0.0, "r": 0.06})
		"paper":
			b = SynthBuf.make(0.3, false, false, seed)
			var tt: float = 0.0
			while tt < 0.22:
				b.noise(tt, 0.03, rng.randf_range(0.2, 0.5), {"hp": 1800.0, "lp": 7000.0, "dk": 60.0})
				tt += rng.randf_range(0.015, 0.04)
		"stamp":
			b = SynthBuf.make(0.5, false, false, seed)
			b.tone(0.0, 0.2, 75.0 + v * 8.0, 0.9, {"a": 0.0005, "d": 0.2, "s": 0.0, "r": 0.1, "dk": 12.0, "slide": -6.0, "slt": 0.15})
			b.noise(0.0, 0.18, 0.7, {"bp": 420.0, "q": 0.8, "dk": 25.0})
			b.noise(0.0, 0.01, 0.5, {"hp": 2000.0})
		"promo":
			b = SynthBuf.make(1.6, false, false, seed)
			var pn: Array = [72, 76, 79, 84, 88, 91]
			for i in pn.size():
				b.tone(i * 0.1, 0.16, SynthBuf.mtof(pn[i]), 0.45, {"w": SynthBuf.FM, "fmi": 1.4, "fmd": 6.0, "d": 0.2, "s": 0.35, "r": 0.5, "bell": 0.12})
			for m in [60, 64, 67, 72]:
				b.tone(0.6, 0.5, SynthBuf.mtof(m), 0.2, {"w": SynthBuf.SAW, "lp": 2400.0, "a": 0.02, "d": 0.3, "s": 0.6, "r": 0.4, "det": 8.0})
		"buzz":
			b = SynthBuf.make(0.5, false, false, seed)
			b.tone(0.0, 0.45, 170.0, 0.4, {"w": SynthBuf.SQ, "lp": 1500.0, "a": 0.01, "d": 0.4, "s": 0.6, "r": 0.04, "vib": 2.0, "vibf": 22.0, "vibd": 0.0})
		"thud":
			b = SynthBuf.make(0.45, false, false, seed)
			b.tone(0.0, 0.25, 68.0 - v * 6.0, 0.9, {"a": 0.001, "d": 0.25, "s": 0.0, "r": 0.1, "dk": 8.0, "slide": -7.0, "slt": 0.25})
			b.noise(0.0, 0.12, 0.4, {"lp": 380.0, "dk": 25.0})
		"glitch":
			b = SynthBuf.make(0.3, false, false, seed)
			var gt: float = 0.0
			while gt < 0.26:
				var dur: float = rng.randf_range(0.015, 0.035)
				b.tone(gt, dur, rng.randf_range(180.0, 1400.0), 0.4, {"w": SynthBuf.SQ, "duty": rng.randf_range(0.1, 0.5), "a": 0.001, "d": dur, "s": 1.0, "r": 0.003})
				gt += dur
			b.noise(0.0, 0.26, 0.15, {"hp": 3000.0})
		"glass":
			b = SynthBuf.make(0.7, false, false, seed)
			for k in 9:
				b.tone(rng.randf_range(0.0, 0.12), 0.02, rng.randf_range(2200.0, 5200.0), rng.randf_range(0.15, 0.35), {"a": 0.0005, "d": 0.02, "s": 0.3, "r": rng.randf_range(0.1, 0.4)})
			b.noise(0.0, 0.2, 0.4, {"hp": 4500.0, "dk": 18.0})
		"combo":
			b = SynthBuf.make(0.5, false, false, seed)
			b.tone(0.0, 0.06, 1318.5, 0.5, {"w": SynthBuf.FM, "fmr": 2.0, "fmi": 1.3, "fmd": 8.0, "d": 0.08, "s": 0.3, "r": 0.2})
			b.tone(0.07, 0.08, 1975.5, 0.5, {"w": SynthBuf.FM, "fmr": 2.0, "fmi": 1.3, "fmd": 8.0, "d": 0.08, "s": 0.3, "r": 0.3})
		"pop":
			b = SynthBuf.make(0.15, false, false, seed)
			b.tone(0.0, 0.06, 380.0 + v * 60.0, 0.6, {"slide": 12.0, "slt": 0.05, "a": 0.001, "d": 0.06, "s": 0.0, "r": 0.04})
		"harp":
			b = SynthBuf.make(1.8, false, false, seed)
			var hn: Array = [72, 76, 79, 84, 88]
			for i in hn.size():
				b.pluck(i * 0.07, SynthBuf.mtof(hn[i]), 0.5, {"dur": 1.4, "bright": 0.45, "decay": 0.998})
		"heart":
			b = SynthBuf.make(0.35, false, false, seed)
			b.tone(0.0, 0.05, 660.0 + v * 40.0, 0.5, {"d": 0.05, "s": 0.2, "r": 0.08})
			b.tone(0.08, 0.06, 880.0 + v * 50.0, 0.5, {"d": 0.06, "s": 0.2, "r": 0.12})
		"broken":
			b = SynthBuf.make(0.9, false, false, seed)
			for m in [55, 58, 61, 66]:
				b.tone(rng.randf_range(0.0, 0.05), 0.5, SynthBuf.mtof(m), 0.25, {"w": SynthBuf.SAW, "lp": 1400.0, "slide": -2.5, "slt": 0.6, "det": 25.0, "a": 0.005, "d": 0.3, "s": 0.5, "r": 0.25})
		"tick":
			b = SynthBuf.make(0.08, false, false, seed)
			b.wood(0.0, 0.6, 1500.0 if v == 0 else 1100.0)
		"claps":
			b = SynthBuf.make(3.2, false, false, seed)
			for k in 90:
				var ct: float = rng.randf_range(0.0, 2.6)
				var env: float = minf(1.0, ct / 0.4) * minf(1.0, (2.8 - ct) / 0.8)
				b.clap(ct, rng.randf_range(0.2, 0.45) * env, rng.randf_range(-0.8, 0.8))
			b.reverb(0.25, 0.8)
		"drum_roll":
			b = SynthBuf.make(1.4, false, false, seed)
			var rt: float = 0.0
			while rt < 1.1:
				b.noise(rt, 0.05, 0.15 + 0.35 * rt / 1.1, {"dk": 40.0, "hp": 900.0, "lp": 6000.0})
				rt += 0.032
			b.snare(1.12, 0.8)
		"boom":
			b = SynthBuf.make(1.2, false, false, seed)
			b.kick(0.0, 1.0, {"f": 45.0})
			b.crash(0.0, 0.4)
		"step_wood":
			b = SynthBuf.make(0.1, false, false, seed)
			b.tone(0.0, 0.03, rng.randf_range(120.0, 160.0), 0.8, {"a": 0.001, "d": 0.03, "s": 0.0, "r": 0.03})
			b.noise(0.0, 0.04, 0.5, {"bp": rng.randf_range(700.0, 950.0), "q": 1.5, "dk": 70.0})
		"step_carpet":
			b = SynthBuf.make(0.09, false, false, seed)
			b.noise(0.0, 0.06, 0.8, {"lp": rng.randf_range(380.0, 520.0), "a": 0.006, "dk": 50.0})
		"step_tile":
			b = SynthBuf.make(0.08, false, false, seed)
			b.noise(0.0, 0.02, 0.7, {"bp": rng.randf_range(2200.0, 3000.0), "q": 3.0, "dk": 140.0})
			b.tone(0.0, 0.015, rng.randf_range(260.0, 340.0), 0.4, {"a": 0.0005, "d": 0.015, "s": 0.0, "r": 0.02})
		"lift_ding":
			b = SynthBuf.make(1.4, false, false, seed)
			b.tone(0.0, 0.05, SynthBuf.mtof(88), 0.5, {"w": SynthBuf.FM, "fmr": 3.0, "fmi": 1.2, "fmd": 4.0, "d": 0.1, "s": 0.4, "r": 0.7})
			b.tone(0.28, 0.05, SynthBuf.mtof(84), 0.5, {"w": SynthBuf.FM, "fmr": 3.0, "fmi": 1.2, "fmd": 4.0, "d": 0.1, "s": 0.4, "r": 0.9})
		"lift_door":
			b = SynthBuf.make(0.7, false, false, seed)
			b.noise(0.0, 0.6, 0.5, {"bp": 520.0, "q": 1.0, "a": 0.15})
			b.tone(0.58, 0.04, 110.0, 0.5, {"a": 0.001, "d": 0.04, "s": 0.0, "r": 0.04})
		"bell_open":
			b = SynthBuf.make(1.6, false, false, seed)
			for k in 2:
				b.tone(k * 0.22, 0.04, SynthBuf.mtof(84 + k * 4), 0.5, {"w": SynthBuf.FM, "fmr": 3.5, "fmi": 2.0, "fmd": 3.0, "d": 0.1, "s": 0.4, "r": 1.0})
		"bell_lunch":
			b = SynthBuf.make(3.0, false, false, seed)
			var bn: Array = [79, 76, 72]
			for k in 3:
				b.tone(k * 0.45, 0.06, SynthBuf.mtof(bn[k]), 0.5, {"w": SynthBuf.FM, "fmr": 2.76, "fmi": 2.2, "fmd": 2.0, "d": 0.2, "s": 0.4, "r": 1.6})
			b.reverb(0.2)
		"bell_tarde":
			b = SynthBuf.make(2.4, false, false, seed)
			for m in [60, 65, 67, 72]:
				b.tone(0.0, 1.2, SynthBuf.mtof(m), 0.25, {"w": SynthBuf.TRI, "a": 0.15, "d": 0.4, "s": 0.6, "r": 0.9, "det": 7.0})
			b.tone(0.0, 0.05, SynthBuf.mtof(84), 0.3, {"w": SynthBuf.FM, "fmr": 3.5, "fmi": 1.5, "fmd": 3.0, "d": 0.1, "s": 0.3, "r": 1.0})
		"apito":
			b = SynthBuf.make(2.0, false, false, seed)
			for f in [740.0, 880.0, 1108.0]:
				b.tone(0.0, 1.3, f, 0.3, {"w": SynthBuf.TRI, "a": 0.12, "d": 0.2, "s": 0.85, "r": 0.4, "slide": 1.0, "slt": 0.15, "vib": 0.25, "vibf": 6.0, "vibd": 0.3})
			b.noise(0.0, 1.5, 0.12, {"bp": 1500.0, "q": 1.0, "a": 0.1})
			b.reverb(0.2)
		"printer":
			b = SynthBuf.make(1.0, false, false, seed)
			var pt: float = 0.0
			while pt < 0.85:
				b.noise(pt, 0.06, 0.5, {"bp": 1500.0 + v * 200.0, "q": 2.0, "dk": 40.0})
				b.tone(pt, 0.05, 330.0, 0.2, {"w": SynthBuf.SQ, "lp": 900.0, "d": 0.05, "s": 0.0, "r": 0.02})
				pt += 0.083
		"phone_far":
			b = SynthBuf.make(1.6, false, false, seed)
			for k in 2:
				for f2 in [440.0, 480.0]:
					b.tone(k * 0.6, 0.4, f2, 0.3, {"w": SynthBuf.SQ, "lp": 1300.0, "vib": 0.6, "vibf": 20.0, "vibd": 0.0, "a": 0.01, "s": 1.0, "r": 0.05})
		"cup":
			b = SynthBuf.make(0.6, false, false, seed)
			for k in 2 + v:
				b.tone(k * rng.randf_range(0.08, 0.14), 0.01, rng.randf_range(3000.0, 4300.0), 0.4, {"a": 0.0005, "d": 0.01, "s": 0.4, "r": 0.25})
		"oven":
			b = SynthBuf.make(1.6, false, false, seed)
			b.tone(0.0, 0.05, 80.0, 0.6, {"a": 0.001, "d": 0.05, "s": 0.0, "r": 0.08})
			b.noise(0.0, 0.08, 0.5, {"bp": 1200.0, "q": 2.0, "dk": 40.0})
			b.noise(0.1, 1.4, 0.6, {"lp": 280.0, "a": 0.5})
		"forklift":
			b = SynthBuf.make(1.2, false, false, seed)
			for k in 3:
				b.tone(k * 0.35, 0.18, 1000.0, 0.4, {"w": SynthBuf.SQ, "lp": 2500.0, "a": 0.003, "s": 1.0, "r": 0.02})
		"thunder":
			b = SynthBuf.make(3.5, false, false, seed)
			b.noise(0.0, 3.4, 1.0, {"lp": 180.0, "a": 0.08, "dk": 1.2})
			for k in 6:
				b.noise(rng.randf_range(0.0, 0.8), 0.3, rng.randf_range(0.3, 0.6), {"lp": 600.0, "dk": 8.0})
			b.reverb(0.3, 1.2)
		"car_pass":
			b = SynthBuf.make(2.6, false, false, seed)
			b.noise(0.0, 2.5, 0.6, {"lp": 520.0 + v * 80.0, "a": 1.1})
			b.tone(0.0, 2.2, 82.0 + v * 9.0, 0.35, {"w": SynthBuf.SAW, "lp": 300.0, "a": 1.0, "d": 0.2, "s": 1.0, "r": 0.4, "slide": -4.0, "slt": 2.2})
		"door_bell":
			b = SynthBuf.make(1.0, false, false, seed)
			for k in 3:
				b.tone(k * 0.09, 0.02, 2093.0 + k * 230.0, 0.35, {"w": SynthBuf.FM, "fmr": 2.4, "fmi": 1.5, "fmd": 6.0, "d": 0.05, "s": 0.3, "r": 0.5})
		"chirp":
			b = SynthBuf.make(0.3, false, false, seed)
			for k in 2 + v:
				b.tone(k * 0.07, 0.04, rng.randf_range(3200.0, 4200.0), 0.4, {"slide": rng.randf_range(-5.0, 6.0), "a": 0.004, "d": 0.03, "s": 0.4, "r": 0.02})
		# ---- loops de ambiente
		"amb_base":
			b = SynthBuf.make(6.0, false, true, seed)
			b.noise_bed(1.0, 260.0, 0.0, 0.0, 0.25, 0.3)
			b.noise_bed(0.08, 6000.0, 2500.0)
			b.tone(0.0, 6.0, 60.0, 0.03, {"a": 0.001, "s": 1.0, "r": 0.001})
		"amb_escritorio":
			b = SynthBuf.make(8.0, false, true, seed)
			b.noise_bed(1.0, 240.0, 0.0, 0.0, 0.2, 0.25)
			var kt: float = 0.0
			while kt < 8.0:
				# rajada de digitação longe
				var burst: int = rng.randi_range(4, 14)
				for i in burst:
					b.noise(kt, 0.03, rng.randf_range(0.25, 0.5), {"bp": rng.randf_range(2000.0, 3200.0), "q": 2.0, "dk": 90.0})
					kt += rng.randf_range(0.07, 0.16)
				kt += rng.randf_range(0.4, 1.6)
			b.lowpass(3500.0)
		"amb_copa":
			b = SynthBuf.make(8.0, false, true, seed)
			b.noise_bed(0.8, 300.0, 0.0, 0.0, 0.2, 0.25)
			# murmúrio: ruído na faixa da voz com sílabas
			var mt: float = 0.0
			while mt < 8.0:
				var dur: float = rng.randf_range(0.08, 0.2)
				b.noise(mt, dur, rng.randf_range(0.15, 0.4), {"bp": rng.randf_range(350.0, 900.0), "q": 4.0, "a": 0.03})
				mt += dur + rng.randf_range(0.02, 0.3)
			# cafeteira gorgolejando
			for i in 40:
				var bt: float = 2.0 + rng.randf_range(0.0, 2.5)
				b.tone(bt, 0.03, rng.randf_range(300.0, 700.0), 0.25, {"slide": 7.0, "slt": 0.03, "a": 0.003, "d": 0.03, "s": 0.0, "r": 0.02})
			b.tone(6.3, 0.01, 3600.0, 0.15, {"a": 0.0005, "d": 0.01, "s": 0.4, "r": 0.2})
			b.tone(6.45, 0.01, 4100.0, 0.12, {"a": 0.0005, "d": 0.01, "s": 0.4, "r": 0.2})
		"amb_servidores":
			b = SynthBuf.make(6.0, false, true, seed)
			b.noise_bed(0.6, 2200.0, 300.0, 0.0, 0.08, 0.5)
			b.tone(0.0, 6.0, 120.0, 0.08, {"a": 0.001, "s": 1.0, "r": 0.001})
			b.tone(0.0, 6.0, 240.0, 0.03, {"a": 0.001, "s": 1.0, "r": 0.001})
			b.tone(0.0, 6.0, 1500.0, 0.004, {"a": 0.001, "s": 1.0, "r": 0.001})
		"amb_padaria":
			b = SynthBuf.make(8.0, false, true, seed)
			b.noise_bed(1.0, 200.0, 0.0, 0.0, 0.3, 0.25)
			var ct2: float = 0.5
			while ct2 < 8.0:
				b.tone(ct2, 0.01, rng.randf_range(1500.0, 2400.0), 0.08, {"a": 0.0005, "d": 0.01, "s": 0.4, "r": 0.15})
				ct2 += rng.randf_range(0.8, 2.2)
			var mt2: float = 0.0
			while mt2 < 8.0:
				var d2: float = rng.randf_range(0.08, 0.2)
				b.noise(mt2, d2, rng.randf_range(0.08, 0.2), {"bp": rng.randf_range(350.0, 900.0), "q": 4.0, "a": 0.03})
				mt2 += d2 + rng.randf_range(0.1, 0.5)
		"amb_rua":
			b = SynthBuf.make(8.0, false, true, seed)
			b.noise_bed(1.0, 280.0, 0.0, 0.0, 0.45, 0.25)
			b.noise(1.0, 3.0, 0.5, {"lp": 600.0, "a": 1.4})
			b.noise(5.0, 2.6, 0.35, {"lp": 450.0, "a": 1.2})
			for i in 3:
				var ct3: float = rng.randf_range(0.0, 7.5)
				for k in 3:
					b.tone(ct3 + k * 0.07, 0.04, rng.randf_range(3200.0, 4200.0), 0.05, {"slide": 4.0, "a": 0.004, "d": 0.03, "s": 0.4, "r": 0.02})
		"amb_deposito":
			b = SynthBuf.make(8.0, false, true, seed)
			b.noise_bed(1.0, 160.0, 0.0, 0.0, 0.3, 0.25)
			b.tone(0.0, 8.0, 50.0, 0.04, {"a": 0.001, "s": 1.0, "r": 0.001})
			b.noise(3.0, 0.2, 0.2, {"bp": 700.0, "q": 2.0, "dk": 15.0})
			b.reverb(0.4, 1.4)
		"amb_chuva":
			b = SynthBuf.make(6.0, false, true, seed)
			b.noise_bed(1.0, 6500.0, 1200.0, 0.0, 0.15, 0.5)
			b.noise_bed(0.6, 300.0)
			for i in 260:
				b.tone(rng.randf_range(0.0, 6.0), 0.004, rng.randf_range(1800.0, 4200.0), rng.randf_range(0.02, 0.07), {"a": 0.0005, "d": 0.004, "s": 0.3, "r": 0.03})
		"amb_casa":
			b = SynthBuf.make(8.0, false, true, seed)
			b.noise_bed(0.6, 180.0)
			b.tone(0.0, 8.0, 100.0, 0.02, {"a": 0.001, "s": 1.0, "r": 0.001})
			for k in 8:
				b.wood(float(k) + 0.0, 0.05, 2400.0 if k % 2 == 0 else 2000.0)
		"lift_motor":
			b = SynthBuf.make(2.0, false, true, seed)
			b.tone(0.0, 2.0, 60.0, 0.4, {"w": SynthBuf.SAW, "lp": 280.0, "a": 0.001, "s": 1.0, "r": 0.001})
			b.tone(0.0, 2.0, 120.0, 0.2, {"a": 0.001, "s": 1.0, "r": 0.001})
			b.noise_bed(0.5, 420.0, 80.0, 0.0, 0.2, 2.0)
		_:
			return null
	return b


# ---------------------------------------------------------------- vozes de "bichinho"

const VOWELS: Array = [[800.0, 1250.0], [450.0, 1900.0], [300.0, 2300.0], [500.0, 900.0], [330.0, 800.0], [260.0, 1100.0]]


## Parâmetros de voz pela ficha: idade, mulher/homem e o jeito (trait).
static func voice_params(pid: String, pd: Dictionary) -> Dictionary:
	var h: int = absi(hash(pid))
	var fem: bool = bool(pd.get("fem", false))
	var age: int = int(pd.get("age", 30))
	var f0: float = (225.0 + float(h % 70)) if fem else (118.0 + float(h % 45))
	if age >= 55:
		f0 *= 0.86
	elif age <= 24:
		f0 *= 1.12
	var p: Dictionary = {"f0": f0, "len": 0.085, "w": SynthBuf.SQ, "duty": 0.35, "vib": 0.0, "dk": 0.0, "fs": 1.15 if fem else 1.0, "jit": 0.0, "rise": 0.0}
	match str(pd.get("trait", "")):
		"festeiro", "piadista":
			p["vib"] = 0.8
			p["rise"] = 2.0
			p["len"] = 0.08
		"focado", "perfeccionista":
			p["w"] = SynthBuf.TRI
			p["dk"] = 18.0
			p["len"] = 0.07
		"ansioso":
			p["f0"] = f0 * 1.08
			p["len"] = 0.06
			p["jit"] = 1.5
		"mentor":
			p["w"] = SynthBuf.TRI
			p["len"] = 0.11
			p["fs"] = float(p["fs"]) * 0.92
		"cafeinado":
			p["len"] = 0.058
			p["duty"] = 0.25
			p["rise"] = 1.0
		"fofoqueiro":
			p["jit"] = 2.5
			p["duty"] = 0.3
	if age >= 55:
		p["len"] = float(p["len"]) * 1.25
	return p


## Uma sílaba (vogal 0..5) com fonte em pulso/triângulo, 2 formantes e ataque de consoante.
static func syllable(p: Dictionary, vi: int, seed: int) -> SynthBuf:
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = seed
	var ln: float = float(p["len"])
	var b: SynthBuf = SynthBuf.make(ln + 0.05, false, false, seed)
	var f0: float = float(p["f0"]) * pow(2.0, rng.randf_range(-1.0, 1.0) * float(p["jit"]) / 12.0)
	var fv: Array = VOWELS[vi % VOWELS.size()]
	var fs: float = float(p["fs"]) * 1.2
	var c1: Array = b._bp_coef(float(fv[0]) * fs, 5.0)
	var c2: Array = b._bp_coef(float(fv[1]) * fs, 7.0)
	var w: int = int(p["w"])
	var duty: float = float(p["duty"])
	var vib: float = float(p["vib"])
	var dk: float = float(p["dk"])
	var rise: float = float(p["rise"])
	var inv: float = 1.0 / b.rate
	var ph: float = 0.0
	var s1: Array = [0.0, 0.0, 0.0, 0.0]
	var s2: Array = [0.0, 0.0, 0.0, 0.0]
	var total: int = int((ln + 0.03) * b.rate)
	var y: float = 0.0
	for k in mini(total, b.n):
		var t: float = k * inv
		var e: float = minf(1.0, t / 0.006)
		if t > ln:
			e *= maxf(0.0, 1.0 - (t - ln) / 0.03)
		if dk > 0.0:
			e *= exp(-t * dk)
		var f: float = f0 * pow(2.0, rise * t / ln / 12.0)
		if vib > 0.0:
			f *= 1.0 + 0.04 * vib * sin(TAU * 18.0 * t)
		ph += f * inv
		ph -= floorf(ph)
		var src: float = (1.0 if ph < duty else -1.0) if w == SynthBuf.SQ else 4.0 * absf(ph - 0.5) - 1.0
		var o1: float = float(c1[0]) * src + float(c1[2]) * float(s1[1]) - float(c1[3]) * float(s1[2]) - float(c1[4]) * float(s1[3])
		s1[1] = s1[0]
		s1[0] = src
		s1[3] = s1[2]
		s1[2] = o1
		var o2: float = float(c2[0]) * src + float(c2[2]) * float(s2[1]) - float(c2[3]) * float(s2[2]) - float(c2[4]) * float(s2[3])
		s2[1] = s2[0]
		s2[0] = src
		s2[3] = s2[2]
		s2[2] = o2
		y += 0.25 * (src - y)
		var v: float = o1 * 1.0 + o2 * 0.6 + y * (0.25 if vi == 5 else 0.12)
		b.L[k] += v * e
	if vi != 5 and rng.randf() < 0.5:
		b.noise(0.0, 0.012, 0.25, {"hp": 2500.0, "dk": 200.0})
	b.remove_dc()
	b.normalize(0.5)
	return b
