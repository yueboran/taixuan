"""Decode saved studio text blocks using a local dictionary of glyph outlines."""
import base64, hashlib, html, io, json, logging, re, sys
from pathlib import Path
from fontTools.ttLib import TTFont

logging.getLogger('fontTools').setLevel(logging.ERROR)
dictionary = Path(__file__).with_name('yw-glyphs.json')


def fingerprint(font, name):
    points, ends, flags = font['glyf'][name].getCoordinates(font['glyf'])
    shape = (list(points), list(ends), list(flags))
    return hashlib.sha256(repr(shape).encode()).hexdigest()[:32]


def decode(blocks, lookup):
    lines = [html.unescape(re.sub('<[^>]+>', '', s.split('</style>')[-1])).strip()
             for s in blocks]
    used = set(''.join(lines))
    mapped = {}
    for data in re.findall(r'base64,([A-Za-z0-9+/=]+)', blocks[0]):
        blob = base64.b64decode(data)
        font = TTFont(io.BytesIO(blob))
        for cp, name in font.getBestCmap().items():
            ch = chr(cp)
            if ch in used and ch not in mapped:
                mapped[ch] = lookup(blob, ch, fingerprint(font, name))
    if not mapped or any(0x3400 <= ord(ch) <= 0x4dbf for ch in used - mapped.keys()):
        raise ValueError('未识别的字体或缺少字形')
    return [line.translate(str.maketrans(mapped)) for line in lines]


if __name__ == '__main__':
    table = json.loads(dictionary.read_text(encoding='utf8'))
    blocks = json.load(sys.stdin.buffer)
    result = [decode(b, lambda blob, ch, key: table[key]) for b in blocks]
    print(json.dumps(result))
