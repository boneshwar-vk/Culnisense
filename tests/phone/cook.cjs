// The cooking page of the phone without a browser: the real say, tellCook, hush, lost, startStep, watch and heard of static/app.js with added.js, chef.js and barge.js,
// on a page that only remembers what is set on it, with a clock that is moved by hand, a scripted camera and a scripted cook. Prints, as JSON, what was said and when.
// The parts of app.js are cut out by their first lines; what is only for the eye or belongs to other pages does nothing.
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..', '..', 'static'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), js = read('app.js');
const part = (from, to) => { const i = js.indexOf(from), j = js.indexOf(to, i); if (i < 0 || j < 0) throw new Error('not found in app.js: ' + (i < 0 ? from : to)); return js.slice(i, j); };
const CODE = [part('const $ =', '// The mark every food in India'), part('const el =', 'let Media'), part('let thinking', 'function show(name)'), part('let shown;', '// The step as large as'),
  part('function renderStep()', '// ---- sample video'), part('// lead: what is said in the same breath', '// ---- under the hood'), part("$('stop').onclick", "$('sample').onchange"), read('chef.js'), read('barge.js'), read('added.js')].join('\n');
const { strings, recipes } = JSON.parse(fs.readFileSync(0, 'utf8'));

function page(recipe) {
  let t = 1e6, id = 0, shots = 0; const timers = new Map(), byId = {}, on = {}, said = [], sent = [];
  const world = { added: () => ({}), watch: () => ({}), listen: {} };
  const later = (f, ms = 0, every = 0) => { timers.set(++id, { f, at: t + ms, every }); return id; };
  const nothing = new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => 0 : k === 'then' || k === Symbol.iterator ? undefined : nothing, apply: () => undefined, set: () => true });
  const node = () => { const cls = new Set(); return { hidden: false, textContent: '', dataset: {}, style: { setProperty() {} }, children: [], offsetParent: {}, append(...x) { this.children.push(...x); }, replaceChildren(...x) { this.children = x; }, setAttribute() {}, focus() {},
    querySelector: () => null, classList: { add: c => cls.add(c), remove: c => cls.delete(c), contains: c => cls.has(c), toggle: (c, is = !cls.has(c)) => is ? cls.add(c) : cls.delete(c) } }; };
  const body = node();
  // The loudspeaker: one clip after the other. It holds as soon as somebody speaks (audio.js), and then goes on, or stops
  let queue = [], now = null;
  const start = () => { if (now || !(now = queue.shift())) return; said.push(now.note = { t: (t - 1e6) / 1000, text: now.text, cut: false, held: 0 }); run(); }, run = () => { now.began = t; now.timer = later(end, now.left); }, end = () => { const n = now; now = null; n.ok(); start(); };
  const Voice = { ready: true, listening: true, alarm() { said.push({ t: (t - 1e6) / 1000, text: '(beeps)' }); },
    play: clips => new Promise(ok => { const text = clips.join(' '); queue.push({ text, ok, left: 300 * text.split(/\s+/).length }); start(); }),
    hold() { if (now && now.timer) { timers.delete(now.timer); now.timer = 0; now.left -= t - now.began; now.note.held++; } },
    resume() { if (now && !now.timer) run(); }, stop() { const all = [now, ...queue].filter(Boolean); if (now) { timers.delete(now.timer); now.note.cut = true; } now = null; queue = []; all.forEach(n => n.ok()); } };
  const answer = (url, j) => url === '/api/speak' ? { text: j.text, audio: j.text.split('\n') } : url === '/api/watch' ? { status: 'not_yet', view: 'ok', seen: '', sure: 'high', warning: false, soon: false, rising: false, ...world.watch(j) }
    : url === '/api/added' ? { held: '', held_id: '', other: '', in_pan: [], guessed: false, sure: 'high', added: [], gone: '', ...world.added(j) } : url === '/api/listen' ? { reply: '', lang: 'en-IN', detected: false, ...world.listen } : url === '/api/guide' ? { say: world.guide || '' } : { id: '' };
  const env = {
    document: { getElementById: i => byId[i] ||= Object.assign(node(), { id: i }), createElement: node, body, querySelector: node, activeElement: body }, window: {}, CustomEvent: class { constructor(type) { this.type = type; } }, addEventListener: (k, f) => (on[k] ||= []).push(f), dispatchEvent: e => (on[e.type] || []).forEach(f => f(e)),
    Date: { now: () => t }, setTimeout: later, clearTimeout: i => timers.delete(i), setInterval: (f, ms) => later(f, ms, ms), AbortSignal: { timeout: () => ({}) }, FormData: class { append(k, v) { this[k] = v; } },
    fetch: (url, o = {}) => new Promise((ok, no) => { const j = typeof o.body === 'string' ? JSON.parse(o.body) : o.body; sent.push({ t: (t - 1e6) / 1000, url, j }); later(() => world.down || (world.mute && url === '/api/speak') ? no(new Error('down')) : ok({ ok: true, status: 200, json: async () => answer(url, j) }), (world.slow || {})[url] || 200); }),
    Voice, Rescue: { wait: () => () => {} }, Way: { overs: () => [] }, Steer: { page: () => 'pan', stop() {}, sure: () => true, open() {}, turn() {}, buttons: () => [], answer: () => false, kitchen: () => '', meant: out => out }, Pantry: { sheet: () => '' }, Records: nothing, armed: false, unfold() {}, fold() {}, stepTime() {}, shut() {}, showSight() {}, showHeard() {}, clearWay() {}, learn() {}, closeTalk() {}, stopCamera() {}, startCamera() {}, demoPart() {},
    setLanguage() {}, fetchRecipe: async () => {}, openRecipe() {}, goCamera() {}, closeUp: async () => 'close', canSee: () => !world.blind, grab: () => world.blind ? null : 'picture ' + shots, navigator: {}, location: {}, matchMedia: nothing,
  };
  const app = new Function(...Object.keys(env), `${CODE}\nfunction show(name) { S.screen = name; tell('screen'); }\nreturn { S, $, Added, heard, startStep, watch, keepClips };`)(...Object.values(env)), { S, $, Added } = app;
  for (const i of ['askbox', 'warn', 'just', 'signin', 'notice', 'cue']) $(i).hidden = true; $('signin').hidden = true;
  Object.assign(S, { t: strings, recipe, screen: 'camera' });
  later(app.watch, 500, 500); later(() => { const url = 'picture ' + ++shots; S.moved = t; S.shots = [{ at: t, url, score: 1 }]; if (shots % 3 === 0) S.ring = [...S.ring.slice(-3), S.shots[0]]; }, 350, 350);
  const settle = () => new Promise(setImmediate);
  const go = async s => { const end = t + s * 1000; for (await settle(); ;) { let k = 0, n = null; for (const [i, x] of timers) if (!n || x.at < n.at) { k = i; n = x; } if (!n || n.at > end) break; t = Math.max(t, n.at); if (n.every) n.at = t + n.every; else timers.delete(k); n.f(); await settle(); } t = end; };
  const until = async (is, most = 60) => { for (let i = 0; i < most * 4 && !is(); i++) await go(0.25); return is(); };
  return { S, $, Added, world, sent, said, go, until, texts: (from = 0) => said.slice(from).map(s => s.text), last: () => said.at(-1), talking: () => !!now,
    keepClips: app.keepClips, begin: async (i = 0) => { app.startStep(i); await until(() => said.length && !now); },
    // during: the app is speaking, so it holds first (a fresh sentence of the cook takes half a second to say)
    hear: async (text, intent, { during = !!now, reply = '', quick = false } = {}) => { world.listen = { heard: text, intent, reply, quick }; if (during) Voice.hold(); app.heard({ size: 16000 }, during); await go(0.6); },
    holds: (id, sure = true) => { world.added = () => id ? { held: id, held_id: id, guessed: !sure, sure: sure ? 'high' : 'medium' } : {}; }, step: () => S.step + 1, ask: () => $('askbox').hidden ? '' : $('askline').textContent };
}

// A whole dish: each thing is held for 4 s and put in, one after the other; then the food takes its time and is ready
async function dish(recipe) {
  const p = page(recipe); let step = -1, since = 0, clock = 0; await p.begin();
  const where = () => { const l = recipe.steps[step].adds || [], s = clock - since - 6, k = Math.floor(s / 8); return { held: s >= 0 && s - k * 8 < 4 ? l[k]?.id : '', inn: s < 0 ? [] : l.slice(0, k + (s - k * 8 >= 4 ? 1 : 0)).map(a => a.id), all: s > l.length * 8 }; };
  p.world.added = j => { const w = where(); return { held: w.held || '', held_id: j.left.includes(w.held) ? w.held : '', in_pan: w.inn.filter(i => j.left.includes(i) && !/sugar|salt/.test(i)) }; };
  p.world.watch = () => ({ status: where().all && clock - since > recipe.steps[step].adds.length * 8 + recipe.steps[step].minutes * 50 ? 'ready' : 'not_yet' });
  for (; clock < 7200 && !p.S.finished; clock++) { if (p.S.step !== step) { step = p.S.step; since = clock; } await p.go(1); }
  await p.go(8); return p.said;
}

const SCENES = {
  async things() {                                   // tea leaves and sugar go in: named, asked about, said to be in
    const p = page(recipes.tea), out = {}; await p.begin(1); await p.go(6); out.step = p.texts();
    p.holds('tea'); await p.go(4.2); p.holds(''); await p.go(9); out.quick = p.texts(1);
    let n = p.said.length; p.holds('sugar', false); await p.go(6); out.ask = [p.texts(n), p.ask()]; await p.hear('yes', 'yes'); out.answered = p.ask(); n = p.said.length; await p.go(3); p.holds(''); await p.go(9); out.sugar = p.texts(n);
    const q = page(recipes.paneer); await q.begin(0); n = q.said.length; q.holds('oil'); await q.go(12); out.long = q.texts(n); n = q.said.length;
    q.holds(''); await q.until(() => q.Added.put().includes('oil')); q.holds('butter'); await q.go(4); q.holds(''); await q.go(9); out.both = q.texts(n);
    n = q.said.length; await q.hear('no, that was onion', 'no'); await q.go(4); out.corrected = [q.Added.put(), q.texts(n)];
    n = q.said.length; const was = q.Added.put().length; q.$('adding'); const row = q.$('cooking').children[0]; row.children.find((b, i) => recipes.paneer.steps[0].adds[i].id === 'cashew').onclick(); await q.go(3); out.tapped = [q.Added.put().length - was, q.texts(n)];
    n = q.said.length; const put = q.Added.put().length; await q.hear('the cardamom is not hot', 'question', { reply: 'Wait a little.' }); await q.go(3); out.chat = [q.Added.put().length - put, q.texts(n)];
    const r = page(recipes.tea); await r.begin(1); n = r.said.length; await r.hear('I put the tea leaves and the sugar in', 'ignore'); await r.go(3); out.told = [r.Added.put(), r.texts(n)]; return out;
  },
  async okay() {                                     // a long answer, with a question of the app waiting behind it
    const p = page(recipes.tea), out = {}; await p.begin(1); for (const id of ['tea', 'sugar']) { p.holds(id); await p.go(4.2); p.holds(''); await p.go(5); } await p.until(() => !p.talking());
    await p.hear('tell me about tea', 'question', { reply: Array(40).fill('word').join(' ') }); const long = p.last(); p.S.cooked = 1e7; await p.go(2); out.waits = [p.Added.open(), p.last() === long];
    await p.hear('okay', 'yes'); out.okay = [p.step(), long.cut, long.held]; await p.go(1); out.on = p.talking();
    { const q = page(recipes.tea); await q.begin(1); await q.hear('tell me about tea', 'question', { reply: Array(40).fill('word').join(' ') }); q.S.cooked = 1e7; await q.go(2); const waits = q.Added.open(); await q.hear('the lid is on the pot', 'yes'); await q.go(1); out.early = [waits, q.step()]; } await p.until(() => p.last() !== long); out.asks = [p.last().text, long.cut]; await p.go(0.5);
    await p.hear('okay', 'yes'); await p.go(1); out.now = [p.step(), p.last().text]; return out;
  },
  async done() {                                     // the time is over: it says that it takes longer, asks nothing, and goes on by itself. "Go back" and "not yet" bring the step back
    const p = page(recipes.tea), out = {}; await p.begin(0); p.holds('water'); await p.go(4.2); p.holds(''); await p.go(6); let n = p.said.length;
    await p.go(recipes.tea.steps[0].minutes * 60 + 8); const due = p.texts(n); out.over = [due, p.ask(), p.step()]; n = p.said.length; await p.go(75); out.again = [p.texts(n), p.ask()];
    out.frames = [Math.max(...p.sent.filter(s => s.url === '/api/watch').slice(0, 8).map(s => s.j.frames.length)), p.sent.filter(s => s.url === '/api/watch').at(-1).j.frames.length];
    n = p.said.length; p.world.watch = () => ({ status: 'ready' }); await p.until(() => p.step() === 2, 20); await p.go(4); out.on = [p.step(), p.texts(n)]; p.world.watch = () => ({}); n = p.said.length; await p.hear('go back', 'previous'); await p.go(4); out.back = [p.step(), p.texts(n), p.Added.put()];
    p.world.watch = () => ({ status: 'ready' }); await p.go(15); out.stays = p.step(); await p.go(25); out.goes = p.step(); n = p.said.length; await p.hear('not yet', 'no'); await p.go(3); out.notyet = [p.step(), p.texts(n)];
    p.world.watch = () => ({}); await p.hear('next', 'next', { quick: true }); await p.go(60); n = p.said.length; await p.hear('go back', 'previous'); await p.go(3); out.later = [p.step(), p.texts(n)]; return out;
  },
  async missing() {                                  // it looks done, and nobody saw the tea leaves and the sugar
    const p = page(recipes.tea), out = {}; await p.begin(1); await p.go(110); let n = p.said.length; p.world.watch = () => ({ status: 'ready' }); await p.go(12); out.ask = [p.texts(n), p.ask(), p.step()];
    n = p.said.length; await p.hear('no', 'no'); await p.go(10); out.no = [p.texts(n), p.step()]; await p.go(45); out.again = p.texts(n).filter(x => /^I did not see/.test(x)).length; n = p.said.length; await p.hear('yes', 'yes'); await p.go(1); out.yes = [p.step(), p.texts(n)];
    const q = page(recipes.tea); await q.begin(1); await q.go(110); q.world.watch = () => ({ status: 'ready' }); await q.go(45); out.alone = q.step(); return out;
  },
  async next() {                                     // "I think it is done": a look at the pan, then a word about it, then on
    const p = page(recipes.tea), out = {}; await p.begin(0); await p.until(() => p.S.pan && p.S.busy === false); p.S.pan = null; p.S.looked = 1e12; const n = p.said.length, m = p.sent.length;
    await p.hear('next', 'next'); await p.go(1.5); out.order = p.sent.slice(m).map(s => s.url).filter(u => /listen|watch|speak/.test(u)); out.ask = [p.step(), p.texts(n), p.ask()]; p.S.looked = 0;
    await p.hear('next', 'next', { quick: true }); await p.go(1); out.yes = [p.step(), p.last().text]; await p.go(6); p.$('next').onclick(); p.$('next').onclick(); await p.go(1); out.pressed = [p.step(), p.last().text]; return out;
  },
  async warning() {                                  // smoke: beeps and words, which only Stop ends; Resume says the step again
    const p = page(recipes.tea), out = {}, smoke = { warning: true, listed: false, say: 'Smoke! Turn off the flame at once and move the pan away.', say_lang: 'en-IN' }; await p.begin(0); await p.go(3);
    p.world.watch = () => smoke; let n = p.said.length; await p.until(() => /^Smoke/.test(p.last().text)); out.warned = [p.texts(n), !p.$('warn').hidden]; let w = p.last(); await p.hear('okay', 'yes'); out.okay = [w.cut, w.held, p.talking()]; await p.hear('no the spoon is over there', 'no'); out.chat = [w.cut, p.talking()];
    await p.until(() => p.last() !== w); await p.until(() => /^Smoke/.test(p.last().text) && p.talking()); w = p.last(); n = p.said.length; p.$('stop').onclick(); await p.go(4); out.stopped = [w.cut, p.S.paused, p.texts(n), p.$('warn').hidden];
    const m = p.sent.length; n = p.said.length; await p.go(60); out.still = [p.said.length - n, p.sent.slice(m).filter(s => /watch|added/.test(s.url)).length]; p.world.watch = () => ({}); p.$('stop').onclick(); await p.go(6); out.resumed = [p.S.paused, p.texts(n)];
    n = p.said.length; p.world.watch = () => smoke; await p.until(() => /^Smoke/.test(p.last().text)); p.$('stop').onclick(); await p.go(2); p.$('stop').onclick(); await p.go(7); out.again = p.texts(n).map(x => x.slice(0, 6)); return out;
  },
  async lost() {                                     // the connection goes, comes back, and flickers
    const p = page(recipes.tea), out = {}; await p.begin(0); const n = p.said.length; p.S.kept['#offline'] = [strings.offline]; p.world.down = true; await p.go(30); out.once = p.texts(n); p.world.down = false; await p.go(6); p.world.down = true; await p.go(15); out.flicker = p.texts(n).length;
    p.world.down = false; await p.go(70); p.world.down = true; await p.go(10); out.later = p.texts(n).filter(x => x === strings.offline).length; p.world.down = false; await p.go(5);
    { const q = page(recipes.tea); await q.begin(0); await q.hear('tell me about tea', 'question', { reply: Array(40).fill('word').join(' ') }); const k = q.said.length; q.world.down = true; await q.go(4); const gone = q.S.lost; q.world.down = false; await q.go(20); out.passed = [gone, q.texts(k)]; }
    p.holds('water'); await p.go(5); p.holds(''); await p.go(8); out.back = [p.last().text, p.$('notice').hidden]; return out;
  },
  async rising() {                                   // milk: "soon" once; rising breaks into an answer, and a "soon" that still waits is dropped
    const p = page(recipes.tea), out = {}, long = Array(40).fill('word').join(' '); await p.begin(2); let n = p.said.length; p.world.watch = () => ({ soon: true }); await p.go(40); out.soon = p.texts(n);
    const q = page(recipes.tea); await q.begin(2); await q.hear('tell me about milk', 'question', { reply: long }); const a = q.last(); n = q.said.length; q.world.watch = () => ({ soon: true }); await q.go(3); out.queued = q.said.length - n;
    q.world.watch = () => ({ soon: true, rising: true }); await q.go(4); out.broke = [a.cut, q.texts(n)]; q.world.watch = () => ({}); await q.go(20); out.after = q.texts(n); return out;
  },
  async loud() {                                     // the milk rises: on the picture, and heard also when the server gives no speech
    const up = async (before, during = async () => {}) => { const p = page(recipes.tea); await before(p); await p.begin(2); const n = p.said.length, m = p.sent.length; p.world.mute = true; p.world.watch = () => ({ rising: true }); await p.until(() => p.sent.slice(m).some(s => s.url === '/api/speak') || p.said.length > n, 10); await during(p); await p.go(3); return [p, p.texts(n), p.sent.slice(m).filter(s => s.url === '/api/speak').length]; };
    const out = {}, [p, beeps] = await up(async () => {}); out.beeps = beeps; const just = p.$('just'); out.shown = [just.textContent, just.hidden, just.classList.contains('rise')]; p.world.watch = () => ({}); p.S.cooked = 1e7; await p.go(5); out.stays = just.textContent; await p.go(9); out.gone = just.classList.contains('rise');
    out.paused = (await up(async () => {}, async q => q.$('stop').onclick()))[1]; out.kept = (await up(async q => { q.keepClips(); await q.go(1); })).slice(1);
    const s = page(recipes.tea); await s.begin(2); s.world.watch = () => ({ soon: true }); await s.go(8); out.soon = [s.$('just').textContent, s.$('just').classList.contains('rise')]; return out;
  },
  async slow() {                                     // the look at the hands takes eight seconds: the pan is looked at all the same, and never two looks at the hands at once
    const p = page(recipes.tea); await p.begin(1); await p.go(5); p.world.slow = { '/api/added': 8000 }; const m = p.sent.length; await p.go(16); const l = p.sent.slice(m).map(s => s.url); return { watch: l.filter(u => u === '/api/watch').length, added: l.filter(u => u === '/api/added').length };
  },
  async own() {                                      // a recipe the cook brought along, without times or signs to look for
    const p = page(recipes.own), out = {}; p.world.guide = 'Now peel two potatoes, please.'; await p.begin(0); await p.go(40); out.asked = p.texts(); const n = p.said.length; await p.hear('next', 'next', { quick: true }); await p.go(1); out.next = p.texts(n); await p.go(40); await p.hear('next', 'next', { quick: true }); await p.go(4); out.end = [p.S.finished, p.last().text];
    const q = page(recipes.sign); q.world.watch = () => ({ status: 'unsure', view: 'unclear' }); await q.begin(0); await q.go(170); out.patient = q.texts().length; await q.go(30); out.sign = q.texts(1); return out;
  },
};
(async () => {
  const out = { tea: await dish(recipes.tea), paneer: await dish(recipes.paneer) }; for (const k in SCENES) out[k] = await SCENES[k]();
  console.log(JSON.stringify(out)); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
