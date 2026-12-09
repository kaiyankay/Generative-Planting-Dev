// Film Production 01 scout, chapter 02: Conditions fields, a point read, Beds → Import shape → Add, Zones, B05, B03 Light, B04, back to all beds.
import { serveProduct, openBrowser, BASE, settle, wait, Log, clickReal, ROOT } from '../capture/lib.mjs';
const OUT = process.env.OUT; const GEO = `${ROOT}/assets/data/MainMall_Drift_Beds.geojson`;
const srv = await serveProduct(); const { ctx, page } = await openBrowser({ scale: 1 }); const log = new Log('scout');
const shot = async (n) => { await settle(page, 500); await page.screenshot({ path: `${OUT}/${n}.png` }); console.log('shot', n); };
const txt = (s) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.offsetParent).map((e) => e.innerText).join('\n---\n'), s);
const btns = (s) => page.evaluate((s) => [...document.querySelectorAll(s + ' button')].filter((e) => e.offsetParent).map((b) => [b.innerText.trim().slice(0, 40), Object.entries(b.dataset).map(([k, v]) => k + '=' + v).join(' ')]), s);
try {
  await page.goto(BASE); await page.waitForFunction(() => document.querySelector('#app')?.dataset.ready === '1' && window.GP, null, { timeout: 180000 }); await wait(1200);
  await clickReal(page, log, '[data-start-card=demo]', 'Main Mall', { settleMs: 1500 });
  await page.waitForFunction(() => GP.view.state().base.labels === true && !GP.view.scene()._tween, null, { timeout: 120000 }); await settle(page, 1500);
  await page.click('#views [data-v=plan]'); await wait(2500); console.log('CAM site plan', JSON.stringify(await page.evaluate(() => GP.view.camera())));
  console.log('TOP', await btns('#sitetop')); console.log('NEXT', await page.evaluate(() => [...document.querySelectorAll('[data-site-next], button')].filter((b) => b.offsetParent && /Spatial Planning/.test(b.innerText)).map((b) => [b.innerText, b.outerHTML.slice(0, 160), JSON.stringify(b.getBoundingClientRect())])));
  await page.locator('[data-site-next]:visible, button:has-text("Spatial Planning →"):visible').first().click(); await wait(3500); await shot('10_cond');
  console.log('CAM cond', JSON.stringify(await page.evaluate(() => GP.view.camera())));
  console.log('LT', await btns('#leftcol'));
  for (const f of ['sunExposure', 'canopy', 'slope', 'moisture', 'ph']) {
    const ok = await page.evaluate((f) => { const b = [...document.querySelectorAll('#leftcol button')].find((x) => x.offsetParent && Object.values(x.dataset).some((v) => v.toLowerCase().includes(f.toLowerCase()))); if (b) { b.click(); return b.innerText + ' ' + JSON.stringify(b.dataset); } return null; }, f);
    await wait(1500); console.log('FIELD', f, ok); await shot(`11_field_${f}`); console.log('INSP', await txt('#dinspect'));
  }
  // a point read on the lawn strip
  const p = await page.evaluate(() => GP.view.screenOf(0, 10)); console.log('pt', p);
  await page.mouse.click(960, 540); await wait(1500); await shot('12_point'); console.log('INSP point', await txt('#dinspect'));
  await page.keyboard.press('Escape'); await wait(800);
  await clickReal(page, log, 'button[data-step=beds]', 'Beds', { settleMs: 1500 }); await shot('13_beds'); console.log('BEDS UI', await txt('#work'));
  await clickReal(page, log, '[data-bedtool=import]', 'Import shape', { chooser: GEO, settleMs: 3500 }); await shot('14_import_preview'); console.log('IMPORT UI', await txt('#work'), '\nINSP', await txt('#dinspect'));
  await clickReal(page, log, '[data-shape-add]', 'Add 11 beds', { settleMs: 3000 }); await shot('15_beds_added'); console.log('AFTER ADD', await txt('#work'), '\nINSP', await txt('#dinspect'));
  console.log('CAM beds', JSON.stringify(await page.evaluate(() => GP.view.camera())));
  await clickReal(page, log, 'button[data-step=zones]', 'Zones', { settleMs: 2500 }); await shot('16_zones'); console.log('ZONES', await txt('#work'), '\nINSP', await txt('#dinspect'));
  console.log('CAM zones', JSON.stringify(await page.evaluate(() => GP.view.camera()))); console.log('ZONES N', await page.evaluate(() => GP.design.contract.get().zones.length));
  console.log('INSP BTNS', await btns('#dinspect'));
  // B05 via the bed list in the inspector
  await page.evaluate(() => { const b = [...document.querySelectorAll('#dinspect button')].find((x) => /B05/.test(x.innerText)); b && b.click(); }); await wait(2500); await shot('17_b05'); console.log('B05', await txt('#dinspect')); console.log('B05 BTNS', await btns('#dinspect'));
  console.log('CAM b05', JSON.stringify(await page.evaluate(() => GP.view.camera())));
  await page.evaluate(() => { const b = [...document.querySelectorAll('#dinspect button')].find((x) => /All beds/.test(x.innerText)); b && b.click(); }); await wait(2500); await shot('18_allbeds'); console.log('CAM all', JSON.stringify(await page.evaluate(() => GP.view.camera())));
  await page.evaluate(() => { const b = [...document.querySelectorAll('#dinspect button')].find((x) => /B03/.test(x.innerText)); b && b.click(); }); await wait(2500); await shot('19_b03');
  console.log('B03', await txt('#dinspect')); console.log('LEFT B03', await txt('#work'));
  await page.evaluate(() => { const e = [...document.querySelectorAll('[data-bed-scheme=light]')].find((x) => x.offsetParent); e.click(); }); await wait(2000); await shot('20_b03_light'); console.log('B03 light', await txt('#dinspect'));
} finally { await ctx.close(); srv.kill(); }
