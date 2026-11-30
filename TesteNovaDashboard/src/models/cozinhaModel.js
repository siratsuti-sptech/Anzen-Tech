var database = require("../database/config");

// No banco, cada "cozinha" da dashboard é um registro da tabela estabelecimento.
// O usuário logado enxerga todas as cozinhas da mesma empresa do estabelecimento dele
// que tenham pelo menos um sensor ativo (statusSensor = 1).

// Lista as cozinhas da empresa do usuário, com os sensores ativos e a última leitura de cada sensor.
// A última leitura é buscada pelo maior idLeitura do sensor (o id é AUTO_INCREMENT, então
// o maior id é sempre a leitura mais recente) e "segundosDesdeLeitura" é calculado pelo
// próprio MySQL, assim o horário da VM e o do navegador não precisam ser iguais.
function listarPorEstabelecimentoDoUsuario(idEstabelecimentoUsuario) {

    var instrucaoSql = `SELECT
                            e.idEstabelecimento,
                            e.nome,
                            s.idSensor,
                            s.localSensor,
                            l.ppm,
                            l.situacao,
                            DATE_FORMAT(l.dataHora, '%Y-%m-%d %H:%i:%s') AS dataHora,
                            TIMESTAMPDIFF(SECOND, l.dataHora, NOW()) AS segundosDesdeLeitura
                        FROM estabelecimento AS e
                        JOIN estabelecimento AS usuarioEst
                            ON usuarioEst.idEstabelecimento = ?
                            AND usuarioEst.fkEmpresa = e.fkEmpresa
                        JOIN sensor AS s
                            ON s.fkEstabelecimento = e.idEstabelecimento
                            AND s.statusSensor = 1
                        LEFT JOIN leituraSensor AS l
                            ON l.fkSensor = s.idSensor
                            AND l.idLeitura = (
                                SELECT MAX(ultima.idLeitura)
                                FROM leituraSensor AS ultima
                                WHERE ultima.fkSensor = s.idSensor
                            )
                        ORDER BY e.idEstabelecimento, s.idSensor`;

    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql, [idEstabelecimentoUsuario]);
}

// Cria um novo estabelecimento (cozinha) na mesma empresa e no mesmo endereço do estabelecimento do usuário.
function adicionar(nome, idEstabelecimentoUsuario) {

    var instrucaoSql = `INSERT INTO estabelecimento (nome, segmento, cnpjFilial, fkEmpresa, fkEndereco)
                        SELECT ?, segmento, NULL, fkEmpresa, fkEndereco
                        FROM estabelecimento
                        WHERE idEstabelecimento = ?`;

    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql, [nome, idEstabelecimentoUsuario]);
}

// Toda cozinha nova já nasce com os 2 sensores mínimos (fogão e central de GLP).
function adicionarSensoresPadrao(idCozinha) {

    var instrucaoSql = `INSERT INTO sensor (modeloSensor, localSensor, dataInstalacao, statusSensor, ultimaManutencao, fkEstabelecimento) VALUES
                            ('MQ-2', 'Fogão', CURDATE(), 1, NULL, ?),
                            ('MQ-2', 'Central de GLP', CURDATE(), 1, NULL, ?)`;

    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql, [idCozinha, idCozinha]);
}

// Renomeia a cozinha, somente se ela for da mesma empresa do usuário.
function renomear(idCozinha, nome, idEstabelecimentoUsuario) {

    var instrucaoSql = `UPDATE estabelecimento AS e
                        JOIN estabelecimento AS usuarioEst
                            ON usuarioEst.idEstabelecimento = ?
                            AND usuarioEst.fkEmpresa = e.fkEmpresa
                        SET e.nome = ?
                        WHERE e.idEstabelecimento = ?`;

    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql, [idEstabelecimentoUsuario, nome, idCozinha]);
}

// "Remover do monitoramento": desativa os sensores da cozinha (statusSensor = 0).
// Nada é apagado: o histórico de leituras continua no banco e a dat-acqu-ino
// para de simular leituras para esses sensores.
function remover(idCozinha, idEstabelecimentoUsuario) {

    var instrucaoSql = `UPDATE sensor AS s
                        JOIN estabelecimento AS e
                            ON e.idEstabelecimento = s.fkEstabelecimento
                        JOIN estabelecimento AS usuarioEst
                            ON usuarioEst.idEstabelecimento = ?
                            AND usuarioEst.fkEmpresa = e.fkEmpresa
                        SET s.statusSensor = 0
                        WHERE s.fkEstabelecimento = ?`;

    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql, [idEstabelecimentoUsuario, idCozinha]);
}

module.exports = {
    listarPorEstabelecimentoDoUsuario,
    adicionar,
    adicionarSensoresPadrao,
    renomear,
    remover
};
