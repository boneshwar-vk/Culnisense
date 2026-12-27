// Home: the name, one photograph for each kitchen, and a few ways in. Then one category, one plan, and search. Everything here comes from S.items and Records.
const Home = (() => {
  const FIRST = 'paneer-butter-masala';
  const LISTS = {                                            // a dish in no list is still under "All dishes"
    breakfast: ['upma', 'poha', 'txt-lemon-poha', 'plain-dosa', 'besan-chilla', 'omelette', 'egg-bhurji', 'sweet-pongal', 'sabudana-khichdi', 'vegetable-maggi'],
    rice: ['veg-biryani', 'tomato-rice', 'lemon-rice', 'jeera-rice', 'curd-rice', 'vegetable-pulao', 'khichdi'],
    curries: [FIRST, 'dal-tadka', 'chana-masala', 'aloo-gobi', 'aloo-jeera', 'bhindi-fry', 'paneer-bhurji', 'cabbage-poriyal', 'onion-sambar', 'rasam', 'misal-pav', 'alur-dom', 'vrat-aloo', 'sev-tameta', 'cholar-dal'],
    teatime: ['tea', 'masala-chai', 'filter-coffee', 'semiya-payasam', 'rava-kesari', 'makhana-kheer', 'sweet-pongal']
  };
  // Four in a row on a large page, two on a small one. A small page shows six kitchens; the last two are under ways() there.
  const FRONT = ['south', 'north', 'jain', 'west', 'street', 'east', 'vrat', 'sweets'], SMALL = 6;
  const EASY = ['masala-chai', 'plain-dosa', 'dal-tadka', 'chana-masala', 'upma', 'poha', 'lemon-rice', 'filter-coffee'];       // shown once they have a photograph
  const PLANS = {
    planquick: ['lemon-rice', 'dal-tadka', 'besan-chilla', 'aloo-jeera', 'paneer-bhurji', 'rasam', 'curd-rice'],
    plansouth: ['onion-sambar', 'tomato-rice', 'cabbage-poriyal', 'rasam', 'upma', 'plain-dosa', 'sweet-pongal'],
    plannorth: ['chana-masala', 'aloo-gobi', 'jeera-rice', 'khichdi', 'bhindi-fry', 'dal-tadka', FIRST]
  };
  const LABEL = { teatime: 'sweets' };                       // the word on the page, where it is not the key
  const REGION = { South: 'rsouth', North: 'rnorth', West: 'rwest', East: 'reast', 'All India': 'rall' };
  const GROUPS = {
    ...Object.fromEntries(Object.entries(LISTS).map(([k, ids]) => [k, () => ids.map(dish).filter(Boolean)])),
    under15: () => items().filter(r => r.minutes > 0 && r.minutes < 15).sort((a, b) => a.minutes - b.minutes),
    alldishes: () => [...items()].sort((a, b) => a.name.localeCompare(b.name)),
    ...Object.fromEntries(Kitchens.LIST.map(k => [k.key, () => k.ids.map(dish).filter(Boolean)]))
  };

  const items = () => S.items || [], dish = id => items().find(r => r.id === id);
  const label = key => S.t[LABEL[key] || Kitchens.LIST.find(k => k.key === key)?.title || key];
  // A photograph, cut to its frame around the point media.json calls "focus". A dish without one gets nothing in its place.
  // On the home page itself only a dish with a photograph is named, except the first dishes to learn and one that is half cooked.
  // where: which place on the page this is, so that the same picture is used again and does not blink when the page is redrawn.
  const kept = {}, shot = id => { const m = (typeof Media === 'object' && Media || {})[id]; return m?.image && !m.cutout ? m : null; };
  function picture(id, where) {
    const key = where + id, m = shot(id);
    if (!m || kept[key]) return m && kept[key];
    const ph = kept[key] = el('span', 'photo'), img = new Image();
    img.alt = ''; img.loading = 'lazy'; img.width = 800; img.height = 600; img.style.objectPosition = m.focus || '';
    img.onerror = () => ph.classList.add('lost'); img.src = m.image;
    ph.append(img); return ph;
  }
  function ink(id) {                                          // a pen drawing from index.html
    const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), u = document.createElementNS(NS, 'use');
    s.setAttribute('class', 'ink ' + id); s.setAttribute('viewBox', $(id).getAttribute('viewBox')); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#' + id); s.append(u);
    return s;
  }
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

  // ---- the home page ----
  let demo = false;
  fetch('/static/demo/tea.json', { method: 'HEAD' }).then(r => { demo = r.ok; if (demo) draw(); }).catch(() => {});

  function browse() {
    const said = typeof Reviews === 'object' && Reviews.latest(), some = said && said.querySelector('ul'), week = plans();
    if (some) said.querySelectorAll('li').forEach(faces);
    else if (said) { said.className = 'unsaid'; said.querySelector('h2').remove(); }                   // no reviews yet: one line under the plans
    fill($('v-browse'), masthead(), unfinished(), kitchens(), how(), easy(),
      ...some ? [said.querySelector('li') && said, week] : [week, said && said.textContent && said], ways());
    $('v-browse').querySelectorAll(':scope>section:not(.how-to,.resume)>h2').forEach(h => h.classList.add('ruled'));       // every heading alike
  }
  function faces(li, n) {                                      // the dish beside what was said about it
    const name = li.querySelector('.rev-dish')?.textContent, r = items().find(r => r.name === name), pic = r && picture(r.id, 'said-' + n);
    if (pic) li.prepend(pic); else li.remove();
  }
  function masthead() {
    const h = el('header', 'mast'), name = el('div', 'name'), acts = el('div', 'acts'), shelf = el('div', 'shelf');
    const act = (key, icon) => { const b = button(key === 'search' ? 'soft' : 'quiet', '', () => view(key), key); b.append(symbol(icon), el('span', '', S.t[key])); return b; };
    name.append(el('h1', '', 'Culnisense'), el('p', '', S.t.motto));
    acts.append(act('saved', 'i-save'), act('search', 'i-find'));
    shelf.append(ink('h-dabba'), ink('h-chai'));               // large, and running off the edge of the band
    h.append(name, acts, shelf);
    return h;
  }
  function symbol(id) { const s = ink(id); s.setAttribute('class', 'i'); return s; }
  function kitchens() {
    const tiles = FRONT.map(key => Kitchens.LIST.find(k => k.key === key)).map(k => {
      const open = button('open', '', () => view('group', k.key), 'kit-' + k.key), r = dish(k.dish);
      open.append(...[picture(k.dish, 'kit-'), el('span', 'tag', S.t[k.tag])].filter(Boolean)); open.setAttribute('aria-label', S.t[k.title]);
      return [open, r && cook('dishname', r, 'cover-')];
    });
    const s = section('', el('h2', 'ruled', S.t.kitchenhead), list('kitchens', tiles));
    s.lastChild.setAttribute('role', 'list'); [...s.lastChild.children].slice(SMALL).forEach(li => li.classList.add('large')); return s;
  }
  function unfinished() {
    const c = Records.all().find(Records.canContinue);
    if (!c) return;
    const row = el('section', 'resume'), words = el('div'), pic = dish(c.dish) && picture(c.dish, 'resume-');
    words.append(el('p', 'mist', `${S.t.continue}, ${S.t.step} ${c.step + 1}\u00a0/\u00a0${c.steps}`), el('h2', 'big', dish(c.dish)?.name || c.name));
    if (pic) row.append(pic);
    row.append(words, leave('soft primary', S.t.resume, () => resumeChat(c.id), 'resume'));
    return row;
  }
  function how() {
    const s = section(S.t.howit, list('steps', [S.t.how1, S.t.how2, S.t.how3].map(t => el('span', '', t))));
    s.className = 'how-to';
    if (demo) s.append(leave('link', S.t.trydemo, startDemo, 'demo'));
    return s;
  }
  const time = r => r.minutes > 0 ? `${r.minutes} ${S.t.min}` : '';
  function easy() {
    const all = EASY.filter(shot).map(dish).filter(Boolean), large = all.length - all.length % 4;         // whole rows only
    if (all.length < SMALL) all.push(...[dish('rava-kesari')].filter(Boolean));                         // its kitchen is not shown on a small page
    if (!all.length) return;
    const s = section(S.t.goodfirst, list('', all.map(r => {
      const b = cook('withphoto', r, 'easy-'); b.replaceChildren(...[picture(r.id, 'easy-'), el('span', 'what', r.name), el('span', 'mist', time(r))].filter(Boolean)); return b;
    })));
    s.className = 'first'; [...s.lastChild.children].forEach((li, i) => { if (i >= SMALL) li.className = 'large'; else if (i >= large && large) li.className = 'small'; }); return s;
  }
  function ways() {                                            // the lists without a photograph above
    const own = Records.recipes().length, rest = FRONT.slice(SMALL);
    return section(S.t.waysmore, list('lines ways', ['breakfast', 'rice', 'curries', 'teatime', ...rest, 'under15', 'alldishes', own && 'yourrecipes'].filter(Boolean).map(k => {
      const b = button('line', '', () => view('group', k), 'group-' + k);
      b.append(el('span', '', label(k)), el('span', 'mist', String(GROUPS[k] ? GROUPS[k]().length : own)));
      if (rest.includes(k)) b.classList.add('small');
      return b;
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
    const p = Records.plan(), r = p && PLANS[p.key] && dish(PLANS[p.key][offset(p.key)]), pic = r && picture(r.id, 'today-');
    let today;
    if (r) {
      const words = el('div');
      today = el('div', 'today'); if (pic) today.append(pic); today.append(words);
      words.append(...pic ? [el('p', 'mist', `${S.t.today}, ${S.t[p.key]}`), cook('big', r, 'today-')] : [el('p', 'mist', S.t.today), button('big', S.t[p.key], () => view('plan', p.key), 'today-plan')],
        el('p', 'mist', facts(mins(r), steps(r))));
    }
    return section(S.t.plans, today, list('plans', Object.entries(PLANS).map(([k, ids]) => {
      const b = button('plan', '', () => view('plan', k), 'plan-' + k), week = el('span', 'week7'), words = el('span');
      if (ids.every(shot)) { week.append(...ids.map(id => picture(id, k + '-'))); b.append(week); }      // the whole week in pictures, or none
      b.append(words);
      words.append(el('span', 'name', S.t[k]), el('span', 'mist', inshort(ids)));
      return b;
    })));
  }

  function inshort(ids) {                                      // how many dinners, and the shortest and the longest time on the stove
    const all = ids.map(dish).filter(Boolean), m = all.map(r => r.minutes).filter(n => n > 0), a = Math.min(...m), b = Math.max(...m);
    return facts(`${all.length} ${S.t.dinners}`, m.length && `${a === b ? a : `${a}–${b}`} ${S.t.minstove}`);
  }

  // ---- own recipes: opened from the browser's copy if the server has forgotten them (see fetchRecipe) ----
  const mine = (cls, body, where) => leave(cls, dish(body.id)?.name || body.name, () => openRecipe(body.id), where + body.id);
  function own() {
    const bodies = Records.recipes();
    fill($('v-group'), back(), el('h1', '', S.t.yourrecipes), bodies.length ? list('lines rows', bodies.map(r => [mine('name', r, 'own-'), el('p', 'mist', S.t.addedby)])) : el('p', 'mist', S.t.nogroup));
  }
  function everything() {
    const all = GROUPS.alldishes();
    if (all.length) return section(S.t.alldishes, list('names', all.map(r => cook('', r, 'all-'))));
  }

  // ---- one category ----
  const back = () => button('link back', S.t.home, () => view('browse'), 'back');
  const eggs = r => ({ egg: S.t.hasegg, vegetarian: '', vegan: '' })[r.diet || 'vegetarian'] ?? S.t.hasmeat;
  const about = r => { const tags = Kitchens.of(r.id); return facts(mins(r), !tags.length && (S.t[REGION[r.region]] || r.region), eggs(r)); };     // the tags say where it is from
  function under(r, here) {                                    // tags, but not that of the list it is in, and what cooks gave it
    const row = el('p', 'tags'), stars = typeof Reviews === 'object' && Reviews.short(r.id);
    row.append(...Kitchens.of(r.id).filter(t => t !== here).map(t => el('span', 'tag', t)));
    if (stars) { const s = el('span', 'given', stars); s.setAttribute('aria-label', `${S.t.revs || ''} ${stars}`); s.setAttribute('role', 'img'); row.append(s); }
    return row.childNodes.length && row;
  }
  function saver(r) {
    const on = Records.isSaved(r.id), b = button('keep', '', () => Records.toggleSave(r.id), 'save-' + r.id);
    b.append(symbol('i-save')); b.setAttribute('aria-pressed', on); b.title = on ? S.t.saved : S.t.save; b.setAttribute('aria-label', `${b.title}, ${r.name}`);
    return b;
  }
  function group() {
    if (S.arg === 'yourrecipes') return own();
    const key = GROUPS[S.arg] ? S.arg : 'alldishes', kit = Kitchens.LIST.find(k => k.key === key), note = kit && S.t[key + 'note'];
    const all = GROUPS[key](), first = kit && dish(kit.dish), here = kit && S.t[kit.tag], pics = r => shot(r.id) ? 0 : 1;
    const rows = all.filter(r => r !== first); if (kit) rows.sort((a, b) => pics(a) - pics(b));      // those with a photograph first
    let lead;
    if (first) {                                               // the dish on the cover, larger
      const words = el('div', 'words'), acts = el('div', 'acts');
      acts.append(leave('soft primary', S.t.cookthis, () => openRecipe(first.id), 'cookthis'), saver(first));
      words.append(...[el('h2', '', first.name), el('p', 'mist', about(first)), under(first, here), acts].filter(Boolean));
      lead = el('section', 'cover'); lead.append(...[picture(first.id, 'cover-'), words].filter(Boolean));
    }
    fill($('v-group'), back(), el('h1', '', label(key)), note && el('p', 'note', note), lead, all.length ? list('lines rows wide', rows.map(r => {
      const words = el('div');
      words.append(...[cook('name', r, 'open-'), el('p', 'mist', about(r)), under(r, here)].filter(Boolean));
      return [picture(r.id, 'row-'), words, saver(r)];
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
    const typed = plain(field.value).split(/\s+/).filter(Boolean), main = typed.filter(w => !/^(food|dish|dishes|recipe|recipes)$/.test(w)), words = main.length ? main : typed;      // 'jain food' is 'jain'
    const has = text => words.every(w => plain(text).includes(w));
    if (!words.length) return fill(results, el('p', 'mist', S.t.searchhint), everything());
    const starts = r => plain(r.name).startsWith(words[0]) || r.id.startsWith(words[0]);
    const title = r => `${r.name} ${r.id.replace(/-/g, ' ')}`, begins = (w, text) => plain(text).split(/[\s()]+/).some(t => t.startsWith(w.replace(/y$/, 'i')) || t.startsWith(w));      // curry, curries
    const kinds = Object.keys(GROUPS).map(k => ({ k, text: [k, label(k), S.t[Kitchens.LIST.find(x => x.key === k)?.tag]].join(' '), ids: GROUPS[k]().map(r => r.id) }));      // "jain", "vrat", "breakfast"
    const lists = kinds.filter(g => g.ids.length && words.every(w => begins(w, g.text)))
      .sort((a, b) => plain(label(b.k)).startsWith(words[0]) - plain(label(a.k)).startsWith(words[0]));
    const kindsOf = r => kinds.filter(g => g.k !== 'alldishes' && g.ids.includes(r.id)).map(g => g.text).join(' ');
    const found = items().filter(r => { const its = kindsOf(r); return words.every(w => plain(title(r)).includes(w) || begins(w, its)); })
      .sort((a, b) => has(title(b)) - has(title(a)) || starts(b) - starts(a));
    const same = found.find(r => plain(r.name) === typed.join(' ')), line = r => [cook('name', r, 'find-'), el('p', 'mist', mins(r))];      // a dish of exactly this name stays first
    const lost = Records.recipes().filter(b => !dish(b.id) && has(b.name));
    const chats = Records.all().map(c => ({ c, line: c.lines.find(l => has(l.text)) })).filter(({ c, line }) => line || has(`${dish(c.dish)?.name || ''} ${c.name} ${c.dish || ''}`));
    count.textContent = `${lists.map(g => label(g.k) + ', ').join('')}${found.length + lost.length} ${S.t.dishes}, ${chats.length} ${S.t.pastchats}`;      // for a screen reader: the numbers, not the whole list
    fill(results,
      found.length + lost.length + lists.length && section(S.t.dishes, list('lines rows', [
        ...same ? [line(same)] : [],
        ...lists.map(g => [button('name', label(g.k), () => view('group', g.k), 'list-' + g.k), el('p', 'mist', `${g.ids.length} ${S.t.dishes.toLowerCase()}`)]),
        ...lost.map(b => [mine('name', b, 'find-'), el('p', 'mist', S.t.addedby)]),
        ...found.filter(r => r !== same).map(line)])),
      chats.length && section(S.t.pastchats, list('lines rows', chats.slice(0, 20).map(({ c, line }) => {
        const box = el('div');
        box.append(leave('name', dish(c.dish)?.name || c.name, () => view('chat', c.id), 'chat-' + c.id),
          el('p', 'mist', line ? cut(line.text, words[0]) : date({ day: 'numeric', month: 'long' }, new Date(c.updated))));
        return box;
      }))),
      !(found.length + lost.length + lists.length + chats.length) && el('p', 'mist', S.t.nofind));
  }
  function cut(text, word) {                                  // a long line, cut at a space a little before the word
    const at = plain(text).indexOf(word), from = at > 60 ? text.lastIndexOf(' ', at - 30) + 1 : 0, rest = text.slice(from);
    return (from ? '…' : '') + (rest.length > 160 ? rest.slice(0, rest.lastIndexOf(' ', 160)) + '…' : rest);
  }

  // ---- when to draw ----
  for (const v of ['browse', 'group', 'plan', 'search']) $('v-' + v).classList.add('book');
  const DRAW = { browse, group, plan, search };
  function draw() { if (S.t && S.items && DRAW[S.view]) DRAW[S.view](); }
  for (const e of ['c-items', 'c-view', 'c-language', 'c-record', 'c-screen', 'c-reviews']) addEventListener(e, () => {
    if (S.screen && S.screen !== 'home') return;               // nobody sees it while cooking; "c-screen" draws it on the way back
    draw();
    if (e === 'c-view' && S.view === 'search') field.focus();
  });
  return { draw };
})();
