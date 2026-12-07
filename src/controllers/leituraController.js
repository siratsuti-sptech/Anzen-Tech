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
    "tempo-real": { condicao: "l.dataHora >= NOW() - INTERVAL 3 MINUTE", segundos: 1 },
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

// ===== Histórico de eventos =====
// Evento = minutos SEGUIDOS em que um sensor passou de 300 ppm. Vale o pico (maior ppm) desses minutos.
// Um minuto sem leitura acima de 300 encerra o evento.
var LIMITE_EVENTO = 300;

// 'AAAA-MM-DD HH:MM:SS' -> minutos desde 1970 (só para comparar minutos vizinhos; o fuso não importa).
function minutoDe(momento) {
    var p = momento.split(/[- :]/).map(Number);
    return Date.UTC(p[0], p[1] - 1, p[2], p[3], p[4]) / 60000;
}

// Junta os minutos (já ordenados por sensor e momento) em eventos.
function montarEventos(minutos) {
    var eventos = [];
    var atual = null;
    minutos.forEach(function (linha) {
        var ppm = Number(linha.ppm); // DECIMAL chega como texto
        var minuto = minutoDe(linha.momento);
        if (atual && atual.fkSensor === linha.fkSensor && minuto === atual.ultimoMinuto + 1) {
            atual.fim = linha.momento;
            atual.ultimoMinuto = minuto;
            if (ppm > atual.pico) {
                atual.pico = ppm;
                atual.momentoPico = linha.momento;
            }
            return;
        }
        atual = {
            fkSensor: linha.fkSensor,
            inicio: linha.momento,
            fim: linha.momento,
            pico: ppm,
            momentoPico: linha.momento,
            ultimoMinuto: minuto
        };
        eventos.push(atual);
    });
    eventos.forEach(function (evento) { delete evento.ultimoMinuto; });
    // Mais recente primeiro
    eventos.sort(function (a, b) {
        return a.momentoPico < b.momentoPico ? 1 : (a.momentoPico > b.momentoPico ? -1 : 0);
    });
    return eventos;
}

// GET /leituras/eventos?sensores=1,2,3&de=AAAA-MM-DD&ate=AAAA-MM-DD
// "de" e "ate" são opcionais (sem eles = todo o histórico). O dia "ate" entra inteiro.
function buscarEventos(req, res) {

    var ids = lerSensores(req.query.sensores);
    if (ids === null) {
        return res.status(400).send("Informe os sensores no formato sensores=1,2,3");
    }

    var de = req.query.de || "";
    var ate = req.query.ate || "";
    if ((de && lerDataIso(de) === null) || (ate && lerDataIso(ate) === null)) {
        return res.status(400).send("Informe as datas no formato AAAA-MM-DD.");
    }
    if (de && ate && de > ate) {
        return res.status(400).send("A data inicial deve ser anterior ou igual à data final.");
    }

    var condicoes = ["1 = 1"];
    var parametros = [];
    if (de) {
        condicoes.push("l.dataHora >= ?");
        parametros.push(de);
    }
    if (ate) {
        condicoes.push("l.dataHora < DATE(?) + INTERVAL 1 DAY");
        parametros.push(ate);
    }

    Promise.all([
        leituraModel.buscarMinutosAcimaDoLimite(ids, LIMITE_EVENTO, condicoes.join(" AND "), parametros),
        leituraModel.buscarAgoraDoBanco()
    ]).then(function (resultados) {
        var relogio = resultados[1][0] || {};
        res.status(200).json({
            de: de,
            ate: ate,
            agora: relogio.agora,
            hoje: relogio.hoje,
            ontem: relogio.ontem,
            eventos: montarEventos(resultados[0])
        });
    }).catch(function (erro) {
        console.log(erro);
        console.log("Houve um erro ao buscar o histórico de eventos.", erro.sqlMessage);
        res.status(500).json(erro.sqlMessage);
    });
}

// ===== Disponibilidade de hoje =====
// O dia é dividido em intervalos de 15 s. Disponibilidade de um sensor = intervalos com pelo menos
// uma leitura ÷ intervalos que já começaram hoje. A da cozinha é a média dos sensores pedidos.
var SEGUNDOS_INTERVALO_DISPONIBILIDADE = 15;

// GET /leituras/disponibilidade?sensores=1,2,3
function buscarDisponibilidade(req, res) {

    var ids = lerSensores(req.query.sensores);
    if (ids === null) {
        return res.status(400).send("Informe os sensores no formato sensores=1,2,3");
    }

    Promise.all([
        leituraModel.buscarDisponibilidadeHoje(ids, SEGUNDOS_INTERVALO_DISPONIBILIDADE),
        leituraModel.buscarIntervalosDoDia(SEGUNDOS_INTERVALO_DISPONIBILIDADE)
    ]).then(function (resultados) {
        var intervalosDoDia = Number((resultados[1][0] || {}).intervalosDoDia) || 1;
        var porSensor = {};
        resultados[0].forEach(function (linha) {
            porSensor[linha.fkSensor] = Number(linha.intervalos);
        });

        var sensores = ids.map(function (id) {
            var intervalos = Math.min(porSensor[id] || 0, intervalosDoDia);
            return {
                idSensor: id,
                intervalos: intervalos,
                disponibilidade: Math.round(intervalos / intervalosDoDia * 1000) / 10
            };
        });
        var soma = sensores.reduce(function (total, s) { return total + s.intervalos / intervalosDoDia; }, 0);

        res.status(200).json({
            segundosIntervalo: SEGUNDOS_INTERVALO_DISPONIBILIDADE,
            intervalosDoDia: intervalosDoDia,
            disponibilidade: Math.round(soma / sensores.length * 1000) / 10, // em %, com 1 casa
            sensores: sensores
        });
    }).catch(function (erro) {
        console.log(erro);
        console.log("Houve um erro ao calcular a disponibilidade dos sensores.", erro.sqlMessage);
        res.status(500).json(erro.sqlMessage);
    });
}

module.exports = {
    buscarUltimasLeituras,
    buscarLeiturasAtuais,
    buscarLeiturasPorPeriodo,
    buscarEventos,
    buscarDisponibilidade
};
