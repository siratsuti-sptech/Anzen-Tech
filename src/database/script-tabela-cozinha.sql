-- TABELA cozinha: rode este arquivo no banco que JÁ EXISTE (VM ou local).
-- Não precisa recriar o banco: só cria a tabela nova e cadastra as cozinhas iniciais.

USE anzen_glp;

CREATE TABLE cozinha(
	idCozinha INT PRIMARY KEY AUTO_INCREMENT,
    nome VARCHAR(45) NOT NULL,
    dataCadastro DATETIME DEFAULT CURRENT_TIMESTAMP,
    fkEstabelecimento INT NOT NULL,
    FOREIGN KEY (fkEstabelecimento)
		REFERENCES estabelecimento (idEstabelecimento)
);

INSERT INTO cozinha (nome, fkEstabelecimento) VALUES
	('Cozinha 1', 1), ('Cozinha 2', 1), ('Cozinha 3', 1), ('Cozinha 4', 1),
	('Cozinha Principal', 2), ('Cozinha Principal', 3), ('Cozinha Principal', 4),
	('Cozinha Principal', 5), ('Cozinha Principal', 6), ('Cozinha Principal', 7),
	('Cozinha Principal', 8), ('Cozinha Principal', 9), ('Cozinha Principal', 10);

-- Conferindo
SELECT c.idCozinha, c.nome, e.nome AS estabelecimento
FROM cozinha AS c
JOIN estabelecimento AS e
	ON e.idEstabelecimento = c.fkEstabelecimento;
