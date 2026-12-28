// Hands-free microphone (with simple voice detection) and speaker.
// Whoever speaks while a clip plays interrupts it: it falls silent within a few tenths of a second and is held. What was said goes to the page, which then calls
// Voice.resume() (they only said "okay") or Voice.stop() (they want something). Held clips go on by themselves if neither comes. Which words are which: barge.js.
const Voice = (() => {
  let ctx, onSpeech, onMeter = () => {}, playing = null, queue = Promise.resolve(), generation = 0, capture = null, mic = null, on = true, wires = [];
  let clip = null, speaking = false, open = 0, timer = 0;         // clip: what is being said, also while it is held. open: sentences the page has not decided about yet
  let leak = 0.2, taught = 0;                                      // how loud the app comes back through the microphone, as a part of how loud it speaks, and from how many moments that was learned
  const PATIENCE = 4000;                                           // ms without a decision until a held clip goes on

  function toWav(chunks, rate) {                      // 16 kHz mono PCM, works on iPhone too
    const all = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
    chunks.reduce((o, c) => (all.set(c, o), o + c.length), 0);
    const ratio = rate / 16000, n = Math.floor(all.length / ratio), view = new DataView(new ArrayBuffer(44 + n * 2));
    const str = (o, s) => [...s].forEach((c, i) => view.setUint8(o + i, c.charCodeAt(0)));
    str(0, 'RIFF'); view.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, 16000, true);
    view.setUint32(28, 32000, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
    str(36, 'data'); view.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, all[Math.floor(i * ratio)])) * 32767, true);
    return new Blob([view], { type: 'audio/wav' });
  }

  function chime() {                                  // short tone: "got that"
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = 880; g.gain.value = 0.05; o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + 0.12);
  }

  function alarm() {                                  // three loud beeps, made here: a warning needs no network
    if (!ctx) return;
    stop();
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = 'square'; o.frequency.value = 1050; g.gain.value = 0;
    for (const n of [0, 1, 2]) { g.gain.setValueAtTime(0.5, t + n * 0.45); g.gain.setValueAtTime(0, t + n * 0.45 + 0.3); }
    o.connect(g); g.connect(ctx.destination); o.onended = () => { if (playing === o) playing = null; };
    playing = o; o.start(); o.stop(t + 1.3);
  }

  // The speaker alone, without asking for the microphone. It has to be called from a tap.
  function wake(meter) {
    onMeter = meter || onMeter;
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    return ctx.resume();
  }
  // While there is no microphone nobody measures anything, so the speaker itself says when it talks.
  function tellMeter() { if (!mic) onMeter(0, playing ? 'speaking' : on ? 'micoff' : 'off'); }

  async function init(callback, meter) {
    onSpeech = callback; await wake(meter);
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    drop(); mic = stream; hearing();
    stream.getAudioTracks()[0].onended = () => { if (mic === stream) { drop(); onMeter(0, 'micoff'); dispatchEvent(new CustomEvent('c-ears')); } };      // unplugged, or no longer allowed
    const rate = ctx.sampleRate, size = rate > 30000 ? 2048 : 1024, ms = size / rate * 1000;      // about 43 ms at a time, so that the app can fall silent quickly
    const source = ctx.createMediaStreamSource(stream), node = ctx.createScriptProcessor(size, 1, 1);
    let chunks = [], pre = [], quiet = 0, loud = 0, noise = 0.01, during = false, lowest = 1, recent = [];
    const clear = () => { chunks = []; recent = []; loud = quiet = 0; lowest = 1; speaking = during = false; };
    node.onaudioprocess = e => {
      const data = new Float32Array(e.inputBuffer.getChannelData(0));
      const level = Math.sqrt(data.reduce((s, x) => s + x * x, 0) / data.length);
      if (capture) { capture.push(data); onMeter(level, 'hearing'); return; }   // dictation records everything
      if (!on) { clear(); pre = []; onMeter(0, playing ? 'speaking' : 'off'); return; }      // switched off by the cook
      // While the app is talking, require a louder voice so it does not hear itself. Less so once it is known how little of it comes back.
      const base = Math.max(noise * 3, 0.02), own = playing && clip ? loudness() : 0;
      const threshold = playing ? Math.max(base * (taught < 12 ? 2.5 : 1.8), own * leak * (1.8 + 0.8 * (clip ? clip.times : 0))) : base, over = level > threshold;
      if (own > 0.02) { leak = Math.min(1.5, leak * (level > leak * own ? taught < 12 ? 1.4 : over ? 1.03 : 1.12 : 0.975)); taught++; }      // most moments lie below it; what is far above it is somebody else
      if (over) { if (!chunks.length) { chunks = [...pre]; during = !!clip || !!playing; } loud += ms; quiet = 0; }
      else if (chunks.length) quiet += ms; else if (!playing) noise = noise * 0.975 + level * 0.025;
      if (chunks.length) { chunks.push(data); lowest = Math.min(lowest, level); }
      pre = [...pre.slice(-5), data];
      if (chunks.length) recent = [...recent.slice(-5), over ? voiced(data, rate) ? 3 : 1 : 0];      // the last quarter of a second: 3 a voice, 1 a noise
      speaking = speaking || recent.includes(3);
      if (playing && clip && !clip.low && taught >= 12 && speaking && recent.reduce((a, b) => a + b, 0) > 4) { clip.over = Math.min(level / Math.max(own, 0.05), leak * 5); interrupt(); during = true; }      // a voice, not one clatter of a pan. In its first half second the app learns what it sounds like itself
      onMeter(level, chunks.length ? 'hearing' : playing ? 'speaking' : 'listening');
      const long = chunks.length * ms > 10000;                         // whoever interrupts is waiting: a short pause ends their sentence
      if (chunks.length && (long || quiet > (during ? loud < 600 ? 400 : 600 : 850))) {
        if (long && quiet < 200) noise = Math.max(noise, Math.min(lowest, 0.1));      // it never got quiet: that is the kitchen, not a sentence
        const all = chunks, was = during, spoke = speaking ? loud > 100 : loud > 170 && !during; clear();
        if (spoke) { chime(); sent(toWav(all, rate), was); } else goOnIn(open ? 1500 : 0);
      }
    };
    source.connect(node); node.connect(ctx.destination); wires = [source, node];
  }
  // A voice has a pitch between 80 and 550 Hz, so its wave repeats itself. Clattering metal repeats itself much sooner, or not at all, and is mostly high tones.
  function voiced(data, rate) {
    const k = Math.max(1, Math.round(rate / 8000)), n = Math.floor(data.length / k) - 1, x = new Float32Array(n); let mean = 0, all = 0, low = 0, down = false, high = 0, best = 0;
    for (const v of data) all += v * v / data.length;
    for (let i = 0; i < n; i++) { for (let j = 0; j < 2 * k; j++) x[i] += data[i * k + j] / (2 * k); mean += x[i] / n; }      // without the high tones, at 8 kHz
    for (let i = 0; i < n; i++) { x[i] -= mean; low += x[i] * x[i] / n; }
    if (low < all * 0.6) return false;
    for (let lag = 2; lag <= Math.min(100, n / 2); lag++) {
      let a = 0, b = 0, c = 0; for (let i = 0; i + lag < n; i++) { a += x[i] * x[i + lag]; b += x[i] * x[i]; c += x[i + lag] * x[i + lag]; }
      const same = a / Math.sqrt(b * c || 1); down = down || same < 0; if (!down) continue;
      if (lag < 14) high = Math.max(high, same); else best = Math.max(best, same);
    }
    return best > 0.7 && best > high * 1.3;
  }

  // ---- interrupting: hush at once, then hold the clip until it is known what was said ----
  const where = () => clip.at + (playing ? ctx.currentTime - clip.since : 0);
  function loudness() { const i = Math.floor(where() * 20); return Math.max(0, ...clip.loud.slice(Math.max(0, i - 8), i + 1)) * (clip.low ? 0.35 : 1); }      // of the app itself in the last 0.4 s: its sound comes back late
  function interrupt() {
    const now = ctx.currentTime;
    if (clip.urgent || clip.times > 1) { clip.low = true; clip.gain.gain.setTargetAtTime(0.35, now, 0.02); return; }      // a warning is never silenced by a noise. Nor is a clip held a third time: with a TV in the room it would never come to its end
    // It goes on a little before this place, where it was quietest: between two words
    let to = Math.floor(where() * 20) - 7, from = Math.max(0, to - 14), at = Math.max(0, to); for (let i = from; i < to; i++) if (clip.loud[i] < clip.loud[at]) at = i;
    const s = playing; clip.at = to < 4 ? 0 : at / 20; playing = null; clip.held = true; clip.quietAt = now; clip.times++;      // each time it takes more to interrupt the same clip: the app may be hearing itself
    clip.gain.gain.setTargetAtTime(0, now, 0.01); s.stop(now + 0.05);
  }
  // Nobody speaks and nothing is left to decide: from the place where it was held. decided: what was said is known, and it was not meant for the app
  function goOn(decided) {
    if (!clip || !(clip.held || clip.low)) return;
    if (speaking) { if (decided === true && clip.held && ctx.currentTime - clip.quietAt > 4) { run(clip); clip.low = true; clip.gain.gain.value = 0.35; } return; }      // they talk on and on, or it is the TV: it goes on quietly under it
    clearTimeout(timer);
    if (clip.low) { clip.low = false; clip.gain.gain.setTargetAtTime(1, ctx.currentTime, 0.05); } else { leak = Math.min(1.5, Math.max(leak, clip.over * 0.6)); run(clip); }      // perhaps it was the app itself: for a moment it takes a little more
  }
  function goOnIn(wait) { clearTimeout(timer); timer = setTimeout(goOn, wait); }
  function sent(wav, during) {
    const mine = generation; open++; goOnIn(PATIENCE);      // no connection, or a page that forgets
    const end = () => { if (mine === generation && !--open) goOn(true); };
    Promise.resolve(onSpeech(wav, during)).then(end, end);
  }
  function resume() { if (open < 2) goOn(true); }          // with two sentences open, the second one decides

  function drop() { speaking = false; wires.forEach(w => w.disconnect()); wires = []; if (mic) mic.getTracks().forEach(t => t.stop()); mic = null; goOn(); }
  document.addEventListener('visibilitychange', () => { if (ctx && !document.hidden && ctx.state !== 'running') ctx.resume().catch(() => {}); });      // a phone call or another app takes the sound away

  // Switched off, the microphone itself gives nothing but silence, except while a recipe is dictated.
  function hearing() { if (mic) mic.getAudioTracks().forEach(t => { t.enabled = on || capture !== null; }); }

  function stop() {
    generation++; open = 0; clearTimeout(timer); const s = playing, c = clip; playing = clip = null; queue = Promise.resolve();
    if (s) try { s.stop(); } catch (_) {}
    if (c) { tellMeter(); c.done(); }
  }

  function run(c) {                                    // from c.at to the end, unless it is held on the way
    const s = ctx.createBufferSource(), g = c.gain = ctx.createGain(); s.buffer = c.buffer; s.connect(g); g.connect(ctx.destination);
    s.onended = () => { if (playing !== s) return; playing = clip = null; tellMeter(); c.done(); };
    c.held = false; c.since = ctx.currentTime; playing = s; s.start(0, c.at); tellMeter();
  }
  function parts(buffer) {                             // how loud it is, 20 times a second
    const x = buffer.getChannelData(0), n = Math.floor(buffer.sampleRate / 20), out = [];
    for (let i = 0; i < x.length; i += n) { let sum = 0, k = 0; for (let j = i; j < Math.min(i + n, x.length); j += 4) { sum += x[j] * x[j]; k++; } out.push(Math.sqrt(sum / k)); }
    return out;
  }

  function play(clips, { urgent = false } = {}) {      // base64 WAV clips, played in order. urgent: a warning, which only gets quieter when somebody speaks
    const mine = generation;
    queue = queue.then(async () => {
      for (const b64 of clips) {
        if (mine !== generation) return;
        const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
        const buffer = await ctx.decodeAudioData(bytes.buffer);
        if (mine !== generation) return;               // "stop" came while the clip was unpacked
        await new Promise(done => { clip = { buffer, urgent, done, at: 0, times: 0, loud: parts(buffer) }; run(clip); });
      }
    }).catch(err => console.warn(err));
    return queue;
  }

  return {
    init, wake, play, stop, resume, alarm,
    startCapture: () => { capture = []; hearing(); },
    endCapture: () => { const c = capture || []; capture = null; hearing(); return toWav(c, ctx.sampleRate); },
    listen: yes => { on = !!yes; hearing(); if (!on) { speaking = false; goOn(); } },
    get held() { return !!clip && clip.held; },
    get listening() { return on; },
    get ready() { return mic !== null; },
    get capturing() { return capture !== null; }
  };
})();
