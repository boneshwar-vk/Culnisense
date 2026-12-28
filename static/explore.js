// The search page: full of pictures and reels before anything is typed, results while typing, and what was searched for before.
// The shelves come from explore.json, the reels from reels.json, photographs and more videos from media.json: a file added there
// simply appears here. A dish without any picture is found by typing. Nothing is sent anywhere while typing.
const Explore = (() => {
  const page = $('v-search'), main = document.querySelector('main'), still = matchMedia('(prefers-reduced-motion:reduce)');
  const saving = () => !!navigator.connection?.saveData, quiet = () => still.matches || saving();       // then nothing plays by itself
  const items = () => S.items || [], dish = id => items().find(r => r.id === id), NONE = { shelves: [], protein: {} };
  const CHIPS = ['under15', 'breakfast', 'street', 'sweets', 'jain', 'vrat', 'south', 'north', 'west', 'east', 'rice'];
  let data = NONE, reels = {}, loading = null, drawn = '', chip = '', cols = 0;
  const lost = new Set();                                    // pictures that could not be loaded

  const put = (node, ...parts) => { node.append(...parts.flat().filter(Boolean)); return node; };
  const button = (cls, act, ...inside) => { const b = put(el('button', cls), ...inside); b.onclick = () => act(b); return b; };
  const name = (node, text) => { node.setAttribute('aria-label', text || ''); return node; };
  function icon(id) {
    const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), u = document.createElementNS(NS, 'use');
    s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#' + id); s.append(u); return s;
  }
  function section(title, ...parts) { return put(el('section', 'x-part'), title && el('h2', '', title), ...parts); }

  // ---- what there is to see of a dish ----
  const local = src => typeof src === 'string' && /^\/static\//.test(src) && !lost.has(src);
  const photo = id => { const m = Media[id]; return m && local(m.image) && !m.cutout ? { src: m.image, focus: m.focus || '' } : null; };
  const clips = id => [reels[id], ...(Media[id]?.videos || [])].filter(v => v && local(v.src) && v.label !== 'sampletea')      // that one is for trying the app without a stove
    .map(v => ({ id, cut: v === reels[id], src: v.src, poster: local(v.poster) ? v.poster : photo(id)?.src || '' })).filter(v => v.poster);
  // Moving once on a page, and as a photograph the next time, if there is one. Never more than two films side by side.
  const sight = id => clips(id)[0] ? film(clips(id)[0]) : photo(id), film = clip => ({ clip, src: clip.poster });
  function sights(all, used, still = new Set()) {
    let beside = 0;
    return all.map(r => {
      const clip = clips(r.id)[0], pic = photo(r.id);
      if (!clip || (pic && (used.has(clip.src) || beside === 2 || still.has(r.id)))) { beside = 0; return pic; }
      used.add(clip.src); beside++; return film(clip);
    });
  }
  const seen = r => !!r && !!sight(r.id), mins = r => r.minutes > 0 ? `${r.minutes} ${S.t.min}` : '';
  const protein = (r, key = 'expgprotein') => data.protein[r.id] > 0 ? `${data.protein[r.id]} ${S.t[key]}` : '';
  const shelf = key => data.shelves.find(s => s.key === key), ids = s => s.ids.map(dish).filter(Boolean);
  const label = key => shelf(key) ? S.t[shelf(key).title] : Home.label(key);
  const members = key => shelf(key) ? ids(shelf(key)) : Home.GROUPS[key] ? Home.GROUPS[key]() : [];

  // ---- one tile: a photograph or a reel, and the name of the dish ----
  let soon = 0;
  function gone(src) { if (lost.has(src)) return; lost.add(src); clearTimeout(soon); soon = setTimeout(draw, 60); }      // the page closes the gap
  function image(src, focus, w = 600, h = 800) {
    const img = Object.assign(new Image(), { alt: '', loading: 'lazy', decoding: 'async', width: w, height: h, draggable: false });
    img.style.objectPosition = focus || '';
    img.onerror = () => { if (img.src.includes('/small/')) img.src = src; else gone(src); };
    img.src = w === 600 ? src.replace(/^\/static\/dishes\/(?=[^/]+$)/, '$&small/') : src; return img;      // a tile takes the small copy (scripts/small_pictures.py)
  }
  function tile(r, s, list, facts = mins(r)) {
    const pic = put(el('span', 'x-pic' + (s.clip?.cut ? ' cut' : '')), image(s.src, s.focus), s.clip && icon('i-play'));
    vegMark(r.id, pic);
    const b = button('x-tile', () => { keep(); s.clip ? watchReels(s.clip, list, b) : openPin(r.id, b); }, pic,
      put(el('span', 'x-what'), s.clip && el('span', 'sr', S.t.expvideo + ': '), el('span', 'x-name', r.name), facts && el('span', 'mist', facts)));
    if (s.clip) { b.clip = s.clip; near.observe(b); }
    return b;
  }

  // Reels on the page play without sound, a few at a time, and only while they can be seen. The video exists only for that long.
  const visible = new Set(); let turn = 0;
  const near = new IntersectionObserver(all => { for (const e of all) visible[e.isIntersecting && e.intersectionRatio > 0.55 ? 'add' : 'delete'](e.target); play(); }, { threshold: [0, 0.6] });
  function play() {
    const now = quiet() || reel.open || document.hidden ? [] : [...visible].filter(b => b.isConnected && !lost.has(b.clip.src)).slice(0, innerWidth < 760 ? 3 : 4);
    for (const v of page.querySelectorAll('.x-tile video')) if (!now.includes(v.closest('.x-tile'))) empty(v);
    // Each begins with the finished dish, as its picture does, and a little after the one before, so that no two show the same moment.
    for (const b of now) if (!b.querySelector('video')) {
      const v = moving(b.clip), wait = Math.max(0, turn - Date.now()); turn = Date.now() + wait + 2300;
      v.className = 'x-live'; v.onplaying = () => v.classList.add('on'); b.firstChild.append(v); v.wait = setTimeout(() => v.play().catch(() => {}), wait);
    }
  }
  function moving(clip) {
    const v = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'none', disablePictureInPicture: true, tabIndex: -1, src: clip.src });
    v.setAttribute('aria-hidden', 'true');
    v.onerror = () => { if (v.getAttribute('src')) { v.remove(); gone(clip.src); } };                     // the picture stays
    return v;
  }
  function empty(v) { clearTimeout(v.wait); v.pause(); v.removeAttribute('src'); v.load(); v.remove(); }
  document.addEventListener('visibilitychange', () => play());
  still.addEventListener('change', () => play());

  // ---- three ways to lay tiles out ----
  // Like the search page of Instagram: photographs are squares, a reel is two rows high, and now and then a photograph is four squares.
  // Which ones grow is tried out until the block is a full rectangle without a hole.
  function pack(tall, n) {
    const fit = size => {
      const full = [], at = [], free = (x, y) => x < n && !full[y * n + x];
      for (const [w, h] of size) for (let i = 0, set = false; !set; i++) {
        const x = i % n, y = Math.floor(i / n);
        if (x + w > n || Array.from({ length: w * h }, (_, k) => free(x + k % w, y + Math.floor(k / w))).includes(false)) continue;
        for (let k = 0; k < w * h; k++) full[(y + Math.floor(k / w)) * n + x + k % w] = true;
        at.push([x, y, w, h]); set = true;
      }
      return full.length % n || full.includes(undefined) || Object.keys(full).length < full.length ? null : at;
    };
    const base = tall.map(t => t ? [1, 2] : [1, 1]), photos = tall.map((t, i) => t ? -1 : i).filter(i => i >= 0), want = Math.max(1, Math.round(tall.length / 8));
    const grow = (big, high) => fit(base.map((s, i) => big.includes(i) ? [2, 2] : high.includes(i) ? [1, 2] : s));
    const some = (list, k) => k ? list.flatMap((x, i) => some(list.slice(i + 1), k - 1).map(rest => [x, ...rest])) : [[]];
    for (const high of [0, 1, 2]) for (const big of [want, want + 1, want - 1, want + 2].filter(k => k >= 0 && k < 4 && (high === 0 || k < 3)))
      for (const b of some(photos, big)) for (const h of some(photos.filter(i => !b.includes(i)), high)) { const at = grow(b, h); if (at) return at; }
    return null;
  }
  // The third film in a row of three, or -1. One without a photograph to show instead is left as it is.
  function crowd(films) {
    const on = {}; films.forEach((f, i) => { if (f) for (let k = 0; k < f[3]; k++) on[[f[0], f[1] + k]] = i; });
    for (const c in on) { const [x, y] = c.split(',').map(Number), three = [on[c], on[[x + 1, y]], on[[x + 2, y]]]; if (three.every(i => i >= 0)) return three.reverse().find(i => !films[i][4]) ?? -1; }
    return -1;
  }
  function mosaic(all, used) {
    const n = cols < 560 ? 3 : cols < 900 ? 4 : 6, calm = new Set(); let own, look, at, count, third;
    do {
      own = new Set(used); look = sights(all, own, calm); at = null; count = look.length;
      while (count > 3 && !(at = pack(look.slice(0, count).map(s => !!s.clip), n))) count--;                 // what does not fit stands further down
      if (!at) return row(all, new Set());
      third = crowd(at.map((a, i) => look[i].clip ? a : null).map((a, i) => a && photo(all[i].id) ? a : a && [...a, true])); if (third >= 0) calm.add(all[third].id);
    } while (third >= 0);
    own.forEach(src => used.add(src));
    const box = el('div', 'x-mosaic'); box.style.setProperty('--n', n);
    return put(box, at.map(([x, y, w, h], i) => { const b = tile(all[i], look[i], all); b.style.gridArea = `${y + 1}/${x + 1}/span ${h}/span ${w}`; if (w > 1) b.classList.add('big'); return b; }));
  }
  function row(all, used, facts) {                           // swiped sideways; a mouse gets two buttons
    const box = put(el('div', 'x-row'), sights(all, used).map((s, i) => tile(all[i], s, all, facts ? facts(all[i]) : mins(all[i])))), move = to => box.scrollBy({ left: to * box.clientWidth * 0.9, behavior: still.matches ? 'auto' : 'smooth' });
    const before = name(button('soft x-arrow', () => move(-1), icon('i-go')), S.t.expleft), after = name(button('soft x-arrow', () => move(1), icon('i-go')), S.t.expright);
    const ends = () => { if (box.clientWidth) box.at = box.scrollLeft; before.disabled = box.scrollLeft < 4; after.disabled = box.scrollLeft + box.clientWidth > box.scrollWidth - 4; arrows.hidden = before.disabled && after.disabled; };
    const arrows = put(el('div', 'x-arrows'), before, after);
    box.addEventListener('scroll', ends, { passive: true }); requestAnimationFrame(ends);
    return [arrows, box];
  }
  // Like Pinterest: pictures of several heights. Each goes to the shortest column, and the columns are stretched a little so that all end together.
  const SHAPES = [0.75, 1, 0.8, 0.68, 1.12];
  function wall(all, used, facts) {
    const n = cols < 560 ? 2 : cols < 900 ? 3 : cols < 1150 ? 4 : 5;
    if (all.length < 2 * n) return grid(all, used, facts);
    const columns = Array.from({ length: n }, () => Object.assign(el('div', 'x-column'), { high: 0 })), box = put(el('div', 'x-wall'), columns);
    sights(all, used).forEach((s, i) => {
      const r = all[i], b = tile(r, s, all, facts ? facts(r) : mins(r)), shape = b.clip ? 0.5625 : SHAPES[(i * 3 + Math.floor(i / n)) % SHAPES.length];
      const to = columns.reduce((a, c) => c.high < a.high - 0.01 ? c : a);
      b.style.setProperty('--shape', shape); to.high += 1 / shape + 0.3; to.append(b);
    });
    return box;
  }
  const grid = (all, used, facts) => put(el('div', 'x-grid'), sights(all, used).map((s, i) => tile(all[i], s, all, facts ? facts(all[i]) : mins(all[i]))));
  function plain(all) {                                      // dishes without a picture
    return all.length > 0 && put(el('div', 'x-lines'), all.map(r => button('soft x-line', () => { keep(); openRecipe(r.id); }, el('span', '', r.name), mins(r) && el('span', 'mist', mins(r)))));
  }

  // ---- the page before anything is typed ----
  function feed() {
    const used = new Set(), above = new Set(), out = [];
    data.shelves.forEach((s, n) => {
      const all = ids(s).filter(seen); if (all.length < (cols < 760 ? 3 : 5)) return;
      all.forEach(r => above.add(r.id));
      out.push(section(S.t[s.title], n % 3 || all.length < 6 && n ? row(all, used, s.key === 'protein' ? r => protein(r) || mins(r) : null) : mosaic(all, used)));
    });
    const rest = items().filter(seen).sort((a, b) => above.has(a.id) - above.has(b.id));
    if (rest.length) out.push(section(out.length ? S.t.expmore : '', wall(rest, used)));
    return out.length ? out : [section(S.t.alldishes, plain(items()))];      // no picture could be loaded
  }
  function category() {
    let all = members(chip); const strong = chip === 'protein', note = S.t[chip + 'note'], used = new Set();
    if (strong) all = [...all].sort((a, b) => (data.protein[b.id] || 0) - (data.protein[a.id] || 0));
    const facts = strong ? r => protein(r) || mins(r) : null;
    return [section(label(chip), note && el('p', 'x-note', note), all.some(seen) && wall(all.filter(seen), used, facts), plain(all.filter(r => !seen(r))))];
  }

  // ---- the results ----
  const low = s => String(s || '').normalize('NFC').replace(/[\u200b-\u200d]/g, '').toLowerCase();      // the joiners between letters are typed by some and not by others
  // The same word is written in many ways: panner, biriyani, dosai, gobhi. Without double letters and h, and with a wrong letter or two, they are one.
  const core = w => /[a-z]/.test(w) ? w.normalize('NFD').replace(/[^a-z0-9]/g, '').replace(/(.)h/g, '$1').replace(/(.)\1+/g, '$1') : w;
  function apart(a, b) {                                     // how many letters are wrong, missing, too many or swapped
    let two = [], one = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const row = [i];
      for (let k = 1; k <= b.length; k++) row[k] = Math.min(one[k] + 1, row[k - 1] + 1, one[k - 1] + (a[i - 1] !== b[k - 1]), i > 1 && k > 1 && a[i - 1] === b[k - 2] && a[i - 2] === b[k - 1] ? two[k - 2] + 1 : 99);
      two = one; one = row;
    }
    return one[b.length];
  }
  const OTHER = { chawal: 'rice', bhat: 'rice', dahi: 'curd', yogurt: 'curd', yoghurt: 'curd', chickpea: 'chana', chickpeas: 'chana', chole: 'chana', gram: 'chana', potato: 'aloo', potatoes: 'aloo', okra: 'bhindi', ladyfinger: 'bhindi', cauliflower: 'gobi',
    spinach: 'palak', eggplant: 'brinjal', aubergine: 'brinjal', baingan: 'brinjal', semolina: 'rava', sooji: 'rava', suji: 'rava', pancake: 'chilla', cheela: 'chilla', chai: 'tea', dumpling: 'momos', dumplings: 'momos', momo: 'momos', noodle: 'maggi', noodles: 'maggi', lentil: 'dal', lentils: 'dal',
    parippu: 'dal', paruppu: 'dal', kidney: 'rajma', anda: 'egg', eggs: 'egg', omlet: 'omelette', omlette: 'omelette', soup: 'rasam', tamatar: 'tomato', nimbu: 'lemon', pyaz: 'onion', dessert: 'sweet', mithai: 'sweet', pudding: 'kheer', sandwich: 'bun', cottage: 'paneer', dinner: 'curries', supper: 'curries', lunch: 'rice', snack: 'street', snacks: 'street', icecream: 'cream', pulav: 'pulao', pilaf: 'pulao',
    'दाल': 'dal', 'डोसा': 'dosa', 'चाय': 'tea', 'पनीर': 'paneer', 'बिरयानी': 'biryani', 'राजमा': 'rajma', 'खिचड़ी': 'khichdi', 'पालक': 'palak', 'पराठा': 'paratha', 'पुलाव': 'pulao', 'भिंडी': 'bhindi', 'गोभी': 'gobi', 'खीर': 'kheer', 'பருப்பு': 'dal', 'தோசை': 'dosa', 'பிரியாணி': 'biryani', 'ரசம்': 'rasam', 'சாம்பார்': 'sambar', 'பொங்கல்': 'pongal', 'ದೋಸೆ': 'dosa', 'ಬಿರಿಯಾನಿ': 'biryani' };
  const GOOD = { name: 8, kind: 5, other: 4, fold: 6, food: 2, near: 1 };
  // How well a word fits a dish: its name, a list it is on, another word for the same, what is in it, and last a word that is nearly the same.
  function fits(w, r, kinds) {
    const title = low(`${r.name} ${r.en || ''} ${r.id.replace(/-/g, ' ')}`), parts = title.split(/[\s()]+/), same = OTHER[w] || low(Stock.usual(w)?.name).split(' ')[0], bare = core(w), foods = r.with || [];
    if (title.includes(w)) return GOOD.name;
    if (bare.length > 5 && [r.name, r.en || '', r.id].some(t => core(low(t)).includes(bare))) return GOOD.fold;            // palakpaneer
    const from = (t, x) => x.length > 1 && t.startsWith(x);
    if (parts.some(t => from(core(t), bare))) return GOOD.fold;
    if (kinds.split(/[\s()]+/).some(t => from(t, w) || from(t, w.replace(/y$/, 'i')))) return GOOD.kind;
    if (same && (parts.some(t => from(t, same)) || kinds.split(' ').includes(same))) return GOOD.other;
    if (w.length > 2 && foods.some(t => from(t, w) || from(core(t), bare) || (same && from(t, same)))) return GOOD.food;
    return 0;
  }
  const nearly = (w, words) => {                             // the most similar words that exist, for one that does not
    const bare = core(w), most = bare.length > 7 ? 2 : bare.length > 3 ? 1 : 0; if (!most) return [];
    const all = words.map(t => { const x = core(t); return [Math.min(apart(bare, x), bare.length > 4 && x.length > bare.length ? apart(bare, x.slice(0, bare.length)) : 9), t]; }).filter(([d, t]) => d <= most && core(t).length > 2);
    const best = Math.min(...all.map(x => x[0])); return all.filter(x => x[0] === best).map(x => x[1]);
  };
  function find(words, kindsOf) {
    const all = items().map(r => ({ r, kinds: low(kindsOf(r)) })), known = [...new Set([...all.flatMap(({ r, kinds }) => [...kinds.split(/[\s(),]+/), ...low(`${r.name} ${r.en || ''}`).split(/[\s()]+/), ...r.id.split('-'), ...(r.with || [])]), ...Object.keys(OTHER)])];
    const score = words.map(w => {
      const row = all.map(({ r, kinds }) => fits(w, r, kinds)); if (row.some(Boolean)) return row;
      const like = nearly(w, known); return all.map(({ r, kinds }) => like.some(t => fits(t, r, kinds)) ? GOOD.near : 0);
    });
    const sum = i => score.reduce((n, row) => n + row[i], 0), hits = i => score.filter(row => row[i]).length;
    const list = all.map(({ r }, i) => ({ r, hits: hits(i), sum: sum(i) })), full = list.filter(x => x.hits === words.length);
    return (full.length ? full : list.filter(x => x.hits)).sort((a, b) => b.hits - a.hits || b.sum - a.sum);      // if no dish has all the words, those with some of them
  }
  // The lists that are meant: "brekfast" and "protien" too, and "dinner", which is on no label
  function listed(kinds, words, begins) {
    const every = [...new Set(kinds.flatMap(g => low(g.text).split(/[\s(),]+/)))], exact = kinds.filter(g => words.every(w => begins(w, g.text)));
    const other = Object.fromEntries(words.map(w => [w, kinds.some(g => begins(w, g.text)) || items().some(r => low(`${r.name} ${r.en || ''}`).includes(w)) ? [w] : OTHER[w] ? [OTHER[w]] : nearly(w, every)]));
    return exact.length ? exact : kinds.filter(g => words.every(w => other[w].some(t => begins(t, g.text))));
  }
  function results() {
    const typed = low(field.value).split(/\s+/).filter(Boolean), few = typed.filter(w => !/^(food|dish|dishes|recipe|recipes|with|and|the)$/.test(w)), words = few.length ? few : typed;      // 'jain food' is 'jain'
    const has = text => words.every(w => low(text).includes(w)), starts = r => [r.name, r.en, r.id].some(t => low(t).startsWith(words[0]));
    const begins = (w, text) => low(text).split(/[\s()]+/).some(t => t.startsWith(w.replace(/y$/, 'i')) || t.startsWith(w));      // curry, curries
    const kinds = [...data.shelves.map(s => s.key), ...Object.keys(Home.GROUPS)].map(k => ({ k, text: [k, label(k), S.t[Kitchens.LIST.find(x => x.key === k)?.tag]].join(' '), ids: members(k).map(r => r.id) }));      // "jain", "vrat", "breakfast"
    const lists = listed(kinds.filter(g => g.ids.length), words, begins).sort((a, b) => low(label(b.k)).startsWith(words[0]) - low(label(a.k)).startsWith(words[0]));
    const kindsOf = r => kinds.filter(g => g.k !== 'alldishes' && g.ids.includes(r.id)).map(g => g.text).join(' ');
    const exact = r => [r.name, r.en].some(t => low(t) === typed.join(' '));                                                      // a dish of exactly this name stays first
    const best = find(words, kindsOf).sort((a, b) => exact(b.r) - exact(a.r) || b.hits - a.hits || b.sum - a.sum || starts(b.r) - starts(a.r)), from = best.findIndex(x => seen(x.r)), ahead = from < 0 ? 0 : best.slice(0, from).filter(x => x.hits > best[from].hits || x.sum > best[from].sum).length;
    const found = best.map(x => x.r), first = found.splice(0, ahead);                                        // a better match without a picture still stands first
    const own = Records.recipes().map(b => ({ id: b.id, name: Records.dishName(b.id, b.name), en: b.name, minutes: 0 })).filter(b => !dish(b.id) && has(`${b.name} ${b.en}`));      // the server has forgotten these, the browser has not
    const chats = Records.all().map(c => ({ c, line: c.lines.find(l => has(l.text)) })).filter(({ c, line }) => line || has(`${Records.dishName(c.dish)} ${dish(c.dish)?.en || ''} ${c.name} ${c.dish || ''}`));
    const n = first.length + found.length + own.length;
    any = n + lists.length + chats.length > 0;
    count.textContent = `${lists.map(g => label(g.k) + ', ').join('')}${n} ${S.t.dishes}, ${chats.length} ${S.t.pastchats}`;      // for a screen reader: the numbers, not the whole list
    return [
      lists.length > 0 && put(el('div', 'x-kinds'), lists.map(g => button('soft', () => { keep(); pick(g.k); }, el('span', '', label(g.k)), el('span', 'mist', String(g.ids.length))))),
      n > 0 && section(S.t.dishes, plain(first), found.some(seen) && grid(found.filter(seen), new Set()), plain([...found.filter(r => !seen(r)), ...own])),
      chats.length > 0 && section(S.t.pastchats, put(el('div', 'x-lines'), chats.slice(0, 20).map(({ c, line }) => button('soft x-line x-chat', () => { keep(); view('chat', c.id); }, el('span', '', Records.dishName(c.dish, c.name)),
        el('span', 'mist', line ? cut(line.text, words[0]) : Home.date({ day: 'numeric', month: 'long' }, new Date(c.updated))))))),
      !any && put(el('div', 'x-none'), el('p', 'x-nofind', nofind()), button('soft primary', () => { keep(true); show('add'); }, S.t.add)), !any && data.shelves[0] && section(S.t[data.shelves[0].title], row(ids(data.shelves[0]).filter(seen), new Set()))
    ];
  }
  function cut(text, word) {                                  // a long line, cut at a space a little before the word
    const at = low(text).indexOf(word), from = at > 60 ? text.lastIndexOf(' ', at - 30) + 1 : 0, rest = text.slice(from);
    return (from ? '…' : '') + (rest.length > 160 ? rest.slice(0, rest.lastIndexOf(' ', 160)) + '…' : rest);
  }
  const nofind = () => S.t[Voice.ready && Voice.listening ? 'nofind' : 'nofindtap'];                      // "or say the dish" only while somebody listens
  addEventListener('c-ears', () => { const p = body.querySelector('.x-nofind'); if (p) p.textContent = nofind(); });

  // ---- the field, and what was searched for before ----
  const field = Object.assign(el('input', 'well'), { type: 'search', autocomplete: 'off', enterKeyHint: 'search', spellcheck: false, maxLength: 60 }), heading = el('h1', 'sr');
  const count = el('p', 'sr'), before = el('div', 'x-recent'), chips = el('div', 'x-chips'), body = el('div', 'x-body'), pin = el('div', 'x-pin');
  const bar = put(el('div', 'x-bar'), put(el('div', 'x-field'), icon('i-find'), field), before);
  count.setAttribute('role', 'status'); chips.setAttribute('role', 'group'); pin.hidden = before.hidden = true; heading.id = 'searchname'; heading.tabIndex = -1; field.setAttribute('aria-labelledby', heading.id);
  put(page, heading, bar, count, chips, body, pin);
  let any = false, saved = '', stop = 0;
  // A search is kept when a result is opened, on Enter, or after a pause; "pan" that became "paneer" is one search, not two.
  function keep(sure = any) {
    clearTimeout(stop);
    const text = field.value.trim(); if (!text || !sure) return;
    Records.addSearch(text, low(text).startsWith(low(saved)) || low(saved).startsWith(low(text)) ? saved : ''); saved = text;
  }
  field.oninput = () => {
    clearTimeout(stop); chip = '';
    if (field.value.trim()) { if (field.value.trim().length > 2) stop = setTimeout(keep, 2500); } else saved = '';
    recent(); draw(); main.scrollTop = 0;
  };
  field.onkeydown = e => {
    if (e.key === 'Enter') { e.preventDefault(); keep(true); if (matchMedia('(pointer:coarse)').matches) field.blur(); }
    if (e.key === 'ArrowDown' && !field.value) { e.preventDefault(); recent(); before.querySelector('button')?.focus(); }
  };
  field.onclick = () => recent();
  field.onblur = () => { if (field.value.trim().length > 2) keep(); };
  function recent(open = !field.value.trim() && bar.contains(document.activeElement)) {
    const all = Records.searches(); before.hidden = !(open && all.length); if (before.hidden) return;
    before.replaceChildren(put(el('div', 'x-head'), el('h2', '', S.t.exprecent), button('link', () => { Records.clearSearches(); field.focus(); }, S.t.expclear)), put(el('ul'), all.map(text => put(el('li'),
      button('x-again', () => { field.value = saved = text; Records.addSearch(text); field.oninput(); clearTimeout(stop); }, icon('i-chats'), el('span', '', text)),
      name(button('x-off', () => { Records.dropSearch(text); field.focus(); }, icon('i-x')), `${S.t.remove}: ${text}`)))));
  }
  before.addEventListener('pointerdown', e => e.preventDefault());                                           // the field keeps the focus, so the list stays
  bar.addEventListener('focusout', e => { if (!bar.contains(e.relatedTarget)) before.hidden = true; });
  bar.addEventListener('keydown', e => { if (e.key === 'Escape' && !before.hidden) { e.preventDefault(); field.focus(); before.hidden = true; } });

  function pick(key) { chip = key; field.value = saved = ''; clearTimeout(stop); before.hidden = true; draw(); main.scrollTop = 0; chips.querySelector('[aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' }); }
  function choices() {
    const all = ['', ...data.shelves.slice(0, 2).map(s => s.key), ...CHIPS].filter(k => !k || members(k).length), held = chips.contains(document.activeElement);
    chips.hidden = !!field.value.trim(); if (all.join() + S.lang === chips.of) { [...chips.children].forEach((b, i) => b.setAttribute('aria-pressed', all[i] === chip)); return; }
    chips.of = all.join() + S.lang; name(chips, S.t.waysmore);
    chips.replaceChildren(...all.map(k => { const b = button('soft', () => pick(k === chip ? '' : k), k ? label(k) : S.t.expall); b.setAttribute('aria-pressed', k === chip); return b; }));
    if (held) chips.querySelector('[aria-pressed=true]')?.focus();
  }

  // ---- what lies over the page: a dish, or the reels. Each is a page for "Back", see Way in app.js, which also says when one is over ----
  const over = []; let opener = null, at = null;             // at: where the focus was before a recipe was opened from here
  page.addEventListener('focusin', e => { if (e.target.matches('button')) at = e.target; });
  function lay(what, from) { opener = from; Way.over(what); }
  function layers() {
    if (S.screen !== 'home' || S.view !== 'search' || data === NONE || !items().length) return;
    const now = Way.overs(), key = l => l && (l.pin || l.reel), was = key(over.findLast(l => l.pin)), old = over.length; let from = null, k = 0;
    while (k < over.length && k < now.length && key(over[k]) === key(now[k])) k++;
    while (over.length > k) from = over.pop().from;
    for (const l of now.slice(k)) { over.push({ ...l, from: opener }); opener = null; }
    const top = over.at(-1), id = over.findLast(l => l.pin)?.pin;
    if (reel.open && !top?.reel) closeReels();
    if (id !== was || (id && pin.at !== state())) drawPin(); else if (id) named();
    if (state() !== drawn) draw();
    if (top?.reel && !reel.open && !openReels(top.reel)) return Way.back();        // that video is gone
    if (top?.reel) return;
    if (over.length > old) { main.scrollTop = 0; pin.querySelector('h1')?.focus({ preventScroll: true }); }
    else if (over.length < old) (from?.isConnected ? from : id ? pin.querySelector('h1') : heading).focus({ preventScroll: true });
    else if (at?.isConnected && at.offsetParent) at.focus({ preventScroll: true });
    for (const row of page.querySelectorAll('.x-row')) if (row.at) row.scrollLeft = row.at;
  }
  addEventListener('c-way', layers);
  page.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && over.length) Way.back(); });

  // ---- one dish, large, and more like it ----
  function save(id) {
    const b = button('soft x-save', () => Records.toggleSave(id), icon('i-save'), el('span')); b.dataset.save = id; mark(b); return b;
  }
  function mark(b) { const on = Records.isSaved(b.dataset.save); b.setAttribute('aria-pressed', on); b.lastChild.textContent = S.t[on ? 'saved' : 'save'] || ''; }
  const about = r => [r.minutes > 0 && `${r.minutes} ${S.t.min}`, protein(r, 'expserving'), Home.eggs(r)].filter(Boolean).join(', ');
  function like(id) {                                        // dishes that share the most lists with this one
    const lists = [...data.shelves.map(s => s.ids), ...['breakfast', 'rice', 'curries', 'teatime', ...Kitchens.LIST.map(k => k.key)].map(k => members(k).map(r => r.id))].filter(l => l.includes(id));
    const near = r => lists.filter(l => l.includes(r.id)).length;
    return items().filter(r => r.id !== id && seen(r)).map(r => [near(r), r]).sort((a, b) => b[0] - a[0]).map(x => x[1]).slice(0, 20);
  }
  const openPin = (id, from) => lay({ pin: id }, from);
  const named = () => { document.title = `${pin.querySelector('h1').textContent} | Culnisense`; };
  function drawPin() {
    pin.at = state();
    const id = over.findLast(l => l.pin)?.pin, r = dish(id), pic = r && (photo(id) || sight(id)), held = pin.contains(document.activeElement);
    pin.hidden = !pic; for (const part of [bar, chips, body]) part.hidden = !!pic;
    if (!pic) { pin.replaceChildren(); choices(); return title(); }
    const head = el('h1', '', r.name), need = el('div', 'x-need'), clip = clips(id)[0], made = Media[id]?.credit, tags = Kitchens.of(id); head.tabIndex = -1;
    const see = clip && button('x-tile', b => watchReels(clip, [r], b), put(el('span', 'x-pic' + (clip.cut ? ' cut' : '')), image(clip.poster), icon('i-play')), el('span', 'sr', S.t.expplay)); if (see) vegMark(id, see.firstChild); if (see) { see.clip = clip; near.observe(see); }
    pin.replaceChildren(button('link x-back', () => Way.back(), S.t.back), put(el('article', 'x-one'),
      put(el('div', 'x-large' + (see && photo(id) ? ' two' : '')), photo(id) && vegMark(id, put(el('span', 'x-pic'), image(pic.src, pic.focus, 1152, 864))), see),
      put(el('div', 'x-words'), head, el('p', 'mist', about(r)), tags.length > 0 && el('p', 'mist', tags.join(', ')), put(el('div', 'x-acts'), button('soft primary', () => openRecipe(id), S.t.start), save(id)), need, made && el('p', 'mist x-made', Local.line(made)))),
      section(S.t.explike, wall(like(id), new Set())));
    named(); if (held) head.focus({ preventScroll: true });
    fetchRecipe(id, S.lang).then(full => { if (need.isConnected) put(need, el('h2', '', S.t.ingredients), put(el('ul'), full.ingredients.map(i => el('li', '', i)))); }).catch(() => {});
  }

  // ---- reels, one after another over the whole screen ----
  const reel = el('dialog', 'x-reels'), strip = el('div', 'x-strip'), shut = button('soft x-shut', () => Way.back(), icon('i-x'));
  const step = to => { const at = [...strip.children].indexOf(strip.now); strip.children[at + to]?.scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth' }); };
  const up = button('soft x-up', () => step(-1), icon('i-go')), down = button('soft x-down', () => step(1), icon('i-go'));
  document.body.append(put(reel, strip, put(el('div', 'x-steer'), up, down), shut));
  reel.addEventListener('cancel', e => { e.preventDefault(); Way.back(); });
  reel.addEventListener('keydown', e => {
    if (e.key === 'Escape') e.stopPropagation();
    const to = { ArrowDown: 1, PageDown: 1, ArrowRight: 1, ArrowUp: -1, PageUp: -1, ArrowLeft: -1 }[e.key]; if (to) { e.preventDefault(); step(to); }
    if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); strip.now?.querySelector('.x-tap').click(); }
  });
  const centre = new IntersectionObserver(all => { for (const e of all) if (e.isIntersecting && e.intersectionRatio > 0.6) here(e.target); }, { root: strip, threshold: [0, 0.65] });
  function one(clip) {
    const r = dish(clip.id), frame = put(el('div', 'x-frame'), image(clip.poster, '', 720, 1280)), s = name(el('section', 'x-reel'), r.name); s.tabIndex = -1; s.clip = clip;
    const tap = name(button('x-tap', () => { const v = frame.querySelector('video'); if (v) v.paused ? v.play().catch(() => {}) : v.pause(); }, icon('i-play')), S.t.exppause);
    vegMark(clip.id, put(frame, tap)); s.frame = frame; s.tap = tap;
    const words = put(el('div', 'x-words'), el('h2', '', r.name), el('p', '', [mins(r), protein(r)].filter(Boolean).join(', ')), put(el('div', 'x-acts'), button('soft primary', () => openRecipe(r.id), S.t.start), save(r.id)));
    put(s, frame, words); edges.observe(s); edges.observe(words); frame.querySelector('img').addEventListener('load', () => corner(s)); return s;
  }
  // The film is seen whole, so it rarely fills its frame, and on a small screen the words lie over its lower end. The mark stands in the corner of what is seen.
  const edges = new ResizeObserver(all => new Set(all.map(e => e.target.closest('.x-reel'))).forEach(s => s && corner(s)));
  function corner(s) {
    const f = s.frame, v = f.querySelector('video'), img = f.querySelector('img'), [w, h] = v?.videoWidth ? [v.videoWidth, v.videoHeight] : [img.naturalWidth, img.naturalHeight], W = f.clientWidth, H = f.clientHeight;
    if (!w || !W) return;
    const k = Math.min(W / w, H / h), words = s.querySelector('.x-words'), end = v?.classList.contains('wide') ? (H + h * k) / 2 : h * k, seen = getComputedStyle(words).position === 'absolute' ? Math.min(end, words.offsetTop) : end;
    f.style.setProperty('--known', 1); f.style.setProperty('--right', (W - w * k) / 2 + 12 + 'px'); f.style.setProperty('--bottom', H - seen + 12 + 'px');
  }
  function here(s) {                                         // this one plays, the next is made ready, the rest let go of theirs
    if (strip.now === s) return; const had = strip.now; strip.now = s; const all = [...strip.children], at = all.indexOf(s);
    all.forEach((x, i) => {
      x.inert = x !== s; let v = x.frame.querySelector('video');
      if (i !== at && (i !== at + 1 || saving())) return v && empty(v);
      if (!v) {
        v = moving(x.clip); x.frame.querySelector('img').after(v); if (i !== at) v.preload = 'auto';
        v.onloadedmetadata = () => { v.classList.toggle('wide', v.videoWidth > v.videoHeight); corner(x); };
        v.onplaying = () => { v.classList.add('on'); x.tap.classList.remove('off'); name(x.tap, S.t.exppause); }; v.onpause = () => { x.tap.classList.add('off'); name(x.tap, S.t.expplay); };
      }
      if (i === at) { v.currentTime = 0; v.play().catch(() => x.tap.classList.add('off')); } else v.pause();
    });
    up.disabled = !at; down.disabled = at === all.length - 1;
    if (had && !document.activeElement.matches('.x-steer :enabled,.x-shut')) s.focus({ preventScroll: true });
  }
  function reword() {                                        // the language was changed while a video plays: only the words change
    for (const [b, key] of [[reel, 'videos'], [shut, 'close'], [up, 'expprev'], [down, 'expnext']]) name(b, S.t[key]);
    for (const s of strip.children) {
      const r = dish(s.clip.id); if (!r) continue;
      name(s, r.name); name(s.tap, S.t[s.tap.classList.contains('off') ? 'expplay' : 'exppause']); s.querySelector('h2').textContent = r.name;
      s.querySelector('p').textContent = [mins(r), protein(r)].filter(Boolean).join(', '); s.querySelector('.x-acts .primary').textContent = S.t.start; mark(s.querySelector('[data-save]'));
    }
  }
  let first = [];
  function watchReels(clip, list, from) { first = list; lay({ reel: clip.src }, from); }
  function openReels(src) {                                  // first those of the list it was opened from, then all others
    const all = [...new Set([...first, ...data.shelves.flatMap(ids), ...items()])].flatMap(r => clips(r.id));
    if (!all.some(c => c.src === src)) return false;         // it cannot be played after all
    strip.replaceChildren(...all.map(one)); reword(); strip.now = null; reel.showModal(); play();
    const s = [...strip.children].find(x => x.clip.src === src); strip.scrollTop = s.offsetTop; here(s); s.focus({ preventScroll: true });
    [...strip.children].forEach(x => centre.observe(x)); return true;
  }
  function closeReels() {
    centre.disconnect(); edges.disconnect(); strip.querySelectorAll('video').forEach(empty); strip.now = null; strip.replaceChildren(); reel.close(); play();
  }

  // ---- when to draw ----
  function draw() {
    if (S.view !== 'search' || (S.screen && S.screen !== 'home') || !S.t.what || !cols || data === NONE) return;
    heading.textContent = S.t.search; field.placeholder = S.t.expfind || '';
    if (over.length) return;                                 // drawn again when that is closed
    choices(); near.disconnect(); visible.clear(); count.textContent = '';
    drawn = state(); body.replaceChildren(...(field.value.trim() ? results() : chip ? category() : feed()).flat().filter(Boolean)); play();
  }
  const state = () => [S.lang, items().map(r => r.name), cols, lost.size, chip, field.value].join('|');
  const load = () => loading ||= Promise.all([['explore', NONE], ['reels', {}]].map(([f, none]) => fetch(`/static/${f}.json`).then(r => r.ok ? r.json() : none).catch(() => { loading = null; return none; })))
    .then(([a, b]) => { data = { shelves: Array.isArray(a.shelves) ? a.shelves.filter(s => Array.isArray(s.ids)) : [], protein: a.protein || {} }; reels = b; });
  new ResizeObserver(() => { const w = page.clientWidth; if (w && w !== cols) { cols = w; if (S.view === 'search') draw(); } }).observe(page);
  addEventListener('c-view', () => {
    if (reel.open) closeReels(); if (S.view !== 'search') return void visible.clear();
    heading.textContent = S.t.search || '';                  // before the lists are here: app.js puts the focus and the name of the tab on it
    if (Way.coming) return void (data === NONE ? load().then(() => { draw(); layers(); }) : play());      // back from a recipe: the page is as it was
    over.length = 0; drawPin(); chip = field.value = saved = ''; clearTimeout(stop); lost.clear(); load().then(draw);      // a picture that did not come may come now
    if (matchMedia('(hover:hover) and (pointer:fine)').matches) field.focus({ preventScroll: true });        // on a phone the keyboard would cover the pictures
  });
  addEventListener('c-screen', () => { if (S.screen !== 'home' && reel.open) closeReels(); });
  for (const e of ['c-items', 'c-language']) addEventListener(e, () => { if (reel.open) reword(); if (!before.hidden) recent(); if (over.at(-1)?.pin && S.view === 'search' && pin.at !== state()) drawPin(); if (state() !== drawn) draw(); if (over.length < Way.overs().length) layers(); });
  addEventListener('c-record', () => { document.querySelectorAll('[data-save]').forEach(mark); if (!before.hidden) recent(); });
  return { draw, pack };
})();
