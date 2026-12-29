// Voice control on the home page itself. The switch turns the microphone on and nobody leaves the page: its parts are scrolled to, and questions are answered here.
// Only what is in the app opens the app (a dish, the inventory), and it goes on with what was said. The ears are those of the app (audio.js, barge.js).
// Without a microphone the switch stays the link into the app that it is.
(() => {
  const sw = document.getElementById('voice'), HERE = { kitchens: /\b(kitchens|(the |all |your )?dishes)\b/, how: /\bhow (it|this|that|(does|do) .*) works?\b/, faqs: /\b(faqs?|f a q s?|frequently asked)\b/ };
  if (!sw || !navigator.mediaDevices?.getUserMedia || !(window.AudioContext || window.webkitAudioContext)) return;
  const still = matchMedia('(prefers-reduced-motion:reduce)'), id = Math.random().toString(36).slice(2) + Date.now().toString(36);
  let lang = 'en-IN', on = false, busy = 0, turn = 0, saying = '', heard = '', trouble = '', left = false; const talk = [];
  const remember = (who, text) => { talk.push(`${who}: ${text.replace(/\s+/g, ' ').slice(0, 200)}`); talk.splice(0, talk.length - 8); };

  sw.removeAttribute('href'); sw.setAttribute('role', 'switch'); sw.tabIndex = 0; sw.setAttribute('aria-label', 'Voice control'); sw.setAttribute('aria-checked', 'false');
  const ear = Object.assign(document.createElement('div'), { id: 'ear', hidden: true, innerHTML: '<span class="wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><p><b></b><span role="status"></span></p>' });
  document.body.append(ear); const state = ear.querySelector('b'), words = ear.querySelector('p span');
  const WORDS = { hearing: 'I can hear you', speaking: 'I am talking', thinking: 'Thinking…', listening: 'Listening' };
  function show(mic) {
    const is = busy && mic !== 'hearing' && mic !== 'speaking' ? 'thinking' : WORDS[mic] ? mic : 'listening';
    if (ear.dataset.state !== is) { ear.dataset.state = is; state.textContent = WORDS[is]; }
    const line = trouble || (heard ? `“${heard}”` : 'Say “make tea”, “open the inventory” or “how does it work”.'); if (words.textContent !== line) words.textContent = line;
  }
  async function api(path, body, json) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 25000);
    try { const r = await fetch(path, { method: 'POST', body, signal: stop.signal, headers: { 'X-Session': id, ...(json ? { 'Content-Type': 'application/json' } : {}) } }); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'That did not work. Please say it again.'); return await r.json(); }
    catch (e) { throw e.name === 'AbortError' || e instanceof TypeError ? new Error('No connection. Please say it again.') : e; } finally { clearTimeout(t); }
  }
  async function say(text, code = lang) {
    const mine = turn; if (!text) return;
    try { const got = await api('/api/speak', JSON.stringify({ lang: code, text, translate: false }), true); if (mine !== turn || !on || left) return; saying = got.text || text; remember('You', saying); Voice.stop(); await Voice.play(got.audio); if (mine === turn) saying = ''; } catch (_) {}
  }
  function leave(url, more = {}) {                             // the app goes on in this language, with the voice on, and needs no other tap where the browser allows it (app.js)
    left = true; Voice.stop(); Voice.listen(false);
    try { sessionStorage.setItem('culnisense.voice', 'on'); sessionStorage.setItem('culnisense.go', JSON.stringify({ at: Date.now(), lang, ...more })); } catch (_) {}
    location.href = url;
  }
  function part(name) { document.getElementById(name).scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth' }); }
  async function hear(wav, during) {
    const f = new FormData(), mine = ++turn; f.append('audio', wav, 'speech.wav'); f.append('lang', lang); f.append('step', 0); f.append('page', 'browse'); f.append('talk', talk.join('\n'));
    let out; busy++; trouble = ''; show();
    try { out = await api('/api/listen', f); } catch (e) { trouble = e.message; if (during) Voice.resume(); return; } finally { busy--; show(); }
    if (!on || left || mine !== turn) return;
    const text = (out.heard || '').trim(), i = out.intent, plain = text.toLowerCase();
    const verdict = during ? Barge.verdict(text, { intent: i, quick: out.quick, open: '', saying }) : 'stop';
    if (!text || verdict !== 'stop') return during && Voice.resume();
    if (during) Voice.stop();
    heard = text; show(); if (i === 'ignore') return;
    remember('Cook', text); if (out.detected) lang = out.lang;
    if (i === 'stop' || i === 'wait') return Voice.stop();
    if (i === 'choose') return out.matches?.[0] ? leave('/app/' + encodeURIComponent(out.matches[0].id)) : void say('I do not have that dish yet.', 'en-IN');
    const here = Object.keys(HERE).find(k => HERE[k].test(plain)); if (here && (i !== 'open' || !/^(inventory|search|saved)/.test(out.place || ''))) return part(here);
    if (i === 'open') {
      const place = out.place || '';
      if (place === 'down' || place === 'up') return scrollBy({ top: (place === 'down' ? .75 : -.75) * innerHeight, behavior: still.matches ? 'auto' : 'smooth' });
      if (place === 'home' || place === 'back') return scrollTo({ top: 0, behavior: still.matches ? 'auto' : 'smooth' });
      return leave('/app', { place, heard: out.asks ? text : '' });
    }
    if (i === 'question') return void say(out.reply, out.lang);
  }
  async function turnOn() {
    trouble = ''; heard = ''; on = true; sw.setAttribute('aria-checked', 'true'); ear.hidden = false; show();
    try { if (!Voice.ready) await Voice.init(hear, (_, mic) => on && show(mic)); }
    catch (_) { turnOff(); ear.hidden = false; ear.dataset.state = 'off'; state.textContent = 'I cannot hear you'; words.textContent = 'Allow the microphone for this site, then switch the voice on again.'; return; }
    if (!on) return; Voice.listen(true); try { sessionStorage.setItem('culnisense.voice', 'on'); } catch (_) {}
    say('Voice control is on.', 'en-IN');
  }
  function turnOff() { on = false; turn++; saying = ''; Voice.stop(); Voice.listen(false); sw.setAttribute('aria-checked', 'false'); ear.hidden = true; try { sessionStorage.setItem('culnisense.voice', 'off'); } catch (_) {} }
  const flip = e => { e.preventDefault(); if (on) turnOff(); else turnOn(); };
  sw.addEventListener('click', flip); sw.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') flip(e); });
  addEventListener('pageshow', e => { if (e.persisted) { left = false; turnOff(); } });      // back from the app: the page is as it was left, and the microphone is not
})();
