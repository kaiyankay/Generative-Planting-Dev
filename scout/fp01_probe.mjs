// Film Production 01 scout: look at the real states the new shots need (start page, load assembly, Layers + Inspector, Exploded labels,
// Conditions fields). Isolated profile, 1920×1080 at 1×, writes PNGs to $OUT. Nothing is saved anywhere else.
import { serveProduct, openBrowser, BASE, settle, wait } from '../capture/lib.mjs';
const OUT = process.env.OUT; const srv = await serveProduct(); const { ctx, page } = await openBrowser({ scale: 1 });
const shot = async (n) => { await settle(page, 400); await page.screenshot({ path: `${OUT}/${n}.png` }); console.log('shot', n); };
const txt = (s) => page.evaluate((s) => { const e = document.querySelector(s); return e ? e.innerText : null; }, s);
try {
  await page.goto(BASE); await page.waitForFunction(() => document.querySelector('#app')?.dataset.ready === '1' && window.GP, null, { timeout: 180000 });
  await page.evaluate(() => document.fonts.ready); await wait(1500); await shot('00_start');
  await page.click('[data-start-card=demo]');
  for (let i = 0; i < 14; i++) { await wait(450); await page.screenshot({ path: `${OUT}/01_load_${String(i).padStart(2, '0')}.png` }); console.log('load', i, await txt('#assemble')); }
  await page.waitForFunction(() => GP.view.state().base.labels === true && GP.view.state().base.candidatePlantable === true && !GP.view.scene()._tween, null, { timeout: 120000 });
  await settle(page, 2500); await shot('02_home'); console.log('INSP', await txt('#siteinsp'));
  for (const k of ['existingTrees', 'buildings', 'hardscape', 'contours', 'candidatePlantable']) {
    await page.evaluate((k) => GP.design.siteSetup.select(k), k); await settle(page, 700); await shot(`03_sel_${k}`); console.log('SEL', k, await txt('#siteinsp'));
    await page.evaluate(() => GP.design.siteSetup.tab('source')); await settle(page, 500); await shot(`03_src_${k}`); console.log('SRC', k, await txt('#siteinsp'));
    await page.evaluate(() => GP.design.siteSetup.tab('geometry')); await settle(page, 300);
  }
  await page.evaluate(() => GP.design.siteSetup.select('existingTrees')); await settle(page, 500);
  console.log('LAYERS', await page.evaluate(() => [...document.querySelectorAll('#leftcol button')].map((b) => [b.getAttribute('aria-label') || b.textContent.trim(), JSON.stringify([...Object.entries(b.dataset)])]).slice(0, 40)));
  await page.click('#views [data-explode]'); await wait(2500); await shot('04_exploded_trees'); 
  console.log('EXLAB', await page.evaluate(() => [...document.querySelectorAll('[data-explode-layer]')].map((e) => [e.dataset.explodeLayer, e.textContent, e.className, JSON.stringify(e.getBoundingClientRect())])));
  await page.evaluate(() => GP.design.siteSetup.select(null)); await settle(page, 500); await shot('04_exploded_none');
  await page.click('#views [data-v=axo]'); await wait(2500);
  await page.click('#views [data-v=plan]'); await wait(2500); await shot('05_plan');
  await page.click('button[data-stage=spatial]:visible'); await wait(3500); await shot('06_conditions'); console.log('COND LEFT', await txt('#leftcol')); console.log('COND PANEL', await page.evaluate(() => [...document.querySelectorAll('aside, .panel, [class*=insp]')].filter((e) => e.offsetParent).map((e) => (e.id || e.className) + ' :: ' + e.innerText.slice(0, 600))));
} finally { await ctx.close(); srv.kill(); }
