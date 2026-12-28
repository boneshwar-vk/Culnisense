// Hands-free microphone (with simple voice detection) and speaker.
const Voice = (() => {
  let ctx, onSpeech, onMeter = () => {}, playing = null, queue = Promise.resolve(), generation = 0, capture = null, mic = null, on = true, wires = [];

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
    const source = ctx.createMediaStreamSource(stream), node = ctx.createScriptProcessor(4096, 1, 1);
    let chunks = [], pre = [], quiet = 0, loud = 0, noise = 0.01, during = false;
    node.onaudioprocess = e => {
      const data = new Float32Array(e.inputBuffer.getChannelData(0));
      const level = Math.sqrt(data.reduce((s, x) => s + x * x, 0) / data.length);
      if (capture) { capture.push(data); onMeter(level, 'hearing'); return; }   // dictation records everything
      if (!on) { chunks = []; pre = []; loud = quiet = 0; onMeter(0, playing ? 'speaking' : 'off'); return; }      // switched off by the cook
      // While the app is talking, require a louder voice so it does not hear itself.
      const threshold = Math.max(noise * 3, 0.02) * (playing ? 2.5 : 1);
      if (level > threshold) { if (!chunks.length) { chunks = [...pre]; during = !!playing; } loud++; quiet = 0; }
      else if (chunks.length) quiet++; else noise = noise * 0.95 + level * 0.05;
      if (chunks.length) chunks.push(data);
      pre = [...pre.slice(-2), data];
      onMeter(level, chunks.length ? 'hearing' : playing ? 'speaking' : 'listening');
      if (chunks.length && (quiet > 9 || chunks.length > 120)) {
        if (loud > 2) { chime(); onSpeech(toWav(chunks, ctx.sampleRate), during); }
        chunks = []; loud = 0; quiet = 0;
      }
    };
    source.connect(node); node.connect(ctx.destination); wires = [source, node];
  }
  function drop() { wires.forEach(w => w.disconnect()); wires = []; if (mic) mic.getTracks().forEach(t => t.stop()); mic = null; }
  document.addEventListener('visibilitychange', () => { if (ctx && !document.hidden && ctx.state !== 'running') ctx.resume().catch(() => {}); });      // a phone call or another app takes the sound away

  // Switched off, the microphone itself gives nothing but silence, except while a recipe is dictated.
  function hearing() { if (mic) mic.getAudioTracks().forEach(t => { t.enabled = on || capture !== null; }); }

  function stop() { generation++; if (playing) { try { playing.stop(); } catch (_) {} playing = null; } queue = Promise.resolve(); }

  function play(clips) {                               // base64 WAV clips, played in order
    const mine = generation;
    queue = queue.then(async () => {
      for (const b64 of clips) {
        if (mine !== generation) return;
        const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
        const buffer = await ctx.decodeAudioData(bytes.buffer);
        if (mine !== generation) return;               // "stop" came while the clip was unpacked
        await new Promise(done => {
          const s = ctx.createBufferSource(); s.buffer = buffer; s.connect(ctx.destination);
          s.onended = () => { if (playing === s) playing = null; tellMeter(); done(); };
          playing = s; s.start(); tellMeter();
        });
      }
    }).catch(err => console.warn(err));
    return queue;
  }

  return {
    init, wake, play, stop, alarm,
    startCapture: () => { capture = []; hearing(); },
    endCapture: () => { const c = capture || []; capture = null; hearing(); return toWav(c, ctx.sampleRate); },
    listen: yes => { on = !!yes; hearing(); },
    get listening() { return on; },
    get ready() { return mic !== null; },
    get capturing() { return capture !== null; }
  };
})();
