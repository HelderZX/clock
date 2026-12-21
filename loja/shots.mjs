/*
  Imagens da ficha da loja: capturas do telemóvel (1080 × 1920) e a imagem larga (1024 × 500),
  a partir da app a correr aqui (python3 -m http.server). Nunca contra produção.

    node loja/shots.mjs http://localhost:8000 loja
*/
import { createRequire } from 'node:module';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [origin, out] = process.argv.slice(2);
if (!origin || !out || !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(origin)) {
  throw new Error('uso: shots.mjs <origem local, ex. http://localhost:8000> <pasta>');
}
const base = origin.replace(/\/$/, '') + '/';

const WORDS = {
  pt: { slogan: 'Temporizador, cronómetro e relógio.', sub: 'Som no fim, voltas marcadas e as horas noutras cidades.' },
};
const browser = await chromium.launch();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  for (const [lang, w] of Object.entries(WORDS)) {
    const folder = path.join(out, lang);
    await mkdir(folder, { recursive: true });

    const novo = async (escuro) => {
      const ctx = await browser.newContext({
        viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5, isMobile: true, hasTouch: true,
        reducedMotion: 'reduce', locale: 'pt-PT', timezoneId: 'Europe/Lisbon',
      });
      await ctx.addInitScript((e) => {
        if (sessionStorage.getItem('loja')) return;
        sessionStorage.setItem('loja', '1');
        localStorage.clear();
        localStorage.setItem('timer.tema', JSON.stringify(e ? 'escuro' : 'claro'));
        localStorage.setItem('timer.definicoes', JSON.stringify({ som: 'sino', volume: 0, aviso: false, separador: true, ligado: false, formato: '24' }));
        localStorage.setItem('timer.escolha', JSON.stringify({ ms: 1500000, nome: 'Estudar' }));
      }, escuro);
      return { ctx, page: await ctx.newPage() };
    };
    const abrir = async (page, hash, estado) => {
      await page.goto(base + '#' + hash, { waitUntil: 'load' });
      if (estado) {
        await page.evaluate((s) => Object.entries(s).forEach(([k, v]) => localStorage.setItem('timer.' + k, JSON.stringify(typeof v === 'function' ? v() : v))), estado);
        await page.reload({ waitUntil: 'load' });
      }
      await wait(500);
    };
    const shot = (page, nome) => page.screenshot({ path: path.join(folder, nome + '.png') });

    // 1. Temporizador a correr
    {
      const { ctx, page } = await novo(false);
      await page.goto(base + '#temporizador');
      await page.evaluate(() => localStorage.setItem('timer.temporizador', JSON.stringify({ estado: 'correr', duracao: 600000, base: 600000, fim: Date.now() + 435400, resta: 0, nome: 'Pausa para café', acabouEm: 0 })));
      await page.reload(); await wait(500);
      await shot(page, '1-temporizador');

      // 2. Escolher o tempo
      await page.evaluate(() => localStorage.removeItem('timer.temporizador'));
      await page.reload(); await wait(400);
      await shot(page, '2-escolher');

      // 3. Acabou, a tocar (o som está a zero). Um toque na página deixa o navegador tocar.
      await page.evaluate(() => localStorage.setItem('timer.temporizador', JSON.stringify({ estado: 'correr', duracao: 540000, base: 540000, fim: Date.now() + 2500, resta: 0, nome: 'Massa ao lume', acabouEm: 0 })));
      await page.reload(); await wait(300);
      await page.tap('.anel');
      await wait(2600 + 12000);
      await shot(page, '3-acabou');
      await ctx.close();
    }

    // 4. Cronómetro com voltas
    {
      const { ctx, page } = await novo(false);
      await page.goto(base + '#cronometro');
      await page.evaluate(() => {
        const voltas = [63650, 153700, 243100, 344870, 428890, 521070, 613420];
        localStorage.setItem('timer.cronometro', JSON.stringify({ aCorrer: true, inicio: Date.now() - 668000, acumulado: 0, voltas }));
      });
      await page.reload(); await wait(500);
      await shot(page, '4-cronometro');
      await ctx.close();
    }

    // 5. Relógio mundial
    {
      const { ctx, page } = await novo(false);
      await page.goto(base + '#relogio'); await wait(500);
      await shot(page, '5-relogio');
      await ctx.close();
    }

    // 6. Modo escuro a correr
    {
      const { ctx, page } = await novo(true);
      await page.goto(base + '#temporizador');
      await page.evaluate(() => localStorage.setItem('timer.temporizador', JSON.stringify({ estado: 'correr', duracao: 1500000, base: 1500000, fim: Date.now() + 1102400, resta: 0, nome: 'Estudar', acabouEm: 0 })));
      await page.reload(); await wait(500);
      await shot(page, '6-escuro');
      await ctx.close();
    }

    // Imagem larga
    const p2 = await browser.newPage({ viewport: { width: 1024, height: 500 } });
    const logo = (await readFile(new URL('../img/logo.svg', import.meta.url))).toString('base64');
    await p2.setContent(`<style>
      body{margin:0;height:500px;display:flex;align-items:center;justify-content:center;gap:56px;background:#92a1b9;font-family:Verdana,Geneva,Tahoma,sans-serif;color:#e3e8f0}
      img{width:250px;height:250px;border-radius:56px;box-shadow:0 0 0 9px #fff,0 30px 60px -20px rgba(26,25,50,.5)}
      .t{background:rgba(26,25,50,.94);border-radius:22px;padding:30px 36px;max-width:600px}
      b{display:block;font-size:84px;line-height:1;letter-spacing:-2px;color:#fff}b i{font-style:normal;color:#0cf1ff}
      span{display:block;margin-top:16px;font-size:30px;font-weight:700}small{display:block;margin-top:10px;font-size:20px;line-height:1.4;color:#c7cfdd}
    </style><img src="data:image/svg+xml;base64,${logo}"><div class="t"><b>Timer<i>.</i></b><span>${w.slogan}</span><small>${w.sub}</small></div>`);
    await p2.screenshot({ path: path.join(folder, 'imagem-larga.png') });
    await p2.close();
  }
} finally {
  await browser.close();
}
