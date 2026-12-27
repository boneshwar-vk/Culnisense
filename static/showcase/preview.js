// The step preview of one dish (paneer butter masala, tea). Every picture is a Blender render (blender/). The page works without GSAP or Lenis:
// the scroll-driven parts are computed here from the page position, and GSAP only adds the loader, the opening and the toy.
(() => {
  const ROOT = document.body.dataset.root;             // where this dish's frames and pictures are
  const FRAMES = +document.body.dataset.frames;        // 24 frames a step, plus the empty pan
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = matchMedia('(max-width: 820px)').matches;
  const G = window.gsap;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ease = x => 1 - Math.pow(1 - clamp(x), 3);    // ease-out, for things scroll drives
  const lerp = (a, b, k) => a + (b - a) * k;
  // How far the page has scrolled through a section: 0 when its top reaches the top of the screen, 1 when its end does.
  const through = el => { const r = el.getBoundingClientRect(), run = r.height - innerHeight; return run > 0 ? clamp(-r.top / run) : clamp(1 - r.top / innerHeight); };

  // ---- smooth scrolling (off with reduced motion) ----
  let lenis = null;
  if (!reduced && window.Lenis) {
    lenis = new Lenis({ lerp: 0.11, smoothWheel: true });
    const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
    $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => { const t = $(a.getAttribute('href')); if (t) { e.preventDefault(); lenis.scrollTo(t, { duration: 1.2 }); } }));
  }

  // ---- loader and opening ----
  const loader = $('#loader');
  function opening() {
    if (!G) return;
    const tl = G.timeline({ defaults: { ease: 'expo.out' } });
    tl.from('.hero h1 .line', { yPercent: 60, opacity: 0, duration: 1.1, stagger: 0.08 })
      .from('.hero-dish img', { scale: 0.94, opacity: 0, duration: 1.2 }, 0.05)
      .from('.lede, .actions', { y: 16, opacity: 0, duration: 0.9, stagger: 0.06 }, 0.25)
      .from('.hero-float img', { opacity: 0, scale: 0.9, duration: 1, stagger: { each: 0.05, from: 'random' } }, 0.3);
  }
  if (reduced || !G) { document.documentElement.classList.add('no-loader'); opening(); }
  else {
    const tl = G.timeline({ onComplete: () => { loader.remove(); } });
    tl.to('.loader-sun', { y: 0, scale: 1, opacity: 1, duration: 0.8, ease: 'expo.out' })
      .to('.loader-spoon', { opacity: 1, duration: 0.3 }, 0.25)
      .fromTo('.loader-spoon', { rotate: -18 }, { rotate: 22, duration: 0.9, ease: 'sine.inOut' }, 0.25)
      .to('.loader-word', { opacity: 1, duration: 0.4 }, 0.4)
      .to('.loader-wipe', { clipPath: 'inset(0% 0 0 0)', duration: 0.5, ease: 'expo.inOut' }, 1.15)
      .set(['.loader-sun', '.loader-spoon', '.loader-word'], { opacity: 0 })
      .to('.loader-wipe', { clipPath: 'inset(0 0 100% 0)', duration: 0.55, ease: 'expo.inOut' }, 1.7)
      .add(opening, 1.75);
  }

  // ---- opening: ingredients drift, and lean with the pointer on three depths ----
  if (G && !reduced) {
    $$('.hero-float img').forEach((img, i) => {
      G.to(img, { y: i % 2 ? 14 : -14, rotate: `+=${i % 2 ? 6 : -6}`, duration: 3 + (i % 3) * 0.7, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: i * 0.2 });
    });
    if (matchMedia('(pointer: fine)').matches) {
      const layers = [['[data-depth="far"]', 10], ['.hero-dish', 5], ['[data-depth="near"]', 28]]
        .map(([s, d]) => ({ x: G.quickTo(s, 'x', { duration: 0.8, ease: 'power3.out' }), y: G.quickTo(s, 'y', { duration: 0.8, ease: 'power3.out' }), d }));
      $('#hero') && $('#hero').addEventListener('pointermove', e => {
        const nx = e.clientX / innerWidth - 0.5, ny = e.clientY / innerHeight - 0.5;
        layers.forEach(l => { l.x(-nx * l.d * 2); l.y(-ny * l.d * 2); });
      });
    }
  }

  // ---- the five steps: frames drawn on a canvas as the page scrolls; scrolling back separates them again ----
  const canvas = $('#pan'), g = canvas.getContext('2d'), frames = [];
  let shown = -1, want = 0;
  for (let i = 0; i < FRAMES; i++) {
    const im = new Image(); im.decoding = 'async';
    im.onload = () => { if (Math.abs(i - want) < 3) shown = -1; };
    frames.push(im);
  }
  // the first frame at once, the rest in order once the page has settled, so the opening is not held up
  frames[0].src = ROOT + 'frames/f_000.webp';
  const loadRest = () => frames.forEach((im, i) => { if (i) im.src = ROOT + `frames/f_${String(i).padStart(3, '0')}.webp`; });
  if (document.readyState === 'complete') setTimeout(loadRest, 300); else addEventListener('load', () => setTimeout(loadRest, 300));
  function sizeCanvas() {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr); shown = -1;
  }
  function drawFrame(i) {
    let k = i;                                          // the nearest frame that has arrived
    for (let d = 0; d < FRAMES; d++) { if (frames[i - d]?.complete && frames[i - d].naturalWidth) { k = i - d; break; } if (frames[i + d]?.complete && frames[i + d].naturalWidth) { k = i + d; break; } }
    if (k === shown || !frames[k]?.naturalWidth) return;
    shown = k; g.drawImage(frames[k], 0, 0, canvas.width, canvas.height);
  }
  const cook = $('#cook'), steps = $$('#steps li'), meter = $('#meter');
  let lastStep = -1;
  function cookUpdate() {
    const p = through(cook);
    want = Math.round(p * (FRAMES - 1)); drawFrame(want);
    meter.style.transform = `scaleX(${p})`;
    const n = steps.length, s = Math.min(n - 1, Math.floor(p * n + 0.0001));
    if (s !== lastStep) { lastStep = s; steps.forEach((li, i) => { li.className = i === s ? 'now' : i < s ? 'done' : ''; }); }
  }

  // ---- spoon lift: down into the gravy, a cube comes up with it, a few drops fall ----
  const lift = $('#lift') || null, spoon = $('.lift-spoon'), spE = $('.sp-empty'), spF = $('.sp-full'), less = $('.lift-less'), drops = $$('.drop');
  function liftUpdate() {
    if (!lift) return;
    const r = lift.getBoundingClientRect();
    const p = clamp((innerHeight * 0.85 - r.top) / (r.height * 0.9));
    const down = ease(p / 0.4), up = ease((p - 0.5) / 0.4), got = p > 0.45;
    const y = lerp(-200, -80, down) - up * 110;
    spoon.style.transform = `translate(-86%, ${y}%) rotate(${lerp(-6, 0, down) - up * 4}deg)`;
    spE.style.opacity = got ? 0 : 1; spF.style.opacity = got ? 1 : 0; less.style.opacity = got ? 1 : 0;
    drops.forEach((d, i) => {
      const k = clamp((p - 0.55 - i * 0.07) / 0.25);
      d.style.opacity = k > 0 && k < 1 ? 1 - k * 0.6 : 0;
      d.style.transform = `translate(${i * 9 - 6}px, ${k * k * 260}px) scale(${1 - k * 0.3})`;
    });
  }

  // ---- gravy curtain: a wave rises up the screen and stays, so the next section starts in tomato red ----
  const curtain = $('#curtain'), wave = $('#wavePath');
  function curtainUpdate() {
    if (!curtain) return;
    const p = through(curtain), t = 1000 * (1 - ease(p / 0.7)) - 60 * ease(p / 0.7), w = 90 * Math.sin(p * Math.PI);
    wave.setAttribute('d', `M0 1000 L0 ${t + w} C360 ${t - w} 720 ${t + w * 1.4} 1080 ${t - w * 0.6} S1440 ${t + w * 0.4} 1440 ${t} L1440 1000 Z`);
  }

  // ---- finale: the ingredients close in on the dish ----
  const finale = $('#finale'), orbit = $$('.orbit img'), ring = $('.orbit'), plate = $('.finale-dish');
  function finaleUpdate() {
    if (!finale) return;
    const r = finale.getBoundingClientRect(), p = clamp((innerHeight - r.top) / (innerHeight + r.height * 0.4));
    const d = plate.getBoundingClientRect();                // circle the dish itself, flattened like the table it sits on
    ring.style.left = (d.left + d.width / 2 - r.left) + 'px'; ring.style.top = (d.top + d.height * 0.45 - r.top) + 'px';
    const rx = lerp(Math.min(innerWidth * 0.48, 640), d.width * 0.58, ease(p)), ry = rx * 0.42, spin = p * 70;
    orbit.forEach(img => {
      const a = (parseFloat(img.style.getPropertyValue('--a')) + spin) * Math.PI / 180;
      img.style.transform = `translate(${Math.cos(a) * rx}px, ${Math.sin(a) * ry}px)`;
      img.style.zIndex = Math.sin(a) > 0 ? 2 : 0;           // the near half passes in front of the dish
    });
  }

  let ticking = false;
  function update() { ticking = false; cookUpdate(); liftUpdate(); curtainUpdate(); finaleUpdate(); }
  const request = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener('scroll', request, { passive: true });
  addEventListener('resize', () => { sizeCanvas(); request(); });
  frames[0].addEventListener('load', request);
  sizeCanvas(); update();
  setInterval(() => { if (shown !== Math.round(through(cook) * (FRAMES - 1))) drawFrame(want); }, 250);   // a frame that arrives late still shows

  // ---- make your own bowl: a visual toy. Each tap throws an ingredient along a curve into the kadhai ----
  if (!$('#bowl')) return;
  const items = $('#bowlItems'), gravy = $('#bowlGravy'), done = $('#bowlDone'), said = $('#buildSaid');
  const IMG = { paneer: 'paneer', butter: 'butter', cashew: 'cashew', chilli: 'chilli' };
  const SIZE = { paneer: 13, butter: 14, cashew: 8, chilli: 15 };
  let count = 0, served = false;
  function spot() {                                       // somewhere inside the round of the kadhai, in percent
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 0.38;
    return [50 + Math.cos(a) * r * 100, 50 + Math.sin(a) * r * 100];
  }
  function land(kind, x, y) {
    if (kind === 'cream') {                              // a spiral of cream, drawn, not a picture
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      let d = ''; for (let a = 0; a <= 5 * Math.PI; a += 0.15) { const r = 4 + a * 2.6; d += (a ? 'L' : 'M') + (50 + Math.cos(a) * r).toFixed(1) + ' ' + (50 + Math.sin(a) * r * 0.62).toFixed(1); }
      c.setAttribute('viewBox', '0 0 100 100'); c.setAttribute('class', 'cream'); path.setAttribute('d', d); c.append(path);
      c.style.left = x + '%'; c.style.top = y + '%'; items.append(c); return c;
    }
    const im = new Image(); im.src = ROOT + `assets/${IMG[kind]}.webp`; im.alt = '';
    im.style.cssText = `left:${x}%;top:${y}%;width:${SIZE[kind]}%;rotate:${Math.random() * 60 - 30}deg;filter:drop-shadow(0 6px 6px rgba(0,0,0,.45))`;
    items.append(im); return im;
  }
  function add(kind, from) {
    if (served) reset();
    if (kind === 'gravy') {
      if (G && !reduced) G.to(gravy, { scale: 1, opacity: 1, duration: 0.7, ease: 'expo.out' }); else { gravy.style.opacity = 1; gravy.style.transform = 'none'; }
      said.textContent = 'Gravy added'; return;
    }
    if (count >= 28) { said.textContent = 'The kadhai is full'; return; }
    count++;
    const [x, y] = kind === 'cream' ? [50, 48] : spot();
    const box = items.getBoundingClientRect(), tx = box.left + box.width * x / 100, ty = box.top + box.height * y / 100;
    const target = land(kind, x, y);
    said.textContent = kind.charAt(0).toUpperCase() + kind.slice(1) + ' added';
    if (!G || reduced) return;
    G.set(target, { opacity: 0 });
    const fr = from.getBoundingClientRect(), sx = fr.left + fr.width * 0.2, sy = fr.top + fr.height / 2;
    const fly = kind === 'cream' ? Object.assign(document.createElement('span'), { className: 'dot-cream flyer' }) : Object.assign(new Image(), { src: ROOT + `assets/${IMG[kind]}.webp`, className: 'flyer', alt: '' });
    document.body.append(fly);
    const cx = (sx + tx) / 2, cy = Math.min(sy, ty) - 180, o = { t: 0 };
    G.to(o, { t: 1, duration: 0.75, ease: 'power2.inOut',
      onUpdate: () => { const t = o.t, u = 1 - t; fly.style.transform = `translate(${u * u * sx + 2 * u * t * cx + t * t * tx - 36}px, ${u * u * sy + 2 * u * t * cy + t * t * ty - 36}px) rotate(${t * 220}deg) scale(${1 - t * 0.35})`; },
      onComplete: () => { fly.remove(); G.fromTo(target, { opacity: 1, scale: 1.25 }, { scale: 1, duration: 0.35, ease: 'expo.out' }); } });
  }
  function reset() {
    items.replaceChildren(); count = 0; served = false;
    if (G) { G.killTweensOf([gravy, done, items]); G.set(gravy, { scale: 0.2, opacity: 0 }); G.set(done, { opacity: 0 }); G.set(items, { opacity: 1 }); }
    else { gravy.style.opacity = 0; done.style.opacity = 0; items.style.opacity = 1; }
  }
  $$('#chips button').forEach(b => b.addEventListener('click', () => add(b.dataset.add, b)));
  $('#empty').addEventListener('click', () => { reset(); said.textContent = 'The kadhai is empty again'; });
  $('#serve').addEventListener('click', () => {
    served = true; said.textContent = 'Served';
    if (G && !reduced) { G.to([items, gravy], { opacity: 0, duration: 0.4 }); G.fromTo(done, { opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1, duration: 0.8, ease: 'expo.out' }); }
    else { items.style.opacity = 0; gravy.style.opacity = 0; done.style.opacity = 1; }
  });
})();
