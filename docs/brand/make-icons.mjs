// Renders the app icon set from docs/brand/glyph.svg with Edge.
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';

const [glyphPath, outDir] = process.argv.slice(2);
const glyph = fs.readFileSync(glyphPath, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
const bg = `<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#E4EFFE"/><stop offset="1" stop-color="#C9DEFB"/></linearGradient></defs>`;
const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">${bg}${body}</svg>`;
const scaled = (s, g = glyph) => `<g transform="translate(512 512) scale(${s}) translate(-532 -510)">${g}</g>`;

const mono = `
<mask id="m"><rect width="1024" height="1024" fill="#fff"/>
  <rect x="392" y="262" width="240" height="34" rx="17"/><rect x="334" y="326" width="356" height="214" rx="40"/>
  <circle cx="384" cy="630" r="34"/><circle cx="640" cy="630" r="34"/><rect x="456" y="614" width="112" height="32" rx="16"/>
  <circle cx="724" cy="250" r="104"/></mask>
<g mask="url(#m)"><rect x="338" y="700" width="96" height="104" rx="30"/><rect x="590" y="700" width="96" height="104" rx="30"/>
  <rect x="282" y="226" width="460" height="520" rx="96"/></g>
<path d="M674 300 C670 226 712 192 780 194 C784 262 748 302 674 300 Z"/>`;

const files = {
  'icon.png': [1024, svg(`<rect width="1024" height="1024" fill="url(#bg)"/>${scaled(1.0)}`)],
  'android-icon-background.png': [1024, svg(`<rect width="1024" height="1024" fill="url(#bg)"/>`)],
  'android-icon-foreground.png': [1024, svg(scaled(0.62))],
  'android-icon-monochrome.png': [1024, svg(scaled(0.62, mono))],
  'splash-icon.png': [512, svg(`<rect width="1024" height="1024" rx="232" fill="url(#bg)"/>${scaled(0.98)}`)],
  'favicon.png': [64, svg(`<rect width="1024" height="1024" rx="232" fill="url(#bg)"/>${scaled(1.08)}`)],
};

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  headless: true,
});
try {
  const page = await browser.newPage();
  for (const [name, [size, markup]] of Object.entries(files)) {
    await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
    await page.setContent(`<html><body style="margin:0;background:transparent">${markup.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
    await page.screenshot({ path: `${outDir}/${name}`, omitBackground: true });
    console.log(name, size);
  }
} finally {
  await browser.close();
}
