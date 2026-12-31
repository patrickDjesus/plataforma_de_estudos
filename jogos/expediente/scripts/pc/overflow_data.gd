class_name OverflowData
extends RefCounted
## Fórum de mentira do DadoOverflow: perguntas e respostas por conceito. [leva B]
## Os exemplos usam outros bancos (filmes, alunos, pets, livros, jogos): mostram a ideia, nunca a resposta do pedido.
## Cada post: [pergunta, quem perguntou, votos, resposta aceita, quem respondeu, votos da resposta, exemplo]

const POSTS: Dictionary = {
	"SELECT": [
		["Como escolho só algumas colunas?", "estagiaria_curiosa", 12, "Liste as colunas depois do SELECT, separadas por vírgula. O * traz todas, mas deixa o resultado poluído.", "ana.dados", 31, "SELECT titulo, ano FROM filmes"],
		["Dá pra renomear a coluna no resultado?", "tio_do_excel", 8, "Use AS. O nome novo só vale no resultado, a tabela não muda.", "joinzao", 19, "SELECT titulo AS nome_do_filme FROM filmes"],
		["SELECT sem FROM funciona?", "dev_noturno", 3, "No SQLite sim: serve para testar contas e funções.", "null_pointer_br", 7, "SELECT 2 * 21, UPPER('oi')"],
	],
	"WHERE": [
		["Meu WHERE com texto não acha nada", "cafe_e_query", 22, "Texto vai entre aspas SIMPLES, e o SQLite diferencia maiúscula de minúscula no =. 'Terror' e 'terror' são diferentes.", "ana.dados", 40, "SELECT titulo FROM filmes WHERE genero = 'Terror'"],
		["Como filtro número maior que X?", "estagiaria_curiosa", 5, "Use > < >= <= ou <> (diferente). Número vai sem aspas.", "sqlzinho_99", 11, "SELECT nome FROM alunos WHERE nota >= 7"],
		["WHERE antes ou depois do ORDER BY?", "tio_do_excel", 9, "A ordem é fixa: SELECT, FROM, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT.", "joinzao", 25, "SELECT nome FROM pets WHERE idade > 3 ORDER BY nome"],
	],
	"ORDER BY": [
		["Como ordeno do maior pro menor?", "gerente_quer_planilha", 14, "ORDER BY coluna DESC. Sem nada, é ASC (do menor pro maior).", "ana.dados", 28, "SELECT titulo, nota FROM filmes ORDER BY nota DESC"],
		["Ordenar por duas colunas", "dev_noturno", 6, "Separe por vírgula: a segunda só desempata a primeira.", "joinzao", 13, "SELECT nome, turma, nota FROM alunos ORDER BY turma, nota DESC"],
		["Posso ordenar por uma conta?", "cafe_e_query", 4, "Pode, ou pelo apelido que você deu no SELECT.", "sqlzinho_99", 9, "SELECT titulo, preco * 0.9 AS promo FROM livros ORDER BY promo"],
	],
	"LIMIT": [
		["Quero só os 5 primeiros", "estagiaria_curiosa", 10, "LIMIT 5 no fim. Sem ORDER BY, 'os primeiros' é aleatório: ordene antes.", "ana.dados", 33, "SELECT titulo FROM jogos ORDER BY vendas DESC LIMIT 5"],
		["Como pulo os 10 primeiros?", "dev_noturno", 3, "OFFSET pula linhas: LIMIT 10 OFFSET 10 é a segunda página.", "null_pointer_br", 8, "SELECT nome FROM pets ORDER BY nome LIMIT 10 OFFSET 10"],
		["LIMIT 1 com empate", "tio_do_excel", 7, "LIMIT corta no número, não liga para empate. Se empate importa, desempate no ORDER BY.", "joinzao", 15, "SELECT nome FROM alunos ORDER BY nota DESC, nome LIMIT 1"],
	],
	"COUNT": [
		["COUNT(*) ou COUNT(coluna)?", "cafe_e_query", 27, "COUNT(*) conta linhas. COUNT(coluna) pula as que têm NULL nela.", "ana.dados", 52, "SELECT COUNT(*), COUNT(email) FROM alunos"],
		["Contar só os diferentes", "estagiaria_curiosa", 11, "COUNT(DISTINCT coluna) conta valores distintos.", "sqlzinho_99", 20, "SELECT COUNT(DISTINCT genero) FROM filmes"],
		["Contar com filtro", "gerente_quer_planilha", 6, "Filtre no WHERE antes de contar.", "joinzao", 12, "SELECT COUNT(*) FROM pets WHERE especie = 'gato'"],
	],
	"SUM": [
		["Somar uma coluna inteira", "tio_do_excel", 9, "SUM(coluna). Igual à fórmula do Excel, mas para a tabela toda (ou por grupo com GROUP BY).", "ana.dados", 18, "SELECT SUM(paginas) FROM livros"],
		["SUM voltou NULL", "dev_noturno", 13, "Se nenhuma linha passou no filtro, SUM dá NULL. COALESCE(SUM(x), 0) vira zero.", "null_pointer_br", 24, "SELECT COALESCE(SUM(vendas), 0) FROM jogos WHERE ano = 1990"],
		["Somar conta de duas colunas", "cafe_e_query", 5, "Pode fazer a conta dentro: SUM(qtd * preco).", "joinzao", 10, "SELECT SUM(copias * preco) FROM livros"],
	],
	"AVG": [
		["Média com muitas casas", "estagiaria_curiosa", 8, "Envolva com ROUND(AVG(x), 2).", "ana.dados", 16, "SELECT ROUND(AVG(nota), 2) FROM alunos"],
		["AVG ignora NULL?", "dev_noturno", 12, "Ignora: a média é só de quem tem valor. Se NULL deveria ser zero, troque com COALESCE.", "null_pointer_br", 21, "SELECT AVG(COALESCE(nota, 0)) FROM alunos"],
		["Média por grupo", "tio_do_excel", 4, "AVG + GROUP BY.", "sqlzinho_99", 9, "SELECT genero, AVG(nota) FROM filmes GROUP BY genero"],
	],
	"MIN": [
		["Maior e menor numa consulta só", "gerente_quer_planilha", 7, "MIN e MAX juntos no SELECT.", "ana.dados", 14, "SELECT MIN(ano), MAX(ano) FROM filmes"],
		["Quero o NOME de quem tem o maior", "cafe_e_query", 19, "MAX só devolve o número. Ordene e pegue 1, ou compare com uma subconsulta.", "joinzao", 35, "SELECT nome FROM alunos WHERE nota = (SELECT MAX(nota) FROM alunos)"],
		["MIN em texto", "estagiaria_curiosa", 2, "Funciona por ordem alfabética: MIN('banana','abacate') = abacate.", "sqlzinho_99", 5, "SELECT MIN(nome) FROM pets"],
	],
	"AND": [
		["Duas condições ao mesmo tempo", "estagiaria_curiosa", 6, "AND: as duas precisam valer.", "ana.dados", 12, "SELECT nome FROM pets WHERE especie = 'cão' AND idade < 2"],
		["Misturei AND e OR e deu errado", "dev_noturno", 23, "AND pesa mais que OR. Use parênteses sempre que misturar.", "joinzao", 44, "WHERE (genero = 'Terror' OR genero = 'Suspense') AND ano > 2000"],
		["AND com a mesma coluna", "tio_do_excel", 3, "coluna = 'a' AND coluna = 'b' nunca vale. Você queria OR ou IN.", "null_pointer_br", 9, "WHERE cor IN ('azul', 'verde')"],
	],
	"OR": [
		["OR com várias opções", "cafe_e_query", 5, "Funciona, mas IN fica mais curto.", "ana.dados", 10, "WHERE turma = 'A' OR turma = 'B'"],
		["OR trouxe linha demais", "dev_noturno", 14, "Faltou parêntese: o AND da outra condição só pegou um lado do OR.", "joinzao", 26, "WHERE ano > 2010 AND (nota > 8 OR premiado = 1)"],
		["OR em duas colunas", "estagiaria_curiosa", 2, "Pode: basta uma das condições valer em cada linha.", "sqlzinho_99", 6, "WHERE email IS NULL OR telefone IS NULL"],
	],
	"IN": [
		["Lista de valores no WHERE", "tio_do_excel", 9, "IN ('a', 'b', 'c'). Texto com aspas simples.", "ana.dados", 17, "SELECT titulo FROM livros WHERE autor IN ('Clarice', 'Machado')"],
		["NOT IN com NULL não volta nada", "null_pointer_br", 30, "Se a lista tiver NULL, NOT IN vira desconhecido para todo mundo. Tire os NULL ou use NOT EXISTS.", "joinzao", 58, "WHERE id NOT IN (SELECT dono_id FROM pets WHERE dono_id IS NOT NULL)"],
		["IN com subconsulta", "dev_noturno", 7, "A lista pode vir de outra consulta.", "sqlzinho_99", 13, "WHERE id IN (SELECT aluno_id FROM provas WHERE nota = 10)"],
	],
	"LIKE": [
		["Procurar um pedaço do texto", "estagiaria_curiosa", 15, "LIKE com %: '%gato%' acha gato em qualquer lugar.", "ana.dados", 29, "SELECT nome FROM pets WHERE nome LIKE '%bola%'"],
		["Começa com...", "cafe_e_query", 6, "'A%' = começa com A. '%a' = termina com a.", "joinzao", 11, "SELECT titulo FROM filmes WHERE titulo LIKE 'O %'"],
		["LIKE liga pra maiúscula?", "dev_noturno", 8, "No SQLite o LIKE ignora maiúscula em letras sem acento. Com acento, use LOWER dos dois lados.", "null_pointer_br", 16, "WHERE LOWER(nome) LIKE '%ção%'"],
	],
	"BETWEEN": [
		["BETWEEN inclui as pontas?", "tio_do_excel", 18, "Inclui as duas. BETWEEN 1 AND 5 pega 1 e 5.", "ana.dados", 34, "SELECT nome FROM alunos WHERE idade BETWEEN 15 AND 17"],
		["BETWEEN com data e hora", "dev_noturno", 21, "Se a coluna tem hora, '2026-01-31' para no comecinho do dia 31. Use < no dia seguinte.", "joinzao", 39, "WHERE quando >= '2026-01-01' AND quando < '2026-02-01'"],
		["Fora do intervalo", "estagiaria_curiosa", 3, "NOT BETWEEN.", "sqlzinho_99", 6, "WHERE nota NOT BETWEEN 4 AND 6"],
	],
	"IS NULL": [
		["= NULL não funciona!", "null_pointer_br", 41, "NULL não é igual a nada, nem a NULL. Use IS NULL / IS NOT NULL.", "ana.dados", 77, "SELECT nome FROM alunos WHERE email IS NULL"],
		["Vazio é NULL?", "cafe_e_query", 9, "Texto vazio '' não é NULL. Para pegar os dois: col IS NULL OR col = ''.", "joinzao", 15, "WHERE telefone IS NULL OR telefone = ''"],
		["Trocar NULL por texto no resultado", "tio_do_excel", 6, "COALESCE(col, 'sem dado').", "sqlzinho_99", 12, "SELECT nome, COALESCE(raca, 'SRD') FROM pets"],
	],
	"DISTINCT": [
		["Tirar repetidos", "estagiaria_curiosa", 13, "SELECT DISTINCT coluna. Vale para a linha inteira, não só a primeira coluna.", "ana.dados", 24, "SELECT DISTINCT genero FROM filmes"],
		["DISTINCT em duas colunas", "dev_noturno", 7, "Considera o par: (A, 1) e (A, 2) são diferentes.", "joinzao", 12, "SELECT DISTINCT turma, turno FROM alunos"],
		["Contar distintos", "gerente_quer_planilha", 5, "COUNT(DISTINCT coluna).", "sqlzinho_99", 10, "SELECT COUNT(DISTINCT especie) FROM pets"],
	],
	"GROUP BY": [
		["Uma conta para cada grupo", "cafe_e_query", 25, "GROUP BY junta as linhas iguais na coluna e a função (COUNT, SUM...) roda por grupo.", "ana.dados", 47, "SELECT genero, COUNT(*) FROM filmes GROUP BY genero"],
		["Erro: coluna fora do GROUP BY", "dev_noturno", 16, "Toda coluna do SELECT que não é conta precisa estar no GROUP BY (o SQLite aceita, mas pega um valor qualquer).", "null_pointer_br", 30, "SELECT turma, turno, AVG(nota) FROM alunos GROUP BY turma, turno"],
		["Ordenar os grupos pela conta", "tio_do_excel", 8, "ORDER BY no apelido da conta.", "joinzao", 14, "SELECT autor, COUNT(*) AS n FROM livros GROUP BY autor ORDER BY n DESC"],
	],
	"HAVING": [
		["WHERE com COUNT dá erro", "estagiaria_curiosa", 29, "WHERE filtra linhas antes de agrupar. Filtro em conta de grupo vai no HAVING.", "ana.dados", 61, "SELECT autor FROM livros GROUP BY autor HAVING COUNT(*) >= 3"],
		["WHERE e HAVING juntos", "dev_noturno", 8, "Pode: WHERE tira linhas, depois HAVING tira grupos.", "joinzao", 15, "SELECT genero, AVG(nota) FROM filmes WHERE ano > 2000 GROUP BY genero HAVING AVG(nota) > 7"],
		["HAVING sem GROUP BY?", "null_pointer_br", 2, "Funciona como um grupo só, mas quase nunca é o que você quer.", "sqlzinho_99", 4, "SELECT COUNT(*) FROM pets HAVING COUNT(*) > 0"],
	],
	"JOIN": [
		["Juntar duas tabelas", "cafe_e_query", 38, "JOIN tabela ON a coluna que liga. Quase sempre é outra_id = outra.id.", "ana.dados", 70, "SELECT p.nome, d.nome FROM pets p JOIN donos d ON d.id = p.dono_id"],
		["JOIN multiplicou minhas linhas", "dev_noturno", 22, "Normal: cada linha casa com todas as do outro lado que batem. Confira o ON, e some só depois de entender a repetição.", "joinzao", 41, "SELECT a.nome, COUNT(*) FROM alunos a JOIN provas pr ON pr.aluno_id = a.id GROUP BY a.nome"],
		["Ambiguous column name", "estagiaria_curiosa", 17, "A coluna existe nas duas tabelas. Prefixe com o apelido: p.nome.", "null_pointer_br", 33, "SELECT f.titulo, d.nome FROM filmes f JOIN diretores d ON d.id = f.diretor_id"],
		["Três tabelas", "tio_do_excel", 9, "Encadeie um JOIN depois do outro.", "sqlzinho_99", 18, "FROM alunos a JOIN matriculas m ON m.aluno_id = a.id JOIN cursos c ON c.id = m.curso_id"],
	],
	"LEFT JOIN": [
		["Quem não tem par sumiu", "cafe_e_query", 26, "JOIN só traz quem casa. LEFT JOIN mantém todos da esquerda; sem par, as colunas da direita vêm NULL.", "ana.dados", 49, "SELECT d.nome, p.nome FROM donos d LEFT JOIN pets p ON p.dono_id = d.id"],
		["Achar quem NÃO tem", "dev_noturno", 31, "LEFT JOIN e filtre WHERE direita.id IS NULL.", "joinzao", 55, "SELECT d.nome FROM donos d LEFT JOIN pets p ON p.dono_id = d.id WHERE p.id IS NULL"],
		["Filtro no WHERE virou JOIN comum", "null_pointer_br", 19, "Condição da tabela da direita no WHERE mata os NULL. Ponha no ON.", "sqlzinho_99", 37, "FROM donos d LEFT JOIN pets p ON p.dono_id = d.id AND p.especie = 'gato'"],
	],
	"CASE": [
		["IF dentro do SELECT", "tio_do_excel", 20, "CASE WHEN condição THEN valor ELSE outro END.", "ana.dados", 38, "SELECT nome, CASE WHEN nota >= 7 THEN 'passou' ELSE 'recuperação' END FROM alunos"],
		["Contar por faixa", "gerente_quer_planilha", 12, "SUM(CASE WHEN ... THEN 1 ELSE 0 END) conta quem cai na condição.", "joinzao", 25, "SELECT SUM(CASE WHEN idade < 2 THEN 1 ELSE 0 END) AS filhotes FROM pets"],
		["Várias faixas", "estagiaria_curiosa", 6, "Vários WHEN: vale o primeiro que bater.", "sqlzinho_99", 11, "CASE WHEN nota >= 9 THEN 'A' WHEN nota >= 7 THEN 'B' ELSE 'C' END"],
	],
	"COALESCE": [
		["Trocar NULL por zero", "dev_noturno", 15, "COALESCE(x, 0) devolve o primeiro que não é NULL.", "ana.dados", 27, "SELECT titulo, COALESCE(nota, 0) FROM filmes"],
		["LEFT JOIN + COUNT mostra NULL", "cafe_e_query", 10, "COUNT(coluna_da_direita) já dá 0. Para SUM, envolva com COALESCE.", "joinzao", 19, "SELECT d.nome, COALESCE(SUM(p.peso), 0) FROM donos d LEFT JOIN pets p ON p.dono_id = d.id GROUP BY d.nome"],
		["COALESCE com várias", "null_pointer_br", 4, "Testa da esquerda para a direita.", "sqlzinho_99", 8, "COALESCE(celular, telefone, 'sem contato')"],
	],
	"subconsulta": [
		["Comparar com a média", "estagiaria_curiosa", 24, "Coloque a média numa consulta entre parênteses.", "ana.dados", 46, "SELECT titulo FROM filmes WHERE nota > (SELECT AVG(nota) FROM filmes)"],
		["Subconsulta no FROM", "dev_noturno", 11, "Ela vira uma tabela temporária: dê um apelido.", "joinzao", 20, "SELECT AVG(n) FROM (SELECT COUNT(*) AS n FROM pets GROUP BY dono_id) t"],
		["Subconsulta que devolve várias linhas", "tio_do_excel", 7, "Com = tem que ser 1 valor. Com várias, use IN.", "null_pointer_br", 14, "WHERE autor_id IN (SELECT id FROM autores WHERE pais = 'BR')"],
	],
	"self join": [
		["Funcionário e o chefe na mesma tabela", "cafe_e_query", 21, "Junte a tabela com ela mesma usando dois apelidos.", "ana.dados", 40, "SELECT a.nome, m.nome AS mentor FROM alunos a JOIN alunos m ON m.id = a.mentor_id"],
		["Pares da mesma tabela", "dev_noturno", 6, "a.id < b.id evita par repetido e par consigo mesmo.", "joinzao", 13, "SELECT a.nome, b.nome FROM pets a JOIN pets b ON a.raca = b.raca AND a.id < b.id"],
		["Quem não tem chefe some", "null_pointer_br", 9, "Use LEFT JOIN no self join.", "sqlzinho_99", 15, "FROM alunos a LEFT JOIN alunos m ON m.id = a.mentor_id"],
	],
	"datas": [
		["Data no SQLite é texto?", "tio_do_excel", 33, "É texto AAAA-MM-DD. Por isso compara certo com < e >.", "ana.dados", 60, "SELECT titulo FROM filmes WHERE estreia >= '2020-01-01'"],
		["Últimos 7 dias", "gerente_quer_planilha", 17, "date('referência', '-7 days').", "joinzao", 31, "WHERE dia >= date('2026-03-10', '-7 days')"],
		["Diferença em dias", "dev_noturno", 12, "julianday(b) - julianday(a).", "null_pointer_br", 22, "SELECT julianday(devolucao) - julianday(retirada) FROM emprestimos"],
	],
	"strftime": [
		["Agrupar por mês", "cafe_e_query", 23, "strftime('%Y-%m', data) vira 2026-03.", "ana.dados", 42, "SELECT strftime('%Y-%m', estreia) AS mes, COUNT(*) FROM filmes GROUP BY mes"],
		["Dia da semana", "estagiaria_curiosa", 8, "'%w': 0 = domingo, 6 = sábado. Vem como texto!", "joinzao", 16, "WHERE strftime('%w', dia) IN ('0', '6')"],
		["Só o ano", "tio_do_excel", 5, "'%Y'. Compare com texto: '2025'.", "sqlzinho_99", 9, "WHERE strftime('%Y', nascimento) = '2010'"],
	],
	"CTE": [
		["WITH serve pra quê?", "dev_noturno", 19, "Dá nome a uma consulta para usar logo depois. Fica mais fácil de ler que subconsulta dentro de subconsulta.", "ana.dados", 36, "WITH medias AS (SELECT turma, AVG(nota) AS m FROM alunos GROUP BY turma) SELECT * FROM medias WHERE m > 7"],
		["Duas CTEs", "cafe_e_query", 7, "Separe por vírgula, um WITH só.", "joinzao", 13, "WITH a AS (SELECT ...), b AS (SELECT ... FROM a) SELECT * FROM b"],
		["CTE que se chama", "null_pointer_br", 11, "WITH RECURSIVE: uma parte começa, a outra repete até parar.", "sqlzinho_99", 20, "WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM n WHERE x < 5) SELECT x FROM n"],
	],
	"ROW_NUMBER": [
		["Numerar dentro de cada grupo", "estagiaria_curiosa", 22, "ROW_NUMBER() OVER (PARTITION BY grupo ORDER BY ...).", "ana.dados", 44, "SELECT nome, turma, ROW_NUMBER() OVER (PARTITION BY turma ORDER BY nota DESC) AS pos FROM alunos"],
		["Top 1 de cada grupo", "gerente_quer_planilha", 28, "Numere numa CTE e filtre pos = 1 fora (não dá para filtrar a janela no WHERE da mesma consulta).", "joinzao", 53, "WITH r AS (SELECT *, ROW_NUMBER() OVER (PARTITION BY genero ORDER BY nota DESC) AS pos FROM filmes) SELECT * FROM r WHERE pos = 1"],
		["ROW_NUMBER x RANK", "dev_noturno", 9, "ROW_NUMBER nunca empata: desempata do jeito que quiser.", "sqlzinho_99", 15, "ROW_NUMBER() OVER (ORDER BY nota DESC, nome)"],
	],
	"RANK": [
		["Ranking com empate", "cafe_e_query", 14, "RANK dá o mesmo número aos empatados e pula o próximo (1, 1, 3).", "ana.dados", 25, "SELECT nome, RANK() OVER (ORDER BY pontos DESC) FROM jogadores"],
		["Sem pular posição", "tio_do_excel", 8, "DENSE_RANK: 1, 1, 2.", "joinzao", 15, "DENSE_RANK() OVER (ORDER BY pontos DESC)"],
		["Ranking por categoria", "estagiaria_curiosa", 5, "PARTITION BY dentro do OVER.", "sqlzinho_99", 9, "RANK() OVER (PARTITION BY plataforma ORDER BY vendas DESC)"],
	],
	"janela": [
		["Total ao lado de cada linha", "dev_noturno", 20, "SUM(x) OVER () põe o total sem juntar as linhas.", "ana.dados", 37, "SELECT titulo, vendas, SUM(vendas) OVER () AS total FROM jogos"],
		["Acumulado", "gerente_quer_planilha", 16, "SUM(x) OVER (ORDER BY data) soma até a linha atual.", "joinzao", 30, "SELECT dia, gols, SUM(gols) OVER (ORDER BY dia) AS acumulado FROM partidas"],
		["Média móvel", "null_pointer_br", 12, "ROWS BETWEEN 2 PRECEDING AND CURRENT ROW = esta e as 2 de antes.", "sqlzinho_99", 21, "AVG(temp) OVER (ORDER BY dia ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)"],
	],
	"LAG": [
		["Comparar com a linha anterior", "cafe_e_query", 18, "LAG(col) OVER (ORDER BY ...) traz o valor de antes.", "ana.dados", 34, "SELECT mes, vendas, vendas - LAG(vendas) OVER (ORDER BY mes) AS dif FROM livraria"],
		["Primeira linha veio NULL", "estagiaria_curiosa", 7, "Não tem anterior. LAG(col, 1, 0) usa 0 no lugar.", "joinzao", 13, "LAG(pontos, 1, 0) OVER (ORDER BY rodada)"],
		["E a próxima linha?", "dev_noturno", 5, "LEAD faz o mesmo para frente.", "sqlzinho_99", 9, "LEAD(dia) OVER (PARTITION BY aluno ORDER BY dia)"],
	],
	"NOT EXISTS": [
		["Quem nunca fez X", "tio_do_excel", 25, "NOT EXISTS (consulta ligada à linha de fora).", "ana.dados", 48, "SELECT nome FROM alunos a WHERE NOT EXISTS (SELECT 1 FROM provas p WHERE p.aluno_id = a.id)"],
		["NOT EXISTS ou LEFT JOIN?", "dev_noturno", 10, "Dão o mesmo. NOT EXISTS lê mais claro e não sofre com NULL como NOT IN.", "null_pointer_br", 19, "WHERE NOT EXISTS (SELECT 1 FROM pets p WHERE p.dono_id = d.id)"],
		["EXISTS sem o NOT", "cafe_e_query", 4, "Fica com quem TEM pelo menos um.", "sqlzinho_99", 8, "WHERE EXISTS (SELECT 1 FROM emprestimos e WHERE e.livro_id = l.id)"],
	],
	"cálculo": [
		["Conta com colunas", "estagiaria_curiosa", 9, "Faça a conta direto no SELECT e dê um nome com AS.", "ana.dados", 16, "SELECT titulo, paginas / 30 AS dias_de_leitura FROM livros"],
		["Percentual", "gerente_quer_planilha", 14, "Multiplique por 100.0 (com ponto) para não virar inteiro.", "joinzao", 27, "SELECT 100.0 * SUM(premiado) / COUNT(*) FROM filmes"],
		["Concatenar texto", "tio_do_excel", 6, "No SQLite é ||.", "sqlzinho_99", 11, "SELECT nome || ' (' || especie || ')' FROM pets"],
	],
	"tipos": [
		["5 / 2 deu 2", "null_pointer_br", 36, "Inteiro dividido por inteiro dá inteiro. Use CAST(x AS REAL) ou 1.0 *.", "ana.dados", 66, "SELECT CAST(acertos AS REAL) / tentativas FROM jogadores"],
		["Número guardado como texto", "dev_noturno", 13, "'10' < '9' em texto! CAST(col AS INTEGER) antes de comparar.", "joinzao", 24, "ORDER BY CAST(numero AS INTEGER)"],
		["Arredondar", "estagiaria_curiosa", 5, "ROUND(x, 2).", "sqlzinho_99", 9, "SELECT ROUND(AVG(nota), 1) FROM alunos"],
	],
	"ROUND": [
		["Duas casas decimais", "tio_do_excel", 11, "ROUND(valor, 2).", "ana.dados", 19, "SELECT ROUND(preco * 1.1, 2) FROM livros"],
		["ROUND numa média", "cafe_e_query", 6, "Envolva a função toda: ROUND(AVG(x), 2).", "joinzao", 12, "SELECT genero, ROUND(AVG(nota), 2) FROM filmes GROUP BY genero"],
		["Sem casas", "estagiaria_curiosa", 3, "ROUND(x) ou ROUND(x, 0). Vem com .0 no fim.", "sqlzinho_99", 5, "SELECT ROUND(peso) FROM pets"],
	],
	"UNION": [
		["Empilhar duas consultas", "dev_noturno", 12, "As duas precisam do mesmo número de colunas.", "ana.dados", 22, "SELECT nome FROM alunos UNION SELECT nome FROM professores"],
		["UNION sumiu com repetidos", "cafe_e_query", 9, "UNION tira repetidos; UNION ALL mantém tudo.", "joinzao", 18, "SELECT titulo FROM filmes UNION ALL SELECT titulo FROM series"],
		["ORDER BY no UNION", "null_pointer_br", 4, "Um ORDER BY só, no fim de tudo.", "sqlzinho_99", 8, "SELECT nome FROM a UNION SELECT nome FROM b ORDER BY nome"],
	],
	"SUBSTR": [
		["Pegar um pedaço do texto", "estagiaria_curiosa", 8, "SUBSTR(texto, início, tamanho). Começa em 1.", "ana.dados", 15, "SELECT SUBSTR(cpf, 1, 3) FROM alunos"],
		["Tamanho do texto", "tio_do_excel", 4, "LENGTH(texto).", "joinzao", 7, "SELECT nome FROM pets WHERE LENGTH(nome) > 8"],
		["Maiúsculas", "cafe_e_query", 3, "UPPER e LOWER.", "sqlzinho_99", 6, "SELECT UPPER(titulo) FROM livros"],
	],
}

const ALIASES: Dictionary = {
	"AND": "AND", "OR": "OR", "COUNT DISTINCT": "DISTINCT", "MAX": "MIN", "AVG OVER": "janela", "média móvel": "janela",
	"CTE recursiva": "CTE", "recursiva": "CTE", "DENSE_RANK": "RANK", "NTILE": "ROW_NUMBER", "LEAD": "LAG", "julianday": "datas",
	"coorte": "datas", "deduplicação": "ROW_NUMBER", "gaps and islands": "LAG", "mediana": "ROW_NUMBER", "subconsulta": "subconsulta",
	"EXISTS": "NOT EXISTS", "INNER JOIN": "JOIN", "UPPER": "SUBSTR", "LOWER": "SUBSTR", "LENGTH": "SUBSTR",
}

const SEE_ALSO: Dictionary = {
	"WHERE": ["AND", "IN", "LIKE"], "COUNT": ["GROUP BY", "DISTINCT"], "GROUP BY": ["HAVING", "COUNT"], "HAVING": ["GROUP BY", "WHERE"],
	"JOIN": ["LEFT JOIN", "self join"], "LEFT JOIN": ["JOIN", "COALESCE"], "SUM": ["COALESCE", "GROUP BY"], "ORDER BY": ["LIMIT"],
	"LIMIT": ["ORDER BY"], "ROW_NUMBER": ["RANK", "CTE"], "RANK": ["ROW_NUMBER"], "janela": ["LAG", "ROW_NUMBER"], "LAG": ["janela"],
	"datas": ["strftime", "BETWEEN"], "strftime": ["datas", "GROUP BY"], "CTE": ["subconsulta"], "subconsulta": ["CTE", "IN"],
	"IS NULL": ["COALESCE"], "CASE": ["SUM"], "tipos": ["ROUND", "cálculo"], "NOT EXISTS": ["LEFT JOIN"],
}


## Acha os posts do conceito (nome exato, apelido ou pedaço do nome).
static func key_for(concept: String) -> String:
	if POSTS.has(concept):
		return concept
	if ALIASES.has(concept):
		return ALIASES[concept]
	var low: String = concept.to_lower()
	for k in POSTS:
		if low.find(str(k).to_lower()) >= 0 or str(k).to_lower().find(low) >= 0:
			return k
	return ""


static func search(q: String) -> Array:
	var out: Array = []
	var low: String = q.strip_edges().to_lower()
	if low == "":
		return out
	for k in POSTS:
		for p in POSTS[k]:
			if str(k).to_lower().find(low) >= 0 or str(p[0]).to_lower().find(low) >= 0 or str(p[3]).to_lower().find(low) >= 0:
				out.append([k, p])
	return out
