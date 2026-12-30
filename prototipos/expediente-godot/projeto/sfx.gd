extends Node

# Sons feitos em código.
const RATE: int = 22050
var _pool: Array = []
var _snd: Dictionary = {}
var _i: int = 0

func _ready() -> void:
	for k in range(6):
		var p: AudioStreamPlayer = AudioStreamPlayer.new()
		add_child(p)
		_pool.append(p)
	_snd["ok"] = _make([[523.0, 0.09, 0.0], [659.0, 0.09, 0.08], [784.0, 0.22, 0.16]], 0, 0.35)
	_snd["cash"] = _make([[1318.0, 0.06, 0.0], [1760.0, 0.25, 0.06], [2637.0, 0.2, 0.1]], 1, 0.18)
	_snd["bad"] = _make([[220.0, 0.12, 0.0], [165.0, 0.25, 0.11]], 2, 0.2)
	_snd["click"] = _make([[880.0, 0.03, 0.0]], 1, 0.15)
	_snd["msg"] = _make([[988.0, 0.07, 0.0], [1319.0, 0.14, 0.07]], 0, 0.25)
	_snd["pop"] = _make([[620.0, 0.05, 0.0], [930.0, 0.07, 0.04]], 0, 0.22)
	_snd["start"] = _make([[392.0, 0.1, 0.0], [523.0, 0.1, 0.1], [659.0, 0.1, 0.2], [784.0, 0.3, 0.3]], 1, 0.26)
	_snd["end"] = _make([[523.0, 0.12, 0.0], [659.0, 0.12, 0.12], [784.0, 0.12, 0.24], [1046.0, 0.5, 0.36], [784.0, 0.5, 0.36]], 1, 0.22)
	_snd["stamp"] = _make([[110.0, 0.18, 0.0], [82.0, 0.25, 0.0]], 0, 0.5)
	_snd["buzz"] = _buzz()
	_snd["knock"] = _knock()

func play(n: String, pitch: float = 1.0) -> void:
	if not _snd.has(n):
		return
	var p: AudioStreamPlayer = _pool[_i]
	_i = (_i + 1) % _pool.size()
	p.stream = _snd[n]
	p.pitch_scale = pitch
	p.play()

func _wave(w: int, ph: float) -> float:
	if w == 0:
		return sin(TAU * ph) + 0.25 * sin(TAU * ph * 2.0)
	if w == 1:
		return 1.0 - 4.0 * absf(ph - 0.5)
	return clampf(sin(TAU * ph) * 3.0, -1.0, 1.0) * 0.6

func _make(notes: Array, w: int, vol: float) -> AudioStreamWAV:
	var total: float = 0.0
	for nt in notes:
		var arr: Array = nt
		total = maxf(total, float(arr[1]) + float(arr[2]) + 0.06)
	var n: int = int(total * float(RATE))
	var buf: PackedFloat32Array = PackedFloat32Array()
	buf.resize(n)
	for nt in notes:
		var arr2: Array = nt
		var f: float = arr2[0]
		var d: float = arr2[1]
		var st: float = arr2[2]
		var s0: int = int(st * float(RATE))
		var ln: int = int((d + 0.05) * float(RATE))
		for i in range(ln):
			var idx: int = s0 + i
			if idx >= n:
				break
			var t: float = float(i) / float(RATE)
			var env: float = minf(1.0, t / 0.005) * exp(-t * (3.0 / d))
			buf[idx] += _wave(w, fmod(t * f, 1.0)) * env * vol
	return _to_wav(buf)

func _buzz() -> AudioStreamWAV:
	var n: int = int(0.75 * float(RATE))
	var buf: PackedFloat32Array = PackedFloat32Array()
	buf.resize(n)
	for i in range(n):
		var t: float = float(i) / float(RATE)
		var on: float = 1.0 if fmod(t, 0.25) < 0.17 else 0.0
		buf[i] = _wave(2, fmod(t * 150.0, 1.0)) * 0.22 * on * (0.7 + 0.3 * sin(t * 60.0))
	return _to_wav(buf)

func _knock() -> AudioStreamWAV:
	var n: int = int(0.6 * float(RATE))
	var buf: PackedFloat32Array = PackedFloat32Array()
	buf.resize(n)
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = 4
	for hit in [0.0, 0.17, 0.34]:
		var s0: int = int(float(hit) * float(RATE))
		var lp: float = 0.0
		for i in range(int(0.12 * float(RATE))):
			var t: float = float(i) / float(RATE)
			lp = lp * 0.85 + rng.randf_range(-1.0, 1.0) * 0.15
			var v: float = (sin(TAU * 95.0 * t) * 0.8 + lp * 2.0) * exp(-t * 45.0)
			if s0 + i < n:
				buf[s0 + i] += v * 0.45
	return _to_wav(buf)

func _to_wav(buf: PackedFloat32Array) -> AudioStreamWAV:
	var data: PackedByteArray = PackedByteArray()
	data.resize(buf.size() * 2)
	for i in range(buf.size()):
		data.encode_s16(i * 2, int(clampf(buf[i], -1.0, 1.0) * 32767.0))
	var w: AudioStreamWAV = AudioStreamWAV.new()
	w.format = AudioStreamWAV.FORMAT_16_BITS
	w.mix_rate = RATE
	w.stereo = false
	w.data = data
	return w
