extends Node
## Vida fora do trabalho e calendário (autoload "Life"). A leva E amplia (casa, rua, contas).
## Calendário: o jogo começa na segunda, 4 de janeiro de 2027; cada expediente é um dia útil.
## G.save["life"] = {"day": int (dias corridos, inclui fins de semana), ...}

const WEEK: Array = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"]
const MONTHS: Array = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"]
const START_UNIX: int = 1799020800  # 2027-01-04 00:00 UTC


func _ready() -> void:
	data()  # G já carregou o save (autoload antes deste)


func data() -> Dictionary:
	var d: Dictionary = G.ensure("life", {})
	if not d.has("day"):
		# saves antigos: cada dia trabalhado vira um dia útil
		var worked: int = int(G.save.get("days", 0))
		d["day"] = worked / 5 * 7 + worked % 5
	return d


## Dia corrido de hoje (0 = segunda 4/1/2027).
func day_index() -> int:
	return int(data()["day"])


## 0 = segunda ... 6 = domingo
func weekday() -> int:
	return day_index() % 7


func is_weekend() -> bool:
	return weekday() >= 5


func date_dict(offset: int = 0) -> Dictionary:
	return Time.get_datetime_dict_from_unix_time(START_UNIX + (day_index() + offset) * 86400)


## "Sexta, 8 de janeiro"
func label(offset: int = 0) -> String:
	var dd: Dictionary = date_dict(offset)
	var wd: int = (day_index() + offset) % 7
	return "%s, %d de %s" % [WEEK[wd], int(dd["day"]), MONTHS[int(dd["month"]) - 1]]


## Data ISO do jogo (para datas no banco do mundo).
func iso(offset: int = 0) -> String:
	var dd: Dictionary = date_dict(offset)
	return "%04d-%02d-%02d" % [int(dd["year"]), int(dd["month"]), int(dd["day"])]


## Avança o calendário (chamado ao fim de cada dia de trabalho; pula o fim de semana se não houver nada nele).
func advance(days: int = 1) -> void:
	data()["day"] = day_index() + days


func next_workday() -> void:
	advance(1)
	while is_weekend() and not bool(G.save.get("settings", {}).get("weekends", false)):
		advance(1)
