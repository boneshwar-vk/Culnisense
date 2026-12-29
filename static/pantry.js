// What stands on the boards. A thing that is kept in a jar or a bottle is put together from the glass and what is in it, so that the jar is as full as the stock says.
// Other things have a picture of their own. For what the kitchen does not know there is a plain tin, a basket or a bowl: never a picture of something else.
const Jars = (() => {
  const SRC = '/static/pantry/', jar = (fill, colour) => ({ glass: 'jar', fill, colour }), powder = colour => jar('powder', colour), bottle = colour => ({ glass: 'bottle', colour });
  const THINGS = {
    'Turmeric powder': powder('#E3A51B'), 'Red chilli powder': powder('#B92A1C'), 'Kashmiri chilli powder': powder('#A5161F'), 'Coriander powder': powder('#B08F55'), 'Cumin powder': powder('#96704A'), 'Garam masala': powder('#7B5233'),
    'Sambar powder': powder('#B65C2C'), 'Rasam powder': powder('#A5552F'), 'Chana masala powder': powder('#84533A'), 'Biryani masala': powder('#A0633A'), 'Pav bhaji masala': powder('#A84428'), 'Goda masala': powder('#66442E'),
    'Misal masala': powder('#96452A'), 'Chaat masala': powder('#94805E'), 'Kitchen king masala': powder('#AF7835'), 'Hing': powder('#DDBB77'), 'Kasuri methi': jar('kasuri'), 'Amchur': powder('#BFA477'), 'Dry ginger powder': powder('#DFC898'), 'Saffron': powder('#A5281A'), 'Poppy seeds': powder('#D9D1BC'),
    'Coriander seeds': jar('coriander'), 'Cumin seeds': jar('cumin'), 'Mustard seeds': jar('mustard'), 'Black pepper': jar('pepper'), 'Cardamom': jar('cardamom'), 'Cloves': jar('cloves'), 'Cinnamon': jar('cinnamon'), 'Bay leaves': jar('bay'), 'Star anise': jar('anise'),
    'Dry red chillies': jar('redchilli'), 'Fenugreek seeds': jar('fenugreek'), 'Fennel seeds': jar('fennel'), 'Ajwain': jar('cumin'), 'Whole garam masala': jar('anise'),
    'Toor dal': jar('toor'), 'Moong dal': jar('moong'), 'Urad dal': jar('urad'), 'Chana dal': jar('chana'), 'Masoor dal': jar('masoor'), 'Chickpeas': jar('chickpeas'), 'Kala chana': jar('kala'), 'Rajma': jar('rajma'), 'Green moong': jar('greenmoong'), 'Moth beans': jar('moth'), 'Dried peas': jar('peas'), 'Roasted chana dal': jar('chana'),
    'Rice': 'drum', 'Basmati rice': jar('basmati'), 'Idli rice': jar('rice'), 'Atta': 'drum', 'Maida': powder('#F6F0E2'), 'Besan': powder('#E9CB72'), 'Rava': jar('rava'), 'Rice flour': powder('#F6F3EA'), 'Ragi flour': powder('#A98A78'), 'Bajra flour': powder('#B8B09A'), 'Jowar flour': powder('#E3D8BE'),
    'Poha': jar('poha'), 'Vermicelli': jar('vermicelli'), 'Sabudana': jar('sago'), 'Oats': jar('oats'), 'Corn flour': powder('#F8F5EA'), 'Dalia': jar('rava'), 'Dosa batter': 'batter',
    'Milk': bottle('#F7F3E8'), 'Curd': 'curd', 'Paneer': 'paneer', 'Butter': 'butter', 'Fresh cream': 'cream', 'Cheese': 'cheese', 'Buttermilk': 'buttermilk', 'Milk powder': powder('#F6EFDC'),
    'Onions': 'onions', 'Tomatoes': 'tomatoes', 'Potatoes': 'potatoes', 'Ginger': 'ginger', 'Garlic': 'garlic', 'Green chillies': 'greenchillies', 'Coriander leaves': 'coriander', 'Mint leaves': 'mint', 'Lemons': 'lemons', 'Carrots': 'carrots', 'Beans': 'beans', 'Green peas': 'greenpeas',
    'Cauliflower': 'cauliflower', 'Cabbage': 'cabbage', 'Okra': 'okra', 'Brinjal': 'brinjal', 'Capsicum': 'capsicum', 'Cucumber': 'cucumber', 'Beetroot': 'beetroot', 'Mushrooms': 'mushrooms', 'Coconut': 'coconut',
    'Bananas': 'bananas', 'Apples': 'apples', 'Mangoes': 'mangoes', 'Oranges': 'oranges', 'Papaya': 'papaya', 'Pomegranate': 'pomegranates', 'Sambar onions': 'onions', 'Bitter gourd': 'bittergourd', 'Pineapple': 'pineapple', 'Peri peri masala': powder('#C2481E'), 'Puffed rice': jar('rice'), 'Condensed milk': powder('#F3E6C4'), 'Dried figs': jar('dates', '#C9A070'), 'Spinach': 'greens', 'Fenugreek leaves': 'greens', 'Amaranth leaves': 'greens', 'Curry leaves': 'curryleaves', 'Radish': 'radish', 'Sweet potato': 'sweetpotatoes', 'Raw mango': 'rawmangoes', 'Sweet corn': 'sweetcorn', 'Khoya': 'khoya', 'Raw bananas': 'rawbananas', 'Pumpkin': 'pumpkin', 'Bottle gourd': 'bottlegourd', 'Drumstick': 'drumstick', 'Spring onions': 'springonions', 'Grapes': 'grapes', 'Guava': 'guava', 'Watermelon': 'watermelon',
    'Cooking oil': bottle('#E8C04A'), 'Mustard oil': bottle('#C98A12'), 'Groundnut oil': bottle('#DDAE3C'), 'Coconut oil': bottle('#EFE9D2'), 'Sesame oil': bottle('#B87A1E'), 'Olive oil': bottle('#A9A032'), 'Ghee': powder('#EBCB62'), 'Vinegar': bottle('#EDEBDD'), 'Soy sauce': bottle('#2E1710'), 'Tomato ketchup': bottle('#A51F14'),
    'Cashews': jar('cashews'), 'Almonds': jar('almonds'), 'Raisins': jar('raisins'), 'Peanuts': jar('peanuts'), 'Walnuts': jar('walnuts'), 'Pistachios': jar('pistachios'), 'Makhana': jar('makhana'), 'Dates': jar('dates'), 'Dry coconut': powder('#F6F1E4'), 'Sesame seeds': jar('sesame'), 'Melon seeds': jar('sesame'),
    'Salt': powder('#F5F4EF'), 'Rock salt': powder('#ECCFC6'), 'Black salt': powder('#A0807C'), 'Sugar': jar('sugar'), 'Jaggery': 'jaggery', 'Tea leaves': jar('tea'), 'Green tea': jar('tea', '#7E8F58'), 'Coffee powder': jar('coffee'), 'Instant coffee': jar('coffee'), 'Instant noodles': 'noodles', 'Papad': 'papad', 'Pav': 'pav', 'Bread': 'bread',
    'Eggs': 'eggs', 'Sev': jar('sev'), 'Farsan': jar('sev'), 'Tamarind': 'tamarind', 'Ginger garlic paste': powder('#DCC48E'), 'Pickle': jar('pickle'), 'Honey': bottle('#C6801A'), 'Green chutney': powder('#5F7C35'), 'Tamarind chutney': powder('#5A2A1A'), 'Baking soda': powder('#FAF9F5'), 'Baking powder': powder('#FAF9F5'),
    'Coconut milk': bottle('#F7F4EA'), 'Peanut butter': powder('#B98448'), 'Soya chunks': jar('soya'), 'Biscuits': 'biscuits'
  };
  const PLAIN = { dairy: 'can', vegetables: 'basket', fruits: 'bowl', oils: 'bottle' };      // else a steel tin
  // Width and height of each picture. They were all made in one studio, with one camera, one window on the left and one scale, so one factor (--u) fits them all.
  const SIZE = {apples: [378, 227], bananas: [302, 285], basket: [310, 141], batter: [264, 126], beans: [333, 85], beetroot: [279, 154], biscuits: [257, 101], bittergourd: [299, 147], bottle: [126, 301], bottlegourd: [300, 133], bowl: [292, 124], bread: [341, 150], brinjal: [317, 208], butter: [284, 97], buttermilk: [130, 172], cabbage: [228, 225], can: [202, 281], capsicum: [252, 205], carrots: [295, 121], cauliflower: [239, 225], cheese: [266, 118], coconut: [326, 190], coriander: [288, 215], cream: [216, 107], cucumber: [310, 133], curd: [232, 171], curryleaves: [346, 191], drum: [200, 278], drumstick: [416, 69], eggs: [310, 166], garlic: [297, 155], ginger: [154, 150], grapes: [292, 175], greenchillies: [267, 77], greenpeas: [244, 134], greens: [323, 201], guava: [345, 221], jaggery: [284, 129], jar: [186, 287], khoya: [284, 119], lemons: [265, 155], mangoes: [347, 209], mint: [253, 160], mushrooms: [244, 170], noodles: [257, 131], okra: [289, 96], onions: [320, 225], oranges: [358, 219], paneer: [284, 116], papad: [262, 258], papaya: [295, 157], pav: [290, 104], pineapple: [178, 287], pomegranates: [332, 184], potatoes: [353, 190], pumpkin: [298, 180], radish: [295, 115], rawbananas: [302, 285], rawmangoes: [319, 129], springonions: [209, 270], sweetcorn: [237, 92], sweetpotatoes: [266, 143], tamarind: [284, 108], tin: [194, 210], tomatoes: [386, 186], watermelon: [247, 277]};
  const art = item => THINGS[item.kind], name = item => art(item)?.glass || art(item) || PLAIN[item.cat] || 'tin';
  function stand(what, ...inside) { const j = el('span', 'jar ' + what), [w, h] = SIZE[what] || [190, 200]; j.style.cssText = `--w:${w};--h:${h}`; j.append(...inside); return j; }
  const pic = what => Object.assign(new Image(), { alt: '', decoding: 'async', draggable: false, onerror() { this.remove(); }, src: `${SRC}shelf-${what}.webp` });
  function of(item, share) {
    const a = art(item), gone = !(share > 0), what = a?.glass || (a && !gone ? a : PLAIN[item.cat] || 'tin');      // what is used up leaves its empty jar, basket or bowl
    if (what !== 'jar' && what !== 'bottle') return stand(what, pic(what));
    const room = el('i', 'jar-in'), food = el('i', 'jar-food');
    if (!gone) { food.style.height = 100 * share + '%'; food.style.backgroundColor = a?.colour || (a ? '' : '#DDAE3C'); if (a?.fill) food.style.backgroundImage = `url(${SRC}fill-${a.fill}.webp)`; food.append(el('i')); room.append(food); }
    return stand(what, room, pic(what));
  }
  // The things of a category that are seen in its compartment: from the front of the list, as many as stand beside each other, and not five jars of one powder
  function group(items) {                                       // those that do not look alike
    const out = [], seen = new Set();
    for (const i of items) { const look = JSON.stringify(art(i) || name(i)); if (seen.has(look) || out.length > 7) continue; seen.add(look); out.push(i); }
    return out;
  }
  return { of, group, empty: () => stand('jar', el('i', 'jar-in'), pic('jar')) };
})();

// Inventory: a kitchen cupboard with nine compartments, the same cupboard with the things of one compartment, one product, and a label read by the camera.
// What is in it comes from Stock, how it looks comes from Jars. S.arg says which page: '' the cupboard, a category, 'first' what to use first, 'item:<id>', 'edit:<id>', 'scan', or 'add'.
// Words from labels and people only ever become textContent. Nothing is added before the cook has seen it and pressed the button.
const Pantry = (() => {
  const box = $('v-inventory'), DAY = 864e5, SHOTS = 4, LONGEST = 1600;
  box.classList.add('book');
  const put = (node, ...parts) => { node.append(...parts.flat(2).filter(p => p || p === 0)); return node; };
  const word = (tag, cls, text) => { const w = el(tag, cls, text); w.dir = 'auto'; return w; };      // somebody's own words, in any script
  function button(cls, key, act, ...inside) { const b = put(el('button', cls), ...inside); b.type = 'button'; b.dataset.key = key; b.onclick = () => act(b); return b; }
  // One shaky tap is not two: after a tap something else may lie under the finger. Two quick taps in different places are meant, and so are keys.
  let tap = { at: 0, x: 0, y: 0 };
  box.addEventListener('click', e => {
    if (!e.detail || !e.target.closest('button')) return;
    const now = Date.now(), again = now - tap.at < 400 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 40;
    if (again) { e.preventDefault(); e.stopImmediatePropagation(); } else tap = { at: now, x: e.clientX, y: e.clientY };
  }, true);
  let spot = null;                                             // where the cupboard stood before the page went back to its top
  const open = arg => { spot = box.querySelector('.cup')?.getBoundingClientRect().top ?? null; view('inventory', arg); spot = null; };
  const arg = () => S.arg || '', shelves = () => Stock.CATS.map(c => c.key), shelf = key => S.t['cat' + key] || key;
  const here = () => S.screen === 'home' && S.view === 'inventory';

  // ---- numbers, dates and amounts, in the cook's language ----
  const { number, unit } = Local, nameOf = Stock.label;
  // A sentence is translated with 1 and 2 in it, because they stand elsewhere in other languages. Here they become the real thing.
  function fill(key, ...values) {
    const left = new Set(values.keys());
    const text = (S.t[key] || '').replace(/\p{Nd}/gu, d => { const c = d.codePointAt(0), n = (c < 128 ? c - 48 : (c & 15) - 6) - 1; left.delete(n); return values[n] ?? d; });
    return [text, ...[...left].map(n => values[n])].join(' ');
  }
  function amount(qty, of, item) {
    const { n, unit: u } = Stock.show(qty, of, item), name = { g: 'gram', kg: 'kilogram', ml: 'milliliter', l: 'liter', L: 'liter', litre: 'liter' }[u];
    return name ? unit(Number(n), name, name === 'liter' || (S.lang === 'ta-IN' && /gram/.test(name)) ? 'long' : 'short') : `${number(Number(n))} ${S.t[(u === 'bunch' ? ['invbunch', 'invbunches'] : ['invpiece', 'invpieces'])[Number(n) === 1 ? 0 : 1]]}`;
  }
  // What was poured or spooned is known roughly, so 357 ml is shown as 360. Sizes of packs stay exact.
  const roughly = (qty, of, item) => amount(of === 'pc' ? qty : qty >= 1000 ? Math.round(qty / 50) * 50 : qty >= 200 ? Math.round(qty / 10) * 10 : qty >= 50 ? Math.round(qty / 5) * 5 : qty >= 3 ? Math.round(qty) : Math.max(.5, Math.round(qty * 2) / 2), of, item);
  const long = days => days < 14 ? unit(Math.max(1, Math.round(days)), 'day', 'long') : days < 60 ? unit(Math.round(days / 7), 'week', 'long')
    : days < 730 ? unit(Math.round(days / 30.4), 'month', 'long') : unit(Math.round(days / 365), 'year', 'long');
  const dayOf = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
  const today = () => new Date().toLocaleDateString('en-CA');
  const away = iso => Math.round((dayOf(iso) - dayOf(today())) / DAY);
  function date(at) {
    const d = typeof at === 'string' && /^\d{4}-\d\d-\d\d$/.test(at) ? dayOf(at) : new Date(at);
    return isNaN(d) ? '' : Local.date(d, { day: 'numeric', month: 'short', ...(d.getFullYear() !== new Date().getFullYear() && Math.abs(d - Date.now()) > 90 * DAY && { year: 'numeric' }) });
  }
  const near = days => Local.near(...Math.abs(days) < 60 ? [days, 'day'] : Math.abs(days) < 730 ? [Math.round(days / 30.4), 'month'] : [Math.round(days / 365), 'year']);      // today, tomorrow, in 3 days
  const by = iso => { const d = away(iso); return `${date(iso)}${d <= 14 ? `, ${near(d)}` : ''}`; };
  const ahead = days => { const d = new Date(); d.setDate(d.getDate() + days); return d.toLocaleDateString('en-CA'); };
  const start = text => text.charAt(0).toLocaleUpperCase() + text.slice(1);
  const count = n => `${n} ${n === 1 ? S.t.invone : S.t.invmany}`;

  // ---- what is where ----
  const full = item => item.packs.filter(p => p.left > 0);
  const nearest = item => full(item).filter(p => p.expires).sort((a, b) => a.expires < b.expires ? -1 : 1)[0] || full(item)[0] || item.packs[item.packs.length - 1];
  function sorted(items) {                                      // what runs out of days first, then what has no date, then what is finished
    const rank = i => { const s = Stock.state(i); return s.out ? 1e7 : s.days == null ? 1e6 : s.days; };
    return items.map(i => [rank(i), i]).sort((a, b) => a[0] - b[0] || nameOf(a[1]).localeCompare(nameOf(b[1]))).map(([, i]) => i);
  }
  const wants = i => { const s = Stock.state(i); return !s.out && (s.expired || s.soon); };
  function tally(items) {                                       // how many have expired, and how many end soon
    const all = items.map(ending).filter(Boolean), n = kind => all.filter(e => e.kind === kind).length;
    return [['past', n('past'), 'invpast'], ['soon', n('soon'), 'invsoon']].filter(([, c]) => c);
  }
  function needs(items) {                                       // what to know about a shelf: its dates, or else what runs low
    const dates = tally(items), all = items.map(i => Stock.state(i)), low = all.filter(s => s.low && !s.out).length, out = all.filter(s => s.out).length;
    return (dates.length ? dates.map(([, c, k]) => [c, k]) : low ? [[low, 'invlow']] : out ? [[out, 'invout']] : []).map(([c, k]) => `${number(c)} ${S.t[k]}`).join(', ');
  }
  const share = item => { const size = full(item).reduce((n, p) => n + Math.max(p.size, p.left), 0); return size ? Math.max(.03, Stock.left(item) / size) : 0; };      // how full, of the packs that are open or whole
  function level(item) {
    const bar = el('span', 'pt-level'), fill = el('i'); fill.style.width = 100 * share(item) + '%';
    const s = Stock.state(item); bar.classList.toggle('past', s.expired); bar.classList.toggle('low', s.low); put(bar, fill); bar.setAttribute('aria-hidden', 'true'); return bar;
  }

  // The two warnings: a red round sign for what has expired, a yellow three-cornered one for what ends in a few days. The words beside them say the same.
  function sign(kind) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'pt-sign ' + kind); s.setAttribute('aria-hidden', 'true');
    for (const [name, d] of [['base', kind === 'past' ? 'M12 1.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21Z' : 'M12 3 22.3 21H1.7Z'], ['mark', kind === 'past' ? 'M12 6.4v6.8M12 17.2v.1' : 'M12 9.4v5.2M12 17.9v.1']]) {
      const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', d); p.setAttribute('class', name); s.append(p);
    }
    return s;
  }
  function ending(item) {                                       // {kind, text}: "Expired 2 days ago", "Use within 3 days"
    const s = Stock.state(item); if (s.out || !(s.expired || s.soon)) return null;
    const since = s.expired && s.days < 0 ? s.days : null;
    return s.expired ? { kind: 'past', text: since === null ? start(S.t.invpast) : fill('invpastsince', near(since)) }
      : { kind: 'soon', text: s.days < 1 ? S.t.invusetoday : s.days === 1 ? S.t.invusetomorrow : fill('invusein', long(s.days)) };
  }

  // ---- one line that says what just happened and can take it back. It stays until the cook goes to another page ----
  const kept = () => Stock.kept !== false;                      // storage is full or blocked: then the cook must know
  let told = null;
  function tellCook(at, text, undo, more) {                     // text: a function, so that the line also follows the language
    told = { at, text, undo, more }; }
  function toldLine(by) {                                       // by: the part of the page where it happened, so that it is seen there
    if (!told || told.at !== arg() || told.by !== by) return;
    const { undo, more } = told, line = put(el('div', 'pt-told'), put(el('div'), el('p', '', told.text()), !kept() && el('p', '', S.t.invlost)));
    return put(line, more && button('soft', 'more', more.act, S.t[more.key]), undo && button('link', 'undo', () => { told = null; undo(); draw(); atTop(); }, S.t.undo));
  }

  // ---- pieces of a page ----
  const atTop = () => { const h = box.querySelector('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } };       // where the focus goes when the button that had it is gone
  const atTold = () => { const p = box.querySelector('.pt-told p'); if (p) { p.tabIndex = -1; p.focus({ preventScroll: true }); } };
  const title = (text, cls = '') => put(el('h1', cls), word('span', '', text));
  const back = () => button('link back', 'back', () => open(parent()), parent() ? pageName(parent()) : S.t.inventory);
  const itemAt = () => Stock.get(arg().replace(/^(item|edit):/, ''));
  function parent() {
    const at = arg(), item = /^(item|edit):/.test(at) && itemAt();
    if (at.startsWith('edit:')) return 'item:' + at.slice(5);
    if (at.startsWith('item:')) return item ? item.cat : '';
    return (at === 'scan' || at === 'add') && shelves().includes(from) ? from : '';
  }
  const pageName = at => at.startsWith('item:') ? (itemAt() ? nameOf(itemAt()) : '') : at === 'first' ? S.t.invwatch : shelf(at);
  let from = '';                                               // the shelf from which the cook began to add something
  const icon = name => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS(s.namespaceURI, 'use'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#i-' + name); s.append(u); return s; };
  function begin(page) { from = shelves().includes(arg()) ? arg() : from; if (page === 'add') { form = blank(); } else scan = fresh(); open(page); }
  const ways = () => put(el('div', 'pt-ways'), button('soft primary pt-cam', 'scan', () => { from = ''; begin('scan'); }, icon('camera'), S.t.invscan), button('quiet', 'hand', () => { from = ''; begin('add'); }, S.t.invhand));

  // ---- the cupboard ----
  // One piece of furniture for every page: the same top, case, foot and boards at the same place. Only what stands in it changes.
  const BAYS = 3;
  function cupboard(kind, ...inside) {
    const example = Stock.isExample() && put(el('div', 'pt-example'), button('link', 'clear', () => {
      const was = Stock.clear(); tellCook(arg(), () => S.t.invcleared, () => Stock.unclear(was)); draw(); atTop();
    }, S.t.invclear));
    return put(el('div', 'cup-room'), put(el('div', 'cup ' + kind), put(el('div', 'cup-top' + (example ? ' says' : '')), example), put(el('div', 'cup-case'), ...inside), el('i', 'cup-foot')));
  }
  // The name, the ways to add something, and one or two lines: as high on every page, so that the cupboard stands still when its doors move
  const head = (name, say, acts, before) => put(el('header', 'pt-top'), put(el('div', 'pt-title'), before, name), acts, put(el('div', 'pt-say' + (say ? '' : ' none')), say));
  // Between two pages of the cupboard its doors swing shut, and when they open the other things are in it. The new page is there from the first moment, complete
  // and with the focus on its heading. What moves lies over it: the old things and two doors. So whatever comes in between (another page, another language, a second tap) only takes that away.
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), SHUT = 450, REST = 50, WIDE = 550, OUT = 106;
  function swing(cup, old, top, high) {
    const room = cup.querySelector('.cup-case'), now = room.querySelector('.cup-in'), seen = old && (old.querySelector('.cup-in.was') || old.querySelector('.cup-in'));
    const turned = [...(old?.querySelectorAll('.cup-door') || [])].map(d => { const m = new DOMMatrix(d.dataset.at || 'none'); return Math.min(OUT, Math.abs(Math.atan2(m.m13, m.m11)) * 180 / Math.PI); });      // doors that were still moving go on from where they are
    if (seen) { seen.classList.add('was'); seen.inert = true; seen.setAttribute('aria-hidden', 'true'); room.append(seen); }
    if (calm.matches) { if (seen) seen.animate({ opacity: [1, 0] }, { duration: 220, fill: 'forwards' }).onfinish = () => seen.remove(); return; }
    const doors = put(el('div', 'cup-doors'), ['left', 'right'].map(side => put(el('i', 'cup-door ' + side), el('i', 'cup-shade')))), dark = el('i', 'cup-dark'); doors.setAttribute('aria-hidden', 'true');
    room.append(dark, doors); cup.classList.add('moving');
    const shut = old ? SHUT : 0, rest = old ? REST : 60, all = shut + rest + WIDE, a = shut / all, b = (shut + rest) / all, moves = [];
    const go = (node, frames, time = { duration: all, fill: 'both' }) => moves.push(node.animate(frames, time));
    const IN = 'cubic-bezier(.55,.05,.55,.95)', FREE = 'cubic-bezier(.35,0,.25,1)', steps = list => list.filter((f, i) => !i || f.offset > list[i - 1].offset || f.offset > 0);
    [...doors.children].forEach((d, i) => {
      const s = i ? 1 : -1, at = turned[i] ?? OUT, turn = deg => `rotateY(${s * deg}deg)`, late = i ? 25 / all : 0;      // one door a moment after the other, as with two hands
      go(d, steps([{ offset: 0, transform: turn(old ? at : 0), easing: IN }, ...(old ? [{ offset: a - .025 + late, transform: turn(0), easing: 'ease-out' }, { offset: a + .02 + late, transform: turn(1.6), easing: 'ease-in' }] : []), { offset: b + late, transform: turn(0), easing: FREE }, { offset: 1, transform: turn(OUT) }]));
      go(d.firstChild, steps([{ offset: 0, opacity: old ? .75 : 0, easing: IN }, ...(old ? [{ offset: a, opacity: 0 }] : []), { offset: b, opacity: 0, easing: FREE }, { offset: 1, opacity: .75 }]));
      go(d, [{ offset: 0, opacity: old && at === OUT ? 0 : 1 }, ...(old ? [{ offset: a * .22, opacity: 1 }] : []), { offset: b + (1 - b) * .8, opacity: 1 }, { offset: 1, opacity: 0 }]);
    });
    go(dark, steps([{ offset: 0, opacity: old ? 0 : .85 }, ...(old ? [{ offset: a, opacity: .85 }] : []), { offset: b, opacity: .85, easing: FREE }, { offset: 1, opacity: 0 }]));
    if (seen) go(seen, [{ offset: 0, visibility: 'visible' }, { offset: a, visibility: 'visible' }, { offset: a + .001, visibility: 'hidden' }, { offset: 1, visibility: 'hidden' }]);
    if (seen) go(now, [{ offset: 0, visibility: 'hidden' }, { offset: a, visibility: 'hidden' }, { offset: a + .001, visibility: 'visible' }, { offset: 1, visibility: 'visible' }]);
    const from = old ? high : 0, to = room.offsetHeight;
    if (from && Math.abs(from - to) > 2) go(room, [{ offset: 0, height: from + 'px' }, { offset: a, height: from + 'px', easing: 'ease-in-out' }, { offset: Math.min(1, b + .22), height: to + 'px' }, { offset: 1, height: to + 'px' }]);
    const rise = top == null ? 0 : top - cup.getBoundingClientRect().top;
    if (Math.abs(rise) > 1) go(cup, [{ offset: 0, transform: `translateY(${rise}px)`, easing: 'ease-in-out' }, { offset: a, transform: 'none' }, { offset: 1, transform: 'none' }]);
    let over = false;
    const end = () => { if (over) return; over = true; moves.forEach(m => m.cancel()); seen?.remove(); doors.remove(); dark.remove(); cup.classList.remove('moving'); };
    moves[0].onfinish = end; doors.onclick = end;               // a tap on the doors is somebody in a hurry
    doors.onmousedown = e => e.preventDefault();                // and the heading keeps the focus
  }

  // ---- the rack ----
  function rack() {
    const all = Stock.all(), cats = shelves();
    const bays = cats.map(key => {
      const items = Stock.inCat(key), many = items.length ? count(items.length) : S.t.invbare, much = items.length ? [`${number(items.length)}`, el('span', 'bay-unit', ' ' + (items.length === 1 ? S.t.invone : S.t.invmany))] : many, want = needs(items);
      const warns = tally(items).map(([kind, n]) => put(el('span', 'bay-warn'), sign(kind), el('b', '', number(n))));
      const b = button('bay-open', 'cat-' + key, () => open(key), put(el('span', 'bay-in' + (items.length ? '' : ' none')), stands(items)), el('i', 'board'), put(el('span', 'plate'), el('b', '', shelf(key)), ' ', put(el('span', 'bay-more'), put(el('span', 'bay-many'), much), warns.length > 0 && put(el('span', 'bay-warns'), warns))));
      b.setAttribute('aria-label', [shelf(key), many, want].filter(Boolean).join(', '));
      return put(el('li', 'bay'), b);
    });
    const grid = put(el('ul', 'cup-in bays'), bays); grid.setAttribute('role', 'list');
    return [head(title(S.t.inventory), all.length ? first(all) : !(told && told.at === '') && empty(), ways()), toldLine(), cupboard('rack', grid), el('p', 'pt-where' + (kept() ? ' mist' : ' pt-lost'), S.t[kept() ? 'invwhere' : 'invlost'])];
  }
  function fit() {                                              // as many things in each compartment as there is room for beside each other. If that is not three, they stand in two rows, the lower ones in front
    for (const bay of box.querySelectorAll('.bay-in')) {
      const all = [...bay.children], edge = getComputedStyle(bay), gap = bay.clientWidth * .03; bay.classList.remove('deep');
      all.forEach(j => { j.hidden = false; j.style.left = ''; j.classList.remove('far'); });
      const wide = bay.clientWidth - parseFloat(edge.paddingLeft) - parseFloat(edge.paddingRight), sizes = new Map(all.map(j => [j, [j.offsetWidth, j.offsetHeight]])), w = j => sizes.get(j)[0]; let room = wide, n = 0;
      if (!(room > 0)) continue;
      all.forEach((j, i) => { const need = w(j) + (i && gap); if (!i || need <= room) { room -= need; n++; } else j.hidden = true; });
      if (n > 2 || n === all.length) continue;
      const three = all.slice(0, 3), [front, ...far] = [...three].sort((a, b) => sizes.get(a)[1] - sizes.get(b)[1] || three.indexOf(a) - three.indexOf(b)), left = parseFloat(edge.paddingLeft); bay.classList.add('deep');
      all.forEach(j => { j.hidden = !three.includes(j); }); far.forEach(j => j.classList.add('far'));
      if (!far[1]) { far[0].style.left = left + wide - w(far[0]) + 'px'; front.style.left = left + 'px'; continue; }
      const apart = Math.min(wide, w(far[0]) + w(far[1]) + gap), from = left + (wide - apart) / 2;      // the two at the back as far from each other as they need, the third before the gap
      far[0].style.left = from + 'px'; far[1].style.left = from + apart - w(far[1]) + 'px'; front.style.left = left + (wide - w(front)) / 2 + 'px';
    }
  }
  function stands(items) {                                      // what is seen in a compartment: the real things, as full as they are. An empty jar where nothing is kept
    const there = sorted(items.filter(i => !Stock.state(i).out));
    return there.length ? Jars.group(there).map(i => Jars.of(i, share(i))) : [Jars.empty()];
  }
  const empty = () => put(el('div', 'pt-none'), el('p', '', S.t.invempty), !told && button('link', 'example', () => { Stock.example(); draw(); }, S.t.invseeex));
  function first(all) {                                         // the whole line opens the list, so it is one large target
    const list = sorted(all.filter(wants)), of = kind => list.filter(i => ending(i).kind === kind);
    if (!list.length) return el('p', '', S.t.invcalm);
    return button('pt-first', 'first', () => open('first'), tally(list).map(([kind, n, k]) => put(el('span', 'pt-names'), sign(kind), el('b', '', `${number(n)} ${S.t[k]}`), el('span', 'pt-who', ': ' + of(kind).slice(0, 2).map(nameOf).join(', ')))));
  }

  // ---- one shelf ----
  const brands = item => { const name = ` ${nameOf(item)} `.toLowerCase(); return Stock.brands(item).filter(b => !name.includes(` ${b.toLowerCase()} `)).join(', '); };      // "Amul Butter" says its brand already
  function lasting(item) {
    const l = Stock.lasts(item); return l && l.sure && l.days != null && !Stock.state(item).out ? fill('invabout', long(l.days)) : '';
  }
  function thing(item, brief) {                                 // brief: only its name and until when, on the page about dates                                        // one product on its board, with its label on the edge
    const s = Stock.state(item), p = nearest(item), warn = ending(item), left = s.out ? start(S.t.invout) : `${roughly(Stock.left(item), item.unit, item)} ${S.t.remaining}`;
    const until = s.out ? '' : s.days != null ? `${S.t.invuseby} ${date(ahead(s.days)).replace(/ /g, '\u00a0')}` : p?.added ? fill('invboughton', date(p.added)) : '';
    const more = !warn && !s.out && s.low && start(S.t.invlow), b = button('thing-open', 'open-' + item.id, () => open('item:' + item.id),
      put(el('span', 'thing-pic'), Jars.of(item, share(item))),
      put(el('span', 'plate'), put(el('span', 'thing-name'), warn && [sign(warn.kind), '\u00a0'], word('b', 'pt-name', nameOf(item)), !brief && brands(item) && word('span', 'thing-brand', brands(item))),
        !brief && put(el('span', 'thing-is'), el('span', '', left), !warn && until && el('span', '', until)), (warn || more) && el('b', 'thing-warn', warn ? warn.text : more)));
    b.setAttribute('aria-label', [warn?.text, nameOf(item), brands(item), left, until, more].filter(Boolean).join(', '));
    const li = put(el('div', 'thing' + (s.out ? ' out' : '')), b); li.setAttribute('role', 'listitem'); return li;
  }
  // Three things on every board, two on a phone, filled from the left: they stand under each other from board to board, as the nine compartments do. What is not filled stays free.
  const across = () => box.clientWidth - 40 < 520 ? 2 : 3;
  let per = 0;
  function boards(items, none, least = BAYS, all = el('div', 'cup-in things'), brief = false) {
    per = across();
    const n = items.length; if (n) all.setAttribute('role', 'list');
    for (let i = 0; i < Math.max(least, Math.ceil(n / per)); i++) {
      const line = put(el('div', 'shelf-row'), items.slice(i * per, (i + 1) * per).map((item, at) => { const t = thing(item, brief); t.style.gridColumn = at + 1; return t; }), !n && i === 0 && put(el('div', 'bare-in'), none), el('i', 'board'));
      line.style.setProperty('--n', per); if (n) line.setAttribute('role', 'none');
      put(all, line);
    }
    return all;
  }
  // What has a date to watch, in two parts: what has expired, which nobody is told to eat, and what should be used first
  function firstPage() {
    const items = sorted(Stock.all().filter(wants)), rows = list => Math.ceil(list.length / across()), of = kind => items.filter(i => ending(i).kind === kind), past = of('past'), soon = of('soon'), top = () => head(title(S.t.invwatch), '', '', back());
    if (!items.length) return [top(), toldLine(), cupboard('one', boards([], el('p', 'bare-say', S.t.invcalm)))];
    const part = (kind, name, say, list, least) => list.length > 0 && put(el('section', 'part'), put(el('div', 'rail'), put(el('h2'), sign(kind), el('span', '', name)), say && el('p', '', say)), boards(list, '', least, el('div', 'things'), true));
    return [top(), toldLine(), cupboard('one', put(el('div', 'cup-in'), part('past', start(S.t.invpast), S.t.invpastwhat, past, soon.length ? 1 : BAYS), part('soon', S.t.invfirst, '', soon, Math.max(1, BAYS - rows(past)))))];
  }
  function shelfPage(key) {
    if (key === 'first') return firstPage();
    const items = Stock.inCat(key), want = needs(items);
    const facts = items.length ? el('p', 'mist', [count(items.length), want].filter(Boolean).join(', ')) : '';
    const acts = () => put(el('div', 'pt-ways'), button('soft primary pt-cam', 'scan', () => begin('scan'), icon('camera'), S.t.invscan), button('quiet', 'hand', () => begin('add'), S.t.invhand));
    const none = put(el('p', 'bare-say'), S.t.invnone);
    return [head(title(shelf(key)), facts, acts(), back()), toldLine(), cupboard('one', boards(sorted(items), none))];
  }

  // ---- one product ----
  function section(name, ...parts) { return put(el('section', 'pt-part'), el('h2', '', name), ...parts); }
  function itemPage() {
    const item = itemAt();
    if (!item) return [button('link back', 'back', () => open(''), S.t.inventory), title(S.t.inventory), toldLine(), el('p', 'mist', S.t.invgone)];
    const s = Stock.state(item), l = Stock.lasts(item) || {}, will = lasting(item), used = Stock.used(item), p = nearest(item);
    const now = put(el('div', 'pt-now'), put(el('p', 'pt-big'), s.out ? start(S.t.invout) : [el('b', '', roughly(Stock.left(item), item.unit, item)), ' ', el('span', '', S.t.remaining)]), level(item));
    const warn = ending(item), state = s.out ? '' : warn ? warn.text : s.low ? S.t.invlow : '';
    const facts = put(el('dl', 'pt-facts'), [[S.t.invuseby, !s.out && s.days != null && by(ahead(s.days))], s.out ? ['', ''] : p?.made ? [S.t.invmade, date(p.made)] : [S.t.invbought, p?.added && date(p.added)],
      [S.t.invlasts, will && (l.until ? fill('invuntil', will, date(l.until)) : will)], [S.t.invused, used > 0 && roughly(used, item.unit, item)]].filter(([, v]) => v).map(([k, v]) => put(el('div'), el('dt', '', k), el('dd', '', v))));
    const why = will && el('p', 'mist', [S.t[{ uses: 'invbyuse', counted: 'invbycount' }[l.sure] || 'invbyusual'], l.ends === 'expiry' && S.t.invbydate].filter(Boolean).join(' '));
    const packs = section(S.t.invpacks, toldLine('packs'), full(item).length ? put(el('ul', 'lines'), [...full(item)].sort((a, b) => (a.expires || '9') < (b.expires || '9') ? -1 : 1).map(p => {
      const urgent = p.expires && (s.expired ? away(p.expires) < 0 : s.soon && away(p.expires) <= s.days);
      return put(el('li', 'pt-pack'), put(el('div'), put(el('p', 'pt-packname'), el('b', '', p.left < p.size ? roughly(p.left, item.unit, item) : amount(p.left, item.unit, item)), ' ', p.size > p.left && el('span', 'mist', fill('invof', amount(p.size, item.unit, item))), Stock.brands(item).length > 1 && p.brand && word('span', 'mist', ' ' + p.brand)),
        put(el('p', 'pt-dates'), [['invmade', p.made && date(p.made)], ['invuseby', p.expires && by(p.expires)], ['invbought', !p.made && !p.expires && p.added && date(p.added)]].filter(([, v]) => v).map(([k, v]) => put(el('span', k === 'invuseby' && urgent ? 'now' : ''), el('span', 'mist', S.t[k] + ' '), v)))),
        put(el('div', 'pt-packacts'), ends(item, p, 'end-', 'invfinish', 'invout'), ends(item, p, 'bin-', 'invthrown', 'invbinned')));
    })) : el('p', 'mist', S.t.invbare));
    const dishes = new Map();                                 // the last dishes that were cooked here stand alone, because each can be put back; the older ones are added up
    const lately = (item.uses || []).filter(u => u.chat).slice(-6);
    for (const u of item.uses || []) { const key = lately.includes(u) ? u : u.dish, d = dishes.get(key) || { dish: u.dish, name: dishName(u.dish), qty: 0, at: 0, n: 0, chat: key === u && u.chat }; d.qty += u.qty; d.n++; d.at = Math.max(d.at, +new Date(u.at)); dishes.set(key, d); }
    const uses = section(S.t.invusedin, toldLine('uses'), dishes.size ? put(el('ul', 'lines'), [...dishes.values()].sort((a, b) => b.at - a.at).map(d => put(el('li', 'pt-use'), put(el('div'), word('span', 'pt-dish', d.name), el('span', 'mist', `${d.n > 1 ? `${d.n} ${S.t.times}, ${fill('invlastly', date(d.at))}` : date(d.at)}`)), put(el('div', 'pt-gave'), el('span', '', roughly(d.qty, item.unit, item)), d.chat && putBack(d))))) 
      : el('p', 'mist', S.t.invnouse));
    const acts = put(el('div', 'pt-ways'), button('soft', 'edit', () => { form = correct(item); open('edit:' + item.id); }, S.t.invchange), button('quiet', 'remove', () => {
      const copy = Stock.remove(item.id); tellCook(item.cat, () => `${nameOf(item)}: ${S.t.removed}`, () => Stock.restore(copy)); open(item.cat);
    }, S.t.remove));
    const stage = put(el('div', 'shelf-row'), put(el('div', 'thing-pic'), Jars.of(item, share(item))), put(el('div', 'pt-side'), now, state && put(el('div', 'pt-state'), put(el('p', 'pt-warned'), warn && sign(warn.kind), el('b', '', start(state))), s.soon && s.opened && el('p', 'mist', S.t.invopened))), el('i', 'board'), el('i', 'under'));
    return [head(title(nameOf(item)), brands(item) && word('p', 'mist', brands(item)), acts, back()), toldLine(), cupboard('item', put(el('div', 'cup-in in-item'), stage, put(el('div', 'drawers'), put(el('div', 'drawer'), facts, why, foodPart(item)), put(el('div', 'drawer'), packs), put(el('div', 'drawer'), uses))))];
  }
  // "Used up" was eaten, "Thrown away" was not, so only the first counts for how long things last. Undo brings back all that was ended on this page.
  function ends(item, p, key, label, says) {
    return button('link', key + p.id, () => {
      const before = told?.at === arg() && told.ended ? told : null, left = p.left, what = [...(before?.ended || []), () => `${amount(left, item.unit, item)} ${S.t[says]}`], was = says === 'invout' ? Stock.finish(item.id, p.id) : Stock.discard(item.id, p.id);
      if (!was) return draw();
      tellCook(arg(), () => `${nameOf(item)}: ${what.map(w => w()).join(', ')}.`, () => { Stock.putBack(was); before?.undo(); }); told.ended = what; told.by = 'packs'; draw(); atTold();
    }, S.t[label]);
  }
  function putBack(d) {                                         // the whole dish: it was not cooked, so nothing of it was used
    const b = button('link', 'back-' + d.chat, () => { Stock.undo(d.chat); tellCook(arg(), () => `${dishName(d.dish)}: ${S.t.invputback}`); told.by = 'uses'; draw(); atTold(); }, S.t.invback);
    b.setAttribute('aria-label', `${S.t.invback}: ${d.name}, ${date(d.at)}`); return b;
  }
  const dishName = id => Records.dishName(id, String(id || ''));

  // ---- the label: the camera, or a photo from the phone. One to three pictures, kept only in memory ----
  const fresh = () => ({ pics: [], reading: false });
  let scan = fresh(), stream = null, turn = null, lost = false;
  const video = Object.assign(el('video'), { muted: true, playsInline: true }); video.setAttribute('playsinline', '');
  const looking = () => here() && arg() === 'scan' && !scan.reading && scan.pics.length < SHOTS && !document.hidden;
  async function camera() {                                     // on only while its picture is on the page
    if (!looking()) { turn = null; stream?.getTracks().forEach(t => t.stop()); stream = video.srcObject = null; return; }
    if (stream?.active) return void (video.paused && video.play().catch(() => {}));
    if (turn || lost) return;
    const mine = turn = {};
    try {
      const got = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } });
      if (mine !== turn) return got.getTracks().forEach(t => t.stop());
      stream = got; got.getVideoTracks()[0].onended = () => { if (stream === got) { lost = true; stream = null; draw(); } };
      video.srcObject = got; await video.play().catch(() => {});
      if (here() && arg() === 'scan') draw();
    } catch (_) { if (mine === turn) { lost = true; if (looking()) draw(); } }
    finally { if (mine === turn) turn = null; }
  }
  function shrink(source, w, h) {
    const k = Math.min(1, LONGEST / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
    c.getContext('2d').drawImage(source, 0, 0, c.width, c.height);
    for (let q = .86; ; q -= .16) { const url = c.toDataURL('image/jpeg', q); if (url.length < 1.4e6 || q < .4) return url; }      // the server takes no more than 1.5 million letters
  }
  async function take() {                                       // the sharpest of three, because a hand shakes
    if (!video.videoWidth || scan.busy) return;
    const mine = scan; let best = null; mine.busy = true;
    for (let n = 0; n < 3 && video.videoWidth; n++) {
      if (n) await new Promise(r => setTimeout(r, 110));
      const small = document.createElement('canvas'); small.width = 240; small.height = Math.round(240 * video.videoHeight / video.videoWidth);
      const g = small.getContext('2d', { willReadFrequently: true }); g.drawImage(video, 0, 0, small.width, small.height);
      const score = quality(g.getImageData(0, 0, small.width, small.height));
      if (!best || score > best.score) best = { score, url: shrink(video, video.videoWidth, video.videoHeight) };
    }
    mine.busy = false;
    if (best && mine === scan && mine.pics.length < SHOTS) { mine.pics.push(best.url); draw(); }
  }
  async function choose(files) {
    const mine = scan;
    for (const file of [...files].slice(0, SHOTS - mine.pics.length)) {
      const url = URL.createObjectURL(file);
      try { const img = new Image(); img.src = url; await img.decode(); mine.pics.push(shrink(img, img.naturalWidth, img.naturalHeight)); }
      catch (_) { mine.wrong = 'invnoread'; } finally { URL.revokeObjectURL(url); }
    }
    if (mine === scan) draw();
  }
  const pictures = (pics, off) => pics.length > 0 && put(el('ul', 'pt-pics'), pics.map((src, i) => {
    const alt = fill('invpicture', number(i + 1)), img = Object.assign(new Image(), { src, alt });
    if (!off) return put(el('li'), img);
    const x = button('pt-x', 'pic-' + i, () => { scan.pics.splice(i, 1); draw(); }); x.innerHTML = '<svg class="i" aria-hidden="true"><use href="#i-x"/></svg>'; x.setAttribute('aria-label', `${S.t.remove}: ${alt}`); return put(el('li'), img, x);
  }));
  function chooser(cls) {                                       // the browser's own file button speaks the browser's language, so ours lies over it
    const input = Object.assign(el('input'), { type: 'file', accept: 'image/*', multiple: true }); input.dataset.key = 'photo';
    input.onchange = () => choose(input.files); return put(el('label', 'file ' + cls), input, el('span', '', S.t.invphoto));
  }
  function scanPage() {
    if (scan.out) { const mine = scan; queueMicrotask(() => { if (mine === scan && here() && arg() === 'scan') answer(mine, mine.out); }); }      // after the page has been opened, not in the middle of it
    const n = scan.pics.length, hand = () => button('link', 'hand', () => { form = blank(); form.pics = scan.pics; scan = fresh(); open('add'); }, S.t.invhand);
    const top = [back(), title(S.t.invscan)];
    if (scan.reading) {
      const says = put(el('div', 'pt-steps'), el('h2', '', S.t.invreading), el('p', 'mist', S.t.invwait), hand()); says.firstChild.setAttribute('role', 'status');
      return [...top, put(el('div', 'pt-scan reading'), pictures(scan.pics), says)];
    }
    const seen = !lost && n < SHOTS, frame = seen && put(el('div', 'pt-frame'), video);
    const says = put(el('div', 'pt-steps'), n < SHOTS && el('p', 'mist pt-count', `${number(n + 1)} / ${number(SHOTS)}`), el('h2', '', lost && !n ? S.t.invphoto : S.t[['invfront', 'invdates', 'invtable', 'invthird', 'invthree'][n]]), (lost || !n) && el('p', 'mist', lost ? S.t.invnocam : S.t.invhold), scan.wrong && el('p', 'pt-wrong', S.t[scan.wrong]),
      put(el('div', 'pt-acts'), n > 0 && button('soft' + (n > 1 || lost ? ' primary' : ''), 'read', read, S.t.invread), seen && button('soft pt-cam' + (n > 1 ? '' : ' primary'), 'take', take, icon('camera'), S.t.invtake), lost && !n && chooser('soft primary')), put(el('div', 'pt-acts'), !(lost && !n) && n < SHOTS && chooser('link'), hand()), pictures(scan.pics, true));
    return [...top, put(el('div', 'pt-scan' + (frame ? '' : ' blind')), frame, says)];
  }
  async function read() {
    const mine = scan; mine.reading = true; draw(); atTop(); document.querySelector('main').scrollTop = 0;
    let out = null;
    try { out = await api('/api/inventory/scan', { wait: 60000, json: { images: mine.pics, lang: S.lang } }); } catch (_) {}      // no key, no credits, no network: by hand
    if (mine !== scan) return;
    mine.reading = false;
    if (here() && arg() === 'scan') return answer(mine, out);
    mine.out = out;                                            // the cook went to another page meanwhile: it waits there. Without an answer the photos and the button do
  }
  function answer(mine, out) {
    form = blank(); form.pics = mine.pics;
    const got = out && ['name', 'brand', 'size', 'made', 'expires', 'nutrition'].some(k => out[k]);
    form.note = !out ? 'invnoread' : got ? 'invcheckit' : 'invnothing';
    if (got) {
      const text = v => String(v ?? '').slice(0, 80), day = v => /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(dayOf(v)) ? v : '';
      const big = out.size >= 1000 && ['g', 'ml'].includes(out.unit), size = Number(out.size) > 0 ? Number(out.size) : '';
      Object.assign(form, { name: text(out.name), brand: text(out.brand), cat: shelves().includes(out.cat) ? out.cat : form.cat, unit: big ? { g: 'kg', ml: 'litre' }[out.unit] : ['g', 'ml', 'pc', 'bunch'].includes(out.unit) ? out.unit : 'g',
        size: size === '' ? '' : String(big ? size / 1000 : size), made: day(out.made), expires: day(out.expires), food: tableOf(out.nutrition) });
      form.unsure = new Set([...(Array.isArray(out.unsure) ? out.unsure : []), ...['name', 'size', 'expires'].filter(k => !form[k])]);
    }
    scan = fresh(); open('add');
  }

  // ---- the form: from a label, by hand, or to correct. What is typed lives in `form`, so the page can be made again in another language ----
  const UNITS = { g: ['g', 1], kg: ['g', 1000], ml: ['ml', 1], litre: ['ml', 1000], pc: ['pc', 1], bunch: ['bunch', 1] };
  const blank = () => ({ food: null, name: '', brand: '', cat: shelves().includes(from) ? from : 'masala', unit: 'g', size: '', made: '', expires: '', unsure: new Set(), wrong: {}, asked: {}, pics: [], note: '' });
  let form = null, ids = 0;
  function correct(item) {
    const packs = full(item).length ? full(item) : item.packs.slice(-1);
    return { ...blank(), id: item.id, get name() { return this.typed ?? nameOf(item); }, set name(v) { this.typed = v; }, cat: item.cat, kind: item.unit, touched: new Set(), packs: packs.map(p => {
      const big = item.unit !== 'pc' && (p.left >= 1000 || p.size >= 5000), as = n => String(big ? +(n / 1000).toFixed(3) : +Number(n).toFixed(1));       // both amounts in one unit
      return { id: p.id, get pack() { return amount(p.size, item.unit, item); }, size: as(p.size), left: as(p.left), gone: Number(as(p.size - p.left)), unit: big ? { g: 'kg', ml: 'litre' }[item.unit] : item.unit === 'pc' ? Stock.piece(item) : item.unit,
        brand: p.brand || '', made: p.made || '', expires: p.expires || '', food: tableOf(p.food), wrong: {}, asked: {}, unsure: new Set(), touched: new Set() };
    }) };
  }
  const inUnit = (d, k = 'size') => { const [u, times] = UNITS[d.unit]; return { unit: u, qty: Math.round(Number(d[k]) * times * 100) / 100 }; };
  // d: what the field belongs to, the product or one of its packs. key keeps the focus when the page is made again.
  function field(d, k, label, input, at = '') {
    const id = 'pt' + ++ids, line = el('p', 'pt-hint'); input.id = id; line.id = id + 'h'; input.dataset.key = at + k; input.setAttribute('aria-describedby', line.id);
    if (input.tagName === 'INPUT' || input.tagName === 'SELECT') { input.classList.add('well'); input.value = d[k]; }
    input.paint = () => {
      const wrong = d.wrong[k], full = input.type === 'date' && /^\d{4}-\d\d-\d\d$/.test(d[k]) && date(d[k]);      // the day in words, because 5/12 can be read in two ways
      const text = wrong ? S.t[wrong] : d.unsure.has(k) ? S.t.invunsure : full ? (k === 'expires' && away(d[k]) < 0 ? `${full}. ${S.t.invispast}` : full) : input.type === 'date' && !d[k] ? S.t.invdayhint : '';
      line.classList.toggle('mist', !wrong && !d.unsure.has(k) && !(full && k === 'expires' && away(d[k]) < 0));
      if (line.textContent !== text) line.textContent = text;
      input.classList.toggle('unsure', !!wrong || d.unsure.has(k)); wrong ? input.setAttribute('aria-invalid', 'true') : input.removeAttribute('aria-invalid');
    };
    input.oninput = () => {
      if (k === 'size' && 'left' in d && !d.touched.has('left')) { d.left = String(+Math.max(0, Number(input.value) - d.gone).toFixed(3)); box.querySelector(`[data-key="${CSS.escape(at + 'left')}"]`).value = d.left; }      // what was used stays used
      d.touched?.add(k); d[k] = input.value; d.unsure.delete(k); delete d.wrong[k]; if (k === 'made') delete d.wrong.expires; repaint(k); };
    return put(el('div', 'pt-field ' + k), Object.assign(el('label', '', label), { htmlFor: id }), input.tagName === 'SELECT' ? put(el('span', 'pt-select'), input) : input, line);
  }
  const text = (more = {}) => Object.assign(el('input'), { type: 'text', autocomplete: 'off', maxLength: 80, dir: 'auto', ...more });
  const day = () => Object.assign(el('input'), { type: 'date', min: '2000-01-01', max: '2099-12-31' });
  function select(options) { const s = el('select'); options.forEach(([v, t]) => s.add(new Option(t, v))); return s; }
  function sizes(d, at, kinds) {
    const units = select([['g', S.t.invg], ['kg', S.t.invkg], ['ml', S.t.invml], ['litre', S.t.invlitre], ['pc', S.t.invpieces], ['bunch', S.t.invbunches]].filter(([u]) => !kinds || (kinds === 'pc' ? u === d.unit : UNITS[u][0] === kinds)));
    const much = (k, label) => field(d, k, label, Object.assign(el('input'), { type: 'number', inputMode: 'decimal', min: 0, step: 'any' }), at);
    if ('left' in d) return put(el('div', 'pt-size three'), much('size', S.t.invamount), much('left', S.t.invleft), field(d, 'unit', S.t.invunit, units, at));
    return put(el('div', 'pt-size'), much('size', S.t.invamount), field(d, 'unit', S.t.invunit, units, at));
  }
  const dates = (d, at) => put(el('div', 'pt-two'), field(d, 'made', S.t.invmade, day(), at), field(d, 'expires', S.t.invuseby, day(), at));
  const inUnitOf = d => { const { unit: u, qty } = inUnit(d); return { unit: u, size: qty }; };
  // ---- the nutrition table of a pack: what was read can be corrected here, and what is emptied is not kept ----
  const tableOf = f => f?.rows && Object.keys(f.rows).length ? { per: f.per, unit: f.unit, rows: { ...f.rows }, less: [...(f.less || [])], unsure: new Set(f.unsure || []) } : null;
  const measure = (k, n) => Stock.FOOD[k] === 'kcal' ? `${number(n)} kcal` : Stock.FOOD[k] === 'mg' ? `${number(n)} ${S.t.invmg}` : unit(n, 'gram', 'short');
  function foodForm(d, at) {
    const t = d.food; if (!t) return null;
    const missed = [...t.unsure].filter(k => !(k in t.rows));
    return put(el('fieldset', 'pt-food'), el('legend', '', fill('invfood', amount(t.per, t.unit))), t.unsure.size > 0 && el('p', 'pt-hint', S.t.invunsure), put(el('div', 'pt-foods'), Object.keys(Stock.FOOD).filter(k => k in t.rows || missed.includes(k)).map(k => {
      const input = Object.assign(el('input', 'well' + (t.unsure.has(k) ? ' unsure' : '')), { type: 'number', inputMode: 'decimal', min: 0, step: 'any', value: t.rows[k] ?? '' }), id = input.id = 'pt' + ++ids; input.dataset.key = at + 'food-' + k;
      input.oninput = () => { t.rows[k] = input.value; t.less = t.less.filter(x => x !== k); t.unsure.delete(k); input.classList.remove('unsure'); d.touched?.add('food'); };
      return put(el('div', 'pt-foodrow'), Object.assign(el('label', '', S.t['food' + k]), { htmlFor: id }), put(el('span'), t.less.includes(k) && el('span', '', '<'), input, el('span', 'mist', Stock.FOOD[k] === 'g' ? S.t.invg : Stock.FOOD[k] === 'mg' ? S.t.invmg : 'kcal')));
    })), button('link', at + 'nofood', () => { d.food = null; d.touched?.add('food'); draw(); }, S.t.invfoodout));
  }
  function foodPart(item) {                                    // on the page of the product: the table of the pack that is used now, or of the last one that had one
    const p = [nearest(item), ...[...item.packs].reverse()].find(p => p?.food); if (!p) return null;
    const f = p.food; return section(fill('invfood', amount(f.per, f.unit)), put(el('dl', 'pt-facts'), Object.keys(f.rows).map(k => put(el('div'), el('dt', '', S.t['food' + k]), el('dd', '', (f.less.includes(k) ? '< ' : '') + measure(k, f.rows[k]))))));
  }
  let repaint = () => {};
  function problems(d, of) {                                   // of: the product, when d is one of its packs. What is only unlikely is asked once, and kept when the button is pressed again
    d.wrong = {};
    const size = !d.packs;
    if ('name' in d && !d.name.trim()) d.wrong.name = 'invneedname';
    if (size && !(Number(d.size) > 0)) d.wrong.size = 'invneedsize';
    if ('left' in d) { if (d.left === '' || !(Number(d.left) >= 0)) d.wrong.left = 'invneedsize'; else if (!d.wrong.size && Number(d.left) > Number(d.size)) d.wrong.left = 'invtoomuch'; }
    if (d.made && d.expires && d.expires < d.made) d.wrong.expires = 'invorder';
    if (size) for (const { field: k } of Stock.odd({ name: of.name, cat: of.cat, ...inUnitOf(d), made: d.made, expires: d.expires })) {
      const value = d[k] + (k === 'size' ? d.unit : '');
      if (d.wrong[k] || d.asked[k] === value && Date.now() - d.asked.at > 400 || d.touched && !d.touched.has(k) && !(k === 'size' && d.touched.has('unit'))) continue;
      d.asked[k] = value; d.asked.at = Date.now(); d.wrong[k] = 'invright';
    }
    return Object.keys(d.wrong).length;
  }
  function formPage() {
    if (arg() === 'add') form = form && !form.id ? form : blank();
    else if (!itemAt()) return itemPage();
    else if (form?.id !== itemAt().id) form = correct(itemAt());
    const d = form, f = el('form', 'pt-form'), send = el('button', 'soft primary'), others = el('div', 'pt-others'), status = el('p', 'pt-status'); f.noValidate = true; send.dataset.key = 'send'; status.setAttribute('role', 'status');
    const brand = (p, at) => field(p, 'brand', S.t.invbrand, text(), at), several = d.packs?.length > 1;      // each pack has its own brand
    put(f, several ? field(d, 'name', S.t.invname, text()) : put(el('div', 'pt-two'), field(d, 'name', S.t.invname, text()), d.packs ? d.packs[0] && brand(d.packs[0], d.packs[0].id) : brand(d, '')));
    put(f, field(d, 'cat', S.t.invshelf, select(shelves().map(k => [k, shelf(k)]))));
    if (d.packs) d.packs.forEach((p, i) => put(f, put(el('fieldset', 'pt-one'), several && el('legend', 'mist', `${number(i + 1)}. ${p.pack}`), several && brand(p, p.id), sizes(p, p.id, d.kind), dates(p, p.id), foodForm(p, p.id))));
    else put(f, sizes(d, ''), dates(d, ''), foodForm(d, ''), d.pics.length > 0 && !d.food && d.note === 'invcheckit' && el('p', 'mist', S.t.invfoodno));
    const stop = d.id ? button('quiet', 'cancel', () => open('item:' + d.id), S.t.invcancel) : null;
    put(f, put(el('div', 'pt-send'), status, put(el('div', 'pt-ways'), send, stop), others));
    repaint = k => {
      if (k === 'name' && !d.id) {                             // a name that is known brings its shelf and unit, unless the cook has chosen them
        const known = d.name.trim() && (Stock.usual(d.name) || Stock.find(d.name));
        if (known && !d.size && !d.chose) { d.cat = known.cat; d.unit = known.piece === 'bunch' ? 'bunch' : known.unit; for (const n of ['cat', 'unit']) f.querySelector(`[data-key=${n}]`).value = d[n]; }
      }
      if (k === 'cat' || k === 'unit') d.chose = true;
      f.querySelectorAll('[data-key]').forEach(i => i.paint && i.paint());
      if (d.id) { send.textContent = S.t.invsave; return; }
      const { unit: u, qty } = inUnit(d), name = d.name.trim(), found = name && Stock.match({ name, cat: d.cat, unit: u, size: qty }), has = found && !found.item.sample && found.item;      // the example makes room for one's own
      const same = qty > 0 ? has : null, more = i => fill('invaddto', nameOf(i), u === 'bunch' ? `${number(qty)} ${S.t[qty === 1 ? 'invbunch' : 'invbunches']}` : amount(qty, u));
      const line = !name ? '' : has ? `${nameOf(has)}: ${roughly(Stock.left(has), has.unit, has)} ${S.t.remaining}` : S.t.invnew;
      if (status.textContent !== line) status.textContent = line;
      send.textContent = same ? more(same) : S.t.invaddnew; d.to = same?.id;
      // Another name may be another product: idli rice beside Sona masoori. Then the cook says which it is.
      const doubt = same && !found.sure, other = doubt ? Stock.alike(name, d.cat).filter(i => i.id !== same.id && !i.sample && i.unit === same.unit).slice(0, 2) : [], sig = doubt ? [...other.map(more), 'x'].join() : '';
      if (others.dataset.sig === sig) return;
      others.dataset.sig = sig;
      others.replaceChildren(...doubt ? [...other.map(i => button('link', 'to-' + i.id, () => submit({ to: i.id }), more(i))), button('link', 'apart', () => submit({ separate: true }), S.t.invapart)] : []);
    };
    const submit = where => {
      const bad = problems(d, d) + (d.packs || []).reduce((n, p) => n + problems(p, d), 0);
      if (bad) { repaint(); return f.querySelector('[aria-invalid]')?.focus(); }
      d.id ? keep(d) : add(d, where);
    };
    repaint();
    f.onsubmit = e => { e.preventDefault(); submit(d.to ? { to: d.to } : {}); };
    const scanned = d.pics.length > 0, head = el('p', scanned ? '' : 'mist', d.note ? S.t[d.note] : '');
    return [back(), title(d.id ? fill('invchangeit', nameOf(itemAt())) : scanned && d.note === 'invcheckit' ? S.t.invcheck : S.t.invhand), d.note && head,
      put(el('div', 'pt-check' + (scanned ? '' : ' alone')), scanned && put(el('div', 'pt-label-side'), pictures(d.pics), button('link', 'retake', () => begin('scan'), S.t.invretake)), f)];
  }
  function add(d, where) {
    const { unit: u, qty } = inUnit(d), sample = Stock.match({ name: d.name, cat: d.cat, unit: u, size: qty })?.item;
    if (sample?.sample) { Stock.remove(sample.id); where = { separate: true }; }                             // one's own takes the place of the example, with its own name and unit
    const { item, isNew } = Stock.add({ name: d.name.trim(), brand: d.brand.trim(), cat: d.cat, unit: u, size: qty, made: d.made, expires: d.expires, food: d.food, ...where });
    tellCook('item:' + item.id, () => S.t[isNew ? 'invisnew' : 'invismore'], null, { key: 'invnext', act: () => begin('scan') });
    form = null; open('item:' + item.id);
  }
  function keep(d) {
    // Only what was changed here is sent: a dish may have been cooked in another window since this page was opened.
    const some = (o, keys, value) => Object.fromEntries(keys.filter(k => o.touched.has(k)).map(k => [k, value(k)])), mine = some(d, ['name', 'cat'], k => d[k].trim());
    if (Object.keys(mine).length) Stock.change(d.id, mine);
    for (const p of d.packs) {
      if (p.touched.has('unit')) { p.touched.add('size'); if (p.left !== p.size) p.touched.add('left'); }
      const patch = some(p, ['brand', 'size', 'left', 'made', 'expires'], k => k === 'size' || k === 'left' ? inUnit(p, k).qty : p[k].trim());
      if (p.touched.has('food')) patch.food = p.food;
      if (Object.keys(patch).length) Stock.changePack(d.id, p.id, patch);
    }
    tellCook('item:' + d.id, () => S.t.invsaved); form = null; open('item:' + d.id);
  }

  // ---- when to draw ----
  // Whoever opens the inventory for the first time, and has nothing in it, finds the example kitchen. One that was cleared stays empty.
  let met = false, shown = null;                              // shown: the page of the cupboard that is on the screen, null while another part of the app is
  const PAGES = { '': rack, scan: scanPage, add: formPage };
  function draw() {
    if (!here() || !S.t.inventory) { if (!here()) shown = null; return camera(); }
    const newly = !met; if (!met) { met = true; Stock.begin(); }
    const at = arg(), page = PAGES[at] || (at.startsWith('item:') ? itemPage : at.startsWith('edit:') ? formPage : at === 'first' || shelves().includes(at) ? () => shelfPage(at) : rack);
    const was = document.activeElement, inside = box.contains(was), key = inside && was.dataset.key, name = inside && was.tagName === 'H1';
    const [a, b] = key && was.type === 'text' ? [was.selectionStart, was.selectionEnd] : [];
    box.dataset.page = at.split(':')[0] || 'rack';
    const old = (shown !== null && shown !== at && box.querySelector('.cup')) || null, top = old && (spot ?? old.getBoundingClientRect().top), high = old && old.querySelector('.cup-case').offsetHeight;
    if (old) old.querySelectorAll('.cup-door').forEach(d => { d.dataset.at = getComputedStyle(d).transform; });
    const went = old && !old.querySelector('.was') && old.querySelector('.cup-in'), sizes = went && getComputedStyle(old);        // what is behind the closing doors keeps its own sizes
    if (went) for (const k of ['--high', '--zone', '--over', '--u']) went.style.setProperty(k, sizes.getPropertyValue(k));
    box.replaceChildren(...page().flat(2).filter(Boolean)); shown = at; fit();
    const cup = box.querySelector('.cup'); if (cup && (old || newly)) swing(cup, old, top, high);
    const now = key && box.querySelector(`[data-key="${CSS.escape(key)}"]`);
    if (name) atTop(); else if (now) { now.focus({ preventScroll: true }); if (a != null) now.setSelectionRange(a, b); }
    camera();
  }
  for (const e of ['c-screen', 'c-language']) addEventListener(e, draw);
  addEventListener('c-view', () => { if (told && !(here() && told.at === arg())) told = null; lost = false; draw(); });
  addEventListener('c-stock', () => { if (!/^(add|edit:|scan)/.test(arg())) draw(); });                  // a form is never changed under somebody who is writing
  addEventListener('c-stock-kept', () => { if (!/^(add|edit:|scan)/.test(arg())) draw(); });
  new ResizeObserver(() => { if (here()) box.querySelector('.cup.one') && across() !== per ? draw() : fit(); }).observe(box);
  document.addEventListener('visibilitychange', camera);
  // On a phone "Back" is in the bar on top: from a shelf it leads to the rack, not out of the inventory.
  document.querySelector('.top').addEventListener('click', e => { if (here() && arg() && e.target.closest('#back')) { e.stopPropagation(); open(parent()); } }, true);

  // ---- the end of a dish: one quiet line under "Please turn off the stove". Not for the sample video, which nobody cooked ----
  const slot = el('div', 'pt-taken'); slot.hidden = true; $('cue').after(slot);
  let last = null;                                              // {chat, sample, taken, back, all, late}
  // The amounts are read from the English words, so these are fetched when cooking starts. If they are missing at the end, the dish waits for the internet.
  const LATER = 'culnisense-stock-later', english = new Map();
  const inEnglish = id => S.lang === 'en-IN' && S.recipe?.id === id ? Promise.resolve(S.recipe) : english.get(id) ||
    english.set(id, fetchRecipe(id, 'en-IN', 15000).catch(() => { english.delete(id); return null; })).get(id);
  let later = []; try { const l = JSON.parse(localStorage.getItem(LATER)); if (Array.isArray(l)) later = l.filter(x => x && typeof x.id === 'string' && typeof x.chat === 'string').slice(-10); } catch (_) {}
  const keepLater = () => { try { later.length ? localStorage.setItem(LATER, JSON.stringify(later)) : localStorage.removeItem(LATER); } catch (_) {} };
  async function catchUp() {
    for (const dish of [...later]) {
      const recipe = await inEnglish(dish.id);
      if (!recipe || !later.includes(dish)) continue;
      later = later.filter(x => x !== dish); keepLater();
      const got = Stock.cook(recipe, dish.chat);
      if (last?.chat === dish.chat) { last.taken = got.taken; last.late = false; if (!slot.hidden) line(); }
    }
  }
  addEventListener('online', catchUp); setInterval(() => later.length && catchUp(), 30000);
  addEventListener('c-record', e => { if (e.detail === null) { later = []; keepLater(); } });                // "Delete my history"
  async function finished() {
    const cooking = S.screen === 'cooking' && S.recipe && !S.demo, on = cooking && S.finished, chat = on && (Records.current?.id || `${S.recipe.id} ${S.run}`);
    if (cooking && !on) inEnglish(S.recipe.id);
    if (!on) return void (slot.hidden = true);
    if (last?.chat !== chat) {
      const mine = last = { chat, sample: Stock.isExample(), taken: [] }, id = S.recipe.id, recipe = await inEnglish(id);
      if (recipe) mine.taken = Stock.cook(recipe, chat).taken;
      else if (Stock.all().length) { mine.late = true; if (!later.some(x => x.chat === chat)) later.push({ id, chat }); keepLater(); }
      if (last !== mine) return;
      return finished();
    }
    line();
  }
  function line() {
    const got = [...last.taken].sort((a, b) => !!b.past - !!a.past), most = last.all ? 99 : document.body.dataset.size === 'phone' ? (last.sample ? 1 : 2) : 4;          // on a phone the stars below stay in sight
    const none = !Stock.opened && !Stock.all().length; slot.hidden = !got.length && !last.late && !none; if (slot.hidden) return;
    if (none) return slot.replaceChildren(el('p', 'mist', S.t.invstart), button('link', 'stock', () => view('inventory', ''), S.t.invopen));      // the only place that speaks of it, until the inventory was open once
    if (last.late) return slot.replaceChildren(el('p', 'mist', S.t.invlater));
    if (last.back) return slot.replaceChildren(el('p', 'mist', S.t.invputback));
    const names = got.slice(0, most).map(({ item, qty, past }) => `${nameOf(item)} ${roughly(qty, item.unit, item)}`.replace(/ (?=\S+$)/, '\u00a0') + (past ? ` (${S.t.invpastits})` : '')), rest = got.length - names.length;
    const says = `${S.t.invtaken}: ${names.join(', ')}`, lost = !kept() && el('span', 'pt-lost', ' ' + S.t.invlost);
    // The line itself opens the rest, so that nothing more stands between the stove and the stars
    const text = rest > 0 ? button('pt-all mist', 'rest', () => { last.all = true; line(); slot.querySelector('[data-key=taken]').focus({ preventScroll: true }); }, says + ', ', el('u', '', fill('invandmore', number(rest))), lost) : put(el('p', 'mist'), says, lost);
    slot.replaceChildren(text, button('link', 'taken', () => { Stock.undo(last.chat); last.back = true; line(); $('again').focus({ preventScroll: true }); }, S.t.undo));
  }
  for (const e of ['c-step', 'c-screen', 'c-language']) addEventListener(e, finished);
  // For the voice (steer.js): the page is opened as with a tap, and what a cook who cannot look wants to know about it.
  function go(at) { if (at === 'scan' || at === 'add') { from = ''; return begin(at); } if (!here() || arg() !== at) open(at); else draw(); }
  const name = at => at === 'first' ? S.t.invwatch : at === 'add' ? S.t.invhand : at.startsWith('item:') ? nameOf(Stock.get(at.slice(5)) || { name: '' }) : at && S.t['cat' + at] || S.t.inventory;
  // What was asked about one product, in two short sentences: how much is left, or when it was bought and when it expires.
  const DATES = /expir|bought|buy|purchase|date|when|\bold\b|fresh|एक्सपा|मियाद|मुदत|तारीख|कब|कधी|खरीद|घेत|காலாவதி|எக்ஸ்ப|தேதி|எப்ப|எப்போ|வாங்கி|గడువు|ఎక్స్|తేదీ|ఎప్పు|కొన్న|ಅವಧಿ|ಎಕ್ಸ್|ದಿನಾಂಕ|ಯಾವಾಗ|ಖರೀದಿ|കാലാവധി|തീയതി|എക്സ്|എപ്പോ|വാങ്ങി|মেয়াদ|মেয়াদ|এক্সপা|তারিখ|কখন|কবে|কিনে|એક્સપા|મુદત|તારીખ|ક્યારે|ખરીદ|ਐਕਸ|ਮਿਆਦ|ਤਾਰੀਖ|ਕਦੋਂ|ਖਰੀਦ|ଏକ୍ସ|ମିଆଦ|ତାରିଖ|କେବେ|କିଣ/i;
  const COUNT = /how (much|many)|\bleft\b|remain|enough|कितन|किती|बच|எவ்வளவு|எத்தனை|மிச்ச|மீதி|ఎంత|ఎన్ని|మిగిల|ಎಷ್ಟು|ಉಳಿ|എത്ര|ബാക്കി|কত|বাকি|કેટલ|બાક|ਕਿੰਨ|ਬਾਕੀ|କେତେ|ବାକି/i;
  const HAVE = /\b(do|have) (i|we)\b.*\b(have|got)\b|\b(is|are) there\b|\bhave (i|we) got\b|है क्या|हैं क्या|क्या .*(है|हैं)|आहे का|आहेत का|இருக்கா|இருக்குதா|உண்டா|ఉందా|ఉన్నాయా|ಇದೆಯಾ|ಇದ್ಯಾ|ಇದೆಯೇ|ಇದಿಯಾ|ഉണ്ടോ|আছে|છે ?\?|છે કે|ਹੈ ?\?|ਹਨ ?\?|ਹੈ ਕੀ|ਕੀ .*(ਹੈ|ਹਨ)|ଅଛି/i;
  const about = text => DATES.test(text) ? 'dates' : COUNT.test(text) ? 'count' : HAVE.test(text) ? 'have' : '';
  function tell(id, text) {
    const item = Stock.get(id); if (!item) return '';
    const s = Stock.state(item), what = about(text), x = nameOf(item), p = nearest(item), put = (key, with_) => S.t[key].replace(/\{(\w)\}/g, (_, k) => with_[k]);
    if (s.out) return `${x}: ${S.t.invout}.`;
    const on = p?.expires && (s.days === null || s.expired) ? away(p.expires) : s.days, end = on === null || on === undefined ? '' : put(on < 0 ? 'sayended' : 'sayends', { n: near(on) }), left = `${x}: ${roughly(Stock.left(item), item.unit, item)} ${S.t.remaining}.`;
    const got = p?.added && put('saybought', { x, d: Local.date(dayOf(p.added), { day: 'numeric', month: 'long' }) });
    if (what === 'dates') return [got || `${x}.`, end || S.t.saynodate].map(start).join(' ');
    const when = got && got.replace(`${x}: `, '');      // the name was said already
    return [what === 'have' && S.t.sayyes, left, when, end].filter(Boolean).map(start).join(' ');
  }
  const list = at => { const names = sorted(at ? Stock.inCat(at) : Stock.all()).filter(i => !Stock.state(i).out).map(nameOf); return names.length ? `${name(at)}: ${names.slice(0, 5).join(', ')}${names.length > 5 ? `, ${fill('invandmore', number(names.length - 5))}` : ''}.` : `${name(at)}: ${S.t.invnone.replace(/[.।]$/, '')}.`; };
  function say(at) {
    const item = at.startsWith('item:') && Stock.get(at.slice(5));
    if (item) {
      const s = Stock.state(item), warn = ending(item), p = nearest(item);
      return `${nameOf(item)}: ${s.out ? S.t.invout : `${roughly(Stock.left(item), item.unit, item)} ${S.t.remaining}`}. ${warn ? warn.text + '.' : !s.out && p?.expires ? `${S.t.invuseby} ${by(p.expires)}.` : ''}`.trim();
    }
    const items = at === 'first' ? Stock.all().filter(wants) : at ? Stock.inCat(at) : Stock.all(), dates = tally(items).map(([, n, k]) => `${number(n)} ${S.t[k]}`).join(', ');
    if (at === 'first') return `${S.t.invwatch}. ${dates || S.t.invcalm}`;
    return at ? `${shelf(at)}. ${items.length ? [count(items.length), needs(items)].filter(Boolean).join(', ') : S.t.invnone}` : `${S.t.inventory}. ${items.length ? dates || S.t.invcalm : S.t.invempty}`;
  }
  // What has gone off or has to be used soon, the most urgent first: "Fresh cream: Use within 2 days."
  const alerts = (at, most) => (at ? Stock.inCat(at) : Stock.all()).filter(wants).sort((a, b) => Stock.state(a).days - Stock.state(b).days).slice(0, most).map(i => `${nameOf(i)}: ${ending(i).text}.`).join(' ');
  // The whole kitchen for the voice model, which answers in every language: one product in each line, in English and with its name in the cook's language, what ends first on top
  function sheet() {
    Stock.begin(); const says = n => n < 0 ? `expired ${-n} day${n === -1 ? '' : 's'} ago` : n > 60 ? `use within ${Math.round(n / 30.4)} months` : n ? `use within ${n} day${n === 1 ? '' : 's'}` : 'use today', long = iso => dayOf(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long' });
    const parts = (n, big, small) => [Math.floor(n / 1000) && `${Math.floor(n / 1000)} ${big}`, Math.round(n % 1000 / 10) * 10 && `${Math.round(n % 1000 / 10) * 10} ${small}`].filter(Boolean).join(' ');      // "1 kg 150 g": 1.15 was read out wrongly
    const due = i => { const s = Stock.state(i); return s.out || s.days === null ? 1e6 : s.expired ? 2e6 : s.days; };
    let gone = '';
    return Stock.all().sort((a, b) => due(a) - due(b)).map(i => {
      const s = Stock.state(i), p = nearest(i), n = Stock.left(i), days = p?.expires && (s.days === null || s.expired) ? away(p.expires) : s.days;
      const much = i.unit === 'pc' ? `${n}` : n >= 1000 ? parts(n, i.unit === 'ml' ? 'litre' : 'kg', i.unit) : `${Math.round(n)} ${i.unit}`;
      const top = s.expired && !s.out && !gone ? gone = 'Expired:\n' : '';
      return `${top}${i.name}${nameOf(i) === i.name ? '' : ` (${nameOf(i)})`}: ${s.out ? 'finished' : [`${much} left`, p?.added && `bought ${long(p.added)}, ${-away(p.added) || 'today'}${away(p.added) ? ` day${away(p.added) === -1 ? '' : 's'} ago` : ''}`, days === null || days === undefined ? '' : says(days)].filter(Boolean).join(', ')}`;
    }).join('\n');
  }
  return { draw, go, say, name, tell, about, list, alerts, sheet };
})();
