const $ = id => document.getElementById(id);
const S = { lang: 'en-IN', want: 'en-IN', t: {}, said: null, screen: 'home', recipe: null, step: 0,
  frames: [], ring: [], first: null, busy: false, paused: false, last: '', lastLang: 'en-IN', heard: '', finished: false, run: 0, stops: 0, offs: 0, turn: 0, applied: 0, alerted: 0, refound: 0, alarm: null, opening: null,
  shots: [], eyes: null, pan: null, talk: [], lines: {}, loud: 0, hushed: 0, saying: '', danger: null,
  view: 'browse', arg: null, cfg: null, items: [], snaps: [], from: 0, kept: {},
  stepStart: 0, cooked: 0, tick: 0, looked: 0, timedUp: false, fails: 0, auto: null, over: 0, eased: 0, unread: false, nocam: false, refused: false, risen: 0, stream: null, fileVideo: false, lost: '', told: {}, blank: 0, mic: 'micoff', sight: null };

const SESSION = Math.random().toString(36).slice(2) + Date.now().toString(36);
const atStove = () => S.screen === 'cooking' && !S.finished;       // only there an error is also about the pan
const noNet = () => (atStove() ? S.t.offline : S.t.nonet) || 'No connection', noCredit = () => atStove() ? S.t.nocredit : S.t.nocreditnow;
const LOADS = /^\/api\/(config|strings|recipes|listen|look|signin|reviews)\b/;      // what somebody waits for. Watching the pan and what is prepared ahead go on unseen; reading a label or a recipe says so itself
function api(path, opts) {
  const there = LOADS.test(path) ? Rescue.wait() : () => {};
  return ask(path, opts).finally(there);
}
async function ask(path, opts = {}) {
  const limit = opts.wait; if (limit) opts = { ...opts, signal: AbortSignal.timeout(limit) };       // a server that hangs must not hold up the watching
  if (opts.json) opts = { signal: opts.signal, method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(opts.json) };
  opts.headers = { ...opts.headers, 'X-Session': SESSION };
  const res = await fetch(path, opts).catch(() => { throw new Error(noNet()); });
  const data = await res.json().catch(() => { if (opts.signal && opts.signal.aborted) throw new Error(noNet()); return {}; });
  const error = typeof data.error === 'string' ? data.error : 'Request failed';
  if (!res.ok) throw Object.assign(new Error(res.status === 402 && noCredit() || S.t.names?.[error] || error), { status: res.status, why: data.why, later: Number(res.headers.get('Retry-After')) || 0 });
  return data;
}
const form = fields => { const f = new FormData(); Object.entries(fields).forEach(([k, v]) => f.append(k, ...[].concat(v))); return { method: 'POST', body: f }; };
// The mark every food in India carries, small, in the lower right corner of a picture or film of a dish: a green dot, or a brown triangle for egg, fish and meat.
// A dish whose diet is not known, such as a recipe somebody wrote, gets none.
function vegMark(id, into) {
  const diet = S.items?.find(r => r.id === id)?.diet, veg = diet === 'vegetarian' || diet === 'vegan'; let m = into.querySelector(':scope>.vm');
  if (!diet) { m?.remove(); return into; }
  if (!m) { into.append(m = el('span')); m.setAttribute('role', 'img'); }
  m.className = 'vm' + (veg ? '' : ' non'); m.setAttribute('aria-label', S.t[veg ? 'isveg' : diet === 'egg' ? 'hasegg' : 'hasmeat'] || ''); return into;
}
const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls || '', textContent: text || '' });
const tell = name => dispatchEvent(new CustomEvent('c-' + name));     // the panels around the cooking screen listen to these
let Media = {};                                      // static/media.json: a picture and videos per dish
let thinking = 0;                                    // how many requests are being worked on
let painted = '';
// Shows the microphone state, and with it whether cooking is paused. Called many times a second, so it only acts on a change.
function setMic(state = S.mic) {
  S.mic = state;
  const cooking = S.screen === 'cooking', held = cooking && S.paused && !S.finished;
  const deaf = !Voice.capturing && !(Voice.ready && Voice.listening), over = S.screen === 'home' && Way.overs().length > 0;
  const asks = $('askbox').hidden ? null : $('askbox').dataset.kind, now = [state, held, asks, S.finished, S.screen, S.view, S.lang, !!S.t.what, deaf, over].join();
  if (now === painted) return;
  painted = now;
  const shown = held && ['listening', 'micoff', 'off'].includes(state) ? 'paused' : state;
  $('hearbar').dataset.state = shown;
  $('micstate').textContent = (shown === 'paused' ? S.t.onhold : S.t[state]) || '';
  document.body.dataset.screen = S.screen;
  document.body.classList.toggle('held', held);
  document.body.classList.toggle('done', cooking && S.finished);
  document.body.classList.toggle('stove', cooking && !S.finished);        // the camera is the page (style.css)
  $('stop').textContent = (held ? S.t.resume : S.t.stop) || '';
  if (S.paused) $('warn').hidden = $('askbox').hidden = true;             // the cook has answered it
  if (cooking) showSight();
  if (S.screen === 'camera') $('start').textContent = (S.t.startstep || '').replace(/\p{Nd}+/u, String(S.from + 1));
  // What can be said now. Whoever cannot be heard is told how to be heard.
  $('hint').textContent = (deaf ? S.t.voicetap : held ? S.t.sayresume : cooking ? S.finished ? S.t.say : asks === null ? S.t.cmds : S.t[{ what: 'sayname', step: 'yesno' }[asks] || 'sayyesno'] : over ? S.t.saystart
    : { confirm: S.t.saystart, camera: S.t.camsay, home: { browse: S.t.sayopen, inventory: S.t.sayshelf, group: S.t.say, search: S.t.say, saved: S.t.say, plan: S.t.say }[S.view] || S.t.anylang }[S.screen]) || '';
}
function meter(level, state) {
  if (state === 'hearing') $('hearbar').style.setProperty('--v', Math.min(1, level * 8).toFixed(2));
  setMic(thinking && state === 'listening' ? 'thinking' : state);
}
function notice(msg) { $('notice').textContent = msg || ''; $('notice').hidden = !msg; S.unread = false; }
// Only once something can be heard again may the words about the voice go: a look at the pan does not take them away.
const sightNote = msg => armed || (!msg && S.unread) || notice(msg);

async function say(text, { translate = false, interrupt = false, lang = S.lang, urgent = false, turn = 0, logged = false, spare = '', wait = 40000, still = () => true, begins = () => {} } = {}) {       // begins: from now on it is heard
  if (!text) return;
  S.loud++; let clip; const done = () => { S.loud--; S.hushed = Date.now(); };       // from here until it has been said, or until it is clear that it will not be
  const run = S.run, stops = S.stops, offs = S.offs, about = S.recipe && S.recipe.id;
  try {
    const out = S.kept[text] && !translate ? { text, audio: S.kept[text] } : await api('/api/speak', { wait: urgent ? 6000 : wait, json: { lang, text, translate } });
    if (run !== S.run || (about && about !== (S.recipe && S.recipe.id)) || (turn && turn < S.applied)) return;   // the user has moved on, or said something newer
    if (!still()) return;
    if ((stops !== S.stops || offs !== S.offs) && !urgent) return;      // they said stop, or switched the voice off
    if (interrupt && (urgent || !S.alarm)) Voice.stop();       // nothing cuts off a warning; it plays after it
    if (S.unread) notice('');
    S.last = out.text; S.lastLang = lang; S.saying = out.text; remember('You', out.text); if (!logged) Records.line('app', out.text.replace(/\s*\n\s*/g, ' '));
    clip = Voice.play(out.audio, { urgent }); begins();
    if (urgent) { S.alarm = clip; clip.then(() => { if (S.alarm === clip) S.alarm = null; }); }
    return true;
  } catch (e) {
    if (!(S.screen === 'cooking' && S.sight && S.sight.lost)) { notice(e.status >= 500 ? S.t.mute : e.message); S.unread = true; }       // the headline says it already
    if (run !== S.run) return;
    if (urgent) return void (S.paused || Voice.alarm());                     // a warning is heard even when speech fails: beeps again
    const kept = S.kept[text] || S.kept[spare];                // rather in another language than not at all
    if (kept && stops === S.stops) { Records.line('app', text); S.saying = text; clip = Voice.play(kept); }
    begins();                                        // it stands on the screen
  } finally { if (clip) clip.then(done); else done(); }
}
// What the app says of its own accord (a step that began by itself, an ingredient, a question, a lost connection) never cuts anything off: it waits until the cook has
// been heard and answered, and until a warning is over. What is no longer true by then, or too old, is dropped, and what is left is said in one go.
let waiting = [], waiter = 0;
function tellCook(text, { keep = 6000, still = () => true, spare = '', put = '', rest = null, begins = () => {} } = {}) {       // put: this went into the pan. rest(age): it still waits for the next thing, so that both are told in one sentence
  const run = S.run, stops = S.stops, at = Date.now();
  waiting.push({ text, at, spare, put, rest, begins, good: () => (run === S.run || (spare && atStove())) && stops === S.stops && Date.now() - at < keep && still() }); hush();
}
const joined = list => { const put = list.filter(w => w.put).map(w => w.put); return [Added.went(put), ...list.filter(w => !w.put).map(w => w.text)].filter(Boolean).join('\n'); };
function hush() {
  clearTimeout(waiter); waiting = waiting.filter(w => w.good()); if (!waiting.length) return;
  const age = Date.now() - waiting[0].at, rests = waiting.every(w => w.rest && w.rest(age));             // somebody is talking or was just heard: not for ever, a kitchen is never quite still
  if (rests || S.loud || S.alarm || (thinking && age < 5000) || (S.mic === 'hearing' && age < 2500)) return waiter = setTimeout(hush, 150);
  const alone = waiting.find(w => w.spare), now = alone ? [alone] : waiting; waiting = waiting.filter(w => !now.includes(w));
  say(joined(now), { wait: 15000, spare: alone ? alone.spare : '', still: () => now.some(w => w.good()), begins: () => now.forEach(w => w.begins()) }); if (waiting.length) waiter = setTimeout(hush, 150);
}
// Nobody watches the pan, or not as usual: said once, until it is watched again, and not at every flicker of a bad connection.
function lost(key, text = S.t[key]) {
  if (S.lost === key) return; S.lost = key;
  if (Date.now() - (S.told[key] || -1e9) < (key === 'offline' ? 60000 : 600000)) return;
  S.told[key] = Date.now(); tellCook(text, { keep: 20000, spare: '#' + key, still: () => S.lost === key });      // not when it has come back meanwhile
}
// What has to be said when the server cannot be reached is fetched before the cooking starts.
function keepClips() {
  for (const key of ['offline', 'nocredit', 'sayrising', 'saysoon']) {
    const text = S.t[key]; if (!text || S.kept[text]) continue;
    api('/api/speak', { json: { lang: S.lang, text } }).then(out => { S.kept[text] = S.kept['#' + key] = out.audio; }).catch(() => {});
  }
}
// The last few lines of the conversation, so "how much of that?" makes sense to the voice model.
function remember(who, text) { S.talk = [...S.talk, `${who}: ${text.replace(/\s+/g, ' ').slice(0, 200)}`].slice(-14); }
const sayKey = (key, opts) => say(S.t[key], { spare: '#' + key, ...opts });
const sayPaused = () => { if (S.screen === 'cooking' && !S.finished) sayKey('stopped', { still: () => S.paused }); };

function show(name) {
  Way.leave(); shut(); document.body.classList.remove('scrolled'); notice('');
  const cooking = name === 'camera' || name === 'cooking', dish = cooking || name === 'confirm';
  S.screen = name;
  if (cooking && innerWidth < 1100) hood(false);
  if (name === 'home' || name === 'add') { S.run++; S.recipe = null; S.opening = null; stopCamera(); Voice.stop(); Records.close(); }
  ['home', 'add', 'confirm', 'camera', 'cooking'].forEach(id => $(id).hidden = id !== name);
  $('plate').hidden = !dish; $('cam').hidden = !cooking;
  if (name === 'home') setView('browse');
  setMic(); showLast(); document.querySelector('main').scrollTop = 0;
  $('demotag').hidden = !(S.demo && cooking);
  layout(); tell('screen'); Way.went(); arrive();
}
// A new page: its name in the browser's tab, and the focus on its heading, so that a keyboard or a screen reader starts there.
// Cooking is left out: there the focus belongs to Stop and Next (startStep), and a pan warning must not lose it.
const heading = () => S.screen === 'home' ? S.view === 'new' ? $('askt') : $('v-' + S.view).querySelector('h1') : $(S.screen).querySelector('h1');
function title() {
  const h = heading(), name = S.recipe ? S.recipe.name : S.screen === 'home' && S.view === 'browse' ? '' : S.screen === 'home' && S.view === 'new' ? S.t.newchat : h && h.textContent;
  document.title = name ? `${name} | Culnisense` : 'Culnisense';
  const brand = $('tohome'); brand.classList.toggle('tight', brand.scrollWidth > brand.clientWidth + 1);      // no room beside a long word for Back: the menu has it too
  const bar = brand.parentElement; bar.classList.remove('slim'); bar.classList.toggle('slim', bar.scrollWidth > bar.clientWidth + 1);      // a small phone and a long word for Back: only its arrow
}
function arrive() {
  title();
  const h = heading(), at = document.activeElement;
  if (!h || !$('begin').hidden || S.screen === 'cooking' || (/INPUT|TEXTAREA/.test(at.tagName) && at.offsetParent && document.querySelector('main').contains(at))) return;
  h.tabIndex = -1; h.focus({ preventScroll: true });
}
const giveBack = (box, button) => { if (box.contains(document.activeElement) && !document.body.classList.contains('warned')) button.focus({ preventScroll: true }); };
addEventListener('c-language', title);

// ---- the pages of home ----
const VIEWS = ['browse', 'new', 'inventory', 'group', 'plan', 'search', 'saved', 'profile', 'chat'];
function setView(name, arg = null) {
  S.view = name; S.arg = arg; document.body.dataset.view = name; document.body.classList.remove('scrolled');
  VIEWS.forEach(v => $('v-' + v).hidden = v !== name);
}
function view(name, arg) {
  Way.leave(); S.opening = null;                     // a dish that is still loading must not cover the page that was asked for after it
  if (S.screen !== 'home') show('home');
  shut(); setView(name, arg); document.querySelector('main').scrollTop = 0;
  layout(); tell('view'); Way.went(); arrive();
}

// ---- the way back ----
// One list of the pages that were opened, for the whole app: the pages of home, what lies over one of them (a dish or a reel of the
// search page), a recipe, and the pan. The browser holds the same list, one entry each, so its Back, the phone's Back and the app's own
// button do the same, and Back on the first page leaves the app. Nobody has to report anything: show() and view() are followed.
// Every entry in the browser holds the whole list up to itself, so it also works after a reload and for Forward.
const Way = (() => {
  const HOME = { at: 'home', view: 'browse', arg: '' }, FORMS = /^(scan|add$|edit:)/, sign = p => JSON.stringify([p.at, p.id, p.view, p.arg, p.over]), same = (a, b) => sign(a) === sign(b);
  const kept = history.state?.way, tops = new Map();         // how far down each page was read
  let way = kept?.length ? kept : [HOME], there = way;        // where we are, and what the browser has
  let moving = 0, going = 0, coming = false, due = false, sure = false;
  history.replaceState({ way }, '');
  const last = () => way[way.length - 1], main = document.querySelector('main');
  const deep = p => p.view !== 'inventory' || p.at !== 'home' ? -1 : !p.arg ? 0 : FORMS.test(p.arg) ? 3 : p.arg.startsWith('item:') ? 2 : 1;      // cupboard, shelf, product, form
  const now = () => S.screen === 'home' ? { at: 'home', view: S.view, arg: S.arg || '' } : S.screen === 'add' ? { at: 'add' } : { at: S.screen === 'confirm' ? 'dish' : 'pan', id: S.recipe.id };

  function next(p) {                                         // the list after p was opened
    const found = way.findLastIndex(q => same(q, p)), pages = way.filter(q => q.at === 'home' || q.at === 'dish');
    if (p.at === 'dish' || p.at === 'pan') return [...pages.filter((q, i) => q.at === 'home' && !q.over?.reel && pages.findLastIndex(x => same(x, q)) === i), { at: 'dish', id: p.id }, ...(p.at === 'pan' ? [p] : [])];       // one dish at a time, and from the pan back to its recipe
    if (p.at === 'add') return [...pages, p];
    const read = pages.findLastIndex(q => q.at === 'dish');  // a page opened over a recipe leads back to that recipe, also if it was open before
    if (found >= 0 && (found > read || !found)) return way.slice(0, found + 1);          // a page that is open already is gone back to
    if (deep(p) < 0) return [...pages, p];
    while (deep(pages[pages.length - 1]) >= Math.max(1, deep(p))) pages.pop();                    // a shelf takes the place of a shelf, and a form that was sent is over
    return [...pages, ...(p.arg && deep(pages[pages.length - 1]) < 0 ? [{ ...p, arg: '' }] : []), p];      // from anywhere, a shelf leads back to the cupboard
  }
  // Makes the browser's list the same as ours. Going back there takes a moment, and popstate goes on from here.
  function sync() {
    if (moving) return;
    let k = 0; while (k < way.length && k < there.length && same(way[k], there[k])) k++;
    const at = Math.min(k, way.length - 1), back = there.length - 1 - at;
    if (back > 0) return jump(-back);
    for (; k < way.length; k++) history[k < there.length ? 'replaceState' : 'pushState']({ way: way.slice(0, k + 1) }, '');
    there = way;
  }
  function jump(n) { clearTimeout(moving); moving = setTimeout(() => { moving = 0; }, 1500); history.go(n); }
  function set(list) { way = list; sync(); }

  // What the browser's Back, or Forward, does on the page
  function open() {
    const p = last(); coming = true;
    if (p.at === 'dish' || p.at === 'pan') { if (S.recipe?.id !== p.id) openRecipe(p.id, null, { chat: halfDone(p.id), stay: p.at === 'dish' }); else if (p.at === 'pan') goCamera(); else toRecipe(); }
    else if (p.at === 'add') show('add');
    else if (S.screen !== 'home' || S.view !== p.view || (S.arg || '') !== p.arg) view(p.view, p.arg);
    tell('way'); coming = false;
    if (p.at === 'home') main.scrollTop = tops.get(sign(p)) || 0;
  }
  addEventListener('popstate', e => {
    const to = e.state?.way; going = 0;
    if (!to) return history.replaceState({ way: there }, '');
    if (moving) { clearTimeout(moving); moving = 0; there = to; return sync(); }
    let ok = sure || S.screen !== 'cooking'; sure = false;
    if (!ok) go($('back'), () => { ok = true; });             // while a pan is on it asks once, as every button does
    if (!ok) return jump(there.length - to.length);
    Way.leave(); way = there = to; open();
  });
  return {
    leave() { if (!coming) tops.set(sign(last()), main.scrollTop); },
    went() {                                                 // told after every page; what follows at once is one step
      if (coming || due) return; due = true;
      queueMicrotask(() => { due = false; const p = now(); if (!same(p, last())) set(next(p)); });
    },
    over(what) { const p = { ...now(), over: what }, at = way.findIndex(q => same(q, p)); this.leave(); set(at < 0 ? [...way, p] : way.slice(0, at + 1)); tell('way'); },
    overs() { const all = []; for (let i = way.length - 1; way[i].over; i--) all.unshift(way[i].over); return all; },
    back() {                                                 // two quick taps are one
      if (moving || Date.now() - going < 600) return;
      if (there.length < 2) return S.screen === 'home' ? view('browse') : show('home');
      going = Date.now(); sure = S.screen === 'cooking'; history.back();
    },
    resume() { if (way.length < 2) return false; const p = last(); if (p.at === 'pan' && !halfDone(p.id)) set(way.slice(0, -1)); open(); return true; },      // after a reload
    get coming() { return coming; }
  };
})();
// A dish that was left in the middle goes on with its step, also after a reload
const halfDone = id => Records.all().find(c => c.dish === id && Records.canContinue(c)) || null;
// From the pan back to the recipe page: what show('home') switches off is off, but the dish and its step stay.
function toRecipe() {
  if (S.finished) { S.from = 0; S.snaps = []; Records.begin({ dish: S.recipe.id, name: S.recipe.name, lang: S.lang, steps: S.recipe.steps.length }); }       // it would be cooked again
  else if (S.screen === 'cooking') S.from = S.step;
  S.run++; S.opening = null; S.paused = S.finished = false; stopCamera(); Voice.stop(); show('confirm');
}

// What the page shows as classes on the body, for the stylesheet: a pan warning must also fill the page in a browser without :has().
// The elements stay in charge. This only follows them, before the next picture is drawn.
function marks() {
  const on = id => S.screen === 'cooking' && !$(id).hidden, form = document.querySelector('.rev-more');
  for (const [name, is] of [['warned', on('warn')], ['asking', on('askbox')], ['blind', on('blind')], ['reviewing', S.finished && on('cooking') && !!form && !form.hidden && !form.closest('[hidden]')]]) document.body.classList.toggle(name, is);
}
const follow = new MutationObserver(marks);
follow.observe($('words'), { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden'] });
follow.observe(document.body, { attributes: true, attributeFilter: ['data-screen'] });

// ---- side panels: open, folded to a strip, or off (a phone, where they slide over the page but never over the voice bar) ----
const pick = { key: '', left: '', right: '' };
const room = () => innerWidth - (innerWidth >= 1100 && document.body.classList.contains('show-trace') ? 420 : 0);      // "under the hood" stands beside the page
// A phone, also one that lies on its side beside the stove: then the camera gets the room of the two side bars
const handheld = () => innerWidth < 760 || (innerHeight < 480 && atStove());
function layout() {
  const busy = S.screen === 'camera' || S.screen === 'cooking';
  if (busy && innerWidth < 1100) document.body.classList.remove('show-trace');      // it would cover the step
  const w = room(), phone = handheld(), wide = w >= 1360;
  const dish = (!!S.recipe && S.screen !== 'confirm') || (S.screen === 'home' && S.view === 'chat'), size = phone ? 'phone' : wide ? 'wide' : 'rail';
  const key = [size, busy, dish].join();
  if (key !== pick.key) Object.assign(pick, { key, left: '', right: '' });     // a choice lasts until the kind of page changes
  const was = [document.body.dataset.left, document.body.dataset.right, document.body.dataset.size].join();
  const left = pick.left || (phone ? 'off' : wide || (!busy && w >= 1000) ? 'open' : 'strip');
  const about = !!S.recipe || dish;                    // without a dish the right panel has nothing to say
  let right = !about ? 'off' : pick.right || (phone ? 'off' : wide && dish ? 'open' : 'strip');
  if (!phone && w < 1000 && left === 'open' && right === 'open') right = 'strip';      // both would squeeze the middle
  if (phone) for (const side of ['left', 'right']) if (document.body.dataset[side] === 'open' && { left, right }[side] !== 'open') giveBack($(side), $('open' + side));
  Object.assign(document.body.dataset, { size, left, right, dish: about ? 'yes' : 'no' });
  document.querySelector('main').inert = phone && (left === 'open' || right === 'open');      // it lies under the drawer
  if (was !== [left, right, size].join()) tell('panel');
}
function panel(side, state) {
  const phone = handheld(), open = document.body.dataset[side] === 'open';
  state = state || (open ? 'strip' : 'open');
  if (phone && state !== 'open') state = 'off';
  if (phone && state === 'open') closeTalk();
  if (room() < 1000 && state === 'open') pick[side === 'left' ? 'right' : 'left'] = phone ? 'off' : 'strip';      // both would squeeze the middle
  pick[side] = state; layout();
  if (phone && state === 'open') setTimeout(() => { if (document.body.dataset[side] === 'open') [...$(side).querySelectorAll('button,a[href],input')].find(b => b.offsetParent)?.focus({ preventScroll: true }); }, 60);      // it has to be seen before it can take the focus
}
function shut() {                                    // closes what lies over the page
  if (document.body.dataset.size === 'phone') { pick.left = pick.right = 'off'; layout(); }
  closeTalk();
}

function hood(open) { document.body.classList.toggle('show-trace', open); layout(); }
function clearWay() {                                // nothing may cover or squeeze a pan warning
  shut();
  if (innerWidth < 1100) hood(false);
  if (document.body.dataset.size === 'rail') { pick.left = pick.right = 'strip'; layout(); }
}

// A wet thumb must not drop a dish half way: while a pan is on, whatever leaves it asks once.
let armed = null;
function disarm() {
  if (!armed) return;
  clearTimeout(armed.timer); armed.button.classList.remove('sure');
  if (armed.inside) armed.button.replaceChildren(...armed.inside); else notice('');
  armed = null;
}
function go(button, act) {
  if (armed && armed.button === button && Date.now() - armed.at < 400) return;      // one shaky tap, not two
  if (S.screen !== 'cooking' || S.finished || (armed && armed.button === button)) { disarm(); return act(); }
  disarm();
  const strip = !button.offsetParent || (button.closest('aside') && button.closest('aside').offsetWidth < 120);     // no room for words on a strip
  armed = { button, at: Date.now(), inside: strip ? null : [...button.childNodes], timer: setTimeout(disarm, 4000) };
  button.classList.add('sure');
  if (strip) notice(S.t.leave); else button.replaceChildren(S.t.leave);
}

// ---- the last two things said, and the whole conversation ----
let aged;                                            // after a while it is no news any more: on a phone at the stove it goes away (stove.css)
function showLast() {
  const chat = S.recipe && Records.current, lines = chat ? chat.lines : [], read = lines.findIndex(l => l.who === 'app');
  // On the recipe page it waits until the cook has said something there: before that it would only repeat the ingredients.
  // At the stove it is the last thing the cook said and the last thing the app said, in the order they were said.
  const two = S.screen === 'confirm' && (read < 0 || !lines.slice(read).some(l => l.who === 'you')) ? [] : !atStove() ? lines.slice(-2)
    : ['you', 'app'].map(who => lines.findLast(l => l.who === who)).filter(Boolean).sort((a, b) => lines.lastIndexOf(a) - lines.lastIndexOf(b));
  const told = atStove() ? lines.findLastIndex(l => l.who === 'app' && l.text.includes(`${S.t.step} ${S.step + 1}.`)) : -1;      // the step stands above in large letters, and what came before it is over (stove.css)
  $('last').hidden = !two.length; $('last').classList.remove('old'); clearTimeout(aged); aged = setTimeout(() => $('last').classList.add('old'), 12000);
  ['last1', 'last2'].forEach((id, n) => {
    const line = two[n - 2 + two.length]; $(id).hidden = !line; if (!line) return;
    $(id).dataset.who = line.who; $(id).classList.toggle('step', lines.lastIndexOf(line) <= told);
    $(id).firstChild.textContent = line.who === 'you' ? S.t.you : 'Culnisense'; $(id).lastChild.textContent = line.text;
  });
}
function openTalk() {
  if (!Records.current) return;
  const head = el('header'), shutter = el('button', 'soft', S.t.close), body = el('div', 'lines'), wrong = el('button', 'link', S.t.wrong);
  head.append(el('strong', '', S.screen === 'cooking' && !S.finished ? S.recipe.steps[S.step].say : S.recipe.name), shutter);
  body.append(...[chatLines(Records.current)].flat()); body.tabIndex = 0;
  shutter.onclick = closeTalk;
  wrong.onclick = async () => {
    await api('/api/feedback', { json: { lang: S.lang, kind: 'voice', text: `said: ${S.last} | heard: ${S.heard}`.slice(0, 500) } }).catch(e => notice(e.message));
    wrong.textContent = '✓';
  };
  $('talk').replaceChildren(head, body, wrong); $('talk').hidden = false; body.scrollTop = body.scrollHeight;
  shutter.focus({ preventScroll: true });
}
function closeTalk() { if (!$('talk').hidden) { giveBack($('talk'), $('whole')); $('talk').hidden = true; $('talk').replaceChildren(); } }
$('sees').onclick = () => atStove() && openTalk();      // on a phone the last words go away, and this line stands in their place
addEventListener('c-record', () => { showLast(); showHeard(); if (!$('talk').hidden && S.recipe) moreTalk(); });
function moreTalk() {                                // only the lines change: the focus and the reader's place stay
  const body = $('talk').querySelector('.lines'); if (!body || !Records.current) return;
  const end = body.scrollHeight - body.scrollTop - body.clientHeight < 40;
  body.replaceChildren(...[chatLines(Records.current)].flat()); if (end) body.scrollTop = body.scrollHeight;
}

// The language is never picked by hand: it follows the tag that speech-to-text gives each thing the user says.
// The old language stays complete on screen and in speech until the new one has fully loaded.
let switching = null;
function setLanguage(code) {
  if (code === S.want && switching) return switching;            // already on its way
  S.want = code;
  if (code === S.lang && S.t.what) {                             // nothing to do, or a switch was called off
    if (S.recipe && S.recipe.partial) { S.recipe.partial = false; loadLanguage(code); }   // fill the gaps, nobody waits
    return switching = null;
  }
  const mine = loadLanguage(code).finally(() => { if (switching === mine) switching = null; });
  return switching = mine;
}
async function loadLanguage(code) {
  let strings, recipe;
  try {
    [strings, recipe] = await Promise.all([api('/api/strings?lang=' + code), S.recipe && fetchRecipe(S.recipe.id, code)]);
    while (S.want === code && S.recipe && (!recipe || recipe.id !== S.recipe.id)) recipe = await fetchRecipe(S.recipe.id, code);
  } catch (e) {                         // S.want stays, so the next words try again
    if (S.recipe && code === S.lang) S.recipe.partial = true;
    if (S.want === code) notice(e.message);
    return;
  }
  if (S.want !== code) return;          // the user has changed language again
  try { sessionStorage.setItem('culnisense.lang', code); } catch {}
  S.lang = code; S.t = strings; document.documentElement.lang = code.slice(0, 2).replace('od', 'or');       // Odia is "od" for the voice, "or" for a browser
  $('tip').textContent = ''; notice(''); painted = ''; showHeard(); setMic(); showSight();
  document.querySelectorAll('[data-t]').forEach(el => el.textContent = S.t[el.dataset.t] || el.textContent);
  if (S.recipe) { S.recipe = recipe; renderRecipe(); if (S.screen === 'cooking') { renderStep(); if (S.timedUp) showJust(); } prepare(S.step); prepare(S.step + 1); keepClips(); }
  showLast(); tell('language');
  loadList();                           // not waited for, so an answer is never held up by the recipe list
}
let fade;
function showHeard() {                               // after a while the hint of what can be said comes back
  const chat = S.recipe && Records.current, listed = chat && chat.lines.slice(-2).some(l => l.who === 'you' && l.text === S.said);   // it stands below already
  $('heardtext').textContent = S.said == null || listed ? '' : S.said ? `${S.t.yousaid}: “${S.said}”` : S.t.missed;
  clearTimeout(fade);
  if (S.said != null) fade = setTimeout(() => { S.said = null; showHeard(); }, 9000);
}

async function loadList() {
  const lang = S.lang;
  try {
    const items = await api('/api/recipes?lang=' + lang);
    if (lang !== S.lang) return;
    S.items = items; tell('items'); tell('language');
  } catch (e) { notice(e.message); }
}

async function fetchRecipe(id, lang, wait) {
  const get = () => api(`/api/recipes/${encodeURIComponent(id)}?lang=${lang}`, { wait });
  try { return await get(); } catch (e) {            // the free server forgets own recipes when it restarts; the browser has a copy
    const mine = e.status === 404 && Records.recipes().find(r => r.id === id);
    if (!mine) throw e;
    await api('/api/recipes/restore', { wait, json: { recipe: mine } });
    return get();
  }
}
// How long a dish takes, for the lists of dishes: also when to begin soaking or boiling, so that nobody plans a dish of five hours for tonight.
const takes = r => [r.minutes > 0 && `${r.minutes} ${S.t.min}`, r.ahead > 0 && (S.t[r.ahead < 90 ? 'aheadmin' : 'aheadhours'] || '').replace(/\p{Nd}+/u, r.ahead < 90 ? r.ahead : Math.round(r.ahead / 60))].filter(Boolean).join(', ');
const minutes = steps => Math.round(steps.reduce((n, s) => n + (s.minutes || 0), 0));
function renderRecipe() {
  $('cname').textContent = S.recipe.name;
  $('cing').replaceChildren(...S.recipe.ingredients.map(i => Object.assign(document.createElement('li'), { textContent: i })));
  $('cmissing').textContent = S.recipe.missing.length ? `${S.t.missing}: ${S.recipe.missing.join(', ')}` : '';
  const mins = minutes(S.recipe.steps), media = Media[S.recipe.id] || {};
  const serves = S.recipe.serves ? `, ${(S.t[S.recipe.serves > 1 ? 'serves' : 'serveone'] || '').replace(/\p{Nd}+/u, S.recipe.serves)}` : '';
  $('cfacts').textContent = `${mins ? `${mins} ${S.t.min}, ` : ''}${S.recipe.steps.length} ${S.t.steps}${serves}`;
  $('cbefore').textContent = S.recipe.before || ''; $('cbefore').hidden = !S.recipe.before;       // what has to be soaked or boiled, before anybody lights the stove
  dishPhoto(media); vegMark(S.recipe.id, $('dishimg').parentNode); showSaved();
}
// The last dish's photograph must never stand beside this recipe, so it goes at once and the new one is shown when it is there.
// One that cannot be loaded is as good as none: the page without a picture, and the camera over the whole box.
let lostPhoto = '';
function dishPhoto(media) {
  const img = $('dishimg'), src = media.image && media.image !== lostPhoto ? media.image : '';
  $('plate').dataset.pic = src ? 'yes' : 'no';
  if (src === (img.getAttribute('src') || '')) return;
  img.removeAttribute('src'); img.style.visibility = 'hidden';
  if (!src) return;
  img.style.objectPosition = media.focus || ''; img.className = media.round ? 'cut round' : media.cutout ? 'cut' : '';
  img.onload = () => { if (img.getAttribute('src') === src) img.style.visibility = ''; };
  img.onerror = () => { if (img.getAttribute('src') !== src) return; lostPhoto = src; dishPhoto(media); };
  img.src = src;
}
function showSaved() {
  if (!S.recipe) return;
  const on = Records.isSaved(S.recipe.id), b = $('savedish');
  b.setAttribute('aria-pressed', on); b.lastChild.textContent = S.t[on ? 'saved' : 'save'] || '';
}
addEventListener('c-record', showSaved);
$('savedish').onclick = () => { Records.toggleSave(S.recipe.id); showSaved(); };
// A long list of ingredients fades out at the bottom while there is more of it.
function moreBelow() { const w = $('words'); w.classList.toggle('more', S.screen === 'confirm' && w.scrollHeight - w.scrollTop - w.clientHeight > 12); }
$('words').addEventListener('scroll', moreBelow, { passive: true });
{ const o = new ResizeObserver(moreBelow); o.observe($('words')); o.observe($('confirm')); }
// What was tapped last breathes while its dish is on the way, so nobody taps twice.
let tapped = null; document.addEventListener('click', e => { tapped = e.target.closest?.('button,a') || null; }, true);
function working() {
  const b = tapped; tapped = null; const t = setTimeout(() => { b?.classList.add('coming'); b?.setAttribute('aria-busy', true); }, 120);
  return () => { clearTimeout(t); b?.classList.remove('coming'); b?.removeAttribute('aria-busy'); };
}
async function openRecipe(id, loading, { chat = null, stay = false, interrupt = true, demo = false, after = null, aloud = Date.now() - (S.called || 0) < 800 } = {}) {       // stay: on the recipe page, although the dish was begun. after: what is said first. aloud: it was asked for by voice
  const lang = S.lang, mine = S.opening = {}, there = working();
  try {
    const recipe = await (loading || fetchRecipe(id, lang));
    if (mine !== S.opening) return;                 // another dish was picked meanwhile
    if (lang !== S.lang) return openRecipe(id, null, { chat, stay, interrupt, demo, after, aloud });     // the language changed while this was loading
    if (S.demo && !demo) stopCamera();               // a real dish is never judged by the sample video
    S.recipe = recipe; S.step = S.from = chat ? Math.min(chat.step, recipe.steps.length - 1) : 0; S.finished = false; S.snaps = []; lostPhoto = '';
    Object.assign(S, { said: null, lost: '', told: {} }); showHeard();
    if (chat) Records.open(chat.id); else Records.begin({ dish: id, name: recipe.name, lang, steps: recipe.steps.length });
  } catch (e) { return mine === S.opening && notice(e.status === 404 ? S.t.notfound : e.message); }
  finally { there(); }
  renderRecipe(); prepare(S.from);
  if (chat && !stay) return goCamera();                       // carry on where it was left
  show('confirm'); await after; if (mine !== S.opening || S.screen !== 'confirm') return;
  // Whoever tapped it can read. Only what has to be soaked or boiled first is said to everybody
  const goes = aloud && !S.recipe.before, stops = S.stops, here = () => mine === S.opening && S.screen === 'confirm' && stops === S.stops;      // "make tea" goes on to the first step by itself, unless something has to be soaked or boiled before
  await say(goes ? S.t.saylets.replace('{x}', () => S.recipe.name) : [aloud && S.recipe.name + '.', S.recipe.before, aloud && S.t.saystart].filter(Boolean).join(' '), { interrupt });
  if (!goes) return;
  for (let n = 0; n < 60 && here() && (S.loud || S.alarm || n < 8); n++) await new Promise(r => setTimeout(r, 200));      // the page is seen, and the sentence heard to its end
  if (here()) goCamera(true);
}
function resumeChat(id) { const chat = Records.get(id); if (chat) openRecipe(chat.dish, null, { chat }); }

// ---- camera ----
async function startCamera(quiet) {
  if (S.stream && !S.stream.active) S.stream = $('video').srcObject = null;     // unplugged, or taken by another app
  if (S.stream || S.fileVideo || S.starting) return;
  const run = S.run; S.starting = true;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } });
    if (S.stream || S.fileVideo || (run !== S.run && !['camera', 'cooking'].includes(S.screen))) return stream.getTracks().forEach(t => t.stop());     // no longer needed
    S.nocam = S.refused = false; S.stream = stream; $('video').srcObject = stream; await $('video').play();
  } catch (e) {
    S.refused = ['NotAllowedError', 'SecurityError'].includes(e.name); S.nocam = S.refused || e.name === 'NotFoundError' || !navigator.mediaDevices;
    if (!quiet) lost(S.nocam ? 'nocam' : 'noview');
  } finally { S.starting = false; showCam(); }
}
// Without a camera one still cooks: the step stays large, and a button asks for the camera once more.
function showCam() { document.body.classList.toggle('nocam', S.nocam); $('camon').hidden = !S.nocam; painted = ''; setMic(); }
$('camon').onclick = () => S.screen === 'camera' ? goCamera() : startCamera();
navigator.permissions?.query({ name: 'camera' }).then(p => { p.onchange = () => { if (p.state === 'granted') { S.refused = false; if (['camera', 'cooking'].includes(S.screen)) startCamera(true); } }; }, () => {});      // allowed later, in the browser's own settings
function stopCamera() {
  if (S.stream) S.stream.getTracks().forEach(t => t.stop());
  S.stream = null; S.fileVideo = false; S.demo = null; S.demoPart = null; $('video').srcObject = null; $('video').removeAttribute('src');
}
const canSee = () => $('video').videoWidth && (S.fileVideo || (S.stream && S.stream.active));       // never a frozen last picture
function draw(w) {
  const v = $('video'), c = document.createElement('canvas');
  c.width = w; c.height = Math.round(v.videoHeight * w / v.videoWidth);
  const g = c.getContext('2d', { willReadFrequently: w < 640 }); g.drawImage(v, 0, 0, c.width, c.height);
  return [c, g];
}
// How usable a picture is: sharp edges, not too dark, not washed out by glare.
function quality({ data, width: w, height: h }) {
  const grey = new Float32Array(w * h); let light = 0, glare = 0, sum = 0, square = 0;
  for (let i = 0; i < grey.length; i++) {
    const y = grey[i] = 0.3 * data[i * 4] + 0.59 * data[i * 4 + 1] + 0.11 * data[i * 4 + 2];
    light += y; if (y > 250) glare++;
  }
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, edge = 4 * grey[i] - grey[i - 1] - grey[i + 1] - grey[i - w] - grey[i + w];
    sum += edge; square += edge * edge;
  }
  light /= grey.length;
  const n = (w - 2) * (h - 2), sharp = square / n - (sum / n) ** 2;
  return sharp * (light < 45 || light > 215 ? 0.3 : 1) * (1 - glare / grey.length);
}
// Does anything move? A hand with an ingredient always changes the picture, so while nothing does, nobody has to be asked what is being added.
const small = Object.assign(document.createElement('canvas'), { width: 40, height: 30 }), ink = small.getContext('2d', { willReadFrequently: true }); let still = [];
function stirs(c) {
  ink.drawImage(c, 0, 0, 40, 30); const d = ink.getImageData(0, 0, 40, 30).data, now = new Float32Array(1200); let mean = 0;
  for (let i = 0; i < 1200; i++) mean += now[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2];
  mean /= 1200; for (let i = 0; i < 1200; i++) now[i] -= mean;      // a lamp or the camera's own brightness is not a movement
  still = [...still.slice(-3), now]; let n = 0; for (let i = 0; i < 1200; i++) if (Math.abs(now[i] - still[0][i]) > 18) n++;
  return n > 36;                                       // 3 % of the picture, against one second ago
}
// Several pictures are taken between checks, and the eyes get the best of the last two seconds, not one mid-stir blur.
function takeShot() {
  S.shots = S.shots.filter(s => Date.now() - s.at < 2000);
  if (!['camera', 'cooking'].includes(S.screen) || !canSee()) return;
  const [c, g] = draw(240), at = Date.now();
  if (stirs(c)) S.moved = at;
  const shot = { at, score: quality(g.getImageData(0, 0, c.width, c.height)), url: draw(640)[0].toDataURL('image/jpeg', 0.7) }; S.shots.push(shot);
  if (shot.at - (S.ring.at(-1)?.at || 0) > 900) S.ring = [...S.ring.slice(-3), shot];       // one a second: together they show a hand that comes and goes (added.js)
}
function grab() {
  if (!canSee()) return null;
  takeShot();
  return S.shots.reduce((best, s) => s.score >= best.score ? s : best).url;
}

// For a question about a label or a detail: the best of three larger pictures taken now.
async function closeUp() {
  if (!canSee()) return grab();
  let best = null;
  for (let n = 0; n < 3 && canSee(); n++) {
    if (n) await new Promise(r => setTimeout(r, 120));
    const [c, g] = draw(240), score = quality(g.getImageData(0, 0, c.width, c.height));
    if (!best || score > best.score) best = { score, url: draw(Math.min($('video').videoWidth, 1280))[0].toDataURL('image/jpeg', 0.8) };
  }
  return best.url;
}

// goes: it was asked for by voice, so the first step begins as soon as the pan is in the picture, or after a while without it
async function goCamera(goes = false) {
  show('camera'); keepClips();
  const run = S.run, stops = S.stops; let told = false;      // taken first: "stop" may come while the camera is still starting
  await startCamera();
  const begin = () => { if (goes && S.screen === 'camera' && run === S.run && stops === S.stops) startStep(S.from); };
  if (S.nocam) return begin();
  for (let tries = 0; tries < 4 && S.screen === 'camera' && run === S.run && stops === S.stops; tries++) {
    await new Promise(r => setTimeout(r, 2500));
    const frame = grab(), lang = S.lang; if (!frame || S.screen !== 'camera') continue;
    try {
      const out = await api('/api/camera-check', { json: { lang, frames: [frame] } });
      if (S.screen !== 'camera' || stops !== S.stops) return;
      $('tip').textContent = out.say; S.viewed = !!out.ok; if (out.ok) return begin();
      if (!told) { told = true; say(out.say, { lang }); }      // how to move it is said once, and that all is well not at all
    } catch (e) { notice(e.message); return begin(); }
  }
  begin();
}

// ---- cooking ----
// What the camera makes of the pan, in the user's language. The model describes the pan in English only.
function showSight(out = S.sight) {
  S.sight = out;
  if (S.paused && S.screen === 'cooking' && !S.finished) out = { held: true };
  const kind = !out ? 'watch' : out.held || out.lost ? 'unsure' : out.off ? 'unsure' : out.warning ? 'warn' : out.status === 'not_yet' ? 'not_yet' : out.status === 'ready' ? 'ready'
    : out.view === 'ok' ? 'watch' : 'unsure';
  const text = out && out.held ? S.t.notwatching : out && out.lost ? out.lost : out && out.off ? S.nocam ? S.t.nocam : S.t.noview : { watch: S.t.watch, warn: S.t.watch, not_yet: S.t.no, ready: S.t.ready, unsure: S.t.cant }[kind];
  const seen = out && out.seen && S.lang === 'en-IN' ? out.seen : '';
  // When nobody watches the pan, that is the headline, and the step becomes the small print.
  const blind = out && !S.finished && (out.held || out.lost || out.off);
  $('blind').textContent = blind ? text : ''; $('blind').hidden = !blind;
  $('cam').dataset.sees = kind;
  const words = kind === 'warn' && seen ? seen : text || '';
  $('sees').replaceChildren(...['not_yet', 'ready'].includes(kind) ? [el('b', '', text), ...(kind === 'not_yet' && seen ? [el('span', '', seen)] : [])] : words ? [el('span', '', words)] : []);
}
let shown;
// The line above the step: that the camera moved on by itself, for a few seconds, or that the time is up, until the next step.
function showJust(text = '', kind = '') {
  if (!text && $('just').classList.contains('rise') && Date.now() < S.risen) return;      // nothing takes it away before its time but another step
  clearTimeout(shown); const up = !text && S.timedUp && !S.finished && $('askbox').hidden;      // the question about it says so too
  $('just').textContent = text || (up ? S.t.timeup : ''); $('just').hidden = !(text || up); $('just').classList.toggle('up', up); $('just').classList.toggle('rise', kind === 'rise');
  if (kind) S.risen = Date.now() + 11900;
  if (text) shown = setTimeout(showJust, kind ? 12000 : 6000);
}
// The step as large as its place allows, so that it is read from a metre away: short steps very large, long ones smaller. Each size may cover
// only so much of the camera, so that the middle of the pan stays free as long as the words can still be read.
// What to look for (#cue) goes before a step becomes too small to read; a tap on the step shows it then.
const FITS = [[1.7, .3], [1.5, .3], [1.35, .32], [1.2, .34], [1.1, .36], [1, .4], [.92, .44], [1, .4, 1], [.92, .47, 1], [.85, .55, 1], [.78, .64, 1], [.72, 1, 1], [.85, 1, 2], [.72, 1, 2]];      // the last two: a very small window, without the ingredients
function fit() {
  const box = $('words'), text = $('cooking'), mid = $('mid'); if (S.screen !== 'cooking') return;
  if (getComputedStyle(box).display === 'contents') return fitSheet(mid);
  if (!box.clientHeight) return;
  const edges = (list, side) => [...list].filter(e => e.offsetHeight).map(e => e.getBoundingClientRect()[side]);
  const fits = most => { if (S.finished) return box.scrollHeight <= box.clientHeight + 1;
    return Math.max(...edges(text.children, 'bottom')) - Math.min(...edges(text.children, 'top')) <= box.clientHeight * most && text.scrollHeight <= text.clientHeight + 1 && row.scrollHeight <= row.clientHeight + 1; };
  const row = $('adding'); row.classList.remove('over'); mid.classList.remove('bare');
  mid.style.setProperty('--above', Math.max(44, ...edges([...$('status').children, $('camon')], 'bottom').map(y => y - box.getBoundingClientRect().top + ($('just').matches('.rise') ? 6 : 0))) + 'px');      // the lines above stay free
  for (const [f, most, tight] of FITS) { mid.style.setProperty('--fit', f); mid.classList.toggle('tight', !!tight); mid.classList.toggle('least', f < .8); mid.classList.toggle('bare', tight > 1 && $('askbox').dataset.kind !== 'what'); if (fits(most)) return; }
  row.classList.toggle('over', row.scrollHeight > row.clientHeight + 1);
}
// On an upright phone the words stand below the camera (stove.css): as large as they can be while the camera keeps most of the screen
function fitSheet(mid) {
  const row = $('adding'); row.classList.remove('over'); mid.classList.remove('bare');
  for (const [f, tight] of [[1.3], [1.15], [1], [.88], [1, 1], [.88, 1], [.76, 1]]) { mid.style.setProperty('--fit', f); mid.classList.toggle('tight', !!tight); mid.classList.toggle('least', f < .8); if ($('pic').clientHeight - 24 >= mid.clientHeight * .6) return; }
  row.classList.toggle('over', row.scrollHeight > row.clientHeight + 1);
}
// A long step covers the pan. Six seconds after it was read aloud two lines of it stay; a tap, "repeat" and a question bring all of it back.
let whole = 0;                                       // since when all of it stands there
function unfold(wait = 0) { whole = Date.now() + wait; if ($('mid').classList.contains('brief')) { $('mid').classList.remove('brief'); refit(); } }
function fold() {
  const now = $('now'), mid = $('mid'); if (S.loud) whole = Math.max(whole, Date.now());
  if (!$('askbox').hidden || S.nocam || thinking) return unfold();
  if (Date.now() - whole < 6000 || mid.classList.contains('brief') || now.offsetHeight < 3.5 * parseFloat(getComputedStyle(now).lineHeight)) return;
  mid.classList.add('brief'); refit();
}
$('now').onclick = () => $('mid').classList.contains('brief') ? unfold(9000) : $('mid').classList.toggle('cued'); addEventListener('c-step', () => {
  unfold(); $('mid').classList.remove('cued'); if (!matchMedia('(prefers-reduced-motion:reduce)').matches) $('now').animate?.([{ opacity: 0, transform: 'translateY(10px)' }, {}], { duration: 260, easing: 'ease-out' });
});
let fitting; const refit = () => { cancelAnimationFrame(fitting); fitting = requestAnimationFrame(fit); };
new MutationObserver(refit).observe($('words'), { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
{ let was = ''; new ResizeObserver(() => { const now = $('mid').clientWidth + '|' + $('mid').clientHeight; if (now !== was) { was = now; refit(); } }).observe($('mid')); }
addEventListener('c-screen', refit); document.fonts?.addEventListener?.('loadingdone', refit);
// How much of the time of this step is over, on its piece of the line above the step
function stepTime() { const m = S.recipe && S.recipe.steps[S.step]?.minutes; $('steps').children[S.step]?.style.setProperty('--at', m ? Math.min(1, S.cooked / (m * 60000)).toFixed(3) : 0); }
function renderStep() {
  tell('step');
  if (S.finished) { $('now').textContent = S.t.done; return; }
  const mins = Math.round(S.recipe.steps[S.step].minutes || 0);
  $('stepno').textContent = `${S.t.step} ${S.step + 1} / ${S.recipe.steps.length}`; $('stepmin').textContent = mins ? (S.t.about || '').replace(/\p{Nd}+/u, mins) : '';
  $('now').textContent = S.recipe.steps[S.step].say;
  $('steps').replaceChildren(...S.recipe.steps.map((_, i) => el('i', i < S.step ? 'past' : ''))); stepTime();
  $('warnstep').textContent = `${S.t.step} ${S.step + 1} / ${S.recipe.steps.length}`;
  $('cuetext').textContent = S.recipe.steps[S.step].cue || ''; $('cue').hidden = !S.recipe.steps[S.step].cue;
}
// Our own dishes are written to be read out, and were checked in every language: a model's free wording let things go in twice or forgot the rest of the butter.
// Only for a recipe the cook brought along are the words made by the voice model, in the background while the step before is cooking.
const lineKey = i => `${S.recipe.id}|${i}|${S.lang}`;
const written = s => [s.say, s.cue && `${S.t.lookfor} ${s.cue}`].filter(Boolean).map(x => /[.!?।]$/.test(x.trim()) ? x.trim() : x.trim() + (/^(hi|mr|bn|pa|od)/.test(S.lang) ? '।' : '.')).join(' ');
const line = i => S.recipe.steps[i] ? S.lines[lineKey(i)] || written(S.recipe.steps[i]) : '';
// "Step 2." and what to do. Two lines are two clips: the second is kept ready on the server, whatever is said before it.
const stepWords = i => `${S.t.step} ${i + 1}.\n${line(i)}`;
async function prepare(i) {
  if (!S.recipe || !S.recipe.steps[i] || S.lines[lineKey(i)]) return;
  const key = lineKey(i), lang = S.lang, plain = line(i);
  const made = S.recipe.id.startsWith('custom-') && (await api('/api/guide', { json: { lang, recipe_id: S.recipe.id, step: i } }).catch(() => ({}))).say;
  if (made) S.lines[key] = made;
  api('/api/speak', { json: { lang, text: made || plain } }).catch(() => {});       // the server keeps the audio ready too
}
// ---- sample video: the whole recipe without a stove. The real vision model judges every frame. ----
// The clip has one part per step (static/demo/tea.json): "not yet" first, then "done". While the app is on a step,
// only that part plays, and its last seconds repeat until the app moves on, so the clip never runs ahead of the cook.
async function startDemo() {
  const mine = S.opening = {};
  try {
    const demo = await (await fetch('/static/demo/tea.json')).json();
    if (mine !== S.opening) return;                  // something else was opened meanwhile
    stopCamera(); S.fileVideo = true; S.demo = demo; S.nocam = false; showCam();
    const v = $('video'); v.loop = false; v.src = demo.video;
    demoPart(demo.check);
    await openRecipe(demo.recipe, null, { demo: true });
    if (S.demo === demo && !(S.recipe && S.recipe.id === demo.recipe)) stopCamera();      // it could not be opened
    if (S.screen === 'confirm' && S.demo === demo && S.recipe.id === demo.recipe) goCamera();   // straight to the pan: one tap fewer
  } catch (e) { notice(e.message); }
}
function demoPart([a, b]) {
  const v = $('video'); S.demoPart = [a, b];
  v.currentTime = a; v.play().catch(() => {});
}
$('video').addEventListener('timeupdate', () => {
  if (!S.demo || !S.demoPart) return;
  const v = $('video'), [a, b] = S.demoPart;
  if (v.currentTime >= b - 0.1 || v.ended) { v.currentTime = Math.max(a, b - S.demo.hold); v.play().catch(() => {}); }
});

// lead: what is said in the same breath before it, such as "Sugar added." seen: the step before was seen to be done, so nobody pressed or said anything
// again: they came back to it, because it was not done after all. It had been cooking for so many ms, and all is in the pan
function startStep(i, { lead = '', seen = false, again = 0 } = {}) {
  shut(); S.opening = null;                          // a dish that is still loading must not replace this one
  if (S.demo) demoPart(S.demo.steps[Math.min(i, S.demo.steps.length - 1)]);
  const before = [joined(waiting.filter(w => w.put && w.good())), lead].filter(Boolean); waiting = waiting.filter(w => w.spare);
  S.run++; S.step = i; S.frames = []; S.ring = []; S.first = null; S.eyes = null; S.pan = null; S.paused = false;
  S.stepStart = S.tick = Date.now(); S.looked = 0; S.cooked = again; S.timedUp = false; S.alerted = 0; S.finished = false;
  $('warn').hidden = true; S.risen = 0; showJust(); Added.begin(again);
  show('cooking'); if (document.activeElement !== document.body && !document.activeElement.offsetParent) $('stop').focus({ preventScroll: true });
  renderStep(); showSight(null); Records.step(i);
  const text = again ? S.t.sayback : [...before, stepWords(i)].join('\n');
  if (seen) tellCook(text, { keep: 30000 }); else { Voice.stop(); say(text); }        // an answer is not cut off because the pan is ready
  prepare(i + 1);
}
// The food can look done before the cook has even heard the step, so "ready" counts only a little after it was spoken.
const settled = at => at > S.stepStart + 20000 || (!S.loud && !waiting.length && S.hushed > S.stepStart && at > S.hushed + 2500);
// "Go back", or "not yet", just after the camera has moved on: the step before goes on where it was. Later "go back" reads the step before again.
function goBack() {
  const a = S.auto; if (!a || S.screen !== 'cooking' || a.run !== S.run || Date.now() - a.at > 45000) return false;
  S.auto = null; startStep(a.step, { again: Math.max(a.cooked, 1) }); return true;
}
// During a warning, "repeat" means the warning.
function again() { unfold(); return S.finished ? sayKey('done', { interrupt: true }) : $('warn').hidden ? say(Added.question() || stepWords(S.step), { interrupt: true }) : say($('warntext').textContent, { interrupt: true, urgent: true, lang: S.warnLang }); }
function nextStep({ lead = '', seen = false } = {}) {
  if (!S.recipe || S.finished) return;
  const from = S.step, last = S.frames[S.frames.length - 1], auto = { step: from, cooked: S.cooked, at: Date.now() };
  if (last) S.snaps = [...S.snaps.filter(p => p.step !== from), { step: from, url: last }];     // kept on this page only
  if (S.step + 1 < S.recipe.steps.length) {
    startStep(S.step + 1, { lead, seen }); S.auto = seen ? { ...auto, run: S.run } : null;
    if (seen) showJust(`${S.t.step} ${from + 1}: ${S.t.ready}`);      // the camera moved on by itself, so say on screen why the step changed
    return;
  }
  learn(S.recipe.id); Records.finish(); closeTalk(); stopCamera(); S.over = Date.now();
  waiting = []; S.run++; S.paused = true; S.finished = true; $('cue').hidden = true; $('askbox').hidden = true; $('warn').hidden = true; $('just').hidden = true;
  const text = [lead, S.t.done].filter(Boolean).join('\n');
  notice(''); renderStep(); setMic(); if (seen) tellCook(text, { keep: 30000 }); else say(text, { interrupt: true });
  if (document.activeElement !== document.body && !document.activeElement.offsetParent) $('again').focus({ preventScroll: true });
}

async function watch() {                             // one check at a time, so delays never pile up
  const now = Date.now(), cooking = S.screen === 'cooking' && !S.paused && !S.finished && !!S.recipe;
  if (cooking) S.cooked += now - S.tick;             // a pause does not count
  S.tick = now;
  if (!cooking) return;
  const step = S.recipe.steps[S.step];
  if (step.minutes && !S.timedUp && S.cooked > step.minutes * 60000) { S.timedUp = true; showJust(); }       // on the screen only: aloud it is a question (chef.js)
  stepTime(); Added.time(); fold();
  if (S.busy || now < S.eased || now - S.looked < Added.gap()) return;
  const frame = grab();
  if (frame) return check(frame);
  if (!S.blank) S.blank = now;
  showSight({ off: true }); sightNote($('warn').hidden ? '' : S.nocam ? S.t.nocam : S.t.noview);
  if (S.nocam || now - S.blank > 3000) lost(S.nocam ? 'nocam' : 'noview');      // the camera needs a moment to start
  if (!S.refused) startCamera(true);                 // it may be back. Whoever said no is not asked again; a button on the page does that
}
// One look at the food. What it means for the step is decided in chef.js; here are the warning, the words on the picture and the errors.
let checking = null;
const check = frame => checking = lookAtPan(frame).finally(() => { checking = null; });
async function lookAtPan(frame) {
  const run = S.run, lang = S.lang, at = S.looked = Date.now();
  S.blank = 0; S.first = S.first || frame; S.frames = [...S.frames.slice(-1), frame];
  const taken = (S.shots.find(s => s.url === frame) || { at }).at, past = S.ring.filter(s => s.at < taken - 700).slice(Added.keen() ? -2 : -1).map(s => s.url);
  S.busy = true;
  try {
    const out = await api('/api/watch', { wait: 15000, json: { lang, recipe_id: S.recipe.id, step: S.step, cooked: Math.round(Added.cooked() / 1000),
      frames: [...new Set([S.first, ...past, frame])] } });          // how it began, a second ago, and now. When the step is about to end also two seconds ago
    if (run !== S.run || S.paused) return;
    out.same = frame === S.frames.at(-2);            // a picture that stands still proves nothing new (chef.js)
    sightNote(''); S.lost = ''; S.fails = 0;
    S.eyes = { seen: out.seen || '', sure: out.view === 'ok' ? out.sure : 'none', at };   // the voice model is told this
    showSight(out);
    // A warning goes when the pan is seen clearly and the danger is over. A cloud of steam or a hand before the camera does not take it away.
    if (out.warning || out.view === 'ok') $('warn').hidden = !out.warning;
    if (out.warning) { $('warntext').textContent = out.say; S.warnLang = out.say_lang; }
    if (out.warning) { clearWay(); tell('warning'); document.querySelector('main').scrollTop = 0; }       // nothing may cover a warning
    if (out.warning && Date.now() - S.alerted > 15000) {
      S.alerted = Date.now(); Voice.alarm();         // the beeps need no network, so they are heard at once; the words follow as soon as they are there
      const mine = S.danger = say(out.say, { interrupt: true, urgent: true, lang: out.say_lang }).then(ok => { if (!ok) S.alerted = 0; if (S.danger === mine) S.danger = null; });   // not heard: warn again
    }
    S.pan = { out, at };
    Added.pan(out.status === 'ready' && !settled(at) ? { ...out, status: 'not_yet' } : out);
  } catch (e) {
    if (e.status === 404 && Date.now() - S.refound > 20000) {      // the server restarted and lost an own recipe: give it back
      S.refound = Date.now();
      if (await fetchRecipe(S.recipe.id, S.lang, 8000).then(() => true, () => false)) return;
    }
    if (run !== S.run || S.paused) return;
    // Many cooks at once: look less often. Used up for this hour or day: hardly at all. Both are said in words, and are not "Connection lost".
    const many = ['many', 'busy'].includes(e.why), resting = many && e.later > 61;
    if (many) S.eased = Date.now() + (resting ? 300000 : 12000);
    const why = e.status === 402 ? S.t.nocredit : resting ? `${e.message} ${S.t.offline.replace(/^[^.।]*[.।]\s*/, '')}` : many ? S.t.seldom : S.t.watchself;
    showSight({ lost: why }); sightNote($('warn').hidden ? '' : why);      // a warning stays until a check says otherwise
    many ? lost(resting ? 'resting' : 'seldom', why) : e.status === 402 ? lost('nocredit') : ++S.fails > 2 && lost('offline');      // one slow answer is no lost connection
  } finally { S.busy = false; }
}

// ---- voice commands ----
const MAX_WAIT = 8000;   // if a new language takes longer to load, the command runs in the old one and the screen follows
async function heard(wav, whileSpeaking) {
  if (!$('signin').hidden) return;                    // nobody has come in yet
  const late = S.loud > 0 || Date.now() - wav.size / 32 < S.hushed + 400;      // it began right after the app's own words, so it can be their echo (32 bytes are a millisecond)
  let out, stops = S.stops;
  const offs = S.offs, was = S.screen, turn = ++S.turn, from = S.run, about = S.recipe && S.recipe.id, left = () => about !== (S.recipe && S.recipe.id);               // answers can come back in another order than they were said
  const age = S.eyes ? Math.round((Date.now() - S.eyes.at) / 1000) : 99;
  const offered = Steer.buttons();                    // what can be pressed on this page, for "press add by hand"
  const eyes = age <= 10 ? { eyes: S.eyes.seen, eyes_sure: S.eyes.sure, eyes_age: age } : {};   // older than that says little
  thinking++;
  try {
    out = await api('/api/listen', { wait: 25000, ...form({ audio: [wav, 'speech.wav'], lang: S.want, step: S.step, recipe_id: S.recipe ? S.recipe.id : '',
      talk: S.talk.join('\n'), page: Steer.page(), kitchen: Pantry.sheet(), ...(offered.length ? { buttons: offered.map(b => b.name).join('\n') } : {}), ...(S.screen === 'cooking' ? { cooked: Math.round(Added.cooked() / 1000), put: Added.put().join(',') } : {}), ...eyes }) });
  } catch (e) { if (whileSpeaking) Voice.resume(); return notice(e.message); }
  finally { thinking--; }
  if ($('notice').textContent === S.t.nonet) notice('');      // it is back
  if (offs !== S.offs && !['stop', 'wait'].includes(out.intent)) return;      // the voice was switched off meanwhile
  // The app fell silent when somebody began to speak. "Okay", "hmm" and its own echo change nothing: it goes on where it was (barge.js). Anything else ends its sentence.
  if (whileSpeaking && turn < S.applied && !['stop', 'wait'].includes(out.intent)) return Voice.resume();      // something said after it is being answered already
  const verdict = whileSpeaking || late ? Barge.verdict(out.heard || '', { intent: out.intent, quick: out.quick, open: Added.asked(), saying: S.saying }) : 'stop';
  if (verdict === 'echo' || (whileSpeaking && verdict === 'keep')) return void (whileSpeaking && Voice.resume());
  // A warning is heard out, unless they say stop or ask something
  if (whileSpeaking) { if (S.alarm && !['stop', 'wait', 'question', 'look'].includes(out.intent)) Voice.resume(); else Voice.stop(); }
  S.said = out.heard; showHeard();
  S.heard = out.heard;
  if (!left() && atStove() && await Added.heard(out)) return;      // yes, no, or the name of something that goes in (added.js)
  if (S.screen === 'home') out = Steer.meant(out);
  else { const date = ['question', 'ignore'].includes(out.intent) && Steer.kitchen(out.heard); if (date) out = { ...out, intent: 'question', reply: date }; }      // "when does the paneer expire", at the stove: answered, and the step stays
  const i = out.intent;
  if (left()) {                                      // said about a dish that is closed now: only "stop" still counts
    if (i === 'stop' || i === 'wait') { Voice.stop(); S.stops++; if (S.screen === 'cooking') { S.paused = true; sayPaused(); setMic(); } }
    return;
  }
  if (Steer.answer(out.heard)) return;               // "Remove? Say yes or no."
  if (i === 'ignore') return;                        // background chatter must not change the language either
  Records.line('you', out.heard);
  if (i === 'press') return was === S.screen && from === S.run ? Steer.push(offered[out.button]) : undefined;
  const halt = i === 'stop' || i === 'wait';
  if (halt) { Voice.stop(); Steer.stop(); S.paused = true; stops = ++S.stops; }   // before anything that can take time
  const lang = out.lang, run = S.run, screen = S.screen, content = ['choose', 'look', 'cue', 'question', 'open'].includes(i);
  if (!content && !halt && i !== 'repeat' && was !== screen) return;       // "start" was said to the page before this one
  if (content) {
    if (turn < S.applied) return;                    // out of date
    if ((i === 'choose' || i === 'open') && screen === 'cooking' && !S.finished) return sayKey('midcook');   // never drop a dish half way
    if (i === 'choose' && !Steer.sure()) return;     // something half written is on the page
    S.applied = turn; remember('Cook', out.heard);
  }
  const ready = setLanguage((S.tongue ||= Barge.tongue())(S.want, out, screen === 'cooking' && !S.finished));      // one question in Tamil does not turn the steps into Tamil (barge.js). Only content is ever "detected"; the rest keeps the language
  if (stops !== S.stops) return;                     // the user said stop after saying this
  if ((i === 'next' || i === 'previous') && from !== S.run) return;   // the step already moved while this was being heard
  if (i === 'resume' && S.finished && S.screen === 'cooking') return;
  if (i === 'resume') { S.paused = false; S.alerted = 0; }              // watch the pan again at once
  if (i === 'open') return Steer.open(out.place, ready, turn, out.asks === true ? out.heard : out.asks || '', out.named, out.spoken);
  if (i === 'next' && S.screen === 'confirm') return goCamera(true);        // on from the recipe, and on from the view of the pan
  if (i === 'next' && S.screen === 'camera') return startStep(S.from);
  if (S.screen !== 'cooking' && (i === 'previous' || i === 'next')) return Steer.turn(i);
  if (S.screen === 'home' && (i === 'start' || i === 'resume')) return Steer.start(i);
  if (S.finished && S.screen === 'cooking') {        // the dish is done: the step before is the last one, and "start" cooks it again
    if (i === 'previous') return startStep(S.step);
    if (i === 'start') return Steer.open('back');
  }
  const dish = i === 'choose' && out.matches && out.matches[0];
  const loading = dish && fetchRecipe(dish.id, lang);   // loads alongside the language, not after it
  if (loading) loading.catch(() => {});                 // openRecipe reports it
  const place = Steer.page();
  if (i !== 'question' && i !== 'look' && ready) {   // these two carry their own answer; the rest need the new language
    thinking++;
    await Promise.race([ready, new Promise(r => setTimeout(r, MAX_WAIT))]);
    thinking--;
    if (run !== S.run || screen !== S.screen || stops !== S.stops || (content && (turn < S.applied || place !== Steer.page()))) return;   // things moved on meanwhile
  }
  if (i === 'choose') {
    if (dish) return openRecipe(dish.id, lang === S.lang ? loading : null, { aloud: true });
    return sayKey('notfound', { interrupt: true });
  }
  if (halt) { if (S.paused) sayPaused(); return; }
  if (i === 'resume' && S.screen === 'cooking') { return say(S.recipe && stepWords(S.step), { interrupt: true }); }
  if (i === 'start' || i === 'resume' || (i === 'yes' && S.screen !== 'cooking' && (S.screen !== 'camera' || S.viewed))) {      // "okay" to "move the camera closer" starts nothing
    if (S.screen === 'confirm') return goCamera(true);
    if (S.screen === 'camera') return startStep(S.from);
    S.paused = false; return;
  }
  if (S.screen === 'cooking') {
    if (i === 'next') return Added.next(out.quick);  // more than the bare word: a look at the pan first
    if (i === 'yes' || i === 'no') return;           // nothing was asked (added.js): a bare "okay" only means they heard, and must not skip a step
    if (i === 'previous') return goBack() || startStep(Math.max(S.step - 1, 0));
    if (i === 'repeat') return again();
    if (i === 'cue') { const c = S.recipe.steps[S.step].cue; return say(c ? `${S.t.lookfor} ${c}` : line(S.step), { interrupt: true }); }
  }
  if (i === 'repeat') return say(S.last, { interrupt: true, lang: S.lastLang });
  let reply = out.reply;
  if (i === 'look') {
    thinking++;                                      // an answer is on the way: nothing else is said before it
    try {
      const frame = await closeUp();
      if (!frame) { if (['camera', 'cooking'].includes(S.screen) && !S.finished) await startCamera(true); return sayKey(S.nocam ? 'nocam' : 'noview'); }      // elsewhere nobody would see that the camera is on
      reply = (await api('/api/look', { json: { lang, question: out.heard, frames: [frame], recipe_id: S.recipe ? S.recipe.id : '', step: S.step } })).reply;
    } catch (e) { notice(e.message); return void say(e.message, { interrupt: true, spare: '#offline' }); }      // they asked aloud, so they are answered aloud
    finally { thinking--; }
    if (stops !== S.stops || turn < S.applied || left()) return;
  }
  if (reply) { Records.line('app', reply); say(reply, { interrupt: true, lang, turn, logged: true }); }
}

// ---- under the hood ----
let lastTrace = 0;
function addEntry(e) {
  const box = el('div', 'entry' + (e.ok ? '' : ' bad'), '');
  const head = el('div', 'head', '');
  head.append(el('b', '', e.product), el('span', '', e.ms == null ? '' : `${(e.ms / 1000).toFixed(1)} s`));
  box.append(head, el('small', '', e.model));
  if (e.sent) box.append(el('pre', '', '→ ' + e.sent));
  box.append(el('pre', 'got', '← ' + e.got));
  $('log').prepend(box);
  while ($('log').children.length > 60) $('log').lastChild.remove();
}
const logLocal = text => addEntry({ product: 'App decision', model: 'in your browser', sent: '', got: text, ok: true });
async function pollTrace() {
  try {
    for (const e of await api('/api/trace?after=' + lastTrace)) { lastTrace = e.id; addEntry(e); }
  } catch (_) {}
  setTimeout(pollTrace, 1000);
}
function hoodOpen() { shut(); hood(true); $('closehood').focus(); }
$('closehood').onclick = () => hood(false);

// ---- buttons ----
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { if (Date.now() - S.over > 1200) show(b.dataset.go); });      // the second of two quick taps on Next must not close the finished dish
$('back').onclick = () => go($('back'), () => Way.back());
$('toback').onclick = () => Way.back();
document.querySelector('.top').addEventListener('click', e => { if (S.screen === 'home' && e.target.closest('#back')) { e.stopImmediatePropagation(); Way.back(); } }, true);      // before any page has its own idea of Back
$('openleft').onclick = () => panel('left');
$('openright').onclick = () => panel('right');
$('whole').onclick = () => $('talk').hidden ? openTalk() : closeTalk();
addEventListener('resize', layout);
document.querySelector('main').addEventListener('scroll', e => {      // on a phone the voice bar on top shrinks once you read on
  const y = e.target.scrollTop, small = document.body.classList.contains('scrolled');
  if (S.screen === 'home' && (small ? y < 4 : y > (innerWidth < 760 ? 90 : 40) && e.target.scrollHeight - e.target.clientHeight > 260)) document.body.classList.toggle('scrolled');
}, { passive: true });
$('mid').addEventListener('click', e => {             // a tap beside an open drawer only closes it
  const d = document.body.dataset;
  if (d.size === 'phone' && (d.left === 'open' || d.right === 'open') && (e.target === $('mid') || e.target.closest('main, .top'))) { e.stopPropagation(); e.preventDefault(); shut(); }
}, true);
new ResizeObserver(() => {                           // how far up the drawers must stop, so that Stop stays in reach
  const page = atStove() ? $('acts').getBoundingClientRect().top - 10 : document.querySelector('main').getBoundingClientRect().bottom;      // at the stove the buttons lie on the camera
  document.documentElement.style.setProperty('--foot', Math.max(0, innerHeight - page) + 'px');
}).observe(document.querySelector('main'));
addEventListener('keydown', e => { if (e.key === 'Escape') { shut(); hood(false); } });
$('stop').onclick = () => {                          // the same as saying "stop" and "resume"
  if (S.paused) { S.paused = false; S.alerted = 0; say(stepWords(S.step), { interrupt: true }); }
  else { Voice.stop(); S.paused = true; S.stops++; sayPaused(); }
  setMic();
};
$('tocamera').onclick = () => goCamera();
$('start').onclick = () => startStep(S.from);
// Two quick taps are one: a step must not be skipped by a wet thumb. The button is the cook's own decision, so nothing is asked.
$('next').onclick = () => { if (Date.now() - S.stepStart > 700) nextStep(); };
$('repeat').onclick = again;
$('sample').onchange = async e => {
  const file = e.target.files[0]; if (!file) return;
  stopCamera(); S.fileVideo = true; S.nocam = false; showCam();
  $('video').src = URL.createObjectURL(file); $('video').loop = true; await $('video').play();
};
$('begin').onclick = async () => {
  if (S.begun) return; S.begun = true;
  const open = () => { $('begin').hidden = true; $('app').inert = !$('signin').hidden; arrive(); };
  if (S.t.what) open(); else booted.then(open);
  Voice.wake(meter).catch(() => {}); const deaf = await Ears.start();
  const awake = () => { if (navigator.wakeLock && !document.hidden) navigator.wakeLock.request('screen').catch(() => {}); };
  awake(); document.addEventListener('visibilitychange', awake);       // the phone drops it whenever the app is hidden
  await booted; if (deaf) notice(S.t.nomic);
  const link = new URLSearchParams(location.search), asked = decodeURIComponent(location.pathname.split('/')[2] || '') || link.get('dish'), page = link.get('open');      // a shared link opens its dish; the menu of the home page opens a page
  const go = S.go, was = !go && Way.resume();                          // after a reload: where the cook was
  if (!was && ['search', 'saved', 'inventory', 'profile'].includes(page)) view(page);
  // That it cannot smell gas is said once on every device; it always stands on the page with the camera.
  let known = false; try { known = !!localStorage.getItem('culnisense.safety'); } catch {}
  const greet = (...keys) => say(keys.map(k => S.t[k]).join('\n'), { logged: true }).then(() => { const text = S.saying; if (!known) setTimeout(() => { if (S.saying === text) try { localStorage.setItem('culnisense.safety', '1'); } catch {} }, 6000); }), first = known ? [] : ['safety'];      // not if it was cut off
  if (go && go.place) { if (!known) greet('safety'); Steer.open(go.place, null, 0, go.heard || ''); }      // said on the home page (landing/listen.js)
  else if (!was && asked) openRecipe(asked, null, { interrupt: false, ...(go ? { aloud: true } : {}), after: !known && Promise.race([greet('safety'), new Promise(r => setTimeout(r, 4000))]) });
  else if (was) { if (!known) greet('safety'); }
  else greet(...(Voice.listening ? [...first, 'say'] : ['chef', ...first]));      // by touch the chef says hello, and asks for nothing
};

// Who comes from the home page by voice has tapped already. Where the browser lets this page speak without another tap (Chrome, and Safari once it may listen), the start page goes by itself.
try { const said = JSON.parse(sessionStorage.getItem('culnisense.go')); sessionStorage.removeItem('culnisense.go'); if (said && Date.now() - said.at < 20000) S.go = said; } catch {}
if (S.go) (async () => {
  let ears, test; try {
    ears = await navigator.mediaDevices.getUserMedia({ audio: true }); test = new (window.AudioContext || window.webkitAudioContext)();
    await Promise.race([test.resume(), new Promise(r => setTimeout(r, 800))]); if (document.readyState !== 'complete') await new Promise(r => addEventListener('load', r, { once: true }));      // the ears come after this file
    if (test.state === 'running' && !S.begun) $('begin').click();
  } catch {} finally { test?.close().catch(() => {}); setTimeout(() => ears?.getTracks().forEach(t => t.stop()), 4000); }
})();
$('app').inert = !$('begin').hidden;                   // behind the start page nothing can be reached
const booted = (async () => {
  const pause = () => { $('begin').querySelector('.lead').textContent = 'Waiting for the server…'; return new Promise(r => setTimeout(r, 3000)); };
  while (!S.cfg) await api('/api/config', { wait: 60000 }).then(c => { S.cfg = c; }, pause);      // a free server needs a moment to wake up
  const cfg = S.cfg;
  Media = await fetch('/static/media.json').then(r => r.json()).catch(() => ({}));
  layout(); setView('browse');
  // Every visit begins in English, and the first words in another language change it. Only a page that is loaded again goes on as it was, so that a dish on the stove does.
  let tongue = S.go ? S.go.lang : ''; try { if (performance.getEntriesByType('navigation')[0]?.type === 'reload') tongue = sessionStorage.getItem('culnisense.lang') || ''; localStorage.removeItem('culnisense.lang'); } catch {}
  if (/^(hi|mr|ta|te|kn|ml|bn|gu|pa|od)-IN$/.test(tongue)) S.lang = tongue;
  while (!S.t.what) { await setLanguage(S.lang); if (!S.t.what) await pause(); }
  if (!cfg.ready) notice(S.t.nokey || 'Add SARVAM_API_KEY to .env and restart.');
  setInterval(watch, 500);
  setInterval(takeShot, 350);
  pollTrace();
})();
booted.then(Rescue.ready);
