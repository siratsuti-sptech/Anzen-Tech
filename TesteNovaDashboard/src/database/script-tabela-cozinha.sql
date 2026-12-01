-- TABELA cozinha: rode este arquivo no banco que JÁ EXISTE (VM ou local).
-- Não precisa recriar o banco: só cria a tabela nova e cadastra as 4 cozinhas iniciais do estabelecimento 1
-- (o cadastro do site liga todo usuário novo ao estabelecimento 1).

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
	('Cozinha 1', 1), ('Cozinha 2', 1), ('Cozinha 3', 1), ('Cozinha 4', 1);

-- Conferindo
SELECT c.idCozinha, c.nome, e.nome AS estabelecimento
FROM cozinha AS c
JOIN estabelecimento AS e
	ON e.idEstabelecimento = c.fkEstabelecimento;
