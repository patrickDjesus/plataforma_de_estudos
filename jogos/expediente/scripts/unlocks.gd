class_name Unlocks
extends RefCounted
## Liberação em camadas: o jogo abre as coisas aos poucos para não afogar o iniciante.
## Uso: if Unlocks.has("manual"): ...   |   Unlocks.announce(day) mostra "Novo: ..." uma vez.
## Regra: `days` = dias trabalhados no total (todas as empresas); `cargo` = maior cargo já alcançado.

const TABLE: Dictionary = {
	# id: [dias mínimos, cargo mínimo, texto do aviso]
	"pedidos": [0, 0, ""],
	"formatos_rapidos": [1, 0, "Pedidos novos: prever o resultado, montar a consulta e completar lacunas."],
	"manual": [1, 0, "Novo no seu PC: Manual de SQL."],
	"predio": [1, 0, "O prédio também é um banco: veja o app Prédio no seu PC."],  # [leva C]
	"misterio": [2, 0, "Às vezes alguma coisa some no escritório. Dá para descobrir com SQL."],
	"email": [3, 0, "Novo no seu PC: E-mail."],
	"historia": [3, 0, "Tem história rolando nesta empresa. Fique de olho no e-mail."],
	"eventos": [4, 0, "Cada dia pode trazer um acontecimento diferente."],
	"cartas": [5, 0, "De manhã você pode escolher uma carta para o dia (ou pular)."],
	"casa": [1, 0, "Depois do expediente você vai para casa."],
	"rua": [2, 0, "A rua do bairro abriu: café, biblioteca, loja e bar."],
	"freela": [3, 0, "No PC de casa aparecem freelas à noite."],
	"grupo": [0, 1, "Novo no seu PC: Grupo da firma."],
	"laboratorio": [0, 1, "Novo no seu PC: Laboratório (banco de brinquedo para testar)."],
	"mapa": [0, 1, "Novo: Mapa dos conceitos."],
	"raio_x": [0, 1, "Novo no resultado: Raio-X da consulta."],
	"crises": [0, 2, "Agora as crises podem aparecer no seu dia."],
	"aprendiz": [0, 2, "Um estagiário vai sentar do seu lado."],
	"plantao": [0, 2, "Novo modo: Plantão noturno."],
	# [leva J] progresso e modos
	"desafio": [1, 0, "Novo no menu: Desafio do dia (1 pedido por dia, mantém a sequência)."],
	"retrabalho": [2, 0, "Pedido que deu trabalho volta outro dia para revisar."],
	"dourado": [2, 0, "Às vezes chega um pedido dourado: vale um prêmio raro."],
	"relogio": [3, 0, "Novo modo: Contra o relógio."],
	"prova": [0, 1, "Para subir de cargo agora tem prova."],
	# [leva F] social
	"me_salva": [1, 0, "Às vezes um colega vai pedir socorro com o SQL dele."],
	"arbitro": [2, 0, ""],
	"rival": [0, 1, "Tem alguém do seu cargo de olho na mesma promoção."],
	# [v194] aprender SQL de verdade, diversão e carreira
	"plano": [1, 0, "Novo no PC: botão Plano mostra como o banco rodou sua consulta."],
	"por_que": [0, 0, ""],
	"pegadinha": [2, 0, "Cuidado: às vezes os dados vêm sujos (espaço, maiúscula, vazio)."],
	"escrita": [3, 0, "Pedidos novos: mexer no banco (UPDATE, DELETE, INSERT) numa cópia."],
	"indice": [0, 1, "Pedidos novos: telas lentas que um índice resolve."],
	"modelo": [0, 1, "Pedidos novos: criar tabelas do zero (modelagem)."],
	"incidente": [2, 0, "Alarmes! Às vezes o banco quebra ao vivo e você tem minutos para achar o erro."],
	"cliente_dificil": [2, 0, "Tem cliente que pede tudo vago. Pergunte antes de fazer."],
	"corrida": [0, 1, ""],
	"temporada": [4, 0, "Semanas especiais: Black Friday, fechamento do mês e auditoria."],
	"tema_dia": [2, 0, "Cada dia da semana tem um tema de SQL."],
	"ingles_trabalho": [0, 1, "Em empresa grande, às vezes o cliente escreve em inglês."],
	"overflow": [1, 0, "Novo no seu PC: DadoOverflow, o fórum de SQL."],  # [leva B]
}


static func days() -> int:
	return int(G.save.get("days", 0))


static func cargo() -> int:
	return G.best_cargo()


static func has(id: String) -> bool:
	if G.save.get("settings", {}).get("all_unlocked", false):
		return true
	if not TABLE.has(id):
		return true
	var r: Array = TABLE[id]
	return days() >= int(r[0]) and cargo() >= int(r[1])


## Novidades liberadas que ainda não foram anunciadas (marca como anunciadas).
static func fresh() -> Array:
	var seen: Dictionary = G.save.get("unlock_seen", {})
	var out: Array = []
	for id in TABLE:
		if has(id) and not seen.has(id) and str(TABLE[id][2]) != "":
			out.append(str(TABLE[id][2]))
			seen[id] = true
	G.save["unlock_seen"] = seen
	return out
