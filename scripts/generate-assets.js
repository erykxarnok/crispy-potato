/**
 * Renders doFirst's brand assets from SVG using Playwright's Chromium.
 * Usage: node scripts/generate-assets.js
 */
const path = require('path');
const { chromium } = require('playwright');

const OUT = path.join(__dirname, '..', 'assets', 'images');
const EMBER = '#CF4A22';
const EMBER_DARK = '#FF6B3D';

/** The doFirst mark: a focus ring whose gap lets the check break out at top-right. */
function mark({ size, color, scale = 1 }) {
  const c = size / 2;
  const s = size * scale;
  const r = s * 0.27;
  const w = s * 0.062;
  const circ = 2 * Math.PI * r;
  const arc = circ * 0.8;
  // Gap centred at -42 degrees (top-right), arc drawn clockwise from the gap's end.
  const rotation = -42 + 36;
  const vx = c - s * 0.045;
  const vy = c + s * 0.1;
  return `
    <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${color}" stroke-width="${w}"
      stroke-linecap="round" stroke-dasharray="${arc} ${circ}" transform="rotate(${rotation} ${c} ${c})"/>
    <path d="M ${vx - s * 0.105} ${vy - s * 0.105} L ${vx} ${vy} L ${c + s * 0.235} ${c - s * 0.215}" fill="none"
      stroke="${color}" stroke-width="${w * 1.1}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function svg(size, body, background) {
  const bg = background
    ? `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
         <stop offset="0" stop-color="#DB5529"/><stop offset="1" stop-color="#C2421C"/></linearGradient></defs>
       <rect width="${size}" height="${size}" fill="url(#g)"/>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${bg}${body}</svg>`;
}

const assets = [
  { file: 'icon.png', size: 1024, svg: svg(1024, mark({ size: 1024, color: '#FFFFFF' }), true) },
  { file: 'favicon.png', size: 64, svg: svg(64, mark({ size: 64, color: '#FFFFFF', scale: 1.15 }), true) },
  { file: 'android-icon-foreground.png', size: 1024, svg: svg(1024, mark({ size: 1024, color: '#FFFFFF', scale: 0.82 })) },
  { file: 'android-icon-monochrome.png', size: 1024, svg: svg(1024, mark({ size: 1024, color: '#FFFFFF', scale: 0.82 })) },
  { file: 'splash-icon.png', size: 512, svg: svg(512, mark({ size: 512, color: EMBER, scale: 1.5 })) },
  { file: 'splash-icon-dark.png', size: 512, svg: svg(512, mark({ size: 512, color: EMBER_DARK, scale: 1.5 })) },
  { file: 'notification-icon.png', size: 96, svg: svg(96, mark({ size: 96, color: '#FFFFFF', scale: 1.4 })) },
];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const asset of assets) {
    await page.setViewportSize({ width: asset.size, height: asset.size });
    await page.setContent(`<html><body style="margin:0;background:transparent">${asset.svg}</body></html>`);
    await page.locator('svg').screenshot({ path: path.join(OUT, asset.file), omitBackground: true });
    console.log('wrote', asset.file);
  }
  await browser.close();
})();
