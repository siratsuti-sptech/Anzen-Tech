-- CRIAÇÃO DO BANCO (NOVA MODELAGEM) - BASEADO NO Scripts_DB_v2.sql

CREATE DATABASE anzen_glp;
USE anzen_glp;

-- endereco: endereços dos estabelecimentos
CREATE TABLE endereco(
	idEndereco INT PRIMARY KEY AUTO_INCREMENT,
    cep CHAR(9),
    logradouro VARCHAR(90),
    bairro VARCHAR(90),
    numero VARCHAR(10),
    cidade VARCHAR(45),
    uf CHAR(2),
    complemento VARCHAR(45)
);

-- empresa: dados principais das empresas (agora sem fkEndereco)
CREATE TABLE empresa(
	idEmpresa INT PRIMARY KEY AUTO_INCREMENT,
    razaoSocial VARCHAR(90),
    nomeFantasia VARCHAR(90),
    cnpjMatriz CHAR(14),
    telefoneContato VARCHAR(20),
    emailContato VARCHAR(90),
    codigoEmpresa VARCHAR(50)
);

-- estabelecimento: PK composta (idEstabelecimento, fkEndereco, fkEmpresa)
CREATE TABLE estabelecimento(
	idEstabelecimento INT AUTO_INCREMENT,
    fkEndereco INT NOT NULL,
    fkEmpresa INT NOT NULL,
    nome VARCHAR(45),
    segmento VARCHAR(45),
    cnpjFilial VARCHAR(45),
    PRIMARY KEY (idEstabelecimento, fkEndereco, fkEmpresa),
    FOREIGN KEY (fkEndereco) REFERENCES endereco (idEndereco),
    FOREIGN KEY (fkEmpresa) REFERENCES empresa (idEmpresa)
);

-- cozinhas: NOVA - cozinhas de cada estabelecimento
CREATE TABLE cozinhas(
	idCozinhas INT PRIMARY KEY AUTO_INCREMENT,
    nome VARCHAR(45),
    fkEstabelecimento INT,
    FOREIGN KEY (fkEstabelecimento) REFERENCES estabelecimento (idEstabelecimento)
);

-- usuario
CREATE TABLE usuario(
    idUsuario INT PRIMARY KEY AUTO_INCREMENT,
    nome VARCHAR(40),
    sobrenome VARCHAR(40),
    dataCadastro DATETIME DEFAULT CURRENT_TIMESTAMP,
    email VARCHAR(90),
    senha VARCHAR(45),
    fkEstabelecimento INT,
	FOREIGN KEY (fkEstabelecimento) REFERENCES estabelecimento (idEstabelecimento)
);

-- sensor: agora ligado à cozinha (sem ultimaManutencao)
CREATE TABLE sensor(
	idSensor INT PRIMARY KEY AUTO_INCREMENT,
    modeloSensor VARCHAR(30),
    localSensor VARCHAR(80),
    dataInstalacao DATE,
    statusSensor TINYINT,
    fkCozinha INT,
    FOREIGN KEY (fkCozinha) REFERENCES cozinhas (idCozinhas)
);

-- leituraSensor: PK apenas idLeitura
CREATE TABLE leituraSensor(
	idLeitura INT PRIMARY KEY AUTO_INCREMENT,
    ppm DECIMAL(9,2),
    dataHora DATETIME DEFAULT CURRENT_TIMESTAMP,
    situacao VARCHAR(20),
    fkSensor INT,
    FOREIGN KEY (fkSensor) REFERENCES sensor (idSensor)
);


-- INSERTS
INSERT INTO endereco VALUES
	(DEFAULT, '05171-000', 'Av. Santa Mônica', 'Pirituba', '655', 'São Paulo', 'SP', NULL),
    (DEFAULT, '01451-000', 'Av. Brigadeiro Faria Lima', 'Jardim Paulistano', '2705', 'São Paulo', 'SP', NULL),
    (DEFAULT, '04010-000', 'Rua Domingos de Morais', 'Vila Mariana', '90', 'São Paulo', 'SP', NULL),
    (DEFAULT, '01235-000', 'Rua Traipu', 'Perdizes', '551', 'São Paulo', 'SP', NULL),
    (DEFAULT, '03336-010', 'Rua Cândido Lacerda', 'Jardim Analia Franco', '33', 'São Paulo', 'SP', NULL),
    (DEFAULT, '01328-010', 'Rua Manoel Dutra', 'Bela Vista', '498', 'São Paulo', 'SP', NULL),
    (DEFAULT, '05089-001', 'Av. Imperatriz Leopoldina', 'Vila Leopoldina', '553', 'São Paulo', 'SP', NULL),
    (DEFAULT, '02436-000', 'Rua Sousa Lopes', 'Mandaqui', '283', 'São Paulo', 'SP', NULL),
    (DEFAULT, '02068-010', 'Rua Jacuna', 'Carandiru', '302', 'São Paulo', 'SP', NULL),
    (DEFAULT, '02219-001', 'Av. Nossa Sra. do Loreto', 'Vila Medeiros', '1100', 'São Paulo', 'SP', NULL);

INSERT INTO empresa VALUES
	(DEFAULT, 'JTL Lanchonete LTDA - ME', 'A Casa da Esfiha', '52845530000134', '(11)4508-9444', NULL),
    (DEFAULT, 'Capim Restaurante e Eventos LTDA.', 'Capim Santo', '07338081000183', '(11)3032-2277', NULL),
    (DEFAULT, 'Restaurante O Benedito LTDA', 'Benedita 2', '64441410000150', '(11)94158-0250', NULL),
    (DEFAULT, 'Fat Buddha Comercio de Alimentos LTDA', 'Fat Buddha', '42081535000184', '(11)98837-0473', NULL),
    (DEFAULT, 'Empório Vila Anália LTDA', 'Complexo Gastronômico Vila Anália', '45214030000139', '(11)2674-0843', NULL),
    (DEFAULT, 'Restaurante Ramos da Terra LTDA - ME', 'Rancho Nordestino', '52984913000193', '(11)2548-4092', NULL),
    (DEFAULT, 'Bar e Restaurante Terramar LTDA', 'Terra Mar', '45643322000197', '(11)2614-2460', NULL),
    (DEFAULT, 'Comida de Porteco LTDA', 'Comida de Porteco', '54424066000138', '(11)97883-6019', NULL),
    (DEFAULT, 'Divina Corte Alimentos LTDA', 'LeLui Bar e Cozinha', '31119575000151', '(11)2251-1531', NULL),
    (DEFAULT, 'Mocoto Restaurante e Cachacaria LTDA', 'Mocoto Bar e Restaurante', '46179149000180', '(11)2951-3056', NULL);

INSERT INTO empresa (codigoEmpresa) VALUES
	('CODIGO_A Casa da Esfiha'),
	('CODIGO_Capim Santo'),
	('CODIGO_Benedita 2'),
	('CODIGO_Fat Buddha'),
	('CODIGO_Complexo Gastronômico Vila Anália'),
	('CODIGO_Rancho Nordestino'),
	('CODIGO_Terra Mar'),
	('CODIGO_Comida de Porteco'),
	('CODIGO_LeLui Bar e Cozinha'),
	('CODIGO_Mocoto Bar e Restaurante');
 
-- ordem das colunas: idEstabelecimento, fkEndereco, fkEmpresa, nome, segmento, cnpjFilial
INSERT INTO estabelecimento VALUES
	(DEFAULT, 1, 1, 'A Casa da Esfiha', 'Alimentação/Fast Food e Culinária Árabe', '52845530000134'),
	(DEFAULT, 2, 2, 'Capim Santo', 'Alimentação/Cozinha Brasileira', '07338081000183'),
	(DEFAULT, 3, 3, 'Benedita 2', 'Alimentação/Restaurante Self-Service', '64441410000150'),
	(DEFAULT, 4, 4, 'Fat Buddha', 'Alimentação/Culinária Asiática Fast-Casual', '42081535000184'),
	(DEFAULT, 5, 5, 'Complexo Gastronômico Vila Anália', 'Alimentação/Alta Gastronomia Internacional', '45214030000139'),
	(DEFAULT, 6, 6, 'Rancho Nordestino', 'Alimentação/Culinária Regional Nordestina', '52984913000193'),
	(DEFAULT, 7, 7, 'Terra Mar', 'Alimentação/Restaurante Self-Service e Bar', '45643322000197'),
	(DEFAULT, 8, 8, 'Comida de Porteco', 'Alimentação/Bar, Restaurante e Petiscaria', '54424066000138'),
	(DEFAULT, 9, 9, 'LeLui Bar e Cozinha', 'Alimentação/Cozinha Mediterrânea/Ibérica', '31119575000151'),
	(DEFAULT, 10, 10, 'Mocotó Bar e Restaurante', 'Alimentação/Culinária Sertaneja/Nordestina', '46179149000180');

INSERT INTO cozinhas (nome, fkEstabelecimento) VALUES
	('Cozinha Principal', 1), ('Cozinha Principal', 2), ('Cozinha Principal', 3),
	('Cozinha Principal', 4), ('Cozinha Principal', 5), ('Cozinha Principal', 6),
	('Cozinha Principal', 7), ('Cozinha Principal', 8), ('Cozinha Principal', 9),
	('Cozinha Principal', 10);

INSERT INTO sensor VALUES
	(DEFAULT, 'MQ-2', 'Central de Cilindros GLP - Junto ao Piso', '2026-03-15', 1, 1),
	(DEFAULT, 'MQ-2', 'Cozinha Principal/Atrás do Fogão Industrial', '2026-03-15', 0, 2),
	(DEFAULT, 'MQ-2', 'Cozinha Principal/Próximo ao Forno de Lastro', '2026-02-20', 0, 3),
	(DEFAULT, 'MQ-2', 'Próximo à Tubulação Primária de Gás/Entrada da Cozinha', '2026-04-16', 1, 4),
	(DEFAULT, 'MQ-2', 'Cozinha de Apoio/Confeitaria - Base do Fogão', '2026-01-02', 1, 5),
	(DEFAULT, 'MQ-2', 'Área de Fritadeiras a Gás - Canto Inferior da Parede', '2026-02-11', 1, 6),
	(DEFAULT, 'MQ-2', 'Abrigo de Medidores de Gás - Base Interna', '2026-05-18', 1, 7),
	(DEFAULT, 'MQ-2', 'Próximo à Válvula de Bloqueio Geral de Gás', '2026-02-09', 0, 8),
	(DEFAULT, 'MQ-2', 'Salão - Próximo à Coleta de Aquecedores a Gás', '2026-05-10', 1, 9),
	(DEFAULT, 'MQ-2', 'Área Técnica de Manutenção - Shaft de Tubulações de Gás', '2026-01-15', 1, 10);


-- SELECTS COM JOIN (ajustados para a nova modelagem)
SELECT s.idSensor, s.localSensor,
CASE WHEN s.statusSensor = 1 THEN 'Ativo' ELSE 'Inativo' END AS StatusSensor,
c.nome AS cozinha, e.nome, e.segmento
FROM sensor AS s
JOIN cozinhas AS c ON c.idCozinhas = s.fkCozinha
JOIN estabelecimento AS e ON e.idEstabelecimento = c.fkEstabelecimento;

SELECT em.idEmpresa, em.razaoSocial, es.nome, en.cep, en.logradouro, en.bairro
FROM empresa AS em
JOIN estabelecimento AS es ON em.idEmpresa = es.fkEmpresa
JOIN endereco AS en ON en.idEndereco = es.fkEndereco;

SELECT u.nome, u.email, u.dataCadastro, e.nome, e.segmento
FROM usuario AS u
JOIN estabelecimento AS e ON e.idEstabelecimento = u.fkEstabelecimento;
