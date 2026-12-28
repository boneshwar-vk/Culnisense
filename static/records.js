// Numbers, dates and amounts in the cook's language, the same way on every page. The digits are always 0 to 9, as on a pack.
const Local = (() => {
  // Chrome has no Odia, and for Punjabi only "M12 28". So these two are written out here; the words are those of the Unicode tables.
  const OWN = {
    pa: { months: 'ਜਨਵਰੀ ਫ਼ਰਵਰੀ ਮਾਰਚ ਅਪ੍ਰੈਲ ਮਈ ਜੂਨ ਜੁਲਾਈ ਅਗਸਤ ਸਤੰਬਰ ਅਕਤੂਬਰ ਨਵੰਬਰ ਦਸੰਬਰ', on: (d, m, y) => `${d} ${m}${y && ' ' + y}`, near: { '-1': 'ਬੀਤਿਆ ਕੱਲ੍ਹ', 0: 'ਅੱਜ', 1: 'ਭਲਕੇ' }, ago: n => `${n} ਪਹਿਲਾਂ`, ahead: n => `${n} ਵਿੱਚ`,
      day1: ['ਦਿਨ', 'ਦਿਨ', 'ਦਿਨਾਂ'], week1: ['ਹਫ਼ਤਾ', 'ਹਫ਼ਤੇ', 'ਹਫ਼ਤਿਆਂ'], month1: ['ਮਹੀਨਾ', 'ਮਹੀਨੇ', 'ਮਹੀਨਿਆਂ'], year1: ['ਸਾਲ', 'ਸਾਲ', 'ਸਾਲਾਂ'] },
    od: { months: 'ଜାନୁଆରୀ ଫେବୃଆରୀ ମାର୍ଚ୍ଚ ଅପ୍ରେଲ ମଇ ଜୁନ ଜୁଲାଇ ଅଗଷ୍ଟ ସେପ୍ଟେମ୍ବର ଅକ୍ଟୋବର ନଭେମ୍ବର ଡିସେମ୍ବର', on: (d, m, y) => `${m} ${d}${y && ', ' + y}`, near: { '-1': 'ଗତକାଲି', 0: 'ଆଜି', 1: 'ଆସନ୍ତାକାଲି' }, ago: n => `${n} ପୂର୍ବେ`, ahead: n => `${n}ରେ`,
      day1: ['ଦିନ'], week1: ['ସପ୍ତାହ'], month1: ['ମାସ'], year1: ['ବର୍ଷ'] }
  };
  const tag = () => S.lang.replace('od-', 'or-') + '-u-nu-latn', own = () => OWN[S.lang.slice(0, 2)];      // browsers know Odia as "or"
  const number = n => new Intl.NumberFormat(own() ? 'en-IN' : tag(), { maximumFractionDigits: 2 }).format(n);
  // Amounts have the same short word here as in the forms and the recipes. The browser's own are "ग्रा॰" and, in Bengali, "mL".
  const AMOUNTS = { gram: 'invg', kilogram: 'invkg', milliliter: 'invml', liter: 'invlitre' };
  function unit(n, name, how = 'long') {                      // 250 g, 2 litres, 3 days
    const o = own(), said = S.lang !== 'en-IN' && S.t?.[AMOUNTS[name]], word = said ? [said] : o && o[name + '1'];
    return word ? `${number(n)} ${(n !== 1 && word[1]) || word[0]}` : new Intl.NumberFormat(tag(), { style: 'unit', unit: name, unitDisplay: how, maximumFractionDigits: 2 }).format(n);
  }
  function near(n, name = 'day') {                            // today, tomorrow, in 3 days, 2 months ago
    const o = own(), many = Math.abs(n), word = o && o[name + '1'];
    if (!o) return new Intl.RelativeTimeFormat(tag(), { numeric: 'auto' }).format(n, name);
    return (name === 'day' && o.near[n]) || (n < 0 ? o.ago(unit(many, name)) : o.ahead(`${number(many)} ${(many !== 1 && word[2]) || word[1] || word[0]}`));
  }
  function date(d, style = { day: 'numeric', month: 'short' }) {
    const o = own(); if (!o) return new Intl.DateTimeFormat(tag(), style).format(d);
    const day = style.day && o.on(d.getDate(), o.months.split(' ')[d.getMonth()], style.year ? d.getFullYear() : '');
    return [style.weekday && S.t['day' + d.getDay()], day].filter(Boolean).join(', ');
  }
  const clock = d => own() ? `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}` : new Intl.DateTimeFormat(tag(), { hour: 'numeric', minute: '2-digit' }).format(d);
  // A line that stays in English where it is kept, such as the name of a product, as this language says it
  const line = text => (S.t.names || {})[text] || text;
  return { tag, number, unit, near, date, clock, line };
})();

// Everything the app remembers for the cook: chats, saved dishes, own recipes, searches, the plan, the name. Kept only in this browser.
// If the browser refuses to store things, they stay in memory and the app works the same until the page is closed.
const Records = (() => {
  const KEYS = { chats: [], saved: [], videos: {}, name: '', plan: null, recipes: [], searches: [] };
  const CHATS = 40, LINES = 200, WAITING = 6, HALF_DAY = 12 * 3600e3, SEARCHES = 12;
  const cache = {};
  let current = null, waiting = [], dropped = null;

  const words = (s, n) => Array.from(String(s == null ? '' : s)).slice(0, n).join('');
  const whole = n => Math.max(0, Math.round(Number(n)) || 0);
  const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const newest = list => list.sort((a, b) => b.updated - a.updated);
  const unique = list => list.filter((x, i) => list.findIndex(y => y.id === x.id) === i);
  const same = (a, b) => a.toLowerCase() === b.toLowerCase(), term = s => words(String(s == null ? '' : s).normalize('NFC').replace(/\s+/g, ' ').trim(), 60);
  const cleanLine = l => ({ who: l.who === 'you' ? 'you' : 'app', text: words(l.text, 600), at: whole(l.at) });
  const cleanChat = c => ({ v: 1, id: String(c.id), dish: words(c.dish, 200), name: words(c.name, 200), lang: words(c.lang || 'en-IN', 12),
    at: whole(c.at), updated: whole(c.updated || c.at), step: whole(c.step), steps: whole(c.steps), started: !!c.started, done: !!c.done,
    lines: (Array.isArray(c.lines) ? c.lines : []).filter(l => isObj(l) && l.text).map(cleanLine).slice(-LINES) });
  // What is in storage may be damaged, or written by another version: keep what makes sense, and never throw.
  const clean = {
    chats: v => newest(unique((Array.isArray(v) ? v : []).filter(c => isObj(c) && c.id && c.dish).map(cleanChat))).slice(0, CHATS),
    saved: v => [...new Set((Array.isArray(v) ? v : []).filter(id => typeof id === 'string' && id))],
    videos: v => Object.fromEntries(Object.entries(isObj(v) ? v : {}).filter(([, l]) => Array.isArray(l))
      .map(([dish, l]) => [dish, unique(l.filter(x => isObj(x) && x.id).map(x => ({ id: String(x.id), title: words(x.title, 200) })))])),
    name: v => typeof v === 'string' ? words(v.trim(), 60) : '',
    plan: v => isObj(v) && typeof v.key === 'string' && /^\d{4}-\d\d-\d\d$/.test(v.from) ? { key: v.key, from: v.from } : null,
    recipes: v => unique((Array.isArray(v) ? v : []).filter(r => isObj(r) && r.id && r.name)),
    searches: v => (Array.isArray(v) ? v : []).filter(s => typeof s === 'string').map(term).filter((s, i, all) => s && all.findIndex(x => same(x, s)) === i).slice(0, SEARCHES)
  };

  function read(key) {
    if (key in cache) return cache[key];
    let v = KEYS[key];
    try { const kept = localStorage.getItem('culnisense-' + key); if (kept) v = JSON.parse(kept); } catch (_) {}
    return cache[key] = clean[key](v);
  }
  const store = (key, v) => localStorage.setItem('culnisense-' + key, JSON.stringify(v));
  const full = e => e && (/quota/i.test(e.name) || e.code === 22 || e.code === 1014);
  function write(key, value) {
    cache[key] = value;
    const chats = read('chats').slice();
    for (;;) {
      try {
        store(key, key === 'chats' ? chats : value);
        cache.chats = chats;
        break;
      } catch (e) {
        // No room: the oldest chat goes, but never the one that is running. If nothing helps, memory still has everything.
        const old = full(e) ? chats.findLastIndex(c => c !== current) : -1;
        if (old < 0) break;
        chats.splice(old, 1);
        if (key !== 'chats') try { store('chats', chats); } catch (_) {}
      }
    }
    changed(key);
  }
  const changed = key => window.dispatchEvent(new CustomEvent('c-record', { detail: key }));

  // A chat is worth keeping once the cook has said something or has started to cook.
  function keep() {
    if (!current.started && !current.lines.some(l => l.who === 'you')) return changed('chats');
    current.updated = Date.now();
    write('chats', newest([current, ...read('chats').filter(c => c.id !== current.id)]).slice(0, CHATS));
  }
  const add = (chat, lines) => { chat.lines = [...chat.lines, ...lines].slice(-LINES); };

  window.addEventListener('storage', e => {                 // another tab of the app changed something
    const key = e.key === null ? null : Object.keys(KEYS).find(k => e.key === 'culnisense-' + k);
    if (key === undefined) return;
    for (const k of key ? [key] : Object.keys(KEYS)) delete cache[k];
    if (current && (!key || key === 'chats')) cache.chats = read('chats').map(c => c.id === current.id ? current : c);
    changed(key);
  });

  // Own recipes are not in the list of dishes, so their names are asked for once in each language. Until then, or offline, they stay as they were made.
  const ownNames = {}, asked = new Set();
  async function nameOwn() {
    const lang = S.lang, ids = read('recipes').map(r => r.id).filter(id => /^custom-/.test(id) && !asked.has(lang + id)).slice(0, 40);
    if (lang === 'en-IN' || !S.items?.length || !ids.length) return;
    ids.forEach(id => asked.add(lang + id));
    try { for (const r of await api(`/api/recipes?lang=${lang}&own=${ids.join()}`)) ownNames[lang + r.id] = r.name; } catch (_) { return ids.forEach(id => asked.delete(lang + id)); }
    if (lang === S.lang) dispatchEvent(new CustomEvent('c-items'));
  }
  window.addEventListener('c-language', nameOwn);
  window.addEventListener('c-record', e => { if (e.detail === 'recipes') nameOwn(); });
  window.addEventListener('c-screen', () => { const r = S.recipe; if (r && /^custom-/.test(r.id)) ownNames[S.lang + r.id] = r.name; });

  return {
    get current() { return current; },
    begin({ dish, name, lang, steps }) {
      if (current) this.close();
      if (dropped) { waiting = []; dropped = null; }          // what was said about a removed dish is not about this one
      const at = Date.now();
      current = cleanChat({ id: at.toString(36) + Math.random().toString(36).slice(2, 8), dish, name, lang, at, steps, lines: waiting });
      waiting = []; keep();
      return current;
    },
    open(id) {
      const chat = this.get(id);
      if (!chat || chat === current) return chat;
      current = chat; dropped = null;
      const asked = waiting.findIndex(l => l.who === 'you'), more = asked < 0 ? [] : waiting.slice(asked);     // not the greeting
      waiting = [];
      if (more.length) { add(chat, more); keep(); } else changed('chats');
      return chat;
    },
    line(who, text) {
      text = words(text, 600).trim();
      if (!text) return;
      const l = cleanLine({ who, text, at: Date.now() });
      if (current) { add(current, [l]); keep(); } else { waiting = [...waiting, l].slice(-WAITING); changed('chats'); }
    },
    // A chat removed while its dish is cooking still follows the cook, so that Undo brings it back up to date.
    step(n) { const c = current || dropped; if (c) { c.step = whole(n); c.started = true; c.done = false; if (current) keep(); } },
    finish() { const c = current || dropped; if (c) { c.started = c.done = true; if (c.steps) c.step = c.steps - 1; if (current) keep(); } },
    close() { current = null; waiting = []; dropped = null; changed('chats'); },

    all: () => read('chats').slice(),
    get: id => (current && current.id === id ? current : read('chats').find(c => c.id === id)) || null,
    remove(id) {
      const chat = this.get(id);
      if (!chat) return null;
      if (chat === current) { dropped = chat; current = null; waiting = []; }     // so that Undo can go on with it
      write('chats', read('chats').filter(c => c.id !== id));
      return chat;
    },
    restore(chat) {
      if (!isObj(chat) || !chat.id || !chat.dish) return;
      if (chat === dropped && !current) { current = chat; add(chat, waiting); waiting = []; }
      dropped = null;
      const back = chat === current ? chat : cleanChat(chat);
      write('chats', newest([back, ...read('chats').filter(c => c.id !== back.id)]).slice(0, CHATS));
    },
    canContinue: chat => !!chat && chat.started && !chat.done && Date.now() - chat.updated < HALF_DAY,

    saved: () => read('saved').slice(),
    isSaved: id => read('saved').includes(id),
    toggleSave(id) {
      const had = this.isSaved(id);
      write('saved', had ? read('saved').filter(x => x !== id) : [id, ...read('saved')]);
      return !had;
    },
    videos: dish => (Object.hasOwn(read('videos'), dish) ? read('videos')[dish] : []).slice(),
    addVideo(dish, { id, title }) {
      write('videos', clean.videos({ ...read('videos'), [dish]: [...this.videos(dish).filter(v => v.id !== id), { id, title }] }));
    },
    removeVideo(dish, id) { write('videos', { ...read('videos'), [dish]: this.videos(dish).filter(v => v.id !== id) }); },
    name: () => read('name'),
    setName(s) { write('name', clean.name(String(s == null ? '' : s))); },
    plan: () => read('plan'),
    setPlan(plan) { write('plan', clean.plan(plan)); },
    recipes: () => read('recipes').slice(),
    // What a dish is called now, in the language of the page. An old chat only keeps the name it was made with when the dish is gone.
    dishName(id, other) {
      const own = read('recipes').find(r => r.id === id);
      return (S.items || []).find(r => r.id === id)?.name || (S.recipe && S.recipe.id === id && S.recipe.name) || ownNames[S.lang + id] || (S.lang === 'en-IN' && own?.name) || other || own?.name || '';
    },
    keepRecipe(body) { if (isObj(body) && body.id && body.name) write('recipes', [body, ...read('recipes').filter(r => r.id !== body.id)]); },
    dropRecipe(id) { write('recipes', read('recipes').filter(r => r.id !== id)); },
    // What was searched for, the newest first. instead: what the same search was called a moment ago, before more was typed.
    searches: () => read('searches').slice(),
    addSearch(text, instead) {
      const now = clean.searches([text, ...read('searches').filter(s => !instead || !same(s, instead))]);
      if (term(text) && now.join('\n') !== read('searches').join('\n')) write('searches', now);
    },
    dropSearch(text) { write('searches', read('searches').filter(s => !same(s, String(text)))); },
    clearSearches() { write('searches', []); },
    clear() {
      current = dropped = null; waiting = [];
      for (const key in KEYS) {
        cache[key] = clean[key](KEYS[key]);
        try { localStorage.removeItem('culnisense-' + key); } catch (_) {}
      }
      changed(null);
    }
  };
})();
