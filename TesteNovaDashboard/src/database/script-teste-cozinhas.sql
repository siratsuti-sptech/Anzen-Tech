-- =====================================================================
-- SCRIPT DE TESTE DA NOVA DASHBOARD (TesteNovaDashboard)
-- =====================================================================
-- Rode este script UMA VEZ no MySQL da VM, DEPOIS do script principal
-- (Scripts DB v2.sql / script-tabelas.sql). Ele NÃO altera nenhuma tabela
-- (nenhum ALTER TABLE) e NÃO mexe no script principal: só cria um índice
-- e insere dados de teste.
--
-- Como a dashboard entende o banco:
--   cozinha  = estabelecimento (todas as cozinhas da MESMA EMPRESA do usuário logado)
--   sensores = sensores com statusSensor = 1 daquele estabelecimento
--   leituras = leituraSensor
--   "Remover cozinha" na dashboard = UPDATE sensor SET statusSensor = 0 (nada é apagado)
-- =====================================================================

USE anzen_glp;

-- ---------------------------------------------------------------------
-- 1) Estabelecimento do usuário que vai fazer login na dashboard.
--    O cadastro do site vincula todo usuário novo ao estabelecimento 1,
--    então o padrão é 1. Confira com:  SELECT nome, email, fkEstabelecimento FROM usuario;
-- ---------------------------------------------------------------------
SET @idEstabelecimentoUsuario = 1;

SELECT fkEmpresa, fkEndereco, segmento
  INTO @idEmpresa, @idEndereco, @segmento
  FROM estabelecimento
 WHERE idEstabelecimento = @idEstabelecimentoUsuario;

-- ---------------------------------------------------------------------
-- 2) Índice para as consultas por sensor + período ficarem rápidas
--    (a dat-acqu-ino grava várias leituras por segundo).
--    Se aparecer "Duplicate key name", o índice já existe: pode ignorar.
-- ---------------------------------------------------------------------
CREATE INDEX idxLeituraSensorData ON leituraSensor (fkSensor, dataHora);

-- ---------------------------------------------------------------------
-- 3) O sensor 1 é o sensor REAL do Arduino. Garante que ele está ativo.
-- ---------------------------------------------------------------------
UPDATE sensor SET statusSensor = 1 WHERE idSensor = 1;

-- ---------------------------------------------------------------------
-- 4) Cada cozinha precisa de no mínimo 2 sensores:
--    segundo sensor para a cozinha do usuário (que já tem o sensor 1).
-- ---------------------------------------------------------------------
INSERT INTO sensor (modeloSensor, localSensor, dataInstalacao, statusSensor, ultimaManutencao, fkEstabelecimento) VALUES
    ('MQ-2', 'Cozinha Principal/Atrás do Fogão Industrial', CURDATE(), 1, NULL, @idEstabelecimentoUsuario);

-- ---------------------------------------------------------------------
-- 5) Mais 3 cozinhas da mesma empresa, cada uma com 2 ou 3 sensores.
-- ---------------------------------------------------------------------
INSERT INTO estabelecimento (nome, segmento, cnpjFilial, fkEmpresa, fkEndereco)
VALUES ('Cozinha 2 - Produção', @segmento, NULL, @idEmpresa, @idEndereco);
SET @cozinha2 = LAST_INSERT_ID();
INSERT INTO sensor (modeloSensor, localSensor, dataInstalacao, statusSensor, ultimaManutencao, fkEstabelecimento) VALUES
    ('MQ-2', 'Fogão', CURDATE(), 1, NULL, @cozinha2),
    ('MQ-2', 'Central de GLP', CURDATE(), 1, NULL, @cozinha2),
    ('MQ-2', 'Forno', CURDATE(), 1, NULL, @cozinha2);

INSERT INTO estabelecimento (nome, segmento, cnpjFilial, fkEmpresa, fkEndereco)
VALUES ('Cozinha 3 - Confeitaria', @segmento, NULL, @idEmpresa, @idEndereco);
SET @cozinha3 = LAST_INSERT_ID();
INSERT INTO sensor (modeloSensor, localSensor, dataInstalacao, statusSensor, ultimaManutencao, fkEstabelecimento) VALUES
    ('MQ-2', 'Forno', CURDATE(), 1, NULL, @cozinha3),
    ('MQ-2', 'Central de GLP', CURDATE(), 1, NULL, @cozinha3);

INSERT INTO estabelecimento (nome, segmento, cnpjFilial, fkEmpresa, fkEndereco)
VALUES ('Cozinha 4 - Fritura', @segmento, NULL, @idEmpresa, @idEndereco);
SET @cozinha4 = LAST_INSERT_ID();
INSERT INTO sensor (modeloSensor, localSensor, dataInstalacao, statusSensor, ultimaManutencao, fkEstabelecimento) VALUES
    ('MQ-2', 'Área de Fritadeiras', CURDATE(), 1, NULL, @cozinha4),
    ('MQ-2', 'Central de GLP', CURDATE(), 1, NULL, @cozinha4);

-- ---------------------------------------------------------------------
-- 6) Conferência: cozinhas que o usuário vai ver e os sensores de cada uma
--    (os ids dos sensores simulados aparecem também no terminal da dat-acqu-ino).
-- ---------------------------------------------------------------------
SELECT e.idEstabelecimento AS idCozinha, e.nome AS cozinha, s.idSensor, s.localSensor,
       CASE WHEN s.statusSensor = 1 THEN 'Ativo' ELSE 'Inativo' END AS status
  FROM estabelecimento AS e
  JOIN sensor AS s ON s.fkEstabelecimento = e.idEstabelecimento
 WHERE e.fkEmpresa = @idEmpresa
 ORDER BY e.idEstabelecimento, s.idSensor;


-- =====================================================================
-- PARA DESFAZER OS DADOS DE TESTE (opcional) — selecione e rode o bloco abaixo.
-- Apaga as cozinhas de teste, os sensores e as leituras delas.
-- =====================================================================
/*
SET SQL_SAFE_UPDATES = 0;

DELETE l FROM leituraSensor AS l
  JOIN sensor AS s ON s.idSensor = l.fkSensor
  JOIN estabelecimento AS e ON e.idEstabelecimento = s.fkEstabelecimento
 WHERE e.nome IN ('Cozinha 2 - Produção', 'Cozinha 3 - Confeitaria', 'Cozinha 4 - Fritura')
    OR s.localSensor = 'Cozinha Principal/Atrás do Fogão Industrial';

DELETE s FROM sensor AS s
  JOIN estabelecimento AS e ON e.idEstabelecimento = s.fkEstabelecimento
 WHERE e.nome IN ('Cozinha 2 - Produção', 'Cozinha 3 - Confeitaria', 'Cozinha 4 - Fritura')
    OR s.localSensor = 'Cozinha Principal/Atrás do Fogão Industrial';

DELETE FROM estabelecimento
 WHERE nome IN ('Cozinha 2 - Produção', 'Cozinha 3 - Confeitaria', 'Cozinha 4 - Fritura');

SET SQL_SAFE_UPDATES = 1;

-- O índice idxLeituraSensorData pode ficar: ele só deixa as consultas mais rápidas.
-- (O MySQL passa a usá-lo também na chave estrangeira fkSensor, por isso não dá para apagá-lo sozinho.)
*/
