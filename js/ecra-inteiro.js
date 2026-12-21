/* Ecrã inteiro: o número grande da página em que se está, sempre em escuro. */
(function () {
    'use strict';

    const $ = (id) => document.getElementById(id);
    const painel = $('ecra-inteiro');
    const tocavel = matchMedia('(hover: none)').matches;
    let modo = null;
    let quemAbriu = null;

    $('ei-sair').textContent = tocavel ? 'Sair' : 'Esc para sair';

    App.emEcraInteiro = () => modo;

    function abrir() {
        quemAbriu = document.activeElement;
        modo = App.vista === 'relogio' || App.vista === 'cronometro' ? App.vista : 'temporizador';
        painel.hidden = false;
        desenhar();
        if (painel.requestFullscreen) {
            painel.requestFullscreen().catch(function () { /* sem a API: o painel cobre a janela na mesma */ });
        }
        $('ei-sair').focus({ preventScroll: true });
    }

    function fechar() {
        if (!modo) return;
        modo = null;
        painel.hidden = true;
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        if (quemAbriu && quemAbriu.focus) quemAbriu.focus({ preventScroll: true });
    }

    document.addEventListener('fullscreenchange', function () {
        if (!document.fullscreenElement && modo) fechar();
    });

    $('botao-ecra').addEventListener('click', abrir);
    $('ei-sair').addEventListener('click', fechar);
    $('ei-calar').addEventListener('click', function () { App.som.parar(); });

    /* Normalmente o navegador apanha o Esc e sai sozinho; se o Esc chegar à página, fecha aqui */
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && modo) { e.stopImmediatePropagation(); fechar(); }
    }, true);

    function tamanho(texto) {
        const largura = window.innerWidth * 0.86 / (texto.length * 0.66);
        return Math.round(Math.max(48, Math.min(largura, window.innerHeight * 0.34, 300)));
    }

    function desenhar() {
        if (!modo) return;
        const d = modo === 'relogio' ? App.relogio.agora() : modo === 'cronometro' ? App.cronometro.ecra() : App.temporizador.ecra();
        $('ei-nome').textContent = d.nome || '';
        $('ei-nome').hidden = !d.nome;
        const tempo = $('ei-tempo');
        if (tempo.textContent !== d.tempo) {
            tempo.textContent = d.tempo;
            tempo.style.fontSize = tamanho(d.tempo) + 'px';
        }
        const comBarra = modo === 'temporizador';
        $('ei-barra').hidden = !comBarra;
        if (comBarra) $('ei-progresso').style.width = (d.progresso * 100).toFixed(2) + '%';
        $('ei-baixo').textContent = d.baixo || '';
        $('ei-calar').hidden = !d.toca;
    }

    window.addEventListener('resize', function () {
        if (modo) $('ei-tempo').style.fontSize = tamanho($('ei-tempo').textContent) + 'px';
    });

    App.aCada(desenhar);
})();
