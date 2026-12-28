// New chat: the voice panel stands on top, large (style.css), and here is what can be said, or tapped by a cook who would rather not speak.
(() => {
  const SAY = ['masala-chai', 'plain-dosa', 'dal-tadka', 'upma', 'poha', 'chana-masala', 'lemon-rice', 'paneer-bhurji'];      // short names, from all over
  const SHOW = ['misal-pav', 'pav-bhaji', 'paneer-butter-masala', 'rava-kesari'], tall = matchMedia('(min-height:820px)');   // photographs, where there is room below the voice panel
  const box = $('v-new'), known = id => (S.items || []).find(r => r.id === id);
  let demo = false;
  fetch('/static/demo/tea.json', { method: 'HEAD' }).then(r => { demo = r.ok; draw(); }).catch(() => {});

  const put = (node, ...parts) => { node.append(...parts.flat().filter(Boolean)); return node; };
  function button(key, cls, act, ...inside) {
    const b = put(el('button', cls), ...inside); b.dataset.key = key; b.onclick = () => go(b, act); return b;
  }
  function unfinished() {
    const c = Records.all().find(Records.canContinue);
    return c && put(el('section', 'n-on'), put(el('div'), el('p', 'mist', S.t.continue), el('h2', '', Records.dishName(c.dish, c.name)), el('p', 'mist', `${S.t.step} ${c.step + 1} / ${c.steps}`)),
      button('on', 'soft primary', () => resumeChat(c.id), S.t.resume));
  }
  function dishes() {
    const rows = SAY.map(known).filter(Boolean).map(r => put(el('li'), button(r.id, 'n-dish', () => openRecipe(r.id),
      el('span', 'n-name', r.name), r.minutes > 0 && el('span', 'mist', `${r.minutes} ${S.t.min}`))));
    return rows.length && put(el('section', 'n-say'), el('h2', '', S.t[Voice.ready && Voice.listening ? 'sayortap' : 'tapdish']), put(el('ul'), rows));
  }
  const kept = {};                                          // the same picture is used again, so nothing blinks when the page is redrawn
  function photo(id) {
    if (kept[id]) return vegMark(id, kept[id]);
    const m = Media[id], img = Object.assign(new Image(), { alt: '', width: 800, height: 600, onerror() { this.parentNode.hidden = true; } });
    img.style.objectPosition = m.focus || ''; img.src = m.image;
    const ph = kept[id] = el('span', 'n-photo'); ph.append(img); return vegMark(id, ph);
  }
  function photos() {
    const four = tall.matches ? SHOW.map(known).filter(r => r && Media[r.id]?.image) : [];
    return four.length === SHOW.length && put(el('ul', 'n-pics'), four.map(r => put(el('li'), button('pic ' + r.id, '', () => openRecipe(r.id), photo(r.id), el('span', 'n-name', r.name)))));
  }
  function ways() {
    const find = button('find', 'well n-find', () => view('search'));
    find.innerHTML = '<svg class="i" aria-hidden="true"><use href="#i-find"/></svg>'; find.append(el('span', '', S.t.search));
    return put(el('section', 'n-ways'), el('h2', '', S.t.findother), find, button('add', 'soft', () => show('add'), S.t.add),
      demo && button('demo', 'link', startDemo, S.t.trydemo));
  }
  function draw() {
    if (S.screen !== 'home' || S.view !== 'new' || !S.t.sayortap) return;
    const key = box.contains(document.activeElement) && document.activeElement.dataset.key;
    box.replaceChildren(...[unfinished(), photos(), put(el('div', 'n-two'), dishes(), ways())].filter(Boolean));
    if (key) box.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
  }
  for (const e of ['c-view', 'c-screen', 'c-language', 'c-items', 'c-record', 'c-ears']) addEventListener(e, draw);
  tall.addEventListener('change', draw);
})();
