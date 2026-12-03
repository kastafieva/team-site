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
  // Pinned tabs (like Онбординг) sit under Головна in the menu and never hang on the garland.
  const people = () => tabs.filter((t) => !t.pinned);
  const pinnedTabs = () => tabs.filter((t) => t.pinned);

  // Базовий вигляд усередині кожної вкладки; людина може перевизначити його своїм <style>.
  const BASE = `:host{display:block}
.page{--accent:#e2364b;max-width:760px;color:inherit;font:16px/1.6 Inter,system-ui,-apple-system,"Segoe UI",sans-serif}
h1,h2{font-family:Manrope,Inter,system-ui,sans-serif;font-weight:800;letter-spacing:-.02em}
h1{font-size:clamp(30px,5vw,42px);line-height:1.08;letter-spacing:-.02em;margin:0 0 12px}
h2{font-size:22px;margin:28px 0 8px}
p{margin:0 0 12px}
img{max-width:100%;height:auto;border-radius:12px}
a{color:var(--accent)}`;

  const iconOf = (t) => t.icon || [...t.title.trim()][0]?.toUpperCase() || '★';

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

  const PALETTE = ['#e2364b', '#f2b33d', '#2f80ed', '#12a37a', '#8e44ad', '#ff7a00'];
  const colorOf = (t, i) => t.color || PALETTE[i % PALETTE.length];
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const short = (v, n) => ([...v].length > n ? [...v].slice(0, n - 1).join('') + '…' : v);

  const renderNav = () => {
    nav.replaceChildren();
    const home = document.createElement('a');
    home.href = '#';
    home.innerHTML = '<span class="ic" style="--c:#f2b33d">✦</span><span><b>Головна</b><small>Гірлянда команди</small></span>';
    nav.append(home);
    pinnedTabs().forEach((t) => nav.append(link(t)));
    const sep = document.createElement('div');
    sep.className = 'sep';
    sep.textContent = 'Вкладки команди';
    nav.append(sep);
    people().forEach((t, i) => nav.append(link({ ...t, color: colorOf(t, i) })));
    count.textContent = `Кульок на гірлянді: ${people().length}`;
  };

  // The garland: every tab hangs on a string as a bauble in its person's colour.
  let garlandObserver = null;
  const drawGarland = (box) => {
    const W = Math.max(280, box.clientWidth);
    const per = Math.max(3, Math.min(9, Math.floor(W / 100)));
    const items = people().map((t, i) => ({ t, color: colorOf(t, i) }));
    const slots = items.length + 1; // one empty bauble: "your tab here"
    const rows = Math.ceil(slots / per);
    const rowH = 170;
    const H = rows * rowH + 10;
    let out = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="presentation">`;
    for (let r = 0; r < rows; r++) {
      const y0 = r * rowH + 18;
      const sag = Math.min(34, W * 0.05);
      const curve = (x) => y0 + sag * 4 * (x / W) * (1 - x / W);
      out += `<path d="M0 ${y0} Q${W / 2} ${y0 + sag * 2} ${W} ${y0}" fill="none" stroke="var(--string)" stroke-width="3" stroke-linecap="round"/>`;
      const inRow = Math.min(per, slots - r * per);
      for (let k = 0; k < inRow; k++) {
        const idx = r * per + k;
        const x = (W / per) * (k + 0.5) + (per - inRow) * (W / per) / 2;
        const top = curve(x);
        const drop = 26 + ((idx * 37) % 4) * 9;
        const cy = top + drop + 28;
        const delay = -((idx * 0.7) % 4).toFixed(2);
        const thread = `<line x1="${x}" y1="${top}" x2="${x}" y2="${cy - 30}" stroke="var(--mute)" stroke-width="1.5"/><rect x="${x - 7}" y="${cy - 33}" width="14" height="9" rx="2" fill="var(--gold)"/>`;
        const g = `<g class="swing" style="transform-origin:${x}px ${top}px;animation-delay:${delay}s">`;
        if (idx < items.length) {
          const { t, color } = items[idx];
          out += `<a href="#${esc(t.slug)}" role="listitem" aria-label="${esc(t.title)} — ${esc(t.author)}">${g}${thread}` +
            `<circle class="ball" cx="${x}" cy="${cy}" r="27" fill="${esc(color)}"/>` +
            `<ellipse cx="${x - 9}" cy="${cy - 10}" rx="8" ry="5" fill="#fff" opacity=".35" transform="rotate(-30 ${x - 9} ${cy - 10})"/>` +
            `<text x="${x}" y="${cy + 6}" text-anchor="middle" font-size="17" font-weight="700" fill="#fff">${esc(iconOf(t))}</text>` +
            `<text x="${x}" y="${cy + 50}" text-anchor="middle" font-size="13" font-weight="600" fill="var(--ink)">${esc(short(t.title, 12))}</text></g></a>`;
        } else {
          out += `<g aria-hidden="true">${g}${thread}<circle cx="${x}" cy="${cy}" r="27" fill="none" stroke="var(--mute)" stroke-width="2" stroke-dasharray="5 5"/>` +
            `<text x="${x}" y="${cy + 6}" text-anchor="middle" font-size="20" fill="var(--mute)">+</text>` +
            `<text x="${x}" y="${cy + 50}" text-anchor="middle" font-size="13" fill="var(--mute)">ваша?</text></g></g>`;
        }
      }
    }
    box.innerHTML = out + '</svg>';
  };

  const showHome = () => {
    const node = document.getElementById('home').content.cloneNode(true);
    const tiles = node.getElementById('tiles');
    const garland = node.getElementById('garland');
    if (!people().length) tiles.outerHTML = '<p class="empty">Поки що вкладок немає. Перша може бути вашою.</p>';
    else people().forEach((t, i) => {
      const a = link({ ...t, color: colorOf(t, i) });
      tiles.append(a);
    });
    view.replaceChildren(node);
    if (garlandObserver) garlandObserver.disconnect();
    garlandObserver = new ResizeObserver(() => drawGarland(garland));
    garlandObserver.observe(garland);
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
    page.style.setProperty('--accent', t.pinned ? t.color || '#e2364b' : colorOf(t, people().indexOf(t)));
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
    if (t) {
      if (garlandObserver) garlandObserver.disconnect();
      showTab(t);
    } else showHome();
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
