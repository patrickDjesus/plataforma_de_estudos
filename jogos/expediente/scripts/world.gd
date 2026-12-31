class_name World
extends RefCounted
## Banco "mundo": o prédio vira tabelas consultáveis (ATTACH ':memory:' AS mundo no SqlBox do dia).
## Só funções de apoio (esquema, inserções, catálogo de vendas). Quem preenche é o WorldSim (scripts/sys/world_sim.gd).

const SCHEMA: Array = [
	"CREATE TABLE mundo.pessoas (id TEXT, nome TEXT, cargo TEXT, andar INTEGER, jeito TEXT, admissao TEXT, aniversario TEXT, time TEXT, hobby TEXT, cidade TEXT)",
	"CREATE TABLE mundo.ponto (pessoa_id TEXT, dia TEXT, entrada TEXT, saida TEXT)",
	"CREATE TABLE mundo.eventos (id INTEGER PRIMARY KEY, hora TEXT, pessoa_id TEXT, andar INTEGER, lugar TEXT, acao TEXT, detalhe TEXT)",
	"CREATE TABLE mundo.copa (id INTEGER PRIMARY KEY, hora TEXT, pessoa_id TEXT, item TEXT)",
	"CREATE TABLE mundo.elevador (id INTEGER PRIMARY KEY, hora TEXT, pessoa_id TEXT, de_andar INTEGER, para_andar INTEGER)",
	"CREATE TABLE mundo.mensagens (id INTEGER PRIMARY KEY, hora TEXT, de_id TEXT, para_id TEXT, texto TEXT)",
	"CREATE TABLE mundo.vendas_hoje (id INTEGER PRIMARY KEY, hora TEXT, cliente TEXT, produto_id INTEGER, produto TEXT, qtd INTEGER, valor REAL)",
	"CREATE TABLE mundo.relacoes (a_id TEXT, b_id TEXT, tipo TEXT, nivel INTEGER)",
]

## o que cada tabela guarda (aparece no app Prédio)
const ABOUT: Dictionary = {
	"pessoas": "Quem trabalha no prédio (andar, jeito, aniversário MM-DD).",
	"ponto": "Entrada e saída dos últimos 10 dias úteis (HH:MM).",
	"eventos": "Tudo que cada um fez hoje: chegou, café, reunião, almoço, saiu...",
	"copa": "O que saiu da copa hoje (café, água, iogurte...).",
	"elevador": "Cada viagem de elevador de hoje.",
	"mensagens": "Conversas que rolaram hoje (ouvidas ou no grupo).",
	"vendas_hoje": "Cada cliente da rua que comprou hoje.",
	"relacoes": "Como os colegas se dão (amigos, colegas, rixa).",
}

## tabela da empresa que serve de catálogo para as vendas da rua: [tabela, consulta id/nome/preco]
const CATALOG: Array = [
	["produtos", "SELECT id, nome, preco FROM produtos"],
	["cardapio", "SELECT id, nome, preco FROM cardapio"],
	["servicos", "SELECT id, nome, preco_base AS preco FROM servicos"],
	["planos", "SELECT id, nome, mensalidade AS preco FROM planos"],
	["quartos", "SELECT id, tipo AS nome, diaria AS preco FROM quartos"],
]
const GENERIC_SALES: Array = [["Atendimento", 40.0], ["Consulta", 80.0], ["Cadastro", 25.0], ["Matrícula", 150.0], ["Taxa de serviço", 15.0]]
const CLIENT_NAMES: Array = ["Ana", "Bruno", "Carlos", "Dani", "Edu", "Fabi", "Gil", "Helô", "Ivo", "Juca", "Kátia", "Lia", "Mauro", "Nina", "Otto", "Pri", "Rui", "Sara", "Téo", "Vera"]


static func q(s: Variant) -> String:
	if s == null:
		return "NULL"
	return "'" + str(s).replace("'", "''") + "'"


static func hhmm(m: float) -> String:
	var mi: int = int(m)
	return "%02d:%02d" % [mi / 60, mi % 60]


static func attach(sql: SqlBox) -> bool:
	if sql == null or sql.db == null:
		return false
	if not sql.exec_write("ATTACH DATABASE ':memory:' AS mundo"):
		return false
	for s in SCHEMA:
		sql.exec_write(s)
	sql.reload_schema()
	return true


## true se a tabela da empresa existe no banco do dia
static func has_table(sql: SqlBox, name: String) -> bool:
	for t in sql.tables:
		if str(t["name"]) == name:
			return true
	return false


static func catalog(sql: SqlBox) -> Array:
	for c in CATALOG:
		if has_table(sql, str(c[0])):
			var rows: Array = sql.select(str(c[1]))
			if not rows.is_empty():
				return rows
	var out: Array = []
	for g in GENERIC_SALES:
		out.append({"id": null, "nome": g[0], "preco": g[1]})
	return out


static func ins(sql: SqlBox, table: String, cols: Array, vals: Array) -> void:
	var vs: PackedStringArray = []
	for v in vals:
		if v is int or v is float:
			vs.append(str(v))
		else:
			vs.append(q(v))
	sql.exec_write("INSERT INTO mundo.%s (%s) VALUES (%s)" % [table, ", ".join(PackedStringArray(cols)), ", ".join(vs)])


static func count(sql: SqlBox, table: String) -> int:
	var r: Array = sql.select("SELECT COUNT(*) AS n FROM mundo.%s" % table)
	return int(r[0]["n"]) if not r.is_empty() else 0


## Dia útil anterior em ISO (k = 1 é o último dia útil antes de hoje).
static func past_workday(k: int) -> String:
	var off: int = 0
	var left: int = k
	while left > 0:
		off -= 1
		var wd: int = posmod(Life.day_index() + off, 7)
		if wd < 5:
			left -= 1
	return Life.iso(off)


## Aniversário fixo (MM-DD) de uma pessoa: os do time caem perto do começo do calendário do jogo.
static func birthday(pid: String, idx: int) -> String:
	var h: int = abs(hash("niver" + pid))
	var off: int = 3 + idx * 9 + h % 6 if idx >= 0 else h % 360
	var dd: Dictionary = Time.get_datetime_dict_from_unix_time(Life.START_UNIX + off * 86400)
	return "%02d-%02d" % [int(dd["month"]), int(dd["day"])]
