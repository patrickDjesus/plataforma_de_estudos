extends Node
## Sons feitos em código (sem arquivos de áudio). Autoload "Sfx".
## Barramentos (Musica, Ambiente, Efeitos, Vozes) criados aqui; cada som tem 1–4 variações geradas
## numa thread (a abertura não trava). Som que ainda não ficou pronto é simplesmente ignorado.
## play(nome) sorteia a variação e um tom levemente diferente; vozes de "bichinho" por colega.

const RATE: int = 22050
const BUSES: Array = ["Musica", "Ambiente", "Efeitos", "Vozes"]
const BUS_KEY: Dictionary = {"Musica": "vol_musica", "Ambiente": "vol_ambiente", "Efeitos": "vol_efeitos", "Vozes": "vol_vozes"}
const BUS_DEFAULT: Dictionary = {"Musica": 0.7, "Ambiente": 0.8, "Efeitos": 0.9, "Vozes": 0.8}
## sons musicais: sem variação de tom sorteada (desafina)
const TUNED: Array = ["ok", "promo", "notify", "plim", "harp", "combo", "bell_open", "bell_lunch", "bell_tarde", "lift_ding",
	"cash", "coin", "heart", "apito", "door_bell"]
const MAX_SAME: int = 3

var streams: Dictionary = {}  # nome -> Array de AudioStreamWAV
var players: Array = []
var _meta: Dictionary = {}  # player -> [nome, ms]
var amb: AudioStreamPlayer
var volume: float = 0.8
var worker: AudioWorker = AudioWorker.new()
var voices: Dictionary = {}  # pid -> Array de AudioStreamWAV (vazio = gerando)
var _voice_f0: Dictionary = {}
var _voice_count: Dictionary = {}
var _voice_ms: int = 0
var _amb_want: bool = false
var loops: Dictionary = {}  # nome -> AudioStreamPlayer
var _loop_want: Dictionary = {}  # nome -> [on, db, pitch, bus]
var room_now: String = ""
var _duck: float = 0.0
var _duck_target: float = 0.0
var _duck_hold: float = 0.0
var _key_ms: int = 0
var total_jobs: int = 0
var done_jobs: int = 0


func _ready() -> void:
	setup_buses()
	for i in 20:
		var p: AudioStreamPlayer = AudioStreamPlayer.new()
		p.bus = "Efeitos"
		add_child(p)
		players.append(p)
	amb = AudioStreamPlayer.new()
	amb.bus = "Ambiente"
	amb.volume_db = -14.0
	add_child(amb)
	# tudo gerado em segundo plano, na ordem da lista (interface primeiro)
	var prio: int = 50
	for nm in SfxLib.LIST:
		var spec: Array = SfxLib.LIST[nm]
		for v in int(spec[0]):
			var name_c: String = nm
			var v_c: int = v
			var loop_c: bool = bool(spec[1])
			worker.push("sfx:%s:%d" % [nm, v], func() -> Variant: return _render_pack(name_c, v_c, loop_c), prio if v == 0 else prio - 20)
			total_jobs += 1
		prio = maxi(1, prio - 1)


static func _render_pack(nm: String, v: int, loop: bool) -> Variant:
	var b: SynthBuf = SfxLib.render(nm, v)
	if b == null:
		return null
	return b.pack(loop)


## Cria os barramentos por código (uma vez) e aplica os volumes salvos.
func setup_buses() -> void:
	for nm in BUSES:
		if AudioServer.get_bus_index(nm) == -1:
			var i: int = AudioServer.bus_count
			AudioServer.add_bus(i)
			AudioServer.set_bus_name(i, nm)
			AudioServer.set_bus_send(i, "Master")
			if nm == "Musica":
				var lp: AudioEffectLowPassFilter = AudioEffectLowPassFilter.new()
				lp.cutoff_hz = 20000.0
				AudioServer.add_bus_effect(i, lp)
			if nm == "Ambiente":
				var rv: AudioEffectReverb = AudioEffectReverb.new()
				rv.room_size = 0.35
				rv.wet = 0.12
				rv.dry = 1.0
				AudioServer.add_bus_effect(i, rv)
	var m: int = AudioServer.get_bus_index("Master")
	if m >= 0 and AudioServer.get_bus_effect_count(m) == 0 and ClassDB.class_exists("AudioEffectHardLimiter"):
		var lim: AudioEffect = ClassDB.instantiate("AudioEffectHardLimiter")
		AudioServer.add_bus_effect(m, lim)
	for nm2 in BUSES:
		set_bus_volume(nm2, bus_volume(nm2), false)


func bus_volume(bus: String) -> float:
	var st: Dictionary = G.save.get("settings", {})
	return float(st.get(BUS_KEY.get(bus, ""), BUS_DEFAULT.get(bus, 0.8)))


func set_bus_volume(bus: String, v: float, store: bool = true) -> void:
	var i: int = AudioServer.get_bus_index(bus)
	if i < 0:
		return
	if store and G.save.has("settings"):
		G.save["settings"][BUS_KEY[bus]] = v
	if bus != "Musica":
		AudioServer.set_bus_volume_db(i, linear_to_db(maxf(v, 0.0001)))
	AudioServer.set_bus_mute(i, v <= 0.01)


func set_volume(v: float) -> void:
	volume = v
	var m: int = AudioServer.get_bus_index("Master")
	AudioServer.set_bus_volume_db(m, linear_to_db(maxf(v, 0.0001)))
	AudioServer.set_bus_mute(m, v <= 0.01)


## Opção dos Ajustes (liga/desliga).
func opt(k: String, def: bool) -> bool:
	return bool(G.save.get("settings", {}).get(k, def))


var _bg_muted: bool = false


## Jogo em segundo plano: silencia tudo se a opção estiver ligada.
func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT:
		if opt("snd_bg_mute", false):
			_bg_muted = true
			AudioServer.set_bus_mute(AudioServer.get_bus_index("Master"), true)
	elif what == NOTIFICATION_APPLICATION_FOCUS_IN and _bg_muted:
		_bg_muted = false
		AudioServer.set_bus_mute(AudioServer.get_bus_index("Master"), volume <= 0.01)


## Já tem o som pronto?
func has(name: String) -> bool:
	return streams.has(name) and not (streams[name] as Array).is_empty()


## Toca um efeito. Nome desconhecido ou ainda não gerado é ignorado.
func play(name: String, pitch: float = 1.0, db: float = 0.0, bus: String = "Efeitos") -> void:
	if not has(name) or volume <= 0.01:
		return
	var arr: Array = streams[name]
	var p: AudioStreamPlayer = _free_player(name)
	p.stream = arr[randi() % arr.size()]
	p.pitch_scale = maxf(0.05, pitch * (1.0 if TUNED.has(name) else randf_range(0.96, 1.04)))
	p.volume_db = db
	p.bus = bus
	p.play()
	_meta[p] = [name, Time.get_ticks_msec()]


func _free_player(name: String) -> AudioStreamPlayer:
	var same: Array = []
	var oldest: AudioStreamPlayer = null
	var oldest_ms: int = 1 << 62
	for pl in players:
		var p: AudioStreamPlayer = pl
		if not p.playing:
			return p
		var m: Array = _meta.get(p, ["", 0])
		if str(m[0]) == name:
			same.append(p)
		if int(m[1]) < oldest_ms:
			oldest_ms = int(m[1])
			oldest = p
	if same.size() >= MAX_SAME:
		var o: AudioStreamPlayer = same[0]
		for s in same:
			if int(_meta[s][1]) < int(_meta[o][1]):
				o = s
		o.stop()
		return o
	oldest.stop()
	return oldest


## Clique de teclado mecânico (limite de 25 por segundo).
func key(code: int) -> void:
	if not opt("snd_keys", true):
		return
	var now: int = Time.get_ticks_msec()
	if now - _key_ms < 40:
		return
	_key_ms = now
	if code == KEY_SPACE:
		play("key_space", 1.0, -6.0)
	elif code == KEY_ENTER or code == KEY_KP_ENTER:
		play("key_enter", 1.0, -4.0)
	else:
		play("key", 1.0, -7.0)


# ---------------------------------------------------------------- ambiente e loops

func ambience(on: bool) -> void:
	_amb_want = on
	if on and has("amb_base") and not amb.playing:
		amb.stream = streams["amb_base"][0]
		amb.play()
	elif not on:
		amb.stop()
		room("")
		for nm in loops:
			loop(nm, false)


## Liga/desliga um loop com fade. Se ainda não está pronto, liga quando ficar.
func loop(name: String, on: bool, db: float = 0.0, pitch: float = 1.0, bus: String = "Ambiente") -> void:
	_loop_want[name] = [on, db, pitch, bus]
	var p: AudioStreamPlayer = loops.get(name, null)
	if on:
		if not has(name):
			return
		if p == null:
			p = AudioStreamPlayer.new()
			p.stream = streams[name][0]
			p.bus = bus
			p.volume_db = -50.0
			add_child(p)
			loops[name] = p
		p.pitch_scale = pitch
		if p.playing and absf(float(p.get_meta("db", -99.0)) - db) < 0.5:
			return
		p.set_meta("db", db)
		if not p.playing:
			p.volume_db = -50.0
			p.play(randf() * (p.stream as AudioStreamWAV).get_length() * 0.9)
		_fade_loop(p, db, 0.3 if p.volume_db > db - 3.0 else 1.2, false)
	elif p != null and p.playing and float(p.get_meta("db", -99.0)) > -98.0:
		p.set_meta("db", -99.0)
		_fade_loop(p, -50.0, 1.2, true)


func _fade_loop(p: AudioStreamPlayer, db: float, secs: float, stop_after: bool) -> void:
	var old: Variant = p.get_meta("tw") if p.has_meta("tw") else null
	if old is Tween and (old as Tween).is_valid():
		(old as Tween).kill()
	var tw: Tween = p.create_tween()
	tw.tween_property(p, "volume_db", db, secs)
	if stop_after:
		tw.tween_callback(p.stop)
	p.set_meta("tw", tw)


## Ambiente do lugar: troca suave entre "amb_copa", "amb_servidores"... ("" desliga).
func room(name: String, db: float = 0.0) -> void:
	if name == room_now:
		if name != "":
			loop(name, true, db)
		return
	if room_now != "":
		loop(room_now, false)
	room_now = name
	if name != "":
		loop(name, true, db)


# ---------------------------------------------------------------- vozes de "bichinho"

func warm_voice(pid: String) -> void:
	if pid == "" or voices.has(pid):
		return
	voices[pid] = []
	var pd: Dictionary = G.person(pid) if not pid.begins_with("cliente") else {}
	var prm: Dictionary = SfxLib.voice_params(pid, pd)
	_voice_f0[pid] = float(prm["f0"])
	var key: int = hash(pid)
	worker.push("voz:" + pid, func() -> Variant: return _render_voice(prm, key), 100)


static func _render_voice(prm: Dictionary, key: int) -> Variant:
	var out: Array = []
	for i in 6:
		out.append(SfxLib.syllable(prm, i, key + i * 101).pack(false))
	return out


## Uma letra do diálogo apareceu: a cada 2 letras sai uma sílaba na voz da pessoa.
func voice(pid: String, ch: String) -> void:
	if pid == "":
		return
	warm_voice(pid)
	var arr: Array = voices[pid]
	if arr.is_empty() or ch.strip_edges() == "" or ".,;:!?-()\"'".contains(ch):
		return
	var c: int = int(_voice_count.get(pid, 0)) + 1
	_voice_count[pid] = c
	var now: int = Time.get_ticks_msec()
	if c % 2 == 1 or now - _voice_ms < 55:
		return
	_voice_ms = now
	var low: String = ch.to_lower()
	var vi: int = "aeiou".find(low)
	if vi < 0:
		vi = "áéíóú".find(low)
	if vi < 0:
		vi = absi(low.unicode_at(0)) % 6
	var p: AudioStreamPlayer = _free_player("voz")
	p.stream = arr[vi]
	p.pitch_scale = 1.0 + float(absi(low.unicode_at(0)) % 5 - 2) * 0.03 + (0.06 if ch != low else 0.0)
	p.volume_db = -3.0
	p.bus = "Vozes"
	p.play()
	_meta[p] = ["voz", now]
	duck(-7.0, 0.3)


## "Hmm" curto (resposta errada) ou "plim" do chat na voz da pessoa.
func voice_hmm(pid: String) -> void:
	warm_voice(pid)
	var arr: Array = voices[pid]
	if arr.is_empty():
		return
	var p: AudioStreamPlayer = _free_player("voz")
	p.stream = arr[5]
	p.pitch_scale = 0.85
	p.volume_db = 0.0
	p.bus = "Vozes"
	p.play()
	_meta[p] = ["voz", Time.get_ticks_msec()]
	duck(-7.0, 0.4)


func voice_ping(pid: String) -> void:
	warm_voice(pid)
	var f0: float = float(_voice_f0.get(pid, 180.0))
	play("plim", clampf(f0 / 200.0, 0.6, 1.6), -2.0)


## Abaixa a música um pouco (alguém falando, vinheta tocando).
func duck(db: float, secs: float) -> void:
	if not opt("snd_duck", true):
		return
	_duck_target = minf(_duck_target, db)
	_duck_hold = maxf(_duck_hold, secs)


func _process(delta: float) -> void:
	for r in worker.poll():
		_receive(str(r[0]), r[1])
	# música: volume do jogador + "ducking"
	if _duck_hold > 0.0:
		_duck_hold -= delta
	else:
		_duck_target = 0.0
	_duck = move_toward(_duck, _duck_target, delta * (60.0 if _duck_target < _duck else 10.0))
	var mi: int = AudioServer.get_bus_index("Musica")
	if mi >= 0:
		AudioServer.set_bus_volume_db(mi, linear_to_db(maxf(bus_volume("Musica"), 0.0001)) + _duck + Music.bus_offset())


func _receive(key: String, r: Variant) -> void:
	done_jobs += 1
	if r == null:
		return
	if key.begins_with("sfx:"):
		var parts: PackedStringArray = key.split(":")
		var nm: String = parts[1]
		if not streams.has(nm):
			streams[nm] = []
		(streams[nm] as Array).append(SynthBuf.wav(r))
		if nm == "amb_base" and _amb_want:
			ambience(true)
		if _loop_want.has(nm) and bool(_loop_want[nm][0]):
			var w: Array = _loop_want[nm]
			loop(nm, true, float(w[1]), float(w[2]), str(w[3]))
	elif key.begins_with("voz:"):
		var pid: String = key.substr(4)
		var arr: Array = []
		for p in r:
			arr.append(SynthBuf.wav(p))
		voices[pid] = arr


## Tudo gerado?
func all_ready() -> bool:
	return worker.pending() == 0


func _exit_tree() -> void:
	worker.stop()
