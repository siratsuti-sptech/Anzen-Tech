var database = require("../database/config");

// Cada cozinha cadastrada na dashboard é um registro da tabela cozinha,
// ligado ao estabelecimento do usuário logado (fkEstabelecimento).

// Lista as cozinhas do estabelecimento, na ordem em que foram cadastradas.
function listar(idEstabelecimento) {
    var instrucaoSql = `SELECT idCozinha, nome, dataCadastro
                        FROM cozinha
                        WHERE fkEstabelecimento = ?
                        ORDER BY idCozinha`;

    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql, [idEstabelecimento]);
}

// Cadastra uma nova cozinha no estabelecimento.
function adicionar(nome, idEstabelecimento) {
    var instrucaoSql = `INSERT INTO cozinha (nome, fkEstabelecimento) VALUES (?, ?)`;

    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql, [nome, idEstabelecimento]);
}

// Renomeia a cozinha, somente se ela for do estabelecimento informado.
function renomear(idCozinha, nome, idEstabelecimento) {
    var instrucaoSql = `UPDATE cozinha
                        SET nome = ?
                        WHERE idCozinha = ? AND fkEstabelecimento = ?`;

    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql, [nome, idCozinha, idEstabelecimento]);
}

// Apaga a cozinha, somente se ela for do estabelecimento informado.
function remover(idCozinha, idEstabelecimento) {
    var instrucaoSql = `DELETE FROM cozinha
                        WHERE idCozinha = ? AND fkEstabelecimento = ?`;

    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql, [idCozinha, idEstabelecimento]);
}

module.exports = {
    listar,
    adicionar,
    renomear,
    remover
};
