#!/usr/bin/env node
/**
 * Assemble the self-contained single-file build (`dist-artifact/kaldun.html`).
 *
 * All CSS, JS, fonts, webp engravings, the Record, and the Monograph overlay
 * live inside one portable HTML document — no external requests required.
 */

import { readFile, writeFile, readdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const OUT_DIR = join(ROOT, 'dist-artifact');

const PAGE = 'index.html';

const TITLE_RE = /<title>([\s\S]*?)<\/title>/;
const BODY_RE = /<body[^>]*>([\s\S]*)<\/body>/;
const MODULE_SCRIPT_RE = /<script\s+type="module"[^>]*><\/script>\s*/g;

async function inlineFonts(css) {
  const names = [...css.matchAll(/url\(([^)]*?([\w-]+\.woff2))\)/g)];
  let out = css;
  for (const [, full, base] of names) {
    const bytes = await readFile(join(DIST, 'fonts', base));
    const data = `data:font/woff2;base64,${bytes.toString('base64')}`;
    out = out.split(`url(${full})`).join(`url(${data})`);
  }
  return out;
}

async function findOne(dir, ext) {
  const files = await readdir(dir);
  const hit = files.find((name) => name.endsWith(ext));
  if (!hit) throw new Error(`no ${ext} file in ${dir} — run the builds first`);
  return join(dir, hit);
}

const main = async () => {
  const html = await readFile(join(DIST, PAGE), 'utf8');
  const body = BODY_RE.exec(html)?.[1];
  const bodyClass = /<body[^>]*class="([^"]*)"/.exec(html)?.[1] ?? '';
  const title = TITLE_RE.exec(html)?.[1]?.trim();
  if (!body || !title) throw new Error(`could not parse ${PAGE}`);

  // Inline all webp assets referenced in the markup
  let shell = body.replace(MODULE_SCRIPT_RE, '').trim();
  for (const name of new Set([...shell.matchAll(/(?:\.\/|\/)?([\w-]+\.webp)/g)].map((m) => m[1]))) {
    const bytes = await readFile(join(DIST, name));
    const data = `data:image/webp;base64,${bytes.toString('base64')}`;
    shell = shell.replace(new RegExp(`(?:\\./|/)?${name.replace('.', '\\.')}`, 'g'), data);
  }

  // Keep all in-page triggers (Record sections, Monograph, Home) local to the single file
  shell = shell.replace(/<a\b([^>]*)>/g, (tag, attrs) => {
    if (/data-(?:go|close|manifesto|rel-home|rel-discuss|home-lock)\b/.test(attrs)) {
      return `<a${attrs.replace(/href="\/[^"]*"/, 'href="#"')}>`;
    }
    return `<a${attrs.replace(/href="\/([^"#][^"]*)"/, 'target="_blank" rel="noopener" href="https://foresightmachines.com/$1"')}>`;
  });

  const cssPath = await findOne(OUT_DIR, '.css');
  const jsPath = await findOne(OUT_DIR, '.js');
  const css = await inlineFonts(await readFile(cssPath, 'utf8'));
  const js = await readFile(jsPath, 'utf8');

  const icon = `data:image/svg+xml;base64,${(await readFile(join(DIST, 'favicon-fm.svg'))).toString('base64')}`;

  const doc = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="theme-color" content="#141413" />
<link rel="icon" type="image/svg+xml" href="${icon}" />
<title>${title}</title>
<style>
${css}
</style>
</head>
<body class="${bodyClass}">
${shell}
<script>
${js}
</script>
</body>
</html>
`;

  const target = join(OUT_DIR, 'kaldun.html');
  await writeFile(target, doc, 'utf8');

  const kb = (n) => `${(n / 1024).toFixed(1)} kB`;
  console.log(`kaldun.html  ${kb(Buffer.byteLength(doc))}  (css ${kb(css.length)}, js ${kb(js.length)})`);
};

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
