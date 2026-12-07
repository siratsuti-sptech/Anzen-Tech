// Notificação push de ALERTA CRÍTICO no canto inferior direito, em todas as páginas do site
// (página inicial, simulador, login, cadastro e as telas da dashboard).
//
// Como funciona:
// - Só roda com usuário logado (precisa do sessionStorage.ID_ESTABELECIMENTO para saber as cozinhas).
// - Usa o CozinhasStore (js/cozinhas-store.js). Se a página não carregou o store, este script carrega.
// - Nas telas da dashboard, que já consultam o banco a cada 0,5 s, ele aproveita essas consultas
//   (não faz requisição a mais). Nas outras páginas, consulta sozinho a cada 1 s.
// - UMA notificação só, para todos os sensores em nível crítico (>= 1000 PPM, leitura recente):
//   uma linha por cozinha com o maior PPM dela e, no topo, quantos sensores estão críticos.
//   Cada linha leva ao painel da cozinha. Os valores são atualizados enquanto continuar crítico.
// - Fechou no ×? Some até OUTRA cozinha entrar no crítico (ou uma que saiu voltar).
// - Quando nenhuma cozinha está mais crítica, a notificação fica verde e some sozinha.
// - O estado fica no sessionStorage: ao trocar de página, a notificação aberta continua lá.
//
// Para usar numa página: <script src="(caminho)/js/alertas-push.js"></script>  (o CSS é carregado sozinho)
(function (global) {
    'use strict';

    const INTERVALO_CONSULTA = 1000;     // ms entre consultas quando a página não consulta sozinha
    const TEMPO_FECHAR_RESOLVIDO = 4000; // ms que a notificação "normalizado" fica na tela
    const MAX_LINHAS = 3;                // cozinhas listadas; as demais viram "+N cozinhas"
    const CHAVE_ESTADO = 'anzen-alertas-push';

    // Pasta "public" do site, calculada a partir do endereço deste script (funciona em / e em /dashboard/)
    const script = document.currentScript;
    const BASE = new URL('../', script ? script.src : global.location.href);
    const urlDe = function (caminho) { return new URL(caminho, BASE).href; };

    // CSS próprio da notificação
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = urlDe('css/alertas-push.css');
    document.head.appendChild(css);

    let store = null;
    let toast = null;
    let timerFechar = null;
    let ultimaConsulta = 0;
    let consultando = false;

    // estado = { criticas: { [idCozinha]: { id, nome, ppm, qtd, sensoresCriticos: [ids] } },
    //            dispensadas: [idCozinha, ...] }  (cozinhas que estavam na notificação quando o usuário fechou)
    let estado = lerEstado();

    // ===== Utilidades =====
    function logado() {
        try { return !!global.sessionStorage.getItem('ID_ESTABELECIMENTO'); } catch (e) { return false; }
    }

    function lerEstado() {
        try {
            const e = JSON.parse(global.sessionStorage.getItem(CHAVE_ESTADO)) || {};
            return { criticas: e.criticas || {}, dispensadas: e.dispensadas || [] };
        } catch (e) { return { criticas: {}, dispensadas: [] }; }
    }

    function salvarEstado() {
        try { global.sessionStorage.setItem(CHAVE_ESTADO, JSON.stringify(estado)); } catch (e) { /* sem storage: só não lembra */ }
    }

    function escapar(texto) {
        const mapa = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
        return String(texto).replace(/[&<>"']/g, function (ch) { return mapa[ch]; });
    }

    const fmtPPM = function (n) { return Math.round(Number(n)).toLocaleString('pt-BR'); };

    function quandoPronto(fn) {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true });
        else fn();
    }

    // Cozinhas críticas que o usuário ainda não fechou
    function haNovas() {
        return Object.keys(estado.criticas).some(function (id) { return estado.dispensadas.indexOf(id) === -1; });
    }

    // ===== Notificação na tela =====
    function criarToast(animar) {
        toast = document.createElement('article');
        toast.className = 'alertas-push' + (animar ? '' : ' ap-sem-animacao');
        toast.setAttribute('role', animar ? 'alert' : 'status');
        toast.innerHTML = ''
            + '<div class="ap-topo">'
            + '<span class="ap-icone" aria-hidden="true">!</span>'
            + '<h3 class="ap-titulo">Alerta crítico</h3>'
            + '<span class="ap-contagem"></span>'
            + '<button type="button" class="ap-fechar" aria-label="Fechar notificação" title="Fechar">&times;</button>'
            + '</div>'
            + '<ul class="ap-lista"></ul>';
        toast.querySelector('.ap-fechar').addEventListener('click', dispensar);
        document.body.appendChild(toast);
    }

    function removerToast() {
        clearTimeout(timerFechar);
        if (!toast) return;
        const saindo = toast;
        toast = null;
        saindo.classList.add('ap-saindo');
        let removido = false;
        const remover = function () { if (!removido) { removido = true; saindo.remove(); } };
        saindo.addEventListener('animationend', remover);
        setTimeout(remover, 400); // caso a animação esteja desligada
    }

    function renderizar(animar) {
        const criticas = Object.keys(estado.criticas).map(function (id) { return estado.criticas[id]; })
            .sort(function (a, b) { return b.ppm - a.ppm; });

        if (!criticas.length || !haNovas()) return;
        clearTimeout(timerFechar);
        if (toast && toast.classList.contains('ap-resolvido')) { toast.remove(); toast = null; }
        if (!toast) criarToast(animar);

        const sensores = criticas.reduce(function (soma, c) { return soma + c.qtd; }, 0);
        toast.querySelector('.ap-contagem').textContent = sensores === 1 ? '1 sensor' : sensores + ' sensores';

        let html = criticas.slice(0, MAX_LINHAS).map(function (c) {
            return '<li><a href="' + urlDe('dashboard/cozinhas.html#cozinha-' + Number(c.id)) + '">'
                + '<span class="ap-cozinha">' + escapar(c.nome) + '</span>'
                + '<b>' + fmtPPM(c.ppm) + ' <small>PPM</small></b></a></li>';
        }).join('');
        const resto = criticas.length - MAX_LINHAS;
        if (resto > 0) {
            html += '<li class="ap-mais"><a href="' + urlDe('dashboard/dashboard.html') + '">+' + resto
                + (resto === 1 ? ' cozinha' : ' cozinhas') + '</a></li>';
        }
        toast.querySelector('.ap-lista').innerHTML = html;
    }

    // Nenhuma cozinha crítica: fica verde por alguns segundos e some
    function mostrarNormalizado() {
        if (!toast || toast.classList.contains('ap-resolvido')) return;
        toast.classList.add('ap-resolvido');
        toast.setAttribute('role', 'status');
        toast.querySelector('.ap-icone').textContent = '✓';
        toast.querySelector('.ap-titulo').textContent = 'Situação normalizada';
        toast.querySelector('.ap-contagem').textContent = '';
        toast.querySelector('.ap-lista').innerHTML = '';
        timerFechar = setTimeout(removerToast, TEMPO_FECHAR_RESOLVIDO);
    }

    // Usuário fechou: só volta se outra cozinha entrar no crítico
    function dispensar() {
        estado.dispensadas = Object.keys(estado.criticas);
        salvarEstado();
        removerToast();
    }

    // ===== Leituras -> alerta =====
    function processar(cozinhas) {
        if (!Array.isArray(cozinhas)) return;
        const limite = store.LIMITE_CRITICO;
        const anteriores = estado.criticas;
        const criticas = {};
        let entrouNova = false;

        cozinhas.forEach(function (c) {
            const id = String(c.id);
            const antes = anteriores[id];
            // Sensor crítico = leitura recente >= limite. Se a cozinha já estava no alerta, um sensor crítico
            // que parou de mandar leitura continua contando (a última leitura dele ainda é crítica).
            const sensores = c.sensores.filter(function (s) {
                if (s.ppm === null || s.ppm < limite) return false;
                return s.online || (antes && antes.sensoresCriticos.indexOf(s.id) !== -1);
            });
            if (!sensores.length) return;
            criticas[id] = {
                id: c.id,
                nome: c.nome,
                ppm: Math.max.apply(null, sensores.map(function (s) { return s.ppm; })),
                qtd: sensores.length,
                sensoresCriticos: sensores.map(function (s) { return s.id; })
            };
            if (!antes) entrouNova = true;
        });

        estado.criticas = criticas;
        // Cozinha que saiu do crítico deixa de contar como "já fechada": se voltar, avisa de novo
        estado.dispensadas = estado.dispensadas.filter(function (id) { return criticas[id]; });
        salvarEstado();

        if (Object.keys(criticas).length) renderizar(entrouNova || !toast);
        else mostrarNormalizado();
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
        if (!toast) renderizar(false); // reabre, sem animação, a notificação da página anterior
        ciclo();
        setInterval(ciclo, INTERVALO_CONSULTA);
    }

    if (!logado()) {
        // Sem login não há cozinhas para monitorar; limpa alertas antigos (ex.: depois de "Sair")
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
