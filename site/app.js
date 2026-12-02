// Бокове меню збирається з tabs.json (його робить scripts/build.js з папки tabs/).
// Кожна вкладка показується у власній «капсулі» (Shadow DOM): стилі однієї людини
// не можуть зламати меню чи вкладки інших.
{
  const nav = document.getElementById('nav');
  const view = document.getElementById('view');
  const side = document.getElementById('side');
  const menuBtn = document.getElementById('menu-btn');
  const count = document.getElementById('count');
  const main = document.getElementById('main');
  let tabs = [];

  // Базовий вигляд усередині кожної вкладки; людина може перевизначити його своїм <style>.
  const BASE = `:host{display:block}
.page{--accent:#ff2e7e;max-width:760px;color:inherit;font:16px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif}
h1{font-size:clamp(30px,5vw,42px);line-height:1.08;letter-spacing:-.02em;margin:0 0 12px}
h2{font-size:22px;margin:28px 0 8px}
p{margin:0 0 12px}
img{max-width:100%;height:auto;border-radius:12px}
a{color:var(--accent)}`;

  const iconOf = (t) => t.icon || t.title.trim().charAt(0).toUpperCase();

  // Прибирає з чужого HTML усе, що могло б запускати код.
  const clean = (html, slug) => {
    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    tpl.content.querySelectorAll('script,iframe,object,embed,link,meta,base,form').forEach((n) => n.remove());
    tpl.content.querySelectorAll('*').forEach((el) => {
      for (const a of [...el.attributes]) {
        const v = a.value.trim().toLowerCase();
        if (a.name.startsWith('on') || v.startsWith('javascript:')) el.removeAttribute(a.name);
      }
      // Картинки зі своєї папки: src="photo.jpg" → tabs/<slug>/photo.jpg
      const src = el.getAttribute('src');
      if (src && !/^(https?:|data:|\/|tabs\/)/i.test(src)) el.setAttribute('src', `tabs/${slug}/${src.replace(/^\.\//, '')}`);
    });
    return tpl.content;
  };

  const link = (t, cls) => {
    const a = document.createElement('a');
    a.href = `#${t.slug}`;
    if (cls) a.className = cls;
    if (t.color) a.style.setProperty('--c', t.color);
    const ic = document.createElement('span');
    ic.className = 'ic';
    ic.textContent = iconOf(t);
    const txt = document.createElement('span');
    const b = document.createElement('b');
    b.textContent = t.title;
    const s = document.createElement('small');
    s.textContent = t.author;
    txt.append(b, s);
    a.append(ic, txt);
    return a;
  };

  const renderNav = () => {
    nav.replaceChildren();
    const home = document.createElement('a');
    home.href = '#';
    home.innerHTML = '<span class="ic" style="--c:var(--ink)">⌂</span><span><b>Головна</b><small>Про цей сайт</small></span>';
    nav.append(home);
    const sep = document.createElement('div');
    sep.className = 'sep';
    sep.textContent = 'Вкладки команди';
    nav.append(sep);
    tabs.forEach((t) => nav.append(link(t)));
    count.textContent = `Вкладок: ${tabs.length}`;
  };

  const showHome = () => {
    const node = document.getElementById('home').content.cloneNode(true);
    const tiles = node.getElementById ? node.getElementById('tiles') : node.querySelector('#tiles');
    if (!tabs.length) tiles.outerHTML = '<p class="empty">Поки що вкладок немає. Перша може бути вашою.</p>';
    else tabs.forEach((t) => {
      const a = document.createElement('a');
      a.href = `#${t.slug}`;
      if (t.color) a.style.setProperty('--c', t.color);
      const b = document.createElement('b');
      b.textContent = `${t.icon ? t.icon + ' ' : ''}${t.title}`;
      const s = document.createElement('small');
      s.textContent = t.author;
      a.append(b, s);
      tiles.append(a);
    });
    view.replaceChildren(node);
    document.title = 'Наша команда';
  };

  const showTab = async (t) => {
    let html;
    try {
      const res = await fetch(`tabs/${t.slug}/page.html`);
      if (!res.ok) throw new Error(res.status);
      html = await res.text();
    } catch {
      view.innerHTML = '<p class="empty">Не вдалося відкрити вкладку. Спробуйте оновити сторінку.</p>';
      return;
    }
    const host = document.createElement('div');
    const root = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = BASE;
    const page = document.createElement('div');
    page.className = 'page';
    if (t.color) page.style.setProperty('--accent', t.color);
    page.append(clean(html, t.slug));
    root.append(style, page);
    view.replaceChildren(host);
    document.title = `${t.title} · Наша команда`;
  };

  const route = () => {
    const slug = decodeURIComponent(location.hash.slice(1));
    const t = tabs.find((x) => x.slug === slug);
    nav.querySelectorAll('a').forEach((a) => {
      const on = a.getAttribute('href') === (t ? `#${t.slug}` : '#');
      if (on) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    side.classList.remove('open');
    menuBtn.setAttribute('aria-expanded', 'false');
    if (t) showTab(t);
    else showHome();
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  };

  menuBtn.addEventListener('click', () => {
    const open = side.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', String(open));
  });
  window.addEventListener('hashchange', route);

  fetch('tabs.json')
    .then((r) => r.json())
    .then((list) => {
      tabs = list;
      renderNav();
      route();
    })
    .catch(() => {
      view.innerHTML = '<p class="empty">Не вдалося завантажити меню. Попросіть Claude: «Запусти сайт у мене».</p>';
    });
}
