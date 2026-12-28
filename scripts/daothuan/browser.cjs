'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');

async function main() {
  const output = process.argv[2];
  if (!output) throw new Error('Usage: node scripts/daothuan/browser.cjs sheet.png');
  const origin = 'http://127.0.0.1';
  const cwd = fs.realpathSync('.');
  const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp' };
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ serviceWorkers: 'block' });
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html>' });
      let file;
      try {
        const name = decodeURIComponent(url.pathname);
        const root = ['/src/', '/assets/web/jxchar/'].find(prefix => name.startsWith(prefix));
        if (!root || name.includes('\\') || name.split('/').includes('..')) return route.abort();
        file = fs.realpathSync(path.join(cwd, name));
        if (!file.startsWith(path.join(cwd, root)) || !fs.statSync(file).isFile()) return route.abort();
      } catch {
        return route.fulfill({ status: 404, body: 'Not found' });
      }
      return route.fulfill({ path: file, contentType: types[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    });
    await page.goto(origin + '/');
    const { count, png } = await page.evaluate(async () => {
      const { JxChar } = await import('/src/char/jx-char.js');
      const j = await JxChar.load('/assets/web/jxchar/');
      const tile = document.createElement('canvas');
      tile.width = tile.height = 180;
      const ctx = tile.getContext('2d', { willReadFrequently: true });
      const sheet = document.createElement('canvas');
      sheet.width = 1440;
      sheet.height = 2160;
      const grid = sheet.getContext('2d');
      grid.fillStyle = '#20242b';
      grid.fillRect(0, 0, sheet.width, sheet.height);
      const drawImage = ctx.drawImage.bind(ctx);
      let left, right;
      ctx.drawImage = (src, ...args) => {
        drawImage(src, ...args);
        if (src instanceof HTMLImageElement && /\.png(?:[?#]|$)/i.test(src.src)) {
          left ||= src.src.includes('_LW_');
          right ||= src.src.includes('_RW_');
        }
      };
      const poses = [['NormalStand1', 'NormalWalk', 'NormalRun', 'Attack1'], ['NormalStand1', 'NormalRun']];
      let count = 0, row = 0;
      for (const sex of ['m', 'f']) {
        for (const weapon of j.meta.nativeWeapons) {
          for (const horse of [0, 1]) {
            const look = j.look({ sex, weapon, horse });
            for (const act of poses[horse]) {
              const label = `${sex} weapon=${weapon} horse=${horse} act=${act}`;
              if (await j.ensure(look, act) !== true) throw new Error(`ensure failed: ${label}`);
              const n = j.frameCount(look, act);
              if (!Number.isInteger(n) || n < 1) throw new Error(`Invalid frame count ${n}: ${label}`);
              for (let dir = 0; dir < 8; dir++) {
                ctx.clearRect(0, 0, 180, 180);
                left = right = false;
                const drawn = j.draw(ctx, look, { act, dir, frame: Math.floor(n / 2), x: 90, y: 120, shadow: false });
                const pixels = ctx.getImageData(0, 0, 180, 180).data;
                const visible = pixels.some((value, i) => i % 4 === 3 && value > 0);
                if (!drawn || !left || !right || !visible) {
                  throw new Error(`${label} dir=${dir} drawn=${drawn} LW=${left} RW=${right} visible=${visible}`);
                }
                if (Number(weapon) === 211) grid.drawImage(tile, dir * 180, row * 180);
                count++;
              }
              if (Number(weapon) === 211) row++;
            }
          }
        }
      }
      if (row !== 12) throw new Error(`Expected 12 rows for weapon 211, got ${row}`);
      return { count, png: sheet.toDataURL('image/png').split(',')[1] };
    });
    fs.writeFileSync(output, Buffer.from(png, 'base64'));
    console.log(`Passed ${count} draws; sheet: ${output}`);
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
