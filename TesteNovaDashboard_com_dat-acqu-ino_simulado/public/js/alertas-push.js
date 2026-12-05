// Notificações push de ALERTA CRÍTICO no canto inferior direito, em todas as páginas do site
// (página inicial, simulador, login, cadastro e as telas da dashboard).
//
// Como funciona:
// - Só roda com usuário logado (precisa do sessionStorage.ID_ESTABELECIMENTO para saber as cozinhas).
// - Usa o CozinhasStore (js/cozinhas-store.js). Se a página não carregou o store, este script carrega.
// - Nas telas da dashboard, que já consultam o banco a cada 0,5 s, ele aproveita essas consultas
//   (não faz requisição a mais). Nas outras páginas, consulta sozinho a cada 1 s.
// - Uma notificação por cozinha: aparece quando algum sensor dela passa a ter leitura crítica
//   (>= 1000 PPM) recente; enquanto continuar crítico, o valor é atualizado na própria notificação.
// - Fechou no ×? Não volta mais para esse alerta. Se a cozinha sair do crítico e entrar de novo, é um alerta novo.
// - Quando a cozinha sai do crítico, a notificação muda para verde/amarelo e some sozinha.
// - O estado fica no sessionStorage: ao trocar de página, as notificações abertas continuam lá.
//
// Para usar numa página: <script src="(caminho)/js/alertas-push.js"></script>  (o CSS é carregado sozinho)
(function (global) {
    'use strict';

    const INTERVALO_CONSULTA = 1000;     // ms entre consultas quando a página não consulta sozinha
    const TEMPO_FECHAR_RESOLVIDO = 6000; // ms que a notificação "saiu do crítico" fica na tela
    const CHAVE_ESTADO = 'anzen-alertas-push';

    // Pasta "public" do site, calculada a partir do endereço deste script (funciona em / e em /dashboard/)
    const script = document.currentScript;
    const BASE = new URL('../', script ? script.src : global.location.href);
    const urlDe = function (caminho) { return new URL(caminho, BASE).href; };

    // CSS próprio das notificações
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = urlDe('css/alertas-push.css');
    document.head.appendChild(css);

    let store = null;
    let container = null;
    let botaoFecharTodas = null;
    let ultimaConsulta = 0;
    let consultando = false;

    // estado[idCozinha] = { id, nome, ppm, sensor, qtd, sensoresCriticos: [ids], inicio, dispensado }
    let estado = lerEstado();

    // ===== Utilidades =====
    function logado() {
        try { return !!global.sessionStorage.getItem('ID_ESTABELECIMENTO'); } catch (e) { return false; }
    }

    function lerEstado() {
        try { return JSON.parse(global.sessionStorage.getItem(CHAVE_ESTADO)) || {}; } catch (e) { return {}; }
    }

    function salvarEstado() {
        try { global.sessionStorage.setItem(CHAVE_ESTADO, JSON.stringify(estado)); } catch (e) { /* sem storage: só não lembra */ }
    }

    function escapar(texto) {
        const mapa = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
        return String(texto).replace(/[&<>"']/g, function (ch) { return mapa[ch]; });
    }

    const fmtPPM = function (n) { return Math.round(Number(n)).toLocaleString('pt-BR'); };
    const fmtHora = function (ms) { return new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };

    // ===== Notificações na tela =====
    function garantirContainer() {
        if (container) return container;
        container = document.createElement('section');
        container.className = 'alertas-push';
        container.setAttribute('aria-label', 'Notificações de alerta crítico');
        document.body.appendChild(container);

        botaoFecharTodas = document.createElement('button');
        botaoFecharTodas.type = 'button';
        botaoFecharTodas.className = 'ap-fechar-todas';
        botaoFecharTodas.textContent = 'Fechar todas';
        botaoFecharTodas.hidden = true;
        botaoFecharTodas.addEventListener('click', function () {
            container.querySelectorAll('.ap-toast').forEach(function (toast) { dispensar(toast.dataset.cozinha); });
        });
        container.appendChild(botaoFecharTodas);
        return container;
    }

    function atualizarFecharTodas() {
        if (!botaoFecharTodas) return;
        botaoFecharTodas.hidden = container.querySelectorAll('.ap-toast:not(.ap-saindo)').length < 2;
    }

    function toastDe(id) {
        return container ? container.querySelector('.ap-toast[data-cozinha="' + id + '"]') : null;
    }

    function textoSensores(alerta) {
        let texto = escapar(alerta.sensor) + ' · maior leitura';
        if (alerta.qtd > 1) texto += ' · ' + alerta.qtd + ' sensores em nível crítico';
        return texto;
    }

    function criarToast(alerta, animar) {
        garantirContainer();
        const toast = document.createElement('article');
        toast.className = 'ap-toast' + (animar ? '' : ' ap-sem-animacao');
        toast.dataset.cozinha = String(alerta.id);
        toast.setAttribute('role', animar ? 'alert' : 'status');
        toast.innerHTML = ''
            + '<div class="ap-topo">'
            + '<span class="ap-icone" aria-hidden="true">!</span>'
            + '<h3 class="ap-titulo"></h3>'
            + '<span class="ap-selo">CRÍTICO</span>'
            + '</div>'
            + '<p class="ap-leitura"></p>'
            + '<p class="ap-sensor"></p>'
            + '<p class="ap-acao"></p>'
            + '<div class="ap-rodape">'
            + '<time></time>'
            + '<a class="ap-abrir" href="' + urlDe('dashboard/cozinhas.html#cozinha-' + Number(alerta.id)) + '">Abrir painel <span aria-hidden="true">&rarr;</span></a>'
            + '</div>'
            + '<button type="button" class="ap-fechar" aria-label="Fechar notificação" title="Fechar">&times;</button>';
        toast.querySelector('.ap-fechar').addEventListener('click', function () { dispensar(alerta.id); });
        container.appendChild(toast); // a mais nova fica embaixo, perto do canto
        preencherToast(toast, alerta);
        atualizarFecharTodas();
        return toast;
    }

    function preencherToast(toast, alerta) {
        toast.querySelector('.ap-titulo').textContent = alerta.nome;
        toast.querySelector('.ap-titulo').title = alerta.nome;
        toast.querySelector('.ap-leitura').innerHTML = fmtPPM(alerta.ppm) + ' <span>PPM</span>';
        toast.querySelector('.ap-sensor').innerHTML = textoSensores(alerta);
        toast.querySelector('.ap-acao').textContent = store ? store.NIVEIS.critico.acao : 'Feche o registro · Ventile · Evacue · Ligue 193';
        const hora = toast.querySelector('time');
        hora.textContent = 'Alerta desde ' + fmtHora(alerta.inicio);
        hora.dateTime = new Date(alerta.inicio).toISOString();
    }

    function removerToast(toast) {
        if (!toast || toast.classList.contains('ap-saindo')) return;
        toast.classList.add('ap-saindo');
        let removido = false;
        const remover = function () {
            if (removido) return;
            removido = true;
            toast.remove();
            atualizarFecharTodas();
        };
        toast.addEventListener('animationend', remover);
        setTimeout(remover, 400); // caso a animação esteja desligada
        atualizarFecharTodas();
    }

    // Usuário fechou: não mostra mais este alerta (até a cozinha sair do crítico e voltar)
    function dispensar(id) {
        if (estado[id]) {
            estado[id].dispensado = true;
            salvarEstado();
        }
        removerToast(toastDe(id));
    }

    // A cozinha saiu do crítico: avisa na própria notificação e fecha depois de alguns segundos
    function mostrarResolvido(id, nivel, ppm) {
        const toast = toastDe(id);
        if (!toast || toast.classList.contains('ap-saindo')) return;
        const nv = store.NIVEIS[nivel] || store.NIVEIS.normal;
        toast.classList.add('ap-resolvido');
        toast.classList.toggle('ap-atencao', nivel === 'atencao');
        toast.setAttribute('role', 'status');
        toast.querySelector('.ap-icone').textContent = '✓';
        toast.querySelector('.ap-selo').textContent = nivel === 'atencao' ? 'ATENÇÃO' : 'NORMALIZADO';
        if (ppm !== null) toast.querySelector('.ap-leitura').innerHTML = fmtPPM(ppm) + ' <span>PPM</span>';
        toast.querySelector('.ap-sensor').textContent = 'Saiu do nível crítico às ' + fmtHora(Date.now());
        toast.querySelector('.ap-acao').textContent = nv.acao;
        setTimeout(function () { removerToast(toast); }, TEMPO_FECHAR_RESOLVIDO);
    }

    // ===== Leituras -> alertas =====
    function processar(cozinhas) {
        if (!Array.isArray(cozinhas)) return;
        const limite = store.LIMITE_CRITICO;
        const vistas = {};
        let mudou = false;

        cozinhas.forEach(function (c) {
            const id = String(c.id);
            vistas[id] = true;
            const atual = estado[id];

            // Sensor crítico = leitura recente >= limite. Se o alerta já existe, um sensor crítico
            // que parou de mandar leitura continua contando (a última leitura dele ainda é crítica).
            const criticos = c.sensores.filter(function (s) {
                if (s.ppm === null || s.ppm < limite) return false;
                return s.online || (atual && atual.sensoresCriticos.indexOf(s.id) !== -1);
            }).sort(function (a, b) { return b.ppm - a.ppm; });

            if (criticos.length) {
                const maior = criticos[0];
                const dados = {
                    id: c.id,
                    nome: c.nome,
                    ppm: maior.ppm,
                    sensor: maior.nome,
                    qtd: criticos.length,
                    sensoresCriticos: criticos.map(function (s) { return s.id; })
                };
                if (!atual) {
                    estado[id] = Object.assign(dados, { inicio: Date.now(), dispensado: false });
                    criarToast(estado[id], true);
                } else {
                    Object.assign(atual, dados);
                    if (!atual.dispensado) {
                        const toast = toastDe(id);
                        if (toast && !toast.classList.contains('ap-saindo')) preencherToast(toast, atual);
                        else if (!toast) criarToast(atual, false);
                    }
                }
                mudou = true;
            } else if (atual) {
                delete estado[id];
                mudou = true;
                if (!atual.dispensado) {
                    const online = c.sensores.filter(function (s) { return s.online && s.ppm !== null; });
                    const ppm = online.length ? Math.max.apply(null, online.map(function (s) { return s.ppm; })) : null;
                    mostrarResolvido(id, ppm === null ? 'normal' : store.nivelDe(ppm), ppm);
                }
            }
        });

        // Cozinha removida: some com o alerta dela
        Object.keys(estado).forEach(function (id) {
            if (vistas[id]) return;
            delete estado[id];
            removerToast(toastDe(id));
            mudou = true;
        });

        if (mudou) salvarEstado();
    }

    function quandoPronto(fn) {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true });
        else fn();
    }

    // Toda consulta de cozinhas com leituras (da página ou nossa) passa por aqui
    function instalarGancho() {
        if (store) return;
        store = global.CozinhasStore;
        const original = store.carregarComLeituras;
        store.carregarComLeituras = function () {
            ultimaConsulta = Date.now();
            const promessa = original.apply(this, arguments);
            promessa.then(function (cozinhas) {
                quandoPronto(function () {
                    try { processar(cozinhas); } catch (erro) { console.error('alertas-push:', erro); }
                });
            }, function () { /* o erro já é tratado por quem chamou */ });
            return promessa;
        };
    }

    // Só consulta se a página não consultou há pouco (nas telas da dashboard isso não acontece)
    function ciclo() {
        if (!logado() || consultando) return;
        if (Date.now() - ultimaConsulta < INTERVALO_CONSULTA * 1.5) return;
        consultando = true;
        store.carregarComLeituras()
            .catch(function () { /* API fora do ar: tenta de novo no próximo ciclo */ })
            .then(function () { consultando = false; });
    }

    function iniciar() {
        if (!global.CozinhasStore) return;
        instalarGancho();

        // Reabre (sem animação) as notificações que estavam abertas na página anterior
        Object.keys(estado).forEach(function (id) {
            if (!estado[id].dispensado && !toastDe(id)) criarToast(estado[id], false);
        });

        ciclo();
        setInterval(ciclo, INTERVALO_CONSULTA);
    }

    if (!logado()) {
        // Sem login não há cozinhas para monitorar; limpa alertas antigos (ex.: depois de "Sair")
        estado = {};
        try { global.sessionStorage.removeItem(CHAVE_ESTADO); } catch (e) { /* ignora */ }
        return;
    }

    // Nas telas da dashboard o store já foi carregado antes deste script: o gancho entra
    // antes da primeira consulta da página.
    if (global.CozinhasStore) instalarGancho();

    quandoPronto(function () {
        if (global.CozinhasStore) return iniciar();
        const s = document.createElement('script');
        s.src = urlDe('js/cozinhas-store.js');
        s.onload = iniciar;
        document.head.appendChild(s);
    });
})(window);
