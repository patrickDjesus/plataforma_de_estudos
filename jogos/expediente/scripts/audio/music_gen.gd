class_name MusicGen
extends RefCounted
## Compositor: monta cada clima da música em 8 compassos (duas frases de 4) e devolve as faixas
## separadas (harmonia, ritmo, melodia, tique, pulso) para tocar juntas em loop. A melodia sai da
## semente do dia: cada dia tem a sua, mas é a mesma se recarregar. Roda em thread.

const STEMS: Array = ["harmonia", "ritmo", "melodia", "tique", "pulso"]
const ALIAS: Dictionary = {"calmo": "manha", "foco": "tarde", "tenso": "fim", "festa": "almoco", "casa": "noite",
	"lofi": "manha", "bossa": "almoco", "tarde": "tarde", "manha": "manha", "almoco": "almoco", "fim": "fim",
	"noite": "noite", "rua": "rua", "titulo": "titulo"}

## acorde = [raiz (MIDI), voicing (MIDI), tempos]
const MOODS: Dictionary = {
	"manha": {"bpm": 76.0, "swing": 0.6, "style": "lofi", "scale": [5, 7, 9, 0, 2], "lo": 65, "hi": 81, "dens": 0.45, "prog": [
		[[41, [53, 57, 60, 64], 4]], [[38, [53, 57, 60, 62], 4]], [[43, [53, 58, 62, 65], 4]], [[36, [52, 58, 62, 67], 4]],
		[[41, [53, 57, 60, 64], 4]], [[45, [52, 55, 60, 64], 4]], [[46, [53, 57, 58, 62], 4]], [[36, [53, 58, 60, 67], 2], [36, [52, 58, 60, 67], 2]]]},
	"almoco": {"bpm": 124.0, "swing": 0.5, "style": "bossa", "scale": [0, 2, 4, 7, 9, 11], "lo": 67, "hi": 84, "dens": 0.5, "prog": [
		[[38, [53, 57, 60, 64], 4]], [[43, [53, 59, 64, 67], 4]], [[36, [52, 55, 59, 62], 4]], [[45, [55, 58, 61, 64], 4]],
		[[38, [53, 57, 60, 64], 4]], [[43, [53, 59, 64, 67], 4]], [[40, [55, 59, 62, 64], 2], [45, [55, 58, 61, 64], 2]], [[38, [53, 57, 60, 64], 2], [43, [53, 59, 62, 65], 2]]]},
	"tarde": {"bpm": 90.0, "swing": 0.52, "style": "foco", "scale": [9, 0, 2, 4, 7], "lo": 64, "hi": 81, "dens": 0.55, "prog": [
		[[45, [55, 59, 60, 64], 4]], [[41, [53, 57, 60, 64], 4]], [[36, [55, 59, 60, 64], 4]], [[43, [55, 59, 62, 64], 4]],
		[[45, [55, 59, 60, 64], 4]], [[41, [53, 57, 60, 64], 4]], [[38, [53, 57, 60, 64], 4]], [[40, [56, 59, 62, 64], 4]]]},
	"fim": {"bpm": 104.0, "swing": 0.5, "style": "tenso", "scale": [2, 4, 5, 7, 9, 10, 1], "lo": 62, "hi": 79, "dens": 0.6, "prog": [
		[[38, [53, 57, 62, 65], 4]], [[46, [53, 58, 62, 65], 4]], [[43, [55, 58, 62, 67], 4]], [[45, [55, 61, 64, 67], 4]],
		[[38, [53, 57, 62, 65], 4]], [[46, [53, 58, 62, 65], 4]], [[43, [55, 58, 62, 67], 2], [40, [55, 58, 61, 64], 2]], [[45, [55, 61, 64, 67], 4]]]},
	"noite": {"bpm": 66.0, "swing": 0.55, "style": "calmo", "scale": [3, 5, 7, 10, 0], "lo": 70, "hi": 87, "dens": 0.3, "prog": [
		[[39, [55, 58, 62, 63], 4]], [[36, [51, 55, 58, 62], 4]], [[44, [51, 55, 56, 60], 4]], [[46, [53, 58, 63, 65], 4]],
		[[39, [55, 58, 62, 63], 4]], [[36, [51, 55, 58, 62], 4]], [[44, [51, 55, 56, 60], 4]], [[46, [53, 56, 62, 65], 4]]]},
	"rua": {"bpm": 98.0, "swing": 0.54, "style": "rua", "scale": [7, 9, 11, 2, 4, 5], "lo": 67, "hi": 86, "dens": 0.5, "prog": [
		[[43, [53, 59, 62, 67], 4]], [[36, [52, 58, 62, 67], 4]], [[43, [53, 59, 62, 67], 4]], [[38, [54, 60, 64, 69], 4]],
		[[43, [53, 59, 62, 67], 4]], [[36, [52, 58, 62, 67], 4]], [[45, [55, 60, 64, 67], 4]], [[38, [54, 60, 62, 66], 4]]]},
	"titulo": {"bpm": 84.0, "swing": 0.56, "style": "lofi", "scale": [0, 2, 4, 7, 9], "lo": 67, "hi": 84, "dens": 0.5, "fixed": true, "prog": [
		[[36, [55, 59, 60, 64], 4]], [[45, [55, 60, 64, 67], 4]], [[41, [53, 57, 60, 64], 4]], [[43, [55, 59, 62, 67], 4]],
		[[36, [55, 59, 60, 64], 4]], [[45, [55, 60, 64, 67], 4]], [[41, [53, 57, 60, 64], 4]], [[43, [53, 60, 62, 67], 2], [43, [53, 59, 62, 67], 2]]]},
}

## o motivo do jogo (título e promoção): [compasso, colcheia, duração em colcheias, nota]
const MOTIF: Array = [[0, 0, 2, 76], [0, 2, 2, 79], [0, 4, 2, 81], [0, 6, 2, 79], [1, 0, 3, 76], [1, 4, 2, 74], [1, 6, 2, 72],
	[2, 0, 2, 69], [2, 2, 2, 72], [2, 4, 4, 77], [3, 0, 3, 74], [3, 4, 4, 71],
	[4, 0, 2, 76], [4, 2, 2, 79], [4, 4, 2, 81], [4, 6, 2, 79], [5, 0, 3, 76], [5, 4, 2, 79], [5, 6, 2, 76],
	[6, 0, 2, 77], [6, 2, 2, 76], [6, 4, 2, 74], [6, 6, 2, 72], [7, 0, 4, 74], [7, 4, 4, 79]]


static func resolve(mood: String) -> String:
	return str(ALIAS.get(mood, "manha"))


## Gera o clima inteiro. Devolve {bpm, bar (s), secs, stems: {nome: SynthBuf}}.
static func render(mood_in: String, day_seed: int) -> Dictionary:
	var mood: String = resolve(mood_in)
	var sp: Dictionary = MOODS[mood]
	var bpm: float = float(sp["bpm"])
	var beat: float = 60.0 / bpm
	var bars: int = (sp["prog"] as Array).size()
	var secs: float = beat * 4.0 * bars
	var seed: int = hash(mood) + (0 if bool(sp.get("fixed", false)) else day_seed * 31)
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = seed
	var st: Dictionary = {}
	for nm in STEMS:
		st[nm] = SynthBuf.make(secs, true, true, seed + hash(nm))
	var ctx: Dictionary = {"beat": beat, "swing": float(sp["swing"]), "bars": bars, "prog": sp["prog"], "rng": rng}
	match str(sp["style"]):
		"lofi":
			_lofi(st, ctx)
		"bossa":
			_bossa(st, ctx)
		"foco":
			_foco(st, ctx)
		"tenso":
			_tenso(st, ctx)
		"calmo":
			_calmo(st, ctx)
		"rua":
			_rua(st, ctx)
	var notes: Array = _melody_notes(sp, ctx)
	_play_melody(st["melodia"], notes, str(sp["style"]), ctx)
	_tension(st, ctx)
	(st["harmonia"] as SynthBuf).reverb(0.16, 1.0, 0.4)
	(st["melodia"] as SynthBuf).reverb(0.22, 1.1, 0.35)
	for nm in STEMS:
		(st[nm] as SynthBuf).remove_dc()
	# nível: a soma de tudo (tensão no máximo) fica em -2 dBFS de pico
	var sum: SynthBuf = SynthBuf.make(secs, true, true)
	for nm in STEMS:
		sum.add(st[nm])
	var pk: float = sum.peak()
	var k: float = 0.79 / maxf(pk, 0.0001)
	for nm in STEMS:
		(st[nm] as SynthBuf).gain(k)
	return {"mood": mood, "bpm": bpm, "bar": beat * 4.0, "secs": secs, "stems": st}


# ---------------------------------------------------------------- tempo

static func _t(ctx: Dictionary, bar: int, beat_pos: float) -> float:
	# colcheia do contratempo atrasa pelo swing
	var b: float = float(ctx["beat"])
	var whole: float = floorf(beat_pos)
	var frac: float = beat_pos - whole
	if absf(frac - 0.5) < 0.01:
		frac = float(ctx["swing"])
	return (bar * 4.0 + whole + frac) * b


static func _chords_of(ctx: Dictionary, bar: int) -> Array:
	# [[início em tempos, duração, raiz, voicing]]
	var out: Array = []
	var pos: float = 0.0
	for c in (ctx["prog"] as Array)[bar]:
		out.append([pos, float(c[2]), int(c[0]), c[1]])
		pos += float(c[2])
	return out


static func _chord_at(ctx: Dictionary, bar: int, beat_pos: float) -> Array:
	var cs: Array = _chords_of(ctx, bar)
	for c in cs:
		if beat_pos >= float(c[0]) and beat_pos < float(c[0]) + float(c[1]):
			return c
	return cs[0]


# ---------------------------------------------------------------- estilos

const EP: Dictionary = {"w": SynthBuf.FM, "fmi": 1.5, "fmd": 2.8, "bell": 0.07, "a": 0.003, "d": 0.7, "s": 0.35, "r": 0.4, "lp": 2600.0}


static func _crackle(h: SynthBuf, rng: RandomNumberGenerator) -> void:
	h.noise_bed(0.006, 7000.0, 3000.0)
	var n: int = int(h.secs() * 7.0)
	for i in n:
		h.noise(rng.randf_range(0.0, h.secs()), 0.002, rng.randf_range(0.01, 0.04), {"hp": 1500.0})


static func _lofi(st: Dictionary, ctx: Dictionary) -> void:
	var h: SynthBuf = st["harmonia"]
	var r: SynthBuf = st["ritmo"]
	var rng: RandomNumberGenerator = ctx["rng"]
	var beat: float = float(ctx["beat"])
	for bar in int(ctx["bars"]):
		for c in _chords_of(ctx, bar):
			var t0: float = _t(ctx, bar, float(c[0]))
			var dur: float = float(c[1]) * beat
			var vo: Array = c[3]
			for i in vo.size():
				var o: Dictionary = EP.duplicate()
				o["pan"] = -0.35 + 0.7 * i / maxf(1.0, vo.size() - 1)
				h.tone(t0 + i * 0.014, dur * 0.92, SynthBuf.mtof(vo[i]), 0.16, o)
				h.tone(t0, dur, SynthBuf.mtof(vo[i]), 0.035, {"a": 0.6, "d": 0.2, "s": 0.8, "r": 0.8, "det": 9.0, "pan": o["pan"] * -1.0})
			if bar % 2 == 1 and float(c[1]) >= 4.0:
				for i in vo.size():
					h.tone(_t(ctx, bar, 2.5) + i * 0.01, beat * 0.8, SynthBuf.mtof(vo[i]), 0.08, EP)
			# baixo
			var root: float = SynthBuf.mtof(int(c[2]))
			var bo: Dictionary = {"w": SynthBuf.TRI, "lp": 650.0, "a": 0.008, "d": 0.3, "s": 0.6, "r": 0.1}
			h.tone(t0, beat * 1.4, root, 0.42, bo)
			if float(c[1]) >= 4.0:
				h.tone(_t(ctx, bar, float(c[0]) + 2.5), beat * 0.9, root * 1.4983, 0.34, bo)
				h.tone(_t(ctx, bar, float(c[0]) + 3.5), beat * 0.4, root * 2.0, 0.26, bo)
		# bateria preguiçosa
		r.kick(_t(ctx, bar, 0.0), 0.55)
		r.kick(_t(ctx, bar, 2.5), 0.45)
		if bar % 2 == 1:
			r.kick(_t(ctx, bar, 1.5), 0.3)
		r.snare(_t(ctx, bar, 1.0), 0.32, {"lp": 3200.0})
		r.snare(_t(ctx, bar, 3.0) + 0.012, 0.32, {"lp": 3200.0})
		for e in 8:
			r.hat(_t(ctx, bar, e * 0.5), 0.1 if e % 2 == 0 else 0.065, false, 0.3, 6500.0)
		if bar == int(ctx["bars"]) - 1:
			r.brush(_t(ctx, bar, 3.5), 0.2)
	_crackle(h, rng)


static func _bossa(st: Dictionary, ctx: Dictionary) -> void:
	var h: SynthBuf = st["harmonia"]
	var r: SynthBuf = st["ritmo"]
	var beat: float = float(ctx["beat"])
	for bar in int(ctx["bars"]):
		for c in _chords_of(ctx, bar):
			var root: int = int(c[2])
			var vo: Array = c[3]
			var cs: float = float(c[0])
			# polegar: raiz e quinta
			h.pluck(_t(ctx, bar, cs), SynthBuf.mtof(root + 12), 0.42, {"dur": beat * 1.8, "bright": 0.35, "decay": 0.997, "pan": -0.1})
			if float(c[1]) >= 4.0:
				h.pluck(_t(ctx, bar, cs + 2.0), SynthBuf.mtof(root + 19), 0.36, {"dur": beat * 1.8, "bright": 0.35, "decay": 0.997, "pan": -0.1})
			h.tone(_t(ctx, bar, cs), beat * float(c[1]) * 0.9, SynthBuf.mtof(root), 0.18, {"lp": 400.0, "a": 0.01, "d": 0.4, "s": 0.5, "r": 0.15})
			# dedos: acorde sincopado
			var hits: Array = [0.0, 1.5, 2.5] if bar % 2 == 0 else [1.0, 2.0, 3.5]
			for hb in hits:
				if hb >= cs and hb < cs + float(c[1]):
					for i in vo.size():
						h.pluck(_t(ctx, bar, hb) + i * 0.007, SynthBuf.mtof(vo[i]), 0.16, {"dur": beat * 1.2, "bright": 0.45, "decay": 0.995, "pan": 0.15 + 0.06 * i})
		var clave: Array = [0.0, 1.5, 3.0] if bar % 2 == 0 else [1.0, 2.5]
		for cb in clave:
			r.rim(_t(ctx, bar, cb), 0.22)
		for e in 8:
			r.shaker(_t(ctx, bar, e * 0.5), 0.1 if e % 2 == 1 else 0.06)
		for kb in [0.0, 1.5, 2.0, 3.5]:
			r.kick(_t(ctx, bar, kb), 0.3 if kb == 0.0 or kb == 2.0 else 0.18)
		r.brush(_t(ctx, bar, 1.0), 0.06)
		r.brush(_t(ctx, bar, 3.0), 0.06)


static func _foco(st: Dictionary, ctx: Dictionary) -> void:
	var h: SynthBuf = st["harmonia"]
	var r: SynthBuf = st["ritmo"]
	var beat: float = float(ctx["beat"])
	for bar in int(ctx["bars"]):
		for c in _chords_of(ctx, bar):
			var vo: Array = c[3]
			var t0: float = _t(ctx, bar, float(c[0]))
			for m in vo:
				h.tone(t0, beat * float(c[1]), SynthBuf.mtof(m), 0.045, {"w": SynthBuf.SAW, "det": 11.0, "lp": 1300.0, "a": 0.25, "d": 0.3, "s": 0.8, "r": 0.4})
			# arpejo em semicolcheias
			var arp: Array = [vo[0], vo[1], vo[2], vo[3], vo[2] + 12, vo[3], vo[2], vo[1]]
			for s in int(float(c[1]) * 4.0):
				var tt: float = t0 + s * beat * 0.25
				h.tone(tt, beat * 0.2, SynthBuf.mtof(int(arp[s % arp.size()]) + 12), 0.085, {"w": SynthBuf.SAW, "lp": 700.0, "lpe": 2600.0, "lpk": 30.0, "a": 0.002, "d": 0.12, "s": 0.0, "r": 0.06, "pan": -0.4 if s % 2 == 0 else 0.4})
			var root: float = SynthBuf.mtof(int(c[2]))
			for e in int(float(c[1]) * 2.0):
				h.tone(t0 + e * beat * 0.5, beat * 0.4, root * (2.0 if e % 2 == 1 else 1.0), 0.32, {"w": SynthBuf.TRI, "lp": 700.0, "a": 0.004, "d": 0.15, "s": 0.5, "r": 0.05})
		r.kick(_t(ctx, bar, 0.0), 0.55)
		r.kick(_t(ctx, bar, 2.0), 0.5)
		r.kick(_t(ctx, bar, 2.75), 0.3)
		r.snare(_t(ctx, bar, 1.0), 0.36)
		r.snare(_t(ctx, bar, 3.0), 0.36)
		for e in 8:
			r.hat(_t(ctx, bar, e * 0.5), 0.09 if e % 2 == 0 else 0.06)
		r.hat(_t(ctx, bar, 3.5), 0.06, true)


static func _tenso(st: Dictionary, ctx: Dictionary) -> void:
	var h: SynthBuf = st["harmonia"]
	var r: SynthBuf = st["ritmo"]
	var beat: float = float(ctx["beat"])
	var bars: int = int(ctx["bars"])
	for bar in bars:
		for c in _chords_of(ctx, bar):
			var vo: Array = c[3]
			var t0: float = _t(ctx, bar, float(c[0]))
			for i in vo.size():
				h.tone(t0, beat * float(c[1]), SynthBuf.mtof(vo[i]), 0.05, {"w": SynthBuf.SAW, "det": 14.0, "lp": 1500.0, "a": 0.35, "d": 0.3, "s": 0.85, "r": 0.5, "pan": -0.4 + 0.27 * i})
			var root: float = SynthBuf.mtof(int(c[2]))
			for e in int(float(c[1]) * 2.0):
				h.tone(t0 + e * beat * 0.5, beat * 0.42, root * (2.0 if e % 4 == 3 else 1.0), 0.3, {"w": SynthBuf.SAW, "lp": 360.0, "lpe": 500.0, "a": 0.003, "d": 0.12, "s": 0.6, "r": 0.04})
		for b in 4:
			r.kick(_t(ctx, bar, float(b)), 0.5)
		r.snare(_t(ctx, bar, 1.0), 0.32)
		r.snare(_t(ctx, bar, 3.0), 0.32)
		for s in 16:
			r.hat(bar * 4.0 * beat + s * beat * 0.25, 0.07 if s % 4 == 2 else 0.04)
		if bar == bars - 1 or bar == 3:
			for k in 4:
				r.tom(_t(ctx, bar, 3.0 + k * 0.25), 0.35, 160.0 - k * 22.0, -0.3 + k * 0.2)


static func _calmo(st: Dictionary, ctx: Dictionary) -> void:
	var h: SynthBuf = st["harmonia"]
	var r: SynthBuf = st["ritmo"]
	var beat: float = float(ctx["beat"])
	for bar in int(ctx["bars"]):
		for c in _chords_of(ctx, bar):
			var vo: Array = c[3]
			var t0: float = _t(ctx, bar, float(c[0]))
			for m in vo:
				h.tone(t0, beat * float(c[1]), SynthBuf.mtof(m), 0.05, {"det": 7.0, "a": 1.0, "d": 0.5, "s": 0.8, "r": 1.4, "w": SynthBuf.TRI, "lp": 1200.0})
			for q in int(float(c[1])):
				var o: Dictionary = EP.duplicate()
				o["pan"] = -0.3 + 0.2 * q
				h.tone(t0 + q * beat, beat * 0.9, SynthBuf.mtof(int(vo[q % vo.size()]) + 12), 0.1, o)
			h.tone(t0, beat * float(c[1]) * 0.95, SynthBuf.mtof(int(c[2])), 0.3, {"a": 0.05, "d": 0.5, "s": 0.7, "r": 0.6})
		r.shaker(_t(ctx, bar, 1.0), 0.05)
		r.shaker(_t(ctx, bar, 3.0), 0.05)
		r.kick(_t(ctx, bar, 0.0), 0.16)


static func _rua(st: Dictionary, ctx: Dictionary) -> void:
	var h: SynthBuf = st["harmonia"]
	var r: SynthBuf = st["ritmo"]
	var beat: float = float(ctx["beat"])
	var bass16: Array = [[0, 0], [3, 12], [6, 7], [8, 0], [10, 10], [14, 12]]
	for bar in int(ctx["bars"]):
		for c in _chords_of(ctx, bar):
			var vo: Array = c[3]
			var t0: float = _t(ctx, bar, float(c[0]))
			for e in int(float(c[1])):
				for i in vo.size():
					h.pluck(_t(ctx, bar, float(c[0]) + e + 0.5) + i * 0.005, SynthBuf.mtof(vo[i]), 0.13, {"dur": beat * 0.35, "bright": 0.6, "decay": 0.985, "pan": 0.3})
			for bs in bass16:
				if float(bs[0]) / 4.0 < float(c[1]):
					h.tone(t0 + float(bs[0]) * beat * 0.25, beat * 0.22, SynthBuf.mtof(int(c[2]) + int(bs[1])), 0.34, {"w": SynthBuf.TRI, "lp": 800.0, "lpe": 900.0, "a": 0.003, "d": 0.1, "s": 0.5, "r": 0.04})
		r.kick(_t(ctx, bar, 0.0), 0.5)
		r.kick(_t(ctx, bar, 1.5), 0.35)
		r.kick(_t(ctx, bar, 2.5), 0.4)
		r.snare(_t(ctx, bar, 1.0), 0.34)
		r.snare(_t(ctx, bar, 3.0), 0.34)
		r.snare(_t(ctx, bar, 3.75), 0.08)
		for s in 16:
			r.hat(bar * 4.0 * beat + s * beat * 0.25, 0.08 if s % 2 == 0 else 0.045, false, 0.35)


# ---------------------------------------------------------------- melodia

const CELLS_SPARSE: Array = [[[0, 3], [4, 4]], [[2, 2], [4, 2], [6, 2]], [[0, 2], [3, 1], [4, 4]], [], [[0, 6]], [[1, 1], [2, 2], [5, 3]], [[4, 4]]]
const CELLS_MED: Array = [[[0, 1], [1, 1], [2, 2], [4, 1], [5, 1], [6, 2]], [[0, 2], [2, 1], [3, 3], [6, 2]], [[0, 3], [3, 1], [4, 2], [6, 2]],
	[[1, 1], [2, 1], [3, 1], [4, 4]], [[0, 2], [2, 2], [4, 3]], [[0, 1], [2, 1], [3, 2], [5, 3]]]


static func _melody_notes(sp: Dictionary, ctx: Dictionary) -> Array:
	if bool(sp.get("fixed", false)):
		return MOTIF.duplicate(true)
	var rng: RandomNumberGenerator = ctx["rng"]
	var pool: Array = []
	for m in range(int(sp["lo"]), int(sp["hi"]) + 1):
		if (sp["scale"] as Array).has(m % 12):
			pool.append(m)
	var dens: float = float(sp["dens"])
	var out: Array = []
	var cur: int = pool.size() / 2
	for bar in 4:
		var cells: Array = CELLS_MED if rng.randf() < dens else CELLS_SPARSE
		var cell: Array = cells[rng.randi() % cells.size()]
		if bar == 0 and cell.is_empty():
			cell = CELLS_SPARSE[0]
		for nt in cell:
			var slot: int = int(nt[0])
			if slot % 4 == 0:
				# tempo forte: nota do acorde mais perto
				var ch: Array = _chord_at(ctx, bar, slot / 2.0)
				var pcs: Array = []
				for m in ch[3]:
					pcs.append(int(m) % 12)
				var best: int = cur
				var bd: int = 99
				for j in pool.size():
					if pcs.has(int(pool[j]) % 12):
						var dd: int = absi(j - cur) + rng.randi_range(0, 1)
						if dd < bd:
							bd = dd
							best = j
				cur = best
			else:
				var step: int = 1 if rng.randf() < 0.7 else 2
				cur += step if rng.randf() < 0.5 else -step
			cur = clampi(cur, 0, pool.size() - 1)
			out.append([bar, slot, int(nt[1]), int(pool[cur])])
	# frase B: repete a A com variação e resolve no fim
	var b_part: Array = []
	for nt in out:
		var nn: Array = nt.duplicate()
		nn[0] = int(nt[0]) + 4
		if rng.randf() < 0.35:
			var j: int = pool.find(int(nt[3]))
			if j >= 0:
				nn[3] = int(pool[clampi(j + (1 if rng.randf() < 0.5 else -1), 0, pool.size() - 1)])
		b_part.append(nn)
	if not b_part.is_empty():
		var last: Array = b_part[b_part.size() - 1]
		if int(last[0]) == 7:
			var ch2: Array = _chord_at(ctx, 7, float(last[1]) / 2.0)
			var target: int = int(last[3])
			var bd2: int = 99
			for m in pool:
				if int(m) % 12 == int(ch2[2]) % 12 and absi(int(m) - int(last[3])) < bd2:
					bd2 = absi(int(m) - int(last[3]))
					target = int(m)
			last[3] = target
	return out + b_part


static func _play_melody(m: SynthBuf, notes: Array, style: String, ctx: Dictionary) -> void:
	var beat: float = float(ctx["beat"])
	var o: Dictionary
	var amp: float = 0.2
	match style:
		"lofi":
			o = {"w": SynthBuf.TRI, "lp": 2200.0, "vib": 0.18, "vibf": 5.0, "a": 0.03, "d": 0.2, "s": 0.6, "r": 0.18, "pan": 0.12}
			amp = 0.4
		"bossa":
			o = {"w": SynthBuf.SINE, "bell": 0.25, "vib": 0.08, "vibf": 5.0, "vibd": 0.05, "a": 0.004, "d": 0.6, "s": 0.25, "r": 0.4, "pan": 0.2}
			amp = 0.24
		"foco":
			o = {"w": SynthBuf.SQ, "duty": 0.3, "lp": 2000.0, "vib": 0.15, "a": 0.01, "d": 0.2, "s": 0.55, "r": 0.12, "pan": -0.1}
			amp = 0.22
		"tenso":
			o = {"w": SynthBuf.FM, "fmi": 1.8, "fmd": 1.2, "lp": 2600.0, "vib": 0.12, "a": 0.03, "d": 0.2, "s": 0.7, "r": 0.15, "pan": 0.1}
			amp = 0.3
		"calmo":
			o = {"w": SynthBuf.SINE, "bell": 0.3, "a": 0.003, "d": 0.9, "s": 0.2, "r": 0.6, "pan": 0.15}
			amp = 0.2
		_:
			o = {"w": SynthBuf.SINE, "vib": 0.3, "vibf": 6.0, "a": 0.03, "d": 0.1, "s": 0.8, "r": 0.1, "pan": 0.1}
			amp = 0.3
	for nt in notes:
		var t0: float = _t(ctx, int(nt[0]), float(nt[1]) / 2.0)
		var dur: float = float(nt[2]) * beat * 0.5 * 0.9
		m.tone(t0, dur, SynthBuf.mtof(int(nt[3])), amp, o)


# ---------------------------------------------------------------- tensão do prazo

static func _tension(st: Dictionary, ctx: Dictionary) -> void:
	var tq: SynthBuf = st["tique"]
	var pu: SynthBuf = st["pulso"]
	var beat: float = float(ctx["beat"])
	for bar in int(ctx["bars"]):
		for b in 4:
			tq.wood(bar * 4.0 * beat + b * beat, 0.32, 1500.0 if b % 2 == 0 else 1100.0, -0.2 if b % 2 == 0 else 0.2)
		for s in 16:
			tq.hat(bar * 4.0 * beat + s * beat * 0.25, 0.08 if s % 2 == 0 else 0.05, false, -0.3, 9000.0)
		var root: float = SynthBuf.mtof(int(_chords_of(ctx, bar)[0][2]))
		for e in 8:
			tq.tone(bar * 4.0 * beat + e * beat * 0.5, beat * 0.3, root * (2.0 if e % 2 == 1 else 1.0), 0.16, {"w": SynthBuf.SAW, "lp": 500.0, "a": 0.002, "d": 0.1, "s": 0.4, "r": 0.03})
		# coração: tum-tum a cada 2 tempos
		for b2 in [0.0, 2.0]:
			var t0: float = bar * 4.0 * beat + b2 * beat
			pu.kick(t0, 0.7, {"f": 46.0})
			pu.kick(t0 + beat * 0.3, 0.45, {"f": 42.0})


# ---------------------------------------------------------------- vinhetas (uma vez só)

static func sting(name: String) -> SynthBuf:
	var b: SynthBuf
	var brass: Dictionary = {"w": SynthBuf.FM, "fmi": 2.2, "fmd": 0.0, "lp": 3200.0, "lpe": 1500.0, "lpk": 8.0, "a": 0.025, "d": 0.15, "s": 0.75, "r": 0.2, "vib": 0.1, "vibd": 0.25}
	match name:
		"vitoria", "feliz":
			b = SynthBuf.make(2.2, true, false, 11)
			var ns: Array = [72, 76, 79, 84]
			for i in ns.size():
				b.tone(i * 0.09, 0.14, SynthBuf.mtof(ns[i]), 0.35, EP)
			for m in [60, 64, 67, 72, 76]:
				var o: Dictionary = brass.duplicate()
				o["pan"] = -0.4 + 0.2 * (m % 5)
				b.tone(0.38, 0.9, SynthBuf.mtof(m), 0.14, o)
			b.kick(0.38, 0.4)
			b.crash(0.38, 0.12)
		"neutro":
			b = SynthBuf.make(1.2, true, false, 12)
			b.tone(0.0, 0.2, SynthBuf.mtof(72), 0.3, EP)
			b.tone(0.22, 0.4, SynthBuf.mtof(79), 0.3, EP)
		"promocao":
			b = SynthBuf.make(4.6, true, false, 13)
			b.noise(0.0, 1.0, 0.25, {"hp": 3500.0, "a": 0.95})  # subida do prato
			var k: float = 0.0
			while k < 0.95:
				b.tom(k, 0.12 + 0.25 * k, 70.0, -0.2)
				k += 0.06
			var motif: Array = [[1.0, 76], [1.16, 79], [1.32, 81], [1.48, 79], [1.7, 84]]
			for i in motif.size():
				var o2: Dictionary = brass.duplicate()
				b.tone(float(motif[i][0]), 0.16 if i < 4 else 1.6, SynthBuf.mtof(motif[i][1]), 0.32, o2)
				b.tone(float(motif[i][0]), 0.16 if i < 4 else 1.6, SynthBuf.mtof(int(motif[i][1]) - 12), 0.18, o2)
			for m2 in [48, 60, 64, 67, 72]:
				b.tone(1.7, 1.6, SynthBuf.mtof(m2), 0.13, {"w": SynthBuf.SAW, "det": 10.0, "lp": 2500.0, "a": 0.05, "d": 0.4, "s": 0.7, "r": 1.0})
			b.kick(1.7, 0.7, {"f": 48.0})
			b.crash(1.7, 0.35)
			b.reverb(0.25, 1.3)
		"fanfarra":
			b = SynthBuf.make(4.2, true, false, 14)
			# I-IV-V-I com tercinas
			var seq: Array = [[0.0, [60, 64, 67]], [0.12, [60, 64, 67]], [0.24, [60, 64, 67]], [0.36, [65, 69, 72]],
				[0.84, [67, 71, 74]], [0.96, [67, 71, 74]], [1.08, [67, 71, 74]], [1.2, [72, 76, 79, 84]]]
			for i in seq.size():
				var dur: float = 0.1 if i % 4 != 3 else (0.4 if i < 7 else 1.8)
				for m3 in seq[i][1]:
					var o3: Dictionary = brass.duplicate()
					o3["pan"] = -0.3 + 0.15 * (int(m3) % 5)
					b.tone(float(seq[i][0]), dur, SynthBuf.mtof(m3), 0.15, o3)
				b.snare(float(seq[i][0]), 0.25)
			b.kick(0.36, 0.5)
			b.kick(1.2, 0.7)
			b.crash(1.2, 0.35)
			for i in 6:
				b.tone(1.25 + i * 0.07, 0.1, SynthBuf.mtof(84 + [0, 4, 7, 12, 16, 19][i]), 0.12, EP)
			b.reverb(0.22, 1.2)
		"wahwah":
			b = SynthBuf.make(3.4, true, false, 15)
			var wn: Array = [[0.0, 58, 0.36], [0.45, 57, 0.36], [0.9, 56, 0.36], [1.35, 55, 1.4]]
			for i in wn.size():
				var o4: Dictionary = {"w": SynthBuf.SAW, "lp": 500.0, "lpe": 1300.0, "lpk": 3.0, "a": 0.04, "d": 0.2, "s": 0.8, "r": 0.2,
					"vib": 0.0 if i < 3 else 0.45, "vibf": 5.5, "vibd": 0.3, "slide": 0.0 if i < 3 else -1.0, "slt": 1.4}
				b.tone(float(wn[i][0]), float(wn[i][2]), SynthBuf.mtof(int(wn[i][1]) - 12), 0.4, o4)
			b.reverb(0.15)
		"misterio":
			b = SynthBuf.make(3.6, true, false, 16)
			for m4 in [48, 51, 54, 57]:
				b.tone(0.0, 2.4, SynthBuf.mtof(m4), 0.1, {"w": SynthBuf.SAW, "det": 12.0, "lp": 900.0, "a": 0.5, "d": 0.3, "s": 0.8, "r": 0.9, "vib": 0.08, "vibf": 7.0})
			var cel: Array = [84, 81, 78, 75, 72, 69]
			for i in cel.size():
				b.tone(0.3 + i * 0.28, 0.05, SynthBuf.mtof(cel[i]), 0.18, {"w": SynthBuf.SINE, "bell": 0.35, "a": 0.002, "d": 0.5, "s": 0.2, "r": 0.7, "pan": -0.5 + 0.2 * i})
			b.reverb(0.35, 1.4)
		"erro":
			b = SynthBuf.make(1.6, true, false, 17)
			for m5 in [55, 58, 61, 66]:
				b.tone(0.0, 0.7, SynthBuf.mtof(m5), 0.14, {"w": SynthBuf.SAW, "det": 30.0, "lp": 1200.0, "slide": -3.0, "slt": 0.8, "a": 0.005, "d": 0.4, "s": 0.5, "r": 0.4})
			b.tom(0.0, 0.4, 70.0)
		"fim":
			b = SynthBuf.make(3.4, true, false, 18)
			for m6 in [55, 59, 62, 65]:
				b.tone(0.0, 0.6, SynthBuf.mtof(m6), 0.12, EP)
			for m7 in [48, 55, 60, 64, 67, 72]:
				b.tone(0.75, 1.8, SynthBuf.mtof(m7), 0.11, EP)
				b.tone(0.75, 1.8, SynthBuf.mtof(m7), 0.04, {"w": SynthBuf.TRI, "a": 0.2, "s": 0.8, "r": 1.0, "det": 8.0})
			b.tone(0.75, 0.05, SynthBuf.mtof(96), 0.12, {"w": SynthBuf.FM, "fmr": 3.5, "fmi": 1.5, "fmd": 3.0, "d": 0.1, "s": 0.3, "r": 1.2})
			b.reverb(0.25, 1.2)
		_:
			return null
	b.remove_dc()
	b.trim()
	b.fade(0.0, 0.05)
	b.normalize(0.72)
	return b
