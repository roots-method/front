"""Generate the social SVG using outlined Instrument Sans from a local font file.
Usage: python scripts/generate-social-card.py /path/to/InstrumentSans.woff2
Rasterize the resulting SVG with sharp to publish the PNG.
"""
import sys
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen

root = Path(__file__).resolve().parents[1]
font = TTFont(sys.argv[1] if len(sys.argv) > 1 else root / "public/fonts/instrument-sans/InstrumentSans-Latin-Variable.woff2")

def text(value, x, y, size, weight=400, color='#14231F'):
    instance = instantiateVariableFont(font, {'wght': weight}, inplace=False)
    glyphs, cmap = instance.getGlyphSet(), instance.getBestCmap()
    scale = size / instance['head'].unitsPerEm
    paths, cursor = [], 0
    for char in value:
        glyph = glyphs[cmap[ord(char)]]
        pen = SVGPathPen(glyphs)
        glyph.draw(pen)
        paths.append(f'<path transform="translate({cursor} 0)" d="{pen.getCommands()}"/>')
        cursor += glyph.width
    return f'<g aria-label="{value}" fill="{color}" transform="translate({x} {y}) scale({scale} {-scale})">'+''.join(paths)+'</g>'

mark = (root/'public/assets/arka-sunrise.svg').read_text()
mark = mark[mark.index('<path'):mark.rindex('</svg>')]
svg = '''<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-labelledby="title desc">
<title id="title">Arka | AI systems for enterprise operations</title>
<desc id="desc">Your AI digital partner. Connected systems that move with your business.</desc>
<rect width="1200" height="630" fill="#F6F3ED"/>
<path d="M900 0H1200V630H1035Q855 465 900 0" fill="#C8D2CC"/>
<svg x="62" y="48" width="64" height="43" viewBox="87 51 116 78">'''+mark+'''</svg>'''
svg += text('Arka', 140, 96, 43, 600)
svg += text('Your AI digital partner', 68, 198, 23, 500, '#7B4535')
svg += text('AI systems for', 64, 295, 68, 500)
svg += text('enterprise operations.', 64, 375, 68, 500)
svg += text('Build. Automate. Augment with AI.', 68, 445, 25)
svg += '<path d="M68 518H817" stroke="#D8D4CC"/>'
svg += text('arkaflowhq.com', 68, 565, 23, 500)
svg += '''<g transform="translate(1010 305)" fill="none" stroke="#476558" stroke-width="1.4">
<circle r="133"/><ellipse rx="64" ry="133"/><ellipse rx="133" ry="49"/>
<path d="M-128-36Q0-125 128 36M-128 36Q0 125 128-36"/>
<path d="M-117 63Q-35-137 110-70" stroke="#C85C3C" stroke-width="3"/>
</g>
<g fill="#C85C3C"><circle cx="893" cy="368" r="7"/><circle cx="1120" cy="235" r="7"/><circle cx="1008" cy="274" r="6"/></g>
</svg>'''
(root/'public/assets/arka-social-card.svg').write_text(svg)
