// Cooks both dishes of static/xr/xr.js without a browser: its own code for beats, voice, ears and steps, with a scripted camera, a clock that is moved by hand,
// and nothing drawn. Prints, as JSON, what was said and when. The parts are cut out of the file by their headings.
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..', '..', 'static'), js = fs.readFileSync(path.join(ROOT, 'xr', 'xr.js'), 'utf8');
const Chef = require(path.join(ROOT, 'chef.js')), bargeFile = path.join(ROOT, 'barge.js'), Barge = fs.existsSync(bargeFile) ? require(bargeFile) : { verdict: () => 'stop', yes: () => false };
const part = (from, to) => { const i = js.indexOf(from), j = js.indexOf(to, i); if (i < 0 || j < 0) throw new Error('not found in xr.js: ' + (i < 0 ? from : to)); return js.slice(i, j); };
const CODE = [part('const PANEER = [', '// ---- the scene ----'), part('let voiceOn = false', 'async function speakLanguage'), part('async function heard(', '// ---- the moments of the recipe'), part('// ---- the moments of the recipe', '// Over the pan: only what this step still needs'),
  part('async function lookAtPan()', '// ---- hands, controllers')].join('\n');
const nothing = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? undefined : nothing, apply: () => nothing, construct: () => nothing, set: () => true });      // whatever is only for the eye

function page(tea) {
  let t = 0, id = 0, beats = 0; const timers = new Map(), said = [], playing = { end: null }, world = { added: () => ({}), watch: () => ({}), listen: {} };
  const later = (f, ms, every) => { timers.set(++id, { f, at: t + ms, every }); return id; }, env = {
    TEA: tea, RECIPE: tea ? 'tea' : 'paneer-butter-masala', Chef, Barge, window: {}, stage: nothing, unit: nothing, THREE: nothing, V: () => nothing, clamp: (v, a, b) => Math.min(b, Math.max(a, v)), Sound: nothing, buzz() {}, $: () => nothing, under: async () => {}, Audio: nothing,
    performance: { now: () => t }, Date: { now: () => t }, setTimeout: (f, ms) => later(f, ms), clearTimeout: i => timers.delete(i), setInterval: (f, ms) => later(f, ms, ms), FormData: class { append() {} },
    video: nothing, stream: { active: true }, busy: false, spying: false, first: null, handAngle: null, crop: () => [0, 0, 1], inView: () => true, grab: () => 'picture ' + ++beats, picture: () => 'picture ' + ++beats, facing: () => ({ angle: 0, away: 1 }), falling: null, taking: null, accept() {}, byHand() {}, speakLanguage() {}, openHood() {},
    Voice: { alarm() {}, resume() { said.push([t / 1000, '(goes on)']); }, stop() { const e = playing.end; playing.end = null; if (e) { timers.delete(e.id); e.ok(); } }, play: clips => new Promise(ok => { said.push([t / 1000, clips[0]]); playing.end = { ok, id: later(() => { playing.end = null; ok(); }, 300 * clips[0].split(/\s+/).length) }; }) },
    api: (url, o = {}) => new Promise((ok, no) => { const j = o.json || {}; const out = url === '/api/speak' ? { text: j.text, audio: [j.text.replace(/\n/g, ' ')] } : url === '/api/added' ? { held: '', held_id: '', in_pan: [], guessed: false, sure: 'high', added: [], gone: '', ...world.added(j) } : url === '/api/watch' ? { status: 'not_yet', view: 'ok', seen: '', sure: 'high', warning: false, soon: false, ...world.watch(j) } : url === '/api/listen' ? world.listen : { id: '' }; later(() => ok(out), 400); })
  };
  const names = Object.keys(env).filter(k => !new RegExp(`^(let|const) (.*, )?${k} = |^(async )?function ${k}\\(`, 'm').test(CODE));      // what the cut-out parts do not have themselves
  const app = new Function(...names, CODE + '\nvoiceOn = true; return { X, heard, next, enter, start, put, BEATS, SAY, STEPS, tap: n => n === "back" ? (yesNo() ? refuse() : back()) : next(), begin() { X.real = true; X.phase = "cook"; start(); }, at: () => ({ ...BEATS[X.beat], i: X.beat }), open: asks };')(...names.map(k => env[k]));
  const breathe = async () => { for (let i = 0; i < 12; i++) await null; };
  const run = async ms => { const end = t + ms; for (await breathe(); ;) { const [k, n] = [...timers].sort((a, b) => a[1].at - b[1].at)[0] || []; if (!n || n.at > end) break; t = Math.max(t, n.at); if (n.every) n.at = t + n.every; else timers.delete(k); n.f(); await breathe(); } t = end; };
  return { ...app, world, said, run, hear: async (text, intent, during = false, reply = '', quick = false) => { world.listen = { heard: text, intent, lang: 'en-IN', reply, quick }; app.heard({}, during); await run(500); } };
}

async function cook(tea, recipe) {                                         // each thing is held for 3 s and put in; then the food takes its time, and is ready
  const p = page(tea); p.X.recipe = recipe; let step = -1, since = 0, clock = 0, turns = 0; p.begin();
  const plan = () => p.BEATS.filter(b => b.add && b.s === step).map(b => b.add), where = () => { const t = clock - since - 4, k = Math.floor(t / 6), l = plan(); return { held: t >= 0 && t - k * 6 < 3 ? l[k] : '', inn: t < 0 ? [] : l.slice(0, k + (t - k * 6 >= 3 ? 1 : 0)), all: t > l.length * 6 }; };
  p.world.added = j => { const w = where(); return { held: w.held || '', held_id: w.held in j.items ? w.held : w.held ? 'other' : '', in_pan: w.inn.filter(i => i in j.items && !/sugar|sweet|salt/.test(i)) }; };
  p.world.watch = () => { const w = where(), over = clock - since > plan().length * 6 + recipe.steps[step].minutes * 48; return { status: w.all && over ? 'ready' : 'not_yet', seen: 'the pan' }; };
  for (; clock < 6000 && !p.at().end; clock++) {
    const b = p.at(); if (b.s !== step) { step = b.s; since = clock; } if ((b.blend || b.off) && clock - since > 60) await p.hear('next', 'next'); if (b.stir) { p.X.turned = 0; if (++turns % 9 === 0) p.enter(b.i + 1, true); }
    await p.run(1000);
  }
  await p.run(9000); return p.said;
}
const recipes = JSON.parse(fs.readFileSync(0, 'utf8'));
const talk = async () => {                                                 // questions, answers and interruptions
  const p = page(true), out = {}, last = () => p.said.at(-1)?.[1]; p.X.recipe = recipes.tea; p.begin(); await p.run(3000); out.step = last();
  p.world.added = () => ({ held: 'clear liquid', held_id: 'water', guessed: true, sure: 'medium' }); await p.run(7000); out.ask = [last(), p.open()];
  await p.hear('no', 'no'); await p.run(1500); out.no = [last(), p.open(), p.put.size]; p.world.added = () => ({}); await p.hear('water', 'ignore'); await p.run(3000); out.named = [last(), p.put.size];
  await p.hear('next', 'next'); await p.run(1500); out.next = [last(), p.at().s]; const n = p.said.length; await p.hear('yes', 'yes'); await p.run(4000); out.quiet = p.said.length - n;
  p.X.cooked = recipes.tea.steps[0].minutes * 90000; await p.run(20000); out.time = p.said.slice(n).map(s => s[1]); out.nothing = p.open(); p.world.watch = () => ({ status: 'ready' }); for (let k = 0; k < 12 && !p.at().s; k++) await p.run(1000); p.world.watch = () => ({}); await p.run(300); out.yes = last();
  await p.hear('go back', 'previous'); await p.run(1500); out.back = [last(), p.at().s, p.put.size]; p.world.watch = () => ({ status: 'ready' }); await p.run(15000); out.stays = p.at().s; await p.run(25000); out.goes = p.at().s; await p.hear('not yet', 'no'); await p.run(1500); out.notyet = [last(), p.at().s]; p.world.watch = () => ({}); await p.hear('next', 'next', false, '', true); await p.run(1000);
  await p.hear('how much sugar', 'question', true, 'Two teaspoons.'); out.answer = last(); await p.run(8000); out.after = last();
  p.world.watch = () => ({ warning: true, listed: false, say: 'Smoke! Turn off the flame.', say_lang: 'en-IN' }); await p.run(5000); out.warning = last(); await p.hear('okay how much', 'question', true, 'Two.'); out.warned = p.said.slice(-2).map(s => s[1]); await p.run(6000); out.then = last();
  p.world.watch = () => ({}); await p.run(9000); p.tap('next'); await p.run(1000); out.pressed = [last(), p.at().s]; p.world.watch = () => ({ soon: true, rising: true }); await p.run(9000); out.rising = p.said.slice(-3).map(s => s[1]); p.world.watch = () => ({}); await p.run(3000); await p.hear('stop', 'stop'); await p.run(1000); out.stop = [last(), p.X.paused]; const m = p.said.length; await p.run(30000); out.still = p.said.length - m; return out;
};
const words = async () => {                                                // what is in the pan after each sentence
  const out = {}, tell = async (tea, step, ...all) => { const p = page(tea); p.X.recipe = tea ? recipes.tea : recipes['paneer-butter-masala']; p.begin(); await p.run(3000); if (step) { p.enter(p.BEATS.findIndex(b => b.s === step)); await p.run(3000); } for (const [text, intent] of all) { await p.hear(text, intent || 'question', false, 'Answer.'); await p.run(1500); out[text] = [...p.put].filter(i => p.BEATS[i].s === step).map(i => p.BEATS[i].add).join(); } };
  await tell(true, 0, ['Water is in'], ['મીઠું નાખ્યું'], ['রান্নাটা ভালো হচ্ছে'], ['ಇಲ್ಲಿ ಎಣ್ಣೆ ಹಾಕಿದೆ'], ['అల్లం వేశాను'], ['not enough water'], ['no more water please'], ['ନା']);
  await tell(false, 0, ['this is hot oil now'], ['I added the oil and the butter']); return out;
};
(async () => { console.log(JSON.stringify({ tea: await cook(true, recipes.tea), paneer: await cook(false, recipes['paneer-butter-masala']), talk: await talk(), words: await words() })); process.exit(0); })().catch(e => { console.error(e); process.exit(1); });
