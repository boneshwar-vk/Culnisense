// The cooking step on the phone: between the camera, the voice, the row of ingredients and the rules (chef.js), which decide what is said and when a step is over.
// Every ingredient is recognised as it is shown or put in, and ticked off. An unclear one is asked about, and "no, this is butter" puts a wrong name right.
const Added = window.Added = (() => {
  const FRAMES = 3;                                  // how many of the last pictures are sent, oldest first: a hand that comes and goes shows only in a row of them
  const row = el('div'), box = $('askbox'), KIND = { ask: '', what: 'what' };
  row.id = 'adding'; row.hidden = true; $('cooking').append(row);
  const split = s => s.toLowerCase().split(/[\s.,!?;:()"'“”‘’।-]+/).filter(Boolean);
  let chef = null, risen = null, peeking = false, calm = '', want = 0, gap = 0, label = '', timed = false, wet = 0, wetAt = 0, painted = '', line = '', wentIn = new Map();     // want: the step whose "next" waits for a look. label: the last ingredient that was named. calm: the dish in which it was said that it may rise

  const step = () => S.recipe && S.recipe.steps[S.step] || {}, adds = () => step().adds || [], here = () => chef && atStove();
  const nameOf = id => (adds().find(a => a.id === id) || S.recipe.steps.flatMap(s => s.adds || []).find(a => a.id === id) || { name: id }).name;
  function begin(again = 0) {                        // a step starts, or goes on after they came back to it (again: how long it had been cooking)
    const later = S.recipe.steps.slice(S.step + 1).flatMap(s => s.adds || []).filter(a => !adds().some(n => n.id === a.id));
    const plain = a => ({ id: a.id, name: S.lang === 'en-IN' ? a.name : a.id });
    chef = Chef.step({ items: adds(), later: later.map(plain), before: S.recipe.steps.slice(0, S.step).flatMap(s => s.adds || []).map(plain), look: !!step().look_for, blind: !!S.nocam, again, minutes: step().minutes || 0, rises: !!step().rises, calm: calm === S.recipe.id && S.step > 0, now: Date.now() });      // the camera says what it sees in English
    want = 0; label = ''; timed = false; wet = 0; wentIn = new Map(); draw();
  }

  // ---- what is said ----
  function sentence(a) {
    if (a.say === 'longer' || a.say === 'tell') {
      const n = Math.round(step().minutes || 0), over = n && !timed && S.cooked >= step().minutes * 60000; if (over) timed = true;       // "2 minutes are over." is said once
      return [over && (n === 1 ? S.t.saytime1 : S.t.saytime.replace('{n}', n)), a.say === 'tell' ? S.t.saytell : S.t.saylonger].filter(Boolean).join(' ');
    }
    const text = S.t[{ held: 'sayheld', ask: 'sayask', in: 'sayin', what: 'saywhat', later: 'saylater', missing: 'saymissing', notyet: 'saynotyet', soon: 'saysoon', rising: 'sayrising' }[a.say]] || '', name = a.ids ? list(a.ids) : a.id ? nameOf(a.id) : '';
    const inside = S.lang === 'en-IN' && !text.startsWith('{x}') && !/^.[A-Z]/.test(name) ? name.slice(0, 1).toLowerCase() + name.slice(1) : name;      // "Is it sugar?", but "Sugar added."
    return text.replace('{x}', () => inside);
  }
  // "Oil added." "Oil and butter are in." The names are joined as the language does it, or by a comma where the browser does not know how.
  function went(ids) {
    if (ids.length < 2 && !adds().find(a => a.id === ids[0])?.many) return ids.length ? sentence({ say: 'in', id: ids[0] }) : '';      // many: "अंडे ... हैं"
    return S.t.sayins.replace('{x}', () => list(ids));
  }
  function list(ids) {
    const names = ids.map((id, n) => S.lang === 'en-IN' && n ? nameOf(id).slice(0, 1).toLowerCase() + nameOf(id).slice(1) : nameOf(id));
    return Intl.ListFormat?.supportedLocalesOf(S.lang).length ? new Intl.ListFormat(S.lang).format(names) : names.join(', ');
  }
  // While the next thing is already in the hand, or was put in just now, what went in before is not told yet: "Oil and butter are in." instead of two sentences
  const more = age => !!chef && chef.left().length > 0 && age < 9000 && (!!chef.state(Date.now()).hand || Date.now() - Math.max(0, ...wentIn.values()) < 2500);
  const KEEP = { in: 15000, ask: 20000, what: 20000, missing: 12000, longer: 12000, tell: 60000, notyet: 20000, soon: 15000, later: 4000 };
  // Does what the rules say. reply: it answers something the cook has just said or pressed, so it does not wait
  function act(acts, reply = false) {
    if (!acts) return;
    const mine = chef, says = acts.filter(a => a.say).map(a => ({ ...a, text: sentence(a) })), next = acts.find(a => a.next), asks = says.find(a => a.say in KIND);
    for (const a of acts) { if (a.id) label = a.id; if (a.put) wentIn.set(a.put, Date.now()); }
    const climb = says.find(a => ['rising', 'soon', 'longer', 'tell', 'missing'].includes(a.say)); if (climb && (Date.now() >= S.risen || ['rising', 'soon'].includes(climb.say))) showJust(climb.text, 'rise');      // on the picture too: the voice can fail
    if (asks) line = asks.text; if (says.some(a => a.say === 'soon')) calm = S.recipe.id; draw();
    if (next) {
      const lead = went(says.filter(a => a.say === 'in').map(a => a.id)), go = () => { if (mine !== chef || !here()) return; if (S.paused) setTimeout(go, 400); else nextStep({ lead, seen: next.seen && !reply }); };      // stopped just now: it goes on when they do
      return S.danger || S.alarm ? Promise.resolve(S.danger).then(() => S.alarm).then(go) : go();      // a warning is heard out first
    }
    if (reply) return says.length && say([went(says.filter(a => a.say === 'in').map(a => a.id)), ...says.filter(a => a.say !== 'in').map(a => a.text)].filter(Boolean).join('\n'), { interrupt: true, still: () => mine === chef, begins: () => says.forEach(a => mine.aloud(a.say, Date.now())) });
    const now = says.find(a => a.say === 'rising'); if (now) risen = mine; if (now && !S.alarm) say(now.text, { interrupt: true, urgent: true, still: () => mine === chef });      // seconds count: it does not wait for the end of a sentence
    for (const a of says) if (a !== now) tellCook(a.text, { begins: () => mine.aloud(a.say, Date.now()), keep: KEEP[a.say] || 6000, ...(a.say === 'in' ? { put: a.id, rest: more } : {}),
      still: () => mine === chef && (a.say === 'held' ? chef.state(Date.now()).hand === a.id : a.say === 'soon' ? risen !== mine : !(a.say in KIND) || open() === a.say) && !(a.say === 'longer' && chef.state(Date.now()).ready) });
  }

  // ---- what stands on the screen: the row, and the question for as long as it waits for its answer ----
  const waits = () => here() && !S.paused ? chef.state(Date.now()).open : '', open = () => waits() in KIND ? waits() : '';      // what was not seen to go in is no question, but "yes, I put it in" is understood
  const asked = () => waits() && (chef.state(Date.now()).asked || !S.loud) ? waits() : '';      // a question that is still waiting to be spoken is not what "okay" answers
  function draw() {
    const t = Date.now(), items = here() ? adds() : [], s = chef ? chef.state(t) : { put: [] }, o = open(), fresh = id => t - wentIn.get(id) < 3000;
    const now = JSON.stringify([S.run, S.lang, items, s.put, s.put.filter(fresh), s.hand, o, o && line]); if (now === painted) return; painted = now;
    const at = window.document?.activeElement, nth = at ? [...row.children].indexOf(at) : -1;
    box.dataset.kind = KIND[o] || ''; box.hidden = !o;
    if (o) { $('askline').textContent = line; $('askyes').textContent = S.t.aye; $('askno').textContent = S.t.nay; $('askyes').hidden = $('askno').hidden = o === 'what'; }
    if (S.timedUp && ($('just').hidden || $('just').classList.contains('up'))) showJust();
    row.hidden = !items.length;
    row.replaceChildren(...items.map(i => {
      const put = s.put.includes(i.id), b = el('button', put ? 'in' + (fresh(i.id) ? ' fresh' : '') : s.hand === i.id ? 'shown' : '', o === 'what' ? i.name : (S.recipe.ingredients || [])[i.line] || i.name); b.type = 'button';
      b.setAttribute('aria-pressed', String(put)); b.onclick = () => act(open() === 'what' ? chef.named(i.id, Date.now()) : chef.tap(i.id, Date.now()), true); return b;      // a tap does it too, and undoes it, or answers "What is it?"
    }));
    const held = row.querySelector('.shown'); if (held) held.scrollIntoView({ block: 'nearest', inline: 'center' });
    // The button that had the focus may be gone now: the focus goes to the same ingredient, or to Stop, and never back to the top of the page. Marks() in app.js comes first
    if (here() && at && at !== document.body) queueMicrotask(() => { if (!at.isConnected || !at.offsetParent) (row.children[nth]?.offsetParent ? row.children[nth] : $('stop')).focus({ preventScroll: true }); });
  }
  $('askyes').onclick = () => { if (chef) act(chef.yes(Date.now()), true); };
  $('askno').onclick = () => { if (chef) act(chef.no(Date.now()), true); };

  // ---- what is seen ----
  function pan(out) {
    if (!here() || want === S.run) return;           // "next" was said: next() uses this look
    const water = chef.left().some(i => i.id === 'water');       // the check of the pan says it sees water: then it is in
    if (water && S.eyes && S.eyes.at !== wetAt) { wetAt = S.eyes.at; wet = S.eyes.sure !== 'none' && /\bwater\b/i.test(S.eyes.seen) && !/\b(no|without) (visible )?water\b|\bempty\b/i.test(S.eyes.seen) ? wet + 1 : 0; if (wet >= 2) act(chef.tap('water', Date.now())); }
    act(chef.pan(out, Date.now(), S.cooked));
  }
  const time = () => { if (here() && want !== S.run) act(chef.time(Date.now(), S.cooked)); };
  // Three pictures reach over two seconds, so a look every two seconds misses nothing. Something in the hand: sooner. Nothing moves: rarely, because every look costs
  async function look() {                            // what does the cook hold, and what went into the pan?
    draw();
    const now = Date.now(); if (!here() || peeking || S.paused || now < S.eased || now - gap < (chef.state(now).hand ? 1100 : now - (S.moved || 0) < 3000 ? 1800 : 6000) || want === S.run || (!$('warn').hidden && now - S.alerted < 6000) || !canSee()) return;      // a warning is heard out first
    const left = chef.left().map(i => i.id), frames = S.ring.slice(-FRAMES).map(s => s.url); if (!left.length || !frames.length || now - (S.eyes ? S.eyes.at : S.stepStart) > 5000) return;      // the food itself is looked at first
    const mine = chef; peeking = true; gap = now;      // of its own: a slow answer here never holds up the look at the milk
    try {
      const out = await api('/api/added', { wait: 9000, json: { lang: S.lang, recipe_id: S.recipe.id, step: S.step, left, shown: chef.state(now).hand || '', frames } });
      if (mine === chef && here() && !S.paused) act(chef.seen(out, Date.now()));
    } catch (e) { if ([402, 429].includes(e.status)) gap = Date.now() + 60000; }      // too many looks: a tap still ticks things off. The check of the pan says when there is no connection or no credit
    finally { peeking = false; }
  }

  // ---- what the cook says ----
  async function next(plain) {                       // plain: "next", and nothing else: it goes on at once. Else ("it has turned brown") first a look at the pan, at most four seconds, or the one that was just made
    if (!here()) return; const t = Date.now(), run = S.run;
    if (S.paused) { S.paused = false; S.alerted = 0; setMic(); }      // whoever says next goes on
    if (S.nocam) return nextStep();                  // nobody but the cook can know
    if (plain) return act(chef.next(null, t), true);
    if (want === run) return;
    const fresh = () => S.pan && S.pan.at > t - 3000 ? S.pan.out : null;
    if (!fresh() && t > S.eased) {
      want = run; showJust(S.t.looking); const frame = checking ? null : grab();
      await Promise.race([checking || (frame && check(frame)), new Promise(ok => setTimeout(ok, 4000))]);
      if (want === run) want = 0; if (run !== S.run || S.paused) return; showJust();
    }
    const out = fresh(); if (out && out.warning && !out.listed) return;      // the warning says what to do
    act(chef.next(out, Date.now()), true);
  }
  // Which of these is meant: "butter", "vennai potten"? The names stand in the recipe, so mostly nobody has to be asked.
  async function which(text, items) {
    const hit = Barge.named(text, items, true); if (hit.length === 1) return hit[0].id; if (!items.length) return '';
    const out = await api('/api/name', { wait: 6000, json: { heard: text.slice(0, 300), items: Object.fromEntries(items.slice(0, 10).map(i => [i.id, i.name.slice(0, 120)])) } }).catch(() => null);
    return out && items.some(i => i.id === out.id) ? out.id : '';
  }
  // True if it was an answer to the open question, or about an ingredient, so that nothing else is done with it.
  async function heard(out) {
    const text = out.heard || '', i = out.intent, said = split(text), t = Date.now(); if (!here() || S.paused || !said.length || ['stop', 'wait', 'resume', 'repeat', 'previous', 'next', 'cue', 'look'].includes(i)) return false;
    if (Barge.asks(text) && !['yes', 'no'].includes(i)) return false;
    const mine = chef, o = asked(), few = said.length <= 5, items = adds(), thing = ['ask', 'what', 'missing'].includes(o), put = Barge.put(text), hits = Barge.named(text, items, put || thing);
    const done = () => { Records.line('you', text); remember('Cook', text); return true; };
    const yet = split(S.t.no).join() === said.join() || /^not yet/i.test(text);       // "not yet" is about the step, never about an ingredient
    const denies = !yet && Barge.no(text, { intent: i, items, last: label, open: o });
    if ((yet || (i === 'no' && !o && !denies)) && goBack()) return done();      // the step before was not done after all
    if ((yet || denies) && o === 'missing') { done(); act(chef.no(t), true); return true; }
    if (denies) {
      const other = hits.filter(h => h.id !== label), was = chef.state(t).put.includes(label), acts = chef.no(t); if (!acts) return i === 'no';
      done(); Voice.stop(); const right = other.length === 1 ? other[0].id : said.length > 2 ? await which(text, items.filter(h => h.id !== label)) : ''; if (mine !== chef) return true;
      act(right ? [...acts.filter(a => !a.say), ...chef.named(right, Date.now(), !was), ...(was ? [] : [{ say: 'held', id: right }])] : acts, true);      // "I see butter.": so they know they were understood
      return true;
    }
    if (o && o !== 'what' && (i === 'yes' || Barge.yes(text))) { done(); act(chef.yes(t), true); return true; }
    if (put && ['ask', 'missing'].includes(o) && (hits.length || said.length < 7) && hits.every(h => h.id === label)) { done(); const acts = chef.yes(t); act([...acts, ...chef.named(label, t, false)], true); return true; }      // "yes, I put it in"
    if ((i === 'yes' && !put) || i === 'no' || !items.length) return false;
    // With nothing asked and nothing in the hand only the bare name counts, or "I put the oil in": not "it is oil", "the oil is not hot" or "too much oil"
    const bare = hits.length === 1 && said.every(w => split(hits[0].name).some(n => n.startsWith(w) || w.startsWith(n)));
    if (Barge.not(text) || /\b(will|before|after|without|too|more|less)\b/i.test(text) || !(thing || chef.state(t).hand || bare || put) || !(hits.length || put || (thing && few))) return false;
    const ids = put && hits.length && !hits.unsure ? hits.map(h => h.id) : [hits.length === 1 ? hits[0].id : await which(text, hits.unsure ? hits : chef.left())]; if (!ids[0] || mine !== chef) return false;      // "the tea leaves and the sugar" are both in
    done(); act(ids.flatMap(id => chef.named(id, Date.now(), put ? false : undefined)), true); return true;
  }

  for (const e of ['c-step', 'c-screen']) addEventListener(e, draw);
  addEventListener('c-language', () => { const o = open(); if (o) line = sentence({ say: o, ...chef.state(Date.now()).about }); draw(); });
  setInterval(look, 400);
  return { begin, pan, time, next, heard, open, asked, question: () => open() && line, keen: () => !!chef && chef.keen(Date.now()), cooked: () => here() ? chef.since(Date.now(), S.cooked) : S.cooked, went, gap: () => chef ? chef.gap(Date.now()) : 2500, put: () => here() ? chef.state(Date.now()).put : [], state: () => ({ ...(chef ? chef.state(Date.now()) : {}), want }) };
})();
