// Cook paneer butter masala, or make tea (/ar/tea), with the food floating round the pan. One page for every device: a headset that can do AR (Meta Quest 3)
// shows your own room; any other screen shows the same thing as a headset would, in a kitchen rendered in Blender.
// Table: a 3D pan on your table. Real pan: your own pan, watched by the headset's cameras.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createStage, RIM } from './stage.js';
import { KADHAI, SAUCEPAN, QUEST3, LEAST, agree, calibrate, cameraOf, correction, gather, project, rayOf } from './panfind.js';

const RECIPE = location.pathname === '/ar/tea' ? 'tea' : 'paneer-butter-masala', TEA = RECIPE === 'tea', $ = s => document.querySelector(s), SESSION = crypto.randomUUID();
const { lerp, clamp, damp } = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const GOLD = 0xfff0cf, RED = 0xff2a14, GREEN = 0x9be36a;

// The five steps of the recipe, cut into moments. add: it drops in. stir: turns of the spoon. look: the pan is judged.
const PANEER = [
  { s: 0, add: 'oil', label: '1 tbsp oil', then: 'oil', pour: 0xe8b23a }, { s: 0, add: 'butter', label: '1 tbsp butter', then: 'butter' }, { s: 0, add: 'onion', label: '1 onion, chopped', then: 'onion' },
  { s: 0, add: 'cashew', label: '15 cashews', then: 'cashew' }, { s: 0, add: 'cardamom', label: '2 green cardamoms', then: 'cardamom' }, { s: 0, stir: 2 }, { s: 0, look: 1, then: 'fried' },
  { s: 1, add: 'paste', label: '1 tbsp ginger garlic paste', then: 'paste' }, { s: 1, add: 'tomato', label: '4 ripe tomatoes', then: 'tomato' }, { s: 1, add: 'salt', label: '1 tsp salt', then: 'salt', pour: 0xffffff },
  { s: 1, stir: 2 }, { s: 1, look: 1, then: 'soft' },
  { s: 2, blend: 1, then: 'lift' },
  { s: 3, add: 'butter2', label: '1 tbsp butter', then: 'butter' }, { s: 3, add: 'bay', label: '1 bay leaf', then: 'bay' }, { s: 3, add: 'powder', label: '1 tsp Kashmiri chilli powder', then: 'powder', pour: 0xb3150a },
  { s: 3, add: 'gravy', label: 'The blended gravy', then: 'gravy', pour: 0xb93c0a }, { s: 3, add: 'sweet', label: '1 tsp sugar', then: 'sweet', pour: 0xffffff }, { s: 3, stir: 2 }, { s: 3, look: 1, then: 'thick' },
  { s: 4, add: 'paneer', label: '200 g paneer', then: 'paneer' }, { s: 4, add: 'garam', label: 'Half tsp garam masala', then: 'garam', pour: 0x5a3418 }, { s: 4, add: 'methi', label: '1 tsp kasuri methi', then: 'methi', pour: 0x5d6b2a },
  { s: 4, add: 'cream', label: '3 tbsp cream', then: 'cream', pour: 0xfff3dc }, { s: 4, stir: 1.5, then: 'mixed' }, { s: 4, look: 1 }, { s: 4, end: 1, then: 'serve' }
];
// rise: the milk comes up and must be caught. off: something hot is lifted, so the headset comes off.
const CHAI = [
  { s: 0, add: 'water', label: '1 cup water', then: 'water', pour: 0xb9d2d8 }, { s: 0, look: 1, then: 'boil' },
  { s: 1, add: 'leaves', label: '2 tsp tea leaves', then: 'leaves', pour: 0x2a1006 }, { s: 1, add: 'sugar', label: '2 tsp sugar', then: 'sugar', pour: 0xffffff }, { s: 1, stir: 1.5 }, { s: 1, look: 1, then: 'brew' },
  { s: 2, add: 'milk', label: 'Half cup milk', then: 'milk', pour: 0xfff6e6 }, { s: 2, look: 1, rise: 1, then: 'rise' },
  { s: 3, look: 1, then: 'chai' }, { s: 3, off: 1, then: 'glasses' }, { s: 3, end: 1 }
];
const BEATS = TEA ? CHAI : PANEER, STEPS = BEATS.at(-1).s + 1, DONE = TEA ? 'Your tea is ready' : 'Dinner is ready', SIZE = TEA ? 0.09 : 0.16, WARNS = TEA ? -1 : PANEER.findIndex(b => b.s === 1 && b.stir);      // WARNS: where the demonstration waits, to show the warning to stir
const X = window.culnisenseXR = { real: false, phase: 'preview', beat: 0, recipe: null, lang: 'en-IN', want: 'en-IN', paused: false, warn: null, turned: 0, shown: -1, sworn: -1, watching: '', R: SIZE, hood: false };

// ---- the scene ----
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
renderer.xr.enabled = true; renderer.xr.setFramebufferScaleFactor(1); $('#stage').append(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1, 0.01, 30), pmrem = new THREE.PMREMGenerator(renderer);

const key = new THREE.DirectionalLight(0xffdcae, 1.9); key.position.set(-1.6, 1.5, 0.5); const rim = new THREE.DirectionalLight(0xffb070, 0.8); rim.position.set(0.9, 1.6, -0.4); scene.add(key, rim);
const root = new THREE.Group(), unit = new THREE.Group(), guide = new THREE.Group(); root.add(unit); unit.add(guide); scene.add(root);       // root: metres, at the foot of the pan. unit: pan radii. guide: the drawn pan, which stands beside a real one
let stage;

// ---- the gold line on the rim: how far the stirring is, and red when something is wrong ----
class Circle extends THREE.Curve { getPoint(t, p = V()) { const a = t * 6.28318 + Math.PI / 2; return p.set(Math.cos(a), 0, Math.sin(a)); } }
const line = (r, color, opacity) => new THREE.Mesh(new THREE.TubeGeometry(new Circle(), 120, r, 8, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
const rimLine = line(0.007, GOLD, 0.35), rimDone = line(0.017, GOLD, 1), rimTotal = rimDone.geometry.index.count;
 rimDone.scale.setScalar(1.03); unit.add(rimLine, rimDone);
const dot = (color, size) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 1, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(size); return s; };
const fill = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, opacity: 0.22, depthWrite: false })); fill.visible = false; unit.add(fill);       // the area taken for the pan, while it is being asked about
const knobs = [0, 1, 2, 3].map(i => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.011, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff })); m.userData.a = i * Math.PI / 2; m.visible = false; root.add(m); return m; });       // where the circle can be taken to resize it
const comet = Array.from({ length: 14 }, (_, i) => { const s = dot(GOLD, 0.2 * (1 - i / 16)); s.material.opacity = 0.9 * (1 - i / 14); unit.add(s); return s; });
const halo = dot(GOLD, 1.2); halo.material.opacity = 0; unit.add(halo);

// ---- words in the air ----
const FONT = 'Laila,"Noto Sans","Noto Sans Devanagari","Noto Sans Tamil","Noto Sans Kannada",sans-serif';
function sign(w, h, px) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); m.renderOrder = 5;
  m.userData = { key: '', draw(k, paint) { if (this.key === k) return; this.key = k; const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); paint(g, c.width, c.height); t.needsUpdate = true; }, w, h }; return m;
}
const round = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
function wrap(g, text, width) { const out = []; let l = ''; for (const w of String(text).split(/\s+/)) { if (l && g.measureText(l + ' ' + w).width > width) { out.push(l); l = w; } else l = l ? l + ' ' + w : w; } if (l) out.push(l); return out; }
const card = sign(0.5, 0.25, 1280), tags = Array.from({ length: 6 }, () => sign(0.24, 0.05, 640)), mat = sign(0.3, 0.44, 600), mat2 = sign(0.3, 0.44, 600), guideTag = sign(0.24, 0.044, 640); root.add(card, ...tags, mat, mat2, guideTag); mat.renderOrder = mat2.renderOrder = 1; mat2.visible = false; mat.visible = guideTag.visible = false;
function label(s, text, dim) { s.userData.draw(text + dim, (g, w, h) => { g.font = `600 ${h * 0.46}px ${FONT}`; const tw = Math.min(w - 20, g.measureText(text).width + 60); round(g, (w - tw) / 2, 8, tw, h - 16, h / 2); g.fillStyle = dim ? 'rgba(16,27,35,.72)' : 'rgba(16,27,35,.92)'; g.fill(); g.fillStyle = '#FBF5E4'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2, w - 50); }); }
const button = (name, text, w) => { const b = sign(w, 0.052, Math.round(w * 2600)); b.userData.name = name; b.userData.text = text; b.userData.hot = 0; root.add(b); return b; };
const buttons = [button('back', 'Back', 0.095), button('next', 'Next', 0.17), button('exit', 'Close', 0.095), button('hood', 'Under the hood', 0.2), button('guide', 'How should it look?', 0.25)];
function paintButton(b, text, main) {
  const hot = b.userData.hot > 0.5; b.userData.draw([text, main, hot].join(), (g, w, h) => {
    round(g, 4, 4, w - 8, h - 8, h * 0.3); g.fillStyle = main ? (hot ? '#ffffff' : '#FBF5E4') : hot ? '#2F424D' : 'rgba(16,27,35,.94)'; g.fill();
    g.fillStyle = main ? '#101B23' : '#FBF5E4'; g.font = `600 ${h * 0.42}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2);
  });
}
function paintCard() {
  const b = BEATS[X.beat], step = X.recipe && X.recipe.steps[b.s], place = X.phase !== 'cook';
  let small = '', big = '', low = '', color = '#C3CFD4';
  if (X.phase === 'find') { small = 'Your pan'; big = X.finding || 'Look at your pan'; low = 'Or pinch, to draw the ring yourself'; }
  else if (X.phase === 'sure') { small = 'Your pan'; big = 'Is your pan inside the ring?'; low = 'Lean left and right: the ring should stay on the rim. Say yes or no.'; }
  else if (X.phase === 'fit') { small = `Your pan, ${Math.round(X.R * 200)} cm wide`; big = 'Put the ring on the rim of your pan'; low = 'Pinch the middle to move it, up and down too. Pinch its edge, or use both hands, to resize it.'; }
  else if (X.phase === 'place') { small = 'Your table'; big = 'Point at a clear spot on the table and pinch'; }
  else if (X.near) { small = 'Too close'; big = 'Lean back from the pan'; color = '#ff6a4d'; }
  else if (X.warn) { small = 'Careful'; big = X.warn.text; low = X.warn.low || ''; color = '#ff6a4d'; }
  else if (X.paused) { small = 'Paused'; big = X.real ? 'Nobody is watching the pan' : 'Say resume, or press Next'; }
  else if (b.end) { small = X.recipe ? X.recipe.name : ''; big = DONE; low = X.real ? 'Check that the stove is off.' : ''; }
  else {
    small = `Step ${b.s + 1} of ${STEPS}`; big = step ? step.say : '';
    low = b.add ? (X.real ? (X.shown >= 0 ? `This looks like ${nameOf(X.shown)}. Put it in.` : X.got && T() - X.gotAt < 2.5 ? `${X.got} is in. Next: ${b.label}` : `Add ${b.label}. Show me each thing as you put it in.`) : 'Pinch it and drop it in') : b.stir ? 'Stir, and follow the light' : b.off ? (X.real ? 'Turn off the stove. Take the headset off to lift the pan and strain it.' : 'Strain it into glasses') : b.blend ? (X.real ? 'Take the headset off to lift and blend. Never blend it boiling hot.' : 'Cooling and blending') : step && step.cue ? 'Look for: ' + step.cue : '';
  }
  if (!X.near && !X.warn && !X.paused && !b.end) {                          // what the app has asked, and what may happen soon
    const o = asks(), cue = step?.cue; if (o) { small = 'Tell me'; big = X.q.text; low = { ask: 'Say yes or no, or say its name', what: 'Say its name', }[o] || (cue ? `${SAY.look} ${cue}` : ''); }
    else if (X.soon) { small = 'Stay close'; low = X.soon; color = '#FBF5E4'; } else if (X.slow && b.stir) { small = 'Stir now'; color = '#FBF5E4'; }
  }
  const status = X.real && !place && !b.end ? X.watching : '';
  card.userData.draw([small, big, low, color, status, X.beat].join('|'), (g, w, h) => {
    round(g, 6, 6, w - 12, h - 12, 54); g.fillStyle = 'rgba(16,27,35,.93)'; g.fill(); if (X.warn || X.near) { g.strokeStyle = '#ff4a2e'; g.lineWidth = 12; g.stroke(); }
    g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillStyle = color; g.font = `600 40px ${FONT}`; g.fillText(small, 64, 88);
    let size = 74, lines; do { g.font = `700 ${size}px ${FONT}`; lines = wrap(g, big, w - 128); size -= 6; } while (lines.length > 3 && size > 40);
    g.fillStyle = '#FBF5E4'; lines.forEach((l, i) => g.fillText(l, 64, 170 + i * (size + 12))); let y = 170 + lines.length * (size + 12) + 6;
    g.font = `500 42px ${FONT}`; g.fillStyle = '#C3CFD4'; wrap(g, low, w - 128).slice(0, 2).forEach(l => { g.fillText(l, 64, y); y += 52; });
    if (status) { g.font = `500 34px ${FONT}`; g.fillStyle = '#C3CFD4'; g.fillText(status, 64, h - 74, w - 128); }
    if (!place) for (let i = 0; i < STEPS; i++) { round(g, 64 + i * 92, h - 48, 80, 10, 5); g.fillStyle = i <= b.s || b.end ? '#FBF5E4' : '#2F424D'; g.fill(); }
  });
  paintButton(buttons[0], X.phase === 'sure' ? 'No' : X.phase === 'fit' ? 'Smaller' : yesNo() ? 'No' : 'Back'); paintButton(buttons[2], 'Close'); paintButton(buttons[3], X.phase === 'fit' ? 'Bigger' : X.hood ? 'Hide this' : 'Under the hood'); if (X.hood) paintHood(); paintButton(buttons[4], X.guide ? 'Hide' : 'How should it look?');
  paintButton(buttons[1], X.phase === 'sure' ? 'Yes' : X.phase === 'fit' ? 'This is it' : X.warn ? (X.warn.rise ? 'Lower the flame' : 'It is fine now') : X.paused ? 'Resume' : b.end ? 'Again' : yesNo() ? 'Yes' : X.real ? 'Next step' : b.add ? 'Drop it in' : b.stir ? 'Stir for me' : 'Next', true);
}

// ---- under the hood: what the models were sent and what they answered ----
const hood = sign(0.3, 0.4, 780), hoodLog = []; let hoodShot = null, lastTrace = 0, hoodAt = 0; root.add(hood); hood.visible = false; $('#hood').append(hood.material.map.image);
const NAMES = [[/^(watch|look)$/, 'Eyes'], [/^listen$/, 'Ears'], [/^speak$/, 'Voice']];
async function under(what, line, ms, shot, box) {                               // one line of our own, then what the server wrote down about the calls behind it
  if (shot) { const i = new Image(); i.onload = () => { if (box) { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); g.strokeStyle = '#9BE36A'; g.lineWidth = 6; g.strokeRect(box[1] * c.width, box[0] * c.height, (box[3] - box[1]) * c.width, (box[2] - box[0]) * c.height); hoodShot = c; } else hoodShot = i; hoodAt++; }; i.src = shot; }
  hoodLog.unshift({ who: NAMES.find(([k]) => k.test(what))?.[1] || what, line, ms }); hoodLog.length = Math.min(hoodLog.length, 12); hoodAt++;
  const calls = X.hood ? await api('/api/trace?after=' + lastTrace).catch(() => []) : [];
  if (Array.isArray(calls)) for (const e of calls) { lastTrace = e.id; X.models = { ...X.models, [e.product]: `${e.model}${e.ms ? ', ' + (e.ms / 1000).toFixed(1) + ' s' : ''}` }; hoodAt++; }
}
function paintHood() {
  const f = X.sight, pan = !f ? '' : f.score >= LEAST ? `Pan: seen, ${Math.round(f.score * 100)}% sure, ${(f.r * 200).toFixed(0)} cm wide` : 'Pan: not clear';
  hood.userData.draw([hoodAt, pan, X.watching].join(), (g, w, h) => {
    round(g, 4, 4, w - 8, h - 8, 40); g.fillStyle = 'rgba(16,27,35,.95)'; g.fill(); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#FBF5E4'; g.font = `700 51px ${FONT}`; g.fillText('Under the hood', 40, 70);
    let y = 96; if (hoodShot) { const W = w - 80, H = W * 0.56; g.save(); round(g, 40, y, W, H, 20); g.clip(); const k = Math.max(W / hoodShot.width, H / hoodShot.height); g.drawImage(hoodShot, 40 + (W - hoodShot.width * k) / 2, y + (H - hoodShot.height * k) / 2, hoodShot.width * k, hoodShot.height * k); g.restore(); y += H + 40; g.fillStyle = '#C3CFD4'; g.font = `500 33px ${FONT}`; g.fillText('The picture the eyes were sent', 40, y); y += 14; }
    else { g.fillStyle = '#C3CFD4'; g.font = `500 36px ${FONT}`; for (const l of wrap(g, renderer.xr.isPresenting && X.real ? 'No picture sent yet. Look at the pan.' : 'The eyes only work with a real pan, in AR.', w - 80)) { g.fillText(l, 40, y + 38); y += 48; } y += 10; }
    if (pan) { y += 48; g.fillStyle = '#FBF5E4'; g.font = `600 36px ${FONT}`; g.fillText(pan, 40, y, w - 80); }
    for (const e of hoodLog) { g.font = `600 38px ${FONT}`; const lines = (g.font = `500 36px ${FONT}`, wrap(g, e.line, w - 290).slice(0, 3)); if (y + 24 + lines.length * 46 > h - 110) break; y += 58; g.fillStyle = '#FBF5E4'; g.font = `600 36px ${FONT}`; g.fillText(e.who, 40, y); g.textAlign = 'right'; g.fillStyle = '#6F8792'; g.font = `500 28px ${FONT}`; if (e.ms) g.fillText((e.ms / 1000).toFixed(1) + ' s', w - 40, y); g.textAlign = 'left'; g.fillStyle = '#C3CFD4'; g.font = `500 36px ${FONT}`; lines.forEach((l, i) => { g.fillText(l, 150, y + i * 46, w - 290); }); y += (lines.length - 1) * 46; }
    g.fillStyle = '#6F8792'; g.font = `500 28px ${FONT}`; const m = Object.values(X.models || {}).slice(-2); m.forEach((l, i) => g.fillText(l, 40, h - 30 - (m.length - 1 - i) * 36, w - 80));
  });
}
function openHood(on = !X.hood) { X.hood = on; hoodAt++; $('#hoodbtn').setAttribute('aria-pressed', String(on)); $('#hood').hidden = !on; if (on) under('App', 'Listening for what the models are asked', 0).catch(() => {}); }

// ---- small sounds, made here ----
const Sound = (() => {
  let c, sizzle; const quiet = 0.0001;
  const tone = (f, to, len, vol, type = 'sine', wait = 0) => { if (!c) return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + wait; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(quiet, t + len); o.connect(g).connect(c.destination); o.start(t); o.stop(t + len); };
  return {
    start() {
      if (c) return; c = new (window.AudioContext || window.webkitAudioContext)(); c.resume();
      const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < 0.02 ? 1 : 0.35);
      const s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = n; s.loop = true; f.type = 'highpass'; f.frequency.value = 3800; sizzle = c.createGain(); sizzle.gain.value = 0; s.connect(f).connect(sizzle).connect(c.destination); s.start();
    },
    fry(v) { if (c) sizzle.gain.setTargetAtTime(v, c.currentTime, 0.4); },
    plop() { tone(520, 140, 0.16, 0.12); }, tick() { tone(900, 700, 0.06, 0.04); }, good() { tone(660, 660, 0.25, 0.06); tone(990, 990, 0.4, 0.06, 'sine', 0.12); }
  };
})();

// ---- the server: the same calls as the app ----
async function api(path, opts = {}) {
  if (opts.json) opts = { ...opts, method: 'POST', body: JSON.stringify(opts.json), headers: { 'Content-Type': 'application/json' } };
  const res = await fetch(path, { ...opts, signal: AbortSignal.timeout(opts.wait || 20000), headers: { ...opts.headers, 'X-Session': SESSION } }), data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'No answer'), { status: res.status }); return data;
}
let voiceOn = false, soundOn = false, saidLast = ['', {}]; const spokenBefore = new Map(), speaker = new Audio(), later = ms => new Promise(ok => setTimeout(ok, ms));
// All that the app says with a real pan, in the words of the phone (say... in strings.json). {x}: an ingredient, {n}: a number
const SAY = {
  step: 'Step {n}.', held: 'I see {x}.', ask: 'Is it {x}?', what: 'What is it?', in: '{x} added.', ins: '{x} are in.', and: ' and ', later: 'Keep {x} for a later step.', missing: 'I did not see {x} go in. Add it now if it is not in yet.',
  longer: 'It needs a little longer. I am watching it.', tell: 'Say next when it is done.', back: 'All right, a little longer on this step.', over: '{n} minutes are over.', over1: 'One minute is over.', notyet: 'It does not look done yet. Say next again to go on anyway.', soon: 'It may rise soon. Stay close and be ready to lower the flame.', rising: 'It is rising. Lower the flame now.', look: 'Look for:', paused: 'Stopped. I am not watching the pan.', ring: 'Is your pan inside the ring?',
  blend: 'Take the headset off to lift the pan and blend. Let it cool first. Put it back on and say next.', off: 'Turn off the stove. Take the headset off to lift the pan and strain the tea. Then say next.', end: `${DONE}. Please turn off the stove.`, near: 'Too close. Lean back from the pan.', blind: 'I cannot see your pan.'
};
const FOOD = { leaves: 'tea', sweet: 'sugar', powder: 'kashmiri', butter2: 'butter' };      // ids that the recipes on the server call otherwise
const words = (key, x = '', n = '') => { const t = SAY[key].replace('{x}', x).replace('{n}', n); return t[0].toUpperCase() + t.slice(1); }, own = (...a) => [words(...a), true];      // [text, in English: the server translates it]
// One voice: what is said waits for what is being said. A warning breaks in at once, an answer too, except into a warning. What is no longer true when its turn comes is not said.
let toSay = [], talking = null, turnOf = 0;
const cut = () => { turnOf++; talking = null; Voice.stop(); speaker.pause(); window.speechSynthesis?.cancel(); };
const hush = () => { toSay = []; cut(); };
const caption = text => { const c = $('#caption'); c.textContent = text; c.classList.remove('new'); void c.offsetWidth; c.classList.add('new'); };
function say(text, opts = {}) {                                            // text: English words of the app, or a list of [text, in English]
  const parts = (typeof text === 'string' ? [[text, true]] : text).filter(p => p[0]); if (!parts.length) return; const { urgent = false, now = false, step = false, still = () => true } = opts, item = { parts, urgent: urgent || !!opts.loud, step, still, q: opts.q, lang: opts.lang };
  saidLast = [text, opts]; caption(parts.map(p => p[0]).join(' ')); if (!voiceOn && !soundOn) return;
  if (step) toSay = toSay.filter(w => !w.step);
  if (urgent || (now && !talking?.urgent)) cut(); if (urgent || now) toSay.unshift(item); else toSay.push(item); speakUp();
}
const talk = [], remember = (who, text) => { talk.push(`${who}: ${text.replace(/\s+/g, ' ').slice(0, 200)}`); talk.splice(0, talk.length - 14); };      // the last lines, so that "it" and "yes" are understood
async function speakUp() {
  const mine = turnOf; if (talking) return;
  while (mine === turnOf && (talking = toSay.shift() || null)) { if (talking.still()) await utter(talking, () => mine === turnOf); if (mine === turnOf) talking = null; }
}
async function clipsOf(text, english, wait, lang = X.lang) {                              // what was said once is not paid for again
  const key = lang + english + text; let got = spokenBefore.get(key); if (got) return got;
  const sentAt = performance.now(); got = await api('/api/speak', { wait, json: { lang, text, translate: english } }); spokenBefore.set(key, got); under('speak', `“${text}” in ${lang}`, performance.now() - sentAt); return got;
}
async function utter({ parts, urgent, still, q, lang = X.lang }, mine) {
  const all = parts.map(p => p[0]).join('\n');
  try {
    const got = await Promise.all((lang === 'en-IN' ? [[all, false]] : parts).map(([t, english]) => clipsOf(t, english, urgent ? 6000 : 20000, lang))), clips = got.flatMap(g => g.audio); if (!mine() || !still()) return;
    X.saying = got.map(g => g.text || '').join(' ') || all; remember('You', X.saying); if (q) { q.text = X.saying; chef?.aloud(q.say, now()); }
    Voice.stop(); speaker.pause(); if (voiceOn) return await Voice.play(clips, { urgent });
    for (const clip of clips) { if (!mine()) return; speaker.src = 'data:audio/wav;base64,' + clip; await speaker.play(); await new Promise(ok => { speaker.onended = speaker.onpause = ok; }); }
  } catch (_) { if (!mine()) return; if (urgent && voiceOn) Voice.alarm(); else if (window.speechSynthesis && lang === 'en-IN') { speechSynthesis.cancel(); speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(all), { lang: 'en-IN' })); } }
}
async function speakLanguage(code) {
  X.want = code; if (code === X.lang && X.recipe) return;
  const r = await api(`/api/recipes/${RECIPE}?lang=${code}`, { wait: 60000 }).catch(() => null); if (r && X.want === code) { X.recipe = r; X.lang = code; }
}
async function heard(wav, during) {                                        // during: it began while the app was speaking
  const f = new FormData(); f.append('audio', wav, 'speech.wav'); f.append('lang', X.want); f.append('step', BEATS[X.beat].s); f.append('recipe_id', RECIPE); f.append('eyes', X.eyes || ''); f.append('eyes_age', X.eyesAt ? Math.round((Date.now() - X.eyesAt) / 1000) : 99); f.append('talk', talk.join('\n'));
  if (X.real && X.phase === 'cook') { f.append('cooked', Math.round(chef.since(now(), X.cooked) / 1000)); f.append('put', [...put].filter(i => BEATS[i].s === BEATS[X.beat].s).map(i => FOOD[BEATS[i].add] || BEATS[i].add).join()); }
  const at = X.beat, saying = X.saying || '', sentAt = performance.now(), out = await api('/api/listen', { method: 'POST', body: f, wait: 25000 }).catch(() => null); if (out?.heard) under('listen', `“${out.heard}” (${out.lang}), taken as: ${out.intent}`, performance.now() - sentAt);
  const text = out?.heard || '', i = out?.intent, halt = i === 'stop' || i === 'wait', cook = X.real && X.phase === 'cook';
  if (during) {                                                            // okay, hmm, noise and its own words do not stop the app; everything else does, and is not talked over
    if (!text || (!halt && Barge.verdict(text, { intent: i, quick: out.quick, open: cook ? chef.state(now()).asked : X.phase === 'sure' ? 'done?' : '', saying }) !== 'stop')) return Voice.resume?.();
    if (talking?.urgent && !halt) Voice.resume?.(); else { toSay = toSay.filter(w => w.step || w.urgent); cut(); speakUp(); }      // a warning is heard out
  }
  if (!text) return;
  if (i !== 'ignore') remember('Cook', text);
  if (halt) { hush(); X.paused = true; return cook && say([own('paused')]); }
  if (i === 'resume') { X.paused = false; return speakBeat(true); }
  const goOn = () => { const to = (X.tongue ||= Barge.tongue())(X.want, out, cook); if (to !== X.want) speakLanguage(to); };      // one question in Tamil does not turn the steps into Tamil (barge.js)
  if (cook && !X.paused && await about(text, i)) return goOn();
  if (i === 'ignore') return;
  goOn();
  if (X.phase === 'sure' || X.phase === 'fit') { if (['yes', 'next', 'start'].includes(i)) return accept(); if (i === 'no' || i === 'previous') return byHand(); return; }
  if (cook ? i === 'next' : ['next', 'yes', 'start'].includes(i)) { if (at === X.beat || (cook && BEATS[at].s === BEATS[X.beat].s)) return cook ? saidNext(out.quick) : next(); return; }
  if (i === 'start' && cook && BEATS[at].end) return start();
  if (i === 'previous') return goBack() || back(true);
  if (i === 'repeat') return speakBeat(true);
  if (i === 'cue') { const cue = X.recipe?.steps[BEATS[X.beat].s].cue; X.guide = X.real; return cue ? say([own('look'), [cue]], { now: true }) : speakBeat(true); }
  if (i === 'look') { const frame = grab(true); if (!frame) return say(words('blind'), { now: true }); const l = await api('/api/look', { json: { lang: out.lang, question: out.heard, frames: [frame], recipe_id: RECIPE, step: BEATS[at].s } }).catch(() => null); if (l) { say([[l.reply]], { now: true, lang: out.lang }); under('look', l.reply, 0, frame); } return; }
  if (out.reply) say([[out.reply]], { now: true, lang: out.lang });
}

// ---- the moments of the recipe ----
let autoTurn = 0, floating = [], active = null, held = null, falling = null, beatAt = 0, auto = false, lastStir = 0, handAngle = null, spoken = -1;
const T = () => performance.now() / 1000;
// What a thing looks like, for the eyes, and what to call it aloud.
const LOOKS = { oil: ['oil', 'cooking oil, a clear yellow liquid'], butter: ['butter', 'butter'], butter2: ['butter', 'butter'], onion: ['onion', 'onion, whole or chopped'], cashew: ['cashews', 'cashew nuts'], cardamom: ['cardamom', 'green cardamom pods'], paste: ['ginger garlic paste', 'ginger garlic paste, pale and wet'],
  tomato: ['tomatoes', 'tomatoes, whole or chopped'], salt: ['salt', 'salt, a white powder'], bay: ['bay leaf', 'dried bay leaf'], powder: ['chilli powder', 'red chilli powder'], gravy: ['gravy', 'smooth orange or red puree'], sweet: ['sugar', 'sugar, white crystals'], paneer: ['paneer', 'paneer, white cubes of fresh cheese'], garam: ['garam masala', 'garam masala, brown spice powder'],
  methi: ['kasuri methi', 'dried green fenugreek leaves'], cream: ['cream', 'cream, a thick white liquid'], water: ['water', 'water in a cup or jug'], leaves: ['tea leaves', 'tea leaves or tea powder, dark brown'], sugar: ['sugar', 'sugar, white crystals'], milk: ['milk', 'milk'] };
const put = new Set(), nameOf = i => LOOKS[BEATS[i].add][0], stem = i => nameOf(i).replace(/(es|s)$/, ''), pending = () => BEATS.map((b, i) => i).filter(i => BEATS[i].add && BEATS[i].s === BEATS[X.beat].s && !put.has(i) && i >= from(X.beat));
const from = i => { while (i > 0 && BEATS[i - 1].s === BEATS[i].s && BEATS[i - 1].add) i--; return i; };
// ---- a real pan: chef.js decides when the app speaks and when a step is over. What is seen, heard and pressed goes in; act() carries out what it answers ----
let chef = null, shots3 = [], inSoon = 0; const wentIn = [], now = () => performance.now(), ix = id => id ? BEATS.findIndex(b => b.add === id && b.s === BEATS[X.beat].s) : -1, denied = new Map();      // denied: what the cook says it is not, for a while
let again = 0;                                                             // they came back to this step: how long it had been cooking
function newStep(s) {
  const step = X.recipe?.steps[s] || {}, of = f => BEATS.map((b, i) => i).filter(i => BEATS[i].add && f(BEATS[i].s));
  X.rises = step.rises ?? TEA; X.cooked = again; X.q = X.soon = X.timed = null; X.last = ''; wentIn.length = 0; shots3 = []; denied.clear();
  chef = Chef.step({ items: of(n => n === s).map(i => ({ id: BEATS[i].add, name: nameOf(i) })), later: of(n => n > s).map(i => ({ id: BEATS[i].add, name: stem(i) })), before: of(n => n < s).map(i => ({ id: BEATS[i].add, name: stem(i) })), look: BEATS.some(b => b.s === s && b.look), blind: !stream?.active, again, minutes: step.minutes || 0, rises: X.rises, calm: s > 0 && !!X.calm, now: now() }); again = 0;
}
const asks = () => { const o = X.real && X.phase === 'cook' && X.q && !X.warn && !X.paused && chef.state(now()).open; return o === X.q?.say ? o : ''; }, yesNo = () => asks() === 'ask';
function act(list, answer) {                                              // answer: the cook has just said something, and waits for this
  if (!list) return; const over = list.some(a => a.next), mine = chef;
  for (const a of list) {
    if (mine !== chef) return; const i = ix(a.put || a.unput || a.show || a.id);
    if (a.put) mark(i, over); else if (a.unput) { put.delete(i); enter(Math.min(i, X.beat), true); } else if ('show' in a) { X.shown = i; if (i >= 0) Sound.tick(); } else if (a.say) tell(a, i, answer); else if (a.next) { const from = { s: BEATS[X.beat].s, beat: X.beat, cooked: X.cooked, at: T() }; go(); X.auto = a.seen && !answer && BEATS[X.beat].s !== from.s ? { ...from, beat: BEATS.findLastIndex(b => b.s === from.s && !b.blend && !b.off) } : null; }
  }
}
function tell({ say: what, id, ids }, i, answer) {
  const name = ids?.length > 1 ? ids.map(d => nameOf(ix(d))).join(', ').replace(/, ([^,]*)$/, ' and $1') : i >= 0 ? nameOf(i) : what === 'later' ? nameOf(BEATS.findIndex(b => b.add === id)) : '', c = chef, at = T(), min = X.recipe?.steps[BEATS[X.beat].s].minutes || 0, late = ['longer', 'tell'].includes(what) && min && !X.timed && X.cooked >= min * 60000; if (late) X.timed = true;      // said once
  if (id && i >= 0) X.last = id;
  if (what === 'rising') { X.soon = SAY.rising; buzz(1, 250); say([own('rising')], { now: true, loud: true, still: () => c === chef && T() - at < 6 }); return; }      // seconds from the rim: it breaks in, but not into a warning
  if (what === 'in') { wentIn.push({ i, at }); clearTimeout(inSoon); if (answer) sayIn(true); else inSoon = setTimeout(sayIn, 300); return; }
  const still = () => c === chef && (what === 'held' ? X.shown === i : ['soon', 'later', 'longer', 'notyet', 'missing', 'tell'].includes(what) ? T() - at < (what === 'tell' ? 60 : 12) && !(what === 'soon' && X.soon === SAY.rising) && !(what === 'longer' && chef.state(now()).ready) : chef.state(now()).open === what);
  const text = own(what, name), q = ['ask', 'what'].includes(what) ? X.q = { say: what, text: text[0] } : null;
  if (what === 'soon') X.calm = true; if (what === 'soon' || what === 'longer' || what === 'tell' || what === 'missing') X.soon = text[0]; say(late ? [own(min === 1 ? 'over1' : 'over', '', min), text] : [text], { still, q, now: answer });
}
// What went in is named in one sentence: once nothing more is on its way into the pan, or 9 s after the first. At once when nothing is left to add.
function sayIn(answer) {
  if (!wentIn.length) return; const t = T(), c = chef, more = pending().length > 0;
  if (!answer && more && t - wentIn[0].at < 9 && (chef.state(now()).hand || t - wentIn.at(-1).at < 2.5)) { inSoon = setTimeout(sayIn, 300); return; }
  const l = wentIn.splice(0).map(w => w.i).filter(i => put.has(i)), n = l.map(nameOf); if (n.length) say([own(n[1] ? 'ins' : 'in', n[1] ? n.slice(0, -1).join(', ') + SAY.and + n.at(-1) : n[0])], { now: answer, still: () => c === chef && put.has(l[0]) && T() - t < 15 });
}
function go() {                                                            // on to the next step, or to what is left to do at the end of this one
  const s = BEATS[X.beat].s; let k = X.beat; X.good = T(); Sound.good(); if (BEATS[k].off) return enter(k + 1);
  for (; BEATS[k].s === s && !BEATS[k].off && !BEATS[k].end; k++) { const b = BEATS[k]; if (b.then && !b.blend && !b.did && !put.has(k)) stage.happen(b.then); if (b.add) put.add(k); if (b.rise) stage.happen('fall'); }
  enter(k);
}
async function saidNext(plain) {                                           // the cook wants to go on. plain: "next" and nothing else. Otherwise a fresh look at the pan first
  if (X.warn) return next(); X.paused = false; const b = BEATS[X.beat], c = chef; if (b.end) return; if (b.blend || b.off) return go();
  const out = plain ? null : await lookAtPan(); if (c === chef && X.phase === 'cook') act(chef.next(out, now()), true);
}
function mark(i, quiet) {                                                  // it is in the pan: it leaves the air and goes to the side
  if (i < 0 || put.has(i) || X.phase !== 'cook') return; put.add(i); stage.happen(BEATS[i].then); if (!quiet) { Sound.good(); buzz(); } X.shown = -1; X.got = `${nameOf(i)[0].toUpperCase()}${nameOf(i).slice(1)}`; X.gotAt = T();
  if (i === X.beat) enter(X.beat + 1, true); else setFloating();
}
const SHOTS = 3, SHOT_GAP = 1000;                                            // so many pictures go with one look at the hands, so far apart (ms)
setInterval(() => { if (!X.real || X.phase !== 'cook' || X.paused || !BEATS[X.beat].add) { shots3 = []; return; } if (inView()) shots3 = [...shots3.slice(1 - SHOTS), picture(640, 0.75)]; }, SHOT_GAP);
async function spot() {                                                    // what is the cook holding, and what is in the pan?
  const list = pending().filter(i => !(denied.get(BEATS[i].add) > now())), frames = [...shots3]; if (!inView() || !frames.length || !list.length) { X.watching = !stream?.active ? 'Not watching: no headset camera. Say what you add.' : 'Not watching: look at the pan'; return; }
  spying = true; const c = chef, sentAt = performance.now(), items = Object.fromEntries(list.map(i => [BEATS[i].add, LOOKS[BEATS[i].add][1]]));
  try {
    const out = await api('/api/added', { wait: 9000, json: { lang: X.lang, frames, items, shown: chef.state(now()).hand || '' } }); if (X.phase !== 'cook' || c !== chef || X.paused) return;
    under('watch', `${out.held ? 'Shown: ' + out.held : 'Nothing shown'}${out.held_id && out.held_id !== 'other' ? ' = ' + out.held_id : ''}. In the pan: ${out.in_pan.join(', ') || 'nothing new'}`, performance.now() - sentAt, frames.at(-1));
    X.watching = out.held ? 'I see: ' + out.held : 'Watching for what you add';
    act(chef.seen(out, now()));
  } catch (e) { X.watching = e.status === 402 ? 'Not watching: no credit left. Say what you add.' : 'Not watching: no connection. Say what you add.'; }
  finally { spying = false; }
}
const thing = i => ({ id: BEATS[i].add, name: nameOf(i) });
const bare = text => pending().some(i => text.toLowerCase().match(/[\p{L}\p{M}]+/gu)?.every(w => nameOf(i).includes(w)));      // only a name, nothing else
async function which(text, not = '') {                                     // "this is butter", "vennai potten": which of the things this step needs is meant?
  const list = pending().filter(i => BEATS[i].add !== not); if (!list.length) return ''; const hit = Barge.named(text, list.map(thing), true); if (hit.length === 1) return hit[0].id;
  const out = await api('/api/name', { wait: 9000, json: { heard: text.slice(0, 300), items: Object.fromEntries(list.map(i => [BEATS[i].add, LOOKS[BEATS[i].add][1]])) } }).catch(() => null); return list.some(i => BEATS[i].add === out?.id) ? out.id : '';
}
// "Yes", "no", "no, this is butter", "I added the salt": an answer to what the app asked, or the name of what goes in. True if it was that, so that nothing else is done with it.
async function about(text, i) {
  const c = chef, open = chef.state(now()).open, asked = ['ask', 'what', 'missing'].includes(open), few = text.split(/\s+/).length, question = Barge.asks(text), put = Barge.put(text);
  const hits = Barge.named(text, pending().map(thing), put || asked), own = X.last && (hits.length || few < 7) && hits.every(h => h.id === X.last), no = Barge.no(text, { intent: i, items: BEATS.map((b, k) => k).filter(k => BEATS[k].add && BEATS[k].s === BEATS[X.beat].s).map(thing), last: X.last, open });
  if (put && own && !no && ['ask', 'missing'].includes(open)) { const acts = chef.yes(now()); act([...acts, ...chef.named(X.last, now(), false)], true); return true; }      // "yes, I put it in"
  if ((i === 'yes' && !(put && hits.length)) || (open && Barge.yes(text))) { act(chef.yes(now()), true); return true; }
  if ((/^not yet/i.test(text) || (i === 'no' && !open && !hits.length)) && goBack()) return true;      // the step before was not done after all
  if (no && /^not yet/i.test(text) && open !== 'missing') return true;      // about the step, never about an ingredient
  if (no && !['next', 'previous', 'repeat'].includes(i)) return refuse(text) || i === 'no';
  if (['previous', 'repeat', 'next', 'cue', 'look'].includes(i) || !pending().length || Barge.not(text) || !(asked || put || (!question && hits.length && chef.state(now()).hand) || (few <= 4 && (['ignore', 'choose'].includes(i) || (i === 'question' && !question && (few === 1 || bare(text))))))) return false;
  const ids = put && hits.length && !hits.unsure ? hits.map(h => h.id) : [await which(text)]; if (!ids[0] || c !== chef) return false; act(ids.flatMap(id => chef.named(id, now(), put ? false : undefined)), true); return true;
}
function refuse(text = '') {                                               // the last name is taken back, and the right one takes its place if it was said too
  const c = chef, id = X.last, holds = !!chef.state(now()).hand, list = chef.no(now()); if (!list) return false; if (!list.length) return true;
  denied.set(id, now() + 12000); act(list.filter(a => !a.say)); X.q = null;
  (text.trim().split(/\s+/).length > 1 ? which(text, id) : Promise.resolve('')).then(right => { if (c === chef) act(right ? chef.named(right, now(), holds) : list.filter(a => a.say), true); }); return true;
}
function setFloating() {                                                  // everything still to come floats; the one that is due comes forward
  const due = BEATS.map((b, i) => ({ ...b, i })).filter(b => b.add && (put.has(b.i) ? b.s === BEATS[X.beat].s : b.i >= from(X.beat)));
  floating.filter(f => !due.some(d => d.i === f.i)).forEach(f => { if (f !== falling) f.g.removeFromParent(); });
  floating = due.map(d => floating.find(f => f.i === d.i) || (() => { const g = stage.ingredient(d.add); g.position.set((Math.random() - 0.5) * 2, 4 + Math.random(), (Math.random() - 0.5) * 2); g.scale.setScalar(0.01); unit.add(g); return { i: d.i, b: d, g, a: d.i * 2.4, born: T() + (d.i % 6) * 0.09 }; })());
  floating.forEach(f => { f.done = put.has(f.i); }); active = floating.find(f => f.i === X.beat && !f.done) || null;
}
function enter(i, quick) {
  const same = BEATS[X.beat].s; X.beat = clamp(i, 0, BEATS.length - 1); while (put.has(X.beat) && X.beat < BEATS.length - 1) X.beat++; const b = BEATS[X.beat]; if (b.s !== same) X.guide = false; X.shown = -1; X.slow = false;
  b.did = b.told = false; X.turned = 0; X.warn = null; auto = false; held = null; falling = null; beatAt = lastStir = T(); handAngle = null; if (b.s !== same || spoken < 0) { first = lastFrame = null; trail = []; }
  setFloating(); if (b.blend || b.end || b.off) stage.happen(b.then);
  if (!X.real) {
    Sound.fry(TEA ? (X.beat > 1 && !b.end && !b.off ? 0.004 : 0) : b.s === 2 || b.end ? 0 : X.beat < 2 ? 0 : 0.012);
  }
  if (b.end) { Sound.good(); }
  taking = null; if (X.real && b.s !== spoken) { const back = again; newStep(b.s); if (!back) return speakBeat(true); spoken = b.s; return say([own('back')], { step: true, now: true }); } if (X.real && b.stir) buzz(0.3, 80);
  if (!quick || b.end || b.off) speakBeat();
}
function speakBeat(again) {                                                // the step with its number, and the end. In the demonstration the rest stands below as text
  const b = BEATS[X.beat], step = X.recipe?.steps[b.s], first = spoken !== b.s; spoken = b.s;
  if (b.end) return say([X.real ? own('end') : [DONE + '.', true]], { step: true });
  if (X.real && b.off) return say([own('off')], { step: true });
  if (first || again) return say([own('step', '', b.s + 1), [step?.say], ...(step?.cue ? [own('look'), [step.cue + (X.lang === 'en-IN' ? '.' : '')]] : []), ...(X.real && b.blend ? [own('blend')] : [])], { step: true, still: () => BEATS[X.beat].s === b.s && !BEATS[X.beat].end });
  if (!X.real) caption(b.off ? 'Turn off the stove and strain it.' : b.add ? `Add ${b.label[0].toLowerCase() + b.label.slice(1)}.` : b.stir ? 'Now stir.' : step?.cue ? `${SAY.look} ${step.cue}` : '');
}
function next() {
  if (X.phase !== 'cook') return; const b = BEATS[X.beat];
  if (X.warn) { const rise = X.warn.rise; X.warn = null; lastStir = T(); if (X.real || rise) return; }
  if (X.paused) { X.paused = false; return; }
  if (b.end) { start(); return; }
  if (X.real) return yesNo() ? act(chef.yes(now())) : go();                  // pressed: the cook's own decision
  if (b.add && !falling) return pick();
  if (b.stir) { auto = true; return; }
  if (b.then && !b.blend && !b.off && !(b.look && b.did) && !(falling && falling.did)) stage.happen(b.then);
  if (falling) f_remove(falling);
  if (b.rise) stage.happen('fall');
  enter(X.beat + 1);
}
function back(whole) {                                                     // with a real pan to the start of this step, or from there (or said) to the step before
  if (X.phase !== 'cook') return; let i = X.beat - 1; while (i > 0 && !BEATS[i].add && !BEATS[i].stir) i--;
  if (X.real) { const s = BEATS[X.beat].s, first = BEATS.findIndex(b => b.s === s); i = BEATS.findIndex(b => b.s === Math.max(0, whole || (X.beat === first && !put.has(first)) ? s - 1 : s)); }
  put.forEach(k => { if (k >= i) put.delete(k); });
  stage.reset(); for (let k = 0; k < i; k++) if (BEATS[k].then) stage.happen(BEATS[k].then, { quick: true });
  spoken = -1; X.paused = false; enter(Math.max(0, i));
}
// "Go back", or "not yet", just after the camera has moved on: the step before goes on where it was, with everything in it
function goBack() {
  const a = X.auto; if (!a || !X.real || BEATS[X.beat].s === a.s || T() - a.at > 45) return false; X.auto = null; let i = a.beat;
  put.forEach(k => { if (BEATS[k].s > a.s) put.delete(k); }); stage.reset(); for (let k = 0; k < i; k++) if (BEATS[k].then) stage.happen(BEATS[k].then, { quick: true });
  again = Math.max(a.cooked, 1); X.paused = false; spoken = -1; enter(i); return true;
}
function start() { X.auto = null; put.clear(); stage.reset(); floating.forEach(f => f.g.removeFromParent()); floating = []; spoken = -1; X.paused = false; enter(0); }
function letGo() { if (!active || falling) return; falling = active; falling.t = 0; falling.from = active.g.position.clone(); held = null; Sound.tick(); buzz(); }

// Over the pan: only what this step still needs. Everything for later stands on the counter at the right, the next step nearest, and comes over when its step does.
const MAT = { rows: 4, gap: 0.066 };
function moveFloating(dt, t) {
  const m = 1 / X.R, s = BEATS[X.beat].s, now = floating.filter(f => f !== falling && !f.done && f.b.s === s), inside = floating.filter(f => f.done), later = floating.filter(f => f !== falling && f.b.s !== s), high = RIM + 0.15 * m, back = X.real ? -0.05 : -0.02;
  now.forEach((f, n) => {                                                 // the one that is due in the middle, the others of the step to its right and left
    if (f === active) return; const k = now.indexOf(active), i = n - Math.max(k, 0), side = i % 2 ? 1 : -1, far = Math.ceil(i / 2);
    place(f, V(side * (0.035 + 0.1 * far) * m, high + (0.012 * far + Math.sin(t * 1.1 + f.a) * 0.006) * m, (back - 0.02 * far) * m), 0.75, dt, t);
  });
  const cols = Math.ceil(later.length / MAT.rows); Object.assign(X.mat, { w: cols * MAT.gap + 0.03, x: X.mat.from + (cols * MAT.gap + 0.03) / 2 });       // it gets smaller as it empties
  later.forEach((f, n) => { const c = Math.floor(n / MAT.rows), r = n % MAT.rows; f.rest = true; place(f, V(X.mat.from + cols * MAT.gap / 2 + 0.015 + (c - (cols - 1) / 2) * MAT.gap, 0.016, X.mat.z + (r - (MAT.rows - 1) / 2) * MAT.gap + 0.018).multiplyScalar(m), 0.62, dt * 0.7, t, true); });
  inside.forEach((f, n) => place(f, V(-(X.mat.from + 0.05 + Math.floor(n / 3) * MAT.gap), 0.016, 0.085 + (n % 3) * MAT.gap).multiplyScalar(m), X.guide ? 0.001 : 0.55, dt * 0.8, t, true)); X.done = X.guide ? 0 : inside.length;
  X.later = later.length;
  if (active && active !== falling) {
    const hover = V(0, high + (0.02 + Math.sin(t * 1.4) * 0.007) * m, back * m);
    place(active, held ? held.at : hover, held ? 1.15 : 1.25, held ? dt * 4 : dt, t);
    if (X.real && !(X.shown >= 0)) {                                                          // twice it shows what to do, then it stays above and leaves the food clear
      const k = (t - beatAt - 1.6) / 2.2; if (k > 0 && k < 2) { const u = k % 1, g = active.g; g.position.set(0, u < 0.4 ? hover.y : lerp(hover.y, RIM + 0.05, ((u - 0.4) / 0.6) ** 2), u < 0.4 ? lerp(hover.z, 0, u / 0.4) : 0); g.scale.multiplyScalar(u > 0.85 ? (1 - u) / 0.15 : 1); }
    }
  }
  const h = active && !falling && !X.warn && !X.near; halo.material.opacity = damp(halo.material.opacity, h ? 0.5 + Math.sin(t * 3) * 0.12 : 0, 6, dt); if (h) { halo.position.copy((floating.find(f => f.i === X.shown && !f.done) || active).g.position); halo.scale.setScalar(0.19 * m); }
  if (falling) {
    const f = falling; f.t += dt; const over = V(0, RIM + 0.126 * m, 0), pour = f.b.pour;
    if (f.t < 0.45) f.g.position.lerpVectors(f.from, over, 1 - (1 - f.t / 0.45) ** 3);
    else if (f.b.add === 'gravy') { f.g.position.y = 1.35 - (f.t - 0.45) ** 2 * 7; if (f.t > 0.8) { stage.happen('gravy'); for (let i = 0; i < 4; i++) stage.splash((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, pour, 10); Sound.plop(); done(); } }
    else if (pour) {
      const u = f.t - 0.45; f.g.rotation.set(0, 0, Math.min(1.9, u * 5)); f.g.position.set(-0.035 * m, RIM + 0.102 * m, 0);
      if (u > 0.25 && u < 1.15) for (let i = 0; i < 4; i++) stage.drop(0.02 + (Math.random() - 0.5) * 0.2, RIM + 0.083 * m, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.25, -0.6, (Math.random() - 0.5) * 0.25, /cream|milk|water|oil/.test(f.b.add) ? 0.022 : 0.009 + Math.random() * 0.006, pour, 1.4);
      if (u > 0.8 && !f.did) { f.did = true; stage.happen(f.b.then); Sound.plop(); }
      if (u > 1.5) done();
    } else { stage.happen(f.b.then, { at: f.g.position.clone() }); done(); }
  }
  function done() { f_remove(falling); falling = null; enter(X.beat + 1); }
}
const shadeOf = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), k = g.createRadialGradient(32, 32, 2, 32, 32, 31); k.addColorStop(0, 'rgba(0,0,0,.55)'); k.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = k; g.fillRect(0, 0, 64, 64);
  const m = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }), flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); return Array.from({ length: 11 }, () => { const o = new THREE.Mesh(flat, m); unit.add(o); return o; }); })();
function shadows() {                                                       // on your table, or on the stove and counter of the kitchen
  const inAR = renderer.xr.isPresenting; shadeOf.forEach((o, i) => { const f = floating[i], p = f?.g.position, r = p ? Math.hypot(p.x, p.z) : 0; o.visible = !!f && !f.rest && !X.real && f !== falling && r > 1.15; if (o.visible) { o.position.set(p.x, inAR ? 0.006 : p.x * X.R < -0.22 || p.z * X.R < -0.21 ? -0.096 / X.R : -0.024 / X.R, p.z); o.scale.setScalar(0.55 * f.g.scale.x); } });
}
const f_remove = f => { f.g.removeFromParent(); floating = floating.filter(x => x !== f); };
function place(f, to, size, dt, t, still) {
  if (!still) f.rest = false;
  const grow = clamp((t - f.born) * 1.6, 0, 1); f.g.position.set(damp(f.g.position.x, to.x, 5, dt), damp(f.g.position.y, to.y, 5, dt), damp(f.g.position.z, to.z, 5, dt));
  // hands come first: whatever a hand comes near shrinks out of the way
  if (X.shown === f.i && !still) size *= 1.35; const near = X.real && X.shown !== f.i ? clamp((hands.reduce((d, h) => Math.min(d, h.distanceTo(f.g.getWorldPosition(tmp))), 9) - 0.08) / 0.1, 0, 1) : 1;
  f.g.scale.setScalar(damp(f.g.scale.x, size * 0.16 / X.R * grow * near * (X.warn || X.near ? 0.001 : 1), 7, dt)); if (still) f.g.rotation.set(0, damp(f.g.rotation.y % 6.2832, f.a % 6.2832, 4, dt), 0); else f.g.rotation.set(Math.sin(t * 0.7 + f.a) * 0.2, t * 0.6 + f.a, 0);
}

// ---- stirring: how far a hand (or the mouse) has gone round the pan ----
const tmp = V(), hands = [];
function stirring(dt, t) {
  const b = BEATS[X.beat], on = b.stir && !X.paused && !X.near; let moved = 0;
  if (on) {
    const p = stirrer(); if (p) { const r = Math.hypot(p.x, p.z); if (r > 0.12 && r < 1.5 && p.y > -0.2 && p.y < RIM + 0.33 / X.R) { const a = Math.atan2(p.z, p.x); if (handAngle !== null) { moved = Math.atan2(Math.sin(a - handAngle), Math.cos(a - handAngle)); if (Math.abs(moved) > 1.2) moved = 0; } handAngle = a; } else handAngle = null; } else handAngle = null;
    if (auto) { moved = dt * 3.6; autoTurn += moved; }
    if (Math.abs(moved) > 0.004) { X.turned += Math.abs(moved) / 6.283; lastStir = t; X.slow = false; if (X.warn?.stir) X.warn = null; }
    if (X.real && !auto) { autoTurn += dt * 2.2; stage.stir(2.2); } else stage.stir(moved / Math.max(dt, 0.008));      // the drawn pan goes on showing how
    if (X.real) { if (!X.slow && t - lastStir > 14) { X.slow = true; buzz(0.4, 120); Sound.tick(); } }                               // the ring, a soft buzz and the card. Only the camera says that something burns
    else if (!X.warn && t - lastStir > (demo && !TEA ? 4 : 9)) { X.warn = { stir: true, text: 'Stir now, it is catching at the bottom' }; buzz(1, 200); caption('Stir now, or it will burn at the bottom.'); }
    if (X.turned >= b.stir) { Sound.good(); if (b.then) stage.happen(b.then); enter(X.beat + 1, X.real); return; }
  }
  // the light that leads the way round
  const a0 = handAngle !== null && !auto ? handAngle + 0.5 : t * 2.4;
  comet.forEach((s, i) => { s.visible = !!on; const a = a0 - i * 0.07, r = X.real ? 1.12 : 0.62; s.position.set(Math.cos(a) * r, X.real ? RIM + 0.08 : stage.level + 0.1, Math.sin(a) * r); });
  const sp = stage.spoon; sp.visible = !!on; if (sp.visible) { const a = auto || X.real ? autoTurn : handAngle !== null ? handAngle : t * 2.4, r = 0.45; sp.position.set(Math.cos(a) * r, stage.level + 0.03, Math.sin(a) * r); sp.rotation.set(Math.sin(a) * 0.35, -a, -Math.cos(a) * 0.35); sp.material.opacity = handAngle !== null || auto || X.real ? 1 : 0.45; }
  const part = on ? clamp(X.turned / b.stir, 0, 1) : 0; rimDone.geometry.setDrawRange(0, Math.floor(rimTotal * part / 48) * 48); rimDone.visible = part > 0;
  const bad = X.warn || X.near, pulse = 0.5 + 0.5 * Math.sin(t * 7); rimLine.material.color.set(bad ? RED : X.good && t - X.good < 1.5 ? GREEN : GOLD); rimLine.material.opacity = bad ? 0.35 + 0.65 * pulse : b.look || X.slow ? 0.4 + 0.3 * Math.sin(t * 2.2) : 0.35; rimLine.scale.setScalar(1.03 + (bad ? 0.05 * pulse : 0));
  stage.goal.smoke = X.warn && !X.real && !X.warn.rise ? 0.8 : 0;
}

// ---- the headset's cameras on a real pan ----
const video = $('#eyes'); let stream = null, first = null, busy = false, spying = false;      // two kinds of looks, each at its own pace: a slow answer about the hands never holds up the look at the milk
async function openCamera() {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } } });
    const back = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput' && /back|environment/i.test(d.label))[0], used = stream.getVideoTracks()[0];
    if (back && !/back|environment/i.test(used.label)) { used.stop(); stream = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: back.deviceId }, width: { ideal: 1280 } } }); }
    video.srcObject = stream; await video.play(); return true;
  } catch (_) { stream = null; return false; }
}
function facing() {                                                       // is the head turned to the pan? The cameras look where the head looks
  const head = renderer.xr.isPresenting ? renderer.xr.getCamera() : camera, p = V(0, RIM, 0).applyMatrix4(unit.matrixWorld), from = V().setFromMatrixPosition(head.matrixWorld), d = p.sub(from), away = d.length();
  return { angle: d.normalize().angleTo(V(0, 0, -1).transformDirection(head.matrixWorld)) * 57.3, away };
}
// ---- where the pan is. The browser gives the picture but not where the camera is, so panfind.js reckons it from the head ----
const small = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), worker = new Worker('/static/xr/panworker.js', { type: 'module' });
const SIZES = TEA ? SAUCEPAN : KADHAI; let poses = [], looks = [], asked = 0, moved = null, goal = null, lost = 0;
try { X.off = JSON.parse(localStorage.getItem('culnisense-camera-2')) || [0, 0]; } catch (_) { X.off = [0, 0]; }
const waiting = new Map(); worker.onmessage = e => { waiting.get(e.data.id)?.(e.data); waiting.delete(e.data.id); }; worker.onerror = () => { waiting.forEach(f => f({ pan: null })); waiting.clear(); };
const eye = () => /camera 2/i.test(stream?.getVideoTracks()[0]?.label) ? 'right' : 'left';
function poseThen() {                                                      // where the head was when the picture was taken, if it was held still
  const at = performance.now() - QUEST3.late, near = t => poses.reduce((a, b) => Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a), a = poses.length > 4 && near(at), b = a && near(at - 90);
  return a && 2 * Math.acos(Math.min(1, Math.abs(a.q[0] * b.q[0] + a.q[1] * b.q[1] + a.q[2] * b.q[2] + a.q[3] * b.q[3]))) < 0.03 ? a : null;
}
const crunch = (data, w, h, head, more) => new Promise(ok => { const id = ++asked, rgba = data.slice().buffer, t = setTimeout(() => { waiting.delete(id); ok(null); }, 3000); waiting.set(id, m => { clearTimeout(t); ok({ ...m, head }); }); worker.postMessage({ id, rgba, w, h, head, eye: eye(), off: X.off, ...more }, [rgba]); });
// The vision model points at the pan, in a picture whose place we know. Geometry then turns its box into a ring in the room.
const picture = (W = 640, q = 0.75) => { const c = document.createElement('canvas'); c.width = W; c.height = Math.round(W * video.videoHeight / video.videoWidth); c.getContext('2d').drawImage(video, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q); };
async function askPan() {
  const head = poseThen(); if (!head || !stream?.active || !video.videoWidth) return null;
  const w = small.canvas.width = 320, h = small.canvas.height = Math.round(320 * video.videoHeight / video.videoWidth); small.drawImage(video, 0, 0, w, h); const { data } = small.getImageData(0, 0, w, h), frame = picture(), at = performance.now();
  const out = await api('/api/pan', { wait: 9000, json: { lang: X.lang, frames: [frame], camera: `${video.videoWidth}x${video.videoHeight} ${stream.getVideoTracks()[0].label}`.replace(/[^\w .,:;()/+-]/g, '').slice(0, 160) } }).catch(e => ({ failed: e }));
  under('watch', out.failed ? 'No answer about the pan' : out.box ? 'There is your pan' : 'No pan in this picture', performance.now() - at, frame, out.box); return { ...out, head, data, w, h };
}
const probes = [];
function probe(o, d) {                                                     // how far away is what the camera sees there? The headset measures it
  const session = renderer.xr.getSession(); if (!session?.requestHitTestSource || !window.XRRay) return Promise.resolve(null);
  return session.requestHitTestSource({ space: renderer.xr.getReferenceSpace(), offsetRay: new XRRay({ x: o[0], y: o[1], z: o[2] }, { x: d[0], y: d[1], z: d[2], w: 0 }) }).then(h => new Promise(ok => { probes.push({ h, ok, n: 0 }); setTimeout(() => ok(null), 1200); }), () => null);
}
async function solve() {                                                   // every box so far, together
  let y = X.guess, off = [...X.off], best = null;
  for (let pass = 0; pass < 3; pass++) {
    const got = (await Promise.all(X.boxes.map(b => crunch(b.data, b.w, b.h, b.head, { box: b.box, y, off })))).filter(m => m?.pan).map(m => ({ ...m.pan, cam: m.cam, head: m.head })); if (!got.length) return best;
    if (got.length < 2) return { ...got[0], n: 1, wide: 0, off };
    const { w, h } = X.boxes[0], g = gather(got, y, off, { w, h, eye: eye() }); if (!g || Math.hypot(...g.off) > 7 || g.r < 0.045 || g.r > 0.28 || Math.abs(g.y - X.guess) > 0.4) return best || { ...got.at(-1), n: 1, wide: 0, off };
    best = g; y = g.y; off = g.off;
  }
  return best;
}
let seeking = false;
async function seek() {
  if (seeking || X.phase !== 'find') return; seeking = true;
  try {
    const q = await askPan(); if (X.phase !== 'find' || !q) return;
    if (q.failed) { X.noModel = (X.noModel || 0) + 1; return; } X.noModel = 0;
    if (!q.box) { X.finding = X.boxes.length ? 'Keep looking at your pan' : 'I do not see a pan yet. Look straight at it'; return; }
    if (X.guess === undefined) { const cam = cameraOf(q.head, q.w, q.h, { eye: eye(), off: X.off }), hit = await probe(cam.p, rayOf(cam, (q.box[1] + q.box[3]) / 2 * q.w, (q.box[0] + q.box[2]) / 2 * q.h)), up = q.head.p[1]; X.guess = hit !== null && hit < up - 0.2 && hit > up - 1.1 ? hit + 0.05 : up - 0.5; }
    X.boxes.push(q); if (X.boxes.length > 7) X.boxes.shift(); X.asks = (X.asks || 0) + 1;
    const g = await solve(); if (X.phase !== 'find' || !g) return;
    setRing(g.x, g.y, g.z, g.r); turnTo(root.position); onlyRing(); X.spotted = true; X.finding = 'I see your pan. Now move your head a little to each side'; X.sight = { score: 0.99, r: g.r };
    if ((g.n >= 3 && g.wide > 0.05 && g.miss < 1.6) || X.asks >= 8) { X.off = g.off; X.miss = g.miss; X.phase = 'sure'; Sound.good(); say(words('ring')); }      // seen from different sides, or as good as it gets
  } finally { seeking = false; }
}
setInterval(seek, 300);
function search(more) {
  const head = poseThen(); if (!head || !stream?.active || !video.videoWidth) return Promise.resolve(null);
  const w = small.canvas.width = 320, h = small.canvas.height = Math.round(320 * video.videoHeight / video.videoWidth); small.drawImage(video, 0, 0, w, h); const { data } = small.getImageData(0, 0, w, h);
  return crunch(data, w, h, head, more).then(m => { if (m && (m.pan || !more.pan)) X.sight = m.pan || { score: 0, r: 0 }; return m; });
}
const panNow = () => ({ x: root.position.x, y: root.position.y + RIM * X.R, z: root.position.z, r: X.R });
let searching = false;
setInterval(async () => {
  if (searching || !X.real || !renderer.xr.isPresenting) return; searching = true;
  try {
    if (X.phase === 'find') {
      if (!stream?.active || T() - X.findAt > (X.spotted ? 40 : 25)) return byHand();          // it does not guess: the cook draws the ring instead
      if (!(X.noModel >= 2)) return;                                       // the model is looking (seek). Without it, look for the edges of a rim here
      const y = X.guess ??= (poses.at(-1)?.p[1] ?? 1.5) - 0.5, off = [...X.off], m = await search({ y, near: X.about, sizes: SIZES }); if (X.phase !== 'find' || !m) return;
      if (m.pan && m.pan.score > LEAST + 0.1) { looks.push({ ...m.pan, cam: m.cam, head: m.head }); if (looks.length > 14) looks.shift(); }
      const c = agree(looks, y), wide = c?.wide ?? 0;
      if (c && wide > 0.02 && Math.abs(c.y - y) > 0.01 && X.rounds++ < 4) { X.guess = c.y; X.about = { x: c.x, z: c.z }; looks = []; return; }      // now that the height is better known, look again
      X.finding = !looks.length ? 'Look at your pan' : wide > 0.06 ? 'Checking it from here too' : 'I see something round. Move your head a little to each side';
      if (!c || wide < 0.06 || c.looks < 5) return;
      const k = calibrate(c.of, c, off, { w: small.canvas.width, h: small.canvas.height, eye: eye() });                                              // the pan and the angle of the camera, from all the looks together
      if (!k || k.miss > 0.6 || Math.hypot(...k.off) > 5 || k.r < SIZES[0] * 0.95 || k.r > SIZES[1] * 1.1) { if (looks.length > 12) looks = looks.slice(6); return; }
      if (Math.hypot(k.off[0] - off[0], k.off[1] - off[1]) > 0.3 && X.rounds++ < 6) { X.off = k.off; X.guess = k.y; X.about = { x: k.x, z: k.z }; looks = []; return; }      // the angle was off: once more with the right one
      X.off = k.off; X.miss = k.miss; setRing(k.x, k.y, k.z, k.r); turnTo(root.position); onlyRing(); X.phase = 'sure'; Sound.good(); say(words('ring'));
    } else if ((X.phase === 'cook' || X.phase === 'sure') && X.follows !== false) {
      const now = panNow(), f = facing(); if (f.angle > 35) return; let m = await search({ pan: now }), p = m?.pan; if (!m) return;
      if (p.score < LEAST) { if (++lost < 6 || T() - (X.askedAt || 0) < 4) return; X.askedAt = T(); const q = await askPan(); if (!q?.box) return; p = (await crunch(q.data, q.w, q.h, q.head, { box: q.box, y: now.y }))?.pan; if (!p || Math.abs(p.r - now.r) > 0.03 || Math.hypot(p.x - now.x, p.z - now.z) < 0.03) { moved = null; return; } if (moved && Math.hypot(p.x - moved.x, p.z - moved.z) < 0.03) { goal = V(p.x, root.position.y, p.z); lost = 0; } moved = p; return; }      // out of sight for a while: ask the model, twice else lost = 0;
      const far = Math.hypot(p.x - now.x, p.z - now.z); if (far < 0.006) { moved = null; return; }
      if (moved && Math.hypot(p.x - moved.x, p.z - moved.z) < 0.012) { goal = V(p.x, root.position.y, p.z); lost = 0; }      // two looks agree: the pan was moved
      moved = p;
    }
  } finally { searching = false; }
}, 400);
function glide(dt) { if (goal) { root.position.lerp(goal, 1 - Math.exp(-dt * 6)); if (root.position.distanceTo(goal) < 0.001) goal = null; } }
function setRing(x, y, z, r) { X.R = clamp(r, 0.05, 0.25); root.position.set(x, y - RIM * X.R, z); unit.scale.setScalar(X.R); }
function accept() {
  if (X.phase === 'fit') { grabs.length = 0; Sound.good(); begin(); return learn(); }
  X.follows = true; goal = null; try { localStorage.setItem('culnisense-camera-2', JSON.stringify(X.off)); } catch (_) {} begin();
}
// The cook draws the ring: take the middle to move it, the edge or both hands to resize it.
const grabs = [];
function byHand() {
  const from = X.phase; X.phase = 'fit'; goal = null; grabs.length = 0; X.follows = false;
  if (from !== 'sure') {                                                   // it starts where the cook is looking, at the height of a pan on a counter
    const head = renderer.xr.getCamera(), o = V().setFromMatrixPosition(head.matrixWorld), d = V(0, 0, -1).transformDirection(head.matrixWorld), y = X.guess ?? o.y - 0.5, far = clamp(d.y < -0.1 ? (y - o.y) / d.y * Math.hypot(d.x, d.z) : 0.5, 0.3, 0.7), l = Math.hypot(d.x, d.z) || 1;
    setRing(o.x + d.x / l * far, y, o.z + d.z / l * far, X.about ? clamp(looks.at(-1)?.r ?? SIZE, ...SIZES) : (SIZES[0] + SIZES[1]) / 2);
  }
  turnTo(root.position); onlyRing(); hush(); Sound.tick();                  // how to do it stands on the card
}
const handAt = p => p.grip ? p.grip.clone() : V().setFromMatrixPosition(p.c.matrixWorld), level = new THREE.Plane(V(0, 1, 0), 0);
function take(p) {
  const h = handAt(p), c = panNow(); aim(p); level.constant = -c.y; const near = Math.hypot(h.x - c.x, h.z - c.z) < c.r * 1.4 && Math.abs(h.y - c.y) < 0.12, q = near ? h.clone() : ray.ray.intersectPlane(level, V()); if (!q) return;
  const out = V(q.x - c.x, 0, q.z - c.z), d = out.length(); grabs.push({ p, h, edge: d > c.r * 0.7 && d < c.r * 1.7, out: out.normalize(), c, both: 0 }); if (grabs.length === 2) both(); Sound.tick(); buzz();
}
const both = () => { const c = panNow(), a = handAt(grabs[0].p), b = handAt(grabs[1].p); grabs.both = { c, wide: a.distanceTo(b), mid: a.add(b).multiplyScalar(0.5) }; };
function shape() {                                                         // every frame while the circle is held
  if (grabs.length > 1) { const a = handAt(grabs[0].p), b = handAt(grabs[1].p), o = grabs.both, m = a.clone().add(b).multiplyScalar(0.5).sub(o.mid); setRing(o.c.x + m.x, o.c.y + m.y, o.c.z + m.z, o.c.r * a.distanceTo(b) / Math.max(0.05, o.wide)); return; }
  const g = grabs[0]; if (!g) return; const d = handAt(g.p).sub(g.h), c = g.c; if (g.edge) setRing(c.x, c.y, c.z, c.r + d.dot(g.out)); else setRing(c.x + d.x, c.y + d.y, c.z + d.z, c.r);
}
function letLoose(p) { const i = grabs.findIndex(g => g.p === p); if (i < 0) return; grabs.splice(i, 1); if (grabs[0]) { const o = grabs[0].p; grabs.length = 0; take(o); } }
async function learn() {                                                   // the cook has shown where the pan is: how far off was the camera reckoned to be?
  X.follows = false; goal = null; const now = panNow(), seen = [], told = [];
  for (let i = 0; i < 8 && told.length < 3 && stream; i++) { await new Promise(ok => setTimeout(ok, 400)); const q = await askPan(); if (!X.real || X.phase !== 'cook') return; if (!q?.box) continue; const cam = cameraOf(q.head, q.w, q.h, { eye: eye(), off: X.off }), p = (await crunch(q.data, q.w, q.h, q.head, { box: q.box, y: now.y }))?.pan; if (p && Math.hypot(p.x - now.x, p.z - now.z) < 0.15) told.push(correction(cam, p, now)); }
  if (told.length > 1) { const mid = k => told.map(v => v[k]).sort((a, b) => a - b)[told.length >> 1]; X.off = [X.off[0] + mid(0), X.off[1] + mid(1)].map(v => clamp(v, -7, 7)); try { localStorage.setItem('culnisense-camera-2', JSON.stringify(X.off)); } catch (_) {} X.follows = true; return; }
  for (let i = 0; i < 12 && seen.length < 4; i++) { await new Promise(ok => setTimeout(ok, 500)); if (!X.real || searching) continue; searching = true; const m = await search({ y: now.y, near: { x: now.x, z: now.z }, sizes: SIZES }).finally(() => { searching = false; }); if (m?.pan && m.pan.score > 0.75 && Math.abs(m.pan.r - now.r) < 0.02) seen.push(correction(cameraOf(m.head, 320, 240, { eye: eye(), off: X.off }), m.pan, now)); }
  if (seen.length < 3) return;                                             // not seen well enough: the ring stays where it was put
  const mid = k => seen.map(v => v[k]).sort((a, b) => a - b)[seen.length >> 1]; X.off = [X.off[0] + mid(0), X.off[1] + mid(1)].map(v => clamp(v, -8, 8)); try { localStorage.setItem('culnisense-camera-2', JSON.stringify(X.off)); } catch (_) {} X.follows = true;
}
function crop(any) {                                                       // [x, y, part of the width and height], or null when the pan is not in the picture
  if (!stream || !stream.active || !video.videoWidth) return null; const W = video.videoWidth, H = video.videoHeight, head = poses.at(-1); let k = 1, x = 0, y = 0;
  if (X.real && head && X.phase === 'cook') {
    const cam = cameraOf(head, W, H, { eye: eye(), off: X.off }), pan = panNow(), pts = Array.from({ length: 12 }, (_, i) => project(cam, [pan.x + pan.r * Math.cos(i * 0.5236), pan.y, pan.z + pan.r * Math.sin(i * 0.5236)])), mid = project(cam, [pan.x, pan.y, pan.z]);
    const seen = mid && pts.every(Boolean) && mid[0] > W * 0.08 && mid[0] < W * 0.92 && mid[1] > H * 0.08 && mid[1] < H * 0.92; if (!seen && !any) return null;
    if (seen) { const us = pts.map(p => p[0]), vs = pts.map(p => p[1]); k = clamp(Math.max((Math.max(...us) - Math.min(...us)) / W, (Math.max(...vs) - Math.min(...vs)) / H) * 1.9, 0.4, 1); x = clamp(mid[0] - W * k / 2, 0, W - W * k); y = clamp(mid[1] - H * k / 2, 0, H - H * k); }
  } else if (!any && facing().angle > 32) return null;
  return [x, y, k];
}
const inView = () => !!crop();
function grab(any) {                                                       // the part of the picture that holds the pan
  const at = crop(any); if (!at) return null; const [x, y, k] = at, W = video.videoWidth, H = video.videoHeight;
  const c = document.createElement('canvas'); c.width = 640; c.height = Math.round(640 * H / W); c.getContext('2d').drawImage(video, x, y, W * k, H * k, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.7);
}
async function lookAtPan() {                                               // one look at the food. Null: it could not be seen
  for (let n = 0; busy && n < 60; n++) await later(100);
  const b = BEATS[X.beat], c = chef, frame = grab(); if (!frame) { X.watching = !stream?.active ? 'Not watching: no headset camera. Say next when it is done.' : 'Not watching: look at the pan'; return null; }
  busy = true; const same = lastFrame === frame, sentAt = performance.now(), past = trail.filter(p => p.at < sentAt - 700).slice(chef.keen(sentAt) ? -2 : -1).map(p => p.url), frames = [...new Set([first || frame, ...(past.length ? past : [lastFrame || frame]), frame])]; first = first || frame; lastFrame = frame;      // the first of this step, one second ago, now, and when it is about to end two seconds ago too. same: the picture stands still, so it proves nothing new
  try {
    const out = await api('/api/watch', { wait: 15000, json: { lang: X.lang, recipe_id: RECIPE, step: b.s, cooked: Math.round(X.cooked / 1000), frames } });
    under('watch', `${out.view === 'ok' ? { ready: 'Ready', not_yet: 'Not yet', unsure: 'Not sure' }[out.status] || out.status : 'No clear view'}${out.sure === false ? ', unsure' : ''}. ${out.seen || ''}${out.warning ? ' WARNING: ' + (out.say || '') : ''}`, performance.now() - sentAt, frame);
    if ((c !== chef && !out.warning) || X.phase !== 'cook' || !X.real) return null;
    X.eyes = out.seen || ''; X.eyesAt = Date.now(); X.watching = out.view === 'ok' ? 'Watching: ' + (out.seen || 'the pan') : 'Not a clear view of the pan';
    if (out.warning) warn(out); else if (++calm >= 2) { X.warn = null; warned = {}; }      // two quiet looks in a row: the danger is over, nobody has to press anything
    out.same = same; return c === chef ? out : null;
  } catch (e) { X.watching = e.status === 402 ? 'Not watching: no credit left. Watch it yourself.' : 'Not watching: no connection. Watch it yourself.'; return null; }
  finally { busy = false; }
}
let warned = {};                                                           // the last warning that was spoken, and when
function warn(out) {
  const text = out.say || 'Something looks wrong. Turn off the flame.'; calm = 0; X.warn = { text, low: 'Turn the flame off first', at: X.warn?.text === text ? X.warn.at : Date.now() }; if (warned.text === text && Date.now() - warned.at < 15000) return;
  warned = { text, at: Date.now() }; buzz(1, 250); say([[text, out.say_lang === 'en-IN' && X.lang !== 'en-IN']], { urgent: true }); if (voiceOn) Voice.alarm();      // the beeps need no network; the words follow
}
async function watch() {
  const b = BEATS[X.beat]; if (!X.real || X.phase !== 'cook' || X.paused || busy || b.off || b.end) { if (X.real && (b.off || X.paused)) X.watching = 'Not watching'; return; }
  if (b.blend) { X.watching = 'Not watching'; return act(chef.time(now(), X.cooked)); }
  const out = await lookAtPan(); if (X.phase !== 'cook' || !X.real || X.paused || BEATS[X.beat].s !== b.s) return; if (!out) return act(chef.time(now(), X.cooked));
  const wet = pending().find(i => BEATS[i].add === 'water'); wetSeen = wet !== undefined && out.view === 'ok' && /\bwater\b/i.test(out.seen) && !/\b(no|without|not any) (visible )?water\b|\bempty\b/i.test(out.seen) ? wetSeen + 1 : 0;
  if (wetSeen >= 2 && chef.state(now()).hand !== 'water') act(chef.tap('water', now()));      // it was in the pan from the start
  act(chef.pan({ ...out, listed: out.listed && X.rises }, now(), X.cooked));                 // milk is done just as it threatens to boil over. Smoke is never a sign of "done"
}
let watchedAt = -9, spots = 0, calm = 0, wetSeen = 0, tickAt = 0, trail = [], lastFrame = null;
setInterval(() => {
  const b = BEATS[X.beat], t = now(); if (X.real && X.phase === 'cook' && !X.paused) X.cooked += Math.min(5000, t - tickAt); tickAt = t;
  const due = t - watchedAt > (chef ? chef.gap(t) : 2500) - 100;
  if (X.real && X.phase === 'cook' && !X.paused && !spying && (!X.warn || Date.now() - X.warn.at > 6000) && b.add && stream?.active && spots++ % 3 !== 2) spot();      // also while a warning stands, once it has been heard
  if (X.real && X.phase === 'cook' && !X.paused) { const url = grab(); if (url) trail = [...trail.slice(-3), { at: t, url }]; }
  if (!busy && due) { watchedAt = t; watch(); }
}, 1000);

// ---- hands, controllers and the mouse all do the same thing: point and press ----
const ray = new THREE.Raycaster(), pointers = [], ballAt = V(), poked = { t: 0 };
function hitsBall(r) { if (!active || falling) return false; active.g.getWorldPosition(ballAt); return r.ray.distanceToPoint(ballAt) < 0.067; }
function press(p) {
  Sound.start(); aim(p);
  if (X.phase === 'find') return byHand();
  if (X.phase === 'place') return p.hit && placeAt(p.hit);
  const b = ray.intersectObjects(buttons.filter(b => b.visible), false)[0]; if (b) { setDemo(false); return tap(b.object.userData.name); }
  if (X.phase === 'fit') return p.mouse ? undefined : take(p);
  if (X.phase === 'cook' && X.real) { const f = floating.find(f => !f.done && f.b.s === BEATS[X.beat].s && ray.ray.distanceToPoint(f.g.getWorldPosition(ballAt)) < 0.04); if (f && BEATS[X.beat].add) act(chef.tap(f.b.add, now())); return; }
  if (X.phase === 'cook' && !X.real && BEATS[X.beat].add && (hitsBall(ray) || (p.grip && active && p.grip.distanceTo(active.g.getWorldPosition(ballAt)) < 0.1))) { if (p.mouse) { setDemo(false); return pick(); } active.g.getWorldPosition(ballAt); const near = p.grip && p.grip.distanceTo(ballAt) < 0.1; held = { p, t: T(), at: active.g.position.clone(), far: near ? 0 : ray.ray.origin.distanceTo(ballAt) }; p.busy = true; }
}
function release(p) {
  letLoose(p);
  if (!held || held.p !== p) return; const at = held.at, quick = T() - held.t < 0.6; p.busy = false; held = null; if (quick || (Math.hypot(at.x, at.z) < 1.2 && at.y > RIM - 0.2)) letGo();
}
function tap(name) { Sound.tick(); if (X.phase === 'fit' && name !== 'exit') { const c = panNow(); return name === 'next' ? accept() : setRing(c.x, c.y, c.z, c.r + (name === 'back' ? -0.004 : 0.004)); } if (name === 'hood') return openHood(); if (name === 'guide') { X.guide = !X.guide; return; } if (X.phase === 'sure' && name !== 'exit') return name === 'next' ? accept() : byHand(); if (name === 'next') next(); else if (name === 'back') yesNo() ? refuse() : back(); else if (name === 'exit') renderer.xr.getSession()?.end(); }
function aim(p) { if (p.mouse) ray.setFromCamera(p.mouse, camera); else { ray.ray.origin.setFromMatrixPosition(p.c.matrixWorld); ray.ray.direction.set(0, 0, -1).transformDirection(p.c.matrixWorld); } }
for (let i = 0; i < 2; i++) {
  const c = renderer.xr.getController(i), hand = renderer.xr.getHand(i), p = { c, hand, grip: null, hit: null, src: null };
  const beam = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 0, -0.03), V(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0.45 })); beam.visible = false; c.add(beam); p.beam = beam;
  p.masks = Array.from({ length: 25 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ colorWrite: false })); m.renderOrder = -10; m.visible = false; scene.add(m); return m; });      // unseen, but it hides what is behind the real hand
  c.addEventListener('connected', e => { p.src = e.data; hitSource(p); }); c.addEventListener('disconnected', () => { release(p); p.src = null; p.hits?.cancel?.(); p.hits = null; p.grip = null; });
  c.addEventListener('selectstart', () => press(p)); c.addEventListener('selectend', () => release(p)); scene.add(c, hand); pointers.push(p);
}
function hitSource(p) { const s = renderer.xr.getSession(); if (!s?.requestHitTestSource || !p.src?.targetRaySpace) return; s.requestHitTestSource({ space: p.src.targetRaySpace }).then(h => { p.hits = h; }, () => {}); }
const inUnit = v => unit.worldToLocal(v.clone());
function stirrer() {
  if (mouse.stir) return mouse.stir; let best = null;
  for (const p of pointers) if (p.grip) { const u = inUnit(p.grip), r = Math.hypot(u.x, u.z); if (r < 1.6 && (!best || r < Math.hypot(best.x, best.z))) best = u; } return best;
}
function readHands(frame) {
  hands.length = 0; const space = renderer.xr.getReferenceSpace();
  for (const p of pointers) {
    if (!p.src) { p.masks.forEach(m => { m.visible = false; }); continue; }
    const j = p.src.hand ? p.hand.joints : null; let n = 0;
    if (j) for (const name in j) { const m = p.masks[n++], o = j[name]; if (!m) break; m.visible = o.visible; if (o.visible) { m.position.setFromMatrixPosition(o.matrixWorld); m.scale.setScalar((o.jointRadius || 0.01) * 1.25); } }
    for (; n < p.masks.length; n++) p.masks[n].visible = false;
    const tip = j?.['index-finger-tip'], palm = j?.['middle-finger-metacarpal'];
    if (palm?.visible) p.grip = (tip?.visible ? V().setFromMatrixPosition(tip.matrixWorld) : V().setFromMatrixPosition(palm.matrixWorld)); else p.grip = p.src.gripSpace && !p.src.hand ? V().setFromMatrixPosition(p.c.matrixWorld) : null;
    if (p.grip) { hands.push(p.grip); if (palm?.visible) hands.push(V().setFromMatrixPosition(palm.matrixWorld)); }
    if (tip?.visible && (X.phase === 'cook' || X.phase === 'sure' || X.phase === 'fit') && !grabs.length && T() - poked.t > (X.phase === 'fit' ? 0.4 : 0.9)) for (const b of buttons.filter(b => b.visible)) { const l = b.worldToLocal(p.grip.clone()); if (Math.abs(l.x) < b.userData.w / 2 && Math.abs(l.y) < b.userData.h / 2 && Math.abs(l.z) < 0.012) { poked.t = T(); tap(b.userData.name); break; } }
    // where the pointer meets the real world: the depth sensor if it can, or a table at a usual height
    aim(p); p.hit = null;
    if (X.phase === 'place') {
      const r = p.hits && frame.getHitTestResults(p.hits)[0], pose = r && r.getPose(space);
      if (pose) p.hit = { at: V().copy(pose.transform.position), result: r };
      else { const head = renderer.xr.getCamera().position.y, y = head - 0.6, k = (y - ray.ray.origin.y) / ray.ray.direction.y; if (k > 0 && k < 3) p.hit = { at: ray.ray.at(k, V()) }; }
    }
    const b = ray.intersectObjects(buttons.filter(b => b.visible), false)[0], place = X.phase === 'place', ball = !X.real && X.phase === 'cook' && !p.busy && hitsBall(ray); if (b) b.object.userData.want = 1;
    const circle = X.phase === 'fit' && !b && !grabs.some(g => g.p === p); if (circle) { const c = panNow(); level.constant = -c.y; const q = ray.ray.intersectPlane(level, V()), d = q ? Math.hypot(q.x - c.x, q.z - c.z) : 9; p.hit = d < c.r * 1.7 ? { at: q } : null; if (p.hit) X.edge = d > c.r * 0.7; }
    p.beam.visible = !!(b || ball || (circle && p.hit) || (place && p.hit)); p.beam.scale.z = b ? b.distance : ball ? ray.ray.origin.distanceTo(ballAt) : p.hit ? ray.ray.origin.distanceTo(p.hit.at) : 1;
  }
  // taken near the hand it sticks to the hand; taken from afar, to the beam
  if (held?.p.c) { const p = held.p, u = !held.far && p.grip ? p.grip.clone() : (aim(p), ray.ray.at(held.far || 0.12, V())); held.at.copy(inUnit(u)); }
}
const reticle = new THREE.Group(); { const m = line(0.006, GOLD, 1); m.scale.setScalar(1); const g = dot(GOLD, 0.35); reticle.add(m, g); reticle.visible = false; scene.add(reticle); }

// ---- putting the pan down: one pinch on a table; on a real pan a second one at its rim ----
let anchor = null;
function turnTo(at) { const head = renderer.xr.getCamera().position; root.rotation.set(0, Math.atan2(head.x - at.x, head.z - at.z), 0); }
function onlyRing() { root.visible = true; guide.visible = false; stage.orb.visible = stage.spoon.visible = false; floating.forEach(f => f.g.removeFromParent()); floating = []; active = null; halo.material.opacity = 0; comet.forEach(s => { s.visible = false; }); rimDone.visible = false; shadeOf.forEach(o => { o.visible = false; }); }
function placeAt(hit) {
  root.position.copy(hit.at); turnTo(hit.at); anchor = null; Sound.good();
  X.R = SIZE; begin(); hold(hit);
}
function hold(hit) { hit.result?.createAnchor?.().then(a => { anchor = a; }, () => {}); }              // it stays there when the headset corrects itself
const buzz = (strength = 0.5, ms = 60) => pointers.forEach(p => { p.src?.gamepad?.hapticActuators?.[0]?.pulse?.(strength, ms); });      // controllers only; bare hands feel nothing
function begin() {
  if (X.real) turnTo(root.position);                                       // it faces the cook as they stand now, not as they stood while looking
  unit.scale.setScalar(X.R); root.visible = true; X.guide = false; X.guideSize = X.real ? 0 : 1; X.phase = 'cook'; (X.real ? unit : stage.group).add(stage.orb); stage.beside(X.real);
  // The drawn pan never covers the real one: it stands at the left of it, a little smaller, and shows what the real one should look like
  const k = X.guideFull = X.real ? clamp(0.11 / X.R, 0.55, 1) : 1; guide.scale.setScalar(k); guide.position.set(X.real ? -(1 + 1.4 * k + 0.07 / X.R) : 0, 0, X.real ? -0.05 / X.R : 0);
  const n = BEATS.filter(b => b.add && b.s > 0).length; MAT.rows = Math.max(3, Math.ceil(n / 4));
  X.mat = { from: X.R * (X.real ? 1.15 : 1.4) + 0.05, x: 0, z: X.real ? 0 : 0.02, w: 0, d: MAT.rows * MAT.gap + 0.055 };
  born = T(); start(); }
let born = 0;

async function enterXR(real) {
  Sound.start(); X.real = real; $('#notice').textContent = '';
  try {
    const sessionP = navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['local-floor'], optionalFeatures: ['hit-test', 'anchors', 'hand-tracking'] });
    const session = await sessionP; setDemo(false); taking = held = null; await renderer.xr.setSession(session); session.updateTargetFrameRate?.(72)?.catch?.(() => {}); hand.visible = false; scene.background = null; stage.shade.visible = true; openHood(real); X.phase = real ? 'find' : 'place'; X.findAt = T() + 1; if (real && !stream) X.findAt = -99; looks = []; X.boxes = []; X.asks = 0; X.spotted = false; X.noModel = 0; X.finding = ''; X.guess = X.about = undefined; X.rounds = 0; poses = []; root.visible = false; pointers.forEach(p => { if (p.src) hitSource(p); });
    session.addEventListener('end', () => { X.phase = 'cook'; X.real = false; X.warn = null; X.paused = false; anchor = null; stream?.getTracks().forEach(t => t.stop()); stream = null; hush(); openHood(false); stepIntoKitchen(); });
  } catch (e) { X.real = false; $('#notice').textContent = e.name === 'SecurityError' || e.name === 'NotAllowedError' ? 'Ready. Press the button once more to go in.' : 'The headset did not open mixed reality: ' + e.message; }      // the permission questions can use up the first press
}
async function permissions(real) {                                        // asked on the page, before the headset view opens
  if (!voiceOn) { try { await Voice.init(heard); } catch (_) { $('#notice').textContent = 'No microphone: pinch the buttons instead.'; } voiceOn = true; }
  if (real && !await openCamera()) X.watching = 'Not watching: no headset camera. Say next when it is done.';
}

// ---- every frame ----
const view = { yaw: 0, pitch: -0.2 }, mouse = { down: false, x: 0, y: 0, yaw: 0, pitch: -0.6, stir: null }, clock = new THREE.Clock(), look = V();
function frame(_, xrFrame) {
  const dt = Math.min(0.05, clock.getDelta()), t = T(), xr = renderer.xr.isPresenting; if (!stage) return;
  buttons.forEach(b => { b.userData.want = 0; });
  if (xr && xrFrame) {
    const v = xrFrame.getViewerPose(renderer.xr.getReferenceSpace())?.transform; if (v) { poses.push({ t: performance.now(), p: [v.position.x, v.position.y, v.position.z], q: [v.orientation.x, v.orientation.y, v.orientation.z, v.orientation.w] }); if (poses.length > 60) poses.shift(); }
    readHands(xrFrame); for (let i = probes.length; i--;) { const q = probes[i], hit = xrFrame.getHitTestResults(q.h)[0], at = hit?.getPose(renderer.xr.getReferenceSpace()); if (at || ++q.n > 25) { q.ok(at ? at.transform.position.y : null); q.h.cancel?.(); probes.splice(i, 1); } }
    if (anchor && xrFrame.trackedAnchors?.has(anchor)) { const p = xrFrame.getPose(anchor.anchorSpace, renderer.xr.getReferenceSpace()); if (p) root.position.copy(p.transform.position); }
    const spot = pointers.find(p => p.hit); reticle.visible = !!spot && X.phase === 'place'; if (reticle.visible) { reticle.position.copy(spot.hit.at); reticle.scale.setScalar(0.16); }
    if (X.phase === 'fit') shape();
    const near = X.real && X.phase === 'cook' && facing().away < (X.near ? 0.42 : 0.36); if (near && !X.near) say(words('near'), { urgent: true }); X.near = near;
  } else { reticle.visible = false; X.near = false; aim({ mouse: mouse.at || { x: 9, y: 9 } }); const b = ray.intersectObjects(buttons.filter(b => b.visible), false)[0]; if (b) b.object.userData.want = 1; }

  const cooking = X.phase === 'cook', sure = X.phase === 'sure' || X.phase === 'fit'; const seen = sure || (X.phase === 'find' && X.spotted); unit.visible = cooking || seen;
  fill.visible = seen; fill.position.y = RIM + 0.01; fill.material.color.set(X.phase === 'fit' ? GOLD : GREEN); if (seen) { rimLine.material.color.set(X.phase === 'fit' ? GOLD : GREEN); rimLine.material.opacity = 0.95; rimLine.scale.setScalar(1); }
  knobs.forEach(k => { k.visible = X.phase === 'fit'; k.position.set(Math.cos(k.userData.a) * X.R, RIM * X.R, Math.sin(k.userData.a) * X.R); });
  if (xr && X.real) glide(dt); const grow = cooking ? 1 - (1 - clamp((t - born) / 0.9, 0, 1)) ** 4 : 1; if (cooking) unit.scale.setScalar(X.R * Math.max(0.01, grow));
  if (cooking) {
    if (!X.paused) { moveFloating(dt, t); shadows(); stirring(dt, t); }
    const b = BEATS[X.beat];
    if (b.blend) { const u = t - beatAt, o = stage.orb; o.position.set(0, 1.45 + Math.sin(t * 1.5) * 0.04, 0.05); if (X.real) o.position.multiplyScalar(guide.scale.x).add(guide.position); stage.stir(6 * Math.exp(-Math.max(0, u - 4))); o.rotation.y = u * 9; if (u > 5 && !X.real) { enter(X.beat + 1); } }
    else { const g = floating.find(f => f.b.add === 'gravy'); if (g) { stage.orb.position.copy(g.g.position); stage.goal.orb = X.real && (X.warn || X.near) ? 0 : 0.16 / X.R * (g === active || falling === g ? 0.24 : g.rest ? 0.11 : 0.17) * (falling === g && X.real ? Math.max(0, 1 - falling.t / 0.55) : 1); stage.goal.orbCol.set(0xb93c0a); } else if (X.real) stage.goal.orb = 0; } if (b.blend && X.real) stage.goal.orb = X.guide ? 0.42 : 0;
    if (X.real && b.look && !X.paused && !b.did && b.then && t - beatAt > 0.4) { b.did = true; stage.happen(b.then); }       // beside the real pan: what to wait for
    if (b.rise && !X.real && !X.paused) {
      const u = t - beatAt; if (u > 0.4 && !b.did) { b.did = true; stage.happen('rise'); } if (u > 2.2 && !b.told) { b.told = true; X.warn = { rise: true, text: 'The milk is rising. Lower the flame' }; buzz(1, 250); caption('The milk is rising. Lower the flame.'); }
      if (b.told && (!X.warn || demo && u > 6.5)) { X.warn = null; b.did = b.told = false; stage.happen('fall'); X.good = t; Sound.good(); enter(X.beat + 1); }
    } else if (b.off && !X.real && !X.paused) { if (t - beatAt > 5) enter(X.beat + 1); }
    else if (b.look && !X.real && !X.paused) { const u = t - beatAt; if (u > 0.4 && !b.did && b.then) { b.did = true; stage.happen(b.then); } if (u > 5) { b.did = false; X.good = t; Sound.good(); enter(X.beat + 1); } } else if (!X.real || !b.look) b.did = b.told = false;
  }
  stage.update(dt, t); if (sure) stage.orb.visible = false;

  // the card stands behind the pan and leans to the cook; while placing it hangs in front of the eyes
  const head = xr ? renderer.xr.getCamera() : camera; look.setFromMatrixPosition(head.matrixWorld);
  const placing = xr && !cooking && !sure; if (placing) { const at = V(0, X.phase === 'find' ? 0.2 : -0.02, -0.75).applyMatrix4(head.matrixWorld); if (card.parent !== scene) { scene.add(card); card.position.copy(at); } card.position.lerp(at, 1 - Math.exp(-dt * 4)); card.quaternion.slerp(head.getWorldQuaternion(new THREE.Quaternion()), 1 - Math.exp(-dt * 6)); }
  else { if (card.parent !== root) root.add(card); const y = X.R * RIM + (X.real ? 0.36 : 0.345), z = -X.R - (X.real ? 0.2 : 0.16); card.position.set(0, y, z); card.lookAt(look); }
  card.visible = true; hood.visible = xr && X.hood && (cooking || sure); if (hood.visible) { hood.position.set(0.44, card.position.y + 0.075, card.position.z + 0.1); hood.lookAt(look); } buttons.forEach((b, i) => { b.visible = (cooking || sure) && (xr || i < 2);  b.position.set((xr ? [-0.145, 0, 0.145, 0.375, 0] : [-0.075, 0.065, 0, 0, 0])[i], card.position.y - 0.165, card.position.z + 0.035); b.lookAt(look); b.userData.hot = damp(b.userData.hot, b.userData.want, 18, dt); });
  const calmly = cooking && !X.warn && !X.near, named = calmly ? floating.filter(f => f !== falling && !f.done && f.b.s === BEATS[X.beat].s) : [];
  tags.forEach((g, i) => { const f = named[i]; g.visible = !!f; if (!f) return; const due = X.shown >= 0 ? f.i === X.shown : f === active; label(g, f.b.label, !due); g.scale.setScalar(due ? 1 : 0.62); g.position.copy(f === active && due && X.real ? V(0, RIM + 0.16 / X.R, -0.05 / X.R) : f.g.position).multiplyScalar(X.R); g.position.y -= due ? 0.062 : 0.042; g.position.z += 0.02; g.lookAt(look); });
  const lay = (m, on, title, x, z, W, D) => { m.visible = on; if (!on) return; m.position.set(x, 0.004, z); m.rotation.set(-Math.PI / 2, 0, 0); m.scale.set(W / 0.3, D / 0.44, 1); m.userData.draw(title + W + 'x' + D, (g, w, h) => { g.save(); g.scale(w / W / 2000, h / D / 2000); round(g, 8, 8, W * 2000 - 16, D * 2000 - 16, 36); g.fillStyle = 'rgba(16,27,35,.62)'; g.fill(); g.fillStyle = '#FBF5E4'; g.font = `600 ${Math.min(38, W * 330)}px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(title, 26, 56); g.restore(); }); };
  lay(mat, calmly && X.later > 0, 'For later', X.mat?.x, X.mat?.z, X.mat?.w, X.mat?.d); const dc = Math.ceil((X.done || 0) / 3); lay(mat2, calmly && X.done > 0, 'In the pan', -((X.mat?.from || 0) + 0.05 + (dc - 1) * MAT.gap / 2), 0.085 + MAT.gap - 0.015, dc * MAT.gap + 0.05, 3 * MAT.gap + 0.05);
  X.guideSize = damp(X.guideSize ?? 1, X.real && !X.guide ? 0 : 1, 9, dt); if (cooking) { guide.visible = X.guideSize > 0.03; guide.scale.setScalar(X.guideFull * Math.max(0.01, X.guideSize)); }
  const ask = buttons[4]; ask.visible = cooking && X.real && xr && !X.warn && !X.near; if (ask.visible) { ask.position.set(X.guide ? guide.position.x * X.R : -(X.R * 1.15 + 0.17), 0.03, X.guide ? X.R * X.guideFull * 1.2 + 0.03 : 0.01); ask.lookAt(look); }
  guideTag.visible = cooking && X.real && X.guideSize > 0.8; if (guideTag.visible) { label(guideTag, BEATS[X.beat].look ? 'Wait until it looks like this' : 'How it should look', false); guideTag.position.copy(guide.position).multiplyScalar(X.R); guideTag.position.y += guide.scale.x * X.R * RIM + 0.055; guideTag.lookAt(look); }
  paintCard();
  view.yaw = damp(view.yaw, mouse.yaw, 7, dt); view.pitch = damp(view.pitch, mouse.pitch, 7, dt); const calm = matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 1;
  camera.rotation.set(view.pitch + Math.sin(t * 0.7) * 0.006 * calm, view.yaw + Math.sin(t * 0.43) * 0.011 * calm, Math.sin(t * 0.5) * 0.003 * calm, 'YXZ'); moveHand(dt, t); play(t);
  renderer.render(scene, camera);
}

// ---- on a normal screen: turn it, click the ingredient, stir by drawing circles over the pan ----
const canvas = renderer.domElement, ground = new THREE.Plane(V(0, 1, 0), 0);
const at = e => { const r = canvas.getBoundingClientRect(); return new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); };
canvas.addEventListener('pointerdown', e => { mouse.at = at(e); const n = BEATS[X.beat].stir; press({ mouse: mouse.at }); let over = false; if (n) { ray.setFromCamera(mouse.at, camera); ground.constant = -(root.position.y + X.R * 0.5); const q = ray.ray.intersectPlane(ground, V()), u = q && inUnit(q); over = u && Math.hypot(u.x, u.z) < 1.3; if (over) setDemo(false); } mouse.down = over ? 'stir' : 'turn'; mouse.x = e.clientX; mouse.y = e.clientY; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => {
  mouse.at = at(e); if (!mouse.down) return;
  if (mouse.down === 'stir') { ray.setFromCamera(mouse.at, camera); ground.constant = -(root.position.y + X.R * 0.5); const p = ray.ray.intersectPlane(ground, V()); mouse.stir = p ? inUnit(p) : null; }
  else { mouse.yaw += (e.clientX - mouse.x) * 0.0032; mouse.pitch = clamp(mouse.pitch + (e.clientY - mouse.y) * 0.0032, -1.3, 0.9); } mouse.x = e.clientX; mouse.y = e.clientY;
});
addEventListener('pointerup', () => { mouse.down = false; mouse.stir = null; });
function size() { if (renderer.xr.isPresenting) return; const b = $('#stage').getBoundingClientRect(); renderer.setSize(b.width, b.height); camera.aspect = b.width / b.height; camera.fov = camera.aspect < 0.8 ? 88 : 72; camera.updateProjectionMatrix(); }
addEventListener('resize', size);


// ---- your right hand: 25 joints, a thumb and first finger that can pinch ----
const hand = new THREE.Group(), PINCH = V(-0.036, -0.056, -0.008), bones = {}, FINGERS = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
let grip = 0, gripGoal = 0, taking = null, handTo = V(0.34, 1.02, -0.2), demo = true, endAt = 0; hand.position.copy(handTo); scene.add(hand);
function buildHand(g) {
  g.scene.traverse(o => { if (o.isBone || /finger|thumb|wrist/.test(o.name)) bones[o.name] = { o, p: o.position.clone(), q: o.quaternion.clone() }; if (o.isMesh) { o.frustumCulled = false; o.material = new THREE.MeshStandardMaterial({ color: 0x855640, roughness: 0.62 }); } });
  const arm = new THREE.Mesh(new THREE.LatheGeometry([[0.0285, 0], [0.031, 0.03], [0.036, 0.1], [0.037, 0.2], [0.04, 0.42]].map(p => new THREE.Vector2(...p)), 28), new THREE.MeshStandardMaterial({ color: 0x855640, roughness: 0.62 })); arm.scale.x = 0.8;
  const sleeve = new THREE.Mesh(new THREE.LatheGeometry([[0.038, 0.1], [0.041, 0.098], [0.044, 0.105], [0.046, 0.2], [0.052, 0.45]].map(p => new THREE.Vector2(...p)), 28), new THREE.MeshStandardMaterial({ color: 0x27405c, roughness: 0.95, side: THREE.DoubleSide }));
  const inner = new THREE.Group(); arm.position.set(0.036, 0.045, 0.01); sleeve.position.copy(arm.position); inner.add(g.scene, arm, sleeve); inner.position.copy(PINCH).negate(); hand.add(inner);
}
const Q = new THREE.Quaternion(), Zax = V(0, 0, 1), thumbTurn = new THREE.Quaternion(), noTurn = new THREE.Quaternion();
function bend(k) {                                                         // k: 0 relaxed, 1 pinching
  FINGERS.forEach((f, n) => {
    const names = ['-phalanx-proximal', '-phalanx-intermediate', '-phalanx-distal', '-tip'].map(x => bones[f + x]); if (!names[0]) return;
    const a = n ? [lerp(0.25, 0.75, k) + n * 0.07, lerp(0.35, 0.8, k), lerp(0.2, 0.5, k)] : [lerp(0.15, 0.78, k), lerp(0.25, 0.78, k), lerp(0.12, 0.42, k)];
    const at = names[0].p.clone(), turn = new THREE.Quaternion(); names.forEach((b, i) => { if (i) at.add(b.p.clone().sub(names[i - 1].p).applyQuaternion(turn)); if (i < 3) turn.premultiply(Q.setFromAxisAngle(Zax, -a[i])); b.o.position.copy(at); b.o.quaternion.copy(turn).multiply(b.q); });
  });
  const root = bones['thumb-metacarpal']; if (!root) return; const tip = bones['thumb-tip'].p.clone().sub(root.p).normalize(), goal = PINCH.clone().sub(root.p).normalize();
  thumbTurn.setFromUnitVectors(tip, goal); Q.slerpQuaternions(noTurn, thumbTurn, 0.15 + 0.85 * k); const turn = Q.clone();
  ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'].forEach(x => { const b = bones[x]; b.o.position.copy(b.p).sub(root.p).applyQuaternion(turn).add(root.p); b.o.quaternion.copy(turn).multiply(b.q); });
}
const basis = new THREE.Matrix4(), handTurn = new THREE.Quaternion();
function pick() { if (!active || falling || taking) return; if (renderer.xr.isPresenting) return letGo(); taking = { t: T(), step: 0 }; }
function moveHand(dt, t) {
  const b = BEATS[X.beat], toWorld = v => unit.localToWorld(v); let speed = 7;
  if (taking && active) {                                                   // reach, pinch, carry it over the pan, let go
    const u = t - taking.t, item = active.g.getWorldPosition(V());
    if (taking.step === 0) { handTo.copy(item).add(V(0.012, 0.012, 0.012)); gripGoal = 0; if (u > 0.55 && hand.position.distanceTo(handTo) < 0.03 || u > 1.3) { taking.step = 1; taking.t = t; gripGoal = 1; Sound.tick(); } }
    else if (taking.step === 1) { gripGoal = 1; if (u > 0.28) { taking.step = 2; taking.t = t; held = { p: { }, at: active.g.position.clone() }; } }
    else { const k = Math.min(1, u / 0.7), m = 1 / X.R, low = V(0, RIM + 0.142 * m, 0.12).lerp(V(0.05, RIM + 0.09 * m, 0), k * k * (3 - 2 * k)); held.at.copy(low); handTo.copy(toWorld(low.clone())).add(V(0.012, 0.012, 0.012)); speed = 14; if (k >= 1) { gripGoal = 0; taking = null; letGo(); } }
  } else if (b.stir && stage.spoon.visible && (auto || mouse.stir)) { stage.spoon.updateWorldMatrix(true, false); handTo.copy(V(0, 1.12, 0).applyMatrix4(stage.spoon.matrixWorld)); gripGoal = 1; speed = 16; }
  else if (falling && falling.t < 0.35) { gripGoal = 0; }
  else { handTo.set(0.27 + Math.sin(t * 0.9) * 0.006, 1.13 + Math.sin(t * 1.3) * 0.006, -0.3); gripGoal = 0.12; speed = 4; }
  hand.position.set(damp(hand.position.x, handTo.x, speed, dt), damp(hand.position.y, handTo.y, speed, dt), damp(hand.position.z, handTo.z, speed, dt)); grip = damp(grip, gripGoal, 13, dt); bend(grip);
  // the arm comes from the right shoulder, palm down
  const back = V(0.4, 1.08, 0.1).sub(hand.position).normalize(), up = V(-0.25, 1, 0.1).addScaledVector(back, -V(-0.25, 1, 0.1).dot(back)).normalize(), side = V().crossVectors(up, back);
  basis.makeBasis(up, back, side); handTurn.setFromRotationMatrix(basis); hand.quaternion.slerp(handTurn, 1 - Math.exp(-dt * 10));
}
// ---- it cooks by itself until you take over ----
function setDemo(on) { if (demo === on) return; demo = on; $('#mode').textContent = on ? 'Let me try' : 'Play it for me'; $('#mode').setAttribute('aria-pressed', String(!on)); if (on) { beatAt = T(); } }
function play(t) {
  if (!demo || X.phase !== 'cook') return; const b = BEATS[X.beat], u = t - beatAt;
  if (b.add && u > (X.beat ? 1.5 : 3.2) && !taking && !falling) pick();
  if (b.stir && !auto && (X.beat === WARNS ? X.warn && t - lastStir > 7 : u > 1)) { X.warn = null; auto = true; }      // once it waits, to show the warning
  if (b.end && u > 9) start();
}
$('#hoodbtn').onclick = () => openHood();
$('#mode').onclick = () => { Sound.start(); setDemo(!demo); };
$('#sound').onclick = () => { Sound.start(); soundOn = !soundOn; $('#sound').textContent = soundOn ? 'Sound off' : 'Sound on'; if (soundOn) say(...saidLast); else hush(); };
let kitchen;
function stepIntoKitchen() {                                               // the view without a headset
  scene.background = kitchen; camera.position.set(0, 1.55, 0); root.position.set(0, 0.98, -0.45); root.rotation.set(0, 0, 0); X.R = SIZE; stage.shade.visible = false; hand.visible = true; size(); begin();
}
// ---- the switch to AR: into the room on a headset, and how to get there on anything else ----
const sheet = $('#sheet'), show = id => { sheet.querySelectorAll('section').forEach(e => { e.hidden = e.id !== id; }); if (!sheet.open) sheet.showModal(); };
$('#ar').onclick = () => show(X.ar ? 'choose' : 'elsewhere');
sheet.addEventListener('click', e => { if (e.target === sheet || e.target.closest('.shut')) sheet.close(); });
$('#table').onclick = async () => { sheet.close(); await permissions(false); enterXR(false); };
$('#real').onclick = () => show('safe');
$('#safe-go').onclick = async () => { sheet.close(); await permissions(true); enterXR(true); };
$('#quest').href = 'https://www.oculus.com/open_url/?url=' + encodeURIComponent(location.origin + '/ar/' + RECIPE); $('#address').textContent = location.host + '/ar/' + RECIPE;
$('#back').href = TEA ? '/dishes/tea' : '/dishes/paneer-butter-masala';
if (TEA) document.title = 'Tea in AR: Culnisense';
(async () => {
  X.ar = navigator.xr ? await navigator.xr.isSessionSupported('immersive-ar').catch(() => false) : false; document.body.classList.toggle('has-ar', X.ar);
  await speakLanguage('en-IN');
  document.fonts?.load(`700 40px Laila`).then(() => { for (const s of [card, mat, mat2, guideTag, ...tags, ...buttons]) s.userData.key = ''; }).catch(() => {});
  const FILES = '/static/xr/', model = f => new GLTFLoader().loadAsync(FILES + f);
  const [gltf, handGltf, room] = await Promise.all([model('kitchen.glb'), model('hand.glb'), new THREE.TextureLoader().loadAsync(FILES + (TEA ? 'kitchen-tea' : 'kitchen') + (innerWidth < 821 ? '.jpg' : '-large.jpg'))]);
  room.mapping = THREE.EquirectangularReflectionMapping; room.colorSpace = THREE.SRGBColorSpace; scene.environment = pmrem.fromEquirectangular(room).texture; scene.environmentIntensity = 1.5;
  scene.backgroundRotation.y = scene.environmentRotation.y = Math.PI / 2; kitchen = room; buildHand(handGltf); stage = createStage(gltf, RECIPE); rimLine.position.y = rimDone.position.y = RIM + 0.03; guide.add(stage.group); let soundAt = 0;
  stage.onLand(() => { if (T() - soundAt > 0.07) { soundAt = T(); Sound.plop(); } });
  $('#wait').remove(); document.body.classList.add('on'); stepIntoKitchen(); renderer.setAnimationLoop(frame); X.stage = stage; X.next = next; if (X.ar) show('choose');               // on a headset the AR button leads straight to the question where
  X.where = () => active?.g.getWorldPosition(V()).toArray(); X.panAt = () => root.position.toArray(); X.accept = accept; X.ring = panNow; X.put = put; X.act = act; X.tap = tap; X.open = asks; X.heard = heard; X.buttons = () => buttons.map(b => b.getWorldPosition(V()).toArray()); X.root = root; X.nudge = (x, z) => { root.position.x += x; root.position.z += z; };      // for tests
})().catch(e => { $('#wait').textContent = 'The 3D view could not start: ' + e.message; });
