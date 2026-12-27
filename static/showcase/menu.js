// Pick a dish: a sideways scroll of Blender-rendered dishes. The dish in front sets the colours, and its ingredients circle it.
// Choosing one opens its step preview (paneer butter masala, tea) or goes straight to cooking in the app.
(() => {
  const DIR = '/static/showcase/menu/';
  // Facts come from app/recipes_data.py (region, minutes on the stove, number of steps, ingredients).
  // Colours: a dark ground, an accent and a glow taken from the food itself.
  const DISHES = [
    { id: 'paneer-butter-masala', name: 'Paneer butter masala', region: 'North', min: 29, steps: 5, preview: true,
      uses: 'Paneer, tomatoes, onion, cashews, butter, Kashmiri chilli and cream',
      ing: ['paneer', 'tomato', 'butter', 'cashew', 'onion', 'chilli'], bg: '#1c120d', accent: '#e3a93b', glow: '#5a2614' },
    { id: 'tea', name: 'Tea', region: 'All India', min: 10, steps: 4, preview: true,
      uses: 'Water, milk, tea leaves and sugar',
      ing: ['tea-leaves', 'milk', 'sugar', 'tea-leaves', 'sugar'], bg: '#17110c', accent: '#e0a868', glow: '#4a2e18' },
    { id: 'masala-chai', name: 'Masala chai', region: 'All India', min: 11, steps: 4,
      uses: 'Water, milk, tea leaves, sugar, ginger and cardamom',
      ing: ['ginger', 'cardamom', 'tea-leaves', 'milk', 'sugar', 'cardamom'], bg: '#160f0b', accent: '#d39253', glow: '#4d2c14' },
    { id: 'dal-tadka', name: 'Dal tadka', region: 'North', min: 16, steps: 4,
      uses: 'Toor dal, cumin, garlic, onion, tomato, ghee and turmeric',
      ing: ['lentils', 'cumin', 'garlic', 'onion', 'tomato', 'butter'], bg: '#191407', accent: '#f2b544', glow: '#5c4410' },
    { id: 'chana-masala', name: 'Chana masala', region: 'North', min: 25, steps: 4,
      uses: 'Chickpeas, onion, tomatoes, ginger garlic paste and chana masala',
      ing: ['chickpea', 'onion', 'tomato', 'ginger', 'garlic', 'chickpea'], bg: '#1a0f0a', accent: '#d07a36', glow: '#4f2410' },
    { id: 'plain-dosa', name: 'Plain dosa', region: 'South', min: 5, steps: 3,
      uses: 'Dosa batter of rice and urad dal, with oil or ghee',
      ing: ['rice', 'lentils', 'butter', 'curry-leaf', 'coconut'], bg: '#15120d', accent: '#e4ad63', glow: '#3f3220' },
    { id: 'misal-pav', name: 'Misal pav', region: 'West', min: 42, steps: 7,
      uses: 'Sprouted moth beans, onion, tomato, dry coconut, misal masala, farsan and pav',
      ing: ['sprouts', 'onion', 'tomato', 'coconut', 'sev', 'pav'], bg: '#1c0b08', accent: '#ea5a37', glow: '#5c1408' },
    { id: 'pav-bhaji', name: 'Pav bhaji', region: 'West', min: 31, steps: 6,
      uses: 'Potatoes, peas, onion, capsicum, tomatoes, butter and pav',
      ing: ['potato', 'peas', 'capsicum', 'tomato', 'butter', 'pav'], bg: '#1d0d08', accent: '#f0743a', glow: '#5e2210' },
    { id: 'sev-tameta', name: 'Sev tameta', region: 'West', min: 20, steps: 6,
      uses: 'Ripe tomatoes, thick sev, green chilli, jaggery and coriander',
      ing: ['tomato', 'sev', 'green-chilli', 'coriander', 'cumin', 'tomato'], bg: '#1c0a08', accent: '#f2c14e', glow: '#5a1a10' },
    { id: 'alur-dom', name: 'Alur dom', region: 'East', min: 25, steps: 5,
      uses: 'Small potatoes, tomatoes, ginger, green chilli, bay leaf and mustard oil',
      ing: ['potato', 'tomato', 'ginger', 'green-chilli', 'bay-leaf', 'coriander'], bg: '#1b0e08', accent: '#ea8d3e', glow: '#56300f' },
    { id: 'rava-kesari', name: 'Rava kesari', region: 'South', min: 15, steps: 4,
      uses: 'Rava, sugar, ghee, cardamom, cashews, raisins and saffron',
      ing: ['rava', 'cashew', 'raisin', 'cardamom', 'saffron', 'butter'], bg: '#1d1206', accent: '#f7a531', glow: '#6a3a08' }
  ];
  const SIZE = { chilli: 1.3, 'green-chilli': 1.2, 'bay-leaf': 1.1, sev: 1.1, pav: 1.2, milk: 0.9, onion: 0.8, cashew: 0.75, raisin: 0.6, cardamom: 0.6,
    garlic: 0.7, chickpea: 0.7, peas: 0.9, sugar: 0.6, coriander: 0.8, 'curry-leaf': 0.85, saffron: 0.8, cumin: 0.9, butter: 0.9 };

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const G = window.gsap;
  const $ = s => document.querySelector(s);
  const track = $('#track'), orbit = $('#orbit'), thumbs = $('#thumbs');
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

  // ---- build the scroll and the row of small pictures ----
  const slides = DISHES.map((d, i) => {
    const li = document.createElement('li'), b = document.createElement('button'), im = new Image();
    b.className = 'dish'; b.type = 'button'; b.setAttribute('aria-label', d.name);
    im.src = DIR + `dish/${d.id}.webp`; im.alt = ''; im.decoding = 'async'; if (i > 2) im.loading = 'lazy';
    b.append(im); li.append(b); track.append(li);
    b.addEventListener('click', () => { if (dragged) return; i === now ? choose() : go(i); });
    const t = document.createElement('li'), tb = document.createElement('button'), ti = new Image();
    tb.type = 'button'; tb.setAttribute('aria-label', d.name); ti.src = im.src; ti.alt = ''; ti.loading = 'lazy';
    tb.append(ti); tb.addEventListener('click', () => go(i)); t.append(tb); thumbs.append(t);
    return { li, b, im, tb };
  });

  // ---- which dish is in front ----
  let now = -1;
  const width = () => slides[0].li.getBoundingClientRect().width;
  const go = (i, smooth = !reduced) => { i = clamp(i, 0, DISHES.length - 1); track.scrollTo({ left: i * width(), behavior: smooth ? 'smooth' : 'auto' }); };
  function focus(i) {
    if (i === now) return;
    const old = now; now = i;
    const d = DISHES[i], root = document.documentElement.style;
    root.setProperty('--bg', d.bg); root.setProperty('--accent', d.accent); root.setProperty('--glow', d.glow);
    document.querySelector('meta[name="theme-color"]').content = d.bg;
    $('#name').textContent = d.name;
    $('#facts').textContent = `${d.region} · about ${d.min} minutes on the stove · ${d.steps} steps`;
    $('#uses').textContent = d.uses;
    const go_ = $('#go'), cook = $('#cook');
    go_.hidden = !d.preview; go_.href = `/showcase/${d.id}`;
    cook.href = `/?dish=${d.id}`; cook.className = d.preview ? 'btn ghost' : 'btn';
    $('#count').textContent = `${i + 1} of ${DISHES.length}`;
    slides.forEach((s, k) => { s.tb.setAttribute('aria-current', k === i); s.b.tabIndex = k === i ? 0 : -1; });
    swapOrbit(d, old < 0);
    if (G && !reduced && old >= 0) G.fromTo(['#name', '#facts', '#uses'], { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: 'expo.out', stagger: 0.04 });
  }

  // ---- ingredients circling the dish in front ----
  let items = [], spin = 0;
  function swapOrbit(d, first) {
    const leaving = items; items = [];
    leaving.forEach(it => {
      it.leaving = true;
      if (G && !reduced) G.to(it, { k: 2.4, o: 0, duration: 0.45, ease: 'power2.in', onComplete: () => it.el.remove() }); else it.el.remove();
    });
    d.ing.forEach((name, j) => {
      const el = new Image(); el.src = DIR + `ing/${name}.webp`; el.alt = ''; orbit.append(el);
      const it = { el, a: (j / d.ing.length) * Math.PI * 2, s: SIZE[name] || 1, k: first || reduced || !G ? 1 : 2.2, o: first || reduced || !G ? 1 : 0 };
      if (G && !reduced && !first) G.to(it, { k: 1, o: 1, duration: 0.8, ease: 'expo.out', delay: 0.12 + j * 0.04 });
      items.push(it);
    });
  }
  function drawOrbit(dt) {
    if (now < 0) return;
    const r = slides[now].im.getBoundingClientRect(), box = orbit.parentElement.getBoundingClientRect();
    if (!r.width) return;
    const cx = r.left + r.width / 2 - box.left, cy = r.top + r.height * 0.5 - box.top;
    const rx = Math.max(r.width * 0.66, 170), ry = Math.max(r.height * 0.78, 120), base = clamp(r.width * 0.15, 56, 130);
    if (!reduced) spin += dt * 0.22;
    [...items].forEach(it => {
      const a = it.a + spin, x = cx + Math.cos(a) * rx * it.k, y = cy + Math.sin(a) * ry * it.k * 0.62, depth = (Math.sin(a) + 1) / 2;   // 0 far, 1 near
      const size = base * it.s * (0.72 + 0.4 * depth);
      it.el.style.width = size + 'px';
      it.el.style.transform = `translate(${x}px, ${y}px) rotate(${Math.cos(a * 1.3) * 18}deg)`;
      it.el.style.opacity = it.o * (0.55 + 0.45 * depth);
      it.el.style.filter = `drop-shadow(0 14px 14px rgba(0,0,0,.55)) blur(${(1 - depth) * 1.6}px) brightness(${0.7 + 0.3 * depth})`;
      it.el.style.zIndex = depth > 0.5 ? 3 : 1;
    });
  }

  // ---- the scroll gives depth: the dish in front is large, the ones beside it smaller and dimmer ----
  function drawTrack() {
    const w = width(), x = track.scrollLeft, mid = x / w;
    slides.forEach((s, k) => {
      const d = k - mid, a = Math.min(Math.abs(d), 2);
      s.b.style.transform = `translateY(${a * 18}px) scale(${1 - a * 0.26})`;
      s.b.style.opacity = 1 - a * 0.33;
    });
    focus(clamp(Math.round(mid), 0, DISHES.length - 1));
  }
  let last = performance.now();
  function frame(t) { const dt = Math.min(0.05, (t - last) / 1000); last = t; drawTrack(); drawOrbit(dt); requestAnimationFrame(frame); }

  // ---- ways to move: arrows, keys, the wheel, dragging with a mouse, touch (native) ----
  $('#prev').addEventListener('click', () => go(now - 1));
  $('#next').addEventListener('click', () => go(now + 1));
  addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(now + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(now - 1); }
    else if (e.key === 'Enter' && document.activeElement === track) choose();
  });
  let wheelLock = 0;
  addEventListener('wheel', e => {                        // a vertical wheel moves sideways, one dish at a time
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;   // trackpads already scroll sideways
    e.preventDefault();
    if (Date.now() < wheelLock || Math.abs(d) < 8) return;
    wheelLock = Date.now() + 420; go(now + Math.sign(d));
  }, { passive: false });
  let down = null, dragged = false;
  track.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; down = { x: e.clientX, left: track.scrollLeft }; dragged = false; });
  addEventListener('pointermove', e => {
    if (!down) return;
    const dx = e.clientX - down.x;
    if (!dragged && Math.abs(dx) > 6) { dragged = true; track.classList.add('dragging'); }
    if (dragged) track.scrollLeft = down.left - dx;
  });
  addEventListener('pointerup', e => {
    if (!down) return;
    const dx = e.clientX - down.x; down = null;
    if (!dragged) return;
    track.classList.remove('dragging');
    const w = width(), from = Math.round((track.scrollLeft + dx) / w);
    go(Math.abs(dx) > w * 0.12 ? from - Math.sign(dx) * Math.max(1, Math.round(Math.abs(dx) / w)) : from);
    setTimeout(() => { dragged = false; }, 0);
  });

  // ---- choosing: the ingredients fall into the dish, the colour of the dish fills the screen, then its page opens ----
  let leaving = false;
  function choose() {
    if (leaving) return;
    const d = DISHES[now], url = d.preview ? `/showcase/${d.id}` : `/?dish=${d.id}`;
    if (reduced || !G) { location.href = url; return; }
    leaving = true;
    G.to(items, { k: 0.05, o: 0, duration: 0.55, ease: 'power3.in', stagger: 0.03 });
    G.to(slides[now].im, { scale: 1.12, duration: 0.7, ease: 'expo.out' });
    G.to('#wipe', { clipPath: 'circle(150% at 50% 45%)', duration: 0.6, ease: 'expo.inOut', delay: 0.35, onComplete: () => { location.href = url; } });
  }
  $('#go').addEventListener('click', e => { e.preventDefault(); choose(); });
  $('#cook').addEventListener('click', e => {
    if (DISHES[now].preview) return;                      // "Start cooking" beside "See the steps" goes straight to the app
    e.preventDefault(); choose();
  });
  addEventListener('pageshow', e => { if (e.persisted) { leaving = false; G && G.set('#wipe', { clipPath: 'circle(0% at 50% 45%)' }); } });   // back button

  // a link like /showcase#tea starts on that dish
  const start = Math.max(0, DISHES.findIndex(d => d.id === location.hash.slice(1)));
  requestAnimationFrame(() => { go(start, false); requestAnimationFrame(frame); });
  if (G && !reduced) G.from('.info > *, .controls, .thumbs', { y: 18, opacity: 0, duration: 0.9, ease: 'expo.out', stagger: 0.05, delay: 0.1 });
})();
