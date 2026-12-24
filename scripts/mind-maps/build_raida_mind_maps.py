# -*- coding: utf-8 -*-
"""
بناء مكتبة الخرائط الذهنية للمدرسة الرائدة من ملفات PDF المجمّعة.

الاستعمال:
    python scripts/mind-maps/build_raida_mind_maps.py --subject arabic --source ".../arabe"
    python scripts/mind-maps/build_raida_mind_maps.py --subject french --source ".../francais"
    python scripts/mind-maps/build_raida_mind_maps.py --subject science --source ".../science"

المخرجات:
    - صور AVIF لكل صفحة حصة (صفحات الغلاف وصفحات التنبيه تُستبعد).
    - ملف فهرس TypeScript في src/data/mind-maps/<المادة>.ts:
        المفتاح: "المستوى|المرحلة|الأسبوع|الحصة"  (المرحلة المعروضة: 2 أو 3)
        القيمة: المسار النسبي للصورة داخل public/mind-maps/<المادة>/.

ملاحظة: تُقرأ الأسابيع والحصص من سطر العنوان داخل كل صفحة (وليس من ترتيب الصفحات)
لأن بعض المواد تحذف حصصًا أو أسابيع كاملة أو تضيف صفحات تنبيه في وسط الملف.

الاعتماديات: PyMuPDF (fitz) + Pillow.
"""
import argparse
import concurrent.futures
import json
import os
import re
import sys
import unicodedata

import fitz  # PyMuPDF
from PIL import Image

SUBJECTS = {
    "riyadiyat": {"code": "math", "name": "الرياضيات"},
    "arabic": {"code": "arabic", "name": "اللغة العربية"},
    "french": {"code": "french", "name": "اللغة الفرنسية"},
    "science": {"code": "science", "name": "النشاط العلمي"},
}

AR_ORD = {
    "الأول": 1, "الأولى": 1, "الثاني": 2, "الثانية": 2, "الثالث": 3, "الثالثة": 3,
    "الرابع": 4, "الرابعة": 4, "الخامس": 5, "الخامسة": 5, "السادس": 6, "السادسة": 6,
}

# عبارات لا تظهر إلا في صفحات التنبيه/الفجوات (وليست خطاطات حصص)
NOTICE_GLOBAL = [
    "تنبيه صريح",
    "لم تمأل هذه الصفحة",
    "لم يتم اختراع",
    "fiche non publiée",
    "séances d'évaluation",
]


def parse_args():
    parser = argparse.ArgumentParser(description="بناء صور وفهرس خرائط المدرسة الرائدة")
    parser.add_argument("--subject", required=True, choices=sorted(SUBJECTS.keys()), help="رمز المادة في المشروع")
    parser.add_argument("--source", required=True, help="مجلد PDF المصدر الذي يضم marhala2 و marhala3")
    parser.add_argument("--dpi", type=int, default=100, help="دقة تحويل الصفحة إلى صورة")
    parser.add_argument("--quality", type=int, default=46, help="جودة AVIF")
    parser.add_argument("--public-root", default="public", help="جذر الملفات العمومية")
    parser.add_argument("--data-out", default="", help="مسار ملف الفهرس TypeScript")
    parser.add_argument("--workers", type=int, default=min(8, os.cpu_count() or 1), help="عدد العمليات المتوازية")
    return parser.parse_args()


def norm_text(text: str) -> str:
    """توحيد المسافات وتطبيع الحروف اللاتينية المركّبة."""
    text = unicodedata.normalize("NFC", text)
    return re.sub(r"\s+", " ", text).strip()


def page_lines(page, xdesc: bool = True):
    """تجميع كلمات الصفحة في أسطر مرتبة عموديًا؛ داخل السطر عربي (يمين→يسار) أو لاتيني (يسار→يمين)."""
    words = page.get_text("words")
    lines = []
    for w in sorted(words, key=lambda w: (w[1], -w[0])):
        placed = False
        for ln in lines:
            if abs(ln["y"] - w[1]) <= 4.0:
                ln["words"].append(w)
                placed = True
                break
        if not placed:
            lines.append({"y": w[1], "words": [w]})
    out = []
    for ln in sorted(lines, key=lambda l: l["y"]):
        toks = sorted(ln["words"], key=lambda w: w[0] if not xdesc else -w[0])
        out.append((ln["y"], norm_text(" ".join(t[4] for t in toks))))
    return out


def to_int_ord(token: str):
    token = token.strip("()[]:,.-—")
    if token.isdigit():
        return int(token)
    return AR_ORD.get(token)


def parse_arabic_like(page):
    """يستخرج (الحصة، الأسبوع، المرحلة) من سطر العنوان داخل فقاعة الحصة."""
    lines = page_lines(page, xdesc=True)
    for y, text in lines:
        if 110 <= y <= 320 and "الأسبوع" in text:
            ms = re.search(r"الحصة\s+(الأولى|الثانية|الثالثة|الرابعة|الخامسة|السادسة|\d+)", text)
            mw = re.search(r"الأسبوع\s+(الأول|الأولى|الثاني|الثانية|الثالث|الثالثة|الرابع|الرابعة|الخامس|الخامسة|السادس|السادسة|\d+)", text)
            mst = re.search(r"المرحلة\s+(الثانية|الثالثة|\d+)", text)
            if ms and mw:
                session = to_int_ord(ms.group(1))
                week = to_int_ord(mw.group(1))
                stage = None
                if mst:
                    stage = 2 if mst.group(1) == "الثانية" else 3 if mst.group(1) == "الثالثة" else int(mst.group(1))
                return session, week, stage, text
    return None, None, None, ""


def parse_french(page):
    """يستخرج (Séance، Semaine، Période) من العنوان الفرنسي (اتجاه لاتيني)."""
    lines = page_lines(page, xdesc=False)
    for y, text in lines:
        if 110 <= y <= 320:
            ms = re.search(r"S[ée]ance\s*(\d+)", text, re.I)
            mw = re.search(r"Semaine\s*(\d+)", text, re.I)
            mst = re.search(r"P[ée]riode\s*(\d+)", text, re.I)
            if ms and mw:
                return int(ms.group(1)), int(mw.group(1)), (int(mst.group(1)) if mst else None), text
    return None, None, None, ""


def is_notice_page(lines, full_text: str) -> bool:
    """هل الصفحة صفحة تنبيه/فجوة بدل خطاطة حصة حقيقية؟"""
    top = norm_text(" ".join(t for y, t in lines if y <= 320))
    full = norm_text(full_text)
    if any(p in full for p in NOTICE_GLOBAL):
        return True
    if "تنبيه" in top and any(k in top for k in ("غير متوفرة", "غير وارد", "ناقصة")):
        return True
    if "حصة ناقصة" in top:
        return True
    return False


def render_avif(page, dest: str, dpi: int, quality: int) -> int:
    pix = page.get_pixmap(dpi=dpi, alpha=False)
    img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
    img.save(dest, "AVIF", quality=quality)
    return os.path.getsize(dest)


def build_math_sequential(doc, level, stage_num, out_dir, stage_dir, dpi, quality, maps, notices):
    """الرياضيات: الصفحات مرتبة 5 حصص في الأسبوع (مع استبعاد صفحتي التنبيه)."""
    total_bytes = 0
    rendered = 0
    lesson_idx = 0
    for pi in range(1, len(doc)):
        page = doc[pi]
        week = lesson_idx // 5 + 1
        session = lesson_idx % 5 + 1
        key = f"{level}|{stage_num}|{week}|{session}"
        full = " ".join(w[4] for w in page.get_text("words"))
        if "ناقصة" in full and "متوفرة" in full:
            notices[key] = pi + 1
            lesson_idx += 1
            continue
        name = f"w{week:02d}-s{session:02d}.avif"
        dest = os.path.join(out_dir, name)
        total_bytes += render_avif(page, dest, dpi, quality)
        maps[key] = f"{stage_dir}/m{level}/{name}"
        rendered += 1
        lesson_idx += 1
    return rendered, total_bytes


def process_file(task):
    """معالجة ملف PDF واحد داخل عملية مستقلة (للتسريع)."""
    subject, pdf_path, fn, stage_dir, stage_num, level, out_dir, dpi, quality = task
    doc = fitz.open(pdf_path)
    maps = {}
    notices = {}
    total_bytes = 0
    rendered = 0
    skipped_notice = 0
    warnings = []
    os.makedirs(out_dir, exist_ok=True)

    if subject == "riyadiyat":
        rendered, total_bytes = build_math_sequential(
            doc, level, stage_num, out_dir, stage_dir, dpi, quality, maps, notices
        )
        return fn, maps, notices, total_bytes, rendered, len(notices), warnings

    for pi in range(1, len(doc)):
        page = doc[pi]
        lines = page_lines(page, xdesc=(subject != "french"))
        full_text = norm_text(" ".join(t for _, t in lines))
        if subject == "french":
            session, week, parsed_stage, subtitle = parse_french(page)
        else:
            session, week, parsed_stage, subtitle = parse_arabic_like(page)

        notice = is_notice_page(lines, full_text)
        key = None
        if session and week:
            used_stage = parsed_stage or stage_num
            if used_stage != stage_num:
                warnings.append(f"{fn} p{pi+1}: المرحلة في الصفحة ({used_stage}) تخالف المجلد ({stage_num})")
            key = f"{level}|{stage_num}|{week}|{session}"

        if notice:
            skipped_notice += 1
            if key:
                notices[key] = pi + 1
            continue

        if not session or not week:
            # صفحة حقيقية بلا سطر «الحصة»: صفحة التقويم الأسبوعية (الأسبوع السادس) في النشاط العلمي
            top = norm_text(" ".join(t for y, t in lines if y <= 320))
            if subject == "science" and ("الأسبوع السادس" in top or "أسبوع التقويم" in full_text):
                week, session = 6, 1
                key = f"{level}|{stage_num}|{week}|{session}"
            else:
                raise RuntimeError(
                    f"تعذّر تحديد الحصة/الأسبوع في {fn} صفحة {pi+1}: {subtitle or top[:140]}"
                )

        if key in maps:
            raise RuntimeError(f"مفتاح مكرر {key} في {fn} صفحة {pi+1}")
        name = f"w{week:02d}-s{session:02d}.avif"
        dest = os.path.join(out_dir, name)
        total_bytes += render_avif(page, dest, dpi, quality)
        maps[key] = f"{stage_dir}/m{level}/{name}"
        rendered += 1

    return fn, maps, notices, total_bytes, rendered, skipped_notice, warnings


def main():
    args = parse_args()
    sys.stdout.reconfigure(encoding="utf-8")
    root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    source = args.source
    subject = args.subject
    meta = SUBJECTS[subject]
    public_subject = os.path.join(root, args.public_root, "mind-maps", subject)
    data_out = args.data_out or os.path.join(root, "src", "data", "mind-maps", f"{subject}.ts")

    maps = {}
    notices = {}
    total_bytes = 0
    total_pages = 0
    skipped_notice = 0
    warnings = []

    tasks = []
    for stage_dir, stage_num in (("marhala2", 2), ("marhala3", 3)):
        stage_path = os.path.join(source, stage_dir)
        if not os.path.isdir(stage_path):
            raise RuntimeError(f"مجلد غير موجود: {stage_path}")
        files = sorted(f for f in os.listdir(stage_path) if f.lower().endswith(".pdf"))
        for fn in files:
            m_level = re.search(r"-m(\d+)-marhala", fn)
            if not m_level:
                warnings.append(f"اسم ملف غير متوقع: {fn}")
                continue
            level = int(m_level.group(1))
            out_dir = os.path.join(public_subject, stage_dir, f"m{level}")
            tasks.append(
                (subject, os.path.join(stage_path, fn), fn, stage_dir, stage_num, level, out_dir, args.dpi, args.quality)
            )

    workers = max(1, args.workers)
    if workers == 1:
        results = [process_file(t) for t in tasks]
    else:
        with concurrent.futures.ProcessPoolExecutor(max_workers=workers) as pool:
            results = list(pool.map(process_file, tasks))

    for fn, fmaps, fnotices, fbytes, fcount, fskipped, fwarnings in results:
        for k, v in fmaps.items():
            if k in maps:
                raise RuntimeError(f"مفتاح مكرر {k} (الملف {fn})")
            maps[k] = v
        notices.update(fnotices)
        total_bytes += fbytes
        total_pages += fcount
        skipped_notice += fskipped
        warnings.extend(fwarnings)
        print(f"  • {fn}: {fcount} صورة" + (f" (تنبيهات مستبعدة: {fskipped})" if fskipped else ""))

    # ترتيب مفاتيح الفهرس: المستوى ثم المرحلة ثم الأسبوع ثم الحصة
    def sort_key(k):
        a, b, c, d = (int(x) for x in k.split("|"))
        return (a, b, c, d)

    maps = {k: maps[k] for k in sorted(maps, key=sort_key)}
    notices = {k: notices[k] for k in sorted(notices, key=sort_key)}

    manifest = {
        "subjectCode": meta["code"],
        "subjectName": meta["name"],
        "school": "المدرسة الرائدة",
        "year": "2026/2027",
        "assetsBase": f"/mind-maps/{subject}",
        "maps": maps,
        "notices": notices,
    }
    os.makedirs(os.path.dirname(data_out), exist_ok=True)
    body = json.dumps(manifest, ensure_ascii=False, indent=2)
    with open(data_out, "w", encoding="utf-8") as fh:
        fh.write("/* ملف مولّد آلياً بواسطة scripts/mind-maps/build_raida_mind_maps.py — لا يُحرَّر يدوياً */\n")
        fh.write("const data = " + body + " as const;\n\n")
        fh.write("export default data;\n")

    print(f"✅ [{subject}] الصور: {total_pages} صفحة — الحجم: {total_bytes / 1024 / 1024:.1f} ميغابايت")
    print(f"✅ صفحات تنبيه مستبعدة: {skipped_notice}")
    print(f"✅ الفهرس: {data_out}")
    for w in warnings[:20]:
        print("⚠️", w)


if __name__ == "__main__":
    main()
