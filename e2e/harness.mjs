import { readFileSync } from 'node:fs';
import http from 'node:http';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import pg from 'pg';
import { chromium } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = process.env.E2E_DIST ?? join(root, 'apps/mobile/dist');
const { dbPassword } = JSON.parse(readFileSync(join(root, 'supabase/.local-secrets.json'), 'utf8'));
const types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json' };

export async function sql(query, params) {
  const client = new pg.Client({ host: '127.0.0.1', port: 54322, user: 'supabase_admin', password: dbPassword, database: 'postgres' });
  await client.connect();
  try {
    return (await client.query(query, params)).rows;
  } finally {
    await client.end();
  }
}

/** The 6-digit code from the newest email to this address. */
export async function emailedCode(address, after = new Date(0)) {
  const inbox = 'http://127.0.0.1:54324/api/v1';
  for (let i = 0; i < 40; i += 1) {
    const { messages } = await (await fetch(`${inbox}/search?query=${encodeURIComponent(`to:"${address}"`)}`)).json();
    const newest = messages.find((message) => new Date(message.Created) >= after);
    if (newest) {
      const { Text } = await (await fetch(`${inbox}/message/${newest.ID}`)).json();
      const code = Text.match(/\b\d{6}\b/)?.[0];
      if (!code) throw new Error(`The email has no 6-digit code:\n${Text}`);
      return code;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`No email arrived for ${address}`);
}

export async function startApp() {
  const server = http.createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = join(dist, path);
    let body;
    try {
      body = readFileSync(file);
    } catch {
      file = join(dist, 'index.html');
      body = readFileSync(file);
    }
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(body);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch();
  const url = `http://127.0.0.1:${server.address().port}`;
  return {
    url,
    async open(path = '/') {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Berlin', locale: 'en-GB', deviceScaleFactor: process.env.E2E_SHOTS ? 2 : 1 });
      const page = await context.newPage();
      page.setDefaultTimeout(6_000);
      page.problems = [];
      page.on('pageerror', (error) => page.problems.push(String(error)));
      page.on('console', (message) => message.type() === 'error' && page.problems.push(message.text()));
      await page.goto(url + path);
      return page;
    },
    async stop() {
      await browser.close();
      server.close();
    },
  };
}

/** Saves a picture only when E2E_SHOTS names a folder. */
export async function shot(page, name) {
  if (process.env.E2E_SHOTS) await page.waitForTimeout(400).then(() => page.screenshot({ path: join(process.env.E2E_SHOTS, `${name}.png`), fullPage: true }));
}
