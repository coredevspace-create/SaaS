// Liste les éléments qui dépassent la largeur de la fenêtre (débogage mobile).
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [url, w = '375'] = process.argv.slice(2);
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: Number(w), height: 800 }, reducedMotion: 'reduce' });
if (process.env.COOKIES) await ctx.addCookies(JSON.parse(process.env.COOKIES));
const p = await ctx.newPage();
await p.goto(url, { waitUntil: 'load' });
await p.waitForTimeout(800);
const out = await p.evaluate(() => {
  const vw = window.innerWidth;
  return [...document.querySelectorAll('body *')]
    .filter((e) => e.getBoundingClientRect().right > vw + 1)
    .filter((e) => ![...e.children].some((c) => c.getBoundingClientRect().right > vw + 1))
    .slice(0, 8)
    .map((e) => `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 80)} → ${Math.round(e.getBoundingClientRect().right)}`);
});
console.log(out.join('\n') || 'aucun');
await b.close();
