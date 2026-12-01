/*
 * DADOS DE DEMONSTRAÇÃO — só para testar o filtro do histórico fora do projeto.
 *
 * Gera ~80 eventos espalhados por 1 ano, sempre em relação à data de hoje
 * (assim "Hoje" e "Ontem" aparecem certo em qualquer dia do teste).
 * Os valores são fixos (semente), então a lista é a mesma a cada abertura.
 *
 * No projeto real este arquivo deixa de existir: o histórico vem da API.
 * Formato esperado de cada evento:
 *   { id: 1, tipo: 'alerta' | 'atencao', ppm: 1350, data: Date, ativo: true | false }
 */
(function (global) {
    'use strict';

    var TOTAL_EVENTOS = 80;
    var DIAS_DE_HISTORICO = 365;

    function mulberry32(semente) {
        return function () {
            semente |= 0; semente = (semente + 0x6D2B79F5) | 0;
            var t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    function gerar() {
        var rnd = mulberry32(20261120);
        var agora = new Date();
        var eventos = [];

        // Dois eventos recentes: um alerta ainda ativo e uma atenção de algumas horas atrás.
        eventos.push({ tipo: 'alerta', ppm: 1350, data: new Date(agora.getTime() - 60 * 60000), ativo: true });
        eventos.push({ tipo: 'atencao', ppm: 320, data: new Date(agora.getTime() - 5 * 3600000), ativo: false });

        // O restante fica mais concentrado nos meses recentes, mas chega até 1 ano atrás.
        for (var i = 0; i < TOTAL_EVENTOS - 2; i++) {
            var diasAtras = Math.floor(Math.pow(rnd(), 1.6) * DIAS_DE_HISTORICO) + 1;
            var hora = 6 + Math.floor(rnd() * 18);
            var minuto = Math.floor(rnd() * 60);
            var ehAlerta = rnd() < 0.42;
            eventos.push({
                tipo: ehAlerta ? 'alerta' : 'atencao',
                ppm: ehAlerta ? 1000 + Math.round(rnd() * 650) : 301 + Math.round(rnd() * 690),
                data: new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - diasAtras, hora, minuto),
                ativo: false
            });
        }

        // Do mais recente para o mais antigo, como a API deve entregar.
        eventos.sort(function (a, b) { return b.data - a.data; });
        eventos.forEach(function (evento, indice) { evento.id = eventos.length - indice; });
        return eventos;
    }

    global.EventosDemo = {
        listar: gerar
    };
})(window);
