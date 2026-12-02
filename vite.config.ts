import { defineConfig, type Plugin } from 'vite';
import { readFileSync } from 'node:fs';

/** One footer for every page: src/partials/footer.html, injected at <!-- @footer -->. */
/**
 * Section URLs (/mission/, /worlds/, /discuss/ ...) are the homepage with the
 * record already open at that section: one source for every page.
 */
const homeAt = (html: string): string => {
  const m = /<!-- @home:([\w-]+)\|([^|]*)\|([^|]*)\|([^ ]*) -->/.exec(html);
  if (!m) return html;
  const [, at, title, desc, url] = m;
  return readFileSync('index.html', 'utf8')
    .replace('<body class="fm">', `<body class="fm" data-open="${at}">`)
    .replace('<title>Foresight Machines</title>', `<title>${title} · Foresight Machines</title>`)
    .replace(/(<link rel="canonical" href=")[^"]*(")/, `$1https://foresightmachines.com${url}$2`)
    .replace(/(<meta property="og:url" content=")[^"]*(")/, `$1https://foresightmachines.com${url}$2`)
    .replace(/(<meta\s+name="description"\s+content=")[^"]*(")/, `$1${desc}$2`);
};
let logoN = 0;
const footer = (): Plugin => ({
  name: 'fm-footer',
  transformIndexHtml: {
    order: 'pre',
    handler: (html: string) =>
    homeAt(html)
      .replace('<!-- @record -->', readFileSync('src/partials/record.html', 'utf8'))
      .replace(/<!-- @logo -->/g, () => readFileSync('src/partials/fm-logo.html', 'utf8').replace(/\{ID\}/g, `fmw${++logoN}`))
      .replace(/<!-- @mark -->/g, () => readFileSync('src/partials/fm-mark.svg', 'utf8'))
      .replace('<!-- @dkhead -->', readFileSync('src/partials/dk-head.html', 'utf8'))
      .replace('<!-- @dkfoot -->', readFileSync('src/partials/dk-foot.html', 'utf8'))
      .replace('<!-- @footer -->', readFileSync('src/partials/footer.html', 'utf8'))
      .replace('<!-- @film -->', readFileSync('src/partials/film.svg', 'utf8'))
      .replace('<!-- @proving -->', readFileSync('src/partials/proving.html', 'utf8'))
      .replace(/<!-- @iso-world-(\d) -->/g, (_m, n: string) => readFileSync(`src/partials/iso-world-${n}.html`, 'utf8')),
  },
});

/**
 * Static documents: the homepage and the Journal. All copy is in the HTML, so
 * each page is readable without JavaScript and indexable by crawlers;
 * TypeScript only enhances.
 */
export default defineConfig({
  base: './',
  appType: 'mpa',
  plugins: [footer()],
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
        join: 'join/index.html',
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
