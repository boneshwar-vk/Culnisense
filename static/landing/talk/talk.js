// The short film on the home page: a cook talks to the app beside the pan, all five steps of one dish, in six languages.
// The picture is a function of one number, the time in the sound, so it can be stopped, moved and played again.
// scene.json says when each word is spoken and how loud each of five bands of the voice is; the words themselves stand in the page.
(() => {
  const film = document.getElementById('film'), $ = c => film.querySelector(c), HERE = '/static/landing/talk/';
  const canvas = $('canvas'), ctx = canvas.getContext('2d'), cap = $('.cap'), step = $('.step'), bar = $('input'), clock = $('.clock'), still = matchMedia('(prefers-reduced-motion:reduce)');
  if (!ctx) return;                                          // the words stay
  const lines = [...film.querySelectorAll('.talk>div')].map(d => ({ you: d.className === 'you', name: d.querySelector('dt').textContent, text: d.querySelector('dd').textContent, lang: d.lang, english: d.querySelector('.en')?.textContent || '', step: +d.dataset.step }));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
  const ramp = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const W = 896, H = 1120, PAN = { x: 30, y: 390, k: 600 / 880 };      // the drawing, and where the pan stands in it
  const FOOD = [PAN.x + 445 * PAN.k, PAN.y + 275 * PAN.k];             // the middle of what is in the pan
  const sound = new Audio(); sound.preload = 'none';
  const PICTURES = ['kitchen', 'raw', 'golden', 'tomatoes', 'blended', 'simmer', 'dish', 'spatula', 'ginger', 'garlic', 'tomato', 'butter', 'bayleaf', 'chilli', 'paneer', 'garampowder', 'kasuri', 'cream'];
  // what falls in: the line and the word of it that names the thing, then the picture, its place, its width and how it leans
  const FALLS = [[3, 0, 'ginger', 150, 170, -.25], [3, 1, 'garlic', 318, 118, .18], [3, 2, 'tomato', 480, 168, .2],
    [7, 3, 'butter', 150, 164, -.12], [7, 4, 'bayleaf', 318, 84, .35], [7, 6, 'chilli', 480, 118, .2],
    [9, 0, 'paneer', 112, 158, -.14], [9, 1, 'garampowder', 262, 128, .1], [9, 3, 'kasuri', 404, 136, -.1], [9, 6, 'cream', 538, 124, .14]];
  const pics = {}; let scene, asked, frame = 0, seen = 0, seenAt = 0, wide = 0, ended = false;

  // ---- what is needed, fetched when the reader comes near ----
  const picture = name => new Promise((ok, no) => { const i = new Image(); i.onload = () => { pics[name] = i; ok(); }; i.onerror = no; i.src = HERE + name + '.webp'; });
  function load() {
    return asked ||= Promise.all([fetch(HERE + 'scene.json').then(r => r.json()), ...PICTURES.map(picture)]).then(([s]) => {
      s.lines.forEach((l, i) => Object.assign(l, lines[i], { said: lines[i].text.split(' ') })); scene = s;
      bar.max = s.long;
      const cuts = [0, ...s.lines.filter((l, i) => i && l.lang !== s.lines[i - 1].lang).map(l => l.at - .15), s.long];      // one part of the bar for each language
      $('.track').replaceChildren(...cuts.slice(1).map((_, i) => { const e = document.createElement('i'); e.from = cuts[i]; e.to = cuts[i + 1]; e.style.flexGrow = e.to - e.from; return e; }));
      sound.preload = 'metadata'; if (!sound.src) sound.src = HERE + 'scene.mp3';      // it may be playing already
      fit();
    }).catch(() => { asked = null; film.classList.remove('on'); });      // no film: the words are shown instead
  }

  // ---- the picture at one moment ----
  const at = (line, word) => word === undefined ? scene.lines[line].at : scene.lines[line].words[word];      // the words that move the picture
  function level(band, t) { const x = t * scene.fps, i = Math.floor(x), b = scene.bands[band]; return mix(+b[i] || 0, +b[i + 1] || 0, x - i) / 9; }
  function round(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
  function food(pic, x, y, turn, alpha) {                    // laid flat in the pan, turned as if seen from above
    if (alpha <= 0) return;
    const flat = .56;
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(...FOOD); ctx.scale(1, flat); ctx.rotate(turn); ctx.scale(1, 1 / flat);
    ctx.drawImage(pics[pic], PAN.x + x * PAN.k - FOOD[0], PAN.y + y * PAN.k - FOOD[1], pics[pic].width * PAN.k, pics[pic].height * PAN.k); ctx.restore();
  }
  function sunk(x, y, w) { ctx.beginPath(); ctx.rect(0, 0, W, y); ctx.moveTo(x + w, y); ctx.ellipse(x, y, w, w * .3, 0, 0, 7); ctx.clip(); }      // what is below this place is under the food
  function piece(line, word, pic, x, w, turn, t) {           // hangs over the pan from the question on, and falls in at its word
    const drop = at(line, word), up = ramp(t, at(line - 1) + .1, at(line - 1) + .7), f = clamp((t - drop) / .55), fall = f * f;
    if (up <= 0 || f >= 1) return;
    const i = pics[pic], h = w * i.height / i.width, to = mix(x, FOOD[0], .5), s = mix(1, .74, fall), px = canvas.width / W;
    ctx.save(); if (f) sunk(to, FOOD[1] + 14, w * .42);
    ctx.globalAlpha = up; ctx.translate(mix(x, to, fall), mix(282 + Math.sin(t * 1.6 + x) * 5, FOOD[1] + 30 + h * .5, fall) + (1 - up) * -26); ctx.rotate(turn + f * (turn > 0 ? 1 : -1));
    ctx.shadowColor = '#0007'; ctx.shadowBlur = 24 * px; ctx.shadowOffsetY = 12 * px;
    ctx.drawImage(i, -w * s / 2, -h * s / 2, w * s, h * s); ctx.restore();
  }
  function salt(t) {
    const from = at(3, 3);
    ctx.fillStyle = '#FBF5E4';
    for (let i = 0; i < 70; i++) {
      const r = n => { const v = Math.sin((i + 1) * n) * 43758.5; return v - Math.floor(v); }, f = clamp((t - from - r(12.9) * .5) / .42);
      if (f <= 0 || f >= 1) continue;
      ctx.globalAlpha = .9 * (1 - ramp(f, .8, 1)); ctx.beginPath(); ctx.arc(FOOD[0] + (r(78.2) - .5) * mix(60, 240, f), mix(250, FOOD[1] + (r(37.7) - .5) * 110, f * f), 1.6 + r(3.1) * 1.6, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function flames(t, on) {                                   // the gas under the pan
    if (on <= 0) return;
    ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = .85 * Math.min(1, on * 2);
    for (let i = 0; i < 17; i++) {
      const a = Math.PI * (.02 + .96 * i / 16) + Math.sin(i * 5.3) * .025, x = PAN.x + 300 + Math.cos(a) * 158, y = 722 + Math.sin(a) * 74, tall = (24 + Math.sin(i * 7.7) * 4 + 3 * Math.sin(t * 9 + i * 2.4) + 3 * Math.sin(t * 15 + i * 5.1)) * on, lean = Math.cos(a) * 9;
      const g = ctx.createLinearGradient(x, y, x + lean, y - tall); g.addColorStop(0, '#1E4FB000'); g.addColorStop(.25, '#2E62C8'); g.addColorStop(.5, '#4C93F0'); g.addColorStop(1, '#4C93F000');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 5.5, y); ctx.quadraticCurveTo(x - 5 + lean * .3, y - tall * .5, x + lean, y - tall); ctx.quadraticCurveTo(x + 5 + lean * .3, y - tall * .5, x + 5.5, y); ctx.fill();
    }
    ctx.restore();
  }
  function spatula(t, from, to) {                            // held from beyond the left edge; it goes round while the onions are stirred
    const show = ramp(t, from, from + .5) * (1 - ramp(t, to - .5, to)); if (!show) return;
    const a = angle(t) - 2.6, i = pics.spatula, w = 116, h = w * i.height / i.width, out = 1 - show;
    const x = FOOD[0] + Math.cos(a) * 82 - out * 420, y = FOOD[1] + 6 + Math.sin(a) * 40 - out * 250, px = canvas.width / W;
    ctx.save(); if (out < .06) sunk(x, y, 48);
    ctx.translate(x, y + 16); ctx.rotate(Math.atan2(150 - y, -190 - x) + Math.PI / 2); ctx.scale(1, .92);
    ctx.shadowColor = '#000a'; ctx.shadowBlur = 16 * px; ctx.shadowOffsetX = 6 * px; ctx.shadowOffsetY = 16 * px;
    ctx.drawImage(i, -w / 2, -h, w, h); ctx.restore();
  }
  const angle = t => ramp(t, at(1, 2), at(2) + .5) * 7.6;
  function steam(t, much) {
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 7; i++) {
      const life = ((t * .16 + i / 7) % 1 + 1) % 1, x = FOOD[0] - 130 + (i * 97 % 260) + Math.sin(t * .7 + i * 2.1) * 26, y = FOOD[1] - 30 - life * 330, r = 60 + life * 120, a = Math.sin(life * Math.PI) * .075 * much;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(195,207,212,${a})`); g.addColorStop(1, 'rgba(195,207,212,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.restore();
  }
  function phone(t, who, calm) {
    const x = 612, y = 372, w = 236, h = 482, e = 13, k = canvas.width / W;
    ctx.save();
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, '#000c'); g.addColorStop(1, '#0000');
    ctx.save(); ctx.translate(x + w / 2 - 10, y + h + 4); ctx.scale(w * .78, 34); ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
    ctx.transform(1, -.045, 0, 1, 0, .045 * x);              // turned a little to the pan
    ctx.fillStyle = '#2B3940'; round(x + 5, y + 2, w, h, 40); ctx.fill();
    const edge = ctx.createLinearGradient(x, y, x + w, y + h); edge.addColorStop(0, '#8D9CA3'); edge.addColorStop(.25, '#2A363D'); edge.addColorStop(.7, '#151E24'); edge.addColorStop(1, '#55646C');
    ctx.fillStyle = edge; round(x, y, w, h, 40); ctx.fill();
    ctx.fillStyle = '#04080B'; round(x + 3, y + 3, w - 6, h - 6, 37); ctx.fill();
    round(x + e, y + e, w - e * 2, h - e * 2, 29); ctx.clip(); ctx.fillStyle = '#101B23'; ctx.fillRect(x, y, w, h);
    // what its camera sees: the pan itself
    const vh = 292;
    ctx.drawImage(live, 0, 0, live.width, live.height, x + e, y + e, w - e * 2, vh);
    // the voice: five bands, the low ones in the middle
    const n = 9, cx = x + w / 2, cy = y + e + vh + (h - e * 2 - vh) / 2, talk = who && t >= who.at && t <= who.to;
    ctx.fillStyle = who?.you ? '#C3CFD4' : '#FBF5E4'; const loud = (level(0, t) + level(1, t) + level(2, t) + level(3, t)) / 4;
    for (let i = 0; i < n; i++) { const b = Math.abs(i - 4), v = calm ? (talk ? .4 - b * .06 : 0) : (level(b, t) * .55 + loud * .6) * (1 - b * .13), tall = 9 + clamp(v) * 96; round(cx + (i - 4) * 18.5 - 4.5, cy - tall / 2, 9, tall, 4.5); ctx.fill(); }
    const shine = ctx.createLinearGradient(x, y, x + w * .8, y + h * .6); shine.addColorStop(0, '#fff1'); shine.addColorStop(.45, '#fff0'); ctx.fillStyle = shine; ctx.fillRect(x, y, w, h);
    ctx.restore();
  }
  const live = document.createElement('canvas'), eye = live.getContext('2d'); live.width = 316; live.height = 440;
  function draw(t) {
    if (!scene || !canvas.width) return;
    const calm = still.matches, k = canvas.width / W, near = calm ? 1 : mix(1, 1.055, ramp(t, 0, scene.long)), who = scene.lines.findLast(l => t >= l.at - .05);
    // what is in the pan: raw, golden, with the tomatoes, blended, simmering, and the dish. With less motion asked for, each comes at once
    const come = (a, b) => calm ? +(t > (a + b) / 2) : ramp(t, a, b), turn = calm ? 0 : angle(t);
    const gold = come(at(1, 3), at(2) + .5), red = come(at(3, 2) + .4, at(3, 4) + .6), smooth = come(at(5, 3) - .1, at(6) - .1), hot = come(at(7, 6) + .4, at(8) - .1), done = come(at(9, 6) + .45, at(10) - .1);
    const fire = (1 - ramp(t, at(5, 1), at(5, 2))) + ramp(t, at(7), at(7, 2)) * .72, blend = calm ? 0 : ramp(t, at(5, 3) - .3, at(6)) * 5;
    const lift = wide < 420 ? 96 : 0;                        // on a phone the words need more room, so everything stands higher
    ctx.setTransform(k, 0, 0, k, 0, 0); ctx.fillStyle = '#0B141A'; ctx.fillRect(0, H - lift, W, lift);
    ctx.setTransform(k * near, 0, 0, k * near, FOOD[0] * k * (1 - near), FOOD[1] * k * (1 - near) - lift * k);
    ctx.drawImage(pics.kitchen, 0, 0, W, H); flames(calm ? 0 : t, fire);
    if (red < 1) { food('raw', 210, 140, turn, 1); food('golden', 210, 140, turn, gold); }
    if (smooth < 1) food('tomatoes', 170, 110, blend, red);
    if (hot < 1) food('blended', 130, 50, 0, smooth);
    if (done < 1) food('simmer', 130, 50, 0, hot);
    food('dish', 130, 50, 0, done);
    if (!calm) { spatula(t, at(1, 1), at(2) + .75); for (const [line, word, pic, x, w, lean] of FALLS) piece(line, word, pic, x, w, lean, t); salt(t); }
    eye.drawImage(canvas, (FOOD[0] - 165) * k, (FOOD[1] - 232 - lift) * k, 330 * k, 460 * k, 0, 0, live.width, live.height);
    if (!calm) steam(t, .25 + .75 * fire + done * .6);
    phone(t, who, calm);
    ctx.setTransform(k, 0, 0, k, 0, 0);
    const low = ctx.createLinearGradient(0, H * .66 - lift, 0, H - lift); low.addColorStop(0, '#0B141A00'); low.addColorStop(.42, '#0B141AE0'); low.addColorStop(1, '#0B141A'); ctx.fillStyle = low; ctx.fillRect(0, H * .66 - lift, W, H);
    const top = ctx.createLinearGradient(0, 0, 0, H * .2); top.addColorStop(0, '#0B141AC0'); top.addColorStop(1, '#0B141A00'); ctx.fillStyle = top; ctx.fillRect(0, 0, W, H * .2);
    words(t, who);
  }
  function words(t, who) {
    const key = String(scene.lines.indexOf(who));
    if (cap.dataset.key !== key) {                           // the words of the line light up as they are said, and English stands under them
      const [name, words, english] = cap.children;
      cap.dataset.key = key; cap.className = 'cap' + (who?.you ? ' you' : ''); words.lang = who?.lang || '';
      name.textContent = who ? who.name : ''; english.textContent = who ? who.english : '';
      words.replaceChildren(...(who ? who.said : []).flatMap(w => { const e = document.createElement('i'); e.textContent = w; return [e, ' ']; }));
    }
    [...cap.children[1].children].forEach((e, i) => e.classList.toggle('on', !i || t >= who.words[i] - .05));
    const now = `Step ${who?.step || 1} of 5`; if (step.textContent !== now) step.textContent = now;
    bar.value = t; for (const e of $('.track').children) e.style.setProperty('--on', clamp((t - e.from) / (e.to - e.from)));
    film.style.setProperty('--at', t / scene.long);
    const s = t > scene.long - .1 ? Math.round(scene.long) : Math.floor(t + .05), say = n => `0:${String(n).padStart(2, '0')}`; clock.textContent = `${say(s)} / ${say(Math.round(scene.long))}`;
    bar.setAttribute('aria-valuetext', `${s} of ${Math.round(scene.long)} seconds` + (who ? `. ${who.name}: ${who.english || who.text}` : ''));
  }
  function fit() { wide = canvas.clientWidth; canvas.width = Math.round(Math.min(W * 1.25, wide * Math.min(devicePixelRatio || 1, 2.5))); canvas.height = Math.round(canvas.width * H / W); draw(now()); }

  // ---- playing ----
  function now() {                                           // some browsers tell the time of the sound only now and then
    const t = sound.currentTime; if (sound.paused || t !== seen) { seen = t; seenAt = performance.now(); return t; }
    return Math.min(scene.long, t + Math.min(.3, (performance.now() - seenAt) / 1000));
  }
  function run() { cancelAnimationFrame(frame); draw(now()); if (!sound.paused) frame = requestAnimationFrame(run); }
  function state() {
    const on = !sound.paused && !sound.ended, name = on ? 'Pause' : sound.ended ? 'Play again' : 'Play';
    film.dataset.state = on ? 'playing' : sound.ended ? 'ended' : sound.currentTime > .05 ? 'paused' : 'ready';
    $('.play').setAttribute('aria-label', name);
  }
  async function toggle() {
    if (!sound.paused) return sound.pause();
    $('.nosound').textContent = '';
    if (!sound.src || sound.error) sound.src = HERE + 'scene.mp3';      // set here too, so that the tap itself starts the sound; and again after it failed
    try { await sound.play(); await load(); if (scene) run(); } catch (e) { if (e.name === 'AbortError') return; sound.pause(); $('.nosound').textContent = 'The sound did not start. Please try again.'; }
  }
  for (const e of ['play', 'playing', 'pause', 'ended']) sound.addEventListener(e, () => { state(); if (scene) run(); });
  sound.addEventListener('seeked', () => { state(); if (scene) draw(now()); });
  $('.play').onclick = $('.big').onclick = canvas.onclick = toggle;
  bar.oninput = () => { sound.currentTime = Math.min(+bar.value, (sound.duration || scene?.long || .05) - .05); if (scene) draw(+bar.value); };
  bar.onkeydown = e => { const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (by) { e.preventDefault(); bar.value = +bar.value + by; bar.oninput(); } };      // a second at a time
  document.addEventListener('visibilitychange', () => { if (document.hidden) sound.pause(); });
  new IntersectionObserver(([e]) => { if (!e.isIntersecting) sound.pause(); }, { threshold: .2 }).observe(canvas);
  const close = new IntersectionObserver(([e]) => { if (e.isIntersecting) { load(); close.disconnect(); } }, { rootMargin: '250px' }); close.observe(film);
  new ResizeObserver(() => { if (scene && canvas.clientWidth !== wide) fit(); }).observe(canvas);
  still.addEventListener('change', () => draw(now()));
  film.classList.add('on'); state();
})();
