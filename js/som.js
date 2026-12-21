/* Som do fim, feito com Web Audio (sem ficheiros). */
(function () {
    'use strict';

    let ctx = null;
    let mestre = null;
    let repeticao = null;
    let limite = null;

    /* Tem de ser chamado num clique, para o navegador deixar tocar mais tarde */
    function preparar() {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        /* Sem um toque na página o navegador não deixa tocar: nem tenta */
        if (!ctx && navigator.userActivation && !navigator.userActivation.hasBeenActive) return null;
        if (!ctx) {
            ctx = new Ctx();
            mestre = ctx.createGain();
            mestre.connect(ctx.destination);
        }
        if (ctx.state === 'suspended') ctx.resume();
        return ctx;
    }

    function volume() {
        const v = App.def.volume / 100;
        return v * v * 0.8;
    }

    /* Sino: parciais de sino a desvanecer */
    function sino(t) {
        [[880, 1], [1760, 0.45], [2430, 0.25], [4750, 0.12]].forEach(function ([f, a]) {
            const o = ctx.createOscillator();
            const g = ctx.createGain();
            o.type = 'sine';
            o.frequency.value = f;
            g.gain.setValueAtTime(0.0001, t);
            g.gain.exponentialRampToValueAtTime(a, t + 0.01);
            g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
            o.connect(g).connect(mestre);
            o.start(t);
            o.stop(t + 2.3);
        });
    }

    /* Alarme: quatro bipes curtos */
    function alarme(t) {
        for (let i = 0; i < 4; i++) {
            const o = ctx.createOscillator();
            const g = ctx.createGain();
            const ti = t + i * 0.16;
            o.type = 'square';
            o.frequency.value = 1050;
            g.gain.setValueAtTime(0.0001, ti);
            g.gain.exponentialRampToValueAtTime(0.35, ti + 0.01);
            g.gain.setValueAtTime(0.35, ti + 0.09);
            g.gain.exponentialRampToValueAtTime(0.0001, ti + 0.11);
            o.connect(g).connect(mestre);
            o.start(ti);
            o.stop(ti + 0.12);
        }
    }

    function tocarUma(tipo) {
        if (!preparar()) return;
        mestre.gain.cancelScheduledValues(ctx.currentTime);
        mestre.gain.setValueAtTime(volume(), ctx.currentTime);
        const t = ctx.currentTime + 0.02;
        if (tipo === 'sino') { sino(t); sino(t + 0.45); }
        else if (tipo === 'alarme') alarme(t);
    }

    App.som = {
        preparar: preparar,

        /* Toca até alguém parar, no máximo dois minutos */
        tocar: function () {
            this.parar();
            const tipo = App.def.som;
            if (tipo === 'nenhum' || !preparar()) return;
            tocarUma(tipo);
            repeticao = setInterval(() => tocarUma(tipo), tipo === 'sino' ? 2600 : 1000);
            limite = setTimeout(() => this.parar(), 120000);
        },

        parar: function () {
            clearInterval(repeticao);
            clearTimeout(limite);
            repeticao = limite = null;
            if (mestre && ctx) {
                const t = ctx.currentTime;
                mestre.gain.cancelScheduledValues(t);
                mestre.gain.setValueAtTime(mestre.gain.value, t);
                mestre.gain.linearRampToValueAtTime(0, t + 0.05);
            }
            App.emitir('som-parado');
        },

        aTocar: function () { return repeticao !== null; },

        /* Amostra ao mudar o som ou o volume nas definições */
        amostra: function () {
            if (App.def.som === 'nenhum' || this.aTocar()) return;
            tocarUma(App.def.som);
        }
    };
})();
