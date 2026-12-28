// The right panel: Share, then Recipe, Images and Videos of one dish. In a strip it is four icons.
// Nothing here may cover the voice bar, make a sound, or keep a camera picture.
const Side = (() => {
  const root = $('right'), TABS = ['docs', 'images', 'videos'], ICON = { docs: 'docs', images: 'pics', videos: 'play' };
  const PLAYER = 'https://www.youtube-nocookie.com', YT = /^[\w-]{11}$/;
  const ticked = {}, bodies = {}, failed = {};         // ingredients ticked off, by dish; dishes already fetched, by dish and language
  let tab = 'docs', last = '', drawn = '', big = null, player = null, draft = '', touched = 0;

  // ---- the frame: made once, so a tap never lands on something that was just replaced ----
  const button = (cls, act, text = '') => { const b = el('button', cls, text); b.type = 'button'; b.onclick = act; return b; };
  function icon(name) {
    const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), u = document.createElementNS(NS, 'use');
    s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#i-' + name); s.append(u);
    return s;
  }
  const strip = el('div', 'side-strip'), open = el('div', 'side-open');
  const share = button('soft side-share', () => shareShown(share)), fold = button('quiet', () => { panel('right', 'strip'); if (strip.offsetWidth) icons[tab].focus(); });
  const byHand = el('div', 'side-hand'), said = el('p', 'sr'), list = el('div', 'side-tabs'), box = el('div', 'side-panel');
  byHand.hidden = true; said.setAttribute('role', 'status'); list.setAttribute('role', 'tablist');
  box.id = 'sidepanel'; box.setAttribute('role', 'tabpanel');
  for (const kind of ['pointerdown', 'wheel', 'keydown']) box.addEventListener(kind, () => touched = Date.now(), { passive: true });
  const tabs = {}, icons = {};
  for (const t of TABS) {
    const b = tabs[t] = button('side-tab', () => choose(t));
    b.id = 'side-' + t; b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', 'sidepanel'); list.append(b);
  }
  list.onkeydown = e => {
    const n = TABS.indexOf(tab), to = { ArrowRight: n + 1, ArrowLeft: n + 2, Home: 0, End: 2 }[e.key];
    if (to === undefined) return;
    e.preventDefault(); choose(TABS[to % 3]); tabs[tab].focus();
  };
  icons.share = button('side-icon', () => { panel('right', 'open'); share.focus(); shareShown(share); });
  icons.share.append(icon('share'));
  for (const t of TABS) { icons[t] = button('side-icon', () => { choose(t); panel('right', 'open'); tabs[t].focus(); }); icons[t].append(icon(ICON[t])); }
  strip.append(icons.share, ...TABS.map(t => icons[t]));
  const top = el('div', 'side-top'); top.append(share, fold);
  open.append(top, byHand, said, list, box); root.append(strip, open);

  function choose(t) { if (t !== tab) { tab = t; big = null; } render(); }

  // ---- which dish ----
  const chatShown = () => !S.recipe && S.screen === 'home' && S.view === 'chat' ? Records.get(S.arg) : null;
  function shown() {
    if (S.recipe) return last = S.recipe.id;
    const chat = chatShown();
    return chat ? chat.dish || '' : last;
  }
  const media = id => (typeof Media === 'object' && Media && Media[id]) || {};
  const words = step => step.say || step.do || '';     // a recipe kept in the browser has only its first words
  const ownBody = id => Records.recipes().find(r => r.id === id);
  function body(id) {
    if (S.recipe && S.recipe.id === id) return S.recipe;
    const key = id + '|' + S.lang;
    if (bodies[key] || failed[key]) return bodies[key];
    failed[key] = 'asked';
    fetchRecipe(id, S.lang).then(r => { bodies[key] = r; delete failed[key]; }, () => {
      bodies[key] = ownBody(id); failed[key] = 'failed';       // the server may have forgotten an own recipe
    }).then(() => render());
  }

  // ---- drawing: only when something this tab shows has changed, or a playing video would start again at every spoken line ----
  function render() {
    if (!S.t.docs) return;
    const id = shown(), r = id && body(id);
    const free = S.screen !== 'camera' && S.screen !== 'cooking';                    // no reviews here while there is a pan on
    const mine = !!S.recipe, snaps = mine ? S.snaps || [] : [], vids = id ? videos(id) : [];
    const now = JSON.stringify([tab, id, S.lang, mine, !!r, failed[id + '|' + S.lang],
      tab === 'images' && [snaps.map(s => s.step), big && big.key, media(id).image, S.screen === 'cooking'], tab === 'videos' && vids, tab === 'docs' && free]);
    if (now !== drawn) {
      const same = drawn && JSON.parse(drawn).slice(0, 2).join() === [tab, id].join(), at = same ? box.scrollTop : 0;
      if (!same) { if (big && big.dish !== id) big = null; draft = ''; }
      drawn = now; closePlayer(); label();
      box.replaceChildren(...(!id ? [el('p', 'mist', S.t.sidenone)] : [mine ? '' : el('h2', '', r ? r.name : nameOf(id)),
        ...(!r ? failed[id + '|' + S.lang] === 'failed' ? lost(id) : [] : tab === 'docs' ? [...docs(r), free && Reviews.can(id) && Reviews.box(id)] : tab === 'images' ? images(r, snaps) : watchList(r, vids))]).filter(Boolean));
      box.scrollTop = at;
    }
    if (tab === 'docs') mark();
  }
  function label() {
    if (!share.dataset.busy) share.textContent = S.t.share;
    fold.replaceChildren(icon(document.body.dataset.size === 'phone' ? 'x' : 'menu')); fold.title = S.t.close; fold.setAttribute('aria-label', S.t.close); root.setAttribute('aria-label', TABS.map(t => S.t[t]).join(', '));
    for (const t of TABS) {
      tabs[t].textContent = S.t[t]; tabs[t].setAttribute('aria-selected', t === tab); tabs[t].tabIndex = t === tab ? 0 : -1;
      icons[t].title = S.t[t]; icons[t].setAttribute('aria-label', S.t[t]);
    }
    icons.share.title = S.t.share; icons.share.setAttribute('aria-label', S.t.share);
    box.setAttribute('aria-labelledby', 'side-' + tab);
  }
  const nameOf = id => Records.dishName(id);
  const lost = id => [el('p', 'mist', S.t.sidefail), button('link', () => { delete failed[id + '|' + S.lang]; render(); }, S.t.tryagain)];

  // ---- docs ----
  function docs(r) {
    const off = ticked[r.id] = ticked[r.id] || new Set(), ing = el('ul', 'side-ing'), steps = el('ol', 'side-steps');
    r.ingredients.forEach((text, i) => {
      const li = el('li', ''), b = button('', () => { off.has(i) ? off.delete(i) : off.add(i); b.setAttribute('aria-pressed', off.has(i)); });
      b.append(el('i', ''), el('span', '', text)); b.setAttribute('aria-pressed', off.has(i)); li.append(b); ing.append(li);
    });
    r.steps.forEach((s, i) => {
      const li = el('li', ''), text = el('span', '', words(s));
      text.append(' ', el('b', '')); li.append(el('span', 'no', `${i + 1}.`), text); steps.append(li);
    });
    const missing = r.missing && r.missing.length ? [el('h3', '', S.t.missing), list_(r.missing)] : [];
    const copy = button('link', () => put(ingredientsText(r)).then(ok => ok ? flash(copy, 'copied', 'copying') : hand(ingredientsText(r))), S.t.copying);
    return [r.ingredients.length && el('h3', '', S.t.ingredients), r.ingredients.length && ing, r.ingredients.length && copy, ...missing, el('h3', '', S.t.stepshead), steps];
  }
  function list_(lines) { const ul = el('ul', 'side-lines'); ul.append(...lines.map(l => el('li', '', l))); return ul; }
  // Done and now are told by a word, a tick, weight and a sunk row. The row in hand stays in sight unless the cook is reading here.
  function mark() {
    const live = S.recipe && S.screen === 'cooking';
    let now = null;
    box.querySelectorAll('.side-steps li').forEach((li, i) => {
      const state = !live ? '' : S.finished || i < S.step ? 'done' : i === S.step ? 'now' : '';
      if (state === 'now') { now = li; li.setAttribute('aria-current', 'step'); } else li.removeAttribute('aria-current');
      if (li.dataset.is !== state && state === 'now' && Date.now() - touched > 10000) setTimeout(() => near(li));
      li.dataset.is = state; li.querySelector('b').textContent = state === 'done' ? S.t.stepdone : state === 'now' ? S.t.now : '';
    });
    return now;
  }
  function near(li) {
    const a = box.getBoundingClientRect(), b = li.getBoundingClientRect();
    if (b.top < a.top || b.bottom > a.bottom) box.scrollTop += b.top - a.top - a.height / 4;
  }

  // ---- images: words in place of one that does not load ----
  const photo = (src, alt, onerror) => Object.assign(new Image(), { onerror, alt, src });
  function picture(dish, key, src, alt, cls, caption) {
    const f = el('figure', cls), b = button('', () => { big = { dish, key }; render(); box.querySelector('.link').focus(); });
    b.className = 'frame'; b.append(photo(src, alt, () => f.replaceWith(el('p', 'mist', S.t.nopicture)))); vegMark(dish, b); if (key === 'dish') b.firstChild.style.objectPosition = media(dish).focus || ''; b.title = S.t.enlarge; f.append(b);
    if (caption) f.append(el('figcaption', '', caption));
    return f;
  }
  function images(r, snaps) {
    const m = media(r.id), look = (m.cutout ? 'cutout ' : '') + (m.round ? 'round' : ''), stepName = s => `${S.t.step} ${s.step + 1}`;
    if (big) {
      const snap = snaps[big.key], close = button('link', () => { big = null; render(); }, S.t.back);
      if (snap || big.key === 'dish') {
        const f = el('figure', 'large ' + (snap ? '' : look)), frame = el('div', 'frame');
        frame.append(photo(snap ? snap.url : m.image, snap ? S.t.yourpan : r.name, () => f.replaceWith(el('p', 'mist', S.t.nopicture)))); vegMark(r.id, frame);
        f.append(frame, el('figcaption', '', snap ? `${S.t.yourpan}, ${stepName(snap).toLocaleLowerCase()}` : m.credit ? Local.line(m.credit) : r.name));
        return [close, f];
      }
      big = null;
    }
    const out = [m.image ? picture(r.id, 'dish', m.image, r.name, 'whole ' + look, m.credit && Local.line(m.credit)) : el('p', 'mist', S.t.nopicture)];
    if (snaps.length) {
      const grid = el('div', 'side-grid');
      grid.append(...snaps.map((s, n) => picture(r.id, n, s.url, `${S.t.yourpan}, ${stepName(s)}`, '', stepName(s))));
      out.push(el('h3', '', S.t.yourpan), grid, el('p', 'mist', S.t.panstays));
    } else if (S.recipe && S.screen === 'cooking') out.push(el('h3', '', S.t.yourpan), el('p', 'mist', `${S.t.panlater} ${S.t.panstays}`));
    return out;
  }

  // ---- videos ----
  // Only links that lead to one video count: youtu.be/ID, watch?v=ID, shorts/ID and embed/ID.
  function youtubeId(text) {
    let u; text = text.trim();
    try { u = new URL(/^https?:\/\//i.test(text) ? text : 'https://' + text); } catch (_) { return ''; }
    const host = u.hostname.replace(/^(www|m)\./, ''), [, kind, name] = u.pathname.split('/');
    const id = host === 'youtu.be' ? kind : !['youtube.com', 'youtube-nocookie.com'].includes(host) ? ''
      : kind === 'watch' ? u.searchParams.get('v') : ['shorts', 'embed'].includes(kind) ? name : '';
    return YT.test(id || '') ? id : '';
  }
  function videos(id) {
    const good = v => v && (YT.test(v.id || '') || /^\/static\//.test(v.src || ''));
    const chosen = (media(id).videos || []).filter(good), have = new Set(chosen.map(v => v.id));
    return [...chosen, ...Records.videos(id).filter(v => good(v) && !have.has(v.id)).map(v => ({ id: v.id, title: v.title, own: true }))];
  }
  function away(text, url) {
    const a = el('a', 'link', text); a.href = url; a.target = '_blank'; a.rel = 'noopener';
    return a;
  }
  function watchList(r, vids) {
    const rows = el('ul', 'side-videos');
    let n = 0;
    rows.append(...vids.map(v => {
      const li = el('li', ''), row = el('div', 'row'), title = v.title || S.t[v.label] || `${S.t.ytvideo} ${++n}`;
      const play = button('play', () => player && player.li === li ? closePlayer() : openPlayer(li, play, v, title, r.id));
      play.append(icon('play'), el('span', '', title)); play.setAttribute('aria-expanded', false); row.append(play);
      if (v.own) row.append(button('link', () => { Records.removeVideo(r.id, v.id); render(); tabs.videos.focus(); }, S.t.remove));
      li.append(row);
      return li;
    }));
    const f = el('form', 'side-add'), name = el('label', '', S.t.ytpaste), field = el('input', 'well'), wrong = el('p', 'wrong');
    name.htmlFor = field.id = 'side-link'; field.type = 'text'; field.inputMode = 'url'; field.autocomplete = 'off'; field.spellcheck = false; field.value = draft;
    wrong.id = 'side-wrong'; wrong.setAttribute('role', 'alert'); field.setAttribute('aria-describedby', wrong.id);
    field.oninput = () => { draft = field.value; wrong.textContent = ''; field.removeAttribute('aria-invalid'); };
    f.noValidate = true;
    f.onsubmit = e => {
      e.preventDefault();
      const id = youtubeId(field.value), have = videos(r.id).some(v => v.id === id);
      if (!id || have) { wrong.textContent = id ? S.t.ythave : S.t.ytbad; field.setAttribute('aria-invalid', true); return field.focus(); }
      draft = ''; Records.addVideo(r.id, { id, title: '' }); render();
      const all = box.querySelectorAll('.play'); if (all.length) all[all.length - 1].focus();
    };
    const add = el('button', 'soft', S.t.ytadd); f.append(name, field, wrong, add);
    return [vids.length ? rows : el('p', 'mist', S.t.novideos), vids.length && el('p', 'mist', S.t.muted), f,
      away(S.t.ytsearch, 'https://www.youtube.com/results?search_query=' + encodeURIComponent(r.name + ' recipe')), el('p', 'mist away', S.t.ytaway)];
  }
  // The microphone would hear a video say "next" and skip a step, so a video is kept silent for as long as it is open.
  function openPlayer(li, play, v, title, dish) {
    closePlayer();
    const slot = el('div', 'slot');
    let screen, timer;
    if (v.id) {
      screen = el('iframe', '');
      const send = msg => screen.contentWindow && screen.contentWindow.postMessage(JSON.stringify(msg), PLAYER);
      const hush = () => { send({ event: 'listening', id: 1, channel: 'widget' }); send({ event: 'command', func: 'mute', args: [] }); };
      screen.onload = () => { hush(); clearInterval(timer); if (player) player.timer = timer = setInterval(hush, 1000); };
      Object.assign(screen, { title, allow: 'autoplay; encrypted-media; picture-in-picture', referrerPolicy: 'strict-origin-when-cross-origin', allowFullscreen: false });
      screen.src = `${PLAYER}/embed/${v.id}?enablejsapi=1&mute=1&autoplay=1&playsinline=1&cc_load_policy=1`;
    } else {
      screen = Object.assign(el('video', ''), { muted: true, defaultMuted: true, controls: true, playsInline: true, autoplay: true, src: v.src, disablePictureInPicture: true });
      screen.setAttribute('controlsList', 'nofullscreen noremoteplayback');       // full screen would cover Stop
      screen.setAttribute('aria-label', title);
      screen.onvolumechange = () => { if (!screen.muted) screen.muted = true; };
    }
    const film = el('span', 'side-film'); film.append(screen); slot.append(vegMark(dish, film));
    const links = el('div', 'row'); links.append(button('link', () => { closePlayer(); play.focus(); }, S.t.close));
    if (v.id) links.prepend(away(S.t.ytopen, 'https://www.youtube.com/watch?v=' + v.id));
    slot.append(links); li.append(slot);
    player = { li, slot, play, screen, timer }; play.setAttribute('aria-expanded', true);
  }
  function closePlayer() {
    if (!player) return;
    const p = player; player = null;
    clearInterval(p.timer);
    if (p.screen.pause) { p.screen.pause(); p.screen.removeAttribute('src'); }
    p.slot.remove(); p.play.setAttribute('aria-expanded', false);
  }

  // ---- share: words and links only, never a camera picture ----
  const ingredientsText = r => [r.name, ...r.ingredients.map(i => '- ' + i)].join('\n');
  const recipeText = r => [ingredientsText(r), '', S.t.stepshead, ...r.steps.map((s, i) => `${i + 1}. ${words(s)}`)].join('\n');
  const chatName = c => Records.dishName(c.dish, c.name) || 'Culnisense';
  const chatText = c => [chatName(c), ...c.lines.map(l => `${l.who === 'you' ? S.t.you : 'Culnisense'}: ${l.text}`)].filter(Boolean).join('\n');
  async function put(text) { try { await navigator.clipboard.writeText(text); return true; } catch (_) { return false; } }
  function flash(b, key, back) {
    clearTimeout(b.timer); b.dataset.busy = 1; b.textContent = said.textContent = S.t[key];
    b.timer = setTimeout(() => { delete b.dataset.busy; b.textContent = S.t[back]; said.textContent = ''; }, 3000);
  }
  // The last resort where the browser allows neither sharing nor copying: the words in a field, already selected.
  function hand(text) {
    panel('right', 'open');
    const field = Object.assign(el('textarea', 'well'), { readOnly: true, value: text, rows: text.includes('\n') ? 5 : 2 });
    field.setAttribute('aria-label', S.t.copythis); field.onfocus = () => field.select();
    byHand.replaceChildren(el('span', '', S.t.copythis), field, button('link', () => { byHand.hidden = true; }, S.t.close));
    byHand.hidden = false; field.focus(); field.scrollTop = 0;
  }
  // Returns shared, copied, field or cancelled. b is the button that says "copied"; back is its own word.
  async function send(what, b, back) {
    byHand.hidden = true;
    clearTimeout(share.timer); delete share.dataset.busy; share.textContent = S.t.share;
    if (navigator.share) {
      try { await navigator.share(what); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'cancelled'; }
    }
    const text = what.url || what.text;
    if (!await put(text)) { hand(text); return 'field'; }
    if (b) flash(b, what.url ? 'sharedlink' : 'sharedtext', back);
    return 'copied';
  }
  function shareShown(b) {
    const chat = chatShown(), id = shown(), r = id && body(id);
    if (chat) return send({ title: chatName(chat), text: chatText(chat) }, b, 'share');
    if (id && (S.items || []).some(d => d.id === id) && !ownBody(id))
      return send({ title: r ? r.name : nameOf(id), url: `${location.origin}/app/${encodeURIComponent(id)}` }, b, 'share');
    if (r) return send({ title: r.name, text: recipeText(r) }, b, 'share');    // an own recipe is not on the server for others
    return send({ title: 'Culnisense', url: location.origin + '/' }, b, 'share');
  }

  // ---- what the rest of the app says ----
  for (const e of ['c-language', 'c-items', 'c-view', 'c-screen', 'c-step', 'c-record']) addEventListener(e, () => render());
  addEventListener('c-panel', () => { if (S.t.share) label(); if (document.body.dataset.right !== 'open') closePlayer(); });
  addEventListener('c-warning', () => {
    closePlayer(); byHand.hidden = true;
    if (big) { big = null; render(); }
    if (document.body.dataset.size === 'phone' && document.body.dataset.right === 'open') panel('right', 'strip');
  });
  box.addEventListener('keydown', e => { if (e.key === 'Escape' && (big || player)) { e.stopPropagation(); closePlayer(); big = null; render(); } });
  render();
  return { shareChat: (chat, b, back) => send({ title: chatName(chat), text: chatText(chat) }, b, back), youtubeId };
})();
// Left's Share of an old chat. Pass the pressed button and the key of its word, and it says "Text copied" for 3 seconds.
function shareChat(chat, button = null, back = 'share') { return Side.shareChat(chat, button, back); }
