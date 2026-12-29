// Going through the app by voice. What was meant is worked out on the server (app/places.py); here it is done, and said in a few words.
// It opens the same pages as a tap does, so the cupboard swings its doors, and Back leads the same way.
const Steer = (() => {
  const main = document.querySelector('main'), still = matchMedia('(prefers-reduced-motion: reduce)');
  const DOORS = 1150;                                              // how long the doors take until the cupboard stands open
  const seen = s => [...document.querySelectorAll(s)].find(e => e.offsetParent && !e.closest('[inert]')), reels = () => document.querySelector('.x-reels[open]');
  let turn = 0;

  // Where the cook is, for the server: "rice" is a shelf in front of the inventory, and a list of dishes on the other pages.
  function page() {
    if (S.screen === 'cooking') return S.finished ? 'done' : S.paused ? 'cooking:held' : $('askbox').hidden ? 'cooking' : 'cooking:unsure';
    if (S.screen !== 'home') return S.screen === 'add' ? 'add' : 'dish';
    const over = Way.overs().at(-1), arg = ['inventory', 'group', 'plan'].includes(S.view) && S.arg;
    return S.view + (over ? over.reel ? ':reel' : ':pin' : arg ? ':' + arg.split(':')[0] : '');
  }

  // ---- what is said when a page is open: "Milk products opened." It comes after the page, and nothing waits for it ----
  const opened = x => S.t.sayopened.replace('{x}', () => x);
  function words(place) {
    const [name, arg = ''] = place.split(':');
    if (arg === 'first') return [Pantry.say(arg).replace(/[\s.।]*$/, '.'), Pantry.alerts('', 4)].join(' ').trim();      // that is a question: what has to be used first?
    if (arg === 'item') return Pantry.tell(place.slice(15), '');                       // how much is left, when it was bought, and how long it is good
    if (name === 'inventory') return [opened(Pantry.name(place.slice(10))), ['add', 'scan', 'edit'].includes(arg) ? '' : Pantry.alerts(arg, 2)].join(' ').trim();
    if (['home', 'browse', 'new'].includes(name)) return S.t.what;
    return opened(name === 'group' ? Home.label(arg) : S.t[name === 'plan' ? arg : name] || '');
  }

  // ---- what is half written, or photographed, is not thrown away by a word that was perhaps misheard: the first time the app only says so ----
  let typed = false, asked = 0;
  addEventListener('input', e => { if (e.target.closest('.pt-form, .rev-form') && !['radio', 'checkbox'].includes(e.target.type)) typed = true; }, true);
  for (const e of ['c-view', 'c-screen']) addEventListener(e, () => { typed = false; asked = 0; });
  const unsaved = () => S.screen === 'home' && seen('.pt-pics img') || typed && [...document.querySelectorAll('.pt-form input, .rev-form :is(textarea, input:not([type=radio]))')].some(i => i.offsetParent && i.value.trim());
  function sure() {
    if (!unsaved() || Date.now() - asked < 15000) { if ($('notice').textContent === S.t.unsaved) notice(''); return true; }
    asked = Date.now(); notice(S.t.unsaved); say(S.t.unsaved, { interrupt: true }); return false;
  }

  // ---- buttons of the page ----
  const press = s => { const b = seen(s); if (b && !b.disabled) b.click(); return !!b; };
  const told = (s, wait) => setTimeout(() => { const at = seen(s); if (at) say(at.textContent, { interrupt: true }); }, wait);
  const ACTS = {
    take() { if (press('.pt-scan [data-key=take]')) told('.pt-steps h2', 1200); },
    read() { if (press('.pt-scan [data-key=read]')) addEventListener('c-view', () => S.arg === 'add' && told('#v-inventory > p', 100), { once: true }); },
    save() {
      if (press('.pt-form [data-key=send]')) return void setTimeout(() => { const wrong = seen('.pt-form [aria-invalid]'), at = wrong ? $(wrong.getAttribute('aria-describedby')) : seen('.pt-told p'); if (at) say(at.textContent, { interrupt: true }); }, 200);
      const b = S.screen === 'confirm' ? $('savedish') : seen('.x-reels[open] [data-save], .x-pin [data-save]');
      if (b && b.getAttribute('aria-pressed') !== 'true') { b.click(); sayKey('saved', { interrupt: true }); }
    }
  };
  function start(what) {                                           // the page of home that has a button for it: one dish, or the one that was left half cooked
    const there = what === 'resume' ? S.view === 'browse' && press('#v-browse [data-key=resume]') : press('.x-reels[open] .x-acts .primary') || reels() || press('.x-pin .x-acts .primary') || press('#v-group [data-key=cookthis]');
    if (!there && !S.opening && (what === 'start' || S.view !== 'inventory')) sayKey('say', { interrupt: true });      // start what? They are asked for the name of a dish
  }
  const next = what => reels() ? open(what === 'next' ? 'down' : 'up') : what === 'previous' ? open('back') : S.screen === 'home' && S.view !== 'inventory' && !Way.overs().length ? start('start') : undefined;       // no dish yet: which one?

  // ---- any button of the page, by its name. What cannot be taken back is asked about first ----
  const RISKY = /^(remove|clear|bin-|end-|gone)/;
  function called(e) {
    const text = e.tagName === 'INPUT' ? e.closest('label')?.innerText || e.labels?.[0]?.innerText || '' : e.innerText;
    return (text.split('\n').map(x => x.trim()).find(x => /\p{L}/u.test(x)) || e.getAttribute('aria-label') || '').replace(/\s*\(\d+\)$/, '').slice(0, 60);
  }
  function buttons() {
    if (S.screen === 'cooking' && !S.finished) return [];
    const names = new Set(), over = reels() || document;
    return [...over.querySelectorAll('button, [role=option], input[type=checkbox], input[type=radio]')].filter(e => {
      if (e.disabled || e.closest('#hearbar, .top, [inert], #trace') || !e.checkVisibility?.({ visibilityProperty: true, opacityProperty: true })) return false;
      const n = called(e); return n && !names.has(n) && names.add(n);
    }).slice(0, 60).map(e => ({ e, name: called(e) }));
  }
  let waits = null;
  function push({ e, name } = {}, yes) {
    if (!e?.isConnected) return; const key = e.dataset.key || '', t = S.t;
    if (!yes && (RISKY.test(key) || [t.remove, t.signout].some(w => w && name.startsWith(w)))) { waits = { e, name, until: Date.now() + 20000 }; return void say(t.saysure.replace('{x}', () => name), { interrupt: true }); }
    const at = [S.screen, S.view, S.arg].join(), mine = ++turn; waits = null; Voice.stop(); S.called = Date.now(); e.click();
    setTimeout(() => { if (mine !== turn || S.opening || S.loud || Voice.capturing && S.mic === 'hearing') return; say(yes || at === [S.screen, S.view, S.arg].join() ? t.saydone : S.screen === 'home' ? words(S.view + (S.arg ? ':' + S.arg : '')) : t.saydone, { interrupt: true, still: () => mine === turn }); }, 500);
  }
  // The answer to that question. It is read from the words themselves and never from what the model makes of them: only a clear yes deletes.
  // True: it was an answer. Anything else that is said drops the question.
  function answer(said) {
    const w = waits; waits = null; if (!w || Date.now() > w.until) return false;
    const a = Barge.answer(said, w.name); if (a === 'yes') push(w, true); return !!a;
  }

  // The model cannot see the kitchen, so what is asked about a product is answered from the app's own list, whatever the model made of it.
  // Away from the inventory only words that can mean nothing else count: "when do I add the milk" is about a dish.
  // Said in the kitchen about what goes into the pan or on the list for a dish, and not about what stands in the cupboard
  const RECIPE = /\b(add|need|needs|put|pour|cook|make|dish|recipe|instead|enough|for|cup|cups|spoon|spoons|goes)\b|बना|डाल|चाहिए|लगेग|बनव|लाग|பண்ண|செய்ய|சமை|போட|சேர்|வேண|தேவை|చేయ|వేయ|కావాలి|వండ|ಮಾಡ|ಹಾಕ|ಬೇಕ|ഉണ്ടാക്ക|ഇട|ചേർ|വേണ|বানা|রান্না|দেব|লাগ|બનાવ|નાખ|જોઈ|ਬਣਾ|ਪਾਉ|ਪਾਵਾਂ|ਚਾਹੀਦ|ବନା|ପକା|ଦରକାର/i;
  const EXPIRY = /expir|\bbought\b|एक्सपा|मियाद|காலாவதி|எக்ஸ்ப|గడువు|ఎక్స్|ಅವಧಿ|ಎಕ್ಸ್|കാലാവധി|എക്സ്|মেয়াদ|মেয়াদ|এক্সপা|એક્સપા|મુદત|ਐਕਸ|ਮਿਆਦ|ଏକ୍ସ|ମିଆଦ/i;
  function meant(out) {
    if (!['question', 'open', 'press', 'choose'].includes(out.intent)) return out;
    const said = out.heard, inside = S.view === 'inventory', shelf = out.intent === 'open' && /^inventory/.test(out.place);
    const kind = EXPIRY.test(said) ? 'dates' : inside || shelf || !RECIPE.test(said) ? Pantry.about(said) : '';
    if (kind || shelf) Stock.begin();                                        // the first question can come before the inventory was ever opened
    if (out.intent === 'question' && out.reply && RECIPE.test(said)) return out;      // what to cook from it: the model has the list too
    if (kind && (out.intent !== 'choose' || kind === 'dates')) {
      let { items, none } = Stock.asked(said, '');
      if (!items.length && out.item) { const by = Stock.asked(out.item, ''); if (by.items.length) return { ...out, asks: said, named: by.items[0].id }; }      // a word the app does not know, but the model does: "బియ్యం"
      if (items.length || none.length || (out.intent !== 'open' && inside && !out.reply)) return { ...out, intent: 'open', place: shelf && out.place !== 'inventory:first' ? out.place : 'inventory', asks: said };
    }
    // "open the milk", in front of the closed cupboard: the milk, and not only its shelf
    const cat = shelf && S.t['cat' + out.place.slice(10)], named = !!cat && said.toLowerCase().includes(cat.toLowerCase());      // "பால் பொருட்கள்" is the shelf, though "பால்" is the milk
    const one = shelf && !kind && !named && !Barge.asks(said) && !/product|shelf|items|things/i.test(said) ? Stock.asked(said, '').items : [];
    if (one.length === 1 && out.place !== 'inventory:first') return { ...out, place: 'inventory', asks: said };
    if (out.asks && out.reply && !named) return { ...out, asks: said, spoken: out.reply };
    return shelf && (!out.asks || named) && out.place !== 'inventory:first' && Barge.asks(said) ? { ...out, asks: '?' } : { ...out, asks: out.asks ? said : '' };      // "what is in the fruits shelf": the shelf was named, and no product
  }

  // asks: the words themselves, when somebody asked about their kitchen: "how much curd is left" opens the curd, and not only its shelf
  async function open(place, ready, said = 0, asks = '', named = '', spoken = '') {
    const mine = ++turn; let answer = '';
    if (place === 'down' || place === 'up') {
      if (reels()) return void press(place === 'down' ? '.x-reels .x-down' : '.x-reels .x-up');
      const box = [$('words'), main].find(b => b.offsetParent && b.scrollHeight > b.clientHeight + 12) || main;
      return box.scrollBy({ top: (place === 'down' ? .75 : -.75) * box.clientHeight, behavior: still.matches ? 'auto' : 'smooth' });
    }
    if (ACTS[place]) return ACTS[place]();
    const d = document.body.dataset, lid = !$('talk').hidden || (d.size === 'phone' && (d.left === 'open' || d.right === 'open')) || (innerWidth < 1100 && document.body.classList.contains('show-trace'));
    if (lid) { shut(); hood(false); if (place === 'back') return; }      // what lies over the page goes first
    if (!sure()) return;
    S.opening = null; Voice.stop();
    if (place === 'back') { if (S.screen !== 'home' || S.view !== 'browse') Way.back(); return; }
    let [name, arg] = place.split(':');
    if (name === 'inventory' && asks && arg !== 'scan') {
      if (ready) { await Promise.race([ready, new Promise(r => setTimeout(r, MAX_WAIT))]); if (mine !== turn) return; }      // the products are looked up by their names in this language
      const { items, none } = Stock.asked(asks, arg && arg !== 'first' ? arg : ''), open = S.view === 'inventory' && String(S.arg).startsWith('item:') && Stock.get(S.arg.slice(5));
      if (!items.length && named && Stock.get(named)) items.push(Stock.get(named));
      if (!items.length && !none.length && open && (!arg || arg === open.cat) && Pantry.about(asks)) items.push(open);      // "when does it expire", in front of the milk
      items.push(...Stock.asked(asks, '').items.filter(i => items.length && !items.includes(i)).slice(0, 4 - items.length));      // "milk and rice" stand on two shelves
      if (items.length === 1) place = 'inventory:' + (arg = 'item:' + items[0].id);
      const kind = Pantry.about(asks), asked = kind || Barge.asks(asks);
      answer = asked || items.length > 1 || none.length ? [...items.slice(0, 3).map(i => Pantry.tell(i.id, asks)), ...none.map(n => S.t.saynone.replace('{x}', () => S.lang === 'en-IN' ? n.toLowerCase() : n))].join(' ') : '';
      if (!answer && spoken) answer = spoken;                                             // the shelf opens, and the model has read the product from the list
      if (!answer && asked && arg !== 'first') answer = Pantry.list(arg || '');      // "what is in the milk products?"
    }
    if (name === 'inventory') {
      if (arg && arg !== 'scan' && !(S.screen === 'home' && S.view === 'inventory')) {      // from another page: first the whole cupboard opens, then the shelf that was asked for
        view('inventory'); const at = S.run; await new Promise(r => setTimeout(r, still.matches ? 300 : DOORS));
        if (mine !== turn || S.run !== at || S.screen !== 'home' || S.view !== 'inventory' || S.arg) return;      // somebody went on meanwhile
      }
      Pantry.go(arg || '');
    } else view(name === 'home' ? 'browse' : name, arg);
    const at = page() + S.arg, here = () => mine === turn && page() + S.arg === at;
    if (arg === 'scan') return void told('.pt-steps h2', 1200);
    if (ready) await Promise.race([ready, new Promise(r => setTimeout(r, MAX_WAIT))]);
    if (here()) say(answer || words(place), { interrupt: true, still: here, turn: said });
  }
  // At the stove the page stays: only a question about a date in the kitchen is answered from here
  const kitchen = text => !EXPIRY.test(text) || !Barge.asks(text) ? '' : (Stock.begin(), Stock).asked(text, '').items.slice(0, 2).map(i => Pantry.tell(i.id, text)).join(' ');
  return { page, buttons, push, answer, kitchen, meant, open, start, turn: next, sure, words: () => words(S.view + (S.arg ? ':' + S.arg : '')), stop: () => { turn++; } };
})();

// The app starts by touch: it talks, but it does not listen, and the microphone is not even asked for. "Voice control" at the top of every page, or the signal at the foot,
// switches the ears on for the whole app, until they are switched off or the app is closed. A reload in the middle of a dish keeps them.
const Ears = (() => {
  const KEY = 'culnisense.voice', b = $('ears'), sw = $('byvoice'); let asking = false;
  const wish = () => { try { return sessionStorage.getItem(KEY) === 'on'; } catch (_) { return false; } };
  function set(on) {
    try { sessionStorage.setItem(KEY, on ? 'on' : 'off'); } catch (_) {}
    Voice.listen(on); if (!on) { S.offs++; Steer.stop(); if (!S.alarm) Voice.stop(); } changed();      // a pan warning is heard out, and spoken with the voice switched off too
  }
  const on = () => Voice.ready && Voice.listening, changed = () => dispatchEvent(new CustomEvent('c-ears'));
  function show() {
    b.setAttribute('aria-label', S.t[on() ? 'voiceoff' : 'voiceon'] || '');      // the name says what a tap does, so there is no pressed state beside it
    sw.setAttribute('aria-checked', on()); document.body.classList.toggle('byvoice', on());
    if (!Voice.capturing) setMic(on() ? 'listening' : Voice.listening ? 'micoff' : 'off');
  }
  async function ask(loud) {                                       // the microphone was refused or is gone: once more
    if (asking || Voice.ready) return; asking = true;
    try { await Voice.init(heard, meter); if (loud) set(true); if ($('notice').textContent === S.t.nomic) notice(''); } catch (_) { if (loud) notice(S.t.nomic); } finally { asking = false; changed(); }
    return Voice.ready;
  }
  async function turn(yes = !on()) {
    if (!yes) return set(false);
    if (Voice.ready) set(true); else if (!await ask(true)) return;
    if (S.screen !== 'home') return;                                // at the stove nothing is said over a step
    const at = S.view + S.arg; say(S.t.voicehi, { interrupt: true, still: () => on() && at === S.view + S.arg });
  }
  b.onclick = sw.onclick = () => turn();
  // Dictating a recipe needs the microphone too, also while the voice is off
  document.addEventListener('click', async e => {
    const d = e.target.closest?.('#dictate'); if (!d || Voice.ready || Voice.capturing) return;
    e.stopPropagation(); e.preventDefault(); if (await ask()) d.click(); else notice(S.t.nomic);
  }, true);
  async function start() {                                         // true: the voice should be on, but nobody can be heard
    Voice.listen(wish()); show();
    navigator.permissions?.query({ name: 'microphone' }).then(p => { p.onchange = () => p.state === 'granted' && Voice.listening && ask(); }, () => {});      // allowed later, in the browser's own settings
    navigator.mediaDevices?.addEventListener?.('devicechange', () => Voice.listening && ask());        // plugged in again
    return Voice.listening && !await ask();
  }
  addEventListener('c-language', show); addEventListener('c-ears', show); addEventListener('c-way', () => setMic());
  return { start, set, turn, get on() { return on(); } };
})();
