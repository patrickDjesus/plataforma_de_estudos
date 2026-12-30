class_name Talk
extends RefCounted
## Falas dos colegas por personalidade (traço) e hora do dia, e regras de afinidade.

const TRAITS: Dictionary = {
	"cafeinado": "Movido a café",
	"piadista": "Piadista",
	"perfeccionista": "Perfeccionista",
	"fofoqueiro": "Sabe de tudo",
	"mentor": "Mentor",
	"ansioso": "Ansioso",
	"festeiro": "Festeiro",
	"focado": "Focado",
}

## o que cada traço acha de cada ação (pontos de afinidade)
const REACT: Dictionary = {
	"cafeinado": {"papo": 3, "elogio": 2, "fofoca": 1, "cafe": 9, "almoco": 6},
	"piadista": {"papo": 5, "elogio": 2, "fofoca": 4, "cafe": 5, "almoco": 8},
	"perfeccionista": {"papo": 2, "elogio": 5, "fofoca": -2, "cafe": 4, "almoco": 5},
	"fofoqueiro": {"papo": 4, "elogio": 2, "fofoca": 7, "cafe": 5, "almoco": 8},
	"mentor": {"papo": 3, "elogio": 2, "fofoca": 0, "cafe": 5, "almoco": 7},
	"ansioso": {"papo": 3, "elogio": 6, "fofoca": -1, "cafe": 3, "almoco": 7},
	"festeiro": {"papo": 4, "elogio": 3, "fofoca": 4, "cafe": 4, "almoco": 9},
	"focado": {"papo": 1, "elogio": 3, "fofoca": -3, "cafe": 4, "almoco": 4},
}

const LINES: Dictionary = {
	"cafeinado": {
		"manha": ["Bom dia! Ou quase. Me fala depois do segundo café.", "Tomei três cafés. Acho que agora eu escuto as cores.", "A garrafa da copa tá cheia. Isso é o que eu chamo de começo de dia.", "Sem café eu sou só um SELECT sem FROM."],
		"almoco": ["Almoço é só a pausa entre o café da manhã e o café da tarde.", "Comi rápido pra pegar o café fresco. Prioridades.", "Você sabia que a máquina da copa faz espresso duplo? Agora sabe.", "Tô pensando em pôr uma cafeteira na minha mesa. Não conta pro chefe."],
		"tarde": ["Três da tarde. Hora do café que salva o resto do dia.", "Meu nível de cafeína tá em 40%. Tô rodando em modo econômico.", "Se eu bocejar na reunião, a culpa é da máquina que quebrou ontem.", "Tô tão acelerado que escrevi o SQL antes de ler o pedido. Deu errado."],
		"fim": ["Último café do dia. O de amanhã já tá me esperando.", "Vou pra casa dormir... depois de um cafezinho, claro.", "Bora fechar. Amanhã a gente começa pelo café, combinado?", "Já tô sentindo saudade da máquina da copa."],
	},
	"piadista": {
		"manha": ["Bom dia! Ou bom 'dia'... o meu ainda tá carregando.", "Cheguei cedo hoje. Brincadeira, o relógio que atrasou.", "Sabe por que o SQL terminou o namoro? Muito JOIN sem compromisso.", "Acordei tão disposto que fiquei com medo e voltei a dormir."],
		"almoco": ["Marmita de segunda: arroz, feijão e esperança.", "O micro-ondas tem fila maior que o banco. E ninguém usa índice.", "Fui pedir um suco natural. Veio de caixinha. Natural da fábrica.", "Almoço bom é aquele que o chefe paga. Ou seja, nenhum."],
		"tarde": ["Tô tão produtivo que organizei a área de trabalho por cor.", "Se o chefe perguntar, eu tô numa call. Com o café.", "Fiz um SELECT * na minha vida e veio só boleto.", "Meu SQL rodou de primeira. Vou emoldurar."],
		"fim": ["17h55. Momento sagrado de fingir que tô fechando uma aba.", "Bora embora que amanhã tem mais. Infelizmente.", "Hoje eu trabalhei tanto que mereço um aumento. De sono.", "Se alguém pedir alguma coisa agora, eu já fui."],
	},
	"perfeccionista": {
		"manha": ["Bom dia. Você chegou às 9h02. Anotado mentalmente.", "Alias sem AS me dá arrepio. É questão de caráter.", "Arrumei minha mesa três vezes. Agora tá aceitável.", "Revisei o relatório de ontem. Achei uma vírgula. Dormi mal."],
		"almoco": ["Eu como sempre na mesma cadeira. Ela já sabe meu formato.", "Esse café foi coado a 94 graus. Dá pra sentir. Ou não, pra você.", "Prefiro comer sozinho. Ninguém mastiga no ritmo certo.", "A fila do almoço não tem ordem. ORDER BY chegada, gente!"],
		"tarde": ["Seu relatório tá bom. Só tem 4 detalhes. Grandes.", "ORDER BY sem desempate? Você vive perigosamente.", "Não me interrompe agora, tô alinhando colunas que ninguém vai ver.", "Duas casas decimais. Sempre. Isso não é opinião."],
		"fim": ["Hoje foi... decente. Não conta pra ninguém que eu disse isso.", "Vou ficar mais 10 minutos. Nunca são 10 minutos.", "Amanhã eu reviso tudo de novo. Só pra garantir.", "Fechei o dia sem nenhum erro. Desconfiado, mas feliz."],
	},
	"fofoqueiro": {
		"manha": ["Senta que lá vem. Não, senta mesmo, é longa.", "Você não ouviu de mim, mas {colega} chegou de táxi. DE TÁXI.", "Dizem que vai ter mudança aqui. Diz quem? Eu. Eu digo.", "Bom dia! Já sabe da última? Não? Então segura."],
		"almoco": ["Repara quem senta com quem no almoço. Melhor que novela.", "O iogurte sumiu de novo. Eu tenho suspeitos. E planilha.", "{colega} tá comendo salada. Salada! Tem coisa acontecendo.", "Ouvi um papo na copa que... deixa, depois te conto."],
		"tarde": ["Não posso falar agora... tá, posso: a reunião das 15h foi TENSA.", "Descobri quem deixa a impressora sem papel. Vou guardar pra hora certa.", "{colega} riu sozinho olhando o celular. Anotado.", "Sabia que o chefe gosta de pedido com nome em vez de id? Me agradece depois."],
		"fim": ["Amanhã te conto o resto. Hoje perde a graça.", "Se perguntarem, eu nunca te falei nada. Nada mesmo.", "Vou ficar só pra ver quem sai por último. Pesquisa.", "Fecha a porta que o assunto é sério... brincadeira, tchau!"],
	},
	"mentor": {
		"manha": ["Bom dia. Antes de abrir o PC, lê o pedido duas vezes. Metade dos bugs nasce aí.", "Café primeiro, JOIN depois. Ordem de execução da vida.", "Hoje tenta começar pelo FROM. Depois escolhe as colunas.", "Bom dia! Rodar antes de entregar é de graça. Lembra disso."],
		"almoco": ["Meu maior erro? UPDATE sem WHERE em produção. Sexta, 17h50.", "Quando travar, explica o problema em voz alta. Pra mim ou pra planta.", "No começo eu também não entendia GROUP BY. Ninguém nasce sabendo.", "Sabe qual é o segredo? Olhar a tabela antes de escrever a consulta."],
		"tarde": ["Errou? Ótimo. Agora você sabe um jeito que não funciona.", "Tá devagar? Normal. Rápido vem depois de certo.", "Quer que eu olhe? Não te dou a resposta, mas te dou o caminho.", "Conta as linhas do resultado. Bateu com o que pediram? Então tá perto."],
		"fim": ["Bom dia hoje. Amanhã tenta um pedido mais difícil. Confio.", "Vai pra casa. Código cansado escreve DELETE.", "Você evoluiu. Não fala que eu disse, mas evoluiu.", "Descansa. SQL de manhã sai mais bonito."],
	},
	"ansioso": {
		"manha": ["Bom dia! Você viu se o servidor tá de pé? Sonhei que caiu.", "O chefe falou 'precisamos conversar' no chat. Só isso. Tô morto?", "Cheguei 8h40 pra ter certeza que não ia atrasar. Fiquei no carro.", "Hoje vai dar tudo certo. Né? Né?"],
		"almoco": ["Comi rápido porque e se alguém precisar de mim? Ninguém precisou.", "Você acha que pedir ajuda é feio? Pergunto por um amigo. O amigo sou eu.", "Se eu esquecer o WHERE de novo, me interna.", "Tô com o celular na mão. Vai que chega pedido."],
		"tarde": ["Meu SQL rodou de primeira. Isso nunca acontece. Tem algo errado.", "Não, tá tudo bem, eu só tô suando por esporte.", "Entreguei e ninguém respondeu. Isso é bom ou ruim?", "Conferi o resultado três vezes. Vou conferir a quarta."],
		"fim": ["Já são 17h? Ainda tô no pedido das 10h. Tá tudo ótimo.", "Valeu por conversar comigo hoje. Sério. Ajudou mais que o café.", "Amanhã eu chego cedo. Mais cedo. Bem cedo.", "Sobrevivemos a mais um dia. Quase sem surto."],
	},
	"festeiro": {
		"manha": ["Bom diaaa! Sexta tá chegando. Sempre tá chegando.", "Já pensou num happy hour hoje? Eu já pensei por nós dois.", "Trouxe bolo! Mentira. Mas imagina se tivesse.", "Bom dia! Quem tá fazendo aniversário esse mês? Preciso de motivo."],
		"almoco": ["Bora almoçar no rodízio? Trabalho rende mais de barriga cheia.", "Montei a playlist da copa. Ninguém pediu, mas tá aí.", "Almoço em grupo é a melhor reunião do dia.", "Vamos fazer um amigo secreto? Eu já sei quem eu quero tirar."],
		"tarde": ["Três da tarde é o novo happy hour. Sem o happy. Nem o hour.", "Se a gente fechar a fila cedo, bora comemorar?", "Tá todo mundo tão sério hoje. Precisa de um bolo nesse andar.", "Já falei que eu danço? Não falei? Melhor assim."],
		"fim": ["Happy hour no bar da esquina às seis. Vai fugir de novo?", "Bora! Quem sair por último paga a primeira.", "Amanhã tem que ter festa. Qualquer festa.", "Que dia, hein? Merece um brinde. De suco, que seja."],
	},
	"focado": {
		"manha": ["Bom dia. Tô no meio de um pedido. Fala rápido?", "Fone de ouvido = não perturbe. Mas pra você abro exceção.", "Fiz a lista do dia. Você tá nela: 'conversar 2 min'.", "Bom dia. Café, fila, foco."],
		"almoco": ["Almoço em 20 minutos e de volta. Funciona pra mim.", "Tô lendo sobre índice no almoço. Sim, é divertido.", "Pausa curta. Cérebro descansa, fila não.", "Conversa no almoço eu aceito. No meio da tarde, não."],
		"tarde": ["Agora não dá, tô no meio de um JOIN. Volta daqui a pouco?", "Tá. Um minuto. Diz.", "Sabe o que mais atrasa? Abrir o pedido e não ler até o fim.", "Fila zerada até as 16h. Esse é o plano."],
		"fim": ["Fila zerada. Agora sim dá pra conversar.", "Bom trabalho hoje. Sério.", "Amanhã eu chego e já pego os nível 3. Se quiser, divide comigo.", "Fechei tudo. Isso é melhor que férias."],
	},
}

const GIFTS: Array = [
	{"id": "cafe", "name": "Café da copa", "price": 8},
	{"id": "doce", "name": "Brigadeiro", "price": 12},
	{"id": "salgado", "name": "Coxinha", "price": 10},
	{"id": "cha", "name": "Chá gelado", "price": 9},
	{"id": "livro", "name": "Livro de SQL", "price": 60},
	{"id": "planta", "name": "Vasinho de planta", "price": 35},
]

const LEVELS: Array = ["Estranho", "Colega", "Parceiro", "Amigo", "Confiança"]
const LEVEL_MIN: Array = [0, 20, 40, 60, 80]

## pessoas sem nome no prédio (mesas extras) ganham nome e jeito fixos por empresa
const EXTRA_NAMES_M: Array = ["Rodrigo", "Thiago", "Bruno", "Felipe", "André", "Gustavo", "Renan", "Vitor", "Diego", "Murilo", "Otávio", "Henrique"]
const EXTRA_NAMES_F: Array = ["Camila", "Larissa", "Fernanda", "Paula", "Bruna", "Tati", "Vanessa", "Renata", "Aline", "Marina", "Sofia", "Lívia"]
const EXTRA_ROLES: Array = ["Analista", "Assistente", "Atendimento", "Compras", "Marketing", "Operações", "Financeiro", "RH", "Logística", "Produto"]


static func slot(minute: float) -> String:
	if minute < 690.0:
		return "manha"
	if minute < 810.0:
		return "almoco"
	if minute < 1020.0:
		return "tarde"
	return "fim"


static func level(aff: float) -> int:
	var l: int = 0
	for i in LEVEL_MIN.size():
		if aff >= LEVEL_MIN[i]:
			l = i
	return l


static func hearts(aff: float) -> String:
	var n: int = clampi(int(aff / 20.0), 0, 5)
	return "♥".repeat(n) + "♡".repeat(5 - n)


static func line(trait_id: String, minute: float, colega: String) -> String:
	var tr: Dictionary = LINES.get(trait_id, LINES["piadista"])
	var arr: Array = tr[slot(minute)]
	return str(arr[randi() % arr.size()]).replace("{colega}", colega)


static func react(trait_id: String, act: String) -> int:
	return int(REACT.get(trait_id, REACT["piadista"]).get(act, 2))


## habilidade de SQL do colega (1–5) pelo cargo escrito
static func skill_of(role: String) -> int:
	var r: String = role.to_lower()
	if r.find("sênior") >= 0 or r.find("senior") >= 0 or r.find("tech lead") >= 0 or r.find("dados") >= 0:
		return 4
	if r.find("dev") >= 0 or r.find("analista") >= 0 or r.find("bi") >= 0:
		return 3
	if r.find("estag") >= 0:
		return 1
	if r.find("diretor") >= 0 or r.find("gerente") >= 0 or r.find("dono") >= 0 or r.find("dona") >= 0:
		return 2
	return 2
