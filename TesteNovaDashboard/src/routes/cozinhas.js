var express = require("express");
var router = express.Router();

var cozinhaController = require("../controllers/cozinhaController");

// GET /cozinhas/listar/:idEstabelecimento  -> cozinhas da empresa do usuário, com sensores e última leitura
router.get("/listar/:idEstabelecimento", function (req, res) {
    cozinhaController.listar(req, res);
});

// POST /cozinhas/adicionar  -> cria a cozinha (estabelecimento) com 2 sensores
router.post("/adicionar", function (req, res) {
    cozinhaController.adicionar(req, res);
});

// PUT /cozinhas/renomear/:idCozinha
router.put("/renomear/:idCozinha", function (req, res) {
    cozinhaController.renomear(req, res);
});

// PUT /cozinhas/remover/:idCozinha  -> desativa os sensores da cozinha (remove do monitoramento)
router.put("/remover/:idCozinha", function (req, res) {
    cozinhaController.remover(req, res);
});

module.exports = router;
