"""Emit literal, inspector-editable JSX from validated data, never model code."""
import json
import re
from html.parser import HTMLParser
from .renderer import DeckSpec, THEMES, diagram


def js(value):
    return json.dumps(value, ensure_ascii=False).replace('<', '\\u003c').replace('>', '\\u003e')


def element(tag, text='', style=None, children='', **attrs):
    attributes = ''.join(f' {key}={{{js(value)}}}' for key, value in attrs.items())
    if style is not None:
        attributes += ' style={' + js(style) + '}'
    content = '{' + js(text) + '}' if text != '' else ''
    return f'<{tag}{attributes}>{content}{children}</{tag}>'


class FigureJSX(HTMLParser):
    """Convert only our trusted graph markup to React SVG attributes."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []

    def handle_starttag(self, tag, attrs):
        names = {'viewbox': 'viewBox', 'refx': 'refX', 'refy': 'refY', 'markerwidth': 'markerWidth', 'markerheight': 'markerHeight', 'tabindex': 'tabIndex', 'class': 'className'}
        values = []
        for name, value in attrs:
            name = names.get(name, re.sub(r'-(\w)', lambda m: m[1].upper(), name) if not name.startswith(('data-', 'aria-')) else name)
            if name == 'tabIndex': value = int(value)
            values.append(f' {name}={{{js(value)}}}')
        self.parts.append('<' + tag + ''.join(values) + '>')

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        self.handle_endtag(tag)

    def handle_endtag(self, tag):
        self.parts.append(f'</{tag}>')

    def handle_data(self, data):
        if data: self.parts.append('{' + js(data) + '}')


def render_native(deck: DeckSpec, theme: str) -> str:
    palette = THEMES[theme]
    pages = []
    for index, page in enumerate(deck.pages):
        cover = page.kind == 'cover'
        content = element('p', page.kicker or '知识 / 可视化叙事', {'fontSize': 22, 'letterSpacing': '.12em', 'color': 'var(--osd-accent)', 'margin': '0 0 30px', 'fontWeight': 700})
        content += element('h1', page.title, {'fontFamily': 'var(--osd-font-display)', 'fontSize': 'var(--osd-size-hero)' if cover else 76, 'lineHeight': 1.18, 'letterSpacing': '-.035em', 'maxWidth': 1330 if cover else 1680, 'margin': '0 0 30px', 'fontWeight': 600}, **{'data-design-text': True})
        if page.body:
            content += element('p', page.body, {'fontSize': 36 if page.kind == 'quote' else 30, 'lineHeight': 1.6, 'whiteSpace': 'pre-line', 'opacity': .8, 'maxWidth': 1420 if cover else 1680, 'margin': '0 0 30px'}, **{'data-design-text': True})
        if page.kind in ('architecture', 'process'):
            converter = FigureJSX()
            converter.feed(diagram(page, index))
            figure = ''.join(converter.parts)
            if page.items: figure = figure.replace('<svg ', '<svg style={{height:340}} ', 1)
            content += '<div className="native-figure">' + figure + '</div>'
        if page.kind == 'chart':
            bound = max(abs(d.value) for d in page.data) or 1
            signed = any(d.value < 0 for d in page.data)
            rows = ''
            for datum in page.data:
                size = abs(datum.value) / bound * (50 if signed else 100)
                left = (50-size if datum.value < 0 else 50) if signed else 0
                bar = element('div', style={'position': 'absolute', 'height': '100%', 'width': f'{size}%', 'left': f'{left}%', 'background': 'var(--osd-accent)'})
                if signed: bar += element('div', style={'position': 'absolute', 'left': '50%', 'height': '100%', 'borderLeft': '1px solid currentColor'})
                row = element('span', datum.label, {'fontSize': 28})
                row += element('div', style={'position': 'relative', 'height': 38, 'background': 'color-mix(in srgb,var(--osd-accent) 12%,transparent)'}, children=bar)
                row += element('b', f'{datum.value:g} {page.unit}', {'fontSize': 28})
                rows += element('div', style={'display': 'grid', 'gridTemplateColumns': '260px 1fr 200px', 'gap': 32, 'alignItems': 'center', 'marginBottom': 25}, children=row)
            content += element('div', style={'marginTop': 50}, children=rows)
        if page.items:
            compact = page.kind in ('architecture', 'process')
            items = ''
            for number, item in enumerate(page.items):
                emphasized = page.kind == 'comparison' and number == len(page.items)-1
                style = {'padding': '18px 22px' if compact else '28px 30px', 'borderTop': '3px solid var(--osd-accent)', 'background': 'var(--osd-accent)' if emphasized else 'transparent', 'color': '#fff' if emphasized and theme != 'noir-signal' else '#161616' if emphasized else 'inherit'}
                item_content = element('h2', item.label, {'fontSize': 28 if compact else 34, 'margin': '0 0 18px', 'lineHeight': 1.3})
                item_content += element('p', item.text, {'fontSize': 24 if compact else 'var(--osd-size-body)', 'lineHeight': 1.6, 'margin': 0, 'whiteSpace': 'pre-line', 'opacity': .85})
                items += element('article', style=style, children=item_content)
            columns = len(page.items) if compact else 2
            content += element('div', style={'display': 'grid', 'gridTemplateColumns': f'repeat({columns},minmax(0,1fr))', 'gap': 28, 'marginTop': 24 if compact else 38}, children=items)
        footer = element('span', page.note or deck.subtitle) + element('span', f'{index+1:02d} / {len(deck.pages):02d}')
        content += element('footer', style={'position': 'absolute', 'bottom': 38, 'left': 108, 'right': 108, 'display': 'flex', 'justifyContent': 'space-between', 'gap': 45, 'fontSize': 19, 'opacity': .62}, children=footer)
        if cover:
            content += element('div', style={'position': 'absolute', 'right': 0, 'top': 0, 'width': 18 if theme == 'taixuan-slate' else 30 if theme == 'paper-narrative' else 60, 'height': '100%', 'background': 'var(--osd-accent)'}, **{'aria-hidden': True})
        style = {'position': 'relative', 'width': 1920, 'height': 1080, 'padding': '110px 108px 100px', 'overflow': 'hidden', 'boxSizing': 'border-box', 'background': 'var(--osd-bg)', 'color': 'var(--osd-text)', 'fontFamily': 'var(--osd-font-body)'}
        section = element('section', style=style, children=content, **{'aria-label': f'第 {index+1} 页'})
        pages.append(f'const Page{index+1} = () => (\n{section}\n);')
    # Scoped graph CSS; no document-global selectors can affect editor chrome.
    css = '.native-figure svg{display:block;width:100%;height:500px;margin:20px 0}.native-figure svg text{text-anchor:middle;fill:var(--osd-text);font-family:inherit}.native-figure .node-label{font-size:23px;font-weight:700}.native-figure .node-detail,.native-figure .edge-label{font-size:14px}.native-figure .edge-label{paint-order:stroke;stroke:var(--osd-bg);stroke-width:5px}.native-figure .diagram-hint{display:none}'
    pages = [p.replace('<section', '<section', 1).replace('><p', '><style>{' + js(css) + '}</style><p', 1) for p in pages]
    source = 'import type { SlideMeta } from "@open-slide/core";\n'
    source += 'export const design = ' + js({'palette': {'bg': palette['paper'], 'text': palette['ink'], 'accent': palette['accent']}, 'fonts': {'display': '"Microsoft YaHei",sans-serif' if theme != 'paper-narrative' else '"SimSun",serif', 'body': '"Microsoft YaHei",sans-serif'}, 'typeScale': {'hero': 118, 'body': 28}, 'radius': 6}) + ';\n'
    source += '\n'.join(pages) + '\n'
    source += 'export const meta: SlideMeta = ' + js({'title': deck.title, 'theme': theme}) + ';\n'
    source += 'export const notes = ' + js([page.speaker_notes for page in deck.pages]) + ';\n'
    source += 'export default [' + ','.join(f'Page{i+1}' for i in range(len(pages))) + '];\n'
    # Convert our SVG variables to native design tokens.
    for original, native in [('accent', 'accent'), ('paper', 'bg'), ('ink', 'text'), ('muted', 'text')]:
        source = source.replace(f'var(--{original})', f'var(--osd-{native})')
    return source
