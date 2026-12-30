"""Rede Hotéis Maré Alta: 12 hotéis no litoral (grande, níveis 2–5)."""
import random, datetime as dt
from valida import inserts, pessoa, Pedidos, NOMES_F, NOMES_M

META = dict(
    id='hotel', name='Rede Hotéis Maré Alta', size='grande', ramo='Rede de hotéis',
    pitch='Doze hotéis pé na areia, do Sul ao Nordeste. Réveillon lotado, overbooking escondido e uma CEO que quer ver a ocupação de cada noite.',
    learn='JOIN, self join, CTE, RANK, ROW_NUMBER, LAG/LEAD, calendário recursivo, média móvel, mediana',
    pay=290, per_day=7, base_lvl=2, max_lvl=5, today='2026-12-30', color='#0ea5e9', color2='#075985',
    boss='iolanda', help='nina',
    people=[
        dict(id='iolanda', name='Sra. Iolanda', role='CEO', look='x01', trait='perfeccionista', likes='cha', floor=8),
        dict(id='mateus', name='Mateus', role='Revenue manager', look='x00', trait='cafeinado', likes='cafe', floor=5),
        dict(id='gabi', name='Gabi', role='Governança', look='x03', trait='fofoqueiro', likes='doce', floor=2),
        dict(id='pierre', name='Pierre', role='Chef executivo', look='x02', trait='piadista', likes='salgado', floor=1),
        dict(id='nina', name='Nina', role='Analista de dados sênior', look='x05', trait='mentor', likes='livro', floor=4),
        dict(id='rui', name='Rui', role='TI', look='x04', trait='focado', likes='cafe', floor=3),
    ],
    floors=[dict(name='Recepção', kind='frente'), dict(name='Restaurante', kind='cozinha'), dict(name='Governança', kind='escritorio'),
            dict(name='Servidores', kind='servidores'), dict(name='Dados', kind='dados'), dict(name='Revenue', kind='escritorio'),
            dict(name='Copa', kind='copa'), dict(name='Reuniões', kind='reuniao'), dict(name='Diretoria', kind='diretoria')],
    player_floor=4,
)

HOTEIS = [(1, 'Maré Alta Jurerê', 'Florianópolis', 5), (2, 'Maré Alta Camboriú', 'Balneário Camboriú', 4), (3, 'Maré Alta Ubatuba', 'Ubatuba', 3),
          (4, 'Maré Alta Búzios', 'Armação dos Búzios', 5), (5, 'Maré Alta Paraty', 'Paraty', 4), (6, 'Maré Alta Ilhabela', 'Ilhabela', 4),
          (7, 'Maré Alta Porto Seguro', 'Porto Seguro', 3), (8, 'Maré Alta Maceió', 'Maceió', 4), (9, 'Maré Alta Galinhas', 'Ipojuca', 5),
          (10, 'Maré Alta Ponta Negra', 'Natal', 3), (11, 'Maré Alta Iracema', 'Fortaleza', 3), (12, 'Maré Alta Jeri', 'Jijoca de Jericoacoara', 5)]
PAISES = ['Brasil'] * 14 + ['Argentina'] * 3 + ['Uruguai', 'Chile', 'Chile', 'Estados Unidos', 'Portugal', 'Alemanha', 'França', 'Itália']
TIPOS = {'standard': 1.0, 'luxo': 1.6, 'suíte': 2.7}


def build():
    r = random.Random(6208)
    sql = ['''CREATE TABLE hoteis (id INTEGER PRIMARY KEY, nome TEXT, cidade TEXT, estrelas INTEGER);
CREATE TABLE quartos (id INTEGER PRIMARY KEY, hotel_id INTEGER, numero TEXT, tipo TEXT, diaria REAL);
CREATE TABLE hospedes (id INTEGER PRIMARY KEY, nome TEXT, pais TEXT);
CREATE TABLE reservas (id INTEGER PRIMARY KEY, quarto_id INTEGER, hospede_id INTEGER, checkin TEXT, checkout TEXT, canal TEXT, status TEXT, valor REAL);
CREATE TABLE avaliacoes (reserva_id INTEGER PRIMARY KEY, nota INTEGER, comentario TEXT);
CREATE TABLE consumo (id INTEGER PRIMARY KEY, reserva_id INTEGER, item TEXT, valor REAL);''']
    sql.append(inserts('hoteis', ['id', 'nome', 'cidade', 'estrelas'], HOTEIS))
    quartos = []
    qid = 1
    for h in HOTEIS:
        base = {3: 260, 4: 420, 5: 690}[h[3]]
        for k in range(r.randint(9, 15)):
            tp = r.choices(list(TIPOS), weights=[60, 28, 12])[0]
            quartos.append((qid, h[0], f'{1 + k // 6}{k % 6 + 1:02d}', tp, round(base * TIPOS[tp] * r.uniform(.9, 1.15), 2))); qid += 1
    sql.append(inserts('quartos', ['id', 'hotel_id', 'numero', 'tipo', 'diaria'], quartos))
    usados = set()
    hosp = []
    for i in range(1, 1301):
        p = r.choice(PAISES)
        hosp.append((i, pessoa(r, usados) if p == 'Brasil' else pessoa(r, usados), p))
    sql.append(inserts('hospedes', ['id', 'nome', 'pais'], hosp))
    fieis = list(range(1, 61))  # hóspedes que voltam muito
    hoje = dt.date(2026, 12, 30)
    res = []
    rid = 1
    for q in quartos:
        d = dt.date(2026, 6, 1) + dt.timedelta(days=r.randint(0, 6))
        while True:
            alta = d.month in (12, 1, 7)
            if d.year == 2027:
                fim_res = dt.date(2027, 1, 10) + dt.timedelta(days=q[0] % 17)  # janeiro ainda vendendo
                if d > fim_res:
                    break
            noites = r.choices([1, 2, 3, 4, 5, 7], weights=[12, 25, 25, 15, 13, 10])[0]
            co = d + dt.timedelta(days=noites)
            if co > dt.date(2027, 1, 31):
                break
            canal = r.choices(['Booking', 'Site', 'Telefone', 'Agência'], weights=[45, 30, 10, 15])[0]
            hsp = r.choice(fieis) if r.random() < .12 else r.randint(61, 1300)
            st = 'concluída' if co <= hoje else ('hospedado' if d <= hoje else 'confirmada')
            if r.random() < .07:
                st = 'cancelada'
            valor = round(q[4] * noites * (1.35 if alta else 1) * (0.88 if canal == 'Booking' else 1), 2)
            if d.month == 12 and d.day == 31 or (d <= dt.date(2026, 12, 31) < co):
                valor = round(valor * 1.5, 2)  # pacote de réveillon
            res.append([rid, q[0], hsp, d.isoformat(), co.isoformat(), canal, st, valor]); rid += 1
            d = co + dt.timedelta(days=r.choices([0, 0, 1, 2, 3, 5, 8], weights=[3, 3, 3, 2, 2, 1, 1] if alta else [1, 1, 2, 2, 3, 3, 3])[0])
    # overbooking: reservas novas por cima de outras, no mesmo quarto
    alvo = r.sample([x for x in res if x[6] in ('concluída', 'confirmada') and x[3] >= '2026-09-01'], 5)
    for x in alvo:
        ci = dt.date.fromisoformat(x[3]) + dt.timedelta(days=0 if x[4] == x[3] else 0)
        res.append([rid, x[1], r.randint(61, 1300), ci.isoformat(), (ci + dt.timedelta(days=2)).isoformat(), 'Telefone',
                    'concluída' if ci + dt.timedelta(days=2) <= hoje else 'confirmada', round(x[7] / 2, 2)]); rid += 1
    sql.append(inserts('reservas', ['id', 'quarto_id', 'hospede_id', 'checkin', 'checkout', 'canal', 'status', 'valor'], res))
    hotel_de = {q[0]: q[1] for q in quartos}
    coms = {5: ['Paraíso!', 'Voltaremos', 'Café da manhã incrível'], 4: ['Muito bom', 'Ótima vista'], 3: ['Ok', 'Quarto pequeno'],
            2: ['Barulho à noite', 'Ar-condicionado fraco'], 1: ['Sujo', 'Atendimento péssimo']}
    av = []
    for x in res:
        if x[6] == 'concluída' and r.random() < .4:
            h = hotel_de[x[1]]
            bom = h not in (3, 11)
            nota = r.choices([5, 4, 3, 2, 1], weights=[45, 30, 15, 7, 3] if bom else [20, 30, 25, 15, 10])[0]
            if h in (4, 12) and nota <= 2:
                nota = 4  # hotéis sem nenhuma avaliação ruim
            av.append((x[0], nota, r.choice(coms[nota]) if r.random() < .7 else None))
    sql.append(inserts('avaliacoes', ['reserva_id', 'nota', 'comentario'], av))
    con = []
    cid = 1
    for x in res:
        if x[6] in ('concluída', 'hospedado') and r.random() < .3:
            for _ in range(r.choice([1, 1, 2, 3])):
                it = r.choices(['frigobar', 'restaurante', 'spa', 'lavanderia', 'passeio de barco'], weights=[30, 35, 10, 10, 15])[0]
                v = {'frigobar': r.uniform(20, 180), 'restaurante': r.uniform(80, 600), 'spa': r.uniform(200, 700),
                     'lavanderia': r.uniform(40, 150), 'passeio de barco': r.uniform(150, 900)}[it]
                con.append((cid, x[0], it, round(v, 2))); cid += 1
    sql.append(inserts('consumo', ['id', 'reserva_id', 'item', 'valor'], con))
    multi = {}
    for x in res:
        if x[6] != 'cancelada':
            multi[x[2]] = multi.get(x[2], 0) + 1
    voltam = [hosp[h - 1][1] for h in sorted(multi, key=lambda h: (-multi[h], h))[:5]]

    T = Pedidos()
    T.t('ma01', 2, 'iolanda', 'Réveillon', 'Quantas reservas (não canceladas) estarão hospedadas na virada do ano, a noite de 2026-12-31, em cada hotel? Ou seja, checkin até 2026-12-31 e checkout depois disso. Hotel e quantidade, do mais cheio pro menos.',
        "SELECT h.nome, COUNT(*) AS n FROM reservas r JOIN quartos q ON q.id = r.quarto_id JOIN hoteis h ON h.id = q.hotel_id WHERE r.status <> 'cancelada' AND r.checkin <= '2026-12-31' AND r.checkout > '2026-12-31' GROUP BY h.id, h.nome ORDER BY n DESC",
        "reservas → quartos → hoteis. A noite do dia D está ocupada se checkin <= D e checkout > D.", concept='JOIN')
    T.t('ma02', 2, 'iolanda', 'Nota dos hotéis', 'Nota média de cada hotel que tem 20 avaliações ou mais: hotel e média (2 casas), da melhor pra pior.',
        'SELECT h.nome, ROUND(AVG(a.nota), 2) AS media FROM avaliacoes a JOIN reservas r ON r.id = a.reserva_id JOIN quartos q ON q.id = r.quarto_id JOIN hoteis h ON h.id = q.hotel_id GROUP BY h.id, h.nome HAVING COUNT(*) >= 20 ORDER BY media DESC',
        'avaliacoes → reservas → quartos → hoteis; GROUP BY hotel e HAVING COUNT(*) >= 20.', concept='HAVING')
    T.t('ma03', 2, 'mateus', 'Gringos', 'Quantos hóspedes estrangeiros (país diferente de Brasil) temos no cadastro, por país? País e quantidade, do maior pro menor.',
        "SELECT pais, COUNT(*) AS n FROM hospedes WHERE pais <> 'Brasil' GROUP BY pais ORDER BY n DESC",
        "WHERE pais <> 'Brasil', GROUP BY pais.", concept='GROUP BY')
    T.t('ma04', 2, 'mateus', 'Canal que cancela', 'Quantas reservas canceladas vieram de cada canal? Canal e quantidade, do maior pro menor.',
        "SELECT canal, COUNT(*) AS n FROM reservas WHERE status = 'cancelada' GROUP BY canal ORDER BY n DESC",
        "WHERE status = 'cancelada' e GROUP BY canal.", concept='GROUP BY')
    T.t('ma05', 2, 'gabi', 'Suítes de luxo', 'Quais quartos do tipo "suíte" têm diária acima de {v} reais? Nome do hotel, número do quarto e diária, da diária maior pra menor.',
        "SELECT h.nome, q.numero, q.diaria FROM quartos q JOIN hoteis h ON h.id = q.hotel_id WHERE q.tipo = 'suíte' AND q.diaria > {v} ORDER BY q.diaria DESC",
        "JOIN hoteis para o nome; WHERE tipo = 'suíte' AND diaria > valor.", concept='JOIN', params={'v': [1200, 1500, 1800]})
    T.t('ma06', 2, 'mateus', 'Estadia média', 'Quantas noites dura uma reserva (não cancelada), em média, em cada hotel? Hotel e média (1 casa), da maior pra menor.',
        "SELECT h.nome, ROUND(AVG(julianday(r.checkout) - julianday(r.checkin)), 1) AS noites FROM reservas r JOIN quartos q ON q.id = r.quarto_id JOIN hoteis h ON h.id = q.hotel_id WHERE r.status <> 'cancelada' GROUP BY h.id, h.nome ORDER BY noites DESC",
        'Noites = julianday(checkout) - julianday(checkin). AVG por hotel.', concept='julianday')
    T.t('ma07', 2, 'pierre', 'Consumo do dia', 'Reservas com checkin em {dia}: id da reserva e quanto o hóspede consumiu no total (2 casas; 0 se não consumiu nada). Tô vendo se o frigobar paga o meu salário.',
        "SELECT r.id, ROUND(COALESCE(SUM(c.valor), 0), 2) FROM reservas r LEFT JOIN consumo c ON c.reserva_id = r.id WHERE r.checkin = '{dia}' GROUP BY r.id",
        'LEFT JOIN consumo mantém quem não consumiu; COALESCE(SUM(c.valor), 0) troca o NULL por 0.', concept='LEFT JOIN',
        params={'dia': ['2026-12-20', '2026-12-26', '2026-12-28', '2026-11-15']})
    T.t('ma08', 2, 'nina', 'Média de inteiro', 'A estagiária fez a nota média por hotel e veio tudo 3 ou 4, sem decimal. Conserta? Hotel e média com 2 casas.',
        'SELECT h.nome, ROUND(AVG(a.nota), 2) FROM avaliacoes a JOIN reservas r ON r.id = a.reserva_id JOIN quartos q ON q.id = r.quarto_id JOIN hoteis h ON h.id = q.hotel_id GROUP BY h.id, h.nome',
        'nota é inteiro, e SUM inteiro / COUNT inteiro dá inteiro. Use AVG(nota) (ou SUM(nota) * 1.0 / COUNT(*)).', concept='tipos', kind='fix',
        given='SELECT h.nome, ROUND(SUM(a.nota) / COUNT(*), 2) FROM avaliacoes a JOIN reservas r ON r.id = a.reserva_id JOIN quartos q ON q.id = r.quarto_id JOIN hoteis h ON h.id = q.hotel_id GROUP BY h.id, h.nome')
    T.t('ma09', 2, 'gabi', 'Quem chega hoje', 'Quem fez checkin hoje (2026-12-30)? Hotel, número do quarto e nome do hóspede, por hotel e quarto. Não conta cancelada.',
        "SELECT h.nome, q.numero, p.nome FROM reservas r JOIN quartos q ON q.id = r.quarto_id JOIN hoteis h ON h.id = q.hotel_id JOIN hospedes p ON p.id = r.hospede_id WHERE r.checkin = '2026-12-30' AND r.status <> 'cancelada' ORDER BY h.nome, q.numero",
        'Quatro tabelas: reservas, quartos, hoteis e hospedes. Cada JOIN pela sua chave.', concept='JOIN')
    T.t('ma10', 3, 'mateus', 'Diária média realizada', 'ADR de dezembro: para reservas não canceladas com checkin em dezembro de 2026, receita ÷ noites vendidas, por hotel. Hotel e ADR (2 casas), do maior pro menor.',
        "SELECT h.nome, ROUND(SUM(r.valor) / SUM(julianday(r.checkout) - julianday(r.checkin)), 2) AS adr FROM reservas r JOIN quartos q ON q.id = r.quarto_id JOIN hoteis h ON h.id = q.hotel_id WHERE r.status <> 'cancelada' AND r.checkin BETWEEN '2026-12-01' AND '2026-12-31' GROUP BY h.id, h.nome ORDER BY adr DESC",
        'SUM(valor) / SUM(noites) por hotel (não é a média das diárias!).', concept='GROUP BY')
    T.t('ma11', 3, 'gabi', 'Overbooking', 'Achei duas famílias no mesmo quarto! Quero os pares de reservas (não canceladas) do mesmo quarto com datas que se cruzam: id da primeira, id da segunda (a primeira tem id menor) e id do quarto.',
        "SELECT a.id, b.id, a.quarto_id FROM reservas a JOIN reservas b ON b.quarto_id = a.quarto_id AND b.id > a.id WHERE a.status <> 'cancelada' AND b.status <> 'cancelada' AND a.checkin < b.checkout AND b.checkin < a.checkout",
        'Self join em reservas pelo quarto, com b.id > a.id. Duas estadias se cruzam quando a.checkin < b.checkout AND b.checkin < a.checkout.', concept='self join')
    T.t('ma12', 3, 'iolanda', 'Ranking de dezembro', 'Ranking dos hotéis pela receita das reservas não canceladas com checkin em dezembro: hotel, receita (2 casas) e posição com RANK.',
        "SELECT h.nome, ROUND(SUM(r.valor), 2) AS rec, RANK() OVER (ORDER BY SUM(r.valor) DESC) AS pos FROM reservas r JOIN quartos q ON q.id = r.quarto_id JOIN hoteis h ON h.id = q.hotel_id WHERE r.status <> 'cancelada' AND r.checkin BETWEEN '2026-12-01' AND '2026-12-31' GROUP BY h.id, h.nome ORDER BY pos",
        'RANK() OVER (ORDER BY SUM(r.valor) DESC) depois do GROUP BY.', concept='RANK')
    T.t('ma13', 3, 'pierre', 'Gastador', 'Quais reservas consumiram mais que o triplo da média de consumo por reserva (só entre as que consumiram algo)? Id da reserva e total consumido (2 casas), do maior pro menor.',
        'WITH c AS (SELECT reserva_id, SUM(valor) AS total FROM consumo GROUP BY reserva_id) SELECT reserva_id, ROUND(total, 2) AS t FROM c WHERE total > 3 * (SELECT AVG(total) FROM c) ORDER BY t DESC',
        'CTE com o total por reserva; compare com 3 * (SELECT AVG(total) FROM cte).', concept='CTE')
    T.t('ma14', 3, 'mateus', 'Peso de cada canal', 'Da receita de reservas não canceladas de 2026 (checkin em 2026), quanto % veio de cada canal? Canal, receita (2 casas) e % do total (1 casa), do maior pro menor.',
        "SELECT canal, ROUND(SUM(valor), 2) AS rec, ROUND(100.0 * SUM(valor) / SUM(SUM(valor)) OVER (), 1) FROM reservas WHERE status <> 'cancelada' AND checkin < '2027-01-01' GROUP BY canal ORDER BY rec DESC",
        'O total geral pode vir de SUM(SUM(valor)) OVER () (ou de uma subconsulta).', concept='janela')
    T.t('ma15', 3, 'iolanda', 'Sem reclamação', 'Quais hotéis nunca receberam avaliação com nota 1 ou 2? Só o nome do hotel.',
        'SELECT h.nome FROM hoteis h WHERE NOT EXISTS (SELECT 1 FROM avaliacoes a JOIN reservas r ON r.id = a.reserva_id JOIN quartos q ON q.id = r.quarto_id WHERE q.hotel_id = h.id AND a.nota <= 2)',
        'NOT EXISTS com a subconsulta ligando q.hotel_id = h.id e a.nota <= 2.', concept='NOT EXISTS')
    T.t('ma16', 4, 'mateus', 'RevPAR de dezembro', 'RevPAR de dezembro por hotel: receita das reservas não canceladas com checkin em dezembro ÷ (número de quartos do hotel × 31 noites). Hotel e RevPAR (2 casas), do maior pro menor.',
        "WITH rec AS (SELECT q.hotel_id, SUM(r.valor) AS v FROM reservas r JOIN quartos q ON q.id = r.quarto_id WHERE r.status <> 'cancelada' AND r.checkin BETWEEN '2026-12-01' AND '2026-12-31' GROUP BY q.hotel_id), qt AS (SELECT hotel_id, COUNT(*) AS n FROM quartos GROUP BY hotel_id) SELECT h.nome, ROUND(rec.v / (qt.n * 31), 2) AS revpar FROM rec JOIN qt ON qt.hotel_id = rec.hotel_id JOIN hoteis h ON h.id = rec.hotel_id ORDER BY revpar DESC",
        'Duas CTEs (receita por hotel e quartos por hotel) e uma divisão. Somar quartos no mesmo GROUP BY da receita contaria errado.', concept='CTE')
    T.t('ma17', 4, 'iolanda', 'Hóspede de casa', 'Clube Maré Alta: quem já fez 10 reservas ou mais (não canceladas) ganha um presente. Nome do hóspede e o checkin da 10ª reserva dele, por nome.',
        "WITH x AS (SELECT p.nome, r.checkin, ROW_NUMBER() OVER (PARTITION BY r.hospede_id ORDER BY r.checkin, r.id) AS n FROM reservas r JOIN hospedes p ON p.id = r.hospede_id WHERE r.status <> 'cancelada') SELECT nome, checkin FROM x WHERE n = 10 ORDER BY nome",
        'ROW_NUMBER() OVER (PARTITION BY hospede_id ORDER BY checkin) numera as reservas de cada um; fique com a de número 10.', concept='ROW_NUMBER')
    T.t('ma18', 4, 'pierre', 'O que mais sai', 'Em cada hotel, qual item de consumo mais aparece (número de lançamentos)? Hotel, item e quantidade; empate, o item que vem antes no alfabeto. Por hotel.',
        'WITH c AS (SELECT h.nome, c.item, COUNT(*) AS n FROM consumo c JOIN reservas r ON r.id = c.reserva_id JOIN quartos q ON q.id = r.quarto_id JOIN hoteis h ON h.id = q.hotel_id GROUP BY h.id, h.nome, c.item), x AS (SELECT nome, item, n, ROW_NUMBER() OVER (PARTITION BY nome ORDER BY n DESC, item) AS rn FROM c) SELECT nome, item, n FROM x WHERE rn = 1 ORDER BY nome',
        'Conte por hotel e item; ROW_NUMBER() OVER (PARTITION BY hotel ORDER BY n DESC, item) e fique com o 1º.', concept='ROW_NUMBER')
    T.t('ma19', 4, 'nina', 'Volta quando?', 'Para o hóspede {nome}: cada reserva não cancelada (checkin e checkout) e quantos dias se passaram desde o checkout da reserva anterior dele (vazio na primeira), em ordem de checkin.',
        "SELECT r.checkin, r.checkout, julianday(r.checkin) - julianday(LAG(r.checkout) OVER (ORDER BY r.checkin)) FROM reservas r JOIN hospedes p ON p.id = r.hospede_id WHERE p.nome = '{nome}' AND r.status <> 'cancelada' ORDER BY r.checkin",
        'LAG(checkout) OVER (ORDER BY checkin) traz o checkout anterior; a diferença com julianday dá os dias.', concept='LAG', params={'nome': voltam})
    T.t('ma20', 4, 'gabi', 'Quarto parado', 'O quarto de id {q}: para cada reserva não cancelada com checkin em dezembro, o checkout, o checkin da próxima reserva do quarto e quantos dias ele ficou vazio entre as duas. Em ordem de checkin.',
        "WITH x AS (SELECT checkin, checkout, LEAD(checkin) OVER (ORDER BY checkin) AS prox FROM reservas WHERE quarto_id = {q} AND status <> 'cancelada') SELECT checkout, prox, julianday(prox) - julianday(checkout) FROM x WHERE checkin BETWEEN '2026-12-01' AND '2026-12-31' ORDER BY checkin",
        'LEAD(checkin) OVER (ORDER BY checkin) olha a próxima reserva. Calcule o LEAD antes de filtrar dezembro (numa CTE), senão a última de dezembro perde a próxima.', concept='LEAD',
        params={'q': [5, 40, 77, 120]})
    T.t('ma21', 5, 'iolanda', 'Janeiro dia a dia', 'Ocupação do hotel de id {h} em cada noite de janeiro de 2027: dia (de 2027-01-01 a 2027-01-31) e quantos quartos ocupados (reservas não canceladas). Noite sem ninguém aparece com 0. Em ordem de dia.',
        "WITH RECURSIVE dias(d) AS (SELECT '2027-01-01' UNION ALL SELECT date(d, '+1 day') FROM dias WHERE d < '2027-01-31') SELECT dias.d, COUNT(x.id) FROM dias LEFT JOIN (SELECT r.id, r.checkin, r.checkout FROM reservas r JOIN quartos q ON q.id = r.quarto_id WHERE q.hotel_id = {h} AND r.status <> 'cancelada') x ON x.checkin <= dias.d AND x.checkout > dias.d GROUP BY dias.d ORDER BY dias.d",
        "Gere o calendário com WITH RECURSIVE dias(d) (date(d, '+1 day')) e faça LEFT JOIN com as reservas do hotel; COUNT(x.id) dá 0 nas noites vazias.", concept='CTE recursiva',
        params={'h': [1, 4, 9, 12]})
    T.t('ma22', 5, 'mateus', 'Tendência de chegadas', 'Check-ins por dia na rede inteira em dezembro (reservas não canceladas, até 2026-12-30) e a média móvel de 7 dias (o dia e os 6 anteriores, 1 casa). Só a partir do 7º dia. Dia, check-ins e média, em ordem de dia.',
        "WITH d AS (SELECT checkin AS dia, COUNT(*) AS n FROM reservas WHERE status <> 'cancelada' AND checkin BETWEEN '2026-12-01' AND '2026-12-30' GROUP BY checkin), m AS (SELECT dia, n, AVG(n) OVER (ORDER BY dia ROWS BETWEEN 6 PRECEDING AND CURRENT ROW) AS mm, COUNT(*) OVER (ORDER BY dia ROWS BETWEEN 6 PRECEDING AND CURRENT ROW) AS k FROM d) SELECT dia, n, ROUND(mm, 1) FROM m WHERE k = 7 ORDER BY dia",
        'AVG(n) OVER (ORDER BY dia ROWS BETWEEN 6 PRECEDING AND CURRENT ROW) + um COUNT(*) na mesma janela para saber quando ela tem 7 dias.', concept='média móvel')
    T.t('ma23', 5, 'nina', 'Mediana sem função', 'O SQLite não tem MEDIAN. Quero a mediana da diária dos quartos de cada cidade (com número par de quartos, a média dos 2 do meio), 2 casas. Cidade e mediana, em ordem de cidade.',
        'WITH x AS (SELECT h.cidade, q.diaria, ROW_NUMBER() OVER (PARTITION BY h.cidade ORDER BY q.diaria) AS rn, COUNT(*) OVER (PARTITION BY h.cidade) AS n FROM quartos q JOIN hoteis h ON h.id = q.hotel_id) SELECT cidade, ROUND(AVG(diaria), 2) FROM x WHERE rn IN ((n + 1) / 2, (n + 2) / 2) GROUP BY cidade ORDER BY cidade',
        'Numere as diárias de cada cidade em ordem (ROW_NUMBER) e conte (COUNT(*) OVER). O meio é rn = (n + 1) / 2 e (n + 2) / 2 (divisão inteira); tire a média dos dois.', concept='mediana')
    T.t('ma24', 5, 'nina', 'Noites por mês', 'Quantas noites foram vendidas em cada mês (reservas não canceladas)? Reserva que atravessa a virada do mês conta as noites em cada mês certinho. Mês (AAAA-MM) e noites, em ordem de mês.',
        "WITH RECURSIVE n(id, noite, checkout) AS (SELECT id, checkin, checkout FROM reservas WHERE status <> 'cancelada' UNION ALL SELECT id, date(noite, '+1 day'), checkout FROM n WHERE date(noite, '+1 day') < checkout) SELECT strftime('%Y-%m', noite) AS mes, COUNT(*) FROM n GROUP BY mes ORDER BY mes",
        "Explode cada reserva em uma linha por noite com WITH RECURSIVE (noite = date(noite, '+1 day') enquanto for antes do checkout) e conte por mês.", concept='CTE recursiva')
    return '\n'.join(sql), list(T), META
