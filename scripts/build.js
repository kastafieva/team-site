// Перевіряє вкладки в tabs/ і збирає сайт у папку dist/.
//   node scripts/build.js          — перевірити і зібрати
//   node scripts/build.js --check  — лише перевірити (так робить CI на GitHub)
// Без сторонніх бібліотек: потрібен лише Node.js 18+.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const tabsDir = path.join(root, 'tabs');
const siteDir = path.join(root, 'site');
const distDir = path.join(root, 'dist');
const checkOnly = process.argv.includes('--check');

const MAX_PAGE = 60 * 1024; // 60 КБ на page.html
const MAX_ASSET = 1024 * 1024; // 1 МБ на картинку
const ASSET_EXT = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg'];
const FIELDS = { title: 24, author: 40 };
const OPTIONAL = { icon: 4, color: 7 };

// Що не можна класти у вкладку: код, що запускається, і завантаження з чужих сайтів.
const FORBIDDEN = [
  [/<script\b/i, 'тег <script> (скрипти у вкладках вимкнені)'],
  [/<(iframe|object|embed|link|meta|base|form)\b/i, 'теги iframe, object, embed, link, meta, base, form'],
  [/\son[a-z]+\s*=/i, 'атрибути onclick, onload тощо'],
  [/javascript:/i, 'посилання javascript:'],
  [/@import/i, '@import у стилях'],
  [/(src\s*=\s*["']?\s*|url\(\s*["']?\s*)(https?:)?\/\//i, 'картинки чи шрифти з інших сайтів (покладіть файл у свою папку)'],
];

const errors = [];
const tabs = [];
const copies = [];

const folders = fs
  .readdirSync(tabsDir, { withFileTypes: true })
  .filter((d) => d.isDirectory() && !d.name.startsWith('_'))
  .map((d) => d.name)
  .sort();

for (const slug of folders) {
  const where = `tabs/${slug}`;
  const dir = path.join(tabsDir, slug);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    errors.push(`${where}: назва папки має бути латиницею, малими літерами, через дефіс, наприклад olena-kovalenko`);
    continue;
  }

  let meta;
  try {
    meta = JSON.parse(fs.readFileSync(path.join(dir, 'tab.json'), 'utf8'));
  } catch (e) {
    errors.push(`${where}/tab.json: файла немає або він зламаний (перевірте лапки й коми)`);
    continue;
  }
  for (const [key, max] of Object.entries(FIELDS)) {
    const v = meta[key];
    if (typeof v !== 'string' || !v.trim()) errors.push(`${where}/tab.json: поле "${key}" порожнє або відсутнє`);
    else if ([...v].length > max) errors.push(`${where}/tab.json: "${key}" задовге (можна до ${max} символів)`);
  }
  if (meta.icon !== undefined && (typeof meta.icon !== 'string' || [...meta.icon].length > OPTIONAL.icon)) {
    errors.push(`${where}/tab.json: "icon" — це один значок або літера`);
  }
  if (meta.color !== undefined && !/^#[0-9a-fA-F]{6}$/.test(meta.color)) {
    errors.push(`${where}/tab.json: колір має бути у форматі #RRGGBB, наприклад #ff2e7e`);
  }
  if (meta.pinned !== undefined && typeof meta.pinned !== 'boolean') {
    errors.push(`${where}/tab.json: "pinned" — це true або false`);
  }
  const extra = Object.keys(meta).filter((k) => !(k in FIELDS) && !(k in OPTIONAL) && k !== 'pinned');
  if (extra.length) errors.push(`${where}/tab.json: зайві поля ${extra.join(', ')} (дозволено title, author, icon, color)`);

  const pagePath = path.join(dir, 'page.html');
  if (!fs.existsSync(pagePath)) {
    errors.push(`${where}: немає файла page.html зі змістом вкладки`);
    continue;
  }
  const page = fs.readFileSync(pagePath, 'utf8');
  if (Buffer.byteLength(page) > MAX_PAGE) errors.push(`${where}/page.html: завеликий (можна до 60 КБ)`);
  if (!page.trim()) errors.push(`${where}/page.html: порожній`);
  for (const [re, what] of FORBIDDEN) if (re.test(page)) errors.push(`${where}/page.html: не можна використовувати ${what}`);
  if (/<\/?(html|head|body)\b/i.test(page)) errors.push(`${where}/page.html: тут лише вміст вкладки, без <html>, <head> і <body>`);

  for (const f of fs.readdirSync(dir)) {
    if (f === 'tab.json' || f === 'page.html') continue;
    const ext = path.extname(f).toLowerCase();
    const full = path.join(dir, f);
    if (!ASSET_EXT.includes(ext) || !fs.statSync(full).isFile()) {
      errors.push(`${where}/${f}: у папці вкладки можуть бути лише tab.json, page.html і картинки (${ASSET_EXT.join(', ')})`);
      continue;
    }
    if (fs.statSync(full).size > MAX_ASSET) errors.push(`${where}/${f}: картинка завелика (можна до 1 МБ)`);
    if (ext === '.svg') {
      const svg = fs.readFileSync(full, 'utf8');
      for (const [re, what] of FORBIDDEN) if (re.test(svg)) errors.push(`${where}/${f}: не можна використовувати ${what}`);
    }
    copies.push([full, slug, f]);
  }

  tabs.push({ slug, title: meta.title, author: meta.author, icon: meta.icon, color: meta.color, pinned: meta.pinned === true || undefined });
}

const titles = tabs.map((t) => (t.title || '').trim().toLowerCase());
titles.forEach((t, i) => {
  if (t && titles.indexOf(t) !== i) errors.push(`Назва вкладки "${tabs[i].title}" вже зайнята. Придумайте іншу.`);
});

if (errors.length) {
  console.error('\nПеревірка не пройшла:\n');
  errors.forEach((e) => console.error('  ✗ ' + e));
  console.error('\nПопросіть Claude: «Виправ помилки перевірки».\n');
  process.exit(1);
}

console.log(`✓ Перевірка пройшла: вкладок ${tabs.length}`);
if (checkOnly) process.exit(0);

tabs.sort((a, b) => a.title.localeCompare(b.title, 'uk'));
fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });
for (const f of fs.readdirSync(siteDir)) fs.copyFileSync(path.join(siteDir, f), path.join(distDir, f));
for (const t of tabs) {
  fs.mkdirSync(path.join(distDir, 'tabs', t.slug), { recursive: true });
  fs.copyFileSync(path.join(tabsDir, t.slug, 'page.html'), path.join(distDir, 'tabs', t.slug, 'page.html'));
}
for (const [full, slug, f] of copies) fs.copyFileSync(full, path.join(distDir, 'tabs', slug, f));
fs.writeFileSync(path.join(distDir, 'tabs.json'), JSON.stringify(tabs, null, 2));
console.log('✓ Сайт зібрано в папку dist/');
