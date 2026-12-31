class_name SocialHobby
extends RefCounted
## Projeto pessoal do colega (cena de Amigo): um mini-banco do hobby dele, montado na hora com
## dados sorteados pela pessoa (sempre iguais para ela), e uma pergunta de SQL.
## build() devolve {script, schema, intro, q, sol, hint, thanks, kit}


static func _d(rng: RandomNumberGenerator, i: int) -> String:
	return "2026-%02d-%02d" % [10 + (i / 28) % 3, 1 + i % 28]


static func _q(s: String) -> String:
	return "'" + s.replace("'", "''") + "'"


static func build(pid: String, pd: Dictionary, cargo: int) -> Dictionary:
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = abs(hash("hobby:" + pid))
	var hobby: String = str((pd.get("hobby", ["leitura"]) as Array)[0])
	var kit: String = Persona.hobby_kit(hobby)
	if str((pd.get("family", ["", ""]) as Array)[0]) == "noivo":
		kit = "casamento"
	var hard: bool = cargo >= 1
	var out: Dictionary = {}
	match kit:
		"treino":
			out = _treino(rng, hobby, hard)
		"partidas":
			out = _partidas(rng, hobby, hard)
		"receitas":
			out = _receitas(rng, hobby, hard)
		"horta":
			out = _horta(rng, hard)
		"projetos":
			out = _projetos(rng, hobby, hard)
		"casamento":
			out = _casamento(rng, hard)
		_:
			out = _colecao(rng, hobby, hard)
	out["kit"] = kit
	return out


static func _treino(rng: RandomNumberGenerator, hobby: String, hard: bool) -> Dictionary:
	var scale: float = {"natação": 0.35, "bike": 3.0, "trilha": 1.2}.get(hobby, 1.0)
	var rows: PackedStringArray = []
	var paces: Array = []
	for i in 12:
		var km: float = snappedf(rng.randf_range(3.0, 12.0) * scale, 0.1)
		var pace: float = rng.randf_range(5.0, 7.5)
		while paces.any(func(p: float) -> bool: return abs(p - pace) < 0.05):
			pace += 0.11
		paces.append(pace)
		var mins: int = int(round(km * pace / scale))
		rows.append("(%d, '%s', %s, %d, %s)" % [i + 1, _d(rng, i * 2 + 1), str(km), mins, _q(["sol", "chuva", "frio", "calor"][rng.randi() % 4])])
	var script: String = "CREATE TABLE treinos (id INTEGER, dia TEXT, km REAL, minutos INTEGER, clima TEXT);\nINSERT INTO treinos VALUES " + ", ".join(rows) + ";"
	var lim: float = snappedf(8.0 * scale, 0.1)
	var res: Dictionary = {"script": script, "schema": "treinos(id, dia, km, minutos, clima)",
		"intro": "Anoto todo treino de %s numa tabela. Mas nunca sei ler os números..." % hobby,
		"thanks": "Era isso! Vou pendurar na geladeira."}
	if hard:
		res["q"] = "Qual foi meu treino mais rápido? Quero o dia do treino com menos minutos por km."
		res["sol"] = "SELECT dia FROM treinos ORDER BY minutos * 1.0 / km LIMIT 1"
		res["hint"] = "Divida minutos por km (use * 1.0 para não virar inteiro), ordene e pegue 1 com LIMIT."
	else:
		res["q"] = "Quais treinos passaram de %s km? Quero o dia e os km." % SocialBugs.num_str(lim)
		res["sol"] = "SELECT dia, km FROM treinos WHERE km > %s" % str(lim)
		res["hint"] = "SELECT dia, km FROM treinos WHERE km > ..."
	return res


static func _partidas(rng: RandomNumberGenerator, hobby: String, hard: bool) -> Dictionary:
	var col: String = "abertura" if hobby == "xadrez" else "personagem"
	var names: Array = ["Siciliana", "Italiana", "Francesa", "Caro-Kann", "Gambito da Dama"] if hobby == "xadrez" else ["Ninja", "Mago", "Arqueira", "Robô", "Cavaleiro"]
	var worst: String = names[rng.randi() % names.size()]
	var rows: PackedStringArray = []
	var id: int = 1
	for nm in names:
		var losses: int = 4 if nm == worst else rng.randi_range(0, 2)
		var wins: int = rng.randi_range(1, 4)
		for i in losses:
			rows.append("(%d, '%s', %s, 'derrota')" % [id, _d(rng, id), _q(nm)])
			id += 1
		for i in wins:
			rows.append("(%d, '%s', %s, 'vitória')" % [id, _d(rng, id), _q(nm)])
			id += 1
		if rng.randf() < 0.5:
			rows.append("(%d, '%s', %s, 'empate')" % [id, _d(rng, id), _q(nm)])
			id += 1
	var script: String = "CREATE TABLE partidas (id INTEGER, dia TEXT, %s TEXT, resultado TEXT);\nINSERT INTO partidas VALUES " % col + ", ".join(rows) + ";"
	var res: Dictionary = {"script": script, "schema": "partidas(id, dia, %s, resultado)   resultado: 'vitória', 'derrota', 'empate'" % col,
		"intro": "Guardo todas as minhas partidas de %s. Quero entender onde eu perco." % hobby,
		"thanks": "Então é ali que eu perco! Vou treinar só isso essa semana."}
	if hard:
		res["q"] = "Com qual %s eu mais perco? Só o nome." % col
		res["sol"] = "SELECT %s FROM partidas WHERE resultado = 'derrota' GROUP BY %s ORDER BY COUNT(*) DESC LIMIT 1" % [col, col]
		res["hint"] = "Filtre as derrotas, agrupe por %s, ordene pelo COUNT(*) do maior pro menor e pegue 1." % col
	else:
		res["q"] = "Quantas partidas eu ganhei?"
		res["sol"] = "SELECT COUNT(*) FROM partidas WHERE resultado = 'vitória'"
		res["hint"] = "COUNT(*) com WHERE resultado = 'vitória'."
	return res


static func _receitas(rng: RandomNumberGenerator, hobby: String, hard: bool) -> Dictionary:
	var recs: Array = {"pão": ["Italiano", "Integral", "Australiano", "Brioche"], "cerveja": ["IPA", "Pilsen", "Stout", "Weiss"],
		"café": ["Etiópia", "Cerrado", "Sul de Minas", "Quênia"]}.get(hobby, ["Lasanha", "Risoto", "Moqueca", "Strogonoff"])
	var best: String = recs[rng.randi() % recs.size()]
	var rows: PackedStringArray = []
	var id: int = 1
	for r in recs:
		for i in 3:
			var nota: int = rng.randi_range(5, 8) if r != best else rng.randi_range(9, 10)
			rows.append("(%d, '%s', %s, %d)" % [id, _d(rng, id * 2), _q(r), nota])
			id += 1
	var tb: String = "fornadas" if hobby == "pão" else ("lotes" if hobby == "cerveja" else "receitas")
	var script: String = "CREATE TABLE %s (id INTEGER, dia TEXT, receita TEXT, nota INTEGER);\nINSERT INTO %s VALUES " % [tb, tb] + ", ".join(rows) + ";"
	var res: Dictionary = {"script": script, "schema": "%s(id, dia, receita, nota)   nota de 0 a 10" % tb,
		"intro": "Dou nota pra tudo que eu faço de %s. Tenho uma tabela inteira." % hobby,
		"thanks": "Então essa é a campeã! Vou fazer pra você provar."}
	if hard:
		res["q"] = "Qual receita tem a maior nota média? Só o nome."
		res["sol"] = "SELECT receita FROM %s GROUP BY receita ORDER BY AVG(nota) DESC LIMIT 1" % tb
		res["hint"] = "GROUP BY receita, ordene por AVG(nota) DESC e LIMIT 1."
	else:
		res["q"] = "Quais tiraram nota 9 ou mais? Quero o dia e a receita."
		res["sol"] = "SELECT dia, receita FROM %s WHERE nota >= 9" % tb
		res["hint"] = "WHERE nota >= 9."
	return res


static func _horta(rng: RandomNumberGenerator, hard: bool) -> Dictionary:
	var plants: Array = ["tomate-cereja", "manjericão", "pimenta", "alface", "cebolinha"]
	var best: String = plants[rng.randi() % plants.size()]
	var rows: PackedStringArray = []
	var id: int = 1
	for p in plants:
		for i in 3:
			var g: int = rng.randi_range(40, 120) + (150 if p == best else 0)
			rows.append("(%d, '%s', %s, %d)" % [id, _d(rng, id * 2), _q(p), g])
			id += 1
	var script: String = "CREATE TABLE colheitas (id INTEGER, dia TEXT, planta TEXT, gramas INTEGER);\nINSERT INTO colheitas VALUES " + ", ".join(rows) + ";"
	var res: Dictionary = {"script": script, "schema": "colheitas(id, dia, planta, gramas)",
		"intro": "Peso tudo que eu colho na varanda. Virei a pessoa da planilha da horta.",
		"thanks": "Sabia! Vou plantar mais dessa."}
	if hard:
		res["q"] = "Qual planta rendeu mais gramas no total? Só o nome."
		res["sol"] = "SELECT planta FROM colheitas GROUP BY planta ORDER BY SUM(gramas) DESC LIMIT 1"
		res["hint"] = "GROUP BY planta, ORDER BY SUM(gramas) DESC, LIMIT 1."
	else:
		res["q"] = "Quantos gramas de tomate-cereja eu colhi no total?"
		res["sol"] = "SELECT SUM(gramas) FROM colheitas WHERE planta = 'tomate-cereja'"
		res["hint"] = "SUM(gramas) com WHERE planta = 'tomate-cereja'."
	return res


static func _projetos(rng: RandomNumberGenerator, hobby: String, hard: bool) -> Dictionary:
	var names: Array = {"programar": ["app de receitas", "bot do grupo", "site da tia", "jogo da cobrinha", "planilha mágica", "robô do café"],
		"aquário": ["aquário plantado", "filtro novo", "caverna de pedra", "luz azul", "tanque dos guppys", "musgo na parede"],
		"violão": ["Asa Branca", "Garota de Ipanema", "Wonderwall", "Trem-Bala", "Tocando em Frente", "Evidências"]}.get(hobby,
		["tapete", "cachecol", "touca", "almofada", "bolsa", "manta"])
	var rows: PackedStringArray = []
	var any_done: bool = false
	for i in names.size():
		var done: int = 1 if rng.randf() < 0.5 else 0
		if i == names.size() - 1 and not any_done:
			done = 1
		any_done = any_done or done == 1
		rows.append("(%d, %s, %d, %d)" % [i + 1, _q(str(names[i])), rng.randi_range(2, 40), done])
	var script: String = "CREATE TABLE projetos (id INTEGER, nome TEXT, horas INTEGER, terminado INTEGER);\nINSERT INTO projetos VALUES " + ", ".join(rows) + ";"
	var res: Dictionary = {"script": script, "schema": "projetos(id, nome, horas, terminado)   terminado: 1 = sim, 0 = não",
		"intro": "Anoto as horas de cada projeto de %s. Começo muita coisa, termino pouca..." % hobby,
		"thanks": "Uau. Agora eu sei para onde vai meu tempo livre."}
	if hard:
		res["q"] = "Quantas horas eu gastei nos terminados e nos não terminados? Quero terminado e o total."
		res["sol"] = "SELECT terminado, SUM(horas) FROM projetos GROUP BY terminado"
		res["hint"] = "SELECT terminado, SUM(horas) ... GROUP BY terminado."
	else:
		res["q"] = "Quais projetos eu já terminei? Só o nome."
		res["sol"] = "SELECT nome FROM projetos WHERE terminado = 1"
		res["hint"] = "WHERE terminado = 1."
	return res


static func _casamento(rng: RandomNumberGenerator, hard: bool) -> Dictionary:
	var rows: PackedStringArray = []
	var first: Array = Persona.NAMES_F + Persona.NAMES_M
	for i in 18:
		rows.append("(%d, %s, %s, %d, %d)" % [i + 1, _q(str(first[rng.randi() % first.size()]) + " " + str(Persona.SURNAMES[rng.randi() % Persona.SURNAMES.size()])),
			_q("noivo" if rng.randf() < 0.5 else "noiva"), 1 if rng.randf() < 0.6 else 0, 1 + rng.randi() % 4])
	var script: String = "CREATE TABLE convidados (id INTEGER, nome TEXT, lado TEXT, confirmou INTEGER, mesa INTEGER);\nINSERT INTO convidados VALUES " + ", ".join(rows) + ";"
	var res: Dictionary = {"script": script, "schema": "convidados(id, nome, lado, confirmou, mesa)   confirmou: 1 = sim",
		"intro": "A planilha do casamento virou tabela. Agora preciso de números pro bufê.",
		"thanks": "Salvou meu casamento! Você vai ser convidado(a), óbvio."}
	if hard:
		res["q"] = "Quantos confirmados de cada lado? Quero o lado e a quantidade."
		res["sol"] = "SELECT lado, COUNT(*) FROM convidados WHERE confirmou = 1 GROUP BY lado"
		res["hint"] = "WHERE confirmou = 1 e GROUP BY lado com COUNT(*)."
	else:
		res["q"] = "Quantos convidados já confirmaram?"
		res["sol"] = "SELECT COUNT(*) FROM convidados WHERE confirmou = 1"
		res["hint"] = "COUNT(*) com WHERE confirmou = 1."
	return res


static func _colecao(rng: RandomNumberGenerator, hobby: String, hard: bool) -> Dictionary:
	var cats: Array = {"leitura": ["mistério", "romance", "ficção", "biografia"], "quadrinhos": ["super-herói", "mangá", "nacional", "europeu"],
		"fotografia": ["prédio", "rua", "retrato", "noite"], "astronomia": ["planeta", "lua", "estrela", "nebulosa"],
		"podcast": ["terror", "comédia", "ação", "drama"], "teatro": ["comédia", "drama", "musical", "infantil"]}.get(hobby, ["comum", "rara", "especial", "presente"])
	var rows: PackedStringArray = []
	for i in 16:
		rows.append("(%d, %s, %s, %d, %d)" % [i + 1, _q("%s nº %d" % [hobby.capitalize(), i + 1]), _q(str(cats[rng.randi() % cats.size()])), rng.randi_range(1975, 2025), rng.randi_range(4, 10)])
	var script: String = "CREATE TABLE colecao (id INTEGER, titulo TEXT, categoria TEXT, ano INTEGER, nota INTEGER);\nINSERT INTO colecao VALUES " + ", ".join(rows) + ";"
	var res: Dictionary = {"script": script, "schema": "colecao(id, titulo, categoria, ano, nota)",
		"intro": "Cataloguei tudo de %s que eu tenho. Virou um banco, acredita?" % hobby,
		"thanks": "Que lindo ver assim. Obrigado por me ajudar com isso."}
	if hard:
		res["q"] = "Quantos itens eu tenho de cada categoria? Quero a categoria e a quantidade."
		res["sol"] = "SELECT categoria, COUNT(*) FROM colecao GROUP BY categoria"
		res["hint"] = "GROUP BY categoria com COUNT(*)."
	else:
		res["q"] = "Quais são de antes de 2000? Quero o título e o ano."
		res["sol"] = "SELECT titulo, ano FROM colecao WHERE ano < 2000"
		res["hint"] = "WHERE ano < 2000."
	return res
