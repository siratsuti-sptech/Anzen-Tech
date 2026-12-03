-- ALTERAÇÃO DO BANCO ATUAL (Scripts_DB_v2.sql) PARA A NOVA MODELAGEM
-- Mantém os dados existentes.

USE anzen_glp;

-- 1) empresa: remove a ligação com endereco (o endereço fica no estabelecimento)
ALTER TABLE empresa DROP FOREIGN KEY empresa_ibfk_1;
ALTER TABLE empresa DROP COLUMN fkEndereco;


-- 2) estabelecimento: ajusta tamanhos e troca a PK para (idEstabelecimento, fkEndereco, fkEmpresa)
ALTER TABLE estabelecimento
	MODIFY segmento VARCHAR(45),
	MODIFY cnpjFilial VARCHAR(45),
	MODIFY fkEmpresa INT NOT NULL,
	MODIFY fkEndereco INT NOT NULL,
	DROP PRIMARY KEY,
	ADD PRIMARY KEY (idEstabelecimento, fkEndereco, fkEmpresa);


-- 3) cozinhas: nova tabela (cria 1 cozinha para cada estabelecimento já existente)
CREATE TABLE cozinhas(
	idCozinhas INT PRIMARY KEY AUTO_INCREMENT,
    nome VARCHAR(45),
    fkEstabelecimento INT,
    FOREIGN KEY (fkEstabelecimento) REFERENCES estabelecimento (idEstabelecimento)
);

INSERT INTO cozinhas (nome, fkEstabelecimento)
	SELECT 'Cozinha Principal', idEstabelecimento FROM estabelecimento;


-- 4) sensor: passa a ser ligado à cozinha (não mais ao estabelecimento)
ALTER TABLE sensor ADD COLUMN fkCozinha INT;

UPDATE sensor AS s
	JOIN cozinhas AS c ON c.fkEstabelecimento = s.fkEstabelecimento
	SET s.fkCozinha = c.idCozinhas;

ALTER TABLE sensor DROP FOREIGN KEY sensor_ibfk_1;
ALTER TABLE sensor DROP COLUMN fkEstabelecimento;
ALTER TABLE sensor DROP COLUMN ultimaManutencao;
ALTER TABLE sensor ADD FOREIGN KEY (fkCozinha) REFERENCES cozinhas (idCozinhas);


-- 5) leituraSensor: PK passa a ser somente idLeitura
ALTER TABLE leituraSensor
	MODIFY fkSensor INT NULL,
	DROP PRIMARY KEY,
	ADD PRIMARY KEY (idLeitura);
