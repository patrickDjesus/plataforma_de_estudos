extends Node
## Vida fora do trabalho e calendário (autoload "Life"). Leva E: casa, rua, dinheiro, freelas.
## Calendário: o jogo começa na segunda, 4 de janeiro de 2027; cada expediente é um dia útil.
## G.save["life"] = {"day": int (dias corridos, inclui fins de semana), "home", "items", "savings",
##   "week", "payslips", "ledger", "buffs", "cafe", "books", "bar", "freela", "bolso", "streak", "eve", ...}
## Regras: dinheiro nunca compra nota nem cargo; contas nunca deixam o saldo negativo.

const WEEK: Array = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"]
const MONTHS: Array = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"]
const START_UNIX: int = 1799020800  # 2027-01-04 00:00 UTC

## moradias: mudança (caução), aluguel e contas por semana, rendimento da poupança por semana
const HOMES: Dictionary = {
	"quitinete": {"name": "Quitinete", "move": 0, "rent": 700, "bills": 300, "rate": 0.01, "w": 300.0},
	"ape": {"name": "Apê de 1 quarto", "move": 2400, "rent": 2400, "bills": 700, "rate": 0.015, "w": 430.0},
	"varanda": {"name": "Apê com varanda", "move": 6500, "rent": 6500, "bills": 1500, "rate": 0.02, "w": 470.0},
	"cobertura": {"name": "Cobertura", "move": 18000, "rent": 18000, "bills": 3500, "rate": 0.03, "w": 560.0},
}
const HOME_ORDER: Array = ["quitinete", "ape", "varanda", "cobertura"]
const PET_FOOD: Dictionary = {"peixe": 35, "gato": 140, "cachorro": 210}  # ração por semana
const EVE_START: float = 1090.0  # 18:10, saindo do prédio
const MORNING: float = 420.0  # 07:00
const FREELA_MAX: int = 3

## fase do dia fora do trabalho (só na memória): "eve" (noite depois do expediente), "morning", "weekend"
var phase: String = "eve"
var clock: float = EVE_START
var pending_payslip: Dictionary = {}


func _ready() -> void:
	data()  # G já carregou o save (autoload antes deste)
	Bus.day_ending.connect(_on_day_ending)
	Bus.day_ended.connect(_on_day_ended)


func _defaults() -> Dictionary:
	return {
		"home": "quitinete", "items": {}, "pets": [], "savings": 0.0,
		"week": {"n": 1, "days": [], "earned": 0.0, "extra": 0.0}, "payslips": [], "ledger": [],
		"buffs": {"cafe": 0, "hints": 0}, "cafe": {"last": -1, "streak": 0, "done": 0, "lastok": -1},
		"books": {}, "read_day": -1, "bar": {"last": -1, "best": 0, "games": 0},
		"freela": {"night": -1, "done": 0, "total": 0, "earned": 0.0, "mins": 0, "log": []},
		"bolso": {"day": -1, "done": [], "cash": 0.0}, "streak": {"last": "", "n": 0, "best": 0},
		"eve": {}, "desk": {}, "visits": {}, "wiki": 0,
	}


func data() -> Dictionary:
	var d: Dictionary = G.ensure("life", {})
	if not d.has("day"):
		# saves antigos: cada dia trabalhado vira um dia útil
		var worked: int = int(G.save.get("days", 0))
		d["day"] = worked / 5 * 7 + worked % 5
	var defs: Dictionary = _defaults()
	for k in defs:
		if not d.has(k) or typeof(d[k]) != typeof(defs[k]):
			d[k] = defs[k]
	if not HOMES.has(str(d["home"])):
		d["home"] = "quitinete"
	return d


## Dia corrido de hoje (0 = segunda 4/1/2027).
func day_index() -> int:
	return int(data()["day"])


## 0 = segunda ... 6 = domingo
func weekday() -> int:
	return day_index() % 7


func is_weekend() -> bool:
	return weekday() >= 5


func weekends_on() -> bool:
	return bool(G.save.get("settings", {}).get("weekends", false))


func set_weekends(on: bool) -> void:
	G.save["settings"]["weekends"] = on
	G.write_save()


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
	while is_weekend() and not weekends_on():
		advance(1)


# ---------------------------------------------------------------- fases (noite, manhã, fim de semana)

## Texto do topo nas cenas: "Sexta, 8 de janeiro · 18:10"
func now_label() -> String:
	var lb: String = label()
	if phase == "eve":
		lb = str(data()["eve"].get("label", label()))
	return "%s · %s" % [lb, UI.hhmm(clock)]


## Dia corrido da noite atual (o calendário já virou para o próximo dia útil no fim do expediente).
func night_index() -> int:
	if phase == "eve":
		return int(data()["eve"].get("di", day_index() - 1))
	return day_index()


func pass_time(mins: float) -> void:
	clock = minf(clock + mins, 1439.0)


func late() -> bool:
	return clock >= 1380.0


## Dormir: noite depois do trabalho vira manhã do dia útil (já marcado); no fim de semana passa um dia.
func sleep() -> void:
	if phase == "weekend":
		advance(1)
		while is_weekend() and not weekends_on():
			advance(1)
	phase = "weekend" if is_weekend() else "morning"
	clock = MORNING
	_streak_tick()
	G.write_save()


## "Ir para o trabalho" num sábado/domingo: pula direto para segunda.
func skip_weekend() -> void:
	while is_weekend():
		advance(1)
	phase = "morning"
	clock = MORNING


## Atalho "Próximo dia aqui": a noite passa sem cenas (o holerite continua pendente para mostrar).
func skip_evening() -> void:
	phase = "morning"
	clock = MORNING


# ---------------------------------------------------------------- fim do expediente

func _on_day_ending(_day: Variant, _pre: Dictionary) -> void:
	var d: Dictionary = data()
	d["eve"] = {"wd": weekday(), "di": day_index(), "label": label(), "company": G.company}


func _on_day_ended(r: Dictionary) -> void:
	var d: Dictionary = data()
	var eve: Dictionary = d["eve"]
	if eve.is_empty():
		eve = {"wd": (day_index() + 6) % 7, "di": day_index() - 1, "label": label(-1), "company": G.company}
		d["eve"] = eve
	var earned: float = float(r.get("earned", 0.0))
	var spent: float = float(r.get("spent", 0.0))
	eve["earned"] = earned
	eve["grade"] = str(r.get("grade", ""))
	eve["mins"] = int(r.get("mins", 0))
	var cname: String = str(G.COMPANIES.get(G.company, {}).get("name", G.company))
	ledger_add("salario", "Expediente: " + cname, earned, int(eve["di"]), G.company)
	if spent > 0.0:
		ledger_add("presentes", "Presentes para colegas", -spent, int(eve["di"]), G.company)
	var w: Dictionary = d["week"]
	w["earned"] = float(w["earned"]) + earned
	(w["days"] as Array).append({"label": WEEK[int(eve["wd"])], "v": earned, "c": cname, "grade": eve["grade"]})
	_streak_tick()
	phase = "eve"
	clock = EVE_START
	if int(eve["wd"]) == 4:
		pending_payslip = close_week()
	G.write_save()


# ---------------------------------------------------------------- dinheiro

func money() -> float:
	return float(G.save.get("money", 0.0))


func ledger_add(cat: String, desc: String, v: float, di: int = -1, emp: String = "") -> void:
	var d: Dictionary = data()
	var lg: Array = d["ledger"]
	lg.append({"d": night_index() if di < 0 else di, "cat": cat, "desc": desc, "v": snappedf(v, 0.01), "emp": emp,
		"h": int(clock)})
	if lg.size() > 600:
		lg.remove_at(0)


## Ganho fora do salário (freela, prêmio, cashback). Entra no extrato e no holerite.
func earn(v: float, cat: String, desc: String) -> void:
	if v <= 0.0:
		return
	G.save["money"] = money() + v
	ledger_add(cat, desc, v)
	var w: Dictionary = data()["week"]
	w["extra"] = float(w.get("extra", 0.0)) + v
	G.write_save()


## Gasto: só passa se tiver saldo (nunca deixa negativo). Devolve true se pagou.
func spend(v: float, cat: String, desc: String) -> bool:
	if v > money() + 0.001:
		return false
	G.save["money"] = money() - v
	ledger_add(cat, desc, -v)
	G.write_save()
	return true


func deposit(v: float) -> bool:
	v = minf(v, money())
	if v <= 0.0:
		return false
	var d: Dictionary = data()
	G.save["money"] = money() - v
	d["savings"] = float(d["savings"]) + v
	ledger_add("poupanca", "Depósito na poupança", -v)
	G.write_save()
	return true


func withdraw(v: float) -> bool:
	var d: Dictionary = data()
	v = minf(v, float(d["savings"]))
	if v <= 0.0:
		return false
	d["savings"] = float(d["savings"]) - v
	G.save["money"] = money() + v
	ledger_add("poupanca", "Saque da poupança", v)
	G.write_save()
	return true


## Contas da semana pela moradia. Até Júnior, a quitinete sai pelo mínimo.
func bills() -> Array:
	var d: Dictionary = data()
	var hk: String = str(d["home"])
	var h: Dictionary = HOMES[hk]
	var rent: float = float(h["rent"])
	var util: float = float(h["bills"]) * 0.6
	var food: float = float(h["bills"]) * 0.4
	if hk == "quitinete" and G.best_cargo() <= 1:
		rent = 200.0
		util = 60.0
		food = 40.0
	var out: Array = [
		{"n": "Aluguel (%s)" % h["name"], "v": rent, "cat": "aluguel"},
		{"n": "Luz, água e internet", "v": util, "cat": "contas"},
		{"n": "Mercado", "v": food, "cat": "mercado"},
	]
	for p in d["pets"]:
		var kind: String = str((p as Dictionary).get("kind", ""))
		if PET_FOOD.has(kind):
			out.append({"n": "Ração de %s" % str(p.get("name", kind)), "v": float(PET_FOOD[kind]), "cat": "pet"})
	return out


## Fecha a semana (sexta): mostra os salários, paga as contas sem deixar negativo e rende a poupança.
func close_week() -> Dictionary:
	var d: Dictionary = data()
	var w: Dictionary = d["week"]
	var h: Dictionary = HOMES[str(d["home"])]
	var before: float = money()
	var bl: Array = bills()
	var total: float = 0.0
	for b in bl:
		total += float(b["v"])
	var paid: float = 0.0
	var lines: Array = []
	for b in bl:
		var can: float = clampf(money(), 0.0, float(b["v"]))
		G.save["money"] = money() - can
		paid += can
		if can > 0.0:
			ledger_add(str(b["cat"]), str(b["n"]), -can)
		lines.append({"n": b["n"], "v": float(b["v"]), "paid": can})
	var sv: float = float(d["savings"])
	var interest: float = snappedf(sv * float(h["rate"]), 0.01)
	d["savings"] = sv + interest
	if interest > 0.0:
		ledger_add("rendimento", "Rendimento da poupança", interest)
	var slip: Dictionary = {
		"week": int(w["n"]), "label": "Semana %d · até %s" % [int(w["n"]), str(d["eve"].get("label", label()))],
		"days": (w["days"] as Array).duplicate(true), "earned": float(w["earned"]), "extra": float(w.get("extra", 0.0)),
		"bills": lines, "total_bills": total, "paid": paid, "forgiven": total - paid,
		"interest": interest, "savings": float(d["savings"]), "rate": float(h["rate"]),
		"money_before": before, "money": money(), "home": str(h["name"]),
	}
	var ps: Array = d["payslips"]
	ps.append(slip)
	if ps.size() > 8:
		ps.remove_at(0)
	d["week"] = {"n": int(w["n"]) + 1, "days": [], "earned": 0.0, "extra": 0.0}
	return slip


func take_payslip() -> Dictionary:
	var s: Dictionary = pending_payslip
	pending_payslip = {}
	return s


# ---------------------------------------------------------------- coisas, moradia, efeitos

func has_item(id: String) -> bool:
	return (data()["items"] as Dictionary).has(id)


func add_item(id: String) -> void:
	data()["items"][id] = night_index()


func home() -> String:
	return str(data()["home"])


func home_info() -> Dictionary:
	return HOMES[home()]


## Muda de casa: subir custa a caução; descer é de graça.
func move_to(hk: String) -> bool:
	if not HOMES.has(hk) or hk == home():
		return false
	var up: bool = HOME_ORDER.find(hk) > HOME_ORDER.find(home())
	if up and not spend(float(HOMES[hk]["move"]), "moradia", "Mudança para " + str(HOMES[hk]["name"])):
		return false
	data()["home"] = hk
	G.write_save()
	return true


## Efeitos para o próximo expediente (café do bairro, livro lido...).
func add_buff(kind: String, n: int = 1) -> void:
	var b: Dictionary = data()["buffs"]
	b[kind] = int(b.get(kind, 0)) + n


func take_buffs() -> Dictionary:
	var d: Dictionary = data()
	var b: Dictionary = (d["buffs"] as Dictionary).duplicate()
	d["buffs"] = {"cafe": 0, "hints": 0}
	return b


# ---------------------------------------------------------------- sequência (planta)

func _iso_of(unix: float) -> String:
	var dd: Dictionary = Time.get_date_dict_from_unix_time(int(unix))
	return "%04d-%02d-%02d" % [int(dd["year"]), int(dd["month"]), int(dd["day"])]


func _streak_tick() -> void:
	var s: Dictionary = data()["streak"]
	var today: String = G.today_iso()
	if str(s["last"]) == today:
		return
	var yest: String = _iso_of(Time.get_unix_time_from_system() - 86400.0)
	s["n"] = int(s["n"]) + 1 if str(s["last"]) == yest else 1
	s["last"] = today
	s["best"] = maxi(int(s["best"]), int(s["n"]))


## 0 = vaso com terra ... 5 = planta florida. Cresce 1 por dia seguido jogando; nunca morre.
func plant_stage() -> int:
	return clampi(int(data()["streak"]["n"]), 0, 5)


func streak() -> int:
	return int(data()["streak"]["n"])
