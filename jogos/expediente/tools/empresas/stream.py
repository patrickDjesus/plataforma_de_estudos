"""StreamPipoca: streaming de séries e filmes (grande, níveis 2–5)."""
import random, datetime as dt
from valida import inserts, pessoa, Pedidos

META = dict(
    id='stream', name='StreamPipoca', size='grande', ramo='Streaming de séries e filmes',
    pitch='Streaming brasileiro com séries de sucesso e muita gente maratonando de madrugada. Conteúdo, growth e financeiro brigam pelos mesmos números.',
    learn='CTE, ROW_NUMBER, DENSE_RANK, LAG, retenção, coorte, gaps and islands, deduplicação, CTE recursiva',
    pay=270, per_day=7, base_lvl=2, max_lvl=5, today='2026-12-30', color='#e11d48', color2='#9f1239',
    boss='amanda', help='tati',
    people=[
        dict(id='amanda', name='Amanda', role='VP de conteúdo', look='x01', trait='festeiro', likes='doce', floor=7),
        dict(id='olga', name='Olga', role='Diretora financeira', look='x07', trait='perfeccionista', likes='livro', floor=7),
        dict(id='zebigode', name='Zé Bigode', role='Curador de filmes', look='x00', trait='piadista', likes='salgado', floor=1),
        dict(id='tati', name='Tati', role='Cientista de dados sênior', look='x03', trait='mentor', likes='cha', floor=4),
        dict(id='lucas', name='Lucas', role='Growth', look='x02', trait='cafeinado', likes='cafe', floor=3),
        dict(id='cris', name='Cris', role='SRE', look='x05', trait='ansioso', likes='cafe', floor=2),
    ],
    floors=[dict(name='Recepção', kind='frente'), dict(name='Sala de exibição', kind='reuniao'), dict(name='Servidores', kind='servidores'),
            dict(name='Growth', kind='escritorio'), dict(name='Dados', kind='dados'), dict(name='Copa', kind='copa'),
            dict(name='Salas de reunião', kind='reuniao'), dict(name='Diretoria', kind='diretoria')],
    player_floor=4,
)

SERIES = [('Cidade de Vidro', 'Drama'), ('Pipoca Quântica', 'Ficção científica'), ('Delegada Rosa', 'Policial'), ('Os Vizinhos do 302', 'Comédia'),
          ('Sertão Sombrio', 'Terror'), ('Café com Crime', 'Policial'), ('Reino de Areia', 'Fantasia'), ('Plantão Geral', 'Drama'),
          ('Robôs de Garagem', 'Ficção científica'), ('Rir pra Não Chorar', 'Comédia'), ('A Herdeira', 'Drama'), ('Noite Sem Fim', 'Terror'),
          ('Bolha de Sabão', 'Comédia'), ('Expedição Amazônia', 'Documentário'), ('Código Vermelho', 'Policial'), ('Lendas do Cerrado', 'Fantasia'),
          ('Cozinha de Pressão', 'Reality'), ('Ilha dos Solteiros', 'Reality')]
FILMES = [('O Último Ônibus', 'Drama'), ('Tubarão de Concreto', 'Terror'), ('Amor em Tóquio', 'Romance'), ('Zona Morta', 'Ficção científica'),
          ('Fuga do Shopping', 'Comédia'), ('Raízes', 'Documentário'), ('Ponto Cego', 'Policial'), ('Carnaval Eterno', 'Romance'),
          ('Gigante Adormecido', 'Fantasia'), ('A Dona da Bola', 'Comédia'), ('Maré Vermelha', 'Terror'), ('Os Esquecidos', 'Drama')]
PAISES = ['Brasil'] * 10 + ['Portugal'] * 3 + ['Argentina', 'Argentina', 'México', 'México', 'Angola']
DISP = ['TV', 'Celular', 'Notebook', 'Tablet']


def build():
    r = random.Random(6309)
    sql = ['''CREATE TABLE usuarios (id INTEGER PRIMARY KEY, nome TEXT, pais TEXT, plano TEXT, assinou_em TEXT, cancelou_em TEXT);
CREATE TABLE titulos (id INTEGER PRIMARY KEY, nome TEXT, tipo TEXT, genero TEXT, lancado_em TEXT);
CREATE TABLE episodios (id INTEGER PRIMARY KEY, titulo_id INTEGER, temporada INTEGER, numero INTEGER, minutos INTEGER);
CREATE TABLE sessoes (id INTEGER PRIMARY KEY, usuario_id INTEGER, episodio_id INTEGER, inicio TEXT, minutos_vistos INTEGER, dispositivo TEXT);
CREATE TABLE avaliacoes (usuario_id INTEGER, titulo_id INTEGER, estrelas INTEGER);''']
    tit, eps = [], []
    tid, eid = 1, 1
    temporadas = {}
    for n, g in SERIES:
        tit.append((tid, n, 'série', g, (dt.date(2023, 1, 1) + dt.timedelta(days=r.randint(0, 1400))).isoformat()))
        for t in range(1, r.choice([1, 2, 2, 3]) + 1):
            ne = r.randint(5, 9)
            temporadas[(tid, t)] = []
            for k in range(1, ne + 1):
                eps.append((eid, tid, t, k, r.randint(24, 58))); temporadas[(tid, t)].append(eid); eid += 1
        tid += 1
    for n, g in FILMES:
        tit.append((tid, n, 'filme', g, (dt.date(2022, 1, 1) + dt.timedelta(days=r.randint(0, 1800))).isoformat()))
        eps.append((eid, tid, 1, 1, r.randint(88, 150))); temporadas[(tid, 1)] = [eid]; eid += 1; tid += 1
    sql.append(inserts('titulos', ['id', 'nome', 'tipo', 'genero', 'lancado_em'], tit))
    sql.append(inserts('episodios', ['id', 'titulo_id', 'temporada', 'numero', 'minutos'], eps))
    dur = {e[0]: e[4] for e in eps}
    usados = set()
    us = []
    for i in range(1, 701):
        ass = dt.date(2025, 1, 5) + dt.timedelta(days=int(r.triangular(0, 715, 560)))
        plano = r.choices(['Básico', 'Padrão', 'Premium'], weights=[45, 35, 20])[0]
        canc = None
        if r.random() < {'Básico': .38, 'Padrão': .25, 'Premium': .15}[plano]:
            c = ass + dt.timedelta(days=r.randint(20, 330))
            if c < dt.date(2026, 12, 30):
                canc = c
        us.append((i, pessoa(r, usados), r.choice(PAISES), plano, ass.isoformat(), canc.isoformat() if canc else None))
    sql.append(inserts('usuarios', ['id', 'nome', 'pais', 'plano', 'assinou_em', 'cancelou_em'], us))
    ses = []
    series_ids = [t[0] for t in tit if t[2] == 'série']
    filmes_ids = [t[0] for t in tit if t[2] == 'filme']
    pop = {t: r.uniform(.3, 3) for t in series_ids}
    maratonistas = set(r.sample(range(1, 701), 30))
    for u in us:
        ini = max(dt.date(2026, 11, 1), dt.date.fromisoformat(u[4]))
        fim = dt.date.fromisoformat(u[5]) if u[5] else dt.date(2026, 12, 29)
        if fim < ini or r.random() < .08:
            continue  # nunca deu play nesse período
        noites = r.randint(2, 14) if u[0] not in maratonistas else r.randint(8, 18)
        disp_fav = r.choice(DISP)
        usados_t = set()
        for _ in range(noites):
            d = ini + dt.timedelta(days=r.randint(0, max(0, (fim - ini).days)))
            hora = r.choices([0, 1, 2, 19, 20, 21, 22, 23, 13, 15], weights=[3, 2, 1, 6, 9, 10, 9, 6, 2, 2])[0]
            t0 = dt.datetime(d.year, d.month, d.day, hora, r.randint(0, 59), r.randint(0, 59))
            while any(abs((t0 - dt.datetime.fromisoformat(s[2])).total_seconds()) < 600 for s in ses[-40:] if s[0] == u[0]):
                t0 += dt.timedelta(minutes=37)
            if r.random() < .2:
                ep = [temporadas[(r.choice(filmes_ids), 1)][0]]
            else:
                st = r.choices(series_ids, weights=[pop[x] for x in series_ids])[0]
                temps = sorted(k[1] for k in temporadas if k[0] == st)
                tp = r.choice(temps)
                lista = temporadas[(st, tp)]
                if u[0] in maratonistas and r.random() < .4:
                    ep = lista  # temporada inteira na mesma noite
                else:
                    k0 = r.randint(0, len(lista) - 1)
                    ep = lista[k0:k0 + r.choices([1, 2, 3, 4], weights=[45, 25, 18, 12])[0]]
            disp = disp_fav if r.random() < .8 else r.choice(DISP)
            for e in ep:
                vis = dur[e] if r.random() < .8 else r.randint(3, dur[e])
                ses.append([u[0], e, t0.strftime('%Y-%m-%d %H:%M:%S'), vis, disp])
                t0 += dt.timedelta(minutes=vis + r.choice([1, 2, 3, 5, 8, 12, 14, 16, 25, 40]))
                if t0.date() != d:
                    break
    ses.sort(key=lambda s: (s[2], s[0]))
    dups = []
    for s in r.sample(ses, 30):
        t = dt.datetime.fromisoformat(s[2]) + dt.timedelta(seconds=r.randint(2, 45))
        dups.append([s[0], s[1], t.strftime('%Y-%m-%d %H:%M:%S'), s[3], s[4]])
    ses += dups
    ses.sort(key=lambda s: (s[2], s[0]))
    ses = [[i + 1] + s for i, s in enumerate(ses)]
    sql.append(inserts('sessoes', ['id', 'usuario_id', 'episodio_id', 'inicio', 'minutos_vistos', 'dispositivo'], ses))
    vistos = {}
    tit_de = {e[0]: e[1] for e in eps}
    for s in ses:
        vistos.setdefault(s[1], set()).add(tit_de[s[2]])
    qual = {t[0]: r.uniform(2.6, 4.6) for t in tit}
    av = []
    for u, ts in vistos.items():
        for t in ts:
            if r.random() < .45:
                av.append((u, t, max(1, min(5, round(r.gauss(qual[t], .9))))))
    sql.append(inserts('avaliacoes', ['usuario_id', 'titulo_id', 'estrelas'], av))

    T = Pedidos()
    T.t('sp01', 2, 'amanda', 'Horas por gênero', 'Quantas horas foram assistidas de cada gênero em dezembro de 2026? Gênero e horas (minutos ÷ 60, 1 casa), do mais visto pro menos.',
        "SELECT t.genero, ROUND(SUM(s.minutos_vistos) / 60.0, 1) AS horas FROM sessoes s JOIN episodios e ON e.id = s.episodio_id JOIN titulos t ON t.id = e.titulo_id WHERE s.inicio >= '2026-12-01' GROUP BY t.genero ORDER BY horas DESC",
        'sessoes → episodios → titulos. SUM(minutos_vistos) / 60.0 (o .0 evita a divisão inteira).', concept='JOIN')
    T.t('sp02', 2, 'cris', 'Onde assistem', 'Em {pais}, quantas sessões vieram de cada dispositivo? Dispositivo e quantidade, do maior pro menor. Preciso dimensionar o servidor.',
        "SELECT s.dispositivo, COUNT(*) AS n FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id WHERE u.pais = '{pais}' GROUP BY s.dispositivo ORDER BY n DESC",
        'O país está em usuarios: JOIN e GROUP BY dispositivo.', concept='GROUP BY', params={'pais': ['Brasil', 'Portugal', 'Argentina', 'México']})
    T.t('sp03', 2, 'olga', 'Quem foi embora', 'Quantas pessoas cancelaram em dezembro de 2026, por plano? Plano e quantidade.',
        "SELECT plano, COUNT(*) FROM usuarios WHERE cancelou_em BETWEEN '2026-12-01' AND '2026-12-31' GROUP BY plano",
        "WHERE cancelou_em BETWEEN '2026-12-01' AND '2026-12-31' e GROUP BY plano.", concept='GROUP BY')
    T.t('sp04', 2, 'zebigode', 'Lançamentos', 'Quais títulos foram lançados a partir de 2025? Nome, tipo e data de lançamento, do mais novo pro mais antigo.',
        "SELECT nome, tipo, lancado_em FROM titulos WHERE lancado_em >= '2025-01-01' ORDER BY lancado_em DESC",
        "WHERE lancado_em >= '2025-01-01' ORDER BY lancado_em DESC.", concept='ORDER BY')
    T.t('sp05', 2, 'zebigode', 'Os queridinhos', 'Os 5 títulos com melhor média de estrelas, entre os que têm 15 avaliações ou mais: nome e média (2 casas), da maior pra menor; empate, por nome.',
        'SELECT t.nome, ROUND(AVG(a.estrelas), 2) AS media FROM avaliacoes a JOIN titulos t ON t.id = a.titulo_id GROUP BY t.id, t.nome HAVING COUNT(*) >= 15 ORDER BY media DESC, t.nome LIMIT 5',
        'GROUP BY título, HAVING COUNT(*) >= 15, ORDER BY a média DESC e o nome, LIMIT 5.', concept='HAVING')
    T.t('sp06', 2, 'lucas', 'Pagam e não assistem', 'Quantos usuários sem cancelamento (cancelou_em vazio) nunca tiveram nenhuma sessão? Só o número. Esses vão cancelar logo.',
        'SELECT COUNT(*) FROM usuarios u LEFT JOIN sessoes s ON s.usuario_id = u.id WHERE u.cancelou_em IS NULL AND s.id IS NULL',
        'LEFT JOIN sessoes e WHERE s.id IS NULL (quem não tem par). Junte com cancelou_em IS NULL.', concept='LEFT JOIN')
    T.t('sp07', 2, 'tati', 'Zero vira um', 'Quero cada usuário de Angola com quantas sessões teve (0 se nenhuma), mas quem não assistiu nada aparece com 1. Nome e sessões.',
        "SELECT u.nome, COUNT(s.id) FROM usuarios u LEFT JOIN sessoes s ON s.usuario_id = u.id WHERE u.pais = 'Angola' GROUP BY u.id, u.nome",
        'COUNT(*) conta a linha que o LEFT JOIN cria mesmo sem sessão. Conte a coluna da sessão: COUNT(s.id).', concept='LEFT JOIN', kind='fix',
        given="SELECT u.nome, COUNT(*) FROM usuarios u LEFT JOIN sessoes s ON s.usuario_id = u.id WHERE u.pais = 'Angola' GROUP BY u.id, u.nome")
    T.t('sp08', 2, 'olga', 'Situação de Portugal', 'Usuários de Portugal do plano {plano}: nome e a data de cancelamento; quem não cancelou aparece como "ativo".',
        "SELECT nome, COALESCE(cancelou_em, 'ativo') FROM usuarios WHERE pais = 'Portugal' AND plano = '{plano}'",
        "COALESCE(cancelou_em, 'ativo').", concept='COALESCE', params={'plano': ['Básico', 'Padrão', 'Premium']})
    T.t('sp09', 2, 'cris', 'Corujas', 'Quantas sessões começam de madrugada (hora de 00 a 04) em cada país? País e quantidade, do maior pro menor.',
        "SELECT u.pais, COUNT(*) AS n FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id WHERE strftime('%H', s.inicio) < '05' GROUP BY u.pais ORDER BY n DESC",
        "strftime('%H', inicio) < '05' (texto com 2 dígitos compara certo).", concept='strftime')
    T.t('sp10', 3, 'amanda', 'Maratonistas', 'Quem assistiu uma temporada INTEIRA de série no mesmo dia (todos os episódios dela, pelo dia do início)? Nome do usuário, nome da série, temporada e o dia, por usuário e dia.',
        "WITH v AS (SELECT s.usuario_id, e.titulo_id, e.temporada, date(s.inicio) AS dia, COUNT(DISTINCT e.id) AS n FROM sessoes s JOIN episodios e ON e.id = s.episodio_id GROUP BY s.usuario_id, e.titulo_id, e.temporada, dia), tot AS (SELECT titulo_id, temporada, COUNT(*) AS n FROM episodios GROUP BY titulo_id, temporada) SELECT u.nome, t.nome, v.temporada, v.dia FROM v JOIN tot ON tot.titulo_id = v.titulo_id AND tot.temporada = v.temporada AND tot.n = v.n JOIN titulos t ON t.id = v.titulo_id JOIN usuarios u ON u.id = v.usuario_id WHERE t.tipo = 'série' ORDER BY u.nome, v.dia",
        'Conte episódios distintos por usuário, série, temporada e dia; compare com o total de episódios da temporada (outra CTE).', concept='CTE')
    T.t('sp11', 3, 'lucas', 'Churn por plano', 'Qual % dos assinantes de cada plano já cancelou? Plano e % (1 casa), da maior pra menor.',
        'SELECT plano, ROUND(100.0 * COUNT(cancelou_em) / COUNT(*), 1) AS pct FROM usuarios GROUP BY plano ORDER BY pct DESC',
        'COUNT(cancelou_em) conta só quem cancelou; divida por COUNT(*) com 100.0.', concept='COUNT')
    T.t('sp12', 3, 'amanda', 'Ranking de gêneros', 'Ranking dos gêneros pelos minutos vistos em dezembro: gênero, minutos e posição com RANK, do 1º ao último.',
        "SELECT t.genero, SUM(s.minutos_vistos) AS m, RANK() OVER (ORDER BY SUM(s.minutos_vistos) DESC) AS pos FROM sessoes s JOIN episodios e ON e.id = s.episodio_id JOIN titulos t ON t.id = e.titulo_id WHERE s.inicio >= '2026-12-01' GROUP BY t.genero ORDER BY pos",
        'GROUP BY genero e RANK() OVER (ORDER BY SUM(minutos_vistos) DESC).', concept='RANK')
    T.t('sp13', 3, 'tati', 'Os viciados', 'Quais usuários assistiram mais que o triplo da média de minutos por usuário (média entre quem assistiu algo)? Nome e minutos, do maior pro menor.',
        'WITH m AS (SELECT usuario_id, SUM(minutos_vistos) AS total FROM sessoes GROUP BY usuario_id) SELECT u.nome, m.total FROM m JOIN usuarios u ON u.id = m.usuario_id WHERE m.total > 3 * (SELECT AVG(total) FROM m) ORDER BY m.total DESC',
        'CTE com os minutos por usuário; compare com 3 * (SELECT AVG(total) FROM cte).', concept='CTE')
    T.t('sp14', 3, 'olga', 'Quanto tempo ficam', 'Para quem já cancelou: quantos dias, em média, entre assinar e cancelar, por plano? Plano e média (1 casa), da menor pra maior.',
        'SELECT plano, ROUND(AVG(julianday(cancelou_em) - julianday(assinou_em)), 1) AS dias FROM usuarios WHERE cancelou_em IS NOT NULL GROUP BY plano ORDER BY dias',
        'julianday(cancelou_em) - julianday(assinou_em) e AVG por plano.', concept='julianday')
    T.t('sp15', 3, 'tati', 'Média puxada', 'Fiz a média de estrelas e o número de avaliações por gênero, só de séries, e veio contagem enorme e média estranha. Conserta? Gênero, média (2 casas) e avaliações.',
        "SELECT t.genero, ROUND(AVG(a.estrelas), 2), COUNT(*) FROM avaliacoes a JOIN titulos t ON t.id = a.titulo_id WHERE t.tipo = 'série' GROUP BY t.genero",
        'O JOIN com episodios repete cada avaliação uma vez por episódio da série. Para filtrar só séries basta titulos.tipo.', concept='JOIN', kind='fix',
        given="SELECT t.genero, ROUND(AVG(a.estrelas), 2), COUNT(*) FROM avaliacoes a JOIN titulos t ON t.id = a.titulo_id JOIN episodios e ON e.titulo_id = t.id WHERE t.tipo = 'série' GROUP BY t.genero")
    T.t('sp16', 4, 'amanda', 'Top 3 por país', 'Os 3 títulos mais vistos (minutos) em cada país do usuário: país, título e minutos, por país e do mais visto pro menos; empate nos minutos, pelo id do título.',
        'WITH m AS (SELECT u.pais, t.id, t.nome, SUM(s.minutos_vistos) AS minutos FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id JOIN episodios e ON e.id = s.episodio_id JOIN titulos t ON t.id = e.titulo_id GROUP BY u.pais, t.id, t.nome), x AS (SELECT pais, nome, minutos, ROW_NUMBER() OVER (PARTITION BY pais ORDER BY minutos DESC, id) AS rn FROM m) SELECT pais, nome, minutos FROM x WHERE rn <= 3 ORDER BY pais, minutos DESC',
        'Some por país e título numa CTE; ROW_NUMBER() OVER (PARTITION BY pais ORDER BY minutos DESC, id) e fique com rn <= 3.', concept='ROW_NUMBER')
    T.t('sp17', 4, 'lucas', 'Fisgou no piloto?', 'Retenção do piloto: de quem viu o episódio 1 da temporada 1 de cada série, qual % viu o episódio 2 da temporada 1? Série, quantos viram o ep. 1 e a % (1 casa), da maior % pra menor.',
        "WITH e1 AS (SELECT DISTINCT s.usuario_id, e.titulo_id FROM sessoes s JOIN episodios e ON e.id = s.episodio_id WHERE e.temporada = 1 AND e.numero = 1), e2 AS (SELECT DISTINCT s.usuario_id, e.titulo_id FROM sessoes s JOIN episodios e ON e.id = s.episodio_id WHERE e.temporada = 1 AND e.numero = 2) SELECT t.nome, COUNT(*), ROUND(100.0 * COUNT(e2.usuario_id) / COUNT(*), 1) AS pct FROM e1 LEFT JOIN e2 ON e2.usuario_id = e1.usuario_id AND e2.titulo_id = e1.titulo_id JOIN titulos t ON t.id = e1.titulo_id WHERE t.tipo = 'série' GROUP BY t.id, t.nome ORDER BY pct DESC",
        'Uma CTE com quem viu o ep. 1 e outra com quem viu o ep. 2 (DISTINCT usuário e título); LEFT JOIN entre elas e COUNT(e2.usuario_id) / COUNT(*).', concept='LEFT JOIN')
    T.t('sp18', 4, 'olga', 'Base acumulada', 'Assinaturas novas por mês (mês de assinou_em, AAAA-MM) e o total acumulado desde o começo, em ordem de mês.',
        "WITH m AS (SELECT strftime('%Y-%m', assinou_em) AS mes, COUNT(*) AS n FROM usuarios GROUP BY mes) SELECT mes, n, SUM(n) OVER (ORDER BY mes) FROM m ORDER BY mes",
        'Conte por mês numa CTE; o acumulado é SUM(n) OVER (ORDER BY mes).', concept='janela')
    T.t('sp19', 4, 'cris', 'Sobe e desce', 'Minutos vistos por dia de 2026-12-01 a 2026-12-29 e a diferença para o dia anterior (no primeiro dia fica vazio). Dia, minutos e diferença, em ordem de dia.',
        "WITH d AS (SELECT date(inicio) AS dia, SUM(minutos_vistos) AS m FROM sessoes WHERE inicio >= '2026-12-01' AND inicio < '2026-12-30' GROUP BY dia) SELECT dia, m, m - LAG(m) OVER (ORDER BY dia) FROM d ORDER BY dia",
        'LAG(m) OVER (ORDER BY dia) traz o dia anterior.', concept='LAG')
    T.t('sp20', 4, 'zebigode', 'Pódio por gênero', 'Os 2 títulos com melhor média de estrelas em cada gênero; se empatar, entram todos os empatados (DENSE_RANK). Gênero, título e média (2 casas), por gênero e da maior média pra menor; empate, por título.',
        'WITH m AS (SELECT t.genero, t.nome, AVG(a.estrelas) AS media FROM avaliacoes a JOIN titulos t ON t.id = a.titulo_id GROUP BY t.id, t.genero, t.nome), x AS (SELECT genero, nome, media, DENSE_RANK() OVER (PARTITION BY genero ORDER BY media DESC) AS pos FROM m) SELECT genero, nome, ROUND(media, 2) AS media FROM x WHERE pos <= 2 ORDER BY genero, media DESC, nome',
        'DENSE_RANK() OVER (PARTITION BY genero ORDER BY media DESC) <= 2 deixa os empatados juntos (ROW_NUMBER cortaria um).', concept='DENSE_RANK')
    T.t('sp21', 5, 'tati', 'Maratona sem pausa', 'Maratona = sessões seguidas do mesmo usuário em que cada uma começa menos de 15 minutos depois do fim da anterior (fim = início + minutos_vistos). Os 5 usuários com a maior maratona: nome e número de sessões dela, do maior pro menor; empate, por nome.',
        "WITH s AS (SELECT usuario_id, inicio, datetime(inicio, '+' || minutos_vistos || ' minutes') AS fim FROM sessoes), l AS (SELECT usuario_id, inicio, CASE WHEN (julianday(inicio) - julianday(LAG(fim) OVER (PARTITION BY usuario_id ORDER BY inicio))) * 1440 < 15 THEN 0 ELSE 1 END AS novo FROM s), g AS (SELECT usuario_id, SUM(novo) OVER (PARTITION BY usuario_id ORDER BY inicio ROWS UNBOUNDED PRECEDING) AS grp FROM l), m AS (SELECT usuario_id, grp, COUNT(*) AS n FROM g GROUP BY usuario_id, grp) SELECT u.nome, MAX(m.n) AS maior FROM m JOIN usuarios u ON u.id = m.usuario_id GROUP BY u.id, u.nome ORDER BY maior DESC, u.nome LIMIT 5",
        'LAG(fim) marca onde começa uma maratona nova (pausa >= 15 min vira 1); a soma acumulada desses 1 (SUM OVER) dá o número da maratona. Conte cada uma e pegue o MAX por usuário.', concept='gaps and islands')
    T.t('sp22', 5, 'cris', 'Play em dobro', 'Bug do app: registrou a mesma sessão duas vezes (mesmo usuário e mesmo episódio, começando menos de 60 segundos depois da anterior igual). Sem as cópias, quantos minutos foram vistos por dispositivo? Dispositivo e minutos, do maior pro menor. Sem DELETE.',
        "WITH x AS (SELECT dispositivo, minutos_vistos, inicio, LAG(inicio) OVER (PARTITION BY usuario_id, episodio_id ORDER BY inicio, id) AS ant FROM sessoes) SELECT dispositivo, SUM(minutos_vistos) AS m FROM x WHERE ant IS NULL OR (julianday(inicio) - julianday(ant)) * 86400 >= 60 GROUP BY dispositivo ORDER BY m DESC",
        'LAG(inicio) OVER (PARTITION BY usuario_id, episodio_id ORDER BY inicio) acha a anterior igual; é cópia se a diferença em segundos ((julianday(a) - julianday(b)) * 86400) for menor que 60.', concept='deduplicação')
    T.t('sp23', 5, 'olga', 'Coorte', 'Coorte de quem assinou de 2026-01 a 2026-09: mês de assinatura (AAAA-MM), assinantes e a % que continuava assinando 1, 2 e 3 meses depois (cancelou_em vazio ou depois de assinou_em + N meses), 1 casa cada. Em ordem de mês.',
        "SELECT strftime('%Y-%m', assinou_em) AS mes, COUNT(*), ROUND(100.0 * SUM(CASE WHEN cancelou_em IS NULL OR cancelou_em > date(assinou_em, '+1 month') THEN 1 ELSE 0 END) / COUNT(*), 1), ROUND(100.0 * SUM(CASE WHEN cancelou_em IS NULL OR cancelou_em > date(assinou_em, '+2 months') THEN 1 ELSE 0 END) / COUNT(*), 1), ROUND(100.0 * SUM(CASE WHEN cancelou_em IS NULL OR cancelou_em > date(assinou_em, '+3 months') THEN 1 ELSE 0 END) / COUNT(*), 1) FROM usuarios WHERE assinou_em BETWEEN '2026-01-01' AND '2026-09-30' GROUP BY mes ORDER BY mes",
        "date(assinou_em, '+1 month') soma 1 mês. Uma coluna por mês com 100.0 * SUM(CASE ...) / COUNT(*).", concept='coorte')
    T.t('sp24', 5, 'zebigode', 'Dia a dia de um título', 'Minutos vistos de "{titulo}" em cada dia de 2026-12-15 a 2026-12-29, com 0 nos dias em que ninguém viu. Dia e minutos, em ordem de dia.',
        "WITH RECURSIVE dias(d) AS (SELECT '2026-12-15' UNION ALL SELECT date(d, '+1 day') FROM dias WHERE d < '2026-12-29') SELECT dias.d, COALESCE(SUM(x.minutos_vistos), 0) FROM dias LEFT JOIN (SELECT s.inicio, s.minutos_vistos FROM sessoes s JOIN episodios e ON e.id = s.episodio_id JOIN titulos t ON t.id = e.titulo_id WHERE t.nome = '{titulo}') x ON date(x.inicio) = dias.d GROUP BY dias.d ORDER BY dias.d",
        "Calendário com WITH RECURSIVE (date(d, '+1 day')) e LEFT JOIN com as sessões do título; COALESCE(SUM(...), 0) nos dias vazios.", concept='CTE recursiva',
        params={'titulo': ['Os Esquecidos', 'Raízes', 'Amor em Tóquio', 'Zona Morta']})
    return '\n'.join(sql), list(T), META
