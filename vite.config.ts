import { defineConfig, type Plugin } from 'vite';
import { readFileSync } from 'node:fs';

/**
 * Section URLs (/mission/, /worlds/, /discuss/ ...) are the homepage with the
 * Record already open at that section on first paint (zero FOUC, crawler-ready).
 */
const homeAt = (html: string): { html: string; isSection: boolean } => {
  const m = /<!-- @home:([\w-]+)\|([^|]*)\|([^|]*)\|([^ ]*) -->/.exec(html);
  if (!m) return { html, isSection: false };
  const [, at, title, desc, url] = m;
  const fullTitle = `${title} · Foresight Machines`;
  const out = readFileSync('index.html', 'utf8')
    .replace('<body class="fm">', `<body class="fm panel-open" data-open="${at}">`)
    .replace('<title>Foresight Machines · Foresight infrastructure for the financial and physical world</title>', `<title>${fullTitle}</title>`)
    .replace('<meta name="theme-color" content="#141413" />', '<meta name="theme-color" content="#F4F2EE" />')
    .replace(/(<link rel="canonical" href=")[^"]*(")/, `$1https://foresightmachines.com${url}$2`)
    .replace(/(<meta property="og:url" content=")[^"]*(")/, `$1https://foresightmachines.com${url}$2`)
    .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${fullTitle}$2`)
    .replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${desc}$2`)
    .replace(/(<meta name="twitter:title" content=")[^"]*(")/, `$1${fullTitle}$2`)
    .replace(/(<meta name="twitter:description" content=")[^"]*(")/, `$1${desc}$2`)
    .replace(/(<meta\s+name="description"\s+content=")[^"]*(")/, `$1${desc}$2`);
  return { html: out, isSection: true };
};

let logoN = 0;
let footN = 0;

const partials = (): Plugin => ({
  name: 'fm-partials',
  transformIndexHtml: {
    order: 'pre',
    handler: (raw: string) => {
      const { html: base, isSection } = homeAt(raw);
      let recordHtml = readFileSync('src/partials/record.html', 'utf8');
      if (isSection) {
        recordHtml = recordHtml.replace('id="record" data-rec role="dialog" aria-modal="true" aria-labelledby="rec-title" hidden', 'id="record" data-rec role="dialog" aria-modal="true" aria-labelledby="rec-title" class="rec ready"');
      }
      return (isSection ? base.replace('class="rec-scrim"', 'class="rec-scrim on"') : base)
        .replace('<!-- @record -->', recordHtml)
        .replace('<!-- @manifesto-modal -->', readFileSync('src/partials/manifesto-modal.html', 'utf8'))
        .replace(/<!-- @footer -->/g, () => readFileSync('src/partials/footer.html', 'utf8').replace(/\{FID\}/g, `f${++footN}`))
        .replace(/<!-- @logo -->/g, () => readFileSync('src/partials/fm-logo.html', 'utf8').replace(/\{ID\}/g, `fmw${++logoN}`))
        .replace(/<!-- @mark -->/g, () => readFileSync('src/partials/fm-mark.svg', 'utf8'))
        .replace('<!-- @dkhead -->', readFileSync('src/partials/dk-head.html', 'utf8'))
        .replace('<!-- @dkfoot -->', readFileSync('src/partials/dk-foot.html', 'utf8'))
        .replace('<!-- @film -->', readFileSync('src/partials/film.svg', 'utf8'))
        .replace('<!-- @proving -->', readFileSync('src/partials/proving.html', 'utf8'))
        .replace(/<!-- @iso-world-(\d) -->/g, (_m, n: string) => readFileSync(`src/partials/iso-world-${n}.html`, 'utf8'));
    },
  },
});

export default defineConfig({
  base: './',
  appType: 'mpa',
  plugins: [partials()],
  build: {
    target: 'es2020',
    cssMinify: true,
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        home: 'index.html',
        classic: 'classic/index.html',
        mission: 'mission/index.html',
        how: 'how-it-works/index.html',
        worlds: 'worlds/index.html',
        blog: 'blog/index.html',
        journal: 'journal/index.html',
        manifesto: 'journal/the-future-should-be-engineered-with-foresight/index.html',
        discuss: 'discuss/index.html',
        notfound: '404.html',
      },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
});
