// The kinds of food on the home page. A dish can be in several, for example West and Jain.
// Jain: no onion, garlic, ginger, potato or any other root, no egg, and nothing many Jain homes avoid (cabbage, brinjal,
// sabudana, bought batter). Vrat: no grain, dal, ordinary salt, turmeric, onion or garlic. When in doubt a dish stays out.
// tests/test_kitchens.py reads these lists and looks for forbidden words in the recipes, so keep each list on one line.
const Kitchens = (() => {
  const LIST = [
    { key: 'south', tag: 'tagsouth', title: 'kitsouth', dish: 'veg-biryani', ids: ['veg-biryani', 'plain-dosa', 'onion-sambar', 'upma', 'rasam', 'lemon-rice', 'tomato-rice', 'curd-rice', 'cabbage-poriyal', 'filter-coffee', 'semiya-payasam', 'rava-kesari', 'sweet-pongal'] },
    { key: 'north', tag: 'tagnorth', title: 'kitnorth', dish: 'paneer-butter-masala', ids: ['paneer-butter-masala', 'chana-masala', 'dal-tadka', 'aloo-gobi', 'aloo-jeera', 'bhindi-fry', 'paneer-bhurji', 'jeera-rice', 'vegetable-pulao', 'khichdi', 'besan-chilla', 'vrat-aloo', 'rajma-masala', 'palak-paneer', 'moong-dal-chilla', 'peri-peri-aloo-paratha'] },
    { key: 'jain', tag: 'tagjain', title: 'kitjain', note: 'jainnote', dish: 'sev-tameta', ids: ['sev-tameta', 'lemon-rice', 'jeera-rice', 'khichdi', 'makhana-kheer', 'semiya-payasam', 'rava-kesari', 'sweet-pongal', 'tea'] },
    { key: 'west', tag: 'tagwest', title: 'kitwest', dish: 'misal-pav', ids: ['misal-pav', 'pav-bhaji', 'poha', 'sev-tameta', 'sabudana-khichdi'] },
    { key: 'east', tag: 'tageast', title: 'kiteast', dish: 'alur-dom', ids: ['alur-dom', 'cholar-dal', 'begun-bhaja', 'jhalmuri'] },
    { key: 'street', tag: 'tagstreet', title: 'kitstreet', dish: 'pav-bhaji', ids: ['pav-bhaji', 'misal-pav', 'poha', 'aloo-chaat', 'veg-thukpa', 'egg-bhurji', 'vegetable-maggi', 'masala-chai', 'lazy-momos', 'jhalmuri', 'laban-bun'] },
    { key: 'vrat', tag: 'tagvrat', title: 'kitvrat', note: 'vratnote', dish: 'vrat-aloo', ids: ['vrat-aloo', 'sabudana-khichdi', 'makhana-kheer', 'tea', 'masala-chai'] },
    { key: 'sweets', tag: 'tagsweets', title: 'kitsweets', dish: 'rava-kesari', ids: ['rava-kesari', 'semiya-payasam', 'makhana-kheer', 'sweet-pongal', 'laban-bun'] }
  ];
  const WORDS = ['south', 'north', 'west', 'east', 'street', 'sweets', 'jain', 'vrat'].map(key => LIST.find(k => k.key === key));       // where it is from comes first
  const of = id => WORDS.filter(k => k.ids.includes(id)).map(k => S.t[k.tag]).filter(Boolean);
  return { LIST, of };
})();
