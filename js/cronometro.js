/* Cronómetro com voltas, a mais rápida e a mais lenta. */
(function () {
    'use strict';

    const $ = (id) => document.getElementById(id);
    let c = Object.assign({ aCorrer: false, inicio: 0, acumulado: 0, voltas: [] }, App.ler('cronometro', {}));

    function guardar() { App.guardar('cronometro', c); }

    function decorrido() {
        return c.acumulado + (c.aCorrer ? Date.now() - c.inicio : 0);
    }

    /* 10:13 e ,42 em separado (o mostrador grande usa minutos com dois dígitos) */
    function partes(ms, minutosComDois) {
        const cent = Math.floor(ms / 10) % 100;
        const total = Math.floor(ms / 1000);
        const h = Math.floor(total / 3600);
        const m = Math.floor((total % 3600) / 60);
        const s = total % 60;
        const mm = h || minutosComDois ? App.dois(m) : String(m);
        return { principal: (h ? h + ':' : '') + mm + ':' + App.dois(s), cent: ',' + App.dois(cent) };
    }

    function curto(ms) {
        const p = partes(ms, false);
        return p.principal + p.cent;
    }

    /* ---------- Ações ---------- */
    function alternar() {
        if (c.aCorrer) {
            c.acumulado = decorrido();
            c.aCorrer = false;
        } else {
            c.inicio = Date.now();
            c.aCorrer = true;
        }
        guardar();
        desenharBotoes();
    }

    function marcarVolta() {
        if (!c.aCorrer) return;
        c.voltas.push(decorrido());
        guardar();
        desenharVoltas(true);
        desenharTempo();
    }

    function zerar() {
        c = { aCorrer: false, inicio: 0, acumulado: 0, voltas: [] };
        guardar();
        desenharVoltas(false);
        desenharBotoes();
        $('c-alternar').focus({ preventScroll: true });
    }

    $('c-alternar').addEventListener('click', alternar);
    $('c-marcar').addEventListener('click', marcarVolta);
    $('c-zerar').addEventListener('click', zerar);

    $('c-copiar').addEventListener('click', async function () {
        const linhas = ['Volta\tTempo\tTotal'].concat(c.voltas.map(function (total, i) {
            return (i + 1) + '\t' + curto(total - (c.voltas[i - 1] || 0)) + '\t' + curto(total);
        }));
        const texto = linhas.join('\n');
        let feito = false;
        try {
            await navigator.clipboard.writeText(texto);
            feito = true;
        } catch (e) {
            const area = document.createElement('textarea');
            area.value = texto;
            area.style.position = 'fixed';
            area.style.opacity = '0';
            document.body.appendChild(area);
            area.select();
            try { feito = document.execCommand('copy'); } catch (e2) { feito = false; }
            area.remove();
        }
        const rotulo = this.querySelector('.rotulo');
        rotulo.textContent = feito ? 'Copiado' : 'Não deu para copiar';
        clearTimeout(this._volta);
        this._volta = setTimeout(() => { rotulo.textContent = 'Copiar voltas'; }, 1800);
    });

    /* ---------- Desenhar ---------- */
    function desenharBotoes() {
        const tempo = decorrido();
        const alternarBotao = $('c-alternar');
        const rotulo = c.aCorrer ? 'Pausar' : tempo > 0 ? 'Retomar' : 'Começar';
        alternarBotao.querySelector('.rotulo').textContent = rotulo;
        alternarBotao.querySelector('use').setAttribute('href', c.aCorrer ? '#i-pausar' : '#i-comecar');
        $('c-marcar').disabled = !c.aCorrer;
        $('c-zerar').disabled = !c.aCorrer && tempo === 0;
        $('c-dica-espaco').textContent = c.aCorrer ? 'pausa' : tempo > 0 ? 'retoma' : 'começa';
        App.ecraLigado('cronometro', c.aCorrer);
    }

    function desenharVoltas(nova) {
        const corpo = $('c-voltas');
        const duracoes = c.voltas.map((total, i) => total - (c.voltas[i - 1] || 0));
        let rapida = -1, lenta = -1;
        if (duracoes.length >= 2) {
            const min = Math.min.apply(null, duracoes), max = Math.max.apply(null, duracoes);
            if (min !== max) {
                rapida = duracoes.indexOf(min);
                lenta = duracoes.indexOf(max);
            }
        }
        corpo.innerHTML = '';
        for (let i = c.voltas.length - 1; i >= 0; i--) {
            const tr = document.createElement('tr');
            if (nova && i === c.voltas.length - 1) tr.className = 'nova';
            const nota = i === rapida ? 'mais rápida' : i === lenta ? 'mais lenta' : '';
            [String(i + 1), curto(duracoes[i]), curto(c.voltas[i]), nota].forEach(function (texto, k) {
                const td = document.createElement('td');
                td.textContent = texto;
                if (k === 3) td.className = 'nota';
                tr.appendChild(td);
            });
            corpo.appendChild(tr);
        }
        $('c-vazio').hidden = c.voltas.length > 0;
        $('c-copiar').hidden = c.voltas.length === 0;
    }

    function desenharTempo() {
        const tempo = decorrido();
        const p = partes(tempo, true);
        const principal = $('c-principal');
        if (principal.textContent !== p.principal) principal.textContent = p.principal;
        $('c-cent').textContent = p.cent;
        const ultima = c.voltas[c.voltas.length - 1] || 0;
        $('c-volta').textContent = 'volta ' + (c.voltas.length + 1) + ' · ' + curto(tempo - ultima);
    }

    App.aCada(function () {
        if (App.vista === 'cronometro' || (App.emEcraInteiro && App.emEcraInteiro() === 'cronometro')) desenharTempo();
    });

    App.on('definicoes', function (chave) {
        if (chave === 'ligado') App.ecraLigado('cronometro', c.aCorrer);
    });

    /* ---------- Teclado ---------- */
    App.teclas('cronometro', function (e) {
        const tecla = e.key.toLowerCase();
        if (tecla === ' ') { alternar(); return true; }
        if (tecla === 'v') { marcarVolta(); return true; }
        return false;
    });

    App.cronometro = {
        ecra: function () {
            const tempo = decorrido();
            const p = partes(tempo, true);
            const ultima = c.voltas[c.voltas.length - 1] || 0;
            return {
                nome: 'Cronómetro',
                tempo: p.principal + p.cent,
                baixo: 'volta ' + (c.voltas.length + 1) + ' · ' + curto(tempo - ultima)
            };
        }
    };

    desenharVoltas(false);
    desenharBotoes();
    desenharTempo();
})();
