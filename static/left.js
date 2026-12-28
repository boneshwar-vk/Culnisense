// The left panel, and the pages it opens: a past chat, saved dishes, profile, own recipes and models.

// ---- what you have cooked (kept only on this device) ----
function learned() {
  try {
    const all = JSON.parse(localStorage.getItem('culnisense-learned'));
    return all && typeof all === 'object' ? all : {};
  } catch (_) { return {}; }
}
function learn(id) {
  const all = learned(); all[id] = (Number(all[id]) || 0) + 1;
  try { localStorage.setItem('culnisense-learned', JSON.stringify(all)); } catch (_) {}
}

// A conversation: who on the left, the words beside it. The name is shown once when somebody says several things in a row.
function chatLines(chat) {
  const out = document.createDocumentFragment();
  let before = '';
  for (const l of chat.lines) {
    const row = el('div', 'said ' + l.who);
    row.append(el('b', l.who === before ? 'same' : '', l.who === 'you' ? S.t.you : 'Culnisense'), el('p', '', l.text));
    out.append(row); before = l.who;
  }
  return out;
}

(() => {
  const icon = name => { const t = document.createElement('template'); t.innerHTML = `<svg class="i" aria-hidden="true">${name === 'home' ? '<path d="M4 11.500 12 4l8 7.500M6 10v10h12V10"/>' : `<use href="#i-${name}"/>`}</svg>`; return t.content.firstChild; };
  const word = (tag, key, cls = '') => { const w = el(tag, cls, S.t[key]); w.dataset.t = key; return w; };      // changes with the language
  const put = (box, ...parts) => { box.append(...parts.flat().filter(Boolean)); return box; };
  const phone = () => document.body.dataset.size === 'phone';
  const strip = () => document.body.dataset.left === 'strip';
  // Is there anything new to draw in this box? Drawing it again for nothing would lose the focus and a half done tap.
  const fresh = (box, ...facts) => { const now = JSON.stringify([S.lang, S.t.undo, ...facts]); return box.dataset.now !== now && !!(box.dataset.now = now); };
  function button(cls, act, ...inside) { const b = put(el('button', cls), ...inside); b.onclick = () => act(b); return b; }
  // Everything that changes the centre asks first when a pan is on, and on a phone the drawer then gets out of the way.
  const leave = (b, act) => go(b, () => { act(); if (phone()) panel('left', 'off'); });

  // ---- names, dates ----
  const nameOf = (id, other) => Records.dishName(id, other);
  function day(at) {
    const midnight = t => new Date(t).setHours(0, 0, 0, 0), then = new Date(at), ago = Math.round((midnight(Date.now()) - midnight(at)) / 864e5);
    const text = ago === 0 || ago === 1 ? Local.near(-ago)
      : Local.date(then, { day: 'numeric', month: 'long', ...(then.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) });
    return text.charAt(0).toLocaleUpperCase() + text.slice(1);
  }
  const clock = at => Local.clock(new Date(at));
  const running = chat => !!S.recipe && Records.current === chat;
  const stepOf = chat => `${S.t.step} ${Math.min(chat.step + 1, chat.steps || chat.step + 1)} / ${chat.steps}`;

  // ---- lists whose rows can be taken away. For six seconds the row says so and can be brought back; nothing pops up. ----
  const gone = [];                                    // {kind, id, at: place in the list, back, timer}
  function takeAway(kind, id, at, remove) {           // noted first, because removing draws the list at once
    const g = { kind, id, at };
    g.timer = setTimeout(() => { drop(g); draw(); }, 6000);
    gone.push(g); g.back = remove(); draw();
  }
  function drop(g) {
    const i = gone.indexOf(g); if (i < 0) return;
    clearTimeout(g.timer); gone.splice(i, 1);
    gone.forEach(o => { if (o.kind === g.kind && o.at > g.at) o.at--; });
  }
  function bringBack(g) {
    const later = gone.filter(o => o.kind === g.kind && o.at > g.at);
    drop(g); later.forEach(o => o.at++); g.back(); draw();
  }
  const forget = () => { gone.forEach(g => clearTimeout(g.timer)); gone.length = 0; };
  // items: [{id, name, sub, on}]. look: draws what stands in a row; its buttons are named here, so that the focus finds them again
  function rows(box, kind, items, { open, remove, look }) {
    const list = [...items];
    gone.filter(g => g.kind === kind).sort((a, b) => a.at - b.at).forEach(g => list.splice(Math.min(g.at, list.length), 0, { id: g.id, gone: g }));
    if (!fresh(box, list.map(r => [r.id, r.name, r.sub, r.on, !!r.gone]))) return;
    const held = box.contains(document.activeElement) ? document.activeElement.dataset.key : null, top = box.scrollTop;
    box.replaceChildren(...list.map((r, at) => {
      const row = el('li', 'l-row' + (r.on ? ' on' : ''));
      if (r.gone) {
        const undo = button('link', () => bringBack(r.gone), el('span', '', S.t.undo));
        undo.dataset.key = 'undo ' + r.id; row.classList.add('gone');
        return put(row, put(el('span', 'mist'), S.t.removed), undo);
      }
      if (look) {
        put(row, look(r, () => takeAway(kind, r.id, at, () => remove(r)))); row.className = '';
        row.querySelector('.name').dataset.key = 'open ' + r.id; row.querySelector('.keep').dataset.key = 'gone ' + r.id; return row;
      }
      const main = button('l-open', b => open(r, b), el('span', 'l-name', r.name), r.sub && el('span', 'mist', r.sub));
      main.dataset.key = 'open ' + r.id; if (r.on) main.setAttribute('aria-current', 'true');
      const x = button('l-x', () => takeAway(kind, r.id, at, () => remove(r)), icon('x'));
      x.title = S.t.remove; x.setAttribute('aria-label', `${S.t.remove}: ${r.name}`); x.dataset.key = 'gone ' + r.id;
      return put(row, main, x);
    }));
    box.scrollTop = top;
    if (!held) return;
    const [what, id] = [held.slice(0, 4), held.slice(5)], find = k => box.querySelector(`[data-key="${CSS.escape(k)}"]`);
    const to = find(held) || (what === 'gone' && find('undo ' + id)) || find('open ' + id) || box.querySelector('button');
    if (to) to.focus({ preventScroll: true });
  }

  // ---- the panel ----
  const NAV = [                                       // the name above leads home; folded, there is no room for it, so the first picture does
    ['home', 'home', () => view('browse')], ['newchat', 'plus', () => { Records.close(); view('new'); }], ['inventory', 'rack', () => view('inventory')],
    ['search', 'find', () => view('search')], ['profile', 'me', () => view('profile')], ['saved', 'save', () => view('saved')],
    ['byom', 'own', () => show('add')]
  ];
  const NAME = { byom: 'yourrecipes' };                // what a cook looks for stands first, the short word for it below
  const fold = button('quiet sq l-fold', () => panel('left', phone() ? 'off' : strip() ? 'open' : 'strip'), icon('menu'), icon('x'));
  const brand = button('l-brand', b => leave(b, () => view('browse')), 'Culnisense');
  const nav = el('nav', 'l-nav'), links = {};
  for (const [key, pic, act] of NAV) {
    const words = put(el('span', 'l-words'), word('span', NAME[key] || key), key === 'byom' && word('small', 'byom', 'mist'));
    nav.append(links[key] = button('l-link', b => leave(b, act), icon(pic), words));
  }
  links.home.classList.add('l-home');
  $('tohome').onclick = () => leave($('tohome'), () => view('browse'));
  const chatsIcon = button('l-link l-chats', () => { panel('left', 'open'); list.querySelector('button')?.focus(); }, icon('chats'));
  nav.append(chatsIcon);
  const list = el('ul', 'l-list'), none = word('p', 'nochats', 'mist'), title = word('h2', 'yourdishes', 'mist');
  const credits = el('div'); credits.id = 'credits';
  title.id = 'l-title'; list.setAttribute('aria-labelledby', 'l-title');
  put($('left'), put(el('header', 'l-top'), brand, fold), nav, put(el('section', 'l-past'), title, none, list), credits);

  function openChat(r, b) {
    if (running(Records.get(r.id))) { if (phone()) panel('left', 'off'); return openTalk(); }      // it is the dish on the screen
    leave(b, () => view('chat', r.id));
  }
  function past() {
    const at = S.screen === 'home' && S.view === 'chat' ? S.arg : S.recipe && Records.current ? Records.current.id : null;
    const items = Records.all().map(c => ({ id: c.id, name: nameOf(c.dish, c.name), on: c.id === at,
      sub: c.steps && c.started && !c.done && (running(c) || Records.canContinue(c)) ? stepOf(c) : day(c.updated) }));
    rows(list, 'chat', items, { open: openChat, remove: r => { const chat = Records.remove(r.id); return () => Records.restore(chat); } });
    none.hidden = !!list.children.length;
  }
  function marks() {                                  // where we are, and what the icons are called
    const at = S.screen === 'add' ? 'byom' : S.screen === 'home' ? { browse: 'home', new: 'newchat' }[S.view] || S.view : '';
    for (const [key] of NAV) {
      if (key === at) links[key].setAttribute('aria-current', 'page'); else links[key].removeAttribute('aria-current');
      if (strip()) links[key].title = S.t[NAME[key] || key] || ''; else links[key].removeAttribute('title');
    }
    chatsIcon.title = S.t.yourdishes || ''; chatsIcon.setAttribute('aria-label', S.t.yourdishes || '');
    const name = S.t[phone() ? 'close' : strip() ? 'unfold' : 'fold'] || '';
    fold.title = name; fold.setAttribute('aria-label', name); fold.setAttribute('aria-expanded', String(!strip()));
  }

  // ---- one past chat, read only ----
  function chatPage() {
    const box = $('v-chat'), chat = Records.get(S.arg);
    const cont = Records.canContinue(chat), name = chat && nameOf(chat.dish, chat.name), acts = el('div', 'l-acts');
    if (!fresh(box, S.arg, name, cont, chat && chat.updated)) return;
    if (!chat) return box.replaceChildren(el('p', 'mist l-empty', S.t.chatgone));
    // The sentence is translated with its number in it, because the number stands elsewhere in other languages.
    if (cont) acts.append(button('soft primary', b => leave(b, () => resumeChat(chat.id)), S.t.contstep.replace(/\p{Nd}+/u, String(chat.step + 1))));
    acts.append(button(cont ? 'soft' : 'soft primary', b => leave(b, () => openRecipe(chat.dish)), S.t.cookagain));
    const m = Media[chat.dish], photo = m?.image && !m.cutout && Object.assign(new Image(), { alt: '', src: m.image, onerror() { this.parentNode.remove(); } }), held = photo && put(el('span', 'l-photo'), photo);
    if (held) vegMark(chat.dish, held);
    if (photo) photo.style.objectPosition = m.focus || '';
    box.replaceChildren(put(el('header', 'l-head'), held, put(el('div'), el('h1', '', name), el('p', 'mist', `${day(chat.at)}, ${clock(chat.at)}`))), acts,
      chat.lines.length ? put(el('div', 'l-talk'), chatLines(chat)) : el('p', 'mist', S.t.nowords));
  }

  // ---- saved ----
  const savedList = el('ul', 'lines rows wide'), savedNone = el('div', 'l-nothing'), savedSome = el('div'), savedPlan = el('section', 'l-part');
  $('v-saved').classList.add('book');                  // the rows are those of a category, see home.js and home.css
  put(savedNone, word('p', 'nosaved', 'mist l-empty'), button('soft primary', b => leave(b, () => view('search')), icon('find'), word('span', 'expfind')));
  put($('v-saved'), word('h1', 'saved'), savedNone, savedSome, savedList, savedPlan);
  function savedPage() {
    const items = Records.saved().map(id => S.items.find(r => r.id === id) || { id, name: nameOf(id), minutes: 0 }).filter(r => r.name).map(r => ({ ...r, sub: Home.about(r) }));
    rows(savedList, 'saved', items, { look: (r, away) => Home.entry(r, 'saved-', '', away),
      remove: r => { Records.toggleSave(r.id); return () => Records.isSaved(r.id) || Records.toggleSave(r.id); } });
    const plan = Records.plan(), name = plan && S.t[plan.key];
    savedPlan.hidden = !name;
    if (name && fresh(savedPlan, name, plan.from)) savedPlan.replaceChildren(el('h2', '', S.t.savedplan), put(el('ul', 'l-rows'), put(el('li', 'l-row'),
      button('l-open', b => leave(b, () => view('plan', plan.key)), el('span', 'l-name', name), el('span', 'mist', `${S.t.started}: ${day(new Date(plan.from + 'T00:00').getTime())}`)))));
    savedNone.hidden = !!name || !!savedList.children.length || !S.items.length;
    if (fresh(savedSome, savedNone.hidden, S.items.map(r => r.name))) savedSome.replaceChildren(...[!savedNone.hidden && Home.starters()].filter(Boolean));
  }

  // ---- profile ----
  const part = (key, ...inside) => put(el('section', 'l-part l-pair'), word('h2', key), put(el('div'), ...inside));
  const nameField = Object.assign(el('input', 'well'), { id: 'myname', maxLength: 60, autocomplete: 'given-name', spellcheck: false });
  nameField.oninput = () => Records.setName(nameField.value);
  const heardLast = el('p', 'l-big'), cooked = el('ul', 'l-counts'), cookedNone = word('p', 'nocooked', 'mist');
  const swatch = (side, key) => put(el('span', 'l-tone'), el('i', side), word('span', key));      // the ground and the ink of that side
  function options(name, key, choices, note) {
    const set = el('div', 'l-opts'), box = word('h2', key); box.id = 'l-' + key;
    set.setAttribute('role', 'radiogroup'); set.setAttribute('aria-labelledby', box.id);
    for (const [value, label] of choices) {
      const input = Object.assign(el('input'), { type: 'radio', name, value });
      set.append(put(el('label', 'l-opt'), input, label));
    }
    return put(el('section', 'l-part l-pair'), box, note ? put(el('div'), set, word('p', note, 'mist')) : set);
  }
  const looks = el('div'); looks.id = 'settings';
  put(looks, options('palette', 'colours', [['ice', word('span', 'ice')], ['olive', word('span', 'olive')]]),
    options('home', 'homecolour', [['ivory', swatch('light', 'homeivory')], ['ice', swatch('dark', 'homeice')]], 'homewhere'),
    options('font', 'letters', [['laila', el('span', 'l-laila', 'Laila')], ['tiro', el('span', 'l-tiro', 'Tiro Devanagari')]]));
  const erase = el('button', 'soft'), erased = el('p', 'mist'); erased.setAttribute('role', 'status');
  let sure = 0;
  function calm() { clearTimeout(sure); sure = 0; erase.classList.remove('sure'); erase.textContent = S.t.delhist || ''; }
  erase.onclick = () => {
    if (!sure) {
      erased.textContent = ''; erase.classList.add('sure'); erase.textContent = S.t.delsure;
      sure = setTimeout(calm, 4000); return;
    }
    calm(); forget();
    try { localStorage.removeItem('culnisense-learned'); } catch (_) {}
    nameField.value = ''; Records.clear(); draw();
    erased.textContent = S.t.deldone;
  };
  const code = Object.assign(word('a', 'srccode', 'link'), { href: 'https://github.com/boneshwar-vk/Culnisense', target: '_blank', rel: 'noopener', style: 'display:inline-flex;align-items:center' });
  const nameTitle = word('label', 'yourname'); nameTitle.htmlFor = 'myname';
  const how1 = el('span');                             // while nothing listens nobody is asked to speak
  const who = el('p', 'l-big'), mail = el('p', 'mist'), way = button('soft', () => !Account.me || Account.me.guest ? Account.ask() : Account.leave(), el('span'));
  put($('v-profile'), word('h1', 'profile'), part('account', who, mail, way),
    put(el('section', 'l-part l-pair'), put(el('h2'), nameTitle), put(el('div'), nameField, word('p', 'namewhere', 'mist'))),
    part('mylang', heardLast, word('p', 'langfollows', 'mist')), part('cooked', cookedNone, cooked), looks,
    part('howit', put(el('div', 'how'), how1, word('span', 'how2'), word('span', 'how3'))),
    part('hood', word('p', 'hoodline', 'mist'), button('link', () => hoodOpen(), word('span', 'openit')), put(el('p'), code)),
    part('ondevice', word('p', 'delwhat', 'mist'), erase, erased));
  function profilePage() {
    const a = Account.me, guest = !a || a.guest; how1.textContent = S.t[Voice.ready && Voice.listening ? 'how1' : 'tapdish'];
    who.textContent = guest ? S.t.signedout : a.name || a.email; mail.textContent = guest ? '' : a.email; mail.hidden = guest; way.firstChild.textContent = guest ? S.t.signin : S.t.signout;
    if (document.activeElement !== nameField) nameField.value = Records.name();
    heardLast.textContent = (S.cfg?.languages || {})[S.lang] || new Intl.DisplayNames([Local.tag()], { type: 'language' }).of(Local.tag().slice(0, 2));
    const all = learned(), done = Object.keys(all).map(id => [nameOf(id), Number(all[id]) || 0]).filter(([name, n]) => name && n > 0).sort((a, b) => b[1] - a[1]);
    cookedNone.hidden = !!done.length;
    cooked.replaceChildren(...done.map(([name, n]) => put(el('li'), el('span', '', name), el('span', 'mist', `${n} ${n === 1 ? S.t.time1 : S.t.times}`))));
  }

  // ---- your model and recipes ----
  const label = (id, key) => { const l = word('label', key); l.htmlFor = id; return l; };
  const input = (id, type, more = {}) => Object.assign(el('input'), { id, type, ...more });
  // The browser's own file button speaks the browser's language, so ours lies over it.
  function chooser(field) {
    const name = el('span'), box = put(el('label', 'l-file'), field, word('b', 'choosefile'), name);
    field.addEventListener('change', () => { name.textContent = field.files[0] ? field.files[0].name : ''; });
    return box;
  }
  const text = Object.assign(el('textarea', 'well'), { id: 'text', rows: 6 }), dictate = word('button', 'dictate', 'soft'), make = word('button', 'make', 'soft primary');
  const langs = el('select', 'well'), dubgo = word('button', 'dub', 'soft'), dubstate = el('p', 'mist'), own = el('ul', 'l-rows');
  const file = input('file', 'file', { accept: '.txt,.md,.srt,.vtt,.pdf,.png,.jpg,.jpeg' }), dubfile = input('dubfile', 'file', { accept: 'video/*' }), rights = input('rights', 'checkbox');
  const models = el('dl', 'l-models');
  dictate.id = 'dictate'; make.id = 'make'; langs.id = 'dublang'; dubgo.id = 'dubgo'; dubstate.id = 'dubstate'; dubstate.setAttribute('role', 'status');
  const mine = put(el('section', 'l-part'), word('h2', 'dishes'), word('p', 'ownwhere', 'mist'), own);
  // One page: first what a cook comes for, adding a recipe. What only a few look for is folded up below, the model last.
  put($('add'), word('h1', 'yourrecipes'),
    put(el('div', 'l-field'), label('text', 'custom'), text, dictate),
    put(el('div', 'l-field'), label('file', 'file'), chooser(file)), make, mine,
    put(el('details', 'l-dub'), word('summary', 'dub'), word('p', 'dubnote', 'mist'),
      put(el('div', 'l-field'), label('dubfile', 'choosevideo'), chooser(dubfile)),
      put(el('div', 'l-field'), label('dublang', 'mylang'), langs),
      put(el('label', 'l-opt'), rights, word('span', 'rights')), dubgo, dubstate),
    put(el('details', 'l-dub'), put(el('summary'), word('span', 'ownmodel'), word('small', 'byom', 'mist')), word('p', 'ownmodelno'), put(el('section'), word('h3', 'modeltoday'), models)));
  function ownPage() {
    rows(own, 'own', Records.recipes().map(r => ({ id: r.id, name: nameOf(r.id, r.name), sub: Array.isArray(r.steps) && r.steps.length ? `${r.steps.length} ${S.t.steps}` : '' })), {
      open: (r, b) => leave(b, () => openRecipe(r.id)),
      remove: r => { const body = Records.recipes().find(x => x.id === r.id); Records.dropRecipe(r.id); return () => Records.keepRecipe(body); } });
    mine.hidden = !own.children.length;
  }
  function modelPage() {                              // which model it is comes from the server, or is left out
    const used = S.cfg?.models || {};
    models.replaceChildren(...['ears', 'eyes', 'speech', 'voice', 'trans'].map(k => {
      const name = used[k] || (k === 'trans' && used.translation);
      return put(el('div'), el('dt', '', S.t['m' + k]), put(el('dd'), el('span', '', S.t[`m${k}do`]), name && el('span', 'mist', String(name))));
    }));
  }

  function endDictation() { const wav = Voice.endCapture(); dictate.textContent = S.t.dictate; return wav; }
  dictate.onclick = async () => {
    if (!Voice.capturing) { Voice.stop(); Voice.startCapture(); dictate.textContent = S.t.stopdict; return; }
    dictate.disabled = true;
    try {
      const out = await api('/api/dictate', form({ audio: [endDictation(), 'recipe.wav'], lang: S.want }));
      text.value = `${text.value} ${out.text}`.trim();
      if (out.detected) await setLanguage(out.lang);
    } catch (e) { notice(Local.line(e.message)); }
    finally { dictate.disabled = false; }
  };
  make.onclick = async () => {
    const fields = { text: text.value }; if (file.files[0]) fields.file = file.files[0];
    if (!text.value.trim() && !fields.file) return notice(S.t.needtext);
    notice(''); make.disabled = true; make.textContent = S.t.making;
    try {
      const out = await api('/api/import', form(fields));
      if (out.recipe) Records.keepRecipe({ ...out.recipe, id: out.id });
      text.value = ''; file.value = ''; file.dispatchEvent(new Event('change'));
      if (S.screen === 'add') await openRecipe(out.id);           // they may have gone on to something else meanwhile
    } catch (e) { const why = Local.line(e.message); notice(why); if (S.screen === 'add') say(why); }
    finally { make.disabled = false; make.textContent = S.t.make; }
  };
  dubgo.onclick = async () => {
    const video = dubfile.files[0]; if (!video) return notice(S.t.needvideo);
    notice(''); dubgo.disabled = true; dubstate.textContent = S.t.dubbing + '…';
    try {
      const { job_id } = await api('/api/dub', form({ video, lang: langs.value, rights: rights.checked }));
      for (let n = 0; n < 120; n++) {
        const s = await api('/api/dub/' + encodeURIComponent(job_id));
        dubstate.textContent = s.status === 'failed' ? S.t.dubfail : `${S.t.dubbing} ${Number(s.progress) || 0}%`;
        if (s.url) { dubstate.replaceChildren(Object.assign(el('a', 'link', S.t.getvideo), { href: s.url, target: '_blank', rel: 'noopener' })); break; }
        if (s.status === 'failed') break;
        await new Promise(r => setTimeout(r, 5000));
      }
    } catch (e) { dubstate.textContent = ''; notice(Local.line(e.message)); }
    finally { dubgo.disabled = false; }
  };

  // ---- when to draw ----
  function draw() {
    if (!S.t.newchat) return;                         // no words yet
    past(); marks();
    if (S.screen === 'add') ownPage();
    if (S.screen === 'home') ({ saved: savedPage, profile: profilePage, chat: chatPage })[S.view]?.();
  }
  addEventListener('c-language', () => {
    for (const box of [$('left'), $('v-saved'), $('v-profile'), $('add')]) box.querySelectorAll('[data-t]').forEach(w => { w.textContent = S.t[w.dataset.t] || ''; });
    if (!langs.options.length) Object.entries(S.cfg?.languages || {}).forEach(([code, name]) => langs.add(new Option(name, code)));
    langs.value = S.lang; if (Voice.capturing) dictate.textContent = S.t.stopdict; if (make.disabled) make.textContent = S.t.making;
    for (const [id, key] of [['left', 'menu'], ['trace', 'hood']]) $(id).setAttribute('aria-label', S.t[key] || '');
    calm(); modelPage(); draw();
  });
  for (const e of ['c-view', 'c-record', 'c-items', 'c-account', 'c-ears', 'c-reviews']) addEventListener(e, draw);
  addEventListener('c-view', () => { calm(); erased.textContent = ''; });
  addEventListener('c-screen', () => {
    if (S.screen !== 'add' && Voice.capturing) endDictation();        // otherwise the microphone stays with the recipe, and "stop" is not heard
    draw();
  });
  addEventListener('c-panel', marks);
  addEventListener('c-warning', () => { if (phone()) panel('left', 'off'); });
  Look.bind?.();
})();
