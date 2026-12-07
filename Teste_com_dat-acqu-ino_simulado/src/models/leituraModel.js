var database = require("../database/config");

// Retorna as últimas leituras de ppm de um sensor, da mais recente para a mais antiga.
function buscarUltimasLeituras(idSensor, limite) {

    var instrucaoSql = `SELECT
                        ppm,
                        situacao,
                        DATE_FORMAT(dataHora,'%H:%i:%s') AS horario,
                        dataHora
                    FROM leituraSensor
                    WHERE fkSensor = ?
                    ORDER BY dataHora DESC, idLeitura DESC
                    LIMIT ?`;

    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql, [idSensor, limite]);
}

// Para cada sensor pedido: o local (tabela sensor) e a última leitura (tabela leituraSensor).
// A última leitura é a de maior idLeitura (AUTO_INCREMENT) do sensor.
// "segundosDesdeLeitura" é calculado pelo próprio MySQL, então o horário da VM e o do navegador
// não precisam ser iguais.
function buscarLeiturasAtuais(idsSensores) {

    var instrucaoSql = `SELECT
                        s.idSensor,
                        s.localSensor,
                        l.ppm,
                        l.situacao,
                        DATE_FORMAT(l.dataHora, '%Y-%m-%d %H:%i:%s') AS dataHora,
                        TIMESTAMPDIFF(SECOND, l.dataHora, NOW()) AS segundosDesdeLeitura
                    FROM sensor AS s
                    LEFT JOIN leituraSensor AS l
                        ON l.fkSensor = s.idSensor
                        AND l.idLeitura = (
                            SELECT MAX(ultima.idLeitura)
                            FROM leituraSensor AS ultima
                            WHERE ultima.fkSensor = s.idSensor
                        )
                    WHERE s.idSensor IN (?)
                    ORDER BY s.idSensor`;

    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql, [idsSensores]);
}

// Leituras de vários sensores dentro de um período, agrupadas em intervalos de "segundosAgrupamento"
// segundos. Em cada intervalo vale a MAIOR leitura (em segurança o pico é o que importa).
// "condicaoPeriodo" é um trecho de SQL fixo escolhido no controller (nunca vem do usuário);
// os valores variáveis vão sempre em "parametrosPeriodo".
function buscarLeiturasPorPeriodo(idsSensores, condicaoPeriodo, parametrosPeriodo, segundosAgrupamento) {

    var instrucaoSql = `SELECT
                        l.fkSensor,
                        DATE_FORMAT(
                            DATE(l.dataHora) + INTERVAL (FLOOR(TIME_TO_SEC(TIME(l.dataHora)) / ?) * ?) SECOND,
                            '%Y-%m-%d %H:%i:%s'
                        ) AS momento,
                        MAX(l.ppm) AS ppm
                    FROM leituraSensor AS l
                    WHERE l.fkSensor IN (?)
                        AND ${condicaoPeriodo}
                    GROUP BY l.fkSensor, momento
                    ORDER BY momento, l.fkSensor`;

    var parametros = [segundosAgrupamento, segundosAgrupamento, idsSensores].concat(parametrosPeriodo);

    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql, parametros);
}

// Minutos em que cada sensor passou de "limite" ppm (o maior ppm de cada minuto), para montar o histórico
// de eventos. Só volta o que está acima do limite, então a resposta é pequena mesmo com muitas leituras.
// "condicaoPeriodo" é um trecho de SQL fixo escolhido no controller; as datas vão em "parametrosPeriodo".
function buscarMinutosAcimaDoLimite(idsSensores, limite, condicaoPeriodo, parametrosPeriodo) {

    var instrucaoSql = `SELECT
                        l.fkSensor,
                        DATE_FORMAT(l.dataHora, '%Y-%m-%d %H:%i:00') AS momento,
                        MAX(l.ppm) AS ppm
                    FROM leituraSensor AS l
                    WHERE l.fkSensor IN (?)
                        AND ${condicaoPeriodo}
                    GROUP BY l.fkSensor, momento
                    HAVING MAX(l.ppm) > ?
                    ORDER BY l.fkSensor, momento`;

    var parametros = [idsSensores].concat(parametrosPeriodo, [limite]);

    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql, parametros);
}

// Data e hora atuais do servidor MySQL (VM). A dashboard usa isso para escrever "Hoje" e "Ontem"
// corretamente, mesmo que o relógio do computador do usuário esteja em outro fuso.
function buscarAgoraDoBanco() {

    var instrucaoSql = `SELECT
                        DATE_FORMAT(NOW(), '%Y-%m-%d %H:%i:%s') AS agora,
                        DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS hoje,
                        DATE_FORMAT(CURDATE() - INTERVAL 1 DAY, '%Y-%m-%d') AS ontem`;

    return database.executar(instrucaoSql);
}

// Disponibilidade de hoje: o dia (desde 00:00) é dividido em intervalos de "segundosIntervalo" segundos.
// Para cada sensor, conta em quantos desses intervalos chegou pelo menos uma leitura.
function buscarDisponibilidadeHoje(idsSensores, segundosIntervalo) {

    var instrucaoSql = `SELECT
                        l.fkSensor,
                        COUNT(DISTINCT FLOOR(TIME_TO_SEC(TIME(l.dataHora)) / ?)) AS intervalos
                    FROM leituraSensor AS l
                    WHERE l.fkSensor IN (?)
                        AND l.dataHora >= CURDATE()
                        AND l.dataHora <= NOW()
                    GROUP BY l.fkSensor`;

    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql, [segundosIntervalo, idsSensores]);
}

// Quantos intervalos de "segundosIntervalo" segundos já começaram hoje (para sensores sem nenhuma leitura hoje).
function buscarIntervalosDoDia(segundosIntervalo) {

    var instrucaoSql = `SELECT FLOOR(TIME_TO_SEC(CURTIME()) / ?) + 1 AS intervalosDoDia`;

    return database.executar(instrucaoSql, [segundosIntervalo]);
}

module.exports = {
    buscarUltimasLeituras,
    buscarLeiturasAtuais,
    buscarLeiturasPorPeriodo,
    buscarMinutosAcimaDoLimite,
    buscarAgoraDoBanco,
    buscarDisponibilidadeHoje,
    buscarIntervalosDoDia
};
