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

# footer: the three-world mark (machined octagons on one rail) and the name, carved into the paper.
# Three passes of the same drawing: a light edge (down-right), a soft shadow
# (up-left), then the face, a shade darker than the page.
p = os.path.join(ROOT, 'src/partials/footer.html')
s = open(p).read()
x0 = 824
MARK = ('<g transform="translate(0 -18) scale(4.533)" fill="currentColor"><path d="M16.40 4.10L19.51 4.10L25.90 10.49L25.90 13.70L15.00 13.70L15.00 16.30L25.90 16.30L25.90 19.51L19.51 25.90L16.40 25.90L16.40 29.00L20.80 29.00L29.00 20.80L29.00 16.30L65.40 16.30L65.40 20.80L73.60 29.00L78.00 29.00L78.00 25.90L74.89 25.90L68.50 19.51L68.50 16.30L90.30 16.30L90.30 19.51L83.91 25.90L80.80 25.90L80.80 29.00L85.20 29.00L93.40 20.80L93.40 16.30L129.80 16.30L129.80 20.80L138.00 29.00L142.40 29.00L142.40 25.90L139.29 25.90L132.90 19.51L132.90 16.30L143.80 16.30L143.80 13.70L132.90 13.70L132.90 10.49L139.29 4.10L142.40 4.10L142.40 1.00L138.00 1.00L129.80 9.20L129.80 13.70L93.40 13.70L93.40 9.20L85.20 1.00L80.80 1.00L80.80 4.10L83.91 4.10L90.30 10.49L90.30 13.70L68.50 13.70L68.50 10.49L74.89 4.10L78.00 4.10L78.00 1.00L73.60 1.00L65.40 9.20L65.40 13.70L29.00 13.70L29.00 9.20L20.80 1.00L16.40 1.00ZM148.31 4.10L154.70 10.49L154.70 19.51L148.31 25.90L145.20 25.90L145.20 29.00L149.60 29.00L157.80 20.80L157.80 9.20L149.60 1.00L145.20 1.00L145.20 4.10ZM9.20 29.00L13.60 29.00L13.60 25.90L10.49 25.90L4.10 19.51L4.10 10.49L10.49 4.10L13.60 4.10L13.60 1.00L9.20 1.00L1.00 9.20L1.00 20.80Z"/></g>')
layers = ''
for cls, tag, dx in (('fc-hi', 'hi', 2.4), ('fc-sh', 'sh', -2.0), ('fc-face', 'fa', 0)):
    w, inner = dune.svg_inner(f'fmc-{tag}-{{FID}}', 'currentColor', 12)
    layers += f'<g class="{cls}" transform="translate({dx} {dx})">{MARK}<g transform="translate({x0} 0)">{inner}</g></g>'
svg = (f'<svg viewBox="-8 -24 {dune.f(x0 + w + 16)} 152" preserveAspectRatio="xMidYMid meet" data-foot-svg role="img" aria-label="Foresight Machines">'
       + layers + '</svg>')
s2, n = re.subn(r'<svg viewBox="[^"]*" preserveAspectRatio="xMidYMid meet" data-foot-svg.*?</svg>', lambda m: svg, s, flags=re.S)
open(p, 'w').write(s2); print('footer', n)
