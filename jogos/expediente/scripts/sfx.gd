extends Node
## Sons feitos em código (sem arquivos de áudio).

const RATE: int = 22050
var streams: Dictionary = {}
var players: Array = []
var amb: AudioStreamPlayer
var volume: float = 0.8


func _ready() -> void:
	for i in 8:
		var p: AudioStreamPlayer = AudioStreamPlayer.new()
		add_child(p)
		players.append(p)
	streams["click"] = _make(0.05, func(t: float) -> float: return _sq(t, 1800.0) * _env(t, 0.002, 0.04) * 0.25)
	streams["key"] = _make(0.035, func(t: float) -> float: return (randf() * 2.0 - 1.0) * _env(t, 0.001, 0.03) * 0.35 + sin(t * TAU * 2600.0) * _env(t, 0.0, 0.01) * 0.2)
	streams["ok"] = _make(0.7, func(t: float) -> float: return _notes(t, [523.25, 659.25, 783.99, 1046.5], 0.09) * 0.32)
	streams["cash"] = _make(0.55, func(t: float) -> float: return (sin(t * TAU * 2093.0) * 0.6 + sin(t * TAU * 3136.0) * 0.4) * _env(t, 0.003, 0.5) * 0.28 * (1.0 if t < 0.08 or t > 0.11 else 0.0) + sin(t * TAU * 2637.0) * _env(max(t - 0.1, 0.0), 0.003, 0.4) * 0.22 * (1.0 if t > 0.1 else 0.0))
	streams["error"] = _make(0.35, func(t: float) -> float: return (_sq(t, 140.0) * 0.5 + _sq(t, 147.0) * 0.5) * _env(t, 0.005, 0.3) * 0.22)
	streams["notify"] = _make(0.45, func(t: float) -> float: return _notes(t, [880.0, 1318.5], 0.12) * 0.3)
	streams["buzz"] = _make(0.5, func(t: float) -> float: return _sq(t, 170.0) * (0.5 + 0.5 * sin(t * TAU * 22.0)) * _env(t, 0.01, 0.45) * 0.16)
	streams["whoosh"] = _make(0.35, func(t: float) -> float: return (randf() * 2.0 - 1.0) * sin(PI * t / 0.35) * 0.18)
	streams["door"] = _make(0.6, func(t: float) -> float: return (sin(t * TAU * (90.0 + 60.0 * t)) * 0.5 + (randf() * 2.0 - 1.0) * 0.3) * _env(t, 0.02, 0.55) * 0.3)
	streams["paper"] = _make(0.25, func(t: float) -> float: return (randf() * 2.0 - 1.0) * _env(t, 0.01, 0.22) * 0.2 * (0.6 + 0.4 * sin(t * 90.0)))
	streams["stamp"] = _make(0.4, func(t: float) -> float: return (sin(t * TAU * 70.0) * 0.8 + (randf() * 2.0 - 1.0) * 0.5) * _env(t, 0.001, 0.25) * 0.45)
	streams["promo"] = _make(1.3, func(t: float) -> float: return _notes(t, [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568.0], 0.11) * 0.3)
	amb = AudioStreamPlayer.new()
	add_child(amb)
	amb.stream = _make_loop(4.0)
	amb.volume_db = -26.0


func set_volume(v: float) -> void:
	volume = v
	amb.volume_db = -26.0 + linear_to_db(max(v, 0.001))


func play(name: String, pitch: float = 1.0) -> void:
	if not streams.has(name) or volume <= 0.01:
		return
	for p in players:
		var pl: AudioStreamPlayer = p
		if not pl.playing:
			pl.stream = streams[name]
			pl.pitch_scale = pitch
			pl.volume_db = linear_to_db(volume)
			pl.play()
			return


func ambience(on: bool) -> void:
	if on and not amb.playing:
		amb.play()
	elif not on:
		amb.stop()


static func _env(t: float, a: float, d: float) -> float:
	if t < a:
		return t / max(a, 0.0001)
	return max(0.0, 1.0 - (t - a) / d)


static func _sq(t: float, f: float) -> float:
	return 1.0 if fmod(t * f, 1.0) < 0.5 else -1.0


static func _notes(t: float, freqs: Array, step: float) -> float:
	var v: float = 0.0
	for i in freqs.size():
		var st: float = t - i * step
		if st >= 0.0:
			var f: float = freqs[i]
			v += (sin(st * TAU * f) * 0.7 + sin(st * TAU * f * 2.0) * 0.15) * _env(st, 0.004, 0.35)
	return v / 1.6


func _make(len_s: float, fn: Callable) -> AudioStreamWAV:
	var n: int = int(len_s * RATE)
	var data: PackedByteArray = PackedByteArray()
	data.resize(n * 2)
	for i in n:
		var v: float = clamp(float(fn.call(float(i) / RATE)), -1.0, 1.0)
		data.encode_s16(i * 2, int(v * 32000.0))
	var s: AudioStreamWAV = AudioStreamWAV.new()
	s.format = AudioStreamWAV.FORMAT_16_BITS
	s.mix_rate = RATE
	s.data = data
	return s


func _make_loop(len_s: float) -> AudioStreamWAV:
	# zumbido de escritório: ruído marrom + ar-condicionado
	var n: int = int(len_s * RATE)
	var data: PackedByteArray = PackedByteArray()
	data.resize(n * 2)
	var b: float = 0.0
	for i in n:
		b = clamp(b * 0.985 + (randf() * 2.0 - 1.0) * 0.06, -1.0, 1.0)
		var t: float = float(i) / RATE
		var v: float = b * 0.8 + sin(t * TAU * 60.0) * 0.03
		var fade: float = min(1.0, min(t, len_s - t) / 0.2)
		data.encode_s16(i * 2, int(v * fade * 20000.0))
	var s: AudioStreamWAV = AudioStreamWAV.new()
	s.format = AudioStreamWAV.FORMAT_16_BITS
	s.mix_rate = RATE
	s.data = data
	s.loop_mode = AudioStreamWAV.LOOP_FORWARD
	s.loop_end = n
	return s
