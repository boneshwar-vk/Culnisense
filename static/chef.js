// When Culnisense speaks at the stove, and when a step is over. One set of rules for the phone (app.js, added.js) and for AR (xr/xr.js).
// Nothing here touches the page, the clock or the network: what was seen, heard or pressed goes in, and what to do comes out, as a list of
//   { say: 'step' }           the step now, with its number            { say: 'held', id }     it is sure what the cook holds: "That is the sugar."
//   { say: 'ask', id }        not sure: "Is it sugar?"                 { say: 'what' }         no idea: "What is it?"
//   { say: 'in', id }         it went into the pan: "Sugar is in."     { say: 'later', id }    it belongs to a later step
//   { say: 'missing', id, ids }  "I did not see the salt go in."      { say: 'longer' }       the time is over and it is not done: it stays, and goes on by itself
//   { say: 'tell' }           the time is over and no camera can judge it: "Say next when it is done."
//   { say: 'soon' }           it may boil over: stay close             { say: 'rising' }       it is on its way up: said at once
//   { say: 'notyet' }         they said something like next, and the pan says no: the second time it goes on
// Nobody is asked whether a step is done. The app looks harder when its time is nearly over (keen), and goes on or says that it stays. Who disagrees says "go back".
//       { put: id }  { unput: id }  { show: id or '' }  for the screen
//   { next: true, seen }      the step is over. seen: by the camera, not because the cook said so
// Apart from these the app speaks only when it is asked something, when there is danger, and when it is stopped or the dish is done.
var Chef = (() => {
  const HIDDEN = /^(sugar|salt|sweet|jaggery|hing|water)/;          // once in the pan no camera can see these
  const ANSWER = 25000, AGAIN = 60000;                               // how long a question waits for its answer, and when the same one may be asked again
  const called = (i, what) => what.includes(i.name.toLowerCase()) || what.replace(/[^a-z0-9]/g, '').includes(i.id);      // the eyes answer in English, and an id is the English name
  // items: [{ id, name }] that this step needs. later, before: what the steps after it and before it put in. look: the camera can judge this step. minutes: how long the recipe says it takes.
  // blind: there is no camera. again: the cook came back to this step, which had been cooking for so many ms: all is in, and it stays for half a minute at least
  // rises: something in it can boil over, such as milk. calm: they were told so in this dish before, and no milk goes in now. Nor are they told while the milk is still to come. That it is rising is said all the same
  function step({ items = [], later = [], before = [], look = true, minutes = 0, rises = false, calm = false, blind = false, again = 0, now = 0 } = {}) {
    const put = new Set(), told = new Set(), held = new Set(), came = new Set(), asked = new Map(), denied = new Map(), s = { ready: 0, over: false, time: 0, soft: 0, no: 0, longer: -1e9 };
    let hand = null, odd = 0, open = null, last = null, lastIn = [], lastPut = now, warned = false, close = 0, climbs = 0, hold = 0, clear = now;      // hand: what is being held. open: the question that waits for an answer
    if (again) { items.forEach(i => put.add(i.id)); lastPut = now - again; hold = now + 30000; }
    const milk = list => list.some(i => /milk|cream/.test(i.id));
    if (!milk(items) && (calm || (milk(later) && !milk(before)))) asked.set('soon', now);      // water and black tea before the milk hardly ever boil over. If they do climb, 'rising' and the warning say so
    const left = () => items.filter(i => !put.has(i.id)), has = id => items.some(i => i.id === id), not = (id, t) => denied.get(id) > t;
    const may = (key, t, gap = AGAIN) => { if (asked.has(key) && t - asked.get(key) < gap) return false; asked.set(key, t); return true; };
    const ask = (say, t, id) => { open = { say, id, t, aloud: false }; return id === undefined ? { say } : { say, id }; };
    const waits = t => open && t - open.t < (open.aloud ? ANSWER : ANSWER * 2) ? open : null;      // the time runs from the moment it is heard
    const busy = t => { const w = waits(t); return w && w.say !== 'missing'; };
    const aloud = (say, t) => { if (open && open.say === say && !open.aloud) { open.aloud = true; open.t = t; } };      // the page: now they hear it. An "okay" before that was meant for something else
    const over = seen => { s.over = true; open = null; return [{ next: true, seen }]; };
    function goesIn(id, t, aloud = true) {
      if (!has(id) || put.has(id)) return []; put.add(id); lastPut = t; last = { id, t }; if (hand && hand.id === id) hand = null; if (open && open.id === id) open = null; s.ready = 0;
      return [{ put: id }, { show: '' }, ...(aloud ? [{ say: 'in', id }] : [])];
    }
    // A look at the hands and into the pan. out: { held, held_id: an id | 'other' | '', guessed, sure, added: [ids], in_pan: [ids] }
    function seen(out, t) {
      if (s.over) return []; const acts = [], what = String(out.held || '').toLowerCase(), old = out.held_id === 'other' && !later.some(i => i.id === out.other) && (!!out.other || [...items.filter(i => put.has(i.id)), ...before].some(i => called(i, what)));      // old: the bottle of what is already in
      const id = old ? '' : out.held_id || '', known = has(id) && !put.has(id) && !not(id, t);
      for (const i of out.added || []) if (has(i) && !put.has(i) && !not(i, t)) { if (held.has(i) || i === id || came.has(i)) acts.push(...goesIn(i, t)); else came.add(i); }      // never seen in the hand: a second look has to say so too, or see it lying there
      if (acts.length) return acts;
      if (known) {
        odd = 0; const sure = !out.guessed && out.sure === 'high';
        if (!hand || hand.id !== id) { if (hand && hand.yes) return acts; hand = { id, n: 1, at: t, sure, yes: false }; held.add(id); acts.push({ show: id }); }      // the cook has said what it is: their word counts
        else { hand.n++; hand.sure = hand.sure || sure; }
        if ((hand.sure ? t - hand.at >= 6000 && hand.n > 2 : hand.n > 1) && !hand.yes && !told.has(id)) {      // sure: it lights up on the screen, and is named aloud only when they go on holding it, as if waiting for an answer
          if (hand.sure) { told.add(id); last = { id, t }; acts.push({ say: 'held', id }); }
          else if (!busy(t) && may('ask:' + id, t)) { last = { id, t }; acts.push(ask('ask', t, id)); }
        }
      } else if (id === 'other' && !(hand && hand.yes)) {
        if (++odd >= 3 && !busy(t)) { odd = 0; const l = later.find(i => out.other ? out.other === i.id : called(i, what)); if (l ? may('later:' + l.id, t) : left().length && out.sure !== 'low' && may('what', t)) acts.push(l ? { say: 'later', id: l.id } : ask('what', t)); }
      } else if (!id) {
        odd = 0; if (out.gone === 'back') { const was = hand; hand = null; if (was && open && open.id === was.id) open = null; return was ? [...acts, { show: '' }] : acts; }      // shown and put away again
        if (hand && hand.gone && (hand.sure || hand.yes || hand.n >= 2)) return [...acts, ...goesIn(hand.id, t)];      // it was held over the pan, and now the hand is empty
        if (hand) hand.gone = true;                                  // one look without it can be a hand in the way
        return acts.concat(both(out, t));
      }
      if (hand && id) { hand.gone = false; hand.seen = t; }
      return acts.concat(both(out, t));
    }
    function both(out, t) {                                          // seen lying in the pan in two looks: it is in, without a word if it was never seen in the hand
      const now = (out.in_pan || []).filter(i => has(i) && !put.has(i) && !not(i, t)), acts = now.filter(i => lastIn.includes(i) || (came.has(i) && !(out.added || []).includes(i))).flatMap(i => goesIn(i, t, held.has(i) || came.has(i))); lastIn = now; return acts;
    }
    // "Simmer for one minute" begins when the last thing has gone in, not when the step does
    const since = (t, cooked) => put.size ? Math.min(cooked, t - lastPut) : cooked;
    // A look at the food. out: { status, view, warning, soon, rising }, as from /api/watch. same: the picture was the one before, so it proves nothing new. cooked: the time this step has been cooking, in ms
    function pan(out, t, cooked) {
      if (s.over || out.same) return []; warned = !!out.warning && !(out.listed && rises);      // tea is done just as it threatens to boil over; smoke is never a sign that something is done
      close = out.soon || out.warning ? close || t : 0;
      const late = minutes && since(t, cooked) >= minutes * 60000, early = minutes && since(t, cooked) < minutes * 30000;
      if (out.status === 'ready' || out.status === 'not_yet' || out.near) clear = t; if (out.status === 'not_yet') s.no = t;
      s.ready = out.status === 'ready' && !warned ? s.ready + 1 : 0; s.soft = !warned && (s.ready || out.near) ? s.soft + 1 : 0; climbs = out.rising ? climbs + 1 : Math.max(0, climbs - 1);
      if (s.ready >= (out.rose && !early ? 1 : early && !out.rose ? 5 : 2)) return finish(t, true);      // far earlier than the recipe says: look more often before believing it. Froth that has risen does not wait
      if (late && s.soft >= 3) return finish(t, true);                   // the time is over and it is as good as done
      if (climbs > 1 && may('rising', t, 60000)) { asked.set('soon', t); return [{ say: 'rising' }]; }      // two looks, with at most a doubtful one between them: it is on its way up, and seconds from the rim
      if (rises && !out.warning && s.ready === 0 && (out.soon || (minutes && cooked >= minutes * 36000 && cooked < minutes * 60000)) && may('soon', t, 1e9)) return [{ say: 'soon' }];
      return time(t, cooked);
    }
    // The time alone never moves a step on, and nobody is asked. When it is over and the food is not there yet, the cook hears that it takes longer. What no camera can judge is up to them, and they are told so.
    function time(t, cooked) {
      s.time = cooked; if (s.over || warned || busy(t) || holding(t) || t < hold) return [];
      const due = minutes ? since(t, cooked) >= minutes * 60000 || cooked >= minutes * 90000 : look && !blind ? t - Math.max(lastPut, clear) > 180000 : !left().length && t - lastPut > 12000;      // no time in the recipe, and the camera has not been able to tell for three minutes
      if (!due) return [];
      if (!look || blind || t - clear > 20000) return may('tell', t, Math.max(120000, minutes * 60000)) ? [{ say: 'tell' }] : [];
      if (t - s.no > 6000 || s.soft || t - s.longer < Math.max(60000, minutes * 20000)) return [];      // it is looked at right now, or this was said a short while ago
      s.longer = t; return [{ say: 'longer' }];
    }
    // The last part of the time, and as long as it takes after it: more looks, with more pictures, and a stricter eye
    const keen = t => !!minutes && !s.over && look && !blind && s.time >= Math.max(minutes * 60000 - Math.max(20000, Math.min(60000, minutes * 18000)), 0);
    // How long to wait until the next look at the food, in ms: short when it can boil over soon or the step is about to end
    const gap = (t = 0) => (close && t - close < 60000) || (rises && minutes && s.time >= minutes * 30000 && s.time <= minutes * 90000) || s.ready || s.soft ? 1000 : keen(t) ? (s.time < minutes * 60000 + 90000 ? 1400 : 2500) : 2500;
    const holding = t => hand && t - (hand.seen || hand.at || t) < 12000;      // not for ever: the looks at the hands can fail
    // It looks done: was everything put in? What nobody saw go in is named once, and gets a quarter of a minute. Then the food counts, not the list.
    function finish(t, bySight) {
      const gone = left(), ids = gone.map(i => i.id);
      if (bySight && (holding(t) || t < hold)) return [];                  // something is still in the hand, or they came back to this step just now
      if (bySight && ids.length && may('missing', t, 1e9)) { ask('missing', t, ids[0]); open.ids = ids; hold = t + 15000; return [{ say: 'missing', id: ids[0], ids }]; }
      return [...ids.flatMap(i => goesIn(i, t, false)), ...over(bySight)];
    }
    // They want to go on. out: a fresh look at the pan, or null: then their word is enough. The second time it always moves on: the cook decides.
    function next(out, t) {
      if (s.over) return [];
      if (out && out.status === 'not_yet' && !out.near && may('notyet', t, 40000)) return [{ say: 'notyet' }];
      return finish(t, false);
    }
    // yes and no answer the question that waits. Without one, a yes means nothing, and a no takes back the last name
    function yes(t) {
      const w = waits(t); if (!w || s.over) return []; open = null;
      if (w.say === 'ask') { if (hand && hand.id === w.id) { hand.yes = true; told.add(w.id); return hand.gone ? goesIn(w.id, t) : []; } return goesIn(w.id, t); }
      if (w.say === 'missing') return [...w.ids.flatMap(i => goesIn(i, t, false)), ...finish(t, false)];
      return [];
    }
    function no(t) {
      const w = waits(t); if (s.over) return []; open = null;
      if (w && w.say === 'missing') { s.ready = s.soft = 0; asked.delete('missing'); hold = t + 40000; return []; }
      const id = w ? w.id : last && t - last.t < 20000 ? last.id : ''; if (!id) return null;                                                       // not about an ingredient
      denied.set(id, t + 12000); told.delete(id); const was = put.delete(id); hand = null; lastIn = []; last = null; asked.set('what', t);
      return [...(was ? [{ unput: id }] : []), { show: '' }, ask('what', t)];
    }
    // The cook named it, asked for or not. holds: "this is butter" while showing it. Otherwise it has been added
    function named(id, t, holds = !!hand && !hand.gone) {
      if (!has(id) || s.over) return []; denied.delete(id); if (open && ['ask', 'what', 'missing'].includes(open.say)) open = null; last = { id, t };
      if (put.has(id)) return []; if (holds) { hand = { id, n: 2, sure: true, yes: true }; told.add(id); return [{ show: id }]; }
      return goesIn(id, t);
    }
    const tap = (id, t) => put.has(id) ? (put.delete(id), [{ unput: id }]) : goesIn(id, t, false);
    return { seen, pan, time, gap, keen, since, aloud, next, yes, no, named, tap, left, state: t => ({ put: [...put], hand: hand && hand.id, open: (waits(t) || {}).say || '', asked: ((w = waits(t)) => w && w.aloud ? w.say : '')(), about: open ? { id: open.id, ids: open.ids } : {}, ready: s.ready, over: s.over }) };
  }
  return { step, HIDDEN };
})();
if (typeof module !== 'undefined') module.exports = Chef;
