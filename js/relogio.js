/* Relógio mundial: hora daqui, cidades guardadas e a janela para juntar cidades. */
(function () {
    'use strict';

    const { DateTime, IANAZone } = luxon;
    const $ = (id) => document.getElementById(id);

    const catalogo = App.CIDADES.filter((c) => IANAZone.isValidZone(c.zona));
    const porId = Object.fromEntries(catalogo.map((c) => [c.id, c]));
    const OMISSAO = ['São Paulo', 'São Tomé', 'Paris', 'Tóquio', 'Nova Iorque', 'Maputo']
        .map((n) => catalogo.find((c) => c.nome === n).id);

    let guardadas = App.ler('cidades', OMISSAO).filter((id) => porId[id]);

    const zonaLocal = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const cidadeLocal = (catalogo.find((c) => c.zona === zonaLocal) || {}).nome ||
        zonaLocal.split('/').pop().replace(/_/g, ' ');

    const lista = $('cidades-lista');
    let ultimoMinuto = null;

    /* "+1 h", "−3 h", "+5 h 30" ou "igual" */
    function diferenca(zona, agora) {
        const min = agora.setZone(zona).offset - agora.offset;
        if (min === 0) return 'igual';
        const sinal = min > 0 ? '+' : '−';
        const h = Math.floor(Math.abs(min) / 60);
        const m = Math.abs(min) % 60;
        return sinal + h + ' h' + (m ? ' ' + App.dois(m) : '');
    }

    function semAcentos(t) {
        return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    }

    /* ---------- Cartões das cidades ---------- */
    function desenharCidades(novaId) {
        const agora = App.agora();
        lista.innerHTML = '';
        guardadas.forEach(function (id) {
            const c = porId[id];
            const li = document.createElement('li');
            li.className = 'cidade' + (id === novaId ? ' nova' : '');
            li.dataset.id = id;
            li.innerHTML =
                '<button type="button" class="remover"><svg width="16" height="16"><use href="#i-fechar"/></svg></button>' +
                '<p class="cidade-hora num"></p><p class="cidade-nome"></p>';
            li.querySelector('.remover').setAttribute('aria-label', 'Tirar ' + c.nome);
            lista.appendChild(li);
        });
        $('cidades-vazio').hidden = guardadas.length > 0;
        atualizarCidades(agora);
    }

    function atualizarCidades(agora) {
        lista.querySelectorAll('.cidade').forEach(function (li) {
            const c = porId[li.dataset.id];
            li.querySelector('.cidade-hora').textContent = App.horaCurta(agora.setZone(c.zona));
            const nome = li.querySelector('.cidade-nome');
            nome.textContent = c.nome + ' ';
            const dif = document.createElement('span');
            dif.textContent = '· ' + diferenca(c.zona, agora);
            nome.appendChild(dif);
        });
    }

    lista.addEventListener('click', function (e) {
        const botao = e.target.closest('.remover');
        if (!botao) return;
        const li = botao.closest('.cidade');
        const id = li.dataset.id;
        const seguinte = li.nextElementSibling || li.previousElementSibling;
        guardadas = guardadas.filter((x) => x !== id);
        App.guardar('cidades', guardadas);
        const acabar = function () {
            li.remove();
            $('cidades-vazio').hidden = guardadas.length > 0;
            if (seguinte && seguinte.isConnected) seguinte.querySelector('.remover').focus();
            else $(window.innerWidth > 760 ? 'abrir-cidade' : 'abrir-cidade-telemovel').focus();
        };
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) acabar();
        else {
            li.classList.add('sai');
            li.addEventListener('animationend', acabar, { once: true });
        }
    });

    /* ---------- Hora daqui ---------- */
    function desenharCabeca(agora) {
        const doze = App.def.formato === '12';
        $('relogio-cidade').textContent = cidadeLocal;
        $('relogio-hm').textContent = agora.toFormat(doze ? 'h:mm' : 'HH:mm');
        $('relogio-s').textContent = ':' + agora.toFormat('ss');
        $('relogio-ampm').textContent = doze ? agora.toFormat('a') : '';
        const dia = agora.toFormat('cccc');
        $('relogio-dia').textContent = dia;
        $('relogio-datacompleta').textContent = agora.toFormat('d LLL yyyy').replace('.', '');
        $('relogio-linha').textContent = cidadeLocal + ' · ' + dia + ', ' + agora.toFormat('d LLL').replace('.', '');
    }

    App.relogio = {
        /* Para o ecrã inteiro */
        agora: function () {
            const agora = App.agora();
            const doze = App.def.formato === '12';
            return {
                nome: 'Horas em ' + cidadeLocal,
                tempo: agora.toFormat(doze ? 'h:mm:ss' : 'HH:mm:ss'),
                baixo: agora.toFormat('cccc, d LLL yyyy').replace('.', '') + (doze ? ' · ' + agora.toFormat('a') : '')
            };
        }
    };

    App.aCada(function () {
        if (App.vista !== 'relogio') return;
        const agora = App.agora();
        desenharCabeca(agora);
        const minuto = agora.toFormat('yyyyMMddHHmm');
        if (minuto !== ultimoMinuto) {
            ultimoMinuto = minuto;
            atualizarCidades(agora);
        }
    });

    App.on('definicoes', function (chave) {
        if (chave === 'formato') ultimoMinuto = null;
    });

    /* ---------- Janela adicionar cidade ---------- */
    const dialogo = $('dialogo-cidade');
    const campo = $('procurar-cidade');
    const sugestoes = $('sugestoes-cidade');
    const POPULARES = ['Londres', 'Madrid', 'Rio de Janeiro', 'Luanda', 'Berlim', 'Nova Deli', 'Sydney', 'Praia'];
    let resultados = [];
    let ativo = 0;
    let quemAbriu = null;

    function procurar(texto) {
        const q = semAcentos(texto.trim());
        const livres = catalogo.filter((c) => !guardadas.includes(c.id) && !(c.zona === zonaLocal && c.nome === cidadeLocal));
        if (!q) {
            return POPULARES.map((n) => livres.find((c) => c.nome === n)).filter(Boolean).slice(0, 6);
        }
        const comeca = [], contem = [], pais = [];
        livres.forEach(function (c) {
            const n = semAcentos(c.nome);
            if (n.startsWith(q)) comeca.push(c);
            else if (n.includes(q)) contem.push(c);
            else if (semAcentos(c.pais).startsWith(q)) pais.push(c);
        });
        return comeca.concat(contem, pais).slice(0, 6);
    }

    function desenharSugestoes() {
        resultados = procurar(campo.value);
        ativo = Math.min(ativo, Math.max(resultados.length - 1, 0));
        const agora = App.agora();
        sugestoes.innerHTML = '';
        resultados.forEach(function (c, i) {
            const li = document.createElement('li');
            li.setAttribute('role', 'presentation');
            const b = document.createElement('button');
            b.type = 'button';
            b.id = 'sugestao-' + i;
            b.setAttribute('role', 'option');
            b.setAttribute('aria-selected', String(i === ativo));
            b.tabIndex = -1;
            const nome = document.createElement('span');
            nome.textContent = c.nome + ', ' + c.pais;
            const dif = document.createElement('span');
            dif.className = 'dif';
            dif.textContent = App.horaCurta(agora.setZone(c.zona)) + ' · ' + diferenca(c.zona, agora);
            b.append(nome, dif);
            b.addEventListener('click', () => juntar(c));
            li.appendChild(b);
            sugestoes.appendChild(li);
        });
        $('sugestoes-vazio').hidden = resultados.length > 0;
        if (resultados.length) campo.setAttribute('aria-activedescendant', 'sugestao-' + ativo);
        else campo.removeAttribute('aria-activedescendant');
    }

    function marcar(i) {
        ativo = i;
        sugestoes.querySelectorAll('[role="option"]').forEach(function (b, j) {
            b.setAttribute('aria-selected', String(j === i));
            if (j === i) b.scrollIntoView({ block: 'nearest' });
        });
        campo.setAttribute('aria-activedescendant', 'sugestao-' + i);
    }

    function juntar(c) {
        guardadas.push(c.id);
        App.guardar('cidades', guardadas);
        desenharCidades(c.id);
        fechar();
    }

    function abrir(e) {
        quemAbriu = e && e.currentTarget;
        campo.value = '';
        ativo = 0;
        dialogo.classList.remove('fecha');
        dialogo.style.transform = '';
        desenharSugestoes();
        dialogo.showModal();
        campo.focus();
    }

    function fechar(jaAnimado) {
        if (!dialogo.open || dialogo.classList.contains('fecha')) return;
        const terminar = function () {
            dialogo.classList.remove('fecha', 'volta');
            dialogo.style.transform = '';
            dialogo.close();
            if (quemAbriu && quemAbriu.offsetParent) quemAbriu.focus();
        };
        if (jaAnimado === true || matchMedia('(prefers-reduced-motion: reduce)').matches) return terminar();
        dialogo.classList.add('fecha');
        dialogo.addEventListener('animationend', terminar, { once: true });
    }

    $('abrir-cidade').addEventListener('click', abrir);
    $('abrir-cidade-telemovel').addEventListener('click', abrir);
    $('fechar-cidade').addEventListener('click', () => fechar());
    dialogo.addEventListener('cancel', function (e) { e.preventDefault(); fechar(); });
    dialogo.addEventListener('click', function (e) {
        if (e.target !== dialogo) return;
        const r = dialogo.getBoundingClientRect();
        const dentro = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
        if (!dentro) fechar();
    });

    campo.addEventListener('input', function () { ativo = 0; desenharSugestoes(); });
    campo.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown' && resultados.length) { e.preventDefault(); marcar((ativo + 1) % resultados.length); }
        else if (e.key === 'ArrowUp' && resultados.length) { e.preventDefault(); marcar((ativo - 1 + resultados.length) % resultados.length); }
        else if (e.key === 'Enter' && resultados[ativo]) { e.preventDefault(); juntar(resultados[ativo]); }
    });

    /* Arrastar a folha para baixo fecha-a (telemóvel) */
    let arrasto = null;
    dialogo.addEventListener('touchstart', function (e) {
        if (window.innerWidth > 760 || e.touches.length !== 1) return;
        if (!e.target.closest('.puxador, .dialogo-topo')) return;
        arrasto = { y: e.touches[0].clientY, t: Date.now(), dy: 0 };
        dialogo.classList.add('arrasta');
        dialogo.classList.remove('volta');
    }, { passive: true });

    dialogo.addEventListener('touchmove', function (e) {
        if (!arrasto) return;
        arrasto.dy = Math.max(0, e.touches[0].clientY - arrasto.y);
        dialogo.style.transform = 'translateY(' + arrasto.dy + 'px)';
    }, { passive: true });

    dialogo.addEventListener('touchend', function () {
        if (!arrasto) return;
        const { dy, t } = arrasto;
        arrasto = null;
        dialogo.classList.remove('arrasta');
        const rapido = dy / Math.max(Date.now() - t, 1) > 0.5;
        if (dy > 110 || (rapido && dy > 30)) {
            /* Acaba de descer a partir de onde o dedo a deixou */
            dialogo.classList.add('volta');
            dialogo.style.transform = 'translateY(100%)';
            setTimeout(() => fechar(true), 240);
        } else {
            dialogo.classList.add('volta');
            dialogo.style.transform = '';
        }
    });

    desenharCidades();
})();
