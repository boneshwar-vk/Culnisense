// Colours and letters the cook picked in Settings. Kept on this device only. Loaded first, so the page never flashes the wrong look.
// Home is on the dark side of the palette like every other page ("ice", called Dark), or on the light side ("ivory", called Light), see style.css.
// The phone's status bar follows the page.
const Look = (() => {
  const root = document.documentElement, GROUND = { ice: ['#FBF5E4', '#101B23'], olive: ['#FBF1CF', '#2F3319'] };      // the light side, the dark side
  const choice = { palette: 'ice', font: 'laila', home: 'ice' };                     // what a new visitor gets
  const allowed = { palette: Object.keys(GROUND), font: ['laila', 'tiro'], home: ['ivory', 'ice'] };
  try {
    const kept = JSON.parse(localStorage.getItem('culnisense-look')) || {};
    for (const k in choice) if (allowed[k].includes(kept[k])) choice[k] = kept[k];
  } catch (_) {}
  function apply() {
    Object.assign(root.dataset, choice);
    const at = document.body && document.body.dataset, light = choice.home === 'ivory' && (!at || (at.screen === 'home' && at.view === 'browse'));
    document.querySelector('meta[name=theme-color]').content = GROUND[choice.palette][light ? 0 : 1];
  }
  apply();
  for (const e of ['c-screen', 'c-view']) addEventListener(e, apply);
  function bind() {                                  // called when the profile page has drawn its choices
    for (const input of document.querySelectorAll('#settings input[type=radio]')) {
      input.checked = choice[input.name] === input.value;
      input.onchange = () => {
        choice[input.name] = input.value; apply();
        try { localStorage.setItem('culnisense-look', JSON.stringify(choice)); } catch (_) {}
      };
    }
  }
  return { bind };
})();
