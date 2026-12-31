class_name Inbox
extends RefCounted
## Caixa de mensagens do jogador (e-mail e grupo da firma), por empresa. Só dados; a tela fica no PC.
## Qualquer sistema pode mandar: Inbox.mail("lucia", "Assunto", "Texto"), Inbox.group("jorge", "bom dia!").
## Mail: {id, d (dia de casa), m (minuto), from, subj, body, tag, sql, read, choices?:[{id,label}], picked?}


static func _box(kind: String, c: String = "") -> Array:
	if c == "":
		c = G.company
	var car: Dictionary = G.career(c)
	if not car.has(kind) or typeof(car[kind]) != TYPE_ARRAY:
		car[kind] = []
	return car[kind]


static func _now() -> Array:
	var m: float = 540.0
	var tree: SceneTree = Engine.get_main_loop() as SceneTree
	if tree:
		var d: Node = tree.root.find_child("Day*", true, false)
		if d is Day:
			m = (d as Day).minute
	return [int(G.career(G.company).get("days", 0)), int(m)]


## Manda um e-mail. `extra` pode ter: tag, sql (anexo), choices [{id,label}], key (evita repetir).
static func mail(from_pid: String, subj: String, body: String, extra: Dictionary = {}) -> Dictionary:
	var box: Array = _box("inbox")
	if extra.has("key"):
		for m in box:
			if str(m.get("key", "")) == str(extra["key"]):
				return m
	var t: Array = _now()
	var m: Dictionary = {"id": "%d_%d_%d" % [t[0], t[1], box.size()], "d": t[0], "m": t[1], "from": from_pid,
		"subj": subj, "body": body, "read": false}
	for k in extra:
		m[k] = extra[k]
	box.push_front(m)
	if box.size() > 80:
		box.resize(80)
	Bus.world_log.emit("mail", m)
	return m


static func mails() -> Array:
	return _box("inbox")


static func unread() -> int:
	var n: int = 0
	for m in _box("inbox"):
		if not bool(m.get("read", false)):
			n += 1
	return n


## Mensagem no grupo da firma (aparece no app Grupo; guarda as últimas 60).
static func group(pid: String, text: String) -> void:
	var box: Array = _box("grupo")
	var t: Array = _now()
	box.append({"d": t[0], "m": t[1], "from": pid, "text": text})
	if box.size() > 60:
		box.pop_front()
	Bus.world_log.emit("group", {"from": pid, "text": text})


static func group_msgs() -> Array:
	return _box("grupo")
