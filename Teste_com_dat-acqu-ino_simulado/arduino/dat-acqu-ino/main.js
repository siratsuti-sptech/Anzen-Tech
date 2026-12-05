const express = require('express');
const mysql = require('mysql2');

// =====================================================================
// VERSÃO SIMULADA DA dat-acqu-ino: NÃO precisa do Arduino.
// O "Arduino simulado" abaixo gera, a cada 500 ms, a mesma linha que o LeituraPPM.ino
// envia pela serial ("ppm;SITUACAO"). O resto é igual à versão com Arduino:
// grava o sensor 1 e os sensores simulados 2 a 10 no banco.
// =====================================================================

// constantes para configurações
const SERVIDOR_PORTA = 3300;
const INTERVALO_LEITURA_MS = 500; // igual ao delay(500) do Arduino

// habilita ou desabilita a inserção de dados no banco de dados
const HABILITAR_OPERACAO_INSERIR = true;

// sensor físico ligado no Arduino (fkSensor das leituras reais)
const ID_SENSOR_REAL = 1;

// SENSORES SIMULADOS
// Cada objeto representa um sensor que usa o valor do sensor real multiplicado por um fator.
// A dashboard nova monitora várias cozinhas e cada cozinha tem no mínimo 2 sensores, então agora
// TODOS os sensores cadastrados no banco (INSERT INTO sensor: ids 1 a 10) recebem leituras:
// o 1 é o sensor real do Arduino e os de 2 a 10 são simulados a partir dele.
// (os sensores 2 e 3 continuam com os mesmos fatores de antes)
const SENSORES_SIMULADOS = [
    { fkSensor: 2, fator: 0.8 },
    { fkSensor: 3, fator: 1.50 },
    { fkSensor: 4, fator: 0.6 },
    { fkSensor: 5, fator: 1.2 },
    { fkSensor: 6, fator: 0.45 },
    { fkSensor: 7, fator: 1.1 },
    { fkSensor: 8, fator: 0.7 },
    { fkSensor: 9, fator: 1.35 },
    { fkSensor: 10, fator: 0.55 }
];

// limites de estado (ppm) - mesmas regras do Arduino
const PPM_NORMAL_MAXIMO = 300;
const PPM_CRITICO = 1000;
const PPM_MAXIMO = 2000;

// classifica o estado do ambiente a partir do ppm (igual ao Arduino)
const classificarEstado = (ppm) => {
    if (ppm >= PPM_CRITICO) return 'CRITICO';
    if (ppm > PPM_NORMAL_MAXIMO) return 'RISCO';
    return 'NORMAL';
};

// ARDUINO SIMULADO
// Imita o analogRead do MQ-2 (0 a 1000) e a conversão do LeituraPPM.ino (ppm = valor / 1000 * 2000).
// Na maior parte do tempo o ambiente fica normal; de tempos em tempos acontece um "vazamento"
// que sobe até a faixa de risco ou crítica e depois volta ao normal.
const VALOR_MINIMO = 0;
const VALOR_MAXIMO = 1000;
const VALOR_BASE = 115;                   // ~230 ppm: ambiente normal
const INTERVALO_VAZAMENTO_MS = [90000, 180000]; // um vazamento a cada 1,5 a 3 minutos
const DURACAO_VAZAMENTO_MS = [20000, 45000];    // cada vazamento dura de 20 a 45 segundos
const PICO_VAZAMENTO = [250, 620];              // pico do valor bruto (500 a 1240 ppm)

const sortear = (faixa) => faixa[0] + Math.random() * (faixa[1] - faixa[0]);

const criarArduinoSimulado = () => {
    let valorAtual = VALOR_BASE;
    let proximoVazamento = Date.now() + sortear(INTERVALO_VAZAMENTO_MS);
    let vazamento = null; // { inicio, duracao, pico }

    // devolve a próxima linha no mesmo formato da serial do Arduino: "ppm;SITUACAO"
    return () => {
        const agora = Date.now();
        if (!vazamento && agora >= proximoVazamento) {
            vazamento = { inicio: agora, duracao: sortear(DURACAO_VAZAMENTO_MS), pico: sortear(PICO_VAZAMENTO) };
            console.log(`>>> Vazamento simulado iniciado (pico de ~${Math.round(vazamento.pico * 2)} ppm)`);
        }

        let alvo = VALOR_BASE;
        if (vazamento) {
            const progresso = (agora - vazamento.inicio) / vazamento.duracao;
            if (progresso >= 1) {
                vazamento = null;
                proximoVazamento = agora + sortear(INTERVALO_VAZAMENTO_MS);
                console.log('>>> Vazamento simulado encerrado');
            } else {
                // sobe e desce em forma de "montanha"
                alvo = VALOR_BASE + (vazamento.pico - VALOR_BASE) * Math.sin(Math.PI * progresso);
            }
        }

        // aproxima do alvo com um pouco de ruído, como um sensor de verdade
        valorAtual += (alvo - valorAtual) * 0.25 + (Math.random() - 0.5) * 8;
        const valorSensor = Math.round(Math.min(Math.max(valorAtual, VALOR_MINIMO), VALOR_MAXIMO));

        // mesma conversão e mesma classificação do LeituraPPM.ino
        const ppm = Math.trunc(PPM_MAXIMO * (valorSensor - VALOR_MINIMO) / (VALOR_MAXIMO - VALOR_MINIMO));
        return `${ppm.toFixed(1)};${classificarEstado(ppm)}`;
    };
};

// arrays dos sensores simulados, indexados pelo fkSensor (ex.: { 2: [], 3: [], ... 10: [] })
const valoresSimulados = {};
SENSORES_SIMULADOS.forEach((sensor) => { valoresSimulados[sensor.fkSensor] = []; });

// função que recebe as leituras (do Arduino simulado) e grava no banco
const serial = async (
    valoresSensorGas
) => {

    // conexão com o banco de dados MySQL
    let poolBancoDados = mysql.createPool(
        {
            host: 'localhost',
            user: 'aluno',
            password: 'Sptech#2024',
            database: 'anzen_glp',
            port: 3307
        }
    ).promise();

    // Arduino simulado: gera uma linha a cada INTERVALO_LEITURA_MS
    const proximaLinha = criarArduinoSimulado();
    console.log(`Arduino SIMULADO iniciado: uma leitura a cada ${INTERVALO_LEITURA_MS} ms (sem porta serial)`);

    // processa os dados recebidos do Arduino
    const processarLinha = async (data) => {
        const linha = data.trim();
        console.log(data);
        const valores = linha.split(";");
        const sensorGas = parseFloat(valores[0]);
        const situacao = valores[1];

        const situacoesValidas = ['NORMAL', 'RISCO', 'CRITICO'];
        if (valores.length !== 2 || isNaN(sensorGas) || !situacoesValidas.includes(situacao)) {
            console.warn('Linha ignorada:', linha);
            return;
        }

        // armazena os valores dos sensores nos arrays correspondentes
        valoresSensorGas.push(sensorGas);

        // gera os valores dos sensores simulados a partir do valor real
        const leiturasSimuladas = SENSORES_SIMULADOS.map((sensor) => {
            const ppm = Math.min(sensorGas * sensor.fator, PPM_MAXIMO);
            return {
                fkSensor: sensor.fkSensor,
                ppm: parseFloat(ppm.toFixed(2)),
                situacao: classificarEstado(ppm)
            };
        });

        // guarda nos arrays
        leiturasSimuladas.forEach((leitura) => {
            valoresSimulados[leitura.fkSensor].push(leitura.ppm);
        });

        // insere os dados no banco (se habilitado)
        if (HABILITAR_OPERACAO_INSERIR) {
            try {
                await poolBancoDados.execute(
                    'INSERT INTO leituraSensor (ppm, situacao, dataHora, fkSensor) VALUES (?, ?, current_timestamp(), ?)',
                    [sensorGas, situacao, ID_SENSOR_REAL]
                );
                console.log('valores inseridos no banco:', sensorGas, situacao);

                // um único INSERT com todas as leituras simuladas (mais leve que um INSERT por sensor)
                // (dataHora = current_timestamp() do MySQL, igual à leitura real, para os horários baterem)
                if (leiturasSimuladas.length > 0) {
                    const linhasSql = leiturasSimuladas.map(() => '(?, ?, current_timestamp(), ?)').join(', ');
                    const parametros = [];
                    leiturasSimuladas.forEach((leitura) => parametros.push(leitura.ppm, leitura.situacao, leitura.fkSensor));
                    await poolBancoDados.execute(
                        'INSERT INTO leituraSensor (ppm, situacao, dataHora, fkSensor) VALUES ' + linhasSql,
                        parametros
                    );
                    console.log(`valores simulados inseridos (${leiturasSimuladas.length} sensores):`,
                        leiturasSimuladas.map((l) => `${l.fkSensor}=${l.ppm}`).join(' '));
                }
            } catch (erro) {
                console.error('Erro ao inserir no banco:', erro.message);
            }
        }
    };

    // a cada 500 ms o "Arduino" manda uma linha nova
    setInterval(() => processarLinha(proximaLinha()), INTERVALO_LEITURA_MS);
}

// função para criar e configurar o servidor web
const servidor = (
    valoresSensorGas
) => {
    const app = express();

    // configurações de requisição e resposta
    app.use((request, response, next) => {
        response.header('Access-Control-Allow-Origin', '*');
        response.header('Access-Control-Allow-Headers', 'Origin, Content-Type, Accept');
        next();
    });

    // inicia o servidor na porta especificada
    app.listen(SERVIDOR_PORTA, () => {
        console.log(`API executada com sucesso na porta ${SERVIDOR_PORTA}`);
    });

    // define os endpoints da API para cada tipo de sensor
    app.get('/sensores/gas', (_, response) => {
        return response.json(valoresSensorGas);
    });

    // endpoints dos sensores simulados: /sensores/gas2, /sensores/gas3 ... /sensores/gas10
    app.get('/sensores/gas:fkSensor', (request, response) => {
        const valores = valoresSimulados[Number(request.params.fkSensor)];
        if (!valores) {
            return response.status(404).json({ erro: 'Sensor simulado não encontrado' });
        }
        return response.json(valores);
    });
}

// função principal assíncrona para iniciar o Arduino simulado e o servidor web
(async () => {
    // arrays para armazenar os valores dos sensores
    const valoresSensorGas = [];

    // inicia o Arduino simulado
    await serial(
        valoresSensorGas
    );

    // inicia o servidor web
    servidor(
        valoresSensorGas
    );
})();
