// CozinhasStore: a mesma ideia da versão do Pedro (cozinhas salvas no localStorage do navegador:
// listar, adicionar, renomear, remover, escapar), sem nenhuma alteração no banco de dados.
//
// O que é SIMULADO: o agrupamento dos sensores em cozinhas. Cada cozinha guarda quais sensores
// (idSensor da tabela sensor) pertencem a ela.
// O que é REAL: os sensores (tabela sensor) e as leituras (tabela leituraSensor), lidos pela API
// com SELECT. O sensor 1 é o sensor do Arduino; os sensores 2 a 10 recebem leituras simuladas
// pela dat-acqu-ino a partir do sensor 1.
(function (global) {
    'use strict';

    const CHAVE = 'anzentech-cozinhas-v2';

    // Sensores que existem no banco (INSERT INTO sensor do script: ids 1 a 10)
    const SENSORES_DO_BANCO = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

    // Cozinhas iniciais: cada uma com no mínimo 2 sensores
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

    // ===== Cozinhas no localStorage (como na versão do Pedro) =====
    function copiaPadrao() {
        return PADRAO.map(function (c) { return { id: c.id, nome: c.nome, sensores: c.sensores.slice() }; });
    }

    function normalizar(dados) {
        if (!Array.isArray(dados)) return copiaPadrao();
        const vistos = {};
        const lista = [];
        dados.forEach(function (item) {
            if (!item) return;
            const id = Number(item.id);
            const nome = typeof item.nome === 'string' ? item.nome.trim() : '';
            const sensores = Array.isArray(item.sensores)
                ? item.sensores.map(Number).filter(function (s) { return SENSORES_DO_BANCO.indexOf(s) !== -1; })
                : [];
            if (!Number.isInteger(id) || id < 1 || vistos[id] || !nome || sensores.length < 2) return;
            vistos[id] = true;
            lista.push({ id: id, nome: nome, sensores: sensores });
        });
        return lista.length ? lista : copiaPadrao();
    }

    function carregar() {
        try {
            const bruto = global.localStorage.getItem(CHAVE);
            if (bruto === null) return copiaPadrao();
            return normalizar(JSON.parse(bruto));
        } catch (erro) {
            return copiaPadrao();
        }
    }

    function salvar(lista) {
        try {
            global.localStorage.setItem(CHAVE, JSON.stringify(lista));
            return true;
        } catch (erro) {
            return false;
        }
    }

    function proximoId(lista) {
        return lista.reduce(function (maior, c) { return Math.max(maior, c.id); }, 0) + 1;
    }

    // Cozinha nova recebe 2 sensores do banco: os que estão em menos cozinhas (simulado).
    function sensoresParaNovaCozinha(lista) {
        const uso = {};
        SENSORES_DO_BANCO.forEach(function (s) { uso[s] = 0; });
        lista.forEach(function (c) { c.sensores.forEach(function (s) { uso[s]++; }); });
        return SENSORES_DO_BANCO.slice().sort(function (a, b) { return uso[a] - uso[b] || a - b; }).slice(0, 2).sort(function (a, b) { return a - b; });
    }

    // ===== Comunicação com a API (somente leitura) =====
    async function requisitar(url) {
        const resposta = await fetch(url);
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

        // Cozinhas salvas no navegador: [{ id, nome, sensores: [idSensor, ...] }]
        listar: carregar,

        buscar: function (id) {
            return carregar().filter(function (c) { return c.id === Number(id); })[0] || null;
        },

        // Cozinhas com os dados atuais de cada sensor, vindos do banco:
        // [{ id, nome, sensores: [{ id, nome, ppm, situacao, dataHora, segundosDesdeLeitura, online }] }]
        carregarComLeituras: async function () {
            const cozinhas = carregar();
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

        adicionar: function (nome) {
            const texto = String(nome || '').trim();
            if (!texto) return null;
            const lista = carregar();
            const cozinha = { id: proximoId(lista), nome: texto, sensores: sensoresParaNovaCozinha(lista) };
            lista.push(cozinha);
            return salvar(lista) ? cozinha : null;
        },

        renomear: function (id, nome) {
            const texto = String(nome || '').trim();
            if (!texto) return false;
            const lista = carregar();
            let encontrada = false;
            lista.forEach(function (c) {
                if (c.id === Number(id)) { c.nome = texto; encontrada = true; }
            });
            return encontrada ? salvar(lista) : false;
        },

        remover: function (id) {
            const lista = carregar();
            const restante = lista.filter(function (c) { return c.id !== Number(id); });
            if (!restante.length || restante.length === lista.length) return false;
            return salvar(restante);
        },

        escapar: function (texto) {
            const mapa = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
            return String(texto).replace(/[&<>"']/g, function (ch) { return mapa[ch]; });
        }
    };
})(window);
