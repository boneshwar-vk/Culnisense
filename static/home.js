// Home: the contents page of the cookbook, one category, one plan, and search. Everything here comes from S.items and Records.
const Home = (() => {
  const FIRST = 'paneer-butter-masala';
  const LISTS = {                                            // a dish in no list is still under "All dishes"
    breakfast: ['upma', 'poha', 'txt-lemon-poha', 'plain-dosa', 'besan-chilla', 'omelette', 'egg-bhurji', 'sweet-pongal', 'vegetable-maggi'],
    rice: ['tomato-rice', 'lemon-rice', 'jeera-rice', 'curd-rice', 'vegetable-pulao', 'khichdi'],
    curries: [FIRST, 'dal-tadka', 'chana-masala', 'aloo-gobi', 'aloo-jeera', 'bhindi-fry', 'paneer-bhurji', 'cabbage-poriyal', 'onion-sambar', 'rasam'],
    sweets: ['tea', 'masala-chai', 'filter-coffee', 'semiya-payasam', 'rava-kesari', 'sweet-pongal']
  };
  const EASY = ['masala-chai', 'plain-dosa', 'dal-tadka', 'chana-masala', 'upma', 'tomato-rice', 'lemon-rice', 'paneer-bhurji'];
  const PLANS = {
    planquick: ['lemon-rice', 'dal-tadka', 'besan-chilla', 'aloo-jeera', 'paneer-bhurji', 'rasam', 'curd-rice'],
    plansouth: ['onion-sambar', 'tomato-rice', 'cabbage-poriyal', 'rasam', 'upma', 'plain-dosa', 'sweet-pongal'],
    plannorth: ['chana-masala', 'aloo-gobi', 'jeera-rice', 'khichdi', 'bhindi-fry', 'dal-tadka', FIRST]
  };
  const REGION = { South: 'rsouth', North: 'rnorth', West: 'rwest', 'All India': 'rall' };
  const GROUPS = {
    ...Object.fromEntries(Object.entries(LISTS).map(([k, ids]) => [k, () => ids.map(dish).filter(Boolean)])),
    under15: () => items().filter(r => r.minutes > 0 && r.minutes < 15).sort((a, b) => a.minutes - b.minutes),
    southind: () => items().filter(r => r.region === 'South'),
    northind: () => items().filter(r => r.region === 'North'),
    alldishes: () => [...items()].sort((a, b) => a.name.localeCompare(b.name))
  };

  const items = () => S.items || [], dish = id => items().find(r => r.id === id);
  const photo = id => (typeof Media === 'object' && Media || {})[id]?.image;
  const mins = r => r.minutes > 0 ? `${r.minutes} ${S.t.minstove}` : '';
  const facts = (...parts) => parts.filter(Boolean).join(', ');
  const steps = r => r.steps > 0 ? `${r.steps} ${S.t.steps}` : '';

  const date = (style, d) => new Intl.DateTimeFormat(S.lang.replace(/^od/, 'or'), style).format(d);      // browsers call Odia "or"

  // key: which button this is, so the focus can return to it after the page is drawn again
  function button(cls, text, act, key) {
    const b = el('button', cls, text); b.onclick = () => act(b); if (key) b.dataset.key = key; return b;
  }
  const leave = (cls, text, act, key) => button(cls, text, b => go(b, act), key);
  const cook = (cls, r, where) => leave(cls, r.name, () => openRecipe(r.id), where + r.id);
  function section(title, ...parts) {
    const s = el('section'); if (title) s.append(el('h2', '', title)); s.append(...parts.filter(Boolean)); return s;
  }
  function list(cls, rows) { const u = el('ul', cls); u.append(...rows.map(r => { const li = el('li'); li.append(...[r].flat().filter(Boolean)); return li; })); return u; }
  function fill(box, ...parts) {
    const key = box.contains(document.activeElement) && document.activeElement.dataset.key;
    box.replaceChildren(...parts.filter(Boolean));
    if (key) box.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
  }

  // ---- the contents page ----
  let demo = false;
  fetch('/static/demo/tea.json', { method: 'HEAD' }).then(r => { demo = r.ok; if (demo) draw(); }).catch(() => {});

  function browse() {
    fill($('v-browse'), demo && leave('link tryit', S.t.trydemo, startDemo, 'demo'), unfinished(), featured(), contents(), easy(), plans(), own(), everything());
  }
  function unfinished() {
    const c = Records.all().find(Records.canContinue);
    if (!c) return;
    const row = el('section', 'resume'), words = el('div');
    words.append(el('p', 'mist', S.t.continue), el('h2', 'big', dish(c.dish)?.name || c.name), el('p', 'mist', `${S.t.step} ${c.step + 1} / ${c.steps}`));
    row.append(words, leave('soft', S.t.resume, () => resumeChat(c.id), 'resume'));
    return row;
  }
  // The picture stands in a fixed frame: a see-through photo or a canvas can take the place of the img with no other change.
  function featured() {
    const r = dish(FIRST);
    if (!r) return;
    const s = el('section', 'feature'), frame = el('div', 'frame'), stage = el('div', 'stage'), plate = el('div', 'dish'), words = el('div', 'words'), img = new Image();
    img.src = photo(r.id) || '/static/pan.svg'; img.alt = ''; img.className = !photo(r.id) || Media[r.id].round ? 'cut round' : Media[r.id].cutout ? 'cut' : '';
    plate.append(img); stage.append(el('div', 'floor'), plate); frame.append(stage);
    words.append(el('h2', '', r.name), el('p', 'mist', facts(mins(r), steps(r))), leave('soft primary', S.t.cookthis, () => openRecipe(r.id), 'cookthis'));
    s.append(frame, words);
    return s;
  }
  function contents() {
    return section(S.t.browse, list('lines contents', Object.keys(GROUPS).map(k => {
      const b = button('line', '', () => view('group', k), 'group-' + k);
      b.append(el('span', '', S.t[k]), el('span', 'mist', String(GROUPS[k]().length)));
      return b;
    })));
  }
  function easy() {
    const all = EASY.map(dish).filter(Boolean), shown = all.filter(r => photo(r.id));
    if (!all.length) return;
    const pics = shown.slice(0, shown.length - shown.length % 4), rest = all.filter(r => !pics.includes(r));     // whole rows of pictures, or none
    return section(S.t.goodfirst,
      pics.length && list('pictures', pics.map(r => {
        const b = cook('picture', r, 'easy-'), img = new Image();
        img.src = photo(r.id); img.alt = ''; img.loading = 'lazy'; img.className = 'toned';
        img.onerror = () => img.remove();
        b.replaceChildren(img, el('span', '', r.name), el('span', 'mist', mins(r))); return b;
      })),
      rest.length && list('lines index', rest.map(r => {
        const b = cook('line', r, 'easy-');
        b.replaceChildren(el('span', '', r.name), el('span', 'mist', r.minutes > 0 ? `${r.minutes} ${S.t.min}` : '')); return b;
      })));
  }

  // ---- plans: seven dinners, starting on the day the cook chose the plan, then again from the first ----
  const midnight = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  function offset(key) {                                     // which of the seven dinners is today's
    const p = Records.plan();
    if (!p || p.key !== key) return 0;
    const [y, m, d] = p.from.split('-').map(Number), days = Math.round((midnight(new Date()) - new Date(y, m - 1, d)) / 864e5);
    return ((days % 7) + 7) % 7 || 0;
  }
  function weekday(n) {
    const d = new Date(); d.setDate(d.getDate() + n);
    return Intl.DateTimeFormat.supportedLocalesOf(S.lang.replace(/^od/, 'or')).length ? date({ weekday: 'long' }, d) : S.t['day' + d.getDay()];     // Chrome has no Odia days
  }
  function plans() {
    const p = Records.plan(), r = p && PLANS[p.key] && dish(PLANS[p.key][offset(p.key)]);
    let today;
    if (r) {
      today = el('div', 'today');
      today.append(el('p', 'mist', `${S.t.today}, ${S.t[p.key]}`), cook('big', r, 'today-'), el('p', 'mist', facts(mins(r), steps(r))));
    }
    return section(S.t.plans, today, list('plans', Object.entries(PLANS).map(([k, ids]) => {
      const b = button('plan', '', () => view('plan', k), 'plan-' + k);
      b.append(el('span', 'name', S.t[k]), el('span', 'mist', facts(...ids.map(id => dish(id)?.name))));
      return b;
    })));
  }

  // ---- own recipes: opened from the browser's copy if the server has forgotten them (see fetchRecipe) ----
  const mine = (cls, body, where) => leave(cls, dish(body.id)?.name || body.name, () => openRecipe(body.id), where + body.id);
  function own() {
    const bodies = Records.recipes();
    if (bodies.length) return section(S.t.yourrecipes, list('lines rows', bodies.map(r => [mine('name', r, 'own-'), el('p', 'mist', S.t.addedby)])));
  }
  function everything() {
    const all = GROUPS.alldishes();
    if (all.length) return section(S.t.alldishes, list('names', all.map(r => cook('', r, 'all-'))));
  }

  // ---- one category ----
  const back = () => button('link back', S.t.allrecipes, () => view('browse'), 'back');
  const eggs = r => ({ egg: S.t.hasegg, vegetarian: '', vegan: '' })[r.diet || 'vegetarian'] ?? S.t.hasmeat;
  function group() {
    const key = GROUPS[S.arg] ? S.arg : 'alldishes', rows = GROUPS[key]();
    fill($('v-group'), back(), el('h1', '', S.t[key]), rows.length ? list('lines rows wide', rows.map(r => {
      const words = el('div'), save = button('keep', '', () => Records.toggleSave(r.id), 'save-' + r.id), on = Records.isSaved(r.id);
      words.append(cook('name', r, 'open-'), el('p', 'mist', facts(mins(r), S.t[REGION[r.region]] || r.region, eggs(r))));
      save.append(document.querySelector('#left .i').cloneNode(true)); save.querySelector('use').setAttribute('href', '#i-save'); save.setAttribute('aria-pressed', on); save.title = on ? S.t.saved : S.t.save; save.setAttribute('aria-label', `${save.title}, ${r.name}`);
      return [words, save];
    })) : el('p', 'mist', S.t.nogroup));
  }

  // ---- one plan and its shopping list ----
  const shop = { key: '', of: '', got: null, ticks: new Set() };
  function plan() {
    const key = PLANS[S.arg] ? S.arg : 'planquick', ids = PLANS[key], first = offset(key), used = Records.plan()?.key === key, open = shop.key === key;
    const acts = el('div', 'acts'), use = button(used ? 'soft' : 'soft primary', used ? S.t.stopplan : S.t.useplan, () => {
      Records.setPlan(used ? null : { key, from: new Date().toLocaleDateString('en-CA') });
    }, 'use');
    const list7 = button('soft', open ? S.t.hideshopping : S.t.shopping, () => { shop.key = open ? '' : key; if (shop.missing) shop.of = ''; draw(); }, 'shop');
    if (open && shop.of !== key + S.lang) shopping(key);       // only while the list is on the page, and once per language
    list7.setAttribute('aria-expanded', open); acts.append(use, list7);
    fill($('v-plan'), back(), el('h1', '', S.t[key]), el('p', 'mist', S.t.planabout), list('lines week', ids.map((_, n) => {
      const r = dish(ids[(first + n) % 7]);
      return r && [el('span', 'mist', n ? weekday(n) : `${S.t.today}, ${weekday(0)}`), cook('name', r, 'day-'), el('span', 'mist time', r.minutes > 0 ? `${r.minutes} ${S.t.min}` : '')];
    }).filter(Boolean)), acts, open && basket(ids.map((_, n) => ids[(first + n) % 7])));
  }
  async function shopping(key) {
    const lang = S.lang, of = shop.of = key + lang; shop.got = null;
    const got = await Promise.allSettled(PLANS[key].map(id => fetchRecipe(id, lang)));
    if (shop.of !== of) return;
    shop.got = got.filter(g => g.status === 'fulfilled').map(g => g.value); shop.missing = shop.got.length < got.length;
    if (S.view === 'plan') plan();
  }
  function basket(order) {
    const s = section(S.t.shopping); s.className = 'basket';
    if (!shop.got) { s.append(el('p', 'mist', S.t.getting)); return s; }
    const groups = el('div', 'groups');
    groups.append(...[...shop.got].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)).map(r => {
      const g = el('section');
      g.append(el('h3', '', r.name), list('', r.ingredients.map((text, n) => {
        const l = el('label'), box = el('input'), id = `${r.id}-${n}`;
        box.type = 'checkbox'; box.dataset.key = id; box.checked = shop.ticks.has(id);
        box.onchange = () => shop.ticks[box.checked ? 'add' : 'delete'](id);
        l.append(box, el('span', '', text)); return l;
      })));
      return g;
    }));
    if (shop.missing) s.append(el('p', '', S.t.partlist));
    s.append(groups);
    return s;
  }

  // ---- search: in the page only, nothing is sent while typing ----
  const field = el('input', 'well'), results = el('div', 'results'), plain = s => s.normalize('NFC').toLowerCase();
  field.type = 'search'; field.autocomplete = 'off'; field.enterKeyHint = 'search';
  const count = el('p', 'sr'); count.setAttribute('role', 'status');
  field.oninput = find;
  function search() {
    const box = $('v-search');
    if (!box.contains(field)) { const h = el('h1'); h.id = 'searchname'; field.setAttribute('aria-labelledby', h.id); box.replaceChildren(h, field, count, results); }
    $('searchname').textContent = S.t.search; find();
  }
  function find() {
    const words = plain(field.value).split(/\s+/).filter(Boolean), has = text => words.every(w => plain(text).includes(w));
    if (!words.length) return fill(results, el('p', 'mist', S.t.searchhint), everything());
    const starts = r => plain(r.name).startsWith(words[0]) || r.id.startsWith(words[0]);
    const found = items().filter(r => has(`${r.name} ${r.id.replace(/-/g, ' ')}`)).sort((a, b) => starts(b) - starts(a));
    const lost = Records.recipes().filter(b => !dish(b.id) && has(b.name));
    const chats = Records.all().map(c => ({ c, line: c.lines.find(l => has(l.text)) })).filter(({ c, line }) => line || has(`${dish(c.dish)?.name || ''} ${c.name} ${c.dish || ''}`));
    count.textContent = `${found.length + lost.length} ${S.t.dishes}, ${chats.length} ${S.t.pastchats}`;      // for a screen reader: the numbers, not the whole list
    fill(results,
      found.length + lost.length && section(S.t.dishes, list('lines rows', [
        ...lost.map(b => [mine('name', b, 'find-'), el('p', 'mist', S.t.addedby)]),
        ...found.map(r => [cook('name', r, 'find-'), el('p', 'mist', mins(r))])])),
      chats.length && section(S.t.pastchats, list('lines rows', chats.slice(0, 20).map(({ c, line }) => {
        const words = el('div');
        words.append(leave('name', dish(c.dish)?.name || c.name, () => view('chat', c.id), 'chat-' + c.id),
          el('p', 'mist', line ? cut(line.text, words[0]) : date({ day: 'numeric', month: 'long' }, new Date(c.updated))));
        return words;
      }))),
      !(found.length + lost.length + chats.length) && el('p', 'mist', S.t.nofind));
  }
  function cut(text, word) {                                  // a long line, cut at a space a little before the word
    const at = plain(text).indexOf(word), from = at > 60 ? text.lastIndexOf(' ', at - 30) + 1 : 0, rest = text.slice(from);
    return (from ? '…' : '') + (rest.length > 160 ? rest.slice(0, rest.lastIndexOf(' ', 160)) + '…' : rest);
  }

  // ---- when to draw ----
  for (const v of ['browse', 'group', 'plan', 'search']) $('v-' + v).classList.add('book');
  const DRAW = { browse, group, plan, search };
  function draw() { if (S.t && S.items && DRAW[S.view]) DRAW[S.view](); }
  for (const e of ['c-items', 'c-view', 'c-language', 'c-record', 'c-screen']) addEventListener(e, () => {
    if (S.screen && S.screen !== 'home') return;               // nobody sees it while cooking; "c-screen" draws it on the way back
    draw();
    if (e === 'c-view' && S.view === 'search') field.focus();
  });
  return { draw };
})();
