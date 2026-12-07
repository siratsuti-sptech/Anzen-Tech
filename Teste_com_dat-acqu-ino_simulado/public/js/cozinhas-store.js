// CozinhasStore: as cozinhas agora ficam no BANCO, na tabela cozinha (idCozinha, nome, fkEstabelecimento),
// ligadas ao estabelecimento do usuário logado (sessionStorage.ID_ESTABELECIMENTO, gravado no login).
// Listar, adicionar, renomear e remover usam a rota /cozinhas da API.
//
// O que continua SIMULADO: quais sensores pertencem a cada cozinha (a tabela sensor não foi alterada).
// A divisão é calculada aqui, sempre do mesmo jeito: as cozinhas 1 a 4 usam a tabela PADRAO abaixo
// e cada cozinha nova recebe os 2 sensores que estão em menos cozinhas.
// O que é REAL: os sensores (tabela sensor) e as leituras (tabela leituraSensor). O sensor 1 é o do Arduino;
// os sensores 2 a 10 recebem leituras simuladas pela dat-acqu-ino a partir do sensor 1.
(function (global) {
    'use strict';

    // Sensores que existem no banco (INSERT INTO sensor do script: ids 1 a 10)
    const SENSORES_DO_BANCO = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

    // Sensores das cozinhas iniciais (idCozinha 1 a 4 do INSERT da tabela cozinha): cada uma com no mínimo 2
    const PADRAO = [
        { id: 1, nome: 'Cozinha 1', sensores: [1, 2, 3] },
        { id: 2, nome: 'Cozinha 2', sensores: [4, 5] },
        { id: 3, nome: 'Cozinha 3', sensores: [6, 7, 8] },
        { id: 4, nome: 'Cozinha 4', sensores: [9, 10] }
    ];

    // Limites de PPM (os mesmos do Arduino e da dat-acqu-ino)
    const LIMITE_ATENCAO = 300;   // acima de 300: atenção
    const LIMITE_CRITICO = 1000;  // a partir de 1000: crítico
    const SEGUNDOS_SENSOR_ONLINE = 30; // sem leitura há mais tempo que isso = sensor offline

    const NIVEIS = {
        normal:      { rotulo: 'Normal',      selo: 'NORMAL',      acao: 'Sem ação. Rotina normal.' },
        atencao:     { rotulo: 'Atenção',     selo: 'ATENÇÃO',     acao: 'Ventile e verifique mangueira e regulador.' },
        critico:     { rotulo: 'Crítico',     selo: 'CRÍTICO',     acao: 'Feche o registro · Ventile · Evacue · Ligue 193' },
        'sem-dados': { rotulo: 'Sem leitura', selo: 'SEM LEITURA', acao: 'Nenhuma leitura recebida. Verifique se a API do Arduino está rodando.' }
    };
    const PESO = { 'sem-dados': -1, normal: 0, atencao: 1, critico: 2 };

    // ===== Cozinhas no banco (tabela cozinha) =====
    let cache = []; // última lista vinda do banco: [{ id, nome, sensores: [idSensor, ...] }]

    function idEstabelecimento() {
        const id = Number(global.sessionStorage.getItem('ID_ESTABELECIMENTO'));
        if (!Number.isInteger(id) || id < 1) {
            throw new Error('Não foi possível identificar o estabelecimento do usuário. Saia e faça login de novo.');
        }
        return id;
    }

    function copia(c) { return { id: c.id, nome: c.nome, sensores: c.sensores.slice() }; }

    // Distribui os sensores (simulado), sempre na ordem do idCozinha para dar o mesmo resultado em toda tela.
    function distribuirSensores(linhas) {
        const lista = [];
        linhas.slice().sort(function (a, b) { return a.id - b.id; }).forEach(function (c) {
            const padrao = PADRAO.filter(function (p) { return p.id === c.id; })[0];
            const sensores = padrao ? padrao.sensores.slice() : sensoresParaNovaCozinha(lista);
            lista.push({ id: c.id, nome: c.nome, sensores: sensores });
        });
        return lista;
    }

    async function carregarLista() {
        const linhas = await requisitar('/cozinhas/listar/' + idEstabelecimento());
        cache = distribuirSensores(linhas.map(function (l) { return { id: Number(l.idCozinha), nome: l.nome }; }));
        return cache.map(copia);
    }

    // Cozinha nova recebe 2 sensores do banco: os que estão em menos cozinhas (simulado).
    function sensoresParaNovaCozinha(lista) {
        const uso = {};
        SENSORES_DO_BANCO.forEach(function (s) { uso[s] = 0; });
        lista.forEach(function (c) { c.sensores.forEach(function (s) { uso[s]++; }); });
        return SENSORES_DO_BANCO.slice().sort(function (a, b) { return uso[a] - uso[b] || a - b; }).slice(0, 2).sort(function (a, b) { return a - b; });
    }

    // ===== Comunicação com a API =====
    async function requisitar(url, metodo, corpo) {
        const opcoes = { method: metodo || 'GET', headers: {} };
        if (corpo) {
            opcoes.headers['Content-Type'] = 'application/json';
            opcoes.body = JSON.stringify(corpo);
        }
        const resposta = await fetch(url, opcoes);
        if (!resposta.ok) {
            let mensagem = 'Erro ' + resposta.status + ' ao falar com o servidor.';
            try {
                const texto = await resposta.text();
                if (texto) mensagem = texto.replace(/^"|"$/g, '');
            } catch (e) { /* mantém a mensagem padrão */ }
            throw new Error(mensagem);
        }
        return resposta.json();
    }

    function nivelDe(ppm) {
        if (ppm === null || ppm === undefined) return 'sem-dados';
        if (ppm >= LIMITE_CRITICO) return 'critico';
        if (ppm > LIMITE_ATENCAO) return 'atencao';
        return 'normal';
    }

    // Status da cozinha = pior nível entre os sensores; "maior" = sensor com a maior leitura atual.
    function statusCozinha(cozinha) {
        let nivel = 'sem-dados';
        let maior = null;
        let online = 0;
        cozinha.sensores.forEach(function (sensor) {
            if (sensor.online) online++;
            if (sensor.ppm === null) return;
            const n = nivelDe(sensor.ppm);
            if (PESO[n] > PESO[nivel]) nivel = n;
            if (!maior || sensor.ppm > maior.ppm) maior = sensor;
        });
        return { nivel: nivel, maior: maior, ppm: maior ? maior.ppm : null, online: online, total: cozinha.sensores.length };
    }

    // Mais críticas primeiro, depois maior PPM, depois id.
    function ordenar(cozinhas) {
        return cozinhas.slice().sort(function (a, b) {
            const sa = statusCozinha(a), sb = statusCozinha(b);
            return PESO[sb.nivel] - PESO[sa.nivel] || (sb.ppm || 0) - (sa.ppm || 0) || a.id - b.id;
        });
    }

    global.CozinhasStore = {
        LIMITE_ATENCAO: LIMITE_ATENCAO,
        LIMITE_CRITICO: LIMITE_CRITICO,
        NIVEIS: NIVEIS,
        PESO: PESO,
        nivelDe: nivelDe,
        statusCozinha: statusCozinha,
        ordenar: ordenar,

        // Busca as cozinhas no banco: Promise de [{ id, nome, sensores: [idSensor, ...] }]
        carregarLista: carregarLista,

        // Última lista buscada no banco (sem nova requisição)
        listar: function () { return cache.map(copia); },

        buscar: function (id) {
            const c = cache.filter(function (item) { return item.id === Number(id); })[0];
            return c ? copia(c) : null;
        },

        // Cozinhas com os dados atuais de cada sensor, vindos do banco:
        // [{ id, nome, sensores: [{ id, nome, ppm, situacao, dataHora, segundosDesdeLeitura, online }] }]
        carregarComLeituras: async function () {
            const cozinhas = await carregarLista();
            const ids = [];
            cozinhas.forEach(function (c) { c.sensores.forEach(function (s) { if (ids.indexOf(s) === -1) ids.push(s); }); });
            const atuais = await requisitar('/leituras/atuais?sensores=' + ids.join(','));
            const porId = {};
            atuais.forEach(function (s) { porId[s.idSensor] = s; });
            return cozinhas.map(function (c) {
                return {
                    id: c.id,
                    nome: c.nome,
                    sensores: c.sensores.map(function (idSensor) {
                        const s = porId[idSensor] || {};
                        const temLeitura = s.ppm !== null && s.ppm !== undefined;
                        return {
                            id: idSensor,
                            nome: s.localSensor || ('Sensor ' + idSensor),
                            ppm: temLeitura ? Number(s.ppm) : null,
                            situacao: s.situacao || null,
                            dataHora: s.dataHora || null,
                            segundosDesdeLeitura: temLeitura ? Number(s.segundosDesdeLeitura) : null,
                            online: temLeitura && Number(s.segundosDesdeLeitura) <= SEGUNDOS_SENSOR_ONLINE
                        };
                    })
                };
            });
        },

        // Leituras dos sensores de uma cozinha no período escolhido no filtro:
        // { periodo, agrupamentoSegundos, agora, hoje, ontem, leituras: [{ fkSensor, momento, ppm }] }
        leituras: function (idCozinha, periodo, de, ate) {
            const cozinha = this.buscar(idCozinha);
            if (!cozinha) return Promise.reject(new Error('Cozinha não encontrada.'));
            const parametros = new URLSearchParams({ sensores: cozinha.sensores.join(','), periodo: periodo });
            if (periodo === 'personalizado') {
                parametros.set('de', de);
                parametros.set('ate', ate);
            }
            return requisitar('/leituras/periodo?' + parametros.toString());
        },

        // Histórico de eventos dos sensores de uma cozinha ("de"/"ate" em AAAA-MM-DD, opcionais):
        // { de, ate, agora, hoje, ontem, eventos: [{ fkSensor, inicio, fim, pico, momentoPico }] } (mais recente primeiro)
        eventos: function (idCozinha, de, ate) {
            const cozinha = this.buscar(idCozinha);
            if (!cozinha) return Promise.reject(new Error('Cozinha não encontrada.'));
            const parametros = new URLSearchParams({ sensores: cozinha.sensores.join(',') });
            if (de) parametros.set('de', de);
            if (ate) parametros.set('ate', ate);
            return requisitar('/leituras/eventos?' + parametros.toString());
        },

        // Disponibilidade de hoje dos sensores de uma cozinha (% do dia, em intervalos de 15 s, com leitura):
        // { segundosIntervalo, intervalosDoDia, disponibilidade, sensores: [{ idSensor, intervalos, disponibilidade }] }
        disponibilidade: function (idCozinha) {
            const cozinha = this.buscar(idCozinha);
            if (!cozinha) return Promise.reject(new Error('Cozinha não encontrada.'));
            return requisitar('/leituras/disponibilidade?sensores=' + cozinha.sensores.join(','));
        },

        // Cadastra no banco. Resolve com a cozinha criada { id, nome, sensores }.
        adicionar: async function (nome) {
            const texto = String(nome || '').trim();
            if (!texto) throw new Error('Informe um nome válido para a cozinha.');
            const criada = await requisitar('/cozinhas/adicionar', 'POST', {
                nomeServer: texto,
                idEstabelecimentoServer: idEstabelecimento()
            });
            await carregarLista();
            return this.buscar(criada.idCozinha);
        },

        renomear: async function (id, nome) {
            const texto = String(nome || '').trim();
            if (!texto) throw new Error('Informe um nome válido para a cozinha.');
            await requisitar('/cozinhas/renomear/' + Number(id), 'PUT', {
                nomeServer: texto,
                idEstabelecimentoServer: idEstabelecimento()
            });
            await carregarLista();
            return true;
        },

        remover: async function (id) {
            await requisitar('/cozinhas/remover/' + Number(id), 'DELETE', {
                idEstabelecimentoServer: idEstabelecimento()
            });
            await carregarLista();
            return true;
        },

        escapar: function (texto) {
            const mapa = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
            return String(texto).replace(/[&<>"']/g, function (ch) { return mapa[ch]; });
        }
    };
})(window);
