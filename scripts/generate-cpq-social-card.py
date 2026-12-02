"""Generate the CPQ social SVG using outlined Instrument Sans from a local font file.
Usage: python scripts/generate-cpq-social-card.py /path/to/InstrumentSans.woff2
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

mark = (root/'public/assets/arka-relay-outline-black.svg').read_text()
mark = mark[mark.index('<path'):mark.rindex('</svg>')]
svg = '''<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-labelledby="title desc">
<title id="title">Arka | Manufacturing CPQ</title>
<desc id="desc">Turn every inquiry into a capacity-aware quote. Dynamic pricing informed by costs, factory capacity, and market benchmarks.</desc>
<rect width="1200" height="630" fill="#F6F3ED"/>
<g transform="translate(62 43) scale(.55)" fill="none" stroke="#14231F" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">'''+mark+'</g>'
svg += text('Arka / CPQ', 142, 84, 30, 600)
svg += text('Manufacturing CPQ', 68, 169, 24, 500, '#A9452D')
svg += text('Turn every inquiry into', 64, 262, 64, 500)
svg += text('a capacity-aware quote.', 64, 340, 64, 500)
svg += text('Dynamic pricing informed by costs, factory capacity,', 68, 412, 27)
svg += text('and market benchmarks.', 68, 451, 27)
svg += '<path d="M68 512H1132" stroke="#D8D4CC"/>'
svg += text('arkaflowhq.com/cpq', 68, 568, 25, 500)
svg += '<circle cx="1118" cy="559" r="8" fill="#C85C3C"/></svg>'
(root/'public/assets/arka-cpq-social-card.svg').write_text(svg)
