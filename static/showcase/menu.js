// Pick a dish: an endless circle of Blender-rendered dishes. The dish in front sets the colours, and its ingredients circle it.
// One number, pos, drives everything (dishes, ingredients, colours, words), so nothing can get out of step or overlap.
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
  const $ = s => document.querySelector(s);
  const track = $('#track'), thumbs = $('#thumbs'), info = $('.info'), under = $('#under'), over = $('#over');
  const N = DISHES.length, STEP = 0.62;                    // the angle between two dishes on the circle
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const wrap = i => ((i % N) + N) % N;
  const away = (k, p) => { const d = wrap(k - p); return d > N / 2 ? d - N : d; };      // how far dish k is from the front, the short way round
  const soft = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

  // ---- everything is made once and only moved afterwards ----
  const slides = DISHES.map((d, i) => {
    const b = document.createElement('button'), im = new Image();
    b.className = 'dish'; b.type = 'button'; b.setAttribute('aria-label', d.name);
    im.alt = ''; im.draggable = false; im.onload = measure; im.src = DIR + `dish/${d.id}.webp`; if (im.decode) im.decode().catch(() => {});
    b.append(im); track.append(b);
    b.addEventListener('click', () => { if (dragged) return; i === now && Math.abs(goal - pos) < 0.3 ? choose() : go(i); });
    const ings = d.ing.map((name, j) => {
      const el = new Image(); el.className = 'ing'; el.alt = ''; el.draggable = false; el.src = DIR + `ing/${name}.webp`; if (el.decode) el.decode().catch(() => {});
      track.append(el); return { el, a: (j / d.ing.length) * Math.PI * 2, s: SIZE[name] || 1 };
    });
    const t = document.createElement('li'), tb = document.createElement('button'), ti = new Image();
    tb.type = 'button'; tb.setAttribute('aria-label', d.name); ti.src = im.src; ti.alt = '';
    tb.append(ti); tb.addEventListener('click', () => go(i)); t.append(tb); thumbs.append(t);
    return { b, im, tb, ings, w: 0, h: 0, shown: null, lit: null };
  });

  // ---- sizes, read only when the window changes ----
  let W = 0, H = 0, space = 0, base = 80;
  function measure() {
    W = track.clientWidth; H = track.clientHeight;
    const phone = innerWidth <= 820 || innerHeight <= 500, box = phone ? W * 0.8 : Math.min(W * 0.48, 680);
    space = phone ? W * 0.86 : Math.min(W * 0.47, 820); base = clamp(Math.min(box, H * 1.3) * 0.15, 34, 112);
    slides.forEach(s => {
      const nw = s.im.naturalWidth || 900, nh = s.im.naturalHeight || 520, k = Math.min(box / nw, H * 0.7 / nh, 1.1);
      s.w = nw * k; s.h = nh * k; s.im.style.width = s.w + 'px'; s.im.style.height = s.h + 'px';
      s.b.style.width = s.w + 'px'; s.b.style.height = s.h + 'px'; s.b.style.marginLeft = -s.w / 2 + 'px'; s.b.style.marginTop = -s.h / 2 + 'px';
      s.ings.forEach(g => { const z = base * g.s; g.el.style.width = z + 'px'; });
    });
  }

  // ---- moving: goal is where the hand asks for, pos follows it smoothly ----
  let pos = 0, goal = 0, now = -1, spin = 0, gather = 0, leaving = false, dragged = false;
  const go = i => { goal = Math.round(goal) + away(i, Math.round(goal)); if (reduced) pos = goal; };
  const by = n => { goal = Math.round(goal) + n; if (reduced) pos = goal; };

  function focus(i) {                                       // the words change while they are out of sight, half way between two dishes
    if (i === now) return;
    now = i;
    const d = DISHES[i], root = document.documentElement.style;
    root.setProperty('--accent', d.accent); root.setProperty('--bg', d.bg);
    document.querySelector('meta[name="theme-color"]').content = d.bg;
    $('#name').textContent = d.name;
    $('#facts').textContent = `${d.region} · about ${d.min} minutes on the stove · ${d.steps} steps`;
    $('#uses').textContent = d.uses;
    const steps = $('#go'), cook = $('#cook');
    steps.hidden = !d.preview; steps.href = `/demo/${d.id}`;
    cook.href = `/?dish=${d.id}`; cook.className = d.preview ? 'btn ghost' : 'btn';
    slides.forEach((s, k) => { s.tb.setAttribute('aria-current', k === i); s.b.tabIndex = k === i ? 0 : -1; });
  }

  let painted = null;
  function colours() {                                      // two layers: the dish behind, and the next one fading in over it
    const a = Math.floor(pos), key = wrap(a);
    if (key !== painted) { painted = key; paint(under, DISHES[key]); paint(over, DISHES[wrap(a + 1)]); }
    over.style.opacity = soft(pos - a);
  }
  function paint(el, d) { el.style.background = `radial-gradient(48% 58% at 50% 42%, ${d.glow} 0%, transparent 76%), ${d.bg}`; }

  function draw() {
    slides.forEach((s, k) => {
      const d = away(k, pos), show = Math.abs(d) < 2.4;
      if (show !== s.shown) { s.shown = show; s.b.style.visibility = show ? '' : 'hidden'; }
      const c = Math.cos(d * STEP), x = W / 2 + Math.sin(d * STEP) / Math.sin(STEP) * space, y = H * 0.52 - (1 - c) * H * 0.16, z = Math.round(c * 100) + 100;
      if (show) {
        s.b.style.transform = `translate3d(${x}px,${y}px,0) scale(${(0.3 + 0.7 * c * c) * (1 + 0.1 * (k === now ? gather : 0))})`;
        s.b.style.opacity = clamp(1.15 - Math.abs(d) * 0.55, 0, 1); s.b.style.zIndex = z;
      }
      // A dish's ingredients are gone before it is half way out, and the next one's come only after that: never two sets at once.
      const near = soft(1 - Math.abs(d) / 0.45), lit = near > 0.002;
      if (lit !== s.lit) { s.lit = lit; s.ings.forEach(g => { g.el.style.visibility = lit ? 'visible' : 'hidden'; }); }
      if (!lit) return;
      const out = (1 + (1 - near) * 0.35) * (1 - 0.95 * gather), rx = Math.max(s.w * 0.62, 150) * out, ry = Math.max(s.h * 0.5, 90) * out;
      s.ings.forEach(g => {
        const a = g.a + spin, sin = Math.sin(a), deep = (sin + 1) / 2, half = base * g.s / 2;
        g.el.style.transform = `translate3d(${x + Math.cos(a) * rx - half}px,${y + sin * ry - half}px,0) rotate(${Math.cos(a) * 16}deg) scale(${0.72 + 0.4 * deep})`;
        g.el.style.opacity = near * (0.6 + 0.4 * deep) * (1 - gather * gather);
        g.el.style.zIndex = sin > 0 ? z + 1 : z - 1;             // the far half passes behind the dish
      });
    });
    const off = Math.abs(pos - Math.round(pos));
    focus(wrap(Math.round(pos))); colours();
    info.style.opacity = soft(1 - off / 0.42); info.style.transform = `translate3d(0,${soft(off / 0.5) * 14}px,0)`;
  }

  let last = performance.now();
  function frame(t) {
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    pos += (goal - pos) * (1 - Math.exp(-dt * (down && dragged ? 22 : 7.5)));
    if (Math.abs(goal - pos) < 0.0004) pos = goal;
    if (!reduced) spin += dt * 0.24;
    if (leaving) gather = Math.min(1, gather + dt / 0.55);
    draw(); requestAnimationFrame(frame);
  }

  // ---- ways to move: arrows, keys, wheel and trackpad, dragging and swiping. It always comes to rest on a dish ----
  $('#prev').addEventListener('click', () => by(-1));
  $('#next').addEventListener('click', () => by(1));
  addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); by(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); by(-1); }
  });
  let from = null, rest = 0;
  function settle(start, moved) { goal = start + (Math.abs(moved) > 0.1 ? Math.sign(moved) * Math.max(1, Math.round(Math.abs(moved))) : 0); if (reduced) pos = goal; }
  addEventListener('wheel', e => {
    e.preventDefault();
    if (e.ctrlKey || leaving) return;
    if (from === null) from = Math.round(goal);
    const d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 30 : 1);
    goal = clamp(goal + clamp(d, -140, 140) * 0.0022, pos - 1.4, pos + 1.4);
    clearTimeout(rest); rest = setTimeout(() => { settle(from, goal - from); from = null; }, 110);
  }, { passive: false });

  let down = null;
  track.addEventListener('pointerdown', e => {
    if (e.button || leaving) return;
    down = { id: e.pointerId, x: e.clientX, goal: Math.round(goal), lastX: e.clientX, lastT: e.timeStamp, v: 0 }; dragged = false;
  });
  addEventListener('pointermove', e => {
    if (!down || e.pointerId !== down.id) return;
    const dx = e.clientX - down.x;
    if (!dragged && Math.abs(dx) > 6) { dragged = true; track.setPointerCapture(down.id); track.classList.add('dragging'); }
    if (!dragged) return;
    const dt = Math.max(1, e.timeStamp - down.lastT); down.v = 0.7 * down.v + 0.3 * (e.clientX - down.lastX) / dt; down.lastX = e.clientX; down.lastT = e.timeStamp;
    goal = down.goal - dx / space;
  });
  function up(e) {
    if (!down || e.pointerId !== down.id) return;
    const d = down; down = null; track.classList.remove('dragging');
    if (!dragged) return;
    const flick = e.timeStamp - d.lastT < 80 ? d.v : 0;       // px per ms at the moment of letting go
    settle(d.goal, goal - d.goal - clamp(flick * 0.35, -1.2, 1.2));
    setTimeout(() => { dragged = false; });
  }
  addEventListener('pointerup', up); addEventListener('pointercancel', up);

  // ---- choosing: the ingredients fall into the dish, its colour fills the screen, then the next page opens ----
  function choose() {
    if (leaving) return;
    const d = DISHES[now];
    if (reduced) return open(d);
    leaving = true; $('#wipe').classList.add('on'); setTimeout(() => open(d), 900);
  }
  function back() { leaving = false; gather = 0; $('#wipe').classList.remove('on'); }
  function open(d) { location.href = d.preview ? `/demo/${d.id}` : `/?dish=${d.id}`; }
  $('#go').addEventListener('click', e => { e.preventDefault(); choose(); });
  $('#cook').addEventListener('click', e => { if (!DISHES[now].preview) { e.preventDefault(); choose(); } });
  addEventListener('pageshow', e => { if (e.persisted) back(); });          // the browser's back button

  // a link like /demo#tea starts on that dish
  const start = Math.max(0, DISHES.findIndex(d => d.id === location.hash.slice(1)));
  pos = goal = start; measure(); new ResizeObserver(measure).observe(track);
  requestAnimationFrame(frame);
})();
