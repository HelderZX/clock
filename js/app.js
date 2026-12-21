/* Núcleo: guardar, definições, tema, páginas, formatos, ecrã ligado e teclado. */
(function () {
    'use strict';

    const App = (window.App = {});
    const { DateTime } = luxon;

    /* ---------- Guardar neste navegador ---------- */
    App.ler = function (chave, omissao) {
        try {
            const valor = localStorage.getItem('timer.' + chave);
            return valor === null ? omissao : JSON.parse(valor);
        } catch (e) {
            return omissao;
        }
    };

    App.guardar = function (chave, valor) {
        try {
            if (valor === null || valor === undefined) localStorage.removeItem('timer.' + chave);
            else localStorage.setItem('timer.' + chave, JSON.stringify(valor));
        } catch (e) { /* sem espaço ou modo privado: segue sem guardar */ }
    };

    /* ---------- Avisos entre peças ---------- */
    const ouvintes = {};
    App.on = function (nome, fn) { (ouvintes[nome] = ouvintes[nome] || []).push(fn); };
    App.emitir = function (nome, dados) { (ouvintes[nome] || []).forEach((fn) => fn(dados)); };

    /* ---------- Definições ---------- */
    const OMISSAO = { som: 'sino', volume: 60, aviso: true, separador: true, ligado: false, formato: '24' };
    App.def = Object.assign({}, OMISSAO, App.ler('definicoes', {}));

    App.mudarDef = function (chave, valor) {
        App.def[chave] = valor;
        App.guardar('definicoes', App.def);
        App.emitir('definicoes', chave);
    };

    /* ---------- Tema ---------- */
    const html = document.documentElement;
    const botaoTema = document.getElementById('botao-tema');
    const corTema = document.querySelector('meta[name="theme-color"]');

    function aplicarTema(escuro) {
        html.classList.toggle('escuro', escuro);
        botaoTema.setAttribute('aria-checked', String(escuro));
        corTema.setAttribute('content', escuro ? '#1a1932' : '#c7cfdd');
    }

    aplicarTema(App.ler('tema', 'claro') === 'escuro');
    botaoTema.addEventListener('click', function () {
        const escuro = !html.classList.contains('escuro');
        aplicarTema(escuro);
        App.guardar('tema', escuro ? 'escuro' : 'claro');
    });

    /* ---------- Formatos ---------- */
    App.dois = (n) => String(n).padStart(2, '0');

    /* Hora curta (09:30 ou 9:30 PM), conforme a definição */
    App.horaCurta = function (dt) {
        return App.def.formato === '12' ? dt.toFormat('h:mm a') : dt.toFormat('HH:mm');
    };

    App.agora = () => DateTime.now().setLocale('pt-PT');

    /* ---------- Páginas ---------- */
    const ORDEM = ['relogio', 'temporizador', 'cronometro', 'definicoes'];
    const links = document.querySelectorAll('.abas a');
    const botaoDefinicoes = document.getElementById('botao-definicoes');
    App.vista = null;

    function vistaDoEndereco() {
        const nome = location.hash.replace('#', '');
        return ORDEM.includes(nome) ? nome : 'temporizador';
    }

    function mostrar(nome) {
        const anterior = App.vista;
        if (anterior === nome) return;
        ORDEM.forEach(function (v) {
            document.getElementById('vista-' + v).hidden = v !== nome;
        });
        const vista = document.getElementById('vista-' + nome);
        if (anterior) {
            vista.classList.remove('entra-frente', 'entra-tras');
            void vista.offsetWidth;
            vista.classList.add(ORDEM.indexOf(nome) > ORDEM.indexOf(anterior) ? 'entra-frente' : 'entra-tras');
        }
        links.forEach(function (a) {
            if (a.dataset.vista === nome) a.setAttribute('aria-current', 'page');
            else a.removeAttribute('aria-current');
        });
        if (nome === 'definicoes') botaoDefinicoes.setAttribute('aria-current', 'page');
        else botaoDefinicoes.removeAttribute('aria-current');
        document.querySelector('main').scrollTop = 0;
        App.vista = nome;
        App.emitir('vista', nome);
    }

    App.irPara = function (nome) {
        if (location.hash !== '#' + nome) location.hash = nome;
        else mostrar(nome);
    };

    App.iniciarPaginas = function () {
        window.addEventListener('hashchange', () => mostrar(vistaDoEndereco()));
        mostrar(vistaDoEndereco());
    };

    /* Passar o dedo para o lado troca entre Relógio, Temporizador e Cronómetro */
    const ABAS = ['relogio', 'temporizador', 'cronometro'];
    let toque = null;
    const main = document.querySelector('main');

    main.addEventListener('touchstart', function (e) {
        if (e.touches.length !== 1) { toque = null; return; }
        const alvo = e.target;
        if (alvo.closest('input, .voltas-rolo')) { toque = null; return; }
        toque = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
    }, { passive: true });

    main.addEventListener('touchend', function (e) {
        if (!toque) return;
        const dx = e.changedTouches[0].clientX - toque.x;
        const dy = e.changedTouches[0].clientY - toque.y;
        const rapido = Date.now() - toque.t < 600;
        toque = null;
        if (!rapido || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        const i = ABAS.indexOf(App.vista);
        if (i < 0) return;
        const j = dx < 0 ? i + 1 : i - 1;
        if (j >= 0 && j < ABAS.length) App.irPara(ABAS[j]);
    }, { passive: true });

    /* ---------- Título do separador ---------- */
    App.titulo = function (texto) {
        document.title = texto && App.def.separador ? texto : 'Timer';
    };

    /* ---------- Manter o ecrã ligado ---------- */
    const motivos = new Set();
    let tranca = null;

    async function acertarTranca() {
        const quer = App.def.ligado && motivos.size > 0 && document.visibilityState === 'visible';
        if (quer && !tranca && 'wakeLock' in navigator) {
            try {
                tranca = await navigator.wakeLock.request('screen');
                tranca.addEventListener('release', () => { tranca = null; });
            } catch (e) { tranca = null; }
        } else if (!quer && tranca) {
            tranca.release();
            tranca = null;
        }
    }

    App.ecraLigado = function (motivo, ativo) {
        if (ativo) motivos.add(motivo);
        else motivos.delete(motivo);
        acertarTranca();
    };
    document.addEventListener('visibilitychange', acertarTranca);
    App.on('definicoes', (chave) => { if (chave === 'ligado') acertarTranca(); });

    /* ---------- Teclado ---------- */
    /* Só se move o foco sozinho para quem está a usar o teclado */
    App.teclado = false;
    document.addEventListener('keydown', () => { App.teclado = true; }, true);
    document.addEventListener('pointerdown', () => { App.teclado = false; }, true);

    const teclas = {};
    App.teclas = function (vista, fn) { teclas[vista] = fn; };

    document.addEventListener('keydown', function (e) {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (document.querySelector('dialog[open]')) return;
        const alvo = e.target;
        if (alvo.closest && alvo.closest('input, textarea, select, [contenteditable]')) return;
        /* Num botão com foco, Espaço e Enter carregam nesse botão */
        if (alvo.closest && ((e.key === ' ' && alvo.closest('button')) || (e.key === 'Enter' && alvo.closest('button, a')))) return;
        const vista = (App.emEcraInteiro && App.emEcraInteiro()) || App.vista;
        const fn = teclas[vista];
        if (fn && fn(e) === true) e.preventDefault();
    });

    /* ---------- Ciclo de desenho ---------- */
    const passos = [];
    App.aCada = function (fn) { passos.push(fn); };
    function ciclo() {
        passos.forEach((fn) => fn());
        requestAnimationFrame(ciclo);
    }
    App.iniciarCiclo = function () {
        requestAnimationFrame(ciclo);
        /* Com o separador escondido o navegador para o ciclo; isto mantém o título e o fim do tempo em dia */
        setInterval(function () { if (document.hidden) passos.forEach((fn) => fn()); }, 1000);
    };
})();
