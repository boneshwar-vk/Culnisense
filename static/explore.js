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
    .map(v => ({ id, src: v.src, poster: local(v.poster) ? v.poster : photo(id)?.src || '' })).filter(v => v.poster);
  // Moving once on a page, and as a photograph the next time, if there is one.
  function sight(id, used) {
    const clip = clips(id)[0], pic = photo(id);
    if (clip && !(pic && used?.has(clip.src))) { used?.add(clip.src); return { clip, src: clip.poster }; }
    return pic;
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
    img.onerror = () => { gone(src); };
    img.src = src; return img;
  }
  function tile(r, used, list, facts = mins(r)) {
    const s = sight(r.id, used), pic = put(el('span', 'x-pic'), image(s.src, s.focus), s.clip && icon('i-play'));
    const b = button('x-tile', () => { keep(); s.clip ? watchReels(s.clip, list, b) : openPin(r.id, b); }, pic,
      put(el('span', 'x-what'), s.clip && el('span', 'sr', S.t.expvideo + ': '), el('span', 'x-name', r.name), facts && el('span', 'mist', facts)));
    if (s.clip) { b.clip = s.clip; near.observe(b); }
    return b;
  }

  // Reels on the page play without sound, a few at a time, and only while they can be seen. The video exists only for that long.
  const visible = new Set();
  const near = new IntersectionObserver(all => { for (const e of all) visible[e.isIntersecting && e.intersectionRatio > 0.55 ? 'add' : 'delete'](e.target); play(); }, { threshold: [0, 0.6] });
  function play() {
    const now = quiet() || reel.open || document.hidden ? [] : [...visible].filter(b => b.isConnected && !lost.has(b.clip.src)).slice(0, innerWidth < 760 ? 3 : 4);
    for (const v of page.querySelectorAll('.x-tile video')) if (!now.includes(v.closest('.x-tile'))) empty(v);
    for (const b of now) if (!b.querySelector('video')) { const v = film(b.clip); v.className = 'x-live'; v.onplaying = () => v.classList.add('on'); b.firstChild.append(v); v.play().catch(() => {}); }
  }
  function film(clip) {
    const v = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'none', disablePictureInPicture: true, tabIndex: -1, src: clip.src });
    v.setAttribute('aria-hidden', 'true');
    v.onerror = () => { if (v.getAttribute('src')) { v.remove(); gone(clip.src); } };                     // the picture stays
    return v;
  }
  function empty(v) { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); }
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
  function mosaic(all, used) {
    const n = cols < 560 ? 3 : cols < 900 ? 4 : 6, tiles = all.map(r => tile(r, used, all));
    let count = tiles.length, at = null;
    while (count > 3 && !(at = pack(tiles.slice(0, count).map(b => !!b.clip), n))) count--;                  // what does not fit stands further down
    if (!at) return row(all, new Set());
    const box = el('div', 'x-mosaic'); box.style.setProperty('--n', n);
    return put(box, tiles.slice(0, count).map((b, i) => { const [x, y, w, h] = at[i]; b.style.gridArea = `${y + 1}/${x + 1}/span ${h}/span ${w}`; if (w > 1) b.classList.add('big'); return b; }));
  }
  function row(all, used, facts) {                           // swiped sideways; a mouse gets two buttons
    const box = put(el('div', 'x-row'), all.map(r => tile(r, used, all, facts ? facts(r) : mins(r)))), move = to => box.scrollBy({ left: to * box.clientWidth * 0.9, behavior: still.matches ? 'auto' : 'smooth' });
    const before = name(button('soft x-arrow', () => move(-1), icon('i-go')), S.t.expleft), after = name(button('soft x-arrow', () => move(1), icon('i-go')), S.t.expright);
    const ends = () => { before.disabled = box.scrollLeft < 4; after.disabled = box.scrollLeft + box.clientWidth > box.scrollWidth - 4; arrows.hidden = before.disabled && after.disabled; };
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
    all.forEach((r, i) => {
      const b = tile(r, used, all, facts ? facts(r) : mins(r)), shape = b.clip ? 0.5625 : SHAPES[(i * 3 + Math.floor(i / n)) % SHAPES.length];
      const to = columns.reduce((a, c) => c.high < a.high - 0.01 ? c : a);
      b.style.setProperty('--shape', shape); to.high += 1 / shape + 0.3; to.append(b);
    });
    return box;
  }
  const grid = (all, used, facts) => put(el('div', 'x-grid'), all.map(r => tile(r, used, all, facts ? facts(r) : mins(r))));
  function plain(all) {                                      // dishes without a picture
    return all.length > 0 && put(el('div', 'x-lines'), all.map(r => button('soft x-line', () => { keep(); cook(r.id); }, el('span', '', r.name), mins(r) && el('span', 'mist', mins(r)))));
  }
  const cook = id => { leaveAll(); openRecipe(id); };

  // ---- the page before anything is typed ----
  function feed() {
    const used = new Set(), above = new Set(), out = [];
    data.shelves.forEach((s, n) => {
      const all = ids(s).filter(seen); if (all.length < (n < 2 ? 2 : 3)) return;
      all.forEach(r => above.add(r.id));
      out.push(section(S.t[s.title], n % 3 || all.length < 6 && n ? row(all, used, s.key === 'protein' ? r => protein(r) || mins(r) : null) : mosaic(all, used)));
    });
    const rest = items().filter(seen).sort((a, b) => above.has(a.id) - above.has(b.id));
    if (rest.length) out.push(section(out.length ? S.t.expmore : '', wall(rest, used)));
    return out;
  }
  function category() {
    let all = members(chip); const strong = chip === 'protein', note = S.t[chip + 'note'], used = new Set();
    if (strong) all = [...all].sort((a, b) => (data.protein[b.id] || 0) - (data.protein[a.id] || 0));
    const facts = strong ? r => protein(r) || mins(r) : null;
    return [section(label(chip), note && el('p', 'x-note', note), all.some(seen) && wall(all.filter(seen), used, facts), plain(all.filter(r => !seen(r))))];
  }

  // ---- the results ----
  const low = s => String(s || '').normalize('NFC').toLowerCase();
  function results() {
    const typed = low(field.value).split(/\s+/).filter(Boolean), few = typed.filter(w => !/^(food|dish|dishes|recipe|recipes)$/.test(w)), words = few.length ? few : typed;      // 'jain food' is 'jain'
    const has = text => words.every(w => low(text).includes(w)), title = r => `${r.name} ${r.id.replace(/-/g, ' ')}`;
    const starts = r => low(r.name).startsWith(words[0]) || r.id.startsWith(words[0]);
    const begins = (w, text) => low(text).split(/[\s()]+/).some(t => t.startsWith(w.replace(/y$/, 'i')) || t.startsWith(w));      // curry, curries
    const kinds = [...data.shelves.map(s => s.key), ...Object.keys(Home.GROUPS)].map(k => ({ k, text: [k, label(k), S.t[Kitchens.LIST.find(x => x.key === k)?.tag]].join(' '), ids: members(k).map(r => r.id) }));      // "jain", "vrat", "breakfast"
    const lists = kinds.filter(g => g.ids.length && words.every(w => begins(w, g.text))).sort((a, b) => low(label(b.k)).startsWith(words[0]) - low(label(a.k)).startsWith(words[0]));
    const kindsOf = r => kinds.filter(g => g.k !== 'alldishes' && g.ids.includes(r.id)).map(g => g.text).join(' ');
    const exact = r => low(r.name) === typed.join(' ');                                                      // a dish of exactly this name stays first
    const found = items().filter(r => { const its = kindsOf(r); return words.every(w => low(title(r)).includes(w) || begins(w, its)); })
      .sort((a, b) => exact(b) - exact(a) || has(title(b)) - has(title(a)) || starts(b) - starts(a));
    const own = Records.recipes().filter(b => !dish(b.id) && has(b.name)).map(b => ({ id: b.id, name: b.name, minutes: 0 }));      // the server has forgotten these, the browser has not
    const chats = Records.all().map(c => ({ c, line: c.lines.find(l => has(l.text)) })).filter(({ c, line }) => line || has(`${dish(c.dish)?.name || ''} ${c.name} ${c.dish || ''}`));
    const n = found.length + own.length, first = found.length && exact(found[0]) && !seen(found[0]) ? [found.shift()] : [];
    any = n + lists.length + chats.length > 0;
    count.textContent = `${lists.map(g => label(g.k) + ', ').join('')}${n} ${S.t.dishes}, ${chats.length} ${S.t.pastchats}`;      // for a screen reader: the numbers, not the whole list
    return [
      lists.length > 0 && put(el('div', 'x-kinds'), lists.map(g => button('soft', () => { keep(); pick(g.k); }, el('span', '', label(g.k)), el('span', 'mist', String(g.ids.length))))),
      n > 0 && section(S.t.dishes, plain(first), found.some(seen) && grid(found.filter(seen), new Set()), plain([...found.filter(r => !seen(r)), ...own])),
      chats.length > 0 && section(S.t.pastchats, put(el('div', 'x-lines'), chats.slice(0, 20).map(({ c, line }) => button('soft x-line x-chat', () => { keep(); view('chat', c.id); }, el('span', '', dish(c.dish)?.name || c.name),
        el('span', 'mist', line ? cut(line.text, words[0]) : Home.date({ day: 'numeric', month: 'long' }, new Date(c.updated))))))),
      !any && el('p', 'x-none', S.t.nofind), !any && data.shelves[0] && section(S.t[data.shelves[0].title], row(ids(data.shelves[0]).filter(seen), new Set()))
    ];
  }
  function cut(text, word) {                                  // a long line, cut at a space a little before the word
    const at = low(text).indexOf(word), from = at > 60 ? text.lastIndexOf(' ', at - 30) + 1 : 0, rest = text.slice(from);
    return (from ? '…' : '') + (rest.length > 160 ? rest.slice(0, rest.lastIndexOf(' ', 160)) + '…' : rest);
  }

  // ---- the field, and what was searched for before ----
  const field = Object.assign(el('input', 'well'), { type: 'search', autocomplete: 'off', enterKeyHint: 'search', spellcheck: false, maxLength: 60 }), heading = el('h1', 'sr');
  const count = el('p', 'sr'), before = el('div', 'x-recent'), chips = el('div', 'x-chips'), body = el('div', 'x-body'), pin = el('div', 'x-pin');
  const bar = put(el('div', 'x-bar'), put(el('div', 'x-field'), icon('i-find'), field), before);
  count.setAttribute('role', 'status'); chips.setAttribute('role', 'group'); pin.hidden = before.hidden = true; heading.id = 'searchname'; field.setAttribute('aria-labelledby', heading.id);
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

  // ---- what lies over the page: one step in the browser's history each, so the phone's own Back closes it ----
  const over = [];
  function push(layer) { over.push({ ...layer, top: main.scrollTop }); history.pushState({ explore: over.length }, ''); }
  function drop() {
    const layer = over.pop(); if (layer.reel) return closeReels(layer);
    drawPin(); if (!over.length && state() !== drawn) draw(); main.scrollTop = layer.top; if (layer.from?.isConnected) layer.from.focus({ preventScroll: true });
  }
  addEventListener('popstate', () => { while (over.length > (history.state?.explore || 0)) drop(); });
  function leaveAll() {
    const n = over.length; if (!n) return;
    if (reel.open) closeReels({}); over.length = 0; drawPin(); history.go(-n);
  }
  $('back').addEventListener('click', e => { if (over.length && S.screen === 'home' && S.view === 'search') { e.stopImmediatePropagation(); history.back(); } }, true);
  page.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && over.length) history.back(); });

  // ---- one dish, large, and more like it ----
  function save(id) {
    const b = button('soft x-save', () => Records.toggleSave(id), icon('i-save'), el('span')); b.dataset.save = id; mark(b); return b;
  }
  function mark(b) { const on = Records.isSaved(b.dataset.save); b.setAttribute('aria-pressed', on); b.lastChild.textContent = S.t[on ? 'saved' : 'save'] || ''; }
  const about = r => [r.minutes > 0 && `${r.minutes} ${S.t.minstove}`, protein(r, 'expserving'), Home.eggs(r)].filter(Boolean).join(', ');
  function like(id) {                                        // dishes that share the most lists with this one
    const lists = [...data.shelves.map(s => s.ids), ...['breakfast', 'rice', 'curries', 'teatime', ...Kitchens.LIST.map(k => k.key)].map(k => members(k).map(r => r.id))].filter(l => l.includes(id));
    const near = r => lists.filter(l => l.includes(r.id)).length;
    return items().filter(r => r.id !== id && seen(r)).map(r => [near(r), r]).sort((a, b) => b[0] - a[0]).map(x => x[1]).slice(0, 20);
  }
  function openPin(id, from) { push({ pin: id, from }); drawPin(); main.scrollTop = 0; pin.querySelector('h1').focus({ preventScroll: true }); }
  function drawPin() {
    const id = over.findLast(l => l.pin)?.pin, r = dish(id), pic = r && (photo(id) || sight(id));
    pin.hidden = !pic; for (const part of [bar, chips, body]) part.hidden = !!pic;
    if (!pic) { pin.replaceChildren(); choices(); return title(); }
    const head = el('h1', '', r.name), need = el('div', 'x-need'), clip = clips(id)[0], made = Media[id]?.credit, tags = Kitchens.of(id); head.tabIndex = -1;
    const see = clip && button('x-tile', b => watchReels(clip, [r], b), put(el('span', 'x-pic'), image(clip.poster), icon('i-play')), el('span', 'sr', S.t.expplay)); if (see) { see.clip = clip; near.observe(see); }
    pin.replaceChildren(button('link x-back', () => history.back(), S.t.back), put(el('article', 'x-one'),
      put(el('div', 'x-large' + (see && photo(id) ? ' two' : '')), photo(id) && put(el('span', 'x-pic'), image(pic.src, pic.focus, 1152, 864)), see),
      put(el('div', 'x-words'), head, el('p', 'mist', about(r)), tags.length > 0 && el('p', 'mist', tags.join(', ')), put(el('div', 'x-acts'), button('soft primary', () => cook(id), S.t.start), save(id)), need, made && el('p', 'mist x-made', made))),
      section(S.t.explike, wall(like(id), new Set())));
    document.title = `${r.name} | Culnisense`;
    fetchRecipe(id, S.lang).then(full => { if (need.isConnected) put(need, el('h2', '', S.t.ingredients), put(el('ul'), full.ingredients.map(i => el('li', '', i)))); }).catch(() => {});
  }

  // ---- reels, one after another over the whole screen ----
  const reel = el('dialog', 'x-reels'), strip = el('div', 'x-strip'), shut = button('soft x-shut', () => history.back(), icon('i-x'));
  const step = to => { const at = [...strip.children].indexOf(strip.now); strip.children[at + to]?.scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth' }); };
  const up = button('soft x-up', () => step(-1), icon('i-go')), down = button('soft x-down', () => step(1), icon('i-go'));
  document.body.append(put(reel, strip, put(el('div', 'x-steer'), up, down), shut));
  reel.addEventListener('cancel', e => { e.preventDefault(); history.back(); });
  reel.addEventListener('keydown', e => {
    if (e.key === 'Escape') e.stopPropagation();
    const to = { ArrowDown: 1, PageDown: 1, ArrowRight: 1, ArrowUp: -1, PageUp: -1, ArrowLeft: -1 }[e.key]; if (to) { e.preventDefault(); step(to); }
    if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); strip.now?.querySelector('.x-tap').click(); }
  });
  const centre = new IntersectionObserver(all => { for (const e of all) if (e.isIntersecting && e.intersectionRatio > 0.6) here(e.target); }, { root: strip, threshold: [0, 0.65] });
  function one(clip) {
    const r = dish(clip.id), frame = put(el('div', 'x-frame'), image(clip.poster, '', 720, 1280)), s = name(el('section', 'x-reel'), r.name); s.tabIndex = -1; s.clip = clip;
    const tap = name(button('x-tap', () => { const v = frame.querySelector('video'); if (v) v.paused ? v.play().catch(() => {}) : v.pause(); }, icon('i-play')), S.t.exppause);
    put(frame, tap); s.frame = frame; s.tap = tap;
    return put(s, frame, put(el('div', 'x-words'), el('h2', '', r.name), el('p', '', [mins(r), protein(r)].filter(Boolean).join(', ')), put(el('div', 'x-acts'), button('soft primary', () => cook(r.id), S.t.start), save(r.id))));
  }
  function here(s) {                                         // this one plays, the next is made ready, the rest let go of theirs
    if (strip.now === s) return; const had = strip.now; strip.now = s; const all = [...strip.children], at = all.indexOf(s);
    all.forEach((x, i) => {
      x.inert = x !== s; let v = x.frame.querySelector('video');
      if (i !== at && (i !== at + 1 || saving())) return v && empty(v);
      if (!v) {
        v = film(x.clip); x.frame.querySelector('img').after(v); if (i !== at) v.preload = 'auto';
        v.onloadedmetadata = () => v.classList.toggle('wide', v.videoWidth > v.videoHeight);
        v.onplaying = () => { v.classList.add('on'); x.tap.classList.remove('off'); name(x.tap, S.t.exppause); }; v.onpause = () => { x.tap.classList.add('off'); name(x.tap, S.t.expplay); };
      }
      if (i === at) { v.currentTime = 0; v.play().catch(() => x.tap.classList.add('off')); } else v.pause();
    });
    up.disabled = !at; down.disabled = at === all.length - 1;
    if (had && !document.activeElement.matches('.x-steer :enabled,.x-shut')) s.focus({ preventScroll: true });
  }
  function watchReels(clip, list, from) {                    // first those of the list it was opened from, then all others
    const all = [...new Set([...list, ...data.shelves.flatMap(ids), ...items()])].flatMap(r => clips(r.id));
    if (!all.some(c => c.src === clip.src)) return;          // it cannot be played after all
    push({ reel: true, from }); name(reel, S.t.videos); name(shut, S.t.close); name(up, S.t.expprev); name(down, S.t.expnext);
    strip.replaceChildren(...all.map(one)); strip.now = null; reel.showModal(); play();
    const s = [...strip.children].find(x => x.clip.src === clip.src); strip.scrollTop = s.offsetTop; here(s); s.focus({ preventScroll: true });
    [...strip.children].forEach(x => centre.observe(x));
  }
  function closeReels({ from }) {
    centre.disconnect(); strip.querySelectorAll('video').forEach(empty); strip.now = null; strip.replaceChildren(); reel.close(); play();
    if (from?.isConnected) from.focus({ preventScroll: true });
  }

  // ---- when to draw ----
  function draw() {
    if (S.view !== 'search' || (S.screen && S.screen !== 'home') || !S.t.what || !cols || data === NONE) return;
    heading.textContent = S.t.search; field.placeholder = S.t.expfind || '';
    if (over.length) return;                                 // drawn again when that is closed
    choices(); near.disconnect(); visible.clear(); count.textContent = '';
    drawn = state(); body.replaceChildren(...(field.value.trim() ? results() : chip ? category() : feed()).flat().filter(Boolean)); play();
  }
  const state = () => [S.lang, items().length, cols, lost.size, chip, field.value].join('|');
  const load = () => loading ||= Promise.all([['explore', NONE], ['reels', {}]].map(([f, none]) => fetch(`/static/${f}.json`).then(r => r.ok ? r.json() : none).catch(() => { loading = null; return none; })))
    .then(([a, b]) => { data = { shelves: Array.isArray(a.shelves) ? a.shelves.filter(s => Array.isArray(s.ids)) : [], protein: a.protein || {} }; reels = b; });
  new ResizeObserver(() => { const w = page.clientWidth; if (w && w !== cols) { cols = w; if (S.view === 'search') draw(); } }).observe(page);
  addEventListener('c-view', () => {
    leaveAll(); if (S.view !== 'search') return void visible.clear();
    chip = field.value = saved = ''; clearTimeout(stop); load().then(draw);
    if (matchMedia('(hover:hover) and (pointer:fine)').matches) field.focus({ preventScroll: true });        // on a phone the keyboard would cover the pictures
  });
  addEventListener('c-screen', () => { if (S.screen !== 'home') leaveAll(); });
  for (const e of ['c-items', 'c-language']) addEventListener(e, () => { if (state() !== drawn) { if (over.at(-1)?.pin && S.view === 'search') drawPin(); draw(); } });
  addEventListener('c-record', () => { document.querySelectorAll('[data-save]').forEach(mark); if (!before.hidden) recent(); });
  return { draw, pack };
})();
