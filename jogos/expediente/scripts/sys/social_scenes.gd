extends DaySystem
## Leva F · cenas de afinidade (Colega, Parceiro, Amigo, Confiança), montadas da ficha da pessoa.
## Colega = o hobby; Parceiro = a família; Amigo = o projeto pessoal (mini-banco do hobby com uma
## pergunta de SQL num SQLite próprio); Confiança = o sonho. Grava career.scenes[pid] = [níveis vistos].

const FAMILY_TROUBLE: Dictionary = {
	"filhos2": "A escola ligou agora: o pequeno tá com febre. E eu com três pedidos abertos.",
	"filha_bebe": "Dormi duas horas. A bebê descobriu que a noite é divertida.",
	"casou": "A gente brigou por causa de onde passar o Natal. Primeiro Natal de casados.",
	"avo": "Minha avó caiu ontem. Tá bem, mas eu fiquei com o coração na mão.",
	"sozinho": "Às vezes a casa fica silenciosa demais, sabe?",
	"republica": "Alguém comeu meu iogurte de novo. Vou fazer uma tabela de suspeitos.",
	"irmaos6": "Seis irmãos, um grupo de família e 400 mensagens. Sobre um bolo.",
	"noivo": "O bufê aumentou o preço. A planilha do casamento chorou.",
	"pais_longe": "Minha mãe ligou chorando de saudade. Faz um ano que não vou lá.",
	"gemeo": "Meu gêmeo foi promovido. Tô feliz. E com uma pontinha de inveja.",
	"neto": "Meu neto falou a primeira palavra: 'não'. Puxou a mim.",
	"mae_solo": "Reunião da escola às 18h. Saio correndo daqui, como sempre.",
}

var bad_box: Array = []  # SqlBox abertos nesta cena (fecha no fim)


func _init() -> void:
	order = 55


func seen(pid: String) -> Array:
	var all: Dictionary = G.ensure_car(G.company, "scenes", {})
	if not all.has(pid) or typeof(all[pid]) != TYPE_ARRAY:
		all[pid] = []
	return all[pid]


## Próxima cena que a pessoa tem para você (0 = nenhuma).
func pending(pid: String) -> int:
	var lv: int = Talk.level(G.aff(pid))
	var s: Array = seen(pid)
	for l in range(1, lv + 1):
		if not s.has(l) and not s.has(float(l)):
			return l
	return 0


func on_minute(m: int) -> void:
	if m % 45 != 0 or m < 560:
		return
	for pid in SocialKit.team_here(day):
		if pending(pid) > 0 and not day.used.has("cena:" + pid):
			day.office.emote(pid, "coracao")


func social_options(pid: String) -> Array:
	if bool(G.person(pid).get("remote", false)):
		return []
	if pending(pid) > 0 and not day.used.has("cena:" + pid):
		return [{"id": "cena", "t": "Você parece querer conversar. Tudo bem?"}]
	return []


func on_social_pick(pid: String, id: String) -> void:
	if id != "cena":
		return
	day.used["cena:" + pid] = true
	day.close_social()
	play(pid, pending(pid))


func play(pid: String, lv: int) -> SocialModal:
	if lv <= 0:
		return null
	var m: SocialModal = SocialModal.open(day, pid)
	m.closed.connect(func() -> void:
		for b in bad_box:
			(b as SqlBox).close()
		bad_box.clear())
	match lv:
		1:
			_hobby(m, pid)
		2:
			_family(m, pid)
		3:
			_project(m, pid)
		_:
			_dream(m, pid)
	return m


func _done(pid: String, lv: int, choice: String) -> void:
	var s: Array = seen(pid)
	if not s.has(lv):
		s.append(lv)
	(G.ensure_car(G.company, "scene_choice", {}) as Dictionary)["%s:%d" % [pid, lv]] = choice
	SocialMem.note(pid, "cena", str(lv))


func _reply(m: SocialModal, pid: String, lv: int, choice: String, aff: float, text: String, expr: String, after: String) -> void:
	G.add_aff(pid, aff)
	_done(pid, lv, choice)
	if after == "":
		m.show_line(text, [], expr)
	else:
		m.show_line(text, [{"t": "...", "cb": m.show_line.bind(after, [], "feliz")}], expr)


# ---------------------------------------------------------------- Colega: o hobby

func _hobby(m: SocialModal, pid: String) -> void:
	var pd: Dictionary = G.person(pid)
	var hb: Array = pd["hobby"]
	_know(pid, "hobby")
	m.show_line("Posso te mostrar uma coisa? Ninguém aqui sabe. " + str(hb[1]), [
		{"t": "Que legal! Me conta mais", "cb": _reply.bind(m, pid, 1, "interesse", 4.0, "Sério?! Ah, então senta. Comecei meio sem querer e agora é o que me salva da semana.", "feliz", "Valeu por perguntar. Quase ninguém pergunta.")},
		{"t": "Sempre quis tentar %s" % hb[0], "cb": _reply.bind(m, pid, 1, "tentar", 3.0, "Então tá combinado: um dia eu te levo. Sem desculpa!", "feliz", "")},
		{"t": "Hm, legal.", "cb": _reply.bind(m, pid, 1, "frio", 0.0, "...é. Bom, voltando ao trabalho.", "triste", "")},
	], "feliz")


# ---------------------------------------------------------------- Parceiro: a família

func _family(m: SocialModal, pid: String) -> void:
	var pd: Dictionary = G.person(pid)
	var fam: Array = pd["family"]
	_know(pid, "familia")
	var trouble: String = str(FAMILY_TROUBLE.get(str(fam[0]), "Hoje tá puxado lá em casa."))
	m.show_line(str(fam[1]) + " " + trouble, [
		{"t": "Vai lá resolver, eu seguro as pontas aqui", "cb": _reply.bind(m, pid, 2, "cobrir", 6.0, "Você faria isso? Obrigado(a). De verdade.", "feliz", "Fico te devendo. E eu pago minhas dívidas.")},
		{"t": "Quer ajuda com algum pedido seu?", "cb": _reply.bind(m, pid, 2, "ajuda", 4.0, "Só de oferecer já ajudou. Eu dou conta, mas valeu.", "feliz", "")},
		{"t": "Força. Vai dar certo.", "cb": _reply.bind(m, pid, 2, "forca", 2.0, "Vai sim. Obrigado por ouvir.", "", "")},
	], "triste")


# ---------------------------------------------------------------- Amigo: projeto pessoal com SQL

func _project(m: SocialModal, pid: String) -> void:
	var pd: Dictionary = G.person(pid)
	var kit: Dictionary = SocialHobby.build(pid, pd, G.cargo_index(G.company))
	var box: SqlBox = SqlPad.box_from_script(str(kit["script"]))
	if box == null or not box.run(str(kit["sol"])).get("ok", false):
		_done(pid, 3, "sem_banco")
		m.show_line("Queria te mostrar um projeto meu, mas o notebook travou. Outro dia!", [], "triste")
		return
	bad_box.append(box)
	m.show_line(str(kit["intro"]) + " Me ajuda? Já tá tudo no meu notebook.", [
		{"t": "Bora, me mostra", "cb": _project_pad.bind(m, pid, kit, box)},
		{"t": "Agora não dá, outra hora", "cb": m.show_line.bind("Tranquilo! Quando der, me chama.", [], "")},
	], "ideia")


func _project_pad(m: SocialModal, pid: String, kit: Dictionary, box: SqlBox) -> void:
	var pad: SqlPad = SqlPad.make(box, "Tabela: " + str(kit["schema"]), str(kit["sol"]), str(kit.get("hint", "")))
	pad.solved.connect(func(tries: int, hints: int) -> void: _project_ok(m, pid, kit, tries, hints))
	m.show_line(str(kit["q"]), [{"t": "Depois eu termino", "cb": _project_later.bind(m, pid)}], "duvida")
	m.set_body(pad)


func _project_ok(m: SocialModal, pid: String, kit: Dictionary, tries: int, hints: int) -> void:
	var v: float = 10.0 if tries == 1 and hints == 0 else 7.0
	G.add_aff(pid, v)
	_done(pid, 3, "projeto")
	SocialRumors.spawn("me", 1.5, "você ajudou %s no projeto pessoal" % G.person(pid)["name"], [pid], "projeto:" + pid)
	day.get_tree().create_timer(0.8).timeout.connect(func() -> void:
		if is_instance_valid(m):
			m.clear_body()
			m.show_line(str(kit["thanks"]), [], "feliz"))


func _project_later(m: SocialModal, pid: String) -> void:
	day.used.erase("cena:" + pid)
	m.clear_body()
	m.show_line("Fica pra próxima. O notebook não foge.", [], "")


# ---------------------------------------------------------------- Confiança: o sonho

func _dream(m: SocialModal, pid: String) -> void:
	var pd: Dictionary = G.person(pid)
	_know(pid, "sonho")
	m.show_line("Posso te contar um segredo? Tô pensando seriamente em %s. Você é a primeira pessoa daqui que sabe." % pd["dream"], [
		{"t": "Vai fundo! Você consegue.", "cb": _reply.bind(m, pid, 4, "apoio", 5.0, "Ouvir isso de você pesa muito. Obrigado(a).", "feliz", "Se um dia der certo, vou lembrar que você acreditou primeiro.")},
		{"t": "Planeja antes: faz uma tabela de custos", "cb": _reply.bind(m, pid, 4, "planilha", 6.0, "Uma tabela... claro! Com GROUP BY por mês. Me ajuda a montar um dia?", "ideia", "Você é das poucas pessoas em quem eu confio aqui.")},
		{"t": "Fica, a gente precisa de você aqui", "cb": _reply.bind(m, pid, 4, "fica", 2.0, "...vou pensar. Obrigado por ser sincero(a).", "", "")},
	], "")


func _know(pid: String, f: String) -> void:
	var k: Array = day._know(pid)
	if not k.has(f):
		k.append(f)
