import pymupdf, pathlib, json
out={}
for p in sorted(pathlib.Path('data/sources').glob('math-*.pdf')):
    d=pymupdf.open(p)
    pages=[page.get_text() for page in d]
    out[p.name]={'pages':d.page_count,'metadata':d.metadata,'text':pages}
pathlib.Path('data/sources/math-extracted.json').write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding='utf-8')
print('ok')
