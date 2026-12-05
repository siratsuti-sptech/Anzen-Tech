// Navbar lateral recolhível.
// Recolhida, ela mostra só o botão e as bolinhas de status das cozinhas;
// o conteúdo da página (cards, gráficos) ocupa o espaço que sobra.
// O estado fica salvo no navegador e vale para todas as páginas do dashboard.
(function () {
    'use strict';

    const CHAVE = 'anzen-sidebar-recolhida';
    const raiz = document.documentElement;

    function estadoSalvo() {
        try { return localStorage.getItem(CHAVE) === '1'; } catch (e) { return false; }
    }

    // Aplica antes de a página aparecer, para não "piscar" aberta e depois fechar.
    if (estadoSalvo()) raiz.classList.add('sidebar-recolhida');

    function atualizarBotao(botao) {
        const recolhida = raiz.classList.contains('sidebar-recolhida');
        const texto = recolhida ? 'Expandir menu lateral' : 'Recolher menu lateral';
        botao.setAttribute('aria-expanded', String(!recolhida));
        botao.setAttribute('aria-label', texto);
        botao.title = texto;
    }

    document.addEventListener('DOMContentLoaded', function () {
        const sidebar = document.querySelector('.sidebar');
        if (!sidebar) return;

        const botao = document.createElement('button');
        botao.type = 'button';
        botao.className = 'sidebar-toggle';
        botao.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">'
            + '<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4"'
            + ' stroke-linecap="round" stroke-linejoin="round"/></svg>';
        sidebar.insertBefore(botao, sidebar.firstChild);
        atualizarBotao(botao);

        botao.addEventListener('click', function () {
            const recolhida = raiz.classList.toggle('sidebar-recolhida');
            try { localStorage.setItem(CHAVE, recolhida ? '1' : '0'); } catch (e) { /* sem storage: só não lembra */ }
            atualizarBotao(botao);
        });

        // Quando a animação de abrir/fechar termina, avisa a página (gráficos se reajustam).
        const layout = document.querySelector('.layout-lateral');
        if (layout) {
            layout.addEventListener('transitionend', function (evento) {
                if (evento.target === layout) window.dispatchEvent(new Event('resize'));
            });
        }

        // Só anima depois do carregamento, para não animar o estado salvo ao abrir a página.
        requestAnimationFrame(function () {
            requestAnimationFrame(function () { raiz.classList.add('sidebar-animar'); });
        });
    });
})();
