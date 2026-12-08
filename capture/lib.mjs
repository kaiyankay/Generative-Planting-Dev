// Shared capture helpers: a pinned product snapshot served locally, the system Chrome driven by Playwright,
// a fresh isolated profile per run (no existing project state is read or overwritten).
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const PORT = Number(process.env.PI_PORT || 8823);
export const BASE = `http://127.0.0.1:${PORT}/`;

export async function serveProduct() {
  const p = spawn('python3', ['-I', '-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '--directory', join(ROOT, 'product')], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { const r = await fetch(BASE + 'index.html'); if (r.ok) return p; } catch {} await new Promise((r) => setTimeout(r, 200)); }
  p.kill(); throw new Error('product server did not start');
}

export async function openBrowser({ width = 1920, height = 1080, scale = 2, video = null } = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'pi-anim-profile-'));
  const ctx = await chromium.launchPersistentContext(profile, {
    channel: 'chrome', headless: true, viewport: { width, height }, deviceScaleFactor: scale,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars', '--force-color-profile=srgb'],
    ...(video ? { recordVideo: { dir: video, size: { width, height } } } : {}),
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  page.on('pageerror', (e) => console.error('[pageerror]', e.message));
  return { ctx, page, profile };
}

// a small log of where each real action happened: the animation reads it to place its cursor
export class Log {
  constructor(name) { this.name = name; this.events = []; this.t0 = Date.now(); }
  add(kind, data = {}) { this.events.push({ kind, t: (Date.now() - this.t0) / 1000, ...data }); }
  save(dir) { mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, this.name + '.json'), JSON.stringify({ capturedAt: new Date().toISOString(), product: 'snapshot ' + (process.env.PI_SHA || '6cab752'), events: this.events }, null, 1)); }
}
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export async function settle(page, ms = 600) { await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); await wait(ms); }

// a real pointer action: move to the element (inside it, off its text where possible), press, record where it happened
export async function clickReal(page, log, selector, label, { ax = 0.5, ay = 0.5, settleMs = 900, chooser = null } = {}) {
  const el = page.locator(selector).first(); await el.waitFor({ state: 'visible', timeout: 60000 }); await el.scrollIntoViewIfNeeded();
  const b = await el.boundingBox(); const x = b.x + b.width * ax, y = b.y + b.height * ay;
  await page.mouse.move(x, y, { steps: 8 }); await wait(120);
  if (chooser) { const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.mouse.click(x, y)]); await fc.setFiles(chooser); }
  else await page.mouse.click(x, y);
  log.add('click', { label, selector, x: Math.round(x), y: Math.round(y), box: [b.x, b.y, b.width, b.height].map(Math.round) });
  await settle(page, settleMs);
  return { x, y };
}
export async function shot(page, log, dir, name, note = '') {
  await settle(page, 300); await page.screenshot({ path: `${dir}/${name}.png`, timeout: 180000 });
  log.add('frame', { name, note }); console.log('frame', name);
}
