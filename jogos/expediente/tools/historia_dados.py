"""Conteúdo das histórias (leva G). Uma função por empresa devolve a temporada.
Validado e gravado em data/historia/<empresa>.json por tools/historia.py.

Pedido:   T(id, kind, quem, nível, minuto, título, msg, sol, dica, conceito, pegadinha, find=, max_rows=, need=, ok=)
Capítulo: C(id, título, abre, recap, gancho, pedidos, escolha=, patch=, min_days=, min_rep=, min_cargo=, ambient=)
Escolha:  Q(quem, pergunta, [O(id, texto, resposta, set={}, aff={}, need={}, need_aff={}, recap=)])
"""
import datetime as dt


def T(id, kind, frm, lvl, at, title, msg, sol, hint, concept, trap, find=None, max_rows=None, need=None, ok=''):
    t = dict(id=id, kind=kind, **{'from': frm}, lvl=lvl, at=at, title=title, msg=msg, sol=sol, hint=hint,
             concept=concept, trap=trap)
    if kind == 'clue':
        t['find'] = find
        t['max_rows'] = max_rows
        if need is not None:
            t['need'] = need
    if ok:
        t['ok_say'] = ok
    return t


def C(id, title, opener, recap, teaser, tasks, choice=None, patch='', min_days=0, min_rep=0, min_cargo=0,
      ambient='', need=None):
    c = dict(id=id, title=title, open=dict(zip(('from', 'subj', 'text'), opener)), recap=recap,
             teaser=dict(zip(('from', 'text'), teaser)), tasks=tasks, patch=patch.strip(),
             min_days=min_days, min_rep=min_rep, min_cargo=min_cargo, ambient=ambient)
    if choice:
        c['choice'] = choice
    if need:
        c['need'] = need
    return c


def Q(who, ask, opts):
    return dict(who=who, ask=ask, opts=opts)


def O(id, t, reply, set=None, aff=None, need=None, need_aff=None, recap=''):
    o = dict(id=id, t=t, reply=reply, set=set or {}, aff=aff or {})
    if need:
        o['need'] = need
    if need_aff:
        o['need_aff'] = need_aff
    if recap:
        o['recap'] = recap
    return o


def F(id, cond, title, text, frm):
    return {'id': id, 'if': cond, 'title': title, 'text': text, 'from': frm}


def q(v):
    if v is None:
        return 'NULL'
    if isinstance(v, (int, float)):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"


def ins(table, cols, rows):
    return f"INSERT INTO {table} ({', '.join(cols)}) VALUES " + ', '.join(
        '(' + ', '.join(q(v) for v in r) + ')' for r in rows) + ';'


def dias(a, b):
    d = dt.date.fromisoformat(a)
    e = dt.date.fromisoformat(b)
    while d <= e:
        yield d.isoformat()
        d += dt.timedelta(days=1)


# ================================================================ PADARIA: O caderninho sumido (SQL básico)

def padaria():
    fiado = [  # id, data, hora, produto, qtd
        (901, '2026-12-14', '20:25', 16, 6), (902, '2026-12-15', '20:40', 14, 1), (903, '2026-12-16', '10:12', 1, 20),
        (904, '2026-12-17', '21:05', 12, 1), (905, '2026-12-18', '20:30', 16, 8), (906, '2026-12-20', '21:15', 14, 1),
        (907, '2026-12-21', '20:50', 23, 3), (908, '2026-12-22', '15:30', 9, 4), (909, '2026-12-23', '21:20', 16, 10),
        (910, '2026-12-24', '21:10', 23, 4), (911, '2026-12-26', '20:35', 23, 2), (912, '2026-12-28', '21:40', 23, 3),
    ]
    p1 = ins('vendas', ['id', 'data', 'hora', 'produto_id', 'qtd', 'pagamento'],
             [(i, d, h, p, n, 'fiado') for i, d, h, p, n in fiado])
    noites = {d for _, d, h, _, _ in fiado if h >= '20:00'}
    turno = {1: ('06:00', '15:00'), 2: ('04:30', '13:00'), 3: ('05:30', '14:00'), 4: ('13:00', '20:05'),
             5: ('05:30', '14:00'), 6: ('13:00', '20:05'), 7: ('13:00', '20:10'), 8: ('13:00', '19:30')}
    ponto = []
    for d in dias('2026-12-14', '2026-12-28'):
        for f, (e, s) in turno.items():
            if f == 6 and d in noites:
                s = '21:55'
            if f == 3 and d in ('2026-12-22', '2026-12-28'):
                s = '20:45'  # a Carla ficou para o inventário: pista falsa
            ponto.append((f, d, e, s))
    p3 = 'CREATE TABLE ponto (funcionario_id INTEGER, data TEXT, entrada TEXT, saida TEXT);\n' + \
        ins('ponto', ['funcionario_id', 'data', 'entrada', 'saida'], ponto)
    tel = '(31) 98877-1406'
    enc = [(101, 'Turma do futebol', 23, 6, '2026-12-21'), (102, 'Léo da rua de cima', 14, 2, '2026-12-23'),
           (103, 'Turma do futebol', 16, 40, '2026-12-24'), (104, 'Vizinha do 12', 12, 1, '2026-12-24'),
           (105, 'Turma do futebol', 23, 5, '2026-12-26'), (106, 'Léo da rua de cima', 23, 4, '2026-12-28'),
           (107, 'Primo Juca', 14, 1, '2026-12-28')]
    p4 = ins('encomendas', ['id', 'cliente', 'telefone', 'produto_id', 'qtd', 'data_entrega', 'pago'],
             [(i, c, tel, p, n, d, 0) for i, c, p, n, d in enc]) + '\n' + \
        'CREATE TABLE telefones (funcionario_id INTEGER, telefone TEXT);\n' + \
        ins('telefones', ['funcionario_id', 'telefone'], [(1, '(31) 99120-4471'), (2, '(31) 98410-2290'),
            (3, '(31) 99731-5502'), (4, '(31) 97215-0083'), (5, '(31) 99018-6634'), (6, tel), (7, '(31) 98222-1190'),
            (8, '(31) 97650-3318')])
    chapters = [
        C('pd1', 'O caixa não fecha',
          ('lucia', 'O caixa não fecha', 'Meu bem, faz duas semanas que o caixa não bate. Achei a palavra "fiado" no sistema e o meu caderninho de fiado sumiu.'),
          'Você achou vendas no fiado. Dez delas com a padaria fechada.',
          ('lucia', 'Venda com a padaria fechada... Quem tem a chave à noite? Amanhã a gente vê.'),
          [T('pd_h01', 'write', 'lucia', 1, 570, 'O tal do fiado',
             "Me mostra data, hora e quantidade das vendas pagas no 'fiado'. Quero ver isso com meus olhos.",
             "SELECT data, hora, qtd FROM vendas WHERE pagamento = 'fiado'",
             "Filtre a coluna pagamento: WHERE pagamento = 'fiado' (texto entre aspas simples).", 'WHERE',
             "SELECT data, hora, qtd FROM vendas WHERE pagamento = 'dinheiro'",
             ok='Fiado no sistema e nada no caderno. Tem coisa aí.'),
           T('pd_h02', 'clue', 'lucia', 1, 680, 'Depois de fechar',
             'A padaria fecha às 20h. Quantas vendas no fiado foram depois das 20:00?',
             "SELECT COUNT(*) FROM vendas WHERE pagamento = 'fiado' AND hora >= '20:00'",
             "COUNT(*) com duas condições: pagamento = 'fiado' AND hora >= '20:00'. Hora é texto: use aspas.", 'COUNT',
             "SELECT COUNT(*) FROM vendas WHERE pagamento = 'fiado'",
             find=[10], max_rows=1, ok='Dez! Com a porta fechada. Alguém tem a chave.')],
          Q('lucia', 'Venda com a padaria fechada. Por onde a gente começa?', [
              O('jorge', 'Perguntar ao Seu Jorge, ele abre cedo', 'Boa. O Jorge sabe tudo que entra e sai do forno.',
                set={'pergunta_jorge': True}, aff={'jorge': 3}, recap='Você pediu ajuda ao Seu Jorge.'),
              O('numeros', 'Olhar o que foi vendido no fiado', 'Isso, vai nos números. Eu confio neles mais que em gente.',
                aff={'lucia': 3}, recap='Você decidiu seguir os números do fiado.')]),
          patch=p1, min_days=1, ambient='A Dona Lúcia revirou a gaveta do caixa atrás do caderninho.'),
        C('pd2', 'Roscas que somem',
          ('jorge', 'Minhas roscas', 'Faço rosca de coco todo dia e de manhã a bandeja está quase vazia. Não fecha com o que vendemos.'),
          'O Seu Jorge contou roscas vendidas no fiado de madrugada. A última foi dia 28, às 21h40.',
          ('carla', 'Fiquei sabendo que vocês estão investigando. Amanhã eu te conto uma coisa.'),
          [T('pd_h03', 'clue', 'jorge', 1, 590, 'A última rosca',
             'Quando foi a última rosca de coco (produto 23) vendida no fiado? Me mostra data e hora, no máximo 3 linhas, da mais nova pra mais velha.',
             "SELECT data, hora, qtd FROM vendas WHERE produto_id = 23 AND pagamento = 'fiado' ORDER BY data DESC, hora DESC LIMIT 3",
             'Filtre produto_id = 23 e o fiado, depois ORDER BY data DESC, hora DESC e LIMIT 3.', 'ORDER BY',
             "SELECT data, hora, qtd FROM vendas WHERE produto_id = 23 AND pagamento = 'fiado' ORDER BY data LIMIT 3",
             find=['2026-12-28', '21:40'], max_rows=3, ok='Dia 28, quase dez da noite. Eu tava dormindo!'),
           T('pd_h04', 'write', 'jorge', 1, 720, 'Quantas roscas',
             'Somando tudo, quantas roscas de coco saíram no fiado? Quero o número de roscas, não de vendas.',
             "SELECT SUM(qtd) AS roscas FROM vendas WHERE produto_id = 23 AND pagamento = 'fiado'",
             'Cada venda tem qtd. SUM(qtd) soma as roscas; COUNT(*) contaria só as vendas.', 'SUM',
             "SELECT COUNT(*) AS roscas FROM vendas WHERE produto_id = 23 AND pagamento = 'fiado'",
             ok='Doze roscas no fiado. Doze! Isso é uma fornada.')],
          Q('jorge', 'Conto pra Dona Lúcia agora ou espera?', [
              O('conta', 'Conta já, Seu Jorge', 'Contei. Ela ficou pálida. Agora é achar quem.',
                set={'contou_cedo': True}, aff={'jorge': 2, 'lucia': 2}),
              O('espera', 'Espera, ainda não sabemos quem', 'Tá certo. Sem nome, vira fofoca. E fofoca aqui voa.',
                aff={'jorge': 4})]),
          min_days=1, ambient='O Seu Jorge agora conta as roscas duas vezes antes de ir embora.'),
        C('pd3', 'Quem fica até tarde',
          ('carla', 'Ponto eletrônico', 'Instalaram o ponto eletrônico há duas semanas. Tá tudo lá, quem entra e quem sai.'),
          'O ponto mostrou o Diego, da tarde, saindo às 21h55 nas noites do fiado.',
          ('lucia', 'O Diego é meu sobrinho. Amanhã eu preciso que você me mostre tudo.'),
          [T('pd_h05', 'write', 'jorge', 1, 580, 'Quem sai tarde',
             "Do ponto, me mostra id do funcionário, data e saída de quem saiu depois das 20:30.",
             "SELECT funcionario_id, data, saida FROM ponto WHERE saida > '20:30'",
             "A tabela é ponto. WHERE saida > '20:30' (hora é texto, com aspas).", 'WHERE',
             "SELECT funcionario_id, data, saida FROM ponto WHERE saida > '20:00'",
             ok='Dois ids aparecem: o 3 e o 6. A Carla é a 3...'),
           T('pd_h06', 'clue', 'lucia', 1, 700, 'Dia 28, 21h40',
             'A última venda no fiado foi dia 28 às 21h40. Quem ainda estava aqui depois das 21:00 nesse dia, pelo nome (uma linha)?',
             'SELECT nome FROM funcionarios WHERE id = 6',
             "Dois passos: no ponto, filtre data = '2026-12-28' AND saida > '21:00' para achar o id; depois SELECT nome FROM funcionarios WHERE id = esse id.",
             'WHERE',
             "SELECT nome FROM funcionarios WHERE id IN (SELECT funcionario_id FROM ponto WHERE data = '2026-12-28' AND saida > '20:30')",
             find=['Diego Alves'], max_rows=1, ok='O Diego... meu sobrinho.')],
          Q('lucia', 'A Carla também ficou até tarde. Foi ela ou o Diego?', [
              O('carla', 'Foi a Carla, ela também ficou', 'Vou falar com ela. Que tristeza.',
                set={'acusou_carla': True}, aff={'carla': -25, 'lucia': -3},
                recap='Você apontou a Carla, mesmo com os números indicando o Diego.'),
              O('diego', 'Os números apontam o Diego', 'Eu sei. Só não queria que fosse ele.',
                set={'suspeita_diego': True}, aff={'lucia': 5},
                recap='Os números apontaram o Diego, sobrinho da Dona Lúcia.'),
              O('ouvir', 'Ouvir a Carla antes', 'A Carla diz que ficou fazendo inventário a pedido do Jorge. Confere.',
                set={'ouviu_carla': True}, aff={'carla': 8}, need_aff={'carla': 40},
                recap='A Carla explicou: ficou até tarde no inventário. O ponto aponta o Diego.')]),
          patch=p3, min_days=2, ambient='A Carla está mais quieta que o normal no caixa.'),
        C('pd4', 'O telefone repetido',
          ('lucia', 'Encomendas sem pagar', 'Tem encomenda que ninguém pagou e o caderninho sumiu justo agora. Olha as encomendas pra mim.'),
          'Um telefone com 7 encomendas sem pagar: o celular do Diego.',
          ('lucia', 'Amanhã o contador vem. Preciso de tudo em números, bem certinho.'),
          [T('pd_h07', 'clue', 'lucia', 2, 590, 'Telefone repetido',
             'Tem algum telefone com mais de 5 encomendas sem pagar (pago = 0)? Me mostra o telefone e quantas.',
             'SELECT telefone, COUNT(*) AS n FROM encomendas WHERE pago = 0 GROUP BY telefone HAVING COUNT(*) > 5',
             'WHERE pago = 0, GROUP BY telefone e HAVING COUNT(*) > 5 (HAVING filtra os grupos).', 'HAVING',
             'SELECT telefone, COUNT(*) AS n FROM encomendas GROUP BY telefone HAVING COUNT(*) > 3',
             find=['(31) 98877-1406', 7], max_rows=2, ok='Sete encomendas fiado no mesmo número.'),
           T('pd_h08', 'clue', 'carla', 1, 720, 'De quem é o número',
             "De quem é o telefone (31) 98877-1406? A tabela telefones liga o número ao id do funcionário.",
             "SELECT funcionario_id FROM telefones WHERE telefone = '(31) 98877-1406'",
             "Copie o número igualzinho, com parênteses e traço: WHERE telefone = '(31) 98877-1406'.", 'WHERE',
             "SELECT funcionario_id FROM telefones WHERE telefone = '98877-1406'",
             find=[6], max_rows=1, ok='Id 6. É o Diego, não tem mais dúvida.')],
          Q('lucia', 'É o Diego. O que eu faço com o meu sobrinho?', [
              O('expor', 'Mostrar os números pra família toda', 'Números não mentem. Vou chamar a família no domingo.',
                set={'expor': True}, aff={'lucia': 4}),
              O('chance', 'Dar uma chance: ele paga trabalhando', 'Você tem coração bom. Vou conversar com ele primeiro.',
                set={'chance': True}, aff={'lucia': 2, 'jorge': 2}),
              O('desculpas', 'Pedir desculpas à Carla primeiro', 'Isso. Eu também devo desculpas a ela.',
                set={'desculpas': True}, aff={'carla': 30, 'lucia': 3}, need={'acusou_carla': True})]),
          patch=p4, min_days=3, ambient='O Diego não apareceu no turno da tarde hoje.'),
        C('pd5', 'Relatório pro contador',
          ('lucia', 'O contador chegou', 'O contador quer o tamanho do buraco. Preciso de dois números e acabou essa novela.'),
          'O relatório do fiado ficou pronto para o contador.',
          ('lucia', 'Caso encerrado. Obrigada por cuidar da minha padaria como se fosse sua.'),
          [T('pd_h09', 'write', 'lucia', 2, 600, 'Quem deve',
             'Quantas encomendas sem pagar cada cliente tem? Cliente e quantidade.',
             'SELECT cliente, COUNT(*) AS n FROM encomendas WHERE pago = 0 GROUP BY cliente',
             'WHERE pago = 0 antes do GROUP BY cliente; COUNT(*) conta por cliente.', 'GROUP BY',
             'SELECT cliente, COUNT(*) AS n FROM encomendas GROUP BY cliente',
             ok='O contador vai gostar. Tá tudo aqui.'),
           T('pd_h10', 'clue', 'lucia', 2, 760, 'O que mais saiu',
             'No fiado, qual produto saiu mais em unidades? Produto e total, só os 3 maiores.',
             "SELECT produto_id, SUM(qtd) AS total FROM vendas WHERE pagamento = 'fiado' GROUP BY produto_id ORDER BY total DESC LIMIT 3",
             'GROUP BY produto_id com SUM(qtd), ORDER BY total DESC e LIMIT 3.', 'GROUP BY',
             "SELECT produto_id, COUNT(*) AS total FROM vendas WHERE pagamento = 'fiado' GROUP BY produto_id ORDER BY total DESC LIMIT 3",
             find=[16, 24], max_rows=3, ok='Brigadeiro! Vinte e quatro. O moleque é formiga.')],
          Q('lucia', 'Relatório pronto. Como a gente fecha isso?', [
              O('tudo', 'Entregar o relatório com tudo', 'Tudo às claras. É assim que se toca um negócio.',
                set={'fecha_tudo': True}, aff={'lucia': 5}),
              O('entregador', 'Propor que o Diego vire entregador', 'Entregador... com a moto do Beto. Ele ia gostar. Vou pensar.',
                set={'fecha_chance': True}, aff={'lucia': 3, 'jorge': 3})]),
          min_days=4, ambient='O contador elogiou a planilha. Ninguém sabe que foi SQL.'),
    ]
    finals = [
        F('C', {'acusou_carla': True, 'desculpas': False}, 'Caderno fechado',
          'A Carla pediu as contas. A Dona Lúcia sabe que errou junto com você e ficou mais fria.', 'lucia'),
        F('A', {'fecha_tudo': True}, 'A chave da padaria',
          'A Dona Lúcia te deu uma cópia da chave e um caderno novo: "Agora o fiado é no sistema, e você cuida."', 'lucia'),
        F('B', {}, 'Diego, o entregador',
          'O Diego paga o que deve fazendo entregas. A Dona Lúcia diz que ele nunca trabalhou tão bem.', 'lucia'),
    ]
    return dict(title='O caderninho sumido', who='lucia', chapters=chapters, finals=finals)


STORIES = {
    'padaria': padaria,
}
