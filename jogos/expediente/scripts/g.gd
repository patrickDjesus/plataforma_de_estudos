extends Node
## Estado global: empresas, pessoas, carreira salva, código para o site.

const SAVE_PATH: String = "user://carreira.json"
const CARGOS: Array = ["Estagiário", "Júnior", "Pleno", "Sênior"]
const CARGO_MIN: Array = [0, 6, 16, 32]

var COMPANIES: Dictionary = {
	"padaria": {
		"name": "Padaria Pão de Ouro", "size": "Pequena", "people": "8 pessoas",
		"pitch": "A padaria do bairro quer sair do caderninho. Você é a única pessoa que mexe com dados.",
		"learn": "SELECT, WHERE, ORDER BY, COUNT, SUM, GROUP BY",
		"pay": 90, "per_day": 5, "base_lvl": 1, "boss": "lucia",
		"team": ["lucia", "jorge", "carla"],
		"color": Color("f59e0b"), "color2": Color("b45309"),
		"help": "", "delegate": 0,
	},
	"loja": {
		"name": "Ponto Azul", "size": "Média", "people": "45 pessoas",
		"pitch": "Loja online que cresce todo mês. Vendas, financeiro e suporte vivem te pedindo números.",
		"learn": "JOIN, LEFT JOIN, GROUP BY, HAVING, datas, CASE, subconsulta",
		"pay": 160, "per_day": 6, "base_lvl": 1, "boss": "bia",
		"team": ["bia", "caio", "duda", "rafa", "leo"],
		"color": Color("3b82f6"), "color2": Color("1d4ed8"),
		"help": "", "delegate": 0,
	},
	"atlas": {
		"name": "Grupo Atlas", "size": "Multinacional", "people": "3.200 pessoas, 14 países",
		"pitch": "Logística no mundo todo. Você entra num time de dados: tem gente para ajudar, revisar e para quem passar trabalho.",
		"learn": "Funções de janela, CTE, self join, NOT EXISTS, datas",
		"pay": 280, "per_day": 7, "base_lvl": 2, "boss": "helena",
		"team": ["helena", "marcos", "julia", "pedro", "kenji", "priya"],
		"color": Color("10b981"), "color2": Color("047857"),
		"help": "marcos", "delegate": 2,
	},
}

## model: large|feminine; skin: textura; tint: leve cor por cima
var PEOPLE: Dictionary = {
	"lucia": {"name": "Dona Lúcia", "role": "Dona da padaria", "model": "feminine", "skin": "skin-f", "color": Color("f59e0b")},
	"jorge": {"name": "Seu Jorge", "role": "Padeiro", "model": "large", "skin": "skin-m", "color": Color("ef4444")},
	"carla": {"name": "Carla", "role": "Caixa", "model": "feminine", "skin": "skin-a", "color": Color("ec4899")},
	"bia": {"name": "Bia", "role": "Gerente", "model": "feminine", "skin": "skin-f", "color": Color("8b5cf6")},
	"caio": {"name": "Caio", "role": "Vendas", "model": "large", "skin": "skin-m", "color": Color("3b82f6")},
	"duda": {"name": "Duda", "role": "Financeiro", "model": "feminine", "skin": "skin-a", "color": Color("10b981")},
	"rafa": {"name": "Rafa", "role": "Suporte", "model": "large", "skin": "skin-a", "color": Color("0ea5e9")},
	"leo": {"name": "Léo", "role": "Dev júnior", "model": "large", "skin": "skin-c", "color": Color("f97316")},
	"helena": {"name": "Helena", "role": "Tech lead", "model": "feminine", "skin": "skin-f", "color": Color("10b981")},
	"marcos": {"name": "Marcos", "role": "Dev sênior", "model": "large", "skin": "skin-m", "color": Color("6366f1")},
	"julia": {"name": "Júlia", "role": "Analista", "model": "feminine", "skin": "skin-a", "color": Color("ec4899")},
	"pedro": {"name": "Pedro", "role": "Estagiário", "model": "large", "skin": "skin-c", "color": Color("f97316")},
	"kenji": {"name": "Sr. Kenji", "role": "Diretor geral", "model": "large", "skin": "skin-c", "color": Color("64748b")},
	"priya": {"name": "Priya", "role": "Escritório de Londres", "model": "feminine", "skin": "skin-a", "color": Color("0ea5e9"), "remote": true},
}

var save: Dictionary = {}
var company: String = "padaria"
var last_day: Dictionary = {}  # resultado do último dia (para a tela final)

var font_ui: FontFile
var font_bold: FontFile
var font_title: Font
var font_mono: FontFile
var font_mono_bold: FontFile


func _ready() -> void:
	font_ui = load("res://fonts/Inter-Regular.ttf")
	font_bold = load("res://fonts/Inter-ExtraBold.ttf")
	var px: FontVariation = FontVariation.new()
	px.base_font = load("res://fonts/PixelifySans.ttf")
	px.variation_opentype = {TextServerManager.get_primary_interface().name_to_tag("wght"): 700}
	font_title = px
	font_mono = load("res://fonts/JetBrainsMono-Regular.ttf")
	font_mono_bold = load("res://fonts/JetBrainsMono-Bold.ttf")
	load_save()
	get_window().min_size = Vector2i(1100, 640)


func load_save() -> void:
	save = {"money": 0, "days": 0, "minutes": 0, "companies": {}, "history": [], "settings": {"speed": 1, "volume": 0.8, "quality": 1}}
	if FileAccess.file_exists(SAVE_PATH):
		var f: FileAccess = FileAccess.open(SAVE_PATH, FileAccess.READ)
		var data: Variant = JSON.parse_string(f.get_as_text())
		if data is Dictionary:
			for k in data:
				save[k] = data[k]
	for c in COMPANIES:
		if not save["companies"].has(c):
			save["companies"][c] = {"done": 0, "days": 0, "seen": {}, "best": ""}


func write_save() -> void:
	var f: FileAccess = FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	f.store_string(JSON.stringify(save, "\t"))


func comp() -> Dictionary:
	return COMPANIES[company]


func career(c: String) -> Dictionary:
	return save["companies"][c]


func cargo_index(c: String) -> int:
	var done: int = int(career(c)["done"])
	var idx: int = 0
	for i in CARGO_MIN.size():
		if done >= CARGO_MIN[i]:
			idx = i
	return idx


func cargo_name(c: String) -> String:
	return CARGOS[cargo_index(c)]


func next_cargo_info(c: String) -> String:
	var i: int = cargo_index(c)
	if i >= CARGOS.size() - 1:
		return "Cargo máximo"
	return "%d/%d entregas para %s" % [int(career(c)["done"]), CARGO_MIN[i + 1], CARGOS[i + 1]]


func load_tasks(c: String) -> Array:
	var f: FileAccess = FileAccess.open("res://data/%s.json" % c, FileAccess.READ)
	var arr: Variant = JSON.parse_string(f.get_as_text())
	return arr if arr is Array else []


## Escolhe os pedidos do dia: dentro do nível do cargo, priorizando os que ele viu menos.
func pick_day_tasks(c: String) -> Array:
	var all: Array = load_tasks(c)
	var cd: Dictionary = COMPANIES[c]
	var max_lvl: int = int(cd["base_lvl"]) + cargo_index(c)
	var seen: Dictionary = career(c)["seen"]
	var pool: Array = all.filter(func(t: Dictionary) -> bool: return int(t["lvl"]) <= max_lvl)
	pool.shuffle()
	pool.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return int(seen.get(a["id"], 0)) < int(seen.get(b["id"], 0)))
	var n: int = int(cd["per_day"])
	var day: Array = pool.slice(0, n)
	day.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return int(a["lvl"]) < int(b["lvl"]))
	var out: Array = []
	for t in day:
		out.append(instantiate_task(t))
	return out


func instantiate_task(t: Dictionary) -> Dictionary:
	var x: Dictionary = t.duplicate(true)
	var params: Variant = t.get("params")
	var msg: String = t["msg"]
	var sol: String = t["sol"]
	if params is Dictionary:
		for k in params:
			var vals: Array = params[k]
			var v: String = str(vals[randi() % vals.size()])
			msg = msg.replace("{" + k + "}", v)
			sol = sol.replace("{" + k + "}", v)
	x["msg"] = msg
	x["sol"] = sol
	x["given"] = str(t.get("given", ""))
	return x


# ---------------------------------------------------------------- código para o site

static func checksum(s: String) -> String:
	var h: int = 7
	var buf: PackedByteArray = s.to_utf8_buffer()
	for i in buf.size():
		h = (h * 31 + int(buf[i]) + i) % 2147483647
	return String.num_int64(h % 1679616, 36).lpad(4, "0").to_upper()


func make_site_code(r: Dictionary) -> String:
	var json: String = JSON.stringify(r)
	var b64: String = Marshalls.utf8_to_base64(json).replace("+", "-").replace("/", "_").replace("=", "")
	return "EXP1-" + b64 + "-" + checksum(json)


func today_iso() -> String:
	var d: Dictionary = Time.get_date_dict_from_system()
	return "%04d-%02d-%02d" % [d["year"], d["month"], d["day"]]


func money_str(v: float) -> String:
	var n: int = int(round(v))
	var s: String = str(abs(n))
	var out: String = ""
	while s.length() > 3:
		out = "." + s.substr(s.length() - 3) + out
		s = s.substr(0, s.length() - 3)
	return ("-" if n < 0 else "") + "R$ " + s + out


const QUALITY_NAMES: Array = ["Leve", "Médio", "Alto"]


func quality() -> int:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--qualidade="):
			return clamp(int(a.substr(12)), 0, 2)
	return clamp(int(save["settings"].get("quality", 1)), 0, 2)
