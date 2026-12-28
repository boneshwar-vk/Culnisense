// Show each ingredient as you put it in: it is recognised and ticked off, an unclear one is guessed from its looks among what this
// step still needs, and "no, this is butter" puts a wrong name right. The same as in AR (static/xr/xr.js), for the two dishes that are cooked
// there. Nothing here holds a step up: the pan alone decides when a step is done (watch, in app.js).
const Added = window.Added = (() => {
  // [id, which line of the recipe's ingredients, what to call it, what it looks like]
  const oil = ['oil', 5, 'oil', 'cooking oil, a clear yellow liquid'], butter = ['butter', 4, 'butter', 'butter'];
  const STEPS = {
    'tea': [
      [['water', 0, 'water', 'water in a cup or jug']],
      [['leaves', 2, 'tea leaves', 'tea leaves or tea powder, dark brown'], ['sugar', 3, 'sugar', 'sugar, white crystals']],
      [['milk', 1, 'milk', 'milk']], []],
    'paneer-butter-masala': [
      [oil, butter, ['onion', 2, 'onion', 'onion, whole or chopped'], ['cashew', 3, 'cashews', 'cashew nuts'], ['cardamom', 7, 'cardamom', 'green cardamom pods']],
      [['paste', 6, 'ginger garlic paste', 'ginger garlic paste, pale and wet'], ['tomato', 1, 'tomatoes', 'tomatoes, whole or chopped'], ['salt', 15, 'salt', 'salt, a white powder']],
      [],
      [butter, ['bay', 8, 'bay leaf', 'dried bay leaf'], ['powder', 9, 'chilli powder', 'red chilli powder'], ['sweet', 12, 'sugar', 'sugar, white crystals']],
      [['paneer', 0, 'paneer', 'paneer, white cubes of fresh cheese'], ['garam', 10, 'garam masala', 'garam masala, brown spice powder'], ['methi', 11, 'kasuri methi', 'dried green fenugreek leaves'], ['cream', 13, 'cream', 'cream, a thick white liquid']]]
  };
  const NO = /(^|[\s,.])(no|nope|not|wrong|illa|illai|nahi|nahin|kaadu|alla)([\s,.!]|$)|இல்ல|தப்பு|नहीं|नाही|गलत|ಇಲ್ಲ|ಅಲ್ಲ|కాదు|అల్ల|അല്ല|না|નથી|ના|ਨਹੀਂ|ନୁହେଁ/i;
  const row = el('div', '', ''); row.id = 'adding'; row.hidden = true; $('cooking').append(row);
  let key = '', put = new Set(), shown = '', sworn = '', guess = false, label = null, asking = 0, odd = 0, lastAsk = 0, lastIn = [], seenOnce = new Set(), notIn = new Map(), notThis = new Map(), wet = 0, wetAt = 0, gap = 0;

  const list = () => S.screen === 'cooking' && !S.finished && S.recipe && (STEPS[S.recipe.id] || [])[S.step] || [];
  const past = (map, id) => { const t = map.get(id); return t && t > Date.now(); };
  const left = () => list().filter(i => !put.has(i[0])), item = id => list().find(i => i[0] === id);
  const has = (text, i) => i[2].split(' ').some(w => w.length > 2 && text.includes(w.replace(/(es|s)$/, '')));
  const that = i => /s$/.test(i[2]) ? `Those are the ${i[2]}. Put them in.` : `That is the ${i[2]}. Put it in.`;
  // An answer to the cook, or the step being read out, is heard to its end first; of what waits, only the newest is said. A correction does not wait.
  let place = 0, answer = null; const later = ms => new Promise(ok => setTimeout(ok, ms));
  async function speak(text, { now = false, still = () => true } = {}) {
    const k = key, mine = ++place, good = () => k === key && mine === place && still() && !S.paused;
    if (!now) {
      while (answer && S.clip === answer.clip && Date.now() - answer.at < 8000) await later(150);      // it is still being made
      answer = null; await Promise.race([S.clip, later(12000)]);
    }
    if (good()) say(text, { translate: true, interrupt: true, still: good });
  }
  const looks = items => Object.fromEntries(items.map(i => [i[0], i[3]]));

  function reset() {                                 // another step, or another dish
    key = `${S.recipe && S.recipe.id}|${S.run}`; put = new Set(); shown = sworn = ''; guess = false; label = null; asking = odd = wet = 0; lastIn = []; seenOnce = new Set(); notIn = new Map(); notThis = new Map();
  }
  function draw() {
    if (key !== `${S.recipe && S.recipe.id}|${S.run}`) reset();
    const items = list(); row.hidden = !items.length;
    row.replaceChildren(...items.map(i => {
      const b = el('button', put.has(i[0]) ? 'in' : shown === i[0] ? 'shown' : '', (S.recipe.ingredients || [])[i[1]] || i[2]); b.type = 'button';
      b.setAttribute('aria-pressed', String(put.has(i[0]))); b.onclick = () => { if (put.has(i[0])) put.delete(i[0]); else mark(i[0]); draw(); }; return b;      // a tap does it too, and undoes it
    }));
    const now = row.querySelector('.shown'); if (now) now.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  function mark(id) { put.add(id); if (shown === id) shown = sworn = ''; asking = 0; draw(); }
  function name(id) { label = { id, at: Date.now() }; }

  async function look() {                            // what does the cook hold, and what is in the pan?
    if (S.busy || Date.now() < S.eased || S.paused || S.screen !== 'cooking' || S.finished || !S.recipe || (!$('warn').hidden && Date.now() - S.alerted < 6000) || Date.now() - gap < 1100) return;      // a warning is heard out first
    const water = left().find(i => i[0] === 'water');            // the check of the pan says it sees water: then it is in
    if (water && S.eyes && S.eyes.at !== wetAt) { wetAt = S.eyes.at; wet = S.eyes.sure !== 'none' && /\bwater\b/i.test(S.eyes.seen) && !/\b(no|without) (visible )?water\b|\bempty\b/i.test(S.eyes.seen) ? wet + 1 : 0; if (wet >= 2) return mark('water'); }
    const items = left().filter(i => !past(notThis, i[0])); if (!items.length || Date.now() - (S.eyes ? S.eyes.at : S.stepStart) > 5000) return;      // the food itself is looked at first
    const frame = grab(); if (!frame) return;
    const mine = key; S.busy = true; gap = Date.now();
    try {
      const out = await api('/api/added', { wait: 9000, json: { lang: S.lang, frames: [frame], items: looks(items) } });
      if (mine !== key || S.paused || S.finished) return;
      if (sworn && sworn === shown && out.held) return;          // the cook has said what this is
      const id = out.held_id;
      if (out.guessed && !shown && ++odd < 2) return;            // look twice before guessing
      if (id && id !== 'other' && !put.has(id)) {
        odd = asking = 0; if (shown !== id) { shown = id; draw(); }
        if (!seenOnce.has(id)) { seenOnce.add(id); guess = !!out.guessed; name(id); speak(guess ? `That looks like ${item(id)[2]}. Put it in, or say no if it is not.` : that(item(id)), { still: () => shown === id }); }
      } else if (id === 'other') {
        if (++odd >= (out.sure === 'low' ? 3 : 2) && Date.now() - lastAsk > 15000) {
          odd = 0; lastAsk = Date.now(); shown = ''; draw(); const held = String(out.held).toLowerCase(), soon = (STEPS[S.recipe.id][S.step + 1] || []).find(i => has(held, i));
          if (soon) speak(`That is for the next step. First add the ${items[0][2]}.`);
          else { asking = Date.now(); speak(out.sure === 'high' ? `I see ${out.held}. This step does not need it. If I am wrong, tell me what it is.` : 'I cannot tell what that is. What are you adding?'); }
        }
      } else { odd = 0; if (shown) { const i = shown; mark(i); name(i); } }                   // it was shown, and now the hand is empty
      for (const i of out.in_pan) if (item(i) && !put.has(i) && !past(notIn, i) && (seenOnce.has(i) || lastIn.includes(i))) { mark(i); name(i); }
      lastIn = out.in_pan;
    } catch (e) { if ([402, 429].includes(e.status)) gap = Date.now() + 60000; }      // too many looks: a tap still ticks things off. The check of the pan says when there is no connection or no credit
    finally { S.busy = false; }
  }

  async function which(text, not = '') {             // "this is butter", "vennai potten": which one is meant?
    const items = left().filter(i => i[0] !== not); if (!items.length) return ''; const hit = items.filter(i => has(text.toLowerCase(), i)); if (hit.length === 1) return hit[0][0];
    const out = await api('/api/name', { wait: 9000, json: { heard: text.slice(0, 300), items: looks(items) } }).catch(() => null); return out && item(out.id) ? out.id : '';
  }
  const fresh = () => label && Date.now() - label.at < 20000 && item(label.id);
  async function wrong(text) {                       // the last name is taken back, and the right one takes its place
    const { id } = label, was = put.has(id), low = text.toLowerCase(), mine = key;
    if (has(low, item(id)) && !/\bnot\b/.test(low) && !left().some(i => i[0] !== id && has(low, i))) { if (!was) sworn = id; return; }      // said again: it is already called that
    label = null; Voice.stop(); put.delete(id); seenOnce.delete(id); lastIn = []; shown = sworn = ''; guess = false; notIn.set(id, Date.now() + 12000); draw();
    const right = text.trim().split(/\s+/).length > 1 ? await which(text, id) : ''; if (mine !== key) return;
    if (!right) { notThis.set(id, Date.now() + 8000); asking = lastAsk = Date.now(); return speak('Sorry. What is it?', { now: true }); }
    if (was) { mark(right); return speak(`Sorry. ${item(right)[2][0].toUpperCase()}${item(right)[2].slice(1)} it is.`, { now: true }); }
    shown = sworn = right; seenOnce.add(right); name(right); draw(); speak(`Sorry. ${that(item(right))}`, { now: true });
  }
  // Something was said. True if it was about an ingredient, so that nothing else is done with it.
  async function heard(out, whileSpeaking) {
    const text = out.heard || '', i = out.intent; if (!text || !list().length || S.paused || ['stop', 'wait', 'resume'].includes(i)) return false;
    const question = /\?|\b(how|what|when|should|can|do i)\b/i.test(text), echo = /say no if|put (it|them) in|tell me what it is/i.test(text);
    const done = () => { S.heard = text; Records.line('you', text); if (out.detected) setLanguage(out.lang); return true; };
    if (fresh() && (i === 'no' || NO.test(text)) && !question && !echo) { done(); await wrong(text); return true; }
    if (question && out.reply && !whileSpeaking) answer = { clip: S.clip, at: Date.now() };
    if (whileSpeaking || echo || i === 'previous' || i === 'repeat' || !left().length) return false;
    const asked = asking && Date.now() - asking < 25000, says = /\b(add|added|adding|put|this is|it is|that is)\b/i.test(text) && !question, few = text.split(/\s+/).length <= 4 && ['ignore', 'question', 'choose'].includes(i);
    if (!asked && !says && !few) return false;
    const mine = key, id = await which(text); if (!id || mine !== key) return false; done(); mark(id); return true;
  }

  for (const e of ['c-step', 'c-screen', 'c-language']) addEventListener(e, draw);
  setInterval(look, 400);
  return { heard, state: () => ({ put: [...put], shown, guess, asking: !!asking }) };
})();
