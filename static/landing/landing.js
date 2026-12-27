// The landing page: a bowl of paneer butter masala that comes apart as the page is scrolled, cooks itself again and lands on the table.
// Everything is a function of one number, how far the page is scrolled (in screens), so it runs backwards just as well.
(() => {
  const $ = id => document.getElementById(id), root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
  const ramp = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const even = (v, a, b) => { const t = clamp((v - a) / (b - a)), k = .12; return t < k ? t * t / (2 * k * (1 - k)) : t > 1 - k ? 1 - (1 - t) * (1 - t) / (2 * k * (1 - k)) : (t - k / 2) / (1 - k); };   // soft start and end, steady between
  const ease = t => 1 - Math.pow(1 - clamp(t), 3);

  /* ---- the other dishes, under the film ---- */
  Promise.all([fetch('/static/media.json').then(r => r.json()), fetch('/api/recipes').then(r => r.json())]).then(([media, list]) => {
    const has = list.filter(r => media[r.id]?.image && r.id !== 'paneer-butter-masala').slice(0, 8);
    $('dishes').replaceChildren(...has.map(r => {
      const li = document.createElement('li'), a = document.createElement('a'), pic = document.createElement('span'), img = new Image(), b = document.createElement('b');
      a.href = '/app?dish=' + encodeURIComponent(r.id); pic.className = 'pic'; img.alt = ''; img.loading = 'lazy'; img.width = 800; img.height = 600; img.src = media[r.id].image;
      if (media[r.id].focus) img.style.objectPosition = media[r.id].focus;
      b.textContent = r.name; pic.append(img); a.append(pic, b); li.append(a); return li;
    }));
  }).catch(() => { document.querySelector('.more').hidden = true; });

  if (!still && !Stage.start($('stage'))) return;            // no 3D here: the still page stays

  /* ---- the timeline, in screens ---- */
  let tall = false, half = 5;                                // upright screen; half the width of the stage in stage units
  const GO = .25;                                            // the bowl starts to come apart
  let OPEN, SHOWN, STEP, DONE, END;                          // all apart; labels away; first step centred; on the table; end
  const PACE = 1.15;
  const DIST = 10, LENS = 3.2, HALF = DIST / LENS;           // HALF: half the height of the stage

  /* ---- where each ingredient goes: side, height, depth; and the step it is used in ---- */
  const PLAN = {
    tomato: [-1, 1.62, .3, 1], onion: [-1.3, .66, .9, 0], cashew: [-.86, -.24, 1.3, 0], ginger: [-1.2, -1.1, .4, 1], butter: [-.74, -1.86, 1, 0],
    paneer: [.96, 1.6, .8, 4], chilli: [1.36, .66, .4, 3], garam: [.9, -.3, 1.2, 4], cream: [1.36, -1.14, .5, 4], salt: [.76, -1.9, 1, 1]
  };
  // the pieces of each ingredient: picture, width, and where it sits in its group [x, y, z, turn]
  const SET = {
    tomato: [['tomato', .92, -.12, .1, 0, -.1], ['tomatohalf', .74, .52, -.34, .45, .18]],
    onion: [['onionhalf', .92, .05, 0, .2, .12], ['onionring', .52, -.6, .34, -.3, .5], ['onionring', .42, .62, .4, .3, -.6]],
    cashew: [['cashew', .42, 0, 0, .3, .2], ['cashew2', .36, -.42, .22, -.1, 1.3], ['cashew', .36, .4, .24, .1, -.8], ['cashew2', .34, -.3, -.3, .1, 2.6], ['cashew', .34, .32, -.28, .4, -2]],
    ginger: [['ginger', .84, -.1, .05, 0, -.15], ['garlic', .34, .52, -.22, .4, .4], ['garlic', .3, .34, .34, .1, -.6]],
    butter: [['butter', .84, 0, 0, .2, .1]],
    paneer: [['paneer', .66, 0, 0, .5, .08], ['paneer', .5, -.58, .3, 0, -.4], ['paneer', .46, .54, .36, 0, .7], ['paneer', .48, -.42, -.42, .2, .5], ['paneer', .42, .46, -.4, .3, -.5]],
    chilli: [['chillipowder', .82, .04, -.12, .2, 0], ['chilli', .74, -.2, .36, .1, -.35], ['chilli', .6, .42, .3, -.2, .8]],
    garam: [['garampowder', .6, .1, -.16, .4, 0], ['bayleaf', .36, -.42, .1, -.2, -.5], ['cardamom', .46, .5, .2, .3, .1], ['cinnamon', .15, -.08, .34, -.1, 1.1], ['cinnamon', .13, .2, .36, -.2, .8]],
    cream: [['cream', .86, 0, 0, .3, 0]],
    salt: [['salt', .74, 0, 0, .2, 0]]
  };
  const EXTRA = [['coriander', .46, .42, 1.75, -.6, -.5], ['coriander', .42, .55, -1.05, -1.1, .8], ['coriander', .36, -.25, .1, -1.6, 2]];   // leaves in between, without a label
  const WHOLE = ['chilli', 'bayleaf', 'cinnamon', 'cardamom'];      // shown, but it is their powder that goes in
  const names = Object.keys(PLAN), items = [];
  const seed = n => { const x = Math.sin(n * 91.7) * 43758.5; return x - Math.floor(x); };
  for (const [k, name] of names.entries()) SET[name].forEach(([pic, w, x, y, z, turn], i) => items.push({ name, pic, w, off: [x, y, z], turn, k, i, r: seed(items.length + 1), r2: seed(items.length + 40) }));
  EXTRA.forEach(([pic, w, x, y, z, turn], i) => items.push({ pic, w, free: [x, y, z], turn, k: 3 + i * 2, i, r: seed(i + 70), r2: seed(i + 90) }));

  items.push({ name: 'butter', pic: 'butter', w: .62, off: [0, 0, .1], turn: .5, k: names.indexOf('butter'), i: 1, r: .3, r2: .6, late: 3 });
  const row = p => { const st = p.late ?? PLAN[p.name][3], all = names.filter(n => PLAN[n][3] === st || (st === 3 && n === 'butter')), n = all.length; return n < 2 ? 0 : all.indexOf(p.name) / (n - 1) * 2 - 1; };
  let cells = {}, width = 1, space = 10;
  const view = { dist: DIST, lens: LENS, shift: 0, rise: 0, tilt: 0, ground: [16 / 255, 27 / 255, 35 / 255], time: 0 };
  const parts = [...$('parts').children], says = [...document.querySelectorAll('.say')], lines = $('lines');
  const paths = parts.map(() => lines.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'path')));

  function measure() {
    width = innerWidth / $('pin').clientHeight; tall = width < 1; half = HALF * width; space = half * 2 + 3.2;
    OPEN = 2.1; SHOWN = tall ? 5.1 : 3.3; STEP = SHOWN + 1; DONE = STEP + 4 * PACE + 1.15; END = DONE + .55;
    root.style.setProperty('--long', END + 1);
    parts.forEach(p => { p.box = [p.offsetWidth, p.offsetHeight]; });
    lines.setAttribute('viewBox', `0 0 ${innerWidth} ${$('pin').clientHeight}`);
  }
  const group = k => {                                       // the middle of an ingredient when all is apart
    const [x, y, z] = PLAN[names[k]];
    if (!tall) return [x * Math.min(2, half * .4), y * 1.02 - .22, z];
    const order = [5, 0, 1, 2, 3, 6, 4, 7, 8, 9].indexOf(k);                                // on a phone they come past one after another
    return [(order % 2 ? .5 : -.5) * Math.min(1.3, half), 1.5 - order * 1.28, .3];
  };
  const travel = s => tall ? even(s, OPEN + .1, SHOWN - .35) * 8.6 : 0;                     // the phone's view follows them down

  /* ---- the bowl and the pans ---- */
  const bowlAt = () => tall ? { x: 0, y: .95, w: Math.min(half * 1.86, 5) } : { x: half * .42, y: -.1, w: Math.min(half * 1.12, 6.4) };
  const panAt = () => tall ? { x: 0, y: .35, w: Math.min(half * 1.95, 4.6) } : { x: half * .4, y: -.75, w: Math.min(half * 1.05, 5.6) };
  const TOP = .06;                                           // the food in a pan is this far above its middle (part of its width)

  function pieces(s, time) {
    const out = [], bowl = bowlAt(), pan = panAt(), away = ramp(s, GO, OPEN - .2), slide = camera(s);
    const drop = away * (tall ? 7.5 : 5.2), near = 1 - away * .25;
    if (s < OPEN) out.push(...dish(bowl.x * (1 - away * (tall ? 0 : .95)), bowl.y - drop, bowl.w * near, [['bowl', 1 - ramp(s, GO, GO + .3)], ['bare', 1]], 1 - ramp(s, OPEN - .5, OPEN - .1), time));
    // the gravy unwinds out of the bowl into a swirl, and winds itself up again when the cooking begins
    const swirl = cells.gravysplash, open = ramp(s, GO + .15, OPEN - .35), shut = ramp(s, SHOWN - .5, SHOWN + .15);
    if (swirl && open > 0 && shut < 1) {
      const y0 = bowl.y - drop + bowl.w * .1, w = tall ? half * 1.75 : 3.5;
      out.push({ sheet: swirl.sheet, cell: swirl.cell, at: [mix(bowl.x, 0, open), mix(y0, tall ? .1 : -.25, ease(open)) + travel(s), -1.3], turn: [-.5 * (1 - open), .25 * Math.sin(time * .2), -2.6 * (1 - open) - s * .22 - shut * 1.6],
        w: w * mix(.45, 1, open) * (1 - shut * .4), deep: w * .16, alpha: ramp(open, 0, .1) * (1 - ramp(shut, .5, 1)) * (tall ? .8 : 1), wind: Math.min(open * 1.02, 1.02 - shut), from: 2.2, shade: tall ? .3 : .12, over: -1 });
    }
    // the cooking: the same bowl comes back, and what is in it changes step by step until it is the dish
    if (s > SHOWN - .2) {
      const come = ramp(s, SHOWN - .15, SHOWN + .6), last = ramp(s, DONE - .75, DONE - .1);
      const inside = ['empty', 'pan1', 'pan2', 'bare', 'pan4', 'bowl'], n = inside.map((_, i) => i ? ramp(s, STEP + (i - 1) * PACE - .06, STEP + (i - 1) * PACE + .26) : 1);
      let top = n.length - 1; while (top && !n[top]) top--;
      out.push(...dish(mix(mix(half + pan.w, pan.x, come), bowl.x, last), mix(pan.y, bowl.y, last), mix(pan.w, bowl.w, last), top ? [[inside[top], n[top]], [inside[top - 1], 1]] : [['empty', 1]], 1, time));
    }
    for (const p of items) {
      const c = cells[p.pic]; if (!c) continue;
      const at = p.free ? [p.free[0] * (tall ? 1 : 2.2), p.free[1] - (tall ? p.i * 3.6 : 0), p.free[2]] : group(p.k).map((v, j) => v + p.off[j] * (tall ? .78 : 1));
      // out of the bowl, on a winding way
      const wait = .06 * p.k + .05 * p.i, t = clamp((s - GO - .1 - wait) / 1.15), e = ease(t), a = (1 - e) * (4.6 + p.r * 1.2), r = Math.pow(e, .75);
      const from = [bowl.x + (p.r - .5) * bowl.w * .5, bowl.y - ramp(s, GO, OPEN - .2) * (tall ? 7.5 : 5.2) + bowl.w * .1, (p.r2 - .5) * .5];
      let x = mix(from[0], 0, r) + (at[0] * Math.cos(a) + at[2] * Math.sin(a)) * r, z = mix(from[2], 0, r) + (at[2] * Math.cos(a) - at[0] * Math.sin(a) * .8) * r;
      let y = mix(bowl.y + bowl.w * .1 - .55, at[1], e) + Math.sin(e * Math.PI) * (tall ? .5 : .9) + travel(s);
      y += Math.sin(time * .7 + p.r * 9) * .045 * e; x += Math.cos(time * .5 + p.r2 * 9) * .03 * e;
      let spin = [Math.sin(time * .4 + p.r * 7) * .14 + (1 - e) * 1.1 * (p.r - .5), Math.sin(time * .33 + p.r2 * 8) * .3 + (1 - e) * 1.6 * (p.r2 - .5), p.turn + (1 - e) * 3 * (p.r - .5) + Math.sin(time * .25 + p.r * 5) * .05];
      let dry = false, alpha = p.late && s < SHOWN ? 0 : ramp(t, 0, .06), cling = 1 - ramp(t, .12, .5), line, scale = mix(.72, 1, e), over = 0;
      if (t < .3) line = from[1];
      // to the pan it belongs to: along with the page to the right, and down into it
      if (s > SHOWN - .2) {
        const step = p.free ? -1 : p.late ?? PLAN[p.name][3];
        if (step < 0) { alpha *= 1 - ramp(s, SHOWN - .2, SHOWN + .3); }
        else {
          const g = ramp(s, SHOWN - .15 + p.r * .12, SHOWN + .62 + p.r * .1), mid = STEP + step * PACE;
          const spot = (p.r - .5) * pan.w * .4, hx = step * space - slide + pan.x + (p.off[0] * .85 + row(p) * 1.25) * (tall ? .62 : 1), hy = pan.y + pan.w * TOP + (tall ? 1.6 : 2.05) + p.off[1] * .7 + (1 - Math.abs(row(p))) * .35;
          const f = clamp((s - mid + .3 - p.r * .16) / .32), fall = f * f, surface = pan.y + pan.w * TOP * .62;
          x = mix(x, mix(hx, pan.x + spot, fall), g); y = mix(y, mix(hy, surface - .75, fall), g); z = mix(z, .1 + p.r2 * .3, g);
          spin = [spin[0] + f * 1.2 * (p.r - .5), spin[1], spin[2] + f * 2.4 * (p.r2 - .5)]; scale *= mix(1, tall ? .72 : .86, g) * mix(1, .8, fall);
          if (f > .02) { line = surface - .12 + (p.r2 - .5) * .1; over = 6; dry = step < 3; }
          if (WHOLE.includes(p.pic)) alpha *= 1 - ramp(f, 0, .25);
          if (p.late) alpha *= ramp(s, mid - .9, mid - .6);
          if (f >= 1) alpha = 0;
          if (Math.abs(x) > half + 1.5) continue;
        }
      }
      const depth = clamp((-z - .4) / 3);
      p.at = [x, y, z]; p.size = p.w * scale;
      out.push({ sheet: c.sheet, cell: c.cell, at: p.at, turn: spin, w: p.w * scale * (tall ? .86 : 1.1), deep: p.w * .34, alpha, blur: depth * 2.6 + clamp((z - 2.2) / 2) * 2, shade: depth * .62, cling, line, dry, over });
    }
    return out;
  }
  function dish(x, y, w, layers, alpha, time) {                // the bowl; layers: [what is in it, how much of it shows], the top one first
    const turn = [mouse.y * .05, mouse.x * .09 + Math.sin(time * .3) * .02, 0];
    return layers.filter(([n, v]) => cells[n] && v > 0).map(([n, v], i) => ({ sheet: cells[n].sheet, cell: cells[n].cell, at: [x, y, -.9], turn, w, deep: w * .2, alpha: alpha * v, over: -3 - i * .1 }));
  }
  const camera = s => {                                      // the ingredients glide in from the right, each when its step comes
    if (s < STEP) return mix(-space, 0, ramp(s, SHOWN - .1, STEP - .3));
    const n = (s - STEP) / PACE, i = Math.floor(n); return space * (i + ramp(n - i, .25, .66));
  };

  /* ---- words ---- */
  function words(s) {
    const on = { hero: 1 - ramp(s, .12, .5), apart: ramp(s, 1.2, 1.7) * (1 - (tall ? ramp(s, OPEN + .1, OPEN + .4) : ramp(s, SHOWN - .2, SHOWN + .1))), served: ramp(s, DONE - .35, DONE) };
    for (let i = 0; i < 5; i++) { const m = STEP + i * PACE; on['s' + i] = ramp(s, m - .5, m - .28) * (1 - ramp(s, m + .5, m + .72)); }
    for (const e of says) {
      const v = on[e.dataset.scene], m = e.dataset.scene;
      e.style.opacity = v.toFixed(3); e.style.visibility = v > .01 ? 'visible' : 'hidden';
      const drift = m === 'hero' ? -s * 60 : (1 - v) * 26;
      e.style.transform = `translateY(${drift.toFixed(1)}px)`;
    }
    $('hint').style.opacity = 1 - ramp(s, .05, .3);
  }
  function labels(s) {
    const H = $('pin').clientHeight, W = innerWidth;
    parts.forEach((li, n) => {
      const k = names.indexOf(li.dataset.part), main = items.find(p => p.k === k && p.name);
      let v = ramp(s, OPEN - .7 + (tall ? 0 : k * .03), OPEN - .3 + (tall ? 0 : k * .03)) * (1 - ramp(s, SHOWN - .3, SHOWN - .05));
      if (!main?.at || !v) { li.style.visibility = 'hidden'; paths[n].style.opacity = 0; return; }
      const [x, y, unit] = Stage.screen(main.at, view), left = tall ? x > W / 2 : x < W / 2, [w, h] = li.box;
      const dir = left ? -1 : 1, side = tall ? dir * -1 : dir, reach = (Math.max(...items.filter(p => p.name === main.name && !p.late).map(p => side * p.off[0] * (tall ? .78 : 1) * (Math.abs(p.off[1] - main.off[1]) < .3 ? 1 : 0) + p.w * .5)) * (tall ? .9 : 1.05) + .06) * unit;
      const lx = tall ? (left ? 18 : W - 18) : clamp(x + dir * (reach + unit * .62), 24 + w, W - 24 - w), ly = tall ? y : y - 6;
      if (tall) v *= ramp(ly, 24, 70) * (1 - ramp(ly, H - 150, H - 95));
      const tx = tall ? (left ? lx : lx - w) : (left ? lx - w : lx);
      li.classList.toggle('left', left !== tall); li.style.transform = `translate(${tx.toFixed(1)}px,${(ly - h / 2).toFixed(1)}px)`;
      li.style.opacity = v.toFixed(3); li.style.visibility = v > .01 ? 'visible' : 'hidden';
      // the arrow: from the word to the piece, drawn as it arrives
      const ax = tall ? (left ? lx + w + 8 : lx - w - 8) : lx - dir * 10, to = Math.sign(x - ax) || 1, bx = x - to * reach, far = Math.abs(bx - ax);
      if (far < 14 || (bx - ax) * to < 0) { paths[n].style.opacity = 0; return; }
      const ex = mix(ax, bx, ramp(v, .1, .9)), ey = mix(ly, y, 1);
      paths[n].setAttribute('d', `M${ax.toFixed(1)} ${ly.toFixed(1)}L${ex.toFixed(1)} ${ey.toFixed(1)}m${-to * 8} -5l${to * 8} 5l${-to * 8} 5`);
      paths[n].style.opacity = v.toFixed(3);
    });
  }

  /* ---- run ---- */
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  if (matchMedia('(hover:hover)').matches) addEventListener('pointermove', e => { mouse.tx = e.clientX / innerWidth * 2 - 1; mouse.ty = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  const scrolled = () => -$('film').getBoundingClientRect().top / $('pin').clientHeight;
  // extra: what was asked for beyond the scrolling, for a window that does not let the page scroll. auto: where Play is.
  let extra = 0, stuck = false, auto = -1;
  const target = () => clamp(auto >= 0 ? auto : scrolled() + extra, 0, END);
  let s = 0, last = 0, seen = true, running = false;
  function frame(now) {
    if (!seen || Stage.lost) { running = false; return; }
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    if (auto >= 0) { auto += dt * .4; scrollTo(0, scrollY + (auto - scrolled()) * $('pin').clientHeight); if (auto >= END) pause(); }
    const to = target(); s += (to - s) * (1 - Math.exp(-dt * 8)); if (Math.abs(to - s) < .0005) s = to;
    mouse.x += (mouse.tx - mouse.x) * dt * 4; mouse.y += (mouse.ty - mouse.y) * dt * 4;
    paint(now / 1000); requestAnimationFrame(frame);
  }
  function paint(time) { view.time = time; Stage.draw(pieces(s, time), view); words(s); labels(s); }
  const run = () => { if (!running && seen) { running = true; last = performance.now(); requestAnimationFrame(frame); } };
  $('stage').addEventListener('webglcontextlost', e => { e.preventDefault(); pause(); root.classList.remove('live'); $('play').hidden = true; });      // the phone took the memory back: the still page takes over

  /* ---- Play: the film without scrolling ---- */
  const face = () => { const on = auto >= 0; $('play').lastElementChild.textContent = on ? 'Pause' : 'Play'; $('play').querySelector('path').setAttribute('d', on ? 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' : 'M8 5l11 7-11 7z'); };
  function pause() { if (auto < 0) return; const at = Math.min(auto, END); auto = -1; extra = at - scrolled(); if (Math.abs(extra) < .02) extra = 0; face(); }
  function play() { auto = target() >= END - .05 ? 0 : target(); face(); run(); }
  $('play').onclick = async () => {
    if (auto >= 0) return pause();
    if (!root.classList.contains('live')) {                  // less movement was asked for, and now this film after all
      if (!Stage.start($('stage')) || !await begin()) { $('play').hidden = true; return; }
      scrollTo(0, 0); s = 0;
    }
    play();
  };
  // A hand on the page takes over from Play. If the window swallows the scrolling, the film follows the hand itself.
  let way = 0, from = 0, since = 0, finger = 0;
  const hand = at => { pause(); way = 0; from = scrolled(); since = at; };
  const push = (px, at) => {
    if (!root.classList.contains('live')) return;
    way += px;
    if (!stuck && Math.abs(way) > 120 && at - since > 200 && Math.abs(scrolled() - from) < .001 && (way > 0 || extra > 0)) stuck = true;
    if (stuck) extra = clamp(scrolled() + extra + px * 1.4 / $('pin').clientHeight, 0, END) - scrolled();
  };
  addEventListener('touchstart', e => { if (!e.target.closest?.('#play')) hand(e.timeStamp); finger = e.touches[0].clientY; }, { passive: true });
  addEventListener('touchmove', e => { const y = e.touches[0].clientY; push(finger - y, e.timeStamp); finger = y; }, { passive: true });
  let turned = 0;
  addEventListener('wheel', e => { if (e.timeStamp - turned > 400) hand(e.timeStamp); else pause(); turned = e.timeStamp; push(e.deltaMode ? e.deltaY * 30 : e.deltaY, e.timeStamp); }, { passive: true });
  addEventListener('scroll', () => { if (auto < 0 && Math.abs(scrolled() - from) > .001 && stuck) { stuck = false; extra = 0; } }, { passive: true });
  addEventListener('keydown', e => { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(e.key)) pause(); });

  async function begin() {
    try {
      cells = await (await fetch('/static/landing/pieces.json')).json();
      await Stage.load('bowl', '/static/landing/bowl');
    } catch (_) { return false; }                            // the still page stays
    root.classList.add('live'); measure(); s = target(); paint(0); run();
    addEventListener('resize', measure); document.fonts?.ready.then(measure);
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }).observe($('film'));
    for (const n of ['parts', 'pans']) Stage.load(n, '/static/landing/' + n).catch(() => {});
    window.Film = { set(v) { s = v; seen = false; paint(3); }, get marks() { return { OPEN, SHOWN, STEP, PACE, DONE, END }; } };   // used by the checks
    return true;
  }
  face(); $('play').hidden = false;
  if (!still) begin().then(ok => { $('play').hidden = !ok; });
})();
