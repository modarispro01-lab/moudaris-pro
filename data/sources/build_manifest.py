import pymupdf, pathlib, json, hashlib, re
root = pathlib.Path('.')
sources = []
def sha(p):
    h=hashlib.sha256()
    with open(p,'rb') as f:
        for chunk in iter(lambda: f.read(1<<20), b''): h.update(chunk)
    return h.hexdigest()
# Legacy app
legacy = root/'public/apps/moudhira.html'
sources.append({
  'key':'legacy-moudhira',
  'title':'المذكرة اليومية الاحترافية — الدعم المكثف (النسخة الموروثة v5.0)',
  'url':'https://modarispro.com/tools/daily-lesson-plan',
  'localFile':'public/apps/moudhira.html',
  'fileType':'HTML',
  'publisher':'Modaris Pro (legacy)',
  'provenance':'LEGACY',
  'verificationStatus':'LEGACY_UNVERIFIED',
  'checksum':sha(legacy),
  'retrievedAt':'2026-10-24',
  'notes':'قاعدة بيانات المنهاج الموروثة داخل التطبيق القديم. تُستورد كبيانات موروثة غير مصدقة، وليست وثيقة رسمية.'
})
# Drive folder
sources.append({
  'key':'drive-folder-guideprof',
  'title':'نموذج 2 (صفحة دليل الأستاذ GuideProf)',
  'url':'https://drive.google.com/drive/folders/10ZTzecgLp6TJ5l1TR8CpSEXT77pxrHWJ',
  'fileType':'Folder',
  'publisher':'أ. خالد شنيور (مصدر خارجي)',
  'provenance':'TEACHER_AUTHORED',
  'verificationStatus':'PARTIALLY_VERIFIED',
  'retrievedAt':'2026-10-24',
  'notes':'مجلد عام يحتوي 12 ملفاً (6 مستويات × docx/pdf) لتوزيعات النشاط العلمي والرياضيات. تم التحقق من قائمة الملفات ومن إمكانية الوصول؛ لم تُنسخ محتوياتها إلى قاعدة البيانات.'
})
# French distribution
fr = root/'data/sources/fr-distribution.pdf'
doc = pymupdf.open(fr)
periods=[]
for i,page in enumerate(doc):
    text=page.get_text()
    level=re.search(r'Niveau\s*\n\s*(\d)\s*AEP', text)
    period=re.search(r'P[ÉE]RIODE\s+(\d+)\s*[·•]\s*([^\n|]+)', text)
    if period:
        periods.append({'page':i+1,'level':int(level.group(1)) if level else None,'period':int(period.group(1)),'title':period.group(2).strip()})
sources.append({
  'key':'drive-fr-distribution',
  'title':'توازيع مرحلية فرنسية.pdf',
  'url':'https://drive.google.com/file/d/1yM_cXCgXpseJ9PymjaAx_Ja9tPWYCR0a/view',
  'localFile':'data/sources/fr-distribution.pdf',
  'fileType':'PDF',
  'publisher':'مصدر خارجي (وثيقة توزيع مرحلي)',
  'provenance':'TEACHER_AUTHORED',
  'verificationStatus':'PARTIALLY_VERIFIED',
  'checksum':sha(fr),
  'pageCount':doc.page_count,
  'levels':sorted({p['level'] for p in periods if p['level']}),
  'periods':periods,
  'retrievedAt':'2026-10-24',
  'notes':'وثيقة توزيع مرحلي للفرنسية والرياضيات والنشاط العلمي. استُخرجت عناوين الفترات فقط؛ لم يُنسخ النص الكامل.'
})
# Arabic distribution
ar = root/'data/sources/ar-distribution.pdf'
doc = pymupdf.open(ar)
sources.append({
  'key':'drive-ar-distribution',
  'title':'توازيع مرحلية عربية.pdf',
  'url':'https://drive.google.com/file/d/16kYubYSIMVMXIU0myGybfEuuN3AoS_6F/view?usp=sharing',
  'localFile':'data/sources/ar-distribution.pdf',
  'fileType':'PDF',
  'publisher':'مصدر خارجي (وثيقة توزيع مرحلي)',
  'provenance':'TEACHER_AUTHORED',
  'verificationStatus':'PARTIALLY_VERIFIED',
  'checksum':sha(ar),
  'pageCount':doc.page_count,
  'levels':[1,2,3,4,5,6],
  'retrievedAt':'2026-10-24',
  'notes':'توزيع مرحلي لجميع المواد. تعذّر استخراج النص الآلي بسبب ترميز الخطوط، لذلك لم تُستورد تفاصيل الدروس. تم التحقق البصري من الصفحة 1 (المستوى الأول، الفترة 1: من نحن) والصفحة 7 (المستوى الثالث).'
})
# Math/science PDFs
for i in range(1,7):
    p=root/f'data/sources/math-l{i}.pdf'
    if p.exists():
        d=pymupdf.open(p)
        sources.append({
          'key':f'drive-math-l{i}',
          'title':f'توزيع مرحلي النشاط العلمي والرياضيات — المستوى {i}',
          'url':{
            1:'https://drive.google.com/file/d/1Za5mpHCdpGWub80yiJ5Jncj44FUaG-QC/view',
            2:'https://drive.google.com/file/d/1VdfUqd78wDNg0yFRljEiO5aZpb1afxDJ/view',
            3:'https://drive.google.com/file/d/1uzHDKOTHmIfNuE-z8tx7l4eohvP018gO/view',
            4:'https://drive.google.com/file/d/1WMIpMt8yMi3JYnn3WNQ2wMlJ6E7uWfml/view',
            5:'https://drive.google.com/file/d/1_shzYihdcRuXqc1GKtZQCiYVTuLUQHN5/view',
            6:'https://drive.google.com/file/d/1wlnA0W_gzypEEGD6gGSBaW64qrvStWTR/view'
          }[i],
          'localFile':f'data/sources/math-l{i}.pdf',
          'fileType':'PDF',
          'publisher':'أ. خالد شنيور (مصدر خارجي)',
          'provenance':'TEACHER_AUTHORED',
          'verificationStatus':'PARTIALLY_VERIFIED',
          'checksum':sha(p),
          'pageCount':d.page_count,
          'levels':[i],
          'retrievedAt':'2026-10-24',
          'notes':'توزيع مرحلي من 5 صفحات (5 فترات). تعذّر استخراج النص العربي آلياً بسبب ترميز الخطوط؛ لم تُستورد تفاصيل الدروس.'
        })
out={'generatedAt':'2026-10-24','folderUrl':'https://drive.google.com/drive/folders/10ZTzecgLp6TJ5l1TR8CpSEXT77pxrHWJ','sources':sources}
pathlib.Path('data/sources/manifest.json').write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding='utf-8')
print('wrote manifest with',len(sources),'sources')
print(json.dumps([{'key':s['key'],'pages':s.get('pageCount'),'levels':s.get('levels')} for s in sources],ensure_ascii=False,indent=2))
