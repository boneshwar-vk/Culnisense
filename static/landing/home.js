// The home page: the menu. On a laptop it stands open and remembers if it was closed; on a phone it slides over the page.
(() => {
  const $ = id => document.getElementById(id), root = document.documentElement, wide = matchMedia('(min-width:1000px)');
  const isOpen = () => wide.matches ? !root.classList.contains('folded') : root.classList.contains('menu');
  const told = () => { $('open').setAttribute('aria-expanded', isOpen()); document.querySelectorAll('.skip,header,main,footer').forEach(e => { e.inert = !wide.matches && isOpen(); }); };
  function set(open, focus = true) {
    if (wide.matches) { root.classList.toggle('folded', !open); try { localStorage.setItem('culnisense-menu', open ? 'open' : 'closed'); } catch (_) {} }
    else root.classList.toggle('menu', open);
    told(); if (focus) $(open ? 'close' : 'open').focus({ preventScroll: true });
  }
  $('open').onclick = () => set(true); $('close').onclick = () => set(false); $('shade').onclick = () => set(false);
  addEventListener('keydown', e => { if (e.key === 'Escape' && !wide.matches && isOpen()) set(false); });
  wide.addEventListener('change', () => { root.classList.remove('menu'); told(); });
  $('menu').addEventListener('click', e => { if (e.target.closest('a[href^="#"]') && !wide.matches) set(false, false); });
  $('voice').addEventListener('click', e => { if (e.currentTarget.hasAttribute('href')) try { sessionStorage.setItem('culnisense.voice', 'on'); } catch (_) {} });      // only where this page cannot listen (listen.js): Ears in steer.js reads it when the app starts
  told();
  // the menu shows which part is being read; what is out of sight does not move
  const links = [...document.querySelectorAll('#menu a[href^="#"]')];
  const mark = id => links.forEach(a => a.hash === '#' + id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  const seen = new IntersectionObserver(list => list.forEach(e => { if (e.isIntersecting) mark(e.target.id); }), { rootMargin: '-35% 0px -60%' });
  document.querySelectorAll('main section').forEach(s => seen.observe(s)); mark('kitchens');
  const rings = new IntersectionObserver(list => list.forEach(e => e.target.classList.toggle('rest', !e.isIntersecting)));
  document.querySelectorAll('.ring').forEach(r => rings.observe(r));
  // the doors of the shelf open once, when it comes into view
  const cup = document.querySelector('.cup');
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches && cup.getBoundingClientRect().top > innerHeight) {
    const doors = [0, 1].map(() => Object.assign(document.createElement('span'), { className: 'door' }));
    cup.firstElementChild.append(...doors);
    const come = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; come.disconnect(); cup.classList.add('open'); setTimeout(() => doors.forEach(d => d.remove()), 1600); }, { threshold: .35 });
    come.observe(cup);
  }
})();
