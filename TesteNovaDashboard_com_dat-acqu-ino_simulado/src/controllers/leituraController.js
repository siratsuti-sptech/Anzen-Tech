var leituraModel = require("../models/leituraModel");

var LIMITE_PADRAO = 20;
var LIMITE_MAXIMO = 100;

function buscarUltimasLeituras(req, res) {

    var idSensor = parseInt(req.params.idSensor, 10);
    var limite = parseInt(req.query.limite, 10);

    if (isNaN(idSensor)) {
        return res.status(400).send("idSensor inválido!");
    }
    if (isNaN(limite) || limite <= 0) {
        limite = LIMITE_PADRAO;
    }
    limite = Math.min(limite, LIMITE_MAXIMO);

    leituraModel.buscarUltimasLeituras(idSensor, limite).then(function (resultado) {
        if (resultado.length > 0) {
            res.status(200).json(resultado);
        } else {
            res.status(204).send("Nenhum resultado encontrado!");
        }
    }).catch(function (erro) {
        console.log(erro);
        console.log("Houve um erro ao buscar as leituras de GLP.", erro.sqlMessage);
        res.status(500).json(erro.sqlMessage);
    });
}

// Períodos aceitos pelo filtro da dashboard. As condições usam NOW()/CURDATE() do próprio MySQL,
// então "hoje" e "ontem" seguem o relógio da VM onde o banco está.
// "segundos" = tamanho de cada ponto do gráfico (o maior ppm de cada intervalo).
var PERIODOS = {
    "tempo-real": { condicao: "l.dataHora >= NOW() - INTERVAL 3 MINUTE", segundos: 5 },
    "24h":        { condicao: "l.dataHora >= NOW() - INTERVAL 24 HOUR", segundos: 60 },
    "hoje":       { condicao: "l.dataHora >= CURDATE()", segundos: 60 },
    "ontem":      { condicao: "l.dataHora >= CURDATE() - INTERVAL 1 DAY AND l.dataHora < CURDATE()", segundos: 60 },
    "7d":         { condicao: "l.dataHora >= CURDATE() - INTERVAL 6 DAY", segundos: 3600 },
    "30d":        { condicao: "l.dataHora >= CURDATE() - INTERVAL 29 DAY", segundos: 14400 }
};
var MAXIMO_DIAS_PERSONALIZADO = 366;

// Valida uma data no formato AAAA-MM-DD e devolve o dia em milissegundos (UTC), ou null.
function lerDataIso(texto) {
    if (typeof texto !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return null;
    var partes = texto.split("-").map(Number);
    var data = new Date(Date.UTC(partes[0], partes[1] - 1, partes[2]));
    if (data.getUTCFullYear() !== partes[0] || data.getUTCMonth() !== partes[1] - 1 || data.getUTCDate() !== partes[2]) {
        return null;
    }
    return data.getTime();
}

// Monta a condição SQL do período pedido. Devolve { condicao, parametros, segundos } ou { erro }.
function montarPeriodo(periodo, de, ate) {
    if (PERIODOS[periodo]) {
        return { condicao: PERIODOS[periodo].condicao, parametros: [], segundos: PERIODOS[periodo].segundos };
    }
    if (periodo !== "personalizado") {
        return { erro: "Período inválido!" };
    }

    var inicio = lerDataIso(de);
    var fim = lerDataIso(ate);
    if (inicio === null || fim === null) {
        return { erro: "Informe as datas no formato AAAA-MM-DD." };
    }
    if (inicio > fim) {
        return { erro: "A data inicial deve ser anterior ou igual à data final." };
    }

    var dias = Math.round((fim - inicio) / 86400000) + 1;
    if (dias > MAXIMO_DIAS_PERSONALIZADO) {
        return { erro: "Escolha um intervalo de até " + MAXIMO_DIAS_PERSONALIZADO + " dias." };
    }

    var segundos = dias <= 1 ? 60 : (dias <= 7 ? 3600 : (dias <= 60 ? 14400 : 86400));
    return {
        condicao: "l.dataHora >= ? AND l.dataHora < DATE(?) + INTERVAL 1 DAY",
        parametros: [de, ate],
        segundos: segundos
    };
}

// Lê o parâmetro "sensores=1,2,3" e devolve a lista de ids (sem repetidos), ou null se for inválido.
var MAXIMO_SENSORES = 50;
function lerSensores(texto) {
    if (typeof texto !== "string" || !/^\d+(,\d+)*$/.test(texto)) return null;
    var ids = [];
    texto.split(",").forEach(function (parte) {
        var id = parseInt(parte, 10);
        if (id > 0 && ids.indexOf(id) === -1) ids.push(id);
    });
    return ids.length > 0 && ids.length <= MAXIMO_SENSORES ? ids : null;
}

// GET /leituras/atuais?sensores=1,2,3
function buscarLeiturasAtuais(req, res) {

    var ids = lerSensores(req.query.sensores);
    if (ids === null) {
        return res.status(400).send("Informe os sensores no formato sensores=1,2,3");
    }

    leituraModel.buscarLeiturasAtuais(ids).then(function (resultado) {
        res.status(200).json(resultado.map(function (linha) {
            return {
                idSensor: linha.idSensor,
                localSensor: linha.localSensor,
                ppm: linha.ppm === null ? null : Number(linha.ppm), // DECIMAL chega como texto
                situacao: linha.situacao,
                dataHora: linha.dataHora,
                segundosDesdeLeitura: linha.segundosDesdeLeitura === null ? null : Number(linha.segundosDesdeLeitura)
            };
        }));
    }).catch(function (erro) {
        console.log(erro);
        console.log("Houve um erro ao buscar as leituras atuais.", erro.sqlMessage);
        res.status(500).json(erro.sqlMessage);
    });
}

// GET /leituras/periodo?sensores=1,2,3&periodo=tempo-real|24h|hoje|ontem|7d|30d|personalizado&de=AAAA-MM-DD&ate=AAAA-MM-DD
function buscarLeiturasPorPeriodo(req, res) {

    var ids = lerSensores(req.query.sensores);
    var periodo = req.query.periodo || "tempo-real";

    if (ids === null) {
        return res.status(400).send("Informe os sensores no formato sensores=1,2,3");
    }

    var filtro = montarPeriodo(periodo, req.query.de, req.query.ate);
    if (filtro.erro) {
        return res.status(400).send(filtro.erro);
    }

    Promise.all([
        leituraModel.buscarLeiturasPorPeriodo(ids, filtro.condicao, filtro.parametros, filtro.segundos),
        leituraModel.buscarAgoraDoBanco()
    ]).then(function (resultados) {
        var relogio = resultados[1][0] || {};
        res.status(200).json({
            periodo: periodo,
            agrupamentoSegundos: filtro.segundos,
            agora: relogio.agora,
            hoje: relogio.hoje,
            ontem: relogio.ontem,
            leituras: resultados[0].map(function (linha) {
                return { fkSensor: linha.fkSensor, momento: linha.momento, ppm: Number(linha.ppm) };
            })
        });
    }).catch(function (erro) {
        console.log(erro);
        console.log("Houve um erro ao buscar as leituras do período.", erro.sqlMessage);
        res.status(500).json(erro.sqlMessage);
    });
}

module.exports = {
    buscarUltimasLeituras,
    buscarLeiturasAtuais,
    buscarLeiturasPorPeriodo
};
