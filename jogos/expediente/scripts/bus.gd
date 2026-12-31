extends Node
## Barramento de sinais (autoload "Bus"). Sistemas novos escutam aqui em vez de editar o Day.

signal day_started(day: Day)
signal minute(m: int)  # a cada minuto do relógio do jogo (09:00 = 540)
signal hour(h: int)
signal task_arrived(t: Dictionary)
signal delivered(t: Dictionary, res: Dictionary)
signal day_ending(day: Day, r: Dictionary)
signal day_ended(r: Dictionary)
signal talk_opened(pid: String)
signal world_log(kind: String, data: Dictionary)  # algo aconteceu no prédio (café, elevador, venda...)
signal toast(text: String, color: Color)
signal screen_changed(name: String)  # title, pick, briefing, day, report, home, street...


## Lista os scripts de uma pasta (funciona também no jogo exportado, onde vira .gd.remap / .gdc).
static func scripts_in(dir: String) -> Array:
	var out: Array = []
	var d: DirAccess = DirAccess.open(dir)
	if d == null:
		return out
	var names: Array = []
	for f in d.get_files():
		var n: String = f
		if n.ends_with(".remap"):
			n = n.trim_suffix(".remap")
		if n.ends_with(".gdc"):
			n = n.trim_suffix(".gdc") + ".gd"
		if not n.ends_with(".gd") or n.begins_with("_"):
			continue
		if not names.has(n):
			names.append(n)
	names.sort()
	for n in names:
		var s: Variant = load(dir.path_join(n))
		if s is Script:
			out.append(s)
	return out
