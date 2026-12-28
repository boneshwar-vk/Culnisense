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
