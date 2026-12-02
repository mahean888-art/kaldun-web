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

# footer: the twin squares and the name, carved into the paper.
# Three passes of the same drawing: a light edge (down-right), a soft shadow
# (up-left), then the face, a shade darker than the page.
p = os.path.join(ROOT, 'src/partials/footer.html')
s = open(p).read()
x0 = 160
MARK = ('<g transform="translate(0 -2) scale(1.625)" fill="currentColor">'
        '<path d="M8.85 12.92A30 30 0 0 1 55.15 12.92Q48.52 16.58 43.38 21.93A15.2 15.2 0 0 0 20.62 21.93Q15.48 16.58 8.85 12.92Z'
        'M60.1 21.49A30 30 0 0 1 36.95 61.59Q37.09 54.02 35.03 46.89A15.2 15.2 0 0 0 46.41 27.18Q53.61 25.4 60.1 21.49Z'
        'M27.05 61.59A30 30 0 0 1 3.9 21.49Q10.39 25.4 17.59 27.18A15.2 15.2 0 0 0 28.97 46.89Q26.91 54.02 27.05 61.59Z"/>'
        '<circle cx="32" cy="32" r="9.2"/></g>')
layers = ''
for cls, tag, dx in (('fc-hi', 'hi', 2.4), ('fc-sh', 'sh', -2.0), ('fc-face', 'fa', 0)):
    w, inner = dune.svg_inner(f'fmc-{tag}-{{FID}}', 'currentColor', 12)
    layers += f'<g class="{cls}" transform="translate({dx} {dx})">{MARK}<g transform="translate({x0} 0)">{inner}</g></g>'
svg = (f'<svg viewBox="-8 -8 {dune.f(x0 + w + 16)} 116" preserveAspectRatio="xMidYMid meet" data-foot-svg role="img" aria-label="Foresight Machines">'
       + layers + '</svg>')
s2, n = re.subn(r'<svg viewBox="[^"]*" preserveAspectRatio="xMidYMid meet" data-foot-svg.*?</svg>', lambda m: svg, s, flags=re.S)
open(p, 'w').write(s2); print('footer', n)
