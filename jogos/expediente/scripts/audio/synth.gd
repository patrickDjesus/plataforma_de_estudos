class_name SynthBuf
extends RefCounted
## Buffer de síntese (mono ou estéreo) usado pelos sons, vozes e músicas.
## Tudo é desenhado em código: osciladores, envelopes, FM, ruído filtrado, cordas (Karplus-Strong),
## bateria e um reverb pequeno. Com `wrap` ligado as notas que passam do fim voltam para o começo
## (loop sem emenda). Roda em thread: não toca em nada da árvore de cenas.

const RATE: int = 22050
# formas de onda
const SINE: int = 0
const TRI: int = 1
const SAW: int = 2
const SQ: int = 3
const FM: int = 4

var rate: int = RATE
var n: int = 0
var L: PackedFloat32Array = PackedFloat32Array()
var R: PackedFloat32Array = PackedFloat32Array()
var stereo: bool = false
var wrap: bool = false
var rng: RandomNumberGenerator = RandomNumberGenerator.new()


static func make(secs: float, st: bool = false, wr: bool = false, seed: int = 1) -> SynthBuf:
	var b: SynthBuf = SynthBuf.new()
	b.n = maxi(1, int(secs * RATE))
	b.L.resize(b.n)
	b.L.fill(0.0)
	b.stereo = st
	if st:
		b.R.resize(b.n)
		b.R.fill(0.0)
	b.wrap = wr
	b.rng.seed = seed
	return b


static func mtof(m: float) -> float:
	return 440.0 * pow(2.0, (m - 69.0) / 12.0)


func secs() -> float:
	return float(n) / rate


# ---------------------------------------------------------------- escrita

func _gains(pan: float) -> Vector2:
	var a: float = (clampf(pan, -1.0, 1.0) + 1.0) * PI * 0.25
	return Vector2(cos(a), sin(a)) * 1.41421 if stereo else Vector2(1.0, 0.0)


## Nota com envelope ADSR. Opções (todas opcionais):
## w (forma), a, d, s, r, dk (queda exponencial), pan, vib (semitons), vibf, vibd (atraso),
## slide (semitons até o fim), slt (tempo do slide), lp (Hz, filtro da nota), lpe (lp extra no ataque),
## fmr/fmi/fmd (razão, índice e queda do índice no FM), bell (brilho de sino), duty, det (cents, 2ª voz)
func tone(t0: float, dur: float, f: float, amp: float, o: Dictionary = {}) -> void:
	var w: int = int(o.get("w", SINE))
	var a: float = maxf(0.0005, float(o.get("a", 0.004)))
	var d: float = maxf(0.0005, float(o.get("d", 0.08)))
	var s: float = float(o.get("s", 0.7))
	var r: float = maxf(0.002, float(o.get("r", 0.08)))
	var dk: float = float(o.get("dk", 0.0))
	var vib: float = float(o.get("vib", 0.0))
	var vibf: float = float(o.get("vibf", 5.5))
	var vibd: float = float(o.get("vibd", 0.15))
	var slide: float = float(o.get("slide", 0.0))
	var slt: float = maxf(0.001, float(o.get("slt", dur)))
	var lp: float = float(o.get("lp", 0.0))
	var lpe: float = float(o.get("lpe", 0.0))
	var lpk: float = float(o.get("lpk", 12.0))
	var fmr: float = float(o.get("fmr", 1.0))
	var fmi: float = float(o.get("fmi", 0.0))
	var fmd: float = float(o.get("fmd", 0.0))
	var bell: float = float(o.get("bell", 0.0))
	var duty: float = float(o.get("duty", 0.5))
	var det: float = float(o.get("det", 0.0))
	var g: Vector2 = _gains(float(o.get("pan", 0.0))) * amp
	var total: float = dur + r
	var ns: int = int(total * rate)
	var i0: int = int(t0 * rate)
	var inv: float = 1.0 / rate
	# nível no fim da nota (para o release começar dali)
	var lg: float = s
	if dur < a:
		lg = dur / a
	elif dur < a + d:
		lg = 1.0 - (1.0 - s) * (dur - a) / d
	if dk > 0.0:
		lg *= exp(-maxf(0.0, dur - a) * dk)
	var ph: float = 0.0
	var ph2: float = 0.0
	var mph: float = 0.0
	var y: float = 0.0
	var det_k: float = pow(2.0, det / 1200.0)
	var vib_k: float = pow(2.0, vib / 12.0) - 1.0
	# quedas exponenciais feitas por multiplicação (exp por amostra é caro)
	var dk_m: float = exp(-dk * inv)
	var dk_v: float = 1.0
	var fm_m: float = exp(-fmd * inv)
	var fm_v: float = fmi
	var b1_m: float = exp(-28.0 * inv)
	var b2_m: float = exp(-9.0 * inv)
	var b1_v: float = bell
	var b2_v: float = bell * 0.4
	var lp_m: float = exp(-lpk * inv)
	var lp_v: float = lpe
	var al0: float = 1.0 - exp(-TAU * minf(lp, 10000.0) * inv)
	var slide_on: bool = slide != 0.0
	var tw: float = TAU * inv
	for k in ns:
		var t: float = k * inv
		var e: float
		if t < dur:
			if t < a:
				e = t / a
			elif t < a + d:
				e = 1.0 - (1.0 - s) * (t - a) / d
			else:
				e = s
			if dk > 0.0 and t > a:
				dk_v *= dk_m
				e *= dk_v
		else:
			var q: float = 1.0 - (t - dur) / r
			e = lg * q * q
		var ff: float = f
		if slide_on:
			ff = f * pow(2.0, slide * minf(t / slt, 1.0) / 12.0)
		if vib > 0.0 and t > vibd:
			ff *= 1.0 + vib_k * sin(TAU * vibf * t) * minf(1.0, (t - vibd) * 4.0)
		ph += ff * inv
		ph -= floorf(ph)
		var v: float = 0.0
		if w == SINE:
			v = sin(TAU * ph)
		elif w == FM:
			mph += ff * fmr * inv
			mph -= floorf(mph)
			v = sin(TAU * ph + fm_v * sin(TAU * mph))
			fm_v *= fm_m
		elif w == SAW:
			v = 2.0 * ph - 1.0
		elif w == TRI:
			v = 4.0 * absf(ph - 0.5) - 1.0
		else:
			v = 1.0 if ph < duty else -1.0
		if det != 0.0:
			ph2 += ff * det_k * inv
			ph2 -= floorf(ph2)
			if w == SAW:
				v = (v + 2.0 * ph2 - 1.0) * 0.6
			elif w == SQ:
				v = (v + (1.0 if ph2 < duty else -1.0)) * 0.6
			elif w == TRI:
				v = (v + 4.0 * absf(ph2 - 0.5) - 1.0) * 0.6
			else:
				v = (v + sin(TAU * ph2)) * 0.6
		if b1_v > 0.0005:
			v += sin(TAU * ph * 14.0) * b1_v + sin(TAU * ph * 3.0) * b2_v
			b1_v *= b1_m
			b2_v *= b2_m
		if lp > 0.0:
			var al: float = al0
			if lpe > 0.0:
				al = minf(1.0, tw * (lp + lp_v))
				lp_v *= lp_m
			y += al * (v - y)
			v = y
		v *= e
		var idx2: int = i0 + k
		if idx2 >= n:
			if not wrap:
				break
			idx2 = idx2 % n
		L[idx2] += v * g.x
		if stereo:
			R[idx2] += v * g.y


## Ruído filtrado com envelope. o: a, dk (queda exp), d (queda linear), lp, hp, pan, bp (Hz) + q
func noise(t0: float, dur: float, amp: float, o: Dictionary = {}) -> void:
	var a: float = maxf(0.0005, float(o.get("a", 0.001)))
	var dk: float = float(o.get("dk", 0.0))
	var lin: bool = not o.has("dk")
	var lp: float = float(o.get("lp", 0.0))
	var hp: float = float(o.get("hp", 0.0))
	var bp: float = float(o.get("bp", 0.0))
	var q: float = float(o.get("q", 2.0))
	var g: Vector2 = _gains(float(o.get("pan", 0.0))) * amp
	var ns: int = int(dur * rate)
	var i0: int = int(t0 * rate)
	var inv: float = 1.0 / rate
	var al: float = 1.0 - exp(-TAU * minf(lp, 10000.0) * inv) if lp > 0.0 else 1.0
	var ah: float = exp(-TAU * hp * inv) if hp > 0.0 else 0.0
	var y: float = 0.0
	var hx: float = 0.0
	var hy: float = 0.0
	var bq: Array = _bp_coef(bp, q) if bp > 0.0 else []
	var x1: float = 0.0
	var x2: float = 0.0
	var y1: float = 0.0
	var y2: float = 0.0
	for k in ns:
		var t: float = k * inv
		var e: float = t / a if t < a else (exp(-(t - a) * dk) if not lin else maxf(0.0, 1.0 - (t - a) / maxf(0.001, dur - a)))
		var v: float = rng.randf() * 2.0 - 1.0
		if lp > 0.0:
			y += al * (v - y)
			v = y
		if hp > 0.0:
			var hv: float = ah * (hy + v - hx)
			hx = v
			hy = hv
			v = hv
		if bp > 0.0:
			var o2: float = float(bq[0]) * v + float(bq[2]) * x2 - float(bq[3]) * y1 - float(bq[4]) * y2
			x2 = x1
			x1 = v
			y2 = y1
			y1 = o2
			v = o2
		v *= e
		var ix: int = i0 + k
		if ix >= n:
			if not wrap:
				break
			ix = ix % n
		L[ix] += v * g.x
		if stereo:
			R[ix] += v * g.y


## Coeficientes de um passa-banda (RBJ, ganho 0 dB no pico): [b0, b1, b2, a1, a2] já divididos por a0.
func _bp_coef(f: float, q: float) -> Array:
	var w0: float = TAU * minf(f, rate * 0.45) / rate
	var al: float = sin(w0) / (2.0 * q)
	var a0: float = 1.0 + al
	return [al / a0, 0.0, -al / a0, -2.0 * cos(w0) / a0, (1.0 - al) / a0]


## Corda dedilhada (Karplus-Strong). bright 0..1, decay (0.990..0.999)
func pluck(t0: float, f: float, amp: float, o: Dictionary = {}) -> void:
	var dur: float = float(o.get("dur", 1.6))
	var bright: float = float(o.get("bright", 0.6))
	var decay: float = float(o.get("decay", 0.996))
	var g: Vector2 = _gains(float(o.get("pan", 0.0))) * amp
	var p: int = maxi(2, int(round(float(rate) / f)))
	var line: PackedFloat32Array = PackedFloat32Array()
	line.resize(p)
	var y: float = 0.0
	for i in p:
		y += bright * ((rng.randf() * 2.0 - 1.0) - y)
		line[i] = y
	var ns: int = int(dur * rate)
	var i0: int = int(t0 * rate)
	var j: int = 0
	var fade0: int = maxi(1, int(0.08 * rate))
	for k in ns:
		var cur: float = line[j]
		var nx: float = line[(j + 1) % p]
		line[j] = decay * 0.5 * (cur + nx)
		j = (j + 1) % p
		var v: float = cur
		if k > ns - fade0:
			v *= float(ns - k) / fade0
		var ix: int = i0 + k
		if ix >= n:
			if not wrap:
				break
			ix = ix % n
		L[ix] += v * g.x
		if stereo:
			R[ix] += v * g.y


# ---------------------------------------------------------------- bateria e percussão

func kick(t0: float, amp: float, o: Dictionary = {}) -> void:
	var f: float = float(o.get("f", 52.0))
	tone(t0, 0.32, f, amp, {"a": 0.001, "d": 0.3, "s": 0.0, "r": 0.02, "dk": 9.0})
	# queda de altura: tom grave com "slide" de cima para baixo
	tone(t0, 0.06, f * 3.2, amp * 0.55, {"a": 0.0005, "d": 0.05, "s": 0.0, "r": 0.01, "slide": -18.0, "slt": 0.05})
	noise(t0, 0.012, amp * 0.25, {"lp": 3000.0})


func snare(t0: float, amp: float, o: Dictionary = {}) -> void:
	var lp: float = float(o.get("lp", 6000.0))
	noise(t0, 0.22, amp, {"dk": 18.0, "lp": lp, "hp": 900.0, "pan": float(o.get("pan", 0.05))})
	tone(t0, 0.08, 190.0, amp * 0.45, {"a": 0.001, "d": 0.07, "s": 0.0, "r": 0.02, "slide": -3.0, "pan": 0.05})


func hat(t0: float, amp: float, open: bool = false, pan: float = 0.25, lp: float = 9000.0) -> void:
	noise(t0, 0.35 if open else 0.06, amp, {"dk": 9.0 if open else 60.0, "hp": 6500.0, "lp": lp, "pan": pan})


func brush(t0: float, amp: float, pan: float = -0.15) -> void:
	noise(t0, 0.16, amp, {"a": 0.02, "dk": 22.0, "hp": 1800.0, "lp": 6000.0, "pan": pan})


func rim(t0: float, amp: float, pan: float = 0.2) -> void:
	tone(t0, 0.03, 1750.0, amp, {"a": 0.0005, "d": 0.025, "s": 0.0, "r": 0.01, "pan": pan})
	tone(t0, 0.03, 820.0, amp * 0.6, {"a": 0.0005, "d": 0.03, "s": 0.0, "r": 0.01, "pan": pan})
	noise(t0, 0.01, amp * 0.3, {"bp": 3000.0, "q": 3.0, "pan": pan})


func shaker(t0: float, amp: float, pan: float = 0.35) -> void:
	noise(t0, 0.09, amp, {"a": 0.012, "dk": 40.0, "hp": 4200.0, "lp": 9500.0, "pan": pan})


func wood(t0: float, amp: float, f: float = 1200.0, pan: float = 0.0) -> void:
	tone(t0, 0.06, f, amp, {"a": 0.0005, "d": 0.05, "s": 0.0, "r": 0.02, "dk": 50.0, "pan": pan})
	noise(t0, 0.02, amp * 0.4, {"bp": f * 1.5, "q": 6.0, "pan": pan})


func tom(t0: float, amp: float, f: float = 110.0, pan: float = 0.0) -> void:
	tone(t0, 0.35, f, amp, {"a": 0.001, "d": 0.3, "s": 0.0, "r": 0.05, "dk": 7.0, "slide": -5.0, "slt": 0.3, "pan": pan})
	noise(t0, 0.03, amp * 0.25, {"lp": 2500.0, "pan": pan})


func clap(t0: float, amp: float, pan: float = 0.0) -> void:
	for k in 3:
		noise(t0 + k * 0.011, 0.02, amp * 0.7, {"bp": 1300.0, "q": 1.4, "dk": 60.0, "pan": pan})
	noise(t0 + 0.033, 0.18, amp, {"bp": 1200.0, "q": 1.2, "dk": 20.0, "pan": pan})


func crash(t0: float, amp: float, pan: float = 0.3) -> void:
	noise(t0, 1.8, amp, {"dk": 2.2, "hp": 4000.0, "pan": pan})
	noise(t0, 0.3, amp * 0.5, {"dk": 12.0, "hp": 1500.0, "lp": 5000.0, "pan": pan})


# ---------------------------------------------------------------- processamento do buffer inteiro

## Ruído contínuo em loop (sem emenda): o filtro roda duas voltas e só a segunda é gravada.
func noise_bed(amp: float, lp: float, hp: float = 0.0, pan: float = 0.0, wob: float = 0.0, wobf: float = 0.25) -> void:
	var g: Vector2 = _gains(pan) * amp
	var inv: float = 1.0 / rate
	var al: float = 1.0 - exp(-TAU * minf(lp, 10000.0) * inv)
	var ah: float = exp(-TAU * hp * inv) if hp > 0.0 else 0.0
	var white: PackedFloat32Array = PackedFloat32Array()
	white.resize(n)
	for i in n:
		white[i] = rng.randf() * 2.0 - 1.0
	var y: float = 0.0
	var y2: float = 0.0
	var hx: float = 0.0
	var hy: float = 0.0
	# ondulação em número inteiro de ciclos dentro do loop
	var cyc: float = maxf(1.0, round(wobf * secs())) / secs()
	for pass_i in 2:
		for i in n:
			var v: float = white[i]
			y += al * (v - y)
			y2 += al * (y - y2)
			v = y2
			if hp > 0.0:
				var hv: float = ah * (hy + v - hx)
				hx = v
				hy = hv
				v = hv
			if pass_i == 1:
				var m: float = 1.0
				if wob > 0.0:
					m = 1.0 - wob * (0.5 + 0.5 * sin(TAU * cyc * i * inv))
				L[i] += v * g.x * m
				if stereo:
					R[i] += v * g.y * m


func lowpass(fc: float) -> void:
	var al: float = 1.0 - exp(-TAU * fc / rate)
	for ch in (2 if stereo else 1):
		var y: float = 0.0
		var arr: PackedFloat32Array = L if ch == 0 else R
		for pass_i in (2 if wrap else 1):
			for i in n:
				y += al * (arr[i] - y)
				if pass_i == (1 if wrap else 0):
					arr[i] = y


## Reverb pequeno (Schroeder: 4 pentes no mono + 2 passa-tudo por canal), mistura `mix`.
## Em loop, os pentes "esquentam" com os últimos 2 s antes de gravar (a cauda volta para o começo).
func reverb(mix: float, size: float = 1.0, damp: float = 0.35) -> void:
	var combs: Array = [1116, 1188, 1277, 1356]
	var sc: float = float(rate) / 44100.0 * size
	var mono: PackedFloat32Array = PackedFloat32Array()
	mono.resize(n)
	if stereo:
		for i in n:
			mono[i] = (L[i] + R[i]) * 0.5
	else:
		for i in n:
			mono[i] = L[i]
	var wet: PackedFloat32Array = PackedFloat32Array()
	wet.resize(n)
	wet.fill(0.0)
	var warm: int = mini(n, int(2.0 * rate)) if wrap else 0
	var keep: float = 1.0 - damp
	for c in combs:
		var ln: int = maxi(8, int(int(c) * sc))
		var line: PackedFloat32Array = PackedFloat32Array()
		line.resize(ln)
		line.fill(0.0)
		var j: int = 0
		var fs: float = 0.0
		for i in range(n - warm, n):
			var o0: float = line[j]
			fs = o0 * keep + fs * damp
			line[j] = mono[i] + fs * 0.8
			j += 1
			if j >= ln:
				j = 0
		for i in n:
			var o2: float = line[j]
			fs = o2 * keep + fs * damp
			line[j] = mono[i] + fs * 0.8
			j += 1
			if j >= ln:
				j = 0
			wet[i] += o2 * 0.25
	for ch in (2 if stereo else 1):
		var dst: PackedFloat32Array = L if ch == 0 else R
		var out: PackedFloat32Array = wet.duplicate()
		for c2 in ([556, 441] if ch == 0 else [579, 464]):
			var ln2: int = maxi(8, int(int(c2) * sc))
			var line2: PackedFloat32Array = PackedFloat32Array()
			line2.resize(ln2)
			line2.fill(0.0)
			var j2: int = 0
			for i in n:
				var bo: float = line2[j2]
				var x: float = out[i]
				line2[j2] = x + bo * 0.5
				out[i] = bo - x * 0.5
				j2 += 1
				if j2 >= ln2:
					j2 = 0
		for i in n:
			dst[i] += out[i] * mix


func gain(k: float) -> void:
	for i in n:
		L[i] *= k
	if stereo:
		for i in n:
			R[i] *= k


func add(o: SynthBuf, k: float = 1.0) -> void:
	var m: int = mini(n, o.n)
	for i in m:
		L[i] += o.L[i] * k
	if stereo:
		var src: PackedFloat32Array = o.R if o.stereo else o.L
		for i in m:
			R[i] += src[i] * k


## Fade nas pontas (sons de uma vez só).
func fade(in_s: float, out_s: float) -> void:
	var a: int = mini(n, int(in_s * rate))
	var b: int = mini(n, int(out_s * rate))
	for i in a:
		var k: float = float(i) / maxf(1.0, a)
		L[i] *= k
		if stereo:
			R[i] *= k
	for i in b:
		var k2: float = float(i) / maxf(1.0, b)
		L[n - 1 - i] *= k2
		if stereo:
			R[n - 1 - i] *= k2


## Corta o silêncio do fim (sons de uma vez só).
func trim(thresh: float = 0.0008) -> void:
	var last: int = n - 1
	while last > 0 and absf(L[last]) < thresh and (not stereo or absf(R[last]) < thresh):
		last -= 1
	var nn: int = mini(n, last + int(0.01 * rate) + 1)
	if nn < n:
		n = nn
		L.resize(n)
		if stereo:
			R.resize(n)


func remove_dc() -> void:
	for ch in (2 if stereo else 1):
		var arr: PackedFloat32Array = L if ch == 0 else R
		var x1: float = 0.0
		var y1: float = 0.0
		for i in n:
			var x: float = arr[i]
			var y: float = x - x1 + 0.995 * y1
			x1 = x
			y1 = y
			arr[i] = y


func peak() -> float:
	var p: float = 0.0
	for i in n:
		p = maxf(p, absf(L[i]))
	if stereo:
		for i in n:
			p = maxf(p, absf(R[i]))
	return p


func rms() -> float:
	var s: float = 0.0
	for i in n:
		s += L[i] * L[i]
	if stereo:
		for i in n:
			s += R[i] * R[i]
		return sqrt(s / (2.0 * n))
	return sqrt(s / n)


func normalize(target: float) -> void:
	var p: float = peak()
	if p > 0.000001:
		gain(target / p)


## Limitador suave: abaixo de `knee` passa igual, acima curva até `ceil` sem estourar.
func soft_limit(knee: float = 0.8, ceil_v: float = 0.97) -> void:
	var room: float = ceil_v - knee
	for ch in (2 if stereo else 1):
		var arr: PackedFloat32Array = L if ch == 0 else R
		for i in n:
			var v: float = arr[i]
			var av: float = absf(v)
			if av > knee:
				arr[i] = signf(v) * (knee + room * tanh((av - knee) / room))


## 16 bits intercalado (estéreo) ou mono.
func to_bytes() -> PackedByteArray:
	var out: PackedByteArray = PackedByteArray()
	var ch: int = 2 if stereo else 1
	out.resize(n * 2 * ch)
	if stereo:
		for i in n:
			out.encode_s16(i * 4, int(clampf(L[i], -1.0, 1.0) * 32767.0))
			out.encode_s16(i * 4 + 2, int(clampf(R[i], -1.0, 1.0) * 32767.0))
	else:
		for i in n:
			out.encode_s16(i * 2, int(clampf(L[i], -1.0, 1.0) * 32767.0))
	return out


## Pacote para atravessar a thread (o AudioStreamWAV é montado na thread principal).
func pack(loop: bool) -> Dictionary:
	return {"bytes": to_bytes(), "stereo": stereo, "rate": rate, "frames": n, "loop": loop}


static func wav(p: Dictionary) -> AudioStreamWAV:
	var s: AudioStreamWAV = AudioStreamWAV.new()
	s.format = AudioStreamWAV.FORMAT_16_BITS
	s.mix_rate = int(p["rate"])
	s.stereo = bool(p["stereo"])
	s.data = p["bytes"]
	if bool(p["loop"]):
		s.loop_mode = AudioStreamWAV.LOOP_FORWARD
		s.loop_begin = 0
		s.loop_end = int(p["frames"])
	return s
