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

  // ---- what is said when a page is open: for who cannot look. It comes after the page, and nothing waits for it ----
  function words(place) {
    const [name, arg = ''] = place.split(':');
    if (arg === 'item') return Pantry.say(place.slice(10));
    if (name === 'inventory') return [Pantry.say(arg).replace(/[\s.।]*$/, '.'), ...(arg ? warned() : [])].join(' ');
    return name === 'group' ? Home.label(arg) : name === 'plan' ? S.t[arg] : S.t[{ home: 'what', new: 'what' }[name] || name];
  }
  function warned() {                                              // which things, and what is wrong with them: "Curd: Expired 2 days ago."
    return [...document.querySelectorAll('#v-inventory .thing')].filter(t => !t.closest('.was') && t.querySelector('.plate.warned')).slice(0, 6)
      .map(t => `${t.querySelector('.pt-name').textContent}: ${t.querySelector('.thing-warn').textContent}.`);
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

  // asks: the words themselves, when somebody asked about their kitchen: "how much curd is left" opens the curd, and not only its shelf
  async function open(place, ready, said = 0, asks = '') {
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
      const { items, none } = Stock.asked(asks, arg && arg !== 'first' ? arg : '');
      items.push(...Stock.asked(asks, '').items.filter(i => items.length && !items.includes(i)).slice(0, 4 - items.length));      // "milk and rice" stand on two shelves
      if (items.length === 1) place = 'inventory:' + (arg = 'item:' + items[0].id);
      answer = [...(items.length > 1 || none.length ? items.map(i => Pantry.say('item:' + i.id)) : []), ...none.map(n => `${n}: ${S.t.invnot}.`)].join(' ');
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
  return { page, open, start, turn: next, sure, words: () => words(S.view + (S.arg ? ':' + S.arg : '')), stop: () => { turn++; } };
})();

// The app starts by touch: it talks, but it does not listen, and the microphone is not even asked for. "Voice control" in the inventory, or the signal at the
// foot of the page, switches the ears on for the whole app, until they are switched off or the app is closed. A reload in the middle of a dish keeps them.
const Ears = (() => {
  const KEY = 'culnisense.voice', b = $('ears'); let asking = false;
  const wish = () => { try { return sessionStorage.getItem(KEY) === 'on'; } catch (_) { return false; } };
  function set(on) {
    try { sessionStorage.setItem(KEY, on ? 'on' : 'off'); } catch (_) {}
    Voice.listen(on); if (!on) { S.offs++; Steer.stop(); if (!S.alarm) Voice.stop(); } changed();      // a pan warning is heard out, and spoken with the voice switched off too
  }
  const on = () => Voice.ready && Voice.listening, changed = () => dispatchEvent(new CustomEvent('c-ears'));
  function show() {
    b.setAttribute('aria-label', S.t[on() ? 'voiceoff' : 'voiceon'] || '');      // the name says what a tap does, so there is no pressed state beside it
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
    const at = S.view + S.arg; say([S.t.voicehi, S.view === 'inventory' && Steer.words()].filter(Boolean).join(' '), { interrupt: true, still: () => on() && at === S.view + S.arg });
  }
  b.onclick = () => turn();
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
