const $ = id => document.getElementById(id);
const S = { lang: 'en-IN', want: 'en-IN', t: {}, said: null, screen: 'home', recipe: null, step: 0,
  frames: [], first: null, hits: 0, misses: 0, busy: false, paused: false, last: '', lastLang: 'en-IN', heard: '', finished: false, run: 0, stops: 0, turn: 0, applied: 0, alerted: 0, alarm: null, opening: null,
  shots: [], eyes: null, talk: [], lines: {}, ready: null, clip: null, settle: 0,
  stepStart: 0, timedUp: false, stream: null, fileVideo: false, warned: 0, mic: 'micoff', sight: null };

const SESSION = Math.random().toString(36).slice(2) + Date.now().toString(36);
async function api(path, opts = {}) {
  if (opts.json) opts = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(opts.json) };
  opts.headers = { ...opts.headers, 'X-Session': SESSION };
  const res = await fetch(path, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || data.detail || 'Request failed');
  return data;
}
const form = fields => { const f = new FormData(); Object.entries(fields).forEach(([k, v]) => f.append(k, ...[].concat(v))); return { method: 'POST', body: f }; };
let thinking = 0;                                    // how many requests are being worked on
let painted = '';
// Shows the microphone state, and with it whether cooking is paused. Called many times a second, so it only acts on a change.
function setMic(state = S.mic) {
  S.mic = state;
  const cooking = S.screen === 'cooking', held = cooking && S.paused && !S.finished;
  const now = [state, held, S.finished, S.screen, S.lang, !!S.t.what].join();
  if (now === painted) return;
  painted = now;
  const shown = held && ['listening', 'micoff'].includes(state) ? 'paused' : state;
  $('hearbar').dataset.state = $('orb').dataset.state = shown;
  $('micstate').textContent = (shown === 'paused' ? S.t.onhold : S.t[state]) || '';
  document.body.dataset.screen = S.screen;
  document.body.classList.toggle('held', held);
  document.body.classList.toggle('done', cooking && S.finished);
  $('acts').hidden = !cooking || S.finished;
  $('stop').textContent = (held ? S.t.resume : S.t.stop) || '';
  if (S.paused) $('warn').hidden = true;             // the cook has answered it
  $('hint').textContent = (held ? S.t.sayresume : state === 'micoff' || S.finished ? '' : cooking ? S.t.cmds
    : { confirm: S.t.saystart, camera: S.t.saystart, home: S.t.anylang }[S.screen]) || '';
}
function meter(level, state) {
  if (state === 'hearing') [$('hearbar'), $('orb')].forEach(b => b.style.setProperty('--v', Math.min(1, level * 8).toFixed(2)));
  setMic(thinking && state === 'listening' ? 'thinking' : state);
}
function notice(msg) { $('notice').textContent = msg || ''; $('notice').hidden = !msg; }

async function say(text, { translate = false, interrupt = false, lang = S.lang, urgent = false, turn = 0 } = {}) {
  if (!text) return;
  const run = S.run, stops = S.stops;
  try {
    const out = await api('/api/speak', { json: { lang, text, translate } });
    if (run !== S.run || (turn && turn < S.applied)) return;   // the user has moved on, or said something newer
    if (stops !== S.stops && !urgent) return;                  // they said stop
    if (interrupt && (urgent || !S.alarm)) Voice.stop();       // nothing cuts off a warning; it plays after it
    S.last = out.text; S.lastLang = lang; remember('You', out.text);
    const clip = S.clip = Voice.play(out.audio);
    if (urgent) { S.alarm = clip; clip.then(() => { if (S.alarm === clip) S.alarm = null; }); }
    return true;
  } catch (e) { notice(e.message); }
}
// The last few lines of the conversation, so "how much of that?" makes sense to the voice model.
function remember(who, text) { S.talk = [...S.talk, `${who}: ${text.replace(/\s+/g, ' ').slice(0, 200)}`].slice(-6); }
const sayKey = (key, opts) => say(S.t[key], opts);

function show(name) {
  shut();
  S.screen = name;
  ['home', 'add', 'confirm', 'camera', 'cooking'].forEach(id => $(id).hidden = id !== name);
  $('cam').hidden = !(name === 'camera' || name === 'cooking');
  if (name === 'home' || name === 'add') { S.run++; S.recipe = null; stopCamera(); Voice.stop(); }
  setMic(); document.querySelector('main').scrollTop = 0;
  $('demotag').hidden = !(S.demo && (name === 'camera' || name === 'cooking'));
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
  S.lang = code; S.t = strings; document.documentElement.lang = code.slice(0, 2);
  $('dublang').value = code; $('tip').textContent = ''; notice(''); showHeard(); setMic(); showSight();
  document.querySelectorAll('[data-t]').forEach(el => el.textContent = S.t[el.dataset.t] || el.textContent);
  if (S.recipe) { S.recipe = recipe; renderRecipe(); if (S.screen === 'cooking') renderStep(); prepare(S.step); prepare(S.step + 1); }
  loadList();                           // not waited for, so an answer is never held up by the recipe list
}
let fade;
function showHeard() {                               // after a while the hint of what can be said comes back
  $('heardtext').textContent = S.said == null ? '' : S.said ? `${S.t.yousaid}: “${S.said}”` : S.t.missed;
  clearTimeout(fade);
  if (S.said != null) fade = setTimeout(() => { S.said = null; showHeard(); }, 9000);
}

async function loadList() {
  const lang = S.lang;
  try {
    const items = await api('/api/recipes?lang=' + lang);
    if (lang !== S.lang) return;
    S.items = items; showJourney();
    renderList();
  } catch (e) { notice(e.message); }
}

// Thirty dishes in one list are hard to scan, so they are sorted into tabs. A dish named in no tab shows up under "more".
const TABS = {
  popular: ['paneer-butter-masala', 'masala-chai', 'tomato-rice', 'plain-dosa', 'dal-tadka', 'upma', 'chana-masala'],
  breakfast: ['upma', 'poha', 'txt-lemon-poha', 'plain-dosa', 'besan-chilla', 'omelette', 'egg-bhurji', 'sweet-pongal', 'vegetable-maggi'],
  rice: ['tomato-rice', 'lemon-rice', 'jeera-rice', 'curd-rice', 'vegetable-pulao', 'khichdi'],
  curries: ['paneer-butter-masala', 'dal-tadka', 'chana-masala', 'aloo-gobi', 'aloo-jeera', 'bhindi-fry', 'paneer-bhurji', 'cabbage-poriyal', 'onion-sambar', 'rasam'],
  sweets: ['tea', 'masala-chai', 'filter-coffee', 'semiya-payasam', 'rava-kesari', 'sweet-pongal']
};
let tab = 'popular';
function renderList() {
  const known = new Set(Object.values(TABS).flat()), of = Object.fromEntries((S.items || []).map(r => [r.id, r]));
  const groups = Object.entries(TABS).map(([k, ids]) => [k, ids.map(id => of[id]).filter(Boolean)]);
  groups.push(['more', (S.items || []).filter(r => !known.has(r.id))]);
  const full = groups.filter(([, dishes]) => dishes.length);
  if (!full.some(([k]) => k === tab)) tab = 'popular';
  $('tabs').replaceChildren(...full.map(([k]) => {
    const b = el('button', 'tab', S.t[k]); b.setAttribute('aria-pressed', k === tab);
    b.onclick = () => { tab = k; renderList(); const on = $('tabs').querySelector('[aria-pressed=true]'); on.focus(); on.scrollIntoView({ block: 'nearest', inline: 'center' }); };
    return b;
  }));
  $('list').replaceChildren(...(full.find(([k]) => k === tab) || [0, []])[1].map((r, n) => {
    const big = tab === 'popular' && n === 0 && r.id === 'paneer-butter-masala';      // the dish with a picture
    const b = el('button', 'dish soft' + (big ? ' big' : ''), '');
    b.append(el('span', '', r.name));
    if (big) b.append(Object.assign(new Image(), { src: '/static/pan.svg', alt: '' }));
    b.onclick = () => openRecipe(r.id); return b;
  }));
}

const fetchRecipe = (id, lang) => api(`/api/recipes/${encodeURIComponent(id)}?lang=${lang}`);
function renderRecipe() {
  $('cname').textContent = S.recipe.name;
  $('cing').replaceChildren(...S.recipe.ingredients.map(i => Object.assign(document.createElement('li'), { textContent: i })));
  $('cmissing').textContent = S.recipe.missing.length ? `${S.t.missing}: ${S.recipe.missing.join(', ')}` : '';
}
async function openRecipe(id, loading) {
  const lang = S.lang, mine = S.opening = {};
  try {
    const recipe = await (loading || fetchRecipe(id, lang));
    if (mine !== S.opening) return;                 // another dish was picked meanwhile
    if (lang !== S.lang) return openRecipe(id);     // the language changed while this was loading
    S.recipe = recipe; S.step = 0; S.finished = false;
  } catch (e) { return notice(e.message); }
  renderRecipe(); prepare(0);
  show('confirm');
  say(`${S.recipe.name}. ${S.t.ingredients}: ${S.recipe.ingredients.join(', ')}. ${S.t.step}: ${S.recipe.steps.length}. ${S.t.saystart}`, { interrupt: true });
}

// ---- camera ----
async function startCamera() {
  if (S.stream || S.fileVideo) return;
  try {
    S.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } });
    $('video').srcObject = S.stream; await $('video').play();
  } catch (e) { sayKey('noview'); }
}
function stopCamera() {
  if (S.stream) S.stream.getTracks().forEach(t => t.stop());
  S.stream = null; S.fileVideo = false; S.demo = null; S.demoPart = null; $('video').srcObject = null; $('video').removeAttribute('src');
}
const canSee = () => $('video').videoWidth && !(S.stream && !S.stream.active);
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
// Several pictures are taken between checks, and the eyes get the best of the last two seconds, not one mid-stir blur.
function takeShot() {
  S.shots = S.shots.filter(s => Date.now() - s.at < 2000);
  if (!['camera', 'cooking'].includes(S.screen) || !canSee()) return;
  const [c, g] = draw(240);
  S.shots.push({ at: Date.now(), score: quality(g.getImageData(0, 0, c.width, c.height)), url: draw(640)[0].toDataURL('image/jpeg', 0.7) });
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

async function goCamera() {
  show('camera');
  const run = S.run, stops = S.stops;                // taken first: "stop" may come while the camera is still starting
  await startCamera();
  for (let tries = 0; tries < 4 && S.screen === 'camera' && run === S.run && stops === S.stops; tries++) {
    await new Promise(r => setTimeout(r, 2500));
    const frame = grab(), lang = S.lang; if (!frame || S.screen !== 'camera') continue;
    try {
      const out = await api('/api/camera-check', { json: { lang, frames: [frame] } });
      if (S.screen !== 'camera' || stops !== S.stops) return;
      $('tip').textContent = out.say; say(out.say, { lang });
      if (out.ok) return;
    } catch (e) { notice(e.message); return; }
  }
}

// ---- cooking ----
// ---- what you have learned (kept only on this device) ----
function learned() {
  try { return JSON.parse(localStorage.getItem('culnisense-learned')) || {}; } catch (_) { return {}; }
}
function learn(id) {
  const all = learned(); all[id] = (all[id] || 0) + 1;
  try { localStorage.setItem('culnisense-learned', JSON.stringify(all)); } catch (_) {}
  showJourney();
}
function showJourney() {
  const all = learned(), names = (S.items || []).filter(r => all[r.id]).map(r => `${r.name} ×${all[r.id]}`);
  $('journey').hidden = !names.length; $('learnedlist').textContent = names.join(', ');
}
// What the camera makes of the pan, in the user's language. The model describes the pan in English only.
function showSight(out = S.sight) {
  S.sight = out;
  const kind = !out ? 'watch' : out.off ? 'unsure' : out.warning ? 'warn' : out.status === 'not_yet' ? 'not_yet' : out.status === 'ready' ? 'ready'
    : out.view === 'ok' ? 'watch' : 'unsure';
  const text = out && out.off ? S.t.noview : { watch: S.t.watch, warn: S.t.watch, not_yet: S.t.no, ready: S.t.ready, unsure: S.t.cant }[kind];
  const seen = out && out.seen && S.lang === 'en-IN' ? out.seen : '';
  $('cam').dataset.sees = kind;
  $('sees').replaceChildren(el('span', '', kind === 'warn' && seen ? seen : kind === 'not_yet' && seen ? `${text}. ${seen}` : text || ''));
}
function renderStep() {
  $('bar').replaceChildren(...S.recipe.steps.map((_, i) => el('i', S.finished || i < S.step ? 'done' : i === S.step ? 'now' : '', '')));
  $('now').classList.toggle('long', !S.finished && S.recipe.steps[S.step].say.length > 58);
  if (S.finished) { $('now').textContent = S.t.done; return; }
  $('stepno').textContent = `${S.t.step} ${S.step + 1} / ${S.recipe.steps.length}`;
  $('now').textContent = S.recipe.steps[S.step].say;
  $('cuetext').textContent = S.recipe.steps[S.step].cue || ''; $('cue').hidden = !S.recipe.steps[S.step].cue;
}
// The words for a step come from the voice model. They are made in the background while the step before is cooking, so
// nobody waits; until they are there, the recipe's own words are used.
const lineKey = i => `${S.recipe.id}|${i}|${S.lang}`;
const line = i => S.recipe.steps[i] ? S.lines[lineKey(i)] || S.recipe.steps[i].say : '';
async function prepare(i, eyes = '') {
  if (!S.recipe || !S.recipe.steps[i] || (!eyes && S.lines[lineKey(i)])) return;
  const key = lineKey(i), lang = S.lang, run = S.run, plain = S.recipe.steps[i].say;
  const made = (await api('/api/guide', { json: { lang, recipe_id: S.recipe.id, step: i, eyes } }).catch(() => ({}))).say;
  if (eyes) { if (!made || run !== S.run || !S.hits) return; S.ready = { key, text: made }; }
  else if (made) S.lines[key] = made;
  api('/api/speak', { json: { lang, text: made || plain } }).catch(() => {});       // the server keeps the audio ready too
}
// ---- sample video: the whole recipe without a stove. The real vision model judges every frame. ----
// The clip has one part per step (static/demo/tea.json): "not yet" first, then "done". While the app is on a step,
// only that part plays, and its last seconds repeat until the app moves on, so the clip never runs ahead of the cook.
async function startDemo() {
  try {
    const demo = await (await fetch('/static/demo/tea.json')).json();
    stopCamera(); S.fileVideo = true; S.demo = demo;
    const v = $('video'); v.loop = false; v.src = demo.video;
    demoPart(demo.check);
    await openRecipe(demo.recipe);
    if (S.recipe && S.recipe.id === demo.recipe) goCamera();   // straight to the pan: one tap fewer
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

function startStep(i, words = '') {
  shut();
  if (S.demo) demoPart(S.demo.steps[Math.min(i, S.demo.steps.length - 1)]);
  S.run++; S.step = i; S.frames = []; S.first = null; S.eyes = null; S.ready = null; S.hits = 0; S.misses = 0; S.paused = false;
  S.stepStart = Date.now(); S.timedUp = false; S.warned = 0; S.alerted = 0; S.finished = false;
  $('unsure').hidden = true; $('chat').hidden = true; $('warn').hidden = true;
  show('cooking'); renderStep(); showSight(null); Voice.stop();
  $('panel').classList.remove('enter'); void $('panel').offsetWidth; $('panel').classList.add('enter');
  // The food can look done before the cook has even heard the step, so "ready" counts only a little after it was spoken.
  const run = S.run; S.settle = Date.now() + 15000;
  say(words || line(i)).then(() => S.clip).then(() => { if (run === S.run) S.settle = Math.min(S.settle, Date.now() + 3000); });
  prepare(i + 1);
}
function nextStep(words = '') {
  if (!S.recipe || S.finished) return;
  if (S.step + 1 < S.recipe.steps.length) return startStep(S.step + 1, words);
  learn(S.recipe.id);
  S.run++; S.paused = true; S.finished = true; $('cue').hidden = true; $('unsure').hidden = true;
  renderStep(); setMic(); sayKey('done', { interrupt: true });
}

async function watch() {                             // one check at a time, so delays never pile up
  if (S.screen !== 'cooking' || S.paused || S.busy || !S.recipe) return;
  const step = S.recipe.steps[S.step], run = S.run, lang = S.lang;
  if (step.minutes && !S.timedUp && Date.now() - S.stepStart > step.minutes * 60000 * (step.look_for ? 1.5 : 1)) {
    S.timedUp = true; sayKey('timeup');
  }
  const frame = grab();
  if (!frame) { showSight({ off: true }); if (!S.warned) { S.warned = Date.now(); sayKey('noview'); } return; }
  const at = Date.now();
  S.first = S.first || frame; S.frames = [...S.frames.slice(-1), frame];
  S.busy = true;
  try {
    const out = await api('/api/watch', { json: { lang, recipe_id: S.recipe.id, step: S.step,
      frames: S.frames.length > 1 ? [S.first, ...S.frames] : [frame] } });
    if (run !== S.run || S.paused) return;
    notice('');
    S.eyes = { seen: out.seen || '', sure: out.view === 'ok' ? out.sure : 'none', at };   // the voice model is told this
    showSight(out);
    $('warn').hidden = !out.warning; if (out.warning) $('warntext').textContent = out.say;
    if (out.warning) shut();                         // nothing may cover a warning
    if (out.warning) $('warn').scrollIntoView({ block: 'nearest' });       // an answer further down may have scrolled it away
    let warned = null;
    if (out.warning && Date.now() - S.alerted > 15000) {
      S.alerted = Date.now();
      warned = say(out.say, { interrupt: true, urgent: true, lang: out.say_lang }).then(ok => { if (!ok) S.alerted = 0; });   // not heard: warn again
    }
    // Tea is done just as it threatens to boil over, so the danger a step is known for does not undo "ready".
    S.hits = out.status === 'ready' && at > S.settle && (!out.warning || out.listed) ? S.hits + 1 : 0;
    S.misses = out.status === 'unsure' && step.look_for ? S.misses + 1 : 0;
    if (!S.hits) S.ready = null;
    if (S.hits === 1) {                              // two checks in a row must agree; the next words are made meanwhile
      logLocal('Waiting for a second "ready" check before moving on');
      prepare(S.step + 1, out.seen);
    }
    if (S.hits >= 2) {
      const go = () => { if (run === S.run && !S.paused) nextStep(S.ready && S.ready.key === lineKey(S.step + 1) ? S.ready.text : `${S.t.ready}\n${line(S.step + 1)}`); };
      if (warned || S.alarm) Promise.resolve(warned).then(() => S.alarm).then(go); else go();   // the warning is heard out first
    }
    else if (S.misses === 3) { $('unsure').hidden = false; $('yes').scrollIntoView({ block: 'nearest' }); say(`${S.t.cant}. ${S.t.stir}`); }
    else if (out.status !== 'unsure') $('unsure').hidden = true;
  } catch (e) {
    notice(e.message);
    if (Date.now() - S.warned > 30000) { S.warned = Date.now(); sayKey('offline'); }
  } finally { S.busy = false; }
}

// ---- voice commands ----
const MAX_WAIT = 8000;   // if a new language takes longer to load, the command runs in the old one and the screen follows
// Did the mic pick up the app itself? Then most of the words are ones it has just said.
function ownVoice(text) {
  const split = s => s.toLowerCase().split(/[\s.,!?;:()"'“”‘’।-]+/).filter(Boolean);
  const mine = new Set(split(S.talk.filter(l => l.startsWith('You: ')).join(' ') + ' ' + S.last)), said = split(text);
  return said.length < 2 || said.filter(w => mine.has(w)).length / said.length > 0.4;
}
async function heard(wav, whileSpeaking) {
  if (!['home', 'confirm', 'camera', 'cooking'].includes(S.screen)) return;
  let out, stops = S.stops;
  const turn = ++S.turn, from = S.run;               // answers can come back in another order than they were said
  const age = S.eyes ? Math.round((Date.now() - S.eyes.at) / 1000) : 99;
  const eyes = age <= 10 ? { eyes: S.eyes.seen, eyes_sure: S.eyes.sure, eyes_age: age } : {};   // older than that says little
  thinking++;
  try {
    out = await api('/api/listen', form({ audio: [wav, 'speech.wav'], lang: S.want, step: S.step, recipe_id: S.recipe ? S.recipe.id : '',
      talk: S.talk.join('\n'), ...eyes }));
  } catch (e) { return notice(e.message); }
  finally { thinking--; }
  S.said = out.heard; showHeard();
  // While the app is talking only "stop", "wait" and real questions ("it's burning!") count.
  if (whileSpeaking && !['stop', 'wait'].includes(out.intent) && (out.intent !== 'question' || ownVoice(out.heard))) return;
  S.heard = out.heard;
  const i = out.intent;
  if (i === 'ignore') return;                        // background chatter must not change the language either
  const halt = i === 'stop' || i === 'wait';
  if (halt) { Voice.stop(); S.paused = true; stops = ++S.stops; }   // before anything that can take time
  const lang = out.lang, run = S.run, screen = S.screen, content = ['choose', 'look', 'cue', 'question'].includes(i);
  if (content) {
    if (turn < S.applied) return;                    // out of date
    if (i === 'choose' && screen === 'cooking' && !S.finished) return sayKey('midcook');   // never drop a dish half way
    S.applied = turn; remember('Cook', out.heard);
  }
  const ready = setLanguage(out.detected ? lang : S.want);      // only content is ever "detected"; the rest keeps the language
  if (stops !== S.stops) return;                     // the user said stop after saying this
  if ((i === 'next' || i === 'previous') && from !== S.run) return;   // the step already moved while this was being heard
  if (i === 'resume') S.paused = false;              // watch the pan again at once
  const dish = i === 'choose' && out.matches && out.matches[0];
  const loading = dish && fetchRecipe(dish.id, lang);   // loads alongside the language, not after it
  if (loading) loading.catch(() => {});                 // openRecipe reports it
  if (i !== 'question' && i !== 'look' && ready) {   // these two carry their own answer; the rest need the new language
    thinking++;
    await Promise.race([ready, new Promise(r => setTimeout(r, MAX_WAIT))]);
    thinking--;
    if (run !== S.run || screen !== S.screen || stops !== S.stops || (content && turn < S.applied)) return;   // things moved on meanwhile
  }
  if (i === 'choose') {
    if (dish) return openRecipe(dish.id, lang === S.lang ? loading : null);
    return sayKey('notfound', { interrupt: true });
  }
  if (halt) { if (S.paused) sayKey('paused'); return; }
  if (i === 'resume') { return say(S.recipe && line(S.step), { interrupt: true }); }
  if (i === 'start' || (i === 'yes' && S.screen !== 'cooking')) {
    if (S.screen === 'confirm') return goCamera();
    if (S.screen === 'camera') return startStep(0);
    S.paused = false; return;
  }
  if (S.screen === 'cooking') {
    if (i === 'next') return nextStep();
    if (i === 'yes') return;                         // a bare "okay" only means they heard; it must not skip a step
    if (i === 'previous') return startStep(Math.max(S.step - 1, 0));
    if (i === 'no') { S.misses = 0; $('unsure').hidden = true; return; }
    if (i === 'repeat') return say(line(S.step), { interrupt: true });
    if (i === 'cue') { const c = S.recipe.steps[S.step].cue; return say(c ? `${S.t.lookfor} ${c}` : S.t.timer, { interrupt: true }); }
  }
  if (i === 'repeat') return say(S.last, { interrupt: true, lang: S.lastLang });
  let reply = out.reply;
  if (i === 'look') {
    const frame = await closeUp();
    if (!frame) { await startCamera(); return sayKey('noview'); }
    try { reply = (await api('/api/look', { json: { lang, question: out.heard, frames: [frame], recipe_id: S.recipe ? S.recipe.id : '', step: S.step } })).reply; }
    catch (e) { return notice(e.message); }
    if (stops !== S.stops || turn < S.applied) return;
  }
  if (reply) { $('chat').replaceChildren(el('small', '', `“${out.heard}”`), el('span', '', reply)); $('chat').hidden = false; $('chat').scrollIntoView({ block: 'nearest' }); say(reply, { interrupt: true, lang, turn }); }
}

// ---- under the hood ----
let lastTrace = 0;
const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls, textContent: text });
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
$('hood').onclick = () => { shut(); document.body.classList.add('show-trace'); };
$('closehood').onclick = () => document.body.classList.remove('show-trace');

// ---- menu and settings: sheets over the screen. The app keeps watching the pan behind them. ----
const SHEETS = ['menu', 'settings'];
function shut() { SHEETS.forEach(id => $(id).open && $(id).close()); }
function openSheet(id) { shut(); $(id).showModal(); $(id).scrollTop = 0; }
$('menubtn').onclick = () => openSheet('menu');
$('m-look').onclick = () => openSheet('settings');
$('m-home').onclick = () => { shut(); show('home'); };
$('m-add').onclick = () => { shut(); show('add'); };
$('m-demo').onclick = () => { shut(); startDemo(); };
SHEETS.forEach(id => $(id).onclick = e => { if (e.target === $(id) || e.target.closest('[data-shut]')) shut(); });   // a tap outside closes it

// ---- buttons ----
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => show(b.dataset.go));
let leaving;
function stay() { clearTimeout(leaving); leaving = null; $('back').classList.remove('sure'); $('backtext').textContent = S.t.back; }
$('back').onclick = () => {                          // a wet thumb must not drop a dish half way: ask once
  if (S.screen === 'cooking' && !S.finished && !leaving) {
    $('back').classList.add('sure'); $('backtext').textContent = S.t.leave; leaving = setTimeout(stay, 4000); return;
  }
  stay(); show('home');
};
$('stop').onclick = () => {                          // the same as saying "stop" and "resume"
  if (S.paused) { S.paused = false; say(line(S.step), { interrupt: true }); }
  else { Voice.stop(); S.paused = true; S.stops++; sayKey('paused'); }
  setMic();
};
$('tocamera').onclick = goCamera;
$('demo').onclick = startDemo;
$('start').onclick = () => startStep(0);
$('next').onclick = () => nextStep();
$('yes').onclick = () => nextStep();
$('no').onclick = () => { S.misses = 0; $('unsure').hidden = true; };
$('repeat').onclick = () => say(line(S.step), { interrupt: true });
$('wrong').onclick = async () => {
  await api('/api/feedback', { json: { lang: S.lang, kind: 'voice', text: `said: ${S.last} | heard: ${S.heard}`.slice(0, 500) } }).catch(e => notice(e.message));
  $('wrongtext').textContent = '✓';
  setTimeout(() => $('wrongtext').textContent = S.t.wrong, 1500);
};
$('sample').onchange = async e => {
  const file = e.target.files[0]; if (!file) return;
  stopCamera(); S.fileVideo = true;
  $('video').src = URL.createObjectURL(file); $('video').loop = true; await $('video').play();
};
$('dictate').onclick = async () => {
  if (!Voice.capturing) { Voice.stop(); Voice.startCapture(); $('dictate').textContent = S.t.stopdict; return; }
  const wav = Voice.endCapture(); $('dictate').textContent = S.t.dictate;
  try { const out = await api('/api/dictate', form({ audio: [wav, 'recipe.wav'], lang: S.want })); $('text').value += ' ' + out.text; if (out.detected) await setLanguage(out.lang); }
  catch (e) { notice(e.message); }
};
$('make').onclick = async () => {
  const fields = { text: $('text').value }; if ($('file').files[0]) fields.file = $('file').files[0];
  $('make').disabled = true;
  try { const out = await api('/api/import', form(fields)); await openRecipe(out.id); }
  catch (e) { notice(e.message); say(e.message, { translate: true }); }
  finally { $('make').disabled = false; }
};
$('dubgo').onclick = async () => {
  const file = $('dubfile').files[0]; if (!file) return;
  try {
    const { job_id } = await api('/api/dub', form({ video: file, lang: $('dublang').value, rights: $('rights').checked }));
    for (let n = 0; n < 120; n++) {
      const s = await api('/api/dub/' + encodeURIComponent(job_id));
      $('dubstate').textContent = `${s.status} ${s.progress}%`;
      if (s.url) { const a = Object.assign(document.createElement('a'), { href: s.url, textContent: '⬇ video' }); $('dubstate').append(' ', a); break; }
      if (s.status === 'failed') break;
      await new Promise(r => setTimeout(r, 5000));
    }
  } catch (e) { notice(e.message); }
};

$('begin').onclick = async () => {
  $('begin').hidden = true;
  try { await Voice.init(heard, meter); } catch (e) { setMic('micoff'); notice(S.t.nomic); }
  const awake = () => { if (navigator.wakeLock && !document.hidden) navigator.wakeLock.request('screen').catch(() => {}); };
  awake(); document.addEventListener('visibilitychange', awake);       // the phone drops it whenever the app is hidden
  sayKey('safety').then(() => sayKey('say'));
};

(async () => {
  const cfg = await api('/api/config');
  fetch('/static/demo/tea.json', { method: 'HEAD' }).then(r => { $('demo').hidden = $('m-demo').hidden = !r.ok; }).catch(() => {});
  Object.entries(cfg.languages).forEach(([code, name]) => $('dublang').add(new Option(name, code)));
  await setLanguage(S.lang);
  if (!cfg.ready) notice(S.t.nokey || 'Add SARVAM_API_KEY to .env and restart.');
  setInterval(watch, 2500);
  setInterval(takeShot, 400);
  pollTrace();
})();
