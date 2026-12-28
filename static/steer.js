// Going through the app by voice. What was meant is worked out on the server (app/places.py); here it is done, and said in a few words.
// It opens the same pages as a tap does, so the cupboard swings its doors, and Back leads the same way.
const Steer = (() => {
  // Where the cook is, for the server: "rice" is a shelf in front of the inventory, and a list of dishes on the other pages.
  function page() {
    if (S.screen === 'cooking' && !S.finished) return 'cooking';
    if (S.screen !== 'home') return 'dish';
    return S.view + (S.arg && /^[a-z0-9]+(:|$)/.test(S.arg) ? ':' + S.arg.split(':')[0] : '');
  }
  const main = document.querySelector('main'), DOORS = 1150;      // how long the doors take until the cupboard stands open
  const words = place => place === 'inventory' ? Pantry.say('') : place.startsWith('inventory:') ? Pantry.say(place.slice(10)) : place.startsWith('group:') ? Home.label(place.slice(6)) : { search: S.t.search, saved: S.t.saved, profile: S.t.profile }[place];
  let turn = 0;

  // The words that follow are only for who cannot look: they come after the page, and nothing waits for them.
  async function open(place, ready) {
    const mine = ++turn;
    if (place === 'down' || place === 'up') return main.scrollBy({ top: (place === 'down' ? .75 : -.75) * main.clientHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    Voice.stop();
    if (place === 'back') { if (S.screen !== 'home' || S.view !== 'browse') Way.back(); return; }
    if (place === 'home') return view('browse');
    const [name, arg] = place.split(':');
    if (name === 'inventory') {
      if (arg && !(S.screen === 'home' && S.view === 'inventory')) {      // from another page: first the whole cupboard opens, then the shelf that was asked for
        view('inventory'); const at = S.run; await new Promise(r => setTimeout(r, DOORS));
        if (mine !== turn || S.run !== at || S.screen !== 'home' || S.view !== 'inventory' || S.arg) return;      // somebody went on meanwhile
      }
      Pantry.go(arg || '');
    } else view(name === 'new' ? 'new' : name, arg);
    if (arg === 'scan') return;                                  // the camera page says what to do
    if (ready) await Promise.race([ready, new Promise(r => setTimeout(r, MAX_WAIT))]);
    if (mine === turn && S.screen === 'home') say(words(place), { interrupt: true });
  }
  return { page, open, stop: () => { turn++; } };
})();

// The voice is on all the time. Who does not want that switches it off with the signal at the foot of the page, and on again; it is remembered.
const Ears = (() => {
  const KEY = 'culnisense.voice', b = $('ears'); let tried = false;
  const wish = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch (_) { return true; } };
  function set(on) {
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (_) {}
    Voice.listen(on); if (!on) { Voice.stop(); Steer.stop(); } show();
  }
  function show() {
    const on = Voice.ready && Voice.listening; b.setAttribute('aria-pressed', !!on); b.setAttribute('aria-label', S.t[on ? 'voiceoff' : 'voiceon'] || '');
    if (!Voice.capturing) setMic(Voice.ready ? on ? 'listening' : 'off' : 'micoff');
  }
  b.onclick = async () => {
    if (Voice.ready) return set(!Voice.listening);
    if (tried) return; tried = true;                             // the microphone was refused before: ask again
    try { await Voice.init(heard, meter); notice(''); set(true); } catch (_) { notice(S.t.nomic); } finally { tried = false; }
  };
  addEventListener('c-language', show);
  return { start: () => { Voice.listen(wish()); show(); }, set };
})();
