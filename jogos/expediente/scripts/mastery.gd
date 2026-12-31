class_name Mastery
extends RefCounted
## Memória por conceito (dias reais), sem castigo: quem esquece vira "Bom para revisar (+15%)".
## save.mastery[id] = {s: estabilidade em dias, last: "AAAA-MM-DD", ok, err, h: "oox", gday: 1º dia de jogo, top: maior estado}

const NOVO: String = "novo"
const COMECANDO: String = "comecando"
const FIXANDO: String = "fixando"
const FIRME: String = "firme"
const REVISAR: String = "revisar"
const NAMES: Dictionary = {"novo": "Novo", "comecando": "Começando", "fixando": "Fixando", "firme": "Firme", "revisar": "Bom para revisar (+15%)"}
const SHORT: Dictionary = {"novo": "Novo", "comecando": "Começando", "fixando": "Fixando", "firme": "Firme", "revisar": "Revisar +15%"}
const COLORS: Dictionary = {"novo": Color("64748b"), "comecando": Color("38bdf8"), "fixando": Color("a78bfa"), "firme": Color("34d399"), "revisar": Color("fbbf24")}
const RANK: Dictionary = {"novo": 0, "comecando": 1, "fixando": 2, "revisar": 2, "firme": 3}
const REVIEW_BONUS: float = 1.15

static var today_override: String = ""  # testes


static func all() -> Dictionary:
	return G.ensure("mastery", {})


static func today() -> String:
	return today_override if today_override != "" else G.today_iso()


static func _days_between(a: String, b: String) -> float:
	if a == "" or b == "":
		return 0.0
	var ta: int = Time.get_unix_time_from_datetime_string(a + "T12:00:00")
	var tb: int = Time.get_unix_time_from_datetime_string(b + "T12:00:00")
	return max(0.0, float(tb - ta) / 86400.0)


static func rec(id: String) -> Dictionary:
	var m: Dictionary = all()
	return m.get(id, {})


## Força 0..1 (memória): exp(-dias/estabilidade).
static func strength(id: String) -> float:
	var r: Dictionary = rec(id)
	if r.is_empty() or int(r.get("ok", 0)) == 0:
		return 0.0
	var d: float = _days_between(str(r.get("last", "")), today())
	return exp(-d / max(0.3, float(r.get("s", 1.0))))


static func state(id: String) -> String:
	var r: Dictionary = rec(id)
	if r.is_empty():
		return NOVO
	var ok: int = int(r.get("ok", 0))
	if ok == 0:
		return COMECANDO
	var s: float = float(r.get("s", 1.0))
	var R: float = strength(id)
	if R < 0.5:
		return REVISAR if int(RANK[str(r.get("top", NOVO))]) >= 2 else COMECANDO
	if s >= 7.0 and R >= 0.8:
		return FIRME
	if ok >= 2 and s >= 2.0:
		return FIXANDO
	return COMECANDO


## Bom para rever hoje (memória caindo), mesmo se ainda é "Começando".
static func due(id: String) -> bool:
	var r: Dictionary = rec(id)
	return not r.is_empty() and int(r.get("ok", 0)) > 0 and strength(id) < 0.6


static func state_name(id: String) -> String:
	return str(NAMES[state(id)])


## Visto pelo menos uma vez (libera a página do Manual).
static func seen(id: String) -> bool:
	return not rec(id).is_empty()


static func at_least(id: String, st: String) -> bool:
	return int(RANK[state(id)]) >= int(RANK[st])


## Dias de jogo desde a 1ª vez (o "Travei" é grátis nos 2 primeiros).
static func game_days_since_first(id: String) -> int:
	var r: Dictionary = rec(id)
	if r.is_empty():
		return 0
	return int(G.save.get("days", 0)) - int(r.get("gday", int(G.save.get("days", 0))))


static func travei_free(id: String) -> bool:
	return game_days_since_first(id) < 2


## O conceito apareceu (pedido aberto): cria o registro.
static func touch(id: String) -> void:
	if not Concepts.TRACK.has(id):
		return
	var m: Dictionary = all()
	if not m.has(id):
		m[id] = {"s": 0.5, "last": "", "ok": 0, "err": 0, "h": "", "gday": int(G.save.get("days", 0)), "top": NOVO}


## Resultado de uma entrega. kind: "forte" (de primeira, sem dica), "fraco" (com dica ou 2ª tentativa), "erro".
static func record(id: String, kind: String) -> void:
	if not Concepts.TRACK.has(id):
		return
	touch(id)
	var r: Dictionary = all()[id]
	var s: float = float(r.get("s", 0.5))
	var R: float = strength(id)
	var same_day: bool = str(r.get("last", "")) == today() and int(r["ok"]) > 0
	match kind:
		"forte", "fraco" when same_day:
			# repetir no mesmo dia ajuda pouco: o que fixa é voltar em outro dia
			s = max(1.0, s * 1.1)
			r["ok"] = int(r["ok"]) + 1
		"forte":
			# revisar no tempo certo (memória já caindo) rende mais
			s = max(1.0, s * (2.2 + (0.6 if R < 0.7 and int(r["ok"]) > 0 else 0.0)))
			r["ok"] = int(r["ok"]) + 1
			r["last"] = today()
		"fraco":
			s = max(1.0, s * 1.3)
			r["ok"] = int(r["ok"]) + 1
			r["last"] = today()
		_:
			s = max(0.5, s * 0.5)
			r["err"] = int(r["err"]) + 1
	r["s"] = snappedf(s, 0.01)
	r["h"] = (str(r.get("h", "")) + ("x" if kind == "erro" else "o")).right(8)
	var st: String = state(id)
	if int(RANK[st]) > int(RANK[str(r.get("top", NOVO))]) and st != REVISAR:
		r["top"] = st


## Foto dos estados (para o relatório do dia).
static func snapshot() -> Dictionary:
	var out: Dictionary = {}
	for id in all():
		out[id] = state(id)
	return out


## Estados para o código do site: {id: "n|c|f|F|r"}.
static func site_map() -> Dictionary:
	var code: Dictionary = {"novo": "n", "comecando": "c", "fixando": "f", "firme": "F", "revisar": "r"}
	var out: Dictionary = {}
	for id in all():
		out[id] = code[state(id)]
	return out


## Conceito "na fronteira": ainda não visto e com os pré-requisitos já em Começando ou mais.
static func frontier(id: String) -> bool:
	if seen(id):
		return false
	for p in Concepts.prereqs(id):
		if not seen(str(p)) or state(str(p)) == NOVO:
			return false
	return true


static func prereqs_ok(id: String) -> bool:
	for p in Concepts.prereqs(id):
		if not seen(str(p)):
			return false
	return true


## Erros clássicos (lint/mutante) para o Manual.
static func add_mistake(kind: String) -> void:
	var mk: Dictionary = G.ensure("mistakes", {})
	mk[kind] = int(mk.get(kind, 0)) + 1
