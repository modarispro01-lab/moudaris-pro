# -*- coding: utf-8 -*-
"""
بناء مكتبة الخرائط الذهنية للمدرسة الرائدة من ملفات PDF المجمّعة.

الاستعمال:
    python scripts/mind-maps/build_raida_mind_maps.py --subject riyadiyat --source "D:\\...\\riyadiyat"

المخرجات:
    - صور WebP لكل صفحة حصة (صفحة الغلاف وصفحات التنبيه تُستبعد).
    - ملف فهرس TypeScript في src/data/mind-maps/<المادة>.ts:
        المفتاح: "المستوى|المرحلة|الأسبوع|الحصة"  (المرحلة المعروضة: 2 أو 3)
        القيمة: المسار النسبي للصورة داخل public/mind-maps/<المادة>/.

الاعتماديات: PyMuPDF (fitz) + Pillow.
"""
import argparse
import json
import os
import re
import sys

import fitz  # PyMuPDF
from PIL import Image


def parse_args():
    parser = argparse.ArgumentParser(description="بناء صور وفهرس خرائط المدرسة الرائدة")
    parser.add_argument("--subject", default="riyadiyat", help="اسم مجلد المادة في المصدر (riyadiyat, arabe, ...)")
    parser.add_argument("--source", default="", help="مجلد PDF المصدر الذي يضم marhala2 و marhala3")
    parser.add_argument("--dpi", type=int, default=130, help="دقة تحويل الصفحة إلى صورة")
    parser.add_argument("--quality", type=int, default=80, help="جودة WebP")
    parser.add_argument("--public-root", default="public", help="جذر الملفات العمومية")
    parser.add_argument("--data-out", default="", help="مسار ملف الفهرس TypeScript")
    return parser.parse_args()


def is_notice_page(page) -> bool:
    """هل الصفحة صفحة تنبيه عن حصة ناقصة (وليست خطاطة حصة)؟"""
    text = " ".join(w[4] for w in page.get_text("words"))
    if "ناقصة" in text and "متوفرة" in text:
        return True
    if "تنبيه" in text and "مصدر" in text and "غير متوفرة" in text:
        return True
    return False


def main():
    args = parse_args()
    sys.stdout.reconfigure(encoding="utf-8")
    root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    source = args.source or os.path.join(root, "..", "raida-pdfs")
    subject = args.subject
    public_subject = os.path.join(root, args.public_root, "mind-maps", subject)
    data_out = args.data_out or os.path.join(root, "src", "data", "mind-maps", f"{subject}.ts")

    maps = {}
    notices = {}
    total_bytes = 0
    total_pages = 0

    for stage_dir, stage_num in (("marhala2", 2), ("marhala3", 3)):
        stage_path = os.path.join(source, stage_dir)
        if not os.path.isdir(stage_path):
            print(f"⚠️ مجلد غير موجود: {stage_path}")
            continue
        files = sorted(f for f in os.listdir(stage_path) if f.lower().endswith(".pdf"))
        for fn in files:
            m_level = re.search(r"-m(\d+)-marhala", fn)
            if not m_level:
                print(f"⚠️ اسم ملف غير متوقع: {fn}")
                continue
            level = int(m_level.group(1))
            doc = fitz.open(os.path.join(stage_path, fn))
            out_dir = os.path.join(public_subject, stage_dir, f"m{level}")
            os.makedirs(out_dir, exist_ok=True)

            # الصفحة الأولى غلاف للمستوى؛ الصفحات بعدها حصص مرتبة: 5 حصص لكل أسبوع
            lesson_idx = 0
            for pi in range(1, len(doc)):
                page = doc[pi]
                week = lesson_idx // 5 + 1
                session = lesson_idx % 5 + 1
                key = f"{level}|{stage_num}|{week}|{session}"
                if is_notice_page(page):
                    notices[key] = pi + 1
                    lesson_idx += 1
                    continue

                rel = f"{stage_dir}/m{level}/w{week:02d}-s{session:02d}.webp"
                dest = os.path.join(public_subject, stage_dir, f"m{level}", f"w{week:02d}-s{session:02d}.webp")
                pix = page.get_pixmap(dpi=args.dpi, alpha=False)
                img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
                img.save(dest, "WEBP", quality=args.quality, method=6)
                size = os.path.getsize(dest)
                total_bytes += size
                total_pages += 1
                maps[key] = rel
                lesson_idx += 1

    os.makedirs(os.path.dirname(data_out), exist_ok=True)
    manifest = {
        "subjectCode": "math" if subject == "riyadiyat" else subject,
        "subjectName": "الرياضيات" if subject == "riyadiyat" else subject,
        "school": "المدرسة الرائدة",
        "year": "2026/2027",
        "assetsBase": f"/mind-maps/{subject}",
        "maps": maps,
        "notices": notices,
    }
    body = json.dumps(manifest, ensure_ascii=False, indent=2)
    with open(data_out, "w", encoding="utf-8") as fh:
        fh.write("/* ملف مولّد آلياً بواسطة scripts/mind-maps/build_raida_mind_maps.py — لا يُحرَّر يدوياً */\n")
        fh.write("const data = " + body + " as const;\n\n")
        fh.write("export default data;\n")

    print(f"✅ الصور: {total_pages} صفحة — الحجم الكلي: {total_bytes / 1024 / 1024:.1f} ميغابايت")
    print(f"✅ صفحات تنبيه مستبعدة: {len(notices)}")
    print(f"✅ الفهرس: {data_out}")


if __name__ == "__main__":
    main()
