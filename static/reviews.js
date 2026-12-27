// What cooks say about a dish. Only what visitors wrote themselves, kept on the server and shown to everyone.
// Names and words are other people's text: they only ever become textContent.
const Reviews = (() => {
  const all = { dishes: {}, latest: [], state: '' }, dishes = {}, drafts = {}, live = new Set(), asked = new Set();
  const NS = 'http://www.w3.org/2000/svg', STAR = 'M12 2.800l2.850 5.900 6.450.850-4.700 4.500 1.150 6.450L12 17.400 6.250 20.500l1.150-6.450-4.700-4.500 6.450-.850Z';
  // The checks of app/main.py, which decides: they are here only to answer at once.
  const ENDING = 'com|net|org|info|biz|xyz|io|ru|cn|co\\.in';
  const LINK = new RegExp(`://|\\bwww\\.|\\w@\\w+\\.\\w|\\w\\.(${ENDING})\\b|\\w\\.(${ENDING}|in|me|co|ly|be|gl|gg|app|shop|store|site|online|link|top|club|page|dev|ai)/`, 'i');
  const PHONE = /\p{Nd}([\s().+-]*\p{Nd}){7}/u;
  const letters = text => [...text.replace(/[\u200c\u200d\p{M}]/gu, '')].length;                                     // a vowel sign belongs to its letter
  function wrongWith(d) {
    for (const [field, most] of [['words', 400], ['name', 40]]) {
      const text = d[field].trim(), bare = text.replace(/[\u200c\u200d]/g, '').normalize('NFKC');
      const why = letters(text) > most ? 'long' : LINK.test(bare) ? 'link' : PHONE.test(bare) ? 'phone'
        : field === 'name' && bare.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').includes('culnisense') ? 'name' : '';
      if (why) return { why, field };
    }
  }
  const SAYS = { link: 'revlink', long: 'revlong', phone: 'revphone', name: 'revnamed', many: 'revlater' };
  // A random key that only this browser has. It goes with reviews and nothing else, so that a cook can change or remove their own.
  const KEEP = 'culnisense-review-key';
  let key = '';
  try { key = localStorage.getItem(KEEP) || ''; } catch (_) {}
  if (!/^[\w-]{20,100}$/.test(key)) {
    key = Array.from(crypto.getRandomValues(new Uint8Array(20)), n => n.toString(16).padStart(2, '0')).join('');
    try { localStorage.setItem(KEEP, key); } catch (_) {}                                                             // then it lasts until the page is closed
  }
  const ask = (path, opts = {}) => api('/api/reviews' + path, { wait: 20000, ...opts, headers: { 'X-Review-Key': key, ...opts.headers } });
  const can = id => !!id && !/^custom-/.test(id);              // an own recipe is private, so there is nobody to review it
  const put = (node, ...parts) => { node.append(...parts.flat().filter(Boolean)); return node; };
  const button = (cls, act, text) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = act; return b; };
  let forms = 0;

  function star() {
    const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', STAR); s.append(p);
    return s;
  }
  // Five outlines with the filled part laid over them, so that 4.3 looks like 4.3.
  function stars(n) {
    const row = el('span', 'rev-stars'), full = el('span', 'rev-full');
    row.setAttribute('role', 'img'); row.setAttribute('aria-label', `${n} ${S.t.revof}`);
    full.style.width = n * 20 + '%';
    put(full, put(el('span'), Array.from({ length: 5 }, star)));
    return put(row, Array.from({ length: 5 }, star), full);
  }
  const count = n => `${n} ${n === 1 ? S.t.revone : S.t.revmany}`;
  const nameOf = id => ((S.items || []).find(r => r.id === id) || {}).name || '';
  function when(at) {
    const d = new Date(at);
    return isNaN(d) ? '' : new Intl.DateTimeFormat(S.lang.replace(/^od/, 'or'), { day: 'numeric', month: 'long', year: 'numeric' }).format(d);     // browsers call Odia "or"
  }
  const words = r => { const p = r.words && el('p', 'rev-words', r.words); if (p) p.dir = 'auto'; return p; };
  const by = r => el('p', 'mist rev-by', [r.name, when(r.at)].filter(Boolean).join(', '));

  // ---- from the server ----
  const changed = () => { for (const l of live) l.box.isConnected ? l.draw() : live.delete(l); tell('reviews'); };
  async function load() {
    if (all.state === 'asked') return;
    all.state = 'asked';
    try { const got = await ask(''); all.dishes = got.dishes || {}; all.latest = got.latest || []; all.state = 'here'; all.at = Date.now(); }
    catch (_) { all.state = 'lost'; }
    changed();
  }
  async function loadDish(id) {
    if (asked.has(id)) return;
    asked.add(id);
    const from = dishes[id];
    let got = from || 'lost';
    try { got = { ...await ask('?dish=' + encodeURIComponent(id)), at: Date.now() }; } catch (_) {}
    if (dishes[id] === from) dishes[id] = got;                 // unless a review was sent or removed meanwhile
    asked.delete(id); changed();
  }
  const old = id => !dishes[id] || !dishes[id].at || Date.now() - dishes[id].at > 60000;

  // ---- the form: five stars first, the rest once one is chosen. What was typed stays until it is sent.
  // Everything it knows is in its draft, because a form is made again when the language changes, also while one is on its way ----
  const draft = id => drafts[id] = drafts[id] || { stars: 0, words: '', name: '', busy: false, wrong: '', open: false, told: '' };
  function form(id, title) {
    const d = draft(id), name = 'rev' + ++forms;
    const f = el('form', 'rev-form'), set = el('fieldset'), row = el('div', 'rev-pick'), wrong = el('p', 'rev-wrong'), more = el('div', 'rev-more');
    f.noValidate = true; f.dataset.dish = id; wrong.setAttribute('role', 'alert');
    const picks = [1, 2, 3, 4, 5].map(n => {
      const l = el('label'), input = el('input'); l.title = `${n} ${n === 1 ? S.t.revstar : S.t.revstars}`;
      Object.assign(input, { type: 'radio', name, value: n }); input.dataset.field = 'stars';
      input.onchange = () => { if (!d.busy) { d.stars = n; d.open = true; } f.paint(); };
      row.append(put(l, input, star(), el('span', 'sr', l.title)));
      return [l, input];
    });
    put(set, el('legend', '', title), row);
    const field = (tag, k, max, text) => {                     // max only keeps a whole book out; letters are counted when it is sent
      const l = el('label', '', text), i = el(tag, 'well'); l.htmlFor = i.id = name + k; i.maxLength = max; i.value = d[k]; i.dataset.field = k;
      i.oninput = () => { d[k] = i.value; d.open = true; d.wrong = ''; f.paint(); }; return [l, i];
    };
    const say = field('textarea', 'words', 2000, S.t.revwords), who = field('input', 'name', 200, S.t.revname), send = el('button', 'soft'); send.dataset.field = 'send';
    say[1].rows = 2; say[1].dir = 'auto'; who[1].autocomplete = 'off';
    put(more, say, who, el('p', 'mist', S.t.revpublic), wrong, send);
    f.paint = () => {
      picks.forEach(([l, input], i) => { input.checked = d.stars === i + 1; l.classList.toggle('on', i < d.stars); });
      more.hidden = !d.stars; say[1].readOnly = who[1].readOnly = d.busy;
      d.busy ? send.setAttribute('aria-disabled', true) : send.removeAttribute('aria-disabled');
      send.textContent = d.busy ? S.t.revsending : S.t.revsend;
      const line = d.wrong ? S.t[d.wrong] : ''; if (wrong.textContent !== line) wrong.textContent = line;
    };
    f.paint();
    f.onsubmit = async e => {
      e.preventDefault();
      if (d.busy || !d.stars) return;
      const bad = wrongWith(d);
      if (bad) { d.wrong = SAYS[bad.why]; f.paint(); return (bad.field === 'name' ? who : say)[1].focus(); }
      d.busy = true; d.wrong = ''; f.paint();
      try {
        const got = await ask('', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dish: id, stars: d.stars, words: d.words, name: d.name, lang: S.lang }) });
        dishes[id] = { ...got, at: Date.now() };
        Object.assign(d, { busy: false, open: false, told: 'revthanks' }); load();
      } catch (err) { Object.assign(d, { busy: false, wrong: SAYS[err.why] || (err.status === 429 ? 'revlater' : err.status === 413 || err.status === 422 ? 'revlong' : 'revlost') }); }
      changed();
    };
    return put(f, set, more);
  }
  // Where somebody is typing, so that a form made again can take over the focus and the cursor.
  function typing(id) {
    const at = document.activeElement, k = at && at.dataset.field;
    if (!k || !at.closest('.rev-form') || at.closest('.rev-form').dataset.dish !== id) return;
    const { selectionStart: from, selectionEnd: to, scrollTop: top } = at, text = k === 'words' || k === 'name';
    return box => queueMicrotask(() => {                       // once the new form is on the page, before the next key
      const now = box.querySelector(k === 'stars' ? ':checked' : `[data-field=${k}]`) || box.querySelector('input'); if (!now) return;
      now.focus({ preventScroll: true });
      if (text) { now.setSelectionRange(from, to); now.scrollTop = top; }
    });
  }
  // The form, or what this cook has already said and how to change or remove it. Never changed under somebody who is writing.
  function writing(id, title) {
    const box = el('div', 'rev-write'), inner = el('div'), told = el('p', 'sr'), back = typing(id); told.setAttribute('role', 'status'); box.append(inner, told);
    let was;
    async function remove() {
      const d = draft(id), mine = dishes[id].mine;
      if (d.busy) return;
      d.busy = true; d.wrong = ''; changed();
      try {
        await ask('/' + mine.id, { method: 'DELETE' }).catch(err => { if (err.status !== 404) throw err; });       // 404: it is gone already
        dishes[id] = { ...dishes[id], mine: null, at: 0 };
        Object.assign(d, { busy: false, open: false, told: 'revgone', stars: 0, words: mine.words, name: mine.name });
        loadDish(id); load();
      } catch (err) { Object.assign(d, { busy: false, wrong: err.status === 429 ? 'revlater' : 'revkept' }); }
      changed();
    }
    function said(d) {
      const change = button('link', () => {
        if (d.busy) return;
        const { stars, words, name } = dishes[id].mine;
        Object.assign(d, { stars, words, name, open: true, told: '', wrong: '' }); changed();
      }, S.t.revchange), gone = button('link', remove, S.t.revremove), wrong = el('p', 'rev-wrong', d.wrong ? S.t[d.wrong] : '');
      wrong.setAttribute('role', 'alert');
      if (d.busy) gone.setAttribute('aria-disabled', true);
      return [el('p', '', S.t[d.told] || S.t.revmine), put(el('div', 'rev-own'), change, gone), wrong];
    }
    const draw = () => {
      const d = draft(id), mine = !d.open && dishes[id] && dishes[id].mine, now = mine ? ['mine', mine.id, d.told, d.busy, d.wrong].join() : 'form' + (d.told === 'revgone');
      if (now === was) { if (!mine) inner.querySelector('form').paint(); return; }
      const inside = inner.contains(document.activeElement); was = now;
      told.textContent = d.told ? S.t[d.told] : '';
      inner.replaceChildren(...mine ? said(d) : [d.told === 'revgone' ? el('p', 'rev-gone', S.t.revgone) : '', form(id, title)].filter(Boolean));
      if (inside) (inner.querySelector(mine ? (d.wrong || d.busy ? 'button + button' : 'button') : ':checked') || inner.querySelector('input')).focus({ preventScroll: true });
    };
    draw(); live.add({ box, draw });
    if (back) back(box);
    if (old(id)) loadDish(id);                                 // also at the end of a dish: whoever cooked it before may have a review
    return box;
  }

  // ---- one dish: the average, what was said, and the form ----
  function box(id) {
    const whole = el('section', 'rev-box'), said = el('div', 'rev-said');
    if (!can(id)) return whole;
    let open = false;
    const draw = () => {
      const r = dishes[id];
      if (r === 'lost' || !r) return said.replaceChildren(...r ? [el('p', 'mist', S.t.revfail), button('link', () => loadDish(id), S.t.tryagain)] : []);
      if (!r.count) return said.replaceChildren(el('p', 'mist', S.t.revnone));
      const list = el('ul'), shown = open ? r.reviews : r.reviews.slice(0, 3);
      put(list, shown.map(v => put(el('li'), stars(v.stars), words(v), by(v))));
      said.replaceChildren(...[put(el('p', 'rev-sum'), el('b', '', String(r.stars)), stars(r.stars), el('span', 'mist', count(r.count))), list,
        shown.length < r.reviews.length && button('link', () => { open = true; draw(); said.tabIndex = -1; said.focus({ preventScroll: true }); }, S.t.revall)].filter(Boolean));
    };
    put(whole, el('h3', '', S.t.revs), said, writing(id, S.t.revhow));
    draw(); live.add({ box: whole, draw });
    return whole;
  }

  // ---- home: the newest ones ----
  function latest() {
    const whole = el('section', 'rev-latest'); whole.append(el('h2', '', S.t.revnew));
    if (all.latest.length) return put(whole, put(el('ul'), all.latest.filter(r => nameOf(r.dish)).map(r => {
      const dish = button('rev-dish', () => go(dish, () => openRecipe(r.dish)), nameOf(r.dish)); dish.dataset.key = 'rev-' + r.id;
      return put(el('li'), stars(r.stars), words(r), dish, by(r));
    })));
    if (all.state === 'here') return put(whole, el('p', 'mist', S.t.revinvite));
    const again = all.state === 'lost' && button('link', load, S.t.tryagain); if (again) again.dataset.key = 'rev-again';
    return put(whole, el('p', 'mist', all.state === 'lost' ? S.t.revfail : ''), again);
  }
  const short = id => Object.hasOwn(all.dishes, id) ? `${all.dishes[id].stars} (${all.dishes[id].count})` : '';

  // ---- the end of a dish: under "Please turn off the stove", silent, and without taking the focus. Not for the sample video ----
  const slot = el('div', 'rev-end'); slot.hidden = true; $('cooking').append(slot);
  let made = '';
  function finished() {
    const id = S.screen === 'cooking' && S.finished && S.recipe && !S.demo && can(S.recipe.id) ? S.recipe.id : '', now = id && [id, S.lang].join();
    if (now === made) return;
    made = now; slot.hidden = !id;
    slot.replaceChildren(...id ? [writing(id, S.t.revhow)] : []);
  }
  for (const e of ['c-step', 'c-screen', 'c-language']) addEventListener(e, finished);
  addEventListener('c-screen', () => { if (S.screen === 'home' && all.state && Date.now() - (all.at || 0) > 60000) load(); });
  booted.then(load);
  return { latest, box, short, can };
})();
