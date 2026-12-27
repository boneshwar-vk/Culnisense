// Inventory: the kitchen as a rack of shelves, one shelf, one product, and a label read by the camera. What is in it comes from Stock.
// S.arg says which page: '' the rack, a category, 'first' what to use first, 'item:<id>', 'edit:<id>', 'scan', or 'add'.
// Words from labels and people only ever become textContent. Nothing is added before the cook has seen it and pressed the button.
const Pantry = (() => {
  const box = $('v-inventory'), DAY = 864e5, SHOTS = 3, LONGEST = 1600;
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
  const open = arg => view('inventory', arg);
  const arg = () => S.arg || '', shelves = () => Stock.CATS.map(c => c.key), shelf = key => S.t['cat' + key] || key;
  const here = () => S.screen === 'home' && S.view === 'inventory';

  // ---- numbers, dates and amounts, in the cook's language ----
  const locale = () => S.lang.replace('od-', 'or-') + '-u-nu-latn';                  // browsers know Odia as "or"
  const number = n => new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 }).format(n);
  const unit = (n, name, how) => new Intl.NumberFormat(locale(), { style: 'unit', unit: name, unitDisplay: how, maximumFractionDigits: 2 }).format(n);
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
    return isNaN(d) ? '' : new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', ...(d.getFullYear() !== new Date().getFullYear() && Math.abs(d - Date.now()) > 90 * DAY && { year: 'numeric' }) }).format(d);
  }
  const near = days => new Intl.RelativeTimeFormat(locale(), { numeric: 'auto' })
    .format(...Math.abs(days) < 60 ? [days, 'day'] : Math.abs(days) < 730 ? [Math.round(days / 30.4), 'month'] : [Math.round(days / 365), 'year']);      // today, tomorrow, in 3 days
  const by = iso => { const d = away(iso); return `${date(iso)}${d <= 14 ? `, ${near(d)}` : ''}`; };
  const ahead = days => { const d = new Date(); d.setDate(d.getDate() + days); return d.toLocaleDateString('en-CA'); };
  const start = text => text.charAt(0).toLocaleUpperCase() + text.slice(1);
  const count = n => `${n} ${n === 1 ? S.t.invone : S.t.invmany}`;

  // ---- what is where ----
  const full = item => item.packs.filter(p => p.left > 0);
  const nearest = item => full(item).filter(p => p.expires).sort((a, b) => a.expires < b.expires ? -1 : 1)[0] || full(item)[0] || item.packs[item.packs.length - 1];
  function sorted(items) {                                      // what runs out of days first, then what has no date, then what is finished
    const rank = i => { const s = Stock.state(i); return s.out ? 1e7 : s.days == null ? 1e6 : s.days; };
    return items.map(i => [rank(i), i]).sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name)).map(([, i]) => i);
  }
  const wants = i => { const s = Stock.state(i); return !s.out && (s.expired || s.soon); };
  function needs(items) {                                       // the one thing to know about a shelf, the most pressing first
    const all = items.map(i => Stock.state(i)), n = test => all.filter(test).length;
    for (const [k, c] of [['invpast', n(s => s.expired && !s.out)], ['invsoon', n(s => s.soon && !s.expired && !s.out)], ['invlow', n(s => s.low && !s.out)], ['invout', n(s => s.out)]]) if (c) return `${c} ${S.t[k]}`;
    return '';
  }
  function level(item) {                                        // how full, like looking at a jar
    const packs = full(item), size = packs.reduce((n, p) => n + Math.max(p.size, p.left), 0), bar = el('span', 'pt-level'), fill = el('i');
    fill.style.width = (size ? Math.max(3, 100 * Stock.left(item) / size) : 0) + '%';
    const s = Stock.state(item); bar.classList.toggle('past', s.expired); bar.classList.toggle('low', s.low); put(bar, fill); bar.setAttribute('aria-hidden', 'true'); return bar;
  }

  // ---- one line that says what just happened and can take it back. It stays until the cook goes to another page ----
  const kept = () => Stock.kept !== false;                      // storage is full or blocked: then the cook must know
  let told = null;
  function tellCook(at, text, undo, more) { told = { at, text, undo, more }; }
  function toldLine(by) {                                       // by: the part of the page where it happened, so that it is seen there
    if (!told || told.at !== arg() || told.by !== by) return;
    const { undo, more } = told, line = put(el('div', 'pt-told'), put(el('div'), el('p', '', told.text), !kept() && el('p', '', S.t.invlost)));
    return put(line, more && button('soft', 'more', more.act, S.t[more.key]), undo && button('link', 'undo', () => { told = null; undo(); draw(); atTop(); }, S.t.undo));
  }

  // ---- pieces of a page ----
  const atTop = () => { const h = box.querySelector('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } };       // where the focus goes when the button that had it is gone
  const atTold = () => { const p = box.querySelector('.pt-told p'); if (p) { p.tabIndex = -1; p.focus({ preventScroll: true }); } };
  const title = (text, cls = '') => put(el('h1', 'ruled ' + cls), word('span', '', text));
  const back = () => button('link back', 'back', () => open(parent()), parent() ? nameOf(parent()) : S.t.inventory);
  const itemAt = () => Stock.get(arg().replace(/^(item|edit):/, ''));
  function parent() {
    const at = arg(), item = /^(item|edit):/.test(at) && itemAt();
    if (at.startsWith('edit:')) return 'item:' + at.slice(5);
    if (at.startsWith('item:')) return item ? item.cat : '';
    return (at === 'scan' || at === 'add') && shelves().includes(from) ? from : '';
  }
  const nameOf = at => at.startsWith('item:') ? itemAt()?.name || '' : at === 'first' ? S.t.invfirst : shelf(at);
  let from = '';                                               // the shelf from which the cook began to add something
  function begin(page) { from = shelves().includes(arg()) ? arg() : from; if (page === 'add') { form = blank(); } else scan = fresh(); open(page); }
  const ways = () => put(el('div', 'pt-ways'), button('soft primary', 'scan', () => { from = ''; begin('scan'); }, S.t.invscan), button('quiet', 'hand', () => { from = ''; begin('add'); }, S.t.invhand));
  function photo(key, cls = 'photo') {
    const ph = el('span', cls), m = Media['pantry-' + key];
    if (!m?.image) return ph;                                  // a plain panel until there is a photograph
    const img = Object.assign(new Image(), { alt: '', width: 600, height: 800, onerror() { this.remove(); } });
    img.style.objectPosition = m.focus || ''; img.src = m.image; return put(ph, img);
  }

  // ---- the rack ----
  function rack() {
    const all = Stock.all(), cats = shelves();
    const example = Stock.isExample() && put(el('div', 'pt-example'), el('p', '', S.t.invexample), button('link', 'clear', () => {
      Stock.clear(); tellCook('', S.t.invcleared, () => Stock.example()); draw(); atTop();
    }, S.t.invclear));
    const tiles = cats.slice(0, 8).map(key => {
      const items = Stock.inCat(key), many = items.length ? count(items.length) : S.t.invbare, b = button('open', 'cat-' + key, () => open(key), photo(key), el('i', 'pt-board'), el('span', 'tag', shelf(key))), want = needs(items);
      b.setAttribute('aria-label', [shelf(key), many, want].filter(Boolean).join(', '));
      return put(el('li'), put(b, put(el('span', 'pt-count'), el('span', '', many), want && el('b', '', want))));
    });
    const rest = cats.slice(8).map(key => {
      const items = Stock.inCat(key), want = needs(items);
      return put(el('li'), button('line', 'cat-' + key, () => open(key), el('span', '', shelf(key)), put(el('span', 'mist'), [items.length ? count(items.length) : S.t.invbare, want].filter(Boolean).join(', '))));
    });
    const grid = put(el('ul', 'kitchens pt-rack'), tiles), more = put(el('ul', 'lines pt-more'), rest);
    for (const l of [grid, more]) l.setAttribute('role', 'list');
    return [title(S.t.inventory, 'mid'), toldLine(), put(el('div', 'pt-top'), all.length ? put(el('div', 'pt-say'), first(all), example) : empty(), ways()), grid, more, el('p', 'pt-where' + (kept() ? ' mist' : ' pt-lost'), S.t[kept() ? 'invwhere' : 'invlost'])];
  }
  const empty = () => put(el('div', 'pt-say'), el('p', '', S.t.invempty), !told && button('link', 'example', () => { Stock.example(); draw(); }, S.t.invseeex));
  function first(all) {                                         // the whole line opens the list, so it is one large target
    const list = sorted(all.filter(wants)), past = list.filter(i => Stock.state(i).expired), soon = list.filter(i => !Stock.state(i).expired);
    if (!list.length) return el('p', '', S.t.invcalm);
    let n = 0;                                                 // a phone shows two names, so that the photographs start high
    const line = (label, items) => {
      const names = items.slice(0, past.length ? 2 : 3).map((i, at) => el('span', ++n > 2 ? 'pt-third' : '', `${at ? ', ' : ''}${i.name} (${near(Stock.state(i).days).replace(/ /g, '\u00a0')})`));
      return names.length > 0 && put(el('span', 'pt-names' + (n - names.length >= 2 ? ' pt-third' : '')), el('b', '', label + ': '), names);
    };
    return button('pt-first', 'first', () => open('first'), line(start(S.t.invpast), past), line(S.t.invfirst, soon));
  }

  // ---- one shelf ----
  const brands = item => Stock.brands(item).join(', ');
  const cell = (cls, label, ...value) => put(el('div', cls), el('span', 'pt-label', label), put(el('span'), ...value));
  function lasting(item) {
    const l = Stock.lasts(item); return l && l.sure && l.days != null && !Stock.state(item).out ? fill('invabout', long(l.days)) : '';
  }
  function row(item) {
    const s = Stock.state(item), p = nearest(item), until = !s.out && s.days != null ? ahead(s.days) : '', will = lasting(item), used = Stock.used(item), name = word('span', 'pt-name', item.name);
    const state = s.out ? '' : s.expired ? S.t.invpast : s.soon ? S.t[s.opened ? 'invopensoon' : 'invusesoon'] : s.low ? S.t.invlow : '';
    const made = s.out || !p ? '' : p.made ? cell('pt-made', S.t.invmade, date(p.made)) : p.added ? put(el('div', 'pt-made pt-bought'), el('span', '', fill('invboughton', date(p.added)))) : '';
    return put(el('li', 'pt-row' + (s.out ? ' out' : '')),
      put(el('div', 'pt-what'), button('pt-open', 'open-' + item.id, () => open('item:' + item.id), name), brands(item) && word('span', 'mist', brands(item)), state && el('span', 'pt-mark', state)),
      cell('pt-left', S.t.invleft, s.out ? S.t.invout : roughly(Stock.left(item), item.unit, item)), level(item),
      put(el('div', 'pt-pair'), made,
        cell('pt-by' + (s.expired || s.soon ? ' now' : '') + (until ? '' : ' no'), S.t.invuseby, until && by(until))),
      put(el('div', 'pt-pair'), cell('pt-used' + (used ? '' : ' no'), S.t.invused, used ? roughly(used, item.unit, item) : ''), cell('pt-lasts' + (will ? '' : ' no'), S.t.invlasts, will)));
  }
  function list(items) {
    const head = put(el('div', 'pt-head'), ['invproduct', 'invleft', 'invmade', 'invuseby', 'invused', 'invlasts'].map(k => el('span', '', S.t[k]))); head.setAttribute('aria-hidden', 'true');
    const rows = put(el('ul', 'pt-list'), sorted(items).map(row)); rows.setAttribute('role', 'list');
    return [head, rows];
  }
  function shelfPage(key) {
    const items = key === 'first' ? Stock.all().filter(wants) : Stock.inCat(key), want = needs(items);
    const facts = el('p', 'mist', items.length ? [count(items.length), key !== 'first' && want].filter(Boolean).join(', ') : key === 'first' ? S.t.invcalm : S.t.invnone);
    const acts = key !== 'first' && put(el('div', 'pt-ways'), button('soft primary', 'scan', () => begin('scan'), S.t.invscan), button('quiet', 'hand', () => begin('add'), S.t.invhand));
    return [back(), put(el('header', 'pt-cover' + (key === 'first' ? ' plain' : '')), key !== 'first' && photo(key), put(el('div'), title(key === 'first' ? S.t.invfirst : shelf(key)), facts), acts), toldLine(), items.length ? list(items) : ''];
  }

  // ---- one product ----
  function section(name, ...parts) { return put(el('section', 'pt-part'), el('h2', '', name), ...parts); }
  function itemPage() {
    const item = itemAt();
    if (!item) return [button('link back', 'back', () => open(''), S.t.inventory), title(S.t.inventory), toldLine(), el('p', 'mist', S.t.invgone)];
    const s = Stock.state(item), l = Stock.lasts(item) || {}, will = lasting(item), used = Stock.used(item), p = nearest(item);
    const now = put(el('div', 'pt-now'), put(el('p', 'pt-big'), s.out ? S.t.invout : [el('b', '', roughly(Stock.left(item), item.unit, item)), ' ', el('span', '', S.t.remaining)]), level(item));
    const state = s.out ? '' : s.expired ? `${S.t.invpast}, ${near(s.days)}` : s.soon ? `${S.t.invusesoon}, ${near(s.days)}` : s.low ? S.t.invlow : '';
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
    for (const u of item.uses || []) { const key = lately.includes(u) ? u : u.dish, d = dishes.get(key) || { name: dishName(u.dish), qty: 0, at: 0, n: 0, chat: key === u && u.chat }; d.qty += u.qty; d.n++; d.at = Math.max(d.at, +new Date(u.at)); dishes.set(key, d); }
    const uses = section(S.t.invusedin, toldLine('uses'), dishes.size ? put(el('ul', 'lines'), [...dishes.values()].sort((a, b) => b.at - a.at).map(d => put(el('li', 'pt-use'), put(el('div'), word('span', 'pt-dish', d.name), el('span', 'mist', `${d.n > 1 ? `${d.n} ${S.t.times}, ${fill('invlastly', date(d.at))}` : date(d.at)}`)), put(el('div', 'pt-gave'), el('span', '', roughly(d.qty, item.unit, item)), d.chat && putBack(d))))) 
      : el('p', 'mist', S.t.invnouse));
    const acts = put(el('div', 'pt-ways'), button('soft', 'edit', () => { form = correct(item); open('edit:' + item.id); }, S.t.invchange), button('quiet', 'remove', () => {
      const copy = Stock.remove(item.id); tellCook(item.cat, `${item.name}: ${S.t.removed}`, () => Stock.restore(copy)); open(item.cat);
    }, S.t.remove));
    return [back(), put(el('header', 'pt-title'), title(item.name), brands(item) && word('p', 'mist', brands(item))), toldLine(),
      put(el('div', 'pt-item'), put(el('div', 'pt-side'), now, state && put(el('div', 'pt-state'), el('b', '', start(state)), s.soon && s.opened && el('p', 'mist', S.t.invopened)), facts, why, acts), put(el('div'), packs, uses))];
  }
  // "Used up" was eaten, "Thrown away" was not, so only the first counts for how long things last. Undo brings back all that was ended on this page.
  function ends(item, p, key, label, says) {
    return button('link', key + p.id, () => {
      const before = told?.at === arg() && told.ended ? told : null, what = [...(before?.ended || []), `${amount(p.left, item.unit, item)} ${S.t[says]}`], was = says === 'invout' ? Stock.finish(item.id, p.id) : Stock.discard(item.id, p.id);
      if (!was) return draw();
      tellCook(arg(), `${item.name}: ${what.join(', ')}.`, () => { Stock.putBack(was); before?.undo(); }); told.ended = what; told.by = 'packs'; draw(); atTold();
    }, S.t[label]);
  }
  function putBack(d) {                                         // the whole dish: it was not cooked, so nothing of it was used
    const b = button('link', 'back-' + d.chat, () => { Stock.undo(d.chat); tellCook(arg(), `${d.name}: ${S.t.invputback}`); told.by = 'uses'; draw(); atTold(); }, S.t.invback);
    b.setAttribute('aria-label', `${S.t.invback}: ${d.name}, ${date(d.at)}`); return b;
  }
  const dishName = id => (S.items || []).find(r => r.id === id)?.name || Records.recipes().find(r => r.id === id)?.name || String(id || '');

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
    const n = scan.pics.length, hand = () => button('link', 'hand', () => { form = blank(); form.pics = scan.pics; scan = fresh(); open('add'); }, S.t.invhand);
    const top = [back(), title(S.t.invscan)];
    if (scan.reading) {
      const says = put(el('div', 'pt-steps'), el('h2', '', S.t.invreading), el('p', 'mist', S.t.invwait), hand()); says.firstChild.setAttribute('role', 'status');
      return [...top, put(el('div', 'pt-scan reading'), pictures(scan.pics), says)];
    }
    const seen = !lost && n < SHOTS, frame = seen && put(el('div', 'pt-frame'), video);
    const says = put(el('div', 'pt-steps'), el('h2', '', lost && !n ? S.t.invphoto : S.t[['invfront', 'invdates', 'invthird', 'invthree'][n]]), (lost || !n) && el('p', 'mist', lost ? S.t.invnocam : S.t.invhold), scan.wrong && el('p', 'pt-wrong', S.t[scan.wrong]),
      put(el('div', 'pt-acts'), n > 0 && button('soft' + (n > 1 || lost ? ' primary' : ''), 'read', read, S.t.invread), seen && button('soft' + (n > 1 ? '' : ' primary'), 'take', take, S.t.invtake), lost && !n && chooser('soft primary')), put(el('div', 'pt-acts'), !(lost && !n) && n < SHOTS && chooser('link'), hand()), pictures(scan.pics, true));
    return [...top, put(el('div', 'pt-scan' + (frame ? '' : ' blind')), frame, says)];
  }
  async function read() {
    const mine = scan; mine.reading = true; draw(); atTop(); document.querySelector('main').scrollTop = 0;
    let out = null;
    try { out = await api('/api/inventory/scan', { wait: 60000, json: { images: mine.pics, lang: S.lang } }); } catch (_) {}      // no key, no credits, no network: by hand
    if (mine !== scan || !here() || arg() !== 'scan') return;
    form = blank(); form.pics = mine.pics;
    const got = out && ['name', 'brand', 'size', 'made', 'expires'].some(k => out[k]);
    form.note = !out ? 'invnoread' : got ? 'invcheckit' : 'invnothing';
    if (got) {
      const text = v => String(v ?? '').slice(0, 80), day = v => /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(dayOf(v)) ? v : '';
      const big = out.size >= 1000 && ['g', 'ml'].includes(out.unit), size = Number(out.size) > 0 ? Number(out.size) : '';
      Object.assign(form, { name: text(out.name), brand: text(out.brand), cat: shelves().includes(out.cat) ? out.cat : form.cat, unit: big ? { g: 'kg', ml: 'litre' }[out.unit] : ['g', 'ml', 'pc', 'bunch'].includes(out.unit) ? out.unit : 'g',
        size: size === '' ? '' : String(big ? size / 1000 : size), made: day(out.made), expires: day(out.expires) });
      form.unsure = new Set([...(Array.isArray(out.unsure) ? out.unsure : []), ...['name', 'size', 'expires'].filter(k => !form[k])]);
    }
    scan = fresh(); open('add');
  }

  // ---- the form: from a label, by hand, or to correct. What is typed lives in `form`, so the page can be made again in another language ----
  const UNITS = { g: ['g', 1], kg: ['g', 1000], ml: ['ml', 1], litre: ['ml', 1000], pc: ['pc', 1], bunch: ['bunch', 1] };
  const blank = () => ({ name: '', brand: '', cat: shelves().includes(from) ? from : 'masala', unit: 'g', size: '', made: '', expires: '', unsure: new Set(), wrong: {}, asked: {}, pics: [], note: '' });
  let form = null, ids = 0;
  function correct(item) {
    const packs = full(item).length ? full(item) : item.packs.slice(-1);
    return { ...blank(), id: item.id, name: item.name, cat: item.cat, kind: item.unit, touched: new Set(), packs: packs.map(p => {
      const big = item.unit !== 'pc' && (p.left >= 1000 || p.size >= 5000), as = n => String(big ? +(n / 1000).toFixed(3) : +Number(n).toFixed(1));       // both amounts in one unit
      return { id: p.id, pack: amount(p.size, item.unit, item), size: as(p.size), left: as(p.left), gone: Number(as(p.size - p.left)), unit: big ? { g: 'kg', ml: 'litre' }[item.unit] : item.unit === 'pc' ? Stock.piece(item) : item.unit,
        brand: p.brand || '', made: p.made || '', expires: p.expires || '', wrong: {}, asked: {}, unsure: new Set(), touched: new Set() };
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
    if (d.packs) d.packs.forEach((p, i) => put(f, put(el('fieldset', 'pt-one'), several && el('legend', 'mist', `${number(i + 1)}. ${p.pack}`), several && brand(p, p.id), sizes(p, p.id, d.kind), dates(p, p.id))));
    else put(f, sizes(d, ''), dates(d, ''));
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
      const same = qty > 0 ? has : null, more = i => fill('invaddto', i.name, u === 'bunch' ? `${number(qty)} ${S.t[qty === 1 ? 'invbunch' : 'invbunches']}` : amount(qty, u));
      const line = !name ? '' : has ? `${has.name}: ${roughly(Stock.left(has), has.unit, has)} ${S.t.remaining}` : S.t.invnew;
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
    return [back(), title(d.id ? fill('invchangeit', itemAt().name) : scanned && d.note === 'invcheckit' ? S.t.invcheck : S.t.invhand), d.note && head,
      put(el('div', 'pt-check' + (scanned ? '' : ' alone')), scanned && put(el('div', 'pt-label-side'), pictures(d.pics), button('link', 'retake', () => begin('scan'), S.t.invretake)), f)];
  }
  function add(d, where) {
    const { unit: u, qty } = inUnit(d), sample = Stock.match({ name: d.name, cat: d.cat, unit: u, size: qty })?.item;
    if (sample?.sample) { Stock.remove(sample.id); where = { separate: true }; }                             // one's own takes the place of the example, with its own name and unit
    const { item, isNew } = Stock.add({ name: d.name.trim(), brand: d.brand.trim(), cat: d.cat, unit: u, size: qty, made: d.made, expires: d.expires, ...where });
    tellCook('item:' + item.id, S.t[isNew ? 'invisnew' : 'invismore'], null, { key: 'invnext', act: () => begin('scan') });
    form = null; open('item:' + item.id);
  }
  function keep(d) {
    // Only what was changed here is sent: a dish may have been cooked in another window since this page was opened.
    const some = (o, keys, value) => Object.fromEntries(keys.filter(k => o.touched.has(k)).map(k => [k, value(k)])), mine = some(d, ['name', 'cat'], k => d[k].trim());
    if (Object.keys(mine).length) Stock.change(d.id, mine);
    for (const p of d.packs) {
      if (p.touched.has('unit')) { p.touched.add('size'); if (p.left !== p.size) p.touched.add('left'); }
      const patch = some(p, ['brand', 'size', 'left', 'made', 'expires'], k => k === 'size' || k === 'left' ? inUnit(p, k).qty : p[k].trim());
      if (Object.keys(patch).length) Stock.changePack(d.id, p.id, patch);
    }
    tellCook('item:' + d.id, S.t.invsaved); form = null; open('item:' + d.id);
  }

  // ---- when to draw ----
  // Whoever opens the inventory for the first time, and has nothing in it, finds the example kitchen. One that was cleared stays empty.
  let met = false;
  const PAGES = { '': rack, scan: scanPage, add: formPage };
  function draw() {
    if (!here() || !S.t.inventory) return camera();
    if (!met) { met = true; Stock.begin(); }
    const at = arg(), page = PAGES[at] || (at.startsWith('item:') ? itemPage : at.startsWith('edit:') ? formPage : at === 'first' || shelves().includes(at) ? () => shelfPage(at) : rack);
    const was = document.activeElement, inside = box.contains(was), key = inside && was.dataset.key, name = inside && was.tagName === 'H1';
    const [a, b] = key && was.type === 'text' ? [was.selectionStart, was.selectionEnd] : [];
    box.dataset.page = at.split(':')[0] || 'rack';
    box.replaceChildren(...page().flat(2).filter(Boolean));
    const now = key && box.querySelector(`[data-key="${CSS.escape(key)}"]`);
    if (name) atTop(); else if (now) { now.focus({ preventScroll: true }); if (a != null) now.setSelectionRange(a, b); }
    camera();
  }
  for (const e of ['c-screen', 'c-language']) addEventListener(e, draw);
  addEventListener('c-view', () => { if (told && !(here() && told.at === arg())) told = null; lost = false; draw(); });
  addEventListener('c-stock', () => { if (!/^(add|edit:|scan)/.test(arg())) draw(); });                  // a form is never changed under somebody who is writing
  addEventListener('c-stock-kept', () => { if (!/^(add|edit:|scan)/.test(arg())) draw(); });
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
    slot.hidden = !got.length && !last.late; if (slot.hidden) return;
    if (last.late) return slot.replaceChildren(el('p', 'mist', S.t.invlater));
    if (last.back) return slot.replaceChildren(el('p', 'mist', S.t.invputback));
    const names = got.slice(0, most).map(({ item, qty, past }) => `${item.name} ${roughly(qty, item.unit, item)}`.replace(/ (?=\S+$)/, '\u00a0') + (past ? ` (${S.t.invpastits})` : '')), rest = got.length - names.length;
    const says = `${S.t[last.sample ? 'invtakenex' : 'invtaken']}: ${names.join(', ')}`, lost = !kept() && el('span', 'pt-lost', ' ' + S.t.invlost);
    // The line itself opens the rest, so that nothing more stands between the stove and the stars
    const text = rest > 0 ? button('pt-all mist', 'rest', () => { last.all = true; line(); slot.querySelector('[data-key=taken]').focus({ preventScroll: true }); }, says + ', ', el('u', '', fill('invandmore', number(rest))), lost) : put(el('p', 'mist'), says, lost);
    slot.replaceChildren(text, button('link', 'taken', () => { Stock.undo(last.chat); last.back = true; line(); $('again').focus({ preventScroll: true }); }, S.t.undo));
  }
  for (const e of ['c-step', 'c-screen', 'c-language']) addEventListener(e, finished);
  return { draw };
})();
