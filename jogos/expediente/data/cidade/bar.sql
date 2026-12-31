CREATE TABLE petiscos (id INTEGER PRIMARY KEY, nome TEXT, tipo TEXT, preco REAL);
CREATE TABLE mesas (id INTEGER PRIMARY KEY, lugares INTEGER, area TEXT);
CREATE TABLE comandas (id INTEGER PRIMARY KEY, mesa_id INTEGER, petisco_id INTEGER, qtd INTEGER, dia TEXT);
INSERT INTO petiscos (id, nome, tipo, preco) VALUES
(1, 'Batata frita', 'Frito', 28.0),
(2, 'Pastel', 'Frito', 22.0),
(3, 'Frango a passarinho', 'Frito', 36.0),
(4, 'Bolinho de mandioca', 'Frito', 30.0),
(5, 'Tábua de frios', 'Frio', 48.0),
(6, 'Azeitonas', 'Frio', 15.0),
(7, 'Caldinho de feijão', 'Quente', 14.0);
INSERT INTO mesas (id, lugares, area) VALUES
(1, 2, 'dentro'),
(2, 4, 'dentro'),
(3, 4, 'calçada'),
(4, 6, 'calçada'),
(5, 2, 'calçada');
INSERT INTO comandas (id, mesa_id, petisco_id, qtd, dia) VALUES
(1, 1, 1, 2, 'quinta'),
(2, 1, 6, 1, 'quinta'),
(3, 2, 2, 3, 'quinta'),
(4, 3, 1, 1, 'sexta'),
(5, 3, 5, 1, 'sexta'),
(6, 4, 3, 2, 'sexta'),
(7, 4, 1, 2, 'sexta'),
(8, 5, 7, 2, 'sexta'),
(9, 2, 3, 1, 'sábado'),
(10, 4, 5, 2, 'sábado'),
(11, 3, 2, 4, 'sábado'),
(12, 1, 1, 1, 'sábado');
