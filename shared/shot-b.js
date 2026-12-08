// SHOT B · Conditions × Beds → Zones. The picture is one video plate of real frames (timeline/shot-b.json): three clean sheets of
// 02 Spatial Planning at one camera, then the real UI at that same camera, the product's own camera move onto B04, and the
// Design priority change. The film adds this one line of words while the sheets are on screen (no numbers), and the cursor.
export function buildB(tl, T, J, $) {
  const F = J.formula; if (!F) return null;
  const terms = [$('t1'), $('t2'), $('t3')], ops = [null, $('o1'), $('o2')], notes = [$('n1'), $('n2'), $('n3')], plate = $('fplate');
  tl.set([...terms, ...ops.filter(Boolean), ...notes, plate], { opacity: 0 }, 0);
  // the plate is as wide as the finished line, measured once fonts are ready (the words never reflow while they appear)
  const line = terms[0].parentElement, w = line.getBoundingClientRect().width;
  const nw = Math.max(...notes.map((n) => n.getBoundingClientRect().width));
  plate.style.width = `${Math.ceil(Math.max(w, nw) + 48)}px`;
  tl.to(plate, { opacity: 1, duration: 0.5, ease: 'power1.out' }, T + F.at[0] - 0.15);
  F.at.forEach((at, i) => {
    const from = { opacity: 0, y: 8 }, to = { opacity: 1, y: 0, duration: 0.6, ease: 'arrive' };
    if (ops[i]) tl.fromTo(ops[i], from, { ...to }, T + at);
    tl.fromTo(terms[i], from, { ...to }, T + at + (ops[i] ? 0.08 : 0));
    tl.fromTo(notes[i], { opacity: 0, y: 4 }, { opacity: 1, y: 0, duration: 0.5, ease: 'arrive' }, T + at + 0.16);
    if (i > 0) tl.to(notes[i - 1], { opacity: 0, duration: 0.25, ease: 'power1.in' }, T + at);
  });
  tl.to([...terms, ...ops.filter(Boolean), notes[2], plate], { opacity: 0, duration: 0.4, ease: 'power1.in' }, T + F.out);
  return null;
}
