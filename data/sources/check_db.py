import sqlite3, json
c = sqlite3.connect('prisma/dev.db')
out={}
for t in ['Level','Subject']:
    out[t]=[list(r) for r in c.execute(f'select * from "{t}"')]
open('data/sources/db-rows.json','w',encoding='utf-8').write(json.dumps(out,ensure_ascii=False,indent=2))
print('ok')
