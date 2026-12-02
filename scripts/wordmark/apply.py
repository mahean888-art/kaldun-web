#!/usr/bin/env python3
"""Write the wordmark into every page's top bar and into the footer mark."""
import os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
import dune

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
PAGES = ['index.html', 'discuss/index.html', 'journal/index.html',
         'journal/the-future-should-be-engineered-with-foresight/index.html', '404.html', 'demo/index.html']

NAV_STROKE = 15  # the top bar shows the mark at ~16px tall: a heavier cut, about 2.3px strokes

def nav_svg(n):
    w, inner = dune.svg_inner(f'wmc{n}', stroke=NAV_STROKE)
    return f'<svg class="wm wm--draw" viewBox="-4 -4 {dune.f(w+8)} 108" role="img" aria-label="Foresight Machines">{inner}</svg>'

for i, page in enumerate(PAGES):
    p = os.path.join(ROOT, page)
    s = open(p).read()
    s2, n = re.subn(r'<svg class="wm wm--draw".*?</svg>', lambda m: nav_svg(i + 1), s, flags=re.S)
    if n: open(p, 'w').write(s2)
    print(page, n)

# footer: the two-ring mark and the name, carved into the paper.
# Three passes of the same drawing: a light edge (down-right), a soft shadow
# (up-left), then the face, a shade darker than the page.
p = os.path.join(ROOT, 'src/partials/footer.html')
s = open(p).read()
x0 = 214
MARK = ('<g transform="translate(0 26) scale(1.6)" fill="currentColor"><path d="M13.6 1.07A14 14 0 1 0 13.6 28.93L13.6 25.61A10.7 10.7 0 1 1 13.6 4.39ZM16.4 28.93A14 14 0 1 0 16.4 1.07L16.4 4.39A10.7 10.7 0 1 1 16.4 25.61ZM85.6 1.07A14 14 0 1 0 85.6 28.93L85.6 25.61A10.7 10.7 0 1 1 85.6 4.39ZM88.4 28.93A14 14 0 1 0 88.4 1.07L88.4 4.39A10.7 10.7 0 1 1 88.4 25.61ZM15 13.55L15 16.45L87 16.45L87 13.55ZM51 10.4A4.6 4.6 0 1 0 51 19.6A4.6 4.6 0 1 0 51 10.4Z"/></g>')
layers = ''
for cls, tag, dx in (('fc-hi', 'hi', 2.4), ('fc-sh', 'sh', -2.0), ('fc-face', 'fa', 0)):
    w, inner = dune.svg_inner(f'fmc-{tag}-{{FID}}', 'currentColor', 12)
    layers += f'<g class="{cls}" transform="translate({dx} {dx})">{MARK}<g transform="translate({x0} 0)">{inner}</g></g>'
svg = (f'<svg viewBox="-8 -8 {dune.f(x0 + w + 16)} 116" preserveAspectRatio="xMidYMid meet" data-foot-svg role="img" aria-label="Foresight Machines">'
       + layers + '</svg>')
s2, n = re.subn(r'<svg viewBox="[^"]*" preserveAspectRatio="xMidYMid meet" data-foot-svg.*?</svg>', lambda m: svg, s, flags=re.S)
open(p, 'w').write(s2); print('footer', n)
