class_name Persona
## Gerador de personagens: cada colega sai de peças sorteadas (sempre iguais para a mesma pessoa).
## A conversa revela uma peça de cada vez; o que você já sabe fica na ficha (career.know).

const NAMES_M: Array = ["Caio", "Davi", "Enzo", "Thiago", "Rafael", "Bruno", "Gustavo", "Felipe", "Leandro", "Vinícius",
	"Matheus", "Lucas", "Igor", "Renan", "Otávio", "Henrique", "Murilo", "Diego", "Fábio", "Wesley", "Alan", "Jefferson",
	"Ícaro", "Samuel", "Ruan", "Eduardo", "Marcelo", "Paulo", "Ricardo", "Anderson", "Cauã", "Yuri", "Danilo", "Edson",
	"Kaique", "Ramon", "Heitor", "Benício", "Joaquim", "Gilberto", "Severino", "Raimundo", "Juliano", "Rodrigo", "Tales"]
const NAMES_F: Array = ["Ana", "Bia", "Carla", "Duda", "Elisa", "Fernanda", "Gabi", "Helô", "Isadora", "Jéssica", "Karina",
	"Larissa", "Manu", "Natália", "Olívia", "Paula", "Quézia", "Rebeca", "Sofia", "Taís", "Úrsula", "Valéria", "Wanessa",
	"Yasmin", "Zuleica", "Aline", "Bruna", "Cíntia", "Daniela", "Érica", "Flávia", "Giovana", "Iara", "Joana", "Lívia",
	"Marta", "Nayara", "Priscila", "Raquel", "Simone", "Tatiane", "Vanessa", "Agatha", "Lorena", "Maitê", "Cecília"]
const SURNAMES: Array = ["Silva", "Souza", "Oliveira", "Lima", "Pereira", "Costa", "Ferreira", "Almeida", "Ribeiro", "Carvalho",
	"Gomes", "Martins", "Araújo", "Barbosa", "Rocha", "Dias", "Moreira", "Nunes", "Cardoso", "Teixeira", "Freitas", "Mendes",
	"Campos", "Pinto", "Vieira", "Moura", "Castro", "Duarte", "Farias", "Nogueira", "Tavares", "Bezerra", "Macedo", "Sales"]

const CITIES: Array = ["Recife", "Belo Horizonte", "Porto Alegre", "Manaus", "Salvador", "Fortaleza", "Curitiba", "Belém",
	"Goiânia", "Florianópolis", "Natal", "São Luís", "Campinas", "Juiz de Fora", "Uberlândia", "Londrina", "Caruaru",
	"Feira de Santana", "Petrolina", "Maceió", "Teresina", "Cuiabá", "Vitória", "Ribeirão Preto", "Santos", "Joinville",
	"interior de Minas", "interior do Paraná", "uma cidade de 8 mil habitantes no Piauí", "Lisboa (veio criança)"]

## [chave, o que conta, pergunta de volta (lembrar)]
const FAMILY: Array = [
	["filhos2", "Tenho dois pequenos, de 4 e 7 anos. Acordo antes do despertador todo dia.", "Como estão as crianças?"],
	["filha_bebe", "Minha filha nasceu faz 5 meses. Eu não durmo desde março.", "E a bebê, já dorme a noite toda?"],
	["casou", "Casei mês passado! Ainda tô pagando a festa.", "E a vida de casado(a)?"],
	["avo", "Moro com minha avó. Ela cozinha melhor que qualquer restaurante.", "E a sua avó, como tá?"],
	["sozinho", "Moro sozinho(a) desde os 18. Aprendi a cozinhar na marra.", "Ainda cozinhando na marra?"],
	["republica", "Divido apê com mais três. A geladeira é uma zona de guerra.", "E a guerra da geladeira?"],
	["irmaos6", "Somos seis irmãos. Natal lá em casa parece show.", "Como vai a família gigante?"],
	["noivo", "Tô noivo(a)! O casamento é em junho e eu tô fazendo planilha de tudo.", "E a planilha do casamento?"],
	["pais_longe", "Meus pais moram longe, ligo todo domingo. Minha mãe pergunta se tô comendo direito.", "Sua mãe ainda pergunta se você tá comendo?"],
	["gemeo", "Tenho um irmão gêmeo. Ele trabalha num banco e já confundiram a gente no aeroporto.", "E o seu gêmeo?"],
	["neto", "Já sou avô/avó, acredita? Meu neto tem 2 anos e manda em mim.", "E o netinho?"],
	["mae_solo", "Crio meu filho sozinho(a). Ele tem 10 anos e é mais organizado que eu.", "E o seu filho organizado?"],
]

const PETS: Array = [["gato", "Paçoca"], ["gato", "Nescau"], ["cachorro", "Thor"], ["cachorro", "Pipoca"], ["cachorro", "Bolacha"],
	["papagaio", "Louro José"], ["tartaruga", "Flash"], ["gato", "Frajola"], ["cachorro", "Bidu"], ["peixe", "Nemo"],
	["coelho", "Cenoura"], ["calopsita", "Kiwi"], ["gato", "Sushi"], ["cachorro", "Feijão"], ["hamster", "Tonico"]]

## [hobby, fala ao contar, pergunta de lembrar, presente que combina]
const HOBBIES: Array = [
	["corrida", "Corro todo sábado. Tô treinando pra minha primeira meia maratona.", "E o treino da meia maratona?", "salgado"],
	["violão", "Toco violão num barzinho às sextas. Ninguém pede música, mas eu toco igual.", "Tocou no barzinho essa semana?", "cha"],
	["xadrez", "Jogo xadrez online toda noite. Tô quase em 1500 de rating.", "E o rating do xadrez?", "livro"],
	["pão", "Faço pão de fermentação natural. Meu fermento tem nome: Jorge.", "Como tá o Jorge, o fermento?", "doce"],
	["crochê", "Faço crochê vendo série. Já fiz tapete pra casa inteira.", "Fez algum crochê novo?", "planta"],
	["videogame", "Jogo videogame até tarde. Tô zerando um jogo de 120 horas.", "Zerou aquele jogo?", "doce"],
	["trilha", "Faço trilha todo mês. Mês passado subi um pico de 2 mil metros.", "Qual a próxima trilha?", "salgado"],
	["horta", "Tenho uma horta na varanda. Tomate-cereja, manjericão e uma pimenta brava.", "E a horta da varanda?", "planta"],
	["leitura", "Leio uns 3 livros por mês. Agora tô num de mistério que não larga.", "Descobriu quem foi no livro?", "livro"],
	["skate", "Ando de skate desde os 12. Ainda caio, mas com estilo.", "Ainda caindo com estilo?", "salgado"],
	["fotografia", "Fotografo prédio antigo do centro. Tenho mais de 3 mil fotos.", "Tirou foto de algum prédio novo?", "livro"],
	["dança", "Faço aula de forró duas vezes por semana. Errar o passo faz parte.", "E o forró, acertou o passo?", "doce"],
	["pesca", "Pesco no fim de semana. Volto sem peixe, mas descansado(a).", "Pegou algum peixe dessa vez?", "salgado"],
	["cerveja", "Faço cerveja artesanal em casa. A última ficou com gosto de pão.", "Saiu a cerveja nova?", "salgado"],
	["teatro", "Faço teatro amador. Estreio uma peça em fevereiro.", "Como vão os ensaios da peça?", "cha"],
	["programar", "Programo um app de receitas nas horas vagas. Vai ser o próximo unicórnio.", "E o app de receitas?", "livro"],
	["futevôlei", "Jogo futevôlei na praia de manhã cedo. Bronzeado garantido.", "Jogou futevôlei esse fim de semana?", "salgado"],
	["maquete", "Monto maquete de trem. Tenho uma cidade inteira na garagem.", "A cidade da maquete cresceu?", "livro"],
	["café", "Estudo café especial. Tenho balança, moedor e um caderno de notas de sabor.", "Achou algum café novo bom?", "cafe"],
	["astronomia", "Tenho um telescópio. Vi os anéis de Saturno semana passada.", "Viu algum planeta essa semana?", "livro"],
	["costura", "Costuro minhas próprias roupas. Essa camisa fui eu que fiz.", "Costurou alguma roupa nova?", "planta"],
	["k-pop", "Sou fã de k-pop. Já sei a coreografia inteira de 14 músicas.", "Aprendeu coreografia nova?", "doce"],
	["bike", "Vou de bike pro trabalho. 12 km na ida, 12 na volta.", "Ainda indo de bike todo dia?", "salgado"],
	["aquário", "Tenho um aquário plantado de 200 litros. É meu jeito de meditar.", "Como tá o aquário?", "planta"],
	["cozinhar", "Cozinho pros amigos todo domingo. Minha lasanha tem fama.", "Fez a lasanha famosa?", "doce"],
	["quadrinhos", "Coleciono quadrinhos. Tenho uma edição rara guardada em plástico.", "Achou alguma HQ rara?", "livro"],
	["escalada", "Faço escalada indoor. Meu antebraço vive doendo.", "Subiu alguma via nova?", "salgado"],
	["tricô", "Faço tricô no ônibus. As pessoas olham, mas eu termino o cachecol.", "Terminou o cachecol?", "planta"],
	["podcast", "Tenho um podcast sobre filmes ruins. 43 ouvintes fiéis.", "Saiu episódio novo do podcast?", "cha"],
	["natação", "Nado às 6h da manhã. Água gelada acorda melhor que café.", "Ainda nadando às 6h?", "cha"],
]

const DREAMS: Array = ["abrir uma cafeteria com livros", "morar em Portugal", "virar cientista de dados", "dar a volta ao mundo de mochila",
	"ter uma chácara com galinhas", "fazer mestrado fora", "abrir uma startup", "comprar a casa própria até os 35",
	"aprender japonês e morar em Tóquio", "ser gerente de um time grande", "lançar um livro", "ter uma banda que toca em festival",
	"ver a aurora boreal", "trabalhar só 4 dias por semana", "dar aula numa universidade", "ter um food truck de hambúrguer",
	"correr a maratona de Nova York", "construir um app que mil pessoas usem", "se aposentar na praia", "adotar mais três cachorros"]

const FOODS: Array = ["feijoada", "açaí", "pastel de feira", "lasanha", "sushi", "coxinha", "moqueca", "pão de queijo",
	"tapioca", "churrasco", "pizza de calabresa", "baião de dois", "brigadeiro", "acarajé", "strogonoff", "macarrão com salsicha"]
const HATES: Array = ["uva-passa no arroz", "coentro", "jiló", "fígado", "quiabo", "café sem açúcar", "pizza doce", "chuchu",
	"comida muito apimentada", "maionese caseira", "beterraba", "salada de frutas com creme de leite"]
const MUSIC: Array = ["sertanejo", "pagode", "rock dos anos 80", "MPB", "funk", "jazz", "forró", "metal", "rap nacional",
	"música clássica", "k-pop", "eletrônica", "samba", "indie", "brega", "gospel"]
const TEAMS: Array = ["Flamengo", "Corinthians", "Palmeiras", "São Paulo", "Grêmio", "Internacional", "Atlético-MG", "Cruzeiro",
	"Bahia", "Sport", "Fortaleza", "Vasco", "Botafogo", "Fluminense", "Santos", "Athletico-PR", "nenhum, odeia futebol"]
const QUIRKS: Array = ["coleciona canecas da empresa", "fala com as plantas da mesa", "sempre chega com fone num ouvido só",
	"tem post-it de todas as cores", "come a mesma marmita há três anos", "anda de chinelo quando ninguém vê",
	"guarda sachê de ketchup na gaveta", "nomeia as planilhas com nome de planeta", "assobia quando a consulta roda",
	"usa dois mouses", "tem uma foto do gato de papel de parede em todo lugar", "pede desculpa pro computador quando ele trava",
	"sabe o aniversário de todo mundo", "traz bolo toda sexta", "conta piada ruim antes de reunião",
	"faz alongamento a cada hora", "decora o atalho de teclado de tudo", "tem um troféu de boliche na mesa",
	"sempre tem um carregador sobrando", "escreve SQL todo em maiúscula", "deixa a câmera desligada nas chamadas"]
const PEEVES: Array = ["reunião que podia ser e-mail", "SELECT * em produção", "gente que não devolve o grampeador",
	"planilha com célula mesclada", "mensagem só com 'oi' e mais nada", "microondas com comida de peixe",
	"quem deixa a caneca na pia", "prazo pra ontem", "ar-condicionado no 17", "chamada sem pauta",
	"quem fala 'rapidinho' e fica uma hora", "data em formato americano", "senha colada no monitor"]
const PHRASES: Array = ["Bora que bora!", "É o que tem pra hoje.", "Tá tranquilo, tá favorável.", "Café primeiro, perguntas depois.",
	"Simbora!", "Nada que um JOIN não resolva.", "Isso aí é coisa de segunda-feira.", "Respira e vai.", "Vai dar bom.",
	"Uai, sô.", "Oxe!", "Bah, tchê.", "Eita, glória.", "Pode crer.", "Partiu!", "Sem estresse.", "Deixa comigo.", "Show de bola!"]

## debates: [tema, lado A, lado B]
const DEBATES: Array = [
	["Café com ou sem açúcar?", "Com açúcar", "Sem açúcar"],
	["Trabalho remoto ou no escritório?", "Remoto", "Escritório"],
	["Pizza com ketchup pode?", "Pode", "Nunca"],
	["Biscoito ou bolacha?", "Biscoito", "Bolacha"],
	["Praia ou montanha?", "Praia", "Montanha"],
	["Acordar cedo ou dormir tarde?", "Cedo", "Tarde"],
	["Tema escuro ou claro no editor?", "Escuro", "Claro"],
	["Filme dublado ou legendado?", "Dublado", "Legendado"],
	["Gato ou cachorro?", "Gato", "Cachorro"],
	["Pão na chapa ou pão de queijo?", "Na chapa", "Pão de queijo"],
	["Abacaxi na pizza?", "Sim", "Jamais"],
	["Reunião de manhã ou à tarde?", "Manhã", "Tarde"],
	["Inverno ou verão?", "Inverno", "Verão"],
	["Banho de manhã ou à noite?", "Manhã", "Noite"],
	["SQL em maiúscula ou minúscula?", "MAIÚSCULA", "minúscula"],
	["Série de uma vez ou um episódio por dia?", "Maratona", "Um por dia"],
]

## o que cada personagem pergunta para o jogador: [pergunta, [resposta, efeito por traço]]
const ASKS: Array = [
	["E você, o que faz no fim de semana?", [["Durmo até meio-dia", "festeiro"], ["Estudo SQL, claro", "focado"], ["Saio com os amigos", "piadista"]]],
	["Qual o seu café preferido?", [["Puro, sem açúcar", "cafeinado"], ["Com leite e muito açúcar", "festeiro"], ["Não tomo café", "ansioso"]]],
	["Você é de planejar tudo ou de improvisar?", [["Planilha pra tudo", "perfeccionista"], ["Vou no improviso", "piadista"], ["Depende do dia", "mentor"]]],
	["Já pensou onde quer estar daqui a 5 anos?", [["Liderando um time", "mentor"], ["Viajando o mundo", "festeiro"], ["Nem sei o que almoço hoje", "piadista"]]],
	["Viu a novidade do pessoal do financeiro?", [["Conta tudo!", "fofoqueiro"], ["Prefiro não saber", "focado"], ["Que novidade?", "ansioso"]]],
	["Qual comando de SQL você mais gosta?", [["JOIN, conecta tudo", "mentor"], ["GROUP BY, organiza tudo", "perfeccionista"], ["DELETE... brincadeira", "piadista"]]],
]

## faixas de idade
const AGES: Array = [19, 21, 23, 24, 26, 27, 29, 31, 33, 35, 38, 41, 44, 47, 52, 58, 61]


static func _pick(arr: Array, h: int, salt: int) -> Variant:
	return arr[abs(hash(str(h) + ":" + str(salt))) % arr.size()]


## monta o personagem a partir do id (e do que já existe: nome, papel, jeito)
static func make(pid: String, base: Dictionary) -> Dictionary:
	var h: int = abs(hash(pid))
	var out: Dictionary = {}
	var fem: bool = bool(base.get("fem", false))
	var nm: String = str(base.get("name", ""))
	if nm == "":
		var first: String = _pick(NAMES_F if fem else NAMES_M, h, 1)
		out["name"] = first
	out["surname"] = _pick(SURNAMES, h, 2)
	out["age"] = int(_pick(AGES, h, 3))
	if nm.begins_with("Dona ") or nm.begins_with("Seu ") or str(base.get("role", "")).to_lower().contains("chefe") or str(base.get("role", "")).to_lower().contains("diretor"):
		out["age"] = 45 + abs(h) % 20
	out["city"] = _pick(CITIES, h, 4)
	out["family"] = _pick(FAMILY, h, 5)
	out["pet"] = _pick(PETS, h, 6) if (h / 3) % 3 != 0 else []
	out["hobby"] = _pick(HOBBIES, h, 7)
	out["hobby2"] = _pick(HOBBIES, h, 17)
	if out["hobby2"][0] == out["hobby"][0]:
		out["hobby2"] = HOBBIES[(HOBBIES.find(out["hobby"]) + 7) % HOBBIES.size()]
	out["dream"] = _pick(DREAMS, h, 8)
	out["food"] = _pick(FOODS, h, 9)
	out["hate"] = _pick(HATES, h, 10)
	out["music"] = _pick(MUSIC, h, 11)
	out["team"] = _pick(TEAMS, h, 12)
	out["quirk"] = _pick(QUIRKS, h, 13)
	out["peeve"] = _pick(PEEVES, h, 14)
	out["phrase"] = _pick(PHRASES, h, 15)
	var st: Dictionary = {}
	for i in DEBATES.size():
		st[i] = (abs(hash(str(h) + "d" + str(i))) % 2)
	out["stances"] = st
	# aniversário (dia, mês): fixo pela pessoa
	out["bday"] = [1 + (h / 31) % 28, 1 + (h / 977) % 12]
	# gosto de presente segue o hobby às vezes
	if not base.has("likes") or (h / 5) % 2 == 0:
		out["likes"] = str(out["hobby"][3])
	return out


static func pet_text(pd: Dictionary) -> String:
	var pet: Array = pd.get("pet", [])
	if pet.is_empty():
		return "Não tenho bicho. Já basta eu pra cuidar."
	return "Tenho um %s chamado %s. Ele manda na casa." % [pet[0], pet[1]]


## textos das peças que a conversa revela (chave -> [rótulo na ficha, fala])
static func facts(pd: Dictionary) -> Dictionary:
	var f: Dictionary = {}
	f["cidade"] = ["Veio de %s" % pd["city"], "Eu sou de %s. Vim pra cá pelo trabalho e fiquei." % pd["city"]]
	f["idade"] = ["%d anos" % int(pd["age"]), ("Tenho %d. Ainda me sinto com 20." % int(pd["age"])) if int(pd["age"]) > 35 else ("Tenho %d. Ainda tô descobrindo o que quero da vida." % int(pd["age"]))]
	f["familia"] = [str(pd["family"][1]).split(".")[0], str(pd["family"][1])]
	f["pet"] = [("%s, o %s" % [pd["pet"][1], pd["pet"][0]]) if not (pd["pet"] as Array).is_empty() else "Sem bicho", pet_text(pd)]
	f["hobby"] = ["Hobby: " + str(pd["hobby"][0]), str(pd["hobby"][1])]
	f["hobby2"] = ["Também curte " + str(pd["hobby2"][0]), "Ah, e de vez em quando eu me arrisco em " + str(pd["hobby2"][0]) + ". " + str(pd["hobby2"][1]).split(".")[0] + "."]
	f["sonho"] = ["Sonho: " + str(pd["dream"]), "Quer saber? Meu sonho é %s. Tô juntando dinheiro pra isso." % pd["dream"]]
	f["comida"] = ["Ama %s" % pd["food"], "Se tiver %s eu sou feliz. É minha comida preferida." % pd["food"]]
	f["odeia"] = ["Odeia %s" % pd["hate"], "Agora, %s... não desce. Nem pagando." % pd["hate"]]
	f["musica"] = ["Ouve %s" % pd["music"], "No fone é só %s. O dia inteiro." % pd["music"]]
	f["time"] = [("Torce pro %s" % pd["team"]) if not str(pd["team"]).begins_with("nenhum") else "Não liga pra futebol",
		("Sou %s até morrer. Domingo não fala comigo durante o jogo." % pd["team"]) if not str(pd["team"]).begins_with("nenhum") else "Futebol? Não entendo nada. Só sei que a bola é redonda."]
	f["mania"] = ["Mania: " + str(pd["quirk"]), "Todo mundo aqui sabe que eu %s. Não julga." % pd["quirk"]]
	f["aniver"] = ["Aniversário: " + bday_text(pd), "Meu aniversário é dia %s. Pode anotar, eu aceito bolo." % bday_text(pd)]
	f["implica"] = ["Não suporta " + str(pd["peeve"]), "Sabe o que me tira do sério? %s. Sério." % str(pd["peeve"]).capitalize()]
	return f


## assuntos da conversa: [id, botão, fatos que pode revelar, nível mínimo de afinidade]
const TOPICS: Array = [
	["origem", "De onde você é?", ["cidade", "idade"], 0],
	["hobby", "O que você faz fora daqui?", ["hobby", "hobby2"], 0],
	["comida", "Qual a sua comida preferida?", ["comida", "odeia"], 0],
	["musica", "O que tá ouvindo?", ["musica"], 0],
	["futebol", "E o futebol?", ["time"], 0],
	["familia", "E a família?", ["familia", "pet"], 1],
	["manias", "Me conta uma mania sua", ["mania", "implica"], 1],
	["aniver", "Quando é seu aniversário?", ["aniver"], 1],
	["sonho", "Qual o seu sonho?", ["sonho"], 2],
]


# ---------------------------------------------------------------- vida social (leva F)

const MONTHS: Array = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"]


## "14 de março"
static func bday_text(pd: Dictionary) -> String:
	var b: Array = pd.get("bday", [1, 1])
	return "%d de %s" % [int(b[0]), MONTHS[clampi(int(b[1]) - 1, 0, 11)]]


## Faz aniversário nesta data ({day, month})?
static func bday_on(pd: Dictionary, date: Dictionary) -> bool:
	var b: Array = pd.get("bday", [0, 0])
	return int(b[0]) == int(date["day"]) and int(b[1]) == int(date["month"])


## Afinidade fixa entre dois colegas (0 a 1): quem se dá bem passa fofoca mais fácil.
static func bond(a: String, b: String) -> float:
	var k: String = (a + "|" + b) if a < b else (b + "|" + a)
	return float(abs(hash(k)) % 1000) / 1000.0


## Tipo de "projeto pessoal" que o hobby vira (mini-banco da cena de Amigo).
static func hobby_kit(hobby: String) -> String:
	match hobby:
		"corrida", "natação", "bike", "trilha", "escalada", "futevôlei", "skate", "dança":
			return "treino"
		"xadrez", "videogame":
			return "partidas"
		"pão", "cerveja", "cozinhar", "café":
			return "receitas"
		"horta":
			return "horta"
		"crochê", "tricô", "costura", "aquário", "programar", "violão", "maquete":
			return "projetos"
	return "colecao"
