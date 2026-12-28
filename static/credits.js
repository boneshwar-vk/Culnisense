// What this dish has used and, when the owner allows it, how much credit is left at most. The server counts (app/meter.py).
(() => {
  const EVERY = 5000, line = (tag, cls) => Object.assign(document.createElement(tag), { className: cls || '' });
  const root = line('div'), box = line('section', 'c-box'), strip = line('p', 'c-strip'), word = line('small', 'mist'), much = line('span');      // a sum alone would look like a bill
  const head = line('h2'), left = line('p'), bar = line('div', 'c-bar'), fill = line('i'), date = line('p', 'mist'), dish = line('p'), unknown = line('p', 'mist');
  const unlock = line('button', 'link'), form = line('form'), label = line('label'), input = line('input', 'well'), send = line('button', 'quiet'), wrong = line('p', 'mist');
  bar.append(fill); bar.setAttribute('aria-hidden', 'true'); left.setAttribute('role', 'status');
  unlock.type = 'button'; form.hidden = wrong.hidden = true; wrong.setAttribute('role', 'alert');
  input.setAttribute('aria-describedby', 'ownerwrong'); wrong.id = 'ownerwrong';
  Object.assign(input, { id: 'ownercode', type: 'password', autocomplete: 'off', maxLength: 200 }); label.htmlFor = 'ownercode';
  form.append(label, wrong, input, send); box.append(head, dish, unknown, left, bar, date, unlock, form); strip.append(word, much); root.append(box, strip);      // first what was used, then what is left

  let code = '';                                     // the owner's code lives here only, until the page is closed
  let seen = null, last = null, open = null;
  const none = () => ({ rupees: 0, unpriced: 0 }), visit = none();
  let used = none();                                 // by the dish that is open

  const money = (n, digits) => '₹' + new Intl.NumberFormat('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
  const put = (node, text) => { node.hidden = !text; if (node.textContent !== text) node.textContent = text; };   // no needless repeats to a screen reader
  function day(text) {
    const d = /^\d{4}-\d\d-\d\d$/.test(text) ? new Date(text + 'T12:00') : NaN;
    return isNaN(d) ? text : Local.date(d);
  }

  function render() {
    const home = $('credits');
    if (!home || !seen || !S.t.credits) return;
    if (root.parentNode !== home) home.replaceChildren(root);
    const b = seen.balance, now = S.recipe ? used : visit, name = S.recipe ? S.t.thisdish : S.t.thisvisit, cost = `${name}: ${money(now.rupees, 2)}`;
    const extra = now.unpriced ? `${now.unpriced} ${now.unpriced === 1 ? S.t.unpriced1 : S.t.unpriced}` : '';
    put(head, S.t.creditsused);
    // rounded up, so that "at most" stays true
    put(left, seen.exhausted ? S.t.creditsout : b ? `${S.t.atmost} ${money(Math.ceil(b.left), 0)} ${S.t.remaining}` : '');
    bar.hidden = !b || seen.exhausted; if (b) fill.style.width = Math.min(100, 100 * b.left / b.start) + '%';
    put(date, b && b.date ? `${S.t.countedfrom} ${day(b.date)}` : '');
    put(dish, cost); put(unknown, extra);
    put(unlock, seen.locked && form.hidden ? S.t.seebalance : '');
    if (!seen.locked) { form.hidden = true; input.value = ''; }
    put(label, wrong.hidden ? S.t.ownercode : ''); put(send, S.t.showit);
    word.textContent = S.t.creditsword; much.textContent = money(now.rupees, now.rupees < 100 ? 2 : 0);
    strip.title = [`${S.t.creditsused}, ${cost}`, extra, seen.exhausted && S.t.creditsout].filter(Boolean).join('. ');
  }

  let busy = false, again = false, trusted = false;  // one question at a time, so the answers arrive in order
  async function refresh() {
    if (busy) { again = true; return; }
    busy = true;
    const dishNow = S.recipe && S.recipe.id, sent = code;
    try { take(await api('/api/usage', sent ? { headers: { 'X-Owner-Code': sent } } : {}), dishNow, sent); }
    catch (e) { if (sent && !trusted) refused(e.status === 429 ? 'manytries' : 'badcode'); }   // otherwise the last numbers stay
    busy = false;
    if (again) { again = false; refresh(); }
  }
  function take(out, dishNow, sent) {
    // The server counts for the whole visit. It starts again from 0 if it restarts, so only what was added is taken.
    const fresh = last && out.dish.calls < last.calls;
    for (const k of ['rupees', 'unpriced']) {
      const more = Math.max(0, out.dish[k] - (last && !fresh ? last[k] : 0));
      visit[k] += more; used[k] += more;
    }
    last = out.dish; seen = out;
    if (dishNow !== open) { open = dishNow; used = none(); }   // what came before belongs to the dish before
    if (sent && out.locked) refused('badcode'); else if (sent) trusted = true;
    render();
  }
  function refused(why) { code = ''; trusted = false; form.hidden = false; put(wrong, S.t[why]); input.value = ''; input.focus(); render(); }

  unlock.onclick = () => { form.hidden = false; render(); input.focus(); form.scrollIntoView({ block: 'nearest' }); };
  form.onsubmit = e => { e.preventDefault(); code = input.value.trim(); wrong.hidden = true; if (code) refresh(); };
  addEventListener('c-language', () => { render(); refresh(); });
  addEventListener('c-panel', () => { render(); refresh(); });
  addEventListener('c-screen', () => { if (seen && (S.recipe && S.recipe.id) === open) render(); refresh(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  setInterval(() => { if (!document.hidden && document.body.dataset.left !== 'off') refresh(); }, EVERY);
})();
