var express = require("express");
var router = express.Router();

var cozinhaController = require("../controllers/cozinhaController");

// GET /cozinhas/listar/:idEstabelecimento  -> cozinhas do estabelecimento do usuário
router.get("/listar/:idEstabelecimento", function (req, res) {
    cozinhaController.listar(req, res);
});

// POST /cozinhas/adicionar  -> cadastra a cozinha na tabela cozinha
router.post("/adicionar", function (req, res) {
    cozinhaController.adicionar(req, res);
});

// PUT /cozinhas/renomear/:idCozinha
router.put("/renomear/:idCozinha", function (req, res) {
    cozinhaController.renomear(req, res);
});

// DELETE /cozinhas/remover/:idCozinha
router.delete("/remover/:idCozinha", function (req, res) {
    cozinhaController.remover(req, res);
});

module.exports = router;
