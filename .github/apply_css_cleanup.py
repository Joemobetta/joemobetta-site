from pathlib import Path

css_path = Path('public/assets/css/styles.css')
css = css_path.read_text(encoding='utf-8')
start = css.index('/* ---------- Photo spots ---------- */')
end = css.index('/* ---------- Recent work (before/after gallery) ---------- */')
removed = css[start:end]
assert '.photo-slot figcaption span' in removed, 'photo-slot rules not found'
assert '.photo-art--wash' in removed, 'photo-art rules not found'
css = css[:start] + css[end:]

old_960 = '  .grid-3, .photo-grid, .quote-grid, .steps, .work-grid { grid-template-columns: repeat(2, 1fr); }'
new_960 = '  .grid-3, .quote-grid, .steps, .work-grid { grid-template-columns: repeat(2, 1fr); }'
old_640 = '  .grid-3, .grid-2, .photo-grid, .quote-grid, .steps, .work-grid, .comparison-grid, .field-row { grid-template-columns: 1fr; }'
new_640 = '  .grid-3, .grid-2, .quote-grid, .steps, .work-grid, .comparison-grid, .field-row { grid-template-columns: 1fr; }'
assert css.count(old_960) == 1, '960 media query rule'
assert css.count(old_640) == 1, '640 media query rule'
css = css.replace(old_960, new_960).replace(old_640, new_640)
assert 'photo-' not in css, 'photo- rules still present'
css_path.write_text(css, encoding='utf-8')

for name in ('public/index.html', 'public/services.html'):
    page = Path(name)
    html = page.read_text(encoding='utf-8')
    old = '<link rel="stylesheet" href="/assets/css/styles.css?v=5">'
    new = '<link rel="stylesheet" href="/assets/css/styles.css?v=6">'
    assert html.count(old) == 1, name + ' stylesheet link'
    page.write_text(html.replace(old, new), encoding='utf-8')
    print('updated', name)
print('CSS cleanup and version bump applied')
