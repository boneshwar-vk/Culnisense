const $ = id => document.getElementById(id);
const S = { lang: 'en-IN', want: 'en-IN', t: {}, said: null, screen: 'home', recipe: null, step: 0,
  frames: [], first: null, hits: 0, misses: 0, busy: false, paused: false, last: '', lastLang: 'en-IN', heard: '', finished: false, run: 0, stops: 0,
  stepStart: 0, timedUp: false, stream: null, fileVideo: false, warned: 0 };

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
function setMic(state) {
  $('hearbar').dataset.state = state;
  $('micstate').textContent = S.t[state] || state;
}
function meter(level, state) {
  $('hearbar').style.setProperty('--v', Math.min(1, level * 8).toFixed(2));
  setMic(thinking && state === 'listening' ? 'thinking' : state);
}
function notice(msg) { $('notice').textContent = msg || ''; $('notice').hidden = !msg; }

async function say(text, { translate = false, interrupt = false, lang = S.lang } = {}) {
  if (!text) return;
  const run = S.run;
  try {
    const out = await api('/api/speak', { json: { lang, text, translate } });
    if (run !== S.run) return;                       // the user has moved on
    if (interrupt) Voice.stop();
    S.last = out.text; S.lastLang = lang;
    Voice.play(out.audio);
  } catch (e) { notice(e.message); }
}
const sayKey = (key, opts) => say(S.t[key], opts);

function show(name) {
  S.screen = name;
  ['home', 'add', 'confirm', 'camera', 'cooking'].forEach(id => $(id).hidden = id !== name);
  $('video').hidden = !(name === 'camera' || name === 'cooking');
  if (name === 'home' || name === 'add') { S.run++; S.recipe = null; stopCamera(); Voice.stop(); }
}

// The language is never picked by hand: it follows the tag that speech-to-text gives each thing the user says.
// The old language stays complete on screen and in speech until the new one has fully loaded.
let switching = null;
function setLanguage(code) {
  if (code === S.want && switching) return switching;            // already on its way
  S.want = code;
  if (code === S.lang && S.t.what) return switching = null;      // nothing to do, or a switch was called off
  const mine = loadLanguage(code).finally(() => { if (switching === mine) switching = null; });
  return switching = mine;
}
async function loadLanguage(code) {
  let strings, recipe = null;
  try {
    strings = await api('/api/strings?lang=' + code);
    while (S.want === code && S.recipe && (!recipe || recipe.id !== S.recipe.id)) recipe = await fetchRecipe(S.recipe.id, code);
  } catch (e) { if (S.want === code) { S.want = S.lang; notice(e.message); } return; }   // tried again on the next words
  if (S.want !== code) return;          // the user has changed language again
  S.lang = code; S.t = strings; document.documentElement.lang = code.slice(0, 2);
  $('dublang').value = code; $('tip').textContent = ''; notice(''); showHeard(); setMic($('hearbar').dataset.state);
  document.querySelectorAll('[data-t]').forEach(el => el.textContent = S.t[el.dataset.t] || el.textContent);
  if (S.recipe) { S.recipe = recipe; renderRecipe(); if (S.screen === 'cooking') renderStep(); }
  loadList();                           // not waited for, so an answer is never held up by the recipe list
}
function showHeard() { $('heardtext').textContent = S.said == null ? '' : S.said ? `${S.t.yousaid}: “${S.said}”` : S.t.missed; }

async function loadList() {
  const lang = S.lang;
  try {
    const items = await api('/api/recipes?lang=' + lang);
    if (lang !== S.lang) return;
    S.items = items; showJourney();
    $('list').replaceChildren(...items.map(r => {
      const b = document.createElement('button'); b.className = 'card'; b.textContent = r.name;
      b.onclick = () => openRecipe(r.id); return b;
    }));
  } catch (e) { notice(e.message); }
}

const fetchRecipe = (id, lang) => api(`/api/recipes/${encodeURIComponent(id)}?lang=${lang}`);
function renderRecipe() {
  $('cname').textContent = S.recipe.name;
  $('cing').replaceChildren(...S.recipe.ingredients.map(i => Object.assign(document.createElement('li'), { textContent: i })));
  $('cmissing').textContent = S.recipe.missing.length ? `${S.t.missing}: ${S.recipe.missing.join(', ')}` : '';
}
async function openRecipe(id) {
  const lang = S.lang;
  try {
    const recipe = await fetchRecipe(id, lang);
    if (lang !== S.lang) return openRecipe(id);     // the language changed while this was loading
    S.recipe = recipe;
  } catch (e) { return notice(e.message); }
  renderRecipe();
  show('confirm');
  say(`${S.recipe.name}. ${S.t.ingredients}: ${S.recipe.ingredients.join(', ')}. ${S.t.step}: ${S.recipe.steps.length}. ${S.t.saystart}`, { interrupt: true });
}

// ---- camera ----
async function startCamera() {
  if (S.stream || S.fileVideo) return;
  try {
    S.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    $('video').srcObject = S.stream; await $('video').play();
  } catch (e) { sayKey('noview'); }
}
function stopCamera() {
  if (S.stream) S.stream.getTracks().forEach(t => t.stop());
  S.stream = null; S.fileVideo = false; $('video').srcObject = null; $('video').removeAttribute('src');
}
function grab() {
  const v = $('video');
  if (!v.videoWidth || (S.stream && !S.stream.active)) return null;
  const c = document.createElement('canvas'), w = 640;
  c.width = w; c.height = Math.round(v.videoHeight * w / v.videoWidth);
  c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.7);
}

async function goCamera() {
  show('camera'); await startCamera();
  const run = S.run;
  for (let tries = 0; tries < 4 && S.screen === 'camera' && run === S.run; tries++) {
    await new Promise(r => setTimeout(r, 2500));
    const frame = grab(), lang = S.lang; if (!frame || S.screen !== 'camera') continue;
    try {
      const out = await api('/api/camera-check', { json: { lang, frames: [frame] } });
      if (S.screen !== 'camera') return;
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
function renderStep() {
  if (S.finished) { $('now').textContent = S.t.done; return; }
  $('stepno').textContent = `${S.t.step} ${S.step + 1} / ${S.recipe.steps.length}`;
  $('now').textContent = S.recipe.steps[S.step].say;
  $('bar').max = S.recipe.steps.length; $('bar').value = S.step + 1;
  $('cuetext').textContent = S.recipe.steps[S.step].cue || ''; $('cue').hidden = !S.recipe.steps[S.step].cue;
}
function startStep(i, prefix = '') {
  S.run++; S.step = i; S.frames = []; S.first = null; S.hits = 0; S.misses = 0; S.paused = false;
  S.stepStart = Date.now(); S.timedUp = false; S.warned = 0; S.finished = false;
  $('unsure').hidden = true; $('chat').hidden = true;
  show('cooking'); renderStep(); Voice.stop();
  say(`${prefix} ${S.recipe.steps[i].say}`.trim());
}
function nextStep(prefix = '') {
  if (!S.recipe) return;
  if (S.step + 1 < S.recipe.steps.length) return startStep(S.step + 1, prefix);
  learn(S.recipe.id);
  S.run++; S.paused = true; S.finished = true; $('now').textContent = S.t.done; $('cue').hidden = true; sayKey('done', { interrupt: true });
}

async function watch() {                             // one check at a time, so delays never pile up
  if (S.screen !== 'cooking' || S.paused || S.busy || !S.recipe) return;
  const step = S.recipe.steps[S.step], run = S.run, lang = S.lang;
  if (step.minutes && !S.timedUp && Date.now() - S.stepStart > step.minutes * 60000 * (step.look_for ? 1.5 : 1)) {
    S.timedUp = true; sayKey('timeup');
  }
  const frame = grab();
  if (!frame) { if (!S.warned) { S.warned = Date.now(); sayKey('noview'); } return; }
  S.first = S.first || frame; S.frames = [...S.frames.slice(-1), frame];
  S.busy = true;
  try {
    const out = await api('/api/watch', { json: { lang, recipe_id: S.recipe.id, step: S.step,
      frames: S.frames.length > 1 ? [S.first, ...S.frames] : [frame] } });
    if (run !== S.run || S.paused) return;
    notice('');
    if (out.warning && Date.now() - S.warned > 15000) { S.warned = Date.now(); say(out.say, { interrupt: true, lang }); }
    S.hits = out.status === 'ready' ? S.hits + 1 : 0;
    S.misses = out.status === 'unsure' && step.look_for ? S.misses + 1 : 0;
    if (S.hits === 1) logLocal('Waiting for a second "ready" check before moving on');
    if (S.hits >= 2) nextStep(S.t.ready);            // two checks in a row must agree
    else if (S.misses === 3) { $('unsure').hidden = false; say(`${S.t.cant}. ${S.t.stir}`); }
    else if (out.status !== 'unsure') $('unsure').hidden = true;
  } catch (e) {
    notice(e.message);
    if (Date.now() - S.warned > 30000) { S.warned = Date.now(); sayKey('offline'); }
  } finally { S.busy = false; }
}

// ---- voice commands ----
const MAX_WAIT = 8000;   // if a new language takes longer to load, the command runs in the old one and the screen follows
async function heard(wav, whileSpeaking) {
  if (!['home', 'confirm', 'camera', 'cooking'].includes(S.screen)) return;
  let out, stops = S.stops;
  thinking++;
  try {
    out = await api('/api/listen', form({ audio: [wav, 'speech.wav'], lang: S.want, step: S.step, recipe_id: S.recipe ? S.recipe.id : '' }));
  } catch (e) { return notice(e.message); }
  finally { thinking--; }
  S.said = out.heard; showHeard();
  if (whileSpeaking && !['stop', 'wait'].includes(out.intent)) return;   // probably our own voice
  S.heard = out.heard;
  const i = out.intent;
  if (i === 'ignore') return;                        // background chatter must not change the language either
  const halt = i === 'stop' || i === 'wait';
  if (halt) { Voice.stop(); S.paused = true; stops = ++S.stops; }   // before anything that can take time
  if (stops !== S.stops) return;                     // the user said stop after saying this
  if (i === 'resume') S.paused = false;              // watch the pan again at once
  const lang = out.lang, run = S.run, screen = S.screen;
  const ready = out.detected ? setLanguage(lang) : switching;   // a kept language must not call off a switch
  if (i !== 'question' && i !== 'look' && ready) {   // these two carry their own answer; the rest need the new language
    thinking++;
    await Promise.race([ready, new Promise(r => setTimeout(r, MAX_WAIT))]);
    thinking--;
    if (run !== S.run || screen !== S.screen || stops !== S.stops) return;   // things moved on meanwhile
  }
  if (i === 'choose' && S.screen !== 'cooking') {   // never jump dishes mid-cook on a stray word
    if (out.matches && out.matches.length) return openRecipe(out.matches[0].id);
    return sayKey('notfound', { interrupt: true });
  }
  if (halt) { if (S.paused) sayKey('paused'); return; }
  if (i === 'resume') { return say(S.recipe && S.recipe.steps[S.step].say, { interrupt: true }); }
  if (i === 'start' || (i === 'yes' && S.screen !== 'cooking')) {
    if (S.screen === 'confirm') return goCamera();
    if (S.screen === 'camera') return startStep(0);
    S.paused = false; return;
  }
  if (S.screen === 'cooking') {
    // Skipping forward by voice on an unclear sound would lose a step, so short noise is filtered by intent.
    if (i === 'next' || i === 'yes') return nextStep();
    if (i === 'previous') return startStep(Math.max(S.step - 1, 0));
    if (i === 'no') { S.misses = 0; $('unsure').hidden = true; return; }
    if (i === 'repeat') return say(S.recipe.steps[S.step].say, { interrupt: true });
    if (i === 'cue') { const c = S.recipe.steps[S.step].cue; return say(c ? `${S.t.lookfor} ${c}` : S.t.timer, { interrupt: true }); }
  }
  if (i === 'repeat') return say(S.last, { interrupt: true, lang: S.lastLang });
  let reply = out.reply;
  if (i === 'look') {
    const frame = grab();
    if (!frame) { await startCamera(); return sayKey('noview'); }
    try { reply = (await api('/api/look', { json: { lang, question: out.heard, frames: [frame] } })).reply; }
    catch (e) { return notice(e.message); }
  }
  if (reply) { $('chat').textContent = `“${out.heard}” — ${reply}`; $('chat').hidden = false; say(reply, { interrupt: true, lang }); }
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
$('hood').onclick = () => document.body.classList.toggle('show-trace');
$('closehood').onclick = () => document.body.classList.remove('show-trace');

// ---- buttons ----
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => show(b.dataset.go));
$('tocamera').onclick = goCamera;
$('start').onclick = () => startStep(0);
$('next').onclick = () => nextStep();
$('yes').onclick = () => nextStep();
$('no').onclick = () => { S.misses = 0; $('unsure').hidden = true; };
$('repeat').onclick = () => say(S.recipe.steps[S.step].say, { interrupt: true });
$('wrong').onclick = async () => {
  await api('/api/feedback', { json: { lang: S.lang, kind: 'voice', text: `said: ${S.last} | heard: ${S.heard}`.slice(0, 500) } }).catch(e => notice(e.message));
  $('wrong').textContent = '✓';
  setTimeout(() => $('wrong').textContent = S.t.wrong, 1500);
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
      if (s.url) { const a = Object.assign(document.createElement('a'), { href: s.url, textContent: '⬇ video', style: 'color:#FFC233' }); $('dubstate').append(' ', a); break; }
      if (s.status === 'failed') break;
      await new Promise(r => setTimeout(r, 5000));
    }
  } catch (e) { notice(e.message); }
};

$('begin').onclick = async () => {
  $('begin').hidden = true;
  try { await Voice.init(heard, meter); } catch (e) { setMic('micoff'); notice('Microphone unavailable. Use HTTPS and allow the mic. Buttons still work.'); }
  if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {});
  sayKey('safety').then(() => sayKey('say'));
};

(async () => {
  const cfg = await api('/api/config');
  Object.entries(cfg.languages).forEach(([code, name]) => $('dublang').add(new Option(name, code)));
  await setLanguage(S.lang);
  if (!cfg.ready) notice(S.t.nokey || 'Add SARVAM_API_KEY to .env and restart.');
  setInterval(watch, 2500);
  pollTrace();
})();
