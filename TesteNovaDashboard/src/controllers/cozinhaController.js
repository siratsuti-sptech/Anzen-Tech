var cozinhaModel = require("../models/cozinhaModel");

var TAMANHO_MAXIMO_NOME = 45;          // estabelecimento.nome é VARCHAR(45)
var SEGUNDOS_SENSOR_ONLINE = 30;       // sem leitura há mais tempo que isso = sensor offline

function lerId(valor) {
    var id = parseInt(valor, 10);
    return isNaN(id) || id < 1 ? null : id;
}

function lerNome(valor) {
    if (typeof valor !== "string") return null;
    var nome = valor.trim();
    if (nome === "" || nome.length > TAMANHO_MAXIMO_NOME) return null;
    return nome;
}

// Transforma as linhas do SELECT (uma por sensor) em uma lista de cozinhas, cada uma com seus sensores.
function agruparPorCozinha(linhas) {
    var cozinhas = [];
    var porId = {};

    linhas.forEach(function (linha) {
        var cozinha = porId[linha.idEstabelecimento];
        if (!cozinha) {
            cozinha = { id: linha.idEstabelecimento, nome: linha.nome, sensores: [] };
            porId[linha.idEstabelecimento] = cozinha;
            cozinhas.push(cozinha);
        }

        var temLeitura = linha.ppm !== null && linha.ppm !== undefined;
        var segundos = temLeitura ? Number(linha.segundosDesdeLeitura) : null;

        cozinha.sensores.push({
            id: linha.idSensor,
            nome: linha.localSensor || ("Sensor " + linha.idSensor),
            ppm: temLeitura ? Number(linha.ppm) : null, // ppm é DECIMAL: o mysql2 entrega como texto
            situacao: linha.situacao || null,
            dataHora: linha.dataHora || null,
            segundosDesdeLeitura: segundos,
            online: temLeitura && segundos <= SEGUNDOS_SENSOR_ONLINE
        });
    });

    return cozinhas;
}

// GET /cozinhas/listar/:idEstabelecimento
function listar(req, res) {
    var idEstabelecimento = lerId(req.params.idEstabelecimento);

    if (idEstabelecimento === null) {
        return res.status(400).send("idEstabelecimento inválido!");
    }

    cozinhaModel.listarPorEstabelecimentoDoUsuario(idEstabelecimento).then(function (resultado) {
        res.status(200).json(agruparPorCozinha(resultado));
    }).catch(function (erro) {
        console.log(erro);
        console.log("Houve um erro ao listar as cozinhas.", erro.sqlMessage);
        res.status(500).json(erro.sqlMessage);
    });
}

// POST /cozinhas/adicionar   body: { nomeServer, idEstabelecimentoServer }
function adicionar(req, res) {
    var nome = lerNome(req.body.nomeServer);
    var idEstabelecimento = lerId(req.body.idEstabelecimentoServer);

    if (nome === null) {
        return res.status(400).send("Informe um nome válido para a cozinha (até " + TAMANHO_MAXIMO_NOME + " caracteres).");
    }
    if (idEstabelecimento === null) {
        return res.status(400).send("idEstabelecimento inválido!");
    }

    cozinhaModel.adicionar(nome, idEstabelecimento).then(function (resultado) {
        if (!resultado.insertId) {
            return res.status(404).send("Estabelecimento do usuário não encontrado.");
        }
        var idCozinha = resultado.insertId;
        return cozinhaModel.adicionarSensoresPadrao(idCozinha).then(function () {
            res.status(201).json({ id: idCozinha, nome: nome });
        });
    }).catch(function (erro) {
        console.log(erro);
        console.log("Houve um erro ao adicionar a cozinha.", erro.sqlMessage);
        res.status(500).json(erro.sqlMessage);
    });
}

// PUT /cozinhas/renomear/:idCozinha   body: { nomeServer, idEstabelecimentoServer }
function renomear(req, res) {
    var idCozinha = lerId(req.params.idCozinha);
    var nome = lerNome(req.body.nomeServer);
    var idEstabelecimento = lerId(req.body.idEstabelecimentoServer);

    if (idCozinha === null || idEstabelecimento === null) {
        return res.status(400).send("Identificador inválido!");
    }
    if (nome === null) {
        return res.status(400).send("Informe um nome válido para a cozinha (até " + TAMANHO_MAXIMO_NOME + " caracteres).");
    }

    cozinhaModel.renomear(idCozinha, nome, idEstabelecimento).then(function (resultado) {
        if (resultado.affectedRows === 0) {
            return res.status(404).send("Cozinha não encontrada.");
        }
        res.status(200).json({ id: idCozinha, nome: nome });
    }).catch(function (erro) {
        console.log(erro);
        console.log("Houve um erro ao renomear a cozinha.", erro.sqlMessage);
        res.status(500).json(erro.sqlMessage);
    });
}

// PUT /cozinhas/remover/:idCozinha   body: { idEstabelecimentoServer }
function remover(req, res) {
    var idCozinha = lerId(req.params.idCozinha);
    var idEstabelecimento = lerId(req.body.idEstabelecimentoServer);

    if (idCozinha === null || idEstabelecimento === null) {
        return res.status(400).send("Identificador inválido!");
    }

    cozinhaModel.remover(idCozinha, idEstabelecimento).then(function (resultado) {
        if (resultado.affectedRows === 0) {
            return res.status(404).send("Cozinha não encontrada ou já removida do monitoramento.");
        }
        res.status(200).json({ id: idCozinha });
    }).catch(function (erro) {
        console.log(erro);
        console.log("Houve um erro ao remover a cozinha.", erro.sqlMessage);
        res.status(500).json(erro.sqlMessage);
    });
}

module.exports = {
    listar,
    adicionar,
    renomear,
    remover
};
