class_name UxPrefs
extends RefCounted
## [leva I] Preferências de experiência: ritmo padrão, relógio no PC, meio expediente, vagas, sequência, tutorial.

## Marcado pelo botão "Bater o ponto" do 1º dia (testes que chamam start_day direto não entram no tutorial).
static var want_tutorial: bool = false

const HALF_END: float = 780.0  # meio expediente: 09:00 às 13:00
const HALF_TASKS: int = 3
const SPEED_NAMES: Array = ["Tranquilo", "Normal", "Corrido"]


static func settings() -> Dictionary:
	return G.save["settings"]


## Ritmo do relógio: "Tranquilo" até Júnior, a menos que ele tenha escolhido outro.
static func apply_default_speed() -> void:
	var s: Dictionary = settings()
	if bool(s.get("speed_user", false)):
		return
	s["speed"] = 0 if G.best_cargo() <= 1 else 1


static func set_speed(i: int) -> void:
	settings()["speed"] = clampi(i, 0, 2)
	settings()["speed_user"] = true


## Relógio para enquanto ele está no computador (opcional).
static func pc_stop() -> bool:
	return bool(settings().get("pc_stop", false))


static func half_day() -> bool:
	return bool(settings().get("half_day", false))


static func all_open() -> bool:
	return bool(settings().get("all_jobs", false)) or bool(settings().get("all_unlocked", false))


# ---------------------------------------------------------------- vagas

## Cargo pedido para abrir a vaga sem aviso: pequena 0, média Júnior (ou 3 dias), grande Pleno.
static func size_open(sz: String) -> bool:
	if all_open():
		return true
	match sz:
		"media":
			return G.best_cargo() >= 1 or int(G.save.get("days", 0)) >= 3
		"grande":
			return G.best_cargo() >= 2
	return true


static func size_need(sz: String) -> String:
	match sz:
		"media":
			return "Abre com Júnior em alguma empresa ou 3 dias de trabalho."
		"grande":
			return "Pede Pleno em outra empresa. Aqui o SQL é pesado (CTE, janelas)."
	return ""


static func recommended_size() -> String:
	var bc: int = G.best_cargo()
	if bc >= 2:
		return "grande"
	if bc >= 1 or int(G.save.get("days", 0)) >= 3:
		return "media"
	return "pequena"


# ---------------------------------------------------------------- progresso entre dias

## Dias seguidos (data real) com pelo menos um expediente.
static func streak() -> int:
	var days: Dictionary = {}
	for h in G.save.get("history", []):
		days[str(h.get("d", ""))] = true
	var t: int = int(Time.get_unix_time_from_system())
	var n: int = 0
	var started: bool = false
	for i in 400:
		var iso: String = Time.get_date_string_from_unix_time(t - i * 86400)
		if days.has(iso):
			n += 1
			started = true
		elif i == 0:
			continue  # hoje ainda não jogou: conta a partir de ontem
		else:
			break
	return n if started else 0


static func concepts_seen() -> int:
	return (G.save.get("concepts", {}) as Dictionary).keys().filter(func(k: Variant) -> bool: return str(k) != "").size()


static func concepts_total() -> int:
	return Concepts.INFO.size()


# ---------------------------------------------------------------- tutorial

static func tutorial_due(company: String) -> bool:
	if bool(G.save.get("tutorial_done", false)):
		return false
	if int(G.save.get("days", 0)) > 0:
		return false
	return str(G.COMPANIES.get(company, {}).get("size_id", "")) == "pequena"
