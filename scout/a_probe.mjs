// scouting: Site Setup at 1920×1080 on the merged snapshot; virtual clock; Exploded frames
import { serveProduct, openBrowser, BASE, settle, wait } from '../capture/lib.mjs';
const OUT = process.argv[2]; const srv = await serveProduct(); const { ctx, page } = await openBrowser({ scale: 1 });
try {
  await page.goto(BASE); await page.waitForFunction(() => document.querySelector('#app')?.dataset.ready === '1' && window.GP, null, { timeout: 180000 }); await wait(1500);
  await page.screenshot({ path: OUT + '/p0_start.png' });
  await page.locator('[data-start-card=demo]').click(); await wait(6000);
  await page.mouse.move(1700, 950); await settle(page, 1000);
  await page.screenshot({ path: OUT + '/p1_3d.png' });
  const info = await page.evaluate(() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map(Math.round); };
    return { views: r('#views'), explode: (() => { const b = [...document.querySelectorAll('#views [data-explode]')].find((e) => e.offsetParent); const q = b.getBoundingClientRect(); return [q.x, q.y, q.width, q.height].map(Math.round); })(), leftcol: r('#leftcol'), layers: r('#layers'), siteinsp: r('#siteinsp'), sitetop: r('#sitetop'), assemble: document.querySelector('#assemble')?.textContent, fonts: [...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family+' '+f.weight).slice(0,10), cam: GP.view.camera() }; });
  console.log(JSON.stringify(info));
  await page.clock.install(); await page.clock.pauseAt(Date.now() + 1000);
  const b = info.explode; const t0 = Date.now();
  await page.mouse.move(b[0] + b[2] / 2, b[1] + b[3] * 0.55); await page.mouse.down(); await page.mouse.up();
  for (let i = 0; i < 12; i++) { await page.clock.runFor(100); await page.screenshot({ path: `${OUT}/p2_ex_${String(i).padStart(2, '0')}.png` }); }
  console.log('12 frames in', (Date.now() - t0) / 1000, 's', JSON.stringify(await page.evaluate(() => ({ lift: GP.view.scene().liftK, cam: GP.view.camera() }))));
} finally { await ctx.close(); srv.kill(); }
