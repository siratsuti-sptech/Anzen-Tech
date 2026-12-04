const serialport = require('serialport');
const express = require('express');
const mysql = require('mysql2');

// constantes para configurações
const SERIAL_BAUD_RATE = 9600;
const SERVIDOR_PORTA = 3300;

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

// arrays dos sensores simulados, indexados pelo fkSensor (ex.: { 2: [], 3: [], ... 10: [] })
const valoresSimulados = {};
SENSORES_SIMULADOS.forEach((sensor) => { valoresSimulados[sensor.fkSensor] = []; });

// função para comunicação serial
const serial = async (
    valoresSensorGas
) => {

    // conexão com o banco de dados MySQL
    let poolBancoDados = mysql.createPool(
        {
            host: '172.20.10.6',
            user: 'aluno',
            password: 'Sptech#2024',
            database: 'anzen_glp',
            port: 3307
        }
    ).promise();

    // lista as portas seriais disponíveis e procura pelo Arduino
    const portas = await serialport.SerialPort.list();
    const portaArduino = portas.find((porta) => porta.vendorId == 2341 && porta.productId == 43);
    if (!portaArduino) {
        throw new Error('O arduino não foi encontrado em nenhuma porta serial');
    }

    // configura a porta serial com o baud rate especificado
    const arduino = new serialport.SerialPort(
        {
            path: portaArduino.path,
            baudRate: SERIAL_BAUD_RATE
        }
    );

    // evento quando a porta serial é aberta
    arduino.on('open', () => {
        console.log(`A leitura do arduino foi iniciada na porta ${portaArduino.path} utilizando Baud Rate de ${SERIAL_BAUD_RATE}`);
    });

    // processa os dados recebidos do Arduino
    arduino.pipe(new serialport.ReadlineParser({ delimiter: '\r\n' })).on('data', async (data) => {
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
    });

    // evento para lidar com erros na comunicação serial
    arduino.on('error', (mensagem) => {
        console.error(`Erro no arduino (Mensagem: ${mensagem}`)
    });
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

// função principal assíncrona para iniciar a comunicação serial e o servidor web
(async () => {
    // arrays para armazenar os valores dos sensores
    const valoresSensorGas = [];

    // inicia a comunicação serial
    await serial(
        valoresSensorGas
    );

    // inicia o servidor web
    servidor(
        valoresSensorGas
    );
})();
