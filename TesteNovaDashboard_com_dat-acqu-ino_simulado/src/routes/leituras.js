var express = require("express");
var router = express.Router();

var leituraController = require("../controllers/leituraController");

// GET /leituras/ultimas/:idSensor?limite=20
router.get("/ultimas/:idSensor", function (req, res) {
    leituraController.buscarUltimasLeituras(req, res);
});

// GET /leituras/atuais?sensores=1,2,3  -> local e última leitura de cada sensor
router.get("/atuais", function (req, res) {
    leituraController.buscarLeiturasAtuais(req, res);
});

// GET /leituras/periodo?sensores=1,2,3&periodo=tempo-real&de=AAAA-MM-DD&ate=AAAA-MM-DD
router.get("/periodo", function (req, res) {
    leituraController.buscarLeiturasPorPeriodo(req, res);
});

module.exports = router;
