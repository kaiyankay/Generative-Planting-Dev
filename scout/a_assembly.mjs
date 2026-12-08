import { serveProduct, openBrowser, BASE, wait } from '../capture/lib.mjs';
const srv = await serveProduct(); const { ctx, page } = await openBrowser({ scale: 1 });
try {
  await page.goto(BASE); await page.waitForFunction(() => document.querySelector('#app')?.dataset.ready === '1' && window.GP, null, { timeout: 180000 }); await wait(1000);
  await page.locator('[data-start-card=demo]').click();
  for (let i = 0; i < 14; i++) { await wait(1000); console.log(i, JSON.stringify(await page.evaluate(() => ({ keys: Object.keys(GP.design).slice(0, 40).join(','), intro: typeof GP.design.intro, as: document.querySelector('#assemble')?.textContent, tween: !!GP.view.scene()._tween, base: JSON.stringify(GP.view.state().base) })))); }
} finally { await ctx.close(); srv.kill(); }
