// Colours and letters the cook picked in Settings. Kept on this device only. Loaded first, so the page never flashes the wrong look.
const Look = (() => {
  const root = document.documentElement, GROUND = { ice: '#101B23', olive: '#2F3319' };
  const choice = { palette: 'ice', font: 'laila' }, allowed = { palette: Object.keys(GROUND), font: ['laila', 'tiro'] };
  try {
    const kept = JSON.parse(localStorage.getItem('culnisense-look')) || {};
    for (const k in choice) if (allowed[k].includes(kept[k])) choice[k] = kept[k];
  } catch (_) {}
  function apply() {
    Object.assign(root.dataset, choice);
    document.querySelector('meta[name=theme-color]').content = GROUND[choice.palette];
  }
  apply();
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
