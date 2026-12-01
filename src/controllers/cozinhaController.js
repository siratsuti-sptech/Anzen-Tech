var cozinhaModel = require("../models/cozinhaModel");

var TAMANHO_MAXIMO_NOME = 45; // cozinha.nome é VARCHAR(45)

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

var MENSAGEM_NOME = "Informe um nome válido para a cozinha (até " + TAMANHO_MAXIMO_NOME + " caracteres).";

// GET /cozinhas/listar/:idEstabelecimento
function listar(req, res) {
    var idEstabelecimento = lerId(req.params.idEstabelecimento);

    if (idEstabelecimento === null) {
        return res.status(400).send("idEstabelecimento inválido!");
    }

    cozinhaModel.listar(idEstabelecimento).then(function (resultado) {
        res.status(200).json(resultado);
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
        return res.status(400).send(MENSAGEM_NOME);
    }
    if (idEstabelecimento === null) {
        return res.status(400).send("idEstabelecimento inválido!");
    }

    cozinhaModel.adicionar(nome, idEstabelecimento).then(function (resultado) {
        res.status(201).json({ idCozinha: resultado.insertId, nome: nome });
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
        return res.status(400).send(MENSAGEM_NOME);
    }

    cozinhaModel.renomear(idCozinha, nome, idEstabelecimento).then(function (resultado) {
        if (resultado.affectedRows === 0) {
            return res.status(404).send("Cozinha não encontrada.");
        }
        res.status(200).json({ idCozinha: idCozinha, nome: nome });
    }).catch(function (erro) {
        console.log(erro);
        console.log("Houve um erro ao renomear a cozinha.", erro.sqlMessage);
        res.status(500).json(erro.sqlMessage);
    });
}

// DELETE /cozinhas/remover/:idCozinha   body: { idEstabelecimentoServer }
function remover(req, res) {
    var idCozinha = lerId(req.params.idCozinha);
    var idEstabelecimento = lerId(req.body.idEstabelecimentoServer);

    if (idCozinha === null || idEstabelecimento === null) {
        return res.status(400).send("Identificador inválido!");
    }

    cozinhaModel.remover(idCozinha, idEstabelecimento).then(function (resultado) {
        if (resultado.affectedRows === 0) {
            return res.status(404).send("Cozinha não encontrada.");
        }
        res.status(200).json({ idCozinha: idCozinha });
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
