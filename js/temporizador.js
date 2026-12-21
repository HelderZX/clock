/* Temporizador: escolher, contar com anel, pausa, acabou com som e aviso. */
(function () {
    'use strict';

    const $ = (id) => document.getElementById(id);
    const PERIMETRO = 1256.64;
    const LIMITES = { h: 99, m: 59, s: 59 };

    const blocos = { escolher: $('t-escolher'), correr: $('t-correr'), acabou: $('t-acabou') };
    const campos = {};
    document.querySelectorAll('#t-escolher .passo').forEach(function (p) {
        campos[p.dataset.campo] = p.querySelector('.num');
    });
    const nome = $('t-nome');
    const botaoComecar = $('t-comecar');

    /* Estado guardado: sobrevive a recarregar a página */
    let t = Object.assign({ estado: 'escolher', duracao: 0, base: 0, fim: 0, resta: 0, nome: '', acabouEm: 0 },
        App.ler('temporizador', {}));
    let alarmeAgendado = null;

    function guardar() { App.guardar('temporizador', t); }

    /* ---------- Formatos ---------- */
    function relogio(ms) {
        const total = Math.max(0, Math.ceil(ms / 1000));
        const h = Math.floor(total / 3600);
        const m = Math.floor((total % 3600) / 60);
        const s = total % 60;
        return h ? h + ':' + App.dois(m) + ':' + App.dois(s) : App.dois(m) + ':' + App.dois(s);
    }

    function porExtenso(ms) {
        const total = Math.round(ms / 1000);
        const partes = [];
        const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
        if (h) partes.push(h + (h === 1 ? ' hora' : ' horas'));
        if (m) partes.push(m + (m === 1 ? ' minuto' : ' minutos'));
        if (s) partes.push(s + (s === 1 ? ' segundo' : ' segundos'));
        return partes.length > 1 ? partes.slice(0, -1).join(', ') + ' e ' + partes[partes.length - 1] : partes[0] || '';
    }

    function resta() {
        if (t.estado === 'correr') return Math.max(0, t.fim - Date.now());
        if (t.estado === 'pausa') return t.resta;
        return 0;
    }

    /* ---------- Escolher o tempo ---------- */
    function valorCampo(c) {
        return Math.min(parseInt(campos[c].value, 10) || 0, LIMITES[c]);
    }

    function escolhaMs() {
        return (valorCampo('h') * 3600 + valorCampo('m') * 60 + valorCampo('s')) * 1000;
    }

    function porEscolha(ms) {
        const total = Math.round(ms / 1000);
        campos.h.value = App.dois(Math.min(Math.floor(total / 3600), 99));
        campos.m.value = App.dois(Math.floor((total % 3600) / 60));
        campos.s.value = App.dois(total % 60);
        escolhaMudou();
    }

    function escolhaMudou() {
        const ms = escolhaMs();
        document.querySelectorAll('.pastilha').forEach(function (p) {
            p.setAttribute('aria-pressed', String(Number(p.dataset.segundos) * 1000 === ms));
        });
        botaoComecar.disabled = ms === 0;
        App.guardar('escolha', { ms: ms, nome: nome.value });
    }

    Object.keys(campos).forEach(function (c) {
        const campo = campos[c];
        campo.addEventListener('focus', () => campo.select());
        campo.addEventListener('input', function () {
            campo.value = campo.value.replace(/\D/g, '').slice(-2);
            escolhaMudou();
        });
        campo.addEventListener('blur', function () {
            campo.value = App.dois(valorCampo(c));
            escolhaMudou();
        });
        campo.addEventListener('keydown', function (e) {
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                e.preventDefault();
                mudar(c, e.key === 'ArrowUp' ? 1 : -1);
                campo.select();
            } else if (e.key === 'Enter') {
                e.preventDefault();
                campo.blur();
                comecarEscolha();
            }
        });
    });

    function mudar(c, passo) {
        const max = LIMITES[c] + 1;
        campos[c].value = App.dois((valorCampo(c) + passo + max) % max);
        escolhaMudou();
    }

    /* Setas: um toque muda um; manter carregado continua a mudar */
    document.querySelectorAll('#t-escolher .seta').forEach(function (b) {
        const c = b.closest('.passo').dataset.campo;
        const passo = Number(b.dataset.mudar);
        let espera = null, repete = null;
        const largar = function () { clearTimeout(espera); clearInterval(repete); };
        b.addEventListener('pointerdown', function (e) {
            if (e.button !== 0) return;
            espera = setTimeout(() => { repete = setInterval(() => mudar(c, passo), 90); }, 450);
        });
        ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, largar));
        b.addEventListener('click', () => mudar(c, passo));
    });

    document.querySelectorAll('.pastilha').forEach(function (p) {
        p.addEventListener('click', () => porEscolha(Number(p.dataset.segundos) * 1000));
    });

    nome.addEventListener('input', escolhaMudou);
    nome.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); comecarEscolha(); }
    });

    $('t-limpar').addEventListener('click', function () {
        nome.value = '';
        porEscolha(0);
        campos.m.focus();
    });

    /* ---------- Contar ---------- */
    function agendarFim() {
        clearTimeout(alarmeAgendado);
        if (t.estado === 'correr') alarmeAgendado = setTimeout(verificarFim, Math.max(0, t.fim - Date.now()) + 15);
    }

    function pedirAviso() {
        if (App.def.aviso && 'Notification' in window && Notification.permission === 'default') {
            Notification.requestPermission().then(() => App.emitir('aviso-permissao'));
        }
    }

    function comecar(duracao, base) {
        App.som.preparar();
        App.som.parar();
        t.estado = 'correr';
        t.duracao = duracao;
        t.base = base;
        t.fim = Date.now() + duracao;
        t.acabouEm = 0;
        guardar();
        agendarFim();
        mostrar(true);
    }

    function comecarEscolha() {
        const ms = escolhaMs();
        if (!ms) return;
        t.nome = nome.value.trim();
        pedirAviso();
        comecar(ms, ms);
    }

    function alternarPausa() {
        if (t.estado === 'correr') {
            t.resta = Math.max(0, t.fim - Date.now());
            t.estado = 'pausa';
        } else if (t.estado === 'pausa') {
            App.som.preparar();
            t.fim = Date.now() + t.resta;
            t.estado = 'correr';
        }
        guardar();
        agendarFim();
        mostrar(false);
    }

    function maisUmMinuto() {
        t.duracao += 60000;
        if (t.estado === 'correr') t.fim += 60000;
        else if (t.estado === 'pausa') t.resta += 60000;
        guardar();
        agendarFim();
        desenhar();
    }

    function parar() {
        t.estado = 'escolher';
        guardar();
        clearTimeout(alarmeAgendado);
        porEscolha(t.base);
        mostrar(true);
    }

    function verificarFim() {
        if (t.estado === 'correr' && Date.now() >= t.fim) terminar();
    }

    function terminar() {
        t.estado = 'acabou';
        t.acabouEm = t.fim;
        guardar();
        App.som.tocar();
        avisar();
        mostrar(true);
    }

    function avisar() {
        if (!App.def.aviso || !('Notification' in window) || Notification.permission !== 'granted') return;
        if (!document.hidden && document.hasFocus()) return;
        try {
            const n = new Notification('Acabou!', { body: resumo(), icon: 'img/apple-touch-icon.png', tag: 'timer' });
            n.onclick = function () { window.focus(); App.irPara('temporizador'); n.close(); };
        } catch (e) { /* alguns telemóveis só aceitam avisos por service worker */ }
    }

    function resumo() {
        const dur = porExtenso(t.duracao);
        return t.nome ? t.nome + ' · ' + dur : dur;
    }

    $('t-comecar').addEventListener('click', comecarEscolha);
    $('t-pausar').addEventListener('click', alternarPausa);
    $('t-recomecar').addEventListener('click', () => comecar(t.duracao, t.base));
    $('t-mais').addEventListener('click', maisUmMinuto);
    $('t-parar').addEventListener('click', parar);

    $('t-calar').addEventListener('click', function () {
        if (App.som.aTocar()) App.som.parar();
        else parar();
    });
    $('t-adiar').addEventListener('click', () => comecar(60000, t.base));
    $('t-repetir').addEventListener('click', () => comecar(t.base, t.base));
    App.on('som-parado', desenharCalar);

    function desenharCalar() {
        const toca = App.som.aTocar();
        const b = $('t-calar');
        b.querySelector('.rotulo').textContent = toca ? 'Parar o som' : 'Fechar';
        b.querySelector('use').setAttribute('href', toca ? '#i-parar' : '#i-fechar');
        b.classList.toggle('noite', toca);
        document.querySelector('.acabou').classList.toggle('toca', toca);
    }

    /* ---------- Desenhar ---------- */
    let estadoVisivel = null;

    function mostrar(animar) {
        const bloco = t.estado === 'pausa' ? 'correr' : t.estado;
        const mudou = bloco !== estadoVisivel;
        const focoDentro = document.getElementById('vista-temporizador').contains(document.activeElement) ||
            document.activeElement === document.body;
        Object.keys(blocos).forEach((k) => { blocos[k].hidden = k !== bloco; });
        if (mudou && animar && estadoVisivel) {
            blocos[bloco].classList.remove('desdobra');
            void blocos[bloco].offsetWidth;
            blocos[bloco].classList.add('desdobra');
        }
        estadoVisivel = bloco;

        const pausado = t.estado === 'pausa';
        $('t-correr').classList.toggle('pausado', pausado);
        $('t-recomecar').hidden = pausado;
        $('t-parar').hidden = !pausado;
        const pausar = $('t-pausar');
        pausar.querySelector('.rotulo').textContent = pausado ? 'Retomar' : 'Pausar';
        pausar.querySelector('use').setAttribute('href', pausado ? '#i-comecar' : '#i-pausar');
        $('t-dica-correr').textContent = pausado
            ? 'Espaço retoma · R recomeça · Esc para'
            : 'Espaço pausa · R recomeça · o tempo também aparece no separador do navegador';

        $('t-nome-correr').textContent = t.nome;
        $('t-nome-correr').hidden = !t.nome;
        $('t-resumo').textContent = resumo();
        desenharCalar();
        App.ecraLigado('temporizador', t.estado === 'correr');

        if (mudou && focoDentro && App.teclado && App.vista === 'temporizador') {
            const alvo = { escolher: botaoComecar, correr: pausar, acabou: $('t-calar') }[bloco];
            if (alvo && !alvo.disabled) alvo.focus({ preventScroll: true });
        }
        desenhar();
    }

    function desenhar() {
        const ms = resta();
        if (t.estado === 'correr' || t.estado === 'pausa') {
            const texto = relogio(ms);
            const tempo = $('t-tempo');
            if (tempo.textContent !== texto) tempo.textContent = texto;
            tempo.classList.toggle('longo', texto.length > 5);
            const fracao = t.duracao ? ms / t.duracao : 0;
            $('t-anel').style.strokeDashoffset = String(PERIMETRO * (1 - fracao));
            const fim = t.estado === 'correr' ? 'acaba às ' + App.horaCurta(luxon.DateTime.fromMillis(t.fim)) : 'Pausa';
            if ($('t-fim').textContent !== fim) $('t-fim').textContent = fim;
            App.titulo(t.estado === 'correr' ? texto + ' · ' + (t.nome || 'Temporizador') : 'Pausa · ' + texto);
        } else if (t.estado === 'acabou') {
            $('t-ha').textContent = 'há ' + relogio(Date.now() - t.acabouEm - 999);
            App.titulo('Acabou! · ' + (t.nome || 'Temporizador'));
        } else {
            App.titulo('');
        }
    }

    App.aCada(function () {
        verificarFim();
        desenhar();
    });

    App.on('definicoes', function (chave) {
        if (chave === 'separador' || chave === 'formato') desenhar();
        if (chave === 'ligado') App.ecraLigado('temporizador', t.estado === 'correr');
    });

    /* ---------- Teclado ---------- */
    App.teclas('temporizador', function (e) {
        const tecla = e.key.toLowerCase();
        if (t.estado === 'escolher') {
            if (tecla === 'enter' || tecla === ' ') { comecarEscolha(); return true; }
        } else if (t.estado === 'correr' || t.estado === 'pausa') {
            if (tecla === ' ') { alternarPausa(); return true; }
            if (tecla === 'r') { comecar(t.duracao, t.base); return true; }
            if (tecla === 'escape' && t.estado === 'pausa') { parar(); return true; }
        } else if (t.estado === 'acabou') {
            if (tecla === ' ' || tecla === 'escape') { $('t-calar').click(); return true; }
            if (tecla === 'r') { comecar(t.base, t.base); return true; }
        }
        return false;
    });

    /* ---------- Para o ecrã inteiro ---------- */
    App.temporizador = {
        ecra: function () {
            if (t.estado === 'acabou') {
                return { nome: t.nome, tempo: 'Acabou!', progresso: 0, baixo: 'há ' + relogio(Date.now() - t.acabouEm - 999), toca: App.som.aTocar() };
            }
            if (t.estado === 'escolher') {
                return { nome: nome.value.trim(), tempo: relogio(escolhaMs()), progresso: 1, baixo: 'Espaço começa' };
            }
            const ms = resta();
            return {
                nome: t.nome,
                tempo: relogio(ms),
                progresso: t.duracao ? ms / t.duracao : 0,
                baixo: t.estado === 'pausa' ? 'Pausa' : 'acaba às ' + App.horaCurta(luxon.DateTime.fromMillis(t.fim))
            };
        }
    };

    /* ---------- Arranque ---------- */
    const escolha = App.ler('escolha', { ms: 600000, nome: '' });
    nome.value = escolha.nome || '';
    porEscolha(t.estado === 'escolher' ? escolha.ms : t.base || escolha.ms);
    if (t.estado === 'correr' && Date.now() >= t.fim) {
        /* Acabou enquanto a página estava fechada: mostra o fim sem tocar */
        t.estado = 'acabou';
        t.acabouEm = t.fim;
        guardar();
    }
    agendarFim();
    mostrar(false);
})();
