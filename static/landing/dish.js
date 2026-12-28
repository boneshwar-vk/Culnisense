// The page of one dish: the finished bowl with everything that goes into it, named. Scrolled, the bowl empties and the dish is cooked step by step.
// Everything is a function of one number, how far the page is scrolled (in screens), so it runs backwards just as well.
(() => {
  const $ = id => document.getElementById(id), root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
  const ramp = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const ease = t => 1 - Math.pow(1 - clamp(t), 3);

  if (!still && !Stage.start($('stage'))) return;            // no 3D here: the still page stays

  /* ---- the timeline, in screens ---- */
  let tall = false, tab = false, tiny = false, half = 5, fit = 1, lift = 0, low = false, edge = 48;                                // upright screen; an upright tablet; a short phone; half the width of the stage in stage units
  const GO = .3, OUT = 1.05, STEP = 2.1;                     // the names go; all but the first ingredients are away and the bowl is empty; the first step is centred
  let DONE, END;                                             // on the table; the end
  const PACE = 1.15;
  const DIST = 10, LENS = 3.2, HALF = DIST / LENS;           // HALF: half the height of the stage

  /* ---- the dish: what goes in, the steps and the pictures come from dishes.json, through the page ---- */
  const DISH = JSON.parse($('dish').textContent), LAST = DISH.stages.length - 1, HOME = `/static/landing/${DISH.id}/`;
  // Where the food is in the picture of the vessel: its middle and half its width and height (parts of the picture), how large the vessel is drawn, and
  // where the veg mark sits. The kadhai is in the middle of its picture; a tea pan is not, because of its handle.
  const VESSEL = DISH.vessel || { food: [.003, -.071, .36, .292], size: 1, mark: [.37, -.28] }, ASKEW = VESSEL.food[0], ROOM = VESSEL.food[2] / .36;
  // Round the bowl, from the top down: [x, y] on a wide screen, [x, y] on a phone, [x, y] on an upright tablet; the left half has the first ones
  const ROWS = {
    5: [[2.42, 1.7, .45, 1.78, .8, 2.05], [2.92, .49, .45, 1.16, 1.36, 1.28], [2.94, -.5, .52, -.76, 1.46, -.68], [2.62, -1.46, .45, -1.4, 1.2, -1.42], [1.3, -2.16, .45, -2.06, .62, -2.1]],
    4: [[2.42, 1.7, .45, 1.78, .8, 2.05], [2.92, .4, .45, 1.16, 1.36, 1.28], [2.9, -.8, .52, -.76, 1.5, -.84], [2.1, -1.9, .45, -1.45, .9, -1.72]],
    2: [[2.72, 1.12, .5, 1.5, 1.3, 1.5], [2.72, -1.02, .5, -1.02, 1.3, -1.1]]
  };
  const PLAN = {}, middle = Math.ceil(DISH.parts.length / 2);
  DISH.parts.forEach((p, i) => {
    const left = i < middle, side = left ? middle : DISH.parts.length - middle, rows = ROWS[side > 4 ? 5 : side > 2 ? 4 : 2], [x, y, u, v, a, b] = rows[left ? i : i - middle], d = left ? -1 : 1;
    PLAN[p.key] = [d * x, y, d * u, v, p.step, d * a, b];
  });
  // the pieces of each ingredient: picture, width, and where it sits in its group [x, y, z, turn]
  const SET = {
    tomato: [['tomato', .92, -.12, .1, 0, -.1], ['tomatohalf', .6, .5, -.18, .45, .18]],
    onion: [['onionhalf', .92, .05, 0, .2, .12], ['onionring', .52, -.6, .34, -.3, .5], ['onionring', .42, .62, .4, .3, -.6]],
    cashew: [['cashew', .42, 0, 0, .3, .2], ['cashew2', .36, -.42, .22, -.1, 1.3], ['cashew', .36, .4, .24, .1, -.8], ['cashew2', .34, -.3, -.3, .1, 2.6], ['cashew', .34, .32, -.28, .4, -2]],
    ginger: [['ginger', .84, -.1, .05, 0, -.15], ['garlic', .34, .52, -.22, .4, .4], ['garlic', .3, .34, .34, .1, -.6]],
    butter: [['butter', .84, 0, 0, .2, .1]],
    paneer: [['paneer', .66, 0, 0, .5, .08], ['paneer', .5, -.58, .3, 0, -.4], ['paneer', .46, .54, .36, 0, .7], ['paneer', .48, -.42, -.42, .2, .5], ['paneer', .42, .46, -.4, .3, -.5]],
    chilli: [['chillipowder', .82, .04, -.12, .2, 0], ['chilli', .74, -.2, .36, .1, -.35], ['chilli', .6, .42, .3, -.2, .8]],
    garam: [['garampowder', .62, .08, -.14, .4, 0], ['bayleaf', .36, -.42, .12, -.2, -.5], ['cardamom', .46, .46, .24, .3, .1]],
    masala: [['garampowder', .74, .05, -.08, .4, 0], ['cardamom', .4, .52, .28, .3, .1], ['cinnamon', .13, -.36, .32, -.1, 1.1]],
    kasuri: [['kasuri', .84, 0, 0, .2, 0]],
    beans: [['beans', .9, 0, 0, .2, 0]],
    cream: [['cream', .86, 0, 0, .3, 0]],
    salt: [['salt', .74, 0, 0, .2, 0]],
    rice: [['rice', 1.06, 0, 0, .2, 0]],
    vegetables: [['carrot', .7, -.34, .12, 0, -.2], ['cauliflower', .6, .36, .2, .2, .1], ['potato', .56, .3, -.34, .4, 0], ['peas', .4, -.26, -.26, .5, 0]],
    herbs: [['mint', .66, -.26, .06, .1, -.25], ['coriander', .6, .34, .02, .3, .3]],
    curd: [['cream', .86, 0, 0, .3, 0]],
    nuts: [['cashew', .42, -.12, .2, .2, .2], ['raisins', .56, .3, -.2, .4, 0], ['cashew2', .36, -.5, -.02, .1, 1.3], ['cashew', .36, .34, .34, .1, -.8], ['cashew2', .32, -.24, -.32, .3, 2.6]],
    sev: [['sev', 1.04, 0, 0, .2, 0]],
    mustard: [['mustard', .8, 0, 0, .2, 0]],
    cumin: [['cumin', .82, 0, 0, .2, 0]],
    greenchilli: [['greenchilli', .78, 0, 0, .2, .75]],
    turmeric: [['turmeric', .82, 0, 0, .2, 0]],
    jaggery: [['jaggery', .86, 0, 0, .2, 0]],
    coriander: [['coriander', .78, -.14, 0, .2, -.2], ['coriander', .56, .4, .08, 0, .5]],
    potato: [['potato', 1.02, 0, 0, .2, 0]],
    peas: [['peas', .7, 0, 0, .2, 1.05]],
    capsicum: [['capsicum', .84, 0, 0, .2, .05]],
    lemon: [['lemon', .76, 0, 0, .2, .1]],
    pav: [['pav', 1.1, 0, 0, .2, 0]],
    noodles: [['noodles', .98, 0, 0, .2, 0]],
    carrot: [['carrot', .8, 0, -.04, .2, -.1]],
    cauliflower: [['cauliflower', .9, 0, 0, .2, 0]],
    cabbage: [['cabbage', .96, 0, 0, .2, 0]],
    springonion: [['springonion', .66, 0, 0, .2, .3]],
    soy: [['soy', .78, 0, 0, .2, 0]],
    chaatmasala: [['garampowder', .8, 0, 0, .2, 0]],
    greenchutney: [['greenchutney', .84, 0, 0, .2, 0]],
    tamarind: [['tamarindchutney', .7, .22, -.16, .3, 0], ['tamarind', .84, -.22, .16, 0, .2]],
    pomegranate: [['pomegranate', .86, 0, 0, .2, 0]],
    water: [['water', .8, 0, 0, .2, 0]],
    tealeaves: [['tealeaves', 1.02, 0, 0, .2, 0]],
    milk: [['milk', .82, 0, 0, .2, 0]],
    sugar: [['sugar', 1, 0, 0, .2, 0]]
  };
  const WHOLE = ['chilli', 'bayleaf', 'cinnamon', 'cardamom'];      // shown, but it is their powder that goes in
  const names = Object.keys(PLAN), items = [];
  const seed = n => { const x = Math.sin(n * 91.7) * 43758.5; return x - Math.floor(x); };
  for (const [k, name] of names.entries()) SET[name].forEach(([pic, w, x, y, z, turn], i) => items.push({ name, pic, w, off: [x, y, z], turn, k, i, r: seed(items.length + 1), r2: seed(items.length + 40) }));
  for (const { key, step, pic } of DISH.again || []) items.push({ name: key, pic: pic || SET[key][0][0], w: .62, off: [0, 0, .1], turn: .5, k: names.indexOf(key), i: 1, r: .3, r2: .6, late: step });      // the rest of it goes in later
  const POUR = Object.fromEntries(DISH.parts.filter(p => p.pour).map(p => [p.key, p.pour]));      // a glass is tilted over the pan, and this is what runs out of it
  const ASIDE = DISH.parts.filter(p => p.aside || p.pour).map(p => p.key);      // held over the pan but not put in: a lemon is squeezed, bread is toasted beside it
  const row = p => { const st = p.late ?? PLAN[p.name][4], all = names.filter(n => PLAN[n][4] === st || (DISH.again || []).some(a => a.step === st && a.key === n)), n = all.length; return n < 2 ? 0 : all.indexOf(p.name) / (n - 1) * 2 - 1; };
  const SPREAD = DISH.stages.map((_, st) => names.filter(n => PLAN[n][4] === st).length > 3 ? 1.7 : 1.25);      // how wide they hang over the pan
  // where each piece drops into the bowl: side by side, in the order in which they hang above it (-.5 to .5)
  for (let st = 0; st <= LAST; st++) {
    const mine = items.filter(p => (p.late ?? PLAN[p.name][4]) === st).sort((a, b) => row(a) * SPREAD[st] + a.off[0] * .85 - row(b) * SPREAD[st] - b.off[0] * .85);
    mine.forEach((p, i) => { p.slot = (i + .5) / mine.length - .5; });
  }
  let pot = [0, 0, 1], cells = {}, pans = false, width = 1, space = 10, intro = 0;         // intro: the page has just opened, 0 to 1
  const view = { dist: DIST, lens: LENS, shift: 0, rise: 0, tilt: 0, ground: [16 / 255, 27 / 255, 35 / 255], tone: DISH.tone, bowl: VESSEL.food, time: 0 };
  const parts = [...$('parts').children], says = [...document.querySelectorAll('.say')], lines = $('lines');
  const paths = parts.map(() => lines.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'path')));

  let high = 0, seat = 0;                                    // the height of the screen the page was laid out for; the place in the film
  function measure() {
    const was = high; high = $('pin').clientHeight;
    width = innerWidth / $('pin').clientHeight; tall = width < 1; tab = tall && innerWidth >= 560; tiny = tall && !tab && high < 700; root.classList.toggle('tab', tab); half = HALF * width; space = half * 2 + 3.2; fit = tall ? Math.min(1, half / 1.5) : Math.min(1, half / 5);
    lift = $('pin').clientHeight < 520 ? .34 : 0;           // a phone on its side: up, clear of the buttons
    low = $('pin').clientHeight < 960; edge = innerWidth > 1200 ? 48 : 24;
    DONE = STEP + LAST * PACE + 1.15; END = DONE + .55;
    root.style.setProperty('--long', END + 1);
    parts.forEach(p => { p.box = [p.offsetWidth, p.offsetHeight]; });
    if (parts.some(p => p.box[1] > 90 || (tall && !tab && p.box[0] > 112))) return leave();             // very large letters do not fit round the bowl: the still page reads better
    if (was && was !== high && seat > 0) scrollTo({ top: seat * high, behavior: 'instant' });   // the phone was turned: stay at the same step
    lines.setAttribute('viewBox', `0 0 ${innerWidth} ${$('pin').clientHeight}`);
  }
  // Where an ingredient stands: as planned, or nearer to the bowl if its name and arrow would not fit beside it.
  const place = name => {
    const [x, y, u, v, , a, b] = PLAN[name], X = tab ? a : tall ? u * fit : x * fit, unit = LENS / (DIST - .2) * $('pin').clientHeight / 2, li = parts.find(p => p.dataset.part === name);
    const most = innerWidth / 2 / unit - (li.box[0] + (tab ? edge + 32 : tall ? 40 : edge + 42)) / unit - reachOf(name, Math.sign(X));
    return [Math.sign(X) * Math.min(Math.abs(X), most), tab ? b : tall ? v - (tiny ? v > 0 ? .13 : v > -1 ? .09 : 0 : 0) : y + lift + (low && !lift && y < -1 ? (y < -2 ? .24 : .12) : 0), .2];
  };
  const reachOf = (name, dir) => Math.max(...SET[name].map(([, w, x, y]) => Math.abs(y) < .5 ? dir * x + w * .52 : 0)) * GROUP() + (tall ? .03 : .08);      // from its middle to its outer edge
  const GROUP = () => (tab ? Math.min(.56, half * .24) : tall ? .42 : (low ? .66 : .74) * Math.min(1, fit * 1.05)) * (names.length > 4 ? 1 : 1.45);          // how large the ingredients are round the bowl

  /* ---- the bowl and the pans ---- */
  const ringAt = () => tab ? { x: 0, y: .36, w: Math.min(half * 1.1, 2.7) } : tall ? { x: 0, y: tiny ? .12 : .2, w: Math.min(half * 1.42, 2.6) * (tiny ? .86 : 1) } : { x: 0, y: .02 + lift, w: 4.05 * fit };
  const bowlAt = () => tall ? { x: 0, y: tiny ? 1.05 : .5, w: Math.min(half * 1.95, 5) } : { x: half * .42, y: -.1, w: Math.min(half * 1.12, 6.4) };
  const panAt = () => tall ? { x: 0, y: (tiny ? .95 : .72) + ramp(width, .48, .56) * .42, w: Math.min(half * 1.8, 4.6) } : { x: half * .4, y: lift ? -.4 : -.75, w: Math.min(half * 1.05, 5.6) * VESSEL.size };
  const TOP = .06;                                           // the food in a pan is this far above its middle (part of its width)

  function pieces(s, time) {
    const out = [], ring = ringAt(), bowl = bowlAt(), pan = panAt(), slide = camera(s);
    // one bowl all the way: it empties, moves over to be cooked in, and what is in it changes until it is the dish again
    const come = ramp(s, OUT - .1, STEP - .5), last = ramp(s, DONE - .75, DONE - .1);
    const bx = mix(mix(ring.x, pan.x, come), bowl.x, last), by = mix(mix(ring.y, pan.y, come), bowl.y, last), bw = mix(mix(ring.w, pan.w, come), bowl.w, last);
    const inside = ['empty', ...DISH.stages], n = inside.map((_, i) => i ? ramp(s, STEP + (i - 1) * PACE - .06, STEP + (i - 1) * PACE + .26) : 1);
    let top = n.length - 1; while (top && !n[top]) top--;
    const left = 1 - ramp(s, GO + .1, OUT);
    pot = [bx, by, bw];
    out.push(...dish(bx, by, bw, top ? [[inside[top], n[top]], [inside[top - 1], 1]] : [['bowl', 1 - ramp(s, GO, GO + .22)], [DISH.drain, ramp(left, .01, .1), left], ['empty', 1]], 1, time));
    const served = cells[DISH.serve], up = ramp(s, DONE - .5, DONE - .05);
    if (served && up) out.push({ sheet: served.sheet, cell: served.cell, at: [bx - bw * (tall ? .36 : .33), by - bw * .13 - (1 - up) * .5, .1], turn: [0, mouse.x * .12 + Math.sin(time * .3) * .04, 0], w: bw * .3, deep: bw * .06, alpha: up });      // what is drunk stands beside the pan in its glass
    for (const p of items) {
      const c = cells[p.pic]; if (!c) continue;
      const step = p.late ?? PLAN[p.name][4], mid = STEP + step * PACE, at = place(p.name), size = GROUP(), first = step === 0;
      if (p.late && s < OUT) continue;
      // round the bowl; when the page opens they come out from behind it
      const e = ease(clamp(intro * 1.5 - p.k * .04 - p.i * .03)), r = [at[0] + p.off[0] * size, at[1] + p.off[1] * size * (tall ? 1 : .8), at[2] + p.off[2] * size];
      let x = mix(ring.x + (r[0] - ring.x) * .35, r[0], e), y = mix(ring.y + (r[1] - ring.y) * .35, r[1], e), z = mix(-1.6, r[2], e);
      x += Math.cos(time * .5 + p.r2 * 9) * .02 * e; y += Math.sin(time * .7 + p.r * 9) * .03 * e;
      let spin = [Math.sin(time * .4 + p.r * 7) * .12, Math.sin(time * .33 + p.r2 * 8) * .26 + (1 - e) * 1.2 * (p.r - .5), p.turn + (1 - e) * 2 * (p.r - .5) + Math.sin(time * .25 + p.r * 5) * .05];
      let dry = false, alpha = clamp(e * 3), line, scale = size, over = 0;
      // the ones for the first step go over to the pan; the others leave, each on its own side, and come back when their step comes
      const g = ramp(s, first ? OUT - .05 + p.r * .1 : OUT + .2, first ? STEP - .5 + p.r * .05 : OUT + .21), away = first ? 0 : clamp((s - GO + .05 - .03 * (p.k % 5)) / .72);
      if (away) { const f = away * away * (2 - away), d = Math.hypot(r[0], r[1]) || 1; x += (tall ? Math.sign(at[0]) : r[0] / d) * f * (half + 2.5); y += r[1] / d * f * (tall ? .9 : 3) + f * .4; spin[2] += f * 1.6 * (p.r - .5); }
      if (g > 0) {
        const spot = (p.slot * .56 * ROOM + ASKEW) * pan.w, hx = step * space - slide + pan.x + ASKEW * pan.w + (p.off[0] * .85 + row(p) * SPREAD[step]) * (tall ? .62 : 1) * ROOM * ROOM, hy = Math.min(names.length > 4 ? 9 : HALF - .98, pan.y + pan.w * TOP + (tall ? 1.6 : 2.05) + p.off[1] * .7 + (1 - Math.abs(row(p))) * .35);
        const f = ASIDE.includes(p.name) ? 0 : clamp((s - mid + .3 - p.r * .16) / .32), fall = f * f, surface = pan.y + pan.w * TOP * .62;
        x = mix(x, mix(hx, pan.x + spot, fall), g); y = mix(y, mix(hy, surface - .75, fall), g) + (first ? Math.sin(g * Math.PI) * .5 : 0); z = mix(z, .1 + p.r2 * .3, g);
        spin = [spin[0] + f * 1.2 * (p.r - .5), spin[1], spin[2] + f * 2.4 * (p.r2 - .5)]; scale = mix(size, tall ? .62 : .86, g) * mix(1, .8, fall);
        if (f > .02) { line = surface - .12 + (p.r2 - .5) * .1; over = 6; dry = step < DISH.wet; }
        if (POUR[p.name]) {
          const tilt = ramp(s, mid - .52, mid - .24) * (1 - ramp(s, mid + .2, mid + .42)) * g, run = ramp(s, mid - .3, mid - .1), wide = p.w * scale * (tall ? 1 : 1.1), high = wide * c.cell[3] / c.cell[2];
          x -= wide * .34 * tilt; spin = [spin[0] * (1 - tilt), spin[1] * (1 - tilt), mix(spin[2], -1.2, tilt)]; over = 7;
          const a = spin[2], lip = [x + wide * .33 * Math.cos(a) - high * .36 * Math.sin(a), y + wide * .33 * Math.sin(a) + high * .36 * Math.cos(a)], long = lip[1] - surface + .3, jet = cells[POUR[p.name]];
          if (run > 0 && jet) out.push({ sheet: jet.sheet, cell: jet.cell, at: [lip[0], lip[1] - long / 2, z], turn: [0, 0, 0], w: long * jet.cell[2] / jet.cell[3], deep: .05, alpha: 1 - ramp(s, mid + .16, mid + .28), line: mix(lip[1], surface - .12, run), dry: true, over: 6 });
        }
        if (WHOLE.includes(p.pic)) alpha *= 1 - ramp(f, 0, .25);
        if (p.late) alpha *= ramp(s, mid - .9, mid - .6);
        alpha *= 1 - ramp(f, .8, 1); if (ASIDE.includes(p.name)) alpha *= 1 - ramp(s, mid + (step === LAST ? .55 : .3), mid + (step === LAST ? .8 : .55));
      }
      p.at = [x, y, z];
      if (Math.abs(x) > half + 1.5) continue;
      const depth = clamp((-z - .4) / 3);
      out.push({ sheet: c.sheet, cell: c.cell, at: p.at, turn: spin, w: p.w * scale * (tall ? 1 : 1.1), deep: p.w * scale * .36, alpha, blur: depth * 2.6, shade: depth * .62, cling: 0, line, dry, over });
    }
    return out;
  }
  function dish(x, y, w, layers, alpha, time) {                // the bowl; layers: [what is in it, how much it shows, how full], the top one first
    if (!pans) layers = [['bowl', 1]];                       // what is cooked in it has not arrived yet
    const turn = [mouse.y * .05, mouse.x * .09 + Math.sin(time * .3) * .02, 0];
    return layers.filter(([n, v]) => cells[n] && v > 0).map(([n, v, level], i) => ({ level, sheet: cells[n].sheet, cell: cells[n].cell, at: [x, y, -.9], turn, w, deep: w * .2, alpha: alpha * v, over: -3 - i * .1 }));
  }
  const camera = s => {                                      // the ingredients glide in from the right, each when its step comes
    if (s < STEP) return 0;
    const n = (s - STEP) / PACE, i = Math.floor(n); return space * (i + ramp(n - i, .25, .66));
  };

  // the veg mark stays at the lower right of the pot, wherever the pot goes
  function mark() { const [x, y] = Stage.screen([pot[0] + pot[2] * VESSEL.mark[0], pot[1] + pot[2] * VESSEL.mark[1], -.9], view); $('mark').style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }

  /* ---- words: the scroll says which text belongs here, the clock changes it. The old one is gone before the new one comes, and wherever the scrolling stops one of them is there in full ---- */
  let told = 'dish', full = 1, side = 1;                     // the text on the page, how much of it shows, and to which side it goes
  const ORDER = ['dish', ...DISH.stages.map((_, i) => 's' + i), 'served'];
  const scene = s => s < GO + .2 ? 'dish' : s < OUT + .15 ? '' : s > DONE - .5 ? 'served' : 's' + clamp(Math.floor((s - STEP) / PACE + .45), 0, LAST);
  function words(s, dt) {
    const want = scene(s);
    if (want === told) full = Math.min(1, full + dt / .24);
    else { side = want ? Math.sign(ORDER.indexOf(want) - ORDER.indexOf(told)) : 1; full = told ? Math.max(0, full - dt / .16) : 0; if (!full || dt === 1) { told = want; full = dt === 1 ? 1 : 0; } }      // dt 1: at once, for the checks
    for (const e of says) {
      const mine = e.dataset.scene === told, v = mine ? full * full * (3 - 2 * full) : 0;
      e.style.opacity = v.toFixed(3);
      if (mine) e.style.transform = `translateY(${told === 'dish' ? 0 : ((1 - v) * (want === told ? 18 : -18) * side).toFixed(1)}px)`;
    }
    $('hint').style.opacity = (1 - ramp(s, .05, .25)) * ramp(intro, .8, 1);
  }
  function labels(s) {
    const W = innerWidth;
    parts.forEach((li, n) => {
      if (!SET[li.dataset.part].some(([pic]) => cells[pic])) { li.style.opacity = paths[n].style.opacity = 0; return; }      // no picture of it: no arrow to nothing
      const name = li.dataset.part, at = place(name), k = names.indexOf(name), dir = Math.sign(at[0]);
      const v = ramp(intro, .55 + k * .02, .8 + k * .02) * (1 - ramp(s, GO - .12, GO + .12)), [w, h] = li.box;
      li.style.opacity = paths[n].style.opacity = v.toFixed(3);
      if (!v) return;
      const [x, y, unit] = Stage.screen(at, view), reach = reachOf(name, dir) * unit;
      const near = tall && !tab ? (dir < 0 ? 14 + w : W - 14 - w) : clamp(x + dir * (reach + (tab ? 30 : unit * .5)), edge + w, W - edge - w);       // the end of the word that is nearer to the piece
      li.classList.toggle('left', dir < 0 && (tab || !tall)); li.style.transform = `translate(${(dir < 0 ? near - w : near).toFixed(1)}px,${(y - h / 2).toFixed(1)}px)`;
      const ax = near - dir * (tall ? 5 : 10), bx = x + dir * reach, ex = mix(ax, bx, ramp(v, .1, .9)), q = tall ? 5 : 8;
      paths[n].setAttribute('d', (ax - bx) * dir < 6 ? '' : `M${ax.toFixed(1)} ${y.toFixed(1)}L${ex.toFixed(1)} ${y.toFixed(1)}m${dir * q} ${-q * .65}l${-dir * q} ${q * .65}l${dir * q} ${q * .65}`);
    });
  }

  /* ---- run ---- */
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  if (matchMedia('(hover:hover)').matches) addEventListener('pointermove', e => { mouse.tx = e.clientX / innerWidth * 2 - 1; mouse.ty = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  const scrolled = () => -$('film').getBoundingClientRect().top / $('pin').clientHeight;
  // extra: what was asked for beyond the scrolling, for a window that does not let the page scroll. auto: where Play is.
  let extra = 0, stuck = false, auto = -1, put = -1;        // put: where Play left the page
  const target = () => clamp(auto >= 0 ? auto : scrolled() + extra, 0, END);
  let s = 0, last = 0, seen = true, running = false;
  function frame(now) {
    if (!seen || Stage.lost) { running = false; return; }
    const dt = clamp((now - last) / 1000, 0, .05);           // the first frame can be stamped a moment before the start
     last = now;
    if (auto >= 0 && put >= 0 && Math.abs(scrollY - put) > 4) { auto = -1; extra = 0; face(); }      // moved by hand in another way, such as the scrollbar
    if (auto >= 0) { auto += dt * .4; scrollTo(0, scrollY + (auto - scrolled()) * $('pin').clientHeight); put = scrollY; if (auto >= END) pause(); } else put = -1;
    seat = scrolled(); const to = pans ? target() : Math.min(target(), .15);      // cooking waits for the pictures of the pan
    s += (to - s) * (1 - Math.exp(-dt * 8)); if (Math.abs(to - s) < .0005) s = to;
    intro = Math.min(1, intro + dt / 1.9);
    mouse.x += (mouse.tx - mouse.x) * dt * 4; mouse.y += (mouse.ty - mouse.y) * dt * 4;
    paint(now / 1000, dt); requestAnimationFrame(frame);
  }
  function paint(time, dt = 1) { view.time = time; Stage.draw(pieces(s, time), view); mark(); words(s, dt); labels(s); }
  const run = () => { if (!running && seen) { running = true; last = performance.now(); requestAnimationFrame(frame); } };
  $('stage').addEventListener('webglcontextlost', e => { e.preventDefault(); leave(); });      // the phone took the memory back
  $('stage').addEventListener('webglcontextrestored', () => { if (performance.now() > 1e4) location.reload(); });
  function leave() { pause(); seen = false; root.classList.remove('live', 'soon'); $('play').hidden = true; }      // the still page takes over

  /* ---- Play: the film without scrolling ---- */
  const face = () => { const on = auto >= 0; $('play').lastElementChild.textContent = on ? 'Pause' : 'Play'; $('play').querySelector('path').setAttribute('d', on ? 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' : 'M8 5l11 7-11 7z'); };
  function pause() { if (auto < 0) return; const at = Math.min(auto, END); auto = -1; extra = at - scrolled(); if (Math.abs(extra) < .02) extra = 0; face(); }
  function play() { auto = target() >= END - .05 ? 0 : target(); face(); run(); }
  $('play').onclick = async () => {
    if (auto >= 0) return pause();
    if (!root.classList.contains('live')) {                  // less movement was asked for, and now this film after all
      if (!Stage.start($('stage')) || !await begin(true)) { $('play').hidden = true; return; }
      scrollTo(0, 0); s = 0;
    }
    play();
  };
  // A hand on the page takes over from Play. If the window swallows the scrolling, the film follows the hand itself.
  let way = 0, from = 0, since = 0, finger = 0, zoomed = false;      // zoomed: fingers or the wheel are zooming, not scrolling
  const zoom = on => { zoomed = on || (window.visualViewport?.scale || 1) > 1.01; };
  const hand = at => { pause(); way = 0; from = scrolled(); since = at; };
  const push = (px, at) => {
    if (zoomed || !root.classList.contains('live')) return;
    way += px;
    if (!stuck && Math.abs(way) > 120 && at - since > 200 && Math.abs(scrolled() - from) < .001 && (way > 0 || extra > 0)) stuck = true;
    if (stuck) extra = clamp(scrolled() + extra + px * 1.4 / $('pin').clientHeight, 0, END) - scrolled();
  };
  addEventListener('touchstart', e => { zoom(e.touches.length > 1); if (!e.target.closest?.('#play')) hand(e.timeStamp); finger = e.touches[0].clientY; }, { passive: true });
  addEventListener('touchmove', e => { zoom(e.touches.length > 1); const y = e.touches[0].clientY; push(finger - y, e.timeStamp); finger = y; }, { passive: true });
  let turned = 0;
  addEventListener('wheel', e => { zoom(e.ctrlKey); if (e.timeStamp - turned > 400) hand(e.timeStamp); else pause(); turned = e.timeStamp; push(e.deltaMode ? e.deltaY * 30 : e.deltaY, e.timeStamp); }, { passive: true });
  addEventListener('scroll', () => { if (auto < 0 && Math.abs(scrolled() - from) > .001 && stuck) { stuck = false; extra = 0; } }, { passive: true });
  addEventListener('keydown', e => { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(e.key)) pause(); });

  // After a reload or on the way back from the app the film goes on where it was. The browser cannot do it: the page is still short then.
  const KEY = 'culnisense-place-' + DISH.id, kept = performance.getEntriesByType('navigation')[0]?.type === 'navigate' ? 0 : +(sessionStorage.getItem(KEY) || 0);
  addEventListener('pagehide', () => sessionStorage.setItem(KEY, seat));

  async function begin(asked) {
    try {
      cells = await (await fetch(HOME + 'pieces.json')).json();
      await Promise.all([Stage.load('bowl', HOME + 'bowl'), Stage.load('parts', HOME + 'parts')]);
    } catch (_) { return false; }                            // the still page stays
    const more = () => Stage.load('pans', HOME + 'pans').then(() => { pans = true; });
    more().catch(() => more().catch(leave));
    if (!root.classList.contains('soon') && scrollY > 200 && auto < 0 && !asked) return null;      // it came late, and the still page is being read
    history.scrollRestoration = 'manual'; root.classList.remove('soon'); root.classList.add('live'); measure(); if (!root.classList.contains('live')) return false;
    if (kept > .05) { scrollTo({ top: kept * high, behavior: 'instant' }); intro = 1; } else scrollTo({ top: 0, behavior: 'instant' });
    s = target(); paint(0); run();
    addEventListener('resize', measure); document.fonts?.ready.then(measure);
    new IntersectionObserver(([e]) => { seen = e.isIntersecting && root.classList.contains('live'); run(); }).observe($('film'));
    window.Film = { set(v) { s = v; intro = 1; seen = false; paint(3); }, get marks() { return { GO, OUT, STEP, PACE, DONE, END }; } };   // used by the checks
    return true;
  }
  face(); $('play').hidden = false;
  if (still) root.classList.remove('soon');
  else { setTimeout(() => root.classList.remove('soon'), 6000); begin().then(ok => { root.classList.remove('soon'); $('play').hidden = ok === false; }); }
})();
