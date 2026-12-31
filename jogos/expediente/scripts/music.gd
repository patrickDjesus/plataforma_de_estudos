extends Node
## Música do jogo (autoload "Music"), gerada em código pelo MusicGen numa thread.
## Cada clima tem 5 faixas (harmonia, ritmo, melodia, tique, pulso) tocando juntas em loop num
## AudioStreamSynchronized; a tensão do prazo sobe o tique-taque e o coração. Troca de clima na
## virada do compasso, com fade. Durante o expediente o clima segue o relógio sozinho:
## manhã lo-fi, almoço bossa, tarde foco, 17h tensa. Depois: noite/casa calma, rua, título.

var tension: float = 0.0  # 0..1 (prazo apertado, crise) vindo de fora
var mood: String = "calmo"  # calmo, foco, tenso, festa, noite, casa, rua (+ manha, almoco, tarde, fim, titulo)
var deadline_tension: float = 0.0  # calculada pelo sistema do dia (pedidos perto do prazo)
var _t_smooth: float = 0.0

var worker: AudioWorker = AudioWorker.new()
var cache: Dictionary = {}  # clima resolvido -> {stream, bar, secs}
var stings: Dictionary = {}  # nome -> AudioStreamWAV
var players: Array = []
var cur: int = -1  # player tocando
var cur_mood: String = ""
var cur_start_ms: int = 0
var want: String = ""
var _switch_id: int = 0
var sting_player: AudioStreamPlayer
var _sting_left: float = 0.0
var auto: bool = false
var _auto_slot: String = ""
var day_seed: int = 0
var _muffles: Dictionary = {}  # motivo -> cutoff
var _muffle_hz: float = 20000.0
var _offset_db: float = 0.0
var stopped: bool = false

const STING_NAMES: Array = ["vitoria", "feliz", "neutro", "promocao", "fanfarra", "wahwah", "misterio", "erro", "fim"]


func _ready() -> void:
	for i in 2:
		var p: AudioStreamPlayer = AudioStreamPlayer.new()
		p.bus = "Musica"
		p.volume_db = -60.0
		add_child(p)
		players.append(p)
	sting_player = AudioStreamPlayer.new()
	sting_player.bus = "Musica"
	add_child(sting_player)
	day_seed = _seed_today()
	_request("titulo", 90)
	for s in STING_NAMES:
		var sc: String = s
		worker.push("sting:" + s, func() -> Variant: return _render_sting(sc), 40)
	Bus.day_started.connect(_on_day_started)
	Bus.minute.connect(_on_minute)
	Bus.day_ending.connect(func(_d: Day, _r: Dictionary) -> void:
		auto = false
		_fade_all(2.0))
	Bus.screen_changed.connect(_on_screen)


static func _render_sting(nm: String) -> Variant:
	var b: SynthBuf = MusicGen.sting(nm)
	return b.pack(false) if b != null else null


static func _render_mood(m: String, seed: int) -> Variant:
	var r: Dictionary = MusicGen.render(m, seed)
	var packs: Array = []
	for nm in MusicGen.STEMS:
		packs.append((r["stems"][nm] as SynthBuf).pack(true))
	return {"mood": r["mood"], "bar": r["bar"], "secs": r["secs"], "packs": packs}


func _seed_today() -> int:
	if Life.has_method("iso"):
		return absi(hash(Life.iso())) % 100000
	return absi(hash(Time.get_date_string_from_system())) % 100000


func _request(m: String, prio: int = 50) -> void:
	var rm: String = MusicGen.resolve(m)
	if cache.has(rm) or worker.has("mood:" + rm):
		return
	var seed: int = day_seed
	worker.push("mood:" + rm, func() -> Variant: return _render_mood(rm, seed), prio)


# ---------------------------------------------------------------- interface

func set_tension(v: float) -> void:
	tension = clampf(v, 0.0, 1.0)


func set_deadline_tension(v: float) -> void:
	deadline_tension = clampf(v, 0.0, 1.0)


func set_mood(m: String) -> void:
	mood = m
	stopped = false
	var rm: String = MusicGen.resolve(m)
	want = rm
	if cache.has(rm):
		_switch(rm)
	else:
		_request(rm, 95)


## Toca um tema curto (vitoria, promocao, misterio, erro, fanfarra, wahwah, neutro, fim).
## A música abaixa enquanto ele toca. Ainda não gerado: ignorado.
func sting(name: String) -> void:
	var nm: String = {"promo": "promocao", "vitória": "vitoria", "mistério": "misterio"}.get(name, name)
	if not stings.has(nm):
		return
	sting_player.stream = stings[nm]
	sting_player.volume_db = 0.0
	sting_player.play()
	_sting_left = (stings[nm] as AudioStreamWAV).get_length()


func stop() -> void:
	stopped = true
	want = ""
	_fade_all(1.5)


## Música abafada (pausa, elevador). on=false tira esse motivo.
func muffle(reason: String, on: bool, cutoff: float = 900.0) -> void:
	if on:
		_muffles[reason] = cutoff
	else:
		_muffles.erase(reason)


## O Sfx usa para somar no volume do barramento.
func bus_offset() -> float:
	return _offset_db


func ready_moods() -> Array:
	return cache.keys()


# ---------------------------------------------------------------- relógio do dia

func mood_for_minute(m: int) -> String:
	if m < 690:
		return "manha"
	if m < 810:
		return "almoco"
	if m < 1020:
		return "tarde"
	return "fim"


func _on_day_started(d: Day) -> void:
	var s: int = _seed_today()
	if s != day_seed:
		day_seed = s
		for k in cache.keys():
			if k != "titulo" and k != cur_mood:
				cache.erase(k)
	auto = true
	_auto_slot = ""
	_on_minute(int(d.minute))


func _on_minute(m: int) -> void:
	if not auto:
		return
	var slot: String = mood_for_minute(m)
	# o próximo clima começa a ser gerado 25 min antes
	var nxt: String = mood_for_minute(m + 25)
	if nxt != slot:
		_request(nxt, 30)
	if slot != _auto_slot:
		_auto_slot = slot
		set_mood(slot)


func _on_screen(name: String) -> void:
	match name:
		"title", "pick", "briefing":
			auto = false
			set_mood("titulo")
		"day":
			pass
		"report":
			auto = false
			deadline_tension = 0.0
			get_tree().create_timer(3.5).timeout.connect(func() -> void:
				if not auto:
					set_mood("noite"))
		"home", "casa":
			auto = false
			set_mood("casa")
		"street", "rua":
			auto = false
			set_mood("rua")


# ---------------------------------------------------------------- troca de clima

func _switch(rm: String) -> void:
	if stopped:
		return
	if rm == cur_mood and cur >= 0 and (players[cur] as AudioStreamPlayer).playing:
		return
	_switch_id += 1
	var my: int = _switch_id
	var delay: float = 0.0
	if cur >= 0 and (players[cur] as AudioStreamPlayer).playing and cache.has(cur_mood):
		var bar: float = float(cache[cur_mood]["bar"])
		var el: float = float(Time.get_ticks_msec() - cur_start_ms) / 1000.0
		delay = bar - fmod(el, bar)
		if delay > 2.5:
			delay = fmod(delay, bar / 2.0)
	if delay < 0.05:
		_start(rm, my)
	else:
		get_tree().create_timer(delay).timeout.connect(func() -> void: _start(rm, my))


func _start(rm: String, my: int) -> void:
	if my != _switch_id or not cache.has(rm) or stopped:
		return
	var old: int = cur
	var ni: int = 0 if cur != 0 else 1
	var p: AudioStreamPlayer = players[ni]
	p.stop()
	p.stream = cache[rm]["stream"]
	p.volume_db = -40.0
	p.play()
	cur = ni
	cur_mood = rm
	cur_start_ms = Time.get_ticks_msec()
	var fade: float = clampf(float(cache[rm]["bar"]) * 0.6, 1.2, 2.5)
	var tw: Tween = p.create_tween()
	tw.tween_property(p, "volume_db", 0.0, fade if old >= 0 else 2.5).set_trans(Tween.TRANS_SINE)
	if old >= 0:
		var op: AudioStreamPlayer = players[old]
		var tw2: Tween = op.create_tween()
		tw2.tween_property(op, "volume_db", -50.0, fade).set_trans(Tween.TRANS_SINE)
		tw2.tween_callback(func() -> void:
			if cur != old:
				op.stop())
	_apply_stems(true)


func _fade_all(secs: float) -> void:
	_switch_id += 1
	for pl in players:
		var p: AudioStreamPlayer = pl
		if p.playing:
			var tw: Tween = p.create_tween()
			tw.tween_property(p, "volume_db", -60.0, secs)
			tw.tween_callback(p.stop)
	cur_mood = ""
	cur = -1


func _apply_stems(force: bool = false) -> void:
	if cur < 0:
		return
	var s: Variant = (players[cur] as AudioStreamPlayer).stream
	if not (s is AudioStreamSynchronized):
		return
	var sy: AudioStreamSynchronized = s
	var t: float = _t_smooth
	var vols: Array = [0.0, 0.0, -3.0 * t, _db(smoothstep(0.08, 0.55, t)), _db(smoothstep(0.65, 1.0, t))]
	for i in mini(vols.size(), sy.stream_count):
		if force or absf(sy.get_sync_stream_volume(i) - float(vols[i])) > 0.2:
			sy.set_sync_stream_volume(i, float(vols[i]))


static func _db(x: float) -> float:
	return -80.0 if x <= 0.001 else linear_to_db(x)


func _process(delta: float) -> void:
	for r in worker.poll():
		_receive(str(r[0]), r[1])
	var target: float = maxf(tension, deadline_tension)
	_t_smooth = move_toward(_t_smooth, target, delta * 0.35)
	_apply_stems()
	# vinheta abaixa a música
	var want_off: float = 0.0
	if _sting_left > 0.0:
		_sting_left -= delta
		want_off = -11.0
	_offset_db = move_toward(_offset_db, want_off, delta * (40.0 if want_off < _offset_db else 8.0))
	# abafado
	var hz: float = 20000.0
	for k in _muffles:
		hz = minf(hz, float(_muffles[k]))
	_muffle_hz = lerpf(_muffle_hz, hz, clampf(delta * 5.0, 0.0, 1.0))
	var bi: int = AudioServer.get_bus_index("Musica")
	if bi >= 0 and AudioServer.get_bus_effect_count(bi) > 0:
		var lp: AudioEffect = AudioServer.get_bus_effect(bi, 0)
		if lp is AudioEffectLowPassFilter:
			(lp as AudioEffectLowPassFilter).cutoff_hz = _muffle_hz
			AudioServer.set_bus_effect_enabled(bi, 0, _muffle_hz < 19000.0)


func _receive(key: String, r: Variant) -> void:
	if r == null:
		return
	if key.begins_with("sting:"):
		stings[key.substr(6)] = SynthBuf.wav(r)
	elif key.begins_with("mood:"):
		var d: Dictionary = r
		var sy: AudioStreamSynchronized = AudioStreamSynchronized.new()
		var packs: Array = d["packs"]
		sy.stream_count = packs.size()
		for i in packs.size():
			sy.set_sync_stream(i, SynthBuf.wav(packs[i]))
			sy.set_sync_stream_volume(i, -80.0 if i >= 3 else 0.0)
		cache[str(d["mood"])] = {"stream": sy, "bar": float(d["bar"]), "secs": float(d["secs"])}
		if want == str(d["mood"]):
			_switch(want)


func _exit_tree() -> void:
	worker.stop()
