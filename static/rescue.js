// A way out when something is stuck: a small button that loads the page again. It is never there while the app works.
// It comes when something the cook waits for takes longer than five seconds, and goes when that has arrived; and when the app breaks.
// Loaded first and needing nothing else, so that it also works when the rest does not. After the reload the app goes on where the cook was (Way.resume).
const Rescue = (() => {
  const LATE = 5000, late = new Set(); let button, placing, dead = false, trying = false, calm;
  const word = () => { try { return S.t.reload || 'Load again'; } catch (_) { return 'Load again'; } };      // S is not there yet when the app itself did not load
  function make() {
    const css = document.createElement('style'); button = document.createElement('button'); button.type = 'button'; button.id = 'rescue';
    css.textContent = `#rescue{position:fixed;z-index:2147483000;top:calc(66px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:9px;min-height:48px;margin:0;padding:0 18px 0 14px;border:0;border-radius:24px;color:#FBF5E4;background:#1D2D36;box-shadow:0 0 0 1.5px #7D929C,4px 6px 16px #04080B;font:600 17px/1.2 Laila,serif;cursor:pointer}#rescue[hidden]{display:none}
#rescue svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}#rescue:focus-visible{outline:3px solid #FBF5E4;outline-offset:3px}#rescue[aria-busy=true] svg{animation:rescue 1s linear infinite}@keyframes rescue{to{transform:rotate(1turn)}}@media (prefers-reduced-motion:reduce){#rescue svg{animation:none!important}}`;
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 12a7.5 7.5 0 1 1-2.3-5.4M18 3v4.2h-4.2"/></svg><span></span>';
    button.onclick = again; document.head.append(css); document.body.append(button);
  }
  function draw() {
    const on = dead || trying || late.size > 0;
    if (!on) { clearInterval(placing); placing = 0; if (button) button.hidden = true; return; }
    if (!document.body) return addEventListener('DOMContentLoaded', draw, { once: true });
    if (!button) make();
    button.lastChild.textContent = word(); button.hidden = false; place(); placing ||= setInterval(place, 300);
  }
  function place() {                                         // under a message of the app, never over it
    const said = document.getElementById('notice'), at = said && said.textContent && said.getBoundingClientRect();
    button.style.top = at && at.height ? `${at.bottom + 10}px` : '';
  }
  // Without a network a reload would leave the cook with an empty page, so first the server has to answer.
  async function again() {
    if (trying) return; trying = true; button.setAttribute('aria-busy', true);
    for (;;) {
      try { if ((await fetch('/api/config', { cache: 'no-store', signal: AbortSignal.timeout(8000) })).ok) return location.reload(); } catch (_) {}
      await new Promise(r => setTimeout(r, 1500));
    }
  }
  function wait() {                                          // something is being loaded: call what comes back when it is there
    const job = {}, t = setTimeout(() => { late.add(job); draw(); }, LATE);
    return () => { clearTimeout(t); if (late.delete(job)) draw(); };
  }
  function broke(forGood) {                                  // a page that has started may well go on after an error, so then the button leaves again
    dead = true; draw(); clearTimeout(calm); if (!forGood) calm = setTimeout(() => { dead = false; draw(); }, 20000);
  }
  let started = false; const loaded = wait(), ready = () => { started = true; loaded(); };
  const ours = url => { try { const u = new URL(url, location.href); return u.origin === location.origin; } catch (_) { return false; } };
  addEventListener('error', e => {
    const t = e.target;
    if (t && t !== window) { if ((t.tagName === 'SCRIPT' && ours(t.src)) || (t.tagName === 'LINK' && t.rel === 'stylesheet' && ours(t.href))) broke(true); return; }
    if (e.error && ours(e.filename)) broke(!started);
  }, true);
  addEventListener('unhandledrejection', e => {              // not a refused microphone or a lost network: those are said in words
    const r = e.reason; if (r instanceof ReferenceError || r instanceof RangeError || (r instanceof TypeError && !/fetch|network|load/i.test(r.message))) broke(!started);
  });
  if (!('app' in document.currentScript.dataset)) addEventListener('load', ready);
  return { wait, ready };
})();
