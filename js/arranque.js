/* Definições (ligar os controlos) e arranque da app. */
(function () {
    'use strict';

    const $ = (id) => document.getElementById(id);

    function segmentos(id, chave, depois) {
        const grupo = $(id);
        const desenhar = function () {
            grupo.querySelectorAll('button').forEach(function (b) {
                b.setAttribute('aria-pressed', String(b.dataset.valor === App.def[chave]));
            });
        };
        grupo.addEventListener('click', function (e) {
            const b = e.target.closest('button');
            if (!b) return;
            App.mudarDef(chave, b.dataset.valor);
            desenhar();
            if (depois) depois();
        });
        desenhar();
    }

    function alavanca(id, chave, depois) {
        const b = $(id);
        const desenhar = () => b.setAttribute('aria-checked', String(!!App.def[chave]));
        b.addEventListener('click', function () {
            App.mudarDef(chave, !App.def[chave]);
            desenhar();
            if (depois) depois();
        });
        desenhar();
    }

    segmentos('d-som', 'som', () => App.som.amostra());
    segmentos('d-formato', 'formato');

    const volume = $('d-volume');
    const encher = () => volume.style.setProperty('--cheio', volume.value + '%');
    volume.value = App.def.volume;
    encher();
    volume.addEventListener('input', function () {
        App.mudarDef('volume', Number(volume.value));
        encher();
    });
    volume.addEventListener('change', () => App.som.amostra());

    function notaAviso() {
        const nota = $('d-aviso-nota');
        if (!('Notification' in window)) {
            nota.textContent = 'Este navegador não mostra avisos.';
            nota.hidden = !App.def.aviso;
        } else if (Notification.permission === 'denied') {
            nota.textContent = 'O navegador bloqueou os avisos deste site.';
            nota.hidden = !App.def.aviso;
        } else {
            nota.hidden = true;
        }
    }

    alavanca('d-aviso', 'aviso', function () {
        if (App.def.aviso && 'Notification' in window && Notification.permission === 'default') {
            Notification.requestPermission().then(notaAviso);
        }
        notaAviso();
    });
    alavanca('d-separador', 'separador');
    alavanca('d-ligado', 'ligado');
    App.on('aviso-permissao', notaAviso);
    notaAviso();

    App.iniciarPaginas();
    App.iniciarCiclo();
})();
