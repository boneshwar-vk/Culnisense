// Signing in, before the first page. With GOOGLE_CLIENT_ID on the server it is Google's own button, checked by the server
// (app/accounts.py). Without it, a name and an email that stay in this browser. Nobody has to: "Try without signing in" is always there.
const Account = (() => {
  const KEY = 'culnisense-account', $ = id => document.getElementById(id);
  const read = () => { try { const a = JSON.parse(localStorage.getItem(KEY)); return a && (a.guest || typeof a.email === 'string') ? a : null; } catch (_) { return null; } };
  const page = $('signin'); let me = read();
  const keep = a => { me = a; try { a ? localStorage.setItem(KEY, JSON.stringify(a)) : localStorage.removeItem(KEY); } catch (_) {} };
  const say = key => { $('signsay').textContent = key ? S.t[key] : ''; };
  const show = on => { page.hidden = !on; $('app').inert = $('begin').inert = on; };

  function enter(a) {
    keep(a); if (a.name && !Records.name()) Records.setName(a.name.slice(0, 60));
    show(false); hello(); tell('account');
    // The microphone and the speaker need a tap. The one on this page counts, if the browser says so.
    if (!S.begun && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) $('begin').click();
  }
  function hello() { const n = me && !me.guest && (me.name || me.email); $('hello').textContent = n ? n : ''; $('hello').hidden = !n; }

  // ---- Google ----
  let loading;
  const google = () => loading ||= new Promise((done, fail) => {
    const s = Object.assign(document.createElement('script'), { src: 'https://accounts.google.com/gsi/client', async: true });
    s.onload = done; s.onerror = () => { loading = null; s.remove(); fail(); }; document.head.append(s);
  });
  async function withGoogle(id) {
    try { await google(); } catch (_) { return say('signfail'); }
    window.google.accounts.id.initialize({ client_id: id, callback: async ({ credential }) => {
      say('signwait');
      try { const a = await api('/api/signin', { json: { credential }, wait: 60000 }); say(''); enter({ ...a, google: true }); }
      catch (_) { say('signfail'); }
    } });
    window.google.accounts.id.renderButton($('google'), { theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', width: 300, locale: S.lang.slice(0, 2).replace('od', 'or') });
  }

  $('signform').onsubmit = e => {
    e.preventDefault(); const f = e.target;
    enter({ name: f.name.value.trim(), email: f.email.value.trim() });
  };
  $('guest').onclick = () => enter({ guest: true });

  async function ask() {
    show(true); await booted;
    const id = S.cfg.google || ''; $('signway').hidden = false; $('signform').hidden = !!id; $('google').hidden = $('googlenote').hidden = !id; say('');
    if (id) withGoogle(id);
  }
  if (me) { show(false); hello(); } else ask();

  return {
    get me() { return me; }, ask,
    leave() { try { window.google?.accounts.id.disableAutoSelect(); } catch (_) {} keep(null); hello(); tell('account'); ask(); }
  };
})();
